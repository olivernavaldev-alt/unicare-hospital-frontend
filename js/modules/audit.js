/**
 * UNICARE Module — Immutable Audit Trail, Manipulation Log & Password Recovery Queue
 */
/* ============================================================================
   MODULE: AUDIT LOGS & SECURITY RECOVERY
   ============================================================================ */
function setAuditFilter(moduleFilter) {
    auditActiveFilter = moduleFilter;
    syncTablistSelection(
        ['audit-tab-all', 'audit-tab-Pharmacy', 'audit-tab-Triage', 'audit-tab-Billing', 'audit-tab-Clearances', 'audit-tab-Security'],
        `audit-tab-${moduleFilter}`
    );
    renderAuditView();
}

function getScopedAuditLogs() {
    if (currentRole === 'Hospital Administrator') return auditLogs;
    const roleModuleMap = {
        'Front Desk & Admissions Staff': ['MPI Patients', 'Inpatient', 'Triage', 'Clearances'],
        'Attending Physician / Clinical': ['MPI Patients', 'Inpatient', 'Triage', 'Clearances'],
        'Hospital Pharmacist': ['Pharmacy', 'Clearances'],
        'Billing & Discharge Officer': ['Billing', 'Clearances', 'MPI Patients']
    };
    const allowedMods = roleModuleMap[currentRole] || [];
    return auditLogs.filter(a => allowedMods.includes(a.module) || a.actorRole === currentRole);
}

