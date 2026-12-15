/**
 * UNICARE — Application Bootstrap & Asset Initialization
 */
/* ============================================================================
   8. BOOTSTRAP INITIALIZATION
   ============================================================================ */
document.addEventListener("DOMContentLoaded", () => {
    paintIcons();
    const hero = document.getElementById('sidebar-hero');
    if (PHOTO_URLS.sidebarHero) hero.style.backgroundImage = `url('${PHOTO_URLS.sidebarHero}')`;

    setupDialogsAndInvokerFallbacks();
    setupCopyButtons();
    setupHeaderPopovers();
    setupTablists();
    setupAccessibleValidation();
    UNICARE_SFX.setup();

    // Skip link focuses active view heading cleanly
    const skipLink = document.getElementById('skip-to-main');
    if (skipLink) {
        skipLink.addEventListener('click', (e) => {
            const heading = document.getElementById(`view-${activeViewId}-heading`) || document.getElementById('main-scroll');
            if (heading) {
                e.preventDefault();
                heading.focus();
            }
        });
    }

    // Accessible password visibility toggles (login modal + admin unlock modal)
    const passwordToggles = [
        { btnId: 'toggle-login-password', inputId: 'login-password', iconId: 'toggle-login-password-ic', showLabel: 'Show password', hideLabel: 'Hide password' },
        { btnId: 'toggle-admin-unlock-password', inputId: 'admin-unlock-password', iconId: 'toggle-admin-unlock-password-ic', showLabel: 'Show admin password', hideLabel: 'Hide admin password' }
    ];
    passwordToggles.forEach(({ btnId, inputId, iconId, showLabel, hideLabel }) => {
        const btn = document.getElementById(btnId);
        const inp = document.getElementById(inputId);
        const ic = document.getElementById(iconId);
        if (!btn || !inp) return;
        btn.addEventListener('click', () => {
            const reveal = inp.type === 'password';
            inp.type = reveal ? 'text' : 'password';
            btn.setAttribute('aria-pressed', reveal ? 'true' : 'false');
            btn.setAttribute('aria-label', reveal ? hideLabel : showLabel);
            if (ic) {
                ic.dataset.ic = reveal ? 'eyeOff' : 'eye';
                paintIcons(btn);
            }
        });
    });

    // Clear inline auth errors when the user edits credentials or selects a different role
    [
        ['login-form', 'login-auth-error'],
        ['admin-unlock-form', 'admin-unlock-error'],
        ['forgot-password-form', 'forgot-recovery-error']
    ].forEach(([formId, errId]) => {
        const formEl = document.getElementById(formId);
        if (!formEl) return;
        formEl.addEventListener('input', () => setDialogInlineError(errId, ''));
        formEl.addEventListener('change', () => setDialogInlineError(errId, ''));
    });

    // Re-validate unique composite drug ID + batch lot when editing batch field
    const modalDrugBatchEl = document.getElementById('modal-drug-batch');
    if (modalDrugBatchEl && typeof validateUniqueDrugId === 'function') {
        const revalidateBatchId = () => {
            const drugIdEl = document.getElementById('modal-drug-id');
            if (drugIdEl) validateUniqueDrugId(drugIdEl);
        };
        modalDrugBatchEl.addEventListener('input', revalidateBatchId);
        modalDrugBatchEl.addEventListener('change', revalidateBatchId);
    }

    // Pause toast auto-dismiss while user hovers or focuses inside toast
    const toastEl = document.getElementById('alert-banner');
    if (toastEl) {
        const pauseToast = () => {
            alertPaused = true;
            if (alertTimeoutId) { clearTimeout(alertTimeoutId); alertTimeoutId = null; }
        };
        const resumeToast = () => {
            if (toastEl.contains(document.activeElement)) return;
            alertPaused = false;
            const visible = SUPPORTS_POPOVER
                ? (() => { try { return toastEl.matches(':popover-open'); } catch { return false; } })()
                : toastEl.classList.contains('toast-visible');
            if (visible) scheduleAlertAutoDismiss();
        };
        toastEl.addEventListener('mouseenter', pauseToast);
        toastEl.addEventListener('mouseleave', resumeToast);
        toastEl.addEventListener('focusin', pauseToast);
        toastEl.addEventListener('focusout', resumeToast);
    }

    // IME-safe Enter handling for staging quantity input
    const qtyInput = document.getElementById('dispense-qty');
    if (qtyInput) {
        qtyInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                if (e.isComposing || e.keyCode === 229) return;
                const stageForm = document.getElementById('dispense-stage-form');
                if (stageForm && typeof stageForm.requestSubmit === 'function') stageForm.requestSubmit();
                else addDrugToBasket();
            }
        });
    }

    // Escape closes mobile navigation drawer and non-popover fallbacks
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        const sidebar = document.getElementById('sidebar');
        if (mobileNavMQ.matches && sidebar && sidebar.classList.contains('open')) {
            e.preventDefault();
            toggleSidebar(false, { restoreFocus: true });
            return;
        }
        if (!SUPPORTS_POPOVER) {
            closeHeaderPopovers();
        }
    });

    const appDateEl = document.getElementById('app-date');
    if (appDateEl && !appDateEl.value && typeof addDaysToTodayIso === 'function') {
        appDateEl.value = addDaysToTodayIso(0);
    }

    if (typeof renderPatients === 'function') renderPatients();
    renderDoctorSelects();
    syncAdmissionIllnessOptions();
    renderBeds();
    renderBasket();
    renderPharmacy();
    renderTriage();
    if (typeof renderClearances === 'function') renderClearances();
    renderBillingOptions();
    if (typeof renderAuditView === 'function') renderAuditView();

    if (typeof initSearchableCombo === 'function') {
        [
            'admit-patient-select',
            'admit-bed-select',
            'admit-doctor-select',
            'dispense-item',
            'app-patient-select',
            'app-doctor',
            'billing-patient-select'
        ].forEach((selectId) => initSearchableCombo(selectId));
    }

    applyRoleNav();
    updateLiveClock();
    setInterval(updateLiveClock, 1000);
    updateDashboardMetrics();
    switchView('dashboard', { animate: false, focusHeading: false });
    syncSidebarResponsive();

    window.addEventListener('popstate', () => {
        if (isAuthGateLocked()) {
            syncAuthGateState(true);
            syncBrowserAuthRoute('login', { push: false });
            const loginDlg = document.getElementById('login-screen');
            if (loginDlg && !loginDlg.open) {
                openLoginScreen();
            }
        }
    });

    if (isSupabaseLive()) {
        syncAuthGateState(true);
        resetLoginFormState({ clearUsername: true });
        setAuthTransitionOverlay(true, 'Restoring UNICARE session…', 'Connecting to Recto Medical');
        (async () => {
            try {
                const profile = await window.UnicareBackend.restoreSession();
                if (!profile) {
                    isLiveSessionAuthenticated = false;
                    resetLoginFormState({ clearUsername: true });
                    openLoginScreen();
                    return;
                }
                currentUsername = profile.username;
                currentRole = profile.role;
                const initials = getRoleInitials(currentRole, 'ST');
                document.getElementById('session-role-label').textContent = currentRole;
                document.getElementById('session-avatar').textContent = initials;
                await refreshFromSupabase();
                await window.UnicareBackend.subscribeRealtime(() => { refreshFromSupabase().catch(() => {}); });
                isLiveSessionAuthenticated = true;
                syncAuthGateState(false);
                applyRoleNav();
                const roleRoutes = {
                    "Hospital Administrator": "dashboard",
                    "Front Desk & Admissions Staff": "inpatient",
                    "Attending Physician / Clinical": "clearances",
                    "Hospital Pharmacist": "pharmacy",
                    "Billing & Discharge Officer": "billing"
                };
                const targetRoute = roleRoutes[currentRole] || 'dashboard';
                switchView(targetRoute, { animate: false, focusHeading: false });
                syncBrowserAuthRoute(targetRoute, { push: false });
            } catch (err) {
                isLiveSessionAuthenticated = false;
                resetLoginFormState({ clearUsername: true });
                openLoginScreen();
                showAlert(`Supabase Connection Notice: ${err.message || 'Sign in to connect.'}`, true);
            } finally {
                setAuthTransitionOverlay(false);
            }
        })();
    } else {
        const activeMedsStartup = getActiveMedications();
        const lowCount = activeMedsStartup.filter(m => m.stock < m.lowLimit).length;
        const expCount = activeMedsStartup.filter(m => getDaysUntilExpiry(m.expiry) <= 60).length;
        if (lowCount + expCount > 0) {
            pushNotificationItem(`Pharmacy Stock Monitor: ${lowCount} low-stock item(s) and ${expCount} near-expiry/expired item(s) require attention.`, true);
        }
        pushNotificationItem('Local Preview Mode: Configure supabase-config.js to connect to your live Supabase PostgreSQL database.', false);
    }

    if (typeof mobileNavMQ.addEventListener === 'function') {
        mobileNavMQ.addEventListener('change', syncSidebarResponsive);
    }
    window.addEventListener('resize', syncSidebarResponsive);
    const mainScrollEl = document.getElementById('main-scroll');
    if (mainScrollEl) {
        mainScrollEl.addEventListener('scroll', schedulePositionDashboardMascot, { passive: true });
        if (typeof ResizeObserver === 'function') {
            new ResizeObserver(() => schedulePositionDashboardMascot()).observe(mainScrollEl);
        }
    }
    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', syncSidebarResponsive);
    }
});

