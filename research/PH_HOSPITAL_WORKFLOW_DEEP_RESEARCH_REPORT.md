# UNICARE (Recto Medical) — Philippine Level 2 Private Hospital Digital Workflow & Compliance Deep Research Report

**Prepared:** December 15, 2026  
**Target Facility Profile:** Private Level 2 General Hospital in the Philippines (DOH Administrative Order No. 2012-0012 baseline — departmentalized Internal Medicine, General Surgery, Pediatrics, and Obstetrics & Gynecology, plus operational Isolation ICU / NICU / Pharmacy / Tertiary Clinical Lab & Level 2 Imaging capability)  
**Baseline Reference:** Cross-referenced directly against [UNICARE_CURRENT_CONTEXT.md](./UNICARE_CURRENT_CONTEXT.md) (`WEBSITES-REDESIGN` isolated sandbox)

---

## Executive Summary: 5 Highest-Impact Philippine Regulatory Findings

This report establishes the authoritative Philippine digital hospital standard to resolve the Web Development workflow critique, fulfill Database Administration (DBA) full-CRUD and 3NF normalization requirements, and anchor the 5-page IEEE conference paper on verifiable national statutes and agency issuances:

1. **Mandatory Interoperable HIS for Private Hospitals (`RA 11223` Sec. 36 + `DOH-DOST-PhilHealth JAO No. 2016-0001` & `PHCDI`):**  
   Under Section 36 of the Universal Health Care (UHC) Act, *all* health service providers—explicitly including **private hospitals**—must maintain an interoperable Health Information System (EHR, electronic prescription logs, and health logistics) aligned with DOH/PhilHealth standards. Registration must begin with a deduplicated **Master Patient Index (MPI)** capturing **DOH/PHIE Minimum Dataset** demographics, **PhilHealth PIN**, and **ICD-10** clinical diagnostic coding rather than unlinked free-text patient names.

2. **Multi-Department Discharge Clearance Gate (`DOH iHOMIS / iHOMIS+` Standard):**  
   In real Philippine Level 2 hospitals, a Billing Officer cannot arbitrarily discharge an inpatient or release a bed on payment alone. Standardized digital workflows require an ordered **Discharge Clearance Checklist**: **(a) Attending Physician Discharge Order & Clinical Clearance** (`ICD-10` final diagnosis, disposition, PRC-signed remarks) → **(b) Pharmacy Clearance** (all ward prescriptions posted/returned with zero unbilled drugs) → **(c) Billing Final SOA, Statutory Settlement / Secured RA 9439 Promissory Note & Gate Pass** → **(d) Physical Bed Release**.

3. **FEFO Multi-Lot Pharmacy Traceability (`DOH Department Circular No. 2020-0235` — *HPMM, 4th Ed.* + FDA Philippines):**  
   Philippine hospital pharmacy standards mandate **FEFO (First-Expire, First-Out)** rotation across **multiple physical manufacturer batches/lots**, not a single active batch per drug. Every prescription stage, checkout, billing line item, and invoice must carry the exact **Unique Drug Code + Manufacturer Batch/Lot No. + Expiry Date**, and immediately reflect **before → after stock deduction** inside immutable stock movement logs for FDA recall traceability.

4. **Strict Statutory Billing Deduction Order + Updated EOPT Service Invoice & 2025 Case Rates (`PhilHealth Advisory No. 2023-0036`, `PhilHealth Circular No. 2024-0037`, `RA 9439` / `DOH AO 2008-0001`, `RA 11976` / `BIR RR No. 7-2024`):**  
   - **Mandatory SOA Deduction Order (PhilHealth Advisory No. 2023-0036):** **(1) 12% VAT Exemption** → **(2) 20% Senior Citizen (`RA 9994`) or PWD (`RA 10754`) Discount** *(mutually exclusive; no stacking)* → **(3) PhilHealth All Case Rates Benefit** (e.g., 2025 rates under **PhilHealth Circular No. 2024-0037**, typically split 70% Facility / 30% Professional Fee) → **(4) HMO / Assistance** → **Net Balance Due**.  
   - **3-Part eSOA (`PhilHealth Circular No. 2023-0026`):** Must present **Summary of Fees**, **Professional Fees** (with Physician PhilHealth Accreditation / PRC No.), and **Itemized Billing Charges** (Service Date, Generic Name/Strength, Unit, Price, Qty, Subtotal).  
   - **BIR EOPT Act (`RA 11976` + `BIR RR No. 7-2024` + `BIR RMC No. 77-2024`):** Elevates the **Billing / Service Invoice** as the primary commercial sales document upon billing/service delivery, while the **Official Receipt (OR)** is now a supplementary payment collection receipt—requiring UNICARE's settlement document to transition from standalone "Official Receipt" to **Billing / Service Invoice (`SI-YYYY-MMDD-NN`)** with supplementary payment acknowledgement.  
   - **RA 9439 & DOH AO No. 2008-0001 Rules:** Promissory Note discharge applies to confined non-private-room inpatients (ward or partitioned rooms of `> 4` beds without permanent/semi-permanent partitions; single/private rooms with `<= 4` partitioned beds are excluded) and legally requires **security via a solidary Co-Maker guarantee or mortgage**, not a bare click.

5. **Data Privacy & Tamper-Evident Accountability (`RA 10173` + `NPC Circular No. 2023-06`):**  
   Under the Data Privacy Act of 2012 and **NPC Circular No. 2023-06** (which repealed NPC Circular No. 16-01 and governs both government and private hospitals), health data is **Sensitive Personal Information (SPI)**. Hospitals must enforce least-privilege RBAC, unique non-shared staff logins, controlled password recovery, and **immutable Audit Trails** recording *who*, *what*, *when*, *before/after values*, justification *remarks*, and electronic *sign-off* across Admissions, Appointments, Pharmacy Inventory, Clearances, and Billing.

---

## Section 1: Authoritative Philippine Level 2 Private Hospital Digital Workflow (5-Role Swimlane & State Machines)

### 1.1 End-to-End 5-Role Workflow Overview

```mermaid
flowchart TD
    START(["Staff Opens UNICARE Portal"]) --> LOGIN{"Auth Valid &<br/>Role Verified?"}
    LOGIN -- "Forgot Password" --> PWD["Submit Reset Request<br/>(Admin Ticket + Audit Log)"] --> LOGIN
    LOGIN -- "Verified" --> DASH["Live Operations Dashboard<br/>(KPIs, Clearances, Audit, Stock)"]

    DASH --> MPI["Step 1: Front Desk<br/>Search / Register MPI Patient<br/>(MRN, PhilHealth PIN, SC/PWD Tag)"]

    MPI --> OPD["Step 2A: OPD Triage & Booking<br/>(Complaint, Vitals, Priority, Slot)"]
    OPD --> OPD_ST{"OPD State"}
    OPD_ST -- "Cancel / Reschedule" --> OPD_CAN["Record Reason & Remarks<br/>Free 3/3 Slot & Void Unbilled Ledger"]
    OPD_ST -- "Consult Completed" --> PHARM
    OPD_ST -- "Direct Settlement" --> BILL_CALC

    MPI --> IPD["Step 2B: IPD Admission<br/>(Isolation Lock, Compatible Bed,<br/>Admitting ICD-10 & Attending MD)"]
    IPD --> IPD_TR{"Bed / Room Transfer?"}
    IPD_TR -- "Yes" --> IPD_XFER["Re-check Wing Rules<br/>Transfer Bed + Log Audit Trail"] --> PHARM
    IPD_TR -- "No" --> PHARM["Step 3: Pharmacist Dispensing<br/>(Searchable Picker, FEFO Lot,<br/>Drug Code + Batch, +/- Basket)"]
    PHARM --> STOCK_DED["Deduct Physical Batch Qty<br/>Show Before->After Stock +<br/>Write stock_movements & audit_logs"]

    STOCK_DED --> OTC_OR_WAIT{"Visit Type?"}
    OTC_OR_WAIT -- "Walk-In OTC / OPD" --> BILL_CALC
    OTC_OR_WAIT -- "Inpatient (IPD)" --> CLR1["Step 4A: Attending Physician<br/>Discharge Order & Clinical Clearance<br/>(Final ICD-10, Disposition, PRC Sign-Off)"]
    CLR1 --> CLR2["Step 4B: Hospital Pharmacist<br/>Pharmacy Clearance<br/>(Zero Pending Meds + Sign-Off)"]
    CLR2 --> BILL_CALC["Step 5: Billing & Discharge Officer<br/>3-Part eSOA Deduction Sequence:<br/>12% VAT Exempt -> 20% SC/PWD -> PhilHealth -> Net"]

    BILL_CALC --> PAY_MODE{"Settlement Mode"}
    PAY_MODE -- "Paid in Full" --> INV_PAID["Issue Service Invoice + Gate Pass<br/>Mark Paid + Release Bed (if IPD)"]
    PAY_MODE -- "IPD RA 9439 Promissory<br/>(Non-Private Room)" --> INV_PN["Record Co-Maker / Security & Due Date<br/>Issue Promissory SOA + Gate Pass + Release Bed"]

    OPD_CAN & STOCK_DED & CLR2 & INV_PAID & INV_PN --> AUDIT["Append Immutable Audit Log<br/>& Sync Operations Dashboard"]
    AUDIT --> END(["Session Audited / Logged Out"])
```

