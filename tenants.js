// ============================================================
// tenants.js — Lógica Multi-Tenant / Isolamento de Vendedores
// ============================================================

const Tenants = (() => {
  const sb = () => SupabaseWrapper.getClient();

  // ── Obter tenant atual (vendedor logado) ──────────────────

  function getCurrentTenantId() {
    return Auth.isLoggedIn() ? Auth.getCurrentUser().id : null;
  }

  function getCurrentTenantProfile() {
    return Auth.getCurrentProfile();
  }

  // ── Verificar se recurso pertence ao tenant ───────────────

  function isOwnedByCurrentTenant(resource) {
    const uid = getCurrentTenantId();
    if (!uid) return false;
    return resource?.owner_id === uid;
  }

  // ── Guard: bloquear acesso a recursos de outro tenant ─────

  function assertOwnership(resource, resourceName = 'recurso') {
    if (Auth.isSupreme()) return true; // Admin vê tudo
    if (!isOwnedByCurrentTenant(resource)) {
      console.error(`❌ Acesso negado: ${resourceName} não pertence ao tenant atual.`);
      Utils.showToast(`❌ Acesso negado: este ${resourceName} não é seu.`, 'error');
      return false;
    }
    return true;
  }

  // ── Estatísticas do tenant ────────────────────────────────

  async function getTenantStats() {
    const uid = getCurrentTenantId();
    if (!uid) return null;

    try {
      const [prodRes, ordersRes] = await Promise.all([
        sb().from('products').select('id, stock, price').eq('owner_id', uid),
        sb().from('orders').select('id, total_amount, status'),
      ]);

      const products = prodRes.data   || [];
      const orders   = ordersRes.data || [];

      // Filtrar pedidos do tenant via products
      const productIds = products.map(p => p.id);
      const myOrders   = orders.filter(o => productIds.includes(o.product_id));

      return {
        tenantId:      uid,
        totalProducts: products.length,
        totalStock:    products.reduce((s, p) => s + (p.stock || 0), 0),
        totalOrders:   myOrders.length,
        totalRevenue:  myOrders
          .filter(o => o.status !== 'cancelled')
          .reduce((s, o) => s + parseFloat(o.total_amount || 0), 0),
      };
    } catch (err) {
      console.error('❌ Tenants.getTenantStats:', err.message);
      return null;
    }
  }

  // ── Listar tenants ativos (só admin) ─────────────────────

  async function listActiveTenants() {
    if (!Auth.isSupreme()) return [];
    try {
      const { data, error } = await sb()
        .from('profiles')
        .select('id, full_name, email, phone, status, created_at')
        .eq('role', APP_CONFIG.roles.SELLER)
        .eq('status', 'active')
        .order('full_name', { ascending: true });

      if (error) throw error;
      return data || [];
    } catch (err) {
      console.error('❌ Tenants.listActiveTenants:', err.message);
      return [];
    }
  }

  // ── Aplicar filtro de tenant às queries ───────────────────
  // Utilitário para garantir isolamento em queries

  function applyTenantFilter(query, field = 'owner_id') {
    if (Auth.isSupreme()) return query; // Admin: sem filtro
    const uid = getCurrentTenantId();
    if (!uid) return query;
    return query.eq(field, uid);
  }

  return {
    getCurrentTenantId,
    getCurrentTenantProfile,
    isOwnedByCurrentTenant,
    assertOwnership,
    getTenantStats,
    listActiveTenants,
    applyTenantFilter,
  };
})();

if (typeof window !== 'undefined') window.Tenants = Tenants;