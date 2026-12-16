/**
 * UNICARE Module — Master Patient Index (MPI) — PHIE Demographics & Full CRUD
 */
/* ============================================================================
   MODULE: MASTER PATIENT INDEX (MPI)
   ============================================================================ */
let editingPatientId = null;

function setPatientFilter(mode) {
    patientActiveFilter = mode;
    syncTablistSelection(
        ['pt-tab-all', 'pt-tab-sc_pwd', 'pt-tab-philhealth', 'pt-tab-inactive'],
        `pt-tab-${mode}`
    );
    renderPatients();
}

function getActivePatients() {
    return patients.filter(p => p.isActive !== false);
}

function findPatientById(patientId) {
    const idNum = parseInt(patientId, 10);
    return patients.find(p => p.id === idNum) || null;
}

function renderPatients() {
    const tbody = document.getElementById('patients-table-body');
    const searchEl = document.getElementById('patients-search');
    const countEl = document.getElementById('patients-result-count');
    if (!tbody) return;

    const q = (searchEl?.value || '').trim().toLowerCase();
    const allCountEl = document.getElementById('pt-tab-all');
    if (allCountEl) allCountEl.textContent = `All (${patients.length})`;

    const canEdit = ['Hospital Administrator', 'Front Desk & Admissions Staff', 'Billing & Discharge Officer'].includes(currentRole);
    const canDeactivate = ['Hospital Administrator', 'Front Desk & Admissions Staff'].includes(currentRole);

    const rows = patients.slice().sort((a, b) => b.id - a.id).filter(p => {
        if (patientActiveFilter === 'sc_pwd' && p.discountCategory === 'None') return false;
        if (patientActiveFilter === 'philhealth' && !p.philhealthPin) return false;
        if (patientActiveFilter === 'inactive' && p.isActive !== false) return false;
        if (patientActiveFilter === 'all' && p.isActive === false) return true;
        if (!q) return true;
        return p.mrn.toLowerCase().includes(q)
            || p.fullName.toLowerCase().includes(q)
            || String(p.philhealthPin || '').toLowerCase().includes(q)
            || String(p.mobile || '').toLowerCase().includes(q);
    });

    tbody.innerHTML = '';
    if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="5" class="table-empty-cell p-6 text-center text-xs italic text-slate-400">No patient records match the selected filter or search query.</td></tr>';
    } else {
        rows.forEach(p => {
            const activeEncounters = ledgers.filter(l => l.patientId === p.id && l.status === 'Active').length;
            const statusChip = p.isActive !== false
                ? `<span class="chip chip-green">${activeEncounters ? `Active (${activeEncounters} Open)` : 'Active MPI'}</span>`
                : '<span class="chip chip-red">Deactivated</span>';
            const discChip = p.discountCategory !== 'None'
                ? `<span class="chip chip-amber">${escapeHtml(p.discountCategory)}${p.discountIdNo ? ` · ${escapeHtml(p.discountIdNo)}` : ''}</span>`
                : '<span class="text-[11px] text-slate-500">Regular Rate</span>';
            const phicText = p.philhealthPin ? `PIN: ${escapeHtml(p.philhealthPin)}` : 'No PhilHealth PIN';

            const editBtn = canEdit
                ? `<button type="button" onclick="openPatientModal(${p.id})" class="uc-pill-act">Edit</button>`
                : '';
            const toggleBtn = canDeactivate
                ? (p.isActive !== false
                    ? `<button type="button" onclick="togglePatientActiveStatus(${p.id})" class="uc-pill-act uc-pill-act-danger">Deactivate</button>`
                    : `<button type="button" onclick="togglePatientActiveStatus(${p.id})" class="uc-pill-act">Reactivate</button>`)
                : '';

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <th scope="row">
                    <div class="cell-stack">
                        <span class="font-bold text-slate-900">${escapeHtml(p.fullName)}</span>
                        <span class="text-[11px] font-data text-brand-700">${escapeHtml(p.mrn)}</span>
                    </div>
                </th>
                <td>
                    <div class="cell-stack">
                        <span class="text-xs font-semibold text-slate-800">${escapeHtml(p.sex)} • DOB: <span class="font-data">${escapeHtml(p.dob || '—')}</span>${p.bloodType && p.bloodType !== 'Unknown' ? ` • Blood: <span class="font-data">${escapeHtml(p.bloodType)}</span>` : ''}</span>
                        <span class="text-[11px] text-slate-500">${escapeHtml(p.mobile || '—')} • ${escapeHtml(p.address || '—')}</span>
                        <span class="text-[11px] text-slate-500">Allergies: ${escapeHtml(p.allergies || 'None Known')}${p.dataPrivacyConsentAt ? ' • RA 10173 Consented' : ''}</span>
                    </div>
                </td>
                <td>
                    <div class="cell-stack gap-1">
                        <span class="text-xs font-data font-semibold text-slate-700">${phicText}</span>
                        <div>${discChip}</div>
                    </div>
                </td>
                <td>${statusChip}</td>
                <td class="text-right"><div class="pharm-actions-cell">${editBtn}${toggleBtn}</div></td>`;
            tbody.appendChild(tr);
        });
    }

    if (countEl) {
        countEl.textContent = `Showing ${rows.length} of ${patients.length} Master Patient Index record${patients.length === 1 ? '' : 's'}.`;
    }
    renderPatientSelects();
}

function renderPatientSelects() {
    const activePts = getActivePatients().slice().sort((a, b) => a.fullName.localeCompare(b.fullName));
    const fillSelect = (id, onSync) => {
        const sel = document.getElementById(id);
        if (!sel) return;
        const prev = sel.value;
        sel.innerHTML = `<option value="">— Select existing MPI patient or register new —</option>` +
            activePts.map(p => {
                const sub = `${p.mrn} • ${p.sex} • ${p.discountCategory !== 'None' ? p.discountCategory : 'Regular'}${p.philhealthPin ? ` • PHIC ${p.philhealthPin}` : ''}`;
                const badge = p.discountCategory !== 'None' ? p.discountCategory : '';
                return `<option value="${p.id}" data-sub="${escapeHtml(sub)}" data-badge="${escapeHtml(badge)}">${escapeHtml(p.fullName)} (${escapeHtml(p.mrn)})</option>`;
            }).join('');
        if (prev && activePts.some(p => String(p.id) === String(prev))) sel.value = prev;
        if (typeof syncSearchableCombo === 'function') syncSearchableCombo(id);
        if (typeof onSync === 'function') onSync();
    };
    fillSelect('admit-patient-select', syncSelectedAdmitPatientPreview);
    fillSelect('app-patient-select', syncSelectedOpdPatientPreview);
}

function syncSelectedAdmitPatientPreview() {
    const sel = document.getElementById('admit-patient-select');
    const preview = document.getElementById('admit-patient-preview');
    if (!sel || !preview) return;
    const pt = findPatientById(sel.value);
    if (!pt) {
        preview.textContent = 'Select a registered patient from MPI or click + Register Patient.';
        return;
    }
    preview.textContent = `${pt.mrn} • ${pt.sex} • Allergies: ${pt.allergies || 'None'} • ${pt.discountCategory !== 'None' ? `${pt.discountCategory} (${pt.discountIdNo || 'Verified'})` : 'Regular'}`;
}

function syncSelectedOpdPatientPreview() {
    const sel = document.getElementById('app-patient-select');
    const preview = document.getElementById('app-patient-preview');
    const prioSel = document.getElementById('app-priority');
    if (!sel || !preview) return;
    const pt = findPatientById(sel.value);
    if (!pt) {
        preview.textContent = 'Select a registered MPI patient or register a new walk-in.';
        return;
    }
    preview.textContent = `${pt.mrn} • ${pt.mobile} • ${pt.discountCategory !== 'None' ? pt.discountCategory : 'Regular Lane'}`;
    if (prioSel && pt.discountCategory !== 'None') {
        prioSel.value = 'Priority / Senior-PWD';
    }
}

function openPatientModal(patientId = null) {
    editingPatientId = patientId ? parseInt(patientId, 10) : null;
    const modal = document.getElementById('patient-modal');
    const form = document.getElementById('patient-form');
    const titleEl = document.getElementById('patient-modal-title');
    const submitBtn = document.getElementById('patient-modal-submit-btn');
    if (!modal || !form) return;

    form.reset();
    form.querySelectorAll('input, select, textarea').forEach(el => {
        el.setCustomValidity('');
        el.classList.remove('user-invalid-fallback', 'user-valid-fallback');
        syncFieldAria(el, false);
    });

    if (editingPatientId) {
        const pt = findPatientById(editingPatientId);
        if (!pt) return;
        if (titleEl) titleEl.textContent = `Edit MPI Patient (${pt.mrn})`;
        if (submitBtn) submitBtn.textContent = 'Save Patient Changes';
        document.getElementById('pt-modal-fullname').value = pt.fullName || '';
        document.getElementById('pt-modal-dob').value = pt.dob || '';
        document.getElementById('pt-modal-sex').value = pt.sex || 'Female';
        document.getElementById('pt-modal-civil').value = pt.civilStatus || 'Single';
        document.getElementById('pt-modal-mobile').value = pt.mobile || '';
        document.getElementById('pt-modal-address').value = pt.address || '';
        document.getElementById('pt-modal-emergency').value = pt.emergencyContact || '';
        document.getElementById('pt-modal-philhealth').value = pt.philhealthPin || '';
        document.getElementById('pt-modal-discount-cat').value = pt.discountCategory || 'None';
        document.getElementById('pt-modal-discount-id').value = pt.discountIdNo || '';
        const bloodSel = document.getElementById('pt-modal-blood-type');
        if (bloodSel) bloodSel.value = pt.bloodType || 'Unknown';
        document.getElementById('pt-modal-allergies').value = pt.allergies || 'None Known';
        const consentEl = document.getElementById('pt-modal-privacy-consent');
        if (consentEl) consentEl.checked = true;
        document.getElementById('pt-modal-remarks').value = '';
    } else {
        if (titleEl) titleEl.textContent = 'Register New MPI Patient';
        if (submitBtn) submitBtn.textContent = 'Register Patient';
        const bloodSel = document.getElementById('pt-modal-blood-type');
        if (bloodSel) bloodSel.value = 'Unknown';
        document.getElementById('pt-modal-allergies').value = 'None Known';
        document.getElementById('pt-modal-discount-cat').value = 'None';
        const consentEl = document.getElementById('pt-modal-privacy-consent');
        if (consentEl) consentEl.checked = false;
    }
    syncPatientDiscountIdRequirement();
    openNativeDialog(modal);
    requestAnimationFrame(() => document.getElementById('pt-modal-fullname')?.focus());
}

function syncPatientDiscountIdRequirement() {
    const catEl = document.getElementById('pt-modal-discount-cat');
    const idEl = document.getElementById('pt-modal-discount-id');
    if (!catEl || !idEl) return;
    const needId = catEl.value === 'Senior Citizen' || catEl.value === 'PWD';
    idEl.required = needId;
    idEl.setCustomValidity('');
}

async function handleSavePatient(e) {
    e.preventDefault();
    syncPatientDiscountIdRequirement();
    if (!validateFormControls(e.target)) return;

    const fullName = document.getElementById('pt-modal-fullname').value.trim();
    const dob = document.getElementById('pt-modal-dob').value;
    const sex = document.getElementById('pt-modal-sex').value;
    const civilStatus = document.getElementById('pt-modal-civil').value;
    const mobile = document.getElementById('pt-modal-mobile').value.trim();
    const address = document.getElementById('pt-modal-address').value.trim();
    const emergencyContact = document.getElementById('pt-modal-emergency').value.trim();
    const philhealthPin = document.getElementById('pt-modal-philhealth').value.trim();
    const discountCategory = document.getElementById('pt-modal-discount-cat').value;
    const discountIdNo = document.getElementById('pt-modal-discount-id').value.trim();
    const bloodType = document.getElementById('pt-modal-blood-type')?.value || 'Unknown';
    const allergies = document.getElementById('pt-modal-allergies').value.trim() || 'None Known';
    const remarks = document.getElementById('pt-modal-remarks').value.trim();

    const norm = normalizePatientName(fullName);
    const dup = patients.find(p => p.id !== editingPatientId && normalizePatientName(p.fullName) === norm && p.dob === dob);
    if (dup) {
        const nameEl = document.getElementById('pt-modal-fullname');
        nameEl.setCustomValidity(`MPI Duplicate Blocked: ${dup.fullName} (${dup.mrn}) with DOB ${dup.dob} already exists.`);
        validateFormControls(e.target);
        showAlert(`MPI Duplicate Detected: Existing record ${dup.mrn} matched (${dup.fullName}).`, true);
        return;
    }

    if (isSupabaseLive()) {
        const submitBtn = document.getElementById('patient-save-btn') || e.target.querySelector('button[type="submit"]');
        await withButtonBusy(submitBtn, editingPatientId ? 'Saving…' : 'Registering…', async () => {
            try {
                const res = await window.UnicareBackend.upsertPatient({
                    patientId: editingPatientId || null,
                    fullName,
                    dob,
                    sex,
                    civilStatus,
                    mobile,
                    address,
                    emergencyContact,
                    philhealthPin,
                    discountCategory,
                    discountIdNo,
                    bloodType,
                    allergies,
                    remarks
                });
                const wasEdit = Boolean(editingPatientId);
                const savedPtId = res?.patient_id || res?.id;
                await closeTopLayer(document.getElementById('patient-modal'));
                await refreshFromSupabase();
                if (!wasEdit && savedPtId) {
                    const admitSel = document.getElementById('admit-patient-select');
                    const appSel = document.getElementById('app-patient-select');
                    if (admitSel) { admitSel.value = String(savedPtId); syncSearchableCombo('admit-patient-select'); syncSelectedAdmitPatientPreview(); }
                    if (appSel) { appSel.value = String(savedPtId); syncSearchableCombo('app-patient-select'); syncSelectedOpdPatientPreview(); }
                }
                showAlert(wasEdit
                    ? `MPI Updated: Saved profile for ${res.full_name || fullName} (${res.mrn || ''}).`
                    : `MPI Registered: ${res.full_name || fullName} assigned ${res.mrn}.`);
            } catch (err) {
                showAlert(`MPI Error: ${err.message || 'Database rejected patient update.'}`, true);
            }
        });
        return;
    }

    if (editingPatientId) {
        const pt = findPatientById(editingPatientId);
        if (!pt) return;
        const before = { fullName: pt.fullName, discountCategory: pt.discountCategory, philhealthPin: pt.philhealthPin };
        Object.assign(pt, {
            fullName, dob, sex, civilStatus, mobile, address,
            emergencyContact, philhealthPin, discountCategory, discountIdNo, bloodType, allergies,
            dataPrivacyConsentAt: pt.dataPrivacyConsentAt || new Date().toISOString()
        });
        ledgers.forEach(l => {
            if (l.patientId === pt.id && l.status === 'Active') {
                l.name = l.visitType === 'Walk-In OTC' ? l.name : pt.fullName;
            }
        });
        appointments.forEach(a => {
            if (a.patientId === pt.id) a.patient = pt.fullName;
        });
        rooms.forEach(r => r.beds.forEach(b => {
            if (b.status === 'Occupied' && ledgers.some(l => l.patientId === pt.id && l.status === 'Active' && l.bedId === b.id)) {
                b.patient = pt.fullName;
            }
        }));
        appendAuditLog({
            module: 'MPI Patients',
            action: 'UPDATE_PATIENT',
            entityType: 'patient',
            entityId: pt.mrn,
            summary: `Updated MPI demographics for ${pt.fullName} (${pt.mrn}).`,
            beforeData: before,
            afterData: { fullName, discountCategory, philhealthPin },
            remarks: remarks || 'Patient profile updated.'
        });
        closeTopLayer(document.getElementById('patient-modal'));
        refreshAllOperationalViews();
        showAlert(`MPI Updated: Saved profile for ${pt.fullName} (${pt.mrn}).`);
        return;
    }

    const id = nextPatientId++;
    const mrn = `PT-2026-${String(id).padStart(4, '0')}`;
    const newPt = {
        id,
        mrn,
        fullName,
        dob,
        sex,
        civilStatus,
        mobile,
        address,
        emergencyContact,
        philhealthPin,
        discountCategory,
        discountIdNo,
        bloodType,
        allergies,
        dataPrivacyConsentAt: new Date().toISOString(),
        isActive: true,
        createdAt: new Date().toISOString()
    };
    patients.push(newPt);
    appendAuditLog({
        module: 'MPI Patients',
        action: 'CREATE_PATIENT',
        entityType: 'patient',
        entityId: mrn,
        summary: `Registered new MPI patient ${fullName} (${mrn}).`,
        afterData: { mrn, fullName, discountCategory, philhealthPin },
        remarks: remarks || 'New MPI registration.'
    });
    closeTopLayer(document.getElementById('patient-modal'));
    refreshAllOperationalViews();

    const admitSel = document.getElementById('admit-patient-select');
    const appSel = document.getElementById('app-patient-select');
    if (admitSel) { admitSel.value = String(newPt.id); syncSearchableCombo('admit-patient-select'); syncSelectedAdmitPatientPreview(); }
    if (appSel) { appSel.value = String(newPt.id); syncSearchableCombo('app-patient-select'); syncSelectedOpdPatientPreview(); }
    showAlert(`MPI Registered: ${fullName} assigned ${mrn}.`);
}

function togglePatientActiveStatus(patientId) {
    const pt = findPatientById(patientId);
    if (!pt) return;
    const willDeactivate = pt.isActive !== false;
    const activeLedgers = ledgers.filter(l => l.patientId === pt.id && l.status === 'Active');
    if (willDeactivate && activeLedgers.length > 0) {
        showAlert(`MPI Guardrail: Cannot deactivate ${pt.fullName} (${pt.mrn}) while ${activeLedgers.length} active encounter/billing ledger(s) remain open.`, true);
        return;
    }
    openConfirmModal({
        title: willDeactivate ? 'Deactivate Patient Record' : 'Reactivate Patient Record',
        subtitle: `${pt.fullName} (${pt.mrn})`,
        message: willDeactivate
            ? 'Soft-deactivating hides this patient from new admissions and bookings while preserving all historical invoices and audit trails.'
            : 'Reactivating restores this patient to active Master Patient Index lookups.',
        confirmLabel: willDeactivate ? 'Confirm Deactivation' : 'Reactivate Patient',
        tone: willDeactivate ? 'danger' : 'primary',
        metaRows: [
            { label: 'MRN', value: pt.mrn },
            { label: 'Patient Name', value: pt.fullName },
            { label: 'Current Status', value: willDeactivate ? 'Active' : 'Deactivated' }
        ],
        onConfirm: async () => {
            if (isSupabaseLive()) {
                try {
                    await window.UnicareBackend.togglePatientActiveStatus(pt.id, !willDeactivate, 'MPI lifecycle status toggled.');
                    await refreshFromSupabase();
                    showAlert(`MPI ${willDeactivate ? 'Deactivated' : 'Reactivated'}: ${pt.fullName} (${pt.mrn}).`);
                } catch (err) {
                    showAlert(`MPI Guardrail: ${err.message || 'Unable to change patient status.'}`, true);
                }
                return;
            }
            pt.isActive = !willDeactivate;
            appendAuditLog({
                module: 'MPI Patients',
                action: willDeactivate ? 'DEACTIVATE_PATIENT' : 'REACTIVATE_PATIENT',
                entityType: 'patient',
                entityId: pt.mrn,
                summary: `${willDeactivate ? 'Deactivated' : 'Reactivated'} MPI record ${pt.fullName} (${pt.mrn}).`,
                remarks: 'MPI lifecycle status toggled.'
            });
            refreshAllOperationalViews();
            showAlert(`MPI ${willDeactivate ? 'Deactivated' : 'Reactivated'}: ${pt.fullName} (${pt.mrn}).`);
        }
    });
}
