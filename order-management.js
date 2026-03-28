// ============================================================
// order-management.js — Gestão Avançada de Pedidos
// ============================================================

const OrderManagement = (() => {
  const sb = () => SupabaseWrapper.getClient();

  // ── Filtros avançados ─────────────────────────────────────

  async function fetchFiltered(filters = {}) {
    try {
      let query = sb().from('orders').select('*');

      if (filters.status)      query = query.eq('status', filters.status);
      if (filters.dateFrom)    query = query.gte('created_at', filters.dateFrom);
      if (filters.dateTo)      query = query.lte('created_at', filters.dateTo);
      if (filters.search) {
        query = query.or(
          `customer_name.ilike.%${filters.search}%,customer_phone.ilike.%${filters.search}%`
        );
      }

      query = query.order('created_at', { ascending: false });

      const { data: orders, error } = await query;
      if (error) throw error;
      if (!orders?.length) return [];

      // Enriquecer com dados de produto
      const productIds = [...new Set(orders.map(o => o.product_id).filter(Boolean))];
      const productMap = {};
      if (productIds.length > 0) {
        const { data: prods } = await sb()
          .from('products')
          .select('id, name, owner_id')
          .in('id', productIds);
        (prods || []).forEach(p => { productMap[p.id] = p; });
      }

      return orders.map(o => ({
        ...o,
        product_name: productMap[o.product_id]?.name     || '—',
        vendor_id:    productMap[o.product_id]?.owner_id || null,
      }));
    } catch (err) {
      console.error('❌ OrderManagement.fetchFiltered:', err.message);
      return [];
    }
  }

  // ── Métricas rápidas ──────────────────────────────────────

  function calcMetrics(orders) {
    const total       = orders.length;
    const pending     = orders.filter(o => o.status === 'pending').length;
    const paid        = orders.filter(o => o.status === 'paid').length;
    const delivered   = orders.filter(o => o.status === 'delivered').length;
    const cancelled   = orders.filter(o => o.status === 'cancelled').length;
    const totalAmount = orders
      .filter(o => o.status !== 'cancelled')
      .reduce((s, o) => s + parseFloat(o.total_amount || 0), 0);
    const avgTicket   = total > 0 ? totalAmount / (total - cancelled) : 0;

    return { total, pending, paid, delivered, cancelled, totalAmount, avgTicket };
  }

  // ── Atualização em lote ───────────────────────────────────

  async function bulkUpdateStatus(orderIds, newStatus) {
    if (!orderIds?.length) return { success: false, error: 'Nenhum ID fornecido.' };
    const results = await Promise.allSettled(
      orderIds.map(id => Orders.updateStatus(id, newStatus))
    );
    const failed = results.filter(r => r.status === 'rejected' || !r.value?.success);
    if (failed.length > 0) {
      Utils.showToast(`⚠️ ${failed.length} pedido(s) falharam.`, 'warning');
    } else {
      Utils.showToast(`✅ ${orderIds.length} pedido(s) atualizados!`, 'success');
    }
    return { success: true, failed: failed.length };
  }

  // ── Gerar link WhatsApp de follow-up ──────────────────────

  function generateFollowUpLink(order) {
    const msg = encodeURIComponent(
      `Olá ${order.customer_name}! 👋\n` +
      `Seu pedido de *${order.product_name}* está com status: *${_statusLabel(order.status)}*.\n` +
      `Qualquer dúvida, é só responder aqui. 😊`
    );
    const phone = (order.customer_phone || '').replace(/\D/g, '');
    const intl  = phone.startsWith('55') ? phone : `55${phone}`;
    return `https://wa.me/${intl}?text=${msg}`;
  }

  function _statusLabel(status) {
    const map = {
      pending: 'Aguardando pagamento', paid: 'Pago ✅',
      shipped: 'Enviado 🚚', delivered: 'Entregue 🎉', cancelled: 'Cancelado ❌',
    };
    return map[status] || status;
  }

  // ── Render painel resumo ──────────────────────────────────

  function renderSummaryPanel(metrics, containerId) {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = `
      <div class="order-summary-grid">
        <div class="order-summary-item order-summary-item--total">
          <span class="order-summary-item__label">Total de Pedidos</span>
          <span class="order-summary-item__value">${metrics.total}</span>
        </div>
        <div class="order-summary-item order-summary-item--pending">
          <span class="order-summary-item__label">Pendentes</span>
          <span class="order-summary-item__value">${metrics.pending}</span>
        </div>
        <div class="order-summary-item order-summary-item--paid">
          <span class="order-summary-item__label">Pagos</span>
          <span class="order-summary-item__value">${metrics.paid}</span>
        </div>
        <div class="order-summary-item order-summary-item--delivered">
          <span class="order-summary-item__label">Entregues</span>
          <span class="order-summary-item__value">${metrics.delivered}</span>
        </div>
        <div class="order-summary-item order-summary-item--revenue">
          <span class="order-summary-item__label">Receita</span>
          <span class="order-summary-item__value">${Utils.formatCurrency(metrics.totalAmount)}</span>
        </div>
        <div class="order-summary-item order-summary-item--ticket">
          <span class="order-summary-item__label">Ticket Médio</span>
          <span class="order-summary-item__value">${Utils.formatCurrency(metrics.avgTicket)}</span>
        </div>
      </div>`;
  }

  return {
    fetchFiltered,
    calcMetrics,
    bulkUpdateStatus,
    generateFollowUpLink,
    renderSummaryPanel,
  };
})();

if (typeof window !== 'undefined') window.OrderManagement = OrderManagement;