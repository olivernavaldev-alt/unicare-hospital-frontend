import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

function generateStrongTempPassword(length = 14): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*';
  const all = upper + lower + digits + symbols;

  const bytes = new Uint32Array(Math.max(12, length));
  crypto.getRandomValues(bytes);

  const chars = [
    upper[bytes[0] % upper.length],
    lower[bytes[1] % lower.length],
    digits[bytes[2] % digits.length],
    symbols[bytes[3] % symbols.length],
  ];
  for (let i = 4; i < bytes.length; i++) {
    chars.push(all[bytes[i] % all.length]);
  }
  const shuffleBytes = new Uint32Array(chars.length);
  crypto.getRandomValues(shuffleBytes);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = shuffleBytes[i] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? req.headers.get('apikey') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: 'Server configuration incomplete for Auth administration.' }, 500);
    }

    const authHeader = req.headers.get('Authorization') || '';
    if (!authHeader.startsWith('Bearer ')) {
      return jsonResponse({ error: 'Missing staff authorization bearer token.' }, 401);
    }
    const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!jwt) {
      return jsonResponse({ error: 'Empty staff authorization bearer token.' }, 401);
    }

    const userClient = createClient(supabaseUrl, anonKey || serviceRoleKey, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userErr } = await userClient.auth.getUser(jwt);
    if (userErr || !userData?.user) {
      return jsonResponse({ error: userErr?.message || 'Invalid or expired staff session.' }, 401);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: callerProfile, error: profErr } = await adminClient
      .from('staff_profiles')
      .select('id, username, role, is_active')
      .eq('id', userData.user.id)
      .maybeSingle();

    if (profErr || !callerProfile || !callerProfile.is_active || callerProfile.role !== 'Hospital Administrator') {
      return jsonResponse({
        error: 'Access Denied: Only an active Hospital Administrator can resolve password recovery requests.',
      }, 403);
    }

    const payload = await req.json().catch(() => null);
    const requestId = Number(payload?.requestId);
    const decision = String(payload?.decision || '').trim();
    const customPassword = typeof payload?.temporaryPassword === 'string' ? payload.temporaryPassword.trim() : '';
    const customRemarks = typeof payload?.remarks === 'string' ? payload.remarks.trim() : '';

    if (!Number.isInteger(requestId) || requestId <= 0) {
      return jsonResponse({ error: 'Invalid password reset requestId.' }, 400);
    }
    if (decision !== 'Completed' && decision !== 'Rejected') {
      return jsonResponse({ error: 'Decision must be Completed or Rejected.' }, 400);
    }
    if (customPassword && customPassword.length < 8) {
      return jsonResponse({ error: 'Temporary password must be at least 8 characters.' }, 400);
    }

    const { data: ticket, error: ticketErr } = await adminClient
      .from('password_reset_requests')
      .select('id, ticket_code, username, requested_role, contact_note, status')
      .eq('id', requestId)
      .maybeSingle();

    if (ticketErr || !ticket) {
      return jsonResponse({ error: `Password reset request (${requestId}) not found.` }, 404);
    }
    if (ticket.status !== 'Pending') {
      return jsonResponse({ error: `Ticket ${ticket.ticket_code} is already ${ticket.status}.` }, 409);
    }

    const nowIso = new Date().toISOString();
    let temporaryPassword: string | null = null;
    let resolutionRemarks = customRemarks;

    if (decision === 'Completed') {
      const { data: targetStaff, error: targetErr } = await adminClient
        .from('staff_profiles')
        .select('id, username, role, is_active')
        .eq('username', String(ticket.username || '').trim().toLowerCase())
        .maybeSingle();

      if (targetErr || !targetStaff) {
        return jsonResponse({ error: `No staff account found for username "${ticket.username}".` }, 404);
      }
      if (!targetStaff.is_active) {
        return jsonResponse({ error: `Staff account "${targetStaff.username}" is deactivated.` }, 400);
      }

      temporaryPassword = customPassword || generateStrongTempPassword(14);

      const { error: authUpdateErr } = await adminClient.auth.admin.updateUserById(targetStaff.id, {
        password: temporaryPassword,
        email_confirm: true,
      });

      if (authUpdateErr) {
        return jsonResponse({ error: `Failed updating Auth password: ${authUpdateErr.message}` }, 500);
      }

      if (!resolutionRemarks) {
        resolutionRemarks = 'Employee identity verified; real Supabase Auth temporary password issued (delivered directly to Administrator UI, not stored in logs).';
      }
    } else if (!resolutionRemarks) {
      resolutionRemarks = 'Request rejected by Administrator.';
    }

    const { data: updatedRow, error: updErr } = await adminClient
      .from('password_reset_requests')
      .update({
        status: decision,
        resolved_by: callerProfile.id,
        resolved_by_username: callerProfile.username,
        resolved_at: nowIso,
        resolution_remarks: resolutionRemarks,
      })
      .eq('id', ticket.id)
      .eq('status', 'Pending')
      .select('id')
      .maybeSingle();

    if (updErr) {
      return jsonResponse({ error: `Failed updating ticket status: ${updErr.message}` }, 500);
    }
    if (!updatedRow) {
      return jsonResponse({ error: `Ticket ${ticket.ticket_code} was already resolved concurrently.` }, 409);
    }

    await adminClient.from('audit_logs').insert({
      actor_staff_id: callerProfile.id,
      actor_username: callerProfile.username,
      actor_role: callerProfile.role,
      module: 'Security',
      action: decision === 'Completed' ? 'RESOLVE_PASSWORD_RESET' : 'REJECT_PASSWORD_RESET',
      entity_type: 'password_reset_request',
      entity_id: ticket.ticket_code,
      summary: `${decision === 'Completed' ? 'Approved' : 'Rejected'} password reset ${ticket.ticket_code} for ${ticket.username}.`,
      remarks: resolutionRemarks,
      signed_by: `${callerProfile.username} (${callerProfile.role})`,
      details: {
        ticket_code: ticket.ticket_code,
        username: ticket.username,
        decision,
      },
    });

    return jsonResponse({
      ok: true,
      id: ticket.id,
      ticketCode: ticket.ticket_code,
      username: ticket.username,
      status: decision,
      temporaryPassword,
      resolutionRemarks,
      resolvedBy: callerProfile.username,
      resolvedAt: nowIso,
    }, 200);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unexpected server error';
    return jsonResponse({ error: msg }, 500);
  }
});
