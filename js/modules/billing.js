/**
 * UNICARE Module — Unified Billing, 3-Part eSOA, PhilHealth Statutory Order, RA 9439 & Service Invoice
 */
/* ============================================================================
   6. MODULE 4: UNIFIED BILLING, CLEARANCE GATE, SOA & SETTLEMENT HISTORY
   ============================================================================ */
let pendingPromissoryPayload = null;

function setBillingFilter(filter) {
    billingActiveFilter = filter;
    syncTablistSelection(
        ['bill-tab-all', 'bill-tab-Inpatient', 'bill-tab-OutpatientOTC', 'bill-tab-Promissory', 'bill-tab-History'],
        `bill-tab-${filter}`
    );
    const workstation = document.getElementById('billing-workstation-panel');
    const historyPanel = document.getElementById('billing-history-panel');
    const isHistory = filter === 'History';
    if (workstation) workstation.classList.toggle('hidden', isHistory);
    if (historyPanel) historyPanel.classList.toggle('hidden', !isHistory);

    if (isHistory) {
        renderSettlementHistory();
    } else {
        renderBillingOptions();
    }
}

function getFilteredActiveLedgers() {
    if (billingActiveFilter === 'Promissory') {
        return ledgers.filter(l => l.status === 'Promissory Note');
    }
    return ledgers.filter(l => {
        if (l.status !== 'Active') return false;
        if (billingActiveFilter === 'Inpatient') return l.visitType === 'Inpatient';
        if (billingActiveFilter === 'OutpatientOTC') return l.visitType === 'Outpatient' || l.visitType === 'Walk-In OTC';
        return true;
    });
}

function renderPhilHealthCaseSelect() {
    const sel = document.getElementById('bill-phic-case');
    if (!sel || sel.options.length > 0) return;
    sel.innerHTML = PHILHEALTH_CASE_RATES.map(c =>
        `<option value="${escapeHtml(c.code)}">${escapeHtml(c.label)}</option>`
    ).join('');
}

function handlePhilHealthCaseSelect() {
    const sel = document.getElementById('bill-phic-case');
    const amtInput = document.getElementById('bill-phic-amount');
    if (!sel || !amtInput) return;
    const match = PHILHEALTH_CASE_RATES.find(c => c.code === sel.value);
    amtInput.value = match ? Number(match.amount).toFixed(2) : '0.00';
    recalculateTotalBill();
}

function renderBillingOptions() {
    renderPhilHealthCaseSelect();
    const pnCountEl = document.getElementById('bill-pn-count');
    if (pnCountEl) {
        pnCountEl.textContent = String(ledgers.filter(l => l.status === 'Promissory Note').length);
    }

    const select = document.getElementById('billing-patient-select');
    if (!select) return;
    const prevVal = select.value;
    select.innerHTML = '';

    const queueList = getFilteredActiveLedgers();
    if (queueList.length === 0) {
        const emptyText = billingActiveFilter === 'Promissory'
            ? 'No Unpaid Promissory Notes'
            : 'No Active Accounts in Selected Queue';
        select.innerHTML = `<option value="">${emptyText}</option>`;
        if (typeof syncSearchableCombo === 'function') syncSearchableCombo('billing-patient-select');
        loadPatientBillDetails();
        renderSettlementHistory();
        return;
    }

    queueList.forEach(l => {
        const opt = document.createElement('option');
        opt.value = String(l.id);
        const clrTag = l.visitType === 'Inpatient' && l.status === 'Active'
            ? (typeof isLedgerDischargeCleared === 'function' && isLedgerDischargeCleared(l) ? 'Cleared' : 'Pending Clear')
            : l.status;
        opt.textContent = l.status === 'Promissory Note'
            ? `[Promissory • ${l.visitType}] ${l.name} (${l.invoiceNumber || l.orNumber || l.originLabel})`
            : `[${l.visitType}] ${l.name} (${l.originLabel})`;
        opt.dataset.sub = `${l.mrn || `LEDGER-${l.id}`} • ${l.illnessCategory} • ${clrTag}`;
        opt.dataset.badge = clrTag;
        select.appendChild(opt);
    });

    if (prevVal && queueList.some(l => String(l.id) === String(prevVal))) {
        select.value = prevVal;
    } else {
        select.value = String(queueList[0].id);
    }
    if (typeof syncSearchableCombo === 'function') syncSearchableCombo('billing-patient-select');

    loadPatientBillDetails();
    renderSettlementHistory();
}

function getLedgerVatSplit(ledger, roomCost = 0, doctorCost = 0) {
    const items = (ledger && Array.isArray(ledger.pharmacyItems)) ? ledger.pharmacyItems : [];
    const pharmacyCost = Number(items.reduce((sum, item) => sum + Number(item.subtotal || 0), 0).toFixed(2));
    if (!ledger) {
        return { vatableGross: 0, vatExemptGross: 0, pharmacyCost: 0, vatBasisLabel: 'Select an active account to preview VAT segmentation.' };
    }

    const docMeta = ledger.doctorName ? DOCTORS.find(d => d.name === ledger.doctorName) : null;
    const pfVatable = (docMeta && docMeta.isVatRegistered) ? Number(doctorCost || 0) : 0;
    const pfExempt = Number(Math.max(0, Number(doctorCost || 0) - pfVatable).toFixed(2));

    if (ledger.visitType === 'Inpatient') {
        const vatableGross = Number(pfVatable.toFixed(2));
        const vatExemptGross = Number((Number(roomCost || 0) + pharmacyCost + pfExempt).toFixed(2));
        return {
            vatableGross,
            vatExemptGross,
            pharmacyCost,
            vatBasisLabel: pfVatable > 0
                ? 'NIRC Sec. 109(1)(G): IPD room/meds VAT-exempt; VAT-registered MD fee carries 12% VAT.'
                : 'NIRC Sec. 109(1)(G): Inpatient charges are VAT-exempt (₱0.00 VAT strip).'
        };
    }

    let createExemptPharm = 0;
    let vatablePharm = 0;
    items.forEach(item => {
        const amt = Number(item.subtotal || 0);
        const isCreate = Boolean(item.isVatExemptCreate || medications.some(m => m.id === item.drugId && m.isVatExemptCreate));
        if (isCreate) createExemptPharm += amt;
        else vatablePharm += amt;
    });

    const vatableGross = Number((vatablePharm + pfVatable).toFixed(2));
    const vatExemptGross = Number((createExemptPharm + pfExempt).toFixed(2));

    let vatBasisLabel = 'Non-VAT Consultation Fee: ₱0.00 VAT strip.';
    if (createExemptPharm > 0 && vatablePharm > 0) {
        vatBasisLabel = 'OPD/OTC Mixed VAT: 12% VAT stripped on VATable items only; TRAIN/CREATE maintenance drugs VAT-exempt.';
    } else if (createExemptPharm > 0 && vatablePharm === 0) {
        vatBasisLabel = 'TRAIN/CREATE Exempt Rx: All dispensed maintenance drugs are VAT-exempt (₱0.00 VAT strip).';
    } else if (vatableGross > 0) {
        vatBasisLabel = 'OPD/OTC VATable Pharmacy: 12% VAT stripped on VATable items for Senior/PWD.';
    }
    return { vatableGross, vatExemptGross, pharmacyCost, vatBasisLabel };
}

function computeStatutoryDeductions({
    vatableGross = 0,
    vatExemptGross = 0,
    surcharge = 0,
    discountType = 'None',
    phicRaw = 0,
    hmoRaw = 0,
    manualDiscRaw = 0
} = {}) {
    const cleanVatable = Number(Math.max(0, vatableGross).toFixed(2));
    const cleanExempt = Number(Math.max(0, vatExemptGross).toFixed(2));
    const grossCharges = Number((cleanVatable + cleanExempt).toFixed(2));
    const cleanSurcharge = Number(Math.max(0, surcharge).toFixed(2));

    let vatExemptAmount = 0;
    let statutoryDiscountAmount = 0;
    let afterStatutory = grossCharges;

    if (discountType === 'Senior Citizen' || discountType === 'PWD') {
        const vatStrippedPortion = Number((cleanVatable / 1.12).toFixed(2));
        vatExemptAmount = Number((cleanVatable - vatStrippedPortion).toFixed(2));
        const vatExemptBase = Number((vatStrippedPortion + cleanExempt).toFixed(2));
        statutoryDiscountAmount = Number((vatExemptBase * 0.20).toFixed(2));
        afterStatutory = Number(Math.max(0, vatExemptBase - statutoryDiscountAmount).toFixed(2));
    }

    const phicDeduction = Number(Math.min(afterStatutory, Math.max(0, phicRaw)).toFixed(2));
    const afterPhic = Number(Math.max(0, afterStatutory - phicDeduction).toFixed(2));
    const otherDeduction = Number(Math.min(afterPhic, Math.max(0, hmoRaw) + Math.max(0, manualDiscRaw)).toFixed(2));
    const afterDeductions = Number(Math.max(0, afterPhic - otherDeduction).toFixed(2));
    const netTotal = Number((afterDeductions + cleanSurcharge).toFixed(2));

    return {
        vatableGross: cleanVatable,
        vatExemptGross: cleanExempt,
        grossCharges,
        surcharge: cleanSurcharge,
        vatExemptAmount,
        statutoryDiscountAmount,
        phicDeduction,
        otherDeduction,
        netTotal
    };
}

