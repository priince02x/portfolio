(() => {
  'use strict';
  const $ = (selector, parent = document) => parent.querySelector(selector);
  const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const bar = $('.topbar');
  const menu = $('.mobile-toggle');
  const links = $$('.nav a');
  const home = Boolean($('.hero'));

  function setMenu(open) {
    if (bar.classList.contains('expanded') === open) return;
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
    } else if (event.target === links[links.length - 1] && !event.shiftKey) {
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

  const anchors = home ? links.map(link => document.getElementById(link.hash.slice(1))) : [];
  const contact = $('#contact');
  let current = -2;
  function updateHeader() {
    bar.classList.toggle('scrolled', scrollY > 28);
    if (!home) return;
    const line = Math.max(120, innerHeight * .32);
    let next = -1;
    if (innerHeight + scrollY < document.documentElement.scrollHeight - 2 &&
        !(contact && contact.getBoundingClientRect().top <= line)) {
      // Sections follow navigation order. Stop at the first one below the line.
      for (let i = 0; i < anchors.length; i++) {
        if (!anchors[i]) continue;
        if (anchors[i].getBoundingClientRect().top > line) break;
        next = i;
      }
    }
    if (next !== current) {
      links.forEach((link, i) => {
        if (i === next) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
      current = next;
    }
  }
  updateHeader();
  let headerFrame;
  function queueHeader() {
    if (headerFrame) return;
    headerFrame = requestAnimationFrame(() => {
      headerFrame = 0;
      updateHeader();
    });
  }
  window.addEventListener('scroll', queueHeader, { passive: true });
  window.addEventListener('resize', queueHeader);
  $('[data-year]').textContent = new Date().getFullYear();
  // Only section titles enter once. The rest of the page is readable immediately.
  if (!reduced.matches && 'IntersectionObserver' in window) {
    const reveal = new IntersectionObserver(entries => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        target.classList.remove('waiting');
        reveal.unobserve(target);
      }
    }, { rootMargin: '0px 0px 8% 0px' });
    $$('.metal:not(#name)').forEach(element => {
      if (element.getBoundingClientRect().top <= innerHeight) return;
      element.classList.add('waiting');
      reveal.observe(element);
    });
  }

  window.addEventListener('pageshow',queueHeader);

  if (!home) return;

  const dialog = $('#viewer');
  const content = $('#viewer-content');
  const external = $('#external');
  const zoom = $('.zoom');
  const zoomed = () => content.classList.contains('zoomed');
  const resumeDocument = $('#resume-document');
  function setZoom(on, preservePosition = false) {
    const portion = preservePosition ? content.scrollTop / Math.max(1, content.scrollHeight) : 0;
    content.classList.toggle('zoomed', on);
    zoom.textContent = on ? 'Zoom out' : 'Zoom in';
    zoom.setAttribute('aria-label', zoom.textContent);
    zoom.setAttribute('aria-pressed', String(on));
    content.scrollTo(0, portion ? portion * content.scrollHeight : 0);
  }
  zoom.addEventListener('click', () => setZoom(!zoomed(), dialog.classList.contains('reading-resume')));
  content.addEventListener('click', event => {
    if (event.target.tagName === 'IMG') setZoom(!zoomed());
    if (event.target.closest('a[data-route]') && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
      dialog.close();
    }
  });
  function preview({ title, source, url, resume = false, result = false }) {
    $('#viewer-heading').textContent = title;
    dialog.classList.toggle('reading-resume', resume);
    content.classList.toggle('result', result);
    if (resume) {
      // Keep text selectable and reflow it at the visitor’s font size, including on phones.
      content.replaceChildren(resumeDocument.content.cloneNode(true));
    } else {
      const image = new Image();
      image.alt = result ? 'Unstop result for Prince Kumar Patel, Treasure Hunt round, Rank 3, not shortlisted.' : title + ' certificate for Prince Kumar Patel';
      image.src = source;
      content.replaceChildren(image);
    }
    $('.result-note').hidden = !result;
    external.href = url;
    external.textContent = resume ? 'Open PDF' : result ? 'View Event on Unstop' : 'Verify Credential';
    $('.viewer-actions [download]').hidden = !resume;
    setZoom(false);
    dialog.showModal();
    content.scrollTo(0, 0);
  }
  if (dialog.showModal) {
    for (const link of $$('[data-resume], .certificate-link, [data-result]')) {
      link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (link.hasAttribute('data-resume')) {
          preview({ title: 'Resume', url: link.href, resume: true });
        } else if (link.hasAttribute('data-result')) {
          const eventLink = link.closest('article').querySelector('.rank-line a');
          preview({ title: 'Samsung Galaxy AI Treasure Hunt 2026', source: link.href, url: eventLink.href, result: true });
        } else {
          const row = link.closest('.credential');
          preview({ title: $('h3', row).textContent, source: link.href, url: link.dataset.issuer });
        }
      });
    }
    dialog.addEventListener('close', () => {
      if (!dialog.open) content.replaceChildren();
    });
    $('.close', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      const rect = dialog.getBoundingClientRect();
      if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
    });
  }

  const copy = $('.copy');
  const label = $('span', copy);
  const status = $('#copy-status');
  const address = $('.email-line a');
  copy.hidden = false;
  let timer;
  copy.addEventListener('click', async () => {
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(address.textContent.trim());
      label.textContent = 'Copied!';
      copy.classList.add('copied');
      status.textContent = 'Email copied';
    } catch {
      // Keep a useful fallback in embedded or clipboard-restricted browsers.
      const range = document.createRange();
      range.selectNodeContents(address);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Email selected. Use your device’s Copy command.';
    }
    timer = setTimeout(() => {
      label.textContent = 'Copy Email';
      status.textContent = '';
      copy.classList.remove('copied');
    }, 2500);
  });
})();
