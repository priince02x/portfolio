// Current conditions are independent of the astronomical clock. A slow or failed
// request must never hold the clock, lighting or first paint.
const SkyWeather = (() => {
  'use strict';
  const minute = 60000;
  const preference = 'sky-use-device-area';
  const clamp = x => Math.min(1, Math.max(0, x));
  const round = n => Math.round(n*10)/10;

  function url(place) {
    const query = new URLSearchParams({
      latitude: round(place.lat), longitude: round(place.lon),
      current: 'weather_code,cloud_cover,precipitation,wind_speed_10m,wind_direction_10m',
      timeformat: 'unixtime', forecast_days: 1
    });
    return 'https://api.open-meteo.com/v1/forecast?' + query;
  }

  // WMO codes from https://open-meteo.com/en/docs
  function read(data) {
    const c = data?.current;
    if (!Number.isInteger(c?.weather_code) || !Number.isFinite(c.time)) throw Error('Missing conditions');
    const code = c.weather_code;
    const mm = Number.isFinite(c.precipitation) ? Math.max(0,c.precipitation) : 0;
    const storm = [95,96,99].includes(code);
    const snow = [71,73,75,77,85,86].includes(code);
    const fog = code === 45 || code === 48;
    const drizzle = code >= 51 && code <= 57;
    const rain = (code >= 61 && code <= 67) || [80,81,82].includes(code);
    const kind = storm ? 'Storm' : snow ? 'Snow' : drizzle ? 'Drizzle' : rain || mm > 0 ? 'Rain'
      : fog ? 'Fog' : ['Clear','Mostly clear','Partly cloudy','Overcast'][code];
    if (!kind) throw Error('Unknown weather code');
    const wet = ['Rain','Snow','Storm','Drizzle'].includes(kind);
    const cover = Number.isFinite(c.cloud_cover) ? clamp(c.cloud_cover/100) : 0;
    const clouds = Math.max(cover, storm ? .93 : wet || fog ? .68 : [0,.14,.44,.9][code]);
    const heavy = [65,67,75,82,86,96,99].includes(code);
    const amount = wet ? clamp((heavy ? .8 : drizzle ? .17 : .35)+mm*.2) : 0;
    const speed = Number.isFinite(c.wind_speed_10m) ? clamp(c.wind_speed_10m/55) : 0;
    const wind = -Math.sin((c.wind_direction_10m || 0)*Math.PI/180)*speed;
    return {kind, clouds, amount, wind, time:c.time*1000};
  }

  function tracker(zones, changed, host = window) {
    const nav = host.navigator;
    const state = {place:null, report:null, status:'', locating:false, geoError:'', local:false};
    let region, regionId, lastZoneCheck = -Infinity, lastAttempt = -Infinity;
    let request, permission, fixDay, choice = 0;
    const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
    function remember(local) {
      // Remember only the choice. Coordinates and responses stay in memory.
      try {
        if (local) host.localStorage.setItem(preference,'yes');
        else host.localStorage.removeItem(preference);
      } catch {}
    }
    function select(place, local) {
      request?.abort();
      request = null;
      state.place = place;
      state.local = local;
      state.report = null;
      state.status = '';
      lastAttempt = -Infinity;
    }
    function checkZone(now) {
      const id = zone();
      lastZoneCheck = now;
      if (id === regionId) return;
      regionId = id;
      region = zones.lookup(id);
      const wasLocal = state.local;
      select(region, false);
      // An existing grant already watches revocation. refresh() will update the
      // fix when automatic mode is active, without retaining another listener.
      if (wasLocal && !permission) restore();
    }

    async function load(now) {
      lastAttempt = now;
      const controller = new AbortController();
      request = controller;
      const deadline = host.setTimeout(() => controller.abort(), 8000);
      if (!state.report) state.status = 'Checking weather…';
      try {
        const response = await host.fetch(url(state.place), {
          signal:controller.signal, cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer'
        });
        if (!response.ok) throw Error('Weather unavailable');
        const report = read(await response.json());
        if (request !== controller) return;
        if (Math.abs(now-report.time) > 45*minute) throw Error('Outdated conditions');
        state.report = report;
        state.status = '';
      } catch {
        if (request !== controller) return;
        state.report = null;
        state.status = 'Weather unavailable';
      } finally {
        host.clearTimeout(deadline);
        if (request === controller) {
          request = null;
          changed();
        }
      }
    }

    function refresh(now, active, force = false) {
      if (force || now < lastZoneCheck || now-lastZoneCheck >= minute) checkZone(now);
      if (!active || state.locating || request) return;
      // Refresh an opted-in area after midnight only with a continuing grant.
      if (permission?.state === 'granted' && (!state.local || fixDay !== new Date(now).toDateString())) {
        locate();
        return;
      }
      if (!state.place) return;
      if (state.report && Math.abs(now-state.report.time) > 45*minute) {
        state.report = null;
        lastAttempt = -Infinity;
      }
      const age = now-lastAttempt;
      const wait = state.report ? 15*minute : 5*minute;
      if (age >= 0 && age < wait && !(force && !state.report && age >= 10000)) return;
      if (nav.onLine === false) {
        state.status = 'Offline';
        state.report = null;
        return;
      }
      load(now);
    }

    function reset(message = '') {
      choice++;
      if (permission) permission.onchange = null;
      permission = null;
      remember(false);
      state.locating = false;
      state.geoError = message;
      select(region, false);
      changed();
    }
    function locate() {
      const id = ++choice;
      state.locating = true;
      state.geoError = '';
      changed();
      function fail(error) {
        if (choice !== id) return;
        reset(error?.code === 1 ? 'Location blocked' : 'Location unavailable');
      }
      try {
        nav.geolocation.getCurrentPosition(({coords}) => {
          if (choice !== id) return;
          if (!Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) return fail();
          state.locating = false;
          fixDay = new Date().toDateString();
          remember(true);
          select({lat:round(coords.latitude), lon:round(coords.longitude), name:'Your area'},true);
          if (!permission) monitor(id);
          changed();
        },fail,{maximumAge:300000,timeout:10000,enableHighAccuracy:false});
      } catch { fail(); }
    }
    async function monitor(id) {
      if (!nav.permissions) return;
      try {
        const grant = await nav.permissions.query({name:'geolocation'});
        if (id !== choice) return;
        if (grant.state !== 'granted') {
          if (state.local) reset();
          return;
        }
        if (permission && permission !== grant) permission.onchange = null;
        permission = grant;
        grant.onchange = () => { if (grant.state !== 'granted') reset(); };
      } catch { /* Some browsers support only a one-time location fix. */ }
    }
    // Only a deliberate button click may trigger the browser permission prompt.
    async function restore() {
      const id = choice;
      try {
        if (!nav.permissions || host.localStorage.getItem(preference) !== 'yes') return;
        await monitor(id);
        if (id === choice && permission?.state === 'granted' && !host.document?.hidden) locate();
      } catch { /* Continue with the time-zone city. */ }
    }
    checkZone(Date.now());
    restore();
    return {state, refresh, locate, reset};
  }
  return {tracker, read, url};
})();
if (typeof module !== 'undefined') module.exports = SkyWeather;
