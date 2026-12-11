/**
 * UNICARE Module — Unified Billing — RA 9439 Promissory Policy & Settlement History
 */
/* ============================================================================
   6. MODULE 4: UNIFIED BILLING, PROMISSORY RECEIVABLES & SETTLEMENT HISTORY
   ============================================================================ */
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

function renderBillingOptions() {
    const pnCountEl = document.getElementById('bill-pn-count');
    if (pnCountEl) {
        pnCountEl.textContent = String(ledgers.filter(l => l.status === 'Promissory Note').length);
    }

    const select = document.getElementById('billing-patient-select');
    select.innerHTML = '';

    const queueList = getFilteredActiveLedgers();
    if (queueList.length === 0) {
        const emptyText = billingActiveFilter === 'Promissory'
            ? 'No Unpaid Promissory Notes'
            : 'No Active Accounts in Selected Queue';
        select.innerHTML = `<option value="">${emptyText}</option>`;
        loadPatientBillDetails();
        renderSettlementHistory();
        return;
    }

    queueList.forEach(l => {
        const opt = document.createElement('option');
        opt.value = String(l.id);
        opt.textContent = l.status === 'Promissory Note'
            ? `[Promissory • ${l.visitType}] ${l.name} (${l.orNumber || l.originLabel})`
            : `[${l.visitType}] ${l.name} (${l.originLabel})`;
        select.appendChild(opt);
    });
    select.value = String(queueList[0].id);

    loadPatientBillDetails();
    renderSettlementHistory();
}

