/**
 * UNICARE Module — Outpatient Triage (OPD) — Slot Capacity & Auto-Billing
 */
/* ============================================================================
   5. MODULE 3: OUTPATIENT TRIAGE & AUTO-BILLING CREATION
   ============================================================================ */
function syncTriageSlotHints() {
    const doctor = document.getElementById('app-doctor')?.value;
    const slotSelect = document.getElementById('app-timeslot');
    if (!doctor || !slotSelect) return;

    const activeApps = getActiveAppointments();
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
    list.innerHTML = '';
    const activeApps = getActiveAppointments();
    const queueCountEl = document.getElementById('triage-queue-count');
    if (queueCountEl) queueCountEl.textContent = `${activeApps.length} Queued`;
    activeApps.forEach((app, i) => {
        const pos = activeApps.slice(0, i + 1).filter(a => a.doctor === app.doctor && a.time === app.time).length;
        const item = document.createElement('div');
        item.className = 'p-3 rounded-2xl border border-brand-100 bg-brand-50/60 flex items-center gap-3 shrink-0';
        item.innerHTML = `
            ${avatar(app.patient, 40)}
            <div class="flex-1 min-w-0">
                <p class="font-semibold text-sm text-slate-800 truncate">${escapeHtml(app.patient)}</p>
                <p class="text-xs text-slate-500 truncate">${escapeHtml(app.doctor)} • <span class="text-brand-700 font-medium">Ledger Active</span></p>
            </div>
            <div class="text-right shrink-0">
                <span class="chip chip-green font-data">${escapeHtml(app.time)}</span>
                <p class="text-[11px] text-slate-400 mt-1 font-data">Queue ${pos}/3</p>
            </div>`;
        list.appendChild(item);
    });
    if (!activeApps.length) list.innerHTML = '<p class="text-xs italic text-slate-400">No consultations booked.</p>';
    syncTriageSlotHints();
}

async function handleBookAppointment(e) {
    e.preventDefault();
    const slotSelect = document.getElementById('app-timeslot');
    slotSelect.setCustomValidity('');
    if (!validateFormControls(e.target)) return;

    const patientName = document.getElementById('app-patient-name').value.trim();
    const doctor = document.getElementById('app-doctor').value;
    const time = slotSelect.value;

    const countAtSlot = getActiveAppointments().filter(a => a.doctor === doctor && a.time === time).length;
    if (countAtSlot >= 3) {
        slotSelect.setCustomValidity(`${doctor} at ${time} is full (3/3 patients). Choose another slot.`);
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
                    timeSlot: time
                });
                document.getElementById('appointment-form').reset();
                await refreshFromSupabase();
                showAlert(`Appointment Confirmed: ${patientName} queued for ${doctor} at ${time} (Position ${res.queue_position}/3) & Outpatient Bill opened.`);
            } catch (err) {
                showAlert(`Scheduling Error: ${err.message || 'Database rejected appointment.'}`, true);
            }
        });
        return;
    }

    const docMeta = DOCTORS.find(d => d.name === doctor);
    const newLedgerId = nextLedgerId++;

    // Automatically open an Outpatient billing ledger
    ledgers.push({
        id: newLedgerId,
        createdAt: new Date().toISOString(),
        visitType: "Outpatient",
        name: patientName,
        contagiousStatus: "Non-Contagious",
        illnessCategory: `${docMeta ? docMeta.spec : 'General'} Consultation`,
        bedId: null,
        originLabel: `Triage • ${time}`,
        doctorName: doctor,
        doctorFee: DOCTOR_FEES[doctor] || 600,
        days: 0,
        pharmacyItems: [],
        status: "Active"
    });

    appointments.push({ ledgerId: newLedgerId, patient: patientName, doctor, time, status: "Active" });
    showAlert(`Appointment Confirmed: ${patientName} queued for ${doctor} at ${time} (Position ${countAtSlot + 1}/3) & Outpatient Bill opened.`);

    document.getElementById('appointment-form').reset();
    renderTriage();
    renderPharmacy();
    renderBillingOptions();
    updateDashboardMetrics();
}
