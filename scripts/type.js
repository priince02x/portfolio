// Model-space units are ems. Project the front, back and side walls of each
// Manrope outline separately, keeping the original heading for layout and selection.
(() => {
  'use strict';
  if (!window.Path2D || !window.ResizeObserver || typeof Letterforms === 'undefined') return;
  const { sin, cos, exp, PI } = Math;
  const limit = n => Math.max(0, Math.min(1,n));
  const smooth = x => limit(x)**2 * (3-2*limit(x));
  const models = new Map();

  function geometry(letter) {
    if (models.has(letter)) return models.get(letter);
    const paths = Letterforms[letter];
    const xs=[], ys=[];
    for(const line of paths) {
      for(let i=0;i<line.length;i+=2) {xs.push(line[i]); ys.push(line[i+1]);}
    }
    const x=(Math.min(...xs)+Math.max(...xs))/4000;
    const y=(Math.min(...ys)+Math.max(...ys))/4000;
    const face = new Path2D(), walls = [];
    for (const line of paths) {
      for (let i=0; i<line.length; i+=2) {
        const a=line[i]/2000-x, b=line[i+1]/2000-y;
        const u=line[(i+2)%line.length]/2000-x, v=line[(i+3)%line.length]/2000-y;
        if(!i)face.moveTo(a,b);
        else face.lineTo(a,b);
        walls.push({a,b,u,v,normal:Math.atan2(a-u,v-b)});
      }
      face.closePath();
    }
    const shape={face,walls,x,y};
    models.set(letter,shape);
    return shape;
  }

  function gradient(g,stops){
    for (const [at,col] of stops) g.addColorStop(at,col);
    return g;
  }

  function drawLetter(c, letter, wait, focus, aim, sweep, tint) {
    const {shape,x,y,order}=letter;
    const {face,walls}=shape;
    const flip = order%2 ? 1 : -1;
    const yaw = -.125 + wait*flip*.49 + focus*(aim*.28-.09);
    const pitch = .248 + wait*(.16+.12*sin(order)) + focus*.16;
    const scale = 1 + wait*(.06*flip-.105) + focus*.055;
    // The same 3D rotation is applied to the outline and its extrusion vector.
    const a=cos(yaw), b=sin(yaw)*sin(pitch), d=cos(pitch);
    const depth=.156, vy=depth*sin(pitch)/d, vx=(-depth*sin(yaw)*d-b*vy)/a;
    c.save();
    c.translate(x, y+wait*.153*flip - .066*focus);
    c.scale(scale,scale);
    c.transform(a,0,b,d,0,0);
    c.lineJoin='round';
    c.save();
    c.translate(vx,vy);
    c.fillStyle='#142542';
    c.fill(face);
    c.strokeStyle='#060c1a';
    c.lineWidth=.016;
    c.stroke(face);
    c.restore();

    // Evaluate the exposed side normals against two strip lights and a sky light.
    const sun = 1.15 + aim*focus*.65 + Math.min(sweep,6.8)*.7;
    c.lineWidth=.006;
    for (const wall of walls) {
      const {a:x0,b:y0,u:x1,v:y1,normal}=wall;
      if ((y1-y0)*vx - (x1-x0)*vy <= 0) continue;
      const spec = Math.pow(Math.max(0,cos(normal-sun+.9)),14);
      const edge = .13+.08*cos(normal*5+.6) + .34*spec+.07*focus;
      const color = 'rgb('+tint.map((v,i)=>Math.round([17,30,52][i]+v*edge)).join(',')+')';
      c.beginPath();
      c.moveTo(x0,y0); c.lineTo(x1,y1);
      c.lineTo(x1+vx,y1+vy); c.lineTo(x0+vx,y0+vy);
      c.closePath();
      c.fillStyle=c.strokeStyle=color;
      c.fill(); c.stroke();
    }

    const rim=gradient(c.createLinearGradient(-.11,-.33,.08,.33),[
      [0,'#ffffff'],[.26,'#d5ebff'],[.42,'#7f9dc3'],[.51,'#f7ffff'],
      [.62,'#6682a3'],[.84,'rgb('+tint+')'],[1,'#42577c']
    ]);
    c.strokeStyle=rim; c.lineWidth=.016; c.stroke(face);
    const glint = .105*focus*aim;
    c.fillStyle=gradient(c.createLinearGradient(-.08,-.365+glint,.045,.353+glint),[
      [0,'#ffffff'],[.29,'#f1f7ff'],[.54,'#d8e6fa'],[.68,'#f7fbff'],[1,'#c3daff']
    ]);
    c.fill(face);
    c.clip(face);
    const band = sweep-x;
    if (Math.abs(band)<1.26 || focus>.01) {
      const shift=Math.abs(band)<1.26 ? band : aim*.37;
      c.globalAlpha=Math.abs(band)<1.26 ? .98 : focus*.86;
      c.fillStyle=gradient(c.createLinearGradient(shift-.54,-.2,shift+.54,.2),[
        [0,'#fff0'],[.30,'rgba('+tint+',.22)'],[.53,'white'],[.69,'#ffffffba'],[1,'#fff0']
      ]);
      c.fillRect(-.6,-.5,1.2,1);
    }
    c.restore();
  }

  // A glass full stop with a tilted orbit. The far arc passes behind the ball.
  function drawDot(c, ball, cursor, t, entry) {
    const {x,y}=ball;
    const near = cursor.active*limit(1-Math.hypot(cursor.x-x,cursor.y-y)/.53);
    const r=.092*(1+.21*near)*(.56+.44*entry);
    c.save();
    c.translate(x+(cursor.x-x)*near*.24,y+(cursor.y-y)*near*.24-.33*(1-entry));
    c.scale(r,r);
    const flare=gradient(c.createRadialGradient(0,0,.6,0,0,2.52),[[0,'#176fffba'],[1,'#123aff00']]);
    c.fillStyle=flare;c.fillRect(-3,-3,6,6);
    function ring(front) {
      if (near<.035) return;
      c.save();
      c.rotate(-.46+.18*cos(t*2));
      c.globalAlpha=near;
      c.lineWidth=.09;
      c.strokeStyle=front?'#b7ebff':'#538fff';
      c.beginPath();
      c.ellipse(0,0,1.72,.56,0,front?0:PI,front?PI:PI*2);
      c.stroke();
      const a=t*3.2;
      if((sin(a)>0)===front) {
        c.fillStyle='white'; c.beginPath();c.arc(cos(a)*1.72,sin(a)*.56,.17,0,PI*2);c.fill();
      }
      c.restore();
    }
    ring(false);
    c.fillStyle=gradient(c.createRadialGradient(-.26,-.31,.014,0,0,1),[
      [0,'white'],[.24,'#8adbff'],[.5,'#2974ff'],[.78,'#0839dc'],[.92,'#3076fa'],[1,'#baeaff']
    ]);
    c.beginPath();c.arc(0,0,1,0,2*PI);c.fill();
    c.save();
    c.rotate(.32*sin(t*2));
    c.beginPath();c.arc(0,-.018,.72,.46,1.8);c.strokeStyle='#80ffff';c.lineWidth=.12;c.stroke();
    c.beginPath();c.ellipse(-.34,-.5,.36,.13,-.51,0,2*PI);c.fillStyle='white';c.fill();
    c.restore();
    ring(true);
    c.restore();
  }

  const palette=[[255,184,99],[168,210,255],[255,134,93],[81,148,255]];
  let tint=palette[3];
  const redraw = [];
  document.addEventListener('skylight',({detail})=>{
    const {phase,weather}=detail;
    const i=Math.floor(phase), f=phase-i;
    tint=weather==='Fog' ? [195,214,231] : weather && ['Rain','Storm','Snow','Drizzle'].includes(weather)
      ? [115,194,255] : palette[i].map((v,k)=>Math.round(v*(1-f)+palette[(i+1)%4][k]*f));
    redraw.forEach(fn=>fn());
  });

  function mount(el) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if(!ctx) return;
    canvas.className='letter-stage';
    canvas.setAttribute('aria-hidden','true');
    el.append(canvas);
    const cursor={x:0,y:0,active:0};
    let over=false, glyphs=[],dot,em,scale,elapsed=0,stale=true;
    const pad=.27;
    function fit() {
      el.classList.remove('sculpted');
      const style=getComputedStyle(el), box=el.getBoundingClientRect();
      em=parseFloat(style.fontSize);
      const line=parseFloat(style.lineHeight)/em;
      const layoutScale=parseFloat(style.width)/box.width;
      const layout=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
      const range=document.createRange();
      glyphs=[]; dot=null;
      // Read actual browser kerning and line breaks, even after a font-size change.
      while(layout.nextNode()) {
        const node=layout.currentNode;
        for (let j=0; j<node.length; j++) {
          const char=node.data[j];
          if (/\s/.test(char)) continue;
          range.setStart(node,j); range.setEnd(node,j+1);
          const rect=range.getBoundingClientRect();
          const left=(rect.left-box.left)*layoutScale/em;
          const base=(Math.floor((rect.top+rect.height/2-box.top)*layoutScale/(em*line))+.5)*line+.382;
          if(char==='.') dot={x:left+.15,y:base-.08};
          else {
            if(!Letterforms[char]) return;
            const shape=geometry(char);
            glyphs.push({shape,x:left+shape.x,y:base+shape.y,order:glyphs.length});
          }
        }
      }
      scale=em*Math.min(2.5,Math.max(1.55,devicePixelRatio || 1));
      const w=box.width*layoutScale/em+2*pad,h=box.height*layoutScale/em+2*pad;
      canvas.width=Math.round(w*scale); canvas.height=Math.round(h*scale);
      canvas.style.width=w+'em'; canvas.style.height=h+'em';
      canvas.style.left=canvas.style.top=-pad+'em';
      ctx.setTransform(scale,0,0,scale,scale*pad,scale*pad);
      stale=true;
      invalidate();
    }

    function paint(t,p,dt) {
      if (!dot || !glyphs.length) return;
      const still=Motion.paused;
      if(!stale && !over && cursor.active===0 && elapsed>=1.45) return;
      elapsed=still?2:elapsed+dt;
      const goal=over && !still?1:0;
      cursor.active+=(goal-cursor.active)*(1-exp(-dt*12));
      if(!goal && (cursor.active<.005 || still))cursor.active=0;
      cursor.x=(p.x+1)*.5*(canvas.width/scale-2*pad);
      cursor.y=(p.y+1)*.5*(canvas.height/scale-2*pad);
      const sweep=(elapsed-.24)*(canvas.width/scale+2)/1.13-1;
      ctx.clearRect(-pad,-pad,canvas.width/scale+.01,canvas.height/scale+.01);
      for(const letter of glyphs) {
        const delay=letter.order*.029;
        const wait=(1-smooth((elapsed-delay)/.76));
        const dx=cursor.x-letter.x,dy=cursor.y-letter.y;
        const focus=cursor.active*exp(-3.5*(dx*dx+dy*dy));
        drawLetter(ctx,letter,wait,focus,dx,sweep,tint);
      }
      drawDot(ctx,dot,cursor,elapsed,smooth((elapsed-.79)/.55));
      if(!el.classList.contains('sculpted')) el.classList.add('sculpted');
      stale=false;
    }
    const invalidate=Motion.add(el,paint,50);
    const refresh=()=>{stale=true;invalidate();};
    redraw.push(refresh);
    for(const event of ['pointerenter','pointerdown','pointermove']) el.addEventListener(event,()=>{over=true;},{passive:true});
    for(const event of ['pointerleave','pointercancel']) el.addEventListener(event,()=>{over=false;},{passive:true});
    el.addEventListener('pointerup',event=>{if (event.pointerType!=='mouse')over=false;});
    document.addEventListener('motionchange',()=>{over=false;refresh();});
    new ResizeObserver(fit).observe(el);
    fit();
  }
  document.fonts.load('700 64px Manrope').then(fonts=>{
    if(fonts.length)document.querySelectorAll('.metal').forEach(mount);
  }).catch(()=>{ /* Native headings remain available if the font cannot load. */ });
})();

