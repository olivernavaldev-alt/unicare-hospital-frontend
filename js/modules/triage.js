/**
 * UNICARE Module — Outpatient Triage (OPD) — MPI Intake, Booking, Reschedule & Cancellation
 */
/* ============================================================================
   5. MODULE 3: OUTPATIENT TRIAGE, APPOINTMENT BOOKING & CANCELLATION CRUD
   ============================================================================ */
let activeOpdAction = { ledgerId: null, mode: 'cancel' };

function syncOpdUrgentBanner() {
    const prio = document.getElementById('app-priority')?.value || 'Routine';
    const banner = document.getElementById('opd-urgent-er-banner');
    if (banner) banner.classList.toggle('hidden', prio !== 'Urgent');
}

function setTriageQueueFilter(statusFilter) {
    triageActiveFilter = statusFilter;
    syncTablistSelection(
        ['triage-tab-Active', 'triage-tab-History'],
        statusFilter === 'Active' ? 'triage-tab-Active' : 'triage-tab-History'
    );
    renderTriage();
}

function syncTriageSlotHints() {
    const doctor = document.getElementById('app-doctor')?.value;
    const targetDate = document.getElementById('app-date')?.value || addDaysToTodayIso(0);
    const slotSelect = document.getElementById('app-timeslot');
    if (!doctor || !slotSelect) return;

    const activeApps = getActiveAppointments().filter(a => (a.date || addDaysToTodayIso(0)) === targetDate);
    Array.from(slotSelect.options).forEach(opt => {
        const slot = opt.value;
        const booked = activeApps.filter(a => a.doctor === doctor && a.time === slot).length;
        const isFull = booked >= 3;
        opt.disabled = isFull;
        opt.textContent = isFull ? `${slot} (FULL 3/3)` : `${slot} (${booked}/3 booked)`;
    });
    if (slotSelect.selectedOptions[0]?.disabled) {
        const firstOpen = Array.from(slotSelect.options).find(o => !o.disabled);
        if (firstOpen) slotSelect.value = firstOpen.value;
    }
    slotSelect.setCustomValidity('');
}

