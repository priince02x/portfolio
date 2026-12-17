(() => {
  'use strict';
  const $ = (sel, el = document) => el.querySelector(sel);
  const TAU = Math.PI*2, sin=Math.sin, cos=Math.cos;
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
        studio.style.transform='translateX(-50%) perspective(920px) rotateX('+(-p.y*1.5)+'deg) rotateY('+(p.x*1.7)+'deg) scale('+(1+.024*Math.hypot(p.x,p.y))+')';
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
  const portrait=$('.portrait'), row=$('.project-row');
  if(!row)return;
  const photo=$('img',portrait);
  Motion.add($('.portrait-wrap'),(t,p)=>{
    const pitch=-p.y*3+.65*sin(t*.55),yaw=p.x*4+.95*cos(t*.48);
    portrait.style.transform='translateY('+2*sin(t*.62)+'px) rotateX('+pitch+'deg) rotateY('+yaw+'deg)';
    portrait.style.setProperty('--sweep',(50-49*cos(t*.35)+p.x*12)+'%');
    portrait.style.setProperty('--rim',(t*15+p.x*23)+'deg');
    portrait.style.setProperty('--journey',(50-49*cos(t*.65+p.x*.5))+'%');
    photo.style.transform='scale(1.036) translate('+(-.9*p.x+.35*sin(t*.46))+'%,'+(-.75*p.y+.25*cos(t*.52))+'%)';
  },rate);

  const prev=$('.prev'), next=$('.next'), rail=$('.rail span');
  const tools=$('.gallery-tools');
  function update(){
    const max=row.scrollWidth-row.clientWidth;
    const scrollable=max>2;
    tools.hidden=rail.parentElement.hidden=!scrollable;
    row.classList.toggle('enhanced',scrollable);
    row.tabIndex=scrollable?0:-1;
    if(!scrollable){
      for(const card of row.children)delete card.dataset.partial;
      return;
    }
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
    if(maxPos()<=2)return;
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='Home'||e.key==='End')go(e.key==='Home'?0:maxPos());
    else step(e.key==='ArrowLeft'?-1:1);
  });
  let drag=null, cancelClick=false;
  row.addEventListener('dragstart',e=>e.preventDefault());
  row.addEventListener('pointerdown',e=>{
    cancelClick=false;
    if(maxPos()<=2||e.pointerType!=='mouse'||e.button!==0)return;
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

  const film=$('#orbit'), baseRate=.6;
  film.defaultPlaybackRate=baseRate;
  let visible=false;
  function syncFilm(){
    if(!visible||Motion.suspended||navigator.connection?.saveData){film.pause();return;}
    if(!film.src)film.src=film.dataset.src;
    film.playbackRate=baseRate;
    film.play().catch(()=>{});
  }
  if(!('IntersectionObserver' in window))return;
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;syncFilm();}).observe(film);
  document.addEventListener('motionchange',syncFilm);
  Motion.add($('.orbit'),(t,p)=>{
    if(Motion.paused || navigator.connection?.saveData){
      film.style.removeProperty('transform');
      return false;
    }
    const speed=baseRate+p.x*.2;
    if(Math.abs(film.playbackRate-speed)>.02)film.playbackRate=speed;
    film.style.transform='translateY('+2*sin(t*.7)+'px) rotateX('+(-p.y*4)+'deg) rotateY('+(p.x*6)+'deg)';
  },rate);
})();
