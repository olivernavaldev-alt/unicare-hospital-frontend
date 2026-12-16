/**
 * UNICARE Supabase Backend Adapter — Redesign v3 (Philippine Level 2 Hospital Operations)
 * Zero-build browser ESM integration using pinned @supabase/supabase-js.
 */
(function initUnicareSupabaseAdapter(globalObj) {
    'use strict';

    const SUPABASE_ESM_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';

    let _createClient = null;
    let _client = null;
    let _realtimeChannel = null;
    let _refreshTimer = null;
    let _currentProfile = null;

    function getConfig() {
        return globalObj.UNICARE_SUPABASE_CONFIG || {
            url: '',
            publishableKey: '',
            staffEmailDomain: 'unicare.recto.local',
            enableRealtime: true
        };
    }

    function isConfigured() {
        const cfg = getConfig();
        if (cfg && cfg.forceLocalPreview === true) return false;
        return Boolean(
            cfg &&
            typeof cfg.url === 'string' && cfg.url.trim().startsWith('http') &&
            typeof cfg.publishableKey === 'string' && cfg.publishableKey.trim().length > 10
        );
    }

    function normalizeStaffEmail(input) {
        const raw = String(input || '').trim().toLowerCase();
        if (!raw) return '';
        if (raw.includes('@')) return raw;
        const domain = getConfig().staffEmailDomain || 'unicare.recto.local';
        return `${raw}@${domain}`;
    }

    async function loadCreateClient() {
        if (_createClient) return _createClient;
        if (typeof globalObj.__UNICARE_CREATE_CLIENT__ === 'function') {
            _createClient = globalObj.__UNICARE_CREATE_CLIENT__;
            return _createClient;
        }
        const mod = await import(SUPABASE_ESM_URL);
        _createClient = mod.createClient;
        return _createClient;
    }

    async function getClient() {
        if (!isConfigured()) {
            throw new Error('Supabase credentials are not configured in supabase-config.js');
        }
        if (_client) return _client;
        const cfg = getConfig();
        const createClient = await loadCreateClient();
        _client = createClient(cfg.url.trim(), cfg.publishableKey.trim(), {
            auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: false
            }
        });
        return _client;
    }

    async function createEphemeralClient() {
        const cfg = getConfig();
        const createClient = await loadCreateClient();
        return createClient(cfg.url.trim(), cfg.publishableKey.trim(), {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false
            }
        });
    }

    function formatDisplayTimestamp(isoString) {
        if (!isoString) return null;
        const dt = new Date(isoString);
        if (Number.isNaN(dt.getTime())) return String(isoString);
        const d = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' });
        const t = dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Manila' });
        return `${d} • ${t}`;
    }

    function formatPesoString(amount) {
        return `₱${Number(amount || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }

    function clearStoredSupabaseSessions() {
        const storages = [];
        try { if (globalObj.localStorage) storages.push(globalObj.localStorage); } catch {}
        try { if (globalObj.sessionStorage) storages.push(globalObj.sessionStorage); } catch {}
        storages.forEach(store => {
            try {
                const toDelete = [];
                for (let i = 0; i < store.length; i++) {
                    const key = store.key(i);
                    if (key && /^sb-.*-auth-token/i.test(key)) {
                        toDelete.push(key);
                    }
                }
                toDelete.forEach(key => store.removeItem(key));
            } catch {}
        });
    }

    async function fetchProfile(client) {
        const { data, error } = await client.rpc('get_my_staff_profile');
        if (error) throw new Error(error.message || 'Unable to verify staff profile');
        _currentProfile = data;
        return data;
    }

    async function signIn(usernameOrEmail, password, selectedRole) {
        const cleanUser = String(usernameOrEmail || '').trim();
        const cleanPass = String(password || '');
        if (!cleanUser || !cleanPass) {
            throw new Error('Staff username and password are required.');
        }

        const client = await getClient();
        const email = normalizeStaffEmail(cleanUser);
        const { data: authData, error: authErr } = await client.auth.signInWithPassword({
            email,
            password: cleanPass
        });
        if (authErr || !authData?.session) {
            throw new Error(authErr?.message || 'Invalid staff credentials');
        }

        const profile = await fetchProfile(client);
        if (selectedRole && profile.role !== selectedRole) {
            await signOut();
            throw new Error(`Role Mismatch: Account "${profile.username}" is assigned to "${profile.role}", not "${selectedRole}".`);
        }
        return profile;
    }

    async function signOut() {
        clearTimeout(_refreshTimer);
        _refreshTimer = null;
        if (!isConfigured()) {
            _currentProfile = null;
            clearStoredSupabaseSessions();
            return;
        }
        try {
            const client = await getClient();
            if (_realtimeChannel && typeof client.removeChannel === 'function') {
                try { await client.removeChannel(_realtimeChannel); } catch {}
                _realtimeChannel = null;
            }
            try {
                await client.auth.signOut();
            } catch {
                try {
                    await client.auth.signOut({ scope: 'local' });
                } catch {}
            }
        } finally {
            _realtimeChannel = null;
            _currentProfile = null;
            clearStoredSupabaseSessions();
        }
    }

    async function restoreSession() {
        if (!isConfigured()) return null;
        const client = await getClient();
        const { data, error } = await client.auth.getSession();
        if (error || !data?.session) return null;
        return fetchProfile(client);
    }

    function getCurrentProfile() {
        return _currentProfile;
    }

    async function verifyAdminAndGrantHistoryOverride(adminUsernameOrEmail, adminPassword, targetStaffId = null, durationMinutes = 120) {
        const cleanAdmin = String(adminUsernameOrEmail || '').trim();
        const cleanPass = String(adminPassword || '');
        if (!cleanAdmin || !cleanPass) {
            throw new Error('Administrator username and password are required.');
        }

        const client = await getClient();
        const resolvedTargetId = targetStaffId || _currentProfile?.id || (await fetchProfile(client)).id;
        if (!resolvedTargetId) {
            throw new Error('Active staff session not found.');
        }

        const eph = await createEphemeralClient();
        const email = normalizeStaffEmail(cleanAdmin);
        const { error: authErr } = await eph.auth.signInWithPassword({ email, password: cleanPass });
        if (authErr) {
            throw new Error(authErr.message || 'Invalid Administrator credentials');
        }
        try {
            const { data: adminProfile, error: profErr } = await eph.rpc('get_my_staff_profile');
            if (profErr || !adminProfile || adminProfile.role !== 'Hospital Administrator') {
                throw new Error('Admin Authorization Failed: Provided account does not hold the Hospital Administrator role.');
            }
            const { data, error } = await eph.rpc('grant_history_override', {
                p_target_staff_id: resolvedTargetId,
                p_duration_minutes: durationMinutes
            });
            if (error) throw new Error(error.message || 'Admin authorization denied');
            return data;
        } finally {
            try { await eph.auth.signOut({ scope: 'local' }); } catch {}
        }
    }

    async function revokeHistoryOverride() {
        const client = await getClient();
        const { data, error } = await client.rpc('revoke_history_override');
        if (error) throw new Error(error.message || 'Failed to revoke history override');
        return data;
    }

    function buildReceiptItemsFromDbRow(row, bedTransfers) {
        const items = [];
        const segList = Array.isArray(bedTransfers) ? bedTransfers : [];
        let priorCost = 0;
        segList.forEach(seg => {
            if (Number(seg.daysInFromBed || 0) > 0) {
                const segCharge = Number((Number(seg.daysInFromBed) * Number(seg.fromRate)).toFixed(2));
                priorCost += segCharge;
                items.push({
                    title: `${seg.fromType} Prior Stay Segment (${seg.fromRoom})`,
                    subtitle: `${seg.fromRoom} • ${seg.fromLabel} • ${seg.daysInFromBed} day${seg.daysInFromBed > 1 ? 's' : ''} @ ${formatPesoString(seg.fromRate)}/day (frozen before transfer)`,
                    amount: segCharge
                });
            }
        });

        const roomCost = Number(row.room_cost || 0);
        const currentRoomCost = Number(Math.max(0, roomCost - priorCost).toFixed(2));
        const doctorCost = Number(row.doctor_cost || 0);

        if (row.visit_type === 'Inpatient' && currentRoomCost > 0) {
            const days = row.admissions?.stay_days || 1;
            items.push({
                title: 'Inpatient Room Charges',
                subtitle: `${row.origin_label} • ${days} day${days > 1 ? 's' : ''}`,
                amount: currentRoomCost
            });
        }
        if (doctorCost > 0 && row.doctors?.full_name) {
            items.push({
                title: 'Attending Specialist Consultation',
                subtitle: `${row.doctors.full_name} (${row.doctors.specialty})`,
                amount: doctorCost
            });
        }
        (row.prescription_items || []).forEach(pi => {
            const code = pi.medications?.drug_code || '';
            const batch = pi.batch_no_snapshot || '';
            items.push({
                title: code ? `[${code}${batch ? ` • ${batch}` : ''}] ${pi.drug_name_snapshot} (${pi.dosage_form_snapshot})` : `${pi.drug_name_snapshot} (${pi.dosage_form_snapshot})`,
                subtitle: `${pi.qty} unit${pi.qty > 1 ? 's' : ''} @ ${formatPesoString(pi.unit_price_snapshot)}`,
                amount: Number(pi.subtotal)
            });
        });
        return items;
    }

    function mapAdmissionClearances(rawList) {
        const map = {
            clinical: { status: 'Pending', byName: null, byRole: null, prcLicense: null, remarks: '', at: null },
            pharmacy: { status: 'Pending', byName: null, byRole: null, remarks: '', at: null },
            billing: { status: 'Pending', byName: null, byRole: null, remarks: '', at: null }
        };
        (rawList || []).forEach(row => {
            if (!row || !row.stage || !map[row.stage]) return;
            map[row.stage] = {
                status: row.status || 'Pending',
                byName: row.signed_by_name || null,
                byRole: row.signed_by_role || null,
                prcLicense: row.prc_license || null,
                remarks: row.remarks || '',
                at: row.signed_at ? formatDisplayTimestamp(row.signed_at) : null
            };
        });
        return map;
    }

    async function loadOperationalState() {
        const client = await getClient();
        const profile = await fetchProfile(client);

        const [
            doctorsRes,
            illnessesRes,
            roomsRes,
            patientsRes,
            activeAdmRes,
            appsRes,
            batchesRes,
            ledgersRes,
            auditRes
        ] = await Promise.all([
            client.from('doctors').select('id, full_name, specialty, consultation_fee, prc_license, philhealth_acc, is_vat_registered').eq('is_active', true).order('id'),
            client.from('illness_categories').select('category_name, contagious_status').order('category_name'),
            client.from('rooms').select('id, room_code, room_name, ward_type, room_tier, ra9439_covered, contagious_status, daily_rate, room_allowed_illnesses(illness_category), beds(id, bed_label, operational_status, is_active)').order('room_code'),
            client.from('patients').select('id, mrn, full_name, dob, sex, civil_status, mobile, address, emergency_contact, philhealth_pin, discount_category, discount_id, blood_type, allergies, remarks, data_privacy_consent_at, is_active, created_at').order('id'),
            client.from('admissions').select('id, patient_id, bed_id, contagious_status, illness_category, stay_days, chief_complaint, admission_icd10, admitted_at, patients(full_name)').is('discharged_at', null),
            client.from('appointments').select('id, patient_id, doctor_id, appointment_date, time_slot, priority, chief_complaint, vitals_bp, vitals_temp, status, cancellation_reason_code, cancellation_reason, cancelled_by_label, cancelled_at, settled_at, doctors(full_name), patients(mrn, full_name)').order('id'),
            client.from('medication_batches').select('id, medication_id, batch_no, stock_qty, expiry_date, status, disposed_at, medications!inner(id, drug_code, generic_name, dosage_form, unit_price, low_stock_limit, is_vat_exempt_create, fda_cpr)').order('expiry_date').order('id'),
            client.from('billing_ledgers').select('id, version, visit_type, patient_id, admission_id, appointment_id, walkin_ticket_code, account_label, origin_label, clinical_note, doctor_id, doctor_fee_snapshot, status, or_number, invoice_number, gate_pass_code, room_cost, doctor_cost, pharmacy_cost, vatable_gross, vat_exempt_gross, gross_subtotal, discount_type, discount_id_no, vat_exempt_amount, statutory_discount_amount, philhealth_case_code, philhealth_deduction, hmo_deduction, discount_amount, surcharge_amount, settled_total, ward_released, settlement_remarks, cashier_signoff, issued_at, issued_by_role, paid_at, paid_by_role, cancelled_at, cancellation_reason, promissory_comaker, promissory_guarantor_id, promissory_contact, promissory_security, promissory_due_date, promissory_admin_override, created_at, patients(mrn, discount_id), doctors(full_name, specialty), admissions(id, bed_id, stay_days, contagious_status, chief_complaint, admission_icd10, final_icd10, discharge_disposition, bed_transfer_segments(id, from_bed_id, to_bed_id, from_room_name, from_bed_label, from_ward_type, from_daily_rate, days_in_from_bed, to_room_name, to_bed_label, icd10_snapshot, reason, transferred_by_username, transferred_at), discharge_clearances(stage, status, signed_by_name, signed_by_role, prc_license, remarks, signed_at)), prescription_items(id, medication_id, batch_id, batch_no_snapshot, expiry_date_snapshot, is_vat_exempt_create_snapshot, drug_name_snapshot, dosage_form_snapshot, qty, unit_price_snapshot, subtotal, medications(drug_code, is_vat_exempt_create)), payment_events(id, event_type, amount, performed_by_role, created_at)').order('id'),
            client.from('audit_logs').select('id, actor_username, actor_role, module, action, entity_type, entity_id, summary, before_data, after_data, remarks, signed_by, created_at').order('id', { ascending: false }).limit(200)
        ]);

        for (const r of [doctorsRes, illnessesRes, roomsRes, patientsRes, activeAdmRes, appsRes, batchesRes, ledgersRes, auditRes]) {
            if (r.error) throw new Error(r.error.message || 'Database query failed');
        }

        const doctors = (doctorsRes.data || []).map(d => ({
            name: d.full_name,
            spec: d.specialty,
            prc: d.prc_license || '',
            phicAcc: d.philhealth_acc || '',
            isVatRegistered: Boolean(d.is_vat_registered)
        }));
        const doctorFees = {};
        (doctorsRes.data || []).forEach(d => { doctorFees[d.full_name] = Number(d.consultation_fee); });

        const illnessByContagious = { Contagious: [], 'Non-Contagious': [] };
        (illnessesRes.data || []).forEach(ic => {
            if (!illnessByContagious[ic.contagious_status]) illnessByContagious[ic.contagious_status] = [];
            illnessByContagious[ic.contagious_status].push(ic.category_name);
        });

        const patients = (patientsRes.data || []).map(p => ({
            id: Number(p.id),
            mrn: p.mrn,
            fullName: p.full_name,
            dob: p.dob || '',
            sex: p.sex || 'Female',
            civilStatus: p.civil_status || 'Single',
            mobile: p.mobile || '',
            address: p.address || '',
            emergencyContact: p.emergency_contact || '',
            philhealthPin: p.philhealth_pin || '',
            discountCategory: p.discount_category || 'None',
            discountIdNo: p.discount_id || '',
            bloodType: p.blood_type || 'Unknown',
            allergies: p.allergies || 'None Known',
            remarks: p.remarks || '',
            dataPrivacyConsentAt: p.data_privacy_consent_at,
            isActive: p.is_active !== false,
            createdAt: p.created_at
        }));

        const occByBedId = new Map();
        (activeAdmRes.data || []).forEach(adm => {
            occByBedId.set(Number(adm.bed_id), {
                patient: adm.patients?.full_name || 'Occupied',
                illness: adm.illness_category
            });
        });

        const rooms = (roomsRes.data || []).map(r => ({
            id: Number(r.id),
            roomId: r.room_code,
            room: r.room_name,
            type: r.ward_type,
            tier: r.room_tier || r.ward_type,
            ra9439Covered: r.ra9439_covered !== false,
            contagiousStatus: r.contagious_status,
            allowedIllnesses: (r.room_allowed_illnesses || []).map(x => x.illness_category),
            rate: Number(r.daily_rate),
            beds: (r.beds || [])
                .filter(b => b.is_active !== false)
                .sort((a, b) => Number(a.id) - Number(b.id))
                .map(b => {
                    const occ = occByBedId.get(Number(b.id));
                    const opStatus = b.operational_status === 'Housekeeping' ? 'Housekeeping' : 'Available';
                    return {
                        id: Number(b.id),
                        label: b.bed_label,
                        status: occ ? 'Occupied' : opStatus,
                        patient: occ ? occ.patient : null,
                        illness: occ ? occ.illness : null
                    };
                })
        }));

        const medications = (batchesRes.data || [])
            .map(mb => ({
                id: mb.medications.drug_code,
                medicationId: Number(mb.medication_id),
                batchId: Number(mb.id),
                batch: mb.batch_no,
                name: mb.medications.generic_name,
                form: mb.medications.dosage_form,
                price: Number(mb.medications.unit_price),
                stock: Number(mb.stock_qty),
                lowLimit: Number(mb.medications.low_stock_limit),
                expiry: mb.expiry_date,
                isVatExemptCreate: Boolean(mb.medications.is_vat_exempt_create),
                fdaCpr: mb.medications.fda_cpr || '',
                isDisposed: mb.status !== 'Active',
                disposedAt: mb.disposed_at ? formatDisplayTimestamp(mb.disposed_at) : null,
                disposedByRole: mb.status === 'Disposed' ? 'Pharmacist / Admin' : null
            }))
            .sort((a, b) => a.name.localeCompare(b.name) || String(a.expiry).localeCompare(String(b.expiry)));

        const ledgerIdByAppointmentId = new Map();
        const ledgers = (ledgersRes.data || []).map(row => {
            if (row.appointment_id) ledgerIdByAppointmentId.set(Number(row.appointment_id), Number(row.id));
            const issuedLabel = formatDisplayTimestamp(row.issued_at);
            const paidLabel = formatDisplayTimestamp(row.paid_at);
            const settledLabel = paidLabel || issuedLabel;

            const bedTransfers = ((row.admissions?.bed_transfer_segments) || [])
                .slice()
                .sort((a, b) => Number(a.id) - Number(b.id))
                .map(seg => ({
                    id: Number(seg.id),
                    fromBedId: Number(seg.from_bed_id),
                    fromRoom: seg.from_room_name,
                    fromLabel: seg.from_bed_label,
                    fromType: seg.from_ward_type,
                    fromRate: Number(seg.from_daily_rate),
                    daysInFromBed: Number(seg.days_in_from_bed),
                    toBedId: Number(seg.to_bed_id),
                    toRoom: seg.to_room_name,
                    toLabel: seg.to_bed_label,
                    icd10Snapshot: seg.icd10_snapshot || '',
                    transferredAt: formatDisplayTimestamp(seg.transferred_at),
                    reason: seg.reason || '',
                    by: seg.transferred_by_username || ''
                }));

            const pharmacyItems = (row.prescription_items || []).map(pi => {
                const code = pi.medications?.drug_code || '';
                const batchNo = pi.batch_no_snapshot || '';
                return {
                    drugId: code,
                    lotKey: code && batchNo ? `${code}::${batchNo}` : code,
                    batchId: pi.batch_id ? Number(pi.batch_id) : null,
                    batch: batchNo,
                    expiry: pi.expiry_date_snapshot || '',
                    isVatExemptCreate: Boolean(pi.is_vat_exempt_create_snapshot || pi.medications?.is_vat_exempt_create),
                    name: `${pi.drug_name_snapshot} (${pi.dosage_form_snapshot})`,
                    qty: Number(pi.qty),
                    price: Number(pi.unit_price_snapshot),
                    subtotal: Number(pi.subtotal)
                };
            });

            const dischargeClearances = row.visit_type === 'Inpatient'
                ? mapAdmissionClearances(row.admissions?.discharge_clearances)
                : undefined;

            return {
                id: Number(row.id),
                version: Number(row.version || 1),
                createdAt: row.created_at,
                visitType: row.visit_type,
                patientId: row.patient_id ? Number(row.patient_id) : null,
                mrn: row.patients?.mrn || '',
                name: row.account_label,
                contagiousStatus: row.admissions?.contagious_status || (row.visit_type === 'Walk-In OTC' ? 'N/A' : 'Non-Contagious'),
                illnessCategory: row.clinical_note,
                chiefComplaint: row.admissions?.chief_complaint || '',
                admissionIcd10: row.admissions?.admission_icd10 || '',
                finalIcd10: row.admissions?.final_icd10 || '',
                dischargeDisposition: row.admissions?.discharge_disposition || 'Improved',
                bedId: row.admissions?.bed_id ? Number(row.admissions.bed_id) : null,
                originLabel: row.origin_label,
                doctorName: row.doctors?.full_name || null,
                doctorFee: Number(row.doctor_fee_snapshot || 0),
                days: row.admissions?.stay_days ? Number(row.admissions.stay_days) : 0,
                bedTransfers,
                dischargeClearances,
                pharmacyItems,
                status: row.status,
                invoiceNumber: row.invoice_number || null,
                orNumber: row.or_number || null,
                gatePassCode: row.gate_pass_code || null,
                roomCost: row.room_cost !== null ? Number(row.room_cost) : undefined,
                doctorCost: row.doctor_cost !== null ? Number(row.doctor_cost) : undefined,
                pharmacyCost: row.pharmacy_cost !== null ? Number(row.pharmacy_cost) : undefined,
                vatableGross: row.vatable_gross !== null ? Number(row.vatable_gross) : undefined,
                vatExemptGross: row.vat_exempt_gross !== null ? Number(row.vat_exempt_gross) : undefined,
                grossSubtotal: row.gross_subtotal !== null ? Number(row.gross_subtotal) : undefined,
                discountType: row.discount_type || 'None',
                discountIdNo: row.discount_id_no || row.patients?.discount_id || '',
                vatExemptAmount: row.vat_exempt_amount !== null ? Number(row.vat_exempt_amount) : 0,
                statutoryDiscountAmount: row.statutory_discount_amount !== null ? Number(row.statutory_discount_amount) : 0,
                philhealthCaseCode: row.philhealth_case_code || 'NONE',
                philhealthDeduction: row.philhealth_deduction !== null ? Number(row.philhealth_deduction) : 0,
                hmoDeduction: row.hmo_deduction !== null ? Number(row.hmo_deduction) : 0,
                discountAmount: row.discount_amount !== null ? Number(row.discount_amount) : undefined,
                surchargeAmount: row.surcharge_amount !== null ? Number(row.surcharge_amount) : undefined,
                settledTotal: row.settled_total !== null ? Number(row.settled_total) : undefined,
                settlementRemarks: row.settlement_remarks || '',
                cashierSignoff: row.cashier_signoff || '',
                issuedAt: issuedLabel,
                issuedByRole: row.issued_by_role,
                paidAt: paidLabel,
                paidByRole: row.paid_by_role,
                settledAt: settledLabel,
                settledByRole: row.paid_by_role || row.issued_by_role,
                cancelledAt: row.cancelled_at ? formatDisplayTimestamp(row.cancelled_at) : null,
                cancellationReason: row.cancellation_reason || '',
                promissoryComaker: row.promissory_comaker || null,
                promissoryGuarantorId: row.promissory_guarantor_id || '',
                promissoryContact: row.promissory_contact || '',
                promissorySecurity: row.promissory_security || '',
                promissoryDueDate: row.promissory_due_date || '',
                promissoryAdminOverride: Boolean(row.promissory_admin_override),
                paymentEvents: (row.payment_events || []).map(ev => ({
                    eventType: ev.event_type,
                    amount: Number(ev.amount),
                    at: formatDisplayTimestamp(ev.created_at),
                    byRole: ev.performed_by_role
                })),
                wardReleased: row.ward_released || row.origin_label,
                receiptItems: (row.status === 'Paid' || row.status === 'Promissory Note')
                    ? buildReceiptItemsFromDbRow(row, bedTransfers)
                    : undefined
            };
        });

        const appointments = (appsRes.data || []).map(ap => ({
            id: Number(ap.id),
            ledgerId: ledgerIdByAppointmentId.get(Number(ap.id)) || Number(ap.id),
            patientId: Number(ap.patient_id),
            mrn: ap.patients?.mrn || '',
            patient: ap.patients?.full_name || 'Outpatient',
            doctor: ap.doctors?.full_name || '',
            date: ap.appointment_date,
            time: ap.time_slot,
            priority: ap.priority || 'Routine',
            chiefComplaint: ap.chief_complaint || '',
            vitals: {
                bp: ap.vitals_bp || '120/80',
                temp: ap.vitals_temp || '36.7°C'
            },
            status: ap.status,
            cancellationReasonCode: ap.cancellation_reason_code || '',
            cancellationReason: ap.cancellation_reason || '',
            cancelledBy: ap.cancelled_by_label || '',
            cancelledAt: ap.cancelled_at ? formatDisplayTimestamp(ap.cancelled_at) : null,
            settledAt: ap.settled_at ? formatDisplayTimestamp(ap.settled_at) : null
        }));

        let disposalLog = [];
        let stockMovements = [];
        if (profile.role === 'Hospital Administrator' || profile.role === 'Hospital Pharmacist') {
            const movRes = await client
                .from('stock_movements')
                .select('id, movement_type, qty_before, qty_delta, balance_after, note, created_at, medication_batches(batch_no, expiry_date, medications(drug_code, generic_name, dosage_form)), staff_profiles(username, role)')
                .order('id', { ascending: false })
                .limit(250);

            if (!movRes.error && movRes.data) {
                stockMovements = movRes.data.map(sm => {
                    const med = sm.medication_batches?.medications;
                    const batchNo = sm.medication_batches?.batch_no || '';
                    const qtyAfter = Number(sm.balance_after || 0);
                    const qtyDelta = Number(sm.qty_delta || 0);
                    return {
                        id: Number(sm.id),
                        at: formatDisplayTimestamp(sm.created_at),
                        drugId: med?.drug_code || '',
                        batch: batchNo,
                        drugName: med ? `${med.generic_name} (${med.dosage_form})` : '',
                        type: sm.movement_type,
                        qtyBefore: sm.qty_before !== null && sm.qty_before !== undefined ? Number(sm.qty_before) : (qtyAfter - qtyDelta),
                        qtyDelta,
                        balanceAfter: qtyAfter,
                        byUser: sm.staff_profiles?.username || 'system',
                        byRole: sm.staff_profiles?.role || '',
                        remarks: sm.note || ''
                    };
                });

                disposalLog = movRes.data
                    .filter(sm => sm.movement_type === 'EXPIRED_DISPOSAL')
                    .map(d => ({
                        id: Number(d.id),
                        drugId: d.medication_batches?.medications?.drug_code || '',
                        batch: d.medication_batches?.batch_no || '',
                        name: d.medication_batches?.medications?.generic_name || '',
                        form: d.medication_batches?.medications?.dosage_form || '',
                        qtyDisposed: Math.abs(Number(d.qty_delta || 0)),
                        expiry: d.medication_batches?.expiry_date || '',
                        disposedAt: formatDisplayTimestamp(d.created_at)
                    }));
            }
        }

        const auditLogs = (auditRes.data || []).map(al => ({
            id: Number(al.id),
            at: formatDisplayTimestamp(al.created_at),
            actorUser: al.actor_username || al.actor_role,
            actorRole: al.actor_role,
            module: al.module || 'Operations',
            action: al.action,
            entityType: al.entity_type,
            entityId: al.entity_id,
            summary: al.summary || al.action,
            beforeData: al.before_data,
            afterData: al.after_data,
            remarks: al.remarks || '',
            signedBy: al.signed_by || al.actor_username || al.actor_role
        }));

        let passwordResetRequests = [];
        if (profile.role === 'Hospital Administrator') {
            const pwrRes = await client
                .from('password_reset_requests')
                .select('id, ticket_code, username, requested_role, contact_note, status, requested_at, resolved_by_username, resolved_at, resolution_remarks')
                .order('id', { ascending: false })
                .limit(100);
            if (!pwrRes.error && pwrRes.data) {
                passwordResetRequests = pwrRes.data.map(pr => ({
                    id: Number(pr.id),
                    ticketCode: pr.ticket_code,
                    username: pr.username,
                    requestedRole: pr.requested_role,
                    contactNote: pr.contact_note,
                    status: pr.status,
                    requestedAt: formatDisplayTimestamp(pr.requested_at),
                    resolvedBy: pr.resolved_by_username || null,
                    resolvedAt: pr.resolved_at ? formatDisplayTimestamp(pr.resolved_at) : null,
                    resolutionRemarks: pr.resolution_remarks || ''
                }));
            }
        }

        return {
            profile,
            doctors,
            doctorFees,
            illnessByContagious,
            rooms,
            patients,
            medications,
            ledgers,
            appointments,
            disposalLog,
            stockMovements,
            auditLogs,
            passwordResetRequests,
            hasHistoryOverride: Boolean(profile.has_history_override)
        };
    }

    async function callRpc(fnName, params = {}) {
        const client = await getClient();
        const { data, error } = await client.rpc(fnName, params);
        if (error) throw new Error(error.message || `RPC ${fnName} failed`);
        return data;
    }

    async function submitPasswordResetRequest({ username, requestedRole, contactNote = '' }) {
        const eph = await createEphemeralClient();
        const { data, error } = await eph.rpc('submit_password_reset_request', {
            p_username: username,
            p_requested_role: requestedRole,
            p_contact_note: contactNote
        });
        if (error) throw new Error(error.message || 'Unable to log password reset request');
        return data;
    }

    async function resolvePasswordReset({ requestId, decision, temporaryPassword = '', remarks = '' }) {
        const client = await getClient();
        const cfg = getConfig();
        const { data: sessionData, error: sessionErr } = await client.auth.getSession();
        const token = sessionData?.session?.access_token;
        if (sessionErr || !token) {
            throw new Error('Administrator session expired. Sign in again to resolve reset tickets.');
        }
        const endpoint = `${cfg.url.trim().replace(/\/+$/, '')}/functions/v1/admin-resolve-password-reset`;
        const res = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                apikey: cfg.publishableKey.trim(),
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                requestId,
                decision,
                temporaryPassword: temporaryPassword || undefined,
                remarks: remarks || undefined
            })
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(payload?.error || `Password reset resolution failed (${res.status})`);
        }
        return payload;
    }

    async function subscribeRealtime(onRefresh) {
        const cfg = getConfig();
        if (!isConfigured() || cfg.enableRealtime === false || typeof onRefresh !== 'function') return null;
        const client = await getClient();
        if (_realtimeChannel && typeof client.removeChannel === 'function') {
            try { await client.removeChannel(_realtimeChannel); } catch {}
        }
        const scheduleRefresh = () => {
            clearTimeout(_refreshTimer);
            _refreshTimer = setTimeout(() => { onRefresh(); }, 250);
        };
        _realtimeChannel = client
            .channel('unicare-live-ops')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'patients' }, scheduleRefresh)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'beds' }, scheduleRefresh)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'admissions' }, scheduleRefresh)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'bed_transfer_segments' }, scheduleRefresh)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'discharge_clearances' }, scheduleRefresh)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, scheduleRefresh)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'medication_batches' }, scheduleRefresh)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'billing_ledgers' }, scheduleRefresh)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'prescription_items' }, scheduleRefresh)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'stock_movements' }, scheduleRefresh)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'audit_logs' }, scheduleRefresh)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'password_reset_requests' }, scheduleRefresh)
            .subscribe();
        return _realtimeChannel;
    }

    globalObj.UnicareBackend = {
        isConfigured,
        normalizeStaffEmail,
        signIn,
        signOut,
        restoreSession,
        getCurrentProfile,
        loadOperationalState,
        subscribeRealtime,
        verifyAdminAndGrantHistoryOverride,
        revokeHistoryOverride,
        submitPasswordResetRequest,
        resolvePasswordReset,
        formatDisplayTimestamp,
        upsertPatient: (p) => callRpc('upsert_patient', {
            p_patient_id: p.patientId || null,
            p_full_name: p.fullName,
            p_dob: p.dob || null,
            p_sex: p.sex || 'Female',
            p_civil_status: p.civilStatus || 'Single',
            p_mobile: p.mobile || null,
            p_address: p.address || null,
            p_emergency_contact: p.emergencyContact || null,
            p_philhealth_pin: p.philhealthPin || null,
            p_discount_category: p.discountCategory || 'None',
            p_discount_id: p.discountIdNo || null,
            p_blood_type: p.bloodType || 'Unknown',
            p_allergies: p.allergies || 'None Known',
            p_remarks: p.remarks || ''
        }),
        togglePatientActiveStatus: (patientId, isActive, remarks = '') => callRpc('toggle_patient_active_status', {
            p_patient_id: patientId,
            p_is_active: isActive,
            p_remarks: remarks || null
        }),
        admitInpatient: (p) => callRpc('admit_inpatient', {
            p_patient_name: p.patientName,
            p_contagious_status: p.contagiousStatus,
            p_illness_category: p.illnessCategory,
            p_bed_id: p.bedId,
            p_doctor_name: p.doctorName,
            p_patient_id: p.patientId || null,
            p_chief_complaint: p.chiefComplaint || null,
            p_admission_icd10: p.admissionIcd10 || null,
            p_remarks: p.remarks || null
        }),
        clearBedHousekeeping: (bedId) => callRpc('clear_bed_housekeeping', {
            p_bed_id: bedId
        }),
        transferIpdBed: (p) => callRpc('transfer_ipd_bed', {
            p_billing_ledger_id: p.billingLedgerId,
            p_new_contagious_status: p.newContagiousStatus,
            p_new_illness_category: p.newIllnessCategory,
            p_new_bed_id: p.newBedId,
            p_new_doctor_name: p.newDoctorName,
            p_new_icd10: p.newIcd10 || null,
            p_prior_days: p.priorDays ?? 1,
            p_remarks: p.remarks || ''
        }),
        signClinicalClearance: (p) => callRpc('sign_clinical_clearance', {
            p_billing_ledger_id: p.billingLedgerId,
            p_final_icd10: p.finalIcd10,
            p_discharge_disposition: p.dischargeDisposition || 'Improved',
            p_prc_license: p.prcLicense,
            p_signoff_name: p.signoffName,
            p_remarks: p.remarks || ''
        }),
        signPharmacyClearance: (p) => callRpc('sign_pharmacy_clearance', {
            p_billing_ledger_id: p.billingLedgerId,
            p_signoff_name: p.signoffName,
            p_remarks: p.remarks || ''
        }),
        adminOverrideClearance: (p) => callRpc('admin_override_clearance', {
            p_billing_ledger_id: p.billingLedgerId,
            p_signoff_name: p.signoffName,
            p_remarks: p.remarks
        }),
        dispensePrescription: (p) => callRpc('dispense_prescription', {
            p_billing_ledger_id: p.billingLedgerId || null,
            p_walkin_name: p.walkinName || null,
            p_items: p.items,
            p_remarks: p.remarks || null
        }),
        upsertMedicationStock: (p) => callRpc('upsert_medication_stock', {
            p_drug_code: p.drugCode,
            p_batch_no: p.batchNo,
            p_generic_name: p.genericName,
            p_dosage_form: p.dosageForm,
            p_unit_price: p.unitPrice,
            p_stock_qty: p.stockQty,
            p_expiry_date: p.expiryDate,
            p_low_stock_limit: p.lowStockLimit ?? 15,
            p_source: p.source || 'ADD_STOCK',
            p_is_vat_exempt_create: typeof p.isVatExemptCreate === 'boolean' ? p.isVatExemptCreate : null,
            p_fda_cpr: p.fdaCpr || null,
            p_remarks: p.remarks || null
        }),
        importPharmacyCsvBatch: (rows, fileName = 'inventory.csv') => callRpc('import_pharmacy_csv_batch', {
            p_rows: rows,
            p_file_name: fileName
        }),
        disposeExpiredBatch: (drugCode, batchNo = null, batchId = null) => callRpc('dispose_expired_batch', {
            p_drug_code: drugCode,
            p_batch_no: batchNo,
            p_batch_id: batchId
        }),
        bookAppointment: (p) => callRpc('book_outpatient_appointment', {
            p_patient_name: p.patientName,
            p_doctor_name: p.doctorName,
            p_time_slot: p.timeSlot,
            p_appointment_date: p.appointmentDate || null,
            p_patient_id: p.patientId || null,
            p_priority: p.priority || 'Routine',
            p_chief_complaint: p.chiefComplaint || null,
            p_vitals_bp: p.vitalsBp || null,
            p_vitals_temp: p.vitalsTemp || null
        }),
        rescheduleOpdAppointment: (p) => callRpc('reschedule_opd_appointment', {
            p_billing_ledger_id: p.billingLedgerId,
            p_new_doctor_name: p.newDoctorName,
            p_new_date: p.newDate,
            p_new_slot: p.newSlot,
            p_reason: p.reason
        }),
        cancelOpdAppointment: (p) => callRpc('cancel_opd_appointment', {
            p_billing_ledger_id: p.billingLedgerId,
            p_reason_code: p.reasonCode,
            p_reason: p.reason
        }),
        updateInpatientStayDays: (billingLedgerId, stayDays, expectedVersion = null) => callRpc('update_inpatient_stay_days', {
            p_billing_ledger_id: billingLedgerId,
            p_stay_days: stayDays,
            p_expected_version: expectedVersion
        }),
        settleBillingLedger: (p) => callRpc('settle_billing_ledger', {
            p_billing_ledger_id: p.billingLedgerId,
            p_payment_type: p.paymentType,
            p_discount: p.discount ?? 0,
            p_surcharge: p.surcharge ?? 0,
            p_expected_version: p.expectedVersion ?? null,
            p_discount_type: p.discountType || 'None',
            p_phic_case_code: p.phicCaseCode || 'NONE',
            p_phic_amount: p.phicAmount ?? 0,
            p_hmo_amount: p.hmoAmount ?? 0,
            p_remarks: p.remarks || '',
            p_pn_comaker: p.pnComaker || null,
            p_pn_guarantor_id: p.pnGuarantorId || null,
            p_pn_contact: p.pnContact || null,
            p_pn_security: p.pnSecurity || null,
            p_pn_due_date: p.pnDueDate || null
        }),
        settlePromissoryNote: (billingLedgerId, expectedVersion = null) => callRpc('settle_promissory_note', {
            p_billing_ledger_id: billingLedgerId,
            p_expected_version: expectedVersion
        })
    };
})(window);