function renderTriage() {
    const list = document.getElementById('appointments-list');
    if (!list) return;
    list.innerHTML = '';

    const activeApps = getActiveAppointments();
    const closedApps = appointments.filter(a => a.status === 'Cancelled' || a.status === 'Settled');
    const queueCountEl = document.getElementById('triage-queue-count');
    if (queueCountEl) {
        const cancelledCount = appointments.filter(a => a.status === 'Cancelled').length;
        queueCountEl.textContent = `${activeApps.length} Queued • ${cancelledCount} Cancelled`;
    }

    const tabActive = document.getElementById('triage-tab-Active');
    const tabHist = document.getElementById('triage-tab-History');
    if (tabActive) tabActive.textContent = `Active Queue (${activeApps.length})`;
    if (tabHist) tabHist.textContent = `Cancelled / Settled (${closedApps.length})`;

    const canMutate = ['Front Desk & Admissions Staff', 'Hospital Administrator'].includes(currentRole);
    const rows = triageActiveFilter === 'Active' ? activeApps : closedApps.slice().reverse();

    rows.forEach((app, i) => {
        const isActive = app.status === 'Active';
        const pos = isActive
            ? activeApps.slice(0, i + 1).filter(a => a.doctor === app.doctor && a.time === app.time && (a.date || addDaysToTodayIso(0)) === (app.date || addDaysToTodayIso(0))).length
            : 0;
        const statusChip = app.status === 'Active'
            ? `<span class="chip chip-green font-data">${escapeHtml(app.time)}</span>`
            : (app.status === 'Cancelled'
                ? `<span class="chip chip-red font-data">Cancelled</span>`
                : `<span class="chip chip-teal font-data">Settled</span>`);
        const prioBadge = app.priority && app.priority !== 'Routine'
            ? `<span class="chip chip-amber">${escapeHtml(app.priority)}</span>`
            : '';

        const actionsHtml = (isActive && canMutate)
            ? `<div class="flex items-center gap-1.5 mt-1.5 justify-end flex-wrap">
                <button type="button" onclick="openOpdActionModal(${app.ledgerId}, 'reschedule')" class="uc-pill-act">Reschedule</button>
                <button type="button" onclick="openOpdActionModal(${app.ledgerId}, 'cancel')" class="uc-pill-act uc-pill-act-danger">Cancel</button>
               </div>`
            : '';

        const subLine = app.status === 'Cancelled'
            ? `Cancelled by ${escapeHtml(app.cancelledBy || 'Staff')} • Reason: ${escapeHtml(app.cancellationReason || '—')}`
            : `${escapeHtml(app.doctor)} • ${escapeHtml(app.chiefComplaint || 'OPD Consult')}${app.vitals?.bp ? ` • BP ${escapeHtml(app.vitals.bp)}` : ''}`;

        const item = document.createElement('div');
        item.className = `p-3 rounded-2xl border ${app.status === 'Cancelled' ? 'border-red-200 bg-red-50/50' : 'border-brand-100 bg-brand-50/60'} flex items-center gap-3 shrink-0`;
        item.innerHTML = `
            ${avatar(app.patient, 40)}
            <div class="flex-1 min-w-0">
                <div class="flex items-center gap-1.5 flex-wrap">
                    <p class="font-semibold text-sm text-slate-800 truncate">${escapeHtml(app.patient)}</p>
                    ${app.mrn ? `<span class="text-[11px] font-data text-brand-700">${escapeHtml(app.mrn)}</span>` : ''}
                    ${prioBadge}
                </div>
                <p class="text-xs text-slate-500 truncate">${subLine}</p>
            </div>
            <div class="text-right shrink-0">
                ${statusChip}
                <p class="text-[11px] text-slate-400 mt-1 font-data">${isActive ? `${escapeHtml(app.date || addDaysToTodayIso(0))} • Q${pos}/3` : escapeHtml(app.cancelledAt || app.settledAt || '')}</p>
                ${actionsHtml}
            </div>`;
        list.appendChild(item);
    });

    if (!rows.length) {
        list.innerHTML = `<p class="text-xs italic text-slate-400">${triageActiveFilter === 'Active' ? 'No active consultations queued.' : 'No cancelled or settled consultations yet.'}</p>`;
    }
    syncTriageSlotHints();
}

