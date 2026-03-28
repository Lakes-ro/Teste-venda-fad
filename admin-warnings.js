// ============================================================
// admin-warnings.js — Avisos, Alertas e Notificações do Admin
// ============================================================

const AdminWarnings = (() => {
  const sb = () => SupabaseWrapper.getClient();

  // ── Verificar alertas ao iniciar ──────────────────────────

  async function checkAll() {
    if (!Auth.isSupreme() && !Auth.isSeller()) return;

    const warnings = [];

    // 1. Produtos com estoque zero
    warnings.push(...await checkZeroStock());

    // 2. Pedidos pendentes há mais de 24h
    warnings.push(...await checkStalePendingOrders());

    // 3. Sabbath Mode ativo
    const sabbathMsg = StoreStatus.getSabbathMessage();
    if (sabbathMsg) {
      warnings.push({ type: 'sabbath', level: 'info', message: sabbathMsg });
    }

    if (warnings.length > 0) {
      renderWarningBanner(warnings);
    }

    return warnings;
  }

  // ── Estoque zerado ────────────────────────────────────────

  async function checkZeroStock() {
    try {
      const uid   = Auth.getCurrentUser()?.id;
      let   query = sb().from('products').select('id, name, stock').eq('stock', 0);
      if (Auth.isSeller()) query = query.eq('owner_id', uid);

      const { data } = await query;
      if (!data?.length) return [];

      return [{
        type:    'stock',
        level:   'warning',
        message: `⚠️ ${data.length} produto(s) com estoque zerado: ${data.slice(0,3).map(p=>p.name).join(', ')}${data.length>3?'...':''}`,
        action:  { label: 'Ver Estoque', tab: Auth.isSupreme() ? 'products' : 'stock' },
      }];
    } catch { return []; }
  }

  // ── Pedidos pendentes antigos ─────────────────────────────

  async function checkStalePendingOrders() {
    try {
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data }  = await sb()
        .from('orders')
        .select('id')
        .eq('status', 'pending')
        .lt('created_at', oneDayAgo);

      if (!data?.length) return [];

      return [{
        type:    'orders',
        level:   'warning',
        message: `📋 ${data.length} pedido(s) pendente(s) há mais de 24h sem atualização.`,
        action:  { label: 'Ver Pedidos', tab: 'orders' },
      }];
    } catch { return []; }
  }

  // ── Renderizar banner de avisos ───────────────────────────

  function renderWarningBanner(warnings) {
    const existing = document.getElementById('admin-warnings-banner');
    if (existing) existing.remove();

    if (!warnings.length) return;

    const banner = document.createElement('div');
    banner.id    = 'admin-warnings-banner';
    banner.className = 'admin-warnings-banner';

    banner.innerHTML = `
      <div class="admin-warnings-banner__header">
        <span>⚠️ ${warnings.length} aviso(s)</span>
        <button class="admin-warnings-banner__close" onclick="this.closest('#admin-warnings-banner').remove()">✕</button>
      </div>
      <ul class="admin-warnings-banner__list">
        ${warnings.map(w => `
          <li class="admin-warnings-banner__item admin-warnings-banner__item--${w.level}">
            ${w.message}
            ${w.action
              ? `<button class="btn btn--sm btn--secondary"
                         onclick="Navigation.goTo('${w.action.tab}');this.closest('#admin-warnings-banner').remove()">
                   ${w.action.label}
                 </button>`
              : ''}
          </li>
        `).join('')}
      </ul>`;

    // Inserir após o sabbath-banner
    const ref = document.getElementById('sabbath-banner');
    if (ref?.parentNode) {
      ref.parentNode.insertBefore(banner, ref.nextSibling);
    } else {
      document.getElementById('main-content')?.prepend(banner);
    }
  }

  // ── Limpar todos os avisos ────────────────────────────────

  function clearAll() {
    const banner = document.getElementById('admin-warnings-banner');
    if (banner) banner.remove();
  }

  // ── Toast de aviso rápido ─────────────────────────────────

  function warn(message, duration = 5000) {
    Utils.showToast(message, 'warning', duration);
  }

  function info(message, duration = 4000) {
    Utils.showToast(message, 'info', duration);
  }

  return {
    checkAll,
    checkZeroStock,
    checkStalePendingOrders,
    renderWarningBanner,
    clearAll,
    warn,
    info,
  };
})();

if (typeof window !== 'undefined') window.AdminWarnings = AdminWarnings;