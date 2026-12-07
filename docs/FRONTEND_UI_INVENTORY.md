# UNICARE (Recto Medical) — Frontend Sectioning, Element Inventory & Test Oracle

> **Target Application:** [`unicare-v2-complete-updated-v15.html`](../unicare-v2-complete-updated-v15.html) (6,124 lines)  
> **Companion Scripts:** [`supabase-config.js`](../supabase-config.js) · [`supabase-api.js`](../supabase-api.js) · [`serve.mjs`](../serve.mjs)  
> **Purpose:** Complete pre-test reference documenting every layout region, view, modal, named element/DOM ID, expected interactive behavior, validation rule, RBAC boundary, and COMP 016 Web Development rubric alignment before running Phase 2 automated testing and UI/UX critique.

---

## 1. Application Architecture & Operating Modes

### 1.1 Single-File Structure (`unicare-v2-complete-updated-v15.html`)
| Line Range | Block / ID | Purpose |
| :--- | :--- | :--- |
| `L1–L11` | `<head>` | Metadata (`viewport`, `theme-color: #0C3B2B`, `text-scale`), page `<title>`, and Google Fonts (`IBM Plex Mono`). |
| `L12` | `<style id="tw-compiled">` | Inline precompiled Tailwind CSS v3.4.19 utility classes (no Tailwind CLI build step). |
| `L13–L490` | `<style>` | `:root` emerald clinical theme tokens, WCAG AA contrast overrides, `.visually-hidden` / `.skip-link`, `:focus-visible`, `.uc-scroll`, forms/`:user-invalid` validation, `.btn`/`.chip`, `.uc-tablist`, native `<dialog>` top-layer transitions, `#receipt-modal`, `.copy-button`, `@container` responsive tables, mobile sidebar drawer (`<1024px`), `@media (pointer: coarse)`, `@media (prefers-reduced-motion)`, `@media (forced-colors)`, and `@media print`. |
| `L492–L971` | `<style id="figma-sync">` | Sidebar brand/hero layout, topbar, dashboard mascot/top-row/clock, header popovers (`popover` + CSS Anchor Positioning), toast banner (`@starting-style`), KPI/revenue analytics/occupancy chart/doctor card styles, `#view-inpatient` ward cards, supplementary utility rules missing from `#tw-compiled`, billing history lock/cards, CSV guide bar, `#confirm-modal`, and container-aware form sub-grids. |
| `L973–L1845` | `<body>` | Skip link, live regions, `#login-screen`, `#sidebar-scrim`, `<aside id="sidebar">`, `<div id="main-shell">` (`<header>`, `#toast-region`, `#dash-mascot-slot`, `<main id="main-scroll">` with 5 `<section>` views), plus 4 operational `<dialog>` modals. |
| `L1846–L1847` | External scripts | Loads `supabase-config.js` (`window.UNICARE_SUPABASE_CONFIG`) and `supabase-api.js` (`window.UnicareBackend`). |
| `L1848–L6087` | Inline `<script>` | Sections 1–8: seed data models, UI/platform bridges, navigation/auth, IPD, Pharmacy, OPD Triage, Billing/Receipts/History, Dashboard/Revenue Analytics, and `DOMContentLoaded` bootstrap. |
| `L6089–L6122` | `<script id="figma-sync-ui">` | Loads `UI_ASSETS` (`unicare-logo.png`, `unicare-mascot.png`, `unicare-sidebar.png`) and attaches a `MutationObserver` on `#dash-occupancy` to scale bar percentages to pixel heights. |

### 1.2 Operating Modes
- **Live Supabase Mode (`isSupabaseLive() === true`):** Active when `window.UNICARE_SUPABASE_CONFIG.url` starts with `http` and `publishableKey` length > 10. On load, attempts `restoreSession()`; if none exists, clears `#login-password` and opens `#login-screen`. Subscribes to Supabase Realtime for live state refreshes via `refreshFromSupabase()`.
- **Local Preview Mode (`isSupabaseLive() === false`):** Fallback when Supabase keys are blank. Runs against seeded in-memory arrays (`rooms`: 10 rooms / 25 beds; `medications`: 30 drugs; `ledgers`: 35 records; `appointments`: 14 queued outpatients) and appends startup alerts to `notificationFeed`. Used during Phase 2 automated write-flow tests (via in-memory Playwright interception) so the live Supabase database is never mutated.

### 1.3 Staff Roles & RBAC Route Matrix (`ROLE_META`, `L2629–L2634` & `roleRoutes`, `L3660–L3665`)
| Role | Default Landing View | Allowed Sidebar Modules | Settlement History Access |
| :--- | :--- | :--- | :--- |
| **Hospital Administrator** | `dashboard` | `dashboard`, `inpatient`, `pharmacy`, `triage`, `billing` | Unlocked by default (`currentRole === 'Hospital Administrator'`). |
| **Front Desk & Admissions Staff** | `inpatient` | `inpatient`, `triage` | N/A (`billing` restricted). |
| **Hospital Pharmacist** | `pharmacy` | `pharmacy` | N/A (`billing` restricted). |
| **Billing & Discharge Officer** | `billing` | `billing` | Locked behind `#history-lock-card`; requires Admin credentials in `#admin-unlock-modal` (30-min PostgreSQL override in Live mode; `sessionHistoryOverride` in Preview mode). |

