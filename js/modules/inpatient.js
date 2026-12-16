/**
 * UNICARE Module — Inpatient Wards (IPD) — Bed Allocation, Isolation Lock & Bed Transfer CRUD
 */
/* ============================================================================
   3. MODULE 1: MULTI-BED WARD ALLOCATION, ISOLATION LOCK & BED TRANSFER
   ============================================================================ */
let transferringBedId = null;

function setRoomFilter(filter) {
    roomActiveFilter = filter;
    syncTablistSelection(
        ['room-tab-all', 'room-tab-Contagious', 'room-tab-Non-Contagious'],
        `room-tab-${filter}`
    );
    renderBeds();
}

function getSuggestedSpecialist(contagious, illness) {
    if (contagious === 'Contagious') return 'Dr. Antonio Luna';
    switch (illness) {
        case 'Cardiovascular Disease': return 'Dr. Emily Santos';
        case 'General Surgery': return 'Dr. Marcus Cruz';
        case 'Pediatric Care': return 'Dr. Sofia Reyes';
        case 'OB-GYN / Maternity': return 'Dr. Carmela Mendoza';
        case 'Internal Medicine':
        default: return 'Dr. Antonio Luna';
    }
}

function syncSuggestedAdmissionDoctor() {
    const contagious = document.getElementById('admit-contagious')?.value;
    const illness = document.getElementById('admit-illness')?.value;
    const docSelect = document.getElementById('admit-doctor-select');
    if (!docSelect) return;
    const suggested = getSuggestedSpecialist(contagious, illness);
    if (Array.from(docSelect.options).some(o => o.value === suggested)) {
        docSelect.value = suggested;
        syncFieldAria(docSelect, false);
        if (typeof syncSearchableCombo === 'function') syncSearchableCombo('admit-doctor-select');
    }
}

function syncAdmissionIllnessOptions() {
    const contagiousEl = document.getElementById('admit-contagious');
    const illnessSelect = document.getElementById('admit-illness');
    if (!contagiousEl || !illnessSelect) return;
    const options = ILLNESS_BY_CONTAGIOUS[contagiousEl.value] || [];
    illnessSelect.innerHTML = options.map(ill => `<option value="${escapeHtml(ill)}">${escapeHtml(ill)}</option>`).join('');
    updateAdmitBedDropdown(true);
}

function populateBedOptionsForSelect(bedSelect, contagious, illness, excludeOccupied = true) {
    if (!bedSelect) return;
    bedSelect.innerHTML = '';
    rooms.forEach(room => {
        const isolationMatch = room.contagiousStatus === contagious;
        const illnessMatch = room.allowedIllnesses.includes(illness);
        const raTag = room.ra9439Covered === false ? 'Private Suite (RA 9439 Excl.)' : 'RA 9439 Covered';

        room.beds.forEach(bed => {
            const opt = document.createElement('option');
            opt.value = bed.id;
            const isOcc = bed.status === 'Occupied';
            const isHkp = bed.status === 'Housekeeping';
            let lockReason = '';

            if (!isolationMatch) {
                lockReason = ` [LOCKED - ${room.contagiousStatus.toUpperCase()} ONLY]`;
            } else if (!illnessMatch) {
                lockReason = ` [LOCKED - ${room.type.toUpperCase()} WING]`;
            } else if (excludeOccupied && isOcc) {
                lockReason = ` [OCCUPIED by ${bed.patient}]`;
            } else if (excludeOccupied && isHkp) {
                lockReason = ' [HOUSEKEEPING - CLEANING]';
            }

            opt.textContent = `${room.room} • ${bed.label} (${room.type} • ${fmtPeso(room.rate)}/day)${lockReason}`;
            opt.dataset.sub = `${raTag} • Allowed: ${room.allowedIllnesses.join(', ')}`;
            opt.dataset.badge = lockReason ? (isOcc ? 'Occupied' : (isHkp ? 'Housekeeping' : 'Locked')) : 'Available';
            if (lockReason) opt.disabled = true;
            bedSelect.appendChild(opt);
        });
    });

    const firstValid = Array.from(bedSelect.options).find(o => !o.disabled);
    if (firstValid) {
        bedSelect.value = firstValid.value;
    } else {
        const emptyOpt = document.createElement('option');
        emptyOpt.value = '';
        emptyOpt.textContent = 'No compatible available beds in this wing';
        emptyOpt.selected = true;
        bedSelect.prepend(emptyOpt);
    }
}

