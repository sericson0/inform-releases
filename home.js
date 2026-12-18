(() => {
  const preview = document.querySelector('[data-motion-preview]');
  const toggle = document.querySelector('.preview-toggle');
  const film = document.querySelector('.promo-dialog');
  const player = film.querySelector('video');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let enabled = !motion.matches && !navigator.connection?.saveData;
  let visible = false;

  function sync() {
    if (enabled && visible && !document.hidden && !film.open) {
      preview.play().catch(() => {}); // Autoplay can be blocked in low power mode.
    } else {
      preview.pause();
    }
  }

  function updateButton() {
    toggle.classList.toggle('playing', !preview.paused);
    toggle.setAttribute('aria-label', preview.paused ? 'Play preview' : 'Pause preview');
  }
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    enabled = preview.paused;
    sync();
  });
  preview.addEventListener('play', updateButton);
  preview.addEventListener('pause', updateButton);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', () => {
    if (motion.matches) enabled = false;
    sync();
  });

  if (film.showModal) {
    document.querySelector('.watch-film').addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      film.showModal();
      sync();
      player.play().catch(() => {}); // Native controls remain available.
    });
    film.addEventListener('click', event => {
      if (event.target === film) film.close();
    });
    film.addEventListener('close', () => {
      player.pause();
      player.currentTime = 0;
      sync();
    });
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.15;
      sync();
    }, {threshold: 0.15}).observe(preview);
  } else {
    visible = true;
    sync();
  }
})();
