// Exercise the production draw loop with a counting canvas and no GPU or network.
const test = require('node:test');
const assert = require('node:assert/strict');
const {runInNewContext} = require('node:vm');
const {readFileSync} = require('node:fs');

async function scene(){
  let resize, paint, draws=0, lines=0;
  const noop=()=>{};
  class Path2D {
    moveTo(){}
    lineTo(){lines++;}
  }
  const gradient=()=>({addColorStop:noop});
  const ctx=new Proxy({
    clearRect(){draws++;},
    createLinearGradient:gradient,createRadialGradient:gradient,
    lineTo(){lines++;},
    arc(x,y,r){assert.ok(Number.isFinite(r)&&r>=0, 'invalid radius '+r);}
  }, {get:(obj,k)=>obj[k]??noop});
  const scene={
    clientWidth:980,clientHeight:680,offsetHeight:72,style:{setProperty:noop},
    getBoundingClientRect:()=>({right:390}),getContext:()=>ctx,
    addEventListener:noop,insertBefore:noop,classList:{add:noop}
  };
  const env={
    document:{querySelector:()=>scene, addEventListener:noop},
    navigator:{},Image:class {style={};decode(){}}, devicePixelRatio:1,
    ResizeObserver:class {constructor(fn){resize=fn;}observe(){}},
    matchMedia:()=>({matches:false}), Path2D,
    Motion:{add(el,fn){paint=fn;return noop;}},
    SkyWeather:{tracker:()=>({state:{}})}, SkyZones:{},
    SkyClock:{lighting:()=>3,watch:noop},
    Planets:{maps:async()=>({}),Sphere:class {
      constructor(width){this.canvas={width};}render(){}draw(){}
    }},
    Atmosphere:{create:()=>({behind:noop,inFront:noop})},
    performance:{now:()=>50}
  };
  env.window=env;
  runInNewContext(readFileSync('scripts/sky.js','utf8'),env);
  await new Promise(setImmediate);
  assert.equal(typeof paint,'function');
  return {
    resize:h=>{scene.clientHeight=h;resize();},
    frame:()=>paint(1,{x:0,y:0},1/60),
    counts:()=>({draws,lines})
  };
}

test('sky waits for visibility, idles at zero height and resumes after layout returns',async()=>{
  const sky=await scene();
  assert.equal(sky.counts().draws,0);
  sky.frame();
  sky.resize(0);
  assert.equal(sky.frame(),false);
  sky.resize(680);
  sky.frame();
  assert.equal(sky.counts().draws,2);
});

test('only a change in radius rebuilds the orbital paths',async()=>{
  const sky=await scene();
  sky.frame();
  const initial=sky.counts().lines;
  assert.equal(initial,248);
  for(let i=0;i<60;i++)sky.frame();
  assert.equal(sky.counts().lines,initial);
  sky.resize(410);
  sky.frame();
  assert.equal(sky.counts().lines,initial*2);
});
