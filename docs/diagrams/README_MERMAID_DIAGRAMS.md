# UNICARE — Mermaid Live Editor Diagram Source Files

All `.mmd` source files in this folder match your **actual live 18-table 3NF Supabase PostgreSQL database** (`supabase/migrations/001_schema.sql` through `003_rpcs_and_triggers.sql`) and use pastel color-coded entity/node styling designed for **[Mermaid Live Editor](https://mermaid.live)**.

## Diagram Index (Maps Directly to Document Placeholders)

| File | Document Placeholder | What It Shows |
| :--- | :--- | :--- |
| [fig1a_erd_clinical_pharmacy_billing.mmd](fig1a_erd_clinical_pharmacy_billing.mmd) | **Figure 1A** (Section IV.A) | Core Clinical, Pharmacy & Billing 3NF ERD (13 tables: `rooms`, `illness_categories`, `room_allowed_illnesses`, `beds`, `doctors`, `patients`, `admissions`, `appointments`, `billing_ledgers`, `daily_receipt_counters`, `medications`, `medication_batches`, `prescription_items`) |
| [fig1b_erd_security_governance_audit.mmd](fig1b_erd_security_governance_audit.mmd) | **Figure 1B** (Section IV.A) | Security, Governance & Audit Trail 3NF ERD (`staff_profiles`, `history_access_overrides`, `audit_logs`, `stock_movements`, `payment_events`, and FK links to operational tables) |
| [fig1_erd_full_18_tables.mmd](fig1_erd_full_18_tables.mmd) | **Optional Unified Master ERD** | All 18 Supabase PostgreSQL tables in one single color-coded ERD (great for a wide appendix or presentation slide) |
| [fig2_proposed_system_architecture.mmd](fig2_proposed_system_architecture.mmd) | **Figure 2** (Section IV.B) | Proposed 3-Tier Cloud-Backed UNICARE Architecture (GitHub Pages SPA → `supabase-api.js` → Supabase Auth / PostgREST / Realtime → PostgreSQL 15+ RLS, 12 RPCs, 4 Triggers, 7 Views, 18 Tables) |
| [fig3_hospital_operations_flowchart.mmd](fig3_hospital_operations_flowchart.mmd) | **Figure 3** (Section IV.D) | End-to-End Hospital Operations Flowchart across all 4 staff roles (`admin.recto`, `frontdesk.01`, `pharmacist.01`, `billing.01`) |
| [fig4_rbac_atomic_settlement_sequence.mmd](fig4_rbac_atomic_settlement_sequence.mmd) | **Figure 4** (Section IV.D) | Atomic Billing Settlement & 30-Minute Admin-Gated Settlement History Override (RLS) Sequence Diagram |

## How to Export High-Resolution Images from Mermaid Live Editor

1. Open **[https://mermaid.live](https://mermaid.live)** in your browser.
2. Open any `.mmd` file from this folder, press `Ctrl + A`, then `Ctrl + C`.
3. Paste the code into the left **Code** panel on Mermaid Live Editor.
4. *(Optional visual tweak)* Click **Config** or the **Theme** icon if you prefer Mermaid's **Classic** or **Default** look — all pastel entity/node colors are already embedded via `classDef` statements.
5. Under the **Actions** menu on the right/bottom, click **PNG** (select high resolution / `2x` or `3x` scale if prompted) to download a crisp image.
6. In Google Docs, locate the matching `[INSERT FIGURE X HERE]` placeholder box in `UNICARE_Project_Documentation.docx`, delete the box, and insert the exported PNG (**Insert → Image → Upload from computer**).