async function handleBookAppointment(e) {
    e.preventDefault();
    const slotSelect = document.getElementById('app-timeslot');
    slotSelect.setCustomValidity('');
    if (!validateFormControls(e.target)) return;

    const ptSel = document.getElementById('app-patient-select');
    const pt = typeof findPatientById === 'function' ? findPatientById(ptSel?.value) : null;
    if (!pt) {
        if (ptSel) {
            ptSel.setCustomValidity('Select a registered patient from the Master Patient Index.');
            validateFormControls(e.target);
        }
        showAlert('Scheduling Error: Select a registered patient from MPI first.', true);
        return;
    }

    const patientName = pt.fullName;
    const doctor = document.getElementById('app-doctor').value;
    const dateVal = document.getElementById('app-date')?.value || addDaysToTodayIso(0);
    const time = slotSelect.value;
    const priority = document.getElementById('app-priority')?.value || 'Routine';
    const chiefComplaint = document.getElementById('app-complaint')?.value.trim() || 'Outpatient Consultation';
    const bp = document.getElementById('app-vitals-bp')?.value.trim() || '';
    const temp = document.getElementById('app-vitals-temp')?.value.trim() || '';

    const countAtSlot = getActiveAppointments().filter(
        a => a.doctor === doctor && a.time === time && (a.date || addDaysToTodayIso(0)) === dateVal
    ).length;
    if (countAtSlot >= 3) {
        slotSelect.setCustomValidity(`${doctor} at ${time} on ${dateVal} is full (3/3 patients). Choose another slot.`);
        validateFormControls(e.target);
        showAlert(`Scheduling Error: ${doctor} slot at ${time} has reached maximum capacity of 3 patients!`, true);
        return;
    }

    if (isSupabaseLive()) {
        const submitBtn = document.querySelector('#appointment-form button[type="submit"]');
        await withButtonBusy(submitBtn, 'Booking…', async () => {
            try {
                const res = await window.UnicareBackend.bookAppointment({
                    patientName,
                    doctorName: doctor,
                    timeSlot: time,
                    appointmentDate: dateVal,
                    patientId: pt.id,
                    priority,
                    chiefComplaint,
                    vitalsBp: bp,
                    vitalsTemp: temp
                });
                document.getElementById('appointment-form').reset();
                if (document.getElementById('app-date')) document.getElementById('app-date').value = addDaysToTodayIso(0);
                await refreshFromSupabase();
                syncOpdUrgentBanner();
                syncSelectedOpdPatientPreview();
                showAlert(`Appointment Confirmed: ${patientName} queued for ${doctor} at ${time} (Position ${res.queue_position}/3).`);
            } catch (err) {
                showAlert(`Scheduling Error: ${err.message || 'Database rejected appointment.'}`, true);
            }
        });
        return;
    }

    const docMeta = DOCTORS.find(d => d.name === doctor);
    const newLedgerId = nextLedgerId++;

    ledgers.push({
        id: newLedgerId,
        createdAt: new Date().toISOString(),
        visitType: "Outpatient",
        patientId: pt.id,
        mrn: pt.mrn,
        name: patientName,
        contagiousStatus: "Non-Contagious",
        illnessCategory: `${chiefComplaint} (${docMeta ? docMeta.spec : 'OPD'})`,
        bedId: null,
        originLabel: `Triage • ${dateVal} • ${time}`,
        doctorName: doctor,
        doctorFee: DOCTOR_FEES[doctor] || 1200,
        days: 0,
        pharmacyItems: [],
        status: "Active"
    });

    appointments.push({
        ledgerId: newLedgerId,
        patientId: pt.id,
        mrn: pt.mrn,
        patient: patientName,
        doctor,
        date: dateVal,
        time,
        priority,
        chiefComplaint,
        vitals: { bp: bp || '120/80', temp: temp || '36.7°C' },
        status: "Active"
    });

    appendAuditLog({
        module: 'Triage',
        action: 'BOOK_APPOINTMENT',
        entityType: 'appointment',
        entityId: `LEDGER-${newLedgerId}`,
        summary: `Booked OPD appointment for ${patientName} (${pt.mrn}) with ${doctor} at ${dateVal} ${time}.`,
        afterData: { priority, chiefComplaint, slot: `${dateVal} ${time}` },
        remarks: `${priority} • ${chiefComplaint}`
    });

    showAlert(`Appointment Confirmed: ${patientName} (${pt.mrn}) queued for ${doctor} at ${time} (Position ${countAtSlot + 1}/3) & Outpatient Bill opened.`);

    document.getElementById('appointment-form').reset();
    if (document.getElementById('app-date')) document.getElementById('app-date').value = addDaysToTodayIso(0);
    syncOpdUrgentBanner();
    syncSelectedOpdPatientPreview();
    refreshAllOperationalViews();
}

