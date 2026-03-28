// ============================================================
// cart.js — Carrinho anônimo via Storage
// ============================================================

const Cart = (() => {

  // ── API pública ───────────────────────────────────────────

  function getItems()  { return Storage.getCart(); }
  function getCount()  { return getItems().reduce((s, i) => s + i.quantity, 0); }
  function getTotal()  { return getItems().reduce((s, i) => s + i.price * i.quantity, 0); }
  function isEmpty()   { return getItems().length === 0; }

  function addItem(product) {
    if (StoreStatus.isOperationBlocked()) {
      Utils.showToast(StoreStatus.getSabbathMessage(), 'warning', 5000);
      return false;
    }

    const items = getItems();
    const idx   = items.findIndex(i => i.id === product.id);

    if (idx >= 0) {
      items[idx].quantity += 1;
      Utils.showToast(`✅ +1 ${product.name}`, 'success');
    } else {
      items.push({
        id:       product.id,
        name:     product.name,
        price:    parseFloat(product.price),
        vendor:   product.vendor || product.vendor_name || '',
        image:    product.image  || product.image_url   || '',
        quantity: 1,
      });
      Utils.showToast(`✅ ${product.name} adicionado!`, 'success');
    }

    Storage.saveCart(items);
    _updateUI();
    return true;
  }

  function removeItem(productId) {
    Storage.saveCart(getItems().filter(i => i.id !== productId));
    _updateUI();
  }

  function updateQuantity(productId, qty) {
    const q = parseInt(qty, 10);
    if (q <= 0) { removeItem(productId); return; }
    const items = getItems();
    const idx   = items.findIndex(i => i.id === productId);
    if (idx >= 0) {
      items[idx].quantity = q;
      Storage.saveCart(items);
      _updateUI();
    }
  }

  function clear() {
    Storage.clearCart();
    _updateUI();
  }

  // ── Atualizar UI ──────────────────────────────────────────

  function _updateUI() {
    const count = getCount();

    document.querySelectorAll('[data-cart-count]').forEach(el => {
      el.textContent    = count;
      el.style.display  = count > 0 ? 'flex' : 'none';
    });

    const container = document.getElementById('cart-items-list');
    if (container) renderCartList(container);

    const totalEl = document.getElementById('cart-total-value');
    if (totalEl) totalEl.textContent = Utils.formatCurrency(getTotal());
  }

  // ── Render lista do carrinho ──────────────────────────────

  function renderCartList(container) {
    const items = getItems();

    if (items.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <span class="empty-state__icon">🛒</span>
          <p>Seu carrinho está vazio.</p>
        </div>`;
      return;
    }

    container.innerHTML = items.map(item => `
      <div class="cart-item" data-id="${item.id}">
        <img src="${item.image || 'https://placehold.co/60x60/1a1a2e/00d4ff?text=P'}"
             alt="${Utils.sanitizeText(item.name)}"
             class="cart-item__image"
             onerror="this.src='https://placehold.co/60x60/1a1a2e/00d4ff?text=P'">
        <div class="cart-item__info">
          <p class="cart-item__name">${Utils.sanitizeText(item.name)}</p>
          <p class="cart-item__price">${Utils.formatCurrency(item.price)}</p>
          <p class="cart-item__vendor">${Utils.sanitizeText(item.vendor)}</p>
        </div>
        <div class="cart-item__controls">
          <button class="qty-btn qty-btn--minus" data-id="${item.id}">−</button>
          <span class="qty-value">${item.quantity}</span>
          <button class="qty-btn qty-btn--plus"  data-id="${item.id}">+</button>
          <button class="cart-item__remove"       data-id="${item.id}">🗑</button>
        </div>
        <div class="cart-item__subtotal">
          ${Utils.formatCurrency(item.price * item.quantity)}
        </div>
      </div>
    `).join('');
  }

  function init() {
    _updateUI();
  }

  return {
    getItems, getCount, getTotal, isEmpty,
    addItem, removeItem, updateQuantity, clear,
    renderCartList, init,
  };
})();

if (typeof window !== 'undefined') window.Cart = Cart;