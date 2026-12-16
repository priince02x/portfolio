// Wall time comes only from the visitor's clock. Never advance a stored counter.
const SkyClock = (() => {
  const pad = n => String(n).padStart(2, '0');
  const format = date => [date.getHours(), date.getMinutes(), date.getSeconds()].map(pad).join(':');

  function watch(update, page = document, host = window, now = Date.now) {
    let timer;
    function sync(resuming = true) {
      host.clearTimeout(timer);
      if (page.hidden) return;
      // Re-align after slow frames, device sleep, clock changes or a frozen tab.
      const ms = now();
      timer = host.setTimeout(() => sync(false), 1000 - ms % 1000);
      update(new Date(ms), Boolean(resuming));
    }
    page.addEventListener('visibilitychange', sync);
    for (const name of ['pageshow', 'focus', 'online']) host.addEventListener(name, sync);
    sync();
  }

  const rad = Math.PI / 180;
  const {sin, cos} = Math;
  function fade(x) {
    const t = Math.max(0, Math.min(1, x));
    return t*t*(3-2*t);
  }

  // NOAA solar position equations in UTC. Longitude is positive east.
  // https://gml.noaa.gov/grad/solcalc/solareqns.PDF
  function solar(date, place) {
    const year = date.getUTCFullYear();
    const start = Date.UTC(year, 0, 1);
    const span = Date.UTC(year+1, 0, 1) - start;
    const g = 2*Math.PI * (date.getTime()-start-43200000) / span;
    const correction = 229.18 * (.000075 + .001868*cos(g) - .032077*sin(g)
      - .014615*cos(2*g) - .040849*sin(2*g));
    const declination = .006918 - .399912*cos(g) + .070257*sin(g) - .006758*cos(2*g)
      + .000907*sin(2*g) - .002697*cos(3*g) + .00148*sin(3*g);
    // An anonymous fixed offset has no city. Use the zone's central meridian.
    const lat = (place?.lat ?? 0) * rad;
    const lon = place?.lon ?? -date.getTimezoneOffset()/4;
    const minutes = date.getUTCHours()*60 + date.getUTCMinutes() + date.getUTCSeconds()/60;
    const hourAngle = ((minutes+correction)/4 + lon - 180) * rad;
    const y = sin(lat)*sin(declination) + cos(lat)*cos(declination)*cos(hourAngle);
    const altitude = Math.asin(Math.max(-1, Math.min(1,y))) / rad;
    return {altitude, rising: sin(hourAngle) < 0};
  }

  // The artwork cycles through sunrise (0), day (1), sunset (2) and night (3).
  // Sunset occurs near -0.833 degrees. By the end of civil twilight it is dark.
  function lighting(date, place) {
    const {altitude, rising} = solar(date, place);
    if (altitude <= -6) return 3;
    if (altitude >= 12) return 1;
    const horizon = -.833;
    const progress = altitude < horizon
      ? fade((altitude+6)/(horizon+6)) : 1 + fade((altitude-horizon)/(12-horizon));
    return rising ? (3+progress)%4 : 3-progress;
  }
  return {format, watch, lighting, solar};
})();
if (typeof module !== 'undefined') module.exports = SkyClock;
