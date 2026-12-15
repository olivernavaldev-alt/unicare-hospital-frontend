-- ============================================================================
-- UNICARE (Recto Medical) — reset_and_seed.sql
-- One-shot Supabase SQL Editor script to:
--   1. Apply Migration 006 (Inpatient-Only Promissory Note enforcement, RA 9439)
--   2. Clear existing demo/test hospital rows (preserving staff_profiles & auth.users)
--   3. Reset sequences and load the full 65-drug / 125-ledger hospital dataset
-- ============================================================================

begin;

-- 1. Ensure Migration 006 is applied idempotently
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

-- 2. Clear existing hospital operational & catalog rows (keep public.staff_profiles!)
truncate table
    public.audit_logs,
    public.history_access_overrides,
    public.payment_events,
    public.stock_movements,
    public.prescription_items,
    public.billing_ledgers,
    public.appointments,
    public.admissions,
    public.patients,
    public.medication_batches,
    public.medications,
    public.beds,
    public.room_allowed_illnesses,
    public.rooms,
    public.illness_categories,
    public.doctors,
    public.daily_receipt_counters
restart identity cascade;

alter sequence public.patient_mrn_seq restart with 1;
alter sequence public.otc_ticket_seq restart with 1003;

-- 3. Load updated seed data (from 004_seed.sql)
-- ============================================================================
-- UNICARE (Recto Medical) — 004_seed.sql
-- Idempotent Initial Seed: Doctors, Illnesses, 10 Rooms, 25 Beds,
-- 65 Essential Medications, 21 Active IPD, 66 Active OPD, 6 Active OTC,
-- 25 Paid, 7 Unpaid Promissory Notes (IPD-only)
-- ============================================================================

do $$
declare
    v_doc_santos bigint;
    v_doc_cruz bigint;
    v_doc_reyes bigint;
    v_doc_luna bigint;

    v_r_a1 bigint; v_r_a2 bigint; v_r_b1 bigint; v_r_b2 bigint;
    v_r_c1 bigint; v_r_c2 bigint; v_r_c3 bigint;
    v_r_d1 bigint; v_r_d2 bigint; v_r_d3 bigint;

    v_p_id bigint;
    v_adm_id bigint;
    v_app_id bigint;
    v_ldg_id bigint;
    v_med_id bigint;
    v_batch_id bigint;
    v_med_rec record;
    v_pt record;
