(() => {
  'use strict';
  const $ = (selector, parent = document) => parent.querySelector(selector);
  const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(pointer: fine)');
  const bar = $('.topbar');
  const menu = $('.mobile-toggle');
  const links = $$('.nav a');
  const home = Boolean($('.hero'));

  function setMenu(open) {
    bar.classList.toggle('expanded', open);
    menu.setAttribute('aria-expanded', String(open));
  }
  menu.addEventListener('click', event => {
    const opening = !bar.classList.contains('expanded');
    setMenu(opening);
    if (opening && event.detail === 0) links[0].focus({preventScroll:true});
  });
  // On mobile the toggle follows the links in the DOM. Keep Tab order predictable.
  bar.addEventListener('keydown', event => {
    if (!bar.classList.contains('expanded') || event.key !== 'Tab') return;
    if (event.shiftKey && event.target === links[0]) {
      event.preventDefault();
      setMenu(false);
      menu.focus();
    } else if (event.target === links.at(-1) && !event.shiftKey) {
      setMenu(false);
      menu.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!bar.contains(event.target) || event.target.closest('a')) setMenu(false);
  });
  bar.addEventListener('focusout', event => {
    if (event.relatedTarget && !bar.contains(event.relatedTarget)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && bar.classList.contains('expanded')) {
      setMenu(false);
      menu.focus();
    }
  });
  matchMedia('(max-width:900px)').addEventListener('change', () => setMenu(false));

  const anchors = home ? links.map(link => $(link.hash)) : [];
  let current = -2;
  function updateHeader() {
    bar.classList.toggle('scrolled', scrollY > 28);
    if (!home) return;
    const line = Math.max(120, innerHeight * .32);
    let next = anchors.findLastIndex(section => section.getBoundingClientRect().top <= line);
    if ($('#contact').getBoundingClientRect().top <= line || innerHeight + scrollY >= document.documentElement.scrollHeight - 2) next = -1;
    if (next !== current) {
      links.forEach((link, i) => {
        if (i === next) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
      current = next;
    }
  }
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });
  window.addEventListener('resize', updateHeader);
  $('[data-year]').textContent = new Date().getFullYear();
  const clock = $('[data-clock]');
  if (clock) {
    const time = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      timeZone: 'Asia/Kolkata', hourCycle: 'h23'
    });
    const tick = () => {
      const now = new Date();
      clock.dateTime = now.toISOString();
      clock.textContent = time.format(now);
    };
    tick();
    setInterval(() => { if (!document.hidden) tick(); }, 1000);
  }

  // Progressive reveals keep all text available when motion or scripting is disabled.
  if (!reduced.matches && 'IntersectionObserver' in window) {
    const reveal = new IntersectionObserver(entries => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        target.classList.remove('waiting');
        reveal.unobserve(target);
      }
    }, { rootMargin: '0px 0px 8% 0px' });
    $$('.reveal').forEach(element => {
      if (element.getBoundingClientRect().top <= innerHeight) return;
      element.classList.add('waiting');
      reveal.observe(element);
    });
  }

  // A pair of doors closes over full-page navigation. No delay on anchor links.
  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-route]');
    if (!link || reduced.matches || event.button !== 0 || event.metaKey ||
        event.ctrlKey || event.altKey || event.shiftKey || event.defaultPrevented) return;
    event.preventDefault();
    if (document.body.classList.contains('leaving')) return;
    document.body.classList.add('leaving');
    try { sessionStorage.setItem('portfolio-entry', link.pathname); } catch {}
    setTimeout(() => location.assign(link.href), 355);
  });
  function arrive() {
    document.body.classList.remove('leaving');
    try {
      if (sessionStorage.getItem('portfolio-entry') === location.pathname && !reduced.matches) {
        document.body.classList.add('entering');
        setTimeout(() => document.body.classList.remove('entering'), 720);
      }
      sessionStorage.removeItem('portfolio-entry');
    } catch {}
  }
  arrive();
  addEventListener('pageshow', event => {
    if (event.persisted) arrive();
    updateHeader();
  });

  // A quiet, entirely local synth. Audio is created only by an explicit click.
  const sound = $('.sound');
  const Engine = window.AudioContext || window.webkitAudioContext;
  let audio, volume;
  let soundEnabled = false;
  let silence;
  function createAmbience() {
    audio = new Engine();
    volume = audio.createGain();
    volume.gain.value = 0;
    volume.connect(audio.destination);
    [110, 164.81, 220.31, 277.18, 329.63].forEach((hz, index) => {
      const tone = audio.createOscillator();
      const level = audio.createGain();
      tone.frequency.value = hz;
      level.gain.value = .15 / (1 + index);
      const swell = audio.createOscillator();
      swell.frequency.value = .047 + index * .011;
      const depth = audio.createGain();
      depth.gain.value = level.gain.value * .75;
      swell.connect(depth).connect(level.gain);
      tone.connect(level).connect(volume);
      swell.start();
      tone.start();
    });
  }
  function setSound(enabled) {
    soundEnabled = enabled;
    const play = enabled && !document.hidden;
    clearTimeout(silence);
    if (audio) {
      if (play) audio.resume().catch(() => setSound(false));
      volume.gain.cancelScheduledValues(audio.currentTime);
      volume.gain.setTargetAtTime(play ? .18 : 0, audio.currentTime, play ? .45 : .085);
      if (!play) silence = setTimeout(() => audio.suspend(), 480);
    }
    sound.setAttribute('aria-pressed', String(enabled));
    sound.title = enabled ? 'Turn off ambient sound' : 'Turn on ambient sound';
  }
  if (Engine) {
    sound.hidden = false;
    sound.addEventListener('click', () => {
      try {
        if (!audio) createAmbience();
        setSound(!soundEnabled);
      } catch { sound.hidden = true; }
    });
    document.addEventListener('visibilitychange', () => setSound(soundEnabled));
    window.addEventListener('pagehide', () => setSound(false));
  }

  if (!home) return;

  const dialog = $('#viewer');
  const content = $('#viewer-content');
  const external = $('#external');
  function preview({ title, source, url, resume = false }) {
    const image = new Image();
    image.src = source;
    image.alt = resume ? 'Prince Kumar Patel’s one-page technical résumé. Open the PDF for selectable text.' : title + ' certificate for Prince Kumar Patel';
    $('#viewer-heading').textContent = title;
    content.classList.toggle('resume', resume);
    content.replaceChildren(image);
    external.href = url;
    external.textContent = resume ? 'Open PDF' : 'Verify credential';
    $('.viewer-actions [download]').hidden = !resume;
    dialog.showModal();
    content.scrollTop = 0;
  }
  if (dialog.showModal) {
    for (const link of $$('[data-resume], .certificate-link')) {
      link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (link.hasAttribute('data-resume')) {
          preview({ title: 'Technical résumé', source: 'assets/images/resume.webp', url: link.href, resume: true });
        } else {
          const row = link.closest('.credential');
          preview({ title: $('h3', row).textContent, source: $('img', row).src, url: link.href });
        }
      });
    }
    $('.close', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      const rect = dialog.getBoundingClientRect();
      if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
    });
  }

  const copy = $('.copy');
  if (navigator.clipboard?.writeText) {
    copy.hidden = false;
    let timer;
    copy.addEventListener('click', async () => {
      const status = $('#copy-status');
      try {
        await navigator.clipboard.writeText($('.email-line a').textContent);
        status.textContent = 'Email copied';
      } catch { status.textContent = 'Select the address to copy it.'; }
      clearTimeout(timer);
      timer = setTimeout(() => { status.textContent = ''; }, 2400);
    });
  }

  // Decode the loop only when needed. A manual pause survives scrolling away.
  const video = $('#orbit');
  const poster = $('.orbit');
  const toggle = $('.playback');
  let inView = false;
  let preference = null;
  function syncVideo() {
    const auto = !reduced.matches && !navigator.connection?.saveData;
    const play = (preference ?? auto) && inView && !document.hidden && !dialog.open;
    if (!play) { video.pause(); return; }
    if (!video.hasAttribute('src')) video.src = video.dataset.src;
    video.play().catch(() => { if (video.error) toggle.hidden = true; });
  }
  function videoControl() {
    const playing = !video.paused;
    if (!playing) video.style.transform = '';
    toggle.classList.toggle('playing', playing);
    toggle.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation');
  }
  toggle.hidden = false;
  toggle.addEventListener('click', () => { preference = video.paused; syncVideo(); });
  video.addEventListener('play', videoControl);
  video.addEventListener('pause', videoControl);
  video.addEventListener('error', () => { toggle.hidden = true; });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncVideo();
    }, {threshold: .05});
    observer.observe(poster);
  } else { inView = true; syncVideo(); }
  document.addEventListener('visibilitychange', syncVideo);
  reduced.addEventListener('change', () => { preference = null; syncVideo(); });
  new MutationObserver(syncVideo).observe(dialog, {attributes:true, attributeFilter:['open']});

  poster.addEventListener('pointermove', event => {
    if (!finePointer.matches || reduced.matches || video.paused) return;
    const box = poster.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - .5;
    const y = (event.clientY - box.top) / box.height - .5;
    video.style.transform = 'rotateX(' + (-8*y) + 'deg) rotateY(' + (10*x) + 'deg) scale(1.015)';
  });
  poster.addEventListener('pointerleave', () => { video.style.transform = ''; });
})();
