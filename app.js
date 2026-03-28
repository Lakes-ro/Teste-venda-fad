// ============================================================
// app.js — Orquestrador principal. Sem event listeners inline.
// ============================================================

const App = (() => {

  // ── Bootstrap ─────────────────────────────────────────────

  async function init() {
    console.log('🚀 Marketplace iniciando...');

    // 1. Inicializar dependências
    SupabaseWrapper.init();
    Cart.init();

    // 2. Mostrar app imediatamente (sem tela de login bloqueando)
    _showApp();

    // 3. Tentar restaurar sessão
    const profile = await Auth.restoreSession();

    if (profile) {
      applyRole(profile);
    } else {
      Navigation.init('public');
      _showLoginButton();
    }

    // 4. Registrar todos os event listeners (módulo separado)
    EventListeners.init();

    // 5. Iniciar watchdog do Sabbath Mode
    StoreStatus.startWatcher();

    // 6. Verificar avisos (admin/seller)
    if (profile) {
      setTimeout(() => AdminWarnings.checkAll(), 2000);
    }

    console.log('✅ Marketplace pronto.');
  }

  // ── Mostrar app ───────────────────────────────────────────

  function _showApp() {
    document.getElementById('app-shell')?.classList.remove('shell--hidden');
    document.getElementById('app-content')?.classList.remove('content--hidden');
    document.getElementById('auth-overlay')?.classList.add('overlay--hidden');
  }

  // ── Aplicar role após login ───────────────────────────────

  function applyRole(profile) {
    Navigation.init(profile.role);
    Navigation.updateUserInfo(profile);
    _hideLoginButton();
    _showLogoutButtons();
    console.log(`✅ Role aplicado: ${profile.role}`);
  }

  function _showLoginButton() {
    document.querySelectorAll('[data-show="logged-out"]').forEach(el => el.classList.remove('hidden'));
    document.querySelectorAll('[data-show="logged-in"]').forEach(el => el.classList.add('hidden'));
  }

  function _hideLoginButton() {
    document.querySelectorAll('[data-show="logged-out"]').forEach(el => el.classList.add('hidden'));
  }

  function _showLogoutButtons() {
    document.querySelectorAll('[data-show="logged-in"]').forEach(el => el.classList.remove('hidden'));
  }

  // ── Router de abas ────────────────────────────────────────

  async function loadTab(tab) {
    switch (tab) {
      case 'market':   await loadMarket(); await _loadAdsBanners(); break;
      case 'bi':       await _loadBI();            break;
      case 'stock':    await _loadStock();         break;
      case 'orders':   await _loadOrders();        break;
      case 'ads':      await _loadAdsManager();    break;
      case 'sellers':  await Admin.loadSellers();  break;
      case 'products': await Admin.loadAllProducts(); break;
    }
  }

  function reloadProductsTab() {
    loadTab(Auth.isSupreme() ? 'products' : 'stock');
  }

  // ── Vitrine ───────────────────────────────────────────────

  async function loadMarket(filters = {}) {
    const grid = document.getElementById('products-grid');
    if (!grid) return;

    Utils.showLoading('products-grid', 'Carregando produtos...');
    const products = await Products.fetchPublic(filters);

    if (!products.length) {
      Utils.showEmpty('products-grid', 'Nenhum produto disponível.', '🏪');
    } else {
      grid.innerHTML = products.map(Products.renderCard).join('');
    }

    StoreStatus.applyToUI();

    // Atualizar filtro de categorias
    const cats = await Products.fetchCategories();
    const sel  = document.getElementById('category-filter');
    if (sel && cats.length) {
      const cur = sel.value;
      sel.innerHTML = `<option value="all">Todas as categorias</option>`
        + cats.map(c => `<option value="${c}"${c === cur ? ' selected' : ''}>${c}</option>`).join('');
    }
  }

  async function _loadAdsBanners() {
    const container = document.getElementById('ads-banners');
    if (!container) return;
    const ads = await Ads.fetchActive();
    container.innerHTML = ads.map(Ads.renderBanner).join('');
  }

  // ── Estoque ───────────────────────────────────────────────

  async function _loadStock() {
    const tbody = document.getElementById('stock-table-body');
    if (!tbody) return;
    Utils.showLoading('stock-table-body');
    const products = await Products.fetchMine();
    tbody.innerHTML = products.length
      ? products.map(Products.renderStockRow).join('')
      : `<tr><td colspan="6" class="text--center text--muted">Nenhum produto cadastrado.</td></tr>`;
  }

  // ── Pedidos ───────────────────────────────────────────────

  async function _loadOrders() {
    const tbody = document.getElementById('orders-table-body');
    if (!tbody) return;
    Utils.showLoading('orders-table-body');
    const orders = Auth.isSupreme()
      ? await Orders.fetchAll()
      : await Orders.fetchMine();
    tbody.innerHTML = orders.length
      ? orders.map(Orders.renderOrderRow).join('')
      : `<tr><td colspan="9" class="text--center text--muted">Nenhum pedido.</td></tr>`;
  }

  // ── Dashboard BI ──────────────────────────────────────────

  async function _loadBI() {
    const metrics = Auth.isSupreme()
      ? await BI.getGlobalMetrics()
      : await BI.getSellerMetrics();

    if (!metrics) return;

    const kpiEl = document.getElementById('bi-kpis');
    if (kpiEl) {
      kpiEl.innerHTML = Auth.isSupreme()
        ? [
            BI.renderKpiCard('Receita Total',     Utils.formatCurrency(metrics.totalRevenue), '💰', 'kpi-card--green'),
            BI.renderKpiCard('Total de Pedidos',  metrics.totalOrders,                        '📋'),
            BI.renderKpiCard('Vendedores Ativos', metrics.activeSellers,                      '👥', 'kpi-card--blue'),
            BI.renderKpiCard('Pedidos Pendentes', metrics.pendingOrders,                      '⏳', 'kpi-card--yellow'),
          ].join('')
        : [
            BI.renderKpiCard('Receita Total',  Utils.formatCurrency(metrics.totalRevenue), '💰', 'kpi-card--green'),
            BI.renderKpiCard('Total Pedidos',   metrics.totalOrders,                       '📋'),
            BI.renderKpiCard('Produtos Ativos', metrics.activeProducts,                    '📦', 'kpi-card--blue'),
            BI.renderKpiCard('Estoque Baixo',   metrics.lowStock,                          '⚠️',  'kpi-card--yellow'),
          ].join('');
    }

    BI.renderBarChart('bi-chart-bars',  metrics.last7Qty);
    BI.renderLineChart('bi-chart-line', metrics.last7Revenue);
    BI.renderTop3('bi-top3', metrics.top3);
  }

  // ── Anúncios (gerenciar) ──────────────────────────────────

  async function _loadAdsManager() {
    const tbody = document.getElementById('ads-table-body');
    if (!tbody) return;
    const ads = Auth.isSupreme()
      ? await Ads.fetchAll()
      : await Ads.fetchMine();
    tbody.innerHTML = ads.length
      ? ads.map(Ads.renderAdRow).join('')
      : `<tr><td colspan="5" class="text--center text--muted">Nenhum anúncio.</td></tr>`;
  }

  // ── Resumo do checkout ────────────────────────────────────

  function renderCheckoutSummary() {
    const container = document.getElementById('checkout-summary');
    if (!container) return;
    container.innerHTML = Cart.getItems().map(i => `
      <div class="checkout-item">
        <span>${Utils.sanitizeText(i.name)} × ${i.quantity}</span>
        <span>${Utils.formatCurrency(i.price * i.quantity)}</span>
      </div>`).join('') + `
      <div class="checkout-item checkout-item--total">
        <strong>Total</strong>
        <strong>${Utils.formatCurrency(Cart.getTotal())}</strong>
      </div>`;
  }

  return {
    init,
    applyRole,
    loadTab,
    loadMarket,
    reloadProductsTab,
    renderCheckoutSummary,
  };
})();

document.addEventListener('DOMContentLoaded', () => App.init());
if (typeof window !== 'undefined') window.App = App;