---

### 1.2 Role-by-Role Swimlane Responsibilities (5 Roles)

| Role | Primary Ownership | Mandatory Preconditions | Outputs & Audit Hand-offs |
| :--- | :--- | :--- | :--- |
| **1. Hospital Administrator** | System governance, Audit Trail inspection, Password Reset resolution, Master Catalog oversight, Emergency Clearance/History Overrides | Authenticated Admin credentials | Approves password resets (`password_reset_requests`), views full cross-department `audit_logs`, grants timed `history_access_overrides`, logs mandatory justification remarks on any override |
| **2. Front Desk & Admissions Staff** | Patient MPI Registration (C/R/U), OPD Triage & Appointment Booking / Rescheduling / Cancellation, IPD Admission & Bed Transfer | Deduplicated MPI lookup before encounter creation; wing isolation & `3/3` slot checks | Creates/updates `patients`, `appointments` (with triage priority & vitals or cancellation reason), `admissions` (with bed transfer history), auto-opens linked `billing_ledgers` |
| **3. Attending Physician / Clinical** *(New 5th Role)* | Inpatient & OPD clinical review, Discharge Order & Stage-1 **Clinical Discharge Clearance**, ICD-10 diagnosis tagging, PRC license attestation | Patient must be actively admitted (`discharged_at IS NULL`) for IPD clearance | Records `final_diagnosis_icd10`, `discharge_disposition`, clinical remarks, PRC license & electronic sign-off in `discharge_clearances (Clinical)` |
| **4. Hospital Pharmacist** | Formulary & Multi-Batch FEFO Inventory (C/R/U/Dispose), Multi-Item Prescription Dispensing (`+/-` steppers, `drug_code` + `batch_no`), Stage-2 **Pharmacy Clearance** | Active lot not expired/`<=30d`; stock `>= qty`; Clinical Clearance completed for IPD Pharmacy Clearance (or flagged) | Deducts batch stock via FEFO, records `prescription_items` & `stock_movements` with before/after balance, signs off `discharge_clearances (Pharmacy)` |
| **5. Billing & Discharge Officer** | Stage-3 **Billing Clearance**, Stay Days adjustment, 3-Part eSOA statutory deductions (`VAT` → `SC/PWD` → `PhilHealth` → `HMO`), Paid Service Invoice / RA 9439 Promissory Note & Gate Pass, Promissory collection | For IPD: **Clinical + Pharmacy clearances must be `Cleared`** (or Admin Override logged); for RA 9439 PN: IPD covered room + Co-Maker/Mortgage recorded | Issues `SI-YYYY-MMDD-NN` / `OR` ref, settles ledger, updates `admissions.discharged_at` / releases physical bed, prints 3-Part SOA + Gate Pass |

---

### 1.3 Detailed Workflow & State Machines per Module

#### 1. Master Patient Index (MPI) Registration & Encounter Intake
- **Precondition:** Front Desk searches existing `patients` by MRN (`PT-YYYY-NNNN`), full name, date of birth, or PhilHealth PIN before registering a new patient.
- **Standard PH Flow:**
  1. **Search-First Deduplication:** Match existing patient record or register a new MPI entry with DOH/PHIE demographics (Full Name components, Sex at Birth, DOB, Civil Status, PSGC-style Barangay/City Address, Mobile No., Emergency Contact, PhilHealth PIN & Category, Senior Citizen / PWD ID & ID Number, Known Allergies).
  2. **Encounter Creation:** Link the selected `patient_id` to either an OPD Appointment or IPD Admission—eliminating duplicate `patients` rows when a returning patient visits multiple times.
- **States:** `Active MPI Record` ↔ `Updated` → `Archived/Inactive` (soft-deactivated only by Admin if zero active encounters exist).

#### 2. Outpatient Triage (OPD), Booking & Cancellation / Rescheduling
- **State Machine:**  
  `Active (Booked)` → `Rescheduled (Active, updated slot/doctor)` → `Settled`  
  `Active (Booked)` → `Cancelled` *(terminal state)*
- **Booking Preconditions:** Selected patient exists in MPI; `appointment_date >= today`; doctor hourly slot has `< 3` active (`status = 'Active'`) appointments (`pg_advisory_xact_lock`). Captures **Chief Complaint**, **Triage Priority** (`Routine`, `Urgent`, `Priority / Senior-PWD`), and optional baseline **Vital Signs** (`BP`, `Temp °C`, `HR`, `SpO2`).
- **Cancellation Rules (Addressing Prof Feedback):**
  - Requires mandatory **`cancellation_reason`** + staff confirmation.
  - Immediately sets `appointments.status = 'Cancelled'`, `cancelled_by`, `cancelled_at`.
  - **Linked Ledger Cleanup:**
    - If linked `billing_ledgers` has `0` dispensed `prescription_items` and `status = 'Active'`, automatically transitions ledger to `'Cancelled'` (removing doctor consultation fee from Unbilled Hospital Ledger KPI).
    - If pharmacy items were already dispensed to that OPD visit, converts the ledger's consultation fee to `₱0` (with clinical note `"OPD Consultation Cancelled — Pharmacy items retained as OTC"`) and preserves `visit_type = 'Walk-In OTC'` so pharmacy inventory & revenue never vanish silently!
  - Immediately frees the `x/3` slot on OPD and updates the Operations Dashboard.

#### 3. Inpatient Wards (IPD) — Admission, Isolation Control & Bed/Room Transfer
- **State Machine:**  
  `Admitted` → `Discharge Ordered (Clinical Cleared)` → `Pharmacy Cleared` → `Discharged & Bed Released` *(Paid or Promissory Note)*
- **Admission & Transfer Rules:**
  - Cascading safety checks (`Contagious` vs. `Non-Contagious` → Allowed Illness Wing → Available Bed → Suggested Attending Physician) enforced via UI + database trigger (`trg_enforce_admission_wing_rules`) and partial unique index (`admissions_one_active_per_bed_uniq`).
  - **Bed / Room Transfer (Update CRUD):** Front Desk or Admin can transfer an active inpatient to another compatible available bed (or escalate from General Ward to Isolation ICU), atomically re-running wing checks, logging `BED_TRANSFER` with transfer remarks in `audit_logs`, and updating `billing_ledgers.origin_label`.
  - **RA 9439 Room Classification:** Rooms store `room_tier` and `ra9439_covered` (`true` for wards / shared rooms >4 beds without permanent partitions; `false` for single private / `<=4` partitioned rooms per DOH AO No. 2008-0001).

