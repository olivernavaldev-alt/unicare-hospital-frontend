-- ============================================================================
-- UNICARE (Recto Medical) — verify_dba.sql (Redesign v3)
-- Non-destructive transactional DBA verification suite (BEGIN ... ROLLBACK)
-- Run in Supabase SQL Editor or via psql after full_setup.sql / seed.sql.
-- ============================================================================

begin;

-- 1. Check: Every public table (all 22 tables) has RLS enabled
do $$
declare
    v_total integer;
    v_missing integer;
begin
    select count(*)::integer,
           count(*) filter (where c.relrowsecurity = false)::integer
    into v_total, v_missing
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r';

    if v_missing > 0 then
        raise exception 'DBA CHECK FAILED: % table(s) in public lack RLS', v_missing;
    end if;
    if v_total < 21 then
        raise exception 'DBA CHECK FAILED: Expected >= 21 tables in public, found %', v_total;
    end if;
    raise notice '[PASS] All % public tables have Row-Level Security enabled.', v_total;
end $$;

-- 2. Check: Every public view uses security_invoker = true
do $$
declare
    v_bad_views integer;
begin
    select count(*)::integer into v_bad_views
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'v'
      and not exists (
          select 1
          from unnest(coalesce(c.reloptions, array[]::text[])) opt
          where opt = 'security_invoker=true'
      );

    if v_bad_views > 0 then
        raise exception 'DBA CHECK FAILED: % public view(s) missing security_invoker=true', v_bad_views;
    end if;
    raise notice '[PASS] All public views enforce security_invoker=true.';
end $$;

-- 3. Check: Every Foreign Key column in public has a leading index
do $$
declare
    v_unindexed integer;
begin
    select count(*)::integer into v_unindexed
    from pg_constraint c
    join pg_class rel on rel.oid = c.conrelid
    join pg_namespace n on n.oid = rel.relnamespace
    where n.nspname = 'public'
      and c.contype = 'f'
      and not exists (
          select 1
          from pg_index i
          where i.indrelid = c.conrelid
            and i.indisvalid
            and (string_to_array(i.indkey::text, ' ')::smallint[])[1:array_length(c.conkey, 1)] = c.conkey::smallint[]
      );

    if v_unindexed > 0 then
        raise exception 'DBA CHECK FAILED: % foreign key column(s) lack a leading index', v_unindexed;
    end if;
    raise notice '[PASS] All public foreign key columns have leading indexes.';
end $$;

-- 4. Check: v3 Master Data (5 Doctors, 11 Rooms, Room E1 RA 9439 exclusion, 26 Beds)
do $$
declare
    v_docs integer;
    v_rooms integer;
    v_beds integer;
    v_e1_ra9439 boolean;
begin
    select count(*)::integer into v_docs from public.doctors where is_active = true;
    select count(*)::integer into v_rooms from public.rooms;
    select count(*)::integer into v_beds from public.beds where is_active = true;
    select ra9439_covered into v_e1_ra9439 from public.rooms where room_code = 'E1';

    if v_docs < 5 then
        raise exception 'DBA CHECK FAILED: Expected >= 5 active doctors, found %', v_docs;
    end if;
    if v_rooms < 11 then
        raise exception 'DBA CHECK FAILED: Expected >= 11 rooms (incl. E1), found %', v_rooms;
    end if;
    if v_beds < 26 then
        raise exception 'DBA CHECK FAILED: Expected >= 26 active beds (incl. 501), found %', v_beds;
    end if;
    if v_e1_ra9439 is distinct from false then
        raise exception 'DBA CHECK FAILED: Room E1 must have ra9439_covered = false';
    end if;
    raise notice '[PASS] v3 Catalog verified: % doctors, % rooms (E1 RA 9439 excluded), % beds.', v_docs, v_rooms, v_beds;
end $$;

-- 5. Test: Isolation Hard-Lock prevents Contagious patient in Non-Contagious Room C1 (Bed 303)
do $$
declare
    v_pt_id bigint;
    v_doc_id bigint;
begin
    insert into public.patients (full_name) values ('Isolation Test Patient') returning id into v_pt_id;
    select id into v_doc_id from public.doctors limit 1;

    begin
        insert into public.admissions (patient_id, bed_id, attending_doctor_id, contagious_status, illness_category)
        values (v_pt_id, 303, v_doc_id, 'Contagious', 'Infectious / Respiratory');
        raise exception 'DBA CHECK FAILED: Contagious patient was allowed into Non-Contagious bed 303';
    exception when others then
        if sqlerrm not like 'Isolation Hard Block%' then
            raise;
        end if;
        raise notice '[PASS] Isolation hard-block rejected Contagious patient in Room C1.';
    end;
end $$;

-- 6. Test: Active-Bed Partial Unique Index blocks double-booking occupied Bed 101
do $$
declare
    v_pt_id bigint;
    v_doc_id bigint;
begin
    insert into public.patients (full_name) values ('Double Book Test Patient') returning id into v_pt_id;
    select id into v_doc_id from public.doctors limit 1;

    begin
        insert into public.admissions (patient_id, bed_id, attending_doctor_id, contagious_status, illness_category)
        values (v_pt_id, 101, v_doc_id, 'Contagious', 'Infectious / Respiratory');
        raise exception 'DBA CHECK FAILED: Occupied bed 101 allowed duplicate active admission';
    exception when unique_violation then
        raise notice '[PASS] Partial unique index rejected double-booking on Bed 101.';
    end;
