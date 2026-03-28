// ============================================================
// ads.js — Gestão de Anúncios, schema adaptativo
// ============================================================

const Ads = (() => {
  const sb = () => SupabaseWrapper.getClient();

  let _adCols = null;

  async function _getCols() {
    if (_adCols) return _adCols;
    try {
      const { data } = await sb().from('ads').select('*').limit(1);
      _adCols = data?.length
        ? Object.keys(data[0])
        : ['id','owner_id','title','description','image_url','link','created_at'];
    } catch {
      _adCols = ['id','owner_id','title','description','image_url','link','created_at'];
    }
    console.log('📣 Colunas de ads:', _adCols);
    return _adCols;
  }

  function _hasCol(cols, name) { return cols.includes(name); }

  // ── Buscar ativos (público) ───────────────────────────────

  async function fetchActive() {
    try {
      const cols  = await _getCols();
      let   query = sb().from('ads').select('*');

      if (_hasCol(cols, 'status')) {
        query = query.eq('status', 'active');
      }

      query = query.order('created_at', { ascending: false });
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    } catch (err) {
      console.error('❌ Ads.fetchActive:', err.message);
      return [];
    }
  }

  // ── Buscar próprios (vendedor) ────────────────────────────

  async function fetchMine() {
    if (!Auth.isLoggedIn()) return [];
    try {
      const { data, error } = await sb()
        .from('ads')
        .select('*')
        .eq('owner_id', Auth.getCurrentUser().id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    } catch (err) {
      console.error('❌ Ads.fetchMine:', err.message);
      return [];
    }
  }

  // ── Buscar todos (admin) ──────────────────────────────────

  async function fetchAll() {
    if (!Auth.isSupreme()) return [];
    try {
      const { data, error } = await sb()
        .from('ads')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    } catch (err) {
      console.error('❌ Ads.fetchAll:', err.message);
      return [];
    }
  }

  // ── Criar anúncio ─────────────────────────────────────────

  async function create(adData) {
    try {
      const cols    = await _getCols();
      const payload = {
        owner_id:    Auth.getCurrentUser()?.id || null,
        title:       adData.title.trim(),
        description: adData.description?.trim() || '',
        image_url:   adData.image_url || null,
        link:        adData.link?.trim() || null,
      };

      if (_hasCol(cols, 'status'))      payload.status      = APP_CONFIG.adStatus.PAUSED;
      if (_hasCol(cols, 'click_count')) payload.click_count = 0;

      const { data, error } = await sb()
        .from('ads')
        .insert([payload])
        .select()
        .single();
      if (error) throw error;

      Utils.showToast('✅ Anúncio criado! Ative quando quiser.', 'success');
      return { success: true, data };
    } catch (err) {
      Utils.showToast(`❌ ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }

  // ── Duplicar (Reutilizar) ─────────────────────────────────

  async function duplicate(adId) {
    try {
      const cols = await _getCols();
      const { data: orig, error } = await sb()
        .from('ads').select('*').eq('id', adId).single();
      if (error) throw error;

      const copy = {
        owner_id:    Auth.getCurrentUser()?.id || orig.owner_id,
        title:       `${orig.title} (Cópia)`,
        description: orig.description,
        image_url:   orig.image_url,
        link:        orig.link,
      };
      if (_hasCol(cols, 'status'))      copy.status      = APP_CONFIG.adStatus.PAUSED;
      if (_hasCol(cols, 'click_count')) copy.click_count = 0;

      const { data, error: e2 } = await sb()
        .from('ads').insert([copy]).select().single();
      if (e2) throw e2;

      Utils.showToast('✅ Anúncio duplicado!', 'success');
      return { success: true, data };
    } catch (err) {
      Utils.showToast(`❌ ${err.message}`, 'error');
      return { success: false };
    }
  }

  // ── Atualizar status ──────────────────────────────────────

  async function updateStatus(adId, status) {
    try {
      const cols = await _getCols();
      if (!_hasCol(cols, 'status')) {
        Utils.showToast('ℹ️ Coluna status não existe nesta tabela.', 'warning');
        return { success: false };
      }
      const { error } = await sb().from('ads').update({ status }).eq('id', adId);
      if (error) throw error;
      Utils.showToast('✅ Status atualizado!', 'success');
      return { success: true };
    } catch (err) {
      Utils.showToast(`❌ ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }

  // ── Registrar clique ──────────────────────────────────────

  async function registerClick(adId) {
    try {
      const cols = await _getCols();
      if (!_hasCol(cols, 'click_count')) return;
      const { data } = await sb().from('ads').select('click_count').eq('id', adId).single();
      if (data) {
        await sb()
          .from('ads')
          .update({ click_count: (data.click_count || 0) + 1 })
          .eq('id', adId);
      }
    } catch { /* silencioso */ }
  }

  // ── Remover ───────────────────────────────────────────────

  async function remove(adId) {
    if (!confirm('Remover este anúncio?')) return { success: false };
    try {
      const { error } = await sb().from('ads').delete().eq('id', adId);
      if (error) throw error;
      Utils.showToast('✅ Anúncio removido.', 'success');
      return { success: true };
    } catch (err) {
      Utils.showToast(`❌ ${err.message}`, 'error');
      return { success: false };
    }
  }

  // ── Render banner (vitrine, clicável → modal) ─────────────

  function renderBanner(ad) {
    if (!ad.image_url) return '';
    const safe = Utils.sanitizeText(ad.title || '');
    const desc = Utils.sanitizeText(ad.description || '');

    return `
      <div class="ad-banner"
           data-id="${ad.id}"
           data-ad-title="${safe}"
           data-ad-img="${ad.image_url}"
           data-ad-desc="${desc}"
           data-ad-link="${ad.link || ''}">
        <img src="${ad.image_url}" alt="${safe}" class="ad-banner__image" loading="lazy"
             onerror="this.closest('.ad-banner').style.display='none'">
        <div class="ad-banner__overlay">
          <span class="ad-banner__title">${safe}</span>
          <span class="ad-banner__hint">Toque para ver →</span>
        </div>
      </div>`;
  }

  // ── Render linha de gerenciamento ─────────────────────────

  function renderAdRow(ad) {
    const hasStatus = ad.status !== undefined;
    const statusMap = { active: 'success', paused: 'warning', archived: 'default' };
    const labelMap  = { active: 'Ativo', paused: 'Pausado', archived: 'Arquivado' };
    const cls   = statusMap[ad.status] || 'default';
    const label = labelMap[ad.status]  || (hasStatus ? ad.status : '—');

    return `
      <tr data-id="${ad.id}">
        <td>${Utils.sanitizeText(ad.title || '')}</td>
        <td><span class="badge badge--${cls}">${label}</span></td>
        <td>${ad.click_count ?? '—'}</td>
        <td>${Utils.formatDate(ad.created_at)}</td>
        <td>
          <div class="table-actions">
            <zbutton class="btn btn--sm btn--secondary duplicate-ad-btn" data-id="${ad.id}">🔁 Reutilizar</button>
            ${hasStatus
              ? `<button class="btn btn--sm btn--toggle toggle-ad-btn"
                   data-id="${ad.id}" data-status="${ad.status || 'paused'}">
                   ${ad.status === 'active' ? '⏸ Pausar' : '▶ Ativar'}
                 </button>`
              : ''}
            <button class="btn btn--sm btn--danger delete-ad-btn" data-id="${ad.id}">🗑</button>
          </div>
        </td>
      </tr>`;
  }

  return {
    fetchActive, fetchMine, fetchAll,
    create, duplicate, updateStatus,
    registerClick, remove,
    renderBanner, renderAdRow,
  };
})();

if (typeof window !== 'undefined') window.Ads = Ads;