#### 4. Central Pharmacy — Multi-Lot FEFO, Unique Drug/Batch Visibility & Basket Steppers
- **Multi-Lot FEFO Rules (`DOH DC No. 2020-0235` HPMM 4th Ed.):**
  - Remove the 1-active-batch-per-drug cap (`medication_batches_one_active_uniq`) and enforce `UNIQUE (medication_id, batch_no)`.
  - Multiple batches of the same drug can be active simultaneously; the searchable selector sorts eligible batches by **earliest valid expiry date (`> 30` days remaining) first (FEFO)** while showing exact `[DRUG-CODE | Batch No. | Exp Date | Stock | ₱Price]`.
  - Batches within `<= 30` days of expiry or `<= 0` days (Expired) remain **Hard-Blocked** from dispensing and show **Dispose** (soft quarantine `status = 'Disposed'`, writing `EXPIRED_DISPOSAL` to `stock_movements`).
- **Checkout & Basket UX:**
  - **Searchable Medication Picker** replaces the long flat `<select>` dropdown.
  - **Prescription Items Basket** displays `drug_code` + `batch_no` + unit price + subtotal per row, with **`-` / `+` quantity stepper buttons** clamped strictly to `1 .. availableBatchStock`.
  - Mandatory/optional **Dispensing Remarks / Prescription Ref** field + Pharmacist sign-off.
  - **Visible Inventory Reflection:** Upon clicking Finalize Dispense, UI displays a structured toast/summary showing exact **Stock Deduction (`e.g., DRUG-001 • Batch B2026-01: 820 → 810 units`)**, updates the Inventory table immediately, logs `DISPENSE` in `stock_movements`, and snapshots `drug_code_snapshot`, `batch_no_snapshot`, and `expiry_date_snapshot` on `prescription_items` so they appear in **Billing Itemized Charges** and on the printed **Service Invoice / Receipt**.

#### 5. Multi-Department Discharge Clearance Sequence (IPD)
- **Strict Sequential Gate (`discharge_clearances`):**
  1. **Clinical Clearance (`Attending Physician / Clinical`):** Required first. Captures Final Diagnosis (`ICD-10`), Discharge Disposition (`Improved`, `Recovered`, `Transferred`, `HAMA`, `Expired`), Clinical Discharge Summary / Remarks, and electronic sign-off (`Dr. Name • PRC License No.`).
  2. **Pharmacy Clearance (`Hospital Pharmacist`):** Confirms all ward medications have been posted/dispensed or returned with zero unbilled pharmacy holds, plus Pharmacist remarks & sign-off.
  3. **Billing Clearance & Discharge Gate Pass (`Billing & Discharge Officer`):** **Blocked** in both UI and PostgreSQL RPC unless Clinical = `'Cleared'` and Pharmacy = `'Cleared'` (unless an explicit `Hospital Administrator` override with documented justification is logged in `audit_logs`). Settling Billing records Stage-3 `Billing` clearance, generates the Service Invoice + Printable **Discharge Gate Pass**, marks `admissions.discharged_at = now()`, and releases the bed.

#### 6. Philippine Billing, 3-Part eSOA, Statutory Discounts & EOPT Service Invoice
- **Exact Deduction Sequence (`PhilHealth Advisory No. 2023-0036`):**
  1. `Gross Charges = Room Charges + Professional Fees + Itemized Pharmacy + Surcharges`
  2. **Step 1 — 12% VAT Exemption** *(if Senior Citizen RA 9994 or PWD RA 10754; mutually exclusive — cannot stack both!)*:  
     `VAT_Exempt_Base = Gross_Charges / 1.12` (or VAT-exempt portion deducted: `VAT_Exemption = Gross_Charges - (Gross_Charges / 1.12)` for VATable private hospital charges/medicines)
  3. **Step 2 — 20% Statutory Discount** (`RA 9994` / `RA 10754`):  
     `Statutory_Discount = round(VAT_Exempt_Base * 0.20, 2)`  
     `Subtotal_After_Statutory = VAT_Exempt_Base - Statutory_Discount`
  4. **Step 3 — PhilHealth All Case Rate Deduction** (`PhilHealth Circular No. 2024-0037`):  
     Deducts applicable Case Rate benefit package (split 70% Health Facility / 30% PF), capped so total deductions never exceed remaining billable balance.
  5. **Step 4 — HMO / Medical Assistance / Other Deductions** → **`Net Patient Payable Balance`**.
- **RA 9439 Promissory Note Rules:**
  - Allowed only for **Inpatient (`IPD`)** accounts whose room is `ra9439_covered = true` (or shows explicit hospital policy exception warning for Private single rooms per DOH AO No. 2008-0001).
  - Requires **Co-Maker / Guarantor Full Name**, **Relationship**, **Contact No.**, **Security Type** (`Co-Maker Guarantee` or `Mortgage`), **Agreed Due Date**, and **Remarks**.
- **BIR RA 11976 / RR No. 7-2024 Document Alignment:**
  - Primary settlement output modal displays **Service / Billing Invoice & 3-Part Statement of Account (`SI-YYYY-MMDD-NN`)** (with supplementary payment acknowledgement / OR reference `OR-YYYY-MMDD-NN` when cash/full payment is collected) and a printable **Discharge Gate Pass** block for IPD discharges.

#### 7. Immutable Audit Trail, Remarks & Electronic Sign-Off (`RA 10173` / `NPC Circular No. 2023-06`)
- Every create/update/cancel/dispose/dispense/clearance/settlement action logs to `audit_logs` with:
  - `actor_staff_id`, `actor_name`, `actor_role`
  - `action` (e.g., `CREATE_PATIENT`, `TRANSFER_BED`, `CANCEL_APPOINTMENT`, `DISPENSE_MEDICATION`, `ADJUST_STOCK`, `DISPOSE_EXPIRED`, `SIGN_CLEARANCE`, `SETTLE_INVOICE`, `ISSUE_PROMISSORY`, `RESOLVE_PASSWORD_RESET`)
  - `entity_type`, `entity_id`
  - `before_data` & `after_data` (`jsonb`)
  - `remarks` (human-entered justification / clinical or billing note)
  - `signed_by` (electronic sign-off string, e.g., `"J. Santos, RPh • 2026-12-15 06:45 PM"`)
- **Frontend Audit Log Module (`#view-audit`):** Filterable by Module/Entity, Staff Role, Action Type, and Keyword; full hospital visibility for `Hospital Administrator`, scoped operational movement logs for department staff.

#### 8. Hospital Staff Password Recovery (`Forgot Password` on `#login-screen`)
- **Design Compliant with `RA 10173` & `NPC Circular No. 2023-06`:** Shared ward terminals must **never** allow an unauthenticated visitor to overwrite a staff member's password directly on the login dialog.
- **Two-Layer Workflow:**
  1. Clicking **"Forgot Password?"** on `#login-screen` opens a native `<dialog id="forgot-password-modal">` inside the login card flow.
  2. Staff enters `Staff Username / Employee ID`, `Department Role`, and optional `Verification Contact / Reason` → submits `request_password_reset` (logged in `password_reset_requests` + `audit_logs`).
  3. **Live Supabase Mode:** Displays confirmation ticket ID (`PWR-XXXX`), notifies `Hospital Administrator` in the dashboard/audit queue, and (where staff uses a verified routable email rather than `.local`) supports Supabase `auth.resetPasswordForEmail()`; otherwise an Administrator verifies employee identity and issues a temporary password reset via Admin console (`resolve_password_reset`).
  4. **Offline Local Preview Mode:** Records the ticket immediately in in-memory `passwordResetRequests` + `auditLogs`, surfaces it in the Administrator Notifications & Audit panel, and displays clear verification instructions.

