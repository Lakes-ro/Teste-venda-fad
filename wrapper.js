// ============================================================
// wrapper.js — Inicialização do Supabase Client
// ============================================================

const SupabaseWrapper = (() => {
  let _client = null;

  function init() {
    if (!window.APP_CONFIG?.supabase?.url || !window.APP_CONFIG?.supabase?.anonKey) {
      console.error('❌ Supabase: APP_CONFIG não encontrado. Verifique config.js');
      return null;
    }
    if (_client) return _client;
    try {
      _client = supabase.createClient(
        APP_CONFIG.supabase.url,
        APP_CONFIG.supabase.anonKey
      );
      console.log('✅ Supabase conectado.');
      return _client;
    } catch (err) {
      console.error('❌ Falha ao inicializar Supabase:', err.message);
      return null;
    }
  }

  function getClient() {
    if (!_client) return init();
    return _client;
  }

  return { init, getClient };
})();

if (typeof window !== 'undefined') window.SupabaseWrapper = SupabaseWrapper;