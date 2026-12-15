# UNICARE (Recto Medical) — Current System Context & Redesign Brief

> **Purpose of This Document:** Attach this file to **Gemini Deep Research** alongside the redesign research prompt so the research model understands UNICARE's exact current codebase, PostgreSQL schema, UI modules, Philippine hospital target profile, and defense/professor critique items.

---

## 1. Project Identity & Dual-Course Context

- **System Name:** UNICARE — Recto Medical Hospital Operations Management System
- **Academic Context:**
  - **COMP 016 — Web Development:** Completed initial presentation/defense two days ago; received professor critique regarding **Philippine standardized hospital workflow accuracy**, **lack of primary hospital staff interview/validation**, **CRUD completeness**, **traceability/auditability**, and **checkout/UX gaps**.
  - **Database Administration (DBA) Final Defense (Tomorrow):** Requires a working **Frontend + Supabase PostgreSQL Backend** demonstrating complete **CRUD operations**, normalized **3NF schema**, **Row-Level Security (RLS)**, triggers/transactions, a presentation deck (PPT), and a **5-page IEEE-format hardcopy paper** (referencing the attached IEEE conference template structure).
- **Working Strategy:**
  - Production `WEBSITES/` GitHub `main`, Vercel deployment, and live Supabase project remain **frozen and untouched** as a safe fallback.
  - All frontend and workflow redesign work runs in an isolated sandbox (`WEBSITES-REDESIGN/`) in Local Preview mode first; once frontend flows are verified, matching PostgreSQL migrations, RPCs, RLS policies, and the 5-page IEEE paper will be updated in sync.

---

## 2. Locked Target Hospital Profile

- **Facility Type:** **Private Level 2 General Hospital in the Philippines** (aligned with **DOH Administrative Order No. 2012-0012** hospital classification baseline: departmentalized clinical services including Internal Medicine, General Surgery, Pediatrics, OB-GYN, plus Isolation ICU).
- **Commercial & Regulatory Model:**
  - Private daily room rates, specialist consultation fees, itemized pharmacy charges, PhilHealth / Senior Citizen (**RA 9994**) / PWD (**RA 10754**) discounts, and **RA 9439** (Anti-Hospital Detention Law) Promissory Note discharge policy for confined Inpatients (IPD).
  - **Pricing Flexibility:** Current room rates, consultation fees, and medication prices are demo placeholders and can be updated to realistic **Philippine Level 2 Private Hospital** and **DOH Drug Price Reference Index (DPRI)** benchmarks.

---

## 3. Current Technical Architecture

- **Frontend (Zero-Build Modular SPA):**
  - `unicare-v2-complete-updated-v15.html` (937 lines — semantic HTML5 shell with `<header>`, `<nav>`, `<main>`, `<section>`, `<aside>`, `<dialog>`, `popover="auto"`, `aria-live` regions)
  - `css/tailwind.css` (precompiled Tailwind utilities) & `css/styles.css` (design tokens, WCAG 2.2 AA contrast, responsive `@container` card-mode tables)
  - `js/data-models.js` (relational seed state, doctors, rooms/beds, 65-item formulary, ledgers, date helpers)
  - `js/app-core.js` (UI helpers, Web Audio tactile SFX, view navigation, dialog/popover bridges, RBAC login/logout)
  - `js/modules/dashboard.js`, `js/modules/inpatient.js`, `js/modules/pharmacy.js`, `js/modules/triage.js`, `js/modules/billing.js`
  - `js/main.js` (initialization, asset wiring, resize observer)
  - `assets/` (`unicare-logo.png`, `unicare-mascot.png`, `unicare-sidebar.png`)
  - `serve.mjs` (zero-dependency Node.js HTTP server for local execution)
- **Backend & Persistence:**
  - `supabase-config.js` & `supabase-api.js` (`@supabase/supabase-js` v2.49.4 zero-build ESM adapter)
  - Supabase PostgreSQL database (`supabase/migrations/001_schema.sql` through `006_enforce_ipd_only_promissory_note.sql`) with Row-Level Security (RLS), `pg_advisory_xact_lock`, atomic RPCs, and Realtime subscriptions
  - Deterministic offline **Local Preview Mode** (`forceLocalPreview: true`) for Wi-Fi-independent demos

---

## 4. Staff Roles & Access Control (Current 4 Roles → Planned 5th Role)

