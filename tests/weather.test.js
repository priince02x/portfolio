const test = require('node:test');
const assert = require('node:assert/strict');
const {read, url, tracker} = require('../scripts/weather');
const zones = require('../scripts/zones');

const minute = 60000;
const mockReport = (code=0,time=Date.now(),extra={}) => ({
  current:{time:Math.floor(time/1000),weather_code:code,...extra}
});
const wait = () => new Promise(resolve=>setImmediate(resolve));
const response = data => ({ok:true, json:async()=>data});
const example = {lookup:()=>zones.lookup('Asia/Calcutta')};

test('clouds, fog, drizzle, rain, snow, wind and storm codes drive distinct effects',()=>{
  for(const [code,kind] of [[0,'Clear'],[1,'Mostly clear'],[2,'Partly cloudy'],[3,'Overcast'],
      [45,'Fog'],[48,'Fog'],[51,'Drizzle'],[67,'Rain'],[71,'Snow'],[80,'Rain'],[86,'Snow'],[99,'Storm']]){
    const report=read(mockReport(code));
    assert.equal(report.kind,kind);
    assert.ok(Number.isFinite(report.clouds));
    assert.equal(report.amount>0,['Snow','Rain','Drizzle','Storm'].includes(kind));
  }
  const rain=read(mockReport(65,Date.now(),{cloud_cover:95,wind_direction_10m:90,wind_speed_10m:20}));
  assert.equal(rain.clouds,.95);
  assert.ok(rain.wind<0);
  assert.ok(rain.amount>read(mockReport(51)).amount);
  assert.throws(()=>read({current:{weather_code:null}}));
  assert.throws(()=>read(mockReport(22)));
});
test('requests round coordinates and never include a city or personal information',()=>{
  const target=new URL(url({lat:22.57321,lon:88.35227,name:'Secret'}));
  assert.equal(target.origin,'https://api.open-meteo.com');
  assert.equal(target.searchParams.get('latitude'),'22.6');
  assert.equal(target.searchParams.get('longitude'),'88.4');
  assert.equal(target.searchParams.get('timeformat'),'unixtime');
  assert.ok(!target.href.includes('Secret'));
});
test('15-minute refresh is suspended in manual mode and stale conditions are dropped',async()=>{
  let now=Date.now(), loads=0;
  const host={navigator:{},setTimeout,clearTimeout,fetch:async(target,options)=>{
    loads++;
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'no-referrer');
    return response(mockReport(61,loads===1 ? now : now-3600000));
  }};
  const weather=tracker(example,()=>{},host);
  weather.refresh(now,true);
  await wait();
  assert.equal(weather.state.report.kind,'Rain');
  weather.refresh(now+14*minute,true);
  now+=15*minute;
  weather.refresh(now,false);
  assert.equal(loads,1);
  weather.refresh(now,true);
  await wait();
  assert.equal(loads,2);
  assert.equal(weather.state.report,null);
  assert.equal(weather.state.status,'Weather unavailable');
});
test('no location prompt on entry, denial keeps the city estimate and offline returns safely',async()=>{
  let prompts=0;
  const host={navigator:{onLine:false, geolocation:{
    getCurrentPosition(ok,fail){prompts++;fail({code:1});}
  }},setTimeout,clearTimeout,fetch:async()=>{throw Error('Offline');}};
  const weather=tracker(example,()=>{},host);
  const now=Date.now();
  weather.refresh(now,true);
  await wait();
  assert.equal(prompts,0);
  assert.equal(weather.state.status,'Offline');
  weather.locate();
  assert.equal(prompts,1);
  assert.equal(weather.state.geoError,'Location blocked');
  assert.equal(weather.state.place.name,'Kolkata');
  host.navigator.onLine=true;
  weather.refresh(now,true,true);
  await wait();
  assert.equal(weather.state.status,'Weather unavailable');
  host.fetch=async()=>response(mockReport(2,now+5*minute));
  weather.refresh(now+5*minute,true);
  await wait();
  assert.equal(weather.state.report.kind,'Partly cloudy');
});
test('a late regional forecast cannot replace the chosen device area',async()=>{
  let complete;
  const host={navigator:{geolocation:{getCurrentPosition(ok){
    ok({coords:{latitude:25.6039,longitude:85.1377}});
  }}},setTimeout,clearTimeout,fetch:()=>new Promise(resolve=>{complete=resolve;})};
  const weather=tracker(example,()=>{},host);
  weather.refresh(Date.now(),true);
  weather.locate();
  assert.deepEqual(weather.state.place,{lat:25.6,lon:85.1,name:'Your area'});
  host.fetch=async()=>response(mockReport(45));
  weather.refresh(Date.now(),true);
  await wait();
  complete(response(mockReport(61)));
  await wait();
  assert.equal(weather.state.report.kind,'Fog');
  weather.reset();
  assert.equal(weather.state.place.name,'Kolkata');
  assert.equal(weather.state.report,null);
});