---

## 2. Global Application Shell & Accessibility Infrastructure (`L973–L1144`)

### 2.1 Skip Link & Screen-Reader Live Regions (`L975–L982`)
| Element / Purpose | DOM ID / Selector | Tag & Attributes | Expected Behavior |
| :--- | :--- | :--- | :--- |
| Skip Navigation Link | `#skip-to-main` | `<a href="#main-scroll" class="skip-link visually-hidden">` | Hidden until focused (`:focus-within`). On click (`L5926–L5935`), prevents default anchor jump and focuses `#view-${activeViewId}-heading` (falling back to `#main-scroll`). |
| Form Error Announcer | `#form-error-announcer` | `<div aria-live="polite" class="visually-hidden">` | Debounced (500ms) live announcement of field label + validation message when an invalid control loses focus (`announceFieldError()`). |
| Live Region Context Label | `#sr-announcer-context` | `<p class="visually-hidden">` | Static context string (`"Hospital status announcements"`). |
| Status Fallback Region | `#sr-status-fallback` | `<div aria-live="polite" aria-atomic="true">` | Receives non-error status text when `document.ariaNotify` is unavailable (`announceStatusMessage()`). |
| Alert Fallback Region | `#sr-alert-fallback` | `<div aria-live="assertive" aria-atomic="true">` | Receives high-priority error alerts when `document.ariaNotify` is unavailable. |

### 2.2 Side Navigation Bar & Mobile Drawer (`L1036–L1066`)
| Element / Purpose | DOM ID / Selector | Tag & Attributes | Expected Behavior |
| :--- | :--- | :--- | :--- |
| Mobile Drawer Scrim | `#sidebar-scrim` | `<div class="hidden fixed inset-0 bg-black/40 z-50 lg:hidden">` | Shown below `1024px` when drawer is open; clicking calls `toggleSidebar(false)`. |
| Primary Sidebar | `#sidebar` | `<aside aria-label="Primary navigation">` | Fixed left emerald rail on desktop (`>=1024px`). Below `1024px` (`mobileNavMQ`), switches to off-canvas slide-in drawer (`role="dialog"`, `aria-modal="true"` when open, `inert` when closed while `#main-shell` toggles `inert` inversely). |
| Mobile Close Button | `#sidebar-close-btn` | `<button type="button">` | Visible only `<1024px`; calls `toggleSidebar(false)` and restores focus to `#sidebar-toggle-btn`. |
| Brand Logo Slot | `#brand-logo-slot` / `#brand-logo-img` | `<div>` + `<img>` | Displays `unicare-logo.png` (`UI_ASSETS.logo`) via `.has-img`, or falls back to `.ds-logo-fallback` (SVG plus + `UNICARE / RECTO MEDICAL`). |
| Module Navigation List | `<nav aria-label="Hospital modules">` | `<ul role="list">` + 5 `<button class="nav-btn">` | Buttons: `#nav-dashboard` (*Operations Dashboard*), `#nav-inpatient` (*Inpatient Wards (IPD)*), `#nav-pharmacy` (*Central Pharmacy*), `#nav-triage` (*Outpatient Triage (OPD)*), `#nav-billing` (*Billing & Discharge*). `applyRoleNav()` hides unauthorized buttons and parent `<li>`s; `switchView()` adds `.nav-active` + `aria-current="page"`. |
| Sidebar Hero Artwork | `#sidebar-hero` | `<div aria-hidden="true">` | Displays `unicare-sidebar.png` at `47%` opacity (`aspect-ratio: 256/538`) above the gradient footer, or `.ds-slot-label` placeholder if unset. |
| Role Switch / Logout CTA | `.ds-hero-foot > button` | `<button type="button" onclick="openLoginScreen()">` | Opens `#login-screen` dialog to switch roles or re-authenticate. |