// Section typography is progressive. The unmodified HTML always contains the copy.
(() => {
  if(Motion.paused || !('IntersectionObserver' in window))return;
  const intro=document.querySelector('.intro .lead');
  let sequence=0;
  for(const node of [...intro.childNodes]){
    if(node.nodeType!==Node.TEXT_NODE)continue;
    node.replaceWith(...node.data.split(/(\s+)/).map(text=>{
      if(!text.trim())return text;
      const word=document.createElement('span');
      word.style.setProperty('--delay',(sequence++ * 34)+'ms');
      word.textContent=text;
      return word;
    }));
  }
  const once=new IntersectionObserver(entries=>{
    for (const {target,isIntersecting} of entries) {
      if(!isIntersecting)continue;
      target.classList.add('in-view');
      once.unobserve(target);
    }
  },{threshold:.08});
  for(const el of document.querySelectorAll('#about-title,#projects-title,.skill-list,.credential,[data-rank]'))once.observe(el);
  // Reveal the actual digits in sequence so the rank never shows a different number.
  const rank=document.querySelector('[data-rank]');
  const value=rank.textContent;
  rank.closest('h3').setAttribute('aria-label',rank.closest('h3').textContent);
  rank.replaceChildren(...[...value].map((n,i)=>{
    const digit=document.createElement('span');
    digit.textContent=n;digit.style.setProperty('--delay',(i*100)+'ms');
    return digit;
  }));
})();
