// Run the real transition controller with a deterministic frame clock on each page.
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const script = readFileSync('scripts/gate.js', 'utf8');

function page(path, store, reduced = false) {
  const listeners = {}, classes = new Set(), visits = [];
  let nextFrame, timer;
  const element = () => ({
    append() {}, remove() {}, setAttribute() {},
    style: {setProperty() {}, removeProperty() {}},
    getBoundingClientRect: () => ({left:0, top:0, width:300, height:150})
  });
  const listen = (type, handler) => { listeners[type] = handler; };
  const location = new URL(path, 'https://example.org');
  location.assign = url => visits.push(url);
  runInNewContext(script, {
    location, Event, innerWidth:1024, innerHeight:768, addEventListener:listen,
    matchMedia: () => ({matches:reduced}), performance:{now:()=>0},
    requestAnimationFrame: fn => {nextFrame=fn;return 1;},
    cancelAnimationFrame: () => {nextFrame=null;},
    setTimeout: fn => {timer=fn;return 1;}, clearTimeout: () => {timer=null;},
    sessionStorage: {
      setItem:(key,value)=>store.set(key,value), getItem:key=>store.get(key),
      removeItem:key=>store.delete(key)
    },
    document: {
      addEventListener:listen, dispatchEvent() {}, body:element(),
      documentElement:{classList:{add:name=>classes.add(name),remove:name=>classes.delete(name)}},
      createElement:element, querySelector:element
    },
    ProjectLock:{create:()=>({tone:'blue',render() {}})}
  });
  function click(project, modifiers={}) {
    const url = new URL('/projects/'+project+'.html',location);
    const link = Object.assign(url,element(),{
      closest:()=>null, dataset:{route:project==='aci'?'aci':'cogni'}, hasAttribute:()=>false
    });
    let intercepted=false;
    listeners.click({target:{closest:()=>link},button:0,preventDefault:()=>{intercepted=true;},...modifiers});
    return intercepted;
  }
  return {click,visits,active:()=>classes.has('in-transit'),frame:ms=>nextFrame(ms),expire:()=>timer()};
}

test('both case studies complete a 230 ms close and a 520 ms reveal exactly once',()=>{
  for (const project of ['cogni-learn','aci']) {
    const store = new Map();
    const home = page('/',store);
    assert.ok(home.click(project));
    home.frame(229);
    assert.equal(home.visits.length,0);
    home.frame(230);
    assert.deepEqual(home.visits,['https://example.org/projects/'+project+'.html']);
    const destination = page(home.visits[0],store);
    assert.ok(destination.active());
    destination.frame(519);
    assert.ok(destination.active());
    destination.frame(520);
    assert.equal(destination.active(),false);
    assert.equal(store.size,0);
    assert.equal(page(home.visits[0],store).active(),false);
  }
});

test('reduced motion, direct visits and modified clicks use native navigation',()=>{
  const store = new Map();
  const home = page('/',store);
  assert.equal(home.active(),false);
  assert.equal(home.click('aci',{ctrlKey:true}),false);
  assert.equal(home.click('aci',{metaKey:true}),false);
  assert.equal(page('/',store,true).click('aci'),false);
  home.click('aci');
  home.frame(230);
  assert.equal(page(home.visits[0],store,true).active(),false);
  assert.equal(store.size,0);
});

test('a stalled navigation releases the overlay and permits another click',()=>{
  const home=page('/',new Map());
  home.click('aci');
  home.frame(230);
  assert.ok(home.active());
  home.expire();
  assert.equal(home.active(),false);
  assert.ok(home.click('cogni-learn'));
  home.frame(230);
  assert.equal(home.visits.length,2);
});
