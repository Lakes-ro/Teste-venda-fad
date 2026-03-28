// ============================================================
// navigation.js — Sistema de Navegação e Roteamento
// ============================================================

const Navigation = (() => {
  let currentTab = 'market';
  let currentRole = 'public';

  /**
   * Inicializa o sistema de navegação
   */
  function init(role = 'public') {
    try {
      currentRole = role;
      console.log(`🔧 Navigation inicializado: role=${role}`);
      
      // Atualizar UI baseado no role
      _updateNavByRole(role);
      
      // Ir para tab padrão
      goTo('market');
    } catch (error) {
      console.error('❌ Erro ao inicializar Navigation:', error);
    }
  }

  /**
   * Navegar para uma aba específica
   */
  function goTo(tab) {
    try {
      if (!tab) {
        console.warn('⚠️ Tab não especificada');
        return;
      }

      currentTab = tab;
      console.log(`📍 Navegando para: ${tab}`);

      // Atualizar UI - remover ativo de todos
      document.querySelectorAll('[data-tab]').forEach(el => {
        el.classList.remove('active');
      });

      // Ativar tab selecionado
      const activeTab = document.querySelector(`[data-tab="${tab}"]`);
      if (activeTab) {
        activeTab.classList.add('active');
      }

      // Mostrar/ocultar conteúdo
      document.querySelectorAll('[data-tab-content]').forEach(el => {
        const content = el.getAttribute('data-tab-content');
        if (content === tab) {
          el.classList.remove('hidden');
          el.style.display = 'block';
        } else {
          el.classList.add('hidden');
          el.style.display = 'none';
        }
      });

      // Disparar evento customizado
      const event = new CustomEvent('tabChange', {
        detail: { tab, role: currentRole }
      });
      document.dispatchEvent(event);

    } catch (error) {
      console.error(`❌ Erro ao navegar para ${tab}:`, error);
    }
  }

  /**
   * Atualizar navegação baseado no role
   */
  function _updateNavByRole(role) {
    try {
      const navContainer = document.getElementById('main-nav');
      if (!navContainer) return;

      // Mostrar/ocultar abas baseado no role
      const tabs = {
        public: ['market'],
        client: ['market', 'pedidos', 'perfil'],
        seller: ['market', 'estoque', 'pedidos', 'anuncios', 'dashboard'],
        supreme: ['market', 'estoque', 'pedidos', 'anuncios', 'dashboard', 'vendedores', 'produtos'],
      };

      const visibleTabs = tabs[role] || tabs.public;

      document.querySelectorAll('[data-tab]').forEach(tab => {
        const tabName = tab.getAttribute('data-tab');
        if (visibleTabs.includes(tabName)) {
          tab.classList.remove('hidden');
          tab.style.display = '';
        } else {
          tab.classList.add('hidden');
          tab.style.display = 'none';
        }
      });

    } catch (error) {
      console.error('❌ Erro ao atualizar nav por role:', error);
    }
  }

  /**
   * Atualizar informações do usuário na UI
   */
  function updateUserInfo(profile) {
    try {
      if (!profile) return;

      console.log(`👤 Usuário atualizado: ${profile.full_name || profile.email}`);

      // Atualizar nome do usuário
      const nameEl = document.getElementById('user-name');
      if (nameEl) {
        nameEl.textContent = profile.full_name || profile.email || 'Usuário';
      }

      // Atualizar role do usuário
      const roleEl = document.getElementById('user-role');
      if (roleEl) {
        const roleLabel = {
          supreme: 'Administrador',
          seller: 'Vendedor',
          client: 'Cliente',
          public: 'Visitante'
        };
        roleEl.textContent = roleLabel[profile.role] || profile.role;
      }

      // Atualizar avatar se existir
      const avatarEl = document.getElementById('user-avatar');
      if (avatarEl && profile.avatar_url) {
        avatarEl.src = profile.avatar_url;
      }

    } catch (error) {
      console.error('❌ Erro ao atualizar informações do usuário:', error);
    }
  }

  /**
   * Obter tab atual
   */
  function getCurrentTab() {
    return currentTab;
  }

  /**
   * Obter role atual
   */
  function getCurrentRole() {
    return currentRole;
  }

  /**
   * Limpar navegação (ao logout)
   */
  function cleanup() {
    try {
      currentTab = 'market';
      currentRole = 'public';
      console.log('🧹 Navigation limpado');
    } catch (error) {
      console.error('❌ Erro ao limpar Navigation:', error);
    }
  }

  return {
    init,
    goTo,
    updateUserInfo,
    getCurrentTab,
    getCurrentRole,
    cleanup,
  };
})();

if (typeof window !== 'undefined') window.Navigation = Navigation;

console.log('✅ navigation.js carregado');