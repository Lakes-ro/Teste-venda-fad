// ============================================================
// store-status.js — Sabbath Mode, status da loja, bloqueios
// ============================================================

const StoreStatus = (() => {

  // ── Tempo de Brasília ─────────────────────────────────────

  function getBrasiliaTime() {
    return new Date(new Date().toLocaleString('en-US', {
      timeZone: APP_CONFIG.app.timezone,
    }));
  }

  // ── Regra 1: Bloqueio noturno 00:00–06:00 ────────────────

  function isSabbathNight() {
    const h = getBrasiliaTime().getHours();
    return h >= APP_CONFIG.sabbath.nightStart && h < APP_CONFIG.sabbath.nightEnd;
  }

  // ── Regra 2: Shabbat Sexta 18:00 → Sábado 18:00 ──────────

  function isShabbat() {
    const dt  = getBrasiliaTime();
    const day = dt.getDay(); // 0=Dom, 5=Sex, 6=Sab
    const h   = dt.getHours();
    const fridayBlock   = day === 5 && h >= APP_CONFIG.sabbath.fridayBlockHour;
    const saturdayBlock = day === 6 && h < APP_CONFIG.sabbath.saturdayReleaseHour;
    return fridayBlock || saturdayBlock;
  }

  // ── Bloqueado? ────────────────────────────────────────────

  function isOperationBlocked() {
    return isSabbathNight() || isShabbat();
  }

  // ── Mensagem de bloqueio ──────────────────────────────────

  function getSabbathMessage() {
    if (isSabbathNight()) {
      return '🌙 Sistema em repouso (00:00–06:00). Operações retornam após 06:00.';
    }
    if (isShabbat()) {
      return '🕎 Shabbat Shalom! Sistema retorna sábado após 18:00.';
    }
    return null;
  }

  // ── Aplicar bloqueio visual na UI ────────────────────────

  function applyToUI() {
    const msg    = getSabbathMessage();
    const banner = document.getElementById('sabbath-banner');

    if (banner) {
      banner.textContent   = msg || '';
      banner.style.display = msg ? 'flex' : 'none';
    }

    if (msg) {
      // Desabilitar botões de carrinho e checkout
      document.querySelectorAll('.add-to-cart-btn').forEach(btn => {
        btn.disabled = true;
        btn.title    = msg;
      });
      const checkoutBtn = document.getElementById('checkout-btn');
      if (checkoutBtn) {
        checkoutBtn.disabled = true;
        checkoutBtn.title    = msg;
      }
      console.warn('🕎 Sabbath Mode ATIVO:', msg);
    }
  }

  // ── Verificar periodicamente (a cada 60s) ─────────────────

  function startWatcher() {
    applyToUI();
    setInterval(applyToUI, 60 * 1000);
  }

  // ── Próximo horário de abertura ───────────────────────────

  function getNextOpenTime() {
    const dt  = getBrasiliaTime();
    const day = dt.getDay();
    const h   = dt.getHours();

    if (isSabbathNight()) {
      const next = new Date(dt);
      next.setHours(APP_CONFIG.sabbath.nightEnd, 0, 0, 0);
      return next.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    }

    if (isShabbat()) {
      const next = new Date(dt);
      if (day === 5) {
        next.setDate(next.getDate() + 1);
      }
      next.setHours(APP_CONFIG.sabbath.saturdayReleaseHour, 0, 0, 0);
      return next.toLocaleString('pt-BR', {
        weekday: 'short', hour: '2-digit', minute: '2-digit',
      });
    }

    return null;
  }

  return {
    getBrasiliaTime,
    isSabbathNight,
    isShabbat,
    isOperationBlocked,
    getSabbathMessage,
    applyToUI,
    startWatcher,
    getNextOpenTime,
  };
})();

if (typeof window !== 'undefined') window.StoreStatus = StoreStatus;