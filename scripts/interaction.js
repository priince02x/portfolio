// The same states work for links, buttons and native disclosure controls.
// Touch uses a press only, never a synthetic hover left behind after tapping.
(() => {
  'use strict';
  const controls='a[href],button:enabled,summary,#viewer-content img';
  const surfaces='.pill,.art,.next-project a,.credential,.circle,.local-time,h3,.story h2,summary,.network';
  const root=document.documentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let hovered, pressed, surface, frame=0, x=0, y=0;

  function highlight(el) {
    if(hovered===el)return;
    hovered?.removeAttribute('data-hover');
    hovered=el;
    hovered?.setAttribute('data-hover','');
  }
  function release(){
    pressed?.removeAttribute('data-pressed');
    pressed=null;
  }
  function resetSurface(){
    if(!surface)return;
    for (const name of ['--x','--y','--move-x','--move-y','--tilt'])surface.style.removeProperty(name);
    surface=null;
    cancelAnimationFrame(frame);
    frame=0;
  }
  function reset() {highlight(null);release();resetSurface();}
  function paint(){
    frame=0;
    const b=surface.getBoundingClientRect();
    if(!b.width || !b.height)return;
    const px=Math.min(1,Math.max(0,(x-b.left)/b.width));
    const py=Math.min(1,Math.max(0,(y-b.top)/b.height));
    const css=surface.style;
    css.setProperty('--x',(100*px).toFixed(1)+'%');
    css.setProperty('--y',(100*py).toFixed(1)+'%');
    if(surface.matches('.pill')){
      css.setProperty('--move-x',((px-.5)*7).toFixed(2)+'px');
      css.setProperty('--move-y',((py-.5)*6).toFixed(2)+'px');
    } else if(surface.matches('.credential,.next-project a,.network')){
      css.setProperty('--tilt',((px-.5)*15).toFixed(1)+'deg');
    }
  }
  function track(event){
    if(event.pointerType==='touch' || reduced.matches)return;
    const next=event.target.closest(surfaces);
    if(next!==surface)resetSurface();
    if(!next || next.matches(':disabled'))return;
    surface=next;x=event.clientX;y=event.clientY;
    if(!frame)frame=requestAnimationFrame(paint);
  }
  function target(el) {
    const control=el?.closest?.(controls);
    return control?.matches('[aria-disabled="true"]') ? null : control;
  }
  document.addEventListener('pointerover',event=>{
    if(event.pointerType==='touch')return;
    highlight(target(event.target));
    track(event);
  },{passive:true});
  document.addEventListener('pointermove',track,{passive:true});
  document.addEventListener('pointerout',event=>{
    if(!event.relatedTarget)return reset();
    if(hovered && !hovered.contains(event.relatedTarget))highlight(null);
    if(surface && !surface.contains(event.relatedTarget))resetSurface();
    if(pressed && !pressed.contains(event.relatedTarget))release();
  });
  document.addEventListener('pointerdown',event=>{
    if(!event.isPrimary || event.button!==0)return;
    if(event.pointerType==='touch')reset();
    release();
    pressed=target(event.target);
    pressed?.setAttribute('data-pressed','');
  },{passive:true});
  window.addEventListener('pointerup',release);
  window.addEventListener('pointercancel',reset);
  window.addEventListener('blur',reset);
  window.addEventListener('pagehide',reset);
  document.addEventListener('visibilitychange',reset);
  document.addEventListener('gatechange',reset);
  document.addEventListener('motionchange',reset);
  root.classList.add('interactive');
})();
