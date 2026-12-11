// Identifica a aba principal para que o painel admin possa reutilizá-la.
window.name = 'guika-site';

// Hambúrguer mobile
(function() {
  const btn = document.getElementById('hamburger-btn');
  const menu = document.getElementById('nav-menu');
  if (!btn || !menu) return;
  btn.addEventListener('click', function() {
    const open = menu.classList.toggle('open');
    btn.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open);
  });
  menu.addEventListener('click', function(e) {
    if (e.target.tagName === 'A' || e.target.classList.contains('interativo')) {
      if (window.innerWidth <= 768) {
        menu.classList.remove('open');
        btn.classList.remove('open');
        btn.setAttribute('aria-expanded', false);
      }
    }
  });
})();

// Admin verificado via banco de dados (is_admin na tabela perfis)
async function verificarSeAdmin(userId) {
    if (!userId || !window.supabaseGlobal) return false;
    try {
        const { data } = await window.supabaseGlobal
            .from('perfis').select('is_admin').eq('id', userId).maybeSingle();
        return data?.is_admin === true;
    } catch(e) { console.error('Erro ao verificar permissão administrativa:', e); return false; }
}
window.currentUserIsAdmin = false;

// Função global para conversão de username → email interno
function usernameParaEmail(username) {
    return username.toLowerCase().trim() + '@guikamods.internal';
}

