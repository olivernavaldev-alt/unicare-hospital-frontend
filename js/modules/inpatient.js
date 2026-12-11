/**
 * UNICARE Module — Inpatient Wards (IPD) — Bed Allocation & Isolation Lock
 */
/* ============================================================================
   3. MODULE 1: MULTI-BED WARD ALLOCATION & ISOLATION LOCK
   ============================================================================ */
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
        case 'Pediatric Care':
        case 'OB-GYN / Maternity': return 'Dr. Sofia Reyes';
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
    }
}

function syncAdmissionIllnessOptions() {
    const contagious = document.getElementById('admit-contagious').value;
    const illnessSelect = document.getElementById('admit-illness');
    const options = ILLNESS_BY_CONTAGIOUS[contagious] || [];
    illnessSelect.innerHTML = options.map(ill => `<option value="${escapeHtml(ill)}">${escapeHtml(ill)}</option>`).join('');
    updateAdmitBedDropdown(true);
}

function updateAdmitBedDropdown(syncDoctor = true) {
    const contagious = document.getElementById('admit-contagious').value;
    const illness = document.getElementById('admit-illness').value;
    const bedSelect = document.getElementById('admit-bed-select');
    bedSelect.innerHTML = '';

    rooms.forEach(room => {
        const isolationMatch = room.contagiousStatus === contagious;
        const illnessMatch = room.allowedIllnesses.includes(illness);

        room.beds.forEach(bed => {
            const opt = document.createElement('option');
            opt.value = bed.id;
            const isOcc = bed.status === 'Occupied';
            let lockReason = '';

            if (!isolationMatch) {
                lockReason = ` [LOCKED - ${room.contagiousStatus.toUpperCase()} ONLY]`;
            } else if (!illnessMatch) {
                lockReason = ` [LOCKED - ${room.type.toUpperCase()} WING]`;
            } else if (isOcc) {
                lockReason = ` [OCCUPIED by ${bed.patient}]`;
            }

            opt.textContent = `${room.room} • ${bed.label} (${room.type} • ${fmtPeso(room.rate)}/day)${lockReason}`;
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
    syncFieldAria(bedSelect, false);
    if (syncDoctor) syncSuggestedAdmissionDoctor();
}

function renderBeds() {
    const bedGrid = document.getElementById('bed-grid');
    bedGrid.innerHTML = '';

    const allTab = document.getElementById('room-tab-all');
    if (allTab) allTab.textContent = `All (${rooms.length} Rooms)`;

    const filteredRooms = rooms.filter(r => roomActiveFilter === 'all' || r.contagiousStatus === roomActiveFilter);

    filteredRooms.forEach(room => {
        const isContagious = room.contagiousStatus === 'Contagious';
        const occCount = room.beds.filter(b => b.status === 'Occupied').length;

        const slotsHtml = room.beds.map(b => {
            const occ = b.status === 'Occupied';
            const shortLabel = String(b.label || '').replace(/^Bed\s+/i, '');
            return `
                <div class="wi-bed-slot">
                    <div class="wi-bed-main">
                        <svg class="ic wi-bed-ic" data-ic="kpiBed" aria-hidden="true"></svg>
                        <span class="wi-bed-text">
                            <span class="wi-bed-lbl"><span class="visually-hidden">Bed </span>${escapeHtml(shortLabel)}${occ ? ':' : ''}</span>${occ ? ` <span class="wi-bed-pt">${escapeHtml(b.patient)}</span>` : ''}
                        </span>
                    </div>
                    <span class="font-data shrink-0 ${occ ? 'wi-badge-occ' : 'wi-badge-open'}">${occ ? 'OCC' : 'OPEN'}</span>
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
    const name = document.getElementById('admit-name').value.trim();
    const contagiousStatus = document.getElementById('admit-contagious').value;
    const illnessCategory = document.getElementById('admit-illness').value;
    const bedId = parseInt(document.getElementById('admit-bed-select').value, 10);
    const doctor = document.getElementById('admit-doctor-select').value;

    const match = findBedAndRoom(bedId);
    if (!match) {
        showAlert('Admission Error: Please select a valid compatible bed.', true);
        return;
    }

    const { room, bed } = match;

    // Hard-lock validations (Isolation status, Illness wing, and Bed occupancy)
    if (room.contagiousStatus !== contagiousStatus) {
        showAlert(`Isolation Hard Block: Cannot place a ${contagiousStatus} patient into ${room.room} (${room.contagiousStatus} Wing)!`, true);
        return;
    }
    if (!room.allowedIllnesses.includes(illnessCategory)) {
        showAlert(`Disease Wing Hard Block: ${room.room} (${room.type}) does not accept ${illnessCategory} cases!`, true);
        return;
    }
    if (bed.status === 'Occupied') {
        showAlert(`Hard Block Error: ${room.room} (${bed.label}) is already occupied by ${bed.patient}!`, true);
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
                    doctorName: doctor
                });
                document.getElementById('admit-form').reset();
                await refreshFromSupabase();
                showAlert(`Admission Verified: ${name} (${contagiousStatus} • ${illnessCategory}) assigned to ${room.room} (${bed.label}) under ${doctor}.`);
            } catch (err) {
                showAlert(`Admission Error: ${err.message || 'Database rejected admission.'}`, true);
            }
        });
        return;
    }

    occupyBed(bed, name, illnessCategory);

    ledgers.push({
        id: nextLedgerId++,
        createdAt: new Date().toISOString(),
        visitType: "Inpatient",
        name,
        contagiousStatus,
        illnessCategory,
        bedId: bed.id,
        originLabel: `${room.room} • ${bed.label}`,
        doctorName: doctor,
        doctorFee: DOCTOR_FEES[doctor] || 600,
        days: 1,
        pharmacyItems: [],
        status: "Active"
    });

    showAlert(`Admission Verified: ${name} (${contagiousStatus} • ${illnessCategory}) assigned to ${room.room} (${bed.label}) under ${doctor}.`);

    document.getElementById('admit-form').reset();
    syncAdmissionIllnessOptions();
    renderBeds();
    renderPharmacy();
    renderBillingOptions();
    updateDashboardMetrics();
}
