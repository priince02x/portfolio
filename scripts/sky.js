// The star field is stored in 3D camera space and projected on a transparent sky.
// The satellite travels on an inclined circular orbit, hidden behind the planet.
(() => {
  'use strict';
  const canvas = document.querySelector('#sky');
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const stage = canvas.parentElement;
  const hero = document.querySelector('.hero');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const sky = document.querySelector('.landscape');
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const TAU = Math.PI * 2;
  let width, height, cx, cy, radius, stars, scale, frame = 0;
  let visible = true, elapsed = 0, last = 0;
  const orb = document.createElement('canvas');
  orb.width = orb.height = 72;
  const ink = orb.getContext('2d');
  const gradient = ink.createRadialGradient(36,36,0,36,36,36);
  gradient.addColorStop(0, '#fff');
  gradient.addColorStop(.1, '#def6ff');
  gradient.addColorStop(.22, '#68bcffcc');
  gradient.addColorStop(.44, '#317bff44');
  gradient.addColorStop(1, '#1c60ff00');
  ink.fillStyle = gradient;
  ink.fillRect(0,0,72,72);

  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1, 1.65);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    const [alignX, alignY] = getComputedStyle(sky).objectPosition.split(' ').map(s => parseFloat(s)/100);
    scale = Math.max(width / 1672, height / 941);
    const offsetX = (width - 1672 * scale) * alignX;
    const offsetY = (height - 941 * scale) * alignY;
    cx = offsetX + 1199 * scale;
    cy = offsetY + 393 * scale;
    radius = 303 * scale;
    stage.style.setProperty('--sun-x', (offsetX + 970*scale) + 'px');
    stage.style.setProperty('--sun-y', (offsetY + 213*scale) + 'px');
    let seed = 701;
    const random = () => (seed = seed*16807 % 2147483647) / 2147483647;
    stars = Array.from({length:Math.min(330, Math.round(width*height/4100))}, () => {
      const z = .66 + random()*2;
      return {
        x: (random() - .5) * width * z * 1.14,
        y: (random() - .55) * height * z,
        z, a: .18 + random() * .6, phase: random() * TAU
      };
    });
    draw();
  }

  function orbitPoint(angle) {
    // Rotate the orbital plane around two axes, then apply perspective.
    const elevation = .205 + pointer.y * .055;
    const tilt = -.46 + pointer.x * .055;
    const x = Math.cos(angle) * radius * 1.69;
    const y = Math.sin(angle) * radius * 1.69;
    const z = Math.cos(elevation) * y;
    const k = radius * 7 / (radius * 7 - z);
    const v = Math.sin(elevation) * y;
    const dx = k * (x * Math.cos(tilt) - v * Math.sin(tilt));
    const dy = k * (x * Math.sin(tilt) + v * Math.cos(tilt));
    return { x:cx+dx, y:cy+dy, size:k, hidden:z < 0 && dx*dx + dy*dy < radius*radius };
  }

  function draw() {
    if (!width || !height) return;
    ctx.clearRect(0,0,width,height);
    if (motion.matches) return;
    ctx.fillStyle = '#c4dcff';
    for (const s of stars) {
      const x = width / 2 + (s.x - pointer.x*29 + elapsed*1.4/s.z + .58*width*s.z)
        % (1.16*width*s.z) / s.z - .58*width;
      const y = height*.36 + (s.y - pointer.y*19) / s.z;
      if (y > height*.72 || (x-cx)**2 + (y-cy)**2 < radius**2) continue;
      const a = .66 + .32*Math.sin(s.phase + elapsed/s.z);
      ctx.globalAlpha = s.a*a;
      const size = Math.min(1.25, .93/s.z);
      ctx.beginPath();
      ctx.arc(x,y,size,0,TAU);
      ctx.fill();
    }
    const angle = 1.79 - elapsed * TAU/24;
    let prev = orbitPoint(angle);
    const head = prev;
    ctx.lineWidth = .95;
    ctx.strokeStyle = '#83c5ff';
    for (let i=1; i<=42; i++) {
      const next = orbitPoint(angle + i*.012);
      if (!prev.hidden && !next.hidden) {
        ctx.globalAlpha = .64 * (1-i/42)**2;
        ctx.beginPath();
        ctx.moveTo(prev.x,prev.y);
        ctx.lineTo(next.x,next.y);
        ctx.stroke();
      }
      prev = next;
    }
    if (!head.hidden) {
      const diameter = 24 * head.size;
      ctx.globalAlpha = .97;
      ctx.drawImage(orb,head.x-diameter/2,head.y-diameter/2,diameter,diameter);
    }
    ctx.globalAlpha = 1;
  }

  function update(now) {
    const dt = Math.min(.05,(now - last)/1000);
    if (dt >= .015) {
      last = now;
      elapsed += dt;
      pointer.x += (pointer.tx-pointer.x) * dt * 5;
      pointer.y += (pointer.ty-pointer.y) * dt * 5;
      draw();
    }
    frame = requestAnimationFrame(update);
  }
  function playback() {
    cancelAnimationFrame(frame);
    if (motion.matches) draw();
    if (visible && !document.hidden && !motion.matches) {
      last = performance.now();
      frame = requestAnimationFrame(update);
    }
  }
  hero.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    pointer.tx = e.clientX/width - .5;
    pointer.ty = e.clientY/height - .5;
  });
  hero.addEventListener('pointerleave', () => { pointer.tx = pointer.ty = 0; });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      playback();
    }).observe(hero);
  }
  document.addEventListener('visibilitychange', playback);
  motion.addEventListener('change', playback);
  addEventListener('resize', resize);
  resize();
  playback();
})();
