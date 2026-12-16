begin;

-- ============================================================================
-- UNICARE (Recto Medical) — 007_redesign_v3_alignment.sql
-- Redesign-v3 Alignment Migration (Philippine Level 2 Hospital Operations):
--   * 5 Staff Roles (+ Attending Physician / Clinical) & 5th OB-GYN Specialist
--   * Rooms/Beds: 2026 rates, Private Suite E1 (ra9439_covered=false), Housekeeping
--   * Full RA 10173 MPI Patients + Soft Deactivate/Reactivate Guardrails
--   * IPD Bed Transfers (bed_transfer_segments) + 3-Stage Discharge Clearances
--   * Multi-Lot FEFO Pharmacy + CREATE RA 11534 VAT-Exempt + Lot Disposal
--   * OPD Priority/Vitals/Reschedule/Cancel (w/ Walk-In OTC Rx Retention)
--   * Unified BIR EOPT Service Invoice (SI-), Statutory Deductions, Gate Pass (GP-),
--     RA 9439 Private Suite Admin-Only Promissory Override
--   * Department-Scoped Audit Logs & Password Recovery Queue (password_reset_requests)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Staff Profiles (5 Roles) & Doctors (5 Specialists, 2026 DPRI PFs)
-- ----------------------------------------------------------------------------
alter table public.staff_profiles
    drop constraint if exists staff_profiles_role_chk,
    drop constraint if exists staff_profiles_role_check;

alter table public.staff_profiles
    add constraint staff_profiles_role_chk check (
        role in (
            'Hospital Administrator',
            'Front Desk & Admissions Staff',
            'Attending Physician / Clinical',
            'Hospital Pharmacist',
            'Billing & Discharge Officer'
        )
    );

alter table public.staff_profiles
    add column if not exists doctor_id bigint references public.doctors(id) on delete set null,
    add column if not exists prc_license text;

create index if not exists staff_profiles_doctor_id_idx
    on public.staff_profiles (doctor_id);

alter table public.doctors
    add column if not exists prc_license text,
    add column if not exists philhealth_acc text,
    add column if not exists is_vat_registered boolean not null default false;

-- Align 2026 DPRI specialist fees and credentials + upsert 5th specialist (OB-GYN)
update public.doctors
set consultation_fee = 1200.00,
    prc_license = coalesce(prc_license, 'PRC-0118422'),
    philhealth_acc = coalesce(philhealth_acc, 'PHIC-1402-8821'),
    is_vat_registered = false
where full_name = 'Dr. Emily Santos';

update public.doctors
set consultation_fee = 1000.00,
    prc_license = coalesce(prc_license, 'PRC-0124910'),
    philhealth_acc = coalesce(philhealth_acc, 'PHIC-1402-9034'),
    is_vat_registered = false
where full_name = 'Dr. Marcus Cruz';

update public.doctors
set consultation_fee = 800.00,
    prc_license = coalesce(prc_license, 'PRC-0131045'),
    philhealth_acc = coalesce(philhealth_acc, 'PHIC-1402-7740'),
    is_vat_registered = false
where full_name = 'Dr. Sofia Reyes';

update public.doctors
set consultation_fee = 800.00,
    prc_license = coalesce(prc_license, 'PRC-0109531'),
    philhealth_acc = coalesce(philhealth_acc, 'PHIC-1402-6612'),
    is_vat_registered = false
where full_name = 'Dr. Antonio Luna';

insert into public.doctors (full_name, specialty, consultation_fee, prc_license, philhealth_acc, is_vat_registered, is_active)
values ('Dr. Carmela Mendoza', 'OB-GYN', 900.00, 'PRC-0142890', 'PHIC-1402-9510', false, true)
on conflict (full_name) do update
set specialty = excluded.specialty,
    consultation_fee = excluded.consultation_fee,
    prc_license = excluded.prc_license,
    philhealth_acc = excluded.philhealth_acc,
    is_vat_registered = excluded.is_vat_registered,
    is_active = true;

-- Point OB-GYN / Maternity suggested doctor to Dr. Carmela Mendoza if present
update public.illness_categories
set suggested_doctor_id = (select id from public.doctors where full_name = 'Dr. Carmela Mendoza' limit 1)
where category_name = 'OB-GYN / Maternity'
  and exists (select 1 from public.doctors where full_name = 'Dr. Carmela Mendoza');

-- ----------------------------------------------------------------------------
-- 2. Rooms & Beds (RA 9439 Coverage, 2026 Rates, Room E1, Housekeeping Status)
-- ----------------------------------------------------------------------------
alter table public.rooms
    add column if not exists room_tier text not null default 'General Ward',
    add column if not exists ra9439_covered boolean not null default true;

update public.rooms set ward_type = 'Isolation ICU', room_tier = 'Isolation ICU', ra9439_covered = true, daily_rate = 6500.00
where room_code in ('A1', 'A2');

update public.rooms set ward_type = 'Infectious Isolation Ward', room_tier = 'Isolation Ward', ra9439_covered = true, daily_rate = 3200.00
where room_code in ('B1', 'B2');

update public.rooms set ward_type = 'General Medical & Surgical', room_tier = 'General Ward', ra9439_covered = true, daily_rate = 1800.00
where room_code in ('C1', 'C2', 'C3');

update public.rooms set ward_type = 'Pediatrics & Maternity Ward', room_tier = 'Semi-Private', ra9439_covered = true, daily_rate = 1600.00
where room_code in ('D1', 'D2', 'D3');

insert into public.rooms (room_code, room_name, ward_type, room_tier, ra9439_covered, contagious_status, daily_rate)
values ('E1', 'Room E1', 'Private Single Suite', 'Private Room', false, 'Non-Contagious'::text, 3800.00)
on conflict (room_code) do update
set room_name = excluded.room_name,
    ward_type = excluded.ward_type,
    room_tier = excluded.room_tier,
    ra9439_covered = excluded.ra9439_covered,
    contagious_status = excluded.contagious_status,
    daily_rate = excluded.daily_rate;

-- Link Room E1 to all seeded Non-Contagious illnesses
insert into public.room_allowed_illnesses (room_id, illness_category)
select r.id, ic.category_name
from public.rooms r
join public.illness_categories ic on ic.contagious_status = 'Non-Contagious'::text
where r.room_code = 'E1'
on conflict do nothing;

-- Ensure Bed E1-1 (id=501) exists when Room E1 exists
insert into public.beds (id, room_id, bed_label, is_active)
select 501, r.id, 'Bed E1-1', true
from public.rooms r
where r.room_code = 'E1'
  and not exists (select 1 from public.beds b where b.id = 501 or b.bed_label = 'Bed E1-1');

select setval(
    pg_get_serial_sequence('public.beds', 'id'),
    greatest((select coalesce(max(id), 1) from public.beds), 501),
    true
);

alter table public.beds
    add column if not exists operational_status text not null default 'Available';

alter table public.beds
    drop constraint if exists beds_operational_status_chk;

alter table public.beds
    add constraint beds_operational_status_chk check (
        operational_status in ('Available', 'Occupied', 'Housekeeping')
    );

-- Sync operational_status for active admissions
update public.beds b
set operational_status = case
    when exists (select 1 from public.admissions a where a.bed_id = b.id and a.discharged_at is null) then 'Occupied'
    when b.operational_status = 'Occupied' then 'Available'
    else b.operational_status
end;

-- ----------------------------------------------------------------------------
-- 3. MPI Patients (RA 10173 & PhilHealth Demographics)
-- ----------------------------------------------------------------------------
alter table public.patients
    add column if not exists dob date,
    add column if not exists sex text,
    add column if not exists civil_status text not null default 'Single',
    add column if not exists mobile text,
    add column if not exists address text,
    add column if not exists emergency_contact text,
    add column if not exists philhealth_pin text,
    add column if not exists discount_category text not null default 'None',
    add column if not exists discount_id text,
    add column if not exists blood_type text not null default 'Unknown',
    add column if not exists allergies text not null default 'None Known',
    add column if not exists remarks text,
    add column if not exists is_active boolean not null default true,
    add column if not exists data_privacy_consent_at timestamptz,
    add column if not exists updated_at timestamptz not null default now();

alter table public.patients
    drop constraint if exists patients_sex_chk;
alter table public.patients
    add constraint patients_sex_chk check (sex is null or sex in ('Male', 'Female', 'Other'));

alter table public.patients
    drop constraint if exists patients_discount_category_chk;
alter table public.patients
    add constraint patients_discount_category_chk check (discount_category in ('None', 'Senior Citizen', 'PWD'));

drop trigger if exists trg_patients_updated_at on public.patients;
create trigger trg_patients_updated_at
    before update on public.patients
    for each row execute function public.fn_set_updated_at();

create unique index if not exists patients_norm_name_dob_uniq
    on public.patients (normalized_name, dob)
    where dob is not null;

-- ----------------------------------------------------------------------------
-- 4. IPD Admissions, Bed Transfer Segments & 3-Stage Discharge Clearances
-- ----------------------------------------------------------------------------
alter table public.admissions
    add column if not exists chief_complaint text,
    add column if not exists admission_icd10 text,
    add column if not exists final_icd10 text,
    add column if not exists discharge_disposition text,
    add column if not exists admission_remarks text;

create unique index if not exists admissions_one_active_per_patient_uniq
    on public.admissions (patient_id)
    where discharged_at is null;

create table if not exists public.bed_transfer_segments (
    id bigint generated always as identity primary key,
    admission_id bigint not null references public.admissions(id) on delete restrict,
    from_bed_id bigint not null references public.beds(id) on delete restrict,
    to_bed_id bigint not null references public.beds(id) on delete restrict,
    from_room_name text not null check (char_length(trim(from_room_name)) > 0),
    from_bed_label text not null check (char_length(trim(from_bed_label)) > 0),
    from_ward_type text not null check (char_length(trim(from_ward_type)) > 0),
    from_daily_rate numeric(10,2) not null check (from_daily_rate > 0),
    days_in_from_bed integer not null constraint bed_transfer_days_chk check (days_in_from_bed >= 0 and days_in_from_bed <= 365),
    frozen_charge numeric(12,2) generated always as (round((days_in_from_bed * from_daily_rate)::numeric, 2)) stored,
    to_room_name text not null check (char_length(trim(to_room_name)) > 0),
    to_bed_label text not null check (char_length(trim(to_bed_label)) > 0),
    icd10_snapshot text,
    reason text not null default '',
    transferred_by uuid references public.staff_profiles(id) on delete set null,
    transferred_by_username text,
    transferred_at timestamptz not null default now()
);

create index if not exists bed_transfer_segments_admission_id_idx on public.bed_transfer_segments (admission_id);
create index if not exists bed_transfer_segments_from_bed_id_idx on public.bed_transfer_segments (from_bed_id);
create index if not exists bed_transfer_segments_to_bed_id_idx on public.bed_transfer_segments (to_bed_id);
create index if not exists bed_transfer_segments_transferred_by_idx on public.bed_transfer_segments (transferred_by);

create table if not exists public.discharge_clearances (
    id bigint generated always as identity primary key,
    admission_id bigint not null references public.admissions(id) on delete cascade,
    stage text not null constraint discharge_clearances_stage_chk check (stage in ('clinical', 'pharmacy', 'billing')),
    status text not null default 'Pending' constraint discharge_clearances_status_chk check (status in ('Pending', 'Cleared', 'Overridden')),
    signed_by_staff_id uuid references public.staff_profiles(id) on delete set null,
    signed_by_name text,
    signed_by_role text,
    prc_license text,
    remarks text not null default '',
    signed_at timestamptz,
    updated_at timestamptz not null default now(),
    constraint discharge_clearances_admission_stage_uniq unique (admission_id, stage)
);

create index if not exists discharge_clearances_signed_by_idx on public.discharge_clearances (signed_by_staff_id);

drop trigger if exists trg_discharge_clearances_updated_at on public.discharge_clearances;
create trigger trg_discharge_clearances_updated_at
    before update on public.discharge_clearances
    for each row execute function public.fn_set_updated_at();

-- Backfill initial Pending/Cleared rows for any existing admissions lacking clearance records
insert into public.discharge_clearances (admission_id, stage, status, signed_by_name, signed_by_role, remarks, signed_at)
select
    ad.id,
    st.stage,
    case when ad.discharged_at is null then 'Pending' else 'Cleared' end,
    case when ad.discharged_at is null then null else 'Legacy Migration' end,
    case when ad.discharged_at is null then null else 'Hospital Administrator' end,
    case when ad.discharged_at is null then '' else 'Discharged prior to v3 clearance tracking.' end,
    ad.discharged_at
from public.admissions ad
cross join (values ('clinical'), ('pharmacy'), ('billing')) as st(stage)
on conflict (admission_id, stage) do nothing;

-- ----------------------------------------------------------------------------
-- 5. Central Pharmacy Multi-Lot FEFO & CREATE RA 11534 VAT-Exempt Flags
-- ----------------------------------------------------------------------------
alter table public.medications
    add column if not exists is_vat_exempt_create boolean not null default false,
    add column if not exists fda_cpr text;

-- Replace 1-active-batch-per-drug index with multi-lot FEFO (medication_id + batch_no)
drop index if exists public.medication_batches_one_active_uniq;
create unique index if not exists medication_batches_active_lot_uniq
    on public.medication_batches (medication_id, upper(trim(batch_no)))
    where status = 'Active';

-- Align 2026 DOH DPRI pricing & CREATE VAT-exempt flags on existing seeded drugs
update public.medications set unit_price = 5.00, fda_cpr = coalesce(fda_cpr, 'DRP-4821') where drug_code = 'DRUG-001';
update public.medications set unit_price = 15.00, fda_cpr = coalesce(fda_cpr, 'DRP-5109') where drug_code = 'DRUG-003';
update public.medications set unit_price = 280.00 where drug_code = 'DRUG-005';
update public.medications set unit_price = 220.00 where drug_code = 'DRUG-008';
update public.medications set unit_price = 6.50, is_vat_exempt_create = true where drug_code = 'DRUG-010';
update public.medications set unit_price = 12.00, is_vat_exempt_create = true where drug_code = 'DRUG-011';
update public.medications set unit_price = 8.00, is_vat_exempt_create = true where drug_code = 'DRUG-012';
update public.medications set is_vat_exempt_create = true where drug_code in ('DRUG-014', 'DRUG-015', 'DRUG-035', 'DRUG-048', 'DRUG-049', 'DRUG-050', 'DRUG-051');
update public.medications set unit_price = 35.00 where drug_code = 'DRUG-016';
update public.medications set unit_price = 145.00 where drug_code = 'DRUG-023';
update public.medications set unit_price = 155.00 where drug_code in ('DRUG-024', 'DRUG-025');
update public.medications set unit_price = 140.00 where drug_code = 'DRUG-026';
update public.medications set unit_price = 65.00 where drug_code = 'DRUG-031';
update public.medications set unit_price = 120.00 where drug_code = 'DRUG-033';
update public.medications set unit_price = 28.00 where drug_code = 'DRUG-035';
update public.medications set unit_price = 48.00 where drug_code = 'DRUG-042';
update public.medications set unit_price = 10.00 where drug_code = 'DRUG-044';

alter table public.prescription_items
    add column if not exists batch_no_snapshot text,
    add column if not exists expiry_date_snapshot date,
    add column if not exists is_vat_exempt_create_snapshot boolean not null default false;

update public.prescription_items pi
set batch_no_snapshot = coalesce(pi.batch_no_snapshot, mb.batch_no),
    expiry_date_snapshot = coalesce(pi.expiry_date_snapshot, mb.expiry_date),
    is_vat_exempt_create_snapshot = m.is_vat_exempt_create
from public.medication_batches mb
join public.medications m on m.id = mb.medication_id
where mb.id = pi.batch_id
  and pi.batch_no_snapshot is null;

alter table public.stock_movements
    add column if not exists qty_before integer;

alter table public.stock_movements
    drop constraint if exists stock_movements_type_chk,
    drop constraint if exists stock_movements_movement_type_check;

alter table public.stock_movements
    add constraint stock_movements_type_chk check (
        movement_type in (
            'INITIAL_SEED',
            'INITIAL_FEFO_LOT',
            'ADD_STOCK',
            'ADD_BATCH_LOT',
            'RESTOCK_EDIT',
            'STOCK_ADJUST',
            'CSV_IMPORT',
            'CSV_RESTOCK',
            'DISPENSE',
            'EXPIRED_DISPOSAL'
        )
    );

-- ----------------------------------------------------------------------------
-- 6. Outpatient Triage (OPD) Priority, Vitals & Cancellation Metadata
-- ----------------------------------------------------------------------------
alter table public.appointments
    add column if not exists priority text not null default 'Routine',
    add column if not exists chief_complaint text,
    add column if not exists vitals_bp text,
    add column if not exists vitals_temp text,
    add column if not exists vitals_hr text,
    add column if not exists cancellation_reason_code text,
    add column if not exists cancellation_reason text,
    add column if not exists cancelled_by uuid references public.staff_profiles(id) on delete set null,
    add column if not exists cancelled_by_label text,
    add column if not exists cancelled_at timestamptz;

alter table public.appointments
    drop constraint if exists appointments_priority_chk;

alter table public.appointments
    add constraint appointments_priority_chk check (
        priority in ('Routine', 'Priority / Senior-PWD', 'Urgent')
    );

create index if not exists appointments_cancelled_by_idx
    on public.appointments (cancelled_by);

-- ----------------------------------------------------------------------------
-- 7. Unified Statutory Billing, BIR EOPT Service Invoice, RA 9439 & Gate Pass
-- ----------------------------------------------------------------------------
alter table public.billing_ledgers
    add column if not exists invoice_number text unique,
    add column if not exists gate_pass_code text unique,
    add column if not exists vatable_gross numeric(12,2) check (vatable_gross is null or vatable_gross >= 0),
    add column if not exists vat_exempt_gross numeric(12,2) check (vat_exempt_gross is null or vat_exempt_gross >= 0),
    add column if not exists discount_type text not null default 'None',
    add column if not exists discount_id_no text,
    add column if not exists vat_exempt_amount numeric(12,2) not null default 0 check (vat_exempt_amount >= 0),
    add column if not exists statutory_discount_amount numeric(12,2) not null default 0 check (statutory_discount_amount >= 0),
    add column if not exists philhealth_case_code text not null default 'NONE',
    add column if not exists philhealth_deduction numeric(12,2) not null default 0 check (philhealth_deduction >= 0),
    add column if not exists hmo_deduction numeric(12,2) not null default 0 check (hmo_deduction >= 0),
    add column if not exists settlement_remarks text,
    add column if not exists cashier_signoff text,
    add column if not exists issued_by_username text,
    add column if not exists paid_by_username text,
    add column if not exists cancelled_at timestamptz,
    add column if not exists cancellation_reason text,
    add column if not exists promissory_comaker text,
    add column if not exists promissory_guarantor_id text,
    add column if not exists promissory_contact text,
    add column if not exists promissory_security text,
    add column if not exists promissory_due_date date,
    add column if not exists promissory_admin_override boolean not null default false;

alter table public.billing_ledgers
    drop constraint if exists billing_ledgers_discount_type_chk;
alter table public.billing_ledgers
    add constraint billing_ledgers_discount_type_chk check (
        discount_type in ('None', 'Senior Citizen', 'PWD')
    );

alter table public.billing_ledgers
    drop constraint if exists billing_ledgers_status_chk,
    drop constraint if exists billing_ledgers_status_check;
alter table public.billing_ledgers
    add constraint billing_ledgers_status_chk check (
        status in ('Active', 'Promissory Note', 'Paid', 'Cancelled')
    );

alter table public.billing_ledgers
    drop constraint if exists billing_ledgers_accounting_chk;
alter table public.billing_ledgers
    add constraint billing_ledgers_accounting_chk check (
        status in ('Active', 'Cancelled')
        or (
            or_number is not null
            and room_cost is not null
            and doctor_cost is not null
            and pharmacy_cost is not null
            and gross_subtotal is not null
            and discount_amount is not null
            and surcharge_amount is not null
            and settled_total is not null
            and issued_at is not null
            and gross_subtotal = round(room_cost + doctor_cost + pharmacy_cost, 2)
            and round(vat_exempt_amount + statutory_discount_amount + philhealth_deduction + hmo_deduction + discount_amount, 2) <= round(gross_subtotal + surcharge_amount, 2)
            and settled_total = round(gross_subtotal - vat_exempt_amount - statutory_discount_amount - philhealth_deduction - hmo_deduction - discount_amount + surcharge_amount, 2)
            and (status <> 'Paid' or (paid_at is not null and paid_at >= issued_at))
            and (status <> 'Promissory Note' or paid_at is null)
        )
    );

