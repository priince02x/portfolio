// The same states work for links, buttons and native disclosure controls.
// Touch uses a press only, never a synthetic hover left behind after tapping.
(() => {
  'use strict';
  const controls='a[href],button:enabled,summary,#viewer-content img';
  const root=document.documentElement;
  let hovered, pressed;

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
  function reset(){highlight(null);release();}
  function target(el) {
    const control=el?.closest?.(controls);
    return control?.matches('[aria-disabled="true"]') ? null : control;
  }
  document.addEventListener('pointerover',event=>{
    if(event.pointerType==='touch')return;
    highlight(target(event.target));
  },{passive:true});
  document.addEventListener('pointerout',event=>{
    if(!event.relatedTarget)return reset();
    if(hovered && !hovered.contains(event.relatedTarget))highlight(null);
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
