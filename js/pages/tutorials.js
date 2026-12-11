  // Hambúrguer mobile
  (function() {
    const btn = document.getElementById('hamburger-btn');
    const menu = document.getElementById('nav-menu');
    if (!btn || !menu) return;
    btn.addEventListener('click', function() {
      const open = menu.classList.toggle('open');
      btn.classList.toggle('open', open);
    });
  })();

  // Publique somente IDs reais do canal oficial.
  const meusVideos = [];

  const container = document.getElementById('grade-videos');
  
  if(meusVideos.length === 0){
      container.innerHTML = `<section class="tutorials-empty"><span aria-hidden="true">▶</span><h3>Novos tutoriais em preparação</h3><p>Enquanto isso, acompanhe os vídeos diretamente no canal oficial.</p><a href="https://www.youtube.com/@GuikaModsRJ" target="_blank" rel="noopener">Abrir canal no YouTube</a></section>`;
  }

  meusVideos.forEach(video => {
    const card = document.createElement('div');
    card.className = 'video-card';
    card.innerHTML = `
      <div class="video-wrapper">
        <iframe src="https://www.youtube.com/embed/${video.id}" title="${video.titulo}" allowfullscreen></iframe>
      </div>
      <div class="card-content">
        <h3>${video.titulo}</h3>
        <p>${video.descricao}</p>
      </div>
    `;
    container.appendChild(card);
  });