### Current 4 Roles (`staff_profiles.role`)
1. **`Hospital Administrator`** — Full access to all 5 views (`dashboard`, `inpatient`, `pharmacy`, `triage`, `billing`), Settlement History unlocked, can grant 30-min Settlement History overrides.
2. **`Front Desk & Admissions Staff`** — Access to `inpatient` (IPD) and `triage` (OPD).
3. **`Hospital Pharmacist`** — Access to `pharmacy` (Central Pharmacy) + Walk-In OTC ledger creation.
4. **`Billing & Discharge Officer`** — Access to `billing` (Billing & Discharge); Settlement History (`Paid` records) locked unless an Administrator grants a 30-min `history_access_overrides` token.

### Planned 5th Role (Locked Design Decision)
5. **`Attending Physician / Clinical`** — Added to establish true clinical separation of duties in Philippine hospital discharge workflows:
   - Issues **Doctor's Discharge Order & Clinical Clearance** (with diagnosis/discharge disposition, remarks, and clinician sign-off) and can review active IPD/OPD patient queues before Pharmacy Clearance and Billing Final Settlement / Bed Release can proceed.

---

## 5. Current Module-by-Module Workflows & Verified Limitations

### A. Authentication & Session Gate (`#login-screen`, `app-core.js`, `supabase-api.js`)
- **Current behavior:** Native non-dismissible `<dialog id="login-screen" closedby="none">` accepting internal staff username (`e.g. frontdesk.01`, mapped to `@unicare.recto.local`), role selector (`#login-role`), and password with show/hide toggle. Includes irreversible `handleStaffLogout()` with overlay transition and storage sweep.
- **Verified gaps:**
  - **No Forgot Password / Password Recovery flow** on the Sign-In portal (requested to be added realistically for an internal staff portal — e.g., recovery request / IT Admin verification or Supabase email reset for provisioned staff emails / guided recovery modal).
  - Role selector currently lists only 4 roles (needs 5th role `Attending Physician / Clinical`).

### B. Operations Dashboard (`#view-dashboard`, `js/modules/dashboard.js`)
- **Current behavior:** Quick Operations Shortcuts, live Philippine clock/date, 4 KPI cards (`Active Inpatients`, `Ward Bed Occupancy %`, `Low Stock Alert`, `Unbilled Hospital Ledger`), `Patient Appointment Board` (4 doctor cards showing combined OPD + IPD patients), `Hospital Earnings & Revenue Analytics` (`Collected Earnings`, `Promissory Receivables`, `Pending Unbilled Ledger`, IPD/OPD/OTC progress bars, gross revenue SVG sparkline), `Ward & Isolation Occupancy` bar chart + accessible table, `Pharmacy Alerts` queue, and `Doctor Availability` cards.
- **Verified gaps / Requirement:**
  - Any new workflow event added in the redesign (**cancelled OPD appointments**, **pending discharge clearances** waiting on Doctor/Pharmacy/Billing, **real-time inventory deductions & low-stock triggers**, **recent audit activity summary**) must **propagate immediately** to the Operations Dashboard KPIs, boards, and alerts without stale counts.

### C. Patient Identity & Master Patient Index (`patients` table)
- **Current behavior:** `patients` only stores `(id, mrn, full_name, normalized_name, created_at)`. Patients are created implicitly on-the-fly by typing a single name string (`#admit-name`, `#app-patient-name`) inside IPD admission or OPD booking.
- **Verified gaps:**
  - No dedicated **Patient Registry / Master Patient Index (MPI)** CRUD (cannot search returning patients cleanly, view patient profile, edit demographics, or avoid duplicate records).
  - Missing standard Philippine hospital intake fields (e.g., Date of Birth / Age, Sex, Civil Status, Contact Number, Home Address, Emergency Contact, PhilHealth PIN / Membership Category, Senior Citizen / PWD ID for discount eligibility, Blood Type / Allergies / Chief Complaint).

### D. Inpatient Wards — IPD (`#view-inpatient`, `js/modules/inpatient.js`, `admissions`, `rooms`, `beds`)
- **Current behavior:**
  - Displays 10 rooms / 25 physical beds across 4 wings:
    - Isolation ICU (`A1`, `A2` — `₱3,800/day`, 2 beds each, Contagious)
    - Infectious Isolation Ward (`B1`, `B2` — `₱2,000/day`, 3 beds each, Contagious)
    - General Medical & Surgical (`C1`, `C2`, `C3` — `₱1,500/day`, 3 beds each, Non-Contagious)
    - Pediatrics & Maternity Ward (`D1`, `D2`, `D3` — `₱1,200/day`, 2 beds each, Non-Contagious)
  - Cascading form (`#admit-form`): selecting Contagious Status filters Illness Classification (`ILLNESS_BY_CONTAGIOUS`), locks incompatible/occupied beds in `#admit-bed-select`, and auto-suggests an Attending Specialist in `#admit-doctor-select`.
