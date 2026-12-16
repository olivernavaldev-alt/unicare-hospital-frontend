/**
 * UNICARE Module — Multi-Department Discharge Clearance Workflow
 * Enforces DOH iHOMIS+ Sequence: 1. Attending Physician -> 2. Pharmacist -> 3. Billing Gate Pass
 */
/* ============================================================================
   MODULE: 3-STAGE DISCHARGE CLEARANCE
   ============================================================================ */
let activeClearanceTarget = { ledgerId: null, department: 'clinical', isOverride: false };

function ensureLedgerClearances(ledger) {
    if (!ledger || ledger.visitType !== 'Inpatient') return null;
    if (!ledger.dischargeClearances) {
        ledger.dischargeClearances = {
            clinical: { status: 'Pending', byName: null, byRole: null, prcLicense: null, remarks: '', at: null },
            pharmacy: { status: 'Pending', byName: null, byRole: null, remarks: '', at: null },
            billing: { status: 'Pending', byName: null, byRole: null, remarks: '', at: null }
        };
    }
    return ledger.dischargeClearances;
}

function getClearanceRecord(ledgerId) {
    const ledger = ledgers.find(l => l.id === ledgerId);
    return ensureLedgerClearances(ledger);
}

function isLedgerDischargeCleared(ledger) {
    if (!ledger || ledger.visitType !== 'Inpatient') return true;
    const clr = ensureLedgerClearances(ledger);
    const clinOk = clr.clinical.status === 'Cleared' || clr.clinical.status === 'Overridden';
    const pharmOk = clr.pharmacy.status === 'Cleared' || clr.pharmacy.status === 'Overridden';
    return clinOk && pharmOk;
}

function setClearanceFilter(filter) {
    clearanceActiveFilter = filter;
    syncTablistSelection(
        ['clr-tab-all', 'clr-tab-clinical', 'clr-tab-pharmacy', 'clr-tab-ready'],
        `clr-tab-${filter}`
    );
    renderClearances();
}

function renderClearanceBadge(stepObj, locked = false) {
    if (!stepObj) return '<span class="clr-step-pill clr-step-pending">Pending</span>';
    if (stepObj.status === 'Cleared') {
        return `<span class="clr-step-pill clr-step-cleared">Cleared</span>`;
    }
    if (stepObj.status === 'Overridden') {
        return `<span class="clr-step-pill clr-step-override">Admin Override</span>`;
    }
    return locked
        ? `<span class="clr-step-pill clr-step-locked">Awaiting Clinical</span>`
        : `<span class="clr-step-pill clr-step-pending">Pending</span>`;
}