#### 9. Real-Time Operations Dashboard Synchronization
- Dashboard updates automatically on every mutation across all modules:
  - **KPI Cards:** `Active Inpatients`, `Ward Bed Occupancy %`, `Low Stock & Expiring Alert`, `Unbilled Hospital Ledger` (excluding `Cancelled` appointments/ledgers!).
  - **New Operational Readiness Strip / Widget:** **Pending Discharge Clearances** (live count & clickable queue showing IPD patients at `Awaiting Clinical` → `Awaiting Pharmacy` → `Ready for Billing`), plus **Cancelled OPD Today** count in Triage summary.
  - **Patient Appointment Board & Doctor Availability:** Immediately drops `Cancelled` slots so `x/3` availability reflects open capacity in real time.
  - **Recent Audit & Manipulation Feed:** Shows latest 5–8 attributed staff actions (who modified inventory, cancelled an appointment, signed a clearance, or settled an invoice, with remarks).

---

## Section 2: Mandatory Information Requirements, Complete CRUD Matrix & 3NF Schema Delta

### 2.1 Philippine-Standard Field Specifications per Module

#### A. Patient Registry / Master Patient Index (`patients`)
| Field | Type & Format | Validation | PH Standard / Compliance Basis |
| :--- | :--- | :--- | :--- |
| `mrn` | `text` (`PT-YYYY-NNNN`) | Unique, system-generated | DOH iHOMIS+ / MPI unique hospital number |
| `last_name`, `first_name`, `middle_name`, `suffix` | `text` | `last_name` & `first_name` required (`>= 2` chars) | PHIE / PHCDI Minimum Dataset (MDS) |
| `date_of_birth` | `date` | `<= current_date` | PHIE MDS + automatic age/Senior verification |
| `sex_at_birth` | `text` (`Male`, `Female`) | Required enum | PHIE / PHCDI Sex at Birth |
| `civil_status` | `text` (`Single`, `Married`, `Widowed`, `Separated`) | Optional/Recommended | PHIE MDS |
| `mobile_no` | `text` (`09XXXXXXXXX`) | 11-digit PH mobile regex | Patient/Guarantor contact & SMS/notice |
| `address_line`, `barangay_city` | `text` | Required for IPD/billing | PHIE PSGC address / BIR invoice address |
| `emergency_contact_name`, `emergency_contact_phone` | `text` | Required for IPD admissions | Hospital safety & RA 9439 next-of-kin |
| `philhealth_pin` | `text` (`XX-XXXXXXXXX-X`) | Optional 12-digit format | PhilHealth eSOA / ACR claims |
| `discount_category` & `discount_id_no` | `text` (`None`, `Senior Citizen`, `PWD`) | ID no. required if Senior/PWD | RA 9994 / RA 10754 statutory audit |
| `allergies` | `text` | Optional (default `'None Known'`) | Clinical medication safety |

#### B. OPD Triage & Appointments (`appointments`)
| Field | Type & Format | Validation | PH Standard / Compliance Basis |
| :--- | :--- | :--- | :--- |
| `patient_id` | `bigint FK` | Must reference active MPI patient | MPI deduplication |
| `doctor_id` | `bigint FK` | Active specialist | DOH departmentalized outpatient care |
| `appointment_date`, `time_slot` | `date`, `text` | Date `>= today` (for new); `< 3` active per slot | Capacity control (`pg_advisory_xact_lock`) |
| `chief_complaint` | `text` | Required (`>= 3` chars) | DOH OPD triage clinical intake |
| `triage_priority` | `text` (`Routine`, `Urgent`, `Priority/Senior-PWD`) | Required enum | RA 9994 / RA 10754 priority lane |
| `vital_signs` | `jsonb` (`bp`, `temp_c`, `hr`, `rr`) | Optional numeric bounds | Pre-consultation nursing triage |
| `status` | `text` (`Active`, `Settled`, `Cancelled`) | State transition validated | Prevents phantom open slots |
| `cancellation_reason`, `cancelled_by`, `cancelled_at` | `text`, `uuid FK`, `timestamptz` | **Required** when transitioning to `Cancelled` | Prof feedback & auditability |

#### C. IPD Admission & Bed Transfer (`admissions` + `rooms`)
| Field | Type & Format | Validation | PH Standard / Compliance Basis |
| :--- | :--- | :--- | :--- |
| `patient_id`, `bed_id`, `attending_doctor_id` | `bigint FK` | Bed active & vacant; wing match trigger | Isolation safety (`admissions_one_active_per_bed_uniq`) |
| `contagious_status`, `illness_category` | `text` | Must match `room_allowed_illnesses` | Infection control |
| `chief_complaint`, `admission_diagnosis_icd10` | `text` | Chief complaint required; ICD-10 format | PHIE / PhilHealth CF2 & eSOA |
| `final_diagnosis_icd10`, `discharge_disposition` | `text` | Required upon Stage-1 Clinical Clearance | iHOMIS+ Discharge Summary / Clinical Abstract |
| `room_tier`, `ra9439_covered` | `text`, `boolean` | Room level metadata | RA 9439 & DOH AO 2008-0001 private room rule |
| `admission_remarks` | `text` | Optional/Required on bed transfer | Audit traceability |

#### D. Central Pharmacy Catalog, Multi-Lot FEFO & Dispensing (`medications`, `medication_batches`, `prescription_items`, `stock_movements`)
| Field | Type & Format | Validation | PH Standard / Compliance Basis |
| :--- | :--- | :--- | :--- |
| `drug_code` | `text` (`DRUG-XXX`) | Unique catalog key | Unique drug ID at checkout & SOA |
| `batch_no` | `text` | `UNIQUE (medication_id, batch_no)` | DOH HPMM 4th Ed. & FDA batch recall traceability |
| `expiry_date`, `manufactured_date` | `date` | Expiry `> 30` days to dispense; FEFO `ORDER BY expiry_date ASC` | DOH HPMM 4th Ed. FEFO & safety block |
| `fda_cpr_no` | `text` | Optional reference | FDA Philippines product registration |
| `drug_code_snapshot`, `batch_no_snapshot`, `expiry_date_snapshot` | `text`, `text`, `date` | Immutable snapshot on `prescription_items` | Preserves lot traceability on Billing & Invoice |
| `qty_before`, `qty_delta`, `balance_after` | `integer` | `balance_after = qty_before + qty_delta >= 0` | Visible inventory deduction proof |
| `dispense_remarks` | `text` | Optional Rx reference / note | Pharmacist accountability |

#### E. Multi-Department Discharge Clearances (`discharge_clearances`)
| Field | Type & Format | Validation | PH Standard / Compliance Basis |
| :--- | :--- | :--- | :--- |
| `admission_id` | `bigint FK` | Active IPD admission | Links clearance to confinement |
| `department` | `text` (`Clinical`, `Pharmacy`, `Billing`) | `UNIQUE (admission_id, department)` | iHOMIS+ departmental clearance checklist |
| `status` | `text` (`Pending`, `Cleared`, `Overridden`) | Billing requires Clinical + Pharmacy `Cleared` | Separation of duties |
| `cleared_by`, `cleared_by_name`, `cleared_by_role`, `prc_license_no` | `uuid`, `text`, `text`, `text` | PRC license required for `Clinical` | Electronic medical sign-off |
| `remarks`, `cleared_at` | `text`, `timestamptz` | Mandatory clinical/override note | Auditability |

