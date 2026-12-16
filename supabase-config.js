/**
 * UNICARE Supabase Client Configuration — REDESIGN-V3 LIVE BACKEND (WEBSITES-REDESIGN)
 * Points to the live Supabase PostgreSQL project (cyguagncuscojsiktada) with
 * forceLocalPreview: false and strict per-account Supabase Auth enforcement.
 * Only place your PUBLIC Supabase Project URL and Publishable Key here.
 * NEVER put your sb_secret_ or service_role key in client-side files.
 */
window.UNICARE_SUPABASE_CONFIG = {
    url: 'https://cyguagncuscojsiktada.supabase.co',
    publishableKey: 'sb_publishable_4aVfQvRHl2z_29ccgFxZKQ_DPhDoT6D',
    staffEmailDomain: 'unicare.recto.local',
    enableRealtime: true,
    // true  = Local Preview: offline mock state.
    // false = Live Supabase PostgreSQL backend with strict staff authentication.
    forceLocalPreview: false
};
