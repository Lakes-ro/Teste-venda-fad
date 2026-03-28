// ============================================================
// sw.js — Service Worker v4: limpa caches antigos
// ============================================================

const CACHE_NAME = 'marketplace-v4.0';

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/css/style.css',
  '/css/sidebar.css',
  '/css/bottom-nav.css',
  '/css/modals.css',
  '/css/store-status.css',
  '/css/style-vitrine.css',
  '/css/responsive.css',
  '/JS/config.js',
  '/JS/wrapper.js',
  '/JS/store-status.js',
  '/JS/utils.js',
  '/JS/storage.js',
  '/JS/auth.js',
  '/JS/cart.js',
  '/JS/products.js',
  '/JS/orders.js',
  '/JS/order-management.js',
  '/JS/ads.js',
  '/JS/bi.js',
  '/JS/navigation.js',
  '/JS/tenants.js',
  '/JS/admin.js',
  '/JS/admin-warnings.js',
  '/JS/event-listeners.js',
  '/JS/app.js',
];

// ── Install: pré-cachear assets estáticos ────────────────

self.addEventListener('install', (event) => {
  console.log('[SW] Instalando marketplace-v4.0...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(STATIC_ASSETS))
      .then(() => self.skipWaiting())
      .catch(err => console.warn('[SW] Falha ao pré-cachear:', err.message))
  );
});

// ── Activate: deletar TODOS os caches antigos ────────────

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then(cacheNames => Promise.all(
        cacheNames
          .filter(name => name !== CACHE_NAME)
          .map(name => {
            console.log('[SW] Deletando cache antigo:', name);
            return caches.delete(name);
          })
      ))
      .then(() => {
        console.log('[SW] marketplace-v4.0 ativo. Caches antigos removidos.');
        return self.clients.claim();
      })
  );
});

// ── Fetch: estratégias por tipo de recurso ────────────────

self.addEventListener('fetch', (event) => {
  const url = event.request.url;
  const req = event.request;

  // Supabase API: sempre rede, nunca cache
  if (url.includes('supabase.co')) {
    event.respondWith(fetch(req));
    return;
  }

  // CDN externas (supabase-js, etc): cache first
  if (url.includes('cdn.jsdelivr.net') || url.includes('cdnjs.cloudflare.com')) {
    event.respondWith(
      caches.match(req).then(cached => cached || fetch(req).then(res => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then(c => c.put(req, clone));
        return res;
      }))
    );
    return;
  }

  // JS e CSS: Network first (para receber atualizações), fallback cache
  if (url.endsWith('.js') || url.endsWith('.css')) {
    event.respondWith(
      fetch(req)
        .then(res => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, clone));
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // HTML: Network first
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Imagens e outros: Cache first, fallback rede
  event.respondWith(
    caches.match(req).then(cached => cached || fetch(req))
  );
});

// ── Mensagens do cliente ──────────────────────────────────

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});