function loadPatientBillDetails() {
    const ledgerId = parseInt(document.getElementById('billing-patient-select').value, 10);
    const ledger = ledgers.find(l => l.id === ledgerId && (l.status === 'Active' || l.status === 'Promissory Note'));

    const itemizedContainer = document.getElementById('bill-pharmacy-itemized');
    const typeChip = document.getElementById('bill-meta-type');
    const originEl = document.getElementById('bill-meta-origin');
    const clinicalEl = document.getElementById('bill-meta-clinical');
    const btnPaid = document.getElementById('btn-settle-paid');
    const btnPn = document.getElementById('btn-settle-pn');
    const btnViewPn = document.getElementById('btn-view-pn-receipt');
    const pnPolicyNote = document.getElementById('bill-pn-policy-note');
    const finalLabel = document.getElementById('bill-final-label');
    const discountInput = document.getElementById('bill-discount');
    const surchargeInput = document.getElementById('bill-surcharge');
    const daysControl = document.getElementById('bill-days-control');
    const daysInput = document.getElementById('bill-stay-days');

    discountInput.readOnly = false;
    surchargeInput.readOnly = false;
    if (daysControl) daysControl.classList.add('hidden');
    if (daysInput) {
        daysInput.value = '1';
        daysInput.setCustomValidity('');
        syncFieldAria(daysInput, false);
    }
    if (btnPn) {
        btnPn.classList.remove('hidden');
        btnPn.disabled = false;
        btnPn.removeAttribute('title');
        btnPn.removeAttribute('aria-describedby');
    }
    if (pnPolicyNote) pnPolicyNote.classList.add('hidden');
    if (btnViewPn) btnViewPn.classList.add('hidden');
    if (finalLabel) finalLabel.textContent = 'Final Calculated Balance:';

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
        discountInput.value = 0;
        discountInput.max = '0';
        discountInput.setCustomValidity('');
        surchargeInput.value = 0;
        document.getElementById('bill-final-total').textContent = '₱0.00';
        itemizedContainer.innerHTML = `<p class="italic text-slate-400">${billingActiveFilter === 'Promissory' ? 'No unpaid promissory note selected.' : 'No active ledger selected.'}</p>`;
        btnPaid.textContent = 'Settle Bill';
        if (btnPn) {
            btnPn.disabled = true;
            btnPn.textContent = 'Promissory Note (IPD Only)';
        }
        return;
    }

    const isPromissory = ledger.status === 'Promissory Note';

    if (isPromissory) {
        typeChip.className = 'chip chip-solid-amber';
        typeChip.textContent = `Promissory Note (Unpaid) • ${ledger.visitType}`;
        originEl.textContent = `${ledger.orNumber || '—'} • ${ledger.originLabel}`;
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
        originEl.textContent = ledger.originLabel;
        clinicalEl.textContent = ledger.illnessCategory;
        btnPaid.textContent = 'Settle Bill & Discharge Ward';
        if (btnPn) {
            btnPn.disabled = false;
            btnPn.textContent = 'Discharge via Promissory Note';
        }
    } else if (ledger.visitType === 'Outpatient') {
        typeChip.className = 'chip chip-solid-teal';
        typeChip.textContent = 'Outpatient Consultation';
        originEl.textContent = ledger.originLabel;
        clinicalEl.textContent = ledger.illnessCategory;
        btnPaid.textContent = 'Settle Outpatient Bill';
        if (btnPn) {
            btnPn.disabled = true;
            btnPn.textContent = 'Promissory Note (IPD Only)';
            btnPn.setAttribute('title', 'Promissory Notes apply to Inpatient (IPD) discharges only under RA 9439.');
            btnPn.setAttribute('aria-describedby', 'bill-pn-policy-note');
        }
        if (pnPolicyNote) pnPolicyNote.classList.remove('hidden');
    } else {
        typeChip.className = 'chip chip-solid-amber';
        typeChip.textContent = 'Walk-In OTC Ticket';
        originEl.textContent = ledger.originLabel;
        clinicalEl.textContent = ledger.illnessCategory;
        btnPaid.textContent = 'Settle OTC Cash Receipt';
        if (btnPn) {
            btnPn.disabled = true;
            btnPn.textContent = 'Promissory Note (IPD Only)';
            btnPn.setAttribute('title', 'Promissory Notes apply to Inpatient (IPD) discharges only under RA 9439.');
            btnPn.setAttribute('aria-describedby', 'bill-pn-policy-note');
        }
        if (pnPolicyNote) pnPolicyNote.classList.remove('hidden');
    }

    let roomCost = 0;
    if (isPromissory && typeof ledger.roomCost === 'number') {
        roomCost = ledger.roomCost;
        document.getElementById('bill-room-label').textContent = ledger.visitType === 'Inpatient'
            ? `Room Daily Rate (${ledger.days} day${ledger.days > 1 ? 's' : ''} • Bed Released):`
            : 'Room Daily Rate Charges (Outpatient / OTC):';
    } else if (ledger.visitType === 'Inpatient' && ledger.bedId) {
        const match = findBedAndRoom(ledger.bedId);
        roomCost = match ? match.room.rate * ledger.days : 0;
        document.getElementById('bill-room-label').textContent = `Room Daily Rate (${ledger.days} day${ledger.days > 1 ? 's' : ''}):`;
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
            const line = document.createElement('div');
            line.className = 'flex justify-between gap-2 border-b border-slate-100 py-0.5';
            line.innerHTML = `<span>${escapeHtml(item.name)} (x${item.qty})</span><span class="font-semibold font-data shrink-0">${fmtPeso(item.subtotal)}</span>`;
            itemizedContainer.appendChild(line);
        });
    }

    document.getElementById('bill-room-cost').textContent = fmtPeso(roomCost);
    document.getElementById('bill-doctor-cost').textContent = fmtPeso(doctorCost);
    document.getElementById('bill-pharmacy-cost').textContent = fmtPeso(pharmacySubtotal);

    if (isPromissory) {
        discountInput.value = ledger.discountAmount || 0;
        surchargeInput.value = ledger.surchargeAmount || 0;
        discountInput.readOnly = true;
        surchargeInput.readOnly = true;
        document.getElementById('bill-final-total').textContent = fmtPeso(ledger.settledTotal);
    } else {
        discountInput.value = 0;
        surchargeInput.value = 0;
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
    const roomCost = match ? match.room.rate * ledger.days : 0;
    document.getElementById('bill-room-label').textContent = `Room Daily Rate (${ledger.days} day${ledger.days > 1 ? 's' : ''}):`;
    document.getElementById('bill-room-cost').textContent = fmtPeso(roomCost);
    recalculateTotalBill();
    updateDashboardMetrics();

    if (isSupabaseLive()) {
        clearTimeout(_stayDaysSyncTimer);
        _stayDaysSyncTimer = setTimeout(() => {
            window.UnicareBackend.updateInpatientStayDays(ledger.id, parsed).catch(err => {
                showAlert(`Stay Duration Sync Error: ${err.message || 'Unable to save stay days.'}`, true);
            });
        }, 300);
    }
}