- **Verified gaps:**
  - Long native `<select>` dropdowns for rooms/beds (`25` verbose bed options) and doctors (`#admit-doctor-select`) without search/filter/grouped UX.
  - Missing **Admission Update/Edit CRUD** (e.g., bed/room transfer with isolation re-validation, updating attending physician or admission notes/remarks).
  - Discharge currently happens directly in Billing by freeing the bed immediately — **no Doctor / Nursing / Pharmacy Discharge Clearance workflow** before bed release.

### E. Outpatient Triage — OPD (`#view-triage`, `js/modules/triage.js`, `appointments`)
- **Current behavior:**
  - Books patient name + doctor (`#app-doctor`) + 7 fixed hourly time slots (`09:00 AM`–`04:00 PM`, max 3 active patients/doctor/slot enforced by `pg_advisory_xact_lock` + trigger) and auto-opens an Active Outpatient `billing_ledgers` row.
- **Verified gaps:**
  - **No Appointment Cancellation (or Reschedule) UI or RPC** — even though `001_schema.sql` already defines `status in ('Active', 'Settled', 'Cancelled')`! Furthermore, cancelling an OPD appointment must also cleanly handle its auto-opened `billing_ledgers` row (if unbilled/no pharmacy charges) and free the `x/3` slot on both OPD and Dashboard.
  - Missing searchable doctor selector, appointment date selector (currently defaults to `current_date`), cancellation reason/remarks, and basic triage intake details (chief complaint / priority / vital signs).

### F. Central Pharmacy (`#view-pharmacy`, `js/modules/pharmacy.js`, `medications`, `medication_batches`, `prescription_items`, `stock_movements`)
- **Current behavior:**
  - 65-item essential Philippine formulary with `drug_code` (e.g., `DRUG-001`), `batch_no` (`B2026-01`), `generic_name`, `dosage_form`, `unit_price`, `stock_qty`, `low_stock_limit`, and `expiry_date`.
  - Filter tabs (`All`, `Low Stock`, `Near Expiry <60 Days`), search input, Add/Edit Drug modal (`#add-drug-modal`), CSV batch import/sample template, Quarantine Disposal (`disposeExpiredMedication`) for expired items, and 30-day expiry hard block.
  - Multi-Item Prescription Dispenser stages items into `stagedBasket` and routes charges to Walk-In OTC, Active Inpatient, or Queued Outpatient ledgers via `finalizePrescriptionDispense()` / `dispense_prescription` RPC (which *does* deduct `medication_batches.stock_qty` and log `stock_movements`).
- **Verified gaps (directly called out by Prof / Groupmates):**
  - **Unique Drug ID & Batch ID visibility at checkout:** `stagedBasket` displays `name` and `qty` only (hides `drugId` / `batch`), Billing itemized view (`#bill-pharmacy-itemized`) displays `${item.name} (x${item.qty})`, and Official Receipt omits `drug_code` and `batch_no`.
  - **Visible Inventory Deduction Proof:** While `med.stock -= bItem.qty` executes under the hood, checkout/dispensing needs clearer real-time before→after stock confirmation and visible `stock_movements` history so a user or evaluator immediately sees stock reduced.
  - **Prescription Items Basket `+/-` Quantity Steppers:** `renderBasket()` currently only shows static `item.qty` and a remove (`×`) button — no `-` / `+` buttons respecting available stock.
  - **Medication Dropdown UX:** `#dispense-item` is a long flat `<select>` with 63+ items instead of a searchable/filterable drug picker showing `drug_code`, `batch_no`, stock, expiry, and price cleanly.
  - **Single Active Lot Constraint:** `medication_batches_one_active_uniq` allows only 1 `'Active'` batch per `medication_id`, blocking standard hospital **FEFO (First-Expired, First-Out)** multi-batch inventory management.
  - **No Pharmacy Remarks / Staff Sign-Off:** Restock, edit, disposal, and dispense operations do not capture pharmacist remarks or display signed-off attribution in the UI.

### G. Unified Billing, Discharge & Official Receipt (`#view-billing`, `js/modules/billing.js`, `billing_ledgers`, `payment_events`)
- **Current behavior:**
  - Filter tabs (`All Active Bills`, `Inpatients (IPD)`, `Outpatients & OTC`, `Promissory Notes (Unpaid)`, Admin-gated `Settlement History`).
  - Inpatient stay duration (`1–365 days`) editable inline; manual free-text numeric inputs for `PhilHealth / Senior Discount` (`#bill-discount`) and `Additional Surcharge` (`#bill-surcharge`).
  - **RA 9439 Policy:** `Settle via Promissory Note` allowed strictly for Inpatient (`IPD`) accounts.
  - Generates `OR-YYYY-MMDD-NN`, prints modal Statement of Account / Official Receipt (`#receipt-modal`), and immediately marks IPD `admissions.discharged_at = now()` (releasing the bed) or OPD `appointments.status = 'Settled'`.
