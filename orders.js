// ============================================================
// orders.js — Checkout e Pedidos, schema adaptativo
// ============================================================

const Orders = (() => {
  const sb = () => SupabaseWrapper.getClient();

  // Cache de colunas reais
  let _orderCols = null;

  async function _getCols() {
    if (_orderCols) return _orderCols;
    try {
      const { data } = await sb().from('orders').select('*').limit(1);
      _orderCols = data?.length
        ? Object.keys(data[0])
        : ['id','product_id','customer_name','customer_phone','quantity','total_amount','status','created_at'];
    } catch {
      _orderCols = ['id','product_id','customer_name','customer_phone','quantity','total_amount','status','created_at'];
    }
    console.log('📋 Colunas de orders:', _orderCols);
    return _orderCols;
  }

  function _hasCol(cols, name) { return cols.includes(name); }

  // ── Validação ─────────────────────────────────────────────

  function _validate(d) {
    if (!d.name?.trim())              return { valid: false, message: 'Nome obrigatório.' };
    if (!Utils.isValidPhone(d.phone)) return { valid: false, message: 'Telefone inválido (mín. 10 dígitos).' };
    return { valid: true };
  }

  // ── Checkout ──────────────────────────────────────────────

  async function checkout(customerData) {
    if (StoreStatus.isOperationBlocked()) {
      Utils.showToast(StoreStatus.getSabbathMessage(), 'warning', 6000);
      return { success: false };
    }
    if (Cart.isEmpty()) {
      Utils.showToast('❌ Carrinho vazio!', 'error');
      return { success: false };
    }
    const v = _validate(customerData);
    if (!v.valid) {
      Utils.showToast(`❌ ${v.message}`, 'error');
      return { success: false };
    }

    // Salvar rascunho para recuperação
    Storage.saveDraftOrder(customerData);

    const cols    = await _getCols();
    const items   = Cart.getItems();
    const created = [];
    const failed  = [];

    for (const item of items) {
      try {
        // Payload mínimo garantido
        const payload = {
          product_id:     item.id,
          customer_name:  customerData.name.trim(),
          customer_phone: customerData.phone.trim(),
          quantity:       item.quantity,
          total_amount:   item.price * item.quantity,
        };

        // Campos opcionais: só adicionar se existirem no schema
        if (_hasCol(cols, 'customer_email') && customerData.email?.trim()) {
          payload.customer_email = customerData.email.trim();
        }
        if (_hasCol(cols, 'customer_course') && customerData.course?.trim()) {
          payload.customer_course = customerData.course.trim();
        }
        if (_hasCol(cols, 'payment_method') && customerData.payment_method) {
          payload.payment_method = customerData.payment_method;
        }
        if (_hasCol(cols, 'status')) {
          payload.status = APP_CONFIG.orderStatus.PENDING;
        }

        const { data, error } = await sb()
          .from('orders')
          .insert([payload])
          .select()
          .single();
        if (error) throw error;

        // Decrementar estoque
        await _decrementStock(item.id, item.quantity);

        created.push(data);
      } catch (err) {
        console.error(`❌ Order ${item.name}:`, err.message);
        failed.push({ item, error: err.message });
      }
    }

    if (created.length > 0) {
      Cart.clear();
      Storage.clearDraftOrder();
      Utils.showToast('✅ Pedido realizado com sucesso!', 'success');
      return { success: true, orders: created, failed };
    }

    return { success: false, error: 'Nenhum pedido criado.', failed };
  }

  async function _decrementStock(productId, qty) {
    try {
      const { data: prod } = await sb()
        .from('products')
        .select('stock')
        .eq('id', productId)
        .single();
      if (prod) {
        await sb()
          .from('products')
          .update({ stock: Math.max(0, prod.stock - qty) })
          .eq('id', productId);
      }
    } catch { /* não crítico */ }
  }

  // ── Buscar pedidos — 2 queries independentes ──────────────

  async function _fetchOrders(ownerFilter = null) {
    try {
      const { data: orders, error } = await sb()
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      if (!orders?.length) return [];

      // Buscar produtos separadamente (sem FK join)
      const productIds = [...new Set(orders.map(o => o.product_id).filter(Boolean))];
      const productMap = {};

      if (productIds.length > 0) {
        try {
          const { data: prods } = await sb()
            .from('products')
            .select('id, name, owner_id')
            .in('id', productIds);
          (prods || []).forEach(p => { productMap[p.id] = p; });
        } catch { /* silencioso */ }
      }

      let rows = orders.map(o => ({
        ...o,
        product_name: productMap[o.product_id]?.name     || '—',
        vendor_id:    productMap[o.product_id]?.owner_id || null,
      }));

      if (ownerFilter) {
        rows = rows.filter(o => o.vendor_id === ownerFilter);
      }

      return rows;
    } catch (err) {
      console.error('❌ Orders._fetchOrders:', err.message);
      return [];
    }
  }

  async function fetchMine() {
    if (!Auth.isSeller() && !Auth.isSupreme()) return [];
    const uid = Auth.getCurrentUser().id;
    return _fetchOrders(Auth.isSeller() ? uid : null);
  }

  async function fetchAll() {
    if (!Auth.isSupreme()) return [];
    return _fetchOrders(null);
  }

  // ── Atualizar status ──────────────────────────────────────

  async function updateStatus(orderId, newStatus) {
    try {
      const cols   = await _getCols();
      const update = { status: newStatus };
      if (_hasCol(cols, 'updated_at')) update.updated_at = new Date().toISOString();

      const { error } = await sb().from('orders').update(update).eq('id', orderId);
      if (error) throw error;
      Utils.showToast('✅ Status atualizado!', 'success');
      return { success: true };
    } catch (err) {
      Utils.showToast(`❌ ${err.message}`, 'error');
      return { success: false };
    }
  }

  // ── Exportar CSV ──────────────────────────────────────────

  function exportCSV(orders) {
    const headers = ['ID','Produto','Cliente','WhatsApp','E-mail','Curso','Qtd','Total','Status','Data'];
    const rows = orders.map(o => [
      (o.id || '').slice(0, 8),
      o.product_name      || '—',
      o.customer_name     || '',
      o.customer_phone    || '',
      o.customer_email    || '',
      o.customer_course   || '—',
      o.quantity          || 1,
      Utils.formatCurrency(o.total_amount || 0),
      o.status            || 'pending',
      Utils.formatDate(o.created_at),
    ]);

    const csv  = [headers, ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const a    = document.createElement('a');
    a.href     = URL.createObjectURL(blob);
    a.download = `pedidos_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    Utils.showToast('✅ CSV exportado!', 'success');
  }

  // ── Render linha ──────────────────────────────────────────

  function renderOrderRow(order) {
    const statusMap = {
      pending:   ['Pendente',  'warning'],
      paid:      ['Pago',      'success'],
      shipped:   ['Enviado',   'info'   ],
      delivered: ['Entregue',  'success'],
      cancelled: ['Cancelado', 'danger' ],
    };
    const [label, cls] = statusMap[order.status] || ['Pendente', 'warning'];
    const wa = Utils.buildWhatsAppLink(
      order.customer_phone || '',
      order.customer_name  || '',
      order.product_name   || ''
    );

    return `
      <tr data-id="${order.id}">
        <td class="text--mono">#${(order.id || '').slice(0, 8)}</td>
        <td>${Utils.sanitizeText(order.product_name  || '—')}</td>
        <td>${Utils.sanitizeText(order.customer_name || '—')}</td>
        <td>
          <a href="${wa}" target="_blank" class="whatsapp-link">
            📱 ${Utils.formatPhone(order.customer_phone || '')}
          </a>
        </td>
        <td>${Utils.sanitizeText(order.customer_course || '—')}</td>
        <td>${Utils.formatCurrency(order.total_amount || 0)}</td>
        <td><span class="badge badge--${cls}">${label}</span></td>
        <td>${Utils.formatDate(order.created_at)}</td>
        <td>
          <select class="order-status-select" data-id="${order.id}">
            <option value="pending"   ${order.status === 'pending'   ? 'selected' : ''}>Pendente</option>
            <option value="paid"      ${order.status === 'paid'      ? 'selected' : ''}>Pago</option>
            <option value="shipped"   ${order.status === 'shipped'   ? 'selected' : ''}>Enviado</option>
            <option value="delivered" ${order.status === 'delivered' ? 'selected' : ''}>Entregue</option>
            <option value="cancelled" ${order.status === 'cancelled' ? 'selected' : ''}>Cancelado</option>
          </select>
        </td>
      </tr>`;
  }

  return {
    checkout, fetchMine, fetchAll,
    updateStatus, exportCSV, renderOrderRow,
  };
})();

if (typeof window !== 'undefined') window.Orders = Orders;