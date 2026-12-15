/**
 * UNICARE Module — Operations Dashboard — Live KPIs, Clearance Pipeline, Revenue & Audit Feed
 */
/* ============================================================================
   7. DASHBOARD METRICS, LIVE CLOCK, REVENUE ANALYTICS & WIDGETS
   ============================================================================ */
function updateLiveClock() {
    const timeEl = document.getElementById('dash-live-time');
    const dateEl = document.getElementById('dash-live-date');
    if (!timeEl && !dateEl) return;
    const now = new Date();
    if (timeEl) {
        timeEl.textContent = now.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            second: '2-digit',
            hour12: true
        });
        timeEl.setAttribute('datetime', now.toISOString());
    }
    if (dateEl) {
        dateEl.textContent = now.toLocaleDateString('en-US', {
            weekday: 'long',
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });
    }
}

function getLedgerAmount(ledger) {
    if (ledger.status === 'Cancelled') return 0;
    if (typeof ledger.settledTotal === 'number') return ledger.settledTotal;
    const match = ledger.bedId ? findBedAndRoom(ledger.bedId) : null;
    const priorFee = typeof getLedgerPriorRoomCharges === 'function' ? getLedgerPriorRoomCharges(ledger) : 0;
    const roomFee = ledger.visitType === 'Inpatient'
        ? ((match ? match.room.rate * ledger.days : 0) + priorFee)
        : 0;
    const pharmFee = (ledger.pharmacyItems || []).reduce((pSum, item) => pSum + item.subtotal, 0);
    return roomFee + pharmFee + (ledger.doctorFee || 0);
}

