# Gemini Deep Research Prompt — UNICARE Philippine Hospital Workflow Redesign

> **How to Use:**
> 1. Open **Gemini** on the web and enable **Deep Research**.
> 2. **Attach** `UNICARE_CURRENT_CONTEXT.md` from this same folder.
> 3. **Copy and paste everything inside the prompt block below** and run Deep Research.
> 4. When Gemini finishes, export/copy the full research report back to your workspace (e.g., `research/GEMINI_DEEP_RESEARCH_REPORT.md`) so we can immediately apply it to `WEBSITES-REDESIGN/` and Supabase.

---

```markdown
You are a Senior Philippine Healthcare Informatics Architect, Hospital Systems Analyst, and PostgreSQL Database Architect.

I have attached `UNICARE_CURRENT_CONTEXT.md`, which describes our current web-based Hospital Operations Management System (**UNICARE — Recto Medical**), including its exact 5-module SPA frontend, 4-role RBAC model (with a planned 5th Clinical/Physician role), 18-table 3NF Supabase PostgreSQL schema, and the specific critiques raised by our Web Development professor and Database Administration (DBA) requirements.

**First, carefully read the entire attached `UNICARE_CURRENT_CONTEXT.md`.**

### Research Mission
Conduct authoritative, source-verified research on the **current standardized digital workflow, mandatory data requirements, legal/regulatory compliance rules, and database-level controls of a Private Level 2 General Hospital in the Philippines**. Benchmark against official Philippine healthcare frameworks—including:
- **DOH Administrative Order No. 2012-0012** (Rules and Regulations Governing the New Classification of Hospitals and Other Health Facilities in the Philippines — Level 2 departmentalization & ICU baseline)
- **DOH Integrated Hospital Operations and Management Information System (iHOMIS / iHOMIS+)** and **Philippine Health Information Exchange (PHIE)** minimum clinical/patient registration datasets
- **PhilHealth** Statement of Account (SOA), All Case Rates / Konsulta / member category deductions, and hospital billing standards
- **FDA Philippines** & **DOH Drug Price Reference Index (DPRI)** pharmacy dispensing, lot/batch traceability, expiry safety, and **FEFO (First-Expired, First-Out)** inventory rules
- **Republic Act No. 9439** (Anti-Hospital Detention Law — Promissory Note eligibility & exceptions)
- **Republic Act No. 9994** (Expanded Senior Citizens Act — 20% discount + 12% VAT exemption) and **Republic Act No. 10754** (Magna Carta for Persons with Disability — 20% discount + 12% VAT exemption)
- **Republic Act No. 10173** (Data Privacy Act of 2012 — RBAC, immutable audit trails, accountability, and staff credential security)
- **BIR** / Philippine hospital Official Receipt & Statement of Account requirements

Keep all buildable design recommendations strictly scoped to a **focused v2.5/v3 redesign of UNICARE's core operational modules** (Patient Registry/MPI, OPD Triage & Consultations, Inpatient Wards/IPD, Central Pharmacy, Multi-Department Discharge Clearance, Billing/SOA/OR, Audit Logs, Login Password Recovery, and Executive Dashboard). Treat out-of-scope hospital subsystems (full LIS/Laboratory, RIS/PACS Radiology, hourly Nursing eMAR charting, ER Trauma Bay, HR/Payroll, live automated PhilHealth eClaims XML / BIR CAS API integration) strictly as **Scope & Limitations boundary handoffs**.

---

### Required Output Structure (Deliver All 4 Sections Thoroughly)

#### Section 1: Authoritative Philippine Level 2 Private Hospital Digital Workflow (5-Role Swimlane & State Machines)
Map the exact step-by-step Philippine digital hospital workflow across **5 staff roles** (`Hospital Administrator`, `Front Desk & Admissions Staff`, `Attending Physician / Clinical`, `Hospital Pharmacist`, `Billing & Discharge Officer`), showing clear handoffs, preconditions, and allowed state transitions for:
1. **Master Patient Index (MPI) Registration & Encounter Intake:** How returning vs. new patients are registered once and linked to OPD or IPD encounters without duplicate patient records.
2. **OPD Triage, Consultation Booking & Cancellation/Rescheduling:** Pre-consultation triage intake (chief complaint, priority, vitals snapshot optional/standard), slot booking, **appointment cancellation/rescheduling** with mandatory reason/remarks, and automatic handling of linked billing ledgers.
3. **Inpatient (IPD) Admission, Infection Control & Bed/Ward Transfer:** Isolation classification, bed assignment, room/bed transfer rules, and attending physician assignment.
4. **Central Pharmacy Dispensing, Lot/FEFO & Unique Drug/Batch Traceability:** How unique Drug Code + Batch/Lot ID are selected, staged (with quantity adjustments), deducted from physical lot inventory (including multi-batch FEFO handling vs. single active batch), logged in stock movement history, and carried transparently onto the patient ledger, Statement of Account, and Official Receipt.
5. **Multi-Department Discharge Clearance Sequence:** Exact Philippine hospital order of clearances before final bed release and gate pass:
   - Doctor's Discharge Order & Clinical Clearance (`Attending Physician / Clinical`) →
   - Pharmacy Clearance (`Hospital Pharmacist` confirming no pending unbilled/unreturned ward meds) →
   - Billing Final Settlement / RA 9439 Promissory Note & Official Receipt / Discharge Gate Pass (`Billing & Discharge Officer`) → Physical Bed Release (with optional Housekeeping/Ready state or immediate Available transition).
6. **Philippine Billing, SOA & Statutory Discounts:** Proper calculation order for PhilHealth Case Rate benefit deductions, Senior Citizen / PWD 20% discount & VAT exemption rules, surcharges, and RA 9439 Promissory Note documentation (guarantor, ID/remarks, due date).
7. **Immutable Audit Trail & Electronic Sign-off:** Exact events requiring user attribution, role, timestamp, before/after state, justification remarks, and digital sign-off across Inventory, Appointments, Admissions, Clearances, and Billing.
8. **Hospital Staff Password Recovery (`Forgot Password`):** Secure, realistic password-reset workflow for an internal hospital system (both live Supabase Auth and controlled Admin-verified reset / offline Local Preview behavior) that complies with RA 10173.
9. **Real-Time Operations Dashboard Synchronization:** Which live KPIs, alerts, clearance queues, and activity widgets must update automatically whenever any of the workflows above occur.

---

#### Section 2: Mandatory Information Requirements, Complete CRUD Matrix & 3NF Schema Delta
1. **Exact Philippine-Standard Field Specifications per Module:** List every mandatory and recommended field (with data type, format, validation rules, and whether it is required for PH compliance) for:
   - Patient Registry / MPI
   - OPD Triage & Appointment (including Cancellation fields)
   - IPD Admission & Bed Transfer
   - Medications & Multi-Batch Inventory / Stock Movements
   - Multi-Department Discharge Clearances
   - Billing Statement of Account (SOA), Discounts, Promissory Note & Official Receipt
   - Audit Log Entry (including Remarks & Sign-off)
2. **Complete CRUD Matrix (Create, Read, Update, Delete/Cancel/Deactivate):** Provide a role-by-entity CRUD matrix proving every core entity supports full lifecycle operations cleanly (specifically designed for a **Database Administration [DBA] defense**).
3. **Incremental 3NF PostgreSQL Schema Delta:** Building cleanly onto UNICARE's existing 18 tables documented in `UNICARE_CURRENT_CONTEXT.md` (`patients`, `admissions`, `appointments`, `medications`, `medication_batches`, `billing_ledgers`, `prescription_items`, `stock_movements`, `payment_events`, `audit_logs`, etc.), specify:
   - Exact new columns on existing tables vs. new normalized tables (e.g., `discharge_clearances`, `password_reset_requests` or auth recovery mechanism, dropping/adjusting `medication_batches_one_active_uniq` if multi-batch FEFO is used),
   - Constraints (`CHECK`, `UNIQUE`, `FOREIGN KEY`), triggers, and atomic RPCs needed,
   - Updated 5-role RLS policy matrix (explicitly including `Attending Physician / Clinical`).
4. **Realistic Philippine Level 2 Private Hospital Pricing & DOH DPRI Benchmarks:** Provide realistic Philippine Peso (`₱`) benchmarks (with cited DOH DPRI / hospital rate context) so we can replace demo placeholder prices with realistic values for:
   - Ward/Room daily rates (Isolation ICU, Infectious Isolation Ward, General Med/Surg Ward, Pediatrics/Maternity Ward),
   - Specialist consultation fees (Cardiology, General Surgery, Pediatrics, Internal Medicine),
   - 10–15 common essential Philippine medications from our catalog (e.g., Paracetamol, Amoxicillin, Ceftriaxone, Azithromycin, Losartan, Amlodipine, Metformin, Omeprazole, Salbutamol nebule, 0.9% NaCl IV).

---

#### Section 3: Direct Gap Analysis & Prioritized Redesign Blueprint
Create a comprehensive comparison table mapping **Current UNICARE (from `UNICARE_CURRENT_CONTEXT.md`)** → **Philippine Standard** → **Concrete Redesign Fix**, explicitly resolving **every single feedback item**:
1. Overall Philippine hospital workflow alignment
2. Patient Registry / Master Patient Index (MPI)
3. Unique Drug ID + Batch/Lot ID visibility at checkout, billing & OR + visible stock deduction proof
4. Searchable/grouped dropdowns for Medications, Rooms/Beds, and Doctors
5. OPD Consultation Cancellation (and rescheduling) with remarks & ledger sync
6. Prescription Items Basket `+/-` quantity steppers
7. Multi-Department Discharge Clearance (Doctor → Pharmacy → Billing/Gate Pass)
8. Audit Logs UI + Staff Manipulation Tracking + Remarks & Electronic Sign-off across Inventory, Appointments, and Billing
9. Forgot Password workflow in Login Portal
10. Real-time Operations Dashboard reflection of all workflow changes

Clearly tag each item as either:
- **`[BUILD NOW]`** (Core redesign scope — buildable in HTML/JS + Supabase PostgreSQL), or
- **`[SCOPE HANDOFF]`** (Explicitly excluded external department/API boundary for defense Q&A and paper Scope & Limitations).

---

#### Section 4: Verified IEEE-Formatted Citations & Hospital Staff Validation Protocol
1. **Verified IEEE Reference List (`[1]`, `[2]`, ...):** Provide real, verifiable primary Philippine laws, DOH Administrative Orders / iHOMIS+ / PHIE / DPRI documents, PhilHealth circulars, FDA issuances, and peer-reviewed hospital information system / EMR studies formatted in **IEEE citation style** (ready for a 5-page IEEE conference paper).
   - **STRICT ACCURACY RULE:** Only cite real, verified laws, administrative orders, circular numbers, titles, years, and URLs that you directly retrieve and verify during research. **Never invent or guess a circular number, author, year, or URL.** If a specific circular number cannot be verified from retrieved sources, cite the verified parent statute/portal accurately instead.
2. **10-Question Hospital Staff Validation Interview Protocol:** Write a concise, practical 10-question structured interview/validation guide aimed at real Philippine Level 2 hospital personnel (**Admitting/OPD Staff**, **Chief/Staff Pharmacist**, **Billing/PhilHealth Officer**, **Attending Physician / Ward Nurse**) grouped by module, explaining what workflow assumption each question validates so our team can document and execute primary field validation after aligning our system with regulatory standards.
```