function updateAdmitBedDropdown(syncDoctor = true) {
    const contagious = document.getElementById('admit-contagious')?.value;
    const illness = document.getElementById('admit-illness')?.value;
    const bedSelect = document.getElementById('admit-bed-select');
    if (!bedSelect || !contagious) return;

    populateBedOptionsForSelect(bedSelect, contagious, illness, true);
    syncFieldAria(bedSelect, false);
    if (typeof syncSearchableCombo === 'function') syncSearchableCombo('admit-bed-select');
    if (syncDoctor) syncSuggestedAdmissionDoctor();
}

function renderBeds() {
    const bedGrid = document.getElementById('bed-grid');
    if (!bedGrid) return;
    bedGrid.innerHTML = '';

    const allTab = document.getElementById('room-tab-all');
    if (allTab) allTab.textContent = `All (${rooms.length} Rooms)`;

    const canTransfer = ['Front Desk & Admissions Staff', 'Hospital Administrator'].includes(currentRole);
    const canClearance = ['Attending Physician / Clinical', 'Hospital Administrator', 'Hospital Pharmacist'].includes(currentRole);

    const filteredRooms = rooms.filter(r => roomActiveFilter === 'all' || r.contagiousStatus === roomActiveFilter);

    filteredRooms.forEach(room => {
        const isContagious = room.contagiousStatus === 'Contagious';
        const occCount = room.beds.filter(b => b.status === 'Occupied').length;
        const raChip = room.ra9439Covered === false
            ? '<span class="chip chip-amber">Private • RA 9439 Excl.</span>'
            : '<span class="chip chip-green">Ward • RA 9439 Covered</span>';

        const slotsHtml = room.beds.map(b => {
            const occ = b.status === 'Occupied';
            const isHkp = b.status === 'Housekeeping';
            const shortLabel = String(b.label || '').replace(/^Bed\s+/i, '');
            const activeLedger = occ
                ? ledgers.find(l => l.visitType === 'Inpatient' && l.status === 'Active' && l.bedId === b.id)
                : null;
            let actionsHtml = '';
            if (occ && activeLedger) {
                actionsHtml = `<div class="flex items-center gap-1 shrink-0">
                    ${canTransfer ? `<button type="button" onclick="openBedTransferModal(${b.id})" class="uc-pill-act" aria-label="Transfer or edit admission for ${escapeHtml(b.patient)}">Transfer</button>` : ''}
                    ${canClearance ? `<button type="button" onclick="switchView('clearances')" class="uc-pill-act uc-pill-act-amber" aria-label="View discharge clearance for ${escapeHtml(b.patient)}">Clear</button>` : ''}
                   </div>`;
            } else if (isHkp && canTransfer) {
                actionsHtml = `<button type="button" onclick="clearBedHousekeeping(${b.id})" class="uc-pill-act" aria-label="Mark ${escapeHtml(b.label)} clean and available">Mark Clean</button>`;
            }
            const statusBadgeClass = occ ? 'wi-badge-occ' : (isHkp ? 'wi-badge-hkp' : 'wi-badge-open');
            const statusBadgeText = occ ? 'OCC' : (isHkp ? 'HKP' : 'OPEN');

            return `
                <div class="wi-bed-slot">
                    <div class="wi-bed-main">
                        <svg class="ic wi-bed-ic" data-ic="kpiBed" aria-hidden="true"></svg>
                        <span class="wi-bed-text">
                            <span class="wi-bed-lbl"><span class="visually-hidden">Bed </span>${escapeHtml(shortLabel)}${occ || isHkp ? ':' : ''}</span>${occ ? ` <span class="wi-bed-pt">${escapeHtml(b.patient)}</span>` : (isHkp ? ' <span class="wi-bed-pt text-amber-800">Sanitizing</span>' : '')}
                        </span>
                    </div>
                    ${actionsHtml}
                    <span class="font-data shrink-0 ${statusBadgeClass}">${statusBadgeText}</span>
                </div>`;
        }).join('');

        const card = document.createElement('article');
        card.className = `wi-room ${isContagious ? 'wi-room-contagious' : 'wi-room-noncontagious'}`;

        card.innerHTML = `
            <div class="space-y-3">
                <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                        <p class="wi-room-title">${escapeHtml(room.room)} <span class="font-data">(${occCount}/${room.beds.length})</span></p>
                        <p class="wi-room-type">${escapeHtml(room.type)}</p>
                    </div>
                    <span class="chip shrink-0 ${isContagious ? 'wi-chip-red' : 'wi-chip-green'}">${escapeHtml(room.contagiousStatus)}</span>
                </div>
                <div class="flex flex-wrap items-center justify-between gap-1">${raChip}</div>
                <p class="wi-room-wing">Wing: ${escapeHtml(room.allowedIllnesses.join(' • '))}</p>
                <div class="wi-bed-list">${slotsHtml}</div>
            </div>
            <div class="wi-rate-row">
                <span class="wi-rate-lbl">Daily Rate</span>
                <span class="wi-rate-val font-data">${fmtPeso(room.rate)}</span>
            </div>`;
        bedGrid.appendChild(card);
    });

    paintIcons(bedGrid);
    updateAdmitBedDropdown(false);
}

