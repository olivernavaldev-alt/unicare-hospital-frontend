/**
 * UNICARE Supabase Client Configuration
 * Only place your PUBLIC Supabase Project URL and Publishable Key here.
 * NEVER put your sb_secret_ or service_role key in client-side files.
 * Leave url/publishableKey empty to run in offline Local Preview mode.
 */
window.UNICARE_SUPABASE_CONFIG = {
    url: 'https://hgypbldowxhlnysfdzho.supabase.co',
    publishableKey: 'sb_publishable_lMxn7X_mzHxEcOlYfcg-uA_DoEOmHOP',
    staffEmailDomain: 'unicare.recto.local',
    enableRealtime: true,
    // true  = Local Preview: the page runs on the built-in demo hospital records (no database).
    // false = connect to the live Supabase database above.
    forceLocalPreview: true
};
