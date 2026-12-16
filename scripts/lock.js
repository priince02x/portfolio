// All machining is in units relative to the radius of the central lock.
// Static plates and the two independently rotating bezels are drawn once.
const ProjectLock = (() => {
  'use strict';
  const {PI,sin,cos}=Math, TAU=2*PI;
  const steel=['#050910','#334050','#0b111a','#627185','#1d2736','#0b111d','#4c6077','#121c2b','#02040a'];
  const bright=['#465565','#edfbff','#647388','#182432','#8d9fb1','#dceeff','#465364','#142031','#94aec6'];
  const graphite=['#04070c','#101722','#283544','#121927','#090d15','#161e2b','#0a0d15'];
  function gradient(g,colors) {
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
  }
  const line=(c,x,y,u,v,stops)=>gradient(c.createLinearGradient(x,y,u,v),stops);
  const radial=(c,x,y,r,stops)=>gradient(c.createRadialGradient(x,y,0,x,y,r),stops);
  function stroke(c,path,color,size) {
    c.strokeStyle=color;
    c.lineWidth=size;
    c.stroke(path);
  }
  function disc(c,x,y,r,fill) {
    c.beginPath(); c.arc(x,y,r,0,TAU); c.fillStyle=fill; c.fill();
  }
  function ring(c,r,width,paint,start=0,end=TAU) {
    c.beginPath();c.arc(0,0,r,start,end);
    c.lineWidth=width;c.strokeStyle=paint;c.stroke();
  }
  function milled(c,r,colors=steel) {
    return line(c,-r*.48,-r,r*.48,r,colors);
  }
  function brushed(c, path, fill, bevel=6) {
    c.save();
    c.translate(0,3);stroke(c,path,'#000b',bevel+8);
    c.translate(0,-3);
    stroke(c,path,'#02040b',bevel+4);
    stroke(c,path,line(c,50,-365,310,355,steel),bevel);
    stroke(c,path,'#8995ae77',Math.max(1,bevel-4));
    c.fillStyle=fill;c.fill(path);
    c.restore();
  }
  function screw(c,x,y,r) {
    disc(c,x,y,r+1,line(c,x,y-r,x,y+r,['#000','#718198']));
    disc(c,x,y,r,'#010309');
    disc(c,x,y,r*.77,line(c,x,y-r,x,y+r,steel));
    c.fillStyle='#03050b'; c.fillRect(x-r*.46,y-.7,r*.92,1.4);
  }

  function panel(c,w,h,tone) {
    const edge=w+100, top=h+100;
    c.fillStyle=line(c,0,-h,w,h,graphite);
    c.fillRect(-2,-top,edge,2*top);
    const wall = new Path2D('M 15 -'+top+' H '+edge+' V '+top+' H 15 L 15 264 L 120 222 L 225 119 L 249 40 V -40 L 225 -119 L 120 -222 L 15 -264 Z');
    brushed(c,wall,line(c,8,-h*.86,w*.58,h*.9,['#111823','#313b48','#111a28','#090c14','#222c39','#0a101c']),10);
    // Recessed channels and overlapping rails flank the spindle.
    for(const sign of [1,-1]){
      c.save();c.scale(1,sign);
      const brace=new Path2D('M 39 254 L 174 176 L 279 56 H '+edge+' V '+top+' H 39 Z');
      brushed(c,brace,line(c,60,50,w*.56,h*.83,sign>0?['#233144','#0f1723','#050810','#0e1520']:['#070c16','#202b3a','#121c29','#070b13']),9);
      const shield=new Path2D('M 84 276 L 202 197 L 315 89 H '+edge+' V '+top+' H 84 Z');
      brushed(c,shield,line(c,112,68,362,h*.83,sign>0?['#253143','#192330','#111823','#03060b']:['#455369','#233044','#192332','#131925','#080d16']),7);
      const inset=new Path2D('M 127 302 L 232 227 L 352 129 H '+edge+' V '+top+' H 127 Z');
      brushed(c,inset,line(c,117,140,w*.73,h*.78,graphite),5);
      const notch=new Path2D('M 162 316 L 372 152 H '+edge+' V '+top+' H 162 Z');
      stroke(c,notch,'#9cb5d42e',1.8);
      const channel = new Path2D('M 57 254 L 188 188 L 295 73 H '+edge);
      stroke(c,channel,'#02050a',8);
      stroke(c,channel,tone+'8a',2.5);
      stroke(c,channel,'#cfebffb0',.8);
      for(let i=0;i<2;i++)screw(c,105+i*110,sign>0?287-i*82:286-i*82,4);
      const rib=new Path2D('M 22 284 L 58 269 V '+top+' H 22 Z');
      brushed(c,rib,line(c,20,270,64,270,steel),4);
      // Vents below and above the diagonal ridges.
      for(let j=0;j<13;j++){
        const x=264+j*9;
        c.fillStyle='#8793a533';c.fillRect(x,235,4,39);
        c.fillStyle='#02050b';c.fillRect(x,233,4,39);
      }
      c.restore();
    }
    c.fillStyle=line(c,0,-45,0,45,['#010309','#324052','#132130','#040811','#151e29','#01030a']);
    c.fillRect(218,-45,edge,90);
    c.fillStyle='#01040b'; c.fillRect(226,-30,edge,60);
    c.fillStyle=line(c,0,-21,0,21,graphite); c.fillRect(226,-21,edge,42);
    c.fillStyle=line(c,0,0,16,0,bright);c.fillRect(0,-top,10,2*top);
    c.fillStyle='#030712';c.fillRect(1,-top,5,2*top);
    c.fillStyle=tone;c.fillRect(1,-top,2,2*top);
    // Fine directional grain, deterministic across the navigation boundary.
    let seed=107;
    for(let n=0;n<1750;n++){
      seed=(seed*16807)%2147483647;
      c.fillStyle=n%2?'#c2dbff06':'#03060d13';
      c.fillRect(0,(2*seed/2147483647-1)*h,edge,.44);
    }
    c.fillStyle=radial(c,0,-55,Math.max(460,w*1.3),['#0d131a00','#03070e18','#010309dd']);
    c.fillRect(0,-top,edge,2*top);
    c.fillStyle=line(c,0,-h,0,h,['#0008158c','#10172800','#11152000','#0004103d','#00030aef']);
    c.fillRect(0,-top,edge,2*top);
    disc(c,0,5,286,radial(c,0,5,286,['#000','#000d','#000b','#0000']));
    // Inner frame under the moving bezel.
    disc(c,0,0,223,milled(c,225));
    disc(c,0,0,218,'#01040a');
    ring(c,211,5,milled(c,214,bright));
    ring(c,204,6,'#233348');
    ring(c,201,1,'#687e9a');
    for(let i=0;i<12;i++){
      const a=i*PI/6;
      ring(c,193,10,milled(c,216),a+.047,a+.47);
      ring(c,191,1.4,'#b6d8ee66',a+.05,a+.47);
      screw(c,204*cos(a),204*sin(a),4);
    }
    ring(c,182,3,tone);
    ring(c,181,1,'#ffffff');
    disc(c,0,0,173,milled(c,173,graphite));
    disc(c,0,0,142,'#020612');
    disc(c,0,0,117,radial(c,-20,-56,155,['#263650','#060a13','#151e2b','#02040a']));
    ring(c,115,4,milled(c,115,bright));
    ring(c,102,1.5,'#ffffff45');
    disc(c,0,0,94,milled(c,94,steel));
    disc(c,0,0,90,'#02040a');
  }

  function gear(unit,tone,inner){
    const canvas=document.createElement('canvas');
    const r=inner?145:181;
    canvas.width=canvas.height=Math.ceil(2*r*unit);
    const c=canvas.getContext('2d');
    c.translate(canvas.width/2,canvas.height/2);c.scale(unit,unit);
    const n=inner?60:96;
    const track=inner?124:173;
    const chrome=milled(c,track,bright);
    for(let i=0;i<n;i++){
      const angle=TAU*i/n;
      c.save();c.rotate(angle);
      c.fillStyle=i%5===0?'white':'#8aa5ba';
      c.fillRect(-.62,track-3,1.24,i%5===0?9:4.2);
      c.restore();
    }
    const count=inner?3:8, radius=inner?137:155;
    for(let i=0;i<count;i++){
      const start=TAU*i/count+.03,end=TAU*(i+1)/count-.03;
      ring(c,radius,inner?9:18,chrome,start,end);
      ring(c,radius,inner?6:14,milled(c,radius,steel),start,end);
      ring(c,radius,inner?3:5,'#03070e',start+.017,end-.017);
      ring(c,radius,inner?2.6:3.5,tone,start+.022,end-.09);
      ring(c,radius,1.5,'white',start+.035,start+.093);
    }
    return {canvas,r};
  }

  function emblem(c,tone) {
    disc(c,0,0,86,radial(c,-15,-68,151,['#334964','#0e1b2a','#030712','#0c1424']));
    ring(c,86,1.2,'#7aa0d3');
    ring(c,79,1.5,tone);
    ring(c,78,3,tone+'42');
    const paths=[new Path2D('M11 3h20c8.6 0 12.9 4.8 11 13-2.3 9.4-8.4 13-17 13h-9.7L12.4 41H2L7.2 19.8h19.7c3 0 4.9-1.5 5.5-4.1.6-2.5-.7-4.1-3.4-4.1H8.9Z M28 32q5-1 10-4.3L35 41H25.9z'),new Path2D('M43 15 55 3h13L49 21.8 60 41H48.2l-8.8-16.6z')];
    c.save();c.scale(1.54,1.54);c.translate(-35,-22);
    for(const [i,path] of paths.entries()){
      c.fillStyle=i?line(c,38,0,53,44,['#f0ffff',tone,'#bfd9ff']):line(c,0,0,10,44,['white','#d2e0f7','#fff','#91b1d4']);
      c.fill(path);
    }
    c.restore();
  }

  // The laptop sends two packets of light toward the hub. For Cogni Learn,
  // the strands arc upward like open pages and carry individual glass beads.
  function cables(c,w,t,energy,book,tone) {
    c.save();
    c.globalCompositeOperation='lighter';
    const field=radial(c,154,0,w*.87,[tone+'a0',tone+'33',tone+'00']);
    c.globalAlpha=.26*energy;
    c.fillStyle=field;c.fillRect(0,-235,w,470);
    const layers=book?6:21;
    for(let j=0;j<layers;j++){
      const f=j/(layers-1);
      const point=u=>{
        const x=163+(w-163)*u, envelope=sin(PI*u);
        const y=book ? (f-.5)*52+envelope*(46-134*f+22*sin(t*5+u*4+f*5))
          : envelope*(sin(7*u+t*8+f*1.8)*39+22*sin(u*12+f*2+t*4)+(f-.5)*41);
        return [x,y];
      };
      c.beginPath();
      for(let k=0;k<=64;k++) c.lineTo(...point(k/64));
      c.globalAlpha=energy*(book ? .64 : j%5===0 ? .53 : .19);
      c.lineWidth=book?1.35:1.1;
      c.strokeStyle=j%4===0?'#b9ecff':tone;c.stroke();
      if(book) {
        for(let k=0;k<3;k++){
          const u=1-((k/3+j*.176+t*.86)%1);
          const [x,y]=point(u);
          const r=(3+4*(.5+.5*sin(j+u*7)))*Math.min(1,u*18,(1-u)*15);
          c.globalAlpha=energy;
          disc(c,x,y,r*3.6,radial(c,x,y,r*3.6,[tone,tone+'00']));
          disc(c,x,y,r,radial(c,x-r*.32,y-r*.41,r*1.5,['#fff',tone,'#5920b3','#efe8ff']));
        }
      }
    }
    const x=180+(w-180)*Math.max(0,1-t*1.72);
    c.globalAlpha=energy;
    disc(c,x,0,86,radial(c,x,0,86,[tone+'9e',tone+'2e',tone+'00']));
    c.restore();
  }

  function create(leaves,project) {
    const book=project==='cogni';
    const tone=book?'#ac6dff':'#258fff';
    const width=document.documentElement.clientWidth, height=innerHeight;
    const dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(2400000/(width*height)));
    const half=Math.ceil(width*dpr/2), high=Math.round(height*dpr);
    const unit=Math.min(half/420,high/885);
    const w=half/unit, h=high/(2*unit);
    const outer=gear(unit,tone,false),inner=gear(unit,tone,true);
    const sides=leaves.map((leaf,i)=>{
      const sign=i?1:-1;
      const [base,light]=leaf.querySelectorAll('canvas');
      for (const canvas of [base,light]) {canvas.width=half;canvas.height=high;}
      const plate=base.getContext('2d'), c=light.getContext('2d');
      for (const ctx of [plate,c]) ctx.setTransform(unit*sign,0,0,unit,i?0:half,high/2);
      panel(plate,w,h,tone);
      plate.scale(sign,1);
      emblem(plate,tone);
      return {c,sign};
    });
    function render(t,rotation,energy){
      for (const {c,sign} of sides) {
        c.clearRect(-1,-h-2,w+3,2*h+4);
        cables(c,w,t,energy,book,tone);
        c.save();
        c.globalCompositeOperation='lighter';
        c.globalAlpha=.2+energy*.7;
        c.fillStyle=line(c,0,0,36,0,[tone+'b0',tone+'20',tone+'00']);
        for(const y of [222,-h]) c.fillRect(0,y,38,h-222);
        ring(c,182,16,tone+'23');ring(c,182,6,tone+'55');
        ring(c,183,1.6,'#bcf4ff');
        c.restore();
        for(const [sprite,angle] of [[outer,rotation*1.54],[inner,-rotation*2.95]]){
          const {canvas,r}=sprite;
          c.save();c.scale(sign,1);c.rotate(angle);
          c.drawImage(canvas,-r,-r,2*r,2*r);c.restore();
        }
        c.save();c.globalCompositeOperation='lighter';c.globalAlpha=energy;
        for(let j=0;j<3;j++){
          const a=j*TAU/3+rotation*3.5*sign;
          ring(c,100,4,tone,a,a+1.2);
          ring(c,100,1.8,'#f4ffff',a+.03,a+.38);
        }
        c.restore();
      }
    }
    return {render,tone};
  }
  return {create};
})();