function renderAuditView() {
    const tbody = document.getElementById('audit-table-body');
    const searchEl = document.getElementById('audit-search');
    const countEl = document.getElementById('audit-result-count');
    const scopeChip = document.getElementById('audit-scope-badge');
    if (scopeChip) {
        scopeChip.textContent = currentRole === 'Hospital Administrator'
            ? 'Full Hospital Audit Access'
            : `Department Scoped • ${currentRole}`;
    }

    if (tbody) {
        const scoped = getScopedAuditLogs();
        const q = (searchEl?.value || '').trim().toLowerCase();
        const filtered = scoped.filter(entry => {
            if (auditActiveFilter !== 'all' && entry.module !== auditActiveFilter) return false;
            if (!q) return true;
            return String(entry.summary || '').toLowerCase().includes(q)
                || String(entry.actorUser || '').toLowerCase().includes(q)
                || String(entry.actorRole || '').toLowerCase().includes(q)
                || String(entry.action || '').toLowerCase().includes(q)
                || String(entry.remarks || '').toLowerCase().includes(q)
                || String(entry.entityId || '').toLowerCase().includes(q);
        });

        tbody.innerHTML = '';
        if (!filtered.length) {
            tbody.innerHTML = '<tr><td colspan="5" class="table-empty-cell p-6 text-center text-xs italic text-slate-400">No audit entries match the current filter.</td></tr>';
        } else {
            filtered.slice(0, 100).forEach(entry => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <th scope="row" class="font-data text-xs text-slate-700 whitespace-nowrap">${escapeHtml(entry.at)}</th>
                    <td>
                        <div class="cell-stack">
                            <span class="font-bold text-slate-900">${escapeHtml(entry.actorUser)}</span>
                            <span class="text-[11px] text-slate-500">${escapeHtml(entry.actorRole)}</span>
                        </div>
                    </td>
                    <td>
                        <div class="cell-stack gap-1">
                            <span class="chip chip-green self-start">${escapeHtml(entry.module)}</span>
                            <span class="text-[11px] font-data font-semibold text-slate-700">${escapeHtml(entry.action)}</span>
                        </div>
                    </td>
                    <td>
                        <div class="cell-stack">
                            <span class="text-xs font-semibold text-slate-800">${escapeHtml(entry.summary)}</span>
                            ${entry.remarks ? `<span class="text-[11px] text-slate-600">Remarks: ${escapeHtml(entry.remarks)}</span>` : ''}
                        </div>
                    </td>
                    <td class="text-[11px] font-data text-slate-700">${escapeHtml(entry.signedBy || entry.actorUser)}</td>`;
                tbody.appendChild(tr);
            });
        }
        if (countEl) {
            countEl.textContent = `Showing ${Math.min(filtered.length, 100)} of ${scoped.length} immutable audit log entr${scoped.length === 1 ? 'y' : 'ies'}.`;
        }
    }

    renderPasswordResetQueue();
}

function renderPasswordResetQueue() {
    const card = document.getElementById('audit-reset-queue-card');
    const tbody = document.getElementById('reset-req-table-body');
    const pendingBadge = document.getElementById('audit-reset-pending-count');
    if (!card || !tbody) return;

    const isAdmin = currentRole === 'Hospital Administrator';
    card.classList.toggle('hidden', !isAdmin);
    if (!isAdmin) return;

    const pendingCount = passwordResetRequests.filter(r => r.status === 'Pending').length;
    if (pendingBadge) pendingBadge.textContent = `${pendingCount} Pending`;

    tbody.innerHTML = '';
    if (!passwordResetRequests.length) {
        tbody.innerHTML = '<tr><td colspan="5" class="table-empty-cell p-5 text-center text-xs italic text-slate-400">No password reset requests recorded.</td></tr>';
        return;
    }

    passwordResetRequests.forEach(req => {
        const isPending = req.status === 'Pending';
        const statusChip = req.status === 'Completed'
            ? '<span class="chip chip-green">Completed</span>'
            : (req.status === 'Rejected' ? '<span class="chip chip-red">Rejected</span>' : '<span class="chip chip-amber">Pending Verification</span>');
        const acts = isPending
            ? `<div class="pharm-actions-cell">
                <button type="button" onclick="handleResolvePasswordReset(${req.id}, 'Completed')" class="uc-pill-act">Issue Temp Reset</button>
                <button type="button" onclick="handleResolvePasswordReset(${req.id}, 'Rejected')" class="uc-pill-act uc-pill-act-danger">Reject</button>
               </div>`
            : `<span class="text-[11px] text-slate-500">By ${escapeHtml(req.resolvedBy || 'Admin')} • ${escapeHtml(req.resolvedAt || '')}</span>`;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <th scope="row">
                <div class="cell-stack">
                    <span class="font-bold text-slate-900">${escapeHtml(req.username)}</span>
                    <span class="text-[11px] font-data text-brand-700">${escapeHtml(req.ticketCode)}</span>
                </div>
            </th>
            <td class="text-xs font-semibold text-slate-700">${escapeHtml(req.requestedRole)}</td>
            <td class="font-data text-xs text-slate-600">${escapeHtml(req.requestedAt)}</td>
            <td>
                <div class="cell-stack gap-1">
                    <div>${statusChip}</div>
                    <span class="text-[11px] text-slate-500">${escapeHtml(req.resolutionRemarks || req.contactNote || '—')}</span>
                </div>
            </td>
            <td class="text-right">${acts}</td>`;
        tbody.appendChild(tr);
    });
}

function handleResolvePasswordReset(reqId, decision) {
    if (currentRole !== 'Hospital Administrator') {
        showAlert('Access Denied: Only Hospital Administrator can resolve password recovery requests.', true);
        return;
    }
    const req = passwordResetRequests.find(r => r.id === reqId && r.status === 'Pending');
    if (!req) return;

    const isApprove = decision === 'Completed';
    openConfirmModal({
        title: isApprove ? 'Issue Admin-Verified Password Reset' : 'Reject Password Reset Request',
        subtitle: `${req.ticketCode} • ${req.username}`,
        message: isApprove
            ? 'Confirming issues a temporary one-time staff reset token after physical employee verification (RA 10173 / NPC Circular 2023-06).'
            : 'Rejecting closes this request and logs the security decision.',
        confirmLabel: isApprove ? 'Confirm Password Reset' : 'Reject Request',
        tone: isApprove ? 'primary' : 'danger',
        metaRows: [
            { label: 'Ticket ID', value: req.ticketCode },
            { label: 'Staff Username', value: req.username },
            { label: 'Department Role', value: req.requestedRole }
        ],
        onConfirm: async () => {
            if (isSupabaseLive()) {
                try {
                    const res = await window.UnicareBackend.resolvePasswordReset({
                        requestId: req.id,
                        decision
                    });
                    await refreshFromSupabase();
                    if (isApprove && res?.temporaryPassword) {
                        let tempBanner = document.getElementById('audit-temp-password-banner');
                        const queueCard = document.getElementById('audit-reset-queue-card');
                        if (!tempBanner && queueCard) {
                            tempBanner = document.createElement('div');
                            tempBanner.id = 'audit-temp-password-banner';
                            tempBanner.className = 'mb-3 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs text-emerald-950';
                            queueCard.insertBefore(tempBanner, queueCard.children[1] || null);
                        }
                        if (tempBanner) {
                            tempBanner.innerHTML = `
                                <p class="font-bold">Temporary Auth Password Issued for <span class="font-data">${escapeHtml(req.username)}</span> (${escapeHtml(req.ticketCode)})</p>
                                <p class="mt-1">Provide this one-time password securely to the verified staff member (it is NOT stored in audit logs): <code class="rounded bg-white px-2 py-0.5 font-data font-bold text-emerald-900 border border-emerald-200 select-all">${escapeHtml(res.temporaryPassword)}</code></p>`;
                        }
                        showAlert(`Security Ticket ${req.ticketCode}: Real Supabase Auth password updated for ${req.username}. Temp Password: ${res.temporaryPassword}`);
                    } else {
                        showAlert(`Security Ticket ${req.ticketCode}: Request ${isApprove ? 'completed' : 'rejected'} for ${req.username}.`);
                    }
                } catch (err) {
                    showAlert(`Password Reset Error: ${err.message || 'Unable to resolve password reset request.'}`, true);
                }
                return;
            }
            req.status = decision;
            req.resolvedBy = currentUsername || 'admin.recto';
            req.resolvedAt = formatSettlementDate(new Date());
            req.resolutionRemarks = isApprove
                ? 'Employee identity verified; temporary reset issued (Demo PIN: Unicare2026!).'
                : 'Request rejected by Administrator.';
            appendAuditLog({
                module: 'Security',
                action: isApprove ? 'RESOLVE_PASSWORD_RESET' : 'REJECT_PASSWORD_RESET',
                entityType: 'password_reset_request',
                entityId: req.ticketCode,
                summary: `${isApprove ? 'Approved' : 'Rejected'} password reset ${req.ticketCode} for ${req.username}.`,
                remarks: req.resolutionRemarks,
                signedBy: `${currentUsername} (Hospital Administrator)`
            });
            refreshAllOperationalViews();
            showAlert(`Security Ticket ${req.ticketCode}: ${isApprove ? 'Temporary reset issued' : 'Request rejected'} for ${req.username}.`);
        }
    });
}
