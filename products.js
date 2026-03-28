// ============================================================
// products.js — CRUD de Produtos, queries adaptadas ao schema
// ============================================================

const Products = (() => {
  const sb = () => SupabaseWrapper.getClient();

  // Cache das colunas reais da tabela products
  let _productCols = null;

  async function _getCols() {
    if (_productCols) return _productCols;
    try {
      const { data } = await sb().from('products').select('*').limit(1);
      _productCols = data?.length ? Object.keys(data[0]) : [];
    } catch {
      _productCols = ['id','owner_id','name','description','price','stock','image_url','category','created_at'];
    }
    console.log('📦 Colunas de products:', _productCols);
    return _productCols;
  }

  function _hasCol(cols, name) { return cols.includes(name); }

  // ── Vitrine pública ───────────────────────────────────────

  async function fetchPublic(filters = {}) {
    try {
      let query = sb()
        .from('products')
        .select('id, name, description, price, stock, image_url, category, owner_id, created_at')
        .gt('stock', 0);

      if (filters.category && filters.category !== 'all') {
        query = query.eq('category', filters.category);
      }
      if (filters.search) {
        query = query.ilike('name', `%${filters.search}%`);
      }
      if (filters.minPrice) query = query.gte('price', filters.minPrice);
      if (filters.maxPrice) query = query.lte('price', filters.maxPrice);

      query = query.order('created_at', { ascending: false });

      const { data, error } = await query;
      if (error) throw error;

      const products  = data || [];
      const ownerIds  = [...new Set(products.map(p => p.owner_id).filter(Boolean))];
      const ownerMap  = {};

      if (ownerIds.length > 0) {
        try {
          const { data: profiles } = await sb()
            .from('profiles')
            .select('id, full_name')
            .in('id', ownerIds);
          (profiles || []).forEach(p => { ownerMap[p.id] = p.full_name; });
        } catch { /* silencioso */ }
      }

      return products.map(p => ({
        ...p,
        vendor_name: ownerMap[p.owner_id] || 'Vendedor',
      }));
    } catch (err) {
      console.error('❌ Products.fetchPublic:', err.message);
      return [];
    }
  }

  // ── Produtos do vendedor logado ───────────────────────────

  async function fetchMine() {
    if (!Auth.isLoggedIn()) return [];
    try {
      const { data, error } = await sb()
        .from('products')
        .select('*')
        .eq('owner_id', Auth.getCurrentUser().id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    } catch (err) {
      console.error('❌ Products.fetchMine:', err.message);
      return [];
    }
  }

  // ── Todos os produtos (admin) ─────────────────────────────

  async function fetchAll() {
    if (!Auth.isSupreme()) return [];
    try {
      const { data, error } = await sb()
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;

      const products = data || [];
      const ownerIds = [...new Set(products.map(p => p.owner_id).filter(Boolean))];
      const ownerMap = {};

      if (ownerIds.length > 0) {
        try {
          const { data: profiles } = await sb()
            .from('profiles')
            .select('id, full_name')
            .in('id', ownerIds);
          (profiles || []).forEach(p => { ownerMap[p.id] = p.full_name; });
        } catch { /* silencioso */ }
      }

      return products.map(p => ({
        ...p,
        vendor_name: ownerMap[p.owner_id] || 'Desconhecido',
      }));
    } catch (err) {
      console.error('❌ Products.fetchAll:', err.message);
      return [];
    }
  }

  // ── Criar produto ─────────────────────────────────────────

  async function create(productData) {
    if (!Auth.isSeller() && !Auth.isSupreme()) {
      return { success: false, error: 'Permissão negada.' };
    }
    try {
      const cols    = await _getCols();
      const payload = {
        owner_id:    Auth.getCurrentUser().id,
        name:        productData.name.trim(),
        description: productData.description?.trim() || '',
        price:       parseFloat(productData.price),
        stock:       parseInt(productData.stock, 10),
        image_url:   productData.image_url || null,
        category:    productData.category  || null,
      };
      if (_hasCol(cols, 'status')) payload.status = 'active';

      const { data, error } = await sb()
        .from('products')
        .insert([payload])
        .select()
        .single();
      if (error) throw error;

      Utils.showToast('✅ Produto criado!', 'success');
      return { success: true, data };
    } catch (err) {
      Utils.showToast(`❌ ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }

  // ── Atualizar produto ─────────────────────────────────────

  async function update(productId, updates) {
    try {
      const cols = await _getCols();
      const safe = {};

      const allowed = ['name','description','price','stock','category','image_url'];
      allowed.forEach(k => {
        if (updates[k] !== undefined && updates[k] !== '') safe[k] = updates[k];
      });
      if (safe.price !== undefined) safe.price = parseFloat(safe.price);
      if (safe.stock !== undefined) safe.stock = parseInt(safe.stock, 10);
      if (updates.status !== undefined && _hasCol(cols, 'status')) safe.status = updates.status;
      if (_hasCol(cols, 'updated_at')) safe.updated_at = new Date().toISOString();

      const { data, error } = await sb()
        .from('products')
        .update(safe)
        .eq('id', productId)
        .select()
        .single();
      if (error) throw error;

      Utils.showToast('✅ Produto atualizado!', 'success');
      return { success: true, data };
    } catch (err) {
      Utils.showToast(`❌ ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }

  // ── Deletar produto ───────────────────────────────────────

  async function remove(productId) {
    if (!confirm('Remover este produto?')) return { success: false };
    try {
      const { error } = await sb().from('products').delete().eq('id', productId);
      if (error) throw error;
      Utils.showToast('✅ Produto removido.', 'success');
      return { success: true };
    } catch (err) {
      Utils.showToast(`❌ ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }

  // ── Toggle status ─────────────────────────────────────────

  async function toggleStatus(productId, currentStatus) {
    return update(productId, {
      status: currentStatus === 'active' ? 'inactive' : 'active',
    });
  }

  // ── Categorias únicas ─────────────────────────────────────

  async function fetchCategories() {
    try {
      const { data } = await sb()
        .from('products')
        .select('category')
        .not('category', 'is', null)
        .gt('stock', 0);
      return [...new Set((data || []).map(p => p.category).filter(Boolean))].sort();
    } catch { return []; }
  }

  // ── Render card (vitrine) ─────────────────────────────────

  function renderCard(product) {
    const blocked = StoreStatus.isOperationBlocked();
    const img     = product.image_url;
    const name    = Utils.sanitizeText(product.name);
    const vendor  = Utils.sanitizeText(product.vendor_name || 'Vendedor');
    const price   = Utils.formatCurrency(product.price);

    const lowBadge = product.stock > 0 && product.stock <= 5
      ? `<span class="product-badge product-badge--low">⚡ Últimas unidades</span>`
      : '';

    return `
      <div class="product-card" data-id="${product.id}">
        <div class="product-card__image-wrap">
          ${img
            ? `<img src="${img}" alt="${name}" class="product-card__image" loading="lazy"
                   onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">`
            : ''}
          <div class="no-image"${img ? ' style="display:none"' : ''}>SEM IMAGEM</div>
          ${lowBadge}
        </div>
        <div class="product-card__body">
          <p class="product-card__vendor">Vendido por: <strong>${vendor}</strong></p>
          <h3 class="product-card__name">${name}</h3>
          <div class="product-card__price-row">
            <span class="product-card__price">${price}</span>
            <span class="product-card__stock">${product.stock} em estoque</span>
          </div>
        </div>
        <div class="product-card__footer">
          <button class="btn btn--primary btn--full add-to-cart-btn"
            data-id="${product.id}"
            data-name="${name}"
            data-price="${product.price}"
            data-vendor="${vendor}"
            data-image="${img || ''}"
            ${blocked ? 'disabled' : ''}
          >${blocked ? '🕎 Sistema em repouso' : 'Adicionar ao Carrinho'}</button>
        </div>
      </div>`;
  }

  // ── Render linha de estoque ───────────────────────────────

  function renderStockRow(product) {
    const hasStatus = product.status !== undefined;
    const isActive  = !hasStatus || product.status === 'active';

    const statusBadge = hasStatus
      ? `<span class="badge badge--${isActive ? 'success' : 'warning'}">${isActive ? 'Ativo' : 'Inativo'}</span>`
      : `<span class="badge badge--info">—</span>`;

    const img = product.image_url
      ? `<img src="${product.image_url}" class="table-thumb"
             onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
         <div class="table-thumb--placeholder" style="display:none">${(product.name?.[0]||'P').toUpperCase()}</div>`
      : `<div class="table-thumb--placeholder">${(product.name?.[0]||'P').toUpperCase()}</div>`;

    return `
      <tr data-id="${product.id}">
        <td>
          <div class="table-product-info">
            ${img}
            <span>${Utils.sanitizeText(product.name)}</span>
          </div>
        </td>
        <td>${Utils.formatCurrency(product.price)}</td>
        <td class="${product.stock === 0 ? 'text--danger' : ''}">${product.stock}</td>
        <td>${Utils.sanitizeText(product.category || '—')}</td>
        <td>${statusBadge}</td>
        <td>
          <div class="table-actions">
            <button class="btn btn--sm btn--secondary edit-product-btn" data-id="${product.id}">✏️ Editar</button>
            ${hasStatus
              ? `<button class="btn btn--sm btn--toggle toggle-status-btn"
                   data-id="${product.id}" data-status="${product.status || 'active'}">
                   ${isActive ? '⏸ Pausar' : '▶ Ativar'}
                 </button>`
              : ''}
            <button class="btn btn--sm btn--danger delete-product-btn" data-id="${product.id}">🗑</button>
          </div>
        </td>
      </tr>`;
  }

  return {
    fetchPublic, fetchMine, fetchAll,
    create, update, remove, toggleStatus,
    fetchCategories, renderCard, renderStockRow,
  };
})();

if (typeof window !== 'undefined') window.Products = Products;