### 2.3 Top Header Bar, Popovers, Toast & Mascot (`L1069–L1144`)
| Element / Purpose | DOM ID / Selector | Tag & Attributes | Expected Behavior |
| :--- | :--- | :--- | :--- |
| Mobile Menu Trigger | `#sidebar-toggle-btn` | `<button aria-expanded="false" aria-controls="sidebar">` | Visible `<1024px`; calls `toggleSidebar()`, focuses `#sidebar-close-btn`, closes open header popovers. |
| Dynamic Greeting Heading | `#header-greeting` | `<h1 class="ds-title truncate">` | Updated by `setGreeting()` to `"Good morning/afternoon/evening, <ROLE_META.short>"`. |
| Role Subtitle | `#header-sub` | `<p id="header-sub">` | Shows `ROLE_META[currentRole].sub` summary for the signed-in role. |
| Session Role Readout | `#session-role-label` | `<strong id="session-role-label">` | Displays active role string (hidden on `<640px`). |
| Notification Bell & Popover | `#notif-menu-wrap`, `#notif-bell-btn`, `#bell-dot`, `#notif-popover` | `<button popovertarget="notif-popover">` + `<div popover="auto">` | `#bell-dot` displays when `unreadCount > 0` or `getPharmacyAlerts().length > 0`. Popover uses CSS Anchor Positioning (`position-area: block-end span-inline-start`) with JS fallback (`positionPopoverFallback()`). Contains `#notif-unread-pill`, *Mark all read* (`markAllNotificationsRead()`), tablist (`#notif-filter-all`, `#notif-filter-unread`), and `<ul id="notif-feed-list">` (up to 40 items, clickable to mark individual items read). |
| Session Avatar & Profile Popover | `#avatar-menu-wrap`, `#session-avatar`, `#avatar-popover` | `<button popovertarget="avatar-popover">` + `<div popover="auto">` | Shows 2-letter role initials (`HA`, `FD`, `HP`, `BD`). Popover shows `#avatar-pop-badge`, `#avatar-pop-role`, `#avatar-pop-username`, `#avatar-pop-desc`, `#avatar-pop-modules` (chip badges for permitted views), and *Switch Role / Logout* CTA. |
| Toast Notification Region | `#toast-region`, `#alert-banner`, `#alert-icon-wrap`, `#alert-message`, `#alert-close-btn` | `<div role="region">` + `<div id="alert-banner" popover="manual">` | Displays top-layer status/error toasts (`4.5s` info, `6s` error). Auto-dismiss pauses on hover/focus inside toast (`mouseenter`/`focusin`). Suppressed visually while any non-closing `<dialog:modal>` is open (still logged to `#notif-feed-list` and announced to screen readers). |
| Floating Mascot | `#dash-mascot-slot`, `#dash-mascot-img` | `<div class="ds-mascot" aria-hidden="true">` | Loads `unicare-mascot.png`. Dynamically anchored above `#kpi-unbilled-card` by `positionDashboardMascot()` **only** when `#view-dashboard` is active, viewport width `>= 1280px`, zoom `<= 115%`, KPI row is 4-column, and mascot does not overlap `#dash-live-clock-card` (auto-trims bottom transparent pixels via canvas). |
| Main Scroll Container | `#main-scroll` | `<main class="flex-1 ... overflow-y-auto uc-scroll">` | `container: main-area / inline-size` drives container queries across all 5 views; scroll top resets to `0` on `switchView()`. |

---

## 3. View 1: Operations Dashboard (`#view-dashboard`, `L1148–L1289`)

> **Access:** `Hospital Administrator` only. Unauthorized navigation via JS returns an access-restricted toast.