- **Verified gaps:**
  - **No Multi-Department Discharge Clearance Gate:** Billing can discharge an Inpatient and release a bed without **Attending Physician Medical Clearance** or **Pharmacy Clearance**.
  - **Unstructured Discount Math & SOA:** Free-form discount box instead of itemized Philippine hospital billing breakdown (PhilHealth Case Rate / benefit deduction, Senior Citizen 20% + VAT-exempt / PWD 20% + VAT-exempt rules, co-pay/net due, Promissory Note guarantor/due date terms).
  - **Missing Cashier/Approver Remarks & Sign-Off** on billing settlements, promissory issuances, and receipts.

### H. Audit Logs, Staff Accountability & Electronic Sign-off (`audit_logs`, `stock_movements`, `payment_events`)
- **Current behavior:** PostgreSQL already inserts rows into `audit_logs`, `stock_movements`, and `payment_events` during backend RPC calls (`actor_staff_id`, `actor_role`, `action`, `entity_type`, `entity_id`, `details jsonb`, `created_at`).
- **Verified gaps:**
  - **Zero Audit Log UI:** Staff/Administrators cannot inspect who manipulated inventory, appointments, admissions, clearances, or billing inside the app.
  - **No User-Entered Remarks / Electronic Sign-off:** Mutations do not capture optional/required justification remarks (e.g., cancellation reason, manual discount justification, clearance notes, stock adjustment note) or human-readable staff name/signature block on records and receipts.
  - Local Preview mode does not populate an in-memory `auditLogs` feed.

---

## 6. Current Database Schema Inventory (Supabase PostgreSQL)

### 18 Normalized Tables (`001_schema.sql`)
1. `staff_profiles` (UUID 1:1 to `auth.users`, username, email, full_name, role, is_active)
2. `doctors` (id, full_name, specialty, consultation_fee, is_active)
3. `illness_categories` (category_name PK, contagious_status, suggested_doctor_id)
4. `rooms` (id, room_code, room_name, ward_type, contagious_status, daily_rate)
5. `room_allowed_illnesses` (composite PK `room_id, illness_category`)
6. `beds` (id, room_id, bed_label, is_active)
7. `patients` (id, mrn `PT-YYYY-NNNN`, full_name, normalized_name, created_at)
8. `admissions` (id, patient_id, bed_id, attending_doctor_id, contagious_status, illness_category, stay_days, admitted_at, discharged_at, admitted_by) — partial unique index `admissions_one_active_per_bed_uniq`
9. `appointments` (id, patient_id, doctor_id, appointment_date, time_slot, status `'Active'|'Settled'|'Cancelled'`, settled_at, booked_by)
10. `medications` (id, drug_code, generic_name, dosage_form, unit_price, low_stock_limit)
11. `medication_batches` (id, medication_id, batch_no, stock_qty, expiry_date, status `'Active'|'Disposed'|'Superseded'`, disposed_at, disposed_by) — partial unique index `medication_batches_one_active_uniq`
12. `billing_ledgers` (id, visit_type, patient_id, admission_id, appointment_id, walkin_ticket_code, account_label, origin_label, clinical_note, doctor_id, doctor_fee_snapshot, status `'Active'|'Promissory Note'|'Paid'`, or_number, room_cost, doctor_cost, pharmacy_cost, gross_subtotal, discount_amount, surcharge_amount, settled_total, ward_released, issued_at, issued_by, issued_by_role, paid_at, paid_by, paid_by_role)
13. `prescription_items` (id, billing_ledger_id, medication_id, batch_id, drug_name_snapshot, dosage_form_snapshot, qty, unit_price_snapshot, subtotal generated, dispensed_by, dispensed_at)
14. `stock_movements` (id, batch_id, movement_type, qty_delta, balance_after, billing_ledger_id, note, performed_by, created_at)
15. `payment_events` (id, billing_ledger_id, event_type, amount, performed_by, performed_by_role, created_at)
16. `history_access_overrides` (30-min admin override window for Billing Officers)
17. `audit_logs` (id, actor_staff_id, actor_role, action, entity_type, entity_id, details jsonb, created_at)
18. `daily_receipt_counters` (receipt_date PK, last_seq)

