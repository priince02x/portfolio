// Browser civil time. The soft transitions are visual choices, not solar ephemerides.
const SkyClock = (() => {
  const stops = [
    [0,3], [4.75,3], [6,0], [8.25,0], [10,1], [15.75,1],
    [17.5,2], [18.5,2], [19.75,3], [24,3]
  ];
  const localHour = date => date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
  function lighting(hour) {
    const end = stops.findIndex(s => s[0] > hour);
    if (end <= 0) return 3;
    const [left, start] = stops[end - 1], [right, finish] = stops[end];
    const f = (hour - left) / (right - left);
    return (start + (finish === start ? 0 : f*f*(3-2*f))) % 4;
  }
  return {localHour, lighting};
})();
if (typeof module !== 'undefined') module.exports = SkyClock;