async function handleAdmitPatient(e) {
    e.preventDefault();
    if (!validateFormControls(e.target)) return;

    const ptSel = document.getElementById('admit-patient-select');
    const pt = typeof findPatientById === 'function' ? findPatientById(ptSel?.value) : null;
    if (!pt) {
        if (ptSel) {
            ptSel.setCustomValidity('Select an existing patient from the Master Patient Index.');
            validateFormControls(e.target);
        }
        showAlert('Admission Error: Select a registered patient from MPI first.', true);
        return;
    }

    const activeIpSamePt = ledgers.find(l => l.visitType === 'Inpatient' && l.status === 'Active' && l.patientId === pt.id);
    if (activeIpSamePt) {
        showAlert(`Admission Guardrail: ${pt.fullName} (${pt.mrn}) is already actively admitted at ${activeIpSamePt.originLabel}.`, true);
        return;
    }

    const name = pt.fullName;
    const contagiousStatus = document.getElementById('admit-contagious').value;
    const illnessCategory = document.getElementById('admit-illness').value;
    const bedId = parseInt(document.getElementById('admit-bed-select').value, 10);
    const doctor = document.getElementById('admit-doctor-select').value;
    const chiefComplaint = document.getElementById('admit-complaint')?.value.trim() || `${illnessCategory} confinement`;
    const admissionIcd10 = document.getElementById('admit-icd10')?.value.trim() || 'Z04.9';
    const remarks = document.getElementById('admit-remarks')?.value.trim() || '';

    const match = findBedAndRoom(bedId);
    if (!match) {
        showAlert('Admission Error: Please select a valid compatible bed.', true);
        return;
    }

    const { room, bed } = match;
    if (room.contagiousStatus !== contagiousStatus) {
        showAlert(`Isolation Hard Block: Cannot place a ${contagiousStatus} patient into ${room.room} (${room.contagiousStatus} Wing)!`, true);
        return;
    }
    if (!room.allowedIllnesses.includes(illnessCategory)) {
        showAlert(`Disease Wing Hard Block: ${room.room} (${room.type}) does not accept ${illnessCategory} cases!`, true);
        return;
    }
    if (bed.status !== 'Available') {
        const reason = bed.status === 'Housekeeping' ? 'still undergoing Housekeeping sanitization' : `already occupied by ${bed.patient}`;
        showAlert(`Hard Block Error: ${room.room} (${bed.label}) is ${reason}!`, true);
        return;
    }

    if (isSupabaseLive()) {
        const submitBtn = document.querySelector('#admit-form button[type="submit"]');
        await withButtonBusy(submitBtn, 'Admitting…', async () => {
            try {
                await window.UnicareBackend.admitInpatient({
                    patientName: name,
                    contagiousStatus,
                    illnessCategory,
                    bedId,
                    doctorName: doctor,
                    patientId: pt.id,
                    chiefComplaint,
                    admissionIcd10,
                    remarks
                });
                document.getElementById('admit-form').reset();
                await refreshFromSupabase();
                syncSelectedAdmitPatientPreview();
                showAlert(`Admission Verified: ${name} (${pt.mrn}) assigned to ${room.room} (${bed.label}).`);
            } catch (err) {
                showAlert(`Admission Error: ${err.message || 'Database rejected admission.'}`, true);
            }
        });
        return;
    }

    occupyBed(bed, name, illnessCategory);
    const newLedger = {
        id: nextLedgerId++,
        createdAt: new Date().toISOString(),
        visitType: "Inpatient",
        patientId: pt.id,
        mrn: pt.mrn,
        name,
        contagiousStatus,
        illnessCategory,
        chiefComplaint,
        admissionIcd10,
        bedId: bed.id,
        originLabel: `${room.room} • ${bed.label}`,
        doctorName: doctor,
        doctorFee: DOCTOR_FEES[doctor] || 1200,
        days: 1,
        bedTransfers: [],
        pharmacyItems: [],
        dischargeClearances: {
            clinical: { status: 'Pending', byName: null, byRole: null, prcLicense: null, remarks: '', at: null },
            pharmacy: { status: 'Pending', byName: null, byRole: null, remarks: '', at: null },
            billing: { status: 'Pending', byName: null, byRole: null, remarks: '', at: null }
        },
        status: "Active"
    };
    ledgers.push(newLedger);

    appendAuditLog({
        module: 'Inpatient',
        action: 'ADMIT_INPATIENT',
        entityType: 'admission',
        entityId: `LEDGER-${newLedger.id}`,
        summary: `Admitted ${name} (${pt.mrn}) to ${room.room} • ${bed.label} under ${doctor}.`,
        afterData: { bedId: bed.id, contagiousStatus, illnessCategory, admissionIcd10 },
        remarks: remarks || chiefComplaint
    });

    showAlert(`Admission Verified: ${name} (${pt.mrn} • ${contagiousStatus}) assigned to ${room.room} (${bed.label}) under ${doctor}.`);

    document.getElementById('admit-form').reset();
    syncSelectedAdmitPatientPreview();
    syncAdmissionIllnessOptions();
    refreshAllOperationalViews();
}