begin
    if exists (select 1 from public.doctors) then
        raise notice 'UNICARE seed data already present — skipping 004_seed.sql.';
        return;
    end if;

    -- 1. Doctors
    insert into public.doctors (full_name, specialty, consultation_fee) values
        ('Dr. Emily Santos', 'Cardiology', 600.00),
        ('Dr. Marcus Cruz', 'General Surgery', 750.00),
        ('Dr. Sofia Reyes', 'Pediatrics', 500.00),
        ('Dr. Antonio Luna', 'Internal Medicine', 600.00);

    select id into v_doc_santos from public.doctors where full_name = 'Dr. Emily Santos';
    select id into v_doc_cruz from public.doctors where full_name = 'Dr. Marcus Cruz';
    select id into v_doc_reyes from public.doctors where full_name = 'Dr. Sofia Reyes';
    select id into v_doc_luna from public.doctors where full_name = 'Dr. Antonio Luna';

    -- 2. Illness Categories
    insert into public.illness_categories (category_name, contagious_status, suggested_doctor_id) values
        ('Infectious / Respiratory', 'Contagious', v_doc_luna),
        ('Isolation Critical', 'Contagious', v_doc_luna),
        ('Vector-Borne (Dengue/Viral)', 'Contagious', v_doc_luna),
        ('Cardiovascular Disease', 'Non-Contagious', v_doc_santos),
        ('General Surgery', 'Non-Contagious', v_doc_cruz),
        ('Internal Medicine', 'Non-Contagious', v_doc_luna),
        ('Pediatric Care', 'Non-Contagious', v_doc_reyes),
        ('OB-GYN / Maternity', 'Non-Contagious', v_doc_reyes);

    -- 3. 10 Multi-Bed Rooms
    insert into public.rooms (room_code, room_name, ward_type, contagious_status, daily_rate) values
        ('A1', 'Room A1', 'Isolation ICU', 'Contagious', 3800.00),
        ('A2', 'Room A2', 'Isolation ICU', 'Contagious', 3800.00),
        ('B1', 'Room B1', 'Infectious Isolation Ward', 'Contagious', 2000.00),
        ('B2', 'Room B2', 'Infectious Isolation Ward', 'Contagious', 2000.00),
        ('C1', 'Room C1', 'General Medical & Surgical', 'Non-Contagious', 1500.00),
        ('C2', 'Room C2', 'General Medical & Surgical', 'Non-Contagious', 1500.00),
        ('C3', 'Room C3', 'General Medical & Surgical', 'Non-Contagious', 1500.00),
        ('D1', 'Room D1', 'Pediatrics & Maternity Ward', 'Non-Contagious', 1200.00),
        ('D2', 'Room D2', 'Pediatrics & Maternity Ward', 'Non-Contagious', 1200.00),
        ('D3', 'Room D3', 'Pediatrics & Maternity Ward', 'Non-Contagious', 1200.00);

    select id into v_r_a1 from public.rooms where room_code = 'A1';
    select id into v_r_a2 from public.rooms where room_code = 'A2';
    select id into v_r_b1 from public.rooms where room_code = 'B1';
    select id into v_r_b2 from public.rooms where room_code = 'B2';
    select id into v_r_c1 from public.rooms where room_code = 'C1';
    select id into v_r_c2 from public.rooms where room_code = 'C2';
    select id into v_r_c3 from public.rooms where room_code = 'C3';
    select id into v_r_d1 from public.rooms where room_code = 'D1';
    select id into v_r_d2 from public.rooms where room_code = 'D2';
    select id into v_r_d3 from public.rooms where room_code = 'D3';

    -- 4. Room-to-Illness Wing Mappings
    insert into public.room_allowed_illnesses (room_id, illness_category) values
        (v_r_a1, 'Infectious / Respiratory'), (v_r_a1, 'Isolation Critical'),
        (v_r_a2, 'Infectious / Respiratory'), (v_r_a2, 'Isolation Critical'),
        (v_r_b1, 'Infectious / Respiratory'), (v_r_b1, 'Vector-Borne (Dengue/Viral)'),
        (v_r_b2, 'Infectious / Respiratory'), (v_r_b2, 'Vector-Borne (Dengue/Viral)'),
        (v_r_c1, 'Cardiovascular Disease'), (v_r_c1, 'General Surgery'), (v_r_c1, 'Internal Medicine'),
        (v_r_c2, 'Cardiovascular Disease'), (v_r_c2, 'General Surgery'), (v_r_c2, 'Internal Medicine'),
        (v_r_c3, 'Cardiovascular Disease'), (v_r_c3, 'General Surgery'), (v_r_c3, 'Internal Medicine'),
        (v_r_d1, 'Pediatric Care'), (v_r_d1, 'OB-GYN / Maternity'),
        (v_r_d2, 'Pediatric Care'), (v_r_d2, 'OB-GYN / Maternity'),
        (v_r_d3, 'Pediatric Care'), (v_r_d3, 'OB-GYN / Maternity');

    -- 5. 25 Physical Beds (Explicit IDs matching UI: 101..406)
    insert into public.beds (id, room_id, bed_label) values
        (101, v_r_a1, 'Bed A1-1'), (102, v_r_a1, 'Bed A1-2'),
        (103, v_r_a2, 'Bed A2-1'), (104, v_r_a2, 'Bed A2-2'),
        (201, v_r_b1, 'Bed B1-1'), (202, v_r_b1, 'Bed B1-2'), (203, v_r_b1, 'Bed B1-3'),
        (204, v_r_b2, 'Bed B2-1'), (205, v_r_b2, 'Bed B2-2'), (206, v_r_b2, 'Bed B2-3'),
        (301, v_r_c1, 'Bed C1-1'), (302, v_r_c1, 'Bed C1-2'), (303, v_r_c1, 'Bed C1-3'),
        (304, v_r_c2, 'Bed C2-1'), (305, v_r_c2, 'Bed C2-2'), (306, v_r_c2, 'Bed C2-3'),
        (307, v_r_c3, 'Bed C3-1'), (308, v_r_c3, 'Bed C3-2'), (309, v_r_c3, 'Bed C3-3'),
        (401, v_r_d1, 'Bed D1-1'), (402, v_r_d1, 'Bed D1-2'),
        (403, v_r_d2, 'Bed D2-1'), (404, v_r_d2, 'Bed D2-2'),
        (405, v_r_d3, 'Bed D3-1'), (406, v_r_d3, 'Bed D3-2');

    perform setval(pg_get_serial_sequence('public.beds', 'id'), 406, true);

    -- 6. 65 Essential Philippine Medications & Batches (63 Active + 2 Disposed)
    create temporary table _seed_meds (
        drug_code text, batch_no text, generic_name text, dosage_form text,
        unit_price numeric(10,2), stock_qty integer, low_limit integer, expiry_date date,
        is_disposed boolean, disposed_at timestamptz, disposed_by_role text
    ) on commit drop;

    insert into _seed_meds values
        ('DRUG-001', 'B2026-01', 'Paracetamol', '500mg tablet', 1.75, 820, 100, date '2027-05-15', false, null, null),
        ('DRUG-002', 'B2026-02', 'Paracetamol', 'IV 1g/100mL bottle', 120.00, 45, 10, (current_date + 48), false, null, null),
        ('DRUG-003', 'B2026-03', 'Amoxicillin', '500mg capsule', 6.00, 640, 80, (current_date + 185), false, null, null),
        ('DRUG-004', 'B2026-04', 'Amoxicillin-Clavulanate', '625mg tablet', 32.00, 12, 40, date '2027-08-11', false, null, null),
        ('DRUG-005', 'B2026-05', 'Ceftriaxone', '1g vial (IV)', 65.00, 160, 40, (current_date + 18), false, null, null),
        ('DRUG-006', 'B2026-06', 'Metronidazole', '500mg IV bottle', 35.00, 88, 20, date '2027-03-12', false, null, null),
        ('DRUG-007', 'B2026-07', 'Ciprofloxacin', '500mg tablet', 7.50, 310, 50, date '2027-11-01', false, null, null),
        ('DRUG-008', 'B2026-08', 'Omeprazole', '40mg vial (IV)', 90.00, 74, 20, date '2027-04-18', false, null, null),
        ('DRUG-009', 'B2026-09', 'Ranitidine / Famotidine', '20mg injection ampule', 15.00, 120, 30, date '2027-02-22', false, null, null),
        ('DRUG-010', 'B2026-10', 'Metformin', '500mg tablet', 3.00, 900, 120, date '2028-01-01', false, null, null),
        ('DRUG-011', 'B2026-11', 'Losartan', '50mg tablet', 6.00, 760, 100, date '2027-09-14', false, null, null),
        ('DRUG-012', 'B2026-12', 'Amlodipine', '5mg tablet', 3.50, 690, 100, date '2027-06-30', false, null, null),
        ('DRUG-013', 'B2026-13', 'Furosemide', '20mg/2mL ampule', 11.00, 142, 30, date '2027-07-19', false, null, null),
        ('DRUG-014', 'B2026-14', 'Insulin Regular', '100IU/mL 10mL vial', 350.00, 15, 10, (current_date + 38), false, null, null),
        ('DRUG-015', 'B2026-15', 'Insulin NPH', '100IU/mL 10mL vial', 350.00, 7, 10, date '2027-03-01', false, null, null),
        ('DRUG-016', 'B2026-16', 'Salbutamol', 'Nebule 2.5mg/2.5mL', 11.00, 380, 60, date '2027-10-05', false, null, null),
        ('DRUG-017', 'B2026-17', 'Hydrocortisone', '100mg vial (IV)', 60.00, 64, 15, date '2027-05-20', false, null, null),
        ('DRUG-018', 'B2026-18', 'Dexamethasone', '4mg/mL ampule', 15.00, 210, 40, date '2027-08-08', false, null, null),
        ('DRUG-019', 'B2026-19', 'Tramadol', '50mg/mL ampule', 22.00, 96, 20, date '2027-12-12', false, null, null),
        ('DRUG-020', 'B2026-20', 'Morphine Sulfate', '10mg/mL ampule', 45.00, 34, 15, date '2027-04-04', false, null, null),
        ('DRUG-021', 'B2026-21', 'Diazepam', '5mg/mL ampule', 20.00, 30, 10, (current_date + -5), false, null, null),
        ('DRUG-022', 'B2026-22', 'Epinephrine (Adrenaline)', '1mg/mL ampule', 37.00, 92, 25, date '2027-02-14', false, null, null),
        ('DRUG-023', 'B2026-23', '0.9% NaCl (PNSS)', '1L IV fluid bottle', 48.00, 420, 80, date '2028-02-01', false, null, null),
        ('DRUG-024', 'B2026-24', 'D5W', '1L IV fluid bottle', 48.00, 260, 60, date '2028-02-01', false, null, null),
        ('DRUG-025', 'B2026-25', 'Lactated Ringer''s', '1L IV fluid bottle', 48.00, 340, 70, date '2028-02-01', false, null, null),
        ('DRUG-026', 'B2026-26', 'Tranexamic Acid', '500mg/5mL ampule', 35.00, 118, 25, date '2027-09-09', false, null, null),
        ('DRUG-027', 'B2026-27', 'Vancomycin', '500mg vial (IV)', 350.00, 5, 12, (current_date + 215), false, null, null),
        ('DRUG-028', 'B2026-28', 'Meropenem', '1g vial (IV)', 600.00, 4, 12, date '2027-06-15', false, null, null),
        ('DRUG-029', 'B2026-29', 'Oxytocin', '10IU/mL ampule', 22.00, 86, 20, date '2027-03-30', false, null, null),
        ('DRUG-030', 'B2026-30', 'Magnesium Sulfate', '50% 2mL ampule', 22.00, 104, 25, date '2027-10-10', false, null, null),
        ('DRUG-031', 'B2026-31', 'Azithromycin', '500mg tablet', 28.00, 140, 30, date '2027-07-02', false, null, null),
        ('DRUG-032', 'B2026-32', 'Cefazolin', '1g vial (IV)', 55.00, 96, 25, date '2027-05-28', false, null, null),
        ('DRUG-033', 'B2026-33', 'Ketorolac', '30mg/mL ampule', 28.00, 110, 25, date '2027-09-21', false, null, null),
        ('DRUG-034', 'B2026-34', 'Aspirin', '80mg tablet', 2.50, 540, 80, date '2028-03-15', false, null, null),
        ('DRUG-035', 'B2026-35', 'Atorvastatin', '40mg tablet', 12.00, 360, 60, date '2027-11-30', false, null, null),
        ('DRUG-036', 'B2026-36', 'Clopidogrel', '75mg tablet', 14.00, 18, 40, date '2027-08-19', false, null, null),
        ('DRUG-037', 'B2026-37', 'Heparin', '5000IU/mL vial', 180.00, 0, 10, (current_date + -21), true, (((current_date + -3)::timestamp + make_time(14, 20, 0)) at time zone 'Asia/Manila'), 'Hospital Pharmacist'),
        ('DRUG-038', 'B2026-38', 'Paracetamol', '250mg/5mL suspension 60mL', 65.00, 120, 25, date '2027-06-04', false, null, null),
        ('DRUG-039', 'B2026-39', 'Amoxicillin', '250mg/5mL suspension 60mL', 85.00, 74, 20, date '2027-04-27', false, null, null),
        ('DRUG-040', 'B2026-40', 'Oral Rehydration Salts', '21g sachet', 12.00, 310, 60, date '2028-01-20', false, null, null),
        ('DRUG-041', 'B2026-41', 'Ferrous Sulfate', '325mg tablet', 2.00, 480, 80, date '2028-02-12', false, null, null),
        ('DRUG-042', 'B2026-42', 'Cefuroxime', '500mg tablet', 38.00, 86, 25, date '2027-10-22', false, null, null),
        ('DRUG-043', 'B2026-43', 'Co-trimoxazole', '800/160mg tablet', 6.50, 230, 40, date '2027-12-01', false, null, null),
        ('DRUG-044', 'B2026-44', 'Cetirizine', '10mg tablet', 5.00, 150, 30, (current_date + -12), false, null, null),
        ('DRUG-045', 'B2026-45', 'Loperamide', '2mg capsule', 4.50, 95, 25, (current_date + 55), false, null, null),
        ('DRUG-046', 'B2026-46', 'Mefenamic Acid', '500mg capsule', 5.50, 420, 60, date '2027-09-03', false, null, null),
        ('DRUG-047', 'B2026-47', 'Ibuprofen', '400mg tablet', 4.50, 380, 60, date '2027-10-15', false, null, null),
        ('DRUG-048', 'B2026-48', 'Carvedilol', '6.25mg tablet', 9.00, 22, 30, date '2027-07-26', false, null, null),
        ('DRUG-049', 'B2026-49', 'Isosorbide Dinitrate', '10mg tablet', 8.00, 130, 25, date '2027-11-11', false, null, null),
        ('DRUG-050', 'B2026-50', 'Gliclazide', '80mg tablet', 9.50, 175, 35, date '2027-12-20', false, null, null),
        ('DRUG-051', 'B2026-51', 'Simvastatin', '20mg tablet', 6.50, 260, 50, date '2028-01-08', false, null, null),
        ('DRUG-052', 'B2026-52', 'Vitamin C', '500mg tablet', 2.50, 1200, 150, date '2028-04-01', false, null, null),
        ('DRUG-053', 'B2026-53', 'Zinc Sulfate', '20mg/5mL syrup 60mL', 95.00, 0, 15, (current_date + -40), true, (((current_date + -1)::timestamp + make_time(10, 5, 0)) at time zone 'Asia/Manila'), 'Hospital Administrator'),
        ('DRUG-054', 'B2026-54', 'Lagundi', '600mg tablet', 8.00, 240, 40, date '2027-08-30', false, null, null),
        ('DRUG-055', 'B2026-55', 'Ambroxol', '30mg tablet', 6.00, 310, 50, date '2027-09-18', false, null, null),
        ('DRUG-056', 'B2026-56', 'Fentanyl', '50mcg/mL ampule', 95.00, 28, 10, date '2027-05-06', false, null, null),
        ('DRUG-057', 'B2026-57', 'Midazolam', '5mg/mL ampule', 75.00, 26, 10, date '2027-06-09', false, null, null),
        ('DRUG-058', 'B2026-58', 'Atropine', '1mg/mL ampule', 30.00, 3, 10, date '2027-03-22', false, null, null),
        ('DRUG-059', 'B2026-59', 'Naloxone', '0.4mg/mL ampule', 150.00, 6, 10, date '2027-04-30', false, null, null),
        ('DRUG-060', 'B2026-60', 'Oseltamivir', '75mg capsule', 85.00, 64, 20, (current_date + 25), false, null, null),
        ('DRUG-061', 'B2026-61', 'Hepatitis B Vaccine', '20mcg/mL vial', 480.00, 14, 6, date '2027-02-05', false, null, null),
        ('DRUG-062', 'B2026-62', 'Tetanus Toxoid', '0.5mL ampule', 120.00, 5, 10, date '2027-01-28', false, null, null),
        ('DRUG-063', 'B2026-63', 'Dextrose 50%', '50mL vial', 65.00, 8, 15, date '2027-07-07', false, null, null),
        ('DRUG-064', 'B2026-64', 'Potassium Chloride', '40mEq/20mL ampule', 40.00, 70, 20, date '2027-12-09', false, null, null),
        ('DRUG-065', 'B2026-65', 'Sodium Bicarbonate', '8.4% 50mL vial', 75.00, 32, 10, date '2027-08-24', false, null, null);

    for v_med_rec in select * from _seed_meds loop
        insert into public.medications (drug_code, generic_name, dosage_form, unit_price, low_stock_limit)
        values (v_med_rec.drug_code, v_med_rec.generic_name, v_med_rec.dosage_form, v_med_rec.unit_price, v_med_rec.low_limit)
        returning id into v_med_id;

        if v_med_rec.is_disposed then
            insert into public.medication_batches (medication_id, batch_no, stock_qty, expiry_date, status, disposed_at)
            values (v_med_id, v_med_rec.batch_no, 0, v_med_rec.expiry_date, 'Disposed', v_med_rec.disposed_at)
            returning id into v_batch_id;

            insert into public.stock_movements (batch_id, movement_type, qty_delta, balance_after, note)
            values (v_batch_id, 'INITIAL_SEED', 20, 20, 'Initial pharmacy catalog seed');

            insert into public.stock_movements (batch_id, movement_type, qty_delta, balance_after, note, created_at)
            values (v_batch_id, 'EXPIRED_DISPOSAL', -20, 0, 'Quarantined expired batch disposed (' || coalesce(v_med_rec.disposed_by_role, 'Staff') || ')', v_med_rec.disposed_at);
        else
            insert into public.medication_batches (medication_id, batch_no, stock_qty, expiry_date, status)
            values (v_med_id, v_med_rec.batch_no, v_med_rec.stock_qty, v_med_rec.expiry_date, 'Active')
            returning id into v_batch_id;

            insert into public.stock_movements (batch_id, movement_type, qty_delta, balance_after, note)
            values (v_batch_id, 'INITIAL_SEED', v_med_rec.stock_qty, v_med_rec.stock_qty, 'Initial pharmacy catalog seed');
        end if;
    end loop;

    -- 7. 21 Active Inpatients (IPD)
    create temporary table _seed_ipd (
        seq integer, name text, contagious text, illness text, bed_id bigint,
        origin text, doc_id bigint, doc_fee numeric(10,2), days integer, admitted_at timestamptz,
        items jsonb
    ) on commit drop;

    insert into _seed_ipd values
        (1, 'Jasmine Lazaro', 'Contagious', 'Isolation Critical', 101, 'Room A1 • Bed A1-1', v_doc_luna, 600.00, 6, (((current_date + -6)::timestamp + make_time(12, 0, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-023","qty":10},{"code":"DRUG-056","qty":3},{"code":"DRUG-057","qty":4},{"code":"DRUG-027","qty":9}]'::jsonb),
        (2, 'Roberto Natividad', 'Contagious', 'Infectious / Respiratory', 102, 'Room A1 • Bed A1-2', v_doc_luna, 600.00, 5, (((current_date + -5)::timestamp + make_time(16, 30, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-016","qty":24},{"code":"DRUG-002","qty":2},{"code":"DRUG-055","qty":12},{"code":"DRUG-060","qty":5},{"code":"DRUG-023","qty":3}]'::jsonb),
        (3, 'Josefina Espiritu', 'Contagious', 'Isolation Critical', 103, 'Room A2 • Bed A2-1', v_doc_luna, 600.00, 3, (((current_date + -3)::timestamp + make_time(6, 45, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-064","qty":3},{"code":"DRUG-027","qty":6},{"code":"DRUG-023","qty":8},{"code":"DRUG-017","qty":2},{"code":"DRUG-028","qty":8}]'::jsonb),
        (4, 'Pablo Umali', 'Contagious', 'Vector-Borne (Dengue/Viral)', 201, 'Room B1 • Bed B1-1', v_doc_luna, 600.00, 3, (((current_date + -3)::timestamp + make_time(16, 30, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-040","qty":12},{"code":"DRUG-025","qty":3},{"code":"DRUG-008","qty":2}]'::jsonb),
        (5, 'Genevieve Villanueva', 'Contagious', 'Infectious / Respiratory', 202, 'Room B1 • Bed B1-2', v_doc_luna, 600.00, 6, (((current_date + -6)::timestamp + make_time(16, 50, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-002","qty":5},{"code":"DRUG-018","qty":5},{"code":"DRUG-055","qty":14},{"code":"DRUG-031","qty":4},{"code":"DRUG-016","qty":12}]'::jsonb),
        (6, 'Shiela Espiritu', 'Contagious', 'Vector-Borne (Dengue/Viral)', 204, 'Room B2 • Bed B2-1', v_doc_luna, 600.00, 2, (((current_date + -2)::timestamp + make_time(14, 0, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-023","qty":5},{"code":"DRUG-001","qty":12}]'::jsonb),
        (7, 'Bayani Buenaventura', 'Contagious', 'Infectious / Respiratory', 205, 'Room B2 • Bed B2-2', v_doc_luna, 600.00, 3, (((current_date + -3)::timestamp + make_time(19, 45, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-016","qty":12},{"code":"DRUG-060","qty":10},{"code":"DRUG-023","qty":6},{"code":"DRUG-002","qty":6},{"code":"DRUG-005","qty":2}]'::jsonb),
        (8, 'Bernadette Fernandez', 'Contagious', 'Vector-Borne (Dengue/Viral)', 206, 'Room B2 • Bed B2-3', v_doc_luna, 600.00, 4, (((current_date + -4)::timestamp + make_time(7, 0, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-025","qty":4},{"code":"DRUG-009","qty":3},{"code":"DRUG-040","qty":11}]'::jsonb),
        (9, 'Herminio Katigbak', 'Non-Contagious', 'Cardiovascular Disease', 301, 'Room C1 • Bed C1-1', v_doc_santos, 600.00, 2, (((current_date + -2)::timestamp + make_time(16, 20, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (10, 'Ricardo Espiritu', 'Non-Contagious', 'General Surgery', 302, 'Room C1 • Bed C1-2', v_doc_cruz, 750.00, 5, (((current_date + -5)::timestamp + make_time(8, 20, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-019","qty":6},{"code":"DRUG-006","qty":8},{"code":"DRUG-033","qty":5}]'::jsonb),
        (11, 'Virgilio Gatchalian', 'Non-Contagious', 'Internal Medicine', 303, 'Room C1 • Bed C1-3', v_doc_luna, 600.00, 6, (((current_date + -6)::timestamp + make_time(20, 10, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-007","qty":13},{"code":"DRUG-050","qty":14},{"code":"DRUG-014","qty":1}]'::jsonb),
        (12, 'Liza Lim', 'Non-Contagious', 'Cardiovascular Disease', 304, 'Room C2 • Bed C2-1', v_doc_santos, 600.00, 5, (((current_date + -5)::timestamp + make_time(8, 30, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-048","qty":16},{"code":"DRUG-036","qty":20},{"code":"DRUG-011","qty":13}]'::jsonb),
        (13, 'Ernesto Lazaro', 'Non-Contagious', 'Internal Medicine', 305, 'Room C2 • Bed C2-2', v_doc_luna, 600.00, 6, (((current_date + -6)::timestamp + make_time(14, 20, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-024","qty":4},{"code":"DRUG-050","qty":23},{"code":"DRUG-010","qty":21}]'::jsonb),
        (14, 'Bayani Mercado', 'Non-Contagious', 'General Surgery', 306, 'Room C2 • Bed C2-3', v_doc_cruz, 750.00, 4, (((current_date + -4)::timestamp + make_time(13, 50, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-032","qty":9},{"code":"DRUG-062","qty":1},{"code":"DRUG-033","qty":7},{"code":"DRUG-026","qty":2}]'::jsonb),
        (15, 'Emmanuel Panganiban', 'Non-Contagious', 'Cardiovascular Disease', 307, 'Room C3 • Bed C3-1', v_doc_santos, 600.00, 6, (((current_date + -6)::timestamp + make_time(17, 20, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-035","qty":6},{"code":"DRUG-013","qty":10},{"code":"DRUG-048","qty":12},{"code":"DRUG-034","qty":13},{"code":"DRUG-011","qty":17}]'::jsonb),
        (16, 'Christian Buenaventura', 'Non-Contagious', 'Internal Medicine', 308, 'Room C3 • Bed C3-2', v_doc_luna, 600.00, 6, (((current_date + -6)::timestamp + make_time(11, 15, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-024","qty":4},{"code":"DRUG-008","qty":1},{"code":"DRUG-010","qty":19}]'::jsonb),
        (17, 'Baby Manuel Nicolas', 'Non-Contagious', 'Pediatric Care', 401, 'Room D1 • Bed D1-1', v_doc_reyes, 500.00, 5, (((current_date + -5)::timestamp + make_time(17, 15, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-016","qty":7},{"code":"DRUG-024","qty":3}]'::jsonb),
        (18, 'Nenita Zamora', 'Non-Contagious', 'OB-GYN / Maternity', 402, 'Room D1 • Bed D1-2', v_doc_reyes, 500.00, 3, (((current_date + -3)::timestamp + make_time(11, 15, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (19, 'Baby Lourdes Trinidad', 'Non-Contagious', 'Pediatric Care', 403, 'Room D2 • Bed D2-1', v_doc_reyes, 500.00, 2, (((current_date + -2)::timestamp + make_time(8, 50, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-040","qty":4},{"code":"DRUG-038","qty":2},{"code":"DRUG-039","qty":2}]'::jsonb),
        (20, 'Trinidad Soriano', 'Non-Contagious', 'OB-GYN / Maternity', 405, 'Room D3 • Bed D3-1', v_doc_reyes, 500.00, 3, (((current_date + -3)::timestamp + make_time(14, 45, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-041","qty":23},{"code":"DRUG-029","qty":4},{"code":"DRUG-026","qty":2},{"code":"DRUG-030","qty":5}]'::jsonb),
        (21, 'Baby Remedios Lopez', 'Non-Contagious', 'Pediatric Care', 406, 'Room D3 • Bed D3-2', v_doc_reyes, 500.00, 4, (((current_date + -4)::timestamp + make_time(6, 10, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-040","qty":9},{"code":"DRUG-039","qty":2},{"code":"DRUG-016","qty":8},{"code":"DRUG-038","qty":1}]'::jsonb);

    for v_pt in select * from _seed_ipd order by seq loop
        insert into public.patients (full_name) values (v_pt.name) returning id into v_p_id;

        insert into public.admissions (
            patient_id, bed_id, attending_doctor_id, contagious_status, illness_category, stay_days, admitted_at
        ) values (
            v_p_id, v_pt.bed_id, v_pt.doc_id, v_pt.contagious, v_pt.illness, v_pt.days, v_pt.admitted_at
        ) returning id into v_adm_id;

        insert into public.billing_ledgers (
            visit_type, patient_id, admission_id, account_label, origin_label, clinical_note,
            doctor_id, doctor_fee_snapshot, status, created_at
        ) values (
            'Inpatient', v_p_id, v_adm_id, v_pt.name, v_pt.origin, v_pt.illness,
            v_pt.doc_id, v_pt.doc_fee, 'Active', v_pt.admitted_at
        ) returning id into v_ldg_id;

        if jsonb_array_length(v_pt.items) > 0 then
            insert into public.prescription_items (
                billing_ledger_id, medication_id, batch_id, drug_name_snapshot, dosage_form_snapshot, qty, unit_price_snapshot, dispensed_at
            )
            select
                v_ldg_id, m.id, mb.id, m.generic_name, m.dosage_form, (it->>'qty')::integer, m.unit_price, v_pt.admitted_at
            from jsonb_array_elements(v_pt.items) it
            join public.medications m on m.drug_code = it->>'code'
            join public.medication_batches mb on mb.medication_id = m.id and mb.status = 'Active';
        end if;
    end loop;

    -- 8. 66 Active Outpatients (OPD)
    create temporary table _seed_opd (
        seq integer, name text, doc_id bigint, doc_fee numeric(10,2),
        note text, slot text, created_at timestamptz, items jsonb
    ) on commit drop;

    insert into _seed_opd values
        (1, 'Esperanza Oliveros', v_doc_santos, 600.00, 'Chest Pain Evaluation', '09:00 AM', ((current_date::timestamp + make_time(6, 15, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-049","qty":20}]'::jsonb),
        (2, 'Katrina Ignacio', v_doc_santos, 600.00, 'Cardiology Consultation', '09:00 AM', ((current_date::timestamp + make_time(8, 8, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (3, 'Fernando Aquino', v_doc_santos, 600.00, 'Cardiology Consultation', '09:00 AM', ((current_date::timestamp + make_time(8, 17, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (4, 'Jaime Flores', v_doc_santos, 600.00, 'Pre-operative Cardiac Clearance', '10:00 AM', ((current_date::timestamp + make_time(9, 15, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (5, 'Rolando Lim', v_doc_santos, 600.00, 'Chest Pain Evaluation', '10:00 AM', ((current_date::timestamp + make_time(6, 50, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-034","qty":30}]'::jsonb),
        (6, 'Vilma Espiritu', v_doc_santos, 600.00, 'Pre-operative Cardiac Clearance', '10:00 AM', ((current_date::timestamp + make_time(8, 19, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-012","qty":30}]'::jsonb),
        (7, 'Divina Manalo', v_doc_santos, 600.00, 'Cardiology Consultation', '11:00 AM', ((current_date::timestamp + make_time(8, 30, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-034","qty":30},{"code":"DRUG-035","qty":30}]'::jsonb),
        (8, 'Rosario Palma', v_doc_santos, 600.00, 'Hypertension Follow-up', '11:00 AM', ((current_date::timestamp + make_time(9, 50, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (9, 'Thelma Dimaculangan', v_doc_santos, 600.00, 'Hypertension Follow-up', '01:00 PM', ((current_date::timestamp + make_time(7, 43, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (10, 'Eduardo Dizon', v_doc_santos, 600.00, 'Cardiology Consultation', '01:00 PM', ((current_date::timestamp + make_time(9, 8, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-011","qty":30}]'::jsonb),
        (11, 'Bernadette Panganiban', v_doc_santos, 600.00, 'Pre-operative Cardiac Clearance', '01:00 PM', ((current_date::timestamp + make_time(6, 59, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (12, 'Teodoro Magno', v_doc_santos, 600.00, 'Cardiology Consultation', '02:00 PM', ((current_date::timestamp + make_time(6, 38, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-012","qty":30}]'::jsonb),
        (13, 'Quirino Corpuz', v_doc_santos, 600.00, 'Cardiology Consultation', '02:00 PM', ((current_date::timestamp + make_time(9, 45, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (14, 'Kevin Ramos', v_doc_santos, 600.00, 'Hypertension Follow-up', '02:00 PM', ((current_date::timestamp + make_time(6, 27, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-034","qty":30}]'::jsonb),
        (15, 'Virgilio Ignacio', v_doc_santos, 600.00, 'Cardiology Consultation', '03:00 PM', ((current_date::timestamp + make_time(6, 43, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-011","qty":30},{"code":"DRUG-012","qty":30}]'::jsonb),
        (16, 'Felicidad Natividad', v_doc_cruz, 750.00, 'Hernia Evaluation', '09:00 AM', ((current_date::timestamp + make_time(7, 36, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (17, 'Benjamin Nery', v_doc_cruz, 750.00, 'Wound Care & Dressing', '09:00 AM', ((current_date::timestamp + make_time(9, 3, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-062","qty":1}]'::jsonb),
        (18, 'Rolando Oliveros', v_doc_cruz, 750.00, 'General Surgery Consultation', '10:00 AM', ((current_date::timestamp + make_time(9, 32, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-046","qty":20}]'::jsonb),
        (19, 'Virgilio Aquino', v_doc_cruz, 750.00, 'General Surgery Consultation', '10:00 AM', ((current_date::timestamp + make_time(9, 0, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-003","qty":21}]'::jsonb),
        (20, 'Rhea Cabrera', v_doc_cruz, 750.00, 'Wound Care & Dressing', '10:00 AM', ((current_date::timestamp + make_time(7, 1, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-047","qty":15}]'::jsonb),
        (21, 'Remedios Feliciano', v_doc_cruz, 750.00, 'Wound Care & Dressing', '11:00 AM', ((current_date::timestamp + make_time(7, 52, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-062","qty":1}]'::jsonb),
        (22, 'Zenaida Villanueva', v_doc_cruz, 750.00, 'Lump / Mass Evaluation', '11:00 AM', ((current_date::timestamp + make_time(6, 30, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-047","qty":15}]'::jsonb),
        (23, 'Luzviminda Lacson', v_doc_cruz, 750.00, 'Post-operative Check-up', '11:00 AM', ((current_date::timestamp + make_time(8, 20, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-047","qty":15},{"code":"DRUG-019","qty":3}]'::jsonb),
        (24, 'Emmanuel Santos', v_doc_cruz, 750.00, 'Wound Care & Dressing', '01:00 PM', ((current_date::timestamp + make_time(8, 51, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-047","qty":15},{"code":"DRUG-046","qty":20}]'::jsonb),
        (25, 'Ana Jimenez', v_doc_cruz, 750.00, 'Lump / Mass Evaluation', '01:00 PM', ((current_date::timestamp + make_time(9, 8, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-046","qty":20}]'::jsonb),
        (26, 'Esperanza Dimaculangan', v_doc_cruz, 750.00, 'Wound Care & Dressing', '02:00 PM', ((current_date::timestamp + make_time(8, 4, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (27, 'Nenita Palma', v_doc_cruz, 750.00, 'Post-operative Check-up', '02:00 PM', ((current_date::timestamp + make_time(6, 58, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-003","qty":21}]'::jsonb),
        (28, 'Orlando Zamora', v_doc_cruz, 750.00, 'Post-operative Check-up', '02:00 PM', ((current_date::timestamp + make_time(9, 31, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-003","qty":21}]'::jsonb),
        (29, 'Virgilio Macaraeg', v_doc_cruz, 750.00, 'Lump / Mass Evaluation', '03:00 PM', ((current_date::timestamp + make_time(6, 39, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-033","qty":3}]'::jsonb),
        (30, 'Zenaida Dimaculangan', v_doc_cruz, 750.00, 'General Surgery Consultation', '03:00 PM', ((current_date::timestamp + make_time(7, 27, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-033","qty":3}]'::jsonb),
        (31, 'Pablo Macapagal', v_doc_cruz, 750.00, 'Lump / Mass Evaluation', '04:00 PM', ((current_date::timestamp + make_time(6, 25, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-062","qty":1},{"code":"DRUG-003","qty":21}]'::jsonb),
        (32, 'Baby Renato Roque', v_doc_reyes, 500.00, 'Pediatric Nutrition Counseling', '09:00 AM', ((current_date::timestamp + make_time(7, 40, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-039","qty":1}]'::jsonb),
        (33, 'Quirino Trinidad', v_doc_reyes, 500.00, 'Pediatrics Consultation', '09:00 AM', ((current_date::timestamp + make_time(6, 10, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-040","qty":6},{"code":"DRUG-039","qty":1}]'::jsonb),
        (34, 'Benjamin De Guzman', v_doc_reyes, 500.00, 'Pediatric Nutrition Counseling', '09:00 AM', ((current_date::timestamp + make_time(8, 48, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-039","qty":1}]'::jsonb),
        (35, 'Eduardo Ong', v_doc_reyes, 500.00, 'Pediatrics Consultation', '10:00 AM', ((current_date::timestamp + make_time(9, 36, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-044","qty":10}]'::jsonb),
        (36, 'Lourdes Padilla', v_doc_reyes, 500.00, 'Pediatric Nutrition Counseling', '10:00 AM', ((current_date::timestamp + make_time(9, 43, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (37, 'Eleanor Bautista', v_doc_reyes, 500.00, 'Pediatrics Consultation', '10:00 AM', ((current_date::timestamp + make_time(8, 1, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (38, 'Vilma Bautista', v_doc_reyes, 500.00, 'Pediatrics Consultation', '11:00 AM', ((current_date::timestamp + make_time(6, 22, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (39, 'Eleanor Vergara', v_doc_reyes, 500.00, 'Childhood Fever / Cough', '11:00 AM', ((current_date::timestamp + make_time(8, 36, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (40, 'Jocelyn Del Rosario', v_doc_reyes, 500.00, 'Pediatric Nutrition Counseling', '11:00 AM', ((current_date::timestamp + make_time(9, 56, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (41, 'Baby Thelma Quizon', v_doc_reyes, 500.00, 'Pediatrics Consultation', '01:00 PM', ((current_date::timestamp + make_time(9, 12, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-038","qty":1},{"code":"DRUG-040","qty":6}]'::jsonb),
        (42, 'Baby Marlon Francisco', v_doc_reyes, 500.00, 'Immunization Visit', '01:00 PM', ((current_date::timestamp + make_time(6, 59, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (43, 'Herminio Domingo', v_doc_reyes, 500.00, 'Well-Baby Check-up', '01:00 PM', ((current_date::timestamp + make_time(7, 1, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-016","qty":6}]'::jsonb),
        (44, 'Baby Mark Anthony Policarpio', v_doc_reyes, 500.00, 'Immunization Visit', '02:00 PM', ((current_date::timestamp + make_time(9, 1, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-039","qty":1}]'::jsonb),
        (45, 'Efren Quizon', v_doc_reyes, 500.00, 'Immunization Visit', '02:00 PM', ((current_date::timestamp + make_time(7, 56, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-044","qty":10}]'::jsonb),
        (46, 'Baby Genevieve Valdez', v_doc_reyes, 500.00, 'Childhood Fever / Cough', '03:00 PM', ((current_date::timestamp + make_time(6, 27, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-016","qty":6}]'::jsonb),
        (47, 'Baby Kristine De Guzman', v_doc_reyes, 500.00, 'Pediatric Nutrition Counseling', '03:00 PM', ((current_date::timestamp + make_time(7, 13, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-039","qty":1}]'::jsonb),
        (48, 'Gilbert Sy', v_doc_reyes, 500.00, 'Pediatrics Consultation', '04:00 PM', ((current_date::timestamp + make_time(6, 35, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (49, 'Efren Palma', v_doc_luna, 600.00, 'Annual Executive Check-up', '09:00 AM', ((current_date::timestamp + make_time(9, 23, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-010","qty":60},{"code":"DRUG-031","qty":3}]'::jsonb),
        (50, 'Cristina Trinidad', v_doc_luna, 600.00, 'Hypertension Follow-up', '09:00 AM', ((current_date::timestamp + make_time(9, 22, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (51, 'Genevieve Domingo', v_doc_luna, 600.00, 'Gastritis / Hyperacidity', '09:00 AM', ((current_date::timestamp + make_time(7, 47, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (52, 'Jericho Zamora', v_doc_luna, 600.00, 'Internal Medicine Consultation', '10:00 AM', ((current_date::timestamp + make_time(8, 55, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-050","qty":30}]'::jsonb),
        (53, 'Rolando Policarpio', v_doc_luna, 600.00, 'Diabetes Follow-up', '10:00 AM', ((current_date::timestamp + make_time(9, 41, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-052","qty":30}]'::jsonb),
        (54, 'Leonora Roque', v_doc_luna, 600.00, 'Hypertension Follow-up', '11:00 AM', ((current_date::timestamp + make_time(9, 30, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (55, 'Nestor Tolentino', v_doc_luna, 600.00, 'Gastritis / Hyperacidity', '11:00 AM', ((current_date::timestamp + make_time(9, 35, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-010","qty":60}]'::jsonb),
        (56, 'Luzviminda Pineda', v_doc_luna, 600.00, 'Internal Medicine Consultation', '11:00 AM', ((current_date::timestamp + make_time(7, 2, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-007","qty":14},{"code":"DRUG-043","qty":14}]'::jsonb),
        (57, 'Christian Sarmiento', v_doc_luna, 600.00, 'Gastritis / Hyperacidity', '01:00 PM', ((current_date::timestamp + make_time(7, 28, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-043","qty":14}]'::jsonb),
        (58, 'Dionisio Umali', v_doc_luna, 600.00, 'Diabetes Follow-up', '01:00 PM', ((current_date::timestamp + make_time(7, 22, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-043","qty":14}]'::jsonb),
        (59, 'Emmanuel Katigbak', v_doc_luna, 600.00, 'Internal Medicine Consultation', '01:00 PM', ((current_date::timestamp + make_time(7, 15, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-010","qty":60}]'::jsonb),
        (60, 'Felix Roque', v_doc_luna, 600.00, 'Internal Medicine Consultation', '02:00 PM', ((current_date::timestamp + make_time(7, 34, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-010","qty":60}]'::jsonb),
        (61, 'Rhea Rivera', v_doc_luna, 600.00, 'Gastritis / Hyperacidity', '02:00 PM', ((current_date::timestamp + make_time(9, 37, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (62, 'Cristina Enriquez', v_doc_luna, 600.00, 'Hypertension Follow-up', '02:00 PM', ((current_date::timestamp + make_time(6, 45, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-031","qty":3}]'::jsonb),
        (63, 'Salome Katigbak', v_doc_luna, 600.00, 'Urinary Tract Infection', '03:00 PM', ((current_date::timestamp + make_time(6, 28, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-050","qty":30}]'::jsonb),
        (64, 'Wilfredo Corpuz', v_doc_luna, 600.00, 'Diabetes Follow-up', '03:00 PM', ((current_date::timestamp + make_time(6, 3, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-031","qty":3}]'::jsonb),
        (65, 'Katrina Marquez', v_doc_luna, 600.00, 'Diabetes Follow-up', '04:00 PM', ((current_date::timestamp + make_time(7, 27, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (66, 'Patricia Valdez', v_doc_luna, 600.00, 'Hypertension Follow-up', '04:00 PM', ((current_date::timestamp + make_time(8, 27, 0)) at time zone 'Asia/Manila'), '[]'::jsonb);

    for v_pt in select * from _seed_opd order by seq loop
        insert into public.patients (full_name) values (v_pt.name) returning id into v_p_id;

        insert into public.appointments (patient_id, doctor_id, appointment_date, time_slot, status, created_at)
        values (v_p_id, v_pt.doc_id, current_date, v_pt.slot, 'Active', v_pt.created_at)
        returning id into v_app_id;

        insert into public.billing_ledgers (
            visit_type, patient_id, appointment_id, account_label, origin_label, clinical_note,
            doctor_id, doctor_fee_snapshot, status, created_at
        ) values (
            'Outpatient', v_p_id, v_app_id, v_pt.name, 'Triage • ' || v_pt.slot, v_pt.note,
            v_pt.doc_id, v_pt.doc_fee, 'Active', v_pt.created_at
        ) returning id into v_ldg_id;

        if jsonb_array_length(v_pt.items) > 0 then
            insert into public.prescription_items (
                billing_ledger_id, medication_id, batch_id, drug_name_snapshot, dosage_form_snapshot, qty, unit_price_snapshot, dispensed_at
            )
            select
                v_ldg_id, m.id, mb.id, m.generic_name, m.dosage_form, (it->>'qty')::integer, m.unit_price, v_pt.created_at
            from jsonb_array_elements(v_pt.items) it
            join public.medications m on m.drug_code = it->>'code'
            join public.medication_batches mb on mb.medication_id = m.id and mb.status = 'Active';
        end if;
    end loop;

    -- 9. 6 Active Walk-In OTC Pharmacy Tickets
    create temporary table _seed_otc (
        seq integer, ticket_code text, account_label text, origin_label text,
        clinical_note text, created_at timestamptz, items jsonb
    ) on commit drop;

    insert into _seed_otc values
        (1, 'OTC-1000', 'Shiela Lacson (OTC-1000)', 'Pharmacy Counter • OTC-1000', 'Over-the-Counter Pharmacy Purchase', ((current_date::timestamp + make_time(8, 52, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-001","qty":20},{"code":"DRUG-003","qty":14}]'::jsonb),
        (2, 'OTC-1001', 'Rolando De Guzman (OTC-1001)', 'Pharmacy Counter • OTC-1001', 'Over-the-Counter Pharmacy Purchase', ((current_date::timestamp + make_time(9, 18, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-011","qty":30},{"code":"DRUG-010","qty":30}]'::jsonb),
        (3, 'OTC-1002', 'Efren Tomas (OTC-1002)', 'Pharmacy Counter • OTC-1002', 'Over-the-Counter Pharmacy Purchase', ((current_date::timestamp + make_time(10, 25, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-052","qty":60},{"code":"DRUG-054","qty":20}]'::jsonb),
        (4, 'OTC-1003', 'Juan Ramos (OTC-1003)', 'Pharmacy Counter • OTC-1003', 'Over-the-Counter Pharmacy Purchase', ((current_date::timestamp + make_time(11, 25, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-047","qty":10},{"code":"DRUG-044","qty":10}]'::jsonb),
        (5, 'OTC-1004', 'Lourdes Quejada (OTC-1004)', 'Pharmacy Counter • OTC-1004', 'Over-the-Counter Pharmacy Purchase', ((current_date::timestamp + make_time(12, 22, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-045","qty":12},{"code":"DRUG-040","qty":6}]'::jsonb),
        (6, 'OTC-1005', 'Mark Anthony Magno (OTC-1005)', 'Pharmacy Counter • OTC-1005', 'Over-the-Counter Pharmacy Purchase', ((current_date::timestamp + make_time(13, 5, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-055","qty":20},{"code":"DRUG-054","qty":20},{"code":"DRUG-052","qty":30}]'::jsonb);

    for v_pt in select * from _seed_otc order by seq loop
        insert into public.billing_ledgers (
            visit_type, walkin_ticket_code, account_label, origin_label, clinical_note, doctor_fee_snapshot, status, created_at
        ) values (
            'Walk-In OTC', v_pt.ticket_code, v_pt.account_label, v_pt.origin_label, v_pt.clinical_note, 0, 'Active', v_pt.created_at
        ) returning id into v_ldg_id;

        if jsonb_array_length(v_pt.items) > 0 then
            insert into public.prescription_items (
                billing_ledger_id, medication_id, batch_id, drug_name_snapshot, dosage_form_snapshot, qty, unit_price_snapshot, dispensed_at
            )
            select
                v_ldg_id, m.id, mb.id, m.generic_name, m.dosage_form, (it->>'qty')::integer, m.unit_price, v_pt.created_at
            from jsonb_array_elements(v_pt.items) it
            join public.medications m on m.drug_code = it->>'code'
            join public.medication_batches mb on mb.medication_id = m.id and mb.status = 'Active';
        end if;
    end loop;

    perform setval('public.otc_ticket_seq', 1005, true);

    -- 10. 32 Historical Billing Records (25 Paid + 7 Unpaid Promissory Notes)
    create temporary table _seed_settled (
        seq integer, visit_type text, ticket_code text, name text, contagious text, illness text,
        bed_id bigint, origin_label text, doc_id bigint, doc_fee numeric(10,2), days integer,
        status text, or_number text, room_cost numeric(12,2), doctor_cost numeric(12,2), pharmacy_cost numeric(12,2),
        gross_subtotal numeric(12,2), discount_amount numeric(12,2), surcharge_amount numeric(12,2), settled_total numeric(12,2),
        ward_released text, issued_at timestamptz, issued_by_role text, paid_at timestamptz, paid_by_role text,
        created_at timestamptz, items jsonb
    ) on commit drop;

    insert into _seed_settled values
        (1, 'Inpatient', null, 'Arnel Corpuz', 'Non-Contagious', 'Cardiovascular Disease', 309, 'Room C3 • Bed C3-3', v_doc_santos, 600.00, 3, 'Paid', ('OR-' || to_char((current_date + -1), 'YYYY-MMDD') || '-01'), 4500.00, 600.00, 344.00, 5444.00, 1089.00, 0.00, 4355.00, 'Room C3 • Bed C3-3 (General Medical & Surgical → Available)', (((current_date + -1)::timestamp + make_time(14, 20, 0)) at time zone 'Asia/Manila'), 'Hospital Administrator', (((current_date + -1)::timestamp + make_time(14, 20, 0)) at time zone 'Asia/Manila'), 'Hospital Administrator', (((current_date + -4)::timestamp + make_time(8, 10, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-049","qty":11},{"code":"DRUG-034","qty":9},{"code":"DRUG-035","qty":7},{"code":"DRUG-012","qty":17},{"code":"DRUG-011","qty":15}]'::jsonb),
        (2, 'Inpatient', null, 'Kristine Palma', 'Contagious', 'Infectious / Respiratory', 104, 'Room A2 • Bed A2-2', v_doc_luna, 600.00, 6, 'Paid', ('OR-' || to_char((current_date + -1), 'YYYY-MMDD') || '-02'), 22800.00, 600.00, 977.00, 24377.00, 2438.00, 0.00, 21939.00, 'Room A2 • Bed A2-2 (Isolation ICU → Available)', (((current_date + -1)::timestamp + make_time(11, 5, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -1)::timestamp + make_time(11, 5, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -7)::timestamp + make_time(8, 11, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-002","qty":6},{"code":"DRUG-055","qty":12},{"code":"DRUG-018","qty":5},{"code":"DRUG-016","qty":10}]'::jsonb),
        (3, 'Inpatient', null, 'Efren Abad', 'Non-Contagious', 'General Surgery', 309, 'Room C3 • Bed C3-3', v_doc_cruz, 750.00, 4, 'Paid', ('OR-' || to_char((current_date + -2), 'YYYY-MMDD') || '-01'), 6000.00, 750.00, 667.00, 7417.00, 371.00, 0.00, 7046.00, 'Room C3 • Bed C3-3 (General Medical & Surgical → Available)', (((current_date + -2)::timestamp + make_time(15, 40, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -2)::timestamp + make_time(15, 40, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -6)::timestamp + make_time(8, 12, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-006","qty":9},{"code":"DRUG-025","qty":5},{"code":"DRUG-033","qty":4}]'::jsonb),
        (4, 'Inpatient', null, 'Baby Quirino Sy', 'Non-Contagious', 'Pediatric Care', 404, 'Room D2 • Bed D2-2', v_doc_reyes, 500.00, 1, 'Paid', ('OR-' || to_char((current_date + -2), 'YYYY-MMDD') || '-02'), 1200.00, 500.00, 352.00, 2052.00, 0.00, 0.00, 2052.00, 'Room D2 • Bed D2-2 (Pediatrics & Maternity Ward → Available)', (((current_date + -2)::timestamp + make_time(9, 30, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -2)::timestamp + make_time(9, 30, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -3)::timestamp + make_time(8, 13, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-045","qty":8},{"code":"DRUG-040","qty":9},{"code":"DRUG-016","qty":13},{"code":"DRUG-038","qty":1}]'::jsonb),
        (5, 'Inpatient', null, 'Hazel Aquino', 'Non-Contagious', 'OB-GYN / Maternity', 404, 'Room D2 • Bed D2-2', v_doc_reyes, 500.00, 1, 'Paid', ('OR-' || to_char((current_date + -3), 'YYYY-MMDD') || '-01'), 1200.00, 500.00, 467.00, 2167.00, 217.00, 0.00, 1950.00, 'Room D2 • Bed D2-2 (Pediatrics & Maternity Ward → Available)', (((current_date + -3)::timestamp + make_time(13, 15, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -3)::timestamp + make_time(13, 15, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -4)::timestamp + make_time(8, 14, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-030","qty":6},{"code":"DRUG-041","qty":26},{"code":"DRUG-005","qty":3},{"code":"DRUG-029","qty":4}]'::jsonb),
        (6, 'Inpatient', null, 'Noel Torres', 'Non-Contagious', 'Internal Medicine', 309, 'Room C3 • Bed C3-3', v_doc_luna, 600.00, 5, 'Paid', ('OR-' || to_char((current_date + -3), 'YYYY-MMDD') || '-02'), 7500.00, 600.00, 474.50, 8574.50, 1715.00, 0.00, 6859.50, 'Room C3 • Bed C3-3 (General Medical & Surgical → Available)', (((current_date + -3)::timestamp + make_time(16, 10, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -3)::timestamp + make_time(16, 10, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -8)::timestamp + make_time(8, 15, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-010","qty":24},{"code":"DRUG-015","qty":1},{"code":"DRUG-007","qty":7}]'::jsonb),
        (7, 'Inpatient', null, 'Jericho Lopez', 'Contagious', 'Vector-Borne (Dengue/Viral)', 203, 'Room B1 • Bed B1-3', v_doc_luna, 600.00, 4, 'Paid', ('OR-' || to_char((current_date + -4), 'YYYY-MMDD') || '-01'), 8000.00, 600.00, 510.00, 9110.00, 0.00, 0.00, 9110.00, 'Room B1 • Bed B1-3 (Infectious Isolation Ward → Available)', (((current_date + -4)::timestamp + make_time(10, 45, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -4)::timestamp + make_time(10, 45, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -8)::timestamp + make_time(8, 16, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-023","qty":5},{"code":"DRUG-008","qty":3}]'::jsonb),
        (8, 'Inpatient', null, 'Efren Tolentino', 'Non-Contagious', 'Cardiovascular Disease', 309, 'Room C3 • Bed C3-3', v_doc_santos, 600.00, 2, 'Paid', ('OR-' || to_char((current_date + -5), 'YYYY-MMDD') || '-01'), 3000.00, 600.00, 470.50, 4070.50, 204.00, 0.00, 3866.50, 'Room C3 • Bed C3-3 (General Medical & Surgical → Available)', (((current_date + -5)::timestamp + make_time(14, 5, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -5)::timestamp + make_time(14, 5, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -7)::timestamp + make_time(8, 17, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-048","qty":18},{"code":"DRUG-049","qty":10},{"code":"DRUG-012","qty":11},{"code":"DRUG-011","qty":17},{"code":"DRUG-013","qty":8}]'::jsonb),
        (9, 'Inpatient', null, 'Jaime Uy', 'Contagious', 'Infectious / Respiratory', 104, 'Room A2 • Bed A2-2', v_doc_luna, 600.00, 2, 'Paid', ('OR-' || to_char((current_date + -6), 'YYYY-MMDD') || '-01'), 7600.00, 600.00, 1307.00, 9507.00, 951.00, 0.00, 8556.00, 'Room A2 • Bed A2-2 (Isolation ICU → Available)', (((current_date + -6)::timestamp + make_time(12, 25, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -6)::timestamp + make_time(12, 25, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -8)::timestamp + make_time(8, 18, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-060","qty":6},{"code":"DRUG-031","qty":4},{"code":"DRUG-005","qty":5},{"code":"DRUG-023","qty":6},{"code":"DRUG-055","qty":12}]'::jsonb),
        (10, 'Outpatient', null, 'Salvador Flores', 'Non-Contagious', 'Cardiology Consultation', null, 'Triage • 09:00 AM', v_doc_santos, 600.00, 0, 'Paid', ('OR-' || to_char((current_date + -1), 'YYYY-MMDD') || '-03'), 0.00, 600.00, 0.00, 600.00, 0.00, 0.00, 600.00, 'Triage • 09:00 AM', (((current_date + -1)::timestamp + make_time(9, 59, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -1)::timestamp + make_time(9, 59, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -1)::timestamp + make_time(8, 40, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (11, 'Outpatient', null, 'Joselito Alcantara', 'Non-Contagious', 'Post-operative Check-up', null, 'Triage • 10:00 AM', v_doc_cruz, 750.00, 0, 'Paid', ('OR-' || to_char((current_date + -1), 'YYYY-MMDD') || '-04'), 0.00, 750.00, 120.00, 870.00, 174.00, 0.00, 696.00, 'Triage • 10:00 AM', (((current_date + -1)::timestamp + make_time(11, 35, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -1)::timestamp + make_time(11, 35, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -1)::timestamp + make_time(10, 15, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-062","qty":1}]'::jsonb),
        (12, 'Outpatient', null, 'Rhea Concepcion', 'Non-Contagious', 'Immunization Visit', null, 'Triage • 11:00 AM', v_doc_reyes, 500.00, 0, 'Paid', ('OR-' || to_char((current_date + -1), 'YYYY-MMDD') || '-05'), 0.00, 500.00, 72.00, 572.00, 0.00, 0.00, 572.00, 'Triage • 11:00 AM', (((current_date + -1)::timestamp + make_time(14, 25, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -1)::timestamp + make_time(14, 25, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -1)::timestamp + make_time(13, 5, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-040","qty":6}]'::jsonb),
        (13, 'Outpatient', null, 'Hazel Fernandez', 'Non-Contagious', 'Diabetes Follow-up', null, 'Triage • 01:00 PM', v_doc_luna, 600.00, 0, 'Paid', ('OR-' || to_char((current_date + -2), 'YYYY-MMDD') || '-03'), 0.00, 600.00, 0.00, 600.00, 120.00, 0.00, 480.00, 'Triage • 01:00 PM', (((current_date + -2)::timestamp + make_time(10, 59, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -2)::timestamp + make_time(10, 59, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -2)::timestamp + make_time(9, 50, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (14, 'Outpatient', null, 'Baby Bayani Gatchalian', 'Non-Contagious', 'Pediatrics Consultation', null, 'Triage • 02:00 PM', v_doc_reyes, 500.00, 0, 'Paid', ('OR-' || to_char((current_date + -2), 'YYYY-MMDD') || '-04'), 0.00, 500.00, 72.00, 572.00, 0.00, 0.00, 572.00, 'Triage • 02:00 PM', (((current_date + -2)::timestamp + make_time(15, 30, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -2)::timestamp + make_time(15, 30, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -2)::timestamp + make_time(14, 10, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-040","qty":6}]'::jsonb),
        (15, 'Outpatient', null, 'Carmen Sarmiento', 'Non-Contagious', 'Hypertension Follow-up', null, 'Triage • 03:00 PM', v_doc_santos, 600.00, 0, 'Paid', ('OR-' || to_char((current_date + -3), 'YYYY-MMDD') || '-03'), 0.00, 600.00, 75.00, 675.00, 68.00, 0.00, 607.00, 'Triage • 03:00 PM', (((current_date + -3)::timestamp + make_time(13, 50, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -3)::timestamp + make_time(13, 50, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -3)::timestamp + make_time(12, 30, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-034","qty":30}]'::jsonb),
        (16, 'Outpatient', null, 'Rosario Rivera', 'Non-Contagious', 'Annual Executive Check-up', null, 'Triage • 04:00 PM', v_doc_luna, 600.00, 0, 'Paid', ('OR-' || to_char((current_date + -4), 'YYYY-MMDD') || '-02'), 0.00, 600.00, 0.00, 600.00, 0.00, 0.00, 600.00, 'Triage • 04:00 PM', (((current_date + -4)::timestamp + make_time(9, 45, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -4)::timestamp + make_time(9, 45, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -4)::timestamp + make_time(8, 25, 0)) at time zone 'Asia/Manila'), '[]'::jsonb),
        (17, 'Outpatient', null, 'Mercedes Bautista', 'Non-Contagious', 'Wound Care & Dressing', null, 'Triage • 09:00 AM', v_doc_cruz, 750.00, 0, 'Paid', ('OR-' || to_char((current_date + -5), 'YYYY-MMDD') || '-02'), 0.00, 750.00, 84.00, 834.00, 42.00, 0.00, 792.00, 'Triage • 09:00 AM', (((current_date + -5)::timestamp + make_time(16, 20, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -5)::timestamp + make_time(16, 20, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -5)::timestamp + make_time(15, 0, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-033","qty":3}]'::jsonb),
        (18, 'Walk-In OTC', 'OTC-0994', 'Christian Ignacio (OTC-0994)', 'N/A', 'Over-the-Counter Pharmacy Purchase', null, 'Pharmacy Counter • OTC-0994', null, 0.00, 0, 'Paid', ('OR-' || to_char(current_date, 'YYYY-MMDD') || '-01'), 0.00, 0.00, 440.00, 440.00, 0.00, 0.00, 440.00, 'Pharmacy Counter • OTC-0994', ((current_date::timestamp + make_time(10, 10, 0)) at time zone 'Asia/Manila'), 'Hospital Administrator', ((current_date::timestamp + make_time(10, 10, 0)) at time zone 'Asia/Manila'), 'Hospital Administrator', ((current_date::timestamp + make_time(9, 5, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-014","qty":1},{"code":"DRUG-010","qty":30}]'::jsonb),
        (19, 'Walk-In OTC', 'OTC-0995', 'Lorenzo Katigbak (OTC-0995)', 'N/A', 'Over-the-Counter Pharmacy Purchase', null, 'Pharmacy Counter • OTC-0995', null, 0.00, 0, 'Paid', ('OR-' || to_char((current_date + -1), 'YYYY-MMDD') || '-06'), 0.00, 0.00, 52.50, 52.50, 11.00, 0.00, 41.50, 'Pharmacy Counter • OTC-0995', (((current_date + -1)::timestamp + make_time(11, 10, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -1)::timestamp + make_time(11, 10, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -1)::timestamp + make_time(10, 5, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-001","qty":30}]'::jsonb),
        (20, 'Walk-In OTC', 'OTC-0996', 'Benjamin Ilagan (OTC-0996)', 'N/A', 'Over-the-Counter Pharmacy Purchase', null, 'Pharmacy Counter • OTC-0996', null, 0.00, 0, 'Paid', ('OR-' || to_char((current_date + -2), 'YYYY-MMDD') || '-05'), 0.00, 0.00, 166.00, 166.00, 0.00, 0.00, 166.00, 'Pharmacy Counter • OTC-0996', (((current_date + -2)::timestamp + make_time(12, 10, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -2)::timestamp + make_time(12, 10, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -2)::timestamp + make_time(11, 5, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-043","qty":14},{"code":"DRUG-052","qty":30}]'::jsonb),
        (21, 'Walk-In OTC', 'OTC-0997', 'Imelda Abad (OTC-0997)', 'N/A', 'Over-the-Counter Pharmacy Purchase', null, 'Pharmacy Counter • OTC-0997', null, 0.00, 0, 'Paid', ('OR-' || to_char((current_date + -3), 'YYYY-MMDD') || '-04'), 0.00, 0.00, 105.00, 105.00, 21.00, 0.00, 84.00, 'Pharmacy Counter • OTC-0997', (((current_date + -3)::timestamp + make_time(13, 10, 0)) at time zone 'Asia/Manila'), 'Hospital Administrator', (((current_date + -3)::timestamp + make_time(13, 10, 0)) at time zone 'Asia/Manila'), 'Hospital Administrator', (((current_date + -3)::timestamp + make_time(12, 5, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-012","qty":30}]'::jsonb),
        (22, 'Walk-In OTC', 'OTC-0998', 'Teresita Manalo (OTC-0998)', 'N/A', 'Over-the-Counter Pharmacy Purchase', null, 'Pharmacy Counter • OTC-0998', null, 0.00, 0, 'Paid', ('OR-' || to_char(current_date, 'YYYY-MMDD') || '-02'), 0.00, 0.00, 126.00, 126.00, 0.00, 0.00, 126.00, 'Pharmacy Counter • OTC-0998', ((current_date::timestamp + make_time(14, 10, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', ((current_date::timestamp + make_time(14, 10, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', ((current_date::timestamp + make_time(13, 5, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-047","qty":20},{"code":"DRUG-045","qty":8}]'::jsonb),
        (23, 'Walk-In OTC', 'OTC-0999', 'Juan Maglaya (OTC-0999)', 'N/A', 'Over-the-Counter Pharmacy Purchase', null, 'Pharmacy Counter • OTC-0999', null, 0.00, 0, 'Paid', ('OR-' || to_char((current_date + -1), 'YYYY-MMDD') || '-07'), 0.00, 0.00, 170.00, 170.00, 34.00, 0.00, 136.00, 'Pharmacy Counter • OTC-0999', (((current_date + -1)::timestamp + make_time(10, 10, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -1)::timestamp + make_time(10, 10, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -1)::timestamp + make_time(9, 5, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-016","qty":10},{"code":"DRUG-055","qty":10}]'::jsonb),
        (24, 'Inpatient', null, 'Marilou De Guzman', 'Contagious', 'Isolation Critical', 104, 'Room A2 • Bed A2-2', v_doc_luna, 600.00, 6, 'Promissory Note', ('OR-' || to_char((current_date + -1), 'YYYY-MMDD') || '-08'), 22800.00, 600.00, 4332.00, 27732.00, 2773.00, 250.00, 25209.00, 'Room A2 • Bed A2-2 (Isolation ICU → Available)', (((current_date + -1)::timestamp + make_time(17, 5, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', null, null, (((current_date + -7)::timestamp + make_time(8, 20, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-017","qty":5},{"code":"DRUG-028","qty":6},{"code":"DRUG-023","qty":9}]'::jsonb),
        (25, 'Inpatient', null, 'Lorenzo Navarro', 'Contagious', 'Infectious / Respiratory', 104, 'Room A2 • Bed A2-2', v_doc_luna, 600.00, 2, 'Promissory Note', ('OR-' || to_char((current_date + -2), 'YYYY-MMDD') || '-06'), 7600.00, 600.00, 505.00, 8705.00, 0.00, 200.00, 8905.00, 'Room A2 • Bed A2-2 (Isolation ICU → Available)', (((current_date + -2)::timestamp + make_time(12, 30, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', null, null, (((current_date + -4)::timestamp + make_time(8, 21, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-016","qty":11},{"code":"DRUG-023","qty":5},{"code":"DRUG-018","qty":4},{"code":"DRUG-031","qty":3}]'::jsonb),
        (26, 'Inpatient', null, 'Gloria Palma', 'Non-Contagious', 'Cardiovascular Disease', 309, 'Room C3 • Bed C3-3', v_doc_santos, 600.00, 3, 'Promissory Note', ('OR-' || to_char((current_date + -3), 'YYYY-MMDD') || '-05'), 4500.00, 600.00, 442.00, 5542.00, 1108.00, 0.00, 4434.00, 'Room C3 • Bed C3-3 (General Medical & Surgical → Available)', (((current_date + -3)::timestamp + make_time(10, 15, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', null, null, (((current_date + -6)::timestamp + make_time(8, 22, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-035","qty":9},{"code":"DRUG-034","qty":12},{"code":"DRUG-013","qty":6},{"code":"DRUG-048","qty":14},{"code":"DRUG-049","qty":14}]'::jsonb),
        (27, 'Inpatient', null, 'Teresita Mercado', 'Non-Contagious', 'General Surgery', 309, 'Room C3 • Bed C3-3', v_doc_cruz, 750.00, 6, 'Promissory Note', ('OR-' || to_char((current_date + -4), 'YYYY-MMDD') || '-03'), 9000.00, 750.00, 964.00, 10714.00, 536.00, 300.00, 10478.00, 'Room C3 • Bed C3-3 (General Medical & Surgical → Available)', (((current_date + -4)::timestamp + make_time(14, 45, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', null, null, (((current_date + -10)::timestamp + make_time(8, 23, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-026","qty":6},{"code":"DRUG-025","qty":4},{"code":"DRUG-062","qty":1},{"code":"DRUG-032","qty":6},{"code":"DRUG-033","qty":4}]'::jsonb),
        (28, 'Inpatient', null, 'Felicidad Lacson', 'Non-Contagious', 'OB-GYN / Maternity', 404, 'Room D2 • Bed D2-2', v_doc_reyes, 500.00, 2, 'Promissory Note', ('OR-' || to_char((current_date + -5), 'YYYY-MMDD') || '-03'), 2400.00, 500.00, 237.25, 3137.25, 314.00, 0.00, 2823.25, 'Room D2 • Bed D2-2 (Pediatrics & Maternity Ward → Available)', (((current_date + -5)::timestamp + make_time(11, 0, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', null, null, (((current_date + -7)::timestamp + make_time(8, 24, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-030","qty":2},{"code":"DRUG-029","qty":2},{"code":"DRUG-001","qty":11},{"code":"DRUG-005","qty":2}]'::jsonb),
        (29, 'Inpatient', null, 'Jaime Oliveros', 'Non-Contagious', 'Internal Medicine', 309, 'Room C3 • Bed C3-3', v_doc_luna, 600.00, 5, 'Promissory Note', ('OR-' || to_char((current_date + -6), 'YYYY-MMDD') || '-02'), 7500.00, 600.00, 794.00, 8894.00, 1779.00, 150.00, 7265.00, 'Room C3 • Bed C3-3 (General Medical & Surgical → Available)', (((current_date + -6)::timestamp + make_time(15, 20, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', null, null, (((current_date + -11)::timestamp + make_time(8, 25, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-007","qty":7},{"code":"DRUG-050","qty":21},{"code":"DRUG-014","qty":1},{"code":"DRUG-024","qty":4}]'::jsonb),
        (30, 'Inpatient', null, 'Baby Joselito Vergara', 'Non-Contagious', 'Pediatric Care', 404, 'Room D2 • Bed D2-2', v_doc_reyes, 500.00, 3, 'Promissory Note', ('OR-' || to_char((current_date + -8), 'YYYY-MMDD') || '-01'), 3600.00, 500.00, 260.00, 4360.00, 0.00, 100.00, 4460.00, 'Room D2 • Bed D2-2 (Pediatrics & Maternity Ward → Available)', (((current_date + -8)::timestamp + make_time(9, 35, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', null, null, (((current_date + -11)::timestamp + make_time(8, 26, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-039","qty":2},{"code":"DRUG-040","qty":6},{"code":"DRUG-045","qty":4}]'::jsonb),
        (31, 'Inpatient', null, 'Liza Lacson', 'Contagious', 'Vector-Borne (Dengue/Viral)', 203, 'Room B1 • Bed B1-3', v_doc_luna, 600.00, 2, 'Paid', ('OR-' || to_char((current_date + -7), 'YYYY-MMDD') || '-01'), 4000.00, 600.00, 699.00, 5299.00, 530.00, 150.00, 4919.00, 'Room B1 • Bed B1-3 (Infectious Isolation Ward → Available)', (((current_date + -7)::timestamp + make_time(13, 10, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -2)::timestamp + make_time(15, 30, 0)) at time zone 'Asia/Manila'), 'Hospital Administrator', (((current_date + -9)::timestamp + make_time(8, 27, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-008","qty":3},{"code":"DRUG-025","qty":4},{"code":"DRUG-009","qty":3},{"code":"DRUG-023","qty":4}]'::jsonb),
        (32, 'Inpatient', null, 'Thelma Dizon', 'Non-Contagious', 'Cardiovascular Disease', 309, 'Room C3 • Bed C3-3', v_doc_santos, 600.00, 3, 'Paid', ('OR-' || to_char((current_date + -9), 'YYYY-MMDD') || '-01'), 4500.00, 600.00, 369.00, 5469.00, 273.00, 0.00, 5196.00, 'Room C3 • Bed C3-3 (General Medical & Surgical → Available)', (((current_date + -9)::timestamp + make_time(10, 40, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -1)::timestamp + make_time(10, 5, 0)) at time zone 'Asia/Manila'), 'Billing & Discharge Officer', (((current_date + -12)::timestamp + make_time(8, 28, 0)) at time zone 'Asia/Manila'), '[{"code":"DRUG-012","qty":6},{"code":"DRUG-036","qty":12},{"code":"DRUG-013","qty":9},{"code":"DRUG-048","qty":9}]'::jsonb);

    for v_pt in select * from _seed_settled order by seq loop
        v_p_id := null;
        v_adm_id := null;
        v_app_id := null;

        if v_pt.visit_type = 'Inpatient' then
            insert into public.patients (full_name) values (v_pt.name) returning id into v_p_id;
            insert into public.admissions (
                patient_id, bed_id, attending_doctor_id, contagious_status, illness_category, stay_days, admitted_at, discharged_at
            ) values (
                v_p_id, v_pt.bed_id, v_pt.doc_id, v_pt.contagious, v_pt.illness, v_pt.days, v_pt.created_at, v_pt.issued_at
            ) returning id into v_adm_id;
        elsif v_pt.visit_type = 'Outpatient' then
            insert into public.patients (full_name) values (v_pt.name) returning id into v_p_id;
            insert into public.appointments (
                patient_id, doctor_id, appointment_date, time_slot, status, settled_at, created_at
            ) values (
                v_p_id, v_pt.doc_id, (v_pt.created_at at time zone 'Asia/Manila')::date,
                regexp_replace(v_pt.origin_label, '^Triage\s*•\s*', ''), 'Settled', v_pt.paid_at, v_pt.created_at
            ) returning id into v_app_id;
        end if;

        insert into public.billing_ledgers (
            visit_type, patient_id, admission_id, appointment_id, walkin_ticket_code,
            account_label, origin_label, clinical_note, doctor_id, doctor_fee_snapshot,
            status, or_number, room_cost, doctor_cost, pharmacy_cost, gross_subtotal,
            discount_amount, surcharge_amount, settled_total, ward_released,
            issued_at, issued_by_role, paid_at, paid_by_role, created_at
        ) values (
            v_pt.visit_type, v_p_id, v_adm_id, v_app_id, v_pt.ticket_code,
            v_pt.name, v_pt.origin_label, v_pt.illness, v_pt.doc_id, v_pt.doc_fee,
            v_pt.status, v_pt.or_number, v_pt.room_cost, v_pt.doctor_cost, v_pt.pharmacy_cost, v_pt.gross_subtotal,
            v_pt.discount_amount, v_pt.surcharge_amount, v_pt.settled_total, v_pt.ward_released,
            v_pt.issued_at, v_pt.issued_by_role, v_pt.paid_at, v_pt.paid_by_role, v_pt.created_at
        ) returning id into v_ldg_id;

        if jsonb_array_length(v_pt.items) > 0 then
            insert into public.prescription_items (
                billing_ledger_id, medication_id, batch_id, drug_name_snapshot, dosage_form_snapshot, qty, unit_price_snapshot, dispensed_at
            )
            select
                v_ldg_id, m.id, mb.id, m.generic_name, m.dosage_form, (it->>'qty')::integer, m.unit_price, v_pt.created_at
            from jsonb_array_elements(v_pt.items) it
            join public.medications m on m.drug_code = it->>'code'
            join public.medication_batches mb on mb.medication_id = m.id and mb.status = 'Active';
        end if;

        insert into public.payment_events (billing_ledger_id, event_type, amount, performed_by_role, created_at)
        values (
            v_ldg_id,
            case when v_pt.status = 'Paid' then 'SETTLED_PAID' else 'PROMISSORY_ISSUED' end,
            v_pt.settled_total,
            v_pt.issued_by_role,
            v_pt.issued_at
        );
    end loop;

    -- 11. Sync daily receipt counters so next live settlement receives the next sequential OR number
    insert into public.daily_receipt_counters (receipt_date, last_seq) values
        ((current_date + -9), 1),
        ((current_date + -8), 1),
        ((current_date + -7), 1),
        ((current_date + -6), 2),
        ((current_date + -5), 3),
        ((current_date + -4), 3),
        ((current_date + -3), 5),
        ((current_date + -2), 6),
        ((current_date + -1), 8),
        (current_date, 2)
    on conflict (receipt_date) do update set last_seq = greatest(public.daily_receipt_counters.last_seq, excluded.last_seq);

end $$;

commit;
