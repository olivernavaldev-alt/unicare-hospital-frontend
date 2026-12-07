# UNICARE — Recto Medical Hospital Operations Management System

An integrated hospital operations single-page web application (SPA) built for **Recto Medical** as a **COMP 016 — Web Development** final project. UNICARE unifies inpatient bed isolation control, central pharmacy inventory & dispensing, outpatient triage queuing, billing & promissory settlement workflows, and real-time operational analytics into one responsive, role-gated console.

**Live Deployment (GitHub Pages):**  
`https://olivernavaldev-alt.github.io/unicare-hospital-frontend/unicare-v2-complete-updated-v15.html`

---

## Core Modules & Operational Features

1. **Operations Dashboard** (`#view-dashboard`)
   - **Quick Operations Shortcuts & Live System Clock:** One-click module navigation and real-time Philippine locale clock/date display.
   - **Hospital KPIs:** Active Inpatients count, Ward Bed Occupancy percentage, Low Stock Alert count, and Unbilled Hospital Ledger total.
   - **Patient Appointment Board & Doctor Availability:** Live specialist queues (`3 patients/slot` limit per hour) and next open time slot indicators.
   - **Hospital Earnings & Revenue Analytics:** Collected Earnings (Paid), Promissory Receivables (Unpaid), Pending Unbilled Ledger, service-stream progress bars (`IPD`, `OPD`, `Walk-In OTC`), and SVG gross revenue sparkline.
   - **Ward Occupancy Chart & Pharmacy Alert Queue:** Visual + semantic accessible occupancy breakdown across all 25 beds (4 wings) and expiring/low-stock alerts.

2. **Inpatient Wards (IPD) — Isolation & Bed Control** (`#view-inpatient`)
   - Filterable 10-room / 25-bed ward grid across Contagious Isolation and Non-Contagious General/Specialized wings.
   - **Cascading Isolation & Disease Locks:** Selecting `Contagious` vs. `Non-Contagious` filters allowed illness classifications, disables incompatible or occupied beds, and auto-suggests the appropriate attending specialist.

3. **Central Pharmacy Supply Chain** (`#view-pharmacy`)
   - Filterable, searchable medication inventory table (`All`, `Low Stock`, `Near Expiry <60 Days`) with CSV batch import/sample template download and **Add New Drug** dialog.
   - **Safety Block & Quarantine Disposal:** Medications expired or within 30 days of expiry cannot be dispensed and can be quarantined via confirmation modal.
   - **Multi-Item Prescription Dispenser:** Stage multiple medications into a live prescription basket and route charges directly to an admitted inpatient, queued outpatient, or walk-in OTC billing ticket.

4. **Outpatient Triage (OPD) & Consultations** (`#view-triage`)
   - Consultation booking form with specialist fees, live per-hour slot capacity hints (`x/3 booked`), automatic disabling of full `3/3` time slots, and automatic Outpatient billing ledger creation.

5. **Unified Billing & Discharge Workstation** (`#view-billing`)
   - Queue tabs (`All Active Bills`, `Inpatients (IPD)`, `Outpatients & OTC`, `Promissory Notes (Unpaid)`, `Settlement History`).
   - Editable inpatient stay duration (`1–365 days`), itemized pharmacy breakdown, live validated PhilHealth/Senior discount cap, and additional surcharge calculation.
   - Confirmation summary dialog (`#confirm-modal`) prior to Paid settlement, bed release, Promissory Note issuance, or Promissory balance settlement, followed by a printable **Official Settlement Receipt** modal with one-click OR number copy.
   - **Admin-Gated Settlement History:** Locked behind Administrator verification (`#admin-unlock-modal`) when logged in as a non-Admin billing officer, with explicit session lock/override controls.

---

## Staff Roles & Module Access (RBAC)

