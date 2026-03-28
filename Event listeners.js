// ============================================================
// event-listeners.js — Todos os Event Listeners da Aplicação
// Nenhum onclick inline no HTML. Tudo centralizado aqui.
// ============================================================

const EventListeners = (() => {

  function init() {
    _authListeners();
    _navigationListeners();
    _cartListeners();
    _checkoutListeners();
    _productListeners();
    _orderListeners();
    _adListeners();
    _modalListeners();
    _searchListeners();
    _adminListeners();
    console.log('✅ Event Listeners registrados.');
  }

  // ── Auth ──────────────────────────────────────────────────

  function _authListeners() {
    // Abrir modal de login
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-action="open-login"]')) {
        Utils.openModal('login-modal');
      }
    });

    // Submit login
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn  = loginForm.querySelector('[type="submit"]');
        const email = document.getElementById('login-email').value.trim();
        const pass  = document.getElementById('login-password').value;

        Utils.setButtonLoading(btn, true);
        const result = await Auth.login(email, pass);
        Utils.setButtonLoading(btn, false);

        if (result.success) {
          Utils.closeModal('login-modal');
          App.applyRole(result.profile);
        } else {
          Utils.showToast(`❌ ${result.error}`, 'error');
        }
      });
    }

    // Logout
    document.addEventListener('click', async (e) => {
      if (e.target.closest('[data-action="logout"]')) {
        if (confirm('Deseja realmente sair?')) {
          await Auth.logout();
          location.reload();
        }
      }
    });
  }

  // ── Navegação ─────────────────────────────────────────────

  function _navigationListeners() {
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-tab]');
      if (el) {
        e.preventDefault();
        Navigation.goTo(el.getAttribute('data-tab'));
      }
    });

    document.addEventListener('tabChange', (e) => {
      App.loadTab(e.detail.tab);
    });
  }

  // ── Carrinho ──────────────────────────────────────────────

  function _cartListeners() {
    // Adicionar ao carrinho
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.add-to-cart-btn');
      if (!btn || btn.disabled) return;
      Cart.addItem({
        id:     btn.dataset.id,
        name:   btn.dataset.name,
        price:  btn.dataset.price,
        vendor: btn.dataset.vendor,
        image:  btn.dataset.image,
      });
    });

    // Abrir / fechar carrinho
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-action="open-cart"]'))  Utils.openModal('cart-modal');
      if (e.target.closest('[data-action="close-cart"]')) Utils.closeModal('cart-modal');
    });

    // Controles de quantidade
    document.addEventListener('click', (e) => {
      const minus  = e.target.closest('.qty-btn--minus');
      const plus   = e.target.closest('.qty-btn--plus');
      const remove = e.target.closest('.cart-item__remove');

      if (minus) {
        const qtyEl = minus.nextElementSibling;
        Cart.updateQuantity(minus.dataset.id, parseInt(qtyEl.textContent, 10) - 1);
      }
      if (plus) {
        const qtyEl = plus.previousElementSibling;
        Cart.updateQuantity(plus.dataset.id, parseInt(qtyEl.textContent, 10) + 1);
      }
      if (remove) {
        Cart.removeItem(remove.dataset.id);
      }
    });
  }

  // ── Checkout ──────────────────────────────────────────────

  function _checkoutListeners() {
    // Abrir checkout
    document.addEventListener('click', (e) => {
      if (!e.target.closest('[data-action="open-checkout"]')) return;
      if (Cart.isEmpty()) {
        Utils.showToast('❌ Carrinho vazio!', 'error');
        return;
      }
      Utils.closeModal('cart-modal');
      Utils.openModal('checkout-modal');
      App.renderCheckoutSummary();
    });

    // Submit checkout
    const checkoutForm = document.getElementById('checkout-form');
    if (checkoutForm) {
      checkoutForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = checkoutForm.querySelector('[type="submit"]');
        Utils.setButtonLoading(btn, true);

        const result = await Orders.checkout({
          name:           document.getElementById('checkout-name').value,
          phone:          document.getElementById('checkout-phone').value,
          email:          document.getElementById('checkout-email')?.value || '',
          course:         document.getElementById('checkout-course')?.value || '',
          payment_method: document.getElementById('checkout-payment')?.value || 'pix',
        });

        Utils.setButtonLoading(btn, false);

        if (result.success) {
          Utils.closeModal('checkout-modal');
          checkoutForm.reset();
        }
      });
    }
  }

  // ── Produtos ──────────────────────────────────────────────

  function _productListeners() {
    // Abrir modal novo produto
    document.addEventListener('click', (e) => {
      if (!e.target.closest('[data-action="new-product"]')) return;
      const f = document.getElementById('product-form');
      if (f) { f.reset(); delete f.dataset.editId; }
      const title = document.getElementById('product-modal-title');
      if (title) title.textContent = 'Novo Produto';
      Utils.openModal('product-modal');
    });

    // Submit produto (criar ou editar)
    const productForm = document.getElementById('product-form');
    if (productForm) {
      productForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = productForm.querySelector('[type="submit"]');
        const id  = productForm.dataset.editId;

        const payload = {
          name:        document.getElementById('product-name').value,
          description: document.getElementById('product-description').value,
          price:       document.getElementById('product-price').value,
          stock:       document.getElementById('product-stock').value,
          category:    document.getElementById('product-category').value,
          image_url:   document.getElementById('product-image').value,
        };

        Utils.setButtonLoading(btn, true);
        const result = id
          ? await Products.update(id, payload)
          : await Products.create(payload);
        Utils.setButtonLoading(btn, false);

        if (result.success) {
          Utils.closeModal('product-modal');
          productForm.reset();
          delete productForm.dataset.editId;
          App.reloadProductsTab();
        }
      });
    }

    // Editar produto
    document.addEventListener('click', async (e) => {
      const btn = e.target.closest('.edit-product-btn');
      if (!btn) return;

      const { data } = await SupabaseWrapper.getClient()
        .from('products').select('*').eq('id', btn.dataset.id).single();
      if (!data) return;

      ['name', 'description', 'price', 'stock', 'category'].forEach(k => {
        const el = document.getElementById(`product-${k}`);
        if (el) el.value = data[k] ?? '';
      });
      const imgEl = document.getElementById('product-image');
      if (imgEl) imgEl.value = data.image_url || '';

      const f = document.getElementById('product-form');
      f.dataset.editId = data.id;

      const title = document.getElementById('product-modal-title');
      if (title) title.textContent = 'Editar Produto';
      Utils.openModal('product-modal');
    });

    // Toggle status
    document.addEventListener('click', async (e) => {
      const btn = e.target.closest('.toggle-status-btn');
      if (!btn) return;
      const r = await Products.toggleStatus(btn.dataset.id, btn.dataset.status);
      if (r.success) App.reloadProductsTab();
    });

    // Deletar produto
    document.addEventListener('click', async (e) => {
      const btn = e.target.closest('.delete-product-btn');
      if (!btn) return;
      const r = await Products.remove(btn.dataset.id);
      if (r.success) App.reloadProductsTab();
    });
  }

  // ── Pedidos ───────────────────────────────────────────────

  function _orderListeners() {
    // Mudar status via select
    document.addEventListener('change', async (e) => {
      const sel = e.target.closest('.order-status-select');
      if (sel) await Orders.updateStatus(sel.dataset.id, sel.value);
    });

    // Exportar CSV
    document.addEventListener('click', async (e) => {
      if (!e.target.closest('[data-action="export-orders"]')) return;
      const orders = Auth.isSupreme()
        ? await Orders.fetchAll()
        : await Orders.fetchMine();
      Orders.exportCSV(orders);
    });

    // Follow-up WhatsApp
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.followup-btn');
      if (!btn) return;
      const row   = btn.closest('tr');
      const order = {
        customer_name:  row.querySelector('[data-customer-name]')?.dataset.customerName  || '',
        customer_phone: row.querySelector('[data-customer-phone]')?.dataset.customerPhone || '',
        product_name:   row.querySelector('[data-product-name]')?.dataset.productName    || '',
        status:         btn.dataset.status || '',
      };
      const link = OrderManagement.generateFollowUpLink(order);
      window.open(link, '_blank');
    });
  }

  // ── Anúncios ──────────────────────────────────────────────

  function _adListeners() {
    // Clicar no banner → expandir
    document.addEventListener('click', async (e) => {
      const banner = e.target.closest('.ad-banner');
      if (!banner) return;

      if (banner.dataset.id) await Ads.registerClick(banner.dataset.id);

      const imgEl   = document.getElementById('ad-full-image');
      const titleEl = document.getElementById('ad-full-title');
      const descEl  = document.getElementById('ad-full-desc');
      const linkEl  = document.getElementById('ad-full-link');

      if (imgEl)   imgEl.src            = banner.dataset.adImg   || '';
      if (titleEl) titleEl.textContent  = banner.dataset.adTitle || '';
      if (descEl)  descEl.textContent   = banner.dataset.adDesc  || '';
      if (linkEl) {
        const lnk = banner.dataset.adLink;
        if (lnk) { linkEl.href = lnk; linkEl.style.display = 'inline-flex'; }
        else        linkEl.style.display = 'none';
      }

      Utils.openModal('ad-fullscreen-modal');
    });

    // Abrir modal novo anúncio
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-action="new-ad"]')) {
        const f = document.getElementById('ad-form');
        if (f) f.reset();
        Utils.openModal('ad-modal');
      }
    });

    // Submit anúncio
    const adForm = document.getElementById('ad-form');
    if (adForm) {
      adForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = adForm.querySelector('[type="submit"]');
        Utils.setButtonLoading(btn, true);
        const result = await Ads.create({
          title:       document.getElementById('ad-title').value,
          description: document.getElementById('ad-description').value,
          image_url:   document.getElementById('ad-image').value,
          link:        document.getElementById('ad-link').value,
        });
        Utils.setButtonLoading(btn, false);
        if (result.success) {
          adForm.reset();
          Utils.closeModal('ad-modal');
          App.loadTab('ads');
        }
      });
    }

    // Duplicar anúncio
    document.addEventListener('click', async (e) => {
      const btn = e.target.closest('.duplicate-ad-btn');
      if (!btn) return;
      const r = await Ads.duplicate(btn.dataset.id);
      if (r.success) App.loadTab('ads');
    });

    // Toggle status anúncio
    document.addEventListener('click', async (e) => {
      const btn = e.target.closest('.toggle-ad-btn');
      if (!btn) return;
      const newStatus = btn.dataset.status === 'active' ? 'paused' : 'active';
      const r = await Ads.updateStatus(btn.dataset.id, newStatus);
      if (r.success) App.loadTab('ads');
    });

    // Deletar anúncio
    document.addEventListener('click', async (e) => {
      const btn = e.target.closest('.delete-ad-btn');
      if (!btn) return;
      const r = await Ads.remove(btn.dataset.id);
      if (r.success) App.loadTab('ads');
    });
  }

  // ── Modais ────────────────────────────────────────────────

  function _modalListeners() {
    document.addEventListener('click', (e) => {
      if (e.target.classList.contains('modal__overlay')) Utils.closeAllModals();
      if (e.target.closest('[data-modal-close]')) Utils.closeAllModals();
    });

    // Fechar com ESC
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') Utils.closeAllModals();
    });
  }

  // ── Busca e Filtros ───────────────────────────────────────

  function _searchListeners() {
    const searchInput = document.getElementById('market-search');
    if (searchInput) {
      searchInput.addEventListener('input', Utils.debounce(async (e) => {
        Storage.saveLastSearch(e.target.value);
        await App.loadMarket({ search: e.target.value });
      }, 400));
    }

    document.addEventListener('change', async (e) => {
      const sel = e.target.closest('#category-filter');
      if (sel) await App.loadMarket({ category: sel.value });
    });
  }

  // ── Admin ─────────────────────────────────────────────────

  function _adminListeners() {
    // Toggle status vendedor
    document.addEventListener('click', async (e) => {
      const btn = e.target.closest('.toggle-seller-btn');
      if (!btn) return;
      await Admin.toggleSellerStatus(btn.dataset.id, btn.dataset.status);
    });
  }

  return { init };
})();

if (typeof window !== 'undefined') window.EventListeners = EventListeners;