-- Backfill invoice_number and gate_pass_code on existing settled rows (bypass immutability trigger briefly if present)
do $$
begin
    if exists (select 1 from pg_trigger where tgname = 'trg_guard_paid_ledger_immutability' and tgrelid = 'public.billing_ledgers'::regclass) then
        alter table public.billing_ledgers disable trigger trg_guard_paid_ledger_immutability;
    end if;
end $$;

update public.billing_ledgers
set invoice_number = coalesce(invoice_number, 'SI-' || regexp_replace(or_number, '^OR-', '')),
    gate_pass_code = case
        when visit_type = 'Inpatient'::text and gate_pass_code is null
            then 'GP-' || regexp_replace(or_number, '^OR-', '')
        else gate_pass_code
    end
where status in ('Paid', 'Promissory Note')
  and or_number is not null
  and (invoice_number is null or (visit_type = 'Inpatient'::text and gate_pass_code is null));

do $$
begin
    if exists (select 1 from pg_trigger where tgname = 'trg_guard_paid_ledger_immutability' and tgrelid = 'public.billing_ledgers'::regclass) then
        alter table public.billing_ledgers enable trigger trg_guard_paid_ledger_immutability;
    end if;
end $$;

alter table public.daily_receipt_counters
    add column if not exists last_invoice_seq integer not null default 0,
    add column if not exists last_gatepass_seq integer not null default 0;

alter table public.daily_receipt_counters
    drop constraint if exists daily_receipt_counters_inv_seq_chk,
    drop constraint if exists daily_receipt_counters_gp_seq_chk;

alter table public.daily_receipt_counters
    add constraint daily_receipt_counters_inv_seq_chk check (last_invoice_seq >= 0),
    add constraint daily_receipt_counters_gp_seq_chk check (last_gatepass_seq >= 0);

update public.daily_receipt_counters
set last_invoice_seq = greatest(last_invoice_seq, last_seq),
    last_gatepass_seq = greatest(last_gatepass_seq, last_seq);

-- ----------------------------------------------------------------------------
-- 8. Structured Audit Logs & Password Recovery Queue
-- ----------------------------------------------------------------------------
alter table public.audit_logs
    add column if not exists actor_username text,
    add column if not exists module text not null default 'Operations',
    add column if not exists summary text,
    add column if not exists before_data jsonb,
    add column if not exists after_data jsonb,
    add column if not exists remarks text not null default '',
    add column if not exists signed_by text;

create index if not exists audit_logs_module_created_idx
    on public.audit_logs (module, created_at desc);

create sequence if not exists public.password_reset_ticket_seq start with 1 increment by 1;

create table if not exists public.password_reset_requests (
    id bigint generated always as identity primary key,
    ticket_code text not null unique default (
        'PWR-' || to_char(current_date, 'YYYY') || '-' || lpad(nextval('public.password_reset_ticket_seq')::text, 3, '0')
    ),
    username text not null check (char_length(trim(username)) > 0),
    requested_role text not null constraint password_reset_role_chk check (
        requested_role in (
            'Hospital Administrator',
            'Front Desk & Admissions Staff',
            'Attending Physician / Clinical',
            'Hospital Pharmacist',
            'Billing & Discharge Officer'
        )
    ),
    contact_note text not null default 'Workstation verification requested.',
    status text not null default 'Pending' constraint password_reset_status_chk check (
        status in ('Pending', 'Completed', 'Rejected')
    ),
    requested_at timestamptz not null default now(),
    resolved_by uuid references public.staff_profiles(id) on delete set null,
    resolved_by_username text,
    resolved_at timestamptz,
    resolution_remarks text not null default ''
);

create index if not exists password_reset_requests_resolved_by_idx
    on public.password_reset_requests (resolved_by);

create index if not exists password_reset_requests_status_req_idx
    on public.password_reset_requests (status, requested_at desc);

-- ----------------------------------------------------------------------------
-- 9. Private Helpers, Explicit Grants & 5-Role RLS Policies
-- ----------------------------------------------------------------------------
create or replace function private.current_staff_username()
returns text
language sql
stable
security definer
set search_path = ''
as $$
    select sp.username
    from public.staff_profiles sp
    where sp.id = (select auth.uid())
      and sp.is_active = true
    limit 1;
$$;

drop function if exists private.write_audit_log(text, text, text, jsonb);