#### F. Billing 3-Part SOA, Discounts, RA 9439 Promissory & BIR EOPT Invoice (`billing_ledgers`)
| Field | Type & Format | Validation | PH Standard / Compliance Basis |
| :--- | :--- | :--- | :--- |
| `soa_reference_no`, `invoice_number`, `or_number` | `text` | Unique `SI-YYYY-MMDD-NN` + supplementary `OR-` | PhilHealth Circular 2023-0026 + BIR RR 7-2024 |
| `discount_type` | `text` (`None`, `Senior Citizen`, `PWD`) | Mutually exclusive (no stacking) | RA 9994 / RA 10754 / PhilHealth Adv. 2023-0036 |
| `vat_exempt_amount`, `statutory_discount_amount` | `numeric(12,2)` | Computed sequentially before PhilHealth | PhilHealth Advisory 2023-0036 |
| `philhealth_case_code`, `philhealth_deduction`, `hmo_other_deduction` | `text`, `numeric(12,2)` | Capped at remaining balance after statutory discount | PhilHealth Circular 2024-0037 |
| `promissory_comaker_name`, `promissory_comaker_contact`, `promissory_security_type`, `promissory_due_date` | `text`, `text`, `text`, `date` | Required when `status = 'Promissory Note'` | RA 9439 + DOH AO 2008-0001 |
| `settlement_remarks`, `cashier_signoff` | `text` | Required attribution | Cashier accountability |

---

### 2.2 Complete Role × Entity CRUD Matrix (For DBA Defense)

*(Legend: **C** = Create, **R** = Read, **U** = Update, **D** = Delete / Soft-Deactivate / Cancel / Dispose)*

| Entity / Module | Hospital Administrator | Front Desk & Admissions | Attending Physician / Clinical | Hospital Pharmacist | Billing & Discharge Officer |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Patients (MPI)** | **C, R, U, D** *(deactivate)* | **C, R, U** | **R** | **R** *(name/allergies)* | **R, U** *(SC/PWD/PhilHealth verification)* |
| **OPD Appointments** | **C, R, U, D** *(cancel)* | **C, R, U** *(reschedule)*, **D** *(cancel)* | **R, U** *(clinical notes)* | **R** *(active queue)* | **R** *(active OPD billing link)* |
| **IPD Admissions & Beds** | **C, R, U** *(transfer/days)*, **D** *(discharge)* | **C, R, U** *(bed transfer)* | **R, U** *(ICD-10/diagnosis)* | **R** *(ward meds)* | **R, U** *(stay days)*, **D** *(release bed on settle)* |
| **Medications & Batches** | **C, R, U, D** *(dispose)* | **R** *(alerts)* | **R** *(formulary)* | **C, R, U, D** *(dispose expired lot)* | **R** *(price lookup)* |
| **Prescriptions / Dispense** | **C, R** | — | **R** *(patient Rx)* | **C, R, U** *(basket `+/-`)*, **D** *(clear stage)* | **R** *(itemized SOA)* |
| **Discharge Clearances** | **C, R, U** *(override w/ remark)* | **R** *(readiness status)* | **C, R, U** *(Clinical Clearance)* | **C, R, U** *(Pharmacy Clearance)* | **C, R, U** *(Billing Clearance)* |
| **Billing Ledgers & Invoices** | **C, R, U, D** *(void w/ audit)* | **C** *(auto-open IPD/OPD)*, **R** | **R** *(clinical summary)* | **C** *(auto-open OTC)*, **R** | **C, R, U** *(adjust/settle/PN)* |
| **Audit Logs** | **R** *(full immutable log)* | **R** *(own/IPD-OPD logs)* | **R** *(clinical logs)* | **R** *(pharmacy logs)* | **R** *(billing logs)* |
| **Password Reset Requests** | **R, U** *(approve/resolve)* | **C** *(submit request)* | **C** *(submit request)* | **C** *(submit request)* | **C** *(submit request)* |

---

### 2.3 Incremental 3NF PostgreSQL Schema Delta (Onto Existing 18 Tables)

All changes extend UNICARE's existing 18 tables in `supabase/migrations/` cleanly in 3NF without breaking existing views or financial constraints:

1. **Extend Existing Tables (`ALTER TABLE`):**
   - `staff_profiles`: Update `role CHECK` to add `'Attending Physician / Clinical'`; add `prc_license_no text`.
   - `doctors`: Add `prc_license_no text`, `philhealth_accreditation_no text`, `staff_profile_id uuid references public.staff_profiles(id)`.
   - `patients`: Add structured PHIE demographics (`first_name`, `middle_name`, `last_name`, `suffix`, `date_of_birth`, `sex_at_birth`, `civil_status`, `mobile_no`, `address_line`, `barangay_city`, `emergency_contact_name`, `emergency_contact_phone`, `philhealth_pin`, `discount_category`, `discount_id_no`, `allergies`, `is_active boolean default true`, `updated_at`).
   - `rooms`: Add `room_tier text`, `ra9439_covered boolean not null default true`.
   - `admissions`: Add `chief_complaint text`, `admission_diagnosis_icd10 text`, `final_diagnosis_icd10 text`, `discharge_disposition text`, `admission_remarks text`, `updated_by uuid`, `updated_at timestamptz`.
   - `appointments`: Add `chief_complaint text`, `triage_priority text default 'Routine'`, `vital_signs jsonb default '{}'::jsonb`, `cancellation_reason text`, `cancelled_by uuid references public.staff_profiles(id)`, `cancelled_at timestamptz`, `updated_at timestamptz`.
   - `medication_batches`: Drop `medication_batches_one_active_uniq`; create `UNIQUE (medication_id, batch_no)` to allow true **multi-lot FEFO**; add `manufactured_date date`, `fda_cpr_no text`, `last_modified_by uuid`, `remarks text`.
   - `prescription_items`: Add `drug_code_snapshot text`, `batch_no_snapshot text`, `expiry_date_snapshot date`, `dispense_remarks text`. *(Maintains 3NF: snapshots prevent historical invoices from breaking if drug metadata changes.)*
   - `stock_movements`: Add `qty_before integer` alongside `qty_delta` and `balance_after`.
   - `billing_ledgers`: Update `status CHECK` to allow `'Cancelled'` (for cancelled unbilled OPD ledgers); add `soa_reference_no text unique`, `invoice_number text unique`, `discount_type text default 'None'`, `vat_exempt_amount numeric(12,2) default 0`, `statutory_discount_amount numeric(12,2) default 0`, `philhealth_case_code text`, `philhealth_deduction numeric(12,2) default 0`, `hmo_other_deduction numeric(12,2) default 0`, `settlement_remarks text`, `cashier_signoff text`, `promissory_comaker_name text`, `promissory_comaker_contact text`, `promissory_security_type text`, `promissory_due_date date`. Update `billing_ledgers_accounting_chk` to reflect `settled_total = round(gross_subtotal + surcharge_amount - vat_exempt_amount - statutory_discount_amount - philhealth_deduction - hmo_other_deduction - discount_amount, 2)` (with non-negative floor `>= 0`).
   - `audit_logs`: Add `actor_name text`, `remarks text`, `signed_by text`, `before_data jsonb`, `after_data jsonb` (keep `UPDATE`/`DELETE` revoked via RLS so logs remain **append-only / immutable**).

2. **New Normalized Tables (Tables 19 & 20):**
   - **`public.discharge_clearances`**:
     - `(id bigint PK, admission_id bigint FK -> admissions(id), department text CHECK ('Clinical','Pharmacy','Billing'), status text CHECK ('Pending','Cleared','Overridden'), cleared_by uuid FK -> staff_profiles(id), cleared_by_name text, cleared_by_role text, prc_license_no text, remarks text, cleared_at timestamptz, UNIQUE (admission_id, department))`
   - **`public.password_reset_requests`**:
     - `(id bigint PK, username text not null, requested_role text not null, contact_note text, status text CHECK ('Pending','Approved','Rejected','Completed') default 'Pending', requested_at timestamptz default now(), resolved_by uuid FK -> staff_profiles(id), resolution_remarks text, resolved_at timestamptz)`

