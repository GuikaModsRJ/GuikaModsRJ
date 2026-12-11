(function configurarEventosDaInterface(global) {
  'use strict';

  let gatilhoAnterior = null;

  function elementosFocaveis(container) {
    return [...container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter(elemento => elemento.offsetParent !== null);
  }

  global.GuikaDialog = Object.freeze({
    abrir(modal, focoInicial) {
      gatilhoAnterior = document.activeElement;
      document.body.classList.add('modal-open');
      requestAnimationFrame(() => (focoInicial || elementosFocaveis(modal)[0])?.focus());
    },
    fechar() {
      document.body.classList.remove('modal-open');
      gatilhoAnterior?.focus?.();
      gatilhoAnterior = null;
    }
  });

  const actions = {
    abrirLogin: () => global.abrirModalLogin?.(),
    fecharLogin: () => global.fecharModalLogin?.(),
    loginGoogle: () => global.loginComGoogle?.(),
    loginDiscord: () => global.loginComDiscord?.(),
    loginEmail: () => global.fazerLoginEmail?.(),
    mostrarCadastro: () => global.alternarParaCadastro?.(),
    criarConta: () => global.criarContaEmail?.(),
    mostrarLogin: () => global.alternarParaLogin?.(),
    fecharPerfil: () => global.fecharPerfil?.(),
    abrirPerfil: () => global.abrirPerfil?.(),
    logout: () => global.fazerLogout?.(),
    enviarContato: () => global.enviarContato?.()
  };

  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-action]');
    if (!trigger) return;
    const action = trigger.dataset.action;
    if (action === 'trocarAbaPerfil') {
      global.trocarAbaPerfil?.(trigger.dataset.tab, trigger);
    } else if (action === 'curtirMod') {
      global.curtirMod?.(trigger.dataset.modId);
    } else if (action === 'compartilharMod') {
      global.compartilharMod?.(trigger.dataset.modId, trigger.dataset.modTitle);
    } else if (action === 'enviarComentario') {
      global.enviarComentario?.(trigger.dataset.modId, trigger);
    } else if (action === 'apagarComentario') {
      global.apagarComentario?.(trigger.dataset.commentId, trigger.dataset.modId);
    } else if (action === 'abrirResposta') {
      global.abrirResposta?.(trigger.dataset.commentId);
    } else if (action === 'cancelarResposta') {
      global.cancelarResposta?.(trigger.dataset.commentId);
    } else if (action === 'enviarResposta') {
      global.enviarResposta?.(trigger.dataset.commentId, trigger.dataset.modId);
    } else if (action === 'apagarResposta') {
      global.apagarResposta?.(trigger.dataset.commentId, trigger.dataset.modId);
    } else if (action === 'abrirMod') {
      global.fecharPerfil?.();
      location.hash = `mod-${trigger.dataset.modId}`;
    } else if (actions[action]) {
      event.preventDefault();
      actions[action]();
    }
  });

  document.addEventListener('error', event => {
    if (event.target.matches('img[data-hide-on-error]')) event.target.style.display = 'none';
  }, true);

  document.addEventListener('click', event => {
    if (event.target.matches('[data-close-on-backdrop="perfil"]')) global.fecharPerfil?.();
  });

  document.addEventListener('submit', event => {
    if (event.target.id === 'search-form') event.preventDefault();
    if (event.target.id === 'contact-form') {
      event.preventDefault();
      global.enviarContato?.();
    }
  });

  document.addEventListener('keydown', event => {
    const modal = document.querySelector('.modal-overlay[aria-hidden="false"], .perfil-overlay[aria-hidden="false"]');
    if (modal && event.key === 'Escape') {
      event.preventDefault();
      if (modal.id === 'auth-modal') global.fecharModalLogin?.();
      if (modal.id === 'perfil-modal') global.fecharPerfil?.();
      return;
    }
    if (modal && event.key === 'Tab') {
      const focaveis = elementosFocaveis(modal);
      if (!focaveis.length) return;
      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      if (event.shiftKey && document.activeElement === primeiro) { event.preventDefault(); ultimo.focus(); }
      else if (!event.shiftKey && document.activeElement === ultimo) { event.preventDefault(); primeiro.focus(); }
    }

    if (event.key === 'Enter' && document.activeElement?.id === 'auth-username') global.fazerLoginEmail?.();
    if (event.key === 'Enter' && document.activeElement?.id === 'auth-senha') global.fazerLoginEmail?.();
    if (event.key === 'Enter' && document.activeElement?.id === 'cad-username') document.getElementById('cad-senha')?.focus();
    if (event.key === 'Enter' && document.activeElement?.id === 'cad-senha') global.criarContaEmail?.();
  });

  const dropdown = document.querySelector('.dropdown');
  const dropdownTrigger = dropdown?.querySelector('.dropdown-trigger');
  dropdownTrigger?.addEventListener('click', () => {
    const aberto = dropdown.classList.toggle('is-open');
    dropdownTrigger.setAttribute('aria-expanded', String(aberto));
  });
  document.addEventListener('click', event => {
    if (!dropdown || dropdown.contains(event.target)) return;
    dropdown.classList.remove('is-open');
    dropdownTrigger?.setAttribute('aria-expanded', 'false');
  });
})(window);