async function clearBedHousekeeping(bedId) {
    if (!['Front Desk & Admissions Staff', 'Hospital Administrator'].includes(currentRole)) {
        showAlert('Access Restricted: Only Front Desk / Admissions or Administrator can clear Housekeeping turnover.', true);
        return;
    }
    const match = findBedAndRoom(bedId);
    if (!match || match.bed.status !== 'Housekeeping') return;
    if (isSupabaseLive()) {
        try {
            await window.UnicareBackend.clearBedHousekeeping(bedId);
            await refreshFromSupabase();
            showAlert(`Bed Ready: ${match.room.room} • ${match.bed.label} is now Available for admission.`);
        } catch (err) {
            showAlert(`Housekeeping Error: ${err.message || 'Unable to clear bed.'}`, true);
        }
        return;
    }
    markBedAvailable(match.bed);
    appendAuditLog({
        module: 'Inpatient',
        action: 'BED_HOUSEKEEPING_CLEARED',
        entityType: 'bed',
        entityId: `BED-${match.bed.id}`,
        summary: `Sanitized & released ${match.room.room} • ${match.bed.label} back to Available.`,
        beforeData: { status: 'Housekeeping' },
        afterData: { status: 'Available' },
        remarks: 'Housekeeping disinfection protocol completed.'
    });
    refreshAllOperationalViews();
    showAlert(`Bed Ready: ${match.room.room} • ${match.bed.label} is now Available for admission.`);
}

