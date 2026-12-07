-- ============================================================================
-- Migration 006: Enforce Inpatient-Only Promissory Notes (RA 9439)
-- ============================================================================
-- Under Philippine Republic Act No. 9439 (Anti-Hospital Detention Law),
-- Promissory Note discharge applies to confined Inpatients (IPD) only.
-- Outpatient consultations and Walk-In OTC pharmacy purchases must be settled
-- in full. This migration updates public.settle_billing_ledger idempotently.

create or replace function public.settle_billing_ledger(
    p_billing_ledger_id bigint,
    p_payment_type text,
    p_discount numeric default 0,
    p_surcharge numeric default 0
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_ledger record;
    v_adm record;
    v_doc record;
    v_room_cost numeric(12,2) := 0;
    v_doctor_cost numeric(12,2) := 0;
    v_pharmacy_cost numeric(12,2) := 0;
    v_gross numeric(12,2) := 0;
    v_discount numeric(12,2) := round(coalesce(p_discount, 0), 2);
    v_surcharge numeric(12,2) := round(coalesce(p_surcharge, 0), 2);
    v_final_total numeric(12,2) := 0;
    v_seq integer;
    v_or_number text;
    v_now timestamptz := now();
    v_ward_released text;
    v_items jsonb := '[]'::jsonb;
    v_pharm_items jsonb := '[]'::jsonb;
begin
    if v_role not in ('Hospital Administrator', 'Billing & Discharge Officer') then
        raise exception 'Access denied: % cannot settle billing ledgers', coalesce(v_role, 'unauthenticated');
    end if;

    if p_payment_type not in ('Paid', 'Promissory Note') then
        raise exception 'Invalid payment type: %', p_payment_type;
    end if;

    if v_discount < 0 or v_surcharge < 0 then
        raise exception 'Discount and surcharge amounts must be 0 or greater';
    end if;

    perform pg_advisory_xact_lock(hashtext('unicare_ledger|' || p_billing_ledger_id::text));

    select * into v_ledger
    from public.billing_ledgers bl
    where bl.id = p_billing_ledger_id
    for update of bl;

    if not found then
        raise exception 'Billing ledger (%) not found', p_billing_ledger_id;
    end if;

    if v_ledger.status <> 'Active' then
        raise exception 'Billing ledger (%) is already %', p_billing_ledger_id, v_ledger.status;
    end if;

    if p_payment_type = 'Promissory Note' and v_ledger.visit_type <> 'Inpatient' then
        raise exception 'Promissory Note settlement is restricted to Inpatient (IPD) accounts only under RA 9439 (got %).', v_ledger.visit_type;
    end if;

    if v_ledger.visit_type = 'Inpatient' and v_ledger.admission_id is not null then
        select ad.id, ad.stay_days, b.bed_label, r.room_name, r.ward_type, r.daily_rate
        into v_adm
        from public.admissions ad
        join public.beds b on b.id = ad.bed_id
        join public.rooms r on r.id = b.room_id
        where ad.id = v_ledger.admission_id
        for update of ad;

        v_room_cost := round((v_adm.daily_rate * v_adm.stay_days)::numeric, 2);
        v_ward_released := v_adm.room_name || ' • ' || v_adm.bed_label || ' (' || v_adm.ward_type || ' → Available)';
        if v_room_cost > 0 then
            v_items := v_items || jsonb_build_array(
                jsonb_build_object(
                    'title', v_adm.ward_type || ' Room Charges',
                    'subtitle', v_adm.room_name || ' • ' || v_adm.stay_days || ' day' || case when v_adm.stay_days > 1 then 's' else '' end || ' @ ₱' || to_char(v_adm.daily_rate, 'FM999,999,990.00') || '/day',
                    'amount', v_room_cost
                )
            );
        end if;
    else
        v_ward_released := v_ledger.origin_label;
    end if;

    v_doctor_cost := round(coalesce(v_ledger.doctor_fee_snapshot, 0), 2);
    if v_ledger.doctor_id is not null and v_doctor_cost > 0 then
        select d.full_name, d.specialty into v_doc
        from public.doctors d
        where d.id = v_ledger.doctor_id;

        v_items := v_items || jsonb_build_array(
            jsonb_build_object(
                'title', 'Attending Specialist Consultation',
                'subtitle', coalesce(v_doc.full_name || ' (' || v_doc.specialty || ')', 'Attending Physician'),
                'amount', v_doctor_cost
            )
        );
    end if;

    select
        coalesce(sum(pi.subtotal), 0)::numeric(12,2),
        coalesce(
            jsonb_agg(
                jsonb_build_object(
                    'title', 'Central Pharmacy Medications',
                    'subtitle', pi.drug_name_snapshot || ' (' || pi.dosage_form_snapshot || ') • ' || pi.qty || ' unit' || case when pi.qty > 1 then 's' else '' end || ' @ ₱' || to_char(pi.unit_price_snapshot, 'FM999,999,990.00'),
                    'amount', pi.subtotal
                )
                order by pi.id asc
            ),
            '[]'::jsonb
        )
    into v_pharmacy_cost, v_pharm_items
    from public.prescription_items pi
    where pi.billing_ledger_id = v_ledger.id;

    v_items := v_items || v_pharm_items;
    v_gross := round(v_room_cost + v_doctor_cost + v_pharmacy_cost, 2);

    if v_discount > round(v_gross + v_surcharge, 2) then
        raise exception 'Billing Validation Error: Discount (₱%) cannot exceed billable total (₱%)',
            v_discount, round(v_gross + v_surcharge, 2);
    end if;

    v_final_total := round(v_gross - v_discount + v_surcharge, 2);

    insert into public.daily_receipt_counters (receipt_date, last_seq)
    values (current_date, 1)
    on conflict (receipt_date)
    do update set last_seq = public.daily_receipt_counters.last_seq + 1
    returning last_seq into v_seq;

    v_or_number := 'OR-' || to_char(current_date, 'YYYY-MMDD') || '-' || lpad(v_seq::text, 2, '0');

    -- Commit status transition through non-exposed private helper so Billing Officer
    -- SELECT-on-new-row RLS for Paid rows does not block cash settlement
    perform private.commit_billing_settlement(
        v_ledger.id,
        p_payment_type,
        v_or_number,
        v_room_cost,
        v_doctor_cost,
        v_pharmacy_cost,
        v_gross,
        v_discount,
        v_surcharge,
        v_final_total,
        v_ward_released,
        v_now,
        (select auth.uid()),
        v_role
    );

    if v_ledger.visit_type = 'Inpatient' and v_ledger.admission_id is not null then
        update public.admissions
        set discharged_at = v_now
        where id = v_ledger.admission_id and discharged_at is null;
    elsif v_ledger.visit_type = 'Outpatient' and v_ledger.appointment_id is not null then
        update public.appointments
        set status = 'Settled',
            settled_at = v_now
        where id = v_ledger.appointment_id and status = 'Active';
    end if;

    insert into public.payment_events (billing_ledger_id, event_type, amount, performed_by, performed_by_role, created_at)
    values (
        v_ledger.id,
        case when p_payment_type = 'Paid' then 'SETTLED_PAID' else 'PROMISSORY_ISSUED' end,
        v_final_total,
        (select auth.uid()),
        v_role,
        v_now
    );

    insert into public.audit_logs (actor_staff_id, actor_role, action, entity_type, entity_id, details)
    values (
        (select auth.uid()),
        v_role,
        case when p_payment_type = 'Paid' then 'SETTLE_BILL_PAID' else 'ISSUE_PROMISSORY_NOTE' end,
        'billing_ledger',
        v_ledger.id::text,
        jsonb_build_object('or_number', v_or_number, 'final_total', v_final_total, 'visit_type', v_ledger.visit_type)
    );

    return jsonb_build_object(
        'billing_ledger_id', v_ledger.id,
        'payment_type', p_payment_type,
        'or_number', v_or_number,
        'patient_name', v_ledger.account_label,
        'visit_type', v_ledger.visit_type,
        'ward_released', v_ward_released,
        'issued_at', v_now,
        'issued_by_role', v_role,
        'paid_at', case when p_payment_type = 'Paid' then v_now else null end,
        'paid_by_role', case when p_payment_type = 'Paid' then v_role else null end,
        'settled_at', v_now,
        'settled_by_role', v_role,
        'items', v_items,
        'gross_subtotal', v_gross,
        'discount', v_discount,
        'surcharge', v_surcharge,
        'final_total', v_final_total
    );
end;
$$;
