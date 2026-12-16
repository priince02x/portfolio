(() => {
  'use strict';
  const $ = (sel, el = document) => el.querySelector(sel);
  const TAU = Math.PI*2, sin=Math.sin, cos=Math.cos;
  const fine=matchMedia('(hover:hover) and (pointer:fine)');
  const rate = navigator.hardwareConcurrency < 4 ? 22 : 36;
  const mix=(a,b,t)=>a+(b-a)*t;
  const range=(v,a,b)=>Math.min(b,Math.max(a,v));
  function glow(ctx,x,y,r,rgb,alpha){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'rgba('+rgb+','+alpha+')');
    g.addColorStop(1,'rgba('+rgb+',0)');
    ctx.fillStyle=g;
    ctx.fillRect(x-r,y-r,2*r,2*r);
  }

  // Bilinear coordinates on the four corners of the actual laptop screen.
  function screen(u,v) {
    return [mix(364+416*u, 407+411*u, v), mix(89+32*u, 401-49*u, v)];
  }
  function waves(c,t,p){
    c.save();
    c.beginPath();
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]])c.lineTo(...screen(u,v));
    c.closePath();c.clip();
    c.fillStyle='#01051a';c.fillRect(340,70,500,370);
    glow(c,530+90*p.x,260,211,'11,73,245',.58);
    c.globalCompositeOperation='lighter';
    for(let band=0;band<3;band++){
      const g=c.createLinearGradient(368,0,810,0);
      const colors=band===1?['#0843ff','#139eff','#d6fbff','#7ad6ff','#0f49f8']:['#2337f9','#118fff','#1f5fff','#cbebff','#1561ff'];
      colors.forEach((col,i)=>g.addColorStop(i/4,col));
      c.strokeStyle=g;
      for(let k=0;k<28;k++){
        const s=k/27;
        c.beginPath();
        for(let j=0;j<=48;j++){
          const u=j/48;
          const phi=u*6.6+t*1.37+band*.6+s*.94+p.x*.72;
          const height=.23+.052*sin(t+u*4)+p.y*.069;
          const v=.47+(band-1)*.137+height*sin(phi)+.054*sin(u*10-t*.8+s)+.16*(s-.5)*cos(t*1.4+u*6);
          c.lineTo(...screen(u,v));
        }
        c.globalAlpha=.062+.11*s*s;
        c.lineWidth=2.15;c.stroke();
        if(k===27||k===0){c.globalAlpha=.8;c.lineWidth=1.55;c.stroke();}
      }
    }
    c.restore();
  }

  function book(c,t,p){
    const pearls=[];
    function point(u,i){
      const f=sin(Math.PI*u);
      const depth=sin(f*2.8+i*2.4+.52*t);
      const x=633+((u-.5)*802+56*cos(i*1.6+t*.52)+p.x*f*66)*(1+.078*depth);
      const y=286+sin(i*1.72+u*3.6+t*.78)*61-f*(171+45*cos(i+t*.52))+47*f*p.y;
      return [x,Math.max(17,y),depth];
    }
    c.save();
    c.globalCompositeOperation='lighter';
    for(let i=0;i<6;i++){
      c.beginPath();
      for(let k=0;k<=68;k++){
        const [x,y]=point(k/68,i);
        c.lineTo(x,y);
      }
      c.strokeStyle='rgba(197,160,255,.64)';
      c.lineWidth=1.35;c.stroke();
      c.strokeStyle='rgba(127,51,255,.13)';
      c.lineWidth=6;c.stroke();
      for(let k=0;k<5;k++){
        const u=(k/5+i*.237+t*(.064+i*.004))%1;
        const [x,y,z]=point(i%2?1-u:u,i);
        const sz=(4.8+2.1*z+(k===2?6:0))*Math.min(1,15*u,15*(1-u));
        if(sz>.44)pearls.push({x,y,z,sz});
      }
    }
    for(const {x,y,sz} of pearls.sort((a,b)=>a.z-b.z)){
      c.globalCompositeOperation='lighter';
      glow(c,x,y,sz*4.8,'116,49,255',.76);
      c.globalCompositeOperation='source-over';
      const g=c.createRadialGradient(x-sz*.35,y-sz*.4,0,x,y,sz);
      g.addColorStop(0,'#fff');g.addColorStop(.21,'#e5d5ff');
      g.addColorStop(.53,'#9660fc');g.addColorStop(.8,'#6a27c7');g.addColorStop(1,'#fceaff');
      c.fillStyle=g;c.beginPath();c.arc(x,y,sz,0,TAU);c.fill();
      if(sz>8){
        c.globalCompositeOperation='lighter';
        c.strokeStyle='#d1bdffac';c.lineWidth=1.3;
        c.beginPath();c.moveTo(x-2*sz,y);c.lineTo(x+2*sz,y);c.moveTo(x,y-2*sz);c.lineTo(x,y+2*sz);c.stroke();
      }
    }
    c.globalCompositeOperation='lighter';
    glow(c,627,417,160,'169,70,255',.19+.10*sin(2*t));
    c.restore();
  }

  for(const studio of document.querySelectorAll('.studio')){
    const img=$('img',studio), canvas=$('canvas',studio);
    const parent=studio.parentElement;
    const draw=studio.dataset.art==='aci'?waves:book;
    const c=canvas.getContext('2d');
    if(!c)continue;
    const load=async()=>{
      const clean=new Image();
      clean.src=img.dataset.base;
      try { await clean.decode(); } catch { return; }
      img.src=clean.src;
      function fit(){
        const width=Math.min(1600,Math.round(studio.offsetWidth*Math.min(2,devicePixelRatio)));
        if(!width)return;
        canvas.width=width;
        canvas.height=Math.round(width*625/1254);
        c.setTransform(width/1254,0,0,canvas.height/625,0,0);
      }
      fit();
      const repaint=Motion.add(parent,(time,p)=>{
        c.clearRect(0,0,1254,625);
        draw(c,time,p);
        studio.style.transform='translateX(-50%) perspective(920px) rotateX('+(-p.y*3)+'deg) rotateY('+(p.x*3.4)+'deg) scale('+(1+.056*Math.hypot(p.x,p.y))+')';
      },rate);
      new ResizeObserver(()=>{fit();repaint();}).observe(parent);
    };
    if('IntersectionObserver' in window){
      const preload=new IntersectionObserver(entries=>{
        if(entries.some(e=>e.isIntersecting)){preload.disconnect();load();}
      },{rootMargin:'330px'});
      preload.observe(parent);
    }else load();
  }
  for(const el of document.querySelectorAll('.pill')){
    el.addEventListener('pointermove',event=>{
      if(!fine.matches||Motion.paused)return;
      const b=el.getBoundingClientRect();
      el.style.translate=((event.clientX-b.left)/b.width-.5)*7+'px '+((event.clientY-b.top)/b.height-.5)*6+'px';
    });
    el.addEventListener('pointerleave',()=>{el.style.translate='';});
  }
  for(const el of document.querySelectorAll('.credential')){
    const thumb=$('img',el);
    el.addEventListener('pointermove',event=>{
      if(!fine.matches || Motion.paused)return;
      const b=el.getBoundingClientRect();
      thumb.style.transform='perspective(320px) rotateY('+((event.clientX-b.left)/b.width-.5)*22+'deg) translateY(-3px) scale(1.06)';
    });
    el.addEventListener('pointerleave',()=>{thumb.style.transform='';});
  }
  const portrait=$('.portrait'), row=$('.project-row');
  if(!row)return;
  const photo=$('img',portrait);
  Motion.add($('.portrait-wrap'),(t,p)=>{
    const pitch=-p.y*8+1.85*sin(t*.77),yaw=p.x*10+2.65*cos(t*.69);
    portrait.style.transform='translateY('+6*sin(t*.94)+'px) rotateX('+pitch+'deg) rotateY('+yaw+'deg)';
    portrait.style.setProperty('--sweep',(50-49*cos(t*.61)+p.x*26)+'%');
    portrait.style.setProperty('--rim',(t*31+p.x*51)+'deg');
    portrait.style.setProperty('--journey',(50-49*cos(t*1.25+p.x))+'%');
    photo.style.transform='scale(1.074) translate('+(-1.86*p.x+sin(t*.62))+'%,'+(-1.58*p.y+.65*cos(t*.84))+'%)';
  },rate);

  const prev=$('.prev'), next=$('.next'), rail=$('.rail span');
  $('.gallery-tools').hidden=false;
  row.classList.add('enhanced');
  function update(){
    const max=row.scrollWidth-row.clientWidth;
    prev.disabled=row.scrollLeft<2;
    next.disabled=row.scrollLeft>max-2;
    const ratio=row.clientWidth/row.scrollWidth;
    for(const card of row.children){
      const start=card.offsetLeft-row.children[0].offsetLeft-row.scrollLeft;
      card.dataset.partial=String(start+card.offsetWidth>row.clientWidth+2 || start < -2);
    }
    rail.style.width=(ratio*100)+'%';
    rail.style.transform='translateX('+100*row.scrollLeft/row.clientWidth+'%)';
  }
  const maxPos=()=>row.scrollWidth-row.clientWidth;
  const stops=()=>[...row.children].map(card=>Math.min(maxPos(),card.offsetLeft-row.children[0].offsetLeft));
  function go(left){
    row.scrollTo({left,behavior:Motion.paused?'instant':'smooth'});
  }
  function step(dir){
    const xs=stops();
    const x=dir>0?xs.find(x=>x>row.scrollLeft+3):xs.reverse().find(x=>x<row.scrollLeft-3);
    if(x!=null)go(x);
  }
  prev.addEventListener('click',()=>step(-1));
  next.addEventListener('click',()=>step(1));
  row.addEventListener('scroll',update,{passive:true});
  new ResizeObserver(update).observe(row);
  row.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='Home'||e.key==='End')go(e.key==='Home'?0:maxPos());
    else step(e.key==='ArrowLeft'?-1:1);
  });
  let drag=null, cancelClick=false;
  row.addEventListener('dragstart',e=>e.preventDefault());
  row.addEventListener('pointerdown',e=>{
    cancelClick=false;
    if(e.pointerType!=='mouse'||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,left:row.scrollLeft};
  });
  row.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId||!e.buttons)return;
    const dx=drag.x-e.clientX;
    if(!cancelClick && Math.abs(dx)<6)return;
    if(!cancelClick){
      row.setPointerCapture(drag.id);
      cancelClick=true;
      row.classList.add('panning');
    }
    row.scrollLeft=drag.left+dx;
  });
  function settle(){
    if(!drag)return;
    if(cancelClick){
      const dx=row.scrollLeft-drag.left;
      const pos=row.scrollLeft+Math.sign(dx)*Math.min(115,Math.abs(dx)*1.3);
      const target=stops().reduce((a,b)=>Math.abs(a-pos)<Math.abs(b-pos)?a:b);
      row.classList.remove('panning');
      go(target);
    }
    drag=null;
  }
  window.addEventListener('pointerup',settle);
  window.addEventListener('pointercancel',settle);
  row.addEventListener('click',e=>{
    if(cancelClick&&e.detail){e.preventDefault();e.stopPropagation();cancelClick=false;}
  },true);
  update();

  const film=$('#orbit');
  let visible=false;
  function syncFilm(){
    if(!visible||Motion.paused||document.hidden||$('dialog[open]')||navigator.connection?.saveData){film.pause();return;}
    if(!film.src)film.src=film.dataset.src;
    film.play().catch(()=>{});
  }
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;syncFilm();}).observe(film);
  document.addEventListener('motionchange',syncFilm);
  Motion.add($('.orbit'),(t,p)=>{
    const speed=1+p.x*.68;
    if(Math.abs(film.playbackRate-speed)>.04)film.playbackRate=speed;
    film.style.transform='translateY('+6*sin(t)+'px) rotateX('+(-p.y*11)+'deg) rotateY('+(p.x*14)+'deg)';
  },rate);
})();