document.addEventListener("DOMContentLoaded",()=>{
  const { escaparHtml, urlSegura } = window.GuikaUtils;
  const container=document.getElementById("cards"); const titulo=document.getElementById("titulo-section");
  const searchInput=document.getElementById("search-input"); const searchBtn=document.getElementById("search-button"); 
  const mobileSearchInput=document.getElementById("mobile-search-input"); const mobileSearchBtn=document.getElementById("mobile-search-button");
  const buscaInicial = new URLSearchParams(location.search).get('q');
  if (buscaInicial) { searchInput.value = buscaInicial.slice(0, 100); mobileSearchInput.value = searchInput.value; }

  const modsSalvos=JSON.parse(GuikaStorage.local.getItem("modsSalvos"))||[];
  let LOADED = false; let paginaAtualGlobal = 1; let ultimaCategoriaCache = null; let ultimaBuscaCache = "";
  const catalogSort = document.getElementById('catalog-sort');
  const catalogCount = document.getElementById('catalog-count');
  const catalogToolbar = document.getElementById('catalog-toolbar');
  catalogSort.value = GuikaStorage.local.getItem('catalog_sort') || 'recent';

  const nomesCategorias={ motos:"Motos",mapas:"Mods pro Mapa",pecas:"Peças Zmodler", personagens:"Mods de Personagem",outros:"Outros Mods",todos:"Todos os Mods" };

  window.supabaseGlobal = null;
  window.currentUser = null;

  function limparSkeletons() {
    ['skeleton-1','skeleton-2','skeleton-3'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.remove();
    });
    container.setAttribute('aria-busy', 'false');
  }

  function fadeOutIn(callback){
    container.style.transition = 'opacity 0.2s ease'; container.style.opacity = '0';
    setTimeout(()=>{ callback(); window.scrollTo({top:0, behavior:'auto'}); setTimeout(() => { container.style.transition = 'opacity 0.6s ease-out'; container.style.opacity = '1'; }, 50); }, 200); 
  }
  
  function formatarData(dataValor) {
      const data = dataValor ? new Date(dataValor) : null;
      if (!data || isNaN(data.getTime())) return "Data Desconhecida";
      const dia = String(data.getDate()).padStart(2, '0'); const mes = String(data.getMonth() + 1).padStart(2, '0'); const ano = data.getFullYear();
      return `${dia}/${mes}/${ano}`;
  }

  function renderMods(cat, query=""){
    limparSkeletons();
    titulo.classList.remove('detail-page-title');
    document.querySelector('.home-heading')?.classList.remove('is-detail');
    catalogToolbar.classList.remove('is-hidden');
    container.innerHTML=""; container.style.alignItems = "center"; container.style.left = "calc((25% + 2.5rem)/2)"; container.style.width = "100%";
    if(!LOADED && modsSalvos.length === 0){ container.innerHTML = "<p>Carregando mods…</p>"; return; }
    if(cat !== ultimaCategoriaCache || query !== ultimaBuscaCache) { paginaAtualGlobal = 1; ultimaCategoriaCache = cat; ultimaBuscaCache = query; }

    let lista=modsSalvos;
    if(cat && cat!=="todos" && !cat.startsWith("mod")) lista=modsSalvos.filter(m=>m.categoria===cat);
    if(query.trim()!==""){ const q = query.toLowerCase(); lista = lista.filter(m => (m.titulo||"").toLowerCase().includes(q) || (m.descricao||"").toLowerCase().includes(q)); }
    lista = [...lista].sort((a, b) => {
      if (catalogSort.value === 'views') return (Number(b.views) || 0) - (Number(a.views) || 0);
      if (catalogSort.value === 'likes') return (Number(b.likes) || 0) - (Number(a.likes) || 0);
      if (catalogSort.value === 'az') return String(a.titulo || '').localeCompare(String(b.titulo || ''), 'pt-BR');
      return new Date(b.timestamp || b.data || 0) - new Date(a.timestamp || a.data || 0);
    });
    catalogCount.textContent = `${lista.length} mod${lista.length === 1 ? '' : 's'}`;
    if(lista.length===0){container.innerHTML="<p>Nenhum mod encontrado.</p>";return;}

    const itensPorPagina = 3; const totalPaginas = Math.ceil(lista.length / itensPorPagina);

    function exibirPagina(pagina){
      container.innerHTML = ""; const inicio = (pagina - 1) * itensPorPagina; const fim = inicio + itensPorPagina; const paginaMods = lista.slice(inicio, fim);
      paginaMods.forEach((mod, indice)=>{
        const dataLancamento = formatarData(mod.timestamp || mod.data);
        const card=document.createElement("a"); card.className="card"; card.setAttribute("data-id",mod.id); card.href = `#mod-${encodeURIComponent(mod.id)}`;
        const imagem = urlSegura(mod.img, 'assets/mod-placeholder.svg');
        card.innerHTML=`<img src="${escaparHtml(imagem)}" alt="${escaparHtml(mod.titulo)}" width="720" height="420" ${indice === 0 ? 'fetchpriority="high"' : 'loading="lazy"'}><div class='card-content'><h3>${escaparHtml(mod.titulo)}</h3><div class="card-meta"><span><strong>Categoria:</strong> ${escaparHtml(mod.categoria)}</span><span><strong>Lançamento:</strong> ${escaparHtml(dataLancamento)}</span></div></div>`;
        container.appendChild(card);
      });

      if(totalPaginas > 1){
        const paginacao = document.createElement("nav"); paginacao.className = 'public-pagination'; paginacao.setAttribute('aria-label', 'Paginação dos mods');
        const btnPrev = document.createElement("button"); btnPrev.textContent = "← Anterior"; btnPrev.className = "btn-voltar"; btnPrev.style.width = "auto"; btnPrev.style.padding = "0 15px";
        const info = document.createElement("span"); info.style.margin = "0 1rem"; info.style.color = "var(--muted)";
        const btnNext = document.createElement("button"); btnNext.textContent = "Próxima →"; btnNext.className = "btn-voltar"; btnNext.style.width = "auto"; btnNext.style.padding = "0 15px";
        function atualizarBotoes(){ info.textContent = `Página ${paginaAtualGlobal} de ${totalPaginas}`; btnPrev.style.display = paginaAtualGlobal === 1 ? "none" : "inline-block"; btnNext.style.display = paginaAtualGlobal === totalPaginas ? "none" : "inline-block"; }
        btnPrev.onclick = ()=>{ if(paginaAtualGlobal > 1){ paginaAtualGlobal--; exibirPagina(paginaAtualGlobal); atualizarBotoes(); window.scrollTo({top:0, behavior:'smooth'}); } };
        btnNext.onclick = ()=>{ if(paginaAtualGlobal < totalPaginas){ paginaAtualGlobal++; exibirPagina(paginaAtualGlobal); atualizarBotoes(); window.scrollTo({top:0, behavior:'smooth'}); } };
        paginacao.appendChild(btnPrev); paginacao.appendChild(info); paginacao.appendChild(btnNext); container.appendChild(paginacao); atualizarBotoes();
      }
    }
    exibirPagina(paginaAtualGlobal);
  }

  // Verifica no Supabase se o usuário logado já curtiu um mod
  async function verificarCurtida(modId) {
      if(!window.supabaseGlobal || !window.currentUser) return false;
      try {
          const { data } = await window.supabaseGlobal
              .from('curtidas')
              .select('id')
              .eq('mod_id', modId)
              .eq('user_id', window.currentUser.id)
              .maybeSingle();
          return !!data;
      } catch(e) { console.error('Erro ao verificar curtida:', e); return false; }
  }

  window.curtirMod = async function(id) {
      if(!window.supabaseGlobal) return;
      // Exige login para curtir
      if(!window.currentUser) { abrirModalLogin(); return; }
      const likeBtn = document.getElementById("btn-curtir");
      likeBtn.disabled = true; likeBtn.innerHTML = "Curtindo...";
      try {
          // Salva a curtida vinculada ao user_id no Supabase
          const { error: errInsert } = await window.supabaseGlobal
              .from('curtidas')
              .insert({ mod_id: id, user_id: window.currentUser.id });
          if(errInsert && errInsert.code !== '23505') { // 23505 = unique violation (já curtiu)
              likeBtn.innerHTML = "❤️ Curtir"; likeBtn.disabled = false; return;
          }
          // Incrementa contador no banco
          const { error } = await window.supabaseGlobal.rpc('increment_likes', { mod_id_text: id });
          if(!error) {
              const mod = modsSalvos.find(m => m.id === id);
              if(mod) { mod.likes = (mod.likes || 0) + 1; GuikaStorage.local.setItem("modsSalvos", JSON.stringify(modsSalvos)); }
              const contador = document.getElementById("like-counter");
              if(contador && mod) contador.innerText = mod.likes;
              likeBtn.innerHTML = "✅ Curtido"; likeBtn.style.background = "#ef4444"; likeBtn.style.color = "white";
          } else { likeBtn.innerHTML = "❤️ Curtir"; likeBtn.disabled = false; }
      } catch (err) { console.error('Erro ao curtir mod:', err); likeBtn.innerHTML = "❤️ Curtir"; likeBtn.disabled = false; }
  };

  async function mostrarDetalhe(id){
    limparSkeletons();
    const mod=modsSalvos.find(m=>m.id===id);
    if(!mod){inicializar();return;}

    const isLiked = await verificarCurtida(id);

    if(window.supabaseGlobal) {
        const viewKey = `viewed_${id}`;
        if (!GuikaStorage.session.getItem(viewKey)) {
            window.supabaseGlobal.rpc('increment_views', { mod_id_text: id }).then(({error}) => {
                if(!error) {
                    mod.views = (mod.views || 0) + 1; GuikaStorage.local.setItem("modsSalvos", JSON.stringify(modsSalvos));
                    const viewEl = document.getElementById("view-counter"); if(viewEl) viewEl.innerText = mod.views;
                    GuikaStorage.session.setItem(viewKey, 'true');
                }
            });
        }
    }

    container.style.alignItems = "center"; container.style.left = "calc((25% + 2.5rem)/2)";
    catalogToolbar.classList.add('is-hidden');
    const dataLancamento = formatarData(mod.timestamp || mod.data);
    const tituloTopo = mod.tituloTopo && mod.tituloTopo.trim() !== "" ? mod.tituloTopo : mod.titulo;
    titulo.textContent=tituloTopo;
    titulo.classList.add('detail-page-title');
    document.querySelector('.home-heading')?.classList.add('is-detail');
    
    let downloadButtons = "";
    if (mod.downloadMediafire) downloadButtons += `<a href="${escaparHtml(urlSegura(mod.downloadMediafire))}" target="_blank" rel="noopener" class="btn-dl btn-mediafire"><span class="download-icon" aria-hidden="true">&#8595;</span><span>MediaFire</span></a>`;
    if (mod.downloadMega) downloadButtons += `<a href="${escaparHtml(urlSegura(mod.downloadMega))}" target="_blank" rel="noopener" class="btn-dl btn-mega"><span class="download-icon" aria-hidden="true">&#8595;</span><span>MEGA</span></a>`;
    if (mod.downloadDrive) downloadButtons += `<a href="${escaparHtml(urlSegura(mod.downloadDrive))}" target="_blank" rel="noopener" class="btn-dl btn-drive"><span class="download-icon" aria-hidden="true">&#8595;</span><span>Google Drive</span></a>`;
    if (!downloadButtons && mod.download) downloadButtons = `<a href="${escaparHtml(urlSegura(mod.download))}" target="_blank" rel="noopener" class="btn-dl btn-mediafire"><span class="download-icon" aria-hidden="true">&#8595;</span><span>Baixar mod</span></a>`;

    const curtidoHtml = isLiked ? '✅ Curtido' : '❤️ Curtir';
    const curtidoDisabled = isLiked ? 'disabled' : '';
    const similares = modsSalvos.filter(item => item.id !== mod.id && item.categoria === mod.categoria).slice(0, 3);
    const similaresHtml = similares.length
      ? `<section class="related-section" aria-labelledby="relacionados-titulo"><span class="mod-section-label">CONTINUE EXPLORANDO</span><h3 id="relacionados-titulo">Mods relacionados</h3><div class="related-grid">${similares.map(item => `<a href="#mod-${escaparHtml(item.id)}"><img src="${escaparHtml(urlSegura(item.img, 'assets/mod-placeholder.svg'))}" alt="" loading="lazy" width="220" height="120"><span>${escaparHtml(item.titulo)}</span></a>`).join('')}</div></section>`
      : '';
    const detalhesExtras = [
      ['Versão', mod.versao],
      ['Autor', mod.autor],
      ['Compatibilidade', mod.compatibilidade],
      ['Requisitos', mod.requisitos]
    ].filter(([, valor]) => valor);
    const detalhesExtrasHtml = (detalhesExtras.length || mod.creditos || mod.instalacao)
      ? `<div class="advanced-details">${detalhesExtras.length ? `<dl>${detalhesExtras.map(([rotulo, valor]) => `<div><dt>${rotulo}</dt><dd>${escaparHtml(valor)}</dd></div>`).join('')}</dl>` : ''}${mod.creditos ? `<div class="advanced-text"><h4>Créditos</h4><p>${escaparHtml(mod.creditos)}</p></div>` : ''}${mod.instalacao ? `<div class="advanced-text"><h4>Instalação</h4><p>${escaparHtml(mod.instalacao)}</p></div>` : ''}</div>`
      : '';
    document.title = `${mod.titulo} — Guika Mods RJ`;

    container.innerHTML=`<div class='mod-detalhe'>
        <div class='mod-detalhe-card'>
          <div class="detail-media">
            <a href="${escaparHtml(urlSegura(mod.img, 'assets/mod-placeholder.svg'))}" target="_blank" rel="noopener"><img src="${escaparHtml(urlSegura(mod.img, 'assets/mod-placeholder.svg'))}" alt="${escaparHtml(mod.titulo)}" width="720" height="420" fetchpriority="high"></a>
          </div>
          <div class='card-content detail-card-content'>
            <span class="detail-eyebrow">DETALHES DO MOD</span>
            <h3>${escaparHtml(mod.titulo)}</h3>
            <div class="stats-container">
                <div class="stats-info">
                    <span class="stat-item"><span class="stat-icon" aria-hidden="true">&#9673;</span><span><strong id="view-counter">${mod.views || 0}</strong> visualizações</span></span>
                    <span class="stat-item"><span class="stat-icon stat-icon-like" aria-hidden="true">&#9829;</span><span><strong id="like-counter">${mod.likes || 0}</strong> curtidas</span></span>
                </div>
                <div class="detail-primary-actions"><button type="button" class="btn-share" data-action="compartilharMod" data-mod-id="${escaparHtml(mod.id)}" data-mod-title="${escaparHtml(mod.titulo)}">Compartilhar</button><button id="btn-curtir" class="btn-like ${isLiked ? 'is-liked' : ''}" data-action="curtirMod" data-mod-id="${escaparHtml(mod.id)}" ${curtidoDisabled}>${curtidoHtml}</button></div>
            </div>
          </div>
        </div>
        <div class="detail-meta"><span><strong>Categoria:</strong> ${escaparHtml(mod.categoria)}</span><span><strong>Lançamento:</strong> ${escaparHtml(dataLancamento)}</span></div>
        <section class="mod-info-section" aria-labelledby="sobre-mod-titulo">
          <span class="mod-section-label">INFORMAÇÕES</span>
          <h3 id="sobre-mod-titulo">Sobre este mod</h3>
          <p class="descricao-texto">${escaparHtml(mod.descricao||"Nenhuma descrição informada.")}</p>
          ${detalhesExtrasHtml}
        </section>
        <section class="download-section" aria-labelledby="downloads-titulo">
          <span class="mod-section-label">DOWNLOAD</span>
          <h3 id="downloads-titulo">Opções de download</h3>
          <p>Escolha um dos servidores disponíveis.</p>
          <div class="download-container">${downloadButtons}</div>
          <div class="download-help"><a href="tutoriais.html">Como instalar mods</a><a href="contato.html?assunto=${encodeURIComponent(`Link quebrado: ${mod.titulo}`)}&mensagem=${encodeURIComponent(`Olá, encontrei um link com problema no mod ${mod.titulo}. Página: ${location.href}`)}">Reportar link quebrado</a></div>
        </section>
        ${similaresHtml}
        <div class="btn-group-container"><a href="#" class="btn-voltar detail-back-button">&#8592; Voltar aos mods</a></div>
        
        <div class="comments-wrapper" id="comments-wrapper">
            <h3>Comentários</h3>
            <div id="comments-container">Carregando comentários...</div>
        </div>
      </div>`;
    
    document.querySelector(".detail-back-button").addEventListener("click",(e)=>{ e.preventDefault(); history.back(); });
    carregarComentarios(mod.id);
  }

  window.compartilharMod = async function(id, tituloMod) {
    const url = new URL(location.href);
    url.hash = `mod-${id}`;
    try {
      if (navigator.share) await navigator.share({ title: `${tituloMod} — Guika Mods RJ`, url: url.href });
      else {
        await navigator.clipboard.writeText(url.href);
        GuikaFeedback.toast('Link do mod copiado!', 'success');
      }
    } catch (erro) {
      if (erro?.name !== 'AbortError') GuikaFeedback.toast('Não foi possível compartilhar o link.', 'error');
    }
  };

  // LÓGICA DE COMENTÁRIOS E RESPOSTA
  window.carregarComentarios = async function(modId) {
      const cContainer = document.getElementById('comments-container');
      if(!window.supabaseGlobal || !cContainer) return;

      // Busca sessao fresca — fonte de verdade para user_id e username
      const { data: sessionData } = await window.supabaseGlobal.auth.getSession();
      const sessionUser = sessionData?.session?.user || null;

      // Sincroniza window.currentUser com a sessao real
      if(sessionUser) {
          if(!window.currentUser) window.currentUser = sessionUser;
          window.currentUser.id = sessionUser.id;
          // Garante username correto
          if(!window.currentUser.username) {
              window.currentUser.username = sessionUser.user_metadata?.username
                  || sessionUser.user_metadata?.full_name?.split(' ')[0]
                  || sessionUser.user_metadata?.name?.split(' ')[0]
                  || sessionUser.email?.replace('@guikamods.internal','')
                  || 'Usuario';
          }
      } else {
          window.currentUser = null;
      }

      const { data, error } = await window.supabaseGlobal
          .from('comentarios').select('*').eq('mod_id', modId).order('criado_em', { ascending: false }).limit(50);

      let html = '';

      if(sessionUser && window.currentUser) {
          const username = window.currentUser.username || window.currentUser.email?.replace('@guikamods.internal','') || 'Usuario';
          html += `
          <div class="comment-composer">
              <p>Comentando como: <strong>${escaparHtml(username)}</strong></p>
              <textarea id="novo-comentario-texto" placeholder="O que achou deste mod?" maxlength="1200"></textarea>
              <button data-action="enviarComentario" data-mod-id="${escaparHtml(modId)}" class="btn-voltar comment-submit">Postar Comentário</button>
          </div>`;
      } else {
          html += `
          <div class="login-prompt">
              <p class="login-prompt-title">Faça login para poder fazer um comentário.</p>
              <button data-action="abrirLogin" class="btn-voltar comment-login-button">Criar conta / Entrar</button>
          </div>`;
      }

      let commentsHtml = '';
      if(error || !data || data.length === 0) {
          commentsHtml += `<p class="comments-empty">Nenhum comentário ainda. Seja o primeiro!</p>`;
      } else {
          data.forEach(c => {
              const dataFormatada = new Date(c.criado_em).toLocaleString('pt-BR');
              const currentUsername = window.currentUser ? (window.currentUser.username || window.currentUser.email?.replace('@guikamods.internal','')) : '';
              const isAdmin = window.currentUser && window.currentUserIsAdmin;
              // Usa sessionUser.id (sessao fresca) como fonte de verdade para ownership
              const realUserId = sessionUser ? sessionUser.id : (window.currentUser ? window.currentUser.id : null);
              const isOwnerOrAdmin = realUserId && (realUserId === c.user_id || isAdmin);
              
              const deleteBtn = isOwnerOrAdmin ? `<button class="btn-delete" data-action="apagarComentario" data-comment-id="${escaparHtml(c.id)}" data-mod-id="${escaparHtml(modId)}">Apagar</button>` : '';
              const replyBtn = isAdmin && !c.resposta ? `<button class="btn-edit comment-reply-button" data-action="abrirResposta" data-comment-id="${escaparHtml(c.id)}">Responder</button>` : '';

              let respostaHtml = '';
              if(c.resposta) {
                  const deleteRespostaBtn = isAdmin ? `<button class="btn-delete admin-reply-delete" data-action="apagarResposta" data-comment-id="${escaparHtml(c.id)}" data-mod-id="${escaparHtml(modId)}">Excluir resposta</button>` : '';
                  respostaHtml = `
                  <div class="admin-reply">
                      <div class="admin-reply-heading">👑 Resposta do Admin ${deleteRespostaBtn}</div>
                      <div class="admin-reply-text">${escaparHtml(c.resposta)}</div>
                  </div>`;
              }

              let replyBoxHtml = `<div id="reply-box-${c.id}" class="reply-box">
                  <textarea id="reply-text-${c.id}" placeholder="Escreva a resposta do site..." maxlength="1200"></textarea>
                  <div class="reply-box-actions">
                      <button data-action="cancelarResposta" data-comment-id="${escaparHtml(c.id)}" class="reply-cancel">Cancelar</button>
                      <button data-action="enviarResposta" data-comment-id="${escaparHtml(c.id)}" data-mod-id="${escaparHtml(modId)}" class="reply-send">Enviar</button>
                  </div>
              </div>`;

              const isCommentAuthorAdmin = c.is_admin_comment === true;
              const authorLabel = isCommentAuthorAdmin 
                  ? `👑 ${escaparHtml(c.user_name)} <span class="admin-author-badge">Admin</span>`
                  : `👤 ${escaparHtml(c.user_name || 'Usuário')}`;

              commentsHtml += `
              <div class="comment-item">
                  <div class="comment-top">
                      <span class="comment-author">${authorLabel}</span>
                      <span class="comment-date">${dataFormatada}</span>
                  </div>
                  <div class="comment-text">${escaparHtml(c.texto)}</div>
                  ${respostaHtml}
                  ${(deleteBtn || replyBtn) ? `<div class="comment-actions">${replyBtn} ${deleteBtn}</div>` : ''}
                  ${isAdmin ? replyBoxHtml : ''}
              </div>`;
          });
      }
      html += `<div class="comments-list">${commentsHtml}</div>${data?.length === 50 ? '<p class="comments-limit-note">Exibindo os 50 comentários mais recentes.</p>' : ''}`;
      cContainer.innerHTML = html;
  };

  window.enviarComentario = async function(modId, botao) {
      const texto = document.getElementById('novo-comentario-texto').value.trim();
      if(!texto) return;

      const btn = botao; btn.disabled = true; btn.innerText = "Enviando...";

      // Busca sessao fresca para garantir o user_id correto da conta atual
      const { data: sessionData } = await window.supabaseGlobal.auth.getSession();
      const sessionUser = sessionData?.session?.user;
      if(!sessionUser) {
          GuikaFeedback.toast("Você precisa estar logado para comentar.", 'error');
          btn.disabled = false; btn.innerText = "Postar Comentario";
          return;
      }

      // Sincroniza currentUser com a sessao real
      if(window.currentUser) window.currentUser.id = sessionUser.id;
      const username = window.currentUser?.username
          || sessionUser.user_metadata?.username
          || sessionUser.email?.replace('@guikamods.internal','')
          || 'Usuario';

      const { error } = await window.supabaseGlobal.from('comentarios').insert({
          mod_id: modId,
          user_id: sessionUser.id,
          user_name: username,
          texto: texto
      });

      if(!error) { carregarComentarios(modId); } 
      else { 
          GuikaFeedback.toast("Erro ao enviar comentário: " + error.message, 'error');
          btn.disabled = false; btn.innerText = "Postar Comentario"; 
      }
  };

  window.apagarComentario = async function(comentarioId, modId) {
      if(!await GuikaFeedback.confirmar("Tem certeza que deseja apagar este comentário?")) return;
      const { error } = await window.supabaseGlobal
          .rpc('admin_apagar_comentario', { comentario_id: comentarioId });
      if(!error) { 
          carregarComentarios(modId); 
      } else { 
          console.error('Erro apagar:', error);
          GuikaFeedback.toast("Erro ao apagar: " + error.message, 'error');
      }
  };

  window.abrirResposta = function(id) {
      const box = document.getElementById('reply-box-'+id);
      if(box) box.style.display = 'block';
  };
  
  window.cancelarResposta = function(id) {
      const box = document.getElementById('reply-box-'+id);
      const txt = document.getElementById('reply-text-'+id);
      if(box) box.style.display = 'none';
      if(txt) txt.value = '';
  };

  window.enviarResposta = async function(comentarioId, modId) {
      const txtEl = document.getElementById('reply-text-'+comentarioId);
      const texto = txtEl ? txtEl.value.trim() : '';
      if(!texto) return;
      const { error } = await window.supabaseGlobal
          .rpc('admin_responder_comentario', { comentario_id: comentarioId, texto_resposta: texto });
      if(!error) { 
          carregarComentarios(modId); 
      } else { 
          console.error('Erro resposta:', error);
          GuikaFeedback.toast("Erro ao enviar resposta: " + error.message, 'error');
      }
  };

  window.apagarResposta = async function(comentarioId, modId) {
      if(!await GuikaFeedback.confirmar("Tem certeza que deseja apagar esta resposta?")) return;
      const { error } = await window.supabaseGlobal
          .rpc('admin_apagar_resposta', { comentario_id: comentarioId });
      if(!error) { 
          carregarComentarios(modId); 
      } else { 
          console.error('Erro apagar resposta:', error);
          GuikaFeedback.toast("Erro ao apagar resposta: " + error.message, 'error');
      }
  };

  // LÓGICA DE AUTENTICAÇÃO (LOGIN VIA USERNAME + SENHA)
  window.alternarParaCadastro = () => {
      document.getElementById('auth-form-login').style.display = 'none';
      document.getElementById('auth-form-cadastro').style.display = 'flex';
      document.getElementById('auth-social-btns').style.display = 'none';
      document.getElementById('auth-modal-titulo').innerText = 'Criar Conta';
      document.getElementById('auth-modal-subtitulo').innerText = 'Escolha um usuário e senha para entrar.';
      document.getElementById('auth-msg').innerText = '';
  };

  window.alternarParaLogin = () => {
      document.getElementById('auth-form-cadastro').style.display = 'none';
      document.getElementById('auth-form-login').style.display = 'flex';
      document.getElementById('auth-social-btns').style.display = 'block';
      document.getElementById('auth-modal-titulo').innerText = 'Acesse sua Conta';
      document.getElementById('auth-modal-subtitulo').innerText = 'Entre para curtir, comentar e acompanhar mods.';
      document.getElementById('auth-msg').innerText = '';
  };

  window.abrirModalLogin = () => { 
      const modal = document.getElementById('auth-modal');
      modal.style.display = 'flex';
      modal.setAttribute('aria-hidden', 'false');
      document.getElementById('auth-msg').innerText = '';
      alternarParaLogin();
      window.GuikaDialog?.abrir(modal, document.getElementById('auth-username'));
  };

  window.fecharModalLogin = () => { 
      const modal = document.getElementById('auth-modal');
      modal.style.display = 'none';
      modal.setAttribute('aria-hidden', 'true');
      window.GuikaDialog?.fechar(modal);
      document.getElementById('auth-username').value = '';
      document.getElementById('auth-senha').value = '';
      document.getElementById('cad-username').value = '';
      document.getElementById('cad-senha').value = '';
      document.getElementById('auth-msg').innerText = '';
  };

  window.fazerLoginEmail = async () => {
      if(!window.supabaseGlobal) return;
      const username = document.getElementById('auth-username').value.trim();
      const senha = document.getElementById('auth-senha').value;
      const msg = document.getElementById('auth-msg');
      
      if(!username || !senha) { msg.style.color = "#ef4444"; msg.innerText = "Preencha o usuário e a senha."; return; }
      msg.style.color = "var(--muted)"; msg.innerText = "Entrando...";

      const email = usernameParaEmail(username);
      const { data, error } = await window.supabaseGlobal.auth.signInWithPassword({ email, password: senha });

      if(error) { 
          msg.style.color = "#ef4444";
          if(error.message === "Invalid login credentials") {
              msg.innerText = "Usuário ou senha incorretos. Se você criou a conta antes da atualização do site, crie uma nova conta com o mesmo nome de usuário.";
          } else {
              msg.innerText = error.message;
          }
      } else {
          // Garante que o perfil existe e é marcado como admin se for conta admin
          if(data.session?.user) {
              const userId = data.session.user.id;
              
              await window.supabaseGlobal.from('perfis').upsert({ 
                  id: userId, 
                  username: username,
                  // is_admin gerenciado apenas pelo banco,
                  criado_em: new Date().toISOString()
              }, { onConflict: 'id' });
          }
          fecharModalLogin();
      }
  };

  window.criarContaEmail = async () => {
      if(!window.supabaseGlobal) return;
      const username = document.getElementById('cad-username').value.trim();
      const senha = document.getElementById('cad-senha').value;
      const msg = document.getElementById('auth-msg');
      
      if(!username || !senha) { msg.style.color = "#ef4444"; msg.innerText = "Preencha o usuário e a senha."; return; }
      if(username.length < 3) { msg.style.color = "#ef4444"; msg.innerText = "Usuário precisa ter pelo menos 3 caracteres."; return; }
      if(!/^[a-zA-Z0-9_]+$/.test(username)) { msg.style.color = "#ef4444"; msg.innerText = "Usuário só pode ter letras, números e _."; return; }
      if(senha.length < 6) { msg.style.color = "#ef4444"; msg.innerText = "A senha precisa ter pelo menos 6 caracteres."; return; }
      
      msg.style.color = "var(--muted)"; msg.innerText = "Criando conta...";

      const email = usernameParaEmail(username);
      const { data, error } = await window.supabaseGlobal.auth.signUp({
          email,
          password: senha,
          options: { data: { username: username } }
      });

      if(error) { 
          msg.style.color = "#ef4444";
          msg.innerText = error.message === "User already registered" ? "Este usuário já existe. Tente outro." : error.message;
      } else {
          // Pega o user do data ou da sessão atual (quando confirm email está desligado)
          const userId = data.user?.id || data.session?.user?.id;
          if(userId) {
              const { error: perfisError } = await window.supabaseGlobal.from('perfis').upsert({ 
                  id: userId, 
                  username: username,
                  criado_em: new Date().toISOString()
              }, { onConflict: 'id' });
              if(perfisError) console.error('Erro ao salvar perfil:', perfisError);
          }
          msg.style.color = "#10b981";
          msg.innerText = "Conta criada! Agora clique em Entrar.";
          setTimeout(() => alternarParaLogin(), 1500);
      }
  };

  window.loginComGoogle = async () => {
      if(!window.supabaseGlobal) return;
      const { error } = await window.supabaseGlobal.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: window.location.href }
      });
      if(error) { document.getElementById('auth-msg').style.color = '#ef4444'; document.getElementById('auth-msg').innerText = 'Erro ao entrar com Google: ' + error.message; }
  };

  window.loginComDiscord = async () => {
      if(!window.supabaseGlobal) return;
      const { error } = await window.supabaseGlobal.auth.signInWithOAuth({
          provider: 'discord',
          options: { redirectTo: window.location.href }
      });
      if(error) { document.getElementById('auth-msg').style.color = '#ef4444'; document.getElementById('auth-msg').innerText = 'Erro ao entrar com Discord: ' + error.message; }
  };

  window.abrirPerfil = async () => {
      const modal = document.getElementById('perfil-modal');
      if(!modal || !window.currentUser) return;
      modal.style.display = 'flex';
      modal.setAttribute('aria-hidden', 'false');
      window.GuikaDialog?.abrir(modal, modal.querySelector('.close-perfil'));

      // Reseta para a aba Atividade ao abrir
      document.querySelectorAll('.perfil-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.perfil-tab-panel').forEach(p => p.classList.remove('active'));
      document.querySelector('.perfil-tab[data-tab="atividade"]')?.classList.add('active');
      document.getElementById('perfil-panel-atividade')?.classList.add('active');

      const username = window.currentUser.username || 'Usuário';
      const isAdmin = window.currentUserIsAdmin;
      document.getElementById('perfil-nome').innerText = username;
      document.getElementById('perfil-badge').innerText = isAdmin ? '👑 Admin' : 'Membro';

      atualizarBadgeMsgsPerfil();

      // Mods curtidos (via Supabase por user_id)
      const curtidosEl = document.getElementById('perfil-curtidos');
      curtidosEl.innerHTML = '<div class="perfil-empty">Carregando...</div>';
      try {
          const { data: curtidas } = await window.supabaseGlobal
              .from('curtidas').select('mod_id').eq('user_id', window.currentUser.id);
          if(!curtidas || curtidas.length === 0) {
              curtidosEl.innerHTML = '<div class="perfil-empty">Nenhum mod curtido ainda.</div>';
          } else {
              const likedIds = curtidas.map(c => c.mod_id);
              const modsLiked = modsSalvos.filter(m => likedIds.includes(m.id));
              if(modsLiked.length === 0) {
                  curtidosEl.innerHTML = '<div class="perfil-empty">Nenhum mod encontrado.</div>';
              } else {
                  curtidosEl.innerHTML = modsLiked.map(m => `
                       <div class="perfil-mod-item" data-action="abrirMod" data-mod-id="${escaparHtml(m.id)}">
                           <img class="perfil-mod-img" src="${escaparHtml(urlSegura(m.img, 'assets/mod-placeholder.svg'))}" alt="${escaparHtml(m.titulo)}" loading="lazy" width="120" height="80" data-hide-on-error>
                           <div class="perfil-mod-info"><p>${escaparHtml(m.titulo)}</p><span>${escaparHtml(m.categoria||'')}</span></div>
                      </div>`).join('');
              }
          }
      } catch(e) { console.error('Erro ao carregar mods curtidos:', e); curtidosEl.innerHTML = '<div class="perfil-empty">Erro ao carregar.</div>'; }

      // Mods comentados (via Supabase)
      const comentadosEl = document.getElementById('perfil-comentados');
      comentadosEl.innerHTML = '<div class="perfil-empty">Carregando...</div>';
      try {
          const { data } = await window.supabaseGlobal
              .from('comentarios').select('mod_id').eq('user_id', window.currentUser.id);
          if(!data || data.length === 0) {
              comentadosEl.innerHTML = '<div class="perfil-empty">Nenhum comentário ainda.</div>';
          } else {
              const modIdsUnicos = [...new Set(data.map(c => c.mod_id))];
              const modsComentados = modsSalvos.filter(m => modIdsUnicos.includes(m.id));
              if(modsComentados.length === 0) {
                  comentadosEl.innerHTML = '<div class="perfil-empty">Mods não encontrados.</div>';
              } else {
                  comentadosEl.innerHTML = modsComentados.map(m => `
                       <div class="perfil-mod-item" data-action="abrirMod" data-mod-id="${escaparHtml(m.id)}">
                           <img class="perfil-mod-img" src="${escaparHtml(urlSegura(m.img, 'assets/mod-placeholder.svg'))}" alt="${escaparHtml(m.titulo)}" loading="lazy" width="120" height="80" data-hide-on-error>
                           <div class="perfil-mod-info"><p>${escaparHtml(m.titulo)}</p><span>${escaparHtml(m.categoria||'')}</span></div>
                      </div>`).join('');
              }
          }
      } catch(e) { console.error('Erro ao carregar mods comentados:', e); comentadosEl.innerHTML = '<div class="perfil-empty">Erro ao carregar.</div>'; }
  };

  window.fecharPerfil = () => {
      const modal = document.getElementById('perfil-modal');
      if(modal) {
          modal.style.display = 'none';
          modal.setAttribute('aria-hidden', 'true');
          window.GuikaDialog?.fechar(modal);
      }
  };

  window.trocarAbaPerfil = function(aba, btn) {
      document.querySelectorAll('.perfil-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.perfil-tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('perfil-panel-' + aba).classList.add('active');
      if (aba === 'mensagens') carregarMsgsPerfil();
  };

  async function carregarMsgsPerfil() {
      if (!window.supabaseGlobal || !window.currentUser) return;
      const lista = document.getElementById('perfil-msgs-lista');
      lista.innerHTML = '<div class="perfil-empty">Carregando...</div>';

      const { data, error } = await window.supabaseGlobal
          .from('mensagens_contato')
          .select('*')
          .eq('user_id', window.currentUser.id)
          .order('created_at', { ascending: false });

      if (error || !data || data.length === 0) {
          lista.innerHTML = '<div class="perfil-empty">Você ainda não enviou nenhuma mensagem. <a href="contato.html" class="profile-contact-link">Fale conosco</a>.</div>';
          return;
      }

      // Marca todas as respostas existentes como vistas e limpa badges
      const idsComResposta = data.filter(m => m.resposta).map(m => m.id);
      if (idsComResposta.length > 0) {
          marcarRespostasComoVistas(idsComResposta);
          // Esconde badge da aba
          const badge = document.getElementById('perfil-badge-msgs');
          if (badge) badge.style.display = 'none';
          // Remove bolinha do nav
          const navBadge = document.querySelector('.nav-perfil-badge');
          if (navBadge) navBadge.remove();
      }

      lista.innerHTML = data.map(msg => {
          const dataStr = new Date(msg.created_at).toLocaleString('pt-BR');
          const respondida = !!msg.resposta;
          const statusHtml = respondida
              ? '<span class="perfil-msg-status respondida-tag">✅ Respondido</span>'
              : '<span class="perfil-msg-status aguardando">⏳ Aguardando resposta</span>';
          const respostaHtml = respondida ? `
              <div class="perfil-resposta-box">
                  <div class="label">👑 Resposta do Admin</div>
                  <p>${escaparHtml(msg.resposta)}</p>
              </div>` : '';
          return `
          <div class="perfil-msg-item ${respondida ? 'respondida' : 'nao-respondida'}">
              <div class="perfil-msg-assunto">📌 ${escaparHtml(msg.assunto||'Sem assunto')}</div>
              <div class="perfil-msg-data">${dataStr}</div>
              ${statusHtml}
              <div class="perfil-msg-texto">${escaparHtml(msg.mensagem||'')}</div>
              ${respostaHtml}
          </div>`;
      }).join('');
  }

  // Chave do localStorage para respostas já vistas pelo usuário
  function chaveRespostasVistas() {
      return 'respostas_vistas_' + (window.currentUser?.id || '');
  }
  function getRespostasVistas() {
      try { return JSON.parse(GuikaStorage.local.getItem(chaveRespostasVistas()) || '[]'); } catch(e) { console.error('Falha ao interpretar respostas vistas:', e); return []; }
  }
  function marcarRespostasComoVistas(ids) {
      try {
          const vistas = getRespostasVistas();
          const novas = [...new Set([...vistas, ...ids])];
          GuikaStorage.local.setItem(chaveRespostasVistas(), JSON.stringify(novas));
      } catch(e) { console.error('Falha ao marcar respostas como vistas:', e); }
  }

  // Atualiza badge da aba mensagens ao abrir o perfil
  // Mostra bolinha vermelha quando há RESPOSTAS NOVAS não vistas
  async function atualizarBadgeMsgsPerfil() {
      if (!window.supabaseGlobal || !window.currentUser) return;
      try {
          const { data } = await window.supabaseGlobal
              .from('mensagens_contato')
              .select('id, resposta')
              .eq('user_id', window.currentUser.id)
              .not('resposta', 'is', null);
          const badge = document.getElementById('perfil-badge-msgs');
          if (!badge) return;
          if (!data || data.length === 0) { badge.style.display = 'none'; return; }
          const vistas = getRespostasVistas();
          const novasRespostas = data.filter(m => !vistas.includes(m.id));
          if (novasRespostas.length > 0) {
              badge.textContent = novasRespostas.length;
              badge.style.display = 'inline-flex';
          } else {
              badge.style.display = 'none';
          }
      } catch(e) { console.error('Erro ao atualizar badge de mensagens:', e); }
  }

  // Também mostra badge no nome do usuário no nav quando há respostas novas
  async function verificarRespostasNovasParaUsuario() {
      if (!window.supabaseGlobal || !window.currentUser) return;
      try {
          const { data } = await window.supabaseGlobal
              .from('mensagens_contato')
              .select('id, resposta')
              .eq('user_id', window.currentUser.id)
              .not('resposta', 'is', null);
          if (!data || data.length === 0) return;
          const vistas = getRespostasVistas();
          const novas = data.filter(m => !vistas.includes(m.id));
          if (novas.length > 0) {
              // Adiciona bolinha vermelha no link do perfil no nav
              const menuItem = document.getElementById('auth-menu-item');
              if (menuItem) {
                  const link = menuItem.querySelector('a');
                  if (link && !link.querySelector('.nav-perfil-badge')) {
                      const dot = document.createElement('span');
                      dot.className = 'nav-perfil-badge';
                      dot.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;background:#ef4444;color:#fff;border-radius:50%;width:16px;height:16px;font-size:0.65rem;font-weight:700;margin-left:4px;vertical-align:middle;animation:pulse-nav 1.5s ease-in-out infinite;';
                      dot.textContent = novas.length;
                      link.appendChild(dot);
                  }
              }
          }
      } catch(e) { console.error('Erro ao verificar respostas novas:', e); }
  }

  // Verifica mensagens não lidas (só para admins)
  async function verificarMsgsAdmin(username) {
    if (!window.supabaseGlobal || !window.currentUserIsAdmin) return;
    try {
      const { count } = await window.supabaseGlobal
        .from('mensagens_contato')
        .select('id', { count: 'exact', head: true })
        .eq('lida', false);

      // botão admin removido do nav
    } catch(e) { console.error('Erro ao verificar mensagens administrativas:', e); }
  }

  window.fazerLogout = async () => {      fecharPerfil();
      if(window.supabaseGlobal) {
          const { error } = await window.supabaseGlobal.auth.signOut();
          if(error) console.error('Erro ao fazer logout:', error);
      }
      // Força limpeza local caso o evento não dispare
      window.currentUser = null;
      window.currentUserIsAdmin = false;
      const menuItem = document.getElementById('auth-menu-item');
      if (menuItem) menuItem.innerHTML = '<a href="#" data-action="abrirLogin">Entrar</a>';
      const hash = location.hash.replace('#','');
      if(hash.startsWith('mod-')) { carregarComentarios(hash.replace('mod-','')); }
  };

  function atualizarMenuUsuario(session) {
      const menuItem = document.getElementById('auth-menu-item');
      if(session && session.user) {
          window.currentUser = session.user;
          // Suporte a login por usuário/senha, Google e Discord
          let username = session.user.user_metadata?.username 
              || session.user.user_metadata?.custom_claims?.username
              || session.user.user_metadata?.preferred_username
              || session.user.user_metadata?.full_name
              || session.user.user_metadata?.name
              || (session.user.email && !session.user.email.includes('@guikamods.internal') ? session.user.email.split('@')[0] : null)
              || session.user.email?.replace('@guikamods.internal','')
              || 'Usuário';
          // Se vier nome completo (OAuth), pegar só o primeiro nome
          if(username && username.includes(' ')) username = username.split(' ')[0];
          window.currentUser.username = username;

          // Sincroniza perfil no banco (funciona para email e OAuth)
          if(window.supabaseGlobal) {
              
              window.supabaseGlobal.from('perfis').upsert({ 
                  id: session.user.id, username: username,
                  criado_em: new Date().toISOString()
              }, { onConflict: 'id' }).then(() => {});
          }

          // Consulta is_admin no banco antes de liberar funcionalidades
          verificarSeAdmin(session.user.id).then(isAdm => {
              window.currentUserIsAdmin = isAdm;
              menuItem.innerHTML = `<a href="#" class="auth-profile-link" data-action="abrirPerfil">&#128100; ${escaparHtml(username)}</a>`;
              verificarMsgsAdmin(username);
              verificarRespostasNovasParaUsuario();
          });
      } else {
          window.currentUser = null;
          menuItem.innerHTML = `<a href="#" data-action="abrirLogin">Entrar</a>`;
      }
      const hash = location.hash.replace("#","");
      if(hash.startsWith("mod-")) { carregarComentarios(hash.replace("mod-","")); }
  }

  function atualizarContadores(){
    const contadores={motos:0,mapas:0,pecas:0,personagens:0,outros:0};
    modsSalvos.forEach(m=>{if(contadores[m.categoria]!=undefined) contadores[m.categoria]++;});
    const total=modsSalvos.length;
    document.querySelectorAll(".interativo[data-cat]").forEach(a=>{
      const c=a.getAttribute("data-cat"); const num=c==="todos"?total:(contadores[c]||0); const texto=a.textContent.replace(/\(\d+\)/,"");
      if(a.closest('aside')) { a.textContent=texto.trim()+" ("+num+")"; }
    });
  }

  function renderMaisRecentes(limite = 3) {
    const container = document.getElementById("lista-recentes"); if (!container) return;
    if(!LOADED && modsSalvos.length === 0) { container.innerHTML = "<p class='sidebar-status'>Carregando...</p>"; return; }
    const modsOrdenados = [...modsSalvos].sort((a, b) => { const dateA_ms = new Date(a.timestamp || a.data || 0).getTime() || 0; const dateB_ms = new Date(b.timestamp || b.data || 0).getTime() || 0; return dateB_ms - dateA_ms; });
    const recentes = modsOrdenados.slice(0, limite);
    container.innerHTML = ""; if (recentes.length === 0) { container.innerHTML = "<p class='sidebar-status'>Nenhum mod recente.</p>"; return; }
    recentes.forEach(mod => {
          const item = document.createElement("div"); item.className = "recent-item"; const dataMod = formatarData(mod.timestamp || mod.data); 
          item.innerHTML = `<a href="#mod-${escaparHtml(mod.id)}"><img src="${escaparHtml(urlSegura(mod.img, 'assets/mod-placeholder.svg'))}" alt="${escaparHtml(mod.titulo)}" loading="lazy"></a><p class="recent-title"><a href="#mod-${escaparHtml(mod.id)}">${escaparHtml(mod.titulo)}</a></p><p><strong>Lançamento:</strong> ${escaparHtml(dataMod)}</p>`; 
          item.querySelector('a').addEventListener("click", (e) => { e.preventDefault(); location.hash = "mod-" + mod.id; }); container.appendChild(item);
    });
  }

  function renderPopulares() {
    const container = document.getElementById("lista-populares"); if (!container) return;
    if(!LOADED && modsSalvos.length === 0) { container.innerHTML = "<li><span class='text-muted'>Carregando...</span></li>"; return; }
    const populares = modsSalvos.filter(m => m.destaque === true);
    populares.sort((a, b) => { return new Date(b.timestamp || b.data || 0).getTime() - new Date(a.timestamp || a.data || 0).getTime(); });
    container.innerHTML = ""; if (populares.length === 0) { container.innerHTML = "<li><span class='text-muted'>Nenhum destaque.</span></li>"; return; }
    populares.forEach(mod => {
       const li = document.createElement("li"); const a = document.createElement("a"); a.href = "#mod-" + mod.id; a.textContent = mod.titulo; 
       a.addEventListener("click", (e) => { e.preventDefault(); location.hash = "mod-" + mod.id; });
       li.appendChild(a); container.appendChild(li);
    });
  }

  function atualizarTitulo(cat){
    if(!cat || cat==="inicio" || cat==="") { titulo.textContent="Últimas Postagens"; document.title = 'Guika Mods RJ — Blog de Mods GTA SA'; }
    else if(cat.startsWith("mod")) titulo.textContent="Detalhes do Mod";
    else titulo.textContent=nomesCategorias[cat]||"Mods";
  }

  function inicializar(){
    const hash=location.hash.replace("#",""); const query=searchInput.value.trim();
    document.querySelectorAll('[data-cat]').forEach(botao => {
      const ativo = botao.dataset.cat === (hash || 'todos');
      botao.classList.toggle('is-active', ativo);
      botao.setAttribute('aria-pressed', String(ativo));
    });
    if(hash.startsWith("mod-")){const id=hash.replace("mod-","");mostrarDetalhe(id);return;}
    atualizarTitulo(hash); renderMods(hash,query); atualizarContadores();
  }

  window.addEventListener("hashchange", () => { fadeOutIn(inicializar); });
  document.querySelectorAll("[data-cat]").forEach(link=>{ link.addEventListener("click",e=>{ e.preventDefault(); location.hash=e.target.getAttribute("data-cat"); }); });

  inicializar();
  const hash=location.hash.replace("#",""); if(hash.startsWith("mod-")){mostrarDetalhe(hash.replace("mod-",""));}
  renderMaisRecentes(); renderPopulares(); 

  function handleSearch(input = searchInput){
    const hash=location.hash.replace("#","");
    const query=input.value.trim();
    searchInput.value = query;
    mobileSearchInput.value = query;
    const url = new URL(location.href);
    if (query) url.searchParams.set('q', query); else url.searchParams.delete('q');
    history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    fadeOutIn(()=>renderMods(hash,query));
  }
  searchBtn.addEventListener("click", () => handleSearch(searchInput)); searchInput.addEventListener("keyup", (e) => { if (e.key === "Enter") { handleSearch(searchInput); } });
  mobileSearchBtn.addEventListener("click", () => handleSearch(mobileSearchInput));
  mobileSearchInput.addEventListener("keyup", e => { if (e.key === 'Enter') handleSearch(mobileSearchInput); });
  catalogSort.addEventListener('change', () => {
    GuikaStorage.local.setItem('catalog_sort', catalogSort.value);
    paginaAtualGlobal = 1;
    renderMods(location.hash.replace('#', ''), searchInput.value.trim());
  });

  // SUPABASE INICIALIZAÇÃO E LISTENERS
  (function(){
    const { supabaseUrl, supabaseAnonKey: supabaseKey } = window.GuikaConfig;
    const supabase = window.supabase.createClient(supabaseUrl, supabaseKey);
    window.supabaseGlobal = supabase;

    supabase.auth.getSession().then(({ data: { session } }) => { atualizarMenuUsuario(session); });
    supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        window.currentUser = null;
        const menuItem = document.getElementById('auth-menu-item');
        if (menuItem) menuItem.innerHTML = '<a href="#" data-action="abrirLogin">Entrar</a>';
        fecharPerfil();
        const hash = location.hash.replace('#','');
        if(hash.startsWith('mod-')) { carregarComentarios(hash.replace('mod-','')); }
      } else {
        atualizarMenuUsuario(session);
      }
    });

    function refreshUI(){ try{ limparSkeletons(); inicializar(); renderMaisRecentes(); renderPopulares(); }catch(erro){ console.error('Erro ao atualizar a interface de mods:', erro); } }
    GuikaModsService.iniciar({
      client: supabase,
      mods: modsSalvos,
      aoAtualizar: refreshUI,
      aoCarregar: () => { LOADED = true; refreshUI(); }
    });
  })();
});