### 7 Analytical Views (`WITH (security_invoker = true)`)
`v_ward_occupancy`, `v_active_pharmacy_inventory`, `v_doctor_availability`, `v_active_billing_queue`, `v_settlement_history`, `v_dashboard_kpis`, `v_revenue_analytics`

### 4 Triggers & 12 Public RPC Functions (`002`, `003`, `005`, `006`)
- **Triggers:** `trg_enforce_room_illness_contagious`, `trg_enforce_admission_wing_rules`, `trg_enforce_opd_slot_cap` (with `pg_advisory_xact_lock`), `trg_medications_updated_at`
- **Public RPCs:** `get_my_staff_profile`, `admit_inpatient`, `book_outpatient_appointment`, `dispense_prescription`, `upsert_medication_stock`, `import_pharmacy_csv_batch`, `dispose_expired_batch`, `update_inpatient_stay_days`, `settle_billing_ledger`, `settle_promissory_note`, `grant_history_override`, `revoke_history_override`
- **Private Helpers:** `private.current_staff_role`, `private.is_admin`, `private.has_active_history_override`, `private.commit_billing_settlement`, `private.commit_promissory_payment`

---

## 7. Consolidated Critique & Redesign Requirements Checklist

Every item below must be addressed in the redesigned workflow and specification:
1. **Standardized Philippine Hospital Workflow Alignment:** Align end-to-end patient/clinical/pharmacy/billing sequence with real Philippine Level 2 Private Hospital operations (DOH / iHOMIS+ / PHIE / PhilHealth / FDA standards) rather than ad-hoc flows.
2. **Primary Validation Readiness (Interview Gap):** Provide an interview/validation protocol for hospital personnel so secondary regulatory standards can be verified against local practice.
3. **Unique Drug ID & Batch ID Visibility at Checkout + Inventory Reflection:** Display exact `drug_code` and `batch_no` during basket staging, checkout, billing itemization, and receipt printing, and show real-time inventory deduction (and movement logs).
4. **Searchable / Better Dropdown UX:** Upgrade medication selection, room/bed assignment, and doctor selection from long flat `<select>` lists to searchable/filterable selectors showing live status/capacity/stock.
5. **Outpatient Consultation Cancellation (and Reschedule):** Implement full OPD appointment cancellation with reason/remarks, slot release, linked ledger cancellation/handling, and audit logging.
6. **Audit Logs + Staff Manipulation Tracking + Remarks / Signatures:** Expose a role-appropriate **Audit Trail & Activity Logs** view across inventory, appointments, admissions, clearances, and billing, capturing actor identity, timestamp, before/after summary, remarks, and electronic sign-off.
7. **Prescription Items Basket `+/-` Quantity Steppers:** Add `-` and `+` buttons per staged medication row in the Multi-Item Prescription Dispenser basket (bounded by `1` to available stock).
8. **Multi-Department Discharge Clearance:** Enforce Doctor (`Attending Physician / Clinical`) Medical Clearance + Pharmacist Clearance (and nursing/ward check) before Billing can finalize discharge and release an inpatient bed.
9. **Forgot Password in Login Portal:** Add a realistic hospital-grade password recovery / reset request workflow on `#login-screen`.
10. **Full Dashboard Synchronization:** Ensure every update (cancellations, pending discharge clearances, inventory deductions, audit alerts, revenue updates) reflects live on the Operations Dashboard.
11. **Complete CRUD Across Entities (DBA Requirement):** Ensure Create, Read, Update, and Delete/Cancel/Deactivate workflows are clearly supported across Patients, Admissions, Appointments, Doctors/Rooms, Pharmacy Catalog/Batches, Clearances, and Billing.

---

## 8. Scope & Limitations Boundary

- **In Scope (Focused Redesign):** Patient Registration / MPI, OPD Triage/Appointments (Book/Edit/Cancel), IPD Admissions/Bed Isolation/Transfer, Central Pharmacy (Catalog/Batches/FEFO/Dispense/Dispose/Stock Movements), Multi-Department Discharge Clearance (`Attending Physician` → `Pharmacist` → `Billing`), PH Billing/SOA/PhilHealth/Senior-PWD/RA 9439 Promissory/OR, Immutable Audit Logs & Sign-offs, Staff Auth + Password Recovery, Live Operations Dashboard.
- **Out of Scope (Documented Handoffs Only — Do Not Design Full Build Specs Tonight):** Laboratory Information System (LIS) test ordering/results, Radiology PACS/RIS imaging, Inpatient Nursing eMAR / Vital-Sign Hourly Flowsheet, Emergency Room (ER) Trauma Triage, HR/Payroll, live government API integration (automated PhilHealth eClaims XML submission or BIR CAS accreditation).
