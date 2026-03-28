// ============================================================
// auth.js — Autenticação completa (Login, Logout, Sessão, Roles)
// ============================================================

const Auth = (() => {
  let _currentUser    = null;
  let _currentProfile = null;

  // ── Getters ───────────────────────────────────────────────

  function getCurrentUser()    { return _currentUser; }
  function getCurrentProfile() { return _currentProfile; }
  function getRole()           { return _currentProfile?.role || null; }
  function isSupreme()         { return getRole() === APP_CONFIG.roles.SUPREME; }
  function isSeller()          { return getRole() === APP_CONFIG.roles.SELLER; }
  function isClient()          { return getRole() === APP_CONFIG.roles.CLIENT; }
  function isLoggedIn()        { return !!_currentUser; }

  // ── Carregar Perfil ───────────────────────────────────────

  async function loadProfile(userId) {
    const sb = SupabaseWrapper.getClient();
    try {
      const { data, error } = await sb
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      if (error) throw error;
      _currentProfile = data;
      return data;
    } catch (err) {
      console.error('❌ Erro ao carregar perfil:', err.message);
      return null;
    }
  }

  // ── Login ─────────────────────────────────────────────────

  async function login(email, password) {
    const sb = SupabaseWrapper.getClient();
    try {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      _currentUser = data.user;
      await loadProfile(data.user.id);
      console.log(`✅ Login: ${email} | role: ${getRole()}`);
      return { success: true, profile: _currentProfile };
    } catch (err) {
      console.error('❌ Falha no login:', err.message);
      return { success: false, error: err.message };
    }
  }

  // ── Logout ────────────────────────────────────────────────

  async function logout() {
    const sb = SupabaseWrapper.getClient();
    try {
      await sb.auth.signOut();
      _currentUser    = null;
      _currentProfile = null;
      Storage.clearAll();
      console.log('✅ Logout realizado.');
      return true;
    } catch (err) {
      console.error('❌ Erro no logout:', err.message);
      return false;
    }
  }

  // ── Restaurar Sessão ──────────────────────────────────────

  async function restoreSession() {
    const sb = SupabaseWrapper.getClient();
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (!session) return null;
      _currentUser = session.user;
      await loadProfile(session.user.id);
      console.log(`✅ Sessão restaurada: ${_currentProfile?.role}`);
      return _currentProfile;
    } catch (err) {
      console.error('❌ Erro ao restaurar sessão:', err.message);
      return null;
    }
  }

  // ── Criar vendedor (apenas admin supremo) ────────────────

  async function createSellerAccount(email, password, fullName, phone) {
    if (!isSupreme()) return { success: false, error: 'Permissão negada.' };
    const sb = SupabaseWrapper.getClient();
    try {
      const { data, error } = await sb.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (error) throw error;

      const { error: profileError } = await sb
        .from('profiles')
        .insert([{
          id:        data.user.id,
          email,
          full_name: fullName,
          phone,
          role:      APP_CONFIG.roles.SELLER,
          status:    'active',
        }]);
      if (profileError) throw profileError;

      Utils.showToast(`✅ Vendedor ${fullName} criado!`, 'success');
      return { success: true };
    } catch (err) {
      console.error('❌ Erro ao criar vendedor:', err.message);
      return { success: false, error: err.message };
    }
  }

  // ── Alterar Status do Vendedor ────────────────────────────

  async function updateSellerStatus(sellerId, status) {
    if (!isSupreme()) return { success: false, error: 'Permissão negada.' };
    const sb = SupabaseWrapper.getClient();
    try {
      const update = { status };
      // Tentar com updated_at — ignorar se coluna não existir
      try { update.updated_at = new Date().toISOString(); } catch {}

      const { error } = await sb
        .from('profiles')
        .update(update)
        .eq('id', sellerId);
      if (error) throw error;
      Utils.showToast('✅ Status do vendedor atualizado!', 'success');
      return { success: true };
    } catch (err) {
      Utils.showToast(`❌ ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }

  // ── Alterar Senha ─────────────────────────────────────────

  async function updatePassword(newPassword) {
    const sb = SupabaseWrapper.getClient();
    try {
      const { error } = await sb.auth.updateUser({ password: newPassword });
      if (error) throw error;
      Utils.showToast('✅ Senha alterada!', 'success');
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  // ── Listener de mudança de estado ────────────────────────

  function onAuthStateChange(callback) {
    const sb = SupabaseWrapper.getClient();
    sb.auth.onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session) {
        _currentUser = session.user;
        await loadProfile(session.user.id);
      } else if (event === 'SIGNED_OUT') {
        _currentUser    = null;
        _currentProfile = null;
      }
      callback(event, _currentProfile);
    });
  }

  return {
    getCurrentUser,
    getCurrentProfile,
    getRole,
    isSupreme,
    isSeller,
    isClient,
    isLoggedIn,
    login,
    logout,
    restoreSession,
    createSellerAccount,
    updateSellerStatus,
    updatePassword,
    onAuthStateChange,
    loadProfile,
  };
})();

if (typeof window !== 'undefined') window.Auth = Auth;