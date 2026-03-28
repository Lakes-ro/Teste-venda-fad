// ============================================================
// admin.js — Painel Admin Supremo: vendedores, auditoria, BI global
// ============================================================

const Admin = (() => {
  const sb = () => SupabaseWrapper.getClient();

  // ── Carregar lista de vendedores ──────────────────────────

  async function loadSellers() {
    const container = document.getElementById('sellers-list');
    if (!container) return;

    container.innerHTML = `<div class="loading-state"><div class="loading-spinner"></div><p>Carregando vendedores...</p></div>`;

    try {
      const { data: sellers, error } = await sb()
        .from('profiles')
        .select('*')
        .eq('role', APP_CONFIG.roles.SELLER)
        .order('created_at', { ascending: false });

      if (error) throw error;

      if (!sellers?.length) {
        container.innerHTML = `
          <div class="empty-state">
            <span class="empty-state__icon">👥</span>
            <p>Nenhum vendedor cadastrado ainda.</p>
          </div>`;
        return;
      }

      container.innerHTML = sellers.map(s => renderSellerCard(s)).join('');
    } catch (err) {
      console.error('❌ Admin.loadSellers:', err.message);
      container.innerHTML = `
        <div class="error-state">
          <span class="error-state__icon">⚠️</span>
          <p>Erro ao carregar vendedores: ${Utils.sanitizeText(err.message)}</p>
        </div>`;
    }
  }

  // ── Render card de vendedor ───────────────────────────────

  function renderSellerCard(seller) {
    const isActive  = seller.status === 'active' || seller.status === undefined;
    const initials  = (seller.full_name?.[0] || 'V').toUpperCase();
    const avatarBg  = isActive ? 'var(--accent)' : 'var(--text-muted)';

    return `
      <div class="seller-card" data-id="${seller.id}">
        <div class="seller-card__avatar" style="background:${avatarBg}">
          ${initials}
        </div>
        <div class="seller-card__info">
          <h4>${Utils.sanitizeText(seller.full_name || 'Sem nome')}</h4>
          <p>${Utils.sanitizeText(seller.email || '—')}</p>
          <p>${Utils.sanitizeText(seller.phone || '—')}</p>
        </div>
        <div class="seller-card__right">
          <span class="badge badge--${isActive ? 'success' : 'danger'}">
            ${isActive ? 'Ativo' : 'Suspenso'}
          </span>
          <button class="btn btn--sm btn--${isActive ? 'danger' : 'success'} toggle-seller-btn"
                  data-id="${seller.id}"
                  data-status="${seller.status || 'active'}">
            ${isActive ? '🚫 Banir' : '✅ Reativar'}
          </button>
        </div>
      </div>`;
  }

  // ── Banir / Reativar vendedor ─────────────────────────────

  async function toggleSellerStatus(sellerId, currentStatus) {
    const newStatus = currentStatus === 'active' ? 'banned' : 'active';
    const action    = newStatus === 'banned' ? 'banir' : 'reativar';

    if (!confirm(`Deseja realmente ${action} este vendedor?`)) return;

    const result = await Auth.updateSellerStatus(sellerId, newStatus);
    if (result.success) {
      await loadSellers(); // Recarregar lista
    }
  }

  // ── Carregar todos os produtos (admin) ────────────────────

  async function loadAllProducts() {
    const tbody = document.getElementById('all-products-table-body');
    if (!tbody) return;

    Utils.showLoading('all-products-table-body', 'Carregando produtos...');
    const products = await Products.fetchAll();

    tbody.innerHTML = products.length
      ? products.map(Products.renderStockRow).join('')
      : `<tr><td colspan="6" class="text--center text--muted">Nenhum produto cadastrado.</td></tr>`;
  }

  // ── Carregar todos os pedidos (admin) ─────────────────────

  async function loadAllOrders(filters = {}) {
    const tbody = document.getElementById('orders-table-body');
    if (!tbody) return;

    Utils.showLoading('orders-table-body', 'Carregando pedidos...');
    const orders = await Orders.fetchAll(filters);

    // Renderizar resumo
    const metrics = OrderManagement.calcMetrics(orders);
    OrderManagement.renderSummaryPanel(metrics, 'orders-summary');

    tbody.innerHTML = orders.length
      ? orders.map(Orders.renderOrderRow).join('')
      : `<tr><td colspan="9" class="text--center text--muted">Nenhum pedido encontrado.</td></tr>`;
  }

  // ── Dashboard global (BI) ─────────────────────────────────

  async function loadGlobalBI() {
    const metrics = await BI.getGlobalMetrics();
    if (!metrics) return;

    const kpiEl = document.getElementById('bi-kpis');
    if (kpiEl) {
      kpiEl.innerHTML = [
        BI.renderKpiCard('Receita Total',     Utils.formatCurrency(metrics.totalRevenue), '💰', 'kpi-card--green'),
        BI.renderKpiCard('Total de Pedidos',  metrics.totalOrders,                        '📋'),
        BI.renderKpiCard('Vendedores Ativos', metrics.activeSellers,                      '👥', 'kpi-card--blue'),
        BI.renderKpiCard('Pedidos Pendentes', metrics.pendingOrders,                      '⏳', 'kpi-card--yellow'),
      ].join('');
    }

    BI.renderBarChart('bi-chart-bars',  metrics.last7Qty);
    BI.renderLineChart('bi-chart-line', metrics.last7Revenue);
    BI.renderTop3('bi-top3', metrics.top3);
  }

  // ── Exportar dados globais ────────────────────────────────

  async function exportAll() {
    Utils.showToast('⏳ Preparando exportação...', 'info');
    const orders = await Orders.fetchAll();
    Orders.exportCSV(orders);
  }

  return {
    loadSellers,
    renderSellerCard,
    toggleSellerStatus,
    loadAllProducts,
    loadAllOrders,
    loadGlobalBI,
    exportAll,
  };
})();

if (typeof window !== 'undefined') window.Admin = Admin;