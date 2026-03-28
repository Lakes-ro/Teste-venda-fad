// ============================================================
// storage.js — Gestão de Armazenamento Local (sessionStorage + localStorage)
// ============================================================

const Storage = (() => {

  const KEYS = {
    CART:         'mkt_cart',
    USER_PREFS:   'mkt_prefs',
    LAST_SEARCH:  'mkt_last_search',
    DRAFT_ORDER:  'mkt_draft_order',
    VIEWED_ADS:   'mkt_viewed_ads',
  };

  // ── Sessão (sessionStorage — limpa ao fechar aba) ─────────

  function sessionGet(key) {
    try {
      const raw = sessionStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  function sessionSet(key, value) {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.warn('sessionStorage indisponível:', err.message);
      return false;
    }
  }

  function sessionRemove(key) {
    try { sessionStorage.removeItem(key); return true; }
    catch { return false; }
  }

  // ── Local (localStorage — persiste entre sessões) ─────────

  function localGet(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  function localSet(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.warn('localStorage indisponível:', err.message);
      return false;
    }
  }

  function localRemove(key) {
    try { localStorage.removeItem(key); return true; }
    catch { return false; }
  }

  // ── Carrinho (sessionStorage) ─────────────────────────────

  function getCart()           { return sessionGet(KEYS.CART) || []; }
  function saveCart(items)     { return sessionSet(KEYS.CART, items); }
  function clearCart()         { return sessionRemove(KEYS.CART); }

  // ── Preferências do usuário (localStorage) ────────────────

  function getPrefs()          { return localGet(KEYS.USER_PREFS) || {}; }
  function savePrefs(prefs)    { return localSet(KEYS.USER_PREFS, prefs); }
  function updatePref(key, value) {
    const prefs = getPrefs();
    prefs[key]  = value;
    return savePrefs(prefs);
  }

  // ── Última busca ──────────────────────────────────────────

  function getLastSearch()     { return sessionGet(KEYS.LAST_SEARCH) || ''; }
  function saveLastSearch(q)   { return sessionSet(KEYS.LAST_SEARCH, q); }

  // ── Rascunho de pedido (para recuperação após erro) ───────

  function getDraftOrder()         { return sessionGet(KEYS.DRAFT_ORDER); }
  function saveDraftOrder(data)    { return sessionSet(KEYS.DRAFT_ORDER, data); }
  function clearDraftOrder()       { return sessionRemove(KEYS.DRAFT_ORDER); }

  // ── Anúncios já visualizados (evitar spam de modal) ──────

  function getViewedAds()       { return localGet(KEYS.VIEWED_ADS) || []; }
  function markAdViewed(adId) {
    const viewed = getViewedAds();
    if (!viewed.includes(adId)) {
      viewed.push(adId);
      localSet(KEYS.VIEWED_ADS, viewed.slice(-50)); // manter últimos 50
    }
  }
  function hasViewedAd(adId)   { return getViewedAds().includes(adId); }

  // ── Limpar tudo ───────────────────────────────────────────

  function clearAll() {
    Object.values(KEYS).forEach(key => {
      try { sessionStorage.removeItem(key); } catch {}
      try { localStorage.removeItem(key); } catch {}
    });
    console.log('🧹 Storage limpo.');
  }

  return {
    KEYS,
    sessionGet, sessionSet, sessionRemove,
    localGet,   localSet,   localRemove,
    getCart,    saveCart,   clearCart,
    getPrefs,   savePrefs,  updatePref,
    getLastSearch, saveLastSearch,
    getDraftOrder, saveDraftOrder, clearDraftOrder,
    getViewedAds, markAdViewed, hasViewedAd,
    clearAll,
  };
})();

if (typeof window !== 'undefined') window.Storage = Storage;