| Role | Permitted Modules |
| :--- | :--- |
| **Hospital Administrator** | Dashboard, Inpatient Wards (IPD), Central Pharmacy, Outpatient Triage (OPD), Billing & Discharge (including Settlement History unlocked by default) |
| **Front Desk & Admissions Staff** | Inpatient Wards (IPD), Outpatient Triage (OPD) |
| **Hospital Pharmacist** | Central Pharmacy |
| **Billing & Discharge Officer** | Billing & Discharge (Settlement History requires temporary Administrator authorization) |

---

## Architecture & Tech Stack

- **Frontend (`unicare-v2-complete-updated-v15.html`):** Zero-build semantic HTML5, modern CSS (`@container` queries, native top-layer `<dialog>` & `popover`, WCAG AA contrast tokens, `44px` coarse/touch targets, responsive card-mode tables), precompiled Tailwind utilities (`#tw-compiled`), and modular vanilla ES JavaScript.
- **Database & Auth (`supabase-config.js`, `supabase-api.js`, `supabase/`):** Zero-build `@supabase/supabase-js` v2.49.4 ESM client connecting to PostgreSQL RPC endpoints, Row-Level Security / staff role verification, and optional Realtime updates.
- **Local Static Server (`serve.mjs`):** Zero-dependency Node.js HTTP server serving `unicare-v2-complete-updated-v15.html` at `/` with path-traversal protection and proper MIME types.
- **Offline Local Preview Mode:** If `url` and `publishableKey` in `supabase-config.js` are cleared (empty strings), the application automatically boots into an in-memory simulation mode for safe offline demos and testing without modifying live Supabase records.

---

## Project Structure

- `unicare-v2-complete-updated-v15.html` — Primary active single-file web application
- `serve.mjs` — Local Node.js HTTP development server (defaults to `unicare-v2-complete-updated-v15.html`)
- `supabase-config.js` — Public Supabase project URL and publishable key configuration
- `supabase-api.js` — Client adapter for Supabase Auth, RPC mutations, and Realtime subscriptions
- `supabase/` — SQL setup, migrations (`migrations/`), full schema (`full_setup.sql`), and DBA verification script (`verify_dba.sql`)
- `unicare-logo.png`, `unicare-mascot.png`, `unicare-sidebar.png` — Static UI brand assets (keep in the same directory as the HTML file)
- `GLOSSARY.md` & `docs/` — Developer and user-facing UI/feature reference documentation
- `unicare-v2-complete-updated-v14.html` — Preserved v14 baseline copy

---

## Quick Start (Local Execution)

1. **Prerequisites:** [Node.js](https://nodejs.org/) v18+ (for `serve.mjs`) or any static HTTP server.
2. **Clone the repository and enter the project folder:**
   ```bash
   git clone https://github.com/olivernavaldev-alt/unicare-hospital-frontend.git
   cd unicare-hospital-frontend
   ```
3. **Start the local server:**
   ```bash
   node serve.mjs
   ```
   Open **`http://127.0.0.1:3000/`** in your browser (override the port with `PORT=8080 node serve.mjs` if needed).
   - *Alternative static servers:* `python -m http.server 8000` (then open `/unicare-v2-complete-updated-v15.html`) or VS Code Live Server.
4. **Testing safely without modifying the live database:**
   - Temporarily set `url: ''` and `publishableKey: ''` inside `supabase-config.js` (without committing those temporary blanks) to run all admissions, dispensing, triage, billing, and receipt flows purely in browser memory via **Local Preview Mode**.

---

## Accessibility & Responsive Behavior

- Accessible keyboard navigation (`Skip to main content`, `:focus-visible` outlines, arrow-key roving focus across `role="tablist"` filters, `Escape` closing drawers/modals, `inert` background locking behind mobile navigation drawer and unauthenticated live login).
- Custom inline `novalidate` validation with live `aria-invalid`, `aria-describedby`, and `aria-live` status announcements.
- Adapts cleanly across widescreen desktop (`1440px`), projector (`1280px`), tablet drawer (`768px`), and mobile phone (`390px`) layouts without horizontal page overflow.
