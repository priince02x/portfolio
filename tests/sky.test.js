// Run with node --test tests/*.test.js. No network or browser dependencies.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const {format, lighting, solar, watch} = require('../scripts/clock');
const zones = require('../scripts/zones');

const kolkata = zones.lookup('Asia/Kolkata');
const india = (t,day='2026-12-16') => new Date(day+'T'+t+'+05:30');

test('all browser time zones and their common aliases have regional coordinates', () => {
  assert.deepEqual(zones.lookup('Asia/Calcutta'),kolkata);
  assert.equal(kolkata.name,'Kolkata');
  assert.equal(zones.lookup('Etc/UTC'), null);
  assert.ok(Number.isFinite(lighting(new Date(),null)));
  for (const id of Intl.supportedValuesOf('timeZone')) {
    const place=zones.lookup(id);
    assert.ok(place && Math.abs(place.lat)<=90 && Math.abs(place.lon)<=180,id);
  }
});
test('one instant, local clocks and sun positions on three continents', () => {
  const old = process.env.TZ;
  try {
    const time = new Date('2026-12-16T06:30:00Z');
    for (const [zone,hour,scene] of [
      ['Asia/Kolkata','12:00:00',1], ['America/New_York','01:30:00',3],
      ['America/Los_Angeles','22:30:00',3], ['Asia/Tokyo','15:30:00',1]
    ]) {
      process.env.TZ=zone;
      assert.equal(format(time),hour);
      assert.equal(Math.round(lighting(time,zones.lookup(zone)))%4,scene);
    }
  } finally {
    if (old === undefined) delete process.env.TZ;
    else process.env.TZ=old;
  }
});
test('18:41:59 turns to 18:42:00 on the boundary, then instantly catches up on resume', () => {
  const page = new EventTarget(), host = new EventTarget();
  let now = new Date(2026,11,16,18,41,59,712).getTime();
  let delay, tick, label;
  host.setTimeout=(fn,ms)=>{tick=fn;delay=ms;return 1;};
  host.clearTimeout=()=>{tick=null;};
  watch(d=>{label=format(d);},page,host,()=>now);
  assert.equal(label,'18:41:59');
  assert.equal(delay,288);
  now+=delay;
  tick();
  assert.equal(label,'18:42:00');
  now+=41932;
  tick();
  assert.equal(label,'18:42:41');
  assert.equal(delay,68);
  page.hidden=true;
  page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(tick,null);
  now=new Date(2026,11,17,0,0,0,112).getTime();
  page.hidden=false;
  page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(label,'00:00:00');
  for(const event of ['focus','pageshow','online']){
    now+=61000;
    host.dispatchEvent(new Event(event));
    assert.equal(label,format(new Date(now)));
    assert.equal(delay,888);
  }
});
test('Kolkata winter sunset and the reported 18:42 night regression', () => {
  const phase = t => lighting(india(t),kolkata);
  assert.ok(Math.abs(solar(india('16:55'),kolkata).altitude+.833)<.4);
  assert.ok(phase('06:10')<.05);
  assert.equal(phase('12:00'),1);
  assert.ok(Math.abs(phase('16:55')-2)<.05);
  assert.ok(phase('17:10')>2.5);
  for(const t of ['17:30','18:41','18:42','23:59','00:00'])assert.equal(phase(t),3);
});
test('season and coordinates affect the same clock reading, including polar day and night', () => {
  const summer = india('18:42','2026-06-21');
  assert.ok(lighting(summer,kolkata)<3);
  const delhi = {lat:28.6,lon:77.2};
  assert.ok(lighting(summer,delhi)<1.5);
  assert.equal(lighting(india('18:42'),delhi),3);
  const highNorth = {lat:87,lon:12};
  assert.equal(lighting(summer,highNorth),1);
  assert.equal(lighting(india('12:00'),highNorth),3);
});
test('continuous changes through dawn, dusk and the 3→0 wrap', () => {
  const start = india('00:00','2028-02-29').getTime();
  let last = lighting(new Date(start),kolkata);
  for(let minute=1;minute<=1440;minute++){
    const x=lighting(new Date(start+minute*60000),kolkata);
    const step=Math.abs(x-last);
    assert.ok(x>=0 && x<4 && Math.min(step,4-step)<.08);
    last=x;
  }
  assert.equal(last,3);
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
  const styles=['base','home','interaction'].map(f=>readFileSync('styles/'+f+'.css','utf8')).join('\n');
  // Conservative bounds at the weakest part of the scrim under each element.
  const pairs=[
    ['desktop name','c3daff','02050cb5'],['desktop intro','e1e8f4','02050cb5'],
    ['mobile intro','e1e8f4','020309dc'],['availability','ecf2ff','02050cb5'],
    ['menu','e0e6f1','030610a8'],['primary button','ffffff','1c5ce2'],
    ['button hover','ffffff','2057d5'],['secondary button','f5f7ff','070e1abb'],
    ['local clock','f4f7ff','040914c9'],['social icons','d4dbe8','03060cd9'],
    ['course','f0f5ff','02050cb5'],['college','b5d7ff','02050cb5'],
    ['body','c2cbdb','04060a'],['secondary copy','acb8cc','04060a']
  ];
  for (const [name,ink,cover] of pairs) {
    assert.ok(styles.includes('#'+cover) && (ink==='ffffff'||styles.includes('#'+ink)),name+' CSS');
    const ratio=(luminosity(ink)+.05)/(luminosity(overWhite(cover))+.05);
    console.log(name,ratio.toFixed(2));
    assert.ok(ratio>=4.5,name+' contrast');
  }
});
