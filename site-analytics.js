// The release includes the site's existing GA4 and Clarity tags. No identifiers,
// URLs, form text or error messages are read from visitors for these events.
(() => {
  if (!window.gtag && !window.clarity) return;
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;

  const video = document.querySelector('.reel video');
  let content = 'none';
  let depth = 'none';
  let scene = 'none';
  let manual = false;
  const once = new Set();

  function send(name, fields = {}) {
    const params = { ...fields };
    if (video) {
      params.content_section = content;
      params.promo_depth = depth;
      params.promo_scene = scene;
    }
    // Never block navigation, playback or a form if a provider is unavailable.
    try { window.gtag?.('event', name, params); } catch {}
    try {
      window.clarity?.('event', name);
      if (name === 'store_click') {
        window.clarity?.('set', 'store_button', fields.link_id);
        window.clarity?.('set', 'store_after_section', content);
        window.clarity?.('set', 'store_promo_depth', depth);
      }
    } catch {}
  }

  function first(name, fields) {
    if (once.has(name)) return;
    once.add(name);
    send(name, fields);
  }

  // Fixed destinations only. In particular, never copy a mailto query string.
  function click(event) {
    if (event.type === 'auxclick' && event.button !== 1) return;
    const link = event.target.closest('a');
    if (!link) return;
    const placement = link.closest('header') ? 'header'
      : link.closest('footer') ? 'footer'
      : link.closest('.home-hero') ? 'hero'
      : link.closest('#get') ? 'download'
      : link.closest('.sharing') ? 'shared_spaces'
      : link.closest('.tracking') ? 'tracking'
      : link.closest('#demo') ? 'demo' : 'body';

    if (link.matches('a.badge')) {
      const apple = link.classList.contains('badge-apple');
      send('store_click', {
        store: apple ? 'app_store' : 'google_play',
        placement: placement === 'hero' ? 'hero' : 'footer',
        link_id: link.id,
        link_domain: apple ? 'apps.apple.com' : 'play.google.com'
      });
      return;
    }
    let action;
    if (link.hasAttribute('data-updates-open')) action = 'updates_open';
    else if (link.protocol === 'mailto:') action = 'email_click';
    else if (link.hostname === 'www.instagram.com') action = 'instagram_click';
    else if (link.origin === location.origin) {
      const pages = { '/support.html': 'support_click', '/feedback.html': 'feedback_click',
        '/privacy.html': 'privacy_click' };
      const anchors = { '#get': 'get_app_click', '#demo': 'demo_click', '#plans': 'plans_click',
        '#features': 'features_click', '#faq': 'faq_click' };
      action = anchors[link.hash] || pages[link.pathname];
    }
    if (action) send(action, { placement });
  }
  document.addEventListener('click', click, true);
  document.addEventListener('auxclick', click, true);

  document.querySelectorAll('details[data-topic]').forEach(item => {
    item.addEventListener('toggle', () => {
      if (item.open) send('faq_open', { faq_topic: item.dataset.topic });
    });
  });

  // These outcomes are emitted by the handlers after checking server responses.
  // A generic submit or an email confirmation prompt is not a completed lead.
  const demo = document.querySelector('[data-demo-request]');
  const inquiry = () => ({
    inquiry_type: demo.querySelector('[data-inquiry-interest]').value === 'platform'
      ? 'platform' : 'coaching'
  });
  demo?.addEventListener('input', () => first('demo_start', inquiry()));
  demo?.addEventListener('inform:demo-sent', () => send('generate_lead', inquiry()));
  demo?.addEventListener('inform:demo-error', () => send('demo_error', inquiry()));
  document.addEventListener('inform:signup', event => {
    const desktop = event.target.matches('[data-desktop-signup]');
    if (!desktop && !event.target.matches('[data-updates-form]')) return;
    const name = event.detail === 'subscribed' ? 'email_subscribed'
      : event.detail === 'confirmation_required' ? 'email_confirmation_needed' : 'email_signup_error';
    send(name, { signup_type: desktop ? 'desktop' : 'updates' });
  });

  if (!video || !('IntersectionObserver' in window)) return;
  const sections = {
    hero: '#hero-title', features: '#feature-title', tracking: '#tracking-title',
    shared_spaces: '.sharing h2', plans: '#plans-title', testimonial: '.quote p',
    privacy: '#privacy-title', story: '#story-title', demo: '#demo-title',
    desktop: '#desktop-title', faq: '#faq-title',
    hero_badges: '.home-hero .stores', footer_badges: '#get .stores'
  };
  const names = new Map();
  const visible = new Set();
  const timers = new Map();
  const active = () => !document.hidden && !document.querySelector('dialog[open]');

  // A heading or store badge row must be at least half visible for one second.
  // Passing a section during an anchor jump shouldn't receive credit.
  function dwell(el) {
    clearTimeout(timers.get(el));
    if (!visible.has(el) || !active()) return;
    timers.set(el, setTimeout(() => {
      if (!active() || !visible.has(el)) return;
      const name = names.get(el);
      if (!name.endsWith('_badges')) content = name;
      first('view_' + name);
    }, 1000));
  }

  let lastTime = null;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const el = entry.target;
      if (entry.intersectionRatio >= 0.5) visible.add(el);
      else visible.delete(el);
      if (el === video) lastTime = null;
      else dwell(el);
    }
  }, { threshold: 0.5, rootMargin: '-74px 0px 0px' });
  for (const [name, selector] of Object.entries(sections)) {
    const el = document.querySelector(selector);
    if (el) {
      names.set(el, name);
      observer.observe(el);
    }
  }
  observer.observe(video);
  function resetVisibility() {
    lastTime = null;
    names.forEach((_, el) => dwell(el));
  }
  document.addEventListener('visibilitychange', resetVisibility);
  document.addEventListener('toggle', event => {
    if (event.target.matches('dialog')) resetVisibility();
  }, true);

  // Boundaries of the 40-second v6 edit, in seconds.
  const scenes = [[3, 'sprint'], [7, 'dance'], [10.267, 'dive'], [14.267, 'bench_press'],
    [17.5, 'ballet'], [20.5, 'boxing'], [24.5, 'gymnastics'], [30.733, 'soccer'],
    [Infinity, 'end_card']];
  const watched = new Set();
  const milestones = [[10, '25'], [20, '50'], [30, '75'], [40, 'complete']];
  document.querySelector('.film-toggle').addEventListener('click', () => {
    if (video.paused) manual = true;
    send(video.paused ? 'promo_play' : 'promo_pause');
  }, true);
  video.addEventListener('seeking', () => { lastTime = null; });
  video.addEventListener('pause', () => { lastTime = null; });
  video.addEventListener('timeupdate', () => {
    if (!active() || !visible.has(video) || video.paused || video.seeking) {
      lastTime = null;
      return;
    }
    const time = video.currentTime;
    const previous = lastTime;
    lastTime = time;
    if (previous === null || time <= previous || time - previous > 1) return;
    scene = scenes.find(([end]) => time < end)[1];
    if (depth === 'none') {
      depth = 'started';
      first('promo_start', { play_mode: manual ? 'manual' : 'autoplay' });
    }
    // Count distinct seconds of visible playback, so repeating one part cannot
    // earn a completion. Sample at each second's midpoint to tolerate looping.
    const second = Math.floor(time - 0.5);
    if (second < 0 || previous > second + 0.5 || watched.has(second)) return;
    watched.add(second);
    for (const [count, label] of milestones) {
      if (watched.size === count) {
        depth = label;
        first('promo_' + label, { video_percent: label === 'complete' ? 100 : Number(label) });
      }
    }
  });
})();
