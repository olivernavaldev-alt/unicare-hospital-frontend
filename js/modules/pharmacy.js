/**
 * UNICARE Module — Central Pharmacy — Inventory, Expiry Guard & Prescription Routing
 */
/* ============================================================================
   4. MODULE 2: CENTRAL PHARMACY SUPPLY CHAIN & PRESCRIPTION ROUTING
   ============================================================================ */
function setPharmacyFilter(filterType) {
    pharmacyActiveFilter = filterType;
    syncTablistSelection(
        ['filter-tab-all', 'filter-tab-low', 'filter-tab-expiry'],
        `filter-tab-${filterType}`
    );
    renderPharmacy();
}

function getDaysUntilExpiry(expiryDateStr) {
    if (typeof Temporal !== 'undefined' && Temporal.Now && typeof Temporal.Now.plainDateISO === 'function' && Temporal.PlainDate) {
        try {
            const today = Temporal.Now.plainDateISO();
            const exp = Temporal.PlainDate.from(expiryDateStr);
            return today.until(exp, { largestUnit: 'day' }).days;
        } catch {}
    }
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(expiryDateStr || '').trim());
    if (!match) return NaN;
    const { year, month, day } = getTodayPlainDateParts();
    const todayUtc = Date.UTC(year, month - 1, day);
    const expUtc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return Math.round((expUtc - todayUtc) / 86400000);
}

function toggleWalkinNameField() {
    const val = document.getElementById('dispense-patient').value;
    document.getElementById('walkin-name-wrap').classList.toggle('hidden', val !== 'walkin');
}

function syncDispenseQtyConstraints() {
    const itemSelect = document.getElementById('dispense-item');
    const qtyInput = document.getElementById('dispense-qty');
    const hintEl = document.getElementById('dispense-qty-hint');
    if (!itemSelect || !qtyInput) return;

    const med = getActiveMedications().find(m => m.id === itemSelect.value);
    if (!med) {
        qtyInput.removeAttribute('max');
        if (hintEl) hintEl.textContent = 'Select a medication to check available stock.';
        return;
    }
    const stagedItem = stagedBasket.find(i => i.drugId === med.id);
    const inBasket = stagedItem ? stagedItem.qty : 0;
    const remaining = Math.max(0, med.stock - inBasket);
    qtyInput.max = String(Math.max(1, remaining));
    if (hintEl) {
        hintEl.textContent = remaining > 0
            ? `Available to stage: ${remaining} unit${remaining === 1 ? '' : 's'}${inBasket ? ` (${inBasket} in basket)` : ''}.`
            : `All ${med.stock} units are already staged in the basket.`;
    }
    qtyInput.setCustomValidity('');
    if (qtyInput.hasAttribute('aria-invalid')) syncFieldAria(qtyInput, false);
}

function renderPharmacy() {
    medications.sort((a, b) => a.name.localeCompare(b.name));
    const activeMeds = getActiveMedications();

    const tbody = document.getElementById('pharmacy-table-body');
    const searchVal = document.getElementById('pharmacy-search').value.toLowerCase();
    const countEl = document.getElementById('pharmacy-result-count');
    tbody.innerHTML = '';

    document.getElementById('filter-tab-all').textContent = `All (${activeMeds.length})`;

    let shownCount = 0;
    activeMeds.forEach(med => {
        const daysLeft = getDaysUntilExpiry(med.expiry);
        const isLow = med.stock < med.lowLimit;
        const isNearExpiry = daysLeft > 30 && daysLeft <= 60;
        const isBlocked = daysLeft <= 30;

        if (pharmacyActiveFilter === 'low' && !isLow) return;
        if (pharmacyActiveFilter === 'expiry' && !isNearExpiry && !isBlocked) return;

        const searchMatch = med.id.toLowerCase().includes(searchVal) ||
                            med.name.toLowerCase().includes(searchVal) ||
                            med.form.toLowerCase().includes(searchVal);
        if (!searchMatch) return;

        shownCount++;
        const tr = document.createElement('tr');

        let badgeClass = 'pharm-badge-green';
        let badgeText = 'In Stock';

        if (daysLeft <= 0) {
            badgeClass = 'pharm-badge-red';
            badgeText = 'Expired · Blocked';
        } else if (daysLeft <= 30) {
            badgeClass = 'pharm-badge-red';
            badgeText = `Blocked (${daysLeft}d)`;
        } else if (isNearExpiry) {
            badgeClass = 'pharm-badge-amber';
            badgeText = `Near Exp (${daysLeft}d)`;
        } else if (isLow) {
            badgeClass = 'pharm-badge-amber';
            badgeText = 'Low Stock';
        }

        tr.innerHTML = `
            <th scope="row" class="font-semibold text-slate-800">${escapeHtml(med.name)}<br><span class="text-[11px] text-slate-400 font-normal">${escapeHtml(med.form)}</span></th>
            <td class="font-data text-slate-500 text-[11px]"><div class="cell-stack"><span>${escapeHtml(med.id)}</span><span class="text-[11px] text-slate-400">${escapeHtml(med.batch)}</span></div></td>
            <td class="font-bold font-data ${isLow ? 'text-amber-600' : 'text-slate-700'}">${med.stock}</td>
            <td class="font-data">${fmtPeso(med.price)}</td>
            <td class="text-slate-500 font-data whitespace-nowrap">${escapeHtml(med.expiry)}</td>
            <td><span class="pharm-badge ${badgeClass}">${escapeHtml(badgeText)}</span></td>
            <td class="text-right"><div class="pharm-actions-cell">${isBlocked ? `<button type="button" data-med-id="${escapeHtml(med.id)}" onclick="disposeExpiredMedication(this.dataset.medId)" aria-label="Dispose expired ${escapeHtml(med.name)} (${escapeHtml(med.id)}, batch ${escapeHtml(med.batch)})" class="btn-dispose">Dispose</button>` : ''}<button type="button" data-med-id="${escapeHtml(med.id)}" onclick="openEditDrugModal(this.dataset.medId)" aria-label="Edit ${escapeHtml(med.name)} (${escapeHtml(med.id)}, batch ${escapeHtml(med.batch)})" class="btn-edit-drug">Edit</button></div></td>
        `;
        tbody.appendChild(tr);
    });

    if (shownCount === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="table-empty-cell p-6 text-center text-xs italic text-slate-400">No medications match the current filter or search query.</td></tr>`;
    }
    if (countEl) {
        countEl.textContent = `Showing ${shownCount} of ${activeMeds.length} catalog item${activeMeds.length === 1 ? '' : 's'}.`;
    }

    const itemSelect = document.getElementById('dispense-item');
    const prevSelectedMed = itemSelect.value;
    itemSelect.innerHTML = '';
    activeMeds.forEach(med => {
        const daysLeft = getDaysUntilExpiry(med.expiry);
        const opt = document.createElement('option');
        opt.value = med.id;
        const blockedTag = daysLeft <= 30 ? ' [BLOCKED - EXPIRING]' : '';
        opt.textContent = `[${med.id}] ${med.name} (${med.form}) - ${fmtPeso(med.price)} [Stock: ${med.stock}]${blockedTag}`;
        if (daysLeft <= 30) opt.disabled = true;
        itemSelect.appendChild(opt);
    });
    const firstValidMed = Array.from(itemSelect.options).find(o => !o.disabled);
    if (prevSelectedMed && Array.from(itemSelect.options).some(o => o.value === prevSelectedMed && !o.disabled)) {
        itemSelect.value = prevSelectedMed;
    } else if (firstValidMed) {
        itemSelect.value = firstValidMed.value;
    }

    // Populate Recipient Select: Walk-In OTC + Active Inpatients + Active Outpatients
    const patientSelect = document.getElementById('dispense-patient');
    const prevRecipient = patientSelect.value || 'walkin';
    patientSelect.innerHTML = `<option value="walkin">Walk-In / OTC Buyer (Route to Billing Cashier)</option>`;

    const activeInpatients = ledgers.filter(l => l.status === 'Active' && l.visitType === 'Inpatient');
    if (activeInpatients.length) {
        const grpIn = document.createElement('optgroup');
        grpIn.label = 'Admitted Inpatients';
        activeInpatients.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = `${p.name} (${p.originLabel})`;
            grpIn.appendChild(opt);
        });
        patientSelect.appendChild(grpIn);
    }

    const activeOutpatients = ledgers.filter(l => l.status === 'Active' && l.visitType === 'Outpatient');
    if (activeOutpatients.length) {
        const grpOut = document.createElement('optgroup');
        grpOut.label = 'Queued Outpatients (Triage)';
        activeOutpatients.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = `${p.name} (${p.originLabel})`;
            grpOut.appendChild(opt);
        });
        patientSelect.appendChild(grpOut);
    }

    if (Array.from(patientSelect.options).some(o => o.value === prevRecipient)) {
        patientSelect.value = prevRecipient;
    } else {
        patientSelect.value = 'walkin';
    }

    toggleWalkinNameField();
    syncDispenseQtyConstraints();
}

function openConfirmModal({ title, subtitle, message, metaRows = [], confirmLabel = 'Confirm', tone = 'danger', onConfirm }) {
    const modal = document.getElementById('confirm-modal');
    if (!modal) return;
    document.getElementById('confirm-modal-title').textContent = title || 'Confirm Action';
    document.getElementById('confirm-modal-subtitle').textContent = subtitle || '';
    document.getElementById('confirm-modal-message').textContent = message || '';

    const badge = document.getElementById('confirm-modal-badge');
    const okBtn = document.getElementById('confirm-modal-ok-btn');
    if (badge) {
        badge.className = tone === 'primary'
            ? 'confirm-badge-primary'
            : (tone === 'warning' ? 'confirm-badge-warning' : 'confirm-badge-danger');
        const icEl = badge.querySelector('svg[data-ic]');
        if (icEl) {
            icEl.dataset.ic = tone === 'primary' ? 'check' : 'alert';
            paintIcons(badge);
        }
    }
    if (okBtn) {
        okBtn.className = `btn flex-1 ${tone === 'primary' ? 'btn-p' : (tone === 'warning' ? 'btn-a' : 'btn-danger')}`;
        okBtn.textContent = confirmLabel;
    }

    const metaEl = document.getElementById('confirm-modal-meta');
    if (metaEl) {
        metaEl.innerHTML = metaRows.map(r => `
            <div class="confirm-meta-row">
                <span class="confirm-meta-k">${escapeHtml(r.label)}:</span>
                <span class="confirm-meta-v">${escapeHtml(r.value)}</span>
            </div>`).join('');
        metaEl.classList.toggle('hidden', metaRows.length === 0);
    }
    pendingConfirmAction = typeof onConfirm === 'function' ? onConfirm : null;
    openNativeDialog(modal);
}

async function executeConfirmModalAction() {
    const action = pendingConfirmAction;
    pendingConfirmAction = null;
    await closeTopLayer(document.getElementById('confirm-modal'));
    if (typeof action === 'function') await action();
}

function disposeExpiredMedication(medId) {
    const med = getActiveMedications().find(m => m.id === medId);
    if (!med) return;
    openConfirmModal({
        title: 'Confirm Expired Medicine Disposal',
        subtitle: 'Quarantine & remove expired batch from Central Pharmacy',
        message: 'This quarantines the expired stock batch from active inventory, logs the disposal audit entry, and clears it from any staged prescription basket.',
        confirmLabel: 'Confirm Disposal',
        tone: 'danger',
        metaRows: [
            { label: 'Drug ID', value: med.id },
            { label: 'Medication', value: `${med.name} (${med.form})` },
            { label: 'Batch', value: med.batch },
            { label: 'Expiry Date', value: med.expiry }
        ],
        onConfirm: async () => {
            const target = getActiveMedications().find(m => m.id === medId);
            if (!target) return;
            if (isSupabaseLive()) {
                const dispBtn = document.querySelector(`button.btn-dispose[data-med-id="${CSS.escape(medId)}"]`);
                await withButtonBusy(dispBtn, 'Disposing…', async () => {
                    try {
                        await window.UnicareBackend.disposeExpiredBatch(target.id);
                        stagedBasket = stagedBasket.filter(item => item.drugId !== medId);
                        await refreshFromSupabase();
                        renderBasket();
                        showAlert(`Expired Stock Disposed: Quarantined ${target.name} (${target.id} • Batch ${target.batch}, Exp: ${target.expiry}) in PostgreSQL.`);
                    } catch (err) {
                        showAlert(`Disposal Failed: ${err.message || 'Database error.'}`, true);
                    }
                });
                return;
            }
            const disposedAt = formatSettlementDate(new Date());
            disposalLog.push({
                id: disposalLog.length + 1,
                drugId: target.id,
                batch: target.batch,
                name: target.name,
                form: target.form,
                qtyDisposed: target.stock,
                expiry: target.expiry,
                disposedAt,
                disposedByRole: currentRole,
                disposedByUser: currentUsername
            });
            target.isDisposed = true;
            target.disposedAt = disposedAt;
            target.disposedByRole = currentRole;
            target.stock = 0;
            stagedBasket = stagedBasket.filter(item => item.drugId !== medId);
            renderPharmacy();
            renderBasket();
            updateDashboardMetrics();
            showAlert(`Expired Stock Disposed: Quarantined ${target.name} (${target.id} • Batch ${target.batch}, Exp: ${target.expiry}) from active Central Pharmacy inventory.`);
        }
    });
}

function handleStageMedication(e) {
    e.preventDefault();
    addDrugToBasket();
}

function addDrugToBasket() {
    const itemSelect = document.getElementById('dispense-item');
    const qtyInput = document.getElementById('dispense-qty');
    const medId = itemSelect.value;
    const qty = parseInt(qtyInput.value, 10);

    qtyInput.setCustomValidity('');
    if (!medId) {
        itemSelect.setCustomValidity('Select an available medication.');
        validateFormControls(document.getElementById('dispense-stage-form'));
        return;
    }
    if (Number.isNaN(qty) || qty <= 0) {
        qtyInput.setCustomValidity('Enter a whole quantity of at least 1 unit.');
        validateFormControls(document.getElementById('dispense-stage-form'));
        return;
    }

    const med = getActiveMedications().find(m => m.id === medId);
    if (!med) return;
    const daysLeft = getDaysUntilExpiry(med.expiry);

    if (daysLeft <= 30) {
        showAlert(`Hard Block Error: ${med.name} is near expiry/expired (${daysLeft} days remaining)!`, true);
        return;
    }
    if (qty > med.stock) {
        qtyInput.setCustomValidity(`Only ${med.stock} unit${med.stock === 1 ? '' : 's'} available in stock.`);
        validateFormControls(document.getElementById('dispense-stage-form'));
        showAlert(`Stock Error: Requested ${qty} units, but only ${med.stock} available!`, true);
        return;
    }

    const existing = stagedBasket.find(i => i.drugId === medId);
    if (existing) {
        if (existing.qty + qty > med.stock) {
            const rem = Math.max(0, med.stock - existing.qty);
            qtyInput.setCustomValidity(`Exceeds stock on hand (${rem} remaining to stage).`);
            validateFormControls(document.getElementById('dispense-stage-form'));
            showAlert(`Stock Error: Total basket quantity exceeds stock on hand!`, true);
            return;
        }
        existing.qty += qty;
        existing.subtotal = existing.qty * med.price;
    } else {
        stagedBasket.push({
            drugId: med.id,
            name: `${med.name} (${med.form})`,
            price: med.price,
            qty,
            subtotal: med.price * qty
        });
    }

    const basketErr = document.getElementById('basket-empty-error');
    if (basketErr) basketErr.style.display = 'none';
    const finalizeBtn = document.getElementById('btn-finalize-dispense');
    if (finalizeBtn) finalizeBtn.removeAttribute('aria-describedby');
    qtyInput.value = '1';
    qtyInput.setCustomValidity('');
    syncFieldAria(qtyInput, false);
    renderBasket();
    syncDispenseQtyConstraints();
}

function removeBasketItem(index) {
    stagedBasket.splice(index, 1);
    renderBasket();
    syncDispenseQtyConstraints();
}

function renderBasket() {
    const tbody = document.getElementById('basket-table-body');
    tbody.innerHTML = '';
    let total = 0;

    if (stagedBasket.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="p-3 text-center text-xs italic text-slate-400">No items staged yet.</td></tr>';
        document.getElementById('basket-total').textContent = '₱0.00';
        return;
    }

    stagedBasket.forEach((item, idx) => {
        total += item.subtotal;
        const tr = document.createElement('tr');
        tr.className = 'border-b text-slate-700';
        tr.innerHTML = `
            <td class="p-2 basket-drug-cell">${escapeHtml(item.name)}</td>
            <td class="p-2 font-bold font-data">${item.qty}</td>
            <td class="p-2 font-data whitespace-nowrap">${fmtPeso(item.subtotal)}</td>
            <td class="p-1.5 text-right"><button type="button" onclick="removeBasketItem(${idx})" aria-label="Remove ${escapeHtml(item.name)} from basket" class="icon-btn-min text-red-700 font-bold hover:bg-red-50">×</button></td>
        `;
        tbody.appendChild(tr);
    });

    document.getElementById('basket-total').textContent = fmtPeso(total);
}

async function finalizePrescriptionDispense() {
    const basketErr = document.getElementById('basket-empty-error');
    const finalizeBtn = document.getElementById('btn-finalize-dispense');
    if (stagedBasket.length === 0) {
        if (basketErr) basketErr.style.display = 'flex';
        if (finalizeBtn) finalizeBtn.setAttribute('aria-describedby', 'basket-empty-error');
        showAlert('Dispense Error: Prescription basket is empty!', true);
        const itemSel = document.getElementById('dispense-item');
        if (itemSel) itemSel.focus();
        return;
    }
    if (basketErr) basketErr.style.display = 'none';
    if (finalizeBtn) finalizeBtn.removeAttribute('aria-describedby');

    const patientVal = document.getElementById('dispense-patient').value;
    const activeMeds = getActiveMedications();

    // Atomic validation before mutating any inventory or ledger state
    for (const bItem of stagedBasket) {
        const med = activeMeds.find(m => m.id === bItem.drugId);
        if (!med) {
            showAlert(`Dispense Error: ${bItem.name} (${bItem.drugId}) is no longer active in inventory.`, true);
            return;
        }
        const daysLeft = getDaysUntilExpiry(med.expiry);
        if (daysLeft <= 30) {
            showAlert(`Hard Block Error: ${med.name} is expired or within 30 days of expiry (${daysLeft}d remaining)!`, true);
            return;
        }
        if (bItem.qty <= 0 || bItem.qty > med.stock) {
            showAlert(`Stock Error: ${med.name} has only ${med.stock} unit(s) available (requested ${bItem.qty}).`, true);
            return;
        }
    }

    if (isSupabaseLive()) {
        await withButtonBusy(finalizeBtn, 'Dispensing…', async () => {
            try {
                const billingLedgerId = patientVal === 'walkin' ? null : parseInt(patientVal, 10);
                const walkinName = patientVal === 'walkin' ? document.getElementById('dispense-walkin-name').value.trim() : null;
                const res = await window.UnicareBackend.dispensePrescription({
                    billingLedgerId,
                    walkinName,
                    items: stagedBasket.map(item => ({ drug_code: item.drugId, qty: item.qty }))
                });
                stagedBasket = [];
                if (patientVal === 'walkin') document.getElementById('dispense-walkin-name').value = '';
                await refreshFromSupabase();
                renderBasket();
                if (patientVal === 'walkin') {
                    showAlert(`Routed to Billing Cashier: Created ticket ${res.account_label} (${fmtPeso(res.total_dispensed)}) in Billing & Discharge queue.`);
                } else {
                    showAlert(`Ledger Updated: Attached ${fmtPeso(res.total_dispensed)} itemized pharmacy charges to ${res.account_label} (${res.visit_type}).`);
                }
            } catch (err) {
                showAlert(`Dispense Error: ${err.message || 'Database rejected dispense.'}`, true);
            }
        });
        return;
    }

    let basketCost = 0;
    stagedBasket.forEach(bItem => {
        const med = activeMeds.find(m => m.id === bItem.drugId);
        med.stock -= bItem.qty;
        basketCost += bItem.subtotal;
    });

    if (patientVal === 'walkin') {
        const customName = document.getElementById('dispense-walkin-name').value.trim();
        const ticketCode = `OTC-${otcTicketCounter++}`;
        const buyerLabel = customName ? `${customName} (${ticketCode})` : `Walk-In Buyer (${ticketCode})`;

        ledgers.push({
            id: nextLedgerId++,
            createdAt: new Date().toISOString(),
            visitType: "Walk-In OTC",
            name: buyerLabel,
            contagiousStatus: "N/A",
            illnessCategory: "Over-the-Counter Pharmacy Purchase",
            bedId: null,
            originLabel: `Pharmacy Counter • ${ticketCode}`,
            doctorName: null,
            doctorFee: 0,
            days: 0,
            pharmacyItems: stagedBasket.map(item => ({ ...item })),
            status: "Active"
        });

        document.getElementById('dispense-walkin-name').value = '';
        showAlert(`Routed to Billing Cashier: Created ticket ${buyerLabel} (${fmtPeso(basketCost)}) in Billing & Discharge queue.`);
    } else {
        const ledgerId = parseInt(patientVal, 10);
        const ledger = ledgers.find(l => l.id === ledgerId);
        stagedBasket.forEach(bItem => ledger.pharmacyItems.push({ ...bItem }));
        showAlert(`Ledger Updated: Attached ${fmtPeso(basketCost)} itemized pharmacy charges to ${ledger.name} (${ledger.visitType}).`);
    }

    stagedBasket = [];
    renderBasket();
    renderPharmacy();
    renderBillingOptions();
    updateDashboardMetrics();
}

let editingDrugId = null;

function validateUniqueDrugId(input) {
    if (!input) return true;
    if (editingDrugId) {
        input.setCustomValidity('');
        return true;
    }
    const val = input.value.trim().toUpperCase();
    const exists = medications.some(m => !m.isDisposed && m.id.toUpperCase() === val);
    input.setCustomValidity(exists ? `Item ID "${val}" already exists in the pharmacy catalog.` : '');
    return !exists;
}

function resetDrugModalToAddMode() {
    editingDrugId = null;
    const form = document.getElementById('add-drug-form');
    if (form) {
        form.reset();
        form.querySelectorAll('input, select, textarea').forEach(el => {
            el.setCustomValidity('');
            el.classList.remove('user-invalid-fallback', 'user-valid-fallback');
            syncFieldAria(el, false);
        });
    }
    const titleEl = document.getElementById('add-drug-title');
    const submitBtn = document.getElementById('add-drug-submit-btn');
    const closeBtn = document.getElementById('add-drug-close-btn');
    const idInput = document.getElementById('modal-drug-id');
    const idHint = document.getElementById('modal-drug-id-hint');
    const restockWrap = document.getElementById('modal-quick-restock-wrap');
    const lowInput = document.getElementById('modal-drug-lowlimit');
    if (titleEl) titleEl.textContent = 'Add New Drug Stock Item';
    if (submitBtn) submitBtn.textContent = 'Add Item';
    if (closeBtn) closeBtn.setAttribute('aria-label', 'Close Add New Drug dialog');
    if (idInput) {
        idInput.readOnly = false;
        idInput.removeAttribute('aria-readonly');
    }
    if (idHint) idHint.classList.add('hidden');
    if (restockWrap) restockWrap.classList.add('hidden');
    if (lowInput) lowInput.value = '15';
}

function openAddDrugModal() {
    resetDrugModalToAddMode();
    openNativeDialog(document.getElementById('add-drug-modal'));
    document.getElementById('modal-drug-id')?.focus();
}

function openEditDrugModal(medId) {
    const med = getActiveMedications().find(m => m.id === medId);
    if (!med) {
        showAlert(`Pharmacy Notice: Medication "${medId}" was not found in active stock.`, true);
        return;
    }
    resetDrugModalToAddMode();
    editingDrugId = med.id;

    const titleEl = document.getElementById('add-drug-title');
    const submitBtn = document.getElementById('add-drug-submit-btn');
    const closeBtn = document.getElementById('add-drug-close-btn');
    const idInput = document.getElementById('modal-drug-id');
    const idHint = document.getElementById('modal-drug-id-hint');
    const restockWrap = document.getElementById('modal-quick-restock-wrap');

    if (titleEl) titleEl.textContent = 'Edit Drug Stock Item';
    if (submitBtn) submitBtn.textContent = 'Save Changes';
    if (closeBtn) closeBtn.setAttribute('aria-label', 'Close Edit Drug dialog');
    if (idInput) {
        idInput.value = med.id;
        idInput.readOnly = true;
        idInput.setAttribute('aria-readonly', 'true');
    }
    if (idHint) idHint.classList.remove('hidden');
    if (restockWrap) restockWrap.classList.remove('hidden');

    document.getElementById('modal-drug-batch').value = med.batch || '';
    document.getElementById('modal-drug-name').value = med.name || '';
    document.getElementById('modal-drug-form').value = med.form || '';
    document.getElementById('modal-drug-price').value = Number(med.price).toFixed(2);
    document.getElementById('modal-drug-stock').value = String(med.stock ?? 0);
    document.getElementById('modal-drug-lowlimit').value = String(med.lowLimit ?? 15);
    document.getElementById('modal-drug-expiry').value = med.expiry || '';

    openNativeDialog(document.getElementById('add-drug-modal'));
    document.getElementById('modal-drug-name')?.focus();
}

function adjustModalDrugStock(delta) {
    const stockInput = document.getElementById('modal-drug-stock');
    if (!stockInput) return;
    const current = parseInt(stockInput.value, 10);
    const nextVal = Math.max(0, (Number.isNaN(current) ? 0 : current) + delta);
    stockInput.value = String(nextVal);
    stockInput.setCustomValidity('');
    syncFieldAria(stockInput, false);
}

function closeAddDrugModal() {
    closeTopLayer(document.getElementById('add-drug-modal'));
}

async function handleAddNewDrug(e) {
    e.preventDefault();
    const idInput = document.getElementById('modal-drug-id');
    const stockInput = document.getElementById('modal-drug-stock');
    const expiryInput = document.getElementById('modal-drug-expiry');
    const lowLimitInput = document.getElementById('modal-drug-lowlimit');
    if (stockInput) stockInput.setCustomValidity('');
    if (expiryInput) expiryInput.setCustomValidity('');
    if (lowLimitInput) lowLimitInput.setCustomValidity('');

    validateUniqueDrugId(idInput);
    if (!validateFormControls(e.target)) return;

    const isEdit = Boolean(editingDrugId);
    const id = isEdit ? editingDrugId : idInput.value.trim();
    const batch = document.getElementById('modal-drug-batch').value.trim();
    const name = document.getElementById('modal-drug-name').value.trim();
    const form = document.getElementById('modal-drug-form').value.trim();
    const price = parseFloat(document.getElementById('modal-drug-price').value);
    const stock = parseInt(stockInput.value, 10);
    const parsedLow = parseInt(lowLimitInput?.value, 10);
    const lowLimit = Number.isNaN(parsedLow) ? 15 : parsedLow;
    const expiry = expiryInput.value;

    const stagedItem = isEdit
        ? stagedBasket.find(i => i.drugId.toUpperCase() === id.toUpperCase())
        : null;
    if (stagedItem && stock < stagedItem.qty) {
        const msg = `Cannot set stock below ${stagedItem.qty} unit${stagedItem.qty === 1 ? '' : 's'} currently staged in the dispenser basket.`;
        stockInput.setCustomValidity(msg);
        validateFormControls(e.target);
        showAlert(`Stock Guardrail: ${msg}`, true);
        return;
    }
    if (stagedItem && getDaysUntilExpiry(expiry) <= 30) {
        const msg = 'Remove this item from the dispenser basket before setting an expired/blocked date (<= 30 days).';
        expiryInput.setCustomValidity(msg);
        validateFormControls(e.target);
        showAlert(`Expiry Guardrail: ${msg}`, true);
        return;
    }

    if (isSupabaseLive()) {
        const submitBtn = document.getElementById('add-drug-submit-btn');
        await withButtonBusy(submitBtn, 'Saving…', async () => {
            try {
                await window.UnicareBackend.upsertMedicationStock({
                    drugCode: id,
                    batchNo: batch,
                    genericName: name,
                    dosageForm: form,
                    unitPrice: price,
                    stockQty: stock,
                    expiryDate: expiry,
                    lowStockLimit: lowLimit,
                    source: 'ADD_STOCK'
                });
                if (stagedItem) {
                    stagedItem.name = `${name} (${form})`;
                    stagedItem.price = price;
                    stagedItem.subtotal = Number((price * stagedItem.qty).toFixed(2));
                    renderBasket();
                }
                closeAddDrugModal();
                await refreshFromSupabase();
                showAlert(isEdit
                    ? `Catalog Updated: Saved changes for ${name} (${id} • Stock: ${stock}) in PostgreSQL inventory.`
                    : `Catalog Updated: Added ${name} (${form}) to PostgreSQL inventory.`);
            } catch (err) {
                showAlert(`Catalog Update Failed: ${err.message || 'Database error.'}`, true);
            }
        });
        return;
    }

    if (isEdit) {
        const targetMed = medications.find(m => !m.isDisposed && m.id.toUpperCase() === id.toUpperCase());
        if (!targetMed) {
            showAlert(`Catalog Update Failed: Medication "${id}" is no longer active.`, true);
            return;
        }
        Object.assign(targetMed, { batch, name, form, price, stock, lowLimit, expiry });
        if (stagedItem) {
            stagedItem.name = `${name} (${form})`;
            stagedItem.price = price;
            stagedItem.subtotal = Number((price * stagedItem.qty).toFixed(2));
            renderBasket();
        }
        closeAddDrugModal();
        renderPharmacy();
        syncDispenseQtyConstraints();
        updateDashboardMetrics();
        showAlert(`Catalog Updated: Saved changes for ${name} (${id} • Stock: ${stock}).`);
        return;
    }

    const disposedMatch = medications.find(m => m.isDisposed && m.id.toUpperCase() === id.toUpperCase());
    if (disposedMatch) {
        Object.assign(disposedMatch, { id, batch, name, form, price, stock, lowLimit, expiry, isDisposed: false });
        delete disposedMatch.disposedAt;
        delete disposedMatch.disposedByRole;
    } else {
        medications.push({ id, batch, name, form, price, stock, lowLimit, expiry, isDisposed: false });
    }
    closeAddDrugModal();
    renderPharmacy();
    syncDispenseQtyConstraints();
    updateDashboardMetrics();
    showAlert(`Catalog Updated: Added ${name} (${form}) to inventory.`);
}

function triggerImportSheet() {
    document.getElementById('import-sheet-input').click();
}

function parseCsvLine(line) {
    const fields = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
                current += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === ',' && !inQuotes) {
            fields.push(current.trim());
            current = '';
        } else {
            current += ch;
        }
    }
    fields.push(current.trim());
    return fields;
}

function importPharmacyCsvText(csvText, fileName = 'inventory.csv') {
    const lines = String(csvText || '')
        .replace(/^\uFEFF/, '')
        .split(/\r?\n/)
        .map(l => l.trim())
        .filter(Boolean);

    const validRows = [];
    let skipped = 0;

    lines.forEach((line, lineIdx) => {
        const cols = parseCsvLine(line);
        if (lineIdx === 0 && cols.length >= 7 && /^(drug[\s_-]*)?id$/i.test(cols[0]) && /^(generic[\s_-]*)?name$/i.test(cols[2])) {
            return;
        }
        if (cols.length < 7) {
            skipped++;
            return;
        }
        const [id, batch, name, form, rawPrice, rawStock, expiry] = cols;
        const price = parseFloat(rawPrice);
        const stock = parseInt(rawStock, 10);
        const validExpiry = /^\d{4}-\d{2}-\d{2}$/.test(expiry) && !Number.isNaN(Date.parse(expiry));
        if (!id || !batch || !name || !form || !Number.isFinite(price) || price <= 0 || !/^\d+$/.test(rawStock) || Number.isNaN(stock) || stock < 0 || !validExpiry) {
            skipped++;
            return;
        }
        validRows.push({ id, batch, name, form, price, stock, expiry });
    });

    if (validRows.length === 0) {
        showAlert(`Import Failed: No valid medication rows found in [${fileName}]. Expected columns: id, batch, name, form, price, stock, expiry.`, true);
        return { imported: 0, updated: 0, added: 0, skipped };
    }

    if (isSupabaseLive()) {
        return window.UnicareBackend.importPharmacyCsvBatch(
            validRows.map(r => ({
                drug_code: r.id,
                batch_no: r.batch,
                generic_name: r.name,
                dosage_form: r.form,
                unit_price: r.price,
                stock_qty: r.stock,
                expiry_date: r.expiry
            }))
        ).then(async (res) => {
            await refreshFromSupabase();
            renderBasket();
            const skippedNote = skipped ? ` (${skipped} invalid row${skipped === 1 ? '' : 's'} skipped)` : '';
            showAlert(`Imported ${res.imported} medication record(s) from [${fileName}]${skippedNote}.`);
            return { imported: res.imported, updated: res.updated, added: res.added, skipped };
        }).catch(err => {
            showAlert(`CSV Import Failed: ${err.message || 'Database rejected CSV batch.'}`, true);
            return { imported: 0, updated: 0, added: 0, skipped };
        });
    }

    let imported = 0;
    let updated = 0;
    let added = 0;
    validRows.forEach(({ id, batch, name, form, price, stock, expiry }) => {
        const existing = medications.find(m => m.id.toUpperCase() === id.toUpperCase());
        if (existing) {
            existing.batch = batch;
            existing.name = name;
            existing.form = form;
            existing.price = price;
            existing.stock = stock;
            existing.expiry = expiry;
            existing.isDisposed = false;
            delete existing.disposedAt;
            delete existing.disposedByRole;
            updated++;
        } else {
            medications.push({ id, batch, name, form, price, stock, lowLimit: 15, expiry, isDisposed: false });
            added++;
        }
        imported++;
    });

    renderPharmacy();
    renderBasket();
    updateDashboardMetrics();
    const skippedNote = skipped ? ` (${skipped} invalid row${skipped === 1 ? '' : 's'} skipped)` : '';
    showAlert(`Imported ${imported} medication record(s) from [${fileName}]${skippedNote}.`);
    return { imported, updated, added, skipped };
}

function handleSheetImport(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const finish = (text) => {
        importPharmacyCsvText(text, file.name);
        e.target.value = '';
    };
    if (typeof file.text === 'function') {
        file.text().then(finish).catch(() => {
            showAlert(`Import Failed: Could not read file [${file.name}].`, true);
            e.target.value = '';
        });
    } else if (typeof FileReader !== 'undefined') {
        const reader = new FileReader();
        reader.onload = () => finish(String(reader.result || ''));
        reader.onerror = () => {
            showAlert(`Import Failed: Could not read file [${file.name}].`, true);
            e.target.value = '';
        };
        reader.readAsText(file);
    }
}

function downloadSamplePharmacyCsv() {
    const sampleRows = [
        'id,batch,name,form,price,stock,expiry',
        'DRUG-031,B2026-31,Cefuroxime,500mg tablet,28.50,120,2027-11-30',
        'DRUG-032,B2026-32,Azithromycin,500mg tablet,42.00,85,2027-09-15',
        'DRUG-004,B2026-04R,Amoxicillin-Clavulanate,625mg tablet,32.00,90,2027-12-20'
    ].join('\n');
    const blob = new Blob([sampleRows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'unicare-pharmacy-sample.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showAlert('Sample CSV Downloaded: unicare-pharmacy-sample.csv (3 template rows).');
}