| Subsection | Element Name & DOM ID | Purpose & Expected Behavior |
| :--- | :--- | :--- |
| **View Heading** | `#view-dashboard-heading` | `<h2>` (`tabindex="-1"`). Programmatically focused after view transitions (`switchView()`). |
| **Top Row — Quick Shortcuts** | `.ds-top-row > .ds-quick` | Contains 4 shortcut buttons (`Admit Inpatient (IPD)`, `Dispense Medicine`, `Book Outpatient (OPD)`, `Billing & Discharge`), each calling `switchView(...)`. |
| **Top Row — Live Clock** | `#dash-live-clock-card`, `<time id="dash-live-time">`, `#dash-live-date` | Updates every 1,000ms (`updateLiveClock()`), setting 12-hour `HH:MM:SS AM/PM` time, ISO `datetime` attribute, and `"Weekday, Mon D, YYYY"` date. CSS reserves right padding `>=1280px` to clear `#dash-mascot-slot`. |
| **KPI Grid (4 Cards)** | `#dash-kpi-grid` | 1 col (`<640px`) → 2 cols (`>=640px`) → 4 cols (`>=1280px`). |
| ↳ KPI 1: Active Inpatients | `#metric-patients`, `#metric-patients-sub` | Count of `ledgers` with `status === 'Active'` and `visitType === 'Inpatient'`; subtext shows `"{free} of {total} beds free"`. |
| ↳ KPI 2: Ward Bed Occupancy | `#metric-occupancy`, `#metric-occupancy-sub` | Rounded `%` of occupied beds across `rooms`; subtext shows `"{occ}/{total} beds across {rooms.length} rooms"`. |
| ↳ KPI 3: Low Stock Alert | `#metric-lowstock`, `#metric-lowstock-sub` | Amber icon/text; count of non-disposed meds where `stock < lowLimit`; subtext `"Restock needed"` or `"All stocked"`. |
| ↳ KPI 4: Unbilled Ledger | `#kpi-unbilled-card`, `#metric-unbilled`, `#metric-unbilled-sub` | Sum of `getLedgerAmount(l)` across all `Active` ledgers (`₱` formatted); subtext `"{inpatient} inpatient + {outAndOtc} outpatient/OTC"`. Serves as positioning anchor for `#dash-mascot-slot`. |
| **Patient Appointment Board** | `#dash-board` + *Open Outpatient Triage (OPD) →* button | 4 specialist columns (`DOCTORS`). Combines active outpatients (sorted by `SLOTS` order) + active inpatients assigned to each doctor (`item.isInpatient` toggles `.board-badge-in` vs `.board-badge-out`). Renders up to 3 rows per doctor + `+N more assigned` overflow text. Status badge/tone: green `No Bookings` (0), amber `Active` (`>=1`), red `Full` (`outpatients >= SLOTS.length * 3` = 21). |
| **Hospital Earnings & Revenue Analytics** | `#dash-revenue-card` + *Open Billing & Discharge →* button | Live financial rollup driven by `renderRevenueAnalytics()` (`L5675–L5781`). |
| ↳ Revenue KPI Tiles | `#rev-collected-total` / `-sub`, `#rev-pn-total` / `-sub`, `#rev-pending-total` / `-sub` | Three tiles (3 cols at `main-area >= 620px`): (1) **Collected Earnings (Paid)** — sum of `Paid` `settledTotal`, (2) **Promissory Receivables (Unpaid)** — sum of `Promissory Note` `settledTotal`, (3) **Pending Unbilled Ledger** — sum of `Active` `getLedgerAmount(l)`. |
| ↳ Service Stream Breakdown | `#rev-prog-inpatient`, `#rev-prog-outpatient`, `#rev-prog-otc` + `*-meta` spans | Three native `<progress max="100">` meters tracking Inpatient, Outpatient, and Walk-In OTC shares of `grossTotal` (`₱X (Y%)`). |
| ↳ Gross Revenue Trajectory | `#rev-gross-total`, `#dash-revenue-sparkline`, `#rev-spark-start`, `#rev-spark-end` | Inline `<svg class="rev-spark-svg">` cumulative area/line chart ordered chronologically across all ledgers (`createdAt`, `id`), paired with total gross badge and ledger count summary. |
| **Ward & Isolation Occupancy** | `.occ-chart-wrap`, `#dash-occupancy-heading`, `#dash-occupancy`, `#dash-occupancy-table` / `-body` | Visual CSS bar chart grouping rooms into the 4 ward types (`Isolation ICU`, `Infectious Isolation`, `General Medical`, `Pediatrics & Maternity`). `#figma-sync-ui` rescales outer bar `%` heights to `(p * 0.92 + 8)px` via `MutationObserver`. Paired with a `.visually-hidden` semantic `<table>` (`#dash-occupancy-table`) exposing exact occupied/total/% counts to assistive tech. |
| **Pharmacy Alerts Queue** | `#dash-alert-count`, `#dash-alerts`, *View All →* button | Displays up to 5 alerts sorted by soonest expiry (`stock < lowLimit` or `daysLeft <= 60`). Red dot (`bg-red-500`) for `daysLeft <= 30` (`Blocked · Xd left`), amber dot (`bg-amber-400`) for `Expires in Xd` or `Stock X / min Y`. |
| **Doctor Availability** | `#dash-doctors` | 4 specialist cards with inline SVG doctor portraits (`PHOTO_URLS.people`), status chip (`Available` green / `Queue Active (N)` amber / `Fully Booked` red), and next open slot (`Next: 09:00 AM` or `—`). |

---

## 4. View 2: Inpatient Wards (IPD) (`#view-inpatient`, `L1294–L1365`)

> **Access:** `Hospital Administrator`, `Front Desk & Admissions Staff`.

| Subsection | Element Name & DOM ID | Purpose & Expected Behavior |
| :--- | :--- | :--- |
| **Header & Wing Filter Tablist** | `#view-inpatient-heading`, `#room-tab-all`, `#room-tab-Contagious`, `#room-tab-Non-Contagious` | `setRoomFilter()` updates `roomActiveFilter`, toggles active/selected tab state via `syncTablistSelection()`, and re-renders `#bed-grid`. `#room-tab-all` dynamically displays `All (${rooms.length} Rooms)`. |
| **Multi-Bed Ward Grid Map** | `#bed-grid` + `.wi-legend-red` / `.wi-legend-green` | Container-responsive grid (`auto-fill minmax(min(100%, 14.25rem), 1fr)`; fixed 5 columns at `main-area >= 1120px`). Renders `<article class="wi-room">` cards with room title (`occ/total`), room type, Contagious/Non-Contagious chip, allowed illnesses wing description, individual `.wi-bed-slot` rows (`OCC` red or `OPEN` green + patient name or `Available`), and Daily Rate (`₱1,200.00`–`₱3,800.00`). |
| **Admit New Inpatient Form** | `#admit-form` (`onsubmit="handleAdmitPatient(event)"`) | Two responsive field rows + submit button. |
| ↳ Patient Full Name | `#admit-name` (`#admit-name-error`) | Required text (`minlength="2"`, `maxlength="100"`, `pattern=".*\S.*"`). |
| ↳ Transmission Status | `#admit-contagious` (`#admit-contagious-error`) | Required select (`Non-Contagious` / `Contagious`). `onchange` triggers `syncAdmissionIllnessOptions()`. |
| ↳ Illness Classification | `#admit-illness` (`#admit-illness-error`) | Populated dynamically from `ILLNESS_BY_CONTAGIOUS[contagious]`. `onchange` calls `updateAdmitBedDropdown(true)` and auto-selects recommended doctor via `getSuggestedSpecialist()`. |
| ↳ Compatible Available Bed | `#admit-bed-select` (`#admit-bed-error`) | Lists all 25 beds, disabling mismatched isolation wings (`[LOCKED - ... ONLY]`), mismatched illness wings (`[LOCKED - ... WING]`), and occupied beds (`[OCCUPIED by ...]`). Falls back to empty-value option if no bed is compatible. |
| ↳ Attending Specialist | `#admit-doctor-select` (`#admit-doctor-error`) | Required select populated by `renderDoctorSelects()` from `DOCTORS`. |
| ↳ Submit CTA | `.wi-submit` (*Admit Patient*) | Runs `validateFormControls()` + hard-lock isolation/wing/occupancy checks. In Preview mode: calls `occupyBed()`, pushes a new `Active` `Inpatient` ledger (`days: 1`), resets form, re-syncs all views, and shows verification toast. |