function syncTransferIllnessAndBeds() {
    const contagious = document.getElementById('transfer-contagious')?.value;
    const illnessSel = document.getElementById('transfer-illness');
    const bedSel = document.getElementById('transfer-bed-select');
    if (!contagious || !illnessSel || !bedSel) return;
    const prevIll = illnessSel.value;
    const opts = ILLNESS_BY_CONTAGIOUS[contagious] || [];
    illnessSel.innerHTML = opts.map(ill => `<option value="${escapeHtml(ill)}">${escapeHtml(ill)}</option>`).join('');
    if (opts.includes(prevIll)) illnessSel.value = prevIll;
    populateBedOptionsForSelect(bedSel, contagious, illnessSel.value, true);
}

function openBedTransferModal(bedId) {
    const match = findBedAndRoom(bedId);
    if (!match || match.bed.status !== 'Occupied') return;
    const ledger = ledgers.find(l => l.visitType === 'Inpatient' && l.status === 'Active' && l.bedId === bedId);
    if (!ledger) return;

    transferringBedId = bedId;
    const modal = document.getElementById('transfer-bed-modal');
    const form = document.getElementById('transfer-bed-form');
    if (!modal || !form) return;

    form.reset();
    form.querySelectorAll('input, select, textarea').forEach(el => {
        el.setCustomValidity('');
        el.classList.remove('user-invalid-fallback', 'user-valid-fallback');
        syncFieldAria(el, false);
    });

    document.getElementById('transfer-modal-sub').textContent = `${ledger.name} (${ledger.mrn || 'IPD'}) • Currently in ${ledger.originLabel}`;
    document.getElementById('transfer-contagious').value = ledger.contagiousStatus || 'Non-Contagious';
    syncTransferIllnessAndBeds();
    document.getElementById('transfer-illness').value = ledger.illnessCategory;
    populateBedOptionsForSelect(document.getElementById('transfer-bed-select'), ledger.contagiousStatus, ledger.illnessCategory, true);
    document.getElementById('transfer-doctor-select').value = ledger.doctorName || DOCTORS[0].name;
    document.getElementById('transfer-icd10').value = ledger.admissionIcd10 || '';
    const priorDaysEl = document.getElementById('transfer-prior-days');
    if (priorDaysEl) priorDaysEl.value = String(ledger.days || 1);
    document.getElementById('transfer-remarks').value = '';

    openNativeDialog(modal);
    requestAnimationFrame(() => document.getElementById('transfer-bed-select')?.focus());
}