function renderRevenueAnalytics() {
    const validLedgers = ledgers.filter(l => l.status !== 'Cancelled');
    const paidLedgers = validLedgers.filter(l => l.status === 'Paid');
    const pnLedgers = validLedgers.filter(l => l.status === 'Promissory Note');
    const activeLedgers = validLedgers.filter(l => l.status === 'Active');

    const collectedTotal = paidLedgers.reduce((sum, l) => sum + Number(l.settledTotal || 0), 0);
    const pnTotal = pnLedgers.reduce((sum, l) => sum + Number(l.settledTotal || 0), 0);
    const pendingTotal = activeLedgers.reduce((sum, l) => sum + getLedgerAmount(l), 0);

    const elCollected = document.getElementById('rev-collected-total');
    const elCollectedSub = document.getElementById('rev-collected-sub');
    const elPn = document.getElementById('rev-pn-total');
    const elPnSub = document.getElementById('rev-pn-sub');
    const elPending = document.getElementById('rev-pending-total');
    const elPendingSub = document.getElementById('rev-pending-sub');

    if (elCollected) elCollected.textContent = fmtPeso(collectedTotal);
    if (elCollectedSub) elCollectedSub.textContent = `${paidLedgers.length} settled paid invoice${paidLedgers.length === 1 ? '' : 's'}`;
    if (elPn) elPn.textContent = fmtPeso(pnTotal);
    if (elPnSub) elPnSub.textContent = `${pnLedgers.length} unpaid RA 9439 promissory${pnLedgers.length === 1 ? '' : ' accounts'}`;
    if (elPending) elPending.textContent = fmtPeso(pendingTotal);
    if (elPendingSub) elPendingSub.textContent = `${activeLedgers.length} active ledger${activeLedgers.length === 1 ? '' : 's'}`;

    const streamTotals = { Inpatient: 0, Outpatient: 0, 'Walk-In OTC': 0 };
    validLedgers.forEach(l => {
        const amt = getLedgerAmount(l);
        if (Object.hasOwn(streamTotals, l.visitType)) streamTotals[l.visitType] += amt;
        else streamTotals['Walk-In OTC'] += amt;
    });
    const grossTotal = streamTotals.Inpatient + streamTotals.Outpatient + streamTotals['Walk-In OTC'];

    const streams = [
        { key: 'Inpatient', progId: 'rev-prog-inpatient', metaId: 'rev-stream-inpatient-meta' },
        { key: 'Outpatient', progId: 'rev-prog-outpatient', metaId: 'rev-stream-outpatient-meta' },
        { key: 'Walk-In OTC', progId: 'rev-prog-otc', metaId: 'rev-stream-otc-meta' }
    ];
    streams.forEach(({ key, progId, metaId }) => {
        const val = streamTotals[key];
        const rawPct = grossTotal > 0 ? (val / grossTotal) * 100 : 0;
        const pctLabel = Math.round(rawPct);
        const progEl = document.getElementById(progId);
        const metaEl = document.getElementById(metaId);
        if (progEl) progEl.value = Math.min(100, Math.max(0, Number(rawPct.toFixed(1))));
        if (metaEl) metaEl.textContent = `${fmtPeso(val)} (${pctLabel}%)`;
    });

    const elGross = document.getElementById('rev-gross-total');
    const elSparkStart = document.getElementById('rev-spark-start');
    const elSparkEnd = document.getElementById('rev-spark-end');
    if (elGross) elGross.textContent = fmtPeso(grossTotal);
    if (elSparkStart) elSparkStart.textContent = 'Start (₱0)';
    if (elSparkEnd) elSparkEnd.textContent = `${validLedgers.length} Ledger${validLedgers.length === 1 ? '' : 's'} • ${fmtPeso(grossTotal)}`;

    const sparkHost = document.getElementById('dash-revenue-sparkline');
    if (!sparkHost) return;

    const orderedLedgers = validLedgers
        .slice()
        .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || a.id - b.id);
    let running = 0;
    const points = [0];
    orderedLedgers.forEach(l => {
        running += getLedgerAmount(l);
        points.push(running);
    });
    if (points.length < 2) points.push(0);

    const w = 280;
    const h = 96;
    const padX = 10;
    const padY = 12;
    const maxVal = Math.max(...points, 1);
    const stepX = (w - padX * 2) / Math.max(1, points.length - 1);

    const coords = points.map((v, idx) => {
        const x = Number((padX + idx * stepX).toFixed(1));
        const y = Number((h - padY - (v / maxVal) * (h - padY * 2)).toFixed(1));
        return { x, y };
    });

    const linePath = coords.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ');
    const last = coords[coords.length - 1];
    const first = coords[0];
    const areaPath = `${linePath} L${last.x} ${h - padY} L${first.x} ${h - padY} Z`;
    const dots = coords.slice(1).map((p, idx) => {
        const isLast = idx === coords.length - 2;
        return isLast
            ? `<circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#0C3B2B" stroke="#E3F4E7" stroke-width="2.5"></circle>`
            : `<circle cx="${p.x}" cy="${p.y}" r="2.75" fill="#1F7F4C" stroke="#FFFFFF" stroke-width="1.5"></circle>`;
    }).join('');

    sparkHost.innerHTML = `
        <svg class="rev-spark-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <defs>
                <linearGradient id="rev-spark-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#1F7F4C" stop-opacity="0.28"></stop>
                    <stop offset="100%" stop-color="#E3F4E7" stop-opacity="0.04"></stop>
                </linearGradient>
            </defs>
            <line x1="${padX}" y1="${padY}" x2="${w - padX}" y2="${padY}" stroke="#E3F4E7" stroke-width="1" stroke-dasharray="3 3"></line>
            <line x1="${padX}" y1="${(h / 2).toFixed(1)}" x2="${w - padX}" y2="${(h / 2).toFixed(1)}" stroke="#E3F4E7" stroke-width="1" stroke-dasharray="3 3"></line>
            <line x1="${padX}" y1="${h - padY}" x2="${w - padX}" y2="${h - padY}" stroke="#DCE7DF" stroke-width="1"></line>
            <path d="${areaPath}" fill="url(#rev-spark-grad)"></path>
            <path d="${linePath}" fill="none" stroke="#176640" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"></path>
            ${dots}
        </svg>`;
}