function openOpdActionModal(ledgerId, mode = 'cancel') {
    const app = appointments.find(a => a.ledgerId === ledgerId && a.status === 'Active');
    if (!app) return;

    activeOpdAction = { ledgerId, mode };
    const modal = document.getElementById('opd-action-modal');
    const form = document.getElementById('opd-action-form');
    if (!modal || !form) return;

    form.reset();
    form.querySelectorAll('input, select, textarea').forEach(el => {
        el.setCustomValidity('');
        el.classList.remove('user-invalid-fallback', 'user-valid-fallback');
        syncFieldAria(el, false);
    });

    const isCancel = mode === 'cancel';
    document.getElementById('opd-action-title').textContent = isCancel ? 'Cancel Outpatient Appointment' : 'Reschedule Outpatient Appointment';
    document.getElementById('opd-action-sub').textContent = `${app.patient} (${app.mrn || 'OPD'}) • ${app.doctor} @ ${app.time}`;

    const reschedWrap = document.getElementById('opd-reschedule-fields');
    const cancelCodeWrap = document.getElementById('opd-cancel-code-wrap');
    const cancelCodeSel = document.getElementById('opd-cancel-reason-code');
    const docSel = document.getElementById('opd-resched-doctor');
    const dateInp = document.getElementById('opd-resched-date');
    const slotSel = document.getElementById('opd-resched-slot');
    const reasonLbl = document.getElementById('opd-action-reason-lbl');
    const reasonInp = document.getElementById('opd-action-reason');
    const submitBtn = document.getElementById('opd-action-submit-btn');

    if (reschedWrap) reschedWrap.classList.toggle('hidden', isCancel);
    if (cancelCodeWrap) cancelCodeWrap.classList.toggle('hidden', !isCancel);
    if (cancelCodeSel) {
        cancelCodeSel.required = isCancel;
        cancelCodeSel.value = 'Patient Requested';
    }
    if (docSel) {
        docSel.innerHTML = DOCTORS.map(d => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)} (${escapeHtml(d.spec)}) - ${escapeHtml(fmtPeso(DOCTOR_FEES[d.name] || 1200))}</option>`).join('');
        docSel.value = app.doctor;
        docSel.required = !isCancel;
    }
    if (dateInp) {
        dateInp.value = app.date || addDaysToTodayIso(0);
        dateInp.required = !isCancel;
    }
    if (slotSel) {
        slotSel.innerHTML = SLOTS.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
        slotSel.value = app.time;
        slotSel.required = !isCancel;
    }
    if (reasonLbl) reasonLbl.innerHTML = `${isCancel ? 'Cancellation Reason / Remarks' : 'Reschedule Reason / Remarks'} <span class="req-star" aria-hidden="true">*</span>`;
    if (reasonInp) reasonInp.placeholder = isCancel ? 'e.g. Patient requested cancellation / no-show after 30 mins.' : 'e.g. Moved to afternoon slot at patient request.';
    if (submitBtn) {
        submitBtn.className = `btn flex-1 ${isCancel ? 'btn-danger' : 'btn-p'}`;
        submitBtn.textContent = isCancel ? 'Confirm Cancellation' : 'Save New Schedule';
    }

    openNativeDialog(modal);
    requestAnimationFrame(() => (isCancel ? reasonInp : slotSel)?.focus());
}

async function handleOpdActionSubmit(e) {
    e.preventDefault();
    if (!validateFormControls(e.target)) return;

    const { ledgerId, mode } = activeOpdAction;
    const app = appointments.find(a => a.ledgerId === ledgerId && a.status === 'Active');
    const ledger = ledgers.find(l => l.id === ledgerId);
    if (!app) return;

    const reason = document.getElementById('opd-action-reason').value.trim();

    if (mode === 'cancel') {
        const reasonCode = document.getElementById('opd-cancel-reason-code')?.value || 'Patient Requested';
        if (isSupabaseLive()) {
            const submitBtn = document.getElementById('opd-action-submit-btn');
            await withButtonBusy(submitBtn, 'Cancelling…', async () => {
                try {
                    const res = await window.UnicareBackend.cancelOpdAppointment({
                        billingLedgerId: app.ledgerId,
                        reasonCode,
                        reason
                    });
                    await closeTopLayer(document.getElementById('opd-action-modal'));
                    await refreshFromSupabase();
                    const note = res?.converted_to_otc
                        ? 'Consultation cancelled; dispensed pharmacy charges retained as Walk-In OTC.'
                        : 'Linked OPD ledger cancelled.';
                    showAlert(`Appointment Cancelled: Freed ${app.doctor} (${app.time}) slot. ${note}`);
                } catch (err) {
                    showAlert(`OPD Cancel Error: ${err.message || 'Unable to cancel appointment.'}`, true);
                }
            });
            return;
        }
        const stamp = formatSettlementDate(new Date());
        app.status = 'Cancelled';
        app.cancellationReasonCode = reasonCode;
        app.cancellationReason = `[${reasonCode}] ${reason}`;
        app.cancelledBy = `${currentUsername} (${currentRole})`;
        app.cancelledAt = stamp;

        let ledgerNote = 'Linked OPD ledger cancelled.';
        if (ledger && ledger.status === 'Active') {
            if (!ledger.pharmacyItems || ledger.pharmacyItems.length === 0) {
                ledger.status = 'Cancelled';
                ledger.cancelledAt = stamp;
                ledger.cancellationReason = app.cancellationReason;
            } else {
                ledger.visitType = 'Walk-In OTC';
                ledger.doctorName = null;
                ledger.doctorFee = 0;
                ledger.originLabel = `Pharmacy Counter • Cancelled OPD (${app.time})`;
                ledger.illnessCategory = `OTC Pharmacy Retain (${ledger.pharmacyItems.length} item(s))`;
                ledgerNote = 'Consultation cancelled; dispensed pharmacy charges retained as Walk-In OTC.';
            }
        }

        appendAuditLog({
            module: 'Triage',
            action: 'CANCEL_APPOINTMENT',
            entityType: 'appointment',
            entityId: `LEDGER-${app.ledgerId}`,
            summary: `Cancelled OPD consultation (${reasonCode}) for ${app.patient} (${app.doctor} @ ${app.time}). ${ledgerNote}`,
            beforeData: { status: 'Active', doctor: app.doctor, slot: app.time },
            afterData: { status: 'Cancelled', cancellationReasonCode: reasonCode },
            remarks: app.cancellationReason
        });

        closeTopLayer(document.getElementById('opd-action-modal'));
        refreshAllOperationalViews();
        showAlert(`Appointment Cancelled: Freed ${app.doctor} (${app.time}) slot. ${ledgerNote}`);
        return;
    }

    const newDoctor = document.getElementById('opd-resched-doctor').value;
    const newDate = document.getElementById('opd-resched-date').value;
    const newSlot = document.getElementById('opd-resched-slot').value;
    const slotCount = getActiveAppointments().filter(
        a => a.ledgerId !== app.ledgerId && a.doctor === newDoctor && (a.date || addDaysToTodayIso(0)) === newDate && a.time === newSlot
    ).length;
    if (slotCount >= 3) {
        const slotSel = document.getElementById('opd-resched-slot');
        slotSel.setCustomValidity(`${newDoctor} at ${newSlot} on ${newDate} is already full (3/3).`);
        validateFormControls(e.target);
        showAlert(`Reschedule Blocked: ${newDoctor} at ${newSlot} (${newDate}) is already full (3/3).`, true);
        return;
    }

    if (isSupabaseLive()) {
        const submitBtn = document.getElementById('opd-action-submit-btn');
        await withButtonBusy(submitBtn, 'Saving…', async () => {
            try {
                await window.UnicareBackend.rescheduleOpdAppointment({
                    billingLedgerId: app.ledgerId,
                    newDoctorName: newDoctor,
                    newDate,
                    newSlot,
                    reason
                });
                await closeTopLayer(document.getElementById('opd-action-modal'));
                await refreshFromSupabase();
                showAlert(`Rescheduled: ${app.patient} moved to ${newDoctor} (${newDate} • ${newSlot}).`);
            } catch (err) {
                showAlert(`Reschedule Error: ${err.message || 'Unable to reschedule appointment.'}`, true);
            }
        });
        return;
    }

    const prevSlot = `${app.doctor} @ ${app.date} ${app.time}`;
    app.doctor = newDoctor;
    app.date = newDate;
    app.time = newSlot;
    if (ledger && ledger.status === 'Active') {
        ledger.doctorName = newDoctor;
        ledger.doctorFee = DOCTOR_FEES[newDoctor] || ledger.doctorFee;
        ledger.originLabel = `Triage • ${newDate} • ${newSlot}`;
    }

    appendAuditLog({
        module: 'Triage',
        action: 'RESCHEDULE_APPOINTMENT',
        entityType: 'appointment',
        entityId: `LEDGER-${app.ledgerId}`,
        summary: `Rescheduled ${app.patient} from ${prevSlot} → ${newDoctor} @ ${newDate} ${newSlot}.`,
        beforeData: { schedule: prevSlot },
        afterData: { schedule: `${newDoctor} @ ${newDate} ${newSlot}` },
        remarks: reason
    });

    closeTopLayer(document.getElementById('opd-action-modal'));
    refreshAllOperationalViews();
    showAlert(`Rescheduled: ${app.patient} moved to ${newDoctor} (${newDate} • ${newSlot}).`);
}
