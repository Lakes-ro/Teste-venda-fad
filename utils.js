// ============================================================
// utils.js — Funções Auxiliares Globais
// ============================================================

const Utils = (() => {

  // ── Formatação ────────────────────────────────────────────

  function formatCurrency(value) {
    const num = parseFloat(value) || 0;
    return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function formatDate(isoString) {
    if (!isoString) return '—';
    return new Date(isoString).toLocaleDateString('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }

  function formatPhone(phone) {
    if (!phone) return '—';
    const clean = phone.replace(/\D/g, '');
    if (clean.length === 11) {
      return `(${clean.slice(0,2)}) ${clean.slice(2,7)}-${clean.slice(7)}`;
    }
    if (clean.length === 10) {
      return `(${clean.slice(0,2)}) ${clean.slice(2,6)}-${clean.slice(6)}`;
    }
    return phone;
  }

  function buildWhatsAppLink(phone, name = '', productName = '') {
    const clean = (phone || '').replace(/\D/g, '');
    const intl  = clean.startsWith('55') ? clean : `55${clean}`;
    const msg   = encodeURIComponent(
      `Olá ${name}! Tudo certo com seu pedido de *${productName}*? ✨`
    );
    return `https://wa.me/${intl}?text=${msg}`;
  }

  // ── Validação ─────────────────────────────────────────────

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '');
  }

  function isValidPhone(phone) {
    return (phone || '').replace(/\D/g, '').length >= 10;
  }

  function isValidPrice(value) {
    return !isNaN(parseFloat(value)) && parseFloat(value) >= 0;
  }

  function isValidUrl(url) {
    try { new URL(url); return true; } catch { return false; }
  }

  // ── Sabbath Mode (delegado ao StoreStatus) ─────────────────
  // Mantidos aqui como aliases para compatibilidade

  function getBrasiliaTime()     { return StoreStatus.getBrasiliaTime(); }
  function isSabbathNight()      { return StoreStatus.isSabbathNight(); }
  function isShabbat()           { return StoreStatus.isShabbat(); }
  function isOperationBlocked()  { return StoreStatus.isOperationBlocked(); }
  function getSabbathMessage()   { return StoreStatus.getSabbathMessage(); }

  // ── Ghost Items ───────────────────────────────────────────

  function isGhostActive(product) {
    if (!product) return false;
    if (product.stock > 0) return false;
    if (!product.ghost_until) return false;
    return new Date(product.ghost_until) > new Date();
  }

  function getGhostUntil() {
    const d = new Date();
    d.setHours(d.getHours() + APP_CONFIG.ghost.durationHours);
    return d.toISOString();
  }

  // ── Toast ─────────────────────────────────────────────────

  function showToast(message, type = 'info', duration = 3500) {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;
    toast.innerHTML = `<span>${message}</span>`;
    container.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add('toast--visible'));

    setTimeout(() => {
      toast.classList.remove('toast--visible');
      setTimeout(() => toast.remove(), 400);
    }, duration);
  }

  // ── Loading / Empty / Error states ───────────────────────

  function showLoading(containerId, message = 'Carregando...') {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = `
      <div class="loading-state">
        <div class="loading-spinner"></div>
        <p>${message}</p>
      </div>`;
  }

  function showEmpty(containerId, message = 'Nenhum item encontrado.', icon = '📭') {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = `
      <div class="empty-state">
        <span class="empty-state__icon">${icon}</span>
        <p>${message}</p>
      </div>`;
  }

  function showError(containerId, message = 'Erro ao carregar dados.') {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = `
      <div class="error-state">
        <span class="error-state__icon">⚠️</span>
        <p>${message}</p>
      </div>`;
  }

  // ── Botão Loading ─────────────────────────────────────────

  function setButtonLoading(btn, loading = true) {
    if (!btn) return;
    if (loading) {
      btn.dataset.originalText = btn.textContent;
      btn.textContent          = 'Aguarde...';
      btn.disabled             = true;
    } else {
      btn.textContent = btn.dataset.originalText || 'Confirmar';
      btn.disabled    = false;
    }
  }

  // ── Sanitização ───────────────────────────────────────────

  function sanitizeText(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ── Modal ─────────────────────────────────────────────────

  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.add('modal--open');
    document.body.classList.add('body--modal-open');
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.remove('modal--open');
    document.body.classList.remove('body--modal-open');
  }

  function closeAllModals() {
    document.querySelectorAll('.modal--open').forEach(m => {
      m.classList.remove('modal--open');
    });
    document.body.classList.remove('body--modal-open');
  }

  // ── Ordenação ─────────────────────────────────────────────

  function sortBy(arr, key, dir = 'asc') {
    return [...arr].sort((a, b) => {
      if (a[key] < b[key]) return dir === 'asc' ? -1 : 1;
      if (a[key] > b[key]) return dir === 'asc' ? 1 : -1;
      return 0;
    });
  }

  // ── Debounce ──────────────────────────────────────────────

  function debounce(fn, delay = 300) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }

  // ── Throttle ──────────────────────────────────────────────

  function throttle(fn, limit = 300) {
    let lastCall = 0;
    return (...args) => {
      const now = Date.now();
      if (now - lastCall >= limit) {
        lastCall = now;
        fn(...args);
      }
    };
  }

  // ── Copiar para clipboard ─────────────────────────────────

  async function copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast('✅ Copiado!', 'success', 1500);
      return true;
    } catch {
      showToast('❌ Falha ao copiar.', 'error');
      return false;
    }
  }

  // ── Gerar ID único (frontend) ─────────────────────────────

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  return {
    formatCurrency,
    formatDate,
    formatPhone,
    buildWhatsAppLink,
    isValidEmail,
    isValidPhone,
    isValidPrice,
    isValidUrl,
    getBrasiliaTime,
    isSabbathNight,
    isShabbat,
    isOperationBlocked,
    getSabbathMessage,
    isGhostActive,
    getGhostUntil,
    showToast,
    showLoading,
    showEmpty,
    showError,
    setButtonLoading,
    sanitizeText,
    openModal,
    closeModal,
    closeAllModals,
    sortBy,
    debounce,
    throttle,
    copyToClipboard,
    generateId,
  };
})();

if (typeof window !== 'undefined') window.Utils = Utils;