function updateDashboardMetrics() {
    const allBeds = getAllBedsFlat();
    const activeInpatientsList = ledgers.filter(l => l.status === 'Active' && l.visitType === 'Inpatient');
    const activeInpatients = activeInpatientsList.length;
    const activeOutAndOtc = ledgers.filter(l => l.status === 'Active' && l.visitType !== 'Inpatient').length;
    const cancelledOpdCount = appointments.filter(a => a.status === 'Cancelled').length;
    const pendingClearCount = activeInpatientsList.filter(l => typeof isLedgerDischargeCleared === 'function' && !isLedgerDischargeCleared(l)).length;
    const activeMpiCount = typeof getActivePatients === 'function' ? getActivePatients().length : patients.length;

    document.getElementById('metric-patients').textContent = activeInpatients;

    const occupiedBeds = allBeds.filter(b => b.status === 'Occupied').length;
    const availableBeds = allBeds.filter(b => b.status === 'Available').length;
    const housekeepingBeds = allBeds.filter(b => b.status === 'Housekeeping').length;
    const occupancyPct = Math.round((occupiedBeds / allBeds.length) * 100);
    document.getElementById('metric-occupancy').textContent = `${occupancyPct}%`;

    const lowStockCount = getActiveMedications().filter(m => m.stock < m.lowLimit).length;
    document.getElementById('metric-lowstock').textContent = `${lowStockCount} Lot${lowStockCount === 1 ? '' : 's'}`;

    const totalUnbilled = ledgers.filter(l => l.status === 'Active').reduce((sum, l) => sum + getLedgerAmount(l), 0);
    document.getElementById('metric-unbilled').textContent = fmtPeso(totalUnbilled);

    document.getElementById('metric-patients-sub').textContent = `${availableBeds} free${housekeepingBeds ? ` • ${housekeepingBeds} cleaning` : ''} • ${activeMpiCount} MPI`;
    document.getElementById('metric-occupancy-sub').textContent = `${occupiedBeds}/${allBeds.length} beds • ${pendingClearCount} pending clear`;
    document.getElementById('metric-lowstock-sub').textContent = lowStockCount ? 'FEFO restock needed' : 'All lots stocked';
    document.getElementById('metric-unbilled-sub').textContent = `${activeInpatients} IPD + ${activeOutAndOtc} OPD/OTC (${cancelledOpdCount} canc.)`;

    renderRevenueAnalytics();
    renderDashboardWidgets();
}