/* ============================================================================
   9. BRAND ASSETS & CHART PROPORTION INITIALIZATION
   ============================================================================ */
/* Figma sync (UI only). Drop exported PNG/SVG paths or data URIs here; leave '' to keep the labeled placeholders. */
const UI_ASSETS = {
  logo: 'assets/unicare-logo.png',
  mascot: 'assets/unicare-mascot.png',
  sidebarPhoto: 'assets/unicare-sidebar.png'
};
document.addEventListener('DOMContentLoaded', () => {
    if (UI_ASSETS.logo) {
        document.getElementById('brand-logo-img').src = UI_ASSETS.logo;
        document.getElementById('brand-logo-slot').classList.add('has-img');
        const loginImg = document.getElementById('login-logo-img');
        const loginSlot = document.getElementById('login-logo-slot');
        if (loginImg && loginSlot) { loginImg.src = UI_ASSETS.logo; loginSlot.classList.add('has-img'); }
    }
    if (UI_ASSETS.mascot) {
        const mImg = document.getElementById('dash-mascot-img');
        mImg.addEventListener('load', () => { if (typeof positionDashboardMascot === 'function') positionDashboardMascot(); });
        mImg.src = UI_ASSETS.mascot;
        document.getElementById('dash-mascot-slot').classList.add('has-img');
    }
    const hero = document.getElementById('sidebar-hero');
    if (UI_ASSETS.sidebarPhoto && !PHOTO_URLS.sidebarHero) hero.style.backgroundImage = `url('${UI_ASSETS.sidebarPhoto}')`;
    // Chart bars: map renderDashboardWidgets()' % heights to the design's px scale
    const chart = document.getElementById('dash-occupancy');
    const fit = () => chart.querySelectorAll(':scope > div > div').forEach(bar => {
        if (bar.dataset.fit) return;
        const p = parseFloat(bar.style.height);
        if (!isNaN(p)) { bar.style.height = (p * 0.92 + 8) + 'px'; bar.dataset.fit = '1'; }
    });
    new MutationObserver(fit).observe(chart, { childList: true });
    fit();
});
