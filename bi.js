// ============================================================
// bi.js — Dashboard com gráfico de barras + gráfico de linha
// ============================================================

const BI = (() => {
  const sb = () => SupabaseWrapper.getClient();

  async function getSellerMetrics() {
    if (!Auth.isSeller() && !Auth.isSupreme()) return null;
    try {
      const uid = Auth.getCurrentUser().id;

      const [ordersRes, productsRes] = await Promise.all([
        sb().from('orders').select('*, product:product_id(owner_id, name)'),
        sb().from('products').select('*').eq('owner_id', uid),
      ]);

      const allOrders = (ordersRes.data || []).filter(o => o.product?.owner_id === uid);
      const products  = productsRes.data || [];

      const totalRevenue   = allOrders.filter(o=>o.status!=='cancelled').reduce((s,o)=>s+parseFloat(o.total_amount||0),0);
      const totalOrders    = allOrders.length;
      const pendingOrders  = allOrders.filter(o=>o.status==='pending').length;
      const activeProducts = products.filter(p=>p.status==='active').length;
      const lowStock       = products.filter(p=>p.stock>0&&p.stock<=5).length;

      const salesByProduct = {};
      allOrders.forEach(o => {
        if (o.status !== 'cancelled') {
          const n = o.product?.name || 'Produto';
          salesByProduct[n] = (salesByProduct[n]||0) + o.quantity;
        }
      });
      const top3 = Object.entries(salesByProduct).sort((a,b)=>b[1]-a[1]).slice(0,3);

      return {
        totalRevenue, totalOrders, pendingOrders,
        totalProducts: products.length, activeProducts, lowStock,
        top3,
        last7Qty:      _buildLast7Days(allOrders, 'quantity'),
        last7Revenue:  _buildLast7Days(allOrders, 'revenue'),
      };
    } catch (err) {
      console.error('❌ getSellerMetrics:', err.message);
      return null;
    }
  }

  async function getGlobalMetrics() {
    if (!Auth.isSupreme()) return null;
    try {
      const [ordersRes, productsRes, sellersRes] = await Promise.all([
        sb().from('orders').select('*'),
        sb().from('products').select('*'),
        sb().from('profiles').select('*').eq('role','seller'),
      ]);

      const orders   = ordersRes.data   || [];
      const products = productsRes.data || [];
      const sellers  = sellersRes.data  || [];

      const totalRevenue   = orders.filter(o=>o.status!=='cancelled').reduce((s,o)=>s+parseFloat(o.total_amount||0),0);
      const activeSellers  = sellers.filter(s=>s.status==='active').length;
      const activeProducts = products.filter(p=>p.status==='active').length;
      const pendingOrders  = orders.filter(o=>o.status==='pending').length;

      const catMap = {};
      products.forEach(p => { catMap[p.category||'geral'] = (catMap[p.category||'geral']||0)+1; });
      const topCategories = Object.entries(catMap).sort((a,b)=>b[1]-a[1]).slice(0,5);

      return {
        totalRevenue, totalOrders: orders.length,
        activeSellers, totalSellers: sellers.length,
        activeProducts, pendingOrders, topCategories,
        last7Qty:     _buildLast7Days(orders, 'quantity'),
        last7Revenue: _buildLast7Days(orders, 'revenue'),
      };
    } catch (err) {
      console.error('❌ getGlobalMetrics:', err.message);
      return null;
    }
  }

  function _buildLast7Days(orders, mode = 'quantity') {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push({ label: d.toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit'}), date: d.toISOString().slice(0,10), value: 0 });
    }
    orders.forEach(o => {
      if (o.status === 'cancelled') return;
      const day = days.find(d => d.date === o.created_at?.slice(0,10));
      if (day) day.value += mode === 'revenue' ? parseFloat(o.total_amount||0) : (o.quantity||1);
    });
    return days;
  }

  function renderKpiCard(label, value, icon, colorClass='') {
    return `
      <div class="kpi-card ${colorClass}">
        <div class="kpi-card__icon">${icon}</div>
        <div class="kpi-card__body">
          <p class="kpi-card__label">${label}</p>
          <p class="kpi-card__value">${value}</p>
        </div>
      </div>`;
  }

  // ── Gráfico de barras (pedidos por dia) ───────────────────

  function renderBarChart(containerId, data) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const maxVal = Math.max(...data.map(d=>d.value), 1);
    el.innerHTML = `
      <div class="bar-chart">
        ${data.map(d => {
          const pct = Math.round((d.value / maxVal) * 100);
          return `
            <div class="bar-chart__col">
              <div class="bar-chart__bar-wrap">
                <div class="bar-chart__bar" style="height:${Math.max(pct,2)}%"
                     title="${d.value} pedido${d.value!==1?'s':''}"></div>
              </div>
              <span class="bar-chart__label">${d.label}</span>
            </div>`;
        }).join('')}
      </div>`;
  }

  // ── Gráfico de linha (receita por dia) — RESTAURADO ───────

  function renderLineChart(containerId, data) {
    const el = document.getElementById(containerId);
    if (!el) return;

    const W = el.clientWidth || 400;
    const H = 140;
    const padL = 52, padR = 12, padT = 16, padB = 28;
    const w = W - padL - padR;
    const h = H - padT - padB;

    const maxVal = Math.max(...data.map(d=>d.value), 1);
    const pts = data.map((d, i) => ({
      x: padL + (i / (data.length-1)) * w,
      y: padT + h - (d.value / maxVal) * h,
      label: d.label,
      value: d.value,
    }));

    const polyline = pts.map(p=>`${p.x},${p.y}`).join(' ');
    const area     = `${padL},${padT+h} ${pts.map(p=>`${p.x},${p.y}`).join(' ')} ${padL+w},${padT+h}`;

    // Grid linhas
    const gridLines = [0, 0.25, 0.5, 0.75, 1].map(f => {
      const y = padT + h - f * h;
      const val = maxVal * f;
      const label = val >= 1000
        ? `R$${(val/1000).toFixed(1)}k`
        : `R$${val.toFixed(0)}`;
      return `
        <line x1="${padL}" y1="${y}" x2="${padL+w}" y2="${y}"
              stroke="var(--border)" stroke-width="1" stroke-dasharray="4,4"/>
        <text x="${padL-6}" y="${y+4}" text-anchor="end"
              font-size="9" fill="var(--text-muted)">${f>0?label:''}</text>`;
    }).join('');

    // Labels X
    const xLabels = pts.filter((_,i)=>i%2===0).map(p =>
      `<text x="${p.x}" y="${padT+h+18}" text-anchor="middle"
             font-size="9" fill="var(--text-muted)">${p.label}</text>`
    ).join('');

    // Dots
    const dots = pts.map(p =>
      `<circle cx="${p.x}" cy="${p.y}" r="3.5" fill="var(--accent)"
               stroke="var(--bg-card)" stroke-width="2">
         <title>${p.label}: ${Utils.formatCurrency(p.value)}</title>
       </circle>`
    ).join('');

    el.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:${H}px;overflow:visible">
        <defs>
          <linearGradient id="lineGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.3"/>
            <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.02"/>
          </linearGradient>
        </defs>
        ${gridLines}
        ${xLabels}
        <polygon points="${area}" fill="url(#lineGrad)"/>
        <polyline points="${polyline}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
        ${dots}
      </svg>`;
  }

  function renderTop3(containerId, top3) {
    const el = document.getElementById(containerId);
    if (!el) return;
    if (!top3?.length) { el.innerHTML = `<p class="text--muted">Nenhuma venda ainda.</p>`; return; }
    const medals = ['🥇','🥈','🥉'];
    el.innerHTML = top3.map(([name,qty],i) => `
      <div class="top-item">
        <span class="top-item__medal">${medals[i]||'•'}</span>
        <span class="top-item__name">${Utils.sanitizeText(name)}</span>
        <span class="top-item__qty">${qty} venda${qty>1?'s':''}</span>
      </div>`).join('');
  }

  return { getSellerMetrics, getGlobalMetrics, renderKpiCard, renderBarChart, renderLineChart, renderTop3 };
})();

if (typeof window !== 'undefined') window.BI = BI;