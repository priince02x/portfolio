// Model-space units are ems. Project the front, back and side walls of each
// letter outline separately, keeping the original heading for layout and selection.
(() => {
  'use strict';
  if (!window.Path2D || !window.ResizeObserver || typeof SpaceGroteskLetters === 'undefined' || !document.fonts) return;
  const { sin, cos, exp, PI } = Math;
  const limit = n => Math.max(0, Math.min(1,n));
  const smooth = x => limit(x)**2 * (3-2*limit(x));
  const models = new WeakMap();

  function geometry(paths) {
    if (models.has(paths)) return models.get(paths);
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
    models.set(paths,shape);
    return shape;
  }

  function gradient(g,stops){
    for (const [at,col] of stops) g.addColorStop(at,col);
    return g;
  }

  function drawLetter(c, letter, wait, focus, aim, sweep, tint) {
    const {shape,x,y,order,hero,accent,violet}=letter;
    const {face,walls}=shape;
    const flip = order%2 ? 1 : -1;
    const yaw = (hero ? -.125 : -.081) + wait*flip*.39 + focus*(aim*.28-.09);
    const pitch = (hero ? .248 : .175) + wait*(.16+.12*sin(order)) + focus*.16;
    const scale = 1 + wait*(.06*flip-.105) + focus*.055;
    // The same 3D rotation is applied to the outline and its extrusion vector.
    const a=cos(yaw), b=sin(yaw)*sin(pitch), d=cos(pitch);
    const depth=hero ? .156 : .134, vy=depth*sin(pitch)/d, vx=(-depth*sin(yaw)*d-b*vy)/a;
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
    const faceLight=c.createLinearGradient(-.08,-.365+glint,.045,.353+glint);
    c.fillStyle=gradient(faceLight,accent ? (violet ? [
      [0,'#faf2ff'],[.42,'#d6baff'],[.67,'#ccacff'],[1,'#aa87fc']
    ] : [
      [0,'#d6edff'],[.3,'#99d5ff'],[.56,'#78baff'],[.69,'#96caff'],[1,'#568bff']
    ]) : [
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

  // The dot over the i in Prince has its own orbit. The far arc passes behind the ball.
  function drawDot(c, ball, cursor, t, entry) {
    const {x,y}=ball;
    const near = cursor.active*limit(1-Math.hypot(cursor.x-x,cursor.y-y)/.75);
    const r=.078*(1+.14*near)*(.78+.22*entry);
    c.save();
    c.translate(x+(cursor.x-x)*near*.15,y+(cursor.y-y)*near*.09-.1*(1-entry));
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

  const palette=[[255,197,113],[159,222,255],[255,148,96],[82,139,255]];
  let tint=palette[3];
  const redraw=[];
  document.addEventListener('skylight',({detail})=>{
    const {phase,weather}=detail;
    const i=Math.floor(phase), f=phase-i;
    const light=palette[i].map((v,k)=>Math.round(v*(1-f)+palette[(i+1)%4][k]*f));
    document.documentElement.style.setProperty('--scene','rgb('+light+')');
    tint=weather==='Fog' ? [195,214,231] : ['Rain','Storm','Snow','Drizzle'].includes(weather)
      ? [115,194,255] : light;
    redraw.forEach(fn=>fn());
  });

  function mount(el,hero) {
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d');
    if (!ctx) return;
    canvas.className='letter-stage';
    canvas.setAttribute('aria-hidden','true');
    el.append(canvas);
    const cursor={x:0,y:0,active:0};
    const alphabet=hero ? ManropeLetters : SpaceGroteskLetters;
    const violet=Boolean(el.closest('[data-project="cogni"]'));
    const pad=.29, duration=hero ? 1.42 : .88;
    let over=false, glyphs=[], dot, scale, elapsed=0;

    function fit() {
      el.classList.remove('sculpted');
      const style=getComputedStyle(el), box=el.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const em=parseFloat(style.fontSize);
      const line=parseFloat(style.lineHeight)/em;
      const layoutScale=parseFloat(style.width)/box.width;
      const layout=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
      const range=document.createRange();
      glyphs=[]; dot=null;
      // Use browser kerning and line breaks. Fall back to native text for new glyphs.
      while(layout.nextNode()) {
        const node=layout.currentNode;
        for (let j=0; j<node.length; j++) {
          const char=node.data[j];
          if (/\s/.test(char)) continue;
          if (!alphabet[char]) {glyphs=[]; return;}
          range.setStart(node,j); range.setEnd(node,j+1);
          const rect=range.getBoundingClientRect();
          const left=(rect.left-box.left)*layoutScale/em;
          const row=Math.floor((rect.top+rect.height/2-box.top)*layoutScale/(em*line));
          const base=(row+.5)*line+(hero ? .382 : .356);
          let paths=alphabet[char];
          if(hero && char==='i'){
            // Keep the stem. The glass dot replaces just the small upper outline.
            const mark=paths.find(path=>Math.max(...path.filter((_,i)=>i%2)) < -1120);
            if (mark) {
              const xs=mark.filter((_,i)=>i%2===0), ys=mark.filter((_,i)=>i%2);
              dot={x:left+(Math.min(...xs)+Math.max(...xs))/4000,
                   y:base+(Math.min(...ys)+Math.max(...ys))/4000,order:glyphs.length};
              paths=paths.filter(path=>path!==mark);
            }
          }
          const shape=geometry(paths);
          const accent=!hero && node.parentElement.tagName==='SPAN';
          glyphs.push({shape,x:left+shape.x,y:base+shape.y,order:glyphs.length,hero,accent,violet});
        }
      }
      scale=em*Math.min(2.5,Math.max(1.6,devicePixelRatio || 1));
      const w=box.width*layoutScale/em+2*pad,h=box.height*layoutScale/em+2*pad;
      canvas.width=Math.round(w*scale); canvas.height=Math.round(h*scale);
      canvas.style.width=w+'em';canvas.style.height=h+'em';
      canvas.style.left=canvas.style.top=-pad+'em';
      ctx.setTransform(scale,0,0,scale,scale*pad,scale*pad);
      invalidate();
    }

    function paint(_time,p,dt) {
      if(!glyphs.length)return false;
      const still=Motion.paused, goal=over && !still ? 1 : 0;
      elapsed=still ? duration : elapsed+dt;
      cursor.active+=(goal-cursor.active)*(1-exp(-dt*13));
      if(still || Math.abs(cursor.active-goal)<.004)cursor.active=goal;
      const w=canvas.width/scale-2*pad;
      cursor.x=(p.x+1)*.5*w;
      cursor.y=(p.y+1)*.5*(canvas.height/scale-2*pad);
      const entry=limit(elapsed/duration);
      const sweep=(entry-.13)*(w+3)/.85-1.5;
      ctx.clearRect(-pad,-pad,canvas.width/scale+.01,canvas.height/scale+.01);
      for (const letter of glyphs) {
        const delay=letter.order*.32/glyphs.length;
        const wait=1-smooth((entry-delay)/.58);
        const dx=cursor.x-letter.x,dy=cursor.y-letter.y;
        const focus=cursor.active*exp(-3.5*(dx*dx+dy*dy));
        drawLetter(ctx,letter,wait,focus,dx,sweep,violet?[196,152,255]:tint);
        if(dot && dot.order===letter.order) {
          drawDot(ctx,{x:dot.x,y:dot.y-.066*focus},cursor,elapsed,smooth(entry/.58));
        }
      }
      el.classList.add('sculpted');
      // Stay still after the entrance, unless a letter is moving or the orbit is active.
      return entry<1 || cursor.active!==goal || Boolean(goal && (
        Math.abs(p.tx-p.x)+Math.abs(p.ty-p.y)>.001 ||
        (dot && Math.hypot(cursor.x-dot.x,cursor.y-dot.y)<.75)
      ));
    }
    const invalidate=Motion.add(el,paint,60);
    redraw.push(invalidate);
    function enter(){
      if(Motion.paused)return;
      over=true;
      invalidate();
    }
    function leave(){ over=false;invalidate(); }
    for(const event of ['pointerenter','pointerdown','pointermove'])el.addEventListener(event,enter,{passive:true});
    for(const event of ['pointerleave','pointercancel'])el.addEventListener(event,leave);
    el.addEventListener('pointerup',event=>{if(event.pointerType!=='mouse')leave();});
    document.addEventListener('motionchange',leave);
    new ResizeObserver(fit).observe(el);
    fit();
  }
  for (const [selector,font] of [['#name','Manrope'],['.metal:not(#name)','"Space Grotesk"']]) {
    const headings=document.querySelectorAll(selector);
    if(!headings.length)continue;
    document.fonts.load('700 64px '+font).then(fonts=>{
      if(fonts.length)headings.forEach(el=>mount(el,el.id==='name'));
    }).catch(()=>{ /* The original heading remains visible and selectable. */ });
  }
})();

// Subtitles enter once. Text stays accessible without animation.
(() => {
  if(Motion.paused || !('IntersectionObserver' in window))return;
  const intro=document.querySelector('.intro .lead');
  let sequence=0;
  for(const node of Array.from(intro?.childNodes || [])){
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
  const elements=document.querySelectorAll('h3,.story h2,.meta,.label,.facts dt,.grades dt,.profile,summary,.next-project span,[data-rank]');
  for(const el of elements)once.observe(el);
  // Announce one stable number, even while its individual digits move.
  for(const rank of document.querySelectorAll('[data-rank]')){
    const value=rank.textContent;
    const accessible=document.createElement('span');
    accessible.className='sr-only';
    accessible.textContent=value;
    rank.replaceChildren(accessible,...[...value].map((n,i)=>{
      const digit=document.createElement('span');
      digit.setAttribute('aria-hidden','true');
      digit.textContent=n;
      digit.style.setProperty('--delay',(i*85)+'ms');
      return digit;
    }));
  }
})();