function updateClearanceGateBanner(ledger) {
    const banner = document.getElementById('bill-clearance-gate');
    if (!banner) return;
    if (!ledger || ledger.visitType !== 'Inpatient' || ledger.status !== 'Active') {
        banner.classList.add('hidden');
        return;
    }
    banner.classList.remove('hidden');
    const clr = ensureLedgerClearances(ledger);
    const clinOk = clr.clinical.status === 'Cleared' || clr.clinical.status === 'Overridden';
    const pharmOk = clr.pharmacy.status === 'Cleared' || clr.pharmacy.status === 'Overridden';
    const allCleared = clinOk && pharmOk;

    banner.classList.toggle('is-cleared', allCleared);
    const overrideBtn = (!allCleared && currentRole === 'Hospital Administrator')
        ? `<button type="button" onclick="openClearanceModal(${ledger.id}, 'override')" class="uc-pill-act uc-pill-act-amber">Admin Override</button>`
        : '';
    const goClrBtn = !allCleared && ROLE_META[currentRole].views.includes('clearances')
        ? `<button type="button" onclick="switchView('clearances')" class="uc-pill-act">Open Clearances →</button>`
        : '';

    banner.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-xs font-extrabold ${allCleared ? 'text-brand-900' : 'text-amber-900'}">
                ${allCleared ? 'IPD Discharge Clearances Complete — Ready for Settlement &amp; Gate Pass' : 'Discharge Clearance Gate Locked — Complete Clinical &amp; Pharmacy Clearances First'}
            </span>
            <div class="flex flex-wrap items-center gap-1.5">${goClrBtn}${overrideBtn}</div>
        </div>
        <div class="clr-steps">
            <span class="clr-step-pill ${clinOk ? 'clr-step-cleared' : 'clr-step-pending'}">1. Clinical: ${escapeHtml(clr.clinical.status)}</span>
            <span class="clr-step-pill ${pharmOk ? 'clr-step-cleared' : (clinOk ? 'clr-step-pending' : 'clr-step-locked')}">2. Pharmacy: ${escapeHtml(clr.pharmacy.status)}</span>
            <span class="clr-step-pill ${allCleared ? 'clr-step-pending' : 'clr-step-locked'}">3. Billing Gate: ${allCleared ? 'Unlocked' : 'Locked'}</span>
        </div>`;
}

function loadPatientBillDetails() {
    const ledgerId = parseInt(document.getElementById('billing-patient-select')?.value, 10);
    const ledger = ledgers.find(l => l.id === ledgerId && (l.status === 'Active' || l.status === 'Promissory Note'));

    const itemizedContainer = document.getElementById('bill-pharmacy-itemized');
    const typeChip = document.getElementById('bill-meta-type');
    const originEl = document.getElementById('bill-meta-origin');
    const clinicalEl = document.getElementById('bill-meta-clinical');
    const btnPaid = document.getElementById('btn-settle-paid');
    const btnPn = document.getElementById('btn-settle-pn');
    const btnViewPn = document.getElementById('btn-view-pn-receipt');
    const pnPolicyBox = document.getElementById('bill-pn-policy-box');
    const finalLabel = document.getElementById('bill-final-label');
    const discountTypeSel = document.getElementById('bill-discount-type');
    const phicCaseSel = document.getElementById('bill-phic-case');
    const phicAmtInput = document.getElementById('bill-phic-amount');
    const hmoInput = document.getElementById('bill-hmo-deduction');
    const discountInput = document.getElementById('bill-discount');
    const surchargeInput = document.getElementById('bill-surcharge');
    const remarksInput = document.getElementById('bill-remarks');
    const daysControl = document.getElementById('bill-days-control');
    const daysInput = document.getElementById('bill-stay-days');

    [discountInput, surchargeInput, phicAmtInput, hmoInput].forEach(el => {
        if (el) el.readOnly = false;
    });
    if (discountTypeSel) discountTypeSel.disabled = false;
    if (phicCaseSel) phicCaseSel.disabled = false;
    if (daysControl) daysControl.classList.add('hidden');
    if (daysInput) {
        daysInput.value = '1';
        daysInput.setCustomValidity('');
        syncFieldAria(daysInput, false);
    }
    if (btnPaid) btnPaid.disabled = false;
    if (btnPn) {
        btnPn.classList.remove('hidden');
        btnPn.disabled = false;
        btnPn.removeAttribute('title');
    }
    if (pnPolicyBox) {
        pnPolicyBox.classList.add('hidden');
        pnPolicyBox.classList.remove('is-covered');
    }
    if (btnViewPn) btnViewPn.classList.add('hidden');
    if (finalLabel) finalLabel.textContent = 'Net Patient Balance Due:';

    updateClearanceGateBanner(ledger);

    if (!ledger) {
        typeChip.className = 'chip chip-green';
        typeChip.textContent = 'None Selected';
        originEl.textContent = '—';
        clinicalEl.textContent = '—';
        document.getElementById('bill-room-label').textContent = 'Room Daily Rate Charges:';
        document.getElementById('bill-doctor-label').textContent = 'Doctor Professional Consultation Fee:';
        document.getElementById('bill-room-cost').textContent = '₱0.00';
        document.getElementById('bill-doctor-cost').textContent = '₱0.00';
        document.getElementById('bill-pharmacy-cost').textContent = '₱0.00';
        if (discountTypeSel) discountTypeSel.value = 'None';
        if (phicCaseSel) phicCaseSel.value = 'NONE';
        if (phicAmtInput) phicAmtInput.value = '0';
        if (hmoInput) hmoInput.value = '0';
        discountInput.value = '0';
        surchargeInput.value = '0';
        if (remarksInput) remarksInput.value = '';
        if (document.getElementById('calc-surcharge')) document.getElementById('calc-surcharge').textContent = '+ ₱0.00';
        if (document.getElementById('calc-vat-basis-note')) document.getElementById('calc-vat-basis-note').textContent = 'Select an active account to preview VAT segmentation.';
        itemizedContainer.innerHTML = `<p class="italic text-slate-400">${billingActiveFilter === 'Promissory' ? 'No unpaid promissory note selected.' : 'No active ledger selected.'}</p>`;
        btnPaid.textContent = 'Settle Service Invoice';
        btnPaid.disabled = true;
        if (btnPn) {
            btnPn.disabled = true;
            btnPn.textContent = 'Promissory Note (IPD Only)';
        }
        recalculateTotalBill();
        return;
    }

    const isPromissory = ledger.status === 'Promissory Note';
    const roomMatch = (ledger.visitType === 'Inpatient' && ledger.bedId) ? findBedAndRoom(ledger.bedId) : null;
    const isRoomRa9439Covered = !roomMatch || roomMatch.room.ra9439Covered !== false;
    const clearancesOk = isLedgerDischargeCleared(ledger);

    if (isPromissory) {
        typeChip.className = 'chip chip-solid-amber';
        typeChip.textContent = `Promissory Note (Unpaid) • ${ledger.visitType}`;
        originEl.textContent = `${ledger.invoiceNumber || ledger.orNumber || '—'} • ${ledger.originLabel}`;
        const issuedNote = ledger.issuedAt || ledger.settledAt;
        clinicalEl.textContent = `${ledger.illnessCategory}${issuedNote ? ` • Issued ${issuedNote}` : ''}`;
        btnPaid.textContent = 'Record Full Payment (Settle Promissory)';
        if (btnPn) {
            btnPn.classList.add('hidden');
            btnPn.disabled = true;
        }
        if (btnViewPn) btnViewPn.classList.remove('hidden');
        if (finalLabel) finalLabel.textContent = 'Unpaid Promissory Balance Owed:';
    } else if (ledger.visitType === 'Inpatient') {
        typeChip.className = ledger.contagiousStatus === 'Contagious' ? 'chip chip-solid-red' : 'chip chip-solid-green';
        typeChip.textContent = `Inpatient • ${ledger.contagiousStatus}`;
        originEl.textContent = `${ledger.mrn ? `${ledger.mrn} • ` : ''}${ledger.originLabel}`;
        clinicalEl.textContent = `${ledger.finalIcd10 || ledger.admissionIcd10 || ledger.illnessCategory}`;
        btnPaid.textContent = 'Settle Invoice & Discharge Ward';
        btnPaid.disabled = !clearancesOk;

        const isAdmin = currentRole === 'Hospital Administrator';
        if (pnPolicyBox) {
            pnPolicyBox.classList.remove('hidden');
            if (isRoomRa9439Covered) {
                pnPolicyBox.classList.add('is-covered');
                pnPolicyBox.textContent = 'RA 9439 Covered Ward: Eligible for secured Promissory Note discharge (requires Co-Maker / Mortgage & Clinical + Pharmacy clearances).';
            } else {
                pnPolicyBox.classList.remove('is-covered');
                pnPolicyBox.textContent = isAdmin
                    ? 'RA 9439 Private Room Exception (DOH AO 2008-0001): Excluded from statutory ward mandate. As Hospital Administrator, you may authorize an audited Policy Override Promissory Note with Guarantor.'
                    : 'RA 9439 Private Room Exception (DOH AO 2008-0001): Single Private Suite stays require Full Settlement (or Hospital Administrator Policy Override).';
            }
        }
        if (btnPn) {
            btnPn.disabled = !clearancesOk || (!isRoomRa9439Covered && !isAdmin);
            btnPn.textContent = !clearancesOk
                ? 'Promissory Locked (Awaiting Clearances)'
                : (isRoomRa9439Covered
                    ? 'Discharge via Promissory Note (RA 9439)'
                    : (isAdmin ? 'Admin Override: Private Suite Promissory' : 'Promissory Excluded (Private Suite)'));
        }
    } else {
        typeChip.className = ledger.visitType === 'Outpatient' ? 'chip chip-solid-teal' : 'chip chip-solid-amber';
        typeChip.textContent = ledger.visitType === 'Outpatient' ? 'Outpatient Consultation' : 'Walk-In OTC Ticket';
        originEl.textContent = `${ledger.mrn ? `${ledger.mrn} • ` : ''}${ledger.originLabel}`;
        clinicalEl.textContent = ledger.illnessCategory;
        btnPaid.textContent = ledger.visitType === 'Outpatient' ? 'Settle Outpatient Service Invoice' : 'Settle OTC Service Invoice';
        if (btnPn) {
            btnPn.disabled = true;
            btnPn.textContent = 'Promissory Note (IPD Only)';
        }
        if (pnPolicyBox) {
            pnPolicyBox.classList.remove('hidden');
            pnPolicyBox.textContent = 'RA 9439 Policy: Promissory Note discharge applies strictly to confined ward Inpatients (IPD). Outpatient & Walk-In OTC visits require full settlement.';
        }
    }

    const priorRoomCharges = typeof getLedgerPriorRoomCharges === 'function' ? getLedgerPriorRoomCharges(ledger) : 0;
    const priorSegCount = Array.isArray(ledger.bedTransfers) ? ledger.bedTransfers.filter(s => Number(s.daysInFromBed || 0) > 0).length : 0;
    let roomCost = 0;
    if (isPromissory && typeof ledger.roomCost === 'number') {
        roomCost = ledger.roomCost;
        document.getElementById('bill-room-label').textContent = ledger.visitType === 'Inpatient'
            ? `Room Daily Rate (${ledger.days} day${ledger.days > 1 ? 's' : ''} • Bed Released):`
            : 'Room Daily Rate Charges (Outpatient / OTC):';
    } else if (ledger.visitType === 'Inpatient' && ledger.bedId) {
        roomCost = Number(((roomMatch ? roomMatch.room.rate * ledger.days : 0) + priorRoomCharges).toFixed(2));
        document.getElementById('bill-room-label').textContent = priorSegCount > 0
            ? `Room Charges (${ledger.days}d current + ${priorSegCount} prior transfer segment):`
            : `Room Daily Rate (${ledger.days} day${ledger.days > 1 ? 's' : ''}):`;
        if (daysControl && daysInput) {
            daysControl.classList.remove('hidden');
            daysInput.value = String(ledger.days || 1);
            daysInput.setCustomValidity('');
            syncFieldAria(daysInput, false);
        }
    } else {
        document.getElementById('bill-room-label').textContent = 'Room Daily Rate Charges (Outpatient / OTC):';
    }

    const doctorCost = (isPromissory && typeof ledger.doctorCost === 'number') ? ledger.doctorCost : (ledger.doctorFee || 0);
    document.getElementById('bill-doctor-label').textContent = ledger.doctorName
        ? `Doctor Consultation Fee (${ledger.doctorName}):`
        : 'Doctor Consultation Fee (None for OTC):';

    itemizedContainer.innerHTML = '';
    let pharmacySubtotal = 0;
    if (ledger.pharmacyItems.length === 0) {
        itemizedContainer.innerHTML = '<p class="italic text-slate-400">No pharmacy items charged.</p>';
    } else {
        ledger.pharmacyItems.forEach(item => {
            pharmacySubtotal += item.subtotal;
            const isCreate = Boolean(item.isVatExemptCreate || medications.some(m => m.id === item.drugId && m.isVatExemptCreate));
            const lotBadge = `<span class="font-data font-bold text-brand-700">[${escapeHtml(item.drugId)}${item.batch ? ` • ${escapeHtml(item.batch)}` : ''}]</span>`;
            const createTag = isCreate ? ' <span class="text-[10px] font-bold text-emerald-700">[CREATE VAT-Exempt]</span>' : '';
            const line = document.createElement('div');
            line.className = 'flex justify-between gap-2 border-b border-slate-100 py-1';
            line.innerHTML = `<span>${lotBadge} ${escapeHtml(item.name)}${createTag} × ${item.qty}</span><span class="font-semibold font-data shrink-0">${fmtPeso(item.subtotal)}</span>`;
            itemizedContainer.appendChild(line);
        });
    }

    document.getElementById('bill-room-cost').textContent = fmtPeso(roomCost);
    document.getElementById('bill-doctor-cost').textContent = fmtPeso(doctorCost);
    document.getElementById('bill-pharmacy-cost').textContent = fmtPeso(pharmacySubtotal);

    if (isPromissory) {
        [discountInput, surchargeInput, phicAmtInput, hmoInput].forEach(el => { if (el) el.readOnly = true; });
        if (discountTypeSel) {
            discountTypeSel.value = ledger.discountType || 'None';
            discountTypeSel.disabled = true;
        }
        if (phicCaseSel) phicCaseSel.disabled = true;
        if (phicAmtInput) phicAmtInput.value = String(ledger.philhealthDeduction || 0);
        if (hmoInput) hmoInput.value = String(ledger.hmoDeduction || 0);
        discountInput.value = String(ledger.discountAmount || 0);
        surchargeInput.value = String(ledger.surchargeAmount || 0);
        if (remarksInput) remarksInput.value = ledger.settlementRemarks || '';
        document.getElementById('calc-gross').textContent = fmtPeso(ledger.grossSubtotal || 0);
        document.getElementById('calc-vat-exempt').textContent = `- ${fmtPeso(ledger.vatExemptAmount || 0)}`;
        document.getElementById('calc-statutory-disc').textContent = `- ${fmtPeso(ledger.statutoryDiscountAmount || 0)}`;
        document.getElementById('calc-phic-deduct').textContent = `- ${fmtPeso(ledger.philhealthDeduction || 0)}`;
        document.getElementById('calc-other-deduct').textContent = `- ${fmtPeso((ledger.hmoDeduction || 0) + (ledger.discountAmount || 0))}`;
        if (document.getElementById('calc-surcharge')) document.getElementById('calc-surcharge').textContent = `+ ${fmtPeso(ledger.surchargeAmount || 0)}`;
        if (document.getElementById('calc-vat-basis-note')) document.getElementById('calc-vat-basis-note').textContent = 'Locked Promissory Note statement (read-only until full settlement).';
        document.getElementById('bill-final-total').textContent = fmtPeso(ledger.settledTotal);
    } else {
        const pt = typeof findPatientById === 'function' && ledger.patientId ? findPatientById(ledger.patientId) : null;
        if (discountTypeSel) {
            discountTypeSel.value = (pt && (pt.discountCategory === 'Senior Citizen' || pt.discountCategory === 'PWD'))
                ? pt.discountCategory
                : 'None';
        }
        if (phicCaseSel) phicCaseSel.value = 'NONE';
        if (phicAmtInput) phicAmtInput.value = '0';
        if (hmoInput) hmoInput.value = '0';
        discountInput.value = '0';
        surchargeInput.value = '0';
        if (remarksInput) remarksInput.value = '';
        recalculateTotalBill();
    }
    syncFieldAria(discountInput, false);
    syncFieldAria(surchargeInput, false);
}

function handleStayDaysChange() {
    const ledgerId = parseInt(document.getElementById('billing-patient-select')?.value, 10);
    const ledger = ledgers.find(l => l.id === ledgerId && l.status === 'Active' && l.visitType === 'Inpatient');
    const daysInput = document.getElementById('bill-stay-days');
    if (!ledger || !daysInput) return;

    const rawVal = String(daysInput.value || '').trim();
    const isWholeNumber = /^\d+$/.test(rawVal);
    const parsed = isWholeNumber ? parseInt(rawVal, 10) : NaN;
    if (!isWholeNumber || Number.isNaN(parsed) || parsed < 1 || parsed > 365) {
        daysInput.setCustomValidity('Enter a whole stay duration between 1 and 365 days.');
        syncFieldAria(daysInput, true, true);
        return;
    }

    daysInput.setCustomValidity('');
    syncFieldAria(daysInput, false);
    ledger.days = parsed;
    const match = ledger.bedId ? findBedAndRoom(ledger.bedId) : null;
    const priorRoomCharges = typeof getLedgerPriorRoomCharges === 'function' ? getLedgerPriorRoomCharges(ledger) : 0;
    const priorSegCount = Array.isArray(ledger.bedTransfers) ? ledger.bedTransfers.filter(s => Number(s.daysInFromBed || 0) > 0).length : 0;
    const roomCost = Number(((match ? match.room.rate * ledger.days : 0) + priorRoomCharges).toFixed(2));
    document.getElementById('bill-room-label').textContent = priorSegCount > 0
        ? `Room Charges (${ledger.days}d current + ${priorSegCount} prior transfer segment):`
        : `Room Daily Rate (${ledger.days} day${ledger.days > 1 ? 's' : ''}):`;
    document.getElementById('bill-room-cost').textContent = fmtPeso(roomCost);
    recalculateTotalBill();
    updateDashboardMetrics();

    if (isSupabaseLive()) {
        clearTimeout(_stayDaysSyncTimer);
        _stayDaysSyncTimer = setTimeout(() => {
            window.UnicareBackend.updateInpatientStayDays(ledger.id, parsed).catch(err => {
                showAlert(`Stay Duration Sync Error: ${err.message || 'Unable to save stay days.'}`, true);
            });
        }, 450);
    }
}

function recalculateTotalBill() {
    const ledgerId = parseInt(document.getElementById('billing-patient-select')?.value, 10);
    const ledger = ledgers.find(l => l.id === ledgerId && (l.status === 'Active' || l.status === 'Promissory Note'));
    if (ledger && ledger.status === 'Promissory Note') return null;

    const roomCost = parseFloat(document.getElementById('bill-room-cost')?.textContent.replace(/[₱,]/g, '')) || 0;
    const doctorCost = parseFloat(document.getElementById('bill-doctor-cost')?.textContent.replace(/[₱,]/g, '')) || 0;

    const discountType = document.getElementById('bill-discount-type')?.value || 'None';
    const phicAmtInput = document.getElementById('bill-phic-amount');
    const hmoInput = document.getElementById('bill-hmo-deduction');
    const discountInput = document.getElementById('bill-discount');
    const surchargeInput = document.getElementById('bill-surcharge');

    const rawSurcharge = Math.max(0, parseFloat(surchargeInput?.value) || 0);
    const rawPhic = Math.max(0, parseFloat(phicAmtInput?.value) || 0);
    const rawHmo = Math.max(0, parseFloat(hmoInput?.value) || 0);
    const rawManual = Math.max(0, parseFloat(discountInput?.value) || 0);

    const vatSplit = getLedgerVatSplit(ledger, roomCost, doctorCost);
    const calc = computeStatutoryDeductions({
        vatableGross: vatSplit.vatableGross,
        vatExemptGross: vatSplit.vatExemptGross,
        surcharge: rawSurcharge,
        discountType,
        phicRaw: rawPhic,
        hmoRaw: rawHmo,
        manualDiscRaw: rawManual
    });

    if (document.getElementById('calc-gross')) document.getElementById('calc-gross').textContent = fmtPeso(calc.grossCharges);
    if (document.getElementById('calc-vat-exempt')) document.getElementById('calc-vat-exempt').textContent = `- ${fmtPeso(calc.vatExemptAmount)}`;
    if (document.getElementById('calc-statutory-disc')) document.getElementById('calc-statutory-disc').textContent = `- ${fmtPeso(calc.statutoryDiscountAmount)}`;
    if (document.getElementById('calc-phic-deduct')) document.getElementById('calc-phic-deduct').textContent = `- ${fmtPeso(calc.phicDeduction)}`;
    if (document.getElementById('calc-other-deduct')) document.getElementById('calc-other-deduct').textContent = `- ${fmtPeso(calc.otherDeduction)}`;
    if (document.getElementById('calc-surcharge')) document.getElementById('calc-surcharge').textContent = `+ ${fmtPeso(calc.surcharge)}`;
    if (document.getElementById('calc-vat-basis-note')) document.getElementById('calc-vat-basis-note').textContent = vatSplit.vatBasisLabel;
    if (document.getElementById('bill-final-total')) document.getElementById('bill-final-total').textContent = fmtPeso(calc.netTotal);
    return calc;
}

function fmtPeso(amount) {
    return `₱${Number(amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function openReceiptModal(data) {
    hideAlert(false);
    const modal = document.getElementById('receipt-modal');
    const pill = document.getElementById('receipt-status-pill');
    const isPaid = data.paymentType === 'Paid';

    pill.className = `receipt-pill ${isPaid ? 'receipt-pill-paid' : 'receipt-pill-pn'}`;
    pill.textContent = isPaid
        ? (data.visitType === 'Inpatient' ? 'DISCHARGED (INVOICE PAID)' : 'SERVICE INVOICE PAID')
        : 'RA 9439 PROMISSORY (UNPAID)';

    document.getElementById('receipt-or-no').textContent = data.invoiceNumber || data.orNumber || '—';
    const orRefEl = document.getElementById('receipt-supp-or');
    if (orRefEl) {
        orRefEl.textContent = isPaid
            ? `Collection Ack: ${data.orNumber || '—'}`
            : `Promissory Ref: ${data.orNumber || '—'} (Due ${data.promissoryDueDate || '30d'})`;
    }
    document.getElementById('receipt-patient').textContent = `${data.patientName}${data.mrn ? ` [${data.mrn}]` : ''} (${data.visitType})`;
    const discIdRow = document.getElementById('receipt-discount-id-row');
    const discIdVal = document.getElementById('receipt-discount-id');
    if (discIdRow && discIdVal) {
        const hasStatDisc = Boolean(data.discountType && data.discountType !== 'None');
        discIdRow.classList.toggle('hidden', !hasStatDisc);
        if (hasStatDisc) {
            discIdVal.textContent = `${data.discountType}${data.discountIdNo ? ` • ID: ${data.discountIdNo}` : ' (ID Verified)'}`;
        }
    }
    document.getElementById('receipt-ward').textContent = data.wardReleased;
    const stamp = data.paidAt || data.settledAt || formatSettlementDate(new Date());
    const cashier = data.paidByRole || data.settledByRole || currentRole;
    document.getElementById('receipt-cashier').textContent = `${stamp} • ${data.cashierSignoff || cashier}`;

    // Component 2: Professional Fees Sub-block (PhilHealth Circular 2023-0026)
    const pfEl = document.getElementById('receipt-pf-block');
    if (pfEl) {
        const docMeta = data.doctorName ? DOCTORS.find(d => d.name === data.doctorName) : null;
        pfEl.innerHTML = data.doctorName
            ? `<div class="flex justify-between gap-2"><span><b>${escapeHtml(data.doctorName)}</b> (${escapeHtml(docMeta?.spec || 'Specialist')})</span><span class="font-bold font-data">${fmtPeso(data.doctorCost || 0)}</span></div>
               <p class="text-[10.5px] text-slate-500">PRC: ${escapeHtml(docMeta?.prc || 'Verified')} • PHIC Acc: ${escapeHtml(docMeta?.phicAcc || 'Accredited')}</p>`
            : '<p class="text-[11px] italic text-slate-500">Walk-In OTC Dispensing — No Attending Physician Professional Fee.</p>';
    }

    // Component 3: Itemized Facility & Pharmacy Charges
    const itemsEl = document.getElementById('receipt-items');
    itemsEl.innerHTML = (data.items || []).map(row => `
        <div class="receipt-item-row">
            <div>
                <p class="receipt-item-name">${escapeHtml(row.title)}</p>
                <p class="receipt-item-sub">${escapeHtml(row.subtitle)}</p>
            </div>
            <span class="receipt-item-amt">${fmtPeso(row.amount)}</span>
        </div>
    `).join('') || '<p class="text-[11px] italic text-slate-400">No itemized charges recorded.</p>';

    // Component 1: Summary of Fees & Sequential Statutory Deductions
    document.getElementById('receipt-subtotal').textContent = fmtPeso(data.grossSubtotal || 0);
    const vatEl = document.getElementById('receipt-vat-exempt');
    const statEl = document.getElementById('receipt-stat-disc');
    const phicEl = document.getElementById('receipt-phic-deduct');
    if (vatEl) vatEl.textContent = `- ${fmtPeso(data.vatExemptAmount || 0)}`;
    if (statEl) statEl.textContent = `- ${fmtPeso(data.statutoryDiscountAmount || 0)}`;
    if (phicEl) phicEl.textContent = `- ${fmtPeso(data.philhealthDeduction || 0)}`;
    document.getElementById('receipt-discount').textContent = `- ${fmtPeso((data.hmoDeduction || 0) + (data.discount || 0))}`;
    document.getElementById('receipt-surcharge').textContent = `+ ${fmtPeso(data.surcharge || 0)}`;

    const remEl = document.getElementById('receipt-remarks-line');
    if (remEl) {
        const pnDetail = (!isPaid && data.promissoryComaker)
            ? `Co-Maker: ${data.promissoryComaker}${data.promissoryGuarantorId ? ` [${data.promissoryGuarantorId}]` : ''} (${data.promissorySecurity || 'Co-Maker Guarantee'})${data.promissoryAdminOverride ? ' • Admin Policy Override' : ''} • `
            : '';
        remEl.textContent = `${pnDetail}Remarks: ${data.settlementRemarks || 'Verified against Philippine eSOA & BIR RR 7-2024 Service Invoice format.'}`;
    }

    // IPD Discharge Gate Pass Block
    const gpEl = document.getElementById('receipt-gate-pass');
    if (gpEl) {
        if (data.visitType === 'Inpatient') {
            gpEl.classList.remove('hidden');
            const clr = data.dischargeClearances || {};
            gpEl.innerHTML = `
                <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <p class="gate-pass-title !mb-0">Inpatient Discharge Gate Pass &amp; Multi-Dept Sign-Off</p>
                    <span class="chip chip-green font-data">${escapeHtml(data.gatePassCode || 'GP-ISSUED')}</span>
                </div>
                <div class="gate-pass-grid">
                    <div class="gate-pass-sig"><b>1. Clinical</b><br>${escapeHtml(clr.clinical?.byName || data.doctorName || 'Cleared')}<br><span class="text-slate-500">${escapeHtml(clr.clinical?.prcLicense || 'PRC Verified')}</span></div>
                    <div class="gate-pass-sig"><b>2. Pharmacy</b><br>${escapeHtml(clr.pharmacy?.byName || 'Pharmacist')}<br><span class="text-slate-500">${escapeHtml(clr.pharmacy?.status || 'Cleared')}</span></div>
                    <div class="gate-pass-sig"><b>3. Billing Gate</b><br>${escapeHtml(data.cashierSignoff || cashier)}<br><span class="text-slate-500">Bed → Housekeeping</span></div>
                </div>`;
        } else {
            gpEl.classList.add('hidden');
            gpEl.innerHTML = '';
        }
    }

    document.getElementById('receipt-payment-mode').textContent = isPaid
        ? 'BIR EOPT Service Invoice • Cash / Full Settlement'
        : 'RA 9439 Secured Promissory Note (Unpaid Balance)';
    document.getElementById('receipt-final-total').textContent = fmtPeso(data.finalTotal);
    document.getElementById('receipt-done-btn').textContent = data.isHistoryView
        ? 'Close Invoice'
        : 'Done & Close Invoice';

    openNativeDialog(modal);
    if (modal) modal.scrollTop = 0;
    if (itemsEl) itemsEl.scrollTop = 0;
    document.getElementById('receipt-dialog-title')?.focus({ preventScroll: true });
}

function closeReceiptModal() {
    closeTopLayer(document.getElementById('receipt-modal'));
}

function buildReceiptDataFromLedger(ledger, { isHistoryView = false, bedAlreadyReleased = false } = {}) {
    return {
        paymentType: ledger.status === 'Paid' ? 'Paid' : 'Promissory Note',
        invoiceNumber: ledger.invoiceNumber || `SI-${String(ledger.orNumber || '').replace(/^OR-/, '')}`,
        orNumber: ledger.orNumber || '—',
        gatePassCode: ledger.gatePassCode || null,
        patientName: ledger.name,
        mrn: ledger.mrn || '',
        visitType: ledger.visitType,
        doctorName: ledger.doctorName || null,
        doctorCost: typeof ledger.doctorCost === 'number' ? ledger.doctorCost : (ledger.doctorFee || 0),
        wardReleased: ledger.wardReleased || ledger.originLabel,
        settledAt: ledger.settledAt,
        settledByRole: ledger.settledByRole,
        issuedAt: ledger.issuedAt,
        paidAt: ledger.paidAt,
        paidByRole: ledger.paidByRole,
        cashierSignoff: ledger.cashierSignoff || `${ledger.paidByUser || ledger.issuedByUser || currentUsername} (${ledger.paidByRole || ledger.settledByRole || currentRole})`,
        items: ledger.receiptItems || [],
        grossSubtotal: typeof ledger.grossSubtotal === 'number' ? ledger.grossSubtotal : Number(ledger.settledTotal || 0),
        discountType: ledger.discountType || 'None',
        discountIdNo: ledger.discountIdNo || '',
        vatExemptAmount: ledger.vatExemptAmount || 0,
        statutoryDiscountAmount: ledger.statutoryDiscountAmount || 0,
        philhealthDeduction: ledger.philhealthDeduction || 0,
        hmoDeduction: ledger.hmoDeduction || 0,
        discount: ledger.discountAmount || 0,
        surcharge: ledger.surchargeAmount || 0,
        finalTotal: Number(ledger.settledTotal || 0),
        settlementRemarks: ledger.settlementRemarks || '',
        promissoryComaker: ledger.promissoryComaker || '',
        promissoryGuarantorId: ledger.promissoryGuarantorId || '',
        promissoryAdminOverride: Boolean(ledger.promissoryAdminOverride),
        promissorySecurity: ledger.promissorySecurity || '',
        promissoryDueDate: ledger.promissoryDueDate || '',
        dischargeClearances: ledger.dischargeClearances || null,
        isHistoryView,
        bedAlreadyReleased
    };
}

function viewSettlementReceipt(ledgerId) {
    const ledger = ledgers.find(l => l.id === ledgerId && (l.status === 'Paid' || l.status === 'Promissory Note'));
    if (!ledger) return;
    openReceiptModal(buildReceiptDataFromLedger(ledger, { isHistoryView: true, bedAlreadyReleased: true }));
}

function viewSelectedPromissoryReceipt() {
    const ledgerId = parseInt(document.getElementById('billing-patient-select')?.value, 10);
    if (!Number.isNaN(ledgerId)) viewSettlementReceipt(ledgerId);
}

async function executePromissorySettlement(ledgerId) {
    const ledger = ledgers.find(l => l.id === ledgerId && l.status === 'Promissory Note');
    if (!ledger) {
        showAlert('Billing Notice: Selected Promissory Note account is no longer unpaid.', true);
        return;
    }

    if (isSupabaseLive()) {
        try {
            const rpcRes = await window.UnicareBackend.settlePromissoryNote(ledger.id, ledger.version || null);
            await refreshFromSupabase();
            openReceiptModal(mapRpcReceiptToModalData(rpcRes, { isHistoryView: false, bedAlreadyReleased: true }));
            showAlert(`Promissory Note Paid: ${ledger.name} (${rpcRes.invoice_number || rpcRes.or_number}) settled ${fmtPeso(rpcRes.final_total)} in full.`);
        } catch (err) {
            showAlert(`Promissory Settlement Error: ${err.message || 'Database rejected payment.'}`, true);
        }
        return;
    }

    const paidTimestamp = formatSettlementDate(new Date());
    if (!ledger.issuedAt) ledger.issuedAt = ledger.settledAt || paidTimestamp;
    if (!ledger.issuedByRole) ledger.issuedByRole = ledger.settledByRole || currentRole;

    ledger.status = 'Paid';
    ledger.paidAt = paidTimestamp;
    ledger.paidByRole = currentRole;
    ledger.paidByUser = currentUsername;
    ledger.settledAt = paidTimestamp;
    ledger.settledByRole = currentRole;
    ledger.cashierSignoff = `${currentUsername} (${currentRole})`;
    if (!Array.isArray(ledger.paymentEvents)) ledger.paymentEvents = [];
    ledger.paymentEvents.push({
        eventType: 'PROMISSORY_PAID',
        amount: ledger.settledTotal,
        at: paidTimestamp,
        byRole: currentRole,
        byUser: currentUsername
    });

    appendAuditLog({
        module: 'Billing',
        action: 'SETTLE_PROMISSORY_NOTE',
        entityType: 'billing_ledger',
        entityId: `LEDGER-${ledger.id}`,
        summary: `Settled Promissory Note ${ledger.invoiceNumber || ledger.orNumber} for ${ledger.name} (${fmtPeso(ledger.settledTotal)} Paid).`,
        remarks: `Co-Maker obligation closed by ${currentUsername}.`
    });

    const finalAmount = fmtPeso(ledger.settledTotal);
    showAlert(`Promissory Note Paid: ${ledger.name} (${ledger.invoiceNumber || ledger.orNumber}) settled ${finalAmount} in full.`);
    refreshAllOperationalViews();
    openReceiptModal(buildReceiptDataFromLedger(ledger, { isHistoryView: false, bedAlreadyReleased: true }));
}

function settlePromissoryLedger(ledgerId) {
    const ledger = ledgers.find(l => l.id === ledgerId && l.status === 'Promissory Note');
    if (!ledger) {
        showAlert('Billing Notice: Selected Promissory Note account is no longer unpaid.', true);
        return;
    }
    openConfirmModal({
        title: 'Confirm Promissory Balance Settlement',
        subtitle: `${ledger.name} (${ledger.invoiceNumber || ledger.orNumber || 'Promissory Note'})`,
        message: 'Recording full payment marks this Promissory Note as Paid, updates the Service Invoice, and transfers the receivable into Collected Earnings.',
        confirmLabel: 'Confirm Full Payment',
        tone: 'primary',
        metaRows: [
            { label: 'Service Invoice / Ref', value: ledger.invoiceNumber || ledger.orNumber || '—' },
            { label: 'Patient / Account', value: `${ledger.name} (${ledger.visitType})` },
            { label: 'Co-Maker', value: ledger.promissoryComaker || 'On file' },
            { label: 'Balance Due', value: fmtPeso(ledger.settledTotal) }
        ],
        onConfirm: () => executePromissorySettlement(ledgerId)
    });
}

async function executeDischargeSettlement(ledgerId, paymentType, stayDays, calcPayload, pnMeta = null) {
    const ledger = ledgers.find(l => l.id === ledgerId && l.status === 'Active');
    if (!ledger) return;

    if (isSupabaseLive()) {
        try {
            clearTimeout(_stayDaysSyncTimer);
            if (ledger.visitType === 'Inpatient' && stayDays !== ledger.days) {
                await window.UnicareBackend.updateInpatientStayDays(ledger.id, stayDays);
            }
            const rpcRes = await window.UnicareBackend.settleBillingLedger({
                billingLedgerId: ledger.id,
                paymentType,
                discount: calcPayload.manualDiscount || 0,
                surcharge: calcPayload.surcharge || 0,
                expectedVersion: ledger.version || null,
                discountType: calcPayload.discountType || 'None',
                phicCaseCode: calcPayload.phicCode || 'NONE',
                phicAmount: calcPayload.phicDeduction || 0,
                hmoAmount: calcPayload.hmoAmount || 0,
                remarks: (pnMeta && pnMeta.remarks) || calcPayload.remarks || '',
                pnComaker: pnMeta ? `${pnMeta.comakerName} (${pnMeta.comakerRel})` : null,
                pnGuarantorId: pnMeta?.comakerGovId || null,
                pnContact: pnMeta?.comakerContact || null,
                pnSecurity: pnMeta?.securityType || null,
                pnDueDate: pnMeta?.dueDate || null
            });
            await refreshFromSupabase();
            openReceiptModal(mapRpcReceiptToModalData(rpcRes, { isHistoryView: false, bedAlreadyReleased: false }));
            showAlert(
                paymentType === 'Paid'
                    ? `Service Invoice Settled [${rpcRes.invoice_number || rpcRes.or_number}]: ${ledger.name} paid ${fmtPeso(rpcRes.final_total)}.`
                    : `RA 9439 Promissory Note Issued [${rpcRes.invoice_number || rpcRes.or_number}]: ${ledger.name} discharged (Balance: ${fmtPeso(rpcRes.final_total)}).`
            );
        } catch (err) {
            showAlert(`Billing Error: ${err.message || 'Database rejected settlement.'}`, true);
        }
        return;
    }

    ledger.days = ledger.visitType === 'Inpatient' && ledger.bedId ? stayDays : ledger.days;
    const roomMatch = (ledger.visitType === 'Inpatient' && ledger.bedId) ? findBedAndRoom(ledger.bedId) : null;
    const priorRoomCharges = typeof getLedgerPriorRoomCharges === 'function' ? getLedgerPriorRoomCharges(ledger) : 0;
    const currentRoomCost = roomMatch ? roomMatch.room.rate * ledger.days : 0;
    const roomCost = Number((currentRoomCost + priorRoomCharges).toFixed(2));
    const doctorCost = ledger.doctorFee || 0;
    const pharmacyCost = Number(ledger.pharmacyItems.reduce((sum, item) => sum + item.subtotal, 0).toFixed(2));
    const grossSubtotal = Number((roomCost + doctorCost + pharmacyCost).toFixed(2));

    const receiptItems = [];
    if (Array.isArray(ledger.bedTransfers)) {
        ledger.bedTransfers.forEach(seg => {
            if (Number(seg.daysInFromBed || 0) > 0) {
                receiptItems.push({
                    title: `${seg.fromType} Prior Stay Segment (${seg.fromRoom})`,
                    subtitle: `${seg.fromRoom} • ${seg.fromLabel} • ${seg.daysInFromBed} day${seg.daysInFromBed > 1 ? 's' : ''} @ ${fmtPeso(seg.fromRate)}/day (frozen before transfer)`,
                    amount: Number((seg.daysInFromBed * seg.fromRate).toFixed(2))
                });
            }
        });
    }
    if (roomMatch && currentRoomCost > 0) {
        receiptItems.push({
            title: `${roomMatch.room.type} Room Charges`,
            subtitle: `${roomMatch.room.room} • ${ledger.days} day${ledger.days > 1 ? 's' : ''} @ ${fmtPeso(roomMatch.room.rate)}/day`,
            amount: currentRoomCost
        });
    }
    if (ledger.doctorName && doctorCost > 0) {
        const docMeta = DOCTORS.find(d => d.name === ledger.doctorName);
        receiptItems.push({
            title: 'Attending Specialist Consultation',
            subtitle: docMeta ? `${ledger.doctorName} (${docMeta.spec})` : ledger.doctorName,
            amount: doctorCost
        });
    }
    ledger.pharmacyItems.forEach(item => {
        receiptItems.push({
            title: `[${item.drugId}${item.batch ? ` • ${item.batch}` : ''}] ${item.name}`,
            subtitle: `${item.qty} unit${item.qty > 1 ? 's' : ''} @ ${fmtPeso(item.price)}`,
            amount: item.subtotal
        });
    });

    const now = new Date();
    const seqStr = String(invoiceCounter++).padStart(2, '0');
    const dateStamp = formatOrDateStamp(now);
    const invoiceNumber = `SI-${dateStamp}-${seqStr}`;
    const orNumber = `OR-${dateStamp}-${String(receiptCounter++).padStart(2, '0')}`;
    const gatePassCode = ledger.visitType === 'Inpatient'
        ? `GP-${dateStamp}-${String(gatePassCounter++).padStart(2, '0')}`
        : null;
    const settledAt = formatSettlementDate(now);
    const wardReleased = roomMatch
        ? `${roomMatch.room.room} • ${roomMatch.bed.label} (${roomMatch.room.type} → Housekeeping)`
        : ledger.originLabel;
    const cashierSignoff = `${currentUsername || 'billing.01'} (${currentRole})`;
    const ptRec = (typeof findPatientById === 'function' && ledger.patientId) ? findPatientById(ledger.patientId) : null;

    ledger.settledTotal = calcPayload.netTotal;
    ledger.grossSubtotal = grossSubtotal;
    ledger.vatableGross = calcPayload.vatableGross;
    ledger.vatExemptGross = calcPayload.vatExemptGross;
    ledger.roomCost = roomCost;
    ledger.doctorCost = doctorCost;
    ledger.pharmacyCost = pharmacyCost;
    ledger.discountType = calcPayload.discountType;
    ledger.discountIdNo = (ptRec && ptRec.discountIdNo) || '';
    ledger.vatExemptAmount = calcPayload.vatExemptAmount;
    ledger.statutoryDiscountAmount = calcPayload.statutoryDiscountAmount;
    ledger.philhealthCaseCode = calcPayload.phicCode;
    ledger.philhealthDeduction = calcPayload.phicDeduction;
    ledger.hmoDeduction = calcPayload.hmoAmount;
    ledger.discountAmount = calcPayload.manualDiscount;
    ledger.surchargeAmount = calcPayload.surcharge;
    ledger.settlementRemarks = (pnMeta && pnMeta.remarks) || calcPayload.remarks;
    ledger.cashierSignoff = cashierSignoff;
    ledger.invoiceNumber = invoiceNumber;
    ledger.orNumber = orNumber;
    ledger.gatePassCode = gatePassCode;
    ledger.issuedAt = settledAt;
    ledger.issuedByRole = currentRole;
    ledger.issuedByUser = currentUsername;
    ledger.settledAt = settledAt;
    ledger.settledByRole = currentRole;
    ledger.wardReleased = wardReleased;
    ledger.receiptItems = receiptItems;

    if (ledger.visitType === 'Inpatient') {
        const clr = ensureLedgerClearances(ledger);
        clr.billing = {
            status: 'Cleared',
            byName: cashierSignoff,
            byRole: currentRole,
            remarks: ledger.settlementRemarks || 'Final SOA & Gate Pass issued.',
            at: settledAt
        };
    }

    if (roomMatch) {
        releaseBed(roomMatch.bed, true);
    }

    if (ledger.visitType === 'Outpatient') {
        appointments.forEach(a => {
            if (a.ledgerId === ledger.id && a.status === 'Active') {
                a.status = 'Settled';
                a.settledAt = settledAt;
                a.settlementStatus = paymentType;
            }
        });
    }

    if (paymentType === 'Paid') {
        ledger.status = 'Paid';
        ledger.paidAt = settledAt;
        ledger.paidByRole = currentRole;
        ledger.paidByUser = currentUsername;
        ledger.paymentEvents = [{ eventType: 'SETTLED_PAID', amount: calcPayload.netTotal, at: settledAt, byRole: currentRole, byUser: currentUsername }];
    } else {
        ledger.status = 'Promissory Note';
        ledger.paidAt = null;
        ledger.paidByRole = null;
        ledger.promissoryComaker = `${pnMeta.comakerName} (${pnMeta.comakerRel})`;
        ledger.promissoryGuarantorId = pnMeta.comakerGovId || '';
        ledger.promissoryAdminOverride = Boolean(pnMeta.isPrivateRoomOverride);
        ledger.promissoryContact = pnMeta.comakerContact;
        ledger.promissorySecurity = pnMeta.securityType;
        ledger.promissoryDueDate = pnMeta.dueDate;
        ledger.paymentEvents = [{ eventType: 'PROMISSORY_ISSUED', amount: calcPayload.netTotal, at: settledAt, byRole: currentRole, byUser: currentUsername }];
    }

    appendAuditLog({
        module: 'Billing',
        action: paymentType === 'Paid' ? 'SETTLE_SERVICE_INVOICE' : 'ISSUE_RA9439_PROMISSORY',
        entityType: 'billing_ledger',
        entityId: `LEDGER-${ledger.id}`,
        summary: `${paymentType === 'Paid' ? 'Settled' : 'Issued RA 9439 Promissory'} ${invoiceNumber}${gatePassCode ? ` (${gatePassCode})` : ''} for ${ledger.name} (${fmtPeso(calcPayload.netTotal)}).`,
        remarks: ledger.settlementRemarks || `Discount: ${calcPayload.discountType}, PHIC: ${fmtPeso(calcPayload.phicDeduction)}`,
        signedBy: cashierSignoff
    });

    showAlert(
        paymentType === 'Paid'
            ? `Service Invoice Settled [${invoiceNumber}]: ${ledger.name} paid ${fmtPeso(calcPayload.netTotal)}.`
            : `RA 9439 Promissory Note Issued [${invoiceNumber}]: ${ledger.name} discharged (Balance: ${fmtPeso(calcPayload.netTotal)}).`
    );

    refreshAllOperationalViews();
    openReceiptModal(buildReceiptDataFromLedger(ledger, { isHistoryView: false, bedAlreadyReleased: false }));
}

function handlePromissoryModalSubmit(e) {
    e.preventDefault();
    if (!validateFormControls(e.target) || !pendingPromissoryPayload) return;
    const pnMeta = {
        comakerName: document.getElementById('pn-comaker-name').value.trim(),
        comakerRel: document.getElementById('pn-comaker-rel').value.trim(),
        comakerContact: document.getElementById('pn-comaker-contact').value.trim(),
        comakerGovId: document.getElementById('pn-comaker-id')?.value.trim() || '',
        securityType: document.getElementById('pn-security-type').value,
        dueDate: document.getElementById('pn-due-date').value,
        remarks: document.getElementById('pn-remarks').value.trim(),
        isPrivateRoomOverride: Boolean(pendingPromissoryPayload.isPrivateRoomOverride)
    };
    const payload = pendingPromissoryPayload;
    pendingPromissoryPayload = null;
    closeTopLayer(document.getElementById('promissory-modal'));
    executeDischargeSettlement(payload.ledgerId, 'Promissory Note', payload.verifiedDays, payload.calcPayload, pnMeta);
}

function processDischarge(paymentType) {
    const ledgerId = parseInt(document.getElementById('billing-patient-select')?.value, 10);
    const ledger = ledgers.find(l => l.id === ledgerId && (l.status === 'Active' || l.status === 'Promissory Note'));
    if (!ledger) {
        showAlert('Billing Notice: No eligible account selected to settle.', true);
        return;
    }

    if (ledger.status === 'Promissory Note') {
        settlePromissoryLedger(ledger.id);
        return;
    }

    if (ledger.visitType === 'Inpatient' && !isLedgerDischargeCleared(ledger)) {
        showAlert('Clearance Gate Locked: Complete Attending Physician (Clinical) and Pharmacist clearances before discharging.', true);
        return;
    }

    const roomMatch = (ledger.visitType === 'Inpatient' && ledger.bedId) ? findBedAndRoom(ledger.bedId) : null;
    const isPrivateRoom = Boolean(roomMatch && roomMatch.room.ra9439Covered === false);
    const isAdmin = currentRole === 'Hospital Administrator';
    if (paymentType === 'Promissory Note') {
        if (ledger.visitType !== 'Inpatient') {
            showAlert('RA 9439 Policy: Promissory Note discharge applies to Inpatient (IPD) accounts only.', true);
            return;
        }
        if (isPrivateRoom && !isAdmin) {
            showAlert(`RA 9439 Private Room Exception: ${roomMatch.room.room} is a Private Single Suite and requires full Service Invoice settlement (or Hospital Administrator override).`, true);
            return;
        }
    }

    const daysInput = document.getElementById('bill-stay-days');
    let verifiedDays = ledger.days || 1;
    if (ledger.visitType === 'Inpatient' && ledger.bedId && daysInput) {
        const rawDays = String(daysInput.value || '').trim();
        const parsedDays = /^\d+$/.test(rawDays) ? parseInt(rawDays, 10) : NaN;
        if (Number.isNaN(parsedDays) || parsedDays < 1 || parsedDays > 365) {
            daysInput.setCustomValidity('Enter a whole stay duration between 1 and 365 days.');
            syncFieldAria(daysInput, true, true);
            daysInput.focus();
            showAlert('Billing Validation Error: Stay duration must be between 1 and 365 days.', true);
            return;
        }
        verifiedDays = parsedDays;
        ledger.days = parsedDays;
    }

    const calc = recalculateTotalBill();
    const calcPayload = {
        ...calc,
        discountType: document.getElementById('bill-discount-type')?.value || 'None',
        phicCode: document.getElementById('bill-phic-case')?.value || 'NONE',
        hmoAmount: Math.max(0, parseFloat(document.getElementById('bill-hmo-deduction')?.value) || 0),
        manualDiscount: Math.max(0, parseFloat(document.getElementById('bill-discount')?.value) || 0),
        remarks: (document.getElementById('bill-remarks')?.value || '').trim()
    };

    if (paymentType === 'Promissory Note') {
        const isPrivateRoomOverride = isPrivateRoom && isAdmin;
        pendingPromissoryPayload = { ledgerId: ledger.id, verifiedDays, calcPayload, isPrivateRoomOverride };
        const modal = document.getElementById('promissory-modal');
        const form = document.getElementById('promissory-form');
        if (form) {
            form.reset();
            form.querySelectorAll('input, select, textarea').forEach(el => {
                el.setCustomValidity('');
                el.classList.remove('user-invalid-fallback', 'user-valid-fallback');
                syncFieldAria(el, false);
            });
        }
        const overrideBanner = document.getElementById('pn-private-override-banner');
        if (overrideBanner) {
            overrideBanner.classList.toggle('hidden', !isPrivateRoomOverride);
            if (isPrivateRoomOverride) {
                overrideBanner.textContent = `Outside Statutory RA 9439 Coverage (${roomMatch.room.room} Private Suite) — Hospital Administrator Policy Override will be permanently audited.`;
            }
        }
        document.getElementById('pn-modal-sub').textContent = `${ledger.name} (${ledger.originLabel}) • Balance: ${fmtPeso(calc.netTotal)}`;
        document.getElementById('pn-due-date').value = addDaysToTodayIso(30);
        document.getElementById('pn-remarks').value = calcPayload.remarks;
        openNativeDialog(modal);
        requestAnimationFrame(() => document.getElementById('pn-comaker-name')?.focus());
        return;
    }

    openConfirmModal({
        title: 'Confirm Service Invoice Settlement',
        subtitle: `${ledger.name} (${ledger.visitType})`,
        message: roomMatch
            ? 'Settling this Service Invoice issues a BIR EOPT Statement of Account, prints the Discharge Gate Pass, moves the bed to Housekeeping turnover, and records Paid revenue.'
            : 'Settling this Service Invoice closes the active ledger and adds the collected total to Hospital Earnings.',
        confirmLabel: 'Confirm & Issue Service Invoice',
        tone: 'primary',
        metaRows: [
            { label: 'Patient / Account', value: `${ledger.name} (${ledger.visitType})` },
            { label: 'Gross Charges + Surcharge', value: `${fmtPeso(calc.grossCharges)} (+ ${fmtPeso(calc.surcharge)} surch.)` },
            { label: '12% VAT Exempt + 20% SC/PWD', value: `- ${fmtPeso(calc.vatExemptAmount + calc.statutoryDiscountAmount)}` },
            { label: 'PhilHealth + HMO/Other', value: `- ${fmtPeso(calc.phicDeduction + calc.otherDeduction)}` },
            { label: 'Net Payable Balance', value: fmtPeso(calc.netTotal) }
        ],
        onConfirm: () => executeDischargeSettlement(ledger.id, 'Paid', verifiedDays, calcPayload)
    });
}

function isSettlementHistoryUnlocked() {
    return currentRole === 'Hospital Administrator' || sessionHistoryOverride;
}

function setHistoryFilter(filter) {
    historyActiveFilter = filter;
    const tabIdMap = { all: 'hist-tab-all', Paid: 'hist-tab-Paid', 'Promissory Note': 'hist-tab-Promissory' };
    syncTablistSelection(['hist-tab-all', 'hist-tab-Paid', 'hist-tab-Promissory'], tabIdMap[filter] || 'hist-tab-all');
    renderSettlementHistory();
}

async function lockSettlementHistory() {
    if (isSupabaseLive()) {
        await window.UnicareBackend.revokeHistoryOverride().catch(() => {});
        await refreshFromSupabase();
        showAlert('Settlement History locked for this session.');
        return;
    }
    sessionHistoryOverride = false;
    renderSettlementHistory();
    showAlert('Settlement History locked for this session.');
}

async function handleAdminHistoryUnlock(e) {
    e.preventDefault();
    setDialogInlineError('admin-unlock-error', '');
    const userInput = document.getElementById('admin-unlock-username');
    const passInput = document.getElementById('admin-unlock-password');
    const uname = (userInput.value || '').trim();
    const pwd = passInput ? (passInput.value || '') : '';

    userInput.setCustomValidity('');
    if (!isSupabaseLive() && uname.length >= 3 && !/^admin(\.[a-z0-9_-]+)?$|^administrator$/i.test(uname)) {
        userInput.setCustomValidity('Enter an authorized Administrator username (e.g. admin.recto).');
    }

    if (!validateFormControls(e.target)) {
        const msg = 'Admin Authorization Failed: Provide valid Administrator credentials to unlock Settlement History.';
        setDialogInlineError('admin-unlock-error', msg);
        showAlert(msg, true);
        return;
    }

    if (isSupabaseLive()) {
        const submitBtn = document.getElementById('admin-unlock-submit-btn');
        await withButtonBusy(submitBtn, 'Verifying…', async () => {
            try {
                await window.UnicareBackend.verifyAdminAndGrantHistoryOverride(uname, pwd, null, 120);
                e.target.reset();
                await closeTopLayer(document.getElementById('admin-unlock-modal'));
                await refreshFromSupabase();
                showAlert(`Admin Authorization Verified: Settlement History unlocked for this session (${uname}).`);
            } catch (err) {
                const msg = `Admin Authorization Failed: ${err.message || 'Invalid Administrator credentials.'}`;
                setDialogInlineError('admin-unlock-error', msg);
                showAlert(msg, true);
            }
        });
        return;
    }

    sessionHistoryOverride = true;
    appendAuditLog({
        module: 'Security',
        action: 'UNLOCK_SETTLEMENT_HISTORY',
        entityType: 'history_access_override',
        entityId: currentUsername,
        summary: `Administrator (${uname}) unlocked Settlement History for ${currentUsername}.`,
        remarks: '30-minute audited Billing History override.'
    });
    closeTopLayer(document.getElementById('admin-unlock-modal'));
    renderSettlementHistory();
    showAlert(`Admin Authorization Verified: Settlement History unlocked for this session (${uname}).`);
}

function renderSettlementHistory() {
    const lockCard = document.getElementById('history-lock-card');
    const unlockedPanel = document.getElementById('history-unlocked-panel');
    const authBadge = document.getElementById('history-auth-badge');
    const relockBtn = document.getElementById('history-relock-btn');
    const tbody = document.getElementById('settlement-history-body');
    const countEl = document.getElementById('history-result-count');
    if (!lockCard || !unlockedPanel || !tbody) return;

    const isHistoryUnlocked = currentRole === 'Hospital Administrator' || sessionHistoryOverride;
    lockCard.classList.toggle('hidden', isHistoryUnlocked);
    lockCard.hidden = isHistoryUnlocked;
    unlockedPanel.classList.toggle('hidden', !isHistoryUnlocked);
    unlockedPanel.hidden = !isHistoryUnlocked;

    if (!isHistoryUnlocked) return;

    if (authBadge) {
        authBadge.textContent = currentRole === 'Hospital Administrator'
            ? 'Unlocked • Hospital Administrator'
            : 'Unlocked • Admin Session Override';
    }
    if (relockBtn) {
        relockBtn.classList.toggle('hidden', currentRole === 'Hospital Administrator');
    }

    const allClosed = ledgers
        .filter(l => l.status === 'Paid' || l.status === 'Promissory Note')
        .slice()
        .reverse();

    const filtered = allClosed.filter(l => historyActiveFilter === 'all' || l.status === historyActiveFilter);

    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="table-empty-cell p-6 text-center text-xs italic text-slate-400">No ${historyActiveFilter === 'all' ? 'settled or promissory' : historyActiveFilter.toLowerCase()} records yet.</td></tr>`;
    } else {
        tbody.innerHTML = filtered.map(l => {
            const isPaid = l.status === 'Paid';
            const statusBadge = isPaid
                ? '<span class="pharm-badge pharm-badge-green">Paid</span>'
                : '<span class="pharm-badge pharm-badge-amber">Promissory Note (Unpaid)</span>';
            const settleBtn = !isPaid
                ? `<button type="button" data-ledger-id="${l.id}" onclick="settlePromissoryLedger(${l.id})" class="btn-hist-pri">Settle Balance</button>`
                : '';
            const docNo = l.invoiceNumber || l.orNumber || '—';
            return `
                <tr>
                    <th scope="row" class="font-data font-bold text-slate-900 whitespace-nowrap">${escapeHtml(docNo)}</th>
                    <td>
                        <div class="cell-stack">
                            <span class="font-semibold text-slate-800">${escapeHtml(l.name)}</span>
                            <span class="text-[11px] text-slate-500">${escapeHtml(l.visitType)} • ${escapeHtml(l.originLabel)}</span>
                        </div>
                    </td>
                    <td class="font-data font-bold text-slate-900 whitespace-nowrap">${fmtPeso(l.settledTotal)}</td>
                    <td>${statusBadge}</td>
                    <td>
                        <div class="cell-stack">
                            <span class="font-data text-slate-700">${escapeHtml(l.settledAt || '—')}</span>
                            <span class="text-[11px] text-slate-500">${escapeHtml(l.cashierSignoff || l.settledByRole || '—')}</span>
                        </div>
                    </td>
                    <td>
                        <div class="hist-actions-cell">
                            <button type="button" onclick="viewSettlementReceipt(${l.id})" class="btn-hist-sec">View / Print SOA</button>
                            ${settleBtn}
                        </div>
                    </td>
                </tr>`;
        }).join('');
    }

    if (countEl) {
        countEl.textContent = `Showing ${filtered.length} of ${allClosed.length} settlement record${allClosed.length === 1 ? '' : 's'}.`;
    }
}
