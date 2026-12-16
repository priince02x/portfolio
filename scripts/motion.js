// One visibility-aware clock for the sky, portrait, illustrations and films.
const Motion = (() => {
  'use strict';
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const button = document.querySelector('.motion');
  const tasks = new Map();
  let paused = preference.matches, frame = 0;
  function recall() {
    try { paused = preference.matches || sessionStorage.getItem('pause-motion') === 'yes'; } catch {}
  }
  function schedule() {
    if (frame || document.hidden || document.querySelector('dialog[open]')) return;
    if ([...tasks.values()].some(t => t.visible && (t.dirty || !paused))) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    for (const task of tasks.values()) {
      if (!task.visible || (!task.dirty && (paused || now - task.last < task.interval - 1))) continue;
      const dt = paused || !task.last ? 0 : Math.min((now - task.last) / 1000, .072);
      task.last = now;
      task.dirty = false;
      const p = task.pointer;
      const ease = 1 - Math.exp(-dt * 8);
      p.x += (p.tx - p.x) * ease;
      p.y += (p.ty - p.y) * ease;
      task.time += dt * (1 + p.x * .69);
      try { task.paint(task.time, p, dt); }
      catch (error) { task.visible = false; console.error(error); }
    }
    schedule();
  }
  const observer = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
    for (const entry of entries) {
      const item = tasks.get(entry.target);
      item.visible = entry.isIntersecting;
      item.last = 0;
      item.dirty = true;
    }
    schedule();
  });
  function add(el, paint, fps = 60) {
    const pointer = { x:0, y:0, tx:0, ty:0 };
    function follow(event) {
      const box = el.getBoundingClientRect();
      pointer.tx = Math.max(-1, Math.min(1, (event.clientX - box.left) * 2 / box.width - 1));
      pointer.ty = Math.max(-1, Math.min(1, (event.clientY - box.top) * 2 / box.height - 1));
    }
    const leave = () => { pointer.tx = pointer.ty = 0; };
    el.addEventListener('pointermove', follow, {passive:true});
    el.addEventListener('pointerdown', follow, {passive:true});
    el.addEventListener('pointerleave', leave);
    el.addEventListener('pointercancel', leave);
    el.addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') leave(); });
    const item = {paint, pointer, time:0, last:0, visible:!observer, interval:1000/fps, dirty:true};
    tasks.set(el, item);
    if (observer) observer.observe(el);
    schedule();
    return () => { item.dirty = true; schedule(); };
  }
  function refresh() {
    document.documentElement.classList.toggle('paused', paused);
    button.title = paused ? 'Resume animations' : 'Pause animations';
    button.setAttribute('aria-label', button.title);
    button.hidden = false;
    for (const item of tasks.values()) { item.last = 0; item.dirty = true; }
    document.dispatchEvent(new Event('motionchange'));
    schedule();
  }
  button.addEventListener('click', () => {
    paused = !paused;
    try { sessionStorage.setItem('pause-motion', paused ? 'yes' : 'no'); } catch {}
    refresh();
  });
  preference.addEventListener('change', () => { recall(); refresh(); });
  document.addEventListener('visibilitychange', refresh);
  const dialog = document.querySelector('dialog');
  if (dialog) new MutationObserver(refresh).observe(dialog, {attributes:true, attributeFilter:['open']});
  window.addEventListener('pageshow', event => { if (event.persisted) { recall(); refresh(); } });
  recall();
  refresh();
  return {add, get paused() { return paused; }};
})();