function recalculateTotalBill() {
    const roomCost = parseFloat(document.getElementById('bill-room-cost').textContent.replace(/[₱,]/g, '')) || 0;
    const doctorCost = parseFloat(document.getElementById('bill-doctor-cost').textContent.replace(/[₱,]/g, '')) || 0;
    const pharmacyCost = parseFloat(document.getElementById('bill-pharmacy-cost').textContent.replace(/[₱,]/g, '')) || 0;

    const discountInput = document.getElementById('bill-discount');
    const surchargeInput = document.getElementById('bill-surcharge');
    const rawSurcharge = Math.max(0, parseFloat(surchargeInput?.value) || 0);
    if (surchargeInput && !surchargeInput.readOnly) {
        if (!surchargeInput.validity.valid) {
            syncFieldAria(surchargeInput, true, true);
        } else {
            syncFieldAria(surchargeInput, false);
        }
    }

    const rawDiscount = Math.max(0, parseFloat(discountInput?.value) || 0);
    const subtotal = Number((roomCost + doctorCost + pharmacyCost).toFixed(2));
    const maxDiscount = Number((subtotal + rawSurcharge).toFixed(2));

    if (discountInput && !discountInput.readOnly) {
        discountInput.max = String(maxDiscount);
        if (rawDiscount > maxDiscount) {
            discountInput.setCustomValidity(`Discount cannot exceed billable total (${fmtPeso(maxDiscount)}).`);
            syncFieldAria(discountInput, true, true);
        } else if (!discountInput.validity.valid) {
            syncFieldAria(discountInput, true, true);
        } else {
            discountInput.setCustomValidity('');
            syncFieldAria(discountInput, false);
        }
    }

    const appliedDiscount = Math.min(rawDiscount, maxDiscount);
    const finalTotal = Number(Math.max(0, subtotal + rawSurcharge - appliedDiscount).toFixed(2));

    document.getElementById('bill-final-total').textContent = fmtPeso(finalTotal);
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
        ? (data.visitType === 'Inpatient' ? 'DISCHARGED (PAID)' : 'SETTLED (PAID)')
        : 'PROMISSORY NOTE (UNPAID)';

    document.getElementById('receipt-or-no').textContent = data.orNumber;
    document.getElementById('receipt-patient').textContent = `${data.patientName} (${data.visitType})`;
    document.getElementById('receipt-ward').textContent = data.wardReleased;
    const stamp = data.paidAt || data.settledAt || formatSettlementDate(new Date());
    const cashier = data.paidByRole || data.settledByRole || currentRole;
    const pnNote = (data.issuedAt && data.paidAt && data.issuedAt !== data.paidAt)
        ? ` (PN Issued: ${data.issuedAt})`
        : '';
    document.getElementById('receipt-cashier').textContent = `${stamp} • ${cashier}${pnNote}`;

    const itemsEl = document.getElementById('receipt-items');
    itemsEl.innerHTML = data.items.map(row => `
        <div class="receipt-item-row">
            <div>
                <p class="receipt-item-name">${escapeHtml(row.title)}</p>
                <p class="receipt-item-sub">${escapeHtml(row.subtitle)}</p>
            </div>
            <span class="receipt-item-amt">${fmtPeso(row.amount)}</span>
        </div>
    `).join('') || '<p class="text-[11px] italic text-slate-400">No itemized charges recorded.</p>';

    document.getElementById('receipt-subtotal').textContent = fmtPeso(data.grossSubtotal);
    document.getElementById('receipt-discount').textContent = `- ${fmtPeso(data.discount)}`;
    document.getElementById('receipt-surcharge').textContent = `+ ${fmtPeso(data.surcharge)}`;
    document.getElementById('receipt-payment-mode').textContent = isPaid
        ? 'Payment Mode: Cash / Full Settlement'
        : 'Payment Mode: Promissory Note (Unpaid Balance)';
    document.getElementById('receipt-final-total').textContent = fmtPeso(data.finalTotal);
    document.getElementById('receipt-done-btn').textContent = data.isHistoryView
        ? 'Close Receipt'
        : 'Done & Close Receipt';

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
        orNumber: ledger.orNumber || '—',
        patientName: ledger.name,
        visitType: ledger.visitType,
        wardReleased: ledger.wardReleased || ledger.originLabel,
        settledAt: ledger.settledAt,
        settledByRole: ledger.settledByRole,
        issuedAt: ledger.issuedAt,
        issuedByRole: ledger.issuedByRole,
        paidAt: ledger.paidAt,
        paidByRole: ledger.paidByRole,
        items: ledger.receiptItems || [],
        grossSubtotal: typeof ledger.grossSubtotal === 'number' ? ledger.grossSubtotal : Number(ledger.settledTotal || 0),
        discount: ledger.discountAmount || 0,
        surcharge: ledger.surchargeAmount || 0,
        finalTotal: Number(ledger.settledTotal || 0),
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
    const ledgerId = parseInt(document.getElementById('billing-patient-select').value, 10);
    if (!Number.isNaN(ledgerId)) viewSettlementReceipt(ledgerId);
}