async function handleBedTransfer(e) {
    e.preventDefault();
    if (!validateFormControls(e.target)) return;

    const oldMatch = findBedAndRoom(transferringBedId);
    const ledger = ledgers.find(l => l.visitType === 'Inpatient' && l.status === 'Active' && l.bedId === transferringBedId);
    if (!oldMatch || !ledger) return;

    const newContagious = document.getElementById('transfer-contagious').value;
    const newIllness = document.getElementById('transfer-illness').value;
    const newBedId = parseInt(document.getElementById('transfer-bed-select').value, 10);
    const newDoctor = document.getElementById('transfer-doctor-select').value;
    const newIcd = document.getElementById('transfer-icd10').value.trim();
    const priorDays = Math.max(0, parseInt(document.getElementById('transfer-prior-days')?.value, 10) || 0);
    const remarks = document.getElementById('transfer-remarks').value.trim();

    const newMatch = findBedAndRoom(newBedId);
    if (!newMatch) {
        showAlert('Transfer Error: Choose an available compatible bed.', true);
        return;
    }
    if (newMatch.room.contagiousStatus !== newContagious || !newMatch.room.allowedIllnesses.includes(newIllness)) {
        showAlert(`Transfer Isolation Block: ${newMatch.room.room} does not accept ${newContagious} • ${newIllness}.`, true);
        return;
    }
    if (newMatch.bed.status !== 'Available' && newMatch.bed.id !== oldMatch.bed.id) {
        showAlert(`Transfer Error: ${newMatch.bed.label} is currently ${newMatch.bed.status}.`, true);
        return;
    }

    if (isSupabaseLive()) {
        const submitBtn = e.target.querySelector('button[type="submit"]');
        await withButtonBusy(submitBtn, 'Transferring…', async () => {
            try {
                await window.UnicareBackend.transferIpdBed({
                    billingLedgerId: ledger.id,
                    newContagiousStatus: newContagious,
                    newIllnessCategory: newIllness,
                    newBedId,
                    newDoctorName: newDoctor,
                    newIcd10: newIcd || null,
                    priorDays,
                    remarks
                });
                await closeTopLayer(document.getElementById('transfer-bed-modal'));
                await refreshFromSupabase();
                showAlert(`Transfer Complete: ${ledger.name} moved to ${newMatch.room.room} • ${newMatch.bed.label} under ${newDoctor}.`);
            } catch (err) {
                showAlert(`Transfer Error: ${err.message || 'Database rejected bed transfer.'}`, true);
            }
        });
        return;
    }

    const prevOrigin = ledger.originLabel;
    if (newMatch.bed.id !== oldMatch.bed.id) {
        if (!Array.isArray(ledger.bedTransfers)) ledger.bedTransfers = [];
        ledger.bedTransfers.push({
            fromBedId: oldMatch.bed.id,
            fromRoom: oldMatch.room.room,
            fromLabel: oldMatch.bed.label,
            fromType: oldMatch.room.type,
            fromRate: oldMatch.room.rate,
            daysInFromBed: priorDays,
            toBedId: newMatch.bed.id,
            toRoom: newMatch.room.room,
            toLabel: newMatch.bed.label,
            transferredAt: formatSettlementDate(new Date()),
            reason: remarks,
            by: currentUsername
        });
        ledger.days = 1;
        releaseBed(oldMatch.bed, true);
        occupyBed(newMatch.bed, ledger.name, newIllness);
        ledger.bedId = newMatch.bed.id;
        ledger.originLabel = `${newMatch.room.room} • ${newMatch.bed.label}`;
    } else {
        oldMatch.bed.illness = newIllness;
    }

    ledger.contagiousStatus = newContagious;
    ledger.illnessCategory = newIllness;
    ledger.doctorName = newDoctor;
    ledger.doctorFee = DOCTOR_FEES[newDoctor] || ledger.doctorFee;
    if (newIcd) ledger.admissionIcd10 = newIcd;

    appendAuditLog({
        module: 'Inpatient',
        action: 'TRANSFER_INPATIENT_BED',
        entityType: 'admission',
        entityId: `LEDGER-${ledger.id}`,
        summary: `Transferred ${ledger.name} (${prevOrigin} → ${ledger.originLabel}, frozen prior ${priorDays}d @ ${fmtPeso(oldMatch.room.rate)}, old bed → Housekeeping).`,
        beforeData: { origin: prevOrigin, rate: oldMatch.room.rate, days: priorDays },
        afterData: { origin: ledger.originLabel, rate: newMatch.room.rate, doctor: newDoctor, illness: newIllness },
        remarks
    });

    closeTopLayer(document.getElementById('transfer-bed-modal'));
    refreshAllOperationalViews();
    showAlert(`Transfer Complete: ${ledger.name} moved to ${ledger.originLabel} under ${newDoctor}.`);
}