3. **New / Updated PostgreSQL RPCs & RLS:**
   - `register_or_update_patient(...)`, `deactivate_patient(...)`
   - `transfer_inpatient_bed(...)` *(re-invokes `trg_enforce_admission_wing_rules` + writes `audit_logs`)*
   - `cancel_outpatient_appointment(p_appointment_id, p_reason)` & `reschedule_outpatient_appointment(...)`
   - `submit_discharge_clearance(p_admission_id, p_department, p_status, p_remarks, p_final_icd10, p_disposition, p_prc_license)`
   - `dispense_prescription(...)` *(updated for **FEFO lot selection** `ORDER BY expiry_date ASC, id ASC` + `qty_before` + `drug_code_snapshot`/`batch_no_snapshot`)*
   - `settle_billing_ledger(...)` *(enforces `Clinical` + `Pharmacy` clearance for IPD unless Admin override, enforces `PhilHealth Advisory No. 2023-0036` math, enforces RA 9439 Co-Maker & covered-room rules, generates `SI-YYYY-MMDD-NN` + `OR`)*
   - `request_password_reset(p_username, p_role, p_note)` *(callable safely by `anon` on login dialog via `SECURITY DEFINER` with strict input validation & rate-safe insert)* & `resolve_password_reset(...)` *(Admin only)*
   - **5-Role RLS Matrix:** Add policies granting `'Attending Physician / Clinical'` read access to `patients`, `admissions`, `appointments`, `doctors`, `rooms`, `beds`, `medications`, and write access strictly to `discharge_clearances` (`department = 'Clinical'`) and `admissions` clinical diagnosis fields.

---

### 2.4 Realistic Philippine Level 2 Private Hospital Pricing & DOH DPRI Benchmarks

All benchmarks below come directly from verified Philippine pricing references retrieved during research (`DOH DPRI 2024–2025`, `PhilHealth Circular No. 2024-0037`, and Philippine Level 2 Private Hospital published rate schedules):

#### A. Ward / Room Daily Rates (PHP / Day)
| UNICARE Ward / Room Type | Verified PH Level 2 Private Benchmark | Recommended UNICARE Rate | RA 9439 Status (DOH AO 2008-0001) |
| :--- | :--- | :--- | :--- |
| **General Medical & Surgical Ward** (3-bed / multi-bed) | `₱800 – ₱2,000` (General) / `₱1,500 – ₱3,000` (Semi-Private) | **`₱1,500.00 / day`** *(kept realistic)* | Covered (Multi-bed Ward) |
| **Pediatrics & Maternity Ward** (Semi-Private 2-bed) | `₱1,500 – ₱3,000 / day` | **`₱2,200.00 / day`** *(upgraded from ₱1,200)* | Covered (Shared Semi-Private) |
| **Infectious Isolation Ward** | `₱4,500 – ₱10,000+ / day` | **`₱4,800.00 / day`** *(upgraded from ₱2,000)* | Covered (Ward Isolation) |
| **Isolation ICU** | `₱3,000 – ₱8,000+ / day` (Facility bed fee) | **`₱6,500.00 / day`** *(upgraded from ₱3,800)* | Covered / High-Acuity Isolation |

*(Note: If a dedicated `Private Single Room` tier is added later, `ra9439_covered = false` applies per RA 9439 Sec. 2 / DOH AO 2008-0001.)*

#### B. Specialist Consultation / Professional Fees (PHP / Visit)
| Specialty | Verified PH Level 2 Private Range | Recommended UNICARE Fee |
| :--- | :--- | :--- |
| **Pediatrics** (`Dr. Sofia Reyes`) | `₱1,000 – ₱2,500` (Specialist) / `₱500 – ₱1,000` (GP) | **`₱1,000.00`** *(upgraded from ₱500)* |
| **Internal Medicine** (`Dr. Antonio Luna`) | `₱1,000 – ₱2,500` | **`₱1,200.00`** *(upgraded from ₱600)* |
| **General Surgery** (`Dr. Marcus Cruz`) | `₱1,000 – ₱2,500` | **`₱1,500.00`** *(upgraded from ₱750)* |
| **Cardiology (Sub-specialist)** (`Dr. Emily Santos`) | `₱1,500 – ₱3,500` | **`₱1,800.00`** *(upgraded from ₱600)* |

#### C. Essential Medications — DOH DPRI 2024–2025 vs. Suggested Private Hospital Dispensing Prices
*Note: DOH DPRI prices represent government public procurement ceilings (lowest–median–highest inclusive of VAT). Private Level 2 hospitals typically price outpatient/inpatient dispensing slightly above public median acquisition to cover private pharmacy storage, dispensing overhead, and retail market rates while keeping drugs transparently benchmarked.*

| Drug Code & Generic Name | Verified DOH DPRI Lowest | Verified DOH DPRI Median | Verified DOH DPRI Highest | Suggested Private Hospital Price |
| :--- | :--- | :--- | :--- | :--- |
| `DRUG-001` **Paracetamol 500mg** tab | `₱0.34` | `₱0.72 – ₱0.79` | `₱2.20 – ₱2.25` | **`₱2.00`** |
| `DRUG-003` **Amoxicillin 500mg** cap | `₱1.19 – ₱1.38` | `₱1.87 – ₱2.19` | `₱4.00 – ₱6.00` | **`₱6.00`** |
| `DRUG-005` **Ceftriaxone 1g** vial (IV + diluent) | `₱16.43` | `₱22.56 – ₱26.89` | `₱538.50` | **`₱185.00`** *(updated from ₱65)* |
| `DRUG-011` **Losartan 50mg** tab | `₱0.47` | `₱0.80` | `₱15.90` | **`₱8.00`** *(updated from ₱6)* |
| `DRUG-012` **Amlodipine 5mg** tab | `₱0.11 – ₱0.19` | `₱0.33 – ₱0.39` | `₱4.50` | **`₱4.50`** *(updated from ₱3.50)* |
| `DRUG-010` **Metformin 500mg** tab | `₱0.36 – ₱0.39` | `₱0.52 – ₱0.62` | `₱12.00 – ₱15.90` | **`₱5.00`** *(updated from ₱3)* |
| `DRUG-008` **Omeprazole 40mg** vial (IV) | `₱1.40 – ₱19.39` | `₱23.88 – ₱23.98` | `₱487.50 – ₱488.00` | **`₱195.00`** *(updated from ₱90)* |
| `DRUG-016` **Salbutamol 1mg/mL (2.5mL)** nebule | `₱4.34` | `₱5.42` | `₱18.00` | **`₱16.00`** *(updated from ₱11)* |
| `DRUG-023` **0.9% Sodium Chloride (NaCl) 1L** bottle/bag | `₱20.00` (bottle) / `₱38.00` (bag) | `₱30.92` (bottle) / `₱67.50` (bag) | `₱74.00` (bottle) / `₱95.00` (bag) | **`₱85.00`** *(updated from ₱48)* |

#### D. 2025 PhilHealth All Case Rates Presets (`PhilHealth Circular No. 2024-0037`, Effective Jan. 1, 2025)
These verified case rates can power a clean **PhilHealth Case Rate Selector** in Billing:
- **Moderate-Risk Pneumonia (CAP III):** **`₱29,250.00`** *(Facility `₱20,475` / PF `₱8,775`)*
- **High-Risk Pneumonia (CAP IV):** **`₱90,100.00`**
- **Dengue without Warning Signs (Mild):** **`₱19,500.00`** *(Facility `₱13,650` / PF `₱5,850`)*
- **Severe Dengue:** **`₱47,000.00`**
- **Acute Gastroenteritis (AGE):** **`₱11,700.00`** *(Facility `₱8,190` / PF `₱3,510`)*
- **Appendectomy:** **`₱46,800.00`**
- **Normal Spontaneous Delivery (NSD):** **`~₱29,000.00`** *(+ Newborn Care `~₱2,950.00`)*

---

## Section 3: Direct Gap Analysis & Prioritized Redesign Blueprint

### 3.1 Item-by-Item Resolution Matrix (Current UNICARE vs. PH Standard)