// Project a stack of beveled glass plates and a succession of illuminated portals.
(() => {
  const {sin,cos,PI}=Math;
  function path(c,points,fill,stroke,width=1){
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    c.closePath();
    if(fill){c.fillStyle=fill;c.fill();}
    c.strokeStyle=stroke;c.lineWidth=width;c.stroke();
  }
  function glass(c,t,p){
    const count=9;
    const tilt=.335-p.y*.115;
    const lift=12*sin(t*1.05);
    c.save();
    c.translate(355,340+lift);
    const shadow=c.createRadialGradient(0,0,0,0,0,266);
    shadow.addColorStop(0,'#2158f496');shadow.addColorStop(1,'#4070ff00');
    c.save();c.translate(0,226);c.scale(1,.26);c.fillStyle=shadow;c.fillRect(-270,-270,540,540);c.restore();
    for(let i=0;i<count;i++){
      const h=i-4,a=.28+t*.17+.125*h*sin(t*.72)+p.x*.55;
      const distance=45+7*sin(t*.85+p.x);
      const corners=[[-179,-127],[179,-127],[179,127],[-179,127]].map(([x,z])=>{
        const X=x*cos(a)+z*sin(a),Z=z*cos(a)-x*sin(a);
        const depth=1140/(1140-Z);
        return [X*depth,(Z*tilt-h*distance)*depth,Z];
      });
      for(let k=0;k<4;k++){
        const u=corners[k], v=corners[(k+1)%4];
        if(v[0]>u[0])continue;
        const g=c.createLinearGradient(u[0],0,v[0],0);
        g.addColorStop(0,'#071460');g.addColorStop(.26,'#0c48f5');g.addColorStop(.57,'#67d6ff');g.addColorStop(.62,'#1a59ff');g.addColorStop(1,'#001373');
        path(c,[u,v,[v[0],v[1]+18],[u[0],u[1]+18]],g,'#2268ff',1.5);
      }
      const shine=.44+.25*sin(t*.9+i*.45);
      const surface=c.createLinearGradient(-195,-80,210,100);
      surface.addColorStop(0,'#1942ecdf');surface.addColorStop(shine-.13,'#325cffbd');
      surface.addColorStop(shine,'#c4f6ffed');surface.addColorStop(shine+.13,'#2b54facc');surface.addColorStop(1,'#021788ce');
      path(c,corners,surface,'#89e4ff',2.1);
    }
    c.restore();
  }
  function portal(c,time,p){
    const x=546+65*p.x,y=363+38*p.y;
    for(let i=0;i<7;i++){
      const phase=(time*.38+i/7)%1;
      const q=.07*(16**phase);
      c.save();c.translate(x,y);c.scale(q,q);
      c.globalAlpha=.88*sin(phase*PI)**2;
      c.shadowColor='#056aff';c.shadowBlur=19;
      path(c,[[-504,-319],[140,-420],[146,181],[-506,228]],null,'#378bff',6);
      path(c,[[-504,-319],[140,-420],[146,181],[-506,228]],null,'#d1eeff',1.85);
      c.restore();
    }
    const light=c.createRadialGradient(x,y,0,x,y,170+33*sin(time*1.4));
    light.addColorStop(0,'#2f85ffd2');light.addColorStop(1,'#1c4bff00');
    c.fillStyle=light;c.fillRect(0,0,700,700);
  }
  for(const canvas of document.querySelectorAll('[data-sculpture]')){
    const c=canvas.getContext('2d');
    if(!c)continue;
    canvas.width=canvas.height=700;
    const stage=canvas.parentNode;
    const draw=canvas.dataset.sculpture==='glass'?glass:portal;
    Motion.add(stage.parentNode,(t,p)=>{
      stage.classList.add('ready');
      c.clearRect(0,0,700,700);
      draw(c,t,p);
      if(draw===portal)stage.style.transform='scale(1.09) translate('+(-2*p.x)+'%,'+(-2*p.y)+'%)';
    },30);
  }
})();
