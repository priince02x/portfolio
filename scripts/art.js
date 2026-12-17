// Only narrow viewports need horizontal navigation. Native swiping stays enabled.
(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const row = $('.project-row');
  if (!row || !window.ResizeObserver) return;
  const prev=$('.prev'), next=$('.next'), rail=$('.rail span');
  const tools=$('.gallery-tools');
  function update(){
    const left=row.scrollLeft, width=row.clientWidth, total=row.scrollWidth;
    const max=total-width, scrollable=max>2;
    if(tools.hidden===scrollable)tools.hidden=rail.parentElement.hidden=!scrollable;
    row.classList.toggle('enhanced',scrollable);
    const tabIndex=scrollable?0:-1;
    if(row.tabIndex!==tabIndex)row.tabIndex=tabIndex;
    if(!scrollable || !width)return;
    const atStart=left<2, atEnd=left>max-2;
    if(prev.disabled!==atStart)prev.disabled=atStart;
    if(next.disabled!==atEnd)next.disabled=atEnd;
    rail.style.width=(100*width/total)+'%';
    rail.style.transform='translateX('+100*left/width+'%)';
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
})();