create or replace function private.write_audit_log(
    p_action text,
    p_entity_type text,
    p_entity_id text,
    p_details jsonb default '{}'::jsonb,
    p_module text default 'Operations',
    p_summary text default null,
    p_before_data jsonb default null,
    p_after_data jsonb default null,
    p_remarks text default '',
    p_signed_by text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_role text;
    v_user text;
begin
    if coalesce(current_setting('unicare.skip_audit_trigger', true), '') = 'on' then
        return;
    end if;

    v_role := coalesce(private.current_staff_role(), current_user);
    v_user := coalesce(private.current_staff_username(), current_user);

    insert into public.audit_logs (
        actor_staff_id,
        actor_username,
        actor_role,
        module,
        action,
        entity_type,
        entity_id,
        summary,
        before_data,
        after_data,
        remarks,
        signed_by,
        details
    )
    values (
        (select auth.uid()),
        v_user,
        v_role,
        coalesce(nullif(trim(p_module), ''), 'Operations'),
        p_action,
        p_entity_type,
        p_entity_id,
        coalesce(p_summary, p_action || ' on ' || p_entity_type || ' ' || p_entity_id),
        p_before_data,
        p_after_data,
        trim(coalesce(p_remarks, '')),
        coalesce(nullif(trim(p_signed_by), ''), v_user || ' (' || v_role || ')'),
        coalesce(p_details, '{}'::jsonb)
    );
end;
$$;

create or replace function private.set_bed_operational_status(
    p_bed_id bigint,
    p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
begin
    if coalesce(v_role, '') not in (
        'Hospital Administrator',
        'Front Desk & Admissions Staff',
        'Billing & Discharge Officer'
    ) and current_user <> 'postgres' then
        raise exception 'Access denied: % cannot update bed status', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    if p_status not in ('Available', 'Occupied', 'Housekeeping') then
        raise exception 'Invalid bed operational status: %', p_status
            using errcode = '22023';
    end if;

    update public.beds
    set operational_status = p_status
    where id = p_bed_id;
end;
$$;

create or replace function private.sync_ledger_patient_name(
    p_patient_id bigint,
    p_full_name text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
begin
    if coalesce(v_role, '') not in (
        'Hospital Administrator',
        'Front Desk & Admissions Staff',
        'Billing & Discharge Officer'
    ) then
        raise exception 'Access denied: % cannot sync patient billing labels', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    update public.billing_ledgers
    set account_label = p_full_name
    where patient_id = p_patient_id
      and status = 'Active'
      and visit_type <> 'Walk-In OTC'::text;
end;
$$;

create or replace function private.sync_ledger_on_opd_reschedule(
    p_ledger_id bigint,
    p_doctor_id bigint,
    p_doctor_fee numeric,
    p_origin_label text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
begin
    if coalesce(v_role, '') not in ('Hospital Administrator', 'Front Desk & Admissions Staff') then
        raise exception 'Access denied: % cannot sync OPD ledger on reschedule', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    update public.billing_ledgers
    set doctor_id = p_doctor_id,
        doctor_fee_snapshot = p_doctor_fee,
        origin_label = p_origin_label
    where id = p_ledger_id
      and status = 'Active'
      and visit_type = 'Outpatient'::text;
end;
$$;

create or replace function private.commit_opd_cancellation(
    p_ledger_id bigint,
    p_convert_to_otc boolean,
    p_ticket_code text,
    p_origin_label text,
    p_clinical_note text,
    p_cancel_reason text,
    p_now timestamptz
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
begin
    if coalesce(v_role, '') not in ('Hospital Administrator', 'Front Desk & Admissions Staff') then
        raise exception 'Access denied: % cannot cancel OPD billing ledger', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    if p_convert_to_otc then
        update public.billing_ledgers
        set visit_type = 'Walk-In OTC'::text,
            appointment_id = null,
            walkin_ticket_code = p_ticket_code,
            doctor_id = null,
            doctor_fee_snapshot = 0,
            origin_label = p_origin_label,
            clinical_note = p_clinical_note
        where id = p_ledger_id
          and status = 'Active'
          and visit_type = 'Outpatient'::text;
    else
        update public.billing_ledgers
        set status = 'Cancelled',
            cancelled_at = p_now,
            cancellation_reason = p_cancel_reason
        where id = p_ledger_id
          and status = 'Active'
          and visit_type = 'Outpatient'::text;
    end if;
end;
$$;

create or replace function private.sync_ledger_on_transfer(
    p_ledger_id bigint,
    p_origin_label text,
    p_clinical_note text,
    p_doctor_id bigint,
    p_doctor_fee numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
begin
    if coalesce(v_role, '') not in ('Hospital Administrator', 'Front Desk & Admissions Staff') then
        raise exception 'Access denied: % cannot update IPD billing ledger on transfer', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    update public.billing_ledgers
    set origin_label = p_origin_label,
        clinical_note = p_clinical_note,
        doctor_id = p_doctor_id,
        doctor_fee_snapshot = p_doctor_fee
    where id = p_ledger_id
      and status = 'Active'
      and visit_type = 'Inpatient'::text;
end;
$$;

create or replace function private.create_password_reset_ticket(
    p_username text,
    p_requested_role text,
    p_contact_note text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_clean_user text := lower(trim(coalesce(p_username, '')));
    v_clean_note text := left(trim(coalesce(p_contact_note, '')), 140);
    v_recent_count integer := 0;
    v_row public.password_reset_requests%rowtype;
begin
    if char_length(v_clean_user) < 3 then
        raise exception 'Username must be at least 3 characters'
            using errcode = '22023';
    end if;

    if p_requested_role not in (
        'Hospital Administrator',
        'Front Desk & Admissions Staff',
        'Attending Physician / Clinical',
        'Hospital Pharmacist',
        'Billing & Discharge Officer'
    ) then
        raise exception 'Invalid department role: %', p_requested_role
            using errcode = '22023';
    end if;

    -- Rate-limit self-service ticket spam: max 3 pending tickets per username per hour
    select count(*)::integer into v_recent_count
    from public.password_reset_requests pr
    where lower(pr.username) = v_clean_user
      and pr.status = 'Pending'
      and pr.requested_at >= now() - interval '1 hour';

    if v_recent_count >= 3 then
        raise exception 'Too many pending reset requests for %. Please contact the Hospital Administrator directly.', v_clean_user
            using errcode = 'P0001';
    end if;

    insert into public.password_reset_requests (username, requested_role, contact_note)
    values (
        v_clean_user,
        p_requested_role,
        coalesce(nullif(v_clean_note, ''), 'Terminal verification requested at workstation.')
    )
    returning * into v_row;

    insert into public.audit_logs (
        actor_staff_id, actor_username, actor_role, module, action, entity_type, entity_id,
        summary, remarks, signed_by, details
    )
    values (
        (select auth.uid()),
        v_clean_user,
        p_requested_role,
        'Security',
        'REQUEST_PASSWORD_RESET',
        'password_reset_request',
        v_row.ticket_code,
        'Submitted password recovery ticket ' || v_row.ticket_code || ' for ' || v_clean_user || ' (' || p_requested_role || ').',
        v_row.contact_note,
        v_clean_user || ' (Self-Service Request)',
        jsonb_build_object('ticket_code', v_row.ticket_code, 'username', v_clean_user, 'requested_role', p_requested_role)
    );

    return jsonb_build_object(
        'id', v_row.id,
        'ticket_code', v_row.ticket_code,
        'username', v_row.username,
        'requested_role', v_row.requested_role,
        'status', v_row.status,
        'requested_at', v_row.requested_at
    );
end;
$$;

drop function if exists private.commit_billing_settlement(bigint, text, text, numeric, numeric, numeric, numeric, numeric, numeric, numeric, text, timestamptz, text);

create or replace function private.commit_billing_settlement(
    p_ledger_id bigint,
    p_payment_type text,
    p_or_number text,
    p_invoice_number text,
    p_gate_pass_code text,
    p_room_cost numeric,
    p_doctor_cost numeric,
    p_pharmacy_cost numeric,
    p_vatable_gross numeric,
    p_vat_exempt_gross numeric,
    p_gross numeric,
    p_discount_type text,
    p_discount_id_no text,
    p_vat_exempt_amount numeric,
    p_statutory_discount numeric,
    p_phic_case_code text,
    p_phic_deduction numeric,
    p_hmo_deduction numeric,
    p_manual_discount numeric,
    p_surcharge numeric,
    p_final_total numeric,
    p_ward_released text,
    p_settlement_remarks text,
    p_cashier_signoff text,
    p_now timestamptz,
    p_actor_role text,
    p_actor_username text,
    p_pn_comaker text default null,
    p_pn_guarantor_id text default null,
    p_pn_contact text default null,
    p_pn_security text default null,
    p_pn_due_date date default null,
    p_pn_admin_override boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_actor_id uuid := (select auth.uid());
    v_visit_type text;
    v_status text;
begin
    if v_role not in ('Hospital Administrator', 'Billing & Discharge Officer') then
        raise exception 'Access denied: % cannot commit billing settlements', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    select bl.visit_type, bl.status
    into v_visit_type, v_status
    from public.billing_ledgers bl
    where bl.id = p_ledger_id
    for update of bl;

    if not found then
        raise exception 'Billing ledger (%) not found', p_ledger_id
            using errcode = 'P0002';
    end if;

    if v_status <> 'Active' then
        raise exception 'Billing ledger (%) could not be settled (not Active: %)', p_ledger_id, v_status
            using errcode = '22023';
    end if;

    if p_payment_type = 'Promissory Note' and v_visit_type <> 'Inpatient'::text then
        raise exception 'Promissory Note is permitted for Inpatient (IPD) confinements only under RA 9439'
            using errcode = '22023';
    end if;

    update public.billing_ledgers
    set status = p_payment_type,
        or_number = p_or_number,
        invoice_number = p_invoice_number,
        gate_pass_code = p_gate_pass_code,
        room_cost = p_room_cost,
        doctor_cost = p_doctor_cost,
        pharmacy_cost = p_pharmacy_cost,
        vatable_gross = p_vatable_gross,
        vat_exempt_gross = p_vat_exempt_gross,
        gross_subtotal = p_gross,
        discount_type = coalesce(nullif(p_discount_type, ''), 'None'),
        discount_id_no = nullif(trim(coalesce(p_discount_id_no, '')), ''),
        vat_exempt_amount = coalesce(p_vat_exempt_amount, 0),
        statutory_discount_amount = coalesce(p_statutory_discount, 0),
        philhealth_case_code = coalesce(nullif(p_phic_case_code, ''), 'NONE'),
        philhealth_deduction = coalesce(p_phic_deduction, 0),
        hmo_deduction = coalesce(p_hmo_deduction, 0),
        discount_amount = coalesce(p_manual_discount, 0),
        surcharge_amount = coalesce(p_surcharge, 0),
        settled_total = p_final_total,
        ward_released = p_ward_released,
        settlement_remarks = nullif(trim(coalesce(p_settlement_remarks, '')), ''),
        cashier_signoff = p_cashier_signoff,
        issued_at = p_now,
        issued_by = v_actor_id,
        issued_by_role = p_actor_role,
        issued_by_username = p_actor_username,
        paid_at = case when p_payment_type = 'Paid' then p_now else null end,
        paid_by = case when p_payment_type = 'Paid' then v_actor_id else null end,
        paid_by_role = case when p_payment_type = 'Paid' then p_actor_role else null end,
        paid_by_username = case when p_payment_type = 'Paid' then p_actor_username else null end,
        promissory_comaker = case when p_payment_type = 'Promissory Note' then p_pn_comaker else null end,
        promissory_guarantor_id = case when p_payment_type = 'Promissory Note' then p_pn_guarantor_id else null end,
        promissory_contact = case when p_payment_type = 'Promissory Note' then p_pn_contact else null end,
        promissory_security = case when p_payment_type = 'Promissory Note' then p_pn_security else null end,
        promissory_due_date = case when p_payment_type = 'Promissory Note' then p_pn_due_date else null end,
        promissory_admin_override = case when p_payment_type = 'Promissory Note' then coalesce(p_pn_admin_override, false) else false end
    where id = p_ledger_id
      and status = 'Active';
end;
$$;

create or replace function private.commit_promissory_payment(
    p_ledger_id bigint,
    p_now timestamptz,
    p_actor_role text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_actor_id uuid := (select auth.uid());
    v_user text := coalesce(private.current_staff_username(), 'billing');
begin
    if v_role not in ('Hospital Administrator', 'Billing & Discharge Officer') then
        raise exception 'Access denied: % cannot commit promissory payments', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    update public.billing_ledgers
    set status = 'Paid',
        paid_at = p_now,
        paid_by = v_actor_id,
        paid_by_role = p_actor_role,
        paid_by_username = v_user,
        cashier_signoff = v_user || ' (' || p_actor_role || ')'
    where id = p_ledger_id
      and status = 'Promissory Note';

    if not found then
        raise exception 'Selected account (%) is not an unpaid Promissory Note', p_ledger_id
            using errcode = '22023';
    end if;
end;
$$;

revoke all on function private.current_staff_username() from public, anon;
revoke all on function private.write_audit_log(text, text, text, jsonb, text, text, jsonb, jsonb, text, text) from public, anon;
revoke all on function private.set_bed_operational_status(bigint, text) from public, anon;
revoke all on function private.sync_ledger_patient_name(bigint, text) from public, anon;
revoke all on function private.sync_ledger_on_opd_reschedule(bigint, bigint, numeric, text) from public, anon;
revoke all on function private.commit_opd_cancellation(bigint, boolean, text, text, text, text, timestamptz) from public, anon;
revoke all on function private.sync_ledger_on_transfer(bigint, text, text, bigint, numeric) from public, anon;
revoke all on function private.create_password_reset_ticket(text, text, text) from public, anon;
revoke all on function private.commit_billing_settlement(bigint, text, text, text, text, numeric, numeric, numeric, numeric, numeric, numeric, text, text, numeric, numeric, text, numeric, numeric, numeric, numeric, numeric, text, text, text, timestamptz, text, text, text, text, text, text, date, boolean) from public, anon;
revoke all on function private.commit_promissory_payment(bigint, timestamptz, text) from public, anon;

grant execute on function private.current_staff_username() to authenticated, service_role;
grant execute on function private.write_audit_log(text, text, text, jsonb, text, text, jsonb, jsonb, text, text) to authenticated, service_role;
grant execute on function private.set_bed_operational_status(bigint, text) to authenticated, service_role;
grant execute on function private.sync_ledger_patient_name(bigint, text) to authenticated, service_role;
grant execute on function private.sync_ledger_on_opd_reschedule(bigint, bigint, numeric, text) to authenticated, service_role;
grant execute on function private.commit_opd_cancellation(bigint, boolean, text, text, text, text, timestamptz) to authenticated, service_role;
grant execute on function private.sync_ledger_on_transfer(bigint, text, text, bigint, numeric) to authenticated, service_role;
grant execute on function private.create_password_reset_ticket(text, text, text) to service_role;
grant execute on function private.commit_billing_settlement(bigint, text, text, text, text, numeric, numeric, numeric, numeric, numeric, numeric, text, text, numeric, numeric, text, numeric, numeric, numeric, numeric, numeric, text, text, text, timestamptz, text, text, text, text, text, text, date, boolean) to authenticated, service_role;
grant execute on function private.commit_promissory_payment(bigint, timestamptz, text) to authenticated, service_role;

-- Explicit table grants (ZERO anon table/sequence grants!)
revoke all on public.bed_transfer_segments, public.discharge_clearances, public.password_reset_requests from public, anon;
revoke all on sequence public.password_reset_ticket_seq from public, anon;

grant select, insert on public.bed_transfer_segments to authenticated;
grant select, insert, update on public.discharge_clearances to authenticated;
grant select, insert, update on public.password_reset_requests to authenticated;
grant usage, select on sequence public.password_reset_ticket_seq to authenticated, service_role;
grant all on public.bed_transfer_segments, public.discharge_clearances, public.password_reset_requests to service_role;

alter table public.bed_transfer_segments enable row level security;
alter table public.discharge_clearances enable row level security;
alter table public.password_reset_requests enable row level security;

-- Update RLS policies for 5th role & new tables
drop policy if exists patients_update_frontdesk_admin on public.patients;
drop policy if exists patients_update_staff_authorized on public.patients;
create policy patients_update_staff_authorized on public.patients
    for update to authenticated
    using ((select private.current_staff_role()) in ('Hospital Administrator', 'Front Desk & Admissions Staff', 'Billing & Discharge Officer'))
    with check ((select private.current_staff_role()) in ('Hospital Administrator', 'Front Desk & Admissions Staff', 'Billing & Discharge Officer'));

drop policy if exists admissions_update_clinical_billing on public.admissions;
drop policy if exists admissions_update_authorized on public.admissions;
create policy admissions_update_authorized on public.admissions
    for update to authenticated
    using ((select private.current_staff_role()) in ('Hospital Administrator', 'Front Desk & Admissions Staff', 'Attending Physician / Clinical', 'Billing & Discharge Officer'))
    with check ((select private.current_staff_role()) in ('Hospital Administrator', 'Front Desk & Admissions Staff', 'Attending Physician / Clinical', 'Billing & Discharge Officer'));

drop policy if exists bed_transfer_segments_select_staff on public.bed_transfer_segments;
create policy bed_transfer_segments_select_staff on public.bed_transfer_segments
    for select to authenticated
    using ((select private.current_staff_role()) is not null);

drop policy if exists bed_transfer_segments_insert_frontdesk_admin on public.bed_transfer_segments;
create policy bed_transfer_segments_insert_frontdesk_admin on public.bed_transfer_segments
    for insert to authenticated
    with check ((select private.current_staff_role()) in ('Hospital Administrator', 'Front Desk & Admissions Staff'));

drop policy if exists discharge_clearances_select_staff on public.discharge_clearances;
create policy discharge_clearances_select_staff on public.discharge_clearances
    for select to authenticated
    using ((select private.current_staff_role()) is not null);

drop policy if exists discharge_clearances_insert_authorized on public.discharge_clearances;
create policy discharge_clearances_insert_authorized on public.discharge_clearances
    for insert to authenticated
    with check ((select private.current_staff_role()) in ('Hospital Administrator', 'Front Desk & Admissions Staff', 'Attending Physician / Clinical', 'Hospital Pharmacist', 'Billing & Discharge Officer'));

drop policy if exists discharge_clearances_update_authorized on public.discharge_clearances;
create policy discharge_clearances_update_authorized on public.discharge_clearances
    for update to authenticated
    using ((select private.current_staff_role()) in ('Hospital Administrator', 'Attending Physician / Clinical', 'Hospital Pharmacist', 'Billing & Discharge Officer'))
    with check ((select private.current_staff_role()) in ('Hospital Administrator', 'Attending Physician / Clinical', 'Hospital Pharmacist', 'Billing & Discharge Officer'));

drop policy if exists billing_ledgers_select_rbac on public.billing_ledgers;
create policy billing_ledgers_select_rbac on public.billing_ledgers
    for select to authenticated
    using (
        case (select private.current_staff_role())
            when 'Hospital Administrator' then true
            when 'Billing & Discharge Officer' then
                status in ('Active', 'Promissory Note')
                or (status = 'Paid' and (select private.has_active_history_override()))
            when 'Front Desk & Admissions Staff' then
                status = 'Active'
                and visit_type in ('Inpatient'::text, 'Outpatient'::text)
            when 'Attending Physician / Clinical' then
                status = 'Active'
                and visit_type in ('Inpatient'::text, 'Outpatient'::text)
            when 'Hospital Pharmacist' then
                status = 'Active'
            else false
        end
    );

-- Department-scoped audit logs (Security stays Admin-only)
drop policy if exists audit_logs_select_admin_only on public.audit_logs;
drop policy if exists audit_logs_select_department_scoped on public.audit_logs;
create policy audit_logs_select_department_scoped on public.audit_logs
    for select to authenticated
    using (
        case (select private.current_staff_role())
            when 'Hospital Administrator' then true
            when 'Front Desk & Admissions Staff' then
                module in ('MPI Patients', 'Inpatient', 'Triage', 'Clearances')
                or actor_role = 'Front Desk & Admissions Staff'
            when 'Attending Physician / Clinical' then
                module in ('MPI Patients', 'Inpatient', 'Triage', 'Clearances')
                or actor_role = 'Attending Physician / Clinical'
            when 'Hospital Pharmacist' then
                module in ('Pharmacy', 'Clearances')
                or actor_role = 'Hospital Pharmacist'
            when 'Billing & Discharge Officer' then
                module in ('Billing', 'Clearances', 'MPI Patients')
                or actor_role = 'Billing & Discharge Officer'
            else false
        end
    );

drop policy if exists password_reset_select_admin_only on public.password_reset_requests;
create policy password_reset_select_admin_only on public.password_reset_requests
    for select to authenticated
    using ((select private.is_admin()));

drop policy if exists password_reset_update_admin_only on public.password_reset_requests;
create policy password_reset_update_admin_only on public.password_reset_requests
    for update to authenticated
    using ((select private.is_admin()))
    with check ((select private.is_admin()));

-- ----------------------------------------------------------------------------
-- 10. Updated Triggers (Admission Bed Check, Paid/Cancelled Immutability, Clearances RBAC)
-- ----------------------------------------------------------------------------
create or replace function public.fn_enforce_admission_wing_rules()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
    v_room_id bigint;
    v_room_code text;
    v_room_type text;
    v_room_contagious text;
    v_illness_contagious text;
    v_bed_status text;
    v_wing_allowed boolean;
begin
    select ic.contagious_status into v_illness_contagious
    from public.illness_categories ic
    where ic.category_name = new.illness_category;

    if v_illness_contagious is null then
        raise exception 'Unknown illness category: %', new.illness_category
            using errcode = '23503';
    end if;

    if v_illness_contagious <> new.contagious_status then
        raise exception 'Illness (%) requires contagious status %, got %',
            new.illness_category, v_illness_contagious, new.contagious_status
            using errcode = '23514';
    end if;

    select r.id, r.room_code, r.ward_type, r.contagious_status, b.operational_status
    into v_room_id, v_room_code, v_room_type, v_room_contagious, v_bed_status
    from public.beds b
    join public.rooms r on r.id = b.room_id
    where b.id = new.bed_id and b.is_active = true;

    if v_room_id is null then
        raise exception 'Bed % does not exist or is inactive', new.bed_id
            using errcode = '22023';
    end if;

    if new.discharged_at is null
       and (tg_op = 'INSERT' or new.bed_id is distinct from old.bed_id)
       and coalesce(current_setting('unicare.skip_bed_status_check', true), '') <> 'on'
       and v_bed_status = 'Housekeeping'
    then
        raise exception 'Hard Block Error: Bed % is currently under Housekeeping disinfection and must be cleared before admission', new.bed_id
            using errcode = 'P0001';
    end if;

    if v_room_contagious <> new.contagious_status then
        raise exception 'Isolation Hard Block: Cannot place a % patient into Room % (% Wing)',
            new.contagious_status, v_room_code, v_room_contagious
            using errcode = '23514';
    end if;

    select exists (
        select 1
        from public.room_allowed_illnesses rai
        where rai.room_id = v_room_id
          and rai.illness_category = new.illness_category
    ) into v_wing_allowed;

    if not v_wing_allowed then
        raise exception 'Disease Wing Hard Block: Room % (%) does not accept % cases',
            v_room_code, v_room_type, new.illness_category
            using errcode = '23514';
    end if;

    return new;
end;
$$;

create or replace function public.fn_guard_paid_ledger_immutability()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if old.status in ('Paid', 'Cancelled') then
        raise exception 'Immutability Error: % billing ledger (%) cannot be modified after final settlement/cancellation', old.status, old.id
            using errcode = '22023';
    end if;

    if old.status = 'Promissory Note' and new.status = 'Active' then
        raise exception 'State Transition Error: Promissory Note ledger (%) cannot revert back to Active', old.id
            using errcode = '22023';
    end if;

    return new;
end;
$$;

create or replace function public.fn_guard_discharge_clearance_rbac()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
begin
    if current_user in ('postgres', 'service_role') or v_role = 'Hospital Administrator' then
        return new;
    end if;

    if new.status = 'Overridden' then
        raise exception 'RBAC Guardrail: Only Hospital Administrator may authorize clearance overrides'
            using errcode = '42501';
    end if;

    if tg_op = 'UPDATE' then
        if new.stage = 'clinical' and v_role <> 'Attending Physician / Clinical' then
            raise exception 'RBAC Guardrail: Only Attending Physician / Clinical or Administrator can sign Clinical Clearances'
                using errcode = '42501';
        elsif new.stage = 'pharmacy' and v_role <> 'Hospital Pharmacist' then
            raise exception 'RBAC Guardrail: Only Hospital Pharmacist or Administrator can sign Pharmacy Clearances'
                using errcode = '42501';
        elsif new.stage = 'billing' and v_role <> 'Billing & Discharge Officer' then
            raise exception 'RBAC Guardrail: Only Billing & Discharge Officer or Administrator can sign Billing Gate'
                using errcode = '42501';
        end if;
    end if;

    return new;
end;
$$;

drop trigger if exists trg_guard_discharge_clearance_rbac on public.discharge_clearances;
create trigger trg_guard_discharge_clearance_rbac
    before insert or update on public.discharge_clearances
    for each row execute function public.fn_guard_discharge_clearance_rbac();

revoke all on function public.fn_guard_discharge_clearance_rbac() from public, anon;

-- ----------------------------------------------------------------------------
-- 11. Analytical Views (Recreated in dependency order WITH (security_invoker = true))
-- ----------------------------------------------------------------------------
drop view if exists public.v_dashboard_kpis;
drop view if exists public.v_active_billing_queue;
drop view if exists public.v_active_pharmacy_inventory;
drop view if exists public.v_ward_occupancy;
drop view if exists public.v_doctor_availability;
drop view if exists public.v_settlement_history;
drop view if exists public.v_revenue_analytics;

create view public.v_ward_occupancy
with (security_invoker = true) as
select
    r.id as room_id,
    r.room_code,
    r.room_name,
    r.ward_type,
    r.room_tier,
    r.ra9439_covered,
    r.contagious_status,
    r.daily_rate,
    count(b.id)::integer as total_beds,
    count(a.id)::integer as occupied_beds,
    count(b.id) filter (where b.operational_status = 'Housekeeping' and a.id is null)::integer as housekeeping_beds,
    count(b.id) filter (where b.operational_status = 'Available' and a.id is null)::integer as available_beds
from public.rooms r
join public.beds b on b.room_id = r.id and b.is_active = true
left join public.admissions a on a.bed_id = b.id and a.discharged_at is null
group by r.id, r.room_code, r.room_name, r.ward_type, r.room_tier, r.ra9439_covered, r.contagious_status, r.daily_rate
order by r.room_code;

create view public.v_active_pharmacy_inventory
with (security_invoker = true) as
select
    m.id as medication_id,
    mb.id as batch_id,
    m.drug_code,
    mb.batch_no,
    m.generic_name,
    m.dosage_form,
    m.unit_price,
    mb.stock_qty,
    m.low_stock_limit,
    mb.expiry_date,
    mb.status as batch_status,
    (mb.expiry_date - current_date)::integer as days_until_expiry,
    (mb.stock_qty < m.low_stock_limit) as is_low_stock,
    case
        when (mb.expiry_date - current_date) <= 0 then 'Expired / Blocked'
        when (mb.expiry_date - current_date) <= 30 then 'Expiring · Blocked'
        when (mb.expiry_date - current_date) <= 60 then 'Near Expiry'
        when mb.stock_qty < m.low_stock_limit then 'Low Stock'
        else 'In Stock'
    end as expiry_status,
    m.is_vat_exempt_create,
    m.fda_cpr
from public.medications m
join public.medication_batches mb
    on mb.medication_id = m.id
   and mb.status = 'Active'
order by m.generic_name, mb.expiry_date, m.drug_code;

create view public.v_doctor_availability
with (security_invoker = true) as
select
    d.id as doctor_id,
    d.full_name,
    d.specialty,
    d.consultation_fee,
    d.prc_license,
    d.philhealth_acc,
    count(ap.id) filter (where ap.status = 'Active')::integer as active_outpatient_count,
    count(ad.id) filter (where ad.discharged_at is null)::integer as active_inpatient_count
from public.doctors d
left join public.appointments ap on ap.doctor_id = d.id and ap.status = 'Active'
left join public.admissions ad on ad.attending_doctor_id = d.id and ad.discharged_at is null
where d.is_active = true
group by d.id, d.full_name, d.specialty, d.consultation_fee, d.prc_license, d.philhealth_acc
order by d.id;

create view public.v_active_billing_queue
with (security_invoker = true) as
with prior_seg as (
    select
        bts.admission_id,
        coalesce(sum(bts.frozen_charge), 0)::numeric(12,2) as prior_room_cost
    from public.bed_transfer_segments bts
    group by bts.admission_id
),
pharm_agg as (
    select
        pi.billing_ledger_id,
        coalesce(sum(pi.subtotal), 0)::numeric(12,2) as pharm_cost
    from public.prescription_items pi
    group by pi.billing_ledger_id
)
select
    bl.id as billing_ledger_id,
    bl.visit_type,
    bl.account_label,
    bl.origin_label,
    bl.clinical_note,
    bl.status,
    bl.or_number,
    bl.invoice_number,
    case
        when bl.status = 'Promissory Note' then coalesce(bl.room_cost, 0)
        when bl.visit_type = 'Inpatient'::text and r.daily_rate is not null
            then round((r.daily_rate * ad.stay_days) + coalesce(ps.prior_room_cost, 0), 2)
        else 0::numeric(12,2)
    end as live_room_cost,
    case
        when bl.status = 'Promissory Note' then coalesce(bl.doctor_cost, 0)
        else bl.doctor_fee_snapshot
    end as live_doctor_cost,
    coalesce(pa.pharm_cost, 0)::numeric(12,2) as live_pharmacy_cost,
    case
        when bl.status = 'Promissory Note' then coalesce(bl.settled_total, 0)
        else round(
            (case
                when bl.visit_type = 'Inpatient'::text and r.daily_rate is not null
                    then (r.daily_rate * ad.stay_days) + coalesce(ps.prior_room_cost, 0)
                else 0
             end)
            + bl.doctor_fee_snapshot
            + coalesce(pa.pharm_cost, 0),
            2
        )
    end as live_estimated_total,
    coalesce(r.ra9439_covered, true) as ra9439_covered,
    bl.created_at
from public.billing_ledgers bl
left join public.admissions ad on ad.id = bl.admission_id
left join public.beds b on b.id = ad.bed_id
left join public.rooms r on r.id = b.room_id
left join prior_seg ps on ps.admission_id = ad.id
left join pharm_agg pa on pa.billing_ledger_id = bl.id
where bl.status in ('Active', 'Promissory Note')
order by bl.created_at desc, bl.id desc;

create view public.v_settlement_history
with (security_invoker = true) as
select
    bl.id as billing_ledger_id,
    bl.invoice_number,
    bl.or_number,
    bl.gate_pass_code,
    bl.visit_type,
    bl.account_label,
    bl.origin_label,
    bl.status,
    bl.room_cost,
    bl.doctor_cost,
    bl.pharmacy_cost,
    bl.gross_subtotal,
    bl.discount_type,
    bl.vat_exempt_amount,
    bl.statutory_discount_amount,
    bl.philhealth_case_code,
    bl.philhealth_deduction,
    bl.hmo_deduction,
    bl.discount_amount,
    bl.surcharge_amount,
    bl.settled_total,
    bl.ward_released,
    bl.issued_at,
    bl.issued_by_role,
    bl.paid_at,
    bl.paid_by_role,
    bl.cashier_signoff,
    coalesce(bl.paid_at, bl.issued_at) as effective_settled_at,
    coalesce(bl.paid_by_role, bl.issued_by_role) as effective_cashier_role
from public.billing_ledgers bl
where bl.status in ('Paid', 'Promissory Note')
order by coalesce(bl.paid_at, bl.issued_at) desc, bl.id desc;

create view public.v_dashboard_kpis
with (security_invoker = true) as
select
    (select count(*)::integer from public.admissions where discharged_at is null) as active_inpatients,
    (select count(*)::integer from public.beds where is_active = true) as total_beds,
    (select count(*)::integer from public.admissions where discharged_at is null) as occupied_beds,
    (select count(*)::integer from public.beds where is_active = true and operational_status = 'Housekeeping') as housekeeping_beds,
    (select count(*)::integer from public.v_active_pharmacy_inventory where is_low_stock = true) as low_stock_count,
    (select coalesce(sum(live_estimated_total), 0)::numeric(12,2) from public.v_active_billing_queue where status = 'Active') as unbilled_active_total;

create view public.v_revenue_analytics
with (security_invoker = true) as
select
    coalesce(sum(settled_total) filter (where status = 'Paid'), 0)::numeric(12,2) as collected_paid_total,
    count(*) filter (where status = 'Paid')::integer as paid_count,
    coalesce(sum(settled_total) filter (where status = 'Promissory Note'), 0)::numeric(12,2) as promissory_unpaid_total,
    count(*) filter (where status = 'Promissory Note')::integer as promissory_count
from public.billing_ledgers;

revoke all on
    public.v_ward_occupancy,
    public.v_active_pharmacy_inventory,
    public.v_doctor_availability,
    public.v_active_billing_queue,
    public.v_settlement_history,
    public.v_dashboard_kpis,
    public.v_revenue_analytics
    from public, anon;

grant select on
    public.v_ward_occupancy,
    public.v_active_pharmacy_inventory,
    public.v_doctor_availability,
    public.v_active_billing_queue,
    public.v_settlement_history,
    public.v_dashboard_kpis,
    public.v_revenue_analytics
    to authenticated;

-- ----------------------------------------------------------------------------
-- 12. Upgraded & New SECURITY INVOKER RPCs
-- ----------------------------------------------------------------------------

-- 12a. Staff profile (+ doctor_id & prc_license for Attending Physician)
create or replace function public.get_my_staff_profile()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
    v_profile public.staff_profiles%rowtype;
    v_prc text;
begin
    select * into v_profile
    from public.staff_profiles sp
    where sp.id = (select auth.uid())
      and sp.is_active = true
    limit 1;

    if not found then
        raise exception 'No active staff profile found for authenticated user'
            using errcode = '42501';
    end if;

    v_prc := v_profile.prc_license;
    if v_prc is null and v_profile.doctor_id is not null then
        select d.prc_license into v_prc
        from public.doctors d
        where d.id = v_profile.doctor_id;
    end if;

    return jsonb_build_object(
        'id', v_profile.id,
        'username', v_profile.username,
        'email', v_profile.email,
        'full_name', v_profile.full_name,
        'role', v_profile.role,
        'doctor_id', v_profile.doctor_id,
        'prc_license', v_prc,
        'has_history_override', (private.is_admin() or private.has_active_history_override())
    );
end;
$$;

-- 12b. MPI Patient Upsert (Create / Edit) & Soft Deactivate/Reactivate
create or replace function public.upsert_patient(
    p_patient_id bigint default null,
    p_full_name text default null,
    p_dob date default null,
    p_sex text default 'Female',
    p_civil_status text default 'Single',
    p_mobile text default null,
    p_address text default null,
    p_emergency_contact text default null,
    p_philhealth_pin text default null,
    p_discount_category text default 'None',
    p_discount_id text default null,
    p_blood_type text default 'Unknown',
    p_allergies text default 'None Known',
    p_remarks text default ''
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_clean_name text := trim(coalesce(p_full_name, ''));
    v_norm_name text := lower(v_clean_name);
    v_disc_cat text := coalesce(nullif(trim(p_discount_category), ''), 'None');
    v_disc_id text := nullif(trim(coalesce(p_discount_id, '')), '');
    v_existing public.patients%rowtype;
    v_dup record;
    v_saved public.patients%rowtype;
begin
    if p_patient_id is null then
        if v_role not in ('Hospital Administrator', 'Front Desk & Admissions Staff', 'Billing & Discharge Officer') then
            raise exception 'Access denied: % cannot register MPI patients', coalesce(v_role, 'unauthenticated')
                using errcode = '42501';
        end if;
    else
        if v_role not in ('Hospital Administrator', 'Front Desk & Admissions Staff', 'Billing & Discharge Officer') then
            raise exception 'Access denied: % cannot edit MPI patients', coalesce(v_role, 'unauthenticated')
                using errcode = '42501';
        end if;
    end if;

    if char_length(v_clean_name) < 2 then
        raise exception 'Patient full name must be at least 2 characters'
            using errcode = '22023';
    end if;

    if v_disc_cat in ('Senior Citizen', 'PWD') and v_disc_id is null then
        raise exception 'OSCA / PWD ID number is required for % category', v_disc_cat
            using errcode = '22023';
    end if;

    if p_dob is not null then
        select p.id, p.mrn, p.full_name into v_dup
        from public.patients p
        where p.normalized_name = v_norm_name
          and p.dob = p_dob
          and (p_patient_id is null or p.id <> p_patient_id)
        limit 1;

        if found then
            raise exception 'MPI Duplicate Blocked: % (%) with DOB % already exists', v_dup.full_name, v_dup.mrn, p_dob
                using errcode = '23505';
        end if;
    end if;

    if p_patient_id is not null then
        select * into v_existing
        from public.patients p
        where p.id = p_patient_id
        for update of p;

        if not found then
            raise exception 'Patient record (%) not found', p_patient_id
                using errcode = 'P0002';
        end if;

        update public.patients
        set full_name = v_clean_name,
            dob = coalesce(p_dob, dob),
            sex = coalesce(nullif(trim(p_sex), ''), sex),
            civil_status = coalesce(nullif(trim(p_civil_status), ''), civil_status),
            mobile = nullif(trim(coalesce(p_mobile, '')), ''),
            address = nullif(trim(coalesce(p_address, '')), ''),
            emergency_contact = nullif(trim(coalesce(p_emergency_contact, '')), ''),
            philhealth_pin = nullif(trim(coalesce(p_philhealth_pin, '')), ''),
            discount_category = v_disc_cat,
            discount_id = v_disc_id,
            blood_type = coalesce(nullif(trim(p_blood_type), ''), 'Unknown'),
            allergies = coalesce(nullif(trim(p_allergies), ''), 'None Known'),
            remarks = nullif(trim(coalesce(p_remarks, '')), ''),
            data_privacy_consent_at = coalesce(data_privacy_consent_at, now())
        where id = p_patient_id
        returning * into v_saved;

        if v_existing.full_name is distinct from v_saved.full_name then
            perform private.sync_ledger_patient_name(v_saved.id, v_saved.full_name);
        end if;

        perform private.write_audit_log(
            'UPDATE_PATIENT',
            'patient',
            v_saved.mrn,
            jsonb_build_object('patient_id', v_saved.id, 'mrn', v_saved.mrn),
            'MPI Patients',
            'Updated MPI demographics for ' || v_saved.full_name || ' (' || v_saved.mrn || ').',
            jsonb_build_object('fullName', v_existing.full_name, 'discountCategory', v_existing.discount_category, 'philhealthPin', v_existing.philhealth_pin),
            jsonb_build_object('fullName', v_saved.full_name, 'discountCategory', v_saved.discount_category, 'philhealthPin', v_saved.philhealth_pin),
            coalesce(nullif(trim(p_remarks), ''), 'Patient profile updated.')
        );
    else
        insert into public.patients (
            full_name, dob, sex, civil_status, mobile, address, emergency_contact,
            philhealth_pin, discount_category, discount_id, blood_type, allergies,
            remarks, is_active, data_privacy_consent_at
        )
        values (
            v_clean_name, p_dob, nullif(trim(p_sex), ''), coalesce(nullif(trim(p_civil_status), ''), 'Single'),
            nullif(trim(coalesce(p_mobile, '')), ''), nullif(trim(coalesce(p_address, '')), ''),
            nullif(trim(coalesce(p_emergency_contact, '')), ''), nullif(trim(coalesce(p_philhealth_pin, '')), ''),
            v_disc_cat, v_disc_id, coalesce(nullif(trim(p_blood_type), ''), 'Unknown'),
            coalesce(nullif(trim(p_allergies), ''), 'None Known'), nullif(trim(coalesce(p_remarks, '')), ''),
            true, now()
        )
        returning * into v_saved;

        perform private.write_audit_log(
            'CREATE_PATIENT',
            'patient',
            v_saved.mrn,
            jsonb_build_object('patient_id', v_saved.id, 'mrn', v_saved.mrn),
            'MPI Patients',
            'Registered new MPI patient ' || v_saved.full_name || ' (' || v_saved.mrn || ').',
            null,
            jsonb_build_object('mrn', v_saved.mrn, 'fullName', v_saved.full_name, 'discountCategory', v_saved.discount_category, 'philhealthPin', v_saved.philhealth_pin),
            coalesce(nullif(trim(p_remarks), ''), 'New MPI registration.')
        );
    end if;

    return jsonb_build_object(
        'id', v_saved.id,
        'mrn', v_saved.mrn,
        'full_name', v_saved.full_name,
        'is_active', v_saved.is_active
    );
end;
$$;

create or replace function public.toggle_patient_active_status(
    p_patient_id bigint,
    p_is_active boolean,
    p_remarks text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_pt public.patients%rowtype;
    v_open_count integer := 0;
begin
    if v_role not in ('Hospital Administrator', 'Front Desk & Admissions Staff') then
        raise exception 'Access denied: % cannot toggle MPI patient active status', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    select * into v_pt
    from public.patients p
    where p.id = p_patient_id
    for update of p;

    if not found then
        raise exception 'Patient record (%) not found', p_patient_id
            using errcode = 'P0002';
    end if;

    if p_is_active = false then
        select count(*)::integer into v_open_count
        from public.billing_ledgers bl
        where bl.patient_id = p_patient_id
          and bl.status = 'Active';

        if v_open_count > 0 then
            raise exception 'MPI Guardrail: Cannot deactivate % (%) while % active encounter/billing ledger(s) remain open.',
                v_pt.full_name, v_pt.mrn, v_open_count
                using errcode = 'P0001';
        end if;
    end if;

    update public.patients
    set is_active = coalesce(p_is_active, true)
    where id = p_patient_id
    returning * into v_pt;

    perform private.write_audit_log(
        case when v_pt.is_active then 'REACTIVATE_PATIENT' else 'DEACTIVATE_PATIENT' end,
        'patient',
        v_pt.mrn,
        jsonb_build_object('patient_id', v_pt.id, 'is_active', v_pt.is_active),
        'MPI Patients',
        case when v_pt.is_active then 'Reactivated' else 'Deactivated' end || ' MPI record ' || v_pt.full_name || ' (' || v_pt.mrn || ').',
        jsonb_build_object('isActive', not v_pt.is_active),
        jsonb_build_object('isActive', v_pt.is_active),
        coalesce(nullif(trim(p_remarks), ''), 'MPI lifecycle status toggled.')
    );

    return jsonb_build_object('id', v_pt.id, 'mrn', v_pt.mrn, 'is_active', v_pt.is_active);
end;
$$;

-- 12c. IPD Admit, Housekeeping Clear & Bed Transfer
drop function if exists public.admit_inpatient(text, text, text, bigint, text);

-- Ensure optimistic concurrency version columns exist on 001_schema tables
alter table public.admissions
    add column if not exists version integer not null default 1 check (version >= 1);
alter table public.medications
    add column if not exists version integer not null default 1 check (version >= 1);
alter table public.medication_batches
    add column if not exists version integer not null default 1 check (version >= 1);
alter table public.billing_ledgers
    add column if not exists version integer not null default 1 check (version >= 1);
create or replace function public.admit_inpatient(
    p_patient_name text,
    p_contagious_status text,
    p_illness_category text,
    p_bed_id bigint,
    p_doctor_name text,
    p_patient_id bigint default null,
    p_chief_complaint text default null,
    p_admission_icd10 text default null,
    p_remarks text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_clean_name text := trim(coalesce(p_patient_name, ''));
    v_contagious text;
    v_patient public.patients%rowtype;
    v_doctor record;
    v_bed record;
    v_admission_id bigint;
    v_ledger_id bigint;
    v_origin text;
    v_complaint text;
    v_icd text := nullif(trim(coalesce(p_admission_icd10, '')), '');
begin
    if v_role not in ('Hospital Administrator', 'Front Desk & Admissions Staff') then
        raise exception 'Access denied: % cannot admit inpatients', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    v_contagious := trim(coalesce(p_contagious_status, ''));
    if v_contagious not in ('Contagious', 'Non-Contagious') then
        raise exception 'Invalid contagious status: %', p_contagious_status
            using errcode = '22023';
    end if;

    select d.id, d.full_name, d.consultation_fee
    into v_doctor
    from public.doctors d
    where d.full_name = trim(p_doctor_name) and d.is_active = true;

    if not found then
        raise exception 'Attending specialist (%) not found or inactive', p_doctor_name
            using errcode = 'P0002';
    end if;

    perform pg_advisory_xact_lock(hashtext('unicare_bed|' || p_bed_id::text));

    select b.id, b.bed_label, b.operational_status, r.room_name
    into v_bed
    from public.beds b
    join public.rooms r on r.id = b.room_id
    where b.id = p_bed_id and b.is_active = true;

    if not found then
        raise exception 'Selected bed (%) does not exist or is inactive', p_bed_id
            using errcode = 'P0002';
    end if;

    if v_bed.operational_status = 'Housekeeping' then
        raise exception 'Hard Block Error: % (%) is currently under Housekeeping disinfection and must be cleared before admission',
            v_bed.room_name, v_bed.bed_label
            using errcode = 'P0001';
    elsif v_bed.operational_status <> 'Available' then
        raise exception 'Hard Block Error: % (%) is currently %',
            v_bed.room_name, v_bed.bed_label, v_bed.operational_status
            using errcode = 'P0001';
    end if;

    if p_patient_id is not null then
        select * into v_patient
        from public.patients p
        where p.id = p_patient_id;

        if not found then
            raise exception 'Selected MPI patient (%) not found', p_patient_id
                using errcode = 'P0002';
        end if;
        if v_patient.is_active = false then
            raise exception 'MPI Guardrail: % (%) is deactivated and cannot be admitted', v_patient.full_name, v_patient.mrn
                using errcode = 'P0001';
        end if;
        v_clean_name := v_patient.full_name;
    else
        if char_length(v_clean_name) < 2 then
            raise exception 'Patient full name must be at least 2 characters'
                using errcode = '22023';
        end if;

        select * into v_patient
        from public.patients p
        where p.normalized_name = lower(v_clean_name)
        order by p.id asc
        limit 1;

        if not found then
            insert into public.patients (full_name, data_privacy_consent_at)
            values (v_clean_name, now())
            returning * into v_patient;
        end if;
    end if;

    if exists (select 1 from public.admissions a where a.patient_id = v_patient.id and a.discharged_at is null) then
        raise exception 'Admission Guardrail: % (%) is already actively admitted.', v_patient.full_name, v_patient.mrn
            using errcode = 'P0001';
    end if;

    v_complaint := coalesce(nullif(trim(coalesce(p_chief_complaint, '')), ''), trim(p_illness_category) || ' confinement');

    insert into public.admissions (
        patient_id, bed_id, attending_doctor_id, contagious_status, illness_category,
        stay_days, admitted_by, chief_complaint, admission_icd10, admission_remarks
    )
    values (
        v_patient.id, p_bed_id, v_doctor.id, v_contagious, trim(p_illness_category),
        1, (select auth.uid()), v_complaint, coalesce(v_icd, 'Z04.9'), nullif(trim(coalesce(p_remarks, '')), '')
    )
    returning id into v_admission_id;

    perform private.set_bed_operational_status(p_bed_id, 'Occupied');

    insert into public.discharge_clearances (admission_id, stage, status)
    values
        (v_admission_id, 'clinical', 'Pending'),
        (v_admission_id, 'pharmacy', 'Pending'),
        (v_admission_id, 'billing', 'Pending');

    v_origin := v_bed.room_name || ' • ' || v_bed.bed_label;

    insert into public.billing_ledgers (
        visit_type, patient_id, admission_id, account_label, origin_label, clinical_note,
        doctor_id, doctor_fee_snapshot, status
    )
    values (
        'Inpatient'::text, v_patient.id, v_admission_id, v_clean_name, v_origin, trim(p_illness_category),
        v_doctor.id, v_doctor.consultation_fee, 'Active'
    )
    returning id into v_ledger_id;

    perform private.write_audit_log(
        'ADMIT_INPATIENT',
        'admission',
        'LEDGER-' || v_ledger_id::text,
        jsonb_build_object(
            'admission_id', v_admission_id,
            'patient_id', v_patient.id,
            'patient_name', v_clean_name,
            'bed_id', p_bed_id,
            'origin', v_origin,
            'doctor', v_doctor.full_name,
            'billing_ledger_id', v_ledger_id
        ),
        'Inpatient',
        'Admitted ' || v_clean_name || ' (' || v_patient.mrn || ') to ' || v_origin || ' under ' || v_doctor.full_name || '.',
        null,
        jsonb_build_object('bedId', p_bed_id, 'contagiousStatus', v_contagious::text, 'illnessCategory', trim(p_illness_category), 'admissionIcd10', coalesce(v_icd, 'Z04.9')),
        coalesce(nullif(trim(coalesce(p_remarks, '')), ''), v_complaint)
    );

    return jsonb_build_object(
        'admission_id', v_admission_id,
        'billing_ledger_id', v_ledger_id,
        'patient_id', v_patient.id,
        'mrn', v_patient.mrn,
        'origin_label', v_origin
    );
end;
$$;

create or replace function public.clear_bed_housekeeping(p_bed_id bigint)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_bed record;
begin
    if v_role not in ('Hospital Administrator', 'Front Desk & Admissions Staff') then
        raise exception 'Access Restricted: Only Front Desk / Admissions or Administrator can clear Housekeeping turnover'
            using errcode = '42501';
    end if;

    perform pg_advisory_xact_lock(hashtext('unicare_bed|' || p_bed_id::text));

    select b.id, b.bed_label, b.operational_status, r.room_name
    into v_bed
    from public.beds b
    join public.rooms r on r.id = b.room_id
    where b.id = p_bed_id and b.is_active = true;

    if not found then
        raise exception 'Bed (%) not found or inactive', p_bed_id
            using errcode = 'P0002';
    end if;

    if v_bed.operational_status <> 'Housekeeping' then
        raise exception 'Bed % (%) is %, not awaiting Housekeeping', v_bed.room_name, v_bed.bed_label, v_bed.operational_status
            using errcode = '22023';
    end if;

    perform private.set_bed_operational_status(p_bed_id, 'Available');

    perform private.write_audit_log(
        'BED_HOUSEKEEPING_CLEARED',
        'bed',
        'BED-' || p_bed_id::text,
        jsonb_build_object('bed_id', p_bed_id, 'room', v_bed.room_name, 'bed_label', v_bed.bed_label),
        'Inpatient',
        'Sanitized & released ' || v_bed.room_name || ' • ' || v_bed.bed_label || ' back to Available.',
        jsonb_build_object('status', 'Housekeeping'),
        jsonb_build_object('status', 'Available'),
        'Housekeeping disinfection protocol completed.'
    );

    return jsonb_build_object('bed_id', p_bed_id, 'status', 'Available', 'label', v_bed.room_name || ' • ' || v_bed.bed_label);
end;
$$;

create or replace function public.transfer_ipd_bed(
    p_billing_ledger_id bigint,
    p_new_contagious_status text,
    p_new_illness_category text,
    p_new_bed_id bigint,
    p_new_doctor_name text,
    p_new_icd10 text default null,
    p_prior_days integer default 1,
    p_remarks text default ''
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_contagious text;
    v_ledger record;
    v_adm record;
    v_old_bed record;
    v_new_bed record;
    v_doc record;
    v_prior_days integer := greatest(0, least(365, coalesce(p_prior_days, 1)));
    v_new_origin text;
    v_old_origin text;
    v_icd text := nullif(trim(coalesce(p_new_icd10, '')), '');
    v_clean_remarks text := trim(coalesce(p_remarks, ''));
begin
    if v_role not in ('Hospital Administrator', 'Front Desk & Admissions Staff') then
        raise exception 'Access denied: % cannot transfer inpatient beds', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    if char_length(v_clean_remarks) < 3 then
        raise exception 'Transfer justification / remarks must be at least 3 characters'
            using errcode = '22023';
    end if;

    v_contagious := trim(coalesce(p_new_contagious_status, ''));
    if v_contagious not in ('Contagious', 'Non-Contagious') then
        raise exception 'Invalid contagious status: %', p_new_contagious_status
            using errcode = '22023';
    end if;

    select d.id, d.full_name, d.consultation_fee
    into v_doc
    from public.doctors d
    where d.full_name = trim(p_new_doctor_name) and d.is_active = true;

    if not found then
        raise exception 'Attending specialist (%) not found or inactive', p_new_doctor_name
            using errcode = 'P0002';
    end if;

    perform pg_advisory_xact_lock(hashtext('unicare_ledger|' || p_billing_ledger_id::text));

    select bl.* into v_ledger
    from public.billing_ledgers bl
    where bl.id = p_billing_ledger_id;

    if not found or v_ledger.status <> 'Active' or v_ledger.visit_type <> 'Inpatient'::text or v_ledger.admission_id is null then
        raise exception 'Active inpatient ledger (%) not found', p_billing_ledger_id
            using errcode = 'P0002';
    end if;

    select ad.* into v_adm
    from public.admissions ad
    where ad.id = v_ledger.admission_id and ad.discharged_at is null
    for update of ad;

    if not found then
        raise exception 'Active admission for ledger (%) not found', p_billing_ledger_id
            using errcode = 'P0002';
    end if;

    -- Acquire bed locks in ascending bed_id order to prevent deadlocks
    if v_adm.bed_id <= p_new_bed_id then
        perform pg_advisory_xact_lock(hashtext('unicare_bed|' || v_adm.bed_id::text));
        if p_new_bed_id <> v_adm.bed_id then
            perform pg_advisory_xact_lock(hashtext('unicare_bed|' || p_new_bed_id::text));
        end if;
    else
        perform pg_advisory_xact_lock(hashtext('unicare_bed|' || p_new_bed_id::text));
        perform pg_advisory_xact_lock(hashtext('unicare_bed|' || v_adm.bed_id::text));
    end if;

    select b.id, b.bed_label, r.room_name, r.ward_type, r.daily_rate
    into v_old_bed
    from public.beds b
    join public.rooms r on r.id = b.room_id
    where b.id = v_adm.bed_id;

    select b.id, b.bed_label, b.operational_status, r.room_name, r.ward_type, r.daily_rate
    into v_new_bed
    from public.beds b
    join public.rooms r on r.id = b.room_id
    where b.id = p_new_bed_id and b.is_active = true;

    if not found then
        raise exception 'Target bed (%) not found or inactive', p_new_bed_id
            using errcode = 'P0002';
    end if;

    v_old_origin := v_old_bed.room_name || ' • ' || v_old_bed.bed_label;

    if p_new_bed_id <> v_adm.bed_id then
        if v_new_bed.operational_status <> 'Available' then
            raise exception 'Transfer Error: % is currently %', v_new_bed.bed_label, v_new_bed.operational_status
                using errcode = 'P0001';
        end if;

        v_new_origin := v_new_bed.room_name || ' • ' || v_new_bed.bed_label;

        insert into public.bed_transfer_segments (
            admission_id, from_bed_id, to_bed_id, from_room_name, from_bed_label,
            from_ward_type, from_daily_rate, days_in_from_bed, to_room_name, to_bed_label,
            icd10_snapshot, reason, transferred_by, transferred_by_username
        )
        values (
            v_adm.id, v_old_bed.id, v_new_bed.id, v_old_bed.room_name, v_old_bed.bed_label,
            v_old_bed.ward_type, v_old_bed.daily_rate, v_prior_days, v_new_bed.room_name, v_new_bed.bed_label,
            coalesce(v_icd, v_adm.admission_icd10), v_clean_remarks, (select auth.uid()), private.current_staff_username()
        );

        -- Update admission first (trigger skips bed check for same-tx update after we mark Available/Occupied cleanly)
        perform set_config('unicare.skip_bed_status_check', 'on', true);
        update public.admissions
        set bed_id = p_new_bed_id,
            contagious_status = v_contagious,
            illness_category = trim(p_new_illness_category),
            attending_doctor_id = v_doc.id,
            stay_days = 1,
            admission_icd10 = coalesce(v_icd, admission_icd10)
        where id = v_adm.id;
        perform set_config('unicare.skip_bed_status_check', 'off', true);

        perform private.set_bed_operational_status(v_old_bed.id, 'Housekeeping');
        perform private.set_bed_operational_status(v_new_bed.id, 'Occupied');
    else
        v_new_origin := v_old_origin;
        update public.admissions
        set contagious_status = v_contagious,
            illness_category = trim(p_new_illness_category),
            attending_doctor_id = v_doc.id,
            admission_icd10 = coalesce(v_icd, admission_icd10)
        where id = v_adm.id;
    end if;

    perform private.sync_ledger_on_transfer(
        v_ledger.id,
        v_new_origin,
        trim(p_new_illness_category),
        v_doc.id,
        v_doc.consultation_fee
    );

    perform private.write_audit_log(
        'TRANSFER_INPATIENT_BED',
        'admission',
        'LEDGER-' || v_ledger.id::text,
        jsonb_build_object('admission_id', v_adm.id, 'from_bed', v_old_bed.id, 'to_bed', v_new_bed.id, 'prior_days', v_prior_days),
        'Inpatient',
        'Transferred ' || v_ledger.account_label || ' (' || v_old_origin || ' → ' || v_new_origin || ', frozen prior ' || v_prior_days || 'd @ ₱' || v_old_bed.daily_rate || ').',
        jsonb_build_object('origin', v_old_origin, 'rate', v_old_bed.daily_rate, 'days', v_prior_days),
        jsonb_build_object('origin', v_new_origin, 'rate', v_new_bed.daily_rate, 'doctor', v_doc.full_name, 'illness', trim(p_new_illness_category)),
        v_clean_remarks
    );

    return jsonb_build_object(
        'billing_ledger_id', v_ledger.id,
        'admission_id', v_adm.id,
        'origin_label', v_new_origin,
        'old_bed_status', case when p_new_bed_id <> v_adm.bed_id then 'Housekeeping' else 'Occupied' end
    );
end;
$$;

-- 12d. 3-Stage Discharge Clearance RPCs
create or replace function public.sign_clinical_clearance(
    p_billing_ledger_id bigint,
    p_final_icd10 text,
    p_discharge_disposition text,
    p_prc_license text,
    p_signoff_name text,
    p_remarks text default ''
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_ledger record;
    v_now timestamptz := now();
begin
    if v_role not in ('Hospital Administrator', 'Attending Physician / Clinical') then
        raise exception 'RBAC Guardrail: Only Attending Physician / Clinical or Hospital Administrator can sign Clinical Clearances'
            using errcode = '42501';
    end if;

    if char_length(trim(coalesce(p_final_icd10, ''))) < 3
       or char_length(trim(coalesce(p_prc_license, ''))) < 4
       or char_length(trim(coalesce(p_signoff_name, ''))) < 3
       or char_length(trim(coalesce(p_remarks, ''))) < 3
    then
        raise exception 'Clinical clearance requires Final ICD-10, PRC License, sign-off name, and remarks'
            using errcode = '22023';
    end if;

    select bl.id, bl.account_label, bl.admission_id, bl.visit_type, bl.status
    into v_ledger
    from public.billing_ledgers bl
    where bl.id = p_billing_ledger_id;

    if not found or v_ledger.status <> 'Active' or v_ledger.visit_type <> 'Inpatient'::text or v_ledger.admission_id is null then
        raise exception 'Active inpatient ledger (%) not found', p_billing_ledger_id
            using errcode = 'P0002';
    end if;

    update public.admissions
    set final_icd10 = trim(p_final_icd10),
        discharge_disposition = coalesce(nullif(trim(p_discharge_disposition), ''), 'Improved')
    where id = v_ledger.admission_id;

    insert into public.discharge_clearances (
        admission_id, stage, status, signed_by_staff_id, signed_by_name, signed_by_role, prc_license, remarks, signed_at
    )
    values (
        v_ledger.admission_id, 'clinical', 'Cleared', (select auth.uid()), trim(p_signoff_name), v_role, trim(p_prc_license), trim(p_remarks), v_now
    )
    on conflict (admission_id, stage) do update
    set status = 'Cleared',
        signed_by_staff_id = excluded.signed_by_staff_id,
        signed_by_name = excluded.signed_by_name,
        signed_by_role = excluded.signed_by_role,
        prc_license = excluded.prc_license,
        remarks = excluded.remarks,
        signed_at = excluded.signed_at;

    perform private.write_audit_log(
        'SIGN_CLINICAL_CLEARANCE',
        'admission',
        'LEDGER-' || v_ledger.id::text,
        jsonb_build_object('admission_id', v_ledger.admission_id, 'final_icd10', trim(p_final_icd10), 'disposition', p_discharge_disposition),
        'Clearances',
        'Clinical Discharge Clearance signed for ' || v_ledger.account_label || ' (' || trim(p_final_icd10) || ' • ' || coalesce(nullif(trim(p_discharge_disposition), ''), 'Improved') || ').',
        null, null,
        trim(p_remarks),
        trim(p_signoff_name) || ' (' || trim(p_prc_license) || ')'
    );

    return jsonb_build_object('billing_ledger_id', v_ledger.id, 'stage', 'clinical', 'status', 'Cleared', 'signed_at', v_now);
end;
$$;

create or replace function public.sign_pharmacy_clearance(
    p_billing_ledger_id bigint,
    p_signoff_name text,
    p_remarks text default ''
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_ledger record;
    v_clin_status text;
    v_rx_count integer := 0;
    v_now timestamptz := now();
begin
    if v_role not in ('Hospital Administrator', 'Hospital Pharmacist') then
        raise exception 'RBAC Guardrail: Only Hospital Pharmacist or Hospital Administrator can sign Pharmacy Clearances'
            using errcode = '42501';
    end if;

    if char_length(trim(coalesce(p_signoff_name, ''))) < 3 or char_length(trim(coalesce(p_remarks, ''))) < 3 then
        raise exception 'Pharmacy clearance requires sign-off name and remarks'
            using errcode = '22023';
    end if;

    select bl.id, bl.account_label, bl.admission_id, bl.visit_type, bl.status
    into v_ledger
    from public.billing_ledgers bl
    where bl.id = p_billing_ledger_id;

    if not found or v_ledger.status <> 'Active' or v_ledger.visit_type <> 'Inpatient'::text or v_ledger.admission_id is null then
        raise exception 'Active inpatient ledger (%) not found', p_billing_ledger_id
            using errcode = 'P0002';
    end if;

    select dc.status into v_clin_status
    from public.discharge_clearances dc
    where dc.admission_id = v_ledger.admission_id and dc.stage = 'clinical';

    if coalesce(v_clin_status, 'Pending') not in ('Cleared', 'Overridden') then
        raise exception 'Clearance Sequence Gate: Stage 1 Clinical Clearance must be signed before Pharmacy Clearance'
            using errcode = 'P0001';
    end if;

    select count(*)::integer into v_rx_count
    from public.prescription_items pi
    where pi.billing_ledger_id = v_ledger.id;

    insert into public.discharge_clearances (
        admission_id, stage, status, signed_by_staff_id, signed_by_name, signed_by_role, remarks, signed_at
    )
    values (
        v_ledger.admission_id, 'pharmacy', 'Cleared', (select auth.uid()), trim(p_signoff_name), v_role, trim(p_remarks), v_now
    )
    on conflict (admission_id, stage) do update
    set status = 'Cleared',
        signed_by_staff_id = excluded.signed_by_staff_id,
        signed_by_name = excluded.signed_by_name,
        signed_by_role = excluded.signed_by_role,
        remarks = excluded.remarks,
        signed_at = excluded.signed_at;

    perform private.write_audit_log(
        'SIGN_PHARMACY_CLEARANCE',
        'admission',
        'LEDGER-' || v_ledger.id::text,
        jsonb_build_object('admission_id', v_ledger.admission_id, 'rx_lines', v_rx_count),
        'Clearances',
        'Pharmacy Clearance signed for ' || v_ledger.account_label || ' (' || v_rx_count || ' Rx lines verified).',
        null, null,
        trim(p_remarks),
        trim(p_signoff_name)
    );

    return jsonb_build_object('billing_ledger_id', v_ledger.id, 'stage', 'pharmacy', 'status', 'Cleared', 'signed_at', v_now);
end;
$$;

create or replace function public.admin_override_clearance(
    p_billing_ledger_id bigint,
    p_signoff_name text,
    p_remarks text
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
    v_now timestamptz := now();
begin
    if v_role <> 'Hospital Administrator' then
        raise exception 'RBAC Guardrail: Emergency Clearance Override requires Hospital Administrator credentials'
            using errcode = '42501';
    end if;

    if char_length(trim(coalesce(p_signoff_name, ''))) < 3 or char_length(trim(coalesce(p_remarks, ''))) < 3 then
        raise exception 'Administrator override requires sign-off name and mandatory justification remarks'
            using errcode = '22023';
    end if;

    select bl.id, bl.account_label, bl.origin_label, bl.admission_id, bl.visit_type, bl.status
    into v_ledger
    from public.billing_ledgers bl
    where bl.id = p_billing_ledger_id;

    if not found or v_ledger.status <> 'Active' or v_ledger.visit_type <> 'Inpatient'::text or v_ledger.admission_id is null then
        raise exception 'Active inpatient ledger (%) not found', p_billing_ledger_id
            using errcode = 'P0002';
    end if;

    select ad.id, ad.admission_icd10, ad.final_icd10, ad.discharge_disposition
    into v_adm
    from public.admissions ad
    where ad.id = v_ledger.admission_id;

    update public.admissions
    set final_icd10 = coalesce(nullif(final_icd10, ''), nullif(admission_icd10, ''), 'Z04.9'),
        discharge_disposition = coalesce(nullif(discharge_disposition, ''), 'Improved')
    where id = v_adm.id;

    insert into public.discharge_clearances (
        admission_id, stage, status, signed_by_staff_id, signed_by_name, signed_by_role, prc_license, remarks, signed_at
    )
    values (
        v_adm.id, 'clinical', 'Overridden', (select auth.uid()), trim(p_signoff_name), v_role, 'ADMIN-OVR', trim(p_remarks), v_now
    )
    on conflict (admission_id, stage) do update
    set status = case when public.discharge_clearances.status = 'Pending' then 'Overridden' else public.discharge_clearances.status end,
        signed_by_staff_id = case when public.discharge_clearances.status = 'Pending' then excluded.signed_by_staff_id else public.discharge_clearances.signed_by_staff_id end,
        signed_by_name = case when public.discharge_clearances.status = 'Pending' then excluded.signed_by_name else public.discharge_clearances.signed_by_name end,
        signed_by_role = case when public.discharge_clearances.status = 'Pending' then excluded.signed_by_role else public.discharge_clearances.signed_by_role end,
        prc_license = case when public.discharge_clearances.status = 'Pending' then excluded.prc_license else public.discharge_clearances.prc_license end,
        remarks = case when public.discharge_clearances.status = 'Pending' then excluded.remarks else public.discharge_clearances.remarks end,
        signed_at = case when public.discharge_clearances.status = 'Pending' then excluded.signed_at else public.discharge_clearances.signed_at end;

    insert into public.discharge_clearances (
        admission_id, stage, status, signed_by_staff_id, signed_by_name, signed_by_role, remarks, signed_at
    )
    values (
        v_adm.id, 'pharmacy', 'Overridden', (select auth.uid()), trim(p_signoff_name), v_role, trim(p_remarks), v_now
    )
    on conflict (admission_id, stage) do update
    set status = case when public.discharge_clearances.status = 'Pending' then 'Overridden' else public.discharge_clearances.status end,
        signed_by_staff_id = case when public.discharge_clearances.status = 'Pending' then excluded.signed_by_staff_id else public.discharge_clearances.signed_by_staff_id end,
        signed_by_name = case when public.discharge_clearances.status = 'Pending' then excluded.signed_by_name else public.discharge_clearances.signed_by_name end,
        signed_by_role = case when public.discharge_clearances.status = 'Pending' then excluded.signed_by_role else public.discharge_clearances.signed_by_role end,
        remarks = case when public.discharge_clearances.status = 'Pending' then excluded.remarks else public.discharge_clearances.remarks end,
        signed_at = case when public.discharge_clearances.status = 'Pending' then excluded.signed_at else public.discharge_clearances.signed_at end;

    perform private.write_audit_log(
        'ADMIN_OVERRIDE_CLEARANCE',
        'admission',
        'LEDGER-' || v_ledger.id::text,
        jsonb_build_object('admission_id', v_adm.id),
        'Clearances',
        'Admin Clearance Override granted for ' || v_ledger.account_label || ' (' || v_ledger.origin_label || ').',
        null, null,
        trim(p_remarks),
        trim(p_signoff_name) || ' (Hospital Administrator)'
    );

    return jsonb_build_object('billing_ledger_id', v_ledger.id, 'status', 'Overridden', 'signed_at', v_now);
end;
$$;

-- 12e. Pharmacy Multi-Lot FEFO Dispense, Stock Upsert, CSV Batch Import & Lot Disposal
drop function if exists public.dispense_prescription(bigint, text, jsonb);

create or replace function public.dispense_prescription(
    p_billing_ledger_id bigint,
    p_walkin_name text,
    p_items jsonb,
    p_remarks text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_ledger_id bigint := p_billing_ledger_id;
    v_ledger_status text;
    v_ledger_name text;
    v_ledger_visit_type text;
    v_ticket_code text;
    v_walkin_clean text := trim(coalesce(p_walkin_name, ''));
    v_clean_remarks text := trim(coalesce(p_remarks, ''));
    v_item record;
    v_resolved_items jsonb := '[]'::jsonb;
    v_total_cost numeric(12,2) := 0;
    v_days_left integer;
    v_qty_before integer;
    v_new_balance integer;
    v_expected_lines integer := 0;
    v_locked_lines integer := 0;
    v_summary_parts text[] := array[]::text[];
begin
    if v_role not in ('Hospital Administrator', 'Hospital Pharmacist') then
        raise exception 'Access denied: % cannot dispense medications', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
        raise exception 'Prescription basket is empty'
            using errcode = '22023';
    end if;

    if v_ledger_id is not null then
        perform pg_advisory_xact_lock(hashtext('unicare_ledger|' || v_ledger_id::text));

        select bl.status, bl.account_label, bl.visit_type::text
        into v_ledger_status, v_ledger_name, v_ledger_visit_type
        from public.billing_ledgers bl
        where bl.id = v_ledger_id;

        if not found then
            raise exception 'Target billing ledger (%) not found', v_ledger_id
                using errcode = 'P0002';
        end if;
        if v_ledger_status <> 'Active' then
            raise exception 'Cannot dispense to non-active ledger (status: %)', v_ledger_status
                using errcode = '22023';
        end if;
    end if;

    if exists (
        select 1
        from jsonb_array_elements(p_items) as elem
        where char_length(trim(coalesce(elem->>'drug_code', ''))) < 3
           or coalesce(elem->>'qty', '') !~ '^\d+$'
           or (elem->>'qty')::integer <= 0
    ) then
        raise exception 'All dispensed items must have a valid drug_code and positive whole integer qty'
            using errcode = '22023';
    end if;

    -- Resolve each basket request to a concrete batch_id (explicit batch_id / batch_no, or FEFO fallback)
    with raw_req as (
        select
            upper(trim(elem->>'drug_code')) as drug_code,
            nullif(upper(trim(coalesce(elem->>'batch_no', ''))), '') as req_batch_no,
            case when coalesce(elem->>'batch_id', '') ~ '^\d+$' then (elem->>'batch_id')::bigint else null end as req_batch_id,
            (elem->>'qty')::integer as qty
        from jsonb_array_elements(p_items) as elem
    ),
    matched_req as (
        select
            r.drug_code,
            r.req_batch_no,
            r.req_batch_id,
            r.qty,
            picked.batch_id
        from raw_req r
        left join lateral (
            select mb.id as batch_id
            from public.medications m
            join public.medication_batches mb
              on mb.medication_id = m.id
             and mb.status = 'Active'
            where m.drug_code = r.drug_code
              and (r.req_batch_id is null or mb.id = r.req_batch_id)
              and (r.req_batch_no is null or upper(trim(mb.batch_no)) = r.req_batch_no)
            order by
                case when (mb.expiry_date - current_date) > 30 and mb.stock_qty > 0 then 0 else 1 end asc,
                mb.expiry_date asc,
                mb.id asc
            limit 1
        ) picked on true
    )
    select count(*)::integer into v_expected_lines
    from (select coalesce(batch_id::text, drug_code || '|' || coalesce(req_batch_no, '')) from matched_req group by 1) g;

    -- Fail fast on missing batch/drug
    for v_item in
        with raw_req as (
            select
                upper(trim(elem->>'drug_code')) as drug_code,
                nullif(upper(trim(coalesce(elem->>'batch_no', ''))), '') as req_batch_no,
                case when coalesce(elem->>'batch_id', '') ~ '^\d+$' then (elem->>'batch_id')::bigint else null end as req_batch_id
            from jsonb_array_elements(p_items) as elem
        )
        select r.drug_code, r.req_batch_no
        from raw_req r
        where not exists (
            select 1
            from public.medications m
            join public.medication_batches mb on mb.medication_id = m.id and mb.status = 'Active'
            where m.drug_code = r.drug_code
              and (r.req_batch_id is null or mb.id = r.req_batch_id)
              and (r.req_batch_no is null or upper(trim(mb.batch_no)) = r.req_batch_no)
        )
    loop
        raise exception 'Medication (% / batch %) is unavailable or has no active batch',
            v_item.drug_code, coalesce(v_item.req_batch_no, 'ANY')
            using errcode = 'P0002';
    end loop;

    -- Deadlock-free lock acquisition: deterministic ORDER BY mb.id ASC
    for v_item in
        with raw_req as (
            select
                upper(trim(elem->>'drug_code')) as drug_code,
                nullif(upper(trim(coalesce(elem->>'batch_no', ''))), '') as req_batch_no,
                case when coalesce(elem->>'batch_id', '') ~ '^\d+$' then (elem->>'batch_id')::bigint else null end as req_batch_id,
                (elem->>'qty')::integer as qty
            from jsonb_array_elements(p_items) as elem
        ),
        resolved_req as (
            select
                picked.batch_id,
                sum(r.qty)::integer as qty
            from raw_req r
            join lateral (
                select mb.id as batch_id
                from public.medications m
                join public.medication_batches mb
                  on mb.medication_id = m.id
                 and mb.status = 'Active'
                where m.drug_code = r.drug_code
                  and (r.req_batch_id is null or mb.id = r.req_batch_id)
                  and (r.req_batch_no is null or upper(trim(mb.batch_no)) = r.req_batch_no)
                order by
                    case when (mb.expiry_date - current_date) > 30 and mb.stock_qty > 0 then 0 else 1 end asc,
                    mb.expiry_date asc,
                    mb.id asc
                limit 1
            ) picked on true
            group by picked.batch_id
        )
        select
            rr.qty,
            m.id as medication_id,
            m.drug_code,
            m.generic_name,
            m.dosage_form,
            m.unit_price,
            m.is_vat_exempt_create,
            mb.id as batch_id,
            mb.batch_no,
            mb.stock_qty,
            mb.expiry_date
        from resolved_req rr
        join public.medication_batches mb on mb.id = rr.batch_id and mb.status = 'Active'
        join public.medications m on m.id = mb.medication_id
        order by mb.id asc
        for update of mb
    loop
        v_locked_lines := v_locked_lines + 1;

        v_days_left := (v_item.expiry_date - current_date)::integer;
        if v_days_left <= 30 then
            raise exception 'Hard Block Error: % (% • %) is expired or within 30 days of expiry (% days remaining)',
                v_item.generic_name, v_item.drug_code, v_item.batch_no, v_days_left
                using errcode = 'P0001';
        end if;

        if v_item.qty > v_item.stock_qty then
            raise exception 'Stock Error: Requested % units of % (%), but only % available',
                v_item.qty, v_item.generic_name, v_item.batch_no, v_item.stock_qty
                using errcode = 'P0001';
        end if;

        v_resolved_items := v_resolved_items || jsonb_build_array(
            jsonb_build_object(
                'medication_id', v_item.medication_id,
                'batch_id', v_item.batch_id,
                'batch_no', v_item.batch_no,
                'expiry_date', v_item.expiry_date,
                'is_vat_exempt_create', v_item.is_vat_exempt_create,
                'drug_code', v_item.drug_code,
                'generic_name', v_item.generic_name,
                'dosage_form', v_item.dosage_form,
                'qty', v_item.qty,
                'unit_price', v_item.unit_price
            )
        );
    end loop;

    if v_locked_lines <> v_expected_lines then
        raise exception 'One or more requested medication batches are no longer active'
            using errcode = '40001';
    end if;

    if v_ledger_id is null then
        v_ticket_code := 'OTC-' || nextval('public.otc_ticket_seq')::text;
        v_ledger_name := case
            when v_walkin_clean <> '' then v_walkin_clean || ' (' || v_ticket_code || ')'
            else 'Walk-In Buyer (' || v_ticket_code || ')'
        end;
        v_ledger_visit_type := 'Walk-In OTC';

        insert into public.billing_ledgers (
            visit_type, patient_id, walkin_ticket_code, account_label, origin_label,
            clinical_note, doctor_fee_snapshot, status
        )
        values (
            'Walk-In OTC'::text, null, v_ticket_code, v_ledger_name,
            'Pharmacy Counter • ' || v_ticket_code,
            'Over-the-Counter Pharmacy Purchase', 0, 'Active'
        )
        returning id into v_ledger_id;
    end if;

    for v_item in
        select *
        from jsonb_to_recordset(v_resolved_items) as x(
            medication_id bigint,
            batch_id bigint,
            batch_no text,
            expiry_date date,
            is_vat_exempt_create boolean,
            drug_code text,
            generic_name text,
            dosage_form text,
            qty integer,
            unit_price numeric(12,2)
        )
    loop
        select stock_qty into v_qty_before
        from public.medication_batches
        where id = v_item.batch_id;

        update public.medication_batches
        set stock_qty = stock_qty - v_item.qty
        where id = v_item.batch_id
        returning stock_qty into v_new_balance;

        insert into public.prescription_items (
            billing_ledger_id, medication_id, batch_id,
            batch_no_snapshot, expiry_date_snapshot, is_vat_exempt_create_snapshot,
            drug_name_snapshot, dosage_form_snapshot, qty, unit_price_snapshot, dispensed_by
        )
        values (
            v_ledger_id, v_item.medication_id, v_item.batch_id,
            v_item.batch_no, v_item.expiry_date, coalesce(v_item.is_vat_exempt_create, false),
            v_item.generic_name, v_item.dosage_form, v_item.qty, v_item.unit_price, (select auth.uid())
        );

        insert into public.stock_movements (
            batch_id, movement_type, qty_before, qty_delta, balance_after, billing_ledger_id, note, performed_by
        )
        values (
            v_item.batch_id, 'DISPENSE', v_qty_before, -v_item.qty, v_new_balance, v_ledger_id,
            coalesce(nullif(v_clean_remarks, ''), 'Dispensed to ' || v_ledger_name), (select auth.uid())
        );

        v_total_cost := v_total_cost + round((v_item.qty * v_item.unit_price)::numeric, 2);
        v_summary_parts := array_append(v_summary_parts, v_item.drug_code || ' [' || v_item.batch_no || ']: ' || v_qty_before || ' → ' || v_new_balance);
    end loop;

    perform private.write_audit_log(
        'DISPENSE_PRESCRIPTION',
        'billing_ledger',
        'LEDGER-' || v_ledger_id::text,
        jsonb_build_object(
            'visit_type', v_ledger_visit_type,
            'account_label', v_ledger_name,
            'total_dispensed', v_total_cost,
            'items', v_resolved_items
        ),
        'Pharmacy',
        'Dispensed ₱' || to_char(v_total_cost, 'FM999,999,990.00') || ' to ' || v_ledger_name || ' • ' || array_to_string(v_summary_parts, ' | '),
        null, null,
        coalesce(nullif(v_clean_remarks, ''), 'Routed to ' || v_ledger_name)
    );

    return jsonb_build_object(
        'billing_ledger_id', v_ledger_id,
        'visit_type', v_ledger_visit_type,
        'account_label', v_ledger_name,
        'walkin_ticket_code', v_ticket_code,
        'total_dispensed', v_total_cost,
        'items', v_resolved_items
    );
end;
$$;

drop function if exists public.upsert_medication_stock(text, text, text, text, numeric, integer, date, integer, text);

create or replace function public.upsert_medication_stock(
    p_drug_code text,
    p_batch_no text,
    p_generic_name text,
    p_dosage_form text,
    p_unit_price numeric,
    p_stock_qty integer,
    p_expiry_date date,
    p_low_stock_limit integer default 15,
    p_source text default 'ADD_STOCK',
    p_is_vat_exempt_create boolean default null,
    p_fda_cpr text default null,
    p_remarks text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_code text := upper(trim(coalesce(p_drug_code, '')));
    v_batch text := upper(trim(coalesce(p_batch_no, '')));
    v_name text := trim(coalesce(p_generic_name, ''));
    v_form text := trim(coalesce(p_dosage_form, ''));
    v_movement text;
    v_med_id bigint;
    v_existing_batch record;
    v_new_batch_id bigint;
    v_qty_before integer := 0;
    v_delta integer := 0;
    v_action_type text := 'updated';
begin
    if v_role not in ('Hospital Administrator', 'Hospital Pharmacist') then
        raise exception 'Access denied: % cannot modify pharmacy stock', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    if char_length(v_code) < 3 or char_length(v_batch) < 2 or char_length(v_name) < 2 or char_length(v_form) < 2 then
        raise exception 'Invalid medication fields provided'
            using errcode = '22023';
    end if;
    if p_unit_price is null or p_unit_price <= 0 or p_stock_qty is null or p_stock_qty < 0 or p_expiry_date is null then
        raise exception 'Price must be > 0, stock >= 0, and expiry date required'
            using errcode = '22023';
    end if;

    select m.id into v_med_id
    from public.medications m
    where m.drug_code = v_code
    for update of m;

    if v_med_id is null then
        insert into public.medications (
            drug_code, generic_name, dosage_form, unit_price, low_stock_limit, is_vat_exempt_create, fda_cpr
        )
        values (
            v_code, v_name, v_form, round(p_unit_price, 2), coalesce(p_low_stock_limit, 15),
            coalesce(p_is_vat_exempt_create, false), nullif(trim(coalesce(p_fda_cpr, '')), '')
        )
        returning id into v_med_id;
        v_action_type := 'added';
    else
        update public.medications
        set generic_name = v_name,
            dosage_form = v_form,
            unit_price = round(p_unit_price, 2),
            low_stock_limit = coalesce(p_low_stock_limit, low_stock_limit),
            is_vat_exempt_create = coalesce(p_is_vat_exempt_create, is_vat_exempt_create),
            fda_cpr = coalesce(nullif(trim(coalesce(p_fda_cpr, '')), ''), fda_cpr)
        where id = v_med_id;
    end if;

    -- Multi-lot FEFO: match active or disposed batch by (medication_id, upper(trim(batch_no)))
    select mb.* into v_existing_batch
    from public.medication_batches mb
    where mb.medication_id = v_med_id
      and upper(trim(mb.batch_no)) = v_batch
    order by mb.id desc
    limit 1
    for update of mb;

    if found and v_existing_batch.status = 'Active' then
        v_qty_before := v_existing_batch.stock_qty;
        v_delta := p_stock_qty - v_qty_before;
        update public.medication_batches
        set stock_qty = p_stock_qty,
            expiry_date = p_expiry_date
        where id = v_existing_batch.id;
        v_new_batch_id := v_existing_batch.id;
        v_movement := case
            when p_source = 'CSV_RESTOCK' then 'CSV_RESTOCK'
            when v_delta > 0 then 'RESTOCK_EDIT'
            else 'STOCK_ADJUST'
        end;
    elsif found and v_existing_batch.status = 'Disposed' then
        v_qty_before := 0;
        v_delta := p_stock_qty;
        update public.medication_batches
        set stock_qty = p_stock_qty,
            expiry_date = p_expiry_date,
            status = 'Active',
            disposed_at = null,
            disposed_by = null
        where id = v_existing_batch.id;
        v_new_batch_id := v_existing_batch.id;
        v_action_type := 'added';
        v_movement := case when p_source = 'CSV_RESTOCK' then 'CSV_IMPORT' else 'ADD_BATCH_LOT' end;
    else
        v_qty_before := 0;
        v_delta := p_stock_qty;
        insert into public.medication_batches (medication_id, batch_no, stock_qty, expiry_date, status)
        values (v_med_id, v_batch, p_stock_qty, p_expiry_date, 'Active')
        returning id into v_new_batch_id;
        v_action_type := 'added';
        v_movement := case when p_source = 'CSV_RESTOCK' then 'CSV_IMPORT' else 'ADD_BATCH_LOT' end;
    end if;

    if v_delta <> 0 then
        insert into public.stock_movements (batch_id, movement_type, qty_before, qty_delta, balance_after, note, performed_by)
        values (
            v_new_batch_id,
            v_movement,
            v_qty_before,
            v_delta,
            p_stock_qty,
            coalesce(nullif(trim(coalesce(p_remarks, '')), ''), v_movement || ' for ' || v_code || ' (' || v_batch || ')'),
            (select auth.uid())
        );
    end if;

    perform private.write_audit_log(
        case when v_action_type = 'added' then 'ADD_MEDICATION_LOT' else 'UPDATE_MEDICATION_LOT' end,
        'medication_batch',
        v_code || '::' || v_batch,
        jsonb_build_object('medication_id', v_med_id, 'batch_id', v_new_batch_id, 'stock', p_stock_qty, 'price', round(p_unit_price, 2)),
        'Pharmacy',
        case when v_action_type = 'added'
            then 'Added lot ' || v_code || ' (Batch ' || v_batch || ' • ' || v_name || ') with ' || p_stock_qty || ' units.'
            else 'Updated ' || v_code || ' (' || v_batch || ' • ' || v_name || '): Stock ' || v_qty_before || ' → ' || p_stock_qty || '.'
        end,
        null, null,
        coalesce(nullif(trim(coalesce(p_remarks, '')), ''), 'Inventory lot saved.')
    );

    return jsonb_build_object(
        'medication_id', v_med_id,
        'batch_id', v_new_batch_id,
        'drug_code', v_code,
        'batch_no', v_batch,
        'action', v_action_type
    );
end;
$$;

drop function if exists public.import_pharmacy_csv_batch(jsonb);

create or replace function public.import_pharmacy_csv_batch(
    p_rows jsonb,
    p_file_name text default 'inventory.csv'
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_row jsonb;
    v_res jsonb;
    v_imported integer := 0;
    v_added integer := 0;
    v_updated integer := 0;
    v_file text := coalesce(nullif(trim(p_file_name), ''), 'inventory.csv');
begin
    if v_role not in ('Hospital Administrator', 'Hospital Pharmacist') then
        raise exception 'Access denied: % cannot import pharmacy inventory', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
        raise exception 'CSV import payload must be a non-empty JSON array'
            using errcode = '22023';
    end if;

    for v_row in select * from jsonb_array_elements(p_rows)
    loop
        v_res := public.upsert_medication_stock(
            v_row->>'drug_code',
            v_row->>'batch_no',
            v_row->>'generic_name',
            v_row->>'dosage_form',
            (v_row->>'unit_price')::numeric,
            (v_row->>'stock_qty')::integer,
            (v_row->>'expiry_date')::date,
            null,
            'CSV_RESTOCK',
            null,
            null,
            'CSV batch import (' || v_file || ')'
        );
        v_imported := v_imported + 1;
        if v_res->>'action' = 'added' then
            v_added := v_added + 1;
        else
            v_updated := v_updated + 1;
        end if;
    end loop;

    perform private.write_audit_log(
        'CSV_BATCH_IMPORT',
        'medication_batch',
        v_file,
        jsonb_build_object('imported', v_imported, 'added', v_added, 'updated', v_updated),
        'Pharmacy',
        'Imported ' || v_imported || ' medication lot(s) from ' || v_file || ' (' || v_added || ' added, ' || v_updated || ' updated).',
        null, null,
        'CSV batch import.'
    );

    return jsonb_build_object('imported', v_imported, 'added', v_added, 'updated', v_updated);
end;
$$;

drop function if exists public.dispose_expired_batch(text);

create or replace function public.dispose_expired_batch(
    p_drug_code text,
    p_batch_no text default null,
    p_batch_id bigint default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_code text := upper(trim(coalesce(p_drug_code, '')));
    v_batch_no text := nullif(upper(trim(coalesce(p_batch_no, ''))), '');
    v_batch record;
    v_days_left integer;
begin
    if v_role not in ('Hospital Administrator', 'Hospital Pharmacist') then
        raise exception 'Access denied: % cannot dispose expired batches', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    select
        mb.id as batch_id,
        mb.batch_no,
        mb.stock_qty,
        mb.expiry_date,
        m.id as medication_id,
        m.drug_code,
        m.generic_name,
        m.dosage_form
    into v_batch
    from public.medications m
    join public.medication_batches mb on mb.medication_id = m.id and mb.status = 'Active'
    where m.drug_code = v_code
      and (p_batch_id is null or mb.id = p_batch_id)
      and (v_batch_no is null or upper(trim(mb.batch_no)) = v_batch_no)
    order by mb.expiry_date asc, mb.id asc
    limit 1
    for update of mb;

    if not found then
        raise exception 'No active batch found for % (batch %)', v_code, coalesce(v_batch_no, 'ANY')
            using errcode = 'P0002';
    end if;

    v_days_left := (v_batch.expiry_date - current_date)::integer;
    if v_days_left > 30 then
        raise exception 'Only expired or <=30-day blocked batches can be disposed (% has % days remaining)',
            v_batch.drug_code, v_days_left
            using errcode = '22023';
    end if;

    update public.medication_batches
    set status = 'Disposed',
        stock_qty = 0,
        disposed_at = now(),
        disposed_by = (select auth.uid())
    where id = v_batch.batch_id;

    if v_batch.stock_qty > 0 then
        insert into public.stock_movements (batch_id, movement_type, qty_before, qty_delta, balance_after, note, performed_by)
        values (
            v_batch.batch_id,
            'EXPIRED_DISPOSAL',
            v_batch.stock_qty,
            -v_batch.stock_qty,
            0,
            'Quarantined expired lot ' || v_batch.batch_no || ' (Exp: ' || v_batch.expiry_date || ').',
            (select auth.uid())
        );
    end if;

    perform private.write_audit_log(
        'DISPOSE_EXPIRED_BATCH',
        'medication_batch',
        v_batch.drug_code || '::' || v_batch.batch_no,
        jsonb_build_object(
            'batch_id', v_batch.batch_id,
            'drug_code', v_batch.drug_code,
            'batch_no', v_batch.batch_no,
            'qty_disposed', v_batch.stock_qty,
            'expiry_date', v_batch.expiry_date
        ),
        'Pharmacy',
        'Disposed expired lot ' || v_batch.drug_code || ' (' || v_batch.batch_no || ' • ' || v_batch.generic_name || '): ' || v_batch.stock_qty || ' → 0 units.',
        null, null,
        'Expired ' || v_batch.expiry_date || '; quarantined per DOH HPMM 4th Ed.'
    );

    return jsonb_build_object(
        'batch_id', v_batch.batch_id,
        'drug_code', v_batch.drug_code,
        'batch_no', v_batch.batch_no,
        'qty_disposed', v_batch.stock_qty
    );
end;
$$;

-- 12f. OPD Book, Reschedule & Cancel RPCs
drop function if exists public.book_outpatient_appointment(text, text, text, date);

create or replace function public.book_outpatient_appointment(
    p_patient_name text,
    p_doctor_name text,
    p_time_slot text,
    p_appointment_date date default current_date,
    p_patient_id bigint default null,
    p_priority text default 'Routine',
    p_chief_complaint text default null,
    p_vitals_bp text default null,
    p_vitals_temp text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_clean_name text := trim(coalesce(p_patient_name, ''));
    v_target_date date := coalesce(p_appointment_date, current_date);
    v_priority text := coalesce(nullif(trim(p_priority), ''), 'Routine');
    v_complaint text := coalesce(nullif(trim(coalesce(p_chief_complaint, '')), ''), 'Outpatient Consultation');
    v_doctor record;
    v_patient public.patients%rowtype;
    v_appointment_id bigint;
    v_ledger_id bigint;
    v_queue_pos integer;
    v_origin text;
begin
    if v_role not in ('Hospital Administrator', 'Front Desk & Admissions Staff') then
        raise exception 'Access denied: % cannot book outpatient consultations', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    if v_priority not in ('Routine', 'Priority / Senior-PWD', 'Urgent') then
        raise exception 'Invalid triage priority: %', v_priority
            using errcode = '22023';
    end if;

    select d.id, d.full_name, d.specialty, d.consultation_fee
    into v_doctor
    from public.doctors d
    where d.full_name = trim(p_doctor_name) and d.is_active = true;

    if not found then
        raise exception 'Doctor (%) not found or inactive', p_doctor_name
            using errcode = 'P0002';
    end if;

    perform pg_advisory_xact_lock(
        hashtext(v_doctor.id::text || '|' || v_target_date::text || '|' || p_time_slot)
    );

    if p_patient_id is not null then
        select * into v_patient
        from public.patients p
        where p.id = p_patient_id;

        if not found then
            raise exception 'Selected MPI patient (%) not found', p_patient_id
                using errcode = 'P0002';
        end if;
        if v_patient.is_active = false then
            raise exception 'MPI Guardrail: % (%) is deactivated and cannot book OPD appointments', v_patient.full_name, v_patient.mrn
                using errcode = 'P0001';
        end if;
        v_clean_name := v_patient.full_name;
    else
        if char_length(v_clean_name) < 2 then
            raise exception 'Outpatient full name must be at least 2 characters'
                using errcode = '22023';
        end if;

        select * into v_patient
        from public.patients p
        where p.normalized_name = lower(v_clean_name)
        order by p.id asc
        limit 1;

        if not found then
            insert into public.patients (full_name, data_privacy_consent_at)
            values (v_clean_name, now())
            returning * into v_patient;
        end if;
    end if;

    insert into public.appointments (
        patient_id, doctor_id, appointment_date, time_slot, status, booked_by,
        priority, chief_complaint, vitals_bp, vitals_temp
    )
    values (
        v_patient.id, v_doctor.id, v_target_date, p_time_slot, 'Active', (select auth.uid()),
        v_priority, v_complaint,
        coalesce(nullif(trim(coalesce(p_vitals_bp, '')), ''), '120/80'),
        coalesce(nullif(trim(coalesce(p_vitals_temp, '')), ''), '36.7°C')
    )
    returning id into v_appointment_id;

    select count(*)::integer into v_queue_pos
    from public.appointments ap
    where ap.doctor_id = v_doctor.id
      and ap.appointment_date = v_target_date
      and ap.time_slot = p_time_slot
      and ap.status = 'Active';

    v_origin := 'Triage • ' || v_target_date::text || ' • ' || p_time_slot;

    insert into public.billing_ledgers (
        visit_type, patient_id, appointment_id, account_label, origin_label, clinical_note,
        doctor_id, doctor_fee_snapshot, status
    )
    values (
        'Outpatient'::text, v_patient.id, v_appointment_id, v_clean_name, v_origin,
        v_complaint || ' (' || v_doctor.specialty || ')', v_doctor.id, v_doctor.consultation_fee, 'Active'
    )
    returning id into v_ledger_id;

    perform private.write_audit_log(
        'BOOK_APPOINTMENT',
        'appointment',
        'LEDGER-' || v_ledger_id::text,
        jsonb_build_object(
            'appointment_id', v_appointment_id,
            'patient_id', v_patient.id,
            'doctor', v_doctor.full_name,
            'time_slot', p_time_slot,
            'queue_position', v_queue_pos
        ),
        'Triage',
        'Booked OPD appointment for ' || v_clean_name || ' (' || v_patient.mrn || ') with ' || v_doctor.full_name || ' at ' || v_target_date::text || ' ' || p_time_slot || '.',
        null,
        jsonb_build_object('priority', v_priority, 'chiefComplaint', v_complaint, 'slot', v_target_date::text || ' ' || p_time_slot),
        v_priority || ' • ' || v_complaint
    );

    return jsonb_build_object(
        'appointment_id', v_appointment_id,
        'billing_ledger_id', v_ledger_id,
        'queue_position', v_queue_pos,
        'origin_label', v_origin,
        'mrn', v_patient.mrn
    );
end;
$$;

create or replace function public.reschedule_opd_appointment(
    p_billing_ledger_id bigint,
    p_new_doctor_name text,
    p_new_date date,
    p_new_slot text,
    p_reason text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_ledger record;
    v_app record;
    v_old_doc text;
    v_new_doc record;
    v_target_date date := coalesce(p_new_date, current_date);
    v_clean_reason text := trim(coalesce(p_reason, ''));
    v_new_origin text;
begin
    if v_role not in ('Hospital Administrator', 'Front Desk & Admissions Staff') then
        raise exception 'Access denied: % cannot reschedule outpatient appointments', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    if char_length(v_clean_reason) < 3 then
        raise exception 'Reschedule reason / remarks must be at least 3 characters'
            using errcode = '22023';
    end if;

    select d.id, d.full_name, d.consultation_fee
    into v_new_doc
    from public.doctors d
    where d.full_name = trim(p_new_doctor_name) and d.is_active = true;

    if not found then
        raise exception 'Doctor (%) not found or inactive', p_new_doctor_name
            using errcode = 'P0002';
    end if;

    perform pg_advisory_xact_lock(
        hashtext(v_new_doc.id::text || '|' || v_target_date::text || '|' || p_new_slot)
    );

    select bl.* into v_ledger
    from public.billing_ledgers bl
    where bl.id = p_billing_ledger_id;

    if not found or v_ledger.status <> 'Active' or v_ledger.visit_type <> 'Outpatient'::text or v_ledger.appointment_id is null then
        raise exception 'Active outpatient ledger (%) not found', p_billing_ledger_id
            using errcode = 'P0002';
    end if;

    select ap.* into v_app
    from public.appointments ap
    where ap.id = v_ledger.appointment_id and ap.status = 'Active'
    for update of ap;

    if not found then
        raise exception 'Active outpatient appointment for ledger (%) not found', p_billing_ledger_id
            using errcode = 'P0002';
    end if;

    select d.full_name into v_old_doc from public.doctors d where d.id = v_app.doctor_id;

    update public.appointments
    set doctor_id = v_new_doc.id,
        appointment_date = v_target_date,
        time_slot = p_new_slot
    where id = v_app.id;

    v_new_origin := 'Triage • ' || v_target_date::text || ' • ' || p_new_slot;

    perform private.sync_ledger_on_opd_reschedule(
        v_ledger.id,
        v_new_doc.id,
        v_new_doc.consultation_fee,
        v_new_origin
    );

    perform private.write_audit_log(
        'RESCHEDULE_APPOINTMENT',
        'appointment',
        'LEDGER-' || v_ledger.id::text,
        jsonb_build_object('appointment_id', v_app.id, 'new_doctor', v_new_doc.full_name, 'new_date', v_target_date, 'new_slot', p_new_slot),
        'Triage',
        'Rescheduled ' || v_ledger.account_label || ' from ' || v_old_doc || ' @ ' || v_app.appointment_date || ' ' || v_app.time_slot || ' → ' || v_new_doc.full_name || ' @ ' || v_target_date || ' ' || p_new_slot || '.',
        jsonb_build_object('schedule', v_old_doc || ' @ ' || v_app.appointment_date || ' ' || v_app.time_slot),
        jsonb_build_object('schedule', v_new_doc.full_name || ' @ ' || v_target_date || ' ' || p_new_slot),
        v_clean_reason
    );

    return jsonb_build_object(
        'appointment_id', v_app.id,
        'billing_ledger_id', v_ledger.id,
        'origin_label', v_new_origin
    );
end;
$$;

create or replace function public.cancel_opd_appointment(
    p_billing_ledger_id bigint,
    p_reason_code text,
    p_reason text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_user text := coalesce(private.current_staff_username(), 'staff');
    v_ledger record;
    v_app record;
    v_doc_name text;
    v_rx_count integer := 0;
    v_ticket_code text;
    v_clean_code text := coalesce(nullif(trim(p_reason_code), ''), 'Patient Requested');
    v_clean_reason text := trim(coalesce(p_reason, ''));
    v_full_reason text;
    v_now timestamptz := now();
    v_note text;
begin
    if v_role not in ('Hospital Administrator', 'Front Desk & Admissions Staff') then
        raise exception 'Access denied: % cannot cancel outpatient appointments', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    if char_length(v_clean_reason) < 3 then
        raise exception 'Cancellation reason / remarks must be at least 3 characters'
            using errcode = '22023';
    end if;

    v_full_reason := '[' || v_clean_code || '] ' || v_clean_reason;

    perform pg_advisory_xact_lock(hashtext('unicare_ledger|' || p_billing_ledger_id::text));

    select bl.* into v_ledger
    from public.billing_ledgers bl
    where bl.id = p_billing_ledger_id;

    if not found or v_ledger.status <> 'Active' or v_ledger.visit_type <> 'Outpatient'::text or v_ledger.appointment_id is null then
        raise exception 'Active outpatient ledger (%) not found', p_billing_ledger_id
            using errcode = 'P0002';
    end if;

    select ap.* into v_app
    from public.appointments ap
    where ap.id = v_ledger.appointment_id and ap.status = 'Active'
    for update of ap;

    if not found then
        raise exception 'Active outpatient appointment for ledger (%) not found', p_billing_ledger_id
            using errcode = 'P0002';
    end if;

    select d.full_name into v_doc_name from public.doctors d where d.id = v_app.doctor_id;

    update public.appointments
    set status = 'Cancelled',
        cancellation_reason_code = v_clean_code,
        cancellation_reason = v_full_reason,
        cancelled_by = (select auth.uid()),
        cancelled_by_label = v_user || ' (' || v_role || ')',
        cancelled_at = v_now
    where id = v_app.id;

    select count(*)::integer into v_rx_count
    from public.prescription_items pi
    where pi.billing_ledger_id = v_ledger.id;

    if v_rx_count > 0 then
        v_ticket_code := 'OTC-' || nextval('public.otc_ticket_seq')::text;
        perform private.commit_opd_cancellation(
            v_ledger.id,
            true,
            v_ticket_code,
            'Pharmacy Counter • Cancelled OPD (' || v_app.time_slot || ')',
            'OTC Pharmacy Retain (' || v_rx_count || ' item(s))',
            v_full_reason,
            v_now
        );
        v_note := 'Consultation cancelled; dispensed pharmacy charges retained as Walk-In OTC (' || v_ticket_code || ').';
    else
        perform private.commit_opd_cancellation(
            v_ledger.id,
            false,
            null,
            v_ledger.origin_label,
            v_ledger.clinical_note,
            v_full_reason,
            v_now
        );
        v_note := 'Linked OPD ledger cancelled.';
    end if;

    perform private.write_audit_log(
        'CANCEL_APPOINTMENT',
        'appointment',
        'LEDGER-' || v_ledger.id::text,
        jsonb_build_object('appointment_id', v_app.id, 'reason_code', v_clean_code, 'converted_to_otc', (v_rx_count > 0), 'walkin_ticket_code', v_ticket_code),
        'Triage',
        'Cancelled OPD consultation (' || v_clean_code || ') for ' || v_ledger.account_label || ' (' || v_doc_name || ' @ ' || v_app.time_slot || '). ' || v_note,
        jsonb_build_object('status', 'Active', 'doctor', v_doc_name, 'slot', v_app.time_slot),
        jsonb_build_object('status', 'Cancelled', 'cancellationReasonCode', v_clean_code),
        v_full_reason
    );

    return jsonb_build_object(
        'appointment_id', v_app.id,
        'billing_ledger_id', v_ledger.id,
        'converted_to_otc', (v_rx_count > 0),
        'walkin_ticket_code', v_ticket_code,
        'note', v_note
    );
end;
$$;

-- 12g. Statutory Settlement & Promissory Note RPCs
drop function if exists public.settle_billing_ledger(bigint, text, numeric, numeric, integer);

create or replace function public.update_inpatient_stay_days(
    p_billing_ledger_id bigint,
    p_stay_days integer,
    p_expected_version integer default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $
declare
    v_role text := private.current_staff_role();
    v_ledger record;
    v_adm_version integer;
begin
    if v_role not in ('Hospital Administrator', 'Billing & Discharge Officer') then
        raise exception 'Access denied: % cannot update stay duration', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    if p_stay_days is null or p_stay_days < 1 or p_stay_days > 365 then
        raise exception 'Stay duration must be between 1 and 365 days'
            using errcode = '22023';
    end if;

    select bl.id, bl.visit_type, bl.status, bl.admission_id
    into v_ledger
    from public.billing_ledgers bl
    where bl.id = p_billing_ledger_id
    for update of bl;

    if not found then
        raise exception 'Billing ledger (%) not found', p_billing_ledger_id
            using errcode = 'P0002';
    end if;
    if v_ledger.status <> 'Active' or v_ledger.visit_type <> 'Inpatient' or v_ledger.admission_id is null then
        raise exception 'Stay duration can only be modified on active inpatient ledgers'
            using errcode = '22023';
    end if;

    select ad.version into v_adm_version
    from public.admissions ad
    where ad.id = v_ledger.admission_id
    for update of ad;

    if p_expected_version is not null and v_adm_version <> p_expected_version then
        raise exception 'Optimistic Concurrency Conflict: Admission (%) was modified concurrently (expected version %, current %)',
            v_ledger.admission_id, p_expected_version, v_adm_version
            using errcode = '40001';
    end if;

    update public.admissions
    set stay_days = p_stay_days
    where id = v_ledger.admission_id
    returning version into v_adm_version;

    insert into public.audit_logs (actor_staff_id, actor_role, action, entity_type, entity_id, details)
    values (
        (select auth.uid()),
        v_role,
        'UPDATE_STAY_DAYS',
        'admission',
        v_ledger.admission_id::text,
        jsonb_build_object('billing_ledger_id', p_billing_ledger_id, 'stay_days', p_stay_days, 'version', v_adm_version)
    );

    return jsonb_build_object(
        'billing_ledger_id', p_billing_ledger_id,
        'stay_days', p_stay_days,
        'version', v_adm_version
    );
end;
$;

revoke all on function public.update_inpatient_stay_days(bigint, integer, integer) from public, anon;
grant execute on function public.update_inpatient_stay_days(bigint, integer, integer) to authenticated;

create or replace function public.settle_billing_ledger(
    p_billing_ledger_id bigint,
    p_payment_type text,
    p_discount numeric default 0,
    p_surcharge numeric default 0,
    p_expected_version integer default null,
    p_discount_type text default 'None',
    p_phic_case_code text default 'NONE',
    p_phic_amount numeric default 0,
    p_hmo_amount numeric default 0,
    p_remarks text default '',
    p_pn_comaker text default null,
    p_pn_guarantor_id text default null,
    p_pn_contact text default null,
    p_pn_security text default null,
    p_pn_due_date date default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_user text := coalesce(private.current_staff_username(), 'billing');
    v_ledger record;
    v_patient_mrn text := '';
    v_patient_discount_id text := '';
    v_adm record;
    v_doc_name text := null;
    v_doc_specialty text := null;
    v_doc_vat boolean := false;
    v_prior_room_cost numeric(12,2) := 0;
    v_curr_room_cost numeric(12,2) := 0;
    v_room_cost numeric(12,2) := 0;
    v_doctor_cost numeric(12,2) := 0;
    v_pharmacy_cost numeric(12,2) := 0;
    v_create_exempt_pharm numeric(12,2) := 0;
    v_vatable_pharm numeric(12,2) := 0;
    v_pf_vatable numeric(12,2) := 0;
    v_pf_exempt numeric(12,2) := 0;
    v_vatable_gross numeric(12,2) := 0;
    v_vat_exempt_gross numeric(12,2) := 0;
    v_gross numeric(12,2) := 0;
    v_disc_type text := coalesce(nullif(trim(p_discount_type), ''), 'None');
    v_phic_code text := coalesce(nullif(trim(p_phic_case_code), ''), 'NONE');
    v_vat_stripped numeric(12,2) := 0;
    v_vat_exempt_amt numeric(12,2) := 0;
    v_vat_exempt_base numeric(12,2) := 0;
    v_stat_disc numeric(12,2) := 0;
    v_after_stat numeric(12,2) := 0;
    v_phic_raw numeric(12,2) := round(greatest(0, coalesce(p_phic_amount, 0)), 2);
    v_phic_deduct numeric(12,2) := 0;
    v_after_phic numeric(12,2) := 0;
    v_hmo_raw numeric(12,2) := round(greatest(0, coalesce(p_hmo_amount, 0)), 2);
    v_manual_raw numeric(12,2) := round(coalesce(p_discount, 0), 2);
    v_hmo_deduct numeric(12,2) := 0;
    v_manual_deduct numeric(12,2) := 0;
    v_surcharge numeric(12,2) := round(coalesce(p_surcharge, 0), 2);
    v_final_total numeric(12,2) := 0;
    v_or_seq integer;
    v_inv_seq integer;
    v_gp_seq integer;
    v_date_stamp text;
    v_or_number text;
    v_invoice_number text;
    v_gate_pass_code text := null;
    v_now timestamptz := now();
    v_ward_released text;
    v_cashier_signoff text;
    v_items jsonb := '[]'::jsonb;
    v_seg_items jsonb := '[]'::jsonb;
    v_pharm_items jsonb := '[]'::jsonb;
    v_clin_clr text;
    v_pharm_clr text;
    v_pn_override boolean := false;
    v_clean_remarks text := trim(coalesce(p_remarks, ''));
begin
    if v_role not in ('Hospital Administrator', 'Billing & Discharge Officer') then
        raise exception 'Access denied: % cannot settle billing ledgers', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    if p_payment_type not in ('Paid', 'Promissory Note') then
        raise exception 'Invalid payment type: %', p_payment_type
            using errcode = '22023';
    end if;

    if v_disc_type not in ('None', 'Senior Citizen', 'PWD') then
        raise exception 'Invalid statutory discount type: %', v_disc_type
            using errcode = '22023';
    end if;

    if v_manual_raw < 0 or v_surcharge < 0 or v_phic_raw < 0 or v_hmo_raw < 0 then
        raise exception 'Discount, PhilHealth, HMO, and surcharge amounts must be 0 or greater'
            using errcode = '22023';
    end if;

    perform pg_advisory_xact_lock(hashtext('unicare_ledger|' || p_billing_ledger_id::text));

    select * into v_ledger
    from public.billing_ledgers bl
    where bl.id = p_billing_ledger_id
    for update of bl;

    if not found then
        raise exception 'Billing ledger (%) not found', p_billing_ledger_id
            using errcode = 'P0002';
    end if;

    if p_expected_version is not null and v_ledger.version <> p_expected_version then
        raise exception 'Optimistic Concurrency Conflict: Billing ledger (%) was modified concurrently (expected version %, current %)',
            p_billing_ledger_id, p_expected_version, v_ledger.version
            using errcode = '40001';
    end if;

    if v_ledger.status <> 'Active' then
        raise exception 'Billing ledger (%) is already %', p_billing_ledger_id, v_ledger.status
            using errcode = '22023';
    end if;

    if p_payment_type = 'Promissory Note' and v_ledger.visit_type <> 'Inpatient'::text then
        raise exception 'Promissory Note is permitted for Inpatient (IPD) confinements only under RA 9439 (% visits must be paid in full)',
            v_ledger.visit_type::text
            using errcode = '22023';
    end if;

    if v_ledger.patient_id is not null then
        select coalesce(p.mrn, ''), coalesce(p.discount_id, '')
        into v_patient_mrn, v_patient_discount_id
        from public.patients p
        where p.id = v_ledger.patient_id;
    end if;

    if v_ledger.visit_type = 'Inpatient'::text and v_ledger.admission_id is not null then
        -- Stage 3 Billing Clearance Gate Enforcement
        select
            max(case when dc.stage = 'clinical' then dc.status end),
            max(case when dc.stage = 'pharmacy' then dc.status end)
        into v_clin_clr, v_pharm_clr
        from public.discharge_clearances dc
        where dc.admission_id = v_ledger.admission_id;

        if coalesce(v_clin_clr, 'Pending') not in ('Cleared', 'Overridden')
           or coalesce(v_pharm_clr, 'Pending') not in ('Cleared', 'Overridden')
        then
            raise exception 'Clearance Gate Locked: Complete Attending Physician (Clinical) and Pharmacist clearances before discharging (Clinical: %, Pharmacy: %)',
                coalesce(v_clin_clr, 'Pending'), coalesce(v_pharm_clr, 'Pending')
                using errcode = 'P0001';
        end if;

        select ad.id, ad.bed_id, ad.stay_days, b.bed_label, r.room_name, r.ward_type, r.daily_rate, r.ra9439_covered
        into v_adm
        from public.admissions ad
        join public.beds b on b.id = ad.bed_id
        join public.rooms r on r.id = b.room_id
        where ad.id = v_ledger.admission_id
        for update of ad;

        -- RA 9439 Private Room Exception: ONLY Hospital Administrator may issue Promissory Note on Room E1
        if p_payment_type = 'Promissory Note' and coalesce(v_adm.ra9439_covered, true) = false then
            if v_role <> 'Hospital Administrator' then
                raise exception 'RA 9439 Private Room Exception: % is excluded from statutory ward promissory discharge and requires Hospital Administrator override.',
                    v_adm.room_name
                    using errcode = '42501';
            end if;
            v_pn_override := true;
        end if;

        select
            coalesce(sum(bts.frozen_charge), 0)::numeric(12,2),
            coalesce(
                jsonb_agg(
                    jsonb_build_object(
                        'title', 'Prior Transferred Bed Charge',
                        'subtitle', bts.from_room_name || ' • ' || bts.from_bed_label || ' (' || bts.days_in_from_bed || 'd @ ₱' || to_char(bts.from_daily_rate, 'FM999,999,990.00') || '/day)',
                        'amount', bts.frozen_charge
                    )
                    order by bts.id asc
                ) filter (where bts.days_in_from_bed > 0),
                '[]'::jsonb
            )
        into v_prior_room_cost, v_seg_items
        from public.bed_transfer_segments bts
        where bts.admission_id = v_adm.id;

        v_curr_room_cost := round((v_adm.daily_rate * v_adm.stay_days)::numeric, 2);
        v_room_cost := round((v_curr_room_cost + v_prior_room_cost)::numeric, 2);
        v_ward_released := v_adm.room_name || ' • ' || v_adm.bed_label || ' (' || v_adm.ward_type || ' → Housekeeping)';

        if v_curr_room_cost > 0 then
            v_items := v_items || jsonb_build_array(
                jsonb_build_object(
                    'title', v_adm.ward_type || ' Room Charges',
                    'subtitle', v_adm.room_name || ' • ' || v_adm.stay_days || ' day' || case when v_adm.stay_days > 1 then 's' else '' end || ' @ ₱' || to_char(v_adm.daily_rate, 'FM999,999,990.00') || '/day',
                    'amount', v_curr_room_cost
                )
            );
        end if;
        v_items := v_items || v_seg_items;
    else
        v_ward_released := v_ledger.origin_label;
    end if;

    v_doctor_cost := round(coalesce(v_ledger.doctor_fee_snapshot, 0), 2);
    if v_ledger.doctor_id is not null and v_doctor_cost > 0 then
        select d.full_name, d.specialty, d.is_vat_registered
        into v_doc_name, v_doc_specialty, v_doc_vat
        from public.doctors d
        where d.id = v_ledger.doctor_id;

        if coalesce(v_doc_vat, false) then
            v_pf_vatable := v_doctor_cost;
        else
            v_pf_exempt := v_doctor_cost;
        end if;

        v_items := v_items || jsonb_build_array(
            jsonb_build_object(
                'title', 'Attending Specialist Consultation',
                'subtitle', coalesce(v_doc_name || ' (' || v_doc_specialty || ')', 'Attending Physician'),
                'amount', v_doctor_cost
            )
        );
    end if;

    select
        coalesce(sum(pi.subtotal), 0)::numeric(12,2),
        coalesce(sum(pi.subtotal) filter (where pi.is_vat_exempt_create_snapshot or m.is_vat_exempt_create), 0)::numeric(12,2),
        coalesce(sum(pi.subtotal) filter (where not (pi.is_vat_exempt_create_snapshot or m.is_vat_exempt_create)), 0)::numeric(12,2),
        coalesce(
            jsonb_agg(
                jsonb_build_object(
                    'title', '[' || m.drug_code || coalesce(' • ' || nullif(pi.batch_no_snapshot, ''), '') || '] ' || pi.drug_name_snapshot || ' (' || pi.dosage_form_snapshot || ')',
                    'subtitle', pi.qty || ' unit' || case when pi.qty > 1 then 's' else '' end || ' @ ₱' || to_char(pi.unit_price_snapshot, 'FM999,999,990.00'),
                    'amount', pi.subtotal
                )
                order by pi.id asc
            ),
            '[]'::jsonb
        )
    into v_pharmacy_cost, v_create_exempt_pharm, v_vatable_pharm, v_pharm_items
    from public.prescription_items pi
    join public.medications m on m.id = pi.medication_id
    where pi.billing_ledger_id = v_ledger.id;

    v_items := v_items || v_pharm_items;
    v_gross := round(v_room_cost + v_doctor_cost + v_pharmacy_cost, 2);

    -- Sequential Philippine Statutory Math:
    -- IPD: NIRC Sec. 109(1)(G) VAT-exempt facility/pharmacy; OPD/OTC: CREATE mixed VAT split
    if v_ledger.visit_type = 'Inpatient'::text then
        v_vatable_gross := round(v_pf_vatable, 2);
        v_vat_exempt_gross := round(v_room_cost + v_pharmacy_cost + v_pf_exempt, 2);
    else
        v_vatable_gross := round(v_vatable_pharm + v_pf_vatable, 2);
        v_vat_exempt_gross := round(v_create_exempt_pharm + v_pf_exempt, 2);
    end if;

    if v_disc_type in ('Senior Citizen', 'PWD') then
        v_vat_stripped := round((v_vatable_gross / 1.12)::numeric, 2);
        v_vat_exempt_amt := round((v_vatable_gross - v_vat_stripped)::numeric, 2);
        v_vat_exempt_base := round((v_vat_stripped + v_vat_exempt_gross)::numeric, 2);
        v_stat_disc := round((v_vat_exempt_base * 0.20)::numeric, 2);
        v_after_stat := round(greatest(0, v_vat_exempt_base - v_stat_disc)::numeric, 2);
    else
        v_after_stat := v_gross;
    end if;

    if v_manual_raw > round(v_after_stat + v_surcharge, 2) then
        raise exception 'Billing Validation Error: Discount (₱%) cannot exceed billable total (₱%)',
            v_manual_raw, round(v_after_stat + v_surcharge, 2)
            using errcode = '22023';
    end if;

    v_phic_deduct := round(least(v_after_stat, v_phic_raw)::numeric, 2);
    v_after_phic := round(greatest(0, v_after_stat - v_phic_deduct)::numeric, 2);
    v_hmo_deduct := round(least(v_after_phic, v_hmo_raw)::numeric, 2);
    v_manual_deduct := round(least(greatest(0, v_after_phic - v_hmo_deduct), v_manual_raw)::numeric, 2);
    v_final_total := round(greatest(0, v_after_phic - v_hmo_deduct - v_manual_deduct) + v_surcharge, 2);

    insert into public.daily_receipt_counters (receipt_date, last_seq, last_invoice_seq, last_gatepass_seq)
    values (
        current_date,
        1,
        1,
        case when v_ledger.visit_type = 'Inpatient'::text then 1 else 0 end
    )
    on conflict (receipt_date)
    do update set
        last_seq = public.daily_receipt_counters.last_seq + 1,
        last_invoice_seq = public.daily_receipt_counters.last_invoice_seq + 1,
        last_gatepass_seq = public.daily_receipt_counters.last_gatepass_seq +
            case when v_ledger.visit_type = 'Inpatient'::text then 1 else 0 end
    returning last_seq, last_invoice_seq, last_gatepass_seq
    into v_or_seq, v_inv_seq, v_gp_seq;

    v_date_stamp := to_char(current_date, 'YYYY-MMDD');
    v_or_number := 'OR-' || v_date_stamp || '-' || lpad(v_or_seq::text, 2, '0');
    v_invoice_number := 'SI-' || v_date_stamp || '-' || lpad(v_inv_seq::text, 2, '0');
    if v_ledger.visit_type = 'Inpatient'::text then
        v_gate_pass_code := 'GP-' || v_date_stamp || '-' || lpad(v_gp_seq::text, 2, '0');
    end if;

    v_cashier_signoff := v_user || ' (' || v_role || ')';

    perform private.commit_billing_settlement(
        v_ledger.id,
        p_payment_type,
        v_or_number,
        v_invoice_number,
        v_gate_pass_code,
        v_room_cost,
        v_doctor_cost,
        v_pharmacy_cost,
        v_vatable_gross,
        v_vat_exempt_gross,
        v_gross,
        v_disc_type,
        coalesce(v_patient_discount_id, ''),
        v_vat_exempt_amt,
        v_stat_disc,
        v_phic_code,
        v_phic_deduct,
        v_hmo_deduct,
        v_manual_deduct,
        v_surcharge,
        v_final_total,
        v_ward_released,
        v_clean_remarks,
        v_cashier_signoff,
        v_now,
        v_role,
        v_user,
        p_pn_comaker,
        p_pn_guarantor_id,
        p_pn_contact,
        p_pn_security,
        p_pn_due_date,
        v_pn_override
    );

    if v_ledger.visit_type = 'Inpatient'::text and v_ledger.admission_id is not null then
        update public.admissions
        set discharged_at = v_now
        where id = v_ledger.admission_id and discharged_at is null;

        -- IPD discharged beds MUST transition to Housekeeping, never directly Available
        perform private.set_bed_operational_status(v_adm.bed_id, 'Housekeeping');

        insert into public.discharge_clearances (
            admission_id, stage, status, signed_by_staff_id, signed_by_name, signed_by_role, remarks, signed_at
        )
        values (
            v_ledger.admission_id, 'billing', 'Cleared', (select auth.uid()), v_cashier_signoff, v_role,
            coalesce(nullif(v_clean_remarks, ''), 'Final SOA & Gate Pass issued.'), v_now
        )
        on conflict (admission_id, stage) do update
        set status = 'Cleared',
            signed_by_staff_id = excluded.signed_by_staff_id,
            signed_by_name = excluded.signed_by_name,
            signed_by_role = excluded.signed_by_role,
            remarks = excluded.remarks,
            signed_at = excluded.signed_at;
    elsif v_ledger.visit_type = 'Outpatient'::text and v_ledger.appointment_id is not null then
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

    perform private.write_audit_log(
        case when p_payment_type = 'Paid' then 'SETTLE_SERVICE_INVOICE' else 'ISSUE_RA9439_PROMISSORY' end,
        'billing_ledger',
        'LEDGER-' || v_ledger.id::text,
        jsonb_build_object(
            'invoice_number', v_invoice_number,
            'or_number', v_or_number,
            'gate_pass_code', v_gate_pass_code,
            'final_total', v_final_total,
            'visit_type', v_ledger.visit_type,
            'promissory_admin_override', v_pn_override
        ),
        'Billing',
        case when p_payment_type = 'Paid' then 'Settled ' else 'Issued RA 9439 Promissory ' end || v_invoice_number
            || coalesce(' (' || v_gate_pass_code || ')', '') || ' for ' || v_ledger.account_label
            || ' (₱' || to_char(v_final_total, 'FM999,999,990.00') || ').',
        null, null,
        coalesce(nullif(v_clean_remarks, ''), 'Discount: ' || v_disc_type || ', PHIC: ₱' || to_char(v_phic_deduct, 'FM999,999,990.00')),
        v_cashier_signoff
    );

    return jsonb_build_object(
        'billing_ledger_id', v_ledger.id,
        'payment_type', p_payment_type,
        'invoice_number', v_invoice_number,
        'or_number', v_or_number,
        'gate_pass_code', v_gate_pass_code,
        'patient_name', v_ledger.account_label,
        'mrn', coalesce(v_patient_mrn, ''),
        'visit_type', v_ledger.visit_type,
        'doctor_name', v_doc_name,
        'doctor_cost', v_doctor_cost,
        'ward_released', v_ward_released,
        'issued_at', v_now,
        'issued_by_role', v_role,
        'paid_at', case when p_payment_type = 'Paid' then v_now else null end,
        'paid_by_role', case when p_payment_type = 'Paid' then v_role else null end,
        'settled_at', v_now,
        'settled_by_role', v_role,
        'cashier_signoff', v_cashier_signoff,
        'items', v_items,
        'vatable_gross', v_vatable_gross,
        'vat_exempt_gross', v_vat_exempt_gross,
        'gross_subtotal', v_gross,
        'discount_type', v_disc_type,
        'discount_id_no', coalesce(v_patient_discount_id, ''),
        'vat_exempt_amount', v_vat_exempt_amt,
        'statutory_discount_amount', v_stat_disc,
        'philhealth_case_code', v_phic_code,
        'philhealth_deduction', v_phic_deduct,
        'hmo_deduction', v_hmo_deduct,
        'discount', v_manual_deduct,
        'surcharge', v_surcharge,
        'final_total', v_final_total,
        'settlement_remarks', v_clean_remarks,
        'promissory_comaker', p_pn_comaker,
        'promissory_guarantor_id', p_pn_guarantor_id,
        'promissory_contact', p_pn_contact,
        'promissory_security', p_pn_security,
        'promissory_due_date', p_pn_due_date,
        'promissory_admin_override', v_pn_override
    );
end;
$$;

create or replace function public.settle_promissory_note(
    p_billing_ledger_id bigint,
    p_expected_version integer default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_user text := coalesce(private.current_staff_username(), 'billing');
    v_ledger record;
    v_patient_mrn text := '';
    v_adm record;
    v_doc_name text := null;
    v_doc_specialty text := null;
    v_now timestamptz := now();
    v_items jsonb := '[]'::jsonb;
    v_pharm_items jsonb := '[]'::jsonb;
    v_cashier_signoff text := v_user || ' (' || coalesce(v_role, 'Billing') || ')';
begin
    if v_role not in ('Hospital Administrator', 'Billing & Discharge Officer') then
        raise exception 'Access denied: % cannot settle promissory notes', coalesce(v_role, 'unauthenticated')
            using errcode = '42501';
    end if;

    perform pg_advisory_xact_lock(hashtext('unicare_ledger|' || p_billing_ledger_id::text));

    select * into v_ledger
    from public.billing_ledgers bl
    where bl.id = p_billing_ledger_id
    for update of bl;

    if not found then
        raise exception 'Billing ledger (%) not found', p_billing_ledger_id
            using errcode = 'P0002';
    end if;

    if p_expected_version is not null and v_ledger.version <> p_expected_version then
        raise exception 'Optimistic Concurrency Conflict: Promissory ledger (%) was modified concurrently (expected version %, current %)',
            p_billing_ledger_id, p_expected_version, v_ledger.version
            using errcode = '40001';
    end if;

    if v_ledger.status <> 'Promissory Note' then
        raise exception 'Selected account (%) is not an unpaid Promissory Note', p_billing_ledger_id
            using errcode = '22023';
    end if;

    if v_ledger.patient_id is not null then
        select coalesce(p.mrn, '') into v_patient_mrn from public.patients p where p.id = v_ledger.patient_id;
    end if;

    if v_ledger.visit_type = 'Inpatient'::text and v_ledger.admission_id is not null and coalesce(v_ledger.room_cost, 0) > 0 then
        select ad.stay_days, r.room_name, r.ward_type, r.daily_rate
        into v_adm
        from public.admissions ad
        join public.beds b on b.id = ad.bed_id
        join public.rooms r on r.id = b.room_id
        where ad.id = v_ledger.admission_id;

        v_items := v_items || jsonb_build_array(
            jsonb_build_object(
                'title', v_adm.ward_type || ' Room Charges',
                'subtitle', v_adm.room_name || ' • ' || v_adm.stay_days || ' day' || case when v_adm.stay_days > 1 then 's' else '' end || ' @ ₱' || to_char(v_adm.daily_rate, 'FM999,999,990.00') || '/day',
                'amount', v_ledger.room_cost
            )
        );
    end if;

    if v_ledger.doctor_id is not null and coalesce(v_ledger.doctor_cost, 0) > 0 then
        select d.full_name, d.specialty into v_doc_name, v_doc_specialty
        from public.doctors d
        where d.id = v_ledger.doctor_id;

        v_items := v_items || jsonb_build_array(
            jsonb_build_object(
                'title', 'Attending Specialist Consultation',
                'subtitle', coalesce(v_doc_name || ' (' || v_doc_specialty || ')', 'Attending Physician'),
                'amount', v_ledger.doctor_cost
            )
        );
    end if;

    select coalesce(
        jsonb_agg(
            jsonb_build_object(
                'title', '[' || m.drug_code || coalesce(' • ' || nullif(pi.batch_no_snapshot, ''), '') || '] ' || pi.drug_name_snapshot || ' (' || pi.dosage_form_snapshot || ')',
                'subtitle', pi.qty || ' unit' || case when pi.qty > 1 then 's' else '' end || ' @ ₱' || to_char(pi.unit_price_snapshot, 'FM999,999,990.00'),
                'amount', pi.subtotal
            )
            order by pi.id asc
        ),
        '[]'::jsonb
    )
    into v_pharm_items
    from public.prescription_items pi
    join public.medications m on m.id = pi.medication_id
    where pi.billing_ledger_id = v_ledger.id;

    v_items := v_items || v_pharm_items;

    perform private.commit_promissory_payment(
        v_ledger.id,
        v_now,
        v_role
    );

    insert into public.payment_events (billing_ledger_id, event_type, amount, performed_by, performed_by_role, created_at)
    values (v_ledger.id, 'PROMISSORY_PAID', v_ledger.settled_total, (select auth.uid()), v_role, v_now);

    perform private.write_audit_log(
        'SETTLE_PROMISSORY_NOTE',
        'billing_ledger',
        'LEDGER-' || v_ledger.id::text,
        jsonb_build_object('invoice_number', v_ledger.invoice_number, 'or_number', v_ledger.or_number, 'amount_paid', v_ledger.settled_total),
        'Billing',
        'Settled Promissory Note ' || coalesce(v_ledger.invoice_number, v_ledger.or_number) || ' for ' || v_ledger.account_label || ' (₱' || to_char(v_ledger.settled_total, 'FM999,999,990.00') || ' Paid).',
        null, null,
        'Co-Maker obligation closed by ' || v_user || '.',
        v_cashier_signoff
    );

    return jsonb_build_object(
        'billing_ledger_id', v_ledger.id,
        'payment_type', 'Paid',
        'invoice_number', coalesce(v_ledger.invoice_number, 'SI-' || regexp_replace(v_ledger.or_number, '^OR-', '')),
        'or_number', v_ledger.or_number,
        'gate_pass_code', v_ledger.gate_pass_code,
        'patient_name', v_ledger.account_label,
        'mrn', coalesce(v_patient_mrn, ''),
        'visit_type', v_ledger.visit_type,
        'doctor_name', v_doc_name,
        'doctor_cost', v_ledger.doctor_cost,
        'ward_released', coalesce(v_ledger.ward_released, v_ledger.origin_label),
        'issued_at', v_ledger.issued_at,
        'issued_by_role', v_ledger.issued_by_role,
        'paid_at', v_now,
        'paid_by_role', v_role,
        'settled_at', v_now,
        'settled_by_role', v_role,
        'cashier_signoff', v_cashier_signoff,
        'items', v_items,
        'gross_subtotal', v_ledger.gross_subtotal,
        'discount_type', v_ledger.discount_type,
        'discount_id_no', coalesce(v_ledger.discount_id_no, ''),
        'vat_exempt_amount', v_ledger.vat_exempt_amount,
        'statutory_discount_amount', v_ledger.statutory_discount_amount,
        'philhealth_case_code', v_ledger.philhealth_case_code,
        'philhealth_deduction', v_ledger.philhealth_deduction,
        'hmo_deduction', v_ledger.hmo_deduction,
        'discount', v_ledger.discount_amount,
        'surcharge', v_ledger.surcharge_amount,
        'final_total', v_ledger.settled_total,
        'settlement_remarks', coalesce(v_ledger.settlement_remarks, '')
    );
end;
$$;

-- 12h. Password Recovery Submission (Unauthenticated Safe RPC) & Admin Resolution RPC
create or replace function public.submit_password_reset_request(
    p_username text,
    p_requested_role text,
    p_contact_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
    return private.create_password_reset_ticket(p_username, p_requested_role, p_contact_note);
end;
$$;

create or replace function public.resolve_password_reset_request(
    p_request_id bigint,
    p_decision text,
    p_remarks text default ''
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
    v_role text := private.current_staff_role();
    v_user text := coalesce(private.current_staff_username(), 'admin');
    v_req public.password_reset_requests%rowtype;
    v_now timestamptz := now();
    v_clean_remarks text := trim(coalesce(p_remarks, ''));
begin
    if v_role <> 'Hospital Administrator' then
        raise exception 'Access Denied: Only Hospital Administrator can resolve password recovery requests'
            using errcode = '42501';
    end if;

    if p_decision not in ('Completed', 'Rejected') then
        raise exception 'Invalid reset decision: %', p_decision
            using errcode = '22023';
    end if;

    select * into v_req
    from public.password_reset_requests pr
    where pr.id = p_request_id and pr.status = 'Pending'
    for update of pr;

    if not found then
        raise exception 'Pending password reset request (%) not found', p_request_id
            using errcode = 'P0002';
    end if;

    if v_clean_remarks = '' then
        v_clean_remarks := case
            when p_decision = 'Completed' then 'Employee identity verified; temporary reset issued.'
            else 'Request rejected by Administrator.'
        end;
    end if;

    update public.password_reset_requests
    set status = p_decision,
        resolved_by = (select auth.uid()),
        resolved_by_username = v_user,
        resolved_at = v_now,
        resolution_remarks = v_clean_remarks
    where id = p_request_id
    returning * into v_req;

    perform private.write_audit_log(
        case when p_decision = 'Completed' then 'RESOLVE_PASSWORD_RESET' else 'REJECT_PASSWORD_RESET' end,
        'password_reset_request',
        v_req.ticket_code,
        jsonb_build_object('ticket_code', v_req.ticket_code, 'username', v_req.username, 'decision', p_decision),
        'Security',
        case when p_decision = 'Completed' then 'Approved' else 'Rejected' end || ' password reset ' || v_req.ticket_code || ' for ' || v_req.username || '.',
        null, null,
        v_clean_remarks,
        v_user || ' (Hospital Administrator)'
    );

    return jsonb_build_object(
        'id', v_req.id,
        'ticket_code', v_req.ticket_code,
        'username', v_req.username,
        'status', v_req.status,
        'resolved_by', v_req.resolved_by_username,
        'resolved_at', v_req.resolved_at,
        'resolution_remarks', v_req.resolution_remarks
    );
end;
$$;

-- ----------------------------------------------------------------------------
-- 13. Function Grants (Zero anon grants EXCEPT submit_password_reset_request)
-- ----------------------------------------------------------------------------
revoke all on function public.get_my_staff_profile() from public, anon;
revoke all on function public.upsert_patient(bigint, text, date, text, text, text, text, text, text, text, text, text, text, text) from public, anon;
revoke all on function public.toggle_patient_active_status(bigint, boolean, text) from public, anon;
revoke all on function public.admit_inpatient(text, text, text, bigint, text, bigint, text, text, text) from public, anon;
revoke all on function public.clear_bed_housekeeping(bigint) from public, anon;
revoke all on function public.transfer_ipd_bed(bigint, text, text, bigint, text, text, integer, text) from public, anon;
revoke all on function public.sign_clinical_clearance(bigint, text, text, text, text, text) from public, anon;
revoke all on function public.sign_pharmacy_clearance(bigint, text, text) from public, anon;
revoke all on function public.admin_override_clearance(bigint, text, text) from public, anon;
revoke all on function public.dispense_prescription(bigint, text, jsonb, text) from public, anon;
revoke all on function public.upsert_medication_stock(text, text, text, text, numeric, integer, date, integer, text, boolean, text, text) from public, anon;
revoke all on function public.import_pharmacy_csv_batch(jsonb, text) from public, anon;
revoke all on function public.dispose_expired_batch(text, text, bigint) from public, anon;
revoke all on function public.book_outpatient_appointment(text, text, text, date, bigint, text, text, text, text) from public, anon;
revoke all on function public.reschedule_opd_appointment(bigint, text, date, text, text) from public, anon;
revoke all on function public.cancel_opd_appointment(bigint, text, text) from public, anon;
revoke all on function public.settle_billing_ledger(bigint, text, numeric, numeric, integer, text, text, numeric, numeric, text, text, text, text, text, date) from public, anon;
revoke all on function public.settle_promissory_note(bigint, integer) from public, anon;
revoke all on function public.resolve_password_reset_request(bigint, text, text) from public, anon;
revoke all on function public.submit_password_reset_request(text, text, text) from public;

grant execute on function public.get_my_staff_profile() to authenticated;
grant execute on function public.upsert_patient(bigint, text, date, text, text, text, text, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.toggle_patient_active_status(bigint, boolean, text) to authenticated;
grant execute on function public.admit_inpatient(text, text, text, bigint, text, bigint, text, text, text) to authenticated;
grant execute on function public.clear_bed_housekeeping(bigint) to authenticated;
grant execute on function public.transfer_ipd_bed(bigint, text, text, bigint, text, text, integer, text) to authenticated;
grant execute on function public.sign_clinical_clearance(bigint, text, text, text, text, text) to authenticated;
grant execute on function public.sign_pharmacy_clearance(bigint, text, text) to authenticated;
grant execute on function public.admin_override_clearance(bigint, text, text) to authenticated;
grant execute on function public.dispense_prescription(bigint, text, jsonb, text) to authenticated;
grant execute on function public.upsert_medication_stock(text, text, text, text, numeric, integer, date, integer, text, boolean, text, text) to authenticated;
grant execute on function public.import_pharmacy_csv_batch(jsonb, text) to authenticated;
grant execute on function public.dispose_expired_batch(text, text, bigint) to authenticated;
grant execute on function public.book_outpatient_appointment(text, text, text, date, bigint, text, text, text, text) to authenticated;
grant execute on function public.reschedule_opd_appointment(bigint, text, date, text, text) to authenticated;
grant execute on function public.cancel_opd_appointment(bigint, text, text) to authenticated;
grant execute on function public.settle_billing_ledger(bigint, text, numeric, numeric, integer, text, text, numeric, numeric, text, text, text, text, text, date) to authenticated;
grant execute on function public.settle_promissory_note(bigint, integer) to authenticated;
grant execute on function public.resolve_password_reset_request(bigint, text, text) to authenticated;
grant execute on function public.submit_password_reset_request(text, text, text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 14. Supabase Realtime Publication Expansion
-- ----------------------------------------------------------------------------
do $$
declare
    v_tbl text;
begin
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
        foreach v_tbl in array array[
            'patients', 'beds', 'admissions', 'bed_transfer_segments',
            'discharge_clearances', 'appointments', 'medication_batches',
            'billing_ledgers', 'prescription_items', 'stock_movements',
            'audit_logs', 'password_reset_requests'
        ]
        loop
            if not exists (
                select 1
                from pg_publication_tables
                where pubname = 'supabase_realtime'
                  and schemaname = 'public'
                  and tablename = v_tbl
            ) then
                execute format('alter publication supabase_realtime add table public.%I', v_tbl);
            end if;
        end loop;
    end if;
end $$;

commit;
