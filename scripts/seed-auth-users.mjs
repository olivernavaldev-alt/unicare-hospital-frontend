/**
 * Provision the 5 UNICARE v3 Supabase Auth staff accounts and link public.staff_profiles.
 *
 * Reads configuration from environment variables or a gitignored `.env` file.
 * NEVER commit `.env` or put `sb_secret_` / `service_role` keys into any tracked file.
 *
 * Usage:
 *   node scripts/seed-auth-users.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function loadLocalEnv() {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const candidates = [
        path.resolve(__dirname, '..', '.env'),
        path.resolve(__dirname, '..', '..', '..', '1 COMP 018 - DATABASE ADMINISTRATION', 'DBA BACKEND', '.env')
    ];
    for (const envPath of candidates) {
        if (!fs.existsSync(envPath)) continue;
        const raw = fs.readFileSync(envPath, 'utf8');
        for (const line of raw.split(/\r?\n/)) {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith('#')) continue;
            const eqIdx = trimmed.indexOf('=');
            if (eqIdx <= 0) continue;
            const key = trimmed.slice(0, eqIdx).trim();
            let val = trimmed.slice(eqIdx + 1).trim();
            if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
                val = val.slice(1, -1);
            }
            if (!(key in process.env) || !process.env[key]) {
                process.env[key] = val;
            }
        }
        break;
    }
}

loadLocalEnv();

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SECRET_KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const DOMAIN = process.env.STAFF_EMAIL_DOMAIN || 'unicare.recto.local';

if (!SUPABASE_URL || !SECRET_KEY) {
    console.error('Error: Set SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) in your environment first.');
    process.exit(1);
}

const DEMO_USERS = [
    {
        username: 'admin.recto',
        email: `admin.recto@${DOMAIN}`,
        full_name: 'Recto Hospital Administrator',
        role: 'Hospital Administrator',
        password: process.env.DEMO_ADMIN_PASSWORD || process.env.UNICARE_ADMIN_PASSWORD || 'UnicareAdmin2026!'
    },
    {
        username: 'frontdesk.01',
        email: `frontdesk.01@${DOMAIN}`,
        full_name: 'Front Desk & Admissions Officer',
        role: 'Front Desk & Admissions Staff',
        password: process.env.DEMO_FRONTDESK_PASSWORD || process.env.UNICARE_FRONTDESK_PASSWORD || 'UnicareFront2026!'
    },
    {
        username: 'dr.santos',
        email: `dr.santos@${DOMAIN}`,
        full_name: 'Dr. Emily Santos',
        role: 'Attending Physician / Clinical',
        doctor_full_name: 'Dr. Emily Santos',
        prc_license: 'PRC-0118422',
        password: process.env.DEMO_PHYSICIAN_PASSWORD || process.env.UNICARE_PHYSICIAN_PASSWORD || 'UnicareDoctor2026!'
    },
    {
        username: 'pharmacist.01',
        email: `pharmacist.01@${DOMAIN}`,
        full_name: 'Central Pharmacy Dispenser',
        role: 'Hospital Pharmacist',
        password: process.env.DEMO_PHARMACIST_PASSWORD || process.env.UNICARE_PHARMACIST_PASSWORD || 'UnicarePharm2026!'
    },
    {
        username: 'billing.01',
        email: `billing.01@${DOMAIN}`,
        full_name: 'Billing & Discharge Cashier',
        role: 'Billing & Discharge Officer',
        password: process.env.DEMO_BILLING_PASSWORD || process.env.UNICARE_BILLING_PASSWORD || 'UnicareBill2026!'
    }
];

function authHeaders(extra = {}) {
    return {
        apikey: SECRET_KEY,
        Authorization: `Bearer ${SECRET_KEY}`,
        'Content-Type': 'application/json',
        ...extra
    };
}

async function listExistingUsers() {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users?page=1&per_page=200`, {
        headers: authHeaders()
    });
    if (!res.ok) {
        throw new Error(`Failed listing auth users (${res.status}): ${await res.text()}`);
    }
    const body = await res.json();
    return body.users || [];
}

async function fetchDoctorIdByName(fullName) {
    if (!fullName) return null;
    const url = `${SUPABASE_URL}/rest/v1/doctors?select=id&full_name=eq.${encodeURIComponent(fullName)}&limit=1`;
    const res = await fetch(url, { method: 'GET', headers: authHeaders() });
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) && rows[0]?.id ? Number(rows[0].id) : null;
}

async function ensureAuthUser(user, existingUsers) {
    const existing = existingUsers.find(u => (u.email || '').toLowerCase() === user.email.toLowerCase());
    if (existing) {
        const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${existing.id}`, {
            method: 'PUT',
            headers: authHeaders(),
            body: JSON.stringify({
                password: user.password,
                email_confirm: true,
                app_metadata: { staff_role: user.role, username: user.username }
            })
        });
        if (!res.ok) {
            throw new Error(`Failed updating auth user ${user.email} (${res.status}): ${await res.text()}`);
        }
        return existing.id;
    }

    const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
            email: user.email,
            password: user.password,
            email_confirm: true,
            app_metadata: { staff_role: user.role, username: user.username }
        })
    });
    if (!res.ok) {
        throw new Error(`Failed creating auth user ${user.email} (${res.status}): ${await res.text()}`);
    }
    const created = await res.json();
    return created.id;
}

async function upsertStaffProfile(user, userId, doctorId) {
    const row = {
        id: userId,
        username: user.username,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
        is_active: true
    };
    if (doctorId) row.doctor_id = doctorId;
    if (user.prc_license) row.prc_license = user.prc_license;

    const res = await fetch(`${SUPABASE_URL}/rest/v1/staff_profiles?on_conflict=id`, {
        method: 'POST',
        headers: authHeaders({ Prefer: 'resolution=merge-duplicates,return=representation' }),
        body: JSON.stringify(row)
    });
    if (!res.ok) {
        throw new Error(`Failed upserting staff_profile for ${user.username} (${res.status}): ${await res.text()}`);
    }
}

async function main() {
    const existingUsers = await listExistingUsers();
    const summary = [];

    for (const user of DEMO_USERS) {
        const userId = await ensureAuthUser(user, existingUsers);
        const doctorId = user.doctor_full_name ? await fetchDoctorIdByName(user.doctor_full_name) : null;
        await upsertStaffProfile(user, userId, doctorId);
        summary.push({
            username: user.username,
            email: user.email,
            role: user.role,
            doctorId: doctorId || '—',
            id: userId
        });
    }

    console.log('Provisioned 5 UNICARE v3 demo staff accounts successfully:');
    console.table(summary);
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