end $$;

-- 7. Test: Housekeeping bed status hard-block prevents admitting to dirty Bed 501
do $$
declare
    v_pt_id bigint;
    v_doc_id bigint;
begin
    update public.beds set operational_status = 'Housekeeping' where id = 501;
    insert into public.patients (full_name) values ('Housekeeping Block Test Patient') returning id into v_pt_id;
    select id into v_doc_id from public.doctors where full_name = 'Dr. Emily Santos';

    begin
        insert into public.admissions (patient_id, bed_id, attending_doctor_id, contagious_status, illness_category)
        values (v_pt_id, 501, v_doc_id, 'Non-Contagious', 'Cardiovascular Disease');
        raise exception 'DBA CHECK FAILED: Allowed admission into Housekeeping bed 501';
    exception when others then
        if sqlerrm not like 'Hard Block Error:%Housekeeping%' then
            raise;
        end if;
        raise notice '[PASS] Housekeeping hard-block rejected admission to dirty Bed 501.';
    end;
end $$;

-- 8. Test: OPD 3/3 slot capacity trigger blocks 4th active consultation
do $$
declare
    v_doc_id bigint;
    v_pt_id bigint;
    i integer;
begin
    select id into v_doc_id from public.doctors where full_name = 'Dr. Sofia Reyes';
    for i in 1..3 loop
        insert into public.patients (full_name) values ('Slot Cap Test ' || i) returning id into v_pt_id;
        insert into public.appointments (patient_id, doctor_id, appointment_date, time_slot, status)
        values (v_pt_id, v_doc_id, current_date + 30, '09:00 AM', 'Active');
    end loop;

    insert into public.patients (full_name) values ('Slot Cap Overflow') returning id into v_pt_id;
    begin
        insert into public.appointments (patient_id, doctor_id, appointment_date, time_slot, status)
        values (v_pt_id, v_doc_id, current_date + 30, '09:00 AM', 'Active');
        raise exception 'DBA CHECK FAILED: Allowed 4th booking in 3/3 OPD slot';
    exception when others then
        if sqlerrm not like 'Scheduling Error%' then
            raise;
        end if;
        raise notice '[PASS] OPD 3/3 slot capacity cap enforced.';
    end;
end $$;

-- 9. Test: Multi-Lot FEFO allows second active lot on DRUG-001 & blocks negative stock
do $$
declare
    v_med_id bigint;
begin
    select id into v_med_id from public.medications where drug_code = 'DRUG-001';
    insert into public.medication_batches (medication_id, batch_no, stock_qty, expiry_date, status)
    values (v_med_id, 'B2026-VERIFY-FEFO', 50, current_date + 300, 'Active');

    begin
        update public.medication_batches set stock_qty = -1 where batch_no = 'B2026-VERIFY-FEFO';
        raise exception 'DBA CHECK FAILED: Negative stock_qty allowed';
    exception when check_violation then
        raise notice '[PASS] Multi-lot FEFO active batches + non-negative stock CHECK verified.';
    end;
end $$;

-- 10. Test: Billing accounting equation CHECK & RA 9439 IPD-only constraint
do $$
begin
    begin
        insert into public.billing_ledgers (
            visit_type, walkin_ticket_code, account_label, origin_label, status, or_number, invoice_number,
            room_cost, doctor_cost, pharmacy_cost, gross_subtotal, discount_amount, surcharge_amount, settled_total,
            issued_at, paid_at
        ) values (
            'Walk-In OTC', 'OTC-BAD-999', 'Bad Math Test', 'Pharmacy Counter', 'Paid', 'OR-BAD-999', 'SI-BAD-999',
            0, 0, 100, 100, 500, 0, 0, now(), now()
        );
        raise exception 'DBA CHECK FAILED: Invalid discount > gross + surcharge allowed';
    exception when check_violation then
        raise notice '[PASS] Financial accounting equation CHECK constraint enforced.';
    end;
end $$;

-- 11. Test: Soft-disposal retains historical FK integrity
do $$
declare
    v_batch_id bigint;
    v_linked_items integer;
begin
    select mb.id into v_batch_id
    from public.medications m
    join public.medication_batches mb on mb.medication_id = m.id
    where m.drug_code = 'DRUG-014' and mb.status = 'Active'
    order by mb.id asc
    limit 1;

    update public.medication_batches
    set status = 'Disposed', stock_qty = 0, disposed_at = now()
    where id = v_batch_id;

    select count(*)::integer into v_linked_items
    from public.prescription_items
    where batch_id = v_batch_id;

    if v_linked_items < 1 then
        raise exception 'DBA CHECK FAILED: Historical prescription_items link lost after soft disposal';
    end if;
    raise notice '[PASS] Soft-disposal preserved % historical prescription_items row(s).', v_linked_items;
end $$;

-- 12. Test: All seeded active IPD admissions have 3 clearance stage records
do $$
declare
    v_missing_clr integer;
begin
    select count(*)::integer into v_missing_clr
    from public.admissions ad
    where ad.discharged_at is null
      and (
          select count(*)
          from public.discharge_clearances dc
          where dc.admission_id = ad.id
      ) <> 3;

    if v_missing_clr > 0 then
        raise exception 'DBA CHECK FAILED: % active admission(s) missing 3-stage clearance records', v_missing_clr;
    end if;
    raise notice '[PASS] All active IPD admissions have 3-stage discharge clearance tracking rows.';
end $$;

rollback;
