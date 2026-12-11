(function configurarBibliotecaDeMidia(global) {
  'use strict';

  function criar({ client, grid, summary, reloadButton, getMods, onUse }) {
    let carregada = false;

    async function carregar() {
      grid.innerHTML = '<div class="media-empty">Carregando imagens...</div>';
      const { data, error } = await client.storage.from('imagens_mods').list('', {
        limit: 100,
        sortBy: { column: 'updated_at', order: 'desc' }
      });
      if (error) {
        grid.innerHTML = '<div class="media-empty">Não foi possível carregar a biblioteca.</div>';
        summary.textContent = 'Erro ao consultar o Storage.';
        global.GuikaFeedback.toast('Erro ao carregar imagens: ' + error.message, 'error');
        return;
      }

      carregada = true;
      const arquivos = (data || []).filter(item => item.id && item.name);
      summary.textContent = `${arquivos.length} imagem(ns) encontrada(s).`;
      if (!arquivos.length) {
        grid.innerHTML = '<div class="media-empty">Nenhuma imagem enviada ainda.</div>';
        return;
      }

      const { escaparHtml } = global.GuikaUtils;
      grid.innerHTML = arquivos.map(arquivo => {
        const { data: publicData } = client.storage.from('imagens_mods').getPublicUrl(arquivo.name);
        const url = publicData.publicUrl;
        const emUso = getMods().some(([, mod]) => mod.img === url);
        return `<article class="media-card"><img src="${escaparHtml(url)}" alt="" loading="lazy"><div class="media-card-body"><p class="media-card-name" title="${escaparHtml(arquivo.name)}">${escaparHtml(arquivo.name)}</p><div class="media-card-actions"><button type="button" class="media-use" data-media-action="use" data-media-url="${escaparHtml(url)}">Usar</button><button type="button" class="media-delete" data-media-action="delete" data-media-name="${escaparHtml(arquivo.name)}" ${emUso ? 'disabled title="Imagem usada por um mod"' : ''}>${emUso ? 'Em uso' : 'Excluir'}</button></div></div></article>`;
      }).join('');
    }

    async function aoClicar(event) {
      const botao = event.target.closest('[data-media-action]');
      if (!botao || botao.disabled) return;
      if (botao.dataset.mediaAction === 'use') {
        onUse(botao.dataset.mediaUrl);
        global.GuikaFeedback.toast('Imagem selecionada para o formulário.', 'success');
        return;
      }
      const confirmou = await global.GuikaFeedback.confirmar('Excluir esta imagem do Storage? Essa ação não poderá ser desfeita.', 'Excluir imagem');
      if (!confirmou) return;
      const { error } = await client.storage.from('imagens_mods').remove([botao.dataset.mediaName]);
      if (error) global.GuikaFeedback.toast('Erro ao excluir imagem: ' + error.message, 'error');
      else {
        global.GuikaFeedback.toast('Imagem excluída.', 'success');
        await carregar();
      }
    }

    reloadButton.addEventListener('click', () => { carregada = false; carregar(); });
    grid.addEventListener('click', aoClicar);

    return Object.freeze({
      carregarSeNecessario() { if (!carregada) carregar(); },
      recarregar() { carregada = false; return carregar(); }
    });
  }

  global.GuikaAdminMedia = Object.freeze({ criar });
})(window);
