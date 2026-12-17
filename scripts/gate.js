// Only internal case-study links use the gate. Keep the browser's native
// document navigation, scroll restoration, deep links and modified clicks.
(() => {
  'use strict';
  const reduced=matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  const root=document.documentElement;
  const main=document.querySelector('main');
  const key='portfolio-gate-v4';
  // Separate budgets for the two documents. The lock and glint follow the
  // reveal phase so their timing stays in sync with the opening leaves.
  const closeTime=230, revealTime=520;
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ease=x=>clamp(x)**2*(3-2*clamp(x));
  let active=null, frame=0, expiry=0, previous=null;
  const remember=info=>{
    try {
      if(info)sessionStorage.setItem(key,JSON.stringify(info));
      else sessionStorage.removeItem(key);
    } catch { /* The destination still works with storage disabled. */ }
  };
  function clear() {
    cancelAnimationFrame(frame);
    clearTimeout(expiry);
    active?.stage.remove();
    active=null;
    root.classList.remove('in-transit');
    main.style.removeProperty('transform');
    main.style.removeProperty('transform-origin');
    document.dispatchEvent(new Event('gatechange'));
  }

  function build(info){
    const stage=document.createElement('div');
    stage.className='project-gate';
    stage.setAttribute('aria-hidden','true');
    const leaves=[1,-1].map(()=>{
      const leaf=document.createElement('div');
      leaf.className='gate-leaf';
      leaf.append(document.createElement('canvas'),document.createElement('canvas'));
      stage.append(leaf);
      return leaf;
    });
    const flash=document.createElement('div');
    flash.className='gate-glint';
    stage.append(flash);
    const lock=ProjectLock.create(leaves,info.project);
    stage.style.setProperty('--light',lock.tone);
    document.body.append(stage);
    root.classList.add('in-transit');
    active={stage,leaves,lock,flash,info};
    document.dispatchEvent(new Event('gatechange'));
  }
  function origin(x,y){
    const box=main.getBoundingClientRect();
    main.style.transformOrigin=(x-box.left)+'px '+(y-box.top)+'px';
  }
  function draw(ms,entering) {
    const {lock,stage,leaves,flash,info}=active;
    const back=info.back;
    const time=(back ? closeTime+revealTime-ms : ms)/1000;
    const phase=(ms-closeTime)/revealTime;
    const progress=ease((phase+.08)/.42);
    const open=entering ? ease((phase-.16)/.84) : 1-ease(ms/closeTime);
    const trigger=ease(ms/closeTime);
    const energy=(.26+.74*trigger)*(1-.58*open);
    const rotation=.09*trigger+progress*.91;
    lock.render(time,back ? 1-rotation : rotation,energy);
    const depth = entering ? open : 0;
    const angle=open*(entering ? 80 : 53);
    const push=entering ? 37*open : 58*open;
    for (let i=0; i<leaves.length; i++){
      const sign=i===0 ? 1 : -1;
      leaves[i].style.transform='translate3d('+(-sign*push)+'vw,0,'+depth*22+'vw) rotateY('+sign*angle+'deg)';
    }
    const glow=Math.exp(-(((phase-.22)/.105)**2));
    stage.style.setProperty('--dim',(.82*(1-open)).toFixed(3));
    flash.style.opacity=String(.4*glow);
    stage.style.opacity=String(entering ? 1-ease((open-.7)/.3) : ease(trigger/.44));
    const zoom=entering ? 1+(back ? .02 : -.03)*(1-open) : 1+(back ? -.02 : .03)*trigger;
    main.style.transform='scale('+zoom+')';
  }
  function navigate(link,info){
    remember({...info,to:link.pathname,when:Date.now()});
    previous=info;
    // Keep the locked view in place until the new document takes over.
    // A cancelled or stalled navigation must never trap the visitor.
    expiry=setTimeout(clear,3600);
    location.assign(link.href);
  }
  function run(entering,link){
    const start=performance.now(), length=entering ? revealTime : closeTime;
    const info=active.info;
    function tick(now) {
      const elapsed=Math.min(length,Math.max(0,now-start));
      try {draw((entering?closeTime:0)+elapsed,entering);}
      catch {clear();if(link)location.assign(link.href);return;}
      if(elapsed<length && !reduced.matches)frame=requestAnimationFrame(tick);
      else if(entering)clear();
      else navigate(link,info);
    }
    tick(start);
  }

  function arrive(restored=false){
    let data;
    try {data=JSON.parse(sessionStorage.getItem(key));} catch {}
    remember(null);
    if(active)clear();
    const fresh=data && data.to===location.pathname && Date.now()-data.when<12000;
    const info=fresh ? data : restored && previous ? {...previous,back:!previous.back} : null;
    if(!info || reduced.matches || !['aci','cogni'].includes(info.project))return;
    try {
      build(info);
      if(location.hash==='#projects' && !restored) document.getElementById('projects')?.scrollIntoView({behavior:'instant'});
      origin(innerWidth/2,innerHeight/2);
      run(true);
    } catch {clear();}
  }
  document.addEventListener('click',event=>{
    const link=event.target.closest('a[data-route]');
    if(!link || reduced.matches || event.defaultPrevented || event.button!==0 || event.altKey ||
       event.ctrlKey || event.shiftKey || event.metaKey || link.target || link.hasAttribute('download') ||
       link.origin!==location.origin)return;
    if(active) {
      if(!active.info.to) {event.preventDefault();return;}
      clear();
    }
    const info={project:link.dataset.route,back:link.hasAttribute('data-back')};
    try {build(info);}catch {clear();return;}
    event.preventDefault();
    const art=link.closest('.project')?.querySelector('.art')||link;
    const box=art.getBoundingClientRect();
    origin(box.left+box.width/2,box.top+box.height/2);
    run(false,link);
  });
  addEventListener('pageshow',event=>{if(event.persisted)arrive(true);});
  arrive();
})();