| # | Critique / Requirement Area | Current UNICARE State | Philippine Standard & Legal Basis | Concrete Redesign Fix (`WEBSITES-REDESIGN/` + SQL) | Priority Tag |
| :-: | :--- | :--- | :--- | :--- | :---: |
| **1** | **Overall PH Hospital Workflow Alignment** | Ad-hoc direct admission/discharge without MPI deduplication, clinical clearance, or formal PH SOA order | End-to-end DOH Level 2 (`AO 2012-0012`) & `iHOMIS+` flow: MPI → Triage/IPD → FEFO Rx → Multi-Dept Clearance → Statutory SOA → Audit | Restructure navigation & workflow gating across **5 roles** (adding `Attending Physician / Clinical`) and enforce clearance + statutory billing sequence | **`[BUILD NOW]`** |
| **2** | **Patient Registry / Master Patient Index (MPI)** | Free-text name only (`#admit-name`, `#app-patient-name`); creates duplicate patients | `RA 11223` Sec. 36 & `PHIE / PHCDI` Minimum Dataset (MRN, DOB, Sex, Address, PhilHealth PIN, SC/PWD tag, Allergies) | Add **Patient Registry (MPI)** view/modal with Search-before-Create, full C/R/U/Deactivate CRUD, and patient lookup inside OPD & IPD | **`[BUILD NOW]`** |
| **3** | **Unique Drug ID & Batch ID at Checkout + Stock Proof** | Basket, Billing & OR hide `drugId` and `batch`; stock deducts silently under the hood | `DOH DC 2020-0235` (HPMM 4th Ed.) FEFO multi-lot tracking & FDA batch traceability | Show `[DRUG-XXX • Batch • Exp]` in picker, basket, Billing SOA, and Invoice/OR; show explicit `Before → After` stock toast + Stock Movements log; allow multi-batch FEFO | **`[BUILD NOW]`** |
| **4** | **Searchable Dropdowns (Meds, Rooms/Beds, Doctors)** | Long flat `<select>` controls (`63+` drugs, `25` beds) | Fast clinical & pharmacy search by generic/code/ward/specialty | Build reusable accessible **Searchable Combobox / Grouped Picker** component (`aria-expanded`, `listbox`, keyboard filter) for Medications, Rooms/Beds, Doctors & Patients | **`[BUILD NOW]`** |
| **5** | **OPD Consultation Cancellation & Rescheduling** | Schema has `'Cancelled'` enum, but UI & RPC cannot cancel or reschedule | Standard OPD scheduling requires documented cancellation, freed slot, and ledger cleanup | Add **Cancel** & **Reschedule** actions on OPD queue with mandatory `cancellation_reason`, freeing `x/3` slot and cancelling/converting linked unbilled ledger | **`[BUILD NOW]`** |
| **6** | **Prescription Basket `+/-` Quantity Steppers** | `renderBasket()` only shows static qty + remove (`×`) button | Efficient pharmacist checkout adjustment respecting lot stock | Add accessible **`-` / `+` stepper buttons** per basket row clamped to `1 .. availableBatchStock`, recalculating totals live | **`[BUILD NOW]`** |
| **7** | **Multi-Department Discharge Clearance** | Billing settles & releases bed immediately with zero doctor or pharmacy sign-off | `DOH iHOMIS+` Clearance Checklist: Physician Discharge Order → Pharmacy Clearance → Billing/Gate Pass | Add `Attending Physician / Clinical` 5th role + **Discharge Clearances** panel/table (`Clinical` → `Pharmacy` → `Billing` Gate Pass), locking Billing discharge until cleared | **`[BUILD NOW]`** |
| **8** | **Audit Logs UI + Remarks & Electronic Sign-Off** | DB `audit_logs` has no UI; mutations lack user-entered remarks or sign-off strings | `RA 10173` & `NPC Circular No. 2023-06` tamper-evident audit trails + accountability | Add **Audit Trail & Activity Logs** view (`#view-audit`), mandatory/optional `Remarks` & staff `Electronic Sign-Off` across Inventory, OPD, Clearances, and Billing | **`[BUILD NOW]`** |
| **9** | **Forgot Password in Login Portal** | No password recovery link or workflow on `#login-screen` | `RA 10173` / `NPC Circular No. 2023-06` controlled identity verification (no self-reset bypass on ward PCs) | Add **"Forgot Password?"** modal on `#login-screen` logging verified reset tickets (`password_reset_requests`) + Admin Approval Queue in Dashboard/Audit | **`[BUILD NOW]`** |
| **10** | **Live Operations Dashboard Sync** | Tracks only basic IPD/OPD counts, occupancy, low stock, unbilled/revenue | Real-time census, clearance bottlenecks, cancelled slots, stock alerts & audit visibility | Add **Pending Clearances KPI/Queue**, **Recent Audit Feed**, and instant refresh whenever cancellations, clearances, stock changes, or settlements happen | **`[BUILD NOW]`** |
| **11** | **BIR EOPT Invoice & PhilHealth 3-Part SOA Math** | Standalone "Official Receipt" + single unguided discount box | `RA 11976` / `RR 7-2024` (Service Invoice) + `PhilHealth Adv 2023-0036` (`VAT` → `20% SC/PWD` → `PhilHealth Case Rate`) + `RA 9439` Co-Maker | Upgrade Billing & Modal into **3-Part Billing / Service Invoice + SOA**, auto-compute statutory order, require RA 9439 Co-Maker & Due Date | **`[BUILD NOW]`** |

---

### 3.2 Explicit Scope & Limitations Boundary (For Defense Q&A & IEEE Paper)

| Subsystem / Integration | Status | Justification & Clean Boundary Handoff |
| :--- | :---: | :--- |
| **Core Operations (MPI, OPD, IPD, Pharmacy FEFO, 3-Stage Clearances, PH Billing/SOA/RA 9439, Audit Logs, Forgot Password, Dashboard)** | **`[BUILD NOW]`** | Directly aligns UNICARE's core hospital workflow to Philippine Level 2 standards and fulfills full CRUD + 3NF DBA defense scope. |
| **Laboratory Information System (LIS)** | **`[SCOPE HANDOFF]`** | Lab specimen ordering/analyzer interfacing is external to core admission/pharmacy/billing; handled via documented ancillary clearance note/surcharge line. |
| **Radiology / Imaging (RIS / PACS)** | **`[SCOPE HANDOFF]`** | DICOM imaging storage and radiologist PACS viewing fall outside web operations scope; reader fees representable as itemized charges. |
| **Hourly Nursing eMAR & Inpatient Charting** | **`[SCOPE HANDOFF]`** | Bedside nurse shift vitals/IV flowsheet requires dedicated bedside station UI; UNICARE captures OPD triage vitals and Doctor/Pharmacy discharge sign-offs cleanly. |
| **Emergency Room (ER) Trauma Triage** | **`[SCOPE HANDOFF]`** | ER bay stabilization & ambulance intake route into IPD Admission or OPD Triage once stabilized. |
| **Live PhilHealth eClaims XML / BIR CAS API** | **`[SCOPE HANDOFF]`** | Generating official eClaims XML/BIR CAS accreditation requires institutional facility certificates & BIR/PhilHealth accreditation; UNICARE produces **eSOA-compliant 3-part data structures** and **Service Invoice numbering** ready for export. |

---

## Section 4: Verified IEEE-Formatted Citations & Hospital Staff Validation Protocol

### 4.1 Verified IEEE Reference List

*(All statutes, DOH/PhilHealth/BIR/NPC issuances, and titles below were directly verified against retrieved authoritative sources during research. No unverified circular numbers or deep links are fabricated.)*

