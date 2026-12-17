const test = require('node:test');
const assert = require('node:assert/strict');
const {runInNewContext} = require('node:vm');
const {readFileSync} = require('node:fs');

test('navigation works without findLastIndex and batches scroll and resize events',()=>{
  const events={}, frames=[];
  let y=0;
  const node = {
    addEventListener(){},querySelector(){return node;},
    classList:{contains:()=>false,toggle(){}}
  };
  const links=['home','about','projects'].map(id=>({
    hash:'#'+id,
    setAttribute(k,v){this[k]=v;},
    removeAttribute(k){delete this[k];}
  }));
  const section = top=>({getBoundingClientRect:()=>({top:top-y})});
  const sections={home:section(0),about:section(800),projects:section(1600)};
  const env={
    document:{
      querySelector:key=>key==='#contact'?section(2400):node,
      querySelectorAll:key=>key==='.nav a'?links:[],
      getElementById:id=>sections[id],
      documentElement:{scrollHeight:3200},
      addEventListener(){}
    },
    innerHeight:800,scrollY:0,
    requestAnimationFrame:fn=>frames.push(fn),
    addEventListener:(key,fn)=>{events[key]=fn;},
    matchMedia:()=>({matches:false,addEventListener(){}})
  };
  env.window=env;
  runInNewContext('Array.prototype.findLastIndex=undefined;Array.prototype.at=undefined;',env);
  runInNewContext(readFileSync('scripts/site.js','utf8'),env);
  const location=()=>links.filter(l=>l['aria-current']).map(l=>l.hash);
  assert.deepEqual(location(),['#home']);
  for(const [position,want] of [[800,['#about']],[1700,['#projects']],[2400,[]],[0,['#home']]]){
    env.scrollY=y=position;
    for(let i=0;i<100;i++)events.scroll();
    events.resize();
    assert.equal(frames.length,1);
    frames.shift()();
    assert.deepEqual(location(),want);
  }
});