test('a saved preference cannot prompt again, and revoking permission discards the area',async()=>{
  let prompts=0, saved='yes';
  const grant={state:'prompt'};
  const host={
    navigator:{
      permissions:{query:async()=>grant},
      geolocation:{getCurrentPosition(ok){
        prompts++;
        grant.state='granted';
        ok({coords:{latitude:25.62,longitude:85.16}});
      }}
    },
    localStorage:{getItem:()=>saved, setItem:(key,value)=>{saved=value;}, removeItem:()=>{saved=null;}},
    setTimeout,clearTimeout
  };
  const weather=tracker(example,()=>{},host);
  await wait();
  assert.equal(prompts,0);
  weather.locate();
  await wait();
  assert.equal(prompts,1);
  assert.equal(weather.state.local,true);
  assert.equal(saved,'yes');
  grant.state='denied';
  grant.onchange();
  assert.equal(weather.state.local,false);
  assert.equal(weather.state.place.name,'Kolkata');
  assert.equal(saved,null);
});
test('an existing grant restores a rounded area, then refreshes on the next active day',async()=>{
  let fixes=0;
  const host={
    navigator:{
      permissions:{query:async()=>({state:'granted'})},
      geolocation:{getCurrentPosition(ok){
        fixes++;
        ok({coords:{latitude:25.62,longitude:85.16}});
      }}
    },
    localStorage:{getItem:()=>'yes',setItem(){}}, setTimeout,clearTimeout
  };
  const weather=tracker(example,()=>{},host);
  await wait();
  assert.equal(fixes,1);
  assert.equal(weather.state.place.lat,25.6);
  const tomorrow=Date.now()+24*60*minute;
  weather.refresh(tomorrow,false);
  assert.equal(fixes,1);
  weather.refresh(tomorrow,true);
  assert.equal(fixes,2);
});

test('manual-mode time zone changes reuse the location grant and release it on reset',async t=>{
  let zone='Zone0', fixes=0;
  t.mock.method(Intl,'DateTimeFormat',()=>({resolvedOptions:()=>({timeZone:zone})}));
  const grants=[];
  const weather=tracker(example,()=>{},{
    navigator:{
      onLine:false,
      permissions:{query:async()=>{
        const permission={state:'granted'};
        grants.push(permission);
        return permission;
      }},
      geolocation:{getCurrentPosition(ok){
        fixes++;
        ok({coords:{latitude:22.5,longitude:88.4}});
      }}
    },
    localStorage:{getItem:()=>'yes',setItem(){},removeItem(){}}, setTimeout,clearTimeout
  });
  await wait();
  for(let i=1;i<=5;i++){
    zone='Zone'+i;
    weather.refresh(Date.now(),false,true);
    await wait();
  }
  assert.equal(fixes,1);
  assert.equal(grants.filter(g=>g.onchange).length,1);
  weather.refresh(Date.now(),true);
  assert.equal(fixes,2);
  assert.equal(weather.state.local,true);
  weather.reset();
  assert.equal(grants.filter(g=>g.onchange).length,0);
});
