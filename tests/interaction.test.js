// Drive the delegated listeners without a browser, a display or real-time delays.
const test = require('node:test');
const assert = require('node:assert/strict');
const {runInNewContext} = require('node:vm');
const {readFileSync} = require('node:fs');
const script = readFileSync('scripts/interaction.js','utf8');

function controls(reduced = false) {
  const listeners = {}, attrs = new Set(), props = new Map();
  const events = {addEventListener: (name,fn) => { listeners[name] = fn; }};
  let frame;
  const pill = {
    closest: selector => selector.includes('.pill') || selector.includes('a[href]') ? pill : null,
    matches: selector => selector === '.pill',
    contains: node => node === pill || node === icon,
    getBoundingClientRect: () => ({left:0,top:0,width:100,height:50}),
    setAttribute: name => attrs.add(name),
    removeAttribute: name => attrs.delete(name),
    style: {setProperty:(key,value)=>props.set(key,value),removeProperty:key=>props.delete(key)}
  };
  const icon = {closest: pill.closest};
  runInNewContext(script,{
    document: {...events,documentElement:{classList:new Set()}},
    window: events,
    requestAnimationFrame: fn => { frame = fn; return 1; },
    cancelAnimationFrame: () => { frame = null; },
    matchMedia: () => ({matches:reduced})
  });
  function send(type, details = {}) {
    listeners[type]({target:pill,pointerType:'mouse',isPrimary:true,button:0,
      clientX:80,clientY:25,...details});
  }
  return {send, attrs, props, icon, draw:()=>frame?.()};
}

test('hover follows the pointer across an icon and resets completely on exit', () => {
  const {send,attrs,props,icon,draw}=controls();
  send('pointerover');
  send('pointerout',{relatedTarget:icon});
  send('pointerover',{target:icon});
  draw();
  assert.ok(attrs.has('data-hover'));
  assert.equal(props.get('--x'),'80.0%');
  assert.equal(props.get('--move-x'),'0.90px');
  send('pointermove',{clientX:200,clientY:-10});
  draw();
  assert.equal(props.get('--move-x'),'1.50px');
  assert.equal(props.get('--move-y'),'-1.00px');
  send('pointerout',{relatedTarget:{}});
  assert.equal(attrs.size,0);
  assert.equal(props.size,0);
});

test('taps do not leave hover or pressed states behind after release or cancellation', () => {
  for (const end of ['pointerup','pointercancel','blur','pagehide','gatechange']) {
    const {send,attrs,props,draw}=controls();
    send('pointerover');
    send('pointerdown',{pointerType:'touch'});
    send('pointerover',{pointerType:'touch'});
    assert.deepEqual([...attrs],['data-pressed']);
    send(end,{pointerType:'touch'});
    draw();
    assert.equal(attrs.size,0,end);
    assert.equal(props.size,0,end);
  }
});

test('reduced motion preserves hover feedback without magnetic movement', () => {
  const {send,attrs,props,draw}=controls(true);
  send('pointerover');
  send('pointermove');
  draw();
  assert.ok(attrs.has('data-hover'));
  assert.equal(props.size,0);
  send('motionchange');
  assert.equal(attrs.size,0);
});
