# UNICARE — Recto Medical Hospital Operations Management System

An integrated hospital operations single-page web application (SPA) built for **Recto Medical** as a **COMP 016 — Web Development** final project. UNICARE unifies inpatient bed isolation control, central pharmacy inventory & dispensing, outpatient triage queuing, unified billing & promissory settlement workflows, and real-time operational analytics into one responsive, role-gated console.

**Live Production Deployment (Vercel):**  
[`https://unicare-hospital-frontend.vercel.app/`](https://unicare-hospital-frontend.vercel.app/)  
*(Deployed via GitHub repository integration from `olivernavaldev-alt/unicare-hospital-frontend`, `main` branch, configured with `vercel.json`.)*

---

## Project Objectives

- Unify five core hospital workflows (**Operations Dashboard**, **Inpatient Wards (IPD)**, **Central Pharmacy**, **Outpatient Triage (OPD)**, and **Billing & Discharge**) inside a zero-build single-page web application.
- Prevent cross-contamination and bed double-booking in inpatient admissions through cascading transmission-status and wing isolation rules.
- Enforce medication safety by flagging low-stock and near-expiry inventory and hard-blocking items expired or within 30 days of expiry from dispensing.
- Align inpatient deferred-payment settlement with **Republic Act No. 9439** by restricting Promissory Note discharge strictly to Inpatient (IPD) accounts while requiring full settlement for Outpatient and Walk-In OTC visits.
- Deliver accessible **WCAG 2.2 Level AA** UI engineering across desktop, tablet, and mobile viewports with deterministic offline preview support alongside live Supabase PostgreSQL synchronization.

---

## Core Modules & Operational Features

1. **Role Access, Session Gate & Audio Feedback** (`#login-screen`, `#sidebar`, header controls)
   - Non-dismissible native `<dialog>` Sign-In portal (`closedby="none"`) across 4 hospital staff roles, irreversible **Log Out** session termination (`handleStaffLogout`) with loading transition overlay, Supabase token & local storage sweep, and browser history `popstate` guard.
   - Optional Web Audio API tactile UI sound feedback (hover/click/typing/scroll ticks) controlled by a compact header sound toggle button (starts ON by default).

2. **Operations Dashboard** (`#view-dashboard`)
   - **Quick Operations Shortcuts & Live System Clock:** One-click module navigation and real-time Philippine locale clock/date display.
   - **Hospital KPIs:** Active Inpatients count, Ward Bed Occupancy percentage, Low Stock Alert count, and Unbilled Hospital Ledger total.
   - **Patient Appointment Board & Doctor Availability:** Live specialist queues (`3 patients/slot` hourly limit) and next open time slot indicators.
   - **Hospital Earnings & Revenue Analytics:** Collected Earnings (Paid), Promissory Receivables (Unpaid), Pending Unbilled Ledger, service-stream progress bars (`IPD`, `OPD`, `Walk-In OTC`), and SVG gross revenue sparkline.
   - **Ward Occupancy Chart & Pharmacy Alert Queue:** Visual + semantic accessible occupancy breakdown across all 25 beds (4 wings) and expiring/low-stock alerts.

3. **Inpatient Wards (IPD) — Isolation & Bed Control** (`#view-inpatient`)
   - Filterable 10-room / 25-bed ward grid across Contagious Isolation and Non-Contagious wings with compact SVG bed-icon slot indicators (`[Bed Icon] A1-2`).
   - **Cascading Isolation & Disease Locks:** Selecting `Contagious` vs. `Non-Contagious` filters allowed illness classifications, disables incompatible or occupied beds, and auto-suggests the appropriate attending specialist.

4. **Central Pharmacy Supply Chain** (`#view-pharmacy`)
   - Searchable essential hospital formulary with filter tabs (`All`, `Low Stock`, `Near Expiry <60 Days`), CSV batch import/sample template download, **Add & Edit Drug** modal (`Edit` + `Dispense` actions aligned cleanly), and quarantine disposal confirmation for expired stock.
   - **30-Day Safety Block:** Medications expired or within 30 days of expiry are blocked from dispensing.
   - **Multi-Item Prescription Dispenser:** Stage multiple medications into a live prescription basket and route charges directly to an admitted inpatient, queued outpatient, or walk-in OTC billing ticket.

5. **Outpatient Triage (OPD) & Consultations** (`#view-triage`)
   - Consultation booking form with specialist fees, live per-hour slot capacity hints (`x/3 booked`), automatic disabling of full `3/3` time slots, and automatic Outpatient billing ledger creation.

6. **Unified Billing & Discharge Workstation** (`#view-billing`)
   - Queue tabs (`All Active Bills`, `Inpatients (IPD)`, `Outpatients & OTC`, `Promissory Notes (Unpaid)`, `Settlement History`).
   - Editable inpatient stay duration (`1–365 days`), itemized pharmacy breakdown, live validated PhilHealth/Senior discount cap, and additional surcharge calculation.
   - **RA 9439 Promissory Policy Control:** `Settle via Promissory Note` is enabled strictly for Inpatient (IPD) accounts and automatically disabled for Outpatient and Walk-In OTC selections with an explanatory policy notice.
   - Confirmation summary dialog (`#confirm-modal`) prior to Paid settlement, bed release, Promissory Note issuance, or Promissory balance settlement, followed by a printable **Official Settlement Receipt** modal with one-click OR number copy.
   - **Admin-Gated Settlement History:** Locked behind Administrator verification (`#admin-unlock-modal`) for non-Admin billing officers, with explicit session lock/override controls.

---

## Staff Roles & Module Access (RBAC)

| Role | Permitted Modules |
| :--- | :--- |
| **Hospital Administrator** | Operations Dashboard, Inpatient Wards (IPD), Central Pharmacy, Outpatient Triage (OPD), Billing & Discharge (Settlement History unlocked) |
| **Front Desk & Admissions Staff** | Inpatient Wards (IPD), Outpatient Triage (OPD) |
| **Hospital Pharmacist** | Central Pharmacy |
| **Billing & Discharge Officer** | Billing & Discharge (Settlement History requires Administrator authorization) |

---

## Architecture & Tech Stack

- **Frontend (`unicare-v2-complete-updated-v15.html`, `css/`, `js/`):** Zero-build semantic HTML5 (`<header>`, `<nav>`, `<main>`, `<section>`, `<aside>`, `<dialog>`), modular CSS (`css/tailwind.css` precompiled utilities + `css/styles.css` with `@container` queries, WCAG 2.2 AA contrast tokens, `44px` touch targets, responsive card-mode tables), and modular vanilla JS (`js/data-models.js`, `js/app-core.js`, `js/modules/*.js`, `js/main.js`).
- **Database & Auth (`supabase-config.js`, `supabase-api.js`, `supabase/`):** Zero-build `@supabase/supabase-js` v2.49.4 ESM client connecting to Supabase PostgreSQL RPC endpoints, Row-Level Security / staff role verification, and optional Realtime updates.
- **Production Hosting (`vercel.json`, `.vercelignore`):** Deployed statically on Vercel at `https://unicare-hospital-frontend.vercel.app/` with root rewrite (`/ -> /unicare-v2-complete-updated-v15.html`) and `Cache-Control: no-cache, must-revalidate` rules on HTML, CSS, and JS files.
- **Local Static Server (`serve.mjs`):** Zero-dependency Node.js HTTP server serving `unicare-v2-complete-updated-v15.html` at `/` with path-traversal protection and proper MIME types.
- **Deterministic Local Preview Mode:** Setting `forceLocalPreview: true` (or clearing `url`/`publishableKey`) in `supabase-config.js` switches the application to in-memory realistic demo data for offline demonstrations without modifying live Supabase records.

---

## Project Structure

- `unicare-v2-complete-updated-v15.html` — Semantic HTML5 application shell and view templates
- `css/` — Modular stylesheets (`tailwind.css` utility layer, `styles.css` custom design tokens & component styles)
- `js/` — Modular application scripts (`data-models.js`, `app-core.js`, `main.js`, and `modules/` for `inpatient.js`, `pharmacy.js`, `triage.js`, `billing.js`, `dashboard.js`)
- `assets/` — Brand imagery and page favicon (`unicare-logo.png`, `unicare-mascot.png`, `unicare-sidebar.png`)
- `serve.mjs` — Local Node.js HTTP development server (defaults to `unicare-v2-complete-updated-v15.html`)
- `vercel.json` & `.vercelignore` — Vercel rewrite/cache configuration and static deployment exclusions
- `supabase-config.js` — Public Supabase URL, publishable key, and `forceLocalPreview` mode toggle
- `supabase-api.js` — Client adapter for Supabase Auth, hardened `signOut()`, RPC mutations, and Realtime subscriptions
- `supabase/` — SQL setup, migrations (`migrations/`), full schema (`full_setup.sql`), and DBA verification script (`verify_dba.sql`)
- `GLOSSARY.md` & `docs/` — Developer, submission, and UI/feature documentation

---

## Quick Start (Local Execution)

1. **Prerequisites:** [Node.js](https://nodejs.org/) v18+ (for `serve.mjs`) or any static HTTP server. Avoid opening the HTML directly over `file://` so relative assets and ES module loading behave properly.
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
4. **Testing safely offline without modifying the live Supabase database:**
   - Temporarily set `forceLocalPreview: true` inside `supabase-config.js` (without committing that temporary toggle) to run all admissions, dispensing, triage, billing, and receipt flows purely in browser memory via **Local Preview Mode**.

---

## Accessibility & Responsive Behavior

- Accessible keyboard navigation (`Skip to main content`, `:focus-visible` outlines, arrow-key roving focus across `role="tablist"` filters, `Escape` closing drawers and non-login modals, `inert` background locking behind mobile navigation drawer and unauthenticated login).
- Custom inline `novalidate` validation with `:user-invalid` hygiene, live `aria-invalid`, `aria-describedby`, and `aria-live` status announcements.
- Adapts cleanly across widescreen desktop (`1440px`), projector (`1280px`), tablet drawer (`768px`), and mobile phone (`390px`) layouts without horizontal page overflow.
