# UNICARE — Screenshot Capture & Placement Guide (Frontend + Supabase Studio)

Use this step-by-step guide to capture every live **Supabase Database** screenshot (`Tables 4–7`) and **UNICARE Frontend** screenshot (`Figures 5–11`) and paste them into the matching `[INSERT ... HERE]` placeholder boxes inside `docs/UNICARE_Project_Documentation.docx` after uploading it to Google Docs.

**Live URLs**
- **UNICARE Frontend:** `https://olivernavaldev-alt.github.io/unicare-hospital-frontend/unicare-v2-complete-updated-v14.html`
- **Supabase Studio:** `https://supabase.com/dashboard/project/hgypbldowxhlnysfdzho`

**Tip for Crisp Academic Screenshots**
- Maximize your browser window (100% zoom, 1920×1080 or 1440×900) and use Windows Snipping Tool (`Win + Shift + S`) to capture only the app/Studio viewport (crop out bookmarks and OS taskbar).
- Paste each image directly inside the placeholder area in Google Docs, then remove the dashed placeholder box while keeping the bold caption directly above (for Tables) or below (for Figures) per APA 7th rules.

---

## Part A — Mermaid Diagrams (Figures 1A, 1B, 2, 3, 4)

Export these 5 PNGs from **[https://mermaid.live](https://mermaid.live)** using the source files in `docs/diagrams/`:
1. **Figure 1A** → `docs/diagrams/fig1a_erd_clinical_pharmacy_billing.mmd`
2. **Figure 1B** → `docs/diagrams/fig1b_erd_security_governance_audit.mmd`
3. **Figure 2** → `docs/diagrams/fig2_proposed_system_architecture.mmd`
4. **Figure 3** → `docs/diagrams/fig3_hospital_operations_flowchart.mmd`
5. **Figure 4** → `docs/diagrams/fig4_rbac_atomic_settlement_sequence.mmd`

*(Optional: `docs/diagrams/fig1_erd_full_18_tables.mmd` combines all 18 tables into one diagram if your professor prefers a single unified ERD.)*

---

## Part B — Supabase PostgreSQL Database Screenshots (Section VI — Tables 4 to 7)

| Placeholder | Where to Navigate in Supabase Studio | Exact What to Capture |
| :--- | :--- | :--- |
| **Table 4** *(Live Supabase Schema Visualizer)* | Left Sidebar → **Database** → **Schema Visualizer** (ensure `public` schema is selected) | Zoom so the connected 3NF tables and foreign-key lines are clearly readable (capture either the full overview or the clinical/billing core cluster). |
| **Table 5** *(Live Operational Database Records)* | Left Sidebar → **Table Editor** → click `billing_ledgers` (or capture a 2-image stacked crop of `admissions` and `billing_ledgers`) | Show real columns (`visit_type`, `status`, `or_number`, `room_cost`, `doctor_cost`, `pharmacy_cost`, `settled_total`, `issued_at`, `paid_at`) proving live persisted hospital records. |
| **Table 6** *(Immutable Inventory & Audit Trail Records)* | Left Sidebar → **SQL Editor** → run Query 1 (`audit_logs`) or **Table Editor** → `stock_movements` & `audit_logs` | Show actual `movement_type` (`DISPENSE`, `EXPIRED_DISPOSAL`, `ADD_STOCK`) or `audit_logs` rows (`ADMIT_INPATIENT`, `SETTLE_BILL_PAID`, `GRANT_HISTORY_OVERRIDE`). |
| **Table 7** *(DBA Transactional Integrity Suite Output)* | Left Sidebar → **SQL Editor** → **New Query** → paste all of `supabase/verify_dba.sql` → click **Run** | Capture the **Results / Messages** pane showing all 9 checks passing cleanly (`All 9 UNICARE DBA integrity, concurrency, index, RLS, and security-invoker checks PASSED`) followed by `ROLLBACK`. |

---

## Part C — UNICARE Frontend Screenshots (Section VI — Figures 5 to 11)

| Placeholder | Account to Sign In As | Exact Screen / State to Capture |
| :--- | :--- | :--- |
| **Figure 5** *(Role-Authenticated Login Portal)* | Signed out (initial screen) | Capture the UNICARE Login Modal showing the **Department Role** selector (`Hospital Administrator`, `Front Desk & Admissions Staff`, `Hospital Pharmacist`, `Billing & Discharge Officer`), Username/Email input, Password input, and Recto Medical branding. |
| **Figure 6** *(Executive Operations Dashboard)* | `admin.recto` (`Hospital Administrator`) | Capture the **Dashboard** view showing live KPI cards (Active Inpatients, Bed Occupancy %, Low Stock / Expiry Alerts, Collected Revenue, Promissory Receivables) and the revenue/operations charts. |
| **Figure 7** *(Inpatient Ward Map & Isolation Admission)* | `frontdesk.01` (`Front Desk & Admissions Staff`) | Open **Inpatient Management**. Capture both the **Admission Form** (showing Contagious vs. Non-Contagious wing selector & illness filter) and the **Live Ward & Bed Map** showing green `OPEN` and occupied `OCC` beds across Rooms 101–406. |
| **Figure 8** *(Outpatient Triage Queue & 3/3 Slot Cap)* | `frontdesk.01` (`Front Desk & Admissions Staff`) | Open **Outpatient Management**. Capture the **Triage Booking Form** (showing hourly slot counts like `2/3` or `3/3`) alongside the **Active Outpatient Triage Queue** and Doctor Availability cards. |
| **Figure 9** *(Central Pharmacy Dispensing & Expiry Quarantine)* | `pharmacist.01` (`Hospital Pharmacist`) | Open **Central Pharmacy**. Capture the **Active Inventory Table** (showing `In Stock`, `Low Stock`, and red `Expired / Blocked` badges with the **Dispose** button) plus the **Prescription Dispensing Basket** (Patient vs. Walk-In OTC toggle). |
| **Figure 10** *(Billing Ledger & Official Receipt Modal)* | `billing.01` (`Billing & Discharge Officer`) | Open **Billing & Settlement**. Select an active inpatient (showing editable **Stay Days**, itemized room/doctor/pharmacy breakdown, discount/surcharge inputs) OR capture the generated **Official Receipt Modal** (`OR-YYYY-MMDD-XX`) after settling an account. |
| **Figure 11** *(Admin-Gated Settlement History Lock & RLS Override)* | `billing.01` (`Billing & Discharge Officer`) | Open **Settlement History** as `billing.01`. Capture the **Restricted Access / Admin Override Lock Card** (you may optionally place a second side-by-side capture after unlocking with `admin.recto` showing the active 30-minute override badge and **Lock Session** button). |

---

## Quick Steps to Open Your `.docx` in Google Docs
1. Go to **[https://drive.google.com](https://drive.google.com)** → click **+ New → File upload** → select `docs/UNICARE_Project_Documentation.docx`.
2. Double-click the uploaded file → click **Open with Google Docs**.
3. Click **File → Save as Google Docs** (this creates a native editable Google Doc keeping Times New Roman 11 pt, margins, headings, APA references, and tables intact).
4. Fill in your team's names/university on Page 1, paste your exported Mermaid PNGs and screenshots into each placeholder box, and verify page breaks before submitting!
