// A small, tileable density map drifts behind the planets. Build it once,
// then move the texture and the foreground particles with the scene clock.
const Atmosphere = (() => {
  'use strict';
  const clamp = n => Math.min(1,Math.max(0,n));
  const wrap = n => n-Math.floor(n);
  const mix = (a,b,t) => a+(b-a)*t;
  const ease = t => t*t*(3-2*t);

  function cloudMap() {
    const tile = document.createElement('canvas');
    const w = tile.width = 384, h = tile.height = 144;
    const ctx = tile.getContext('2d');
    const pixels = ctx.createImageData(w,h);
    const density = new Float32Array(w*h);
    for (let size=4; size<=128; size*=2) {
      const grid = Float32Array.from({length:size*(size+1)}, Math.random);
      const at = (x,y) => grid[y*size + x%size];
      for (let y=0; y<h; y++) {
        const v = y*size/h, j = Math.floor(v), ty = ease(v-j);
        for (let x=0; x<w; x++) {
          const u = x*size/w, i = Math.floor(u), tx = ease(u-i);
          const top = mix(at(i,j),at(i+1,j),tx);
          const bottom = mix(at(i,j+1),at(i+1,j+1),tx);
          density[y*w+x] += mix(top,bottom,ty) * 2/size;
        }
      }
    }
    let previous;
    return (cover,night) => {
      const key = Math.round(cover*24) + 32*Math.round(night*16);
      if (key === previous) return tile;
      previous = key;
      for (let i=0; i<density.length; i++) {
        const v = density[i], y = Math.floor(i/w)/h;
        const light = (1-.77*night)*(81 + 144*v - cover*44);
        pixels.data[4*i] = light;
        pixels.data[4*i+1] = light+13;
        pixels.data[4*i+2] = light+33;
        pixels.data[4*i+3] = 212*ease(clamp(4*(v-.67+.48*cover))) * clamp((1-y)*4);
      }
      ctx.putImageData(pixels,0,0);
      return tile;
    };
  }

  function create(ctx, slow) {
    let clouds;
    const particles = Array.from({length:slow?85:210}, () => [Math.random(), Math.random(), Math.random()]);
    function behind(w,h,time,weather,night) {
      if (!weather || weather.clouds < .03) return;
      const {clouds:cover,wind,kind} = weather;
      ctx.save();
      ctx.fillStyle = kind === 'Storm' ? '#030819' : '#101b32';
      ctx.globalAlpha = cover*(kind === 'Storm' ? .62 : .39);
      ctx.fillRect(0,0,w,h);
      clouds ??= cloudMap();
      const map = clouds(cover,night);
      const offset = wrap(time*(.0017 + wind*.012))*w;
      ctx.globalAlpha = Math.min(1,cover*1.4);
      ctx.drawImage(map,offset-w,0,w+1,h*.84);
      ctx.drawImage(map,offset,0,w+1,h*.84);
      ctx.restore();
    }
    function inFront(w,h,time,weather,night) {
      if (!weather) return;
      const {kind,wind,amount} = weather;
      ctx.save();
      if (kind === 'Fog' || kind === 'Storm') {
        const fog = ctx.createLinearGradient(0,h*.2,0,h);
        fog.addColorStop(0,'transparent');
        fog.addColorStop(.73,kind === 'Fog' ? '#c2d2e7' : '#18233c');
        fog.addColorStop(1,'transparent');
        ctx.globalAlpha = (.69-.33*night) + .045*Math.sin(time*.32);
        ctx.fillStyle = fog;
        ctx.fillRect(0,0,w,h);
      }
      if (amount > 0) {
        const snow = kind === 'Snow', fine = kind === 'Drizzle';
        const count = Math.ceil(particles.length*amount*clamp(w*h/670000+.36));
        ctx.strokeStyle = '#d1e8ff';
        ctx.fillStyle = '#f1f7ff';
        ctx.lineCap = 'round';
        for (let i=0; i<count; i++) {
          const [x0,y0,z] = particles[i];
          const speed = (snow ? .065 : fine ? .48 : 1.03)*(.62+.92*z);
          const y = wrap(y0+time*speed)*(h+36)-18;
          const drift = wind*.46 + (snow ? .12 : .045);
          const sway = snow ? 13*Math.sin(time*1.7+i) : 0;
          const x = wrap(x0 + (time*speed*h*drift+sway)/w)*w;
          ctx.globalAlpha = (.16+z*.44) * clamp((h-y)/(h*.26));
          ctx.beginPath();
          if (snow) {
            ctx.arc(x,y,.65+z*1.55,0,2*Math.PI);
            ctx.fill();
          } else {
            const length = (fine?5:15)*(.56+z);
            ctx.moveTo(x,y);
            ctx.lineTo(x+drift*length,y+length);
            ctx.lineWidth = .4+z;
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }
    return {behind,inFront};
  }
  return {create};
})();