---

## 5. View 3: Central Pharmacy (`#view-pharmacy`, `L1370–L1468`)

> **Access:** `Hospital Administrator`, `Hospital Pharmacist`.

| Subsection | Element Name & DOM ID | Purpose & Expected Behavior |
| :--- | :--- | :--- |
| **Header & Supply Actions** | `#view-pharmacy-heading`, `#open-add-drug-btn`, `#import-sheet-input` | *Import Sheet (.csv)* triggers hidden `#import-sheet-input` (`accept=".csv,text/csv"`), parsed by `importPharmacyCsvText()` (expects 7 columns `id, batch, name, form, price, stock, expiry`; upserts existing IDs or appends new rows, skips invalid rows with count). *Add New Drug* uses Invoker Command (`command="show-modal" commandfor="add-drug-modal"`). |
| **Inventory Filter & Search** | `<search>`, `#filter-tab-all`, `#filter-tab-low`, `#filter-tab-expiry`, `#pharmacy-search` | Filter tabs slice active (non-disposed) meds by All (`All (N)`), Low Stock (`stock < lowLimit`), or Near Expiry / Blocked (`daysLeft <= 60`). `#pharmacy-search` filters in real time on `id`, `name`, or `form`. |
| **CSV Template Guide Bar** | `.csv-guide-bar`, `.csv-sample-btn` | Shows required CSV column order and triggers `downloadSamplePharmacyCsv()` (`unicare-pharmacy-sample.csv` blob download with 3 sample rows). |
| **Inventory Data Table** | `.table-wrapper`, `#pharmacy-table-caption`, `#pharmacy-table-body`, `#pharmacy-result-count` | Sticky-header scrollable table (`container: data-table / inline-size`). Below `560px` container width, transforms rows into stacked mobile cards with `::before` labels (`--label-1`, `--label-3..6`). Columns: *Generic Name & Form*, *ID / Batch*, *Stock* (amber if low), *Price (PHP)*, *Expiry*, *Status*. Status rules: `<=0d` → `Expired / Blocked` + **Dispose** button; `1..30d` → `Expiring (Xd) · Blocked` + **Dispose** button; `31..60d` → `Near Expiry (Xd)`; `<lowLimit` → `Low Stock`; else `In Stock`. Clicking **Dispose** invokes `disposeExpiredMedication()` → `#confirm-modal`. |
| **Prescription Dispenser — Recipient** | `#dispense-patient`, `#walkin-name-wrap`, `#dispense-walkin-name` | Dropdown groups: *Walk-In / OTC Buyer*, *Admitted Inpatients*, *Queued Outpatients (Triage)*. `toggleWalkinNameField()` hides `#walkin-name-wrap` unless `walkin` is selected. |
| **Prescription Dispenser — Stage Form** | `#dispense-stage-form`, `#dispense-item`, `#dispense-qty`, `#dispense-qty-hint` | `#dispense-item` disables items with `daysLeft <= 30` (`[BLOCKED - EXPIRING]`). `#dispense-qty` enforces integer `min=1`, dynamic `max` = `stock - qtyAlreadyInBasket` (`syncDispenseQtyConstraints()`), and IME-safe `Enter` key submission (`!e.isComposing && e.keyCode !== 229`). |
| **Prescription Basket & Finalize** | `#basket-table-body`, `#basket-empty-error`, `#basket-total`, *Confirm & Send to Billing* | Lists staged items with `removeBasketItem(idx)` delete button (`×`) and live peso total (`#basket-total`). Empty basket displays `#basket-empty-error`. *Confirm & Send to Billing* (`finalizePrescriptionDispense()`) re-validates expiry/stock atomically, deducts inventory stock, and either creates a new `Active` `Walk-In OTC` ledger (`OTC-1003+`) or appends `pharmacyItems` to the chosen Inpatient/Outpatient ledger. |

---

## 6. View 4: Outpatient Triage (OPD) (`#view-triage`, `L1473–L1515`)

> **Access:** `Hospital Administrator`, `Front Desk & Admissions Staff`.