async function executePromissorySettlement(ledgerId) {
    const ledger = ledgers.find(l => l.id === ledgerId && l.status === 'Promissory Note');
    if (!ledger) {
        showAlert('Billing Notice: Selected Promissory Note account is no longer unpaid.', true);
        return;
    }

    if (isSupabaseLive()) {
        const busyTargets = [
            document.getElementById('btn-settle-paid'),
            document.querySelector(`#settlement-history-body .btn-hist-pri[data-ledger-id="${ledgerId}"]`)
        ].filter(Boolean);
        await withButtonBusy(busyTargets, 'Settling…', async () => {
            try {
                const rpcRes = await window.UnicareBackend.settlePromissoryNote(ledgerId);
                await refreshFromSupabase();
                showAlert(`Promissory Note Paid: ${rpcRes.patient_name} (${rpcRes.or_number}) settled ${fmtPeso(rpcRes.final_total)} in full. Moved to Collected Earnings.`);
                openReceiptModal(mapRpcReceiptToModalData(rpcRes, { isHistoryView: false, bedAlreadyReleased: true }));
            } catch (err) {
                showAlert(`Billing Error: ${err.message || 'Unable to settle promissory note.'}`, true);
            }
        });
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
    if (!Array.isArray(ledger.paymentEvents)) ledger.paymentEvents = [];
    ledger.paymentEvents.push({
        eventType: 'PROMISSORY_PAID',
        amount: ledger.settledTotal,
        at: paidTimestamp,
        byRole: currentRole,
        byUser: currentUsername
    });

    const finalAmount = fmtPeso(ledger.settledTotal);
    showAlert(`Promissory Note Paid: ${ledger.name} (${ledger.orNumber}) settled ${finalAmount} in full. Moved to Collected Earnings.`);

    renderBillingOptions();
    renderSettlementHistory();
    updateDashboardMetrics();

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
        subtitle: `${ledger.name} (${ledger.orNumber || 'Promissory Note'})`,
        message: 'Recording full payment marks this Promissory Note as Paid, generates an updated settlement statement, and transfers the receivable into Collected Earnings.',
        confirmLabel: 'Confirm Full Payment',
        tone: 'primary',
        metaRows: [
            { label: 'OR Number', value: ledger.orNumber || '—' },
            { label: 'Patient / Account', value: `${ledger.name} (${ledger.visitType})` },
            { label: 'Origin', value: ledger.wardReleased || ledger.originLabel },
            { label: 'Balance Due', value: fmtPeso(ledger.settledTotal) }
        ],
        onConfirm: () => executePromissorySettlement(ledgerId)
    });
}