function renderClearances() {
    const tbody = document.getElementById('clearances-table-body');
    const countEl = document.getElementById('clearances-result-count');
    if (!tbody) return;

    const activeInpatients = ledgers.filter(l => l.visitType === 'Inpatient' && l.status === 'Active');
    let needClinical = 0;
    let needPharmacy = 0;
    let readyBilling = 0;

    activeInpatients.forEach(l => {
        const clr = ensureLedgerClearances(l);
        const clinOk = clr.clinical.status === 'Cleared' || clr.clinical.status === 'Overridden';
        const pharmOk = clr.pharmacy.status === 'Cleared' || clr.pharmacy.status === 'Overridden';
        if (!clinOk) needClinical++;
        else if (!pharmOk) needPharmacy++;
        else readyBilling++;
    });

    const cAll = document.getElementById('clr-tab-all');
    const cClin = document.getElementById('clr-tab-clinical');
    const cPharm = document.getElementById('clr-tab-pharmacy');
    const cReady = document.getElementById('clr-tab-ready');
    if (cAll) cAll.textContent = `All IPD (${activeInpatients.length})`;
    if (cClin) cClin.textContent = `Needs Clinical (${needClinical})`;
    if (cPharm) cPharm.textContent = `Needs Pharmacy (${needPharmacy})`;
    if (cReady) cReady.textContent = `Ready for Billing (${readyBilling})`;

    const filtered = activeInpatients.filter(l => {
        const clr = ensureLedgerClearances(l);
        const clinOk = clr.clinical.status === 'Cleared' || clr.clinical.status === 'Overridden';
        const pharmOk = clr.pharmacy.status === 'Cleared' || clr.pharmacy.status === 'Overridden';
        if (clearanceActiveFilter === 'clinical') return !clinOk;
        if (clearanceActiveFilter === 'pharmacy') return clinOk && !pharmOk;
        if (clearanceActiveFilter === 'ready') return clinOk && pharmOk;
        return true;
    });

    const canSignClinical = ['Attending Physician / Clinical', 'Hospital Administrator'].includes(currentRole);
    const canSignPharmacy = ['Hospital Pharmacist', 'Hospital Administrator'].includes(currentRole);
    const canGoBilling = ['Billing & Discharge Officer', 'Hospital Administrator'].includes(currentRole);
    const isAdmin = currentRole === 'Hospital Administrator';

    tbody.innerHTML = '';
    if (!filtered.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="table-empty-cell p-6 text-center text-xs italic text-slate-400">No active inpatients match this clearance stage.</td></tr>';
    } else {
        filtered.forEach(l => {
            const clr = ensureLedgerClearances(l);
            const clinOk = clr.clinical.status === 'Cleared' || clr.clinical.status === 'Overridden';
            const pharmOk = clr.pharmacy.status === 'Cleared' || clr.pharmacy.status === 'Overridden';

            const clinCell = `
                <div class="cell-stack gap-1">
                    <div>${renderClearanceBadge(clr.clinical)}</div>
                    <span class="text-[11px] text-slate-500">${clinOk ? `${escapeHtml(clr.clinical.byName || '')} • ${escapeHtml(clr.clinical.at || '')}` : 'Doctor Discharge Order needed'}</span>
                </div>`;
            const pharmCell = `
                <div class="cell-stack gap-1">
                    <div>${renderClearanceBadge(clr.pharmacy, !clinOk)}</div>
                    <span class="text-[11px] text-slate-500">${pharmOk ? `${escapeHtml(clr.pharmacy.byName || '')} • ${escapeHtml(clr.pharmacy.at || '')}` : `${l.pharmacyItems.length} Rx line(s) to verify`}</span>
                </div>`;
            const billCell = `
                <div class="cell-stack gap-1">
                    <div>${clinOk && pharmOk ? '<span class="clr-step-pill clr-step-cleared">Unlocked</span>' : '<span class="clr-step-pill clr-step-locked">Gate Locked</span>'}</div>
                    <span class="text-[11px] text-slate-500">${clinOk && pharmOk ? 'Ready for SOA & Settlement' : 'Waiting on clearances'}</span>
                </div>`;

            let actions = '';
            if (!clinOk && canSignClinical) {
                actions += `<button type="button" onclick="openClearanceModal(${l.id}, 'clinical')" class="uc-pill-act">Sign Clinical Clearance</button>`;
            } else if (clinOk && !pharmOk && canSignPharmacy) {
                actions += `<button type="button" onclick="openClearanceModal(${l.id}, 'pharmacy')" class="uc-pill-act">Sign Pharmacy Clearance</button>`;
            } else if (clinOk && pharmOk && canGoBilling) {
                actions += `<button type="button" onclick="jumpToBillingLedger(${l.id})" class="uc-pill-act">Proceed to Billing →</button>`;
            }
            if (!(clinOk && pharmOk) && isAdmin) {
                actions += `<button type="button" onclick="openClearanceModal(${l.id}, 'override')" class="uc-pill-act uc-pill-act-amber">Admin Override</button>`;
            }
            if (!actions) {
                actions = '<span class="text-[11px] italic text-slate-400">Role restricted</span>';
            }

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <th scope="row">
                    <div class="cell-stack">
                        <span class="font-bold text-slate-900">${escapeHtml(l.name)}</span>
                        <span class="text-[11px] font-data text-brand-700">${escapeHtml(l.mrn || `LEDGER-${l.id}`)} • ${escapeHtml(l.illnessCategory)}</span>
                    </div>
                </th>
                <td>
                    <div class="cell-stack">
                        <span class="text-xs font-semibold text-slate-800">${escapeHtml(l.originLabel)}</span>
                        <span class="text-[11px] text-slate-500">${escapeHtml(l.doctorName || '—')}</span>
                    </div>
                </td>
                <td>${clinCell}</td>
                <td>${pharmCell}</td>
                <td>${billCell}</td>
                <td class="text-right"><div class="pharm-actions-cell">${actions}</div></td>`;
            tbody.appendChild(tr);
        });
    }
    if (countEl) {
        countEl.textContent = `Showing ${filtered.length} of ${activeInpatients.length} active inpatient clearance record${activeInpatients.length === 1 ? '' : 's'}.`;
    }
}

function jumpToBillingLedger(ledgerId) {
    if (!ROLE_META[currentRole].views.includes('billing')) {
        showAlert('Switch to Billing & Discharge Officer or Administrator to settle this account.', true);
        return;
    }
    billingActiveFilter = 'all';
    setBillingFilter('all');
    switchView('billing');
    const sel = document.getElementById('billing-patient-select');
    if (sel && Array.from(sel.options).some(o => o.value === String(ledgerId))) {
        sel.value = String(ledgerId);
        if (typeof syncSearchableCombo === 'function') syncSearchableCombo('billing-patient-select');
        loadPatientBillDetails();
    }
}

function openClearanceModal(ledgerId, mode = 'clinical') {
    const ledger = ledgers.find(l => l.id === ledgerId && l.visitType === 'Inpatient' && l.status === 'Active');
    if (!ledger) return;
    const isOverride = mode === 'override';
    if (mode === 'clinical' && !['Attending Physician / Clinical', 'Hospital Administrator'].includes(currentRole)) {
        showAlert('RBAC Guardrail: Only Attending Physician / Clinical or Hospital Administrator can sign Clinical Clearances.', true);
        return;
    }
    if (mode === 'pharmacy' && !['Hospital Pharmacist', 'Hospital Administrator'].includes(currentRole)) {
        showAlert('RBAC Guardrail: Only Hospital Pharmacist or Hospital Administrator can sign Pharmacy Clearances.', true);
        return;
    }
    if (isOverride && currentRole !== 'Hospital Administrator') {
        showAlert('RBAC Guardrail: Emergency Clearance Override requires Hospital Administrator credentials.', true);
        return;
    }

    activeClearanceTarget = { ledgerId, department: mode, isOverride };
    const modal = document.getElementById('clearance-modal');
    const form = document.getElementById('clearance-form');
    if (!modal || !form) return;

    form.reset();
    form.querySelectorAll('input, select, textarea').forEach(el => {
        el.setCustomValidity('');
        el.classList.remove('user-invalid-fallback', 'user-valid-fallback');
        syncFieldAria(el, false);
    });

    const titleEl = document.getElementById('clr-modal-title');
    const subEl = document.getElementById('clr-modal-sub');
    const clinFields = document.getElementById('clr-clinical-fields');
    const pharmSummary = document.getElementById('clr-pharmacy-summary');
    const icdInput = document.getElementById('clr-final-icd10');
    const dispInput = document.getElementById('clr-disposition');
    const prcInput = document.getElementById('clr-prc-license');
    const signInput = document.getElementById('clr-signoff-name');
    const remarksInput = document.getElementById('clr-remarks');
    const submitBtn = document.getElementById('clr-submit-btn');

    const docMeta = DOCTORS.find(d => d.name === ledger.doctorName) || DOCTORS[0];
    if (subEl) subEl.textContent = `${ledger.name} (${ledger.mrn || 'IPD'}) • ${ledger.originLabel}`;

    if (mode === 'clinical') {
        if (titleEl) titleEl.textContent = 'Stage 1: Clinical Discharge Order & Clearance';
        if (clinFields) clinFields.classList.remove('hidden');
        if (pharmSummary) pharmSummary.classList.add('hidden');
        if (icdInput) { icdInput.required = true; icdInput.value = ledger.finalIcd10 || ledger.admissionIcd10 || ''; }
        if (dispInput) { dispInput.required = true; dispInput.value = ledger.dischargeDisposition || 'Improved'; }
        if (prcInput) { prcInput.required = true; prcInput.value = docMeta.prc || 'PRC-0109531'; }
        if (signInput) signInput.value = currentRole === 'Attending Physician / Clinical' ? `${docMeta.name} (${currentUsername})` : currentUsername;
        if (remarksInput) remarksInput.placeholder = 'e.g. Afebrile x48h, cleared for discharge with home medications.';
        if (submitBtn) submitBtn.textContent = 'Sign Clinical Clearance';
    } else if (mode === 'pharmacy') {
        if (titleEl) titleEl.textContent = 'Stage 2: Central Pharmacy Discharge Clearance';
        if (clinFields) clinFields.classList.add('hidden');
        if (pharmSummary) {
            pharmSummary.classList.remove('hidden');
            const itemsList = (ledger.pharmacyItems || []).map(i => `<li>• <b>[${escapeHtml(i.drugId)}${i.batch ? ` / ${escapeHtml(i.batch)}` : ''}]</b> ${escapeHtml(i.name)} × ${i.qty} (${fmtPeso(i.subtotal)})</li>`).join('');
            pharmSummary.innerHTML = `<p class="font-bold text-slate-800 mb-1">Verified Dispensed Inpatient Medications (${ledger.pharmacyItems.length}):</p><ul class="space-y-0.5 text-[11px] text-slate-700">${itemsList || '<li class="italic text-slate-500">No medications dispensed during stay.</li>'}</ul>`;
        }
        if (icdInput) icdInput.required = false;
        if (dispInput) dispInput.required = false;
        if (prcInput) prcInput.required = false;
        if (signInput) signInput.value = `${currentUsername} (Registered Pharmacist)`;
        if (remarksInput) remarksInput.placeholder = 'e.g. All ward drugs posted to SOA; zero unreturned IV/meds.';
        if (submitBtn) submitBtn.textContent = 'Sign Pharmacy Clearance';
    } else {
        if (titleEl) titleEl.textContent = 'Administrator Emergency Clearance Override';
        if (clinFields) clinFields.classList.add('hidden');
        if (pharmSummary) {
            pharmSummary.classList.remove('hidden');
            pharmSummary.innerHTML = '<p class="text-xs font-semibold text-amber-900">Administrative override unlocks Billing &amp; Discharge immediately and records a permanent RA 10173 audit entry.</p>';
        }
        if (icdInput) icdInput.required = false;
        if (dispInput) dispInput.required = false;
        if (prcInput) prcInput.required = false;
        if (signInput) signInput.value = `${currentUsername} (Hospital Administrator)`;
        if (remarksInput) remarksInput.placeholder = 'Mandatory administrative justification for override...';
        if (submitBtn) submitBtn.textContent = 'Authorize Override';
    }
    openNativeDialog(modal);
    requestAnimationFrame(() => (mode === 'clinical' ? icdInput : remarksInput)?.focus());
}

async function handleSubmitClearance(e) {
    e.preventDefault();
    if (!validateFormControls(e.target)) return;

    const { ledgerId, department, isOverride } = activeClearanceTarget;
    const ledger = ledgers.find(l => l.id === ledgerId && l.visitType === 'Inpatient' && l.status === 'Active');
    if (!ledger) return;

    const signName = document.getElementById('clr-signoff-name').value.trim();
    const remarks = document.getElementById('clr-remarks').value.trim();

    if (isSupabaseLive()) {
        const submitBtn = document.getElementById('clr-submit-btn');
        await withButtonBusy(submitBtn, 'Signing…', async () => {
            try {
                if (department === 'clinical') {
                    const finalIcd10 = document.getElementById('clr-final-icd10').value.trim();
                    const disposition = document.getElementById('clr-disposition').value;
                    const prcLicense = document.getElementById('clr-prc-license').value.trim();
                    await window.UnicareBackend.signClinicalClearance({
                        billingLedgerId: ledger.id,
                        finalIcd10,
                        dischargeDisposition: disposition,
                        prcLicense,
                        signoffName: signName,
                        remarks
                    });
                    await closeTopLayer(document.getElementById('clearance-modal'));
                    await refreshFromSupabase();
                    showAlert(`Clinical Clearance Signed: ${ledger.name} cleared (${disposition}). Next: Pharmacy Clearance.`);
                } else if (department === 'pharmacy') {
                    await window.UnicareBackend.signPharmacyClearance({
                        billingLedgerId: ledger.id,
                        signoffName: signName,
                        remarks
                    });
                    await closeTopLayer(document.getElementById('clearance-modal'));
                    await refreshFromSupabase();
                    showAlert(`Pharmacy Clearance Signed: ${ledger.name} is now unlocked for Billing & Discharge.`);
                } else if (isOverride) {
                    await window.UnicareBackend.adminOverrideClearance({
                        billingLedgerId: ledger.id,
                        signoffName: signName,
                        remarks
                    });
                    await closeTopLayer(document.getElementById('clearance-modal'));
                    await refreshFromSupabase();
                    showAlert(`Admin Override Applied: Billing & Discharge unlocked for ${ledger.name}.`);
                }
            } catch (err) {
                showAlert(`Clearance Error: ${err.message || 'Database rejected clearance sign-off.'}`, true);
            }
        });
        return;
    }

    const clr = ensureLedgerClearances(ledger);
    const stamp = formatSettlementDate(new Date());

    if (department === 'clinical') {
        const finalIcd10 = document.getElementById('clr-final-icd10').value.trim();
        const disposition = document.getElementById('clr-disposition').value;
        const prcLicense = document.getElementById('clr-prc-license').value.trim();
        ledger.finalIcd10 = finalIcd10;
        ledger.dischargeDisposition = disposition;
        clr.clinical = {
            status: 'Cleared',
            byName: signName,
            byRole: currentRole,
            prcLicense,
            remarks,
            at: stamp
        };
        appendAuditLog({
            module: 'Clearances',
            action: 'SIGN_CLINICAL_CLEARANCE',
            entityType: 'admission',
            entityId: `LEDGER-${ledger.id}`,
            summary: `Clinical Discharge Clearance signed for ${ledger.name} (${finalIcd10} • ${disposition}).`,
            remarks,
            signedBy: `${signName} (${prcLicense})`
        });
        showAlert(`Clinical Clearance Signed: ${ledger.name} cleared (${disposition}). Next: Pharmacy Clearance.`);
    } else if (department === 'pharmacy') {
        clr.pharmacy = {
            status: 'Cleared',
            byName: signName,
            byRole: currentRole,
            remarks,
            at: stamp
        };
        appendAuditLog({
            module: 'Clearances',
            action: 'SIGN_PHARMACY_CLEARANCE',
            entityType: 'admission',
            entityId: `LEDGER-${ledger.id}`,
            summary: `Pharmacy Clearance signed for ${ledger.name} (${ledger.pharmacyItems.length} Rx lines verified).`,
            remarks,
            signedBy: signName
        });
        showAlert(`Pharmacy Clearance Signed: ${ledger.name} is now unlocked for Billing & Discharge.`);
    } else if (isOverride) {
        if (clr.clinical.status === 'Pending') {
            ledger.finalIcd10 = ledger.finalIcd10 || ledger.admissionIcd10 || 'Z04.9';
            ledger.dischargeDisposition = ledger.dischargeDisposition || 'Improved';
            clr.clinical = { status: 'Overridden', byName: signName, byRole: currentRole, prcLicense: 'ADMIN-OVR', remarks, at: stamp };
        }
        if (clr.pharmacy.status === 'Pending') {
            clr.pharmacy = { status: 'Overridden', byName: signName, byRole: currentRole, remarks, at: stamp };
        }
        appendAuditLog({
            module: 'Clearances',
            action: 'ADMIN_OVERRIDE_CLEARANCE',
            entityType: 'admission',
            entityId: `LEDGER-${ledger.id}`,
            summary: `Admin Clearance Override granted for ${ledger.name} (${ledger.originLabel}).`,
            remarks,
            signedBy: `${signName} (Hospital Administrator)`
        });
        showAlert(`Admin Override Applied: Billing & Discharge unlocked for ${ledger.name}.`);
    }

    closeTopLayer(document.getElementById('clearance-modal'));
    refreshAllOperationalViews();
}
