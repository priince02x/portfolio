// One visibility-aware clock for the sky, portrait, illustrations and films.
const Motion = (() => {
  'use strict';
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const tasks = new Map();
  let paused = preference.matches, frame = 0;
  function covered() {
    return document.hidden || document.documentElement.classList.contains('in-transit') || !!document.querySelector('dialog[open]');
  }
  function schedule() {
    if (frame || covered()) return;
    if ([...tasks.values()].some(t => t.visible && (t.dirty || (!paused && !t.idle)))) frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    for (const task of tasks.values()) {
      if (!task.visible || (!task.dirty && (paused || task.idle || now - task.last < task.interval - 1))) continue;
      const dt = paused || !task.last ? 0 : Math.min((now - task.last) / 1000, .072);
      task.last = now;
      task.dirty = false;
      const p = task.pointer;
      const ease = 1 - Math.exp(-dt * 8);
      p.x += (p.tx - p.x) * ease;
      p.y += (p.ty - p.y) * ease;
      task.time += dt * (1 + p.x * .32);
      // A finished animation can sleep until a resize, visibility or input change.
      try { task.idle = task.paint(task.time, p, dt) === false; }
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
      if (paused) return;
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
    paused = preference.matches;
    document.documentElement.classList.toggle('paused', paused);
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    for (const item of tasks.values()) {
      item.last = 0;
      item.dirty = true;
      if (paused) Object.assign(item.pointer, {x:0, y:0, tx:0, ty:0});
    }
    document.dispatchEvent(new Event('motionchange'));
    schedule();
  }
  preference.addEventListener('change', refresh);
  document.addEventListener('gatechange',refresh);
  document.addEventListener('visibilitychange', refresh);
  const dialog = document.querySelector('dialog');
  if (dialog) new MutationObserver(refresh).observe(dialog, {attributes:true, attributeFilter:['open']});
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  refresh();
  return {add, get paused() { return paused; }, get suspended() { return paused || covered(); }};
})();
