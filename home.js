(() => {
  const video = document.querySelector('.reel video');
  const toggle = document.querySelector('.film-toggle');
  video.controls = false;
  video.muted = true;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let enabled = !motion.matches && !navigator.connection?.saveData;
  let visible = false;

  function sync() {
    if (enabled && visible && !document.hidden) {
      video.play().catch(() => {}); // Autoplay can be blocked in low power mode.
    } else {
      video.pause();
    }
  }

  function updateButton() {
    toggle.classList.toggle('playing', !video.paused);
    toggle.setAttribute('aria-label', video.paused ? 'Play video' : 'Pause video');
  }
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    enabled = video.paused;
    sync();
  });
  video.addEventListener('play', updateButton);
  video.addEventListener('pause', updateButton);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', () => {
    if (motion.matches) enabled = false;
    sync();
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.15;
      sync();
    }, {threshold: 0.15}).observe(video);
  } else {
    visible = true;
    sync();
  }
})();