| Subsection | Element Name & DOM ID | Purpose & Expected Behavior |
| :--- | :--- | :--- |
| **View Heading** | `#view-triage-heading` | `<h2>` (`tabindex="-1"`). |
| **Book Consultation Card** | `#appointment-form` (`onsubmit="handleBookAppointment(event)"`) | 2-column responsive layout (`md:grid-cols-2`) paired with the Queue Log. |
| ↳ Outpatient Full Name | `#app-patient-name` (`#app-patient-error`) | Required text (`minlength="2"`, `maxlength="100"`, `pattern=".*\S.*"`). |
| ↳ Doctor & Specialty | `#app-doctor` (`#app-doctor-error`) | Lists 4 doctors with consultation fee (`₱500.00`–`₱750.00`). `onchange` refreshes slot availability labels (`syncTriageSlotHints()`). |
| ↳ Time Slot | `#app-timeslot` (`#app-timeslot-error`) | 7 hourly slots (`09:00 AM`–`04:00 PM`, excluding noon). Option text appends `(X/3 booked)` or `(FULL 3/3)`. Submitting a slot with `>= 3` active patients triggers `setCustomValidity()` + inline/toast error. Valid submit queues the appointment and automatically opens an `Active` `Outpatient` ledger with the doctor's fee. |
| **Booked Consultation Queue Log** | `#appointments-list` | Displays all non-settled appointments (`getActiveAppointments()`) with initial avatar, patient name, doctor + `Ledger Active` label, time chip, and `Queue pos/3`. |

---

## 7. View 5: Unified Billing & Discharge (`#view-billing`, `L1520–L1642`)

> **Access:** `Hospital Administrator`, `Billing & Discharge Officer`.

| Subsection | Element Name & DOM ID | Purpose & Expected Behavior |
| :--- | :--- | :--- |
| **Header & Queue Tabs** | `#view-billing-heading`, `#bill-tab-all`, `#bill-tab-Inpatient`, `#bill-tab-OutpatientOTC`, `#bill-tab-Promissory`, `#bill-pn-count`, `#bill-tab-History` | 5-tab bar (`setBillingFilter()`). First 4 tabs show `#billing-workstation-panel` filtered by queue (`Active` bills or unpaid `Promissory Note`s; `#bill-pn-count` shows live unpaid PN badge). Selecting `#bill-tab-History` hides the workstation and shows `#billing-history-panel`. |
| **Workstation — Account Selector** | `#billing-workstation-panel`, `#billing-patient-select`, `#billing-account-meta` (`#bill-meta-type`, `#bill-meta-origin`, `#bill-meta-clinical`) | Lists accounts matching active tab filter. Changing selection (`loadPatientBillDetails()`) updates Account Type chip (red/green Inpatient, teal Outpatient, amber OTC or Promissory), Assignment/Origin, and Clinical/Issued note. |
| **Workstation — Itemized Ledger Summary** | `#billing-summary-card` | Displays itemized charges, live stay-duration editing, discount/surcharge adjustments, and settlement actions. |
| ↳ Room & Stay Duration | `#bill-room-label`, `#bill-days-control`, `#bill-stay-days`, `#bill-room-cost` | `#bill-days-control` (`1..365` integer) is visible **only** for `Active` `Inpatient` accounts. `handleStayDaysChange()` updates room charge (`rate * days`), total balance, and dashboard metrics live (debounced 300ms sync in Live mode). |
| ↳ Doctor & Pharmacy Rows | `#bill-doctor-label`, `#bill-doctor-cost`, `#bill-pharmacy-itemized`, `#bill-pharmacy-cost` | Displays specialist fee (₱0 for OTC) and scrollable list of dispensed `pharmacyItems` + subtotal. |
| ↳ Discount & Surcharge | `.billing-adj-grid`, `#bill-discount` (`#bill-discount-error`), `#bill-surcharge` (`#bill-surcharge-error`) | 2-col grid at `main-area >= 460px`. Non-negative decimals; `recalculateTotalBill()` dynamically caps `#bill-discount.max` at `subtotal + surcharge` and sets custom validity error if exceeded. Both fields become `readOnly` when inspecting an unpaid Promissory Note. |
| ↳ Final Balance & Actions | `#bill-final-label`, `#bill-final-total`, `#btn-settle-paid`, `#btn-settle-pn`, `#btn-view-pn-receipt` | `#btn-settle-paid` label adapts to visit type or `"Record Full Payment (Settle Promissory)"`. On active accounts, `#btn-settle-pn` issues a Promissory Note and releases any IPD bed while retaining unpaid receivable status. On Promissory accounts, `#btn-settle-pn` is hidden and `#btn-view-pn-receipt` opens `#receipt-modal`. Settling any account calls `openReceiptModal()`. |
| **Settlement History — Lock Gate** | `#billing-history-panel`, `#history-lock-card`, `#open-admin-unlock-btn` | Shown to non-Admin roles when `sessionHistoryOverride === false`. CTA uses `command="show-modal" commandfor="admin-unlock-modal"`. |
| **Settlement History — Unlocked Panel** | `#history-unlocked-panel`, `#history-auth-badge`, `#history-relock-btn`, `#hist-tab-all`, `#hist-tab-Paid`, `#hist-tab-Promissory`, `.history-table`, `#settlement-history-body`, `#history-result-count` | Shown to Admins or overridden officers (`#history-relock-btn` visible only for overridden officers to call `lockSettlementHistory()`). Filters `Paid` and `Promissory Note` ledgers; switches to stacked card layout `<560px` container width. Each row offers **View / Print Receipt** (`viewSettlementReceipt()`) and, for unpaid Promissory rows, **Settle Balance** (`settlePromissoryLedger()`). |

