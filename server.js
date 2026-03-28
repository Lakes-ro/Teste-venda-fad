// js/server.js - Backend CommonJS
// Fixed and cleaned as base, now modularized with routes

const express = require('express');
const path = require('path');
const session = require('express-session');
const expressLayouts = require('express-ejs-layouts');
const fs = require('fs');

const app = express();

// === CONFIGURAÇÃO DO SERVIDOR ===
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// === CONFIGURAÇÃO DE VIEWS (EJS) ===
// Setting views from the root of the project as in previous context
app.set('views', path.join(__dirname, '..')); 
app.set('view engine', 'ejs');
app.use(expressLayouts);
app.set('layout', path.join('views', 'layouts', 'full-width')); // Assuming layout structure from context

// === MELHORIA: ATIVAÇÃO DO PWA MANIFEST ===
// PRD Requirements
app.get('/manifest.json', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'manifest.json'));
});

// Arquivos Estáticos (MODULARIZED `js/` folder)
app.use(express.static(path.join(__dirname, '..')));
app.use('/js', express.static(path.join(__dirname))); // Frontend scripts served from `js/` directory

// === CONFIGURAÇÃO DA SESSÃO (FIXED WITH DEFAULT IN DEV) ===
// Assuming SESSION_SECRET in env for prod as per PRD but default for now
const SESSION_SECRET = process.env.SESSION_SECRET;

app.use(session({
  secret: SESSION_SECRET || 'dev_secret_mude_em_producao',
  resave: true, 
  saveUninitialized: true
}));

// === CARREGAMENTO DE TENANTS (JSON) ===
const TENANTS_FILE_PATH = path.join(__dirname, '..', 'tenants.json');
let tenantsData;

try {
  tenantsData = JSON.parse(fs.readFileSync(TENANTS_FILE_PATH, 'utf-8'));
  console.log('✅ Dados de inquilinos carregados.');
} catch (e) {
  console.error(`❌ Erro crítico ao ler inquilinos em ${TENANTS_FILE_PATH}.`, e);
  tenantsData = { tenants: {} }; // Empty cache
}

// === MIDDLEWARE DE TENANT (MULTI-INQUILINO) ===
app.use((req, res, next) => {
  // Identify tenant by subdomain (loja1.dominio.com -> loja1)
  let tenantKey = req.subdomains[0] || 'central';

  if (!tenantsData.tenants[tenantKey]) {
    tenantKey = 'central';
  }

  req.tenant = tenantsData.tenants[tenantKey];
  next();
});

// === MIDDLEWARE DE AUTENTICAÇÃO (Sênior Pleno) ===
// Protection by role, frictionless, separation of concerns
const checkAuth = (req, res, next) => {
  if (req.session.seller) {
    next();
  } else {
    if (req.path.startsWith('/api') || req.path.startsWith('/vendedor') || req.path.startsWith('/dashboard')) {
       // Return visual feedback in PRD for JSON requests
       return res.status(401).send('🛑 Acesso não autorizado. Por favor, faça login como vendedor.');
    }
    res.redirect('/login');
  }
};

// === IMPORTAÇÃO DE ROTAS ===
const authRouter = require('../routes/auth.js');
const tenantsRouter = require('../routes/tenants.js');
const ordersRouter = require('../routes/orders.js');
const appRouter = require('../routes/app.js');
const biRouter = require('../routes/bi.js');

// === DEFINIÇÃO DE ROTAS PÚBLICAS OU PROTEGIDAS ===

// frictionless vitrine for comprador (PRD)
app.get('/', (req, res) => {
  res.render('inicio', { // Single semantic `inicio` view
    tenant: req.tenant,
    currentTab: 'vitrine'
  });
});

app.get('/app', (req, res) => {
  res.render('app', {
    tenant: req.tenant,
    currentTab: 'app'
  });
});

app.get('/login', (req, res) => {
  res.render('login', { tenant: req.tenant });
});

// Proteção por Role Vendedor/Admin (PRD)
app.get('/vendedor', checkAuth, (req, res) => {
  res.render('vendedor', {
    tenant: req.tenant,
    currentTab: 'vendedor'
  });
});

app.use('/api/auth', authRouter);
app.use('/api/tenants', tenantsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/dashboard', biRouter);

// === INICIALIZAÇÃO DO SERVIDOR ===
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ Servidor Maestral rodando na porta ${PORT}`);
  console.log(`🔗 URL: http://localhost:${PORT}`);
});