async function executeDischargeSettlement(ledgerId, paymentType, stayDays, discount, surcharge) {
    const ledger = ledgers.find(l => l.id === ledgerId && l.status === 'Active');
    if (!ledger) {
        showAlert('Billing Notice: Selected account is no longer active.', true);
        return;
    }
    if (paymentType === 'Promissory Note' && ledger.visitType !== 'Inpatient') {
        showAlert(`Billing Policy (RA 9439): Promissory Note discharge applies to Inpatient (IPD) accounts only — ${ledger.visitType} accounts must be settled in full.`, true);
        return;
    }
    ledger.days = ledger.visitType === 'Inpatient' && ledger.bedId ? stayDays : ledger.days;

    const discountInput = document.getElementById('bill-discount');
    const surchargeInput = document.getElementById('bill-surcharge');
    const roomMatch = (ledger.visitType === 'Inpatient' && ledger.bedId) ? findBedAndRoom(ledger.bedId) : null;
    const roomCost = roomMatch ? roomMatch.room.rate * ledger.days : 0;
    const doctorCost = ledger.doctorFee || 0;
    const pharmacyCost = Number(ledger.pharmacyItems.reduce((sum, item) => sum + item.subtotal, 0).toFixed(2));
    const grossSubtotal = Number((roomCost + doctorCost + pharmacyCost).toFixed(2));

    if (isSupabaseLive()) {
        const btnPaid = document.getElementById('btn-settle-paid');
        const btnPn = document.getElementById('btn-settle-pn');
        const primaryBtn = paymentType === 'Paid' ? btnPaid : btnPn;
        const secondaryBtn = paymentType === 'Paid' ? btnPn : btnPaid;
        await withButtonBusy([primaryBtn, secondaryBtn], paymentType === 'Paid' ? 'Settling…' : 'Issuing Note…', async () => {
            try {
                clearTimeout(_stayDaysSyncTimer);
                if (ledger.visitType === 'Inpatient' && ledger.bedId) {
                    await window.UnicareBackend.updateInpatientStayDays(ledger.id, ledger.days);
                }
                const rpcRes = await window.UnicareBackend.settleBillingLedger(ledger.id, paymentType, discount, surcharge);
                discountInput.value = 0;
                surchargeInput.value = 0;
                syncFieldAria(discountInput, false);
                syncFieldAria(surchargeInput, false);
                await refreshFromSupabase();
                if (paymentType === 'Paid') {
                    showAlert(`${rpcRes.visit_type === 'Inpatient' ? 'Discharge Complete' : `${rpcRes.visit_type} Settled`}: ${rpcRes.patient_name} paid ${fmtPeso(rpcRes.final_total)} [${rpcRes.or_number} • Paid].`);
                } else {
                    showAlert(`Promissory Note Issued: ${rpcRes.patient_name} (${rpcRes.visit_type}) recorded under Promissory Receivables (${fmtPeso(rpcRes.final_total)}) [${rpcRes.or_number}].`);
                }
                openReceiptModal(mapRpcReceiptToModalData(rpcRes, { isHistoryView: false, bedAlreadyReleased: false }));
            } catch (err) {
                showAlert(`Settlement Error: ${err.message || 'Database rejected settlement.'}`, true);
            }
        });
        return;
    }

    const finalTotal = Number((grossSubtotal - discount + surcharge).toFixed(2));
    const finalAmount = fmtPeso(finalTotal);

    const receiptItems = [];
    if (roomMatch && roomCost > 0) {
        receiptItems.push({
            title: `${roomMatch.room.type} Room Charges`,
            subtitle: `${roomMatch.room.room} • ${ledger.days} day${ledger.days > 1 ? 's' : ''} @ ${fmtPeso(roomMatch.room.rate)}/day`,
            amount: roomCost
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
            title: 'Central Pharmacy Medications',
            subtitle: `${item.name} • ${item.qty} unit${item.qty > 1 ? 's' : ''} @ ${fmtPeso(item.price)}`,
            amount: item.subtotal
        });
    });

    const now = new Date();
    const orNumber = `OR-${formatOrDateStamp(now)}-${String(receiptCounter++).padStart(2, '0')}`;
    const settledAt = formatSettlementDate(now);
    const wardReleased = roomMatch
        ? `${roomMatch.room.room} • ${roomMatch.bed.label} (${roomMatch.room.type} → Available)`
        : ledger.originLabel;

    ledger.settledTotal = finalTotal;
    ledger.grossSubtotal = grossSubtotal;
    ledger.roomCost = roomCost;
    ledger.doctorCost = doctorCost;
    ledger.pharmacyCost = pharmacyCost;
    ledger.discountAmount = discount;
    ledger.surchargeAmount = surcharge;
    ledger.orNumber = orNumber;
    ledger.issuedAt = settledAt;
    ledger.issuedByRole = currentRole;
    ledger.issuedByUser = currentUsername;
    ledger.settledAt = settledAt;
    ledger.settledByRole = currentRole;
    ledger.wardReleased = wardReleased;
    ledger.receiptItems = receiptItems;

    if (roomMatch) {
        releaseBed(roomMatch.bed);
    }

    if (ledger.visitType === 'Outpatient') {
        appointments.forEach(a => {
            if (a.ledgerId === ledger.id && a.status !== 'Settled') {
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
        ledger.paymentEvents = [{
            eventType: 'SETTLED_PAID',
            amount: finalTotal,
            at: settledAt,
            byRole: currentRole,
            byUser: currentUsername
        }];
        if (roomMatch) {
            showAlert(`Discharge Complete: ${ledger.name} paid ${finalAmount} [${orNumber} • Paid]. ${roomMatch.room.room} (${roomMatch.bed.label}) is now Available.`);
        } else {
            showAlert(`${ledger.visitType} Settled: ${ledger.name} closed for ${finalAmount} [${orNumber} • Paid].`);
        }
    } else {
        ledger.status = 'Promissory Note';
        ledger.paidAt = null;
        ledger.paidByRole = null;
        ledger.paymentEvents = [{
            eventType: 'PROMISSORY_ISSUED',
            amount: finalTotal,
            at: settledAt,
            byRole: currentRole,
            byUser: currentUsername
        }];
        if (roomMatch) {
            showAlert(`Promissory Note Issued: ${ledger.name} discharged with unpaid balance ${finalAmount} [${orNumber}]. ${roomMatch.room.room} (${roomMatch.bed.label}) is now Available.`);
        } else {
            showAlert(`Promissory Note Issued: ${ledger.name} (${ledger.visitType}) recorded under Promissory Receivables (${finalAmount}) [${orNumber}].`);
        }
    }

    discountInput.value = 0;
    surchargeInput.value = 0;
    syncFieldAria(discountInput, false);
    syncFieldAria(surchargeInput, false);

    renderBeds();
    renderPharmacy();
    renderTriage();
    renderBillingOptions();
    renderSettlementHistory();
    updateDashboardMetrics();

    openReceiptModal(buildReceiptDataFromLedger(ledger, { isHistoryView: false, bedAlreadyReleased: false }));
}

function processDischarge(paymentType) {
    const ledgerId = parseInt(document.getElementById('billing-patient-select').value, 10);
    const ledger = ledgers.find(l => l.id === ledgerId && (l.status === 'Active' || l.status === 'Promissory Note'));
    if (!ledger) {
        showAlert('Billing Notice: No eligible account selected to settle.', true);
        return;
    }

    if (ledger.status === 'Promissory Note') {
        settlePromissoryLedger(ledger.id);
        return;
    }

    if (paymentType === 'Promissory Note' && ledger.visitType !== 'Inpatient') {
        showAlert(`Billing Policy (RA 9439): Promissory Note discharge applies to Inpatient (IPD) accounts only — ${ledger.visitType} accounts must be settled in full.`, true);
        return;
    }

    const discountInput = document.getElementById('bill-discount');
    const surchargeInput = document.getElementById('bill-surcharge');
    const daysInput = document.getElementById('bill-stay-days');

    let verifiedDays = ledger.days || 1;
    if (ledger.visitType === 'Inpatient' && ledger.bedId && daysInput) {
        const rawDays = String(daysInput.value || '').trim();
        const isWholeDays = /^\d+$/.test(rawDays);
        const parsedDays = isWholeDays ? parseInt(rawDays, 10) : NaN;
        if (!isWholeDays || Number.isNaN(parsedDays) || parsedDays < 1 || parsedDays > 365) {
            daysInput.setCustomValidity('Enter a whole stay duration between 1 and 365 days.');
            syncFieldAria(daysInput, true, true);
            daysInput.focus();
            showAlert('Billing Validation Error: Stay duration must be between 1 and 365 days.', true);
            return;
        }
        daysInput.setCustomValidity('');
        syncFieldAria(daysInput, false);
        verifiedDays = parsedDays;
        ledger.days = parsedDays;
    }

    const roomMatch = (ledger.visitType === 'Inpatient' && ledger.bedId) ? findBedAndRoom(ledger.bedId) : null;
    const roomCost = roomMatch ? roomMatch.room.rate * verifiedDays : 0;
    const doctorCost = ledger.doctorFee || 0;
    const pharmacyCost = Number(ledger.pharmacyItems.reduce((sum, item) => sum + item.subtotal, 0).toFixed(2));
    const grossSubtotal = Number((roomCost + doctorCost + pharmacyCost).toFixed(2));

    const rawDiscount = parseFloat(discountInput.value) || 0;
    const rawSurcharge = parseFloat(surchargeInput.value) || 0;
    const maxDiscount = Number((grossSubtotal + Math.max(0, rawSurcharge)).toFixed(2));
    discountInput.max = String(maxDiscount);
    if (rawDiscount > maxDiscount) {
        discountInput.setCustomValidity(`Discount cannot exceed billable total (${fmtPeso(maxDiscount)}).`);
    } else {
        discountInput.setCustomValidity('');
    }

    for (const numEl of [discountInput, surchargeInput]) {
        if (!numEl.checkValidity()) {
            syncFieldAria(numEl, true, true);
            numEl.focus();
            showAlert(
                numEl === discountInput && rawDiscount > maxDiscount
                    ? `Billing Validation Error: Discount cannot exceed billable total (${fmtPeso(maxDiscount)}).`
                    : 'Billing Validation Error: Discount and surcharge amounts must be 0 or greater.',
                true
            );
            return;
        }
    }

    const discount = Number(rawDiscount.toFixed(2));
    const surcharge = Number(rawSurcharge.toFixed(2));
    const finalTotal = Number((grossSubtotal - discount + surcharge).toFixed(2));
    const isPaid = paymentType === 'Paid';

    openConfirmModal({
        title: isPaid ? 'Confirm Billing Settlement' : 'Confirm Promissory Note Discharge',
        subtitle: `${ledger.name} (${ledger.visitType})`,
        message: isPaid
            ? (roomMatch
                ? 'Settling this account releases the assigned inpatient bed, issues an Official Receipt, and adds the total to Collected Earnings.'
                : 'Settling this account closes the active ledger, issues an Official Receipt, and adds the total to Collected Earnings.')
            : 'Issuing a Promissory Note discharges the inpatient and releases the assigned bed while recording the unpaid balance under Promissory Receivables.',
        confirmLabel: isPaid ? 'Confirm & Issue Receipt' : 'Issue Promissory Note',
        tone: isPaid ? 'primary' : 'warning',
        metaRows: [
            { label: 'Account / Patient', value: `${ledger.name} (${ledger.visitType})` },
            { label: 'Bed / Origin', value: roomMatch ? `${roomMatch.room.room} • ${roomMatch.bed.label} (Will Release)` : ledger.originLabel },
            { label: 'Gross Subtotal', value: fmtPeso(grossSubtotal) },
            { label: 'Adjustments', value: `Disc -${fmtPeso(discount)} / Sur +${fmtPeso(surcharge)}` },
            { label: 'Settlement Mode', value: isPaid ? 'Paid in Full' : 'Promissory Note (Unpaid)' },
            { label: 'Final Total', value: fmtPeso(finalTotal) }
        ],
        onConfirm: () => executeDischargeSettlement(ledger.id, paymentType, verifiedDays, discount, surcharge)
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
        try {
            await window.UnicareBackend.revokeHistoryOverride();
            sessionHistoryOverride = false;
            await refreshFromSupabase();
            showAlert('Settlement History locked for this session.');
        } catch (err) {
            showAlert(`Lock Error: ${err.message || 'Unable to lock session.'}`, true);
        }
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
    const pwInput = document.getElementById('admin-unlock-password');
    const uname = (userInput.value || '').trim();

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
        if (submitBtn && submitBtn.disabled) return;
        const originalLabel = submitBtn ? submitBtn.textContent : '';
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.setAttribute('aria-busy', 'true');
            submitBtn.textContent = 'Verifying…';
        }
        try {
            const profile = window.UnicareBackend.getCurrentProfile();
            if (!profile || !profile.id) throw new Error('Active staff session not found.');
            await window.UnicareBackend.verifyAdminAndGrantHistoryOverride(uname, pwInput.value || '', profile.id, 30);
            sessionHistoryOverride = true;
            setDialogInlineError('admin-unlock-error', '');
            closeTopLayer(document.getElementById('admin-unlock-modal'));
            await refreshFromSupabase();
            showAlert(`Admin Authorization Verified: Settlement History unlocked for 30 minutes (${uname}).`);
        } catch (err) {
            const msg = `Admin Authorization Failed: ${err.message || 'Invalid Administrator credentials.'}`;
            setDialogInlineError('admin-unlock-error', msg);
            showAlert(msg, true);
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.removeAttribute('aria-busy');
                submitBtn.textContent = originalLabel || 'Verify & Unlock';
            }
        }
        return;
    }

    sessionHistoryOverride = true;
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
            return `
                <tr>
                    <th scope="row" class="font-data font-bold text-slate-900 whitespace-nowrap">${escapeHtml(l.orNumber || '—')}</th>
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
                            <span class="text-[11px] text-slate-500">${escapeHtml(l.settledByRole || '—')}</span>
                        </div>
                    </td>
                    <td>
                        <div class="hist-actions-cell">
                            <button type="button" onclick="viewSettlementReceipt(${l.id})" class="btn-hist-sec">View / Print Receipt</button>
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