function renderDashboardWidgets() {
    // 1. Appointment Board (Active OPD + Active IPD)
    const maxOutpatientSlots = SLOTS.length * 3;
    const activeApps = getActiveAppointments();
    document.getElementById('dash-board').innerHTML = DOCTORS.map(d => {
        const docOutpatients = activeApps
            .filter(a => a.doctor === d.name)
            .sort((a, b) => SLOTS.indexOf(a.time) - SLOTS.indexOf(b.time));
        const docInpatients = ledgers.filter(
            l => l.status === 'Active' && l.visitType === 'Inpatient' && l.doctorName === d.name
        );

        const combined = [
            ...docOutpatients.map(a => ({ name: a.patient, badge: a.time, isInpatient: false })),
            ...docInpatients.map(l => ({ name: l.name, badge: l.originLabel, isInpatient: true }))
        ];

        const isFull = docOutpatients.length >= maxOutpatientSlots;
        let cardTone = 'from-brand-100 to-white border-brand-200';
        let chipClass = 'chip-green';
        let chipText = 'No Bookings';

        if (isFull) {
            cardTone = 'from-red-50 to-white border-red-200';
            chipClass = 'chip-red';
            chipText = 'Full';
        } else if (combined.length >= 1) {
            cardTone = 'from-amber-50 to-white border-amber-200';
            chipClass = 'chip-amber';
            chipText = 'Active';
        }

        const rows = combined.slice(0, 3).map(item => `
            <div class="flex items-center gap-2.5 bg-white rounded-2xl p-2.5 border border-brand-100">
                ${avatar(item.name, 34)}
                <div class="min-w-0 flex-1">
                    <p class="text-xs font-semibold text-slate-800 truncate">${escapeHtml(item.name)}</p>
                    <div class="mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span class="${item.isInpatient ? 'board-badge-in' : 'board-badge-out'} font-data">${escapeHtml(item.badge)}</span>
                    </div>
                </div>
            </div>`).join('') || '<p class="text-xs italic text-slate-400 py-3 text-center">No bookings yet</p>';

        return `<div class="rounded-2xl border bg-gradient-to-b ${cardTone} p-3 space-y-2">
            <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                    <p class="text-sm font-bold text-slate-800 truncate">${escapeHtml(d.name)} <span class="text-slate-500 font-semibold font-data">(${combined.length})</span></p>
                    <p class="text-[11px] text-slate-500 truncate">${escapeHtml(d.spec)}</p>
                </div>
                <span class="chip ${chipClass} shrink-0">${chipText}</span>
            </div>
            ${rows}
            ${combined.length > 3 ? `<p class="text-[11px] font-semibold text-brand-700 text-center pt-1">+${combined.length - 3} more assigned</p>` : ''}
        </div>`;
    }).join('');

    // 2. Ward Occupancy Chart + Semantic Accessible Table Alternative
    const occHeading = document.getElementById('dash-occupancy-heading');
    if (occHeading) occHeading.textContent = `Ward & Isolation Occupancy (${getAllBedsFlat().length} Beds)`;
    const types = [...new Set(rooms.map(r => r.type))];
    const maxTotal = Math.max(...types.map(t => rooms.filter(r => r.type === t).reduce((s, r) => s + r.beds.length, 0)));
    const occRows = [];
    document.getElementById('dash-occupancy').innerHTML = types.map(t => {
        const wingRooms = rooms.filter(r => r.type === t);
        const totalBeds = wingRooms.reduce((s, r) => s + r.beds.length, 0);
        const occBeds = wingRooms.reduce((s, r) => s + r.beds.filter(b => b.status === 'Occupied').length, 0);
        const h = Math.round((totalBeds / maxTotal) * 100);
        const fill = totalBeds ? Math.round((occBeds / totalBeds) * 100) : 0;
        const shortLabel = t.replace(' Ward', '').replace(' & Surgical', '').replace(' Single Suite', ' Private');
        occRows.push(`<tr><th scope="row">${escapeHtml(t)}</th><td>${occBeds}</td><td>${totalBeds}</td><td>${fill}%</td></tr>`);
        return `<div class="flex flex-col justify-end items-center">
            <span class="text-xs font-bold text-slate-700 mb-1 font-data">${occBeds}/${totalBeds}</span>
            <div class="w-full rounded-xl bg-brand-300 overflow-hidden flex flex-col justify-end" style="height:${h}%"><div class="bg-brand-800 w-full occ-bar-fill" style="height:${fill}%"></div></div>
            <span class="text-[10.5px] font-semibold text-slate-600 mt-2 text-center leading-tight">${escapeHtml(shortLabel)}</span><span class="text-[10.5px] text-slate-500 font-data">${fill}% occ</span></div>`;
    }).join('');
    const occTableBody = document.getElementById('dash-occupancy-table-body');
    if (occTableBody) occTableBody.innerHTML = occRows.join('');

    // 3. Pharmacy Alert Queue
    const alerts = getPharmacyAlerts();
    document.getElementById('dash-alert-count').textContent = alerts.length;
    syncBellDot();
    document.getElementById('dash-alerts').innerHTML = alerts.slice(0, 5).map(({ m, d }) => {
        const bad = d <= 30;
        const note = d <= 60 ? (bad ? `Blocked · ${d}d` : `Exp ${d}d`) : `Stock ${m.stock}/${m.lowLimit}`;
        return `<div class="flex items-center gap-3">
            <div aria-hidden="true" class="w-9 h-9 rounded-full bg-brand-100 text-brand-800 text-[11px] font-bold grid place-items-center shrink-0">${escapeHtml(m.name.slice(0, 2).toUpperCase())}</div>
            <div class="flex-1 min-w-0"><p class="text-xs font-semibold text-slate-800 truncate">${escapeHtml(m.name)} <span class="font-data text-brand-700">[${escapeHtml(m.id)}]</span></p><p class="text-[11px] text-slate-500 truncate">${escapeHtml(m.batch)} • ${escapeHtml(m.form)}</p></div>
            <div class="text-right shrink-0"><span aria-hidden="true" class="inline-block w-2 h-2 rounded-full ${bad ? 'bg-red-500' : 'bg-amber-400'}"></span><p class="text-[10.5px] text-slate-500 font-data">${escapeHtml(note)}</p></div></div>`;
    }).join('') || '<p class="text-xs italic text-slate-400">No active pharmacy alerts.</p>';

    // 4. Doctor Availability Cards
    document.getElementById('dash-doctors').innerHTML = DOCTORS.map(d => {
        const mine = activeApps.filter(a => a.doctor === d.name);
        const next = SLOTS.find(s => mine.filter(a => a.time === s).length < 3);
        const status = !next ? ['Fully Booked', 'chip-red'] : mine.length ? [`Queue Active (${mine.length})`, 'chip-amber'] : ['Available', 'chip-green'];
        return `<div class="rounded-2xl border border-brand-100 p-3 bg-white">
            ${avatar(d.name, 96, true)}
            <p class="text-sm font-bold text-slate-900 mt-3">${escapeHtml(d.name)}</p><p class="text-[11px] text-slate-500">${escapeHtml(d.spec)} • ${escapeHtml(fmtPeso(DOCTOR_FEES[d.name] || 1200))}</p>
            <div class="flex items-center justify-between gap-2 mt-2"><span class="chip ${status[1]}">${escapeHtml(status[0])}</span><span class="text-[11px] text-slate-500">Next: <b class="text-slate-700">${escapeHtml(next || '—')}</b></span></div></div>`;
    }).join('');

    // 5. Live IPD Discharge Clearance Pipeline & Recent Operational Audit Feed
    const clrHost = document.getElementById('dash-clearance-pipeline');
    const clrPills = document.getElementById('dash-clearance-pills');
    if (clrHost) {
        const activeIp = ledgers.filter(l => l.visitType === 'Inpatient' && l.status === 'Active');
        let needClin = 0; let needPharm = 0; let readyBill = 0;
        activeIp.forEach(l => {
            const c = typeof ensureLedgerClearances === 'function' ? ensureLedgerClearances(l) : null;
            const cOk = c && (c.clinical.status === 'Cleared' || c.clinical.status === 'Overridden');
            const pOk = c && (c.pharmacy.status === 'Cleared' || c.pharmacy.status === 'Overridden');
            if (!cOk) needClin++;
            else if (!pOk) needPharm++;
            else readyBill++;
        });
        if (clrPills) {
            clrPills.innerHTML = `
                <span class="chip chip-amber font-data">${needClin} Needs Clinical</span>
                <span class="chip chip-teal font-data">${needPharm} Needs Pharmacy</span>
                <span class="chip chip-green font-data">${readyBill} Billing Ready</span>`;
        }
        const sortedIp = activeIp.slice().sort((a, b) => {
            const rank = (x) => {
                const c = ensureLedgerClearances(x);
                const cOk = c.clinical.status === 'Cleared' || c.clinical.status === 'Overridden';
                const pOk = c.pharmacy.status === 'Cleared' || c.pharmacy.status === 'Overridden';
                return (cOk && pOk) ? 0 : (cOk ? 1 : 2);
            };
            return rank(a) - rank(b);
        });
        clrHost.innerHTML = sortedIp.slice(0, 5).map(l => {
            const c = ensureLedgerClearances(l);
            const cOk = c.clinical.status === 'Cleared' || c.clinical.status === 'Overridden';
            const pOk = c.pharmacy.status === 'Cleared' || c.pharmacy.status === 'Overridden';
            const stageChip = (cOk && pOk)
                ? '<span class="chip chip-green">Ready for Billing</span>'
                : (cOk ? '<span class="chip chip-teal">Awaiting Pharmacy</span>' : '<span class="chip chip-amber">Awaiting Clinical</span>');
            return `<div class="dash-mini-row">
                <div class="min-w-0">
                    <p class="text-xs font-bold text-slate-800 truncate">${escapeHtml(l.name)}</p>
                    <p class="text-[11px] text-slate-500 truncate">${escapeHtml(l.originLabel)} • ${escapeHtml(l.doctorName || '')}</p>
                </div>
                ${stageChip}
            </div>`;
        }).join('') || '<p class="text-xs italic text-slate-400">No active inpatients in clearance pipeline.</p>';
    }

    const auditHost = document.getElementById('dash-audit-feed');
    const pendingResetBadge = document.getElementById('dash-pending-resets-chip');
    if (pendingResetBadge && Array.isArray(passwordResetRequests)) {
        const pCount = passwordResetRequests.filter(r => r.status === 'Pending').length;
        pendingResetBadge.textContent = `${pCount} Reset Req`;
        pendingResetBadge.className = `chip font-data ${pCount > 0 ? 'chip-amber' : 'chip-green'}`;
    }
    if (auditHost && Array.isArray(auditLogs)) {
        auditHost.innerHTML = auditLogs.slice(0, 5).map(a => `
            <div class="dash-mini-row">
                <div class="min-w-0">
                    <p class="text-xs font-semibold text-slate-800 truncate">${escapeHtml(a.summary)}</p>
                    <p class="text-[11px] text-slate-500 truncate">${escapeHtml(a.actorUser)} (${escapeHtml(a.actorRole)}) • ${escapeHtml(a.at)}</p>
                </div>
                <span class="chip chip-green shrink-0">${escapeHtml(a.module)}</span>
            </div>`).join('') || '<p class="text-xs italic text-slate-400">No recent audit logs yet.</p>';
    }
}
