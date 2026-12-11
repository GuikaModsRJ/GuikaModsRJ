(function configurarFeedback(global) {
  'use strict';

  function garantirRegiao() {
    let regiao = document.getElementById('app-feedback');
    if (regiao) return regiao;
    regiao = document.createElement('div');
    regiao.id = 'app-feedback';
    regiao.className = 'app-feedback';
    regiao.setAttribute('aria-live', 'polite');
    regiao.setAttribute('aria-atomic', 'true');
    document.body.appendChild(regiao);
    return regiao;
  }

  function toast(mensagem, tipo = 'info', duracao = 4200) {
    const item = document.createElement('div');
    item.className = `app-toast app-toast-${tipo}`;
    item.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
    const texto = document.createElement('span');
    texto.textContent = String(mensagem);
    const fechar = document.createElement('button');
    fechar.type = 'button';
    fechar.className = 'app-toast-close';
    fechar.setAttribute('aria-label', 'Fechar notificação');
    fechar.textContent = '×';
    fechar.addEventListener('click', () => item.remove());
    item.append(texto, fechar);
    garantirRegiao().appendChild(item);
    requestAnimationFrame(() => item.classList.add('is-visible'));
    setTimeout(() => {
      item.classList.remove('is-visible');
      setTimeout(() => item.remove(), 220);
    }, duracao);
  }

  function confirmar(mensagem, titulo = 'Confirmar ação') {
    return new Promise(resolve => {
      const overlay = document.createElement('div');
      overlay.className = 'app-confirm-overlay';
      overlay.innerHTML = `<section class="app-confirm" role="alertdialog" aria-modal="true" aria-labelledby="app-confirm-title" aria-describedby="app-confirm-text"><h2 id="app-confirm-title"></h2><p id="app-confirm-text"></p><div class="app-confirm-actions"><button type="button" class="app-confirm-cancel">Cancelar</button><button type="button" class="app-confirm-accept">Confirmar</button></div></section>`;
      overlay.querySelector('#app-confirm-title').textContent = titulo;
      overlay.querySelector('#app-confirm-text').textContent = mensagem;
      const cancelar = overlay.querySelector('.app-confirm-cancel');
      const aceitar = overlay.querySelector('.app-confirm-accept');
      const anterior = document.activeElement;
      const concluir = valor => { overlay.remove(); anterior?.focus?.(); resolve(valor); };
      cancelar.addEventListener('click', () => concluir(false));
      aceitar.addEventListener('click', () => concluir(true));
      overlay.addEventListener('click', event => { if (event.target === overlay) concluir(false); });
      overlay.addEventListener('keydown', event => {
        if (event.key === 'Escape') concluir(false);
        if (event.key === 'Tab') {
          if (event.shiftKey && document.activeElement === cancelar) { event.preventDefault(); aceitar.focus(); }
          else if (!event.shiftKey && document.activeElement === aceitar) { event.preventDefault(); cancelar.focus(); }
        }
      });
      document.body.appendChild(overlay);
      cancelar.focus();
    });
  }

  global.GuikaFeedback = Object.freeze({ toast, confirmar });
})(window);