---

## 8. Native `<dialog>` Modals (5 Total)

| Dialog ID & Lines | Trigger(s) & `closedby` | Fields / Controls & Expected Behavior |
| :--- | :--- | :--- |
| **`#login-screen`** (`L985–L1034`) | Auto-opens on load if Live Supabase has no active session; also opened by sidebar/popover *Switch Role / Logout* (`openLoginScreen()`). `closedby="closerequest"`. | `#login-logo-slot` / `#login-logo-img`, `#login-close-btn`, `#login-form`, `#login-username` (min 3, non-whitespace), `#login-role` (4 roles), `#login-password` (min 4) + `#toggle-login-password` (`aria-pressed`), `#login-auth-error`, `#login-submit-btn`. Clears `#login-auth-error` on input/change. On submit, authenticates (Supabase or Preview), updates avatar/header/nav, switches to `roleRoutes[role]`, and shows confirmation toast. |
| **`#add-drug-modal`** (`L1647–L1700`) | `#open-add-drug-btn` (`command="show-modal"`). `closedby="closerequest"`. | `#add-drug-form`: `#modal-drug-id` (live uniqueness check via `validateUniqueDrugId()`), `#modal-drug-batch`, `#modal-drug-name`, `#modal-drug-form`, `#modal-drug-price` (`min="0.01" step="0.01"`), `#modal-drug-stock` (`min="0" step="1"`), `#modal-drug-expiry` (`type="date"`), *Cancel* (`command="close"`), *Add Item*. Resets automatically on `close` event; restores disposed matching ID or adds active batch (`lowLimit: 15`). |
| **`#receipt-modal`** (`L1703–L1777`) | `processDischarge()`, `settlePromissoryLedger()`, `viewSettlementReceipt()`, `viewSelectedPromissoryReceipt()`. `closedby="any"` (with pointerdown/up outside-click fallback for browsers without native `closedBy`). | Monospace `IBM Plex Mono` receipt card (`container: receipt-box`): `#receipt-status-pill` (`DISCHARGED (PAID)` / `SETTLED (PAID)` / `PROMISSORY NOTE (UNPAID)`), `#receipt-or-no` + copy button (`command="--copy" commandfor="receipt-or-no"` + `.copy-tip` live bubble), `#receipt-patient`, `#receipt-ward`, `#receipt-cashier`, scrollable `#receipt-items`, `#receipt-subtotal`, `#receipt-discount`, `#receipt-surcharge`, `#receipt-payment-mode`, `#receipt-final-total`, *Print Official Receipt* (`window.print()`, isolated via `@media print`), and `#receipt-done-btn`. |
| **`#admin-unlock-modal`** (`L1780–L1820`) | `#open-admin-unlock-btn` (`command="show-modal"`). `closedby="closerequest"`. | `#admin-unlock-form`: `#admin-unlock-username` (Preview mode enforces `/^admin(\.[a-z0-9_-]+)?$\|^administrator$/i`), `#admin-unlock-password` + `#toggle-admin-unlock-password`, `#admin-unlock-error`, *Cancel*, `#admin-unlock-submit-btn`. Resets inputs and masks password on `close`. On success, sets `sessionHistoryOverride = true` (or grants 30-min PostgreSQL override in Live mode) and unlocks `#history-unlocked-panel`. |
| **`#confirm-modal`** (`L1823–L1844`) | `openConfirmModal(...)` (currently triggered by **Dispose** in `#view-pharmacy`). `closedby="closerequest"`. | `#confirm-modal-badge`, `#confirm-modal-title`, `#confirm-modal-subtitle`, `#confirm-modal-meta` (key/value metadata rows), `#confirm-modal-message`, *Cancel*, `#confirm-modal-ok-btn` (`executeConfirmModalAction()`). Clears `pendingConfirmAction` on `close`. |

---

## 9. COMP 016 Rubric Cross-Reference & Presentation Defense Reference