- **[1]** Republic of the Philippines, *Republic Act No. 11223: An Act Instituting Universal Health Care for All Filipinos, Prescribing Reforms in the Health Care System, and Appropriating Funds Therefor (Universal Health Care Act)*, Sec. 36 (Health Information System), 2019.
- **[2]** Department of Health (DOH), *Administrative Order No. 2012-0012: Rules and Regulations Governing the New Classification of Hospitals and Other Health Facilities in the Philippines*, Manila, Philippines, 2012.
- **[3]** Department of Health (DOH), *Integrated Hospital Operations and Management Information System (iHOMIS / iHOMIS+)*, Knowledge Management and Information Technology Service (KMITS), Manila, Philippines.
- **[4]** Department of Health (DOH), Department of Science and Technology (DOST), and Philippine Health Insurance Corporation (PhilHealth), *Joint Administrative Order No. 2016-0001: Implementation of the Philippine Health Information Exchange (PHIE)*, 2016.
- **[5]** Department of Health (DOH), DOST, and PhilHealth, *Joint Administrative Order No. 2016-0002: Privacy Guidelines for the Implementation of the Philippine Health Information Exchange (Health Privacy Code)*, 2016.
- **[6]** Department of Health (DOH), *Department Circular No. 2020-0235: Circulation of the Hospital Pharmacy Management Manual, 4th Edition*, Health Facility Development Bureau (HFDB), Manila, Philippines, 2020.
- **[7]** Department of Health (DOH), *Drug Price Reference Index (DPRI)*, Pharmaceutical Division, Manila, Philippines, 2024–2025. [Online]. Available: https://dpri.doh.gov.ph
- **[8]** Philippine Health Insurance Corporation (PhilHealth), *PhilHealth Circular No. 2023-0026: Electronic Data Submission of the Statement of Account (eSOA)*, Pasig City, Philippines, 2023.
- **[9]** Philippine Health Insurance Corporation (PhilHealth), *PhilHealth Advisory No. 2023-0036: Strict Compliance with the Order of Deductions of Senior Citizen/PWD Discounts and PhilHealth Benefits*, Pasig City, Philippines, 2023.
- **[10]** Philippine Health Insurance Corporation (PhilHealth), *PhilHealth Circular No. 2024-0037: Rationalized / Adjusted All Case Rates Benefit Packages (Effective Jan. 1, 2025)*, Pasig City, Philippines, 2024.
- **[11]** Republic of the Philippines, *Republic Act No. 9439: An Act Prohibiting the Detention of Patients in Hospitals and Medical Clinics on Grounds of Nonpayment of Hospital Bills or Medical Expenses*, 2007; and Department of Health (DOH), *Administrative Order No. 2008-0001: Implementing Rules and Regulations of Republic Act No. 9439*, 2008.
- **[12]** Republic of the Philippines, *Republic Act No. 9994: Expanded Senior Citizens Act of 2010*, 2010; and *Republic Act No. 10754: An Act Expanding the Benefits and Privileges of Persons with Disability (PWD)*, 2016.
- **[13]** Republic of the Philippines, *Republic Act No. 11976: Ease of Paying Taxes (EOPT) Act*, 2024; and Bureau of Internal Revenue (BIR), *Revenue Regulations No. 7-2024* and *Revenue Memorandum Circular No. 77-2024*, Quezon City, Philippines, 2024.
- **[14]** Republic of the Philippines, *Republic Act No. 10173: Data Privacy Act of 2012*, 2012; National Privacy Commission (NPC), *NPC Circular No. 2023-06: Security of Personal Data in the Government and the Private Sector*, 2023; and *NPC Circular No. 16-03: Personal Data Breach Management*, 2016.

---

### 4.2 10-Question Philippine Hospital Staff Validation Interview Protocol

To close the **primary validation gap** identified by our Web Development professor, use this structured 10-question interview guide with personnel at an actual Philippine Level 2 Private General Hospital (or clinic/hospital practitioner), documenting answers as signed validation notes:

#### Group A: Admitting / OPD Front Desk Officer (Questions 1–2)
1. **MPI Deduplication & Intake Fields:** *"When a returning outpatient or inpatient arrives, what minimum identifiers do you search first (Hospital No., Name + DOB, PhilHealth PIN) to avoid duplicate records, and which PHIE/demographic fields are strictly required before assigning a bed or queue slot?"*  
   - **Validates:** MPI search-first UX and mandatory vs. optional fields in `patients`.
2. **OPD Triage, Rescheduling & Cancellation:** *"When an outpatient cancels or fails to show up after booking, how do you release the physician's time slot, and what happens to their active consultation charge slip if they already visited the pharmacy or left before seeing the doctor?"*  
   - **Validates:** `CANCEL_APPOINTMENT` reason capture, slot capacity recovery, and linked ledger cancellation vs. OTC conversion.

#### Group B: Attending Physician / Ward Charge Nurse (Questions 3–4)
3. **Discharge Order & Clinical Clearance:** *"Before Billing prepares a final Statement of Account for an inpatient, what exact clinical steps and fields (Final ICD-10 diagnosis, discharge disposition, PRC license/signature, take-home meds) must the Attending Physician sign off first?"*  
   - **Validates:** Stage-1 `Clinical` discharge clearance table and `Attending Physician / Clinical` role boundaries.
4. **Infection Control & Bed Transfer Protocol:** *"When an admitted patient's status changes (e.g., from Non-Contagious to Infectious Isolation, or step-down from Isolation ICU to General Ward), who authorizes the bed transfer and how is the daily room rate cut-off computed?"*  
   - **Validates:** `transfer_inpatient_bed` wing re-validation and room rate audit logging.

#### Group C: Chief / Staff Hospital Pharmacist (Questions 5–7)
5. **Multi-Lot FEFO & Lot Visibility at Dispensing:** *"How do you manage two simultaneous delivery lots of the same medicine with different expiry dates (FEFO), and how far before expiration (`30` vs. `60` days) do you block dispensing and initiate quarantine disposal?"*  
   - **Validates:** Dropping single-batch lock in favor of FEFO multi-batch dispensing + 30/60-day thresholds.
6. **Checkout Traceability & Quantity Adjustments:** *"When staging multi-item inpatient or walk-in prescriptions, does your dispensing slip and billing charge log show both the Hospital Drug Code and Manufacturer Batch/Lot Number alongside live stock balance reduction?"*  
   - **Validates:** Unique Drug ID + Batch No. visibility across Basket, SOA, Invoice, and `stock_movements`.
7. **Pharmacy Discharge Clearance:** *"Before an inpatient leaves the hospital, how does the Pharmacy verify that all ward medications and IV fluids are accounted for and issue Pharmacy Clearance?"*  
   - **Validates:** Stage-2 `Pharmacy` clearance step before Billing unlocks Final Settlement.

#### Group D: Billing / PhilHealth Clerk & Data Protection Officer (Questions 8–10)
8. **Statutory Deduction Order & BIR Service Invoice (`RA 11976`):** *"On a Senior Citizen or PWD patient who is also a PhilHealth member, walk us through the exact computation sequence on your Statement of Account, and confirm how your hospital labels the Billing/Service Invoice vs. payment collection receipt under the EOPT Act."*  
   - **Validates:** `12% VAT Exemption → 20% SC/PWD → PhilHealth Case Rate` formula and `Service Invoice` labeling.
9. **RA 9439 Promissory Note & Private Room Exception:** *"When an indigent or financially constrained ward patient invokes RA 9439 via Promissory Note, what co-maker/mortgage documents and due-date terms do you record in the system—and how do you handle Private Single-Room accounts?"*  
   - **Validates:** Co-maker/security fields and `ra9439_covered` room differentiation.
10. **RA 10173 Audit Trail & Staff Password Recovery (`NPC Circular 2023-06`):** *"When a staff member modifies inventory, cancels an appointment, overrides a clearance, or forgets their terminal password, what audit log fields (user, timestamp, remarks, digital sign-off) and Admin verification steps are required?"*  
    - **Validates:** Immutable `audit_logs` columns, justification remarks, and Admin-verified `password_reset_requests`.
