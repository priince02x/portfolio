// Run with node --test tests/sky.test.js. No network or browser dependencies.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const {localHour, lighting} = require('../scripts/clock');

test('same UTC instant, different visitor clocks including a half-hour zone', () => {
  const old = process.env.TZ;
  try {
    const time = new Date('2026-12-16T06:30:00Z');
    for (const [zone,hour,scene] of [
      ['Asia/Kolkata',12,1], ['America/New_York',1.5,3],
      ['America/Los_Angeles',22.5,3], ['Asia/Tokyo',15.5,1]
    ]) {
      process.env.TZ=zone;
      assert.equal(localHour(time),hour);
      assert.equal(lighting(localHour(time)),scene);
    }
  } finally {
    if (old === undefined) delete process.env.TZ;
    else process.env.TZ=old;
  }
});
test('sunrise, daylight, sunset and midnight with continuous transitions', () => {
  assert.deepEqual([7,12,18,0].map(lighting),[0,1,2,3]);
  let last=lighting(0);
  for(let minute=1;minute<=1440;minute++){
    const x=lighting(minute/60);
    const step=Math.abs(x-last);
    assert.ok(x>=0 && x<4 && Math.min(step,4-step)<.021);
    last=x;
  }
  assert.equal(last,lighting(0));
});

const rgb = hex => hex.match(/../g).map(pair=>parseInt(pair,16));
function luminosity(hex) {
  const [r,g,b]=rgb(hex).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  return .2126*r+.7152*g+.0722*b;
}
function overWhite(hex) {
  const [r,g,b,a=255]=rgb(hex);
  return [r,g,b].map(x=>Math.ceil((x*a+255*(255-a))/255).toString(16).padStart(2,'0')).join('');
}
test('hero copy remains legible even over a white animation frame', () => {
  const styles=['base','home'].map(f=>readFileSync('styles/'+f+'.css','utf8')).join('\n');
  // Conservative bounds at the weakest part of the scrim under each element.
  const pairs=[
    ['desktop name','c3daff','02050cb5'],['desktop intro','e1e8f4','02050cb5'],
    ['mobile intro','e1e8f4','020309dc'],['availability','ecf2ff','02050cb5'],
    ['menu','e0e6f1','030610a8'],['primary button','ffffff','1c5ce2'],
    ['button hover','ffffff','2463dd'],['secondary button','f5f7ff','070e1abb'],
    ['local clock','f4f7ff','040914c9'],['scroll hint','dbe4f1','03060cd9'],
    ['body','c2cbdb','04060a'],['secondary copy','acb8cc','04060a']
  ];
  for (const [name,ink,cover] of pairs) {
    assert.ok(styles.includes('#'+cover) && (ink==='ffffff'||styles.includes('#'+ink)),name+' CSS');
    const ratio=(luminosity(ink)+.05)/(luminosity(overWhite(cover))+.05);
    console.log(name,ratio.toFixed(2));
    assert.ok(ratio>=4.5,name+' contrast');
  }
});
