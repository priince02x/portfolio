(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const frame = $('.scenery'), canvas = $('#sky'), hit = $('.sky-drag');
  const ctx = canvas.getContext('2d');
  const control = $('.time-control'), toggle = $('.local-time');
  const choices = $('#time-choices'), label = $('#mode-label'), clock = $('[data-clock]');
  const conditions = $('.conditions'), locationButton = $('#weather-location');
  const TAU = Math.PI*2, sin = Math.sin, cos = Math.cos;
  const clamp = v => Math.min(1, Math.max(0,v));
  const wrap = x => ((x%4)+4)%4;
  const weight = (n,i) => Math.max(0,1-Math.abs(wrap(n-i+2)-2));
  const slow = navigator.deviceMemory <= 2 || navigator.hardwareConcurrency < 4 || navigator.connection?.saveData;
  const weather = SkyWeather.tracker(SkyZones, () => update(new Date()));
  let mode='auto', phase=SkyClock.lighting(new Date(),weather.state.place), goal=phase;
  let report=null, invalidate=showLandscape, lastMinute='';
  const plates=[0,1,2,3].map(i=>{
    const img=new Image();
    img.className='terrain';
    img.alt='';
    img.decoding='async';
    img.fetchPriority=weight(phase,i)>0?'high':'low';
    img.src='assets/sky/phase-'+i+'.webp';
    frame.insertBefore(img,canvas);
    return img;
  });

  function blend(value) {
    const i=Math.floor(value);
    for(let k=0;k<4;k++){
      plates[k].style.zIndex=(k===i?'0':'1');
      plates[k].style.opacity=k===i?'1':String(weight(value,k));
    }
  }
  // Keep the correct landscape and working controls even without 3D textures.
  function showLandscape() {
    phase=goal;
    blend(phase);
  }
  const setText = (el, value) => { if (el.textContent !== value) el.textContent = value; };
  function displayConditions(){
    const {place,status,local,locating,geoError} = weather.state;
    const light = ['Sunrise','Daylight','Sunset','Night'][Math.round(goal)%4];
    const area = !place ? 'Device time' : local ? place.name : place.name+' · Time zone estimate';
    const action = locating ? 'Locating…' : local ? 'Use time zone' : 'Use my location';
    setText($('#sky-state'), [light,report?.kind || status].filter(Boolean).join(' · '));
    setText($('#weather-area'), [geoError,area].filter(Boolean).join(' · '));
    const hideLocation = !navigator.geolocation;
    if(locationButton.hidden !== hideLocation)locationButton.hidden=hideLocation;
    if (locationButton.getAttribute('aria-label')!==action) {
      setText(locationButton.querySelector('span'),action);
      locationButton.setAttribute('aria-label',action);
      locationButton.setAttribute('aria-disabled',String(locating));
    }
  }
  function update(now,resuming=false) {
    if(document.hidden)return;
    const auto=mode==='auto';
    const value=SkyClock.format(now);
    if (auto) {
      clock.dateTime=now.toISOString();
      setText(clock,value);
    }
    const minute=value.slice(0,5);
    if (lastMinute!==minute || resuming) {
      lastMinute=minute;
      toggle.title=auto?'Automatic · Your local time':'Preview · '+label.textContent;
      toggle.setAttribute('aria-label','Choose sky lighting. '+toggle.title+(auto?' '+minute:''));
    }
    weather.refresh(now.getTime(),auto,resuming);
    const next = auto ? SkyClock.lighting(now,weather.state.place) : Number(mode);
    const nextReport = auto ? weather.state.report : null;
    const redraw = next!==goal || nextReport!==report || resuming;
    goal=next;
    report=nextReport;
    if(auto && !choices.hidden)displayConditions();
    if(!redraw)return;
    document.dispatchEvent(new CustomEvent('skylight',{
      detail:{phase:goal,weather:report?.kind}
    }));
    if(Motion.paused || resuming) phase=goal;
    invalidate();
  }
  function menu(open){
    if(choices.hidden === !open)return;
    choices.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
    if(open) {
      choices.scrollTop=0;
      if(mode==='auto')displayConditions();
      const space = choices.getBoundingClientRect().top - $('.topbar').getBoundingClientRect().bottom;
      if(space<12)window.scrollBy({top:space-12,behavior:'instant'});
    }
  }
  toggle.addEventListener('click',()=>menu(choices.hidden));
  locationButton.addEventListener('click',()=>{
    if(weather.state.locating)return;
    if(weather.state.local)weather.reset();
    else weather.locate();
  });
  choices.addEventListener('click',event=>{
    const choice=event.target.closest('button[data-mode]');
    if(!choice)return;
    for(const el of choices.querySelectorAll('[data-mode]')) el.setAttribute('aria-pressed',String(choice===el));
    mode=choice.dataset.mode;
    label.textContent=mode==='auto'?'Local time':choice.textContent;
    clock.hidden=mode!=='auto';
    $('.divider').hidden=clock.hidden;
    conditions.hidden=clock.hidden;
    menu(false);
    toggle.focus({preventScroll:true});
    lastMinute='';
    update(new Date());
  });
  document.addEventListener('pointerdown',e=>{if(!control.contains(e.target))menu(false);});
  control.addEventListener('focusout',e=>{if(e.relatedTarget && !control.contains(e.relatedTarget))menu(false);});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!choices.hidden){menu(false);toggle.focus({preventScroll:true});}
  });
  frame.classList.add('ready');
  control.hidden=false;
  SkyClock.watch(update);
  if (!ctx || !('ResizeObserver' in window)) { hit.hidden = true; return; }
  const atmosphere=Atmosphere.create(ctx,slow);

  let W,H,r,cx,cy,scale,earth,moon,textures,drag=null,turns=.071,orbit=.68,tilt=0;
  let radiusLimit=slow?340:576;
  let lastSurface=-1,renderTime=0,lastPhase=-1;
  function resize(){
    W=frame.clientWidth; H=frame.clientHeight;
    // A collapsed container has no valid drawing radius. Resume on resize.
    if (!W || !H) { r=0; return; }
    const mobile=matchMedia('(max-width:760px), (max-width:1024px) and (max-aspect-ratio:4/5)').matches;
    // Keep the hiker just below the planet without stretching the landscape.
    const overscan=H*16/9-W;
    if(overscan>0)frame.style.setProperty('--crop',100*clamp((.717*H*16/9-.545*W)/overscan)+'%');
    frame.style.setProperty('--copy-edge',Math.ceil($('.intro').getBoundingClientRect().right)+'px');
    scale=Math.min(devicePixelRatio||1,slow?1:1.65,Math.sqrt(2600000/(W*H)));
    const width=Math.round(W*scale), height=Math.round(H*scale);
    if(canvas.width!==width)canvas.width=width;
    if(canvas.height!==height)canvas.height=height;
    ctx.setTransform(scale,0,0,scale,0,0);
    cx=W*(mobile ? .5 : .711); cy=H*(mobile ? .489 : .425);
    r=Math.min(W*(mobile ? .263 : .163),H*(mobile ? .255 : .284));
    if (mobile) {
      // Reserve the header and a little room for the glow. Keep the lower edge
      // over the hiker even on short phones where the scene is tightly cropped.
      const clearance=$('.topbar').offsetHeight+10;
      const shift=Math.min(r*.22, Math.max(0,clearance-(cy-r))/2);
      cy+=shift;
      r-=shift;
    }
    hit.style.setProperty('--depth',Math.round(H)+'px');
    const size=Math.min(radiusLimit,Math.max(180,Math.ceil(r*scale*2)));
    if(textures && (!earth || Math.abs(size-earth.canvas.width)>18)) {
      earth=new Planets.Sphere(size,textures);
      moon=new Planets.Sphere(Math.min(150,Math.round(size*.31)),textures,true);
    }
    lastSurface=-1;
    invalidate();
  }
  const sizing=new ResizeObserver(resize);
  sizing.observe(frame);
  sizing.observe($('.intro'));
  hit.addEventListener('pointerdown',e=>{
    if(!r || Motion.paused || !e.isPrimary || e.button!==0)return;
    drag={x:e.clientX,y:e.clientY,spin:turns,theta:orbit};
    hit.setPointerCapture(e.pointerId);
    hit.classList.add('dragging');
  });
  hit.addEventListener('pointermove',e=>{
    if(!r||!drag||Motion.paused||!e.isPrimary)return;
    const amount=(e.clientX-drag.x)/r;
    turns=drag.spin-amount*.22;
    orbit=drag.theta-amount*1.55;
    tilt=Math.max(-.18,Math.min(.18,(e.clientY-drag.y)/r*.24));
  });
  function release(){drag=null;hit.classList.remove('dragging');}
  hit.addEventListener('lostpointercapture',release);
  document.addEventListener('motionchange',()=>{if(Motion.paused){release();phase=goal;}});
  const stars=Array.from({length:slow?190:520},()=>[Math.random(),Math.random()*.73,Math.random()**4,Math.random()*TAU]);
  function glow(x,y,radius,col,stops){
    const gradient=ctx.createRadialGradient(x,y,0,x,y,radius);
    for(const [at,alpha] of stops)gradient.addColorStop(at,'rgba('+col+','+alpha+')');
    ctx.fillStyle=gradient;
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
  function sunlight(x,y,col,exposure,front){
    if(exposure<=0)return;
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=exposure*(front ? .43 : 1);
    glow(x,y,r*.99,col,[[0,1],[.12,.72],[.28,.37],[.59,.11],[1,0]]);
    glow(x,y,r*.36,'255,249,238',[[0,.96],[.3,.61],[.64,.12],[1,0]]);
    ctx.translate(x,y);
    const ray=ctx.createLinearGradient(0,0,r*.74,0);
    ray.addColorStop(0,'rgba(255,250,235,.54)');ray.addColorStop(1,'rgba(255,243,220,0)');
    ctx.fillStyle=ray;
    for(let i=0;i<16;i++){
      const len=i%8===0?.98:i%2===0?.47:.21;
      ctx.beginPath();ctx.moveTo(0,-1.3);ctx.lineTo(len*r,0);ctx.lineTo(0,1.3);ctx.fill();ctx.rotate(TAU/16);
    }
    if(!front){ctx.fillStyle='#fff8e7';ctx.beginPath();ctx.arc(0,0,.118*r,0,TAU);ctx.fill();}
    ctx.restore();
  }
  function orbitPoint(a){
    const s=1/(1-.18*sin(a)),x=1.56*r*cos(a)*s,y=.52*r*sin(a)*s;
    return [x*.947+y*.32,y*.947-x*.32,.19*r*s];
  }
  // The two arcs are fixed in local coordinates. Only their lighting moves.
  let trackRadius, paths;
  function trace(path,front){
    for(let i=0;i<=124;i++){
      const [x,y]=orbitPoint((front?0:Math.PI)+i*Math.PI/124);
      if(i===0)path.moveTo(x,y);else path.lineTo(x,y);
    }
    return path;
  }
  function track(front){
    if(window.Path2D && trackRadius!==r){
      paths=[trace(new Path2D(),false),trace(new Path2D(),true)];
      trackRadius=r;
    }
    if(!paths){ctx.beginPath();trace(ctx,front);}
    const g=ctx.createLinearGradient(-1.55*r,0,1.55*r,0);
    for(const t of [0,.28,.55,.84,1]) g.addColorStop(t,'rgba(161,203,255,'+(.115+.32*(.5+.5*cos(4*t+orbit)))+')');
    ctx.strokeStyle=g;ctx.lineWidth=Math.max(.62,r*.003);
    if(paths)ctx.stroke(paths[Number(front)]);
    else ctx.stroke();
  }
  function paint(time,p,dt){
    if(!earth || !(r>.2))return false;
    const delta=wrap(goal-phase+2)-2;
    phase=Motion.paused || Math.abs(delta)<.0004?goal:wrap(phase+delta*(1-Math.exp(-dt*5.4)));
    if(phase!==lastPhase)blend(phase);
    const bright=weight(phase,1), dark=weight(phase,3), sunrise=weight(phase,0), sunset=weight(phase,2);
    const warm=sunrise+sunset;
    const cover=report?.clouds || 0;
    const sunlightStrength=(1-dark)**2 * clamp(1-(cover/.9)**2);
    if(!drag){turns+=dt/122;orbit-=dt*TAU/44;tilt*=Math.exp(-dt*2.7);}
    const angle=phase*TAU/4+.19*cos(phase*TAU/4)+.04*sin(time*.28);
    const radius=r*(1.031+.077*warm-.12*dark);
    const sx=-cos(angle)*radius, sy=-sin(angle)*radius;
    const lightColor=[
      255-70*bright,
      224*bright+169*sunrise+113*sunset+175*dark,
      255*bright+81*sunrise+94*sunset+220*dark
    ].map(Math.round).join(',');
    const orientation=-.286+tilt;
    const azimuth=angle+.30*cos(angle)-orientation;
    const depth=bright*.63-warm*.29-dark*1.47;
    const factor=1/Math.hypot(1,depth);
    const [mx,my,mr]=orbitPoint(orbit);
    const start=performance.now();
    if(lastSurface<0 || start-lastSurface>=(slow?47:23) || phase!==lastPhase || drag || Motion.paused){
      lastSurface=start;
      earth.render(turns,turns*1.051+.042,[-cos(azimuth)*factor,-sin(azimuth)*factor,depth*factor,
        1-.53*dark,1-.183*warm-.3*dark,1-.29*warm,bright]);
      const ml=[-cos(angle)*.93-.31,-.79-.38*bright,.32+dark*.31];
      const normalize=Math.hypot(...ml);
      moon.render(orbit/TAU-.24,0,[...ml.map(n=>n/normalize),.94+.18*warm,1-.09*warm,1.09-.36*warm,0]);
      renderTime=.92*renderTime+.08*(performance.now()-start);
      if(renderTime>14 && radiusLimit>336){radiusLimit-=80;renderTime=0;resize();}
    }
    lastPhase=phase;
    ctx.clearRect(0,0,W,H);
    atmosphere.behind(W,H,time,report,dark);
    ctx.fillStyle='#d4eaff';
    for(const [x,y,size,t] of stars){
      ctx.globalAlpha=(1-cover)*(.10+dark*.67+warm*.26)*(.55+.43*sin(time*(.85+size)+t));
      const a=.58+size*1.29;
      ctx.fillRect(x*W+sin(t+time*.13)*4+p.x*size*2,y*H+cos(t+time*.17)*3+p.y*size*7,a,a);
    }
    ctx.globalAlpha=1;
    ctx.save();
    ctx.translate(cx,cy);
    glow(0,0,r*1.52,'39,126,255',[[0,0],[.62,.78],[.66,.86],[.68,.49],[.79,.13],[1,0]]);
    sunlight(sx,sy,lightColor,sunlightStrength,false);
    track(false);
    const lunar=()=>moon.draw(ctx,mx,my,mr,-.285);
    if(sin(orbit)<0)lunar();
    earth.draw(ctx,0,0,r,orientation);
    ctx.beginPath();ctx.arc(0,0,r-.2,0,TAU);
    ctx.strokeStyle='rgba(165,221,255,.77)';ctx.lineWidth=1;ctx.stroke();
    sunlight(sx,sy,lightColor,sunlightStrength,true);
    if(dark>.01){
      const gx=-cos(angle)*r,gy=-sin(angle)*r;
      ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=dark;
      glow(gx,gy,r*.51,'50,142,255',[[0,.99],[.17,.51],[.47,.12],[1,0]]);
      glow(gx,gy,r*.069,'217,249,255',[[0,1],[.22,.81],[1,0]]);
      ctx.restore();
    }
    track(true);
    if(sin(orbit)>=0)lunar();
    ctx.restore();
    atmosphere.inFront(W,H,time,report,dark);
  }
  Promise.all([Planets.maps(),plates[Math.round(phase)%4].decode()]).then(([data])=>{
    textures=data;
    resize();
    // Motion schedules the first draw only when the hero is visible.
    invalidate=Motion.add(hit,paint,slow?30:60);
  }).catch(()=>{hit.hidden=true;});
})();
