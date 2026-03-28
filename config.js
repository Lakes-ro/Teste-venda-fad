
  // ============================================================
// config.js — Configurações Globais do Sistema
// ============================================================

const APP_CONFIG = {
  supabase: {
       url: 'https://dkzbpevakiiwzuimzftz.supabase.co',      
    anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRremJwZXZha2lpd3p1aW16ZnR6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkxNTc4NDgsImV4cCI6MjA4NDczMzg0OH0.GgDQz3KR2x1vupLWPSd7gU9lLXNCjBAaFXEM6IADYWY',                // ← SUBSTITUA
  },
  app: {
    name:     'Marketplace',
    version:  '1.0.0',
    timezone: 'America/Sao_Paulo',
  },
  sabbath: {
    nightStart:          0,  // 00:00
    nightEnd:            6,  // 06:00
    fridayBlockHour:     18,
    saturdayReleaseHour: 18,
  },
  ghost: {
    durationHours: 4,
  },
  roles: {
    SUPREME: 'supreme',
    SELLER:  'seller',
    CLIENT:  'client',
  },
  orderStatus: {
    PENDING:   'pending',
    PAID:      'paid',
    SHIPPED:   'shipped',
    DELIVERED: 'delivered',
    CANCELLED: 'cancelled',
  },
  productStatus: {
    ACTIVE:   'active',
    INACTIVE: 'inactive',
  },
  adStatus: {
    ACTIVE:   'active',
    PAUSED:   'paused',
    ARCHIVED: 'archived',
  },
};

if (typeof window !== 'undefined') window.APP_CONFIG = APP_CONFIG;