| Rubric Criterion (Weight) | Verified Strengths in `v15` | Pre-Identified Gaps / Phase 2–3 Watchlist |
| :--- | :--- | :--- |
| **1A. Interactivity & Dynamic Logic (10%)** | Full multi-module state orchestration across IPD, Pharmacy, OPD, Billing, and Dashboard; RBAC role switching; hard-lock validations (isolation wing, disease wing, 3-patient slot cap, `<30d` expiry block, discount cap); 5 interactive `<dialog>` modals; CSV import/sample export; live clock and cumulative SVG revenue sparkline. | Verify every form, modal, validation edge case, and error recovery path cleanly in Phase 2 (`webapp-testing`). |
| **1B. Responsive Design (10%)** | Flexbox + CSS Grid layouts; Container Queries (`main-area`, `data-table`, `receipt-box`, `occ-chart`); off-canvas mobile sidebar (`<1024px`) with `inert` background locking; responsive card-mode tables (`<560px`); coarse-pointer touch targets (`>=44px` / `48px` fields); fluid `clamp()` typography. | Test across `1440×900`, `1280×720`, `768×1024`, and `390×844` for horizontal overflow, clipping, mascot overlap, and modal scrolling. |
| **1C. Code Quality & Standards (10%)** | Semantic HTML5 (`<aside>`, `<nav>`, `<header>`, `<main>`, `<section>`, `<search>`, `<article>`, `<figure>`, `<figcaption>`, `<time>`, `<progress>`, `<dialog>`, `<caption>`, `<th scope>`); WCAG AA contrast overrides; skip link & screen-reader live regions; `:user-invalid` + WeakMap fallback; `forced-colors` & `prefers-reduced-motion`; 8 numbered JS sections. | Audit HTML validity (e.g., `role="list"`, attribute correctness, progressive-enhancement fallbacks, JS/CSS comment clarity, unused CSS classes) in Phase 2. |
| **1D. Local Execution & Structure (5%)** | Self-contained local assets (`unicare-logo.png`, `unicare-mascot.png`, `unicare-sidebar.png`) and Node static server (`serve.mjs`). | **Gap flagged for Phase 3:** `serve.mjs` L7 still sets `DEFAULT_FILE = 'unicare-v2-complete-updated-v14.html'` instead of `v15`. |
| **2A. Visual Appeal & Branding (10%)** | Cohesive `#0C3B2B` / `#1F7F4C` emerald medical identity, `SF Pro Rounded` UI typography contrasted with `IBM Plex Mono` receipt typography, consistent `22px` card radii and status chips. | Critique hierarchy, visual clutter, spacing consistency, and density via `web-design-guidelines` + `impeccable`. |
| **2B. Usability & Navigation (10%)** | Clear sidebar module switching with `aria-current="page"`, View Transitions API fade/slide, accessible `tablist` keyboard arrow/Home/End navigation, clear inline errors and top-layer status toasts. | Verify non-Admin landing flows, unauthenticated `#login-screen` close behavior, and tab focus order in Phase 2. |
| **2C. Content & Media (5%)** | Custom hospital logo, sidebar artwork, mascot, inline SVG doctor avatars (`makeDoctorSvg`), and centralized SVG icon registry (`ICONS`). | Verify all 3 PNGs load with `naturalWidth > 0`, zero broken images, and clean domain copy. |
| **3A. Concept & Scope (5%)** | Realistic 5-module hospital workflow with 4 staff roles and clinical/financial safeguards. | Ready; ensure presentation walkthrough covers all 5 modules end-to-end. |
| **3B. Project Documentation (5%)** | Existing `GLOSSARY.md`, `DATABASE_DESIGN.md`, and `docs/wayfinder/`. | **Gap flagged for Phase 3:** `README.md` still references `v14` and claims client-side-only state; update for `v15`, Supabase integration, feature list, and `serve.mjs` setup. |
| **4. Presentation & Technical Q&A (30%)** | Key modern web standards to highlight during defense: Native `<dialog>` Top Layer + `closedby`, Invoker Commands (`command`/`commandfor`), Popover API (`popover="auto"/"manual"`), CSS Anchor Positioning + `position-try-fallbacks`, CSS Container Queries (`@container`), `@starting-style` + `allow-discrete`, View Transitions API, WCAG 2.4.1/1.4.3, `:user-invalid` validation, and `CSS.supports`/`Object.hasOwn` progressive enhancement. | Use this inventory as the live walkthrough checklist and Q&A crib sheet. |

---

## 10. Phase 2 Testing Plan (Zero Database Writes)

Once this inventory is reviewed and approved:
1. **Skill-Guided Design & Standards Audit:** Inspect `unicare-v2-complete-updated-v15.html` against `web-design-guidelines`, `impeccable`, and `modern-web-guidance`.
2. **Tier 1 — Live Supabase Read-Only & Validation Suite (`webapp-testing` / Playwright):**
   - Test all 4 staff accounts (`admin.recto`, `frontdesk.01`, `pharmacist.01`, `billing.01`) strictly read-only (login hydration, RBAC nav/view checks, filters/search, modal open/close, invalid-input form validation checks without submitting valid mutations, zero console/page errors, zero failed assets).
   - Capture and inspect responsive layout checks across `1440×900` (Desktop), `1280×720` (Projector), `768×1024` (Tablet), and `390×844` (Mobile).
3. **Tier 2 — Intercepted Local Preview Write-Flow Suite:**
   - Intercept `supabase-config.js` in browser memory only (no files modified) so writes run purely in client memory, verifying Admit Patient, Stage/Dispense Prescription (IPD/OPD/OTC), Add/Dispose Drug, Book Outpatient + 3/3 Slot Cap, Stay Days + Discount/Surcharge + Paid/Promissory Settlement + Receipt Copy/Print, and Non-Admin History Unlock/Relock.
4. **Deliverable:** Prioritized findings report (no edits applied to `v15`, `README.md`, or `serve.mjs` until approved for Phase 3).
