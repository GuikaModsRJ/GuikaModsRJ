  const { supabaseUrl, supabaseAnonKey: supabaseKey } = window.GuikaConfig;
  const _supabase = window.supabase.createClient(supabaseUrl, supabaseKey, {
    auth: { storageKey: "guika_admin_session" }
  });

  // Variáveis de Autenticação
  const loginDiv = document.getElementById("login");
  const adminDiv = document.getElementById("admin");
  const emailInput = document.getElementById("email");
  const senhaInput = document.getElementById("senha");
  const erroMsg = document.getElementById("erro");
  const btnEntrar = document.getElementById("btnEntrar");
  const btnSair = document.getElementById("btnSair");

  btnEntrar.addEventListener("click", async () => {
    const rateLimitMsg = verificarRateLimitLogin();
    if (rateLimitMsg) {
      erroMsg.innerText = rateLimitMsg;
      erroMsg.style.display = "block";
      return;
    }

    btnEntrar.textContent = "Acessando...";
    btnEntrar.disabled = true;

    const { data, error } = await _supabase.auth.signInWithPassword({
      email: emailInput.value,
      password: senhaInput.value,
    });

    if (error) {
      registrarFalhaLogin();
      erroMsg.innerText = "Não foi possível entrar. Verifique as credenciais e tente novamente.";
      erroMsg.style.display = "block";
      btnEntrar.textContent = "Acessar Painel";
      btnEntrar.disabled = false;
    } else {
      GuikaStorage.session.removeItem('admin_login_tentativas');
      location.reload();
    }
  });

  // Enter para logar
  senhaInput.addEventListener("keydown", (e) => { if (e.key === "Enter") btnEntrar.click(); });
  emailInput.addEventListener("keydown", (e) => { if (e.key === "Enter") btnEntrar.click(); });

  // Botão de Sair
  btnSair.addEventListener("click", async () => {
      await _supabase.auth.signOut();
      location.reload();
  });

  // A interface consulta a função do usuário no banco. A autorização definitiva
  // de cada operação deve continuar sendo garantida pelas políticas RLS.
  async function isAdmin(userId) {
    if (!userId) return false;
    const { data, error } = await _supabase
      .from('perfis')
      .select('is_admin')
      .eq('id', userId)
      .maybeSingle();
    if (error) {
      console.error('Não foi possível confirmar a permissão administrativa:', error);
      return false;
    }
    return data?.is_admin === true;
  }

  // Rate limiting no login: máx 5 tentativas em 5 minutos
  function verificarRateLimitLogin() {
    const LIMITE = 5;
    const JANELA_MS = 5 * 60 * 1000;
    const agora = Date.now();
    let historico = JSON.parse(GuikaStorage.session.getItem('admin_login_tentativas') || '[]');
    historico = historico.filter(t => agora - t < JANELA_MS);
    if (historico.length >= LIMITE) {
      const espera = Math.ceil((historico[0] + JANELA_MS - agora) / 60000);
      return `Muitas tentativas. Aguarde ${espera} minuto(s).`;
    }
    return null;
  }

  function registrarFalhaLogin() {
    const agora = Date.now();
    const historico = JSON.parse(GuikaStorage.session.getItem('admin_login_tentativas') || '[]')
      .filter(t => agora - t < 5 * 60 * 1000);
    historico.push(agora);
    GuikaStorage.session.setItem('admin_login_tentativas', JSON.stringify(historico));
  }

  async function checkUser() {
      const { data: { user } } = await _supabase.auth.getUser();
      const autorizado = user ? await isAdmin(user.id) : false;
      if (user && autorizado) {
          loginDiv.classList.add('is-hidden');
          adminDiv.classList.remove('is-hidden');
          const label = document.getElementById("adminEmailLabel");
          if(label) label.textContent = "Logado como: " + user.email;
          carregarMods();
          carregarMensagens();
      } else {
          if (user) {
              // Logado mas não é admin — faz logout e mostra erro
              await _supabase.auth.signOut();
              erroMsg.innerText = "Acesso negado. Você não tem permissão de administrador.";
              erroMsg.style.display = "block";
          }
          loginDiv.classList.remove('is-hidden');
          adminDiv.classList.add('is-hidden');
      }
  }

  // --- LÓGICA DO PAINEL ADMIN COMPLETA ---
  const form = document.getElementById("modForm");
  const listaMods = document.getElementById("listaMods");
  const paginacaoControls = document.getElementById("paginacaoControls");
  const btnPrev = document.getElementById("btnPrev");
  const btnNext = document.getElementById("btnNext");
  const pageInfo = document.getElementById("pageInfo");
  const searchInput = document.getElementById("searchTable");
  let mediaLibrary = null;

  function abrirSecaoAdmin(targetId) {
    const target = document.getElementById(targetId);
    if (!target) return;
    document.querySelectorAll('.admin-section').forEach(section => section.classList.toggle('active', section === target));
    document.querySelectorAll('.admin-nav-btn').forEach(button => button.classList.toggle('active', button.dataset.adminTarget === targetId));
    if (targetId === 'admin-media-section') mediaLibrary?.carregarSeNecessario();
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  document.querySelectorAll('[data-admin-target]').forEach(button => {
    button.addEventListener('click', () => abrirSecaoAdmin(button.dataset.adminTarget));
  });

  const inputs = {
    titulo: document.getElementById("titulo"), tituloTopo: document.getElementById("tituloTopo"),
    img: document.getElementById("img"), imgUpload: document.getElementById("imgUpload"),
    downloadMediafire: document.getElementById("downloadMediafire"), downloadMega: document.getElementById("downloadMega"),
    downloadDrive: document.getElementById("downloadDrive"), descricao: document.getElementById("descricao"),
    data: document.getElementById("data"), categoria: document.getElementById("categoria"), destaque: document.getElementById("destaque"),
    status: document.getElementById('status'), versao: document.getElementById('versao'), autor: document.getElementById('autor'),
    creditos: document.getElementById('creditos'), compatibilidade: document.getElementById('compatibilidade'),
    requisitos: document.getElementById('requisitos'), instalacao: document.getElementById('instalacao')
  };

  const imgPreview = document.getElementById("imgPreview");
  let allMods = []; let filteredMods = []; let currentPage = 1; const itemsPerPage = 8; let editingId = null;
  let workflowEnabled = false;
  let modView = GuikaStorage.local.getItem('admin_mod_view') === 'simple' ? 'simple' : 'complete';

  function atualizarBotoesVisualizacao() {
    document.querySelectorAll('[data-mod-view]').forEach(button => {
      button.classList.toggle('active', button.dataset.modView === modView);
      button.setAttribute('aria-pressed', String(button.dataset.modView === modView));
    });
    listaMods.classList.toggle('simple-view', modView === 'simple');
  }

  document.querySelectorAll('[data-mod-view]').forEach(button => {
    button.addEventListener('click', () => {
      modView = button.dataset.modView === 'simple' ? 'simple' : 'complete';
      GuikaStorage.local.setItem('admin_mod_view', modView);
      atualizarBotoesVisualizacao();
      renderTable();
    });
  });
  atualizarBotoesVisualizacao();

  function atualizarResumoMods() {
    const totalEl = document.getElementById('stat-total-mods');
    const destaquesEl = document.getElementById('stat-destaques');
    const viewsEl = document.getElementById('stat-views');
    const likesEl = document.getElementById('stat-likes');
    if (totalEl) totalEl.textContent = allMods.length;
    if (destaquesEl) destaquesEl.textContent = allMods.filter(([, mod]) => mod.destaque === true).length;
    const totalViews = allMods.reduce((total, [, mod]) => total + (Number(mod.views) || 0), 0);
    const totalLikes = allMods.reduce((total, [, mod]) => total + (Number(mod.likes) || 0), 0);
    if (viewsEl) viewsEl.textContent = totalViews.toLocaleString('pt-BR');
    if (likesEl) likesEl.textContent = totalLikes.toLocaleString('pt-BR');
    const maisVisto = [...allMods].sort((a, b) => (Number(b[1].views) || 0) - (Number(a[1].views) || 0))[0]?.[1];
    const insightTitle = document.getElementById('insight-title');
    const insightText = document.getElementById('insight-text');
    if (maisVisto) {
      insightTitle.textContent = maisVisto.titulo || 'Mod sem título';
      insightText.textContent = `${(Number(maisVisto.views) || 0).toLocaleString('pt-BR')} visualizações e ${(Number(maisVisto.likes) || 0).toLocaleString('pt-BR')} curtidas.`;
    } else {
      insightTitle.textContent = 'Nenhum mod publicado';
      insightText.textContent = 'Publique o primeiro mod para acompanhar o desempenho.';
    }
  }

  const submitBtn = form.querySelector('button[type="submit"]');
  const cancelBtn = document.createElement('button');
  cancelBtn.type = "button"; cancelBtn.textContent = "Cancelar edição"; cancelBtn.className = "btn-cancel cancel-edit is-hidden";
  cancelBtn.addEventListener("click", cancelarEdicao);
  submitBtn.parentElement.appendChild(cancelBtn);

  const DRAFT_KEY = 'admin_mod_draft_v1';
  const draftStatus = document.getElementById('draftStatus');
  const restoreDraftBtn = document.getElementById('btnRestaurarRascunho');
  const previewDialog = document.getElementById('modPreviewDialog');
  const previewContent = document.getElementById('modPreviewContent');
  let possuiAlteracoes = false;
  let draftTimer = null;

  function coletarRascunho() {
    return {
      titulo: inputs.titulo.value,
      tituloTopo: inputs.tituloTopo.value,
      img: inputs.img.value,
      downloadMediafire: inputs.downloadMediafire.value,
      downloadMega: inputs.downloadMega.value,
      downloadDrive: inputs.downloadDrive.value,
      descricao: inputs.descricao.value,
      data: inputs.data.value,
      categoria: inputs.categoria.value,
      destaque: inputs.destaque.checked,
      status: inputs.status.value,
      versao: inputs.versao.value,
      autor: inputs.autor.value,
      creditos: inputs.creditos.value,
      compatibilidade: inputs.compatibilidade.value,
      requisitos: inputs.requisitos.value,
      instalacao: inputs.instalacao.value,
      salvoEm: new Date().toISOString()
    };
  }

  function salvarRascunho() {
    if (editingId) return;
    const draft = coletarRascunho();
    if (!draft.titulo && !draft.descricao && !draft.img) return;
    GuikaStorage.local.setItem(DRAFT_KEY, JSON.stringify(draft));
    draftStatus.textContent = `Rascunho salvo localmente às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`;
    restoreDraftBtn.classList.add('is-hidden');
  }

  function limparRascunho() {
    GuikaStorage.local.removeItem(DRAFT_KEY);
    restoreDraftBtn.classList.add('is-hidden');
    draftStatus.textContent = '';
    possuiAlteracoes = false;
  }

  form.addEventListener('input', () => {
    possuiAlteracoes = true;
    clearTimeout(draftTimer);
    draftTimer = setTimeout(salvarRascunho, 650);
  });

  restoreDraftBtn.addEventListener('click', () => {
    try {
      const draft = JSON.parse(GuikaStorage.local.getItem(DRAFT_KEY) || 'null');
      if (!draft) return;
      Object.entries(draft).forEach(([chave, valor]) => {
        if (!inputs[chave] || ['salvoEm', 'destaque'].includes(chave)) return;
        inputs[chave].value = valor || '';
      });
      inputs.destaque.checked = draft.destaque === true;
      mostrarPreviewImagem(draft.img || '');
      possuiAlteracoes = true;
      restoreDraftBtn.classList.add('is-hidden');
      draftStatus.textContent = 'Rascunho restaurado. Revise antes de publicar.';
    } catch {
      limparRascunho();
    }
  });

  if (GuikaStorage.local.getItem(DRAFT_KEY)) restoreDraftBtn.classList.remove('is-hidden');

  document.getElementById('btnPreviewMod').addEventListener('click', () => {
    const { escaparHtml, urlSegura } = window.GuikaUtils;
    const titulo = inputs.titulo.value.trim() || 'Título do mod';
    const imagem = urlSegura(inputs.img.value, 'assets/mod-placeholder.svg');
    previewContent.innerHTML = `<article class="admin-preview-card"><img src="${escaparHtml(imagem)}" alt="Capa de ${escaparHtml(titulo)}"><div class="admin-preview-card-body"><h3>${escaparHtml(titulo)}</h3><div class="admin-preview-card-meta"><span><strong>Categoria:</strong> ${escaparHtml(inputs.categoria.value || 'não definida')}</span><span><strong>Lançamento:</strong> ${escaparHtml(inputs.data.value || '--')}</span></div></div></article>`;
    previewDialog.showModal();
  });
  document.getElementById('btnFecharPreview').addEventListener('click', () => previewDialog.close());
  previewDialog.addEventListener('click', event => {
    if (event.target === previewDialog) previewDialog.close();
  });
  window.addEventListener('beforeunload', event => {
    if (!possuiAlteracoes) return;
    event.preventDefault();
    event.returnValue = '';
  });

  function preencherDataHoje() {
    const h = new Date();
    inputs.data.value = h.getFullYear()+'-'+String(h.getMonth()+1).padStart(2,'0')+'-'+String(h.getDate()).padStart(2,'0');
  }
  function cancelarEdicao() {
    editingId = null; form.reset(); imgPreview.replaceChildren(); inputs.destaque.checked = false; inputs.status.value = 'published'; submitBtn.textContent = "Adicionar Mod"; cancelBtn.classList.add('is-hidden');
    limparRascunho();
    preencherDataHoje();
  }

  let previewObjectUrl = null;
  function mostrarPreviewImagem(valor) {
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = null;
    }
    imgPreview.replaceChildren();
    if (!valor) return;
    const url = valor instanceof File ? URL.createObjectURL(valor) : window.GuikaUtils.urlSegura(valor, '');
    if (!url) return;
    if (valor instanceof File) previewObjectUrl = url;
    const imagem = document.createElement('img');
    imagem.src = url;
    imagem.alt = 'Pré-visualização da capa';
    imagem.addEventListener('error', () => imagem.remove(), { once: true });
    imgPreview.appendChild(imagem);
  }

  inputs.img.addEventListener("input", () => {
    mostrarPreviewImagem(inputs.img.value.trim());
  });

  inputs.imgUpload.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file) { mostrarPreviewImagem(file); inputs.img.value = ""; }
  });

  searchInput.addEventListener("input", (e) => {
    const term = e.target.value.toLowerCase();
    filteredMods = allMods.filter(([id, mod]) => { return (mod.titulo || "").toLowerCase().includes(term) || (mod.categoria || "").toLowerCase().includes(term); });
    currentPage = 1; renderTable();
  });

  async function fazerUploadImagem(file) {
    const tiposPermitidos = new Map([
      ['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp'], ['image/avif', 'avif']
    ]);
    const fileExt = tiposPermitidos.get(file.type);
    if (!fileExt) throw new Error('Formato de imagem não permitido. Use JPG, PNG, WebP ou AVIF.');
    if (file.size > 5 * 1024 * 1024) throw new Error('A imagem deve ter no máximo 5 MB.');
    const fileName = `${crypto.randomUUID()}.${fileExt}`;
    const { error: uploadError } = await _supabase.storage.from('imagens_mods').upload(fileName, file, {
      contentType: file.type,
      cacheControl: '31536000',
      upsert: false
    });
    if (uploadError) throw uploadError;
    const { data } = _supabase.storage.from('imagens_mods').getPublicUrl(fileName);
    return data.publicUrl;
  }

  mediaLibrary = GuikaAdminMedia.criar({
    client: _supabase,
    grid: document.getElementById('media-grid'),
    summary: document.getElementById('media-summary'),
    reloadButton: document.getElementById('btnReloadMedia'),
    getMods: () => allMods,
    onUse(url) {
      inputs.img.value = url;
      inputs.imgUpload.value = '';
      mostrarPreviewImagem(url);
      possuiAlteracoes = true;
      abrirSecaoAdmin('admin-form-section');
    }
  });

  async function carregarMods() {
    const { data, error } = await _supabase.from('mods').select('*').order('data', { ascending: false });
    if (error || !data || data.length === 0) { allMods = []; filteredMods = []; atualizarResumoMods(); listaMods.innerHTML = "<div class='mods-empty'>Nenhum mod encontrado.</div>"; paginacaoControls.classList.add('is-hidden'); return; }
    workflowEnabled = data.some(mod => Object.prototype.hasOwnProperty.call(mod, 'status'));
    document.getElementById('workflowFields').classList.toggle('is-hidden', !workflowEnabled);
    allMods = data.map(mod => [mod.id, mod]); filteredMods = [...allMods]; currentPage = 1; renderTable();
    atualizarResumoMods();
  }

  function renderTable() {
    listaMods.innerHTML = ""; const totalPages = Math.ceil(filteredMods.length / itemsPerPage);
    if (filteredMods.length === 0) { listaMods.innerHTML = "<div class='mods-empty'>Nenhum mod encontrado.</div>"; paginacaoControls.classList.add('is-hidden'); return; }
    const start = (currentPage - 1) * itemsPerPage; const pageItems = filteredMods.slice(start, start + itemsPerPage);
    const { escaparHtml, urlSegura } = window.GuikaUtils;
    const categorias = { motos: 'Motos', mapas: 'Mods pro mapa', pecas: 'Peças ZModeler', personagens: 'Personagens', outros: 'Outros mods' };
    pageItems.forEach(([id, mod]) => {
        const categoria = categorias[mod.categoria] || mod.categoria || 'Sem categoria';
        if (modView === 'simple') {
          const row = document.createElement('article');
          row.className = 'admin-mod-row';
          row.innerHTML = `
            <div class="admin-mod-row-main">
              <span class="admin-row-status ${mod.destaque ? 'highlighted' : ''}" aria-hidden="true"></span>
              <div><h3>${escaparHtml(mod.titulo || 'Sem título')}</h3><span>${escaparHtml(categoria)} · ${escaparHtml(mod.data || '--')}${workflowEnabled ? ` · ${escaparHtml(mod.status || 'published')}` : ''}</span></div>
            </div>
            <div class="admin-mod-row-metrics"><span>${Number(mod.views) || 0} views</span><span>${Number(mod.likes) || 0} curtidas</span></div>
            <div class="admin-mod-row-actions">
              <a class="btn-view" href="index.html#mod-${encodeURIComponent(id)}" target="guika-site">Ver no site</a>
              <button class="btn-edit" type="button" data-admin-action="duplicate" data-mod-id="${escaparHtml(id)}">Duplicar</button>
              <button class="btn-edit" type="button" data-admin-action="edit" data-mod-id="${escaparHtml(id)}">Editar</button>
              <button class="btn-delete" type="button" data-admin-action="delete" data-mod-id="${escaparHtml(id)}">Excluir</button>
            </div>`;
          listaMods.appendChild(row);
          return;
        }
        const card = document.createElement("article");
        card.className = "admin-mod-card";
        const imagem = urlSegura(mod.img, '');
        const imagemHtml = imagem
          ? `<img src="${escaparHtml(imagem)}" alt="Capa de ${escaparHtml(mod.titulo || 'mod')}" loading="lazy">`
          : '<div class="admin-mod-placeholder" aria-label="Sem imagem">Sem imagem</div>';
        card.innerHTML = `
          <div class="admin-mod-media">
            ${imagemHtml}
            <div class="admin-mod-badges">
              <span class="admin-category-badge">${escaparHtml(categoria)}</span>
              ${mod.destaque ? '<span class="admin-highlight-badge">★ Destaque</span>' : ''}
              ${workflowEnabled && mod.status !== 'published' ? `<span class="admin-status-badge">${escaparHtml(mod.status)}</span>` : ''}
            </div>
          </div>
          <div class="admin-mod-body">
            <div class="admin-mod-title-row">
              <h3>${escaparHtml(mod.titulo || 'Sem título')}</h3>
              <span class="admin-mod-date">${escaparHtml(mod.data || '--')}</span>
            </div>
            <div class="admin-mod-metrics">
              <span><strong>${Number(mod.views) || 0}</strong><small>visualizações</small></span>
              <span><strong>${Number(mod.likes) || 0}</strong><small>curtidas</small></span>
              <span><strong>${[mod.downloadMediafire, mod.downloadMega, mod.downloadDrive].filter(Boolean).length}</strong><small>downloads</small></span>
            </div>
            <div class="admin-mod-actions">
              <a class="btn-view" href="index.html#mod-${encodeURIComponent(id)}" target="guika-site">Ver no site</a>
              <button class="btn-edit" type="button" data-admin-action="duplicate" data-mod-id="${escaparHtml(id)}">Duplicar</button>
              <button class="btn-edit" type="button" data-admin-action="edit" data-mod-id="${escaparHtml(id)}">Editar conteúdo</button>
              <button class="btn-delete" type="button" data-admin-action="delete" data-mod-id="${escaparHtml(id)}">Excluir</button>
            </div>
          </div>`;
        listaMods.appendChild(card);
    });
    if (totalPages > 1) { paginacaoControls.classList.remove('is-hidden'); pageInfo.textContent = `Página ${currentPage} de ${totalPages}`; btnPrev.disabled = currentPage === 1; btnNext.disabled = currentPage === totalPages; } else { paginacaoControls.classList.add('is-hidden'); }
  }

  btnPrev.addEventListener("click", () => { if (currentPage > 1) { currentPage--; renderTable(); } });
  btnNext.addEventListener("click", () => { const totalPages = Math.ceil(filteredMods.length / itemsPerPage); if (currentPage < totalPages) { currentPage++; renderTable(); } });
  listaMods.addEventListener('click', event => {
    const botao = event.target.closest('[data-admin-action]');
    if (!botao) return;
    if (botao.dataset.adminAction === 'edit') window.editarMod(botao.dataset.modId);
    if (botao.dataset.adminAction === 'duplicate') window.duplicarMod(botao.dataset.modId);
    if (botao.dataset.adminAction === 'delete') window.excluirMod(botao.dataset.modId);
  });

  window.excluirMod = async function(id) {
    if(await GuikaFeedback.confirmar("Tem certeza que deseja excluir este mod? Essa ação não poderá ser desfeita.", 'Excluir mod')) {
        const { error } = await _supabase.from('mods').delete().eq('id', id);
        if(!error) { GuikaFeedback.toast('Mod excluído.', 'success'); carregarMods(); } else GuikaFeedback.toast("Erro ao excluir: " + error.message, 'error');
    }
  };

  window.editarMod = function(id) {
    const item = allMods.find(m => m[0] === id); if (!item) return; const m = item[1];
    inputs.titulo.value = m.titulo || ""; inputs.tituloTopo.value = m.tituloTopo || ""; inputs.img.value = m.img || ""; inputs.imgUpload.value = ""; 
    mostrarPreviewImagem(m.img || '');
    inputs.downloadMediafire.value = m.downloadMediafire || ""; inputs.downloadMega.value = m.downloadMega || ""; inputs.downloadDrive.value = m.downloadDrive || "";
    inputs.descricao.value = m.descricao || ""; inputs.data.value = m.data || ""; inputs.categoria.value = m.categoria || ""; inputs.destaque.checked = m.destaque === true;
    inputs.status.value = m.status || 'published'; inputs.versao.value = m.versao || ''; inputs.autor.value = m.autor || '';
    inputs.creditos.value = m.creditos || ''; inputs.compatibilidade.value = m.compatibilidade || ''; inputs.requisitos.value = m.requisitos || ''; inputs.instalacao.value = m.instalacao || '';
    editingId = id; possuiAlteracoes = false; submitBtn.textContent = "Salvar Alterações"; cancelBtn.classList.remove('is-hidden'); abrirSecaoAdmin('admin-form-section');
  };

  window.duplicarMod = function(id) {
    const item = allMods.find(mod => mod[0] === id);
    if (!item) return;
    window.editarMod(id);
    editingId = null;
    inputs.titulo.value = `${inputs.titulo.value} — cópia`;
    submitBtn.textContent = 'Publicar cópia';
    possuiAlteracoes = true;
    draftStatus.textContent = 'Cópia criada no formulário. Revise título, data e links antes de publicar.';
  };

  form.addEventListener("submit", async e => {
    e.preventDefault(); submitBtn.textContent = "Salvando...";
    try {
        const { urlSegura } = window.GuikaUtils;
        let finalImageUrl = urlSegura(inputs.img.value, ''); const file = inputs.imgUpload.files[0];
        if (file) finalImageUrl = await fazerUploadImagem(file);
        if (!finalImageUrl) throw new Error("Você deve informar uma URL de imagem ou fazer upload.");

        const validarLinkOpcional = input => input.value.trim() ? urlSegura(input.value, '') : '';
        const links = [inputs.downloadMediafire, inputs.downloadMega, inputs.downloadDrive].map(validarLinkOpcional);
        if ([inputs.downloadMediafire, inputs.downloadMega, inputs.downloadDrive].some((input, indice) => input.value.trim() && !links[indice])) {
          throw new Error('Um dos links de download não é uma URL HTTP ou HTTPS válida.');
        }
        const dados = { titulo: inputs.titulo.value.trim(), tituloTopo: inputs.tituloTopo.value.trim(), img: finalImageUrl, descricao: inputs.descricao.value.trim(), data: inputs.data.value, categoria: inputs.categoria.value, downloadMediafire: links[0], downloadMega: links[1], downloadDrive: links[2], destaque: inputs.destaque.checked === true };
        if (workflowEnabled) Object.assign(dados, {
          status: inputs.status.value,
          versao: inputs.versao.value.trim() || null,
          autor: inputs.autor.value.trim() || null,
          creditos: inputs.creditos.value.trim() || null,
          compatibilidade: inputs.compatibilidade.value.trim() || null,
          requisitos: inputs.requisitos.value.trim() || null,
          instalacao: inputs.instalacao.value.trim() || null
        });

        if (editingId) {
          const { error } = await _supabase.from('mods').update(dados).eq('id', editingId);
          if (!error) { GuikaFeedback.toast("Mod atualizado!", 'success'); cancelarEdicao(); carregarMods(); } else throw error;
        } else {
          dados.id = crypto.randomUUID();
          dados.views = 0;
          dados.likes = 0; 
          const { error } = await _supabase.from('mods').insert([dados]);
          if (!error) { GuikaFeedback.toast("Mod adicionado!", 'success'); cancelarEdicao(); carregarMods(); } else throw error;
        }
    } catch (err) { GuikaFeedback.toast("Erro: " + err.message, 'error'); submitBtn.textContent = editingId ? "Salvar Alterações" : "Adicionar Mod"; }
  });

  // Dispara a verificação ao abrir a página
  preencherDataHoje();
  checkUser();

  // ============================================================
  // SISTEMA DE MENSAGENS DE CONTATO
  // ============================================================
  let todasMensagens = [];
  let filtroAtual = 'todas';

  function atualizarResumoMensagens() {
    const totalEl = document.getElementById('stat-mensagens');
    const pendentesEl = document.getElementById('stat-pendentes');
    const navCount = document.getElementById('nav-msg-count');
    const naoLidas = todasMensagens.filter(m => !m.lida).length;
    const pendentes = todasMensagens.filter(m => !m.resposta).length;
    if (totalEl) totalEl.textContent = todasMensagens.length;
    if (pendentesEl) pendentesEl.textContent = pendentes;
    if (navCount) {
      navCount.textContent = naoLidas > 99 ? '99+' : naoLidas;
      navCount.hidden = naoLidas === 0;
    }
  }

  async function carregarMensagens() {
    const { data, error } = await _supabase
      .from('mensagens_contato')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) { console.error('Erro ao carregar mensagens:', error); return; }

    todasMensagens = data || [];
    atualizarBadge();
    atualizarResumoMensagens();
    renderMensagens();
  }

  function atualizarBadge() {
    const naoLidas = todasMensagens.filter(m => !m.lida).length;
    const badge = document.getElementById('badge-nao-lidas');
    if (naoLidas > 0) {
      badge.textContent = naoLidas > 99 ? '99+' : naoLidas;
      badge.style.display = 'inline-flex';
    } else {
      badge.style.display = 'none';
    }
  }

  window.filtrarMsgs = function(filtro, btn) {
    filtroAtual = filtro;
    document.querySelectorAll('.filtro-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderMensagens();
  };

  document.querySelector('.msgs-filtros')?.addEventListener('click', event => {
    const botao = event.target.closest('[data-filtro]');
    if (botao) window.filtrarMsgs(botao.dataset.filtro, botao);
  });

  function renderMensagens() {
    const container = document.getElementById('lista-mensagens');
    const vazio = document.getElementById('msgs-vazio');
    const { escaparHtml } = window.GuikaUtils;

    let lista = todasMensagens;
    if (filtroAtual === 'nao_lidas')   lista = lista.filter(m => !m.lida);
    if (filtroAtual === 'aguardando')  lista = lista.filter(m => m.lida && !m.resposta);
    if (filtroAtual === 'respondidas') lista = lista.filter(m => !!m.resposta);

    if (lista.length === 0) {
      container.innerHTML = '';
      vazio.style.display = 'block';
      return;
    }
    vazio.style.display = 'none';

    container.innerHTML = lista.map(msg => {
      const data = new Date(msg.created_at).toLocaleString('pt-BR');
      const tagHtml = msg.resposta
        ? '<span class="tag tag-respondida">✅ Respondida</span>'
        : msg.lida
          ? '<span class="tag tag-lida">👁 Lida</span>'
          : '<span class="tag tag-nova">🔴 Nova</span>';

      const emailHtml = msg.email
        ? `<span class="msg-email">📧 ${escaparHtml(msg.email)}</span>` : '';

      const respostaHtml = msg.resposta ? `
        <div class="msg-resposta-box">
          <div class="resp-label">👑 Resposta do Admin</div>
          <p>${escaparHtml(msg.resposta)}</p>
        </div>` : '';

      return `
      <div class="msg-card ${!msg.lida ? 'nao-lida' : ''} ${msg.resposta ? 'respondida' : ''}" id="msg-${escaparHtml(msg.id)}">
        <div class="msg-header">
          <div class="msg-meta">
            <span class="msg-autor">👤 ${escaparHtml(msg.user_name||'Visitante')}</span>
            <span class="msg-assunto">📌 ${escaparHtml(msg.assunto||'Sem assunto')}</span>
            ${emailHtml}
            <span class="msg-data">${data}</span>
          </div>
          <div class="msg-tags">${tagHtml}</div>
        </div>
        <div class="msg-texto">${escaparHtml(msg.mensagem||'')}</div>
        ${respostaHtml}
        <div class="msg-actions">
          ${!msg.lida ? `<button class="btn-marcar-lida" data-message-action="read" data-message-id="${escaparHtml(msg.id)}">✔ Marcar como lida</button>` : ''}
          <button class="btn-responder" data-message-action="reply" data-message-id="${escaparHtml(msg.id)}">${!msg.resposta ? '💬 Responder' : '✏️ Editar resposta'}</button>
          <button class="btn-excluir-msg" data-message-action="delete" data-message-id="${escaparHtml(msg.id)}">🗑 Excluir</button>
        </div>
        <div class="reply-area" id="reply-${escaparHtml(msg.id)}">
          <textarea id="reply-text-${escaparHtml(msg.id)}" placeholder="Digite sua resposta..." maxlength="3000">${escaparHtml(msg.resposta || '')}</textarea>
          <div class="reply-area-btns">
            <button class="btn-cancelar-reply" data-message-action="close-reply" data-message-id="${escaparHtml(msg.id)}">Cancelar</button>
            <button class="btn-enviar-reply" data-message-action="send-reply" data-message-id="${escaparHtml(msg.id)}">Enviar Resposta</button>
          </div>
        </div>
      </div>`;
    }).join('');
  }

  document.getElementById('lista-mensagens').addEventListener('click', event => {
    const botao = event.target.closest('[data-message-action]');
    if (!botao) return;
    const id = botao.dataset.messageId;
    if (botao.dataset.messageAction === 'read') window.marcarLida(id);
    if (botao.dataset.messageAction === 'reply') window.abrirResposta(id);
    if (botao.dataset.messageAction === 'delete') window.excluirMensagem(id);
    if (botao.dataset.messageAction === 'close-reply') window.fecharResposta(id);
    if (botao.dataset.messageAction === 'send-reply') window.enviarResposta(id);
  });

  window.abrirResposta = function(id) {
    const area = document.getElementById('reply-' + id);
    if (area) { area.style.display = 'block'; area.querySelector('textarea').focus(); }
  };

  window.fecharResposta = function(id) {
    const area = document.getElementById('reply-' + id);
    if (area) area.style.display = 'none';
  };

  window.marcarLida = async function(id) {
    const { error } = await _supabase
      .from('mensagens_contato').update({ lida: true }).eq('id', id);
    if (!error) carregarMensagens();
    else GuikaFeedback.toast('Erro: ' + error.message, 'error');
  };

  window.enviarResposta = async function(id) {
    const texto = document.getElementById('reply-text-' + id)?.value.trim();
    if (!texto) { GuikaFeedback.toast('Escreva uma resposta antes de enviar.', 'error'); return; }
    const { error } = await _supabase
      .from('mensagens_contato')
      .update({ resposta: texto, lida: true })
      .eq('id', id);
    if (!error) { carregarMensagens(); }
    else GuikaFeedback.toast('Erro ao salvar resposta: ' + error.message, 'error');
  };

  window.excluirMensagem = async function(id) {
    if (!await GuikaFeedback.confirmar('Tem certeza que quer excluir esta mensagem?', 'Excluir mensagem')) return;
    const { error } = await _supabase
      .from('mensagens_contato').delete().eq('id', id);
    if (!error) carregarMensagens();
    else GuikaFeedback.toast('Erro ao excluir: ' + error.message, 'error');
  };
