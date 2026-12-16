/**
 * UNICARE Module — Central Pharmacy — Multi-Lot FEFO, Lot Traceability, +/- Basket & Stock Movements
 */
/* ============================================================================
   4. MODULE 2: CENTRAL PHARMACY SUPPLY CHAIN & PRESCRIPTION ROUTING
   ============================================================================ */
let editingDrugKey = null;

function setPharmacySubView(mode) {
    pharmacySubView = mode;
    syncTablistSelection(
        ['pharm-sub-catalog', 'pharm-sub-movements'],
        mode === 'movements' ? 'pharm-sub-movements' : 'pharm-sub-catalog'
    );
    const catPanel = document.getElementById('pharm-panel-catalog');
    const movPanel = document.getElementById('pharm-panel-movements');
    if (catPanel) catPanel.classList.toggle('hidden', mode === 'movements');
    if (movPanel) movPanel.classList.toggle('hidden', mode !== 'movements');
    if (mode === 'movements') renderStockMovements();
}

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
    const val = document.getElementById('dispense-patient')?.value;
    document.getElementById('walkin-name-wrap')?.classList.toggle('hidden', val !== 'walkin');
}

function getFirstFefoLotByDrugMap() {
    const map = new Map();
    const lotCounts = new Map();
    getActiveMedications().forEach(m => {
        lotCounts.set(m.id, (lotCounts.get(m.id) || 0) + 1);
    });
    getFefoSortedMedications().forEach(m => {
        if (lotCounts.get(m.id) > 1 && getDaysUntilExpiry(m.expiry) > 30 && m.stock > 0 && !map.has(m.id)) {
            map.set(m.id, getMedLotKey(m));
        }
    });
    return map;
}

function syncDispenseQtyConstraints() {
    const itemSelect = document.getElementById('dispense-item');
    const qtyInput = document.getElementById('dispense-qty');
    const hintEl = document.getElementById('dispense-qty-hint');
    if (!itemSelect || !qtyInput) return;

    const med = findActiveMedByKey(itemSelect.value);
    if (!med) {
        qtyInput.removeAttribute('max');
        if (hintEl) hintEl.textContent = 'Select a medication lot to check available stock.';
        return;
    }
    const lotKey = getMedLotKey(med);
    const stagedItem = stagedBasket.find(i => i.lotKey === lotKey);
    const inBasket = stagedItem ? stagedItem.qty : 0;
    const remaining = Math.max(0, med.stock - inBasket);
    qtyInput.max = String(Math.max(1, remaining));
    if (hintEl) {
        hintEl.textContent = remaining > 0
            ? `[${med.id} • ${med.batch}] Available to stage: ${remaining} unit${remaining === 1 ? '' : 's'}${inBasket ? ` (${inBasket} in basket)` : ''}.`
            : `All ${med.stock} units of ${med.id} (${med.batch}) are staged in basket.`;
    }
    qtyInput.setCustomValidity('');
    if (qtyInput.hasAttribute('aria-invalid')) syncFieldAria(qtyInput, false);
}

function renderStockMovements() {
    const tbody = document.getElementById('movements-table-body');
    const countEl = document.getElementById('movements-result-count');
    if (!tbody) return;

    tbody.innerHTML = '';
    if (!stockMovements.length) {
        tbody.innerHTML = '<tr><td colspan="5" class="table-empty-cell p-6 text-center text-xs italic text-slate-400">No pharmacy stock movements logged yet.</td></tr>';
    } else {
        stockMovements.slice(0, 80).forEach(mv => {
            const deltaSign = mv.qtyDelta > 0 ? `+${mv.qtyDelta}` : String(mv.qtyDelta);
            const mvChipClass = mv.qtyDelta < 0 ? 'chip-amber' : 'chip-green';
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <th scope="row" class="font-data text-xs text-slate-700 whitespace-nowrap">${escapeHtml(mv.at)}</th>
                <td>
                    <div class="cell-stack">
                        <span class="font-semibold text-slate-800">${escapeHtml(mv.drugName)}</span>
                        <span class="text-[11px] font-data text-brand-700">${escapeHtml(mv.drugId)} • Batch ${escapeHtml(mv.batch)}</span>
                    </div>
                </td>
                <td><span class="chip ${mvChipClass}">${escapeHtml(mv.type)}</span></td>
                <td class="font-data text-xs font-bold text-slate-900 whitespace-nowrap">${mv.qtyBefore} → ${mv.balanceAfter} (${deltaSign})</td>
                <td>
                    <div class="cell-stack">
                        <span class="text-xs font-semibold text-slate-800">${escapeHtml(mv.byUser)} (${escapeHtml(mv.byRole)})</span>
                        <span class="text-[11px] text-slate-500">${escapeHtml(mv.remarks || '—')}</span>
                    </div>
                </td>`;
            tbody.appendChild(tr);
        });
    }
    if (countEl) {
        countEl.textContent = `Showing ${Math.min(stockMovements.length, 80)} of ${stockMovements.length} lot movement entr${stockMovements.length === 1 ? 'y' : 'ies'}.`;
    }
}

function renderPharmacy() {
    medications.sort((a, b) => a.name.localeCompare(b.name) || String(a.expiry || '').localeCompare(String(b.expiry || '')));
    const activeMeds = getActiveMedications();
    const fefoFirstMap = getFirstFefoLotByDrugMap();

    const tbody = document.getElementById('pharmacy-table-body');
    if (!tbody) return;
    const searchVal = (document.getElementById('pharmacy-search')?.value || '').toLowerCase();
    const countEl = document.getElementById('pharmacy-result-count');
    tbody.innerHTML = '';

    const allTab = document.getElementById('filter-tab-all');
    if (allTab) allTab.textContent = `All Lots (${activeMeds.length})`;

    let shownCount = 0;
    activeMeds.forEach(med => {
        const lotKey = getMedLotKey(med);
        const daysLeft = getDaysUntilExpiry(med.expiry);
        const isLow = med.stock < med.lowLimit;
        const isNearExpiry = daysLeft > 30 && daysLeft <= 60;
        const isBlocked = daysLeft <= 30;
        const isFefoFirst = fefoFirstMap.get(med.id) === lotKey;

        if (pharmacyActiveFilter === 'low' && !isLow) return;
        if (pharmacyActiveFilter === 'expiry' && !isNearExpiry && !isBlocked) return;

        const searchMatch = med.id.toLowerCase().includes(searchVal) ||
                            med.batch.toLowerCase().includes(searchVal) ||
                            med.name.toLowerCase().includes(searchVal) ||
                            med.form.toLowerCase().includes(searchVal);
        if (!searchMatch) return;

        shownCount++;
        const tr = document.createElement('tr');

        let badgeClass = 'pharm-badge-green';
        let badgeText = isFefoFirst ? 'In Stock • FEFO' : 'In Stock';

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

        const createBadge = med.isVatExemptCreate ? '<span class="chip chip-green ml-1">CREATE VAT-Exempt</span>' : '';
        tr.innerHTML = `
            <th scope="row" class="font-semibold text-slate-800">${escapeHtml(med.name)} ${createBadge}<br><span class="text-[11px] text-slate-400 font-normal">${escapeHtml(med.form)}</span></th>
            <td class="font-data text-slate-500 text-[11px]"><div class="cell-stack"><span class="font-bold text-slate-800">${escapeHtml(med.id)}</span><span class="text-[11px] text-slate-500">Batch ${escapeHtml(med.batch)}</span></div></td>
            <td class="font-bold font-data ${isLow ? 'text-amber-600' : 'text-slate-700'}">${med.stock}</td>
            <td class="font-data">${fmtPeso(med.price)}</td>
            <td class="text-slate-500 font-data whitespace-nowrap">${escapeHtml(med.expiry)}</td>
            <td><span class="pharm-badge ${badgeClass}">${escapeHtml(badgeText)}</span></td>
            <td class="text-right"><div class="pharm-actions-cell">${isBlocked ? `<button type="button" data-lot-key="${escapeHtml(lotKey)}" onclick="disposeExpiredMedication(this.dataset.lotKey)" aria-label="Dispose expired ${escapeHtml(med.name)} (${escapeHtml(med.id)}, batch ${escapeHtml(med.batch)})" class="btn-dispose">Dispose</button>` : ''}<button type="button" data-lot-key="${escapeHtml(lotKey)}" onclick="openEditDrugModal(this.dataset.lotKey)" aria-label="Edit ${escapeHtml(med.name)} (${escapeHtml(med.id)}, batch ${escapeHtml(med.batch)})" class="btn-edit-drug">Edit</button></div></td>
        `;
        tbody.appendChild(tr);
    });

    if (shownCount === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="table-empty-cell p-6 text-center text-xs italic text-slate-400">No medication lots match the current filter or search query.</td></tr>`;
    }
    if (countEl) {
        countEl.textContent = `Showing ${shownCount} of ${activeMeds.length} active batch lot${activeMeds.length === 1 ? '' : 's'} (FEFO-ordered in dispenser).`;
    }

    const itemSelect = document.getElementById('dispense-item');
    if (itemSelect) {
        const prevSelectedMed = itemSelect.value;
        itemSelect.innerHTML = '';
        getFefoSortedMedications().forEach(med => {
            const lotKey = getMedLotKey(med);
            const daysLeft = getDaysUntilExpiry(med.expiry);
            const opt = document.createElement('option');
            opt.value = lotKey;
            const isFefoFirst = fefoFirstMap.get(med.id) === lotKey;
            const blockedTag = daysLeft <= 30 ? ' [BLOCKED - EXPIRING]' : (med.stock <= 0 ? ' [OUT OF STOCK]' : (isFefoFirst ? ' [FEFO FIRST]' : ''));
            opt.textContent = `[${med.id} • ${med.batch}] ${med.name} (${med.form}) - ${fmtPeso(med.price)} [Stock: ${med.stock}]${blockedTag}`;
            opt.dataset.sub = `Batch ${med.batch} • Exp ${med.expiry} (${daysLeft}d) • Stock ${med.stock}`;
            opt.dataset.badge = daysLeft <= 30 ? 'Blocked' : (isFefoFirst ? 'FEFO' : `Qty ${med.stock}`);
            if (daysLeft <= 30 || med.stock <= 0) opt.disabled = true;
            itemSelect.appendChild(opt);
        });
        const firstValidMed = Array.from(itemSelect.options).find(o => !o.disabled);
        if (prevSelectedMed && Array.from(itemSelect.options).some(o => o.value === prevSelectedMed && !o.disabled)) {
            itemSelect.value = prevSelectedMed;
        } else if (firstValidMed) {
            itemSelect.value = firstValidMed.value;
        }
        if (typeof syncSearchableCombo === 'function') syncSearchableCombo('dispense-item');
    }

    const patientSelect = document.getElementById('dispense-patient');
    if (patientSelect) {
        const prevRecipient = patientSelect.value || 'walkin';
        patientSelect.innerHTML = `<option value="walkin">Walk-In / OTC Buyer (Route to Billing Cashier)</option>`;

        const activeInpatients = ledgers.filter(l => l.status === 'Active' && l.visitType === 'Inpatient');
        if (activeInpatients.length) {
            const grpIn = document.createElement('optgroup');
            grpIn.label = 'Admitted Inpatients';
            activeInpatients.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p.id;
                opt.textContent = `${p.name} (${p.mrn || 'IPD'} • ${p.originLabel})`;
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
                opt.textContent = `${p.name} (${p.mrn || 'OPD'} • ${p.originLabel})`;
                grpOut.appendChild(opt);
            });
            patientSelect.appendChild(grpOut);
        }

        if (Array.from(patientSelect.options).some(o => o.value === prevRecipient)) {
            patientSelect.value = prevRecipient;
        } else {
            patientSelect.value = 'walkin';
        }
    }

    toggleWalkinNameField();
    syncDispenseQtyConstraints();
    renderStockMovements();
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

function disposeExpiredMedication(lotKey) {
    const med = findActiveMedByKey(lotKey);
    if (!med) return;
    openConfirmModal({
        title: 'Confirm Expired Medicine Disposal',
        subtitle: 'Quarantine & remove expired batch from Central Pharmacy',
        message: 'This quarantines the expired stock batch from active inventory, logs the disposal movement & audit entry, and removes it from any staged basket.',
        confirmLabel: 'Confirm Disposal',
        tone: 'danger',
        metaRows: [
            { label: 'Drug ID', value: med.id },
            { label: 'Medication', value: `${med.name} (${med.form})` },
            { label: 'Batch Lot', value: med.batch },
            { label: 'Qty Quarantined', value: `${med.stock} units` },
            { label: 'Expiry Date', value: med.expiry }
        ],
        onConfirm: async () => {
            const target = findActiveMedByKey(getMedLotKey(med));
            if (!target) return;
            if (isSupabaseLive()) {
                try {
                    await window.UnicareBackend.disposeExpiredBatch(target.id, target.batch, target.batchId || null);
                    stagedBasket = stagedBasket.filter(item => item.lotKey !== getMedLotKey(target));
                    await refreshFromSupabase();
                    showAlert(`Expired Stock Disposed: Quarantined ${target.name} (${target.id} • Batch ${target.batch}, Exp: ${target.expiry}).`);
                } catch (err) {
                    showAlert(`Disposal Error: ${err.message || 'Unable to dispose expired batch.'}`, true);
                }
                return;
            }
            const qtyBefore = target.stock;
            const disposedAt = formatSettlementDate(new Date());
            disposalLog.push({
                id: disposalLog.length + 1,
                drugId: target.id,
                batch: target.batch,
                name: target.name,
                form: target.form,
                qtyDisposed: qtyBefore,
                expiry: target.expiry,
                disposedAt,
                disposedByRole: currentRole,
                disposedByUser: currentUsername
            });
            stockMovements.unshift({
                id: stockMovements.length + 1,
                at: disposedAt,
                drugId: target.id,
                batch: target.batch,
                drugName: `${target.name} (${target.form})`,
                type: 'EXPIRED_DISPOSAL',
                qtyBefore,
                qtyDelta: -qtyBefore,
                balanceAfter: 0,
                byUser: currentUsername,
                byRole: currentRole,
                remarks: `Quarantined expired lot (Exp: ${target.expiry}).`
            });
            target.isDisposed = true;
            target.disposedAt = disposedAt;
            target.disposedByRole = currentRole;
            target.stock = 0;
            stagedBasket = stagedBasket.filter(item => item.lotKey !== getMedLotKey(target));
            appendAuditLog({
                module: 'Pharmacy',
                action: 'DISPOSE_EXPIRED_BATCH',
                entityType: 'medication_batch',
                entityId: `${target.id}::${target.batch}`,
                summary: `Disposed expired lot ${target.id} (${target.batch} • ${target.name}): ${qtyBefore} → 0 units.`,
                remarks: `Expired ${target.expiry}; quarantined per DOH HPMM 4th Ed.`
            });
            refreshAllOperationalViews();
            showAlert(`Expired Stock Disposed: Quarantined ${target.name} (${target.id} • Batch ${target.batch}, Exp: ${target.expiry}).`);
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
    const medKey = itemSelect.value;
    const qty = parseInt(qtyInput.value, 10);

    qtyInput.setCustomValidity('');
    if (!medKey) {
        itemSelect.setCustomValidity('Select an available medication lot.');
        validateFormControls(document.getElementById('dispense-stage-form'));
        return;
    }
    if (Number.isNaN(qty) || qty <= 0) {
        qtyInput.setCustomValidity('Enter a whole quantity of at least 1 unit.');
        validateFormControls(document.getElementById('dispense-stage-form'));
        return;
    }

    const med = findActiveMedByKey(medKey);
    if (!med) return;
    const lotKey = getMedLotKey(med);
    const daysLeft = getDaysUntilExpiry(med.expiry);

    if (daysLeft <= 30) {
        showAlert(`Hard Block Error: ${med.name} (${med.id} • ${med.batch}) is expired/expiring (${daysLeft} days remaining)!`, true);
        return;
    }
    if (qty > med.stock) {
        qtyInput.setCustomValidity(`Only ${med.stock} unit${med.stock === 1 ? '' : 's'} available in batch ${med.batch}.`);
        validateFormControls(document.getElementById('dispense-stage-form'));
        showAlert(`Stock Error: Requested ${qty} units, but only ${med.stock} available in ${med.batch}!`, true);
        return;
    }

    const existing = stagedBasket.find(i => i.lotKey === lotKey);
    if (existing) {
        if (existing.qty + qty > med.stock) {
            const rem = Math.max(0, med.stock - existing.qty);
            qtyInput.setCustomValidity(`Exceeds stock on hand (${rem} remaining to stage).`);
            validateFormControls(document.getElementById('dispense-stage-form'));
            showAlert(`Stock Error: Total basket quantity exceeds batch stock (${med.stock})!`, true);
            return;
        }
        existing.qty += qty;
        existing.subtotal = Number((existing.qty * med.price).toFixed(2));
    } else {
        stagedBasket.push({
            lotKey,
            batchId: med.batchId || null,
            drugId: med.id,
            batch: med.batch,
            expiry: med.expiry,
            name: `${med.name} (${med.form})`,
            price: med.price,
            isVatExemptCreate: Boolean(med.isVatExemptCreate),
            qty,
            subtotal: Number((med.price * qty).toFixed(2))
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

function adjustBasketItemQty(index, delta) {
    const item = stagedBasket[index];
    if (!item) return;
    const med = findActiveMedByKey(item.lotKey || item.drugId);
    const maxStock = med ? med.stock : item.qty;
    const nextQty = item.qty + delta;
    if (nextQty < 1) {
        removeBasketItem(index);
        return;
    }
    if (nextQty > maxStock) {
        showAlert(`Stock Limit: Batch ${item.batch} of ${item.drugId} only has ${maxStock} unit(s) on hand.`, true);
        return;
    }
    item.qty = nextQty;
    item.subtotal = Number((item.qty * item.price).toFixed(2));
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
    if (!tbody) return;
    tbody.innerHTML = '';
    let total = 0;

    if (stagedBasket.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="p-3 text-center text-xs italic text-slate-400">No items staged yet.</td></tr>';
        document.getElementById('basket-total').textContent = '₱0.00';
        return;
    }

    stagedBasket.forEach((item, idx) => {
        total += item.subtotal;
        const med = findActiveMedByKey(item.lotKey || item.drugId);
        const maxStock = med ? med.stock : item.qty;
        const tr = document.createElement('tr');
        tr.className = 'border-b text-slate-700';
        tr.innerHTML = `
            <td class="p-2 basket-drug-cell">
                <div class="font-semibold text-slate-800">${escapeHtml(item.name)}</div>
                <div class="text-[10.5px] font-data text-brand-700">[${escapeHtml(item.drugId)} • ${escapeHtml(item.batch || 'FEFO')}]</div>
            </td>
            <td class="p-2">
                <div class="uc-stepper" role="group" aria-label="Adjust quantity for ${escapeHtml(item.name)}">
                    <button type="button" onclick="adjustBasketItemQty(${idx}, -1)" aria-label="Decrease quantity of ${escapeHtml(item.name)}" class="uc-stepper-btn">−</button>
                    <span class="uc-stepper-val font-data">${item.qty}</span>
                    <button type="button" onclick="adjustBasketItemQty(${idx}, 1)" ${item.qty >= maxStock ? 'disabled' : ''} aria-label="Increase quantity of ${escapeHtml(item.name)}" class="uc-stepper-btn">+</button>
                </div>
            </td>
            <td class="p-2 font-bold font-data whitespace-nowrap">${fmtPeso(item.subtotal)}</td>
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
        document.getElementById('dispense-item-combo-input')?.focus();
        return;
    }
    if (basketErr) basketErr.style.display = 'none';
    if (finalizeBtn) finalizeBtn.removeAttribute('aria-describedby');

    const patientVal = document.getElementById('dispense-patient').value;
    const remarks = (document.getElementById('dispense-remarks')?.value || '').trim();

    if (isSupabaseLive()) {
        const customName = patientVal === 'walkin' ? (document.getElementById('dispense-walkin-name')?.value || '').trim() : null;
        const billingLedgerId = patientVal === 'walkin' ? null : parseInt(patientVal, 10);
        if (patientVal !== 'walkin' && (Number.isNaN(billingLedgerId) || !ledgers.some(l => l.id === billingLedgerId))) {
            showAlert('Dispense Error: Select an active encounter or Walk-In OTC.', true);
            return;
        }
        await withButtonBusy(finalizeBtn, 'Dispensing…', async () => {
            try {
                const rpcItems = stagedBasket.map(item => ({
                    drug_code: item.drugId,
                    batch_no: item.batch || null,
                    batch_id: item.batchId || null,
                    qty: item.qty
                }));
                const res = await window.UnicareBackend.dispensePrescription({
                    billingLedgerId,
                    walkinName: customName,
                    items: rpcItems,
                    remarks
                });
                if (patientVal === 'walkin' && document.getElementById('dispense-walkin-name')) {
                    document.getElementById('dispense-walkin-name').value = '';
                }
                if (document.getElementById('dispense-remarks')) {
                    document.getElementById('dispense-remarks').value = '';
                }
                stagedBasket = [];
                await refreshFromSupabase();
                showAlert(`Dispensed (${fmtPeso(res?.total_dispensed || 0)}) to ${res?.account_label || 'patient'} cleanly.`);
            } catch (err) {
                showAlert(`Dispense Error: ${err.message || 'Database rejected dispense request.'}`, true);
            }
        });
        return;
    }

    for (const bItem of stagedBasket) {
        const med = findActiveMedByKey(bItem.lotKey || bItem.drugId);
        if (!med) {
            showAlert(`Dispense Error: ${bItem.name} (${bItem.drugId} • ${bItem.batch}) is no longer active in inventory.`, true);
            return;
        }
        const daysLeft = getDaysUntilExpiry(med.expiry);
        if (daysLeft <= 30) {
            showAlert(`Hard Block Error: ${med.name} (${med.batch}) is expired or within 30 days (${daysLeft}d remaining)!`, true);
            return;
        }
        if (bItem.qty <= 0 || bItem.qty > med.stock) {
            showAlert(`Stock Error: ${med.name} (${med.batch}) has only ${med.stock} unit(s) available (requested ${bItem.qty}).`, true);
            return;
        }
    }

    const deductionSummaries = [];
    let basketCost = 0;
    const stampedNow = formatSettlementDate(new Date());

    let recipientLabel = '';
    let ledgerRef = null;

    if (patientVal === 'walkin') {
        const customName = document.getElementById('dispense-walkin-name').value.trim();
        const ticketCode = `OTC-${otcTicketCounter++}`;
        const buyerLabel = customName ? `${customName} (${ticketCode})` : `Walk-In Buyer (${ticketCode})`;
        recipientLabel = buyerLabel;

        ledgerRef = {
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
        };
        ledgers.push(ledgerRef);
    } else {
        const ledgerId = parseInt(patientVal, 10);
        ledgerRef = ledgers.find(l => l.id === ledgerId);
        if (!ledgerRef) return;
        recipientLabel = `${ledgerRef.name} (${ledgerRef.visitType})`;
        stagedBasket.forEach(bItem => ledgerRef.pharmacyItems.push({ ...bItem }));
    }

    stagedBasket.forEach(bItem => {
        const med = findActiveMedByKey(bItem.lotKey || bItem.drugId);
        const qtyBefore = med.stock;
        med.stock -= bItem.qty;
        const qtyAfter = med.stock;
        basketCost += bItem.subtotal;
        deductionSummaries.push(`${med.id} [${med.batch}]: ${qtyBefore} → ${qtyAfter}`);

        stockMovements.unshift({
            id: stockMovements.length + 1,
            at: stampedNow,
            drugId: med.id,
            batch: med.batch,
            drugName: `${med.name} (${med.form})`,
            type: 'DISPENSE',
            qtyBefore,
            qtyDelta: -bItem.qty,
            balanceAfter: qtyAfter,
            byUser: currentUsername,
            byRole: currentRole,
            remarks: remarks || `Dispensed to ${recipientLabel}`
        });
    });

    appendAuditLog({
        module: 'Pharmacy',
        action: 'DISPENSE_PRESCRIPTION',
        entityType: 'billing_ledger',
        entityId: `LEDGER-${ledgerRef.id}`,
        summary: `Dispensed ${fmtPeso(basketCost)} to ${recipientLabel} • ${deductionSummaries.join(' | ')}`,
        remarks: remarks || `Routed to ${recipientLabel}`
    });

    if (patientVal === 'walkin') document.getElementById('dispense-walkin-name').value = '';
    if (document.getElementById('dispense-remarks')) document.getElementById('dispense-remarks').value = '';

    stagedBasket = [];
    refreshAllOperationalViews();
    showAlert(`Dispensed (${fmtPeso(basketCost)}) to ${recipientLabel} • Stock Updated: ${deductionSummaries.join(', ')}`);
}

function validateUniqueDrugId(input) {
    if (!input) return true;
    const batchInput = document.getElementById('modal-drug-batch');
    if (editingDrugKey) {
        input.setCustomValidity('');
        return true;
    }
    const idVal = input.value.trim().toUpperCase();
    const batchVal = (batchInput?.value || '').trim().toUpperCase();
    if (!idVal || !batchVal) {
        input.setCustomValidity('');
        return true;
    }
    const exists = medications.some(m => !m.isDisposed && m.id.toUpperCase() === idVal && m.batch.toUpperCase() === batchVal);
    input.setCustomValidity(exists ? `Lot (${idVal} / Batch ${batchVal}) already exists in active inventory.` : '');
    return !exists;
}

function resetDrugModalToAddMode() {
    editingDrugKey = null;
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
    const batchInput = document.getElementById('modal-drug-batch');
    const idHint = document.getElementById('modal-drug-id-hint');
    const restockWrap = document.getElementById('modal-quick-restock-wrap');
    const lowInput = document.getElementById('modal-drug-lowlimit');
    if (titleEl) titleEl.textContent = 'Add Drug / New FEFO Batch Lot';
    if (submitBtn) submitBtn.textContent = 'Add Item / Batch';
    if (closeBtn) closeBtn.setAttribute('aria-label', 'Close Add Drug dialog');
    if (idInput) {
        idInput.readOnly = false;
        idInput.removeAttribute('aria-readonly');
    }
    if (batchInput) {
        batchInput.readOnly = false;
        batchInput.removeAttribute('aria-readonly');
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

function openEditDrugModal(lotKey) {
    const med = findActiveMedByKey(lotKey);
    if (!med) {
        showAlert(`Pharmacy Notice: Medication lot "${lotKey}" was not found in active stock.`, true);
        return;
    }
    resetDrugModalToAddMode();
    editingDrugKey = getMedLotKey(med);

    const titleEl = document.getElementById('add-drug-title');
    const submitBtn = document.getElementById('add-drug-submit-btn');
    const closeBtn = document.getElementById('add-drug-close-btn');
    const idInput = document.getElementById('modal-drug-id');
    const batchInput = document.getElementById('modal-drug-batch');
    const idHint = document.getElementById('modal-drug-id-hint');
    const restockWrap = document.getElementById('modal-quick-restock-wrap');

    if (titleEl) titleEl.textContent = `Edit Lot (${med.id} • ${med.batch})`;
    if (submitBtn) submitBtn.textContent = 'Save Changes';
    if (closeBtn) closeBtn.setAttribute('aria-label', 'Close Edit Drug dialog');
    if (idInput) {
        idInput.value = med.id;
        idInput.readOnly = true;
        idInput.setAttribute('aria-readonly', 'true');
    }
    if (batchInput) {
        batchInput.value = med.batch || '';
        batchInput.readOnly = true;
        batchInput.setAttribute('aria-readonly', 'true');
    }
    if (idHint) idHint.classList.remove('hidden');
    if (restockWrap) restockWrap.classList.remove('hidden');

    document.getElementById('modal-drug-name').value = med.name || '';
    document.getElementById('modal-drug-form').value = med.form || '';
    document.getElementById('modal-drug-price').value = Number(med.price).toFixed(2);
    document.getElementById('modal-drug-stock').value = String(med.stock ?? 0);
    document.getElementById('modal-drug-lowlimit').value = String(med.lowLimit ?? 15);
    document.getElementById('modal-drug-expiry').value = med.expiry || '';
    if (document.getElementById('modal-drug-remarks')) document.getElementById('modal-drug-remarks').value = '';

    openNativeDialog(document.getElementById('add-drug-modal'));
    document.getElementById('modal-drug-stock')?.focus();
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

    const isEdit = Boolean(editingDrugKey);
    const id = idInput.value.trim().toUpperCase();
    const batch = document.getElementById('modal-drug-batch').value.trim().toUpperCase();
    const name = document.getElementById('modal-drug-name').value.trim();
    const form = document.getElementById('modal-drug-form').value.trim();
    const price = parseFloat(document.getElementById('modal-drug-price').value);
    const stock = parseInt(stockInput.value, 10);
    const parsedLow = parseInt(lowLimitInput?.value, 10);
    const lowLimit = Number.isNaN(parsedLow) ? 15 : parsedLow;
    const expiry = expiryInput.value;
    const remarks = (document.getElementById('modal-drug-remarks')?.value || '').trim();

    const targetKey = `${id}::${batch}`;
    const stagedItem = isEdit ? stagedBasket.find(i => i.lotKey === editingDrugKey) : null;
    if (stagedItem && stock < stagedItem.qty) {
        const msg = `Cannot set stock below ${stagedItem.qty} unit${stagedItem.qty === 1 ? '' : 's'} currently staged in the dispenser basket.`;
        stockInput.setCustomValidity(msg);
        validateFormControls(e.target);
        showAlert(`Stock Guardrail: ${msg}`, true);
        return;
    }
    if (stagedItem && getDaysUntilExpiry(expiry) <= 30) {
        const msg = 'Remove this lot from the dispenser basket before setting an expired/blocked date (<= 30 days).';
        expiryInput.setCustomValidity(msg);
        validateFormControls(e.target);
        showAlert(`Expiry Guardrail: ${msg}`, true);
        return;
    }

    if (isSupabaseLive()) {
        const submitBtn = document.querySelector('#add-drug-form button[type="submit"]');
        await withButtonBusy(submitBtn, isEdit ? 'Updating…' : 'Saving…', async () => {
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
                    source: isEdit ? 'RESTOCK_EDIT' : 'ADD_BATCH_LOT',
                    remarks
                });
                closeAddDrugModal();
                await refreshFromSupabase();
                showAlert(`Catalog Updated: Saved ${name} (${id} • Batch ${batch} • Stock: ${stock}).`);
            } catch (err) {
                showAlert(`Catalog Error: ${err.message || 'Unable to save medication batch.'}`, true);
            }
        });
        return;
    }

    const stampedNow = formatSettlementDate(new Date());

    if (isEdit) {
        const targetMed = findActiveMedByKey(editingDrugKey);
        if (!targetMed) {
            showAlert(`Catalog Update Failed: Lot "${editingDrugKey}" is no longer active.`, true);
            return;
        }
        const prevStock = targetMed.stock;
        const prevPrice = targetMed.price;
        Object.assign(targetMed, { name, form, price, stock, lowLimit, expiry });
        if (stagedItem) {
            stagedItem.name = `${name} (${form})`;
            stagedItem.price = price;
            stagedItem.subtotal = Number((price * stagedItem.qty).toFixed(2));
        }
        if (stock !== prevStock) {
            stockMovements.unshift({
                id: stockMovements.length + 1,
                at: stampedNow,
                drugId: targetMed.id,
                batch: targetMed.batch,
                drugName: `${name} (${form})`,
                type: stock > prevStock ? 'RESTOCK_EDIT' : 'STOCK_ADJUST',
                qtyBefore: prevStock,
                qtyDelta: stock - prevStock,
                balanceAfter: stock,
                byUser: currentUsername,
                byRole: currentRole,
                remarks: remarks || 'Manual lot stock edit.'
            });
        }
        appendAuditLog({
            module: 'Pharmacy',
            action: 'UPDATE_MEDICATION_LOT',
            entityType: 'medication_batch',
            entityId: targetKey,
            summary: `Updated ${targetMed.id} (${targetMed.batch} • ${name}): Stock ${prevStock} → ${stock}, Price ${fmtPeso(prevPrice)} → ${fmtPeso(price)}.`,
            beforeData: { stock: prevStock, price: prevPrice },
            afterData: { stock, price, expiry },
            remarks: remarks || 'Inventory catalog updated.'
        });
        closeAddDrugModal();
        refreshAllOperationalViews();
        showAlert(`Catalog Updated: ${name} (${targetMed.id} • Batch ${targetMed.batch} • Stock: ${stock}).`);
        return;
    }

    const disposedMatch = medications.find(m => m.isDisposed && m.id.toUpperCase() === id && m.batch.toUpperCase() === batch);
    if (disposedMatch) {
        Object.assign(disposedMatch, { id, batch, name, form, price, stock, lowLimit, expiry, isDisposed: false });
        delete disposedMatch.disposedAt;
        delete disposedMatch.disposedByRole;
    } else {
        medications.push({ id, batch, name, form, price, stock, lowLimit, expiry, isDisposed: false });
    }
    stockMovements.unshift({
        id: stockMovements.length + 1,
        at: stampedNow,
        drugId: id,
        batch,
        drugName: `${name} (${form})`,
        type: 'ADD_BATCH_LOT',
        qtyBefore: 0,
        qtyDelta: stock,
        balanceAfter: stock,
        byUser: currentUsername,
        byRole: currentRole,
        remarks: remarks || 'New FEFO batch added to Central Pharmacy.'
    });
    appendAuditLog({
        module: 'Pharmacy',
        action: 'ADD_MEDICATION_LOT',
        entityType: 'medication_batch',
        entityId: targetKey,
        summary: `Added lot ${id} (Batch ${batch} • ${name}) with ${stock} units @ ${fmtPeso(price)} (Exp: ${expiry}).`,
        remarks: remarks || 'New batch logged.'
    });

    closeAddDrugModal();
    refreshAllOperationalViews();
    showAlert(`Catalog Updated: Added ${name} (${id} • Batch ${batch}) to FEFO inventory.`);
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

async function importPharmacyCsvText(csvText, fileName = 'inventory.csv') {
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
        validRows.push({ id: id.toUpperCase(), batch: batch.toUpperCase(), name, form, price, stock, expiry });
    });

    if (validRows.length === 0) {
        showAlert(`Import Failed: No valid medication rows found in [${fileName}]. Expected columns: id, batch, name, form, price, stock, expiry.`, true);
        return { imported: 0, updated: 0, added: 0, skipped };
    }

    if (isSupabaseLive()) {
        try {
            const rpcRows = validRows.map(r => ({
                drug_code: r.id,
                batch_no: r.batch,
                generic_name: r.name,
                dosage_form: r.form,
                unit_price: r.price,
                stock_qty: r.stock,
                expiry_date: r.expiry
            }));
            const res = await window.UnicareBackend.importPharmacyCsvBatch(rpcRows, fileName);
            await refreshFromSupabase();
            const imp = Number(res?.imported || validRows.length);
            const skippedNote = skipped ? ` (${skipped} invalid row${skipped === 1 ? '' : 's'} skipped)` : '';
            showAlert(`Imported ${imp} medication lot(s) from [${fileName}]${skippedNote}.`);
            return {
                imported: imp,
                updated: Number(res?.updated || 0),
                added: Number(res?.added || 0),
                skipped
            };
        } catch (err) {
            showAlert(`Import Error: ${err.message || 'Database rejected CSV import.'}`, true);
            return { imported: 0, updated: 0, added: 0, skipped };
        }
    }

    let imported = 0;
    let updated = 0;
    let added = 0;
    const stamp = formatSettlementDate(new Date());
    validRows.forEach(({ id, batch, name, form, price, stock, expiry }) => {
        const existing = medications.find(m => m.id.toUpperCase() === id && m.batch.toUpperCase() === batch);
        if (existing) {
            const prevStock = existing.stock;
            existing.name = name;
            existing.form = form;
            existing.price = price;
            existing.stock = stock;
            existing.expiry = expiry;
            existing.isDisposed = false;
            delete existing.disposedAt;
            delete existing.disposedByRole;
            stockMovements.unshift({
                id: stockMovements.length + 1,
                at: stamp,
                drugId: id,
                batch,
                drugName: `${name} (${form})`,
                type: 'CSV_RESTOCK',
                qtyBefore: prevStock,
                qtyDelta: stock - prevStock,
                balanceAfter: stock,
                byUser: currentUsername,
                byRole: currentRole,
                remarks: `CSV batch import (${fileName}).`
            });
            updated++;
        } else {
            medications.push({ id, batch, name, form, price, stock, lowLimit: 15, expiry, isDisposed: false });
            stockMovements.unshift({
                id: stockMovements.length + 1,
                at: stamp,
                drugId: id,
                batch,
                drugName: `${name} (${form})`,
                type: 'CSV_IMPORT',
                qtyBefore: 0,
                qtyDelta: stock,
                balanceAfter: stock,
                byUser: currentUsername,
                byRole: currentRole,
                remarks: `CSV new batch import (${fileName}).`
            });
            added++;
        }
        imported++;
    });

    appendAuditLog({
        module: 'Pharmacy',
        action: 'CSV_BATCH_IMPORT',
        entityType: 'medication_batch',
        entityId: fileName,
        summary: `Imported ${imported} medication lot(s) from ${fileName} (${added} added, ${updated} updated).`,
        remarks: skipped ? `${skipped} invalid row(s) skipped.` : 'Clean CSV import.'
    });

    refreshAllOperationalViews();
    const skippedNote = skipped ? ` (${skipped} invalid row${skipped === 1 ? '' : 's'} skipped)` : '';
    showAlert(`Imported ${imported} medication lot(s) from [${fileName}]${skippedNote}.`);
    return { imported, updated, added, skipped };
}

function handleSheetImport(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const finish = async (text) => {
        await importPharmacyCsvText(text, file.name);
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
        'DRUG-031,B2026-31B,Azithromycin,500mg tablet,28.00,120,2027-11-30',
        'DRUG-042,B2026-42B,Cefuroxime,500mg tablet,38.00,85,2027-09-15',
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
