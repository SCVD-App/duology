// Duology sky weather: picks today's forecast headline and line for a Sun sign.
// Shared by the app (index.html) and the notification service worker (sw.js).
// Needs astro.js loaded first. Order: station day, planet in your Sun sign, retrograde, Moon-in-sign.
var SkyWx = (function () {
  var NAMES = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
  var DAY = 86400000;
  function signOf(lon) { return Math.floor(Astro.norm(lon) / 30); }
  function retroAt(id, ms) {
    var j = Astro.jdFromMs(ms), a = Astro.positions(j - 0.5)[id], b = Astro.positions(j + 0.5)[id];
    return ((b - a + 540) % 360) - 180 < 0;
  }
  // Does this planet change direction during the local day of ms? If so, roughly when.
  function station(id, ms) {
    var d0 = new Date(ms); d0.setHours(0, 0, 0, 0);
    var a = d0.getTime(), b = a + DAY, ra = retroAt(id, a), rb = retroAt(id, b);
    if (ra === rb) return null;
    var lo = a, hi = b;
    for (var i = 0; i < 14; i++) { var mid = (lo + hi) / 2; if (retroAt(id, mid) === ra) lo = mid; else hi = mid; }
    return { rx: rb, ms: (lo + hi) / 2 };
  }
  // si = Sun sign 0-11, tone = 'hot' | 'mum', D = parsed daily-weather.json
  function pick(si, ms, tone, D) {
    if (!D) return null;
    tone = tone === 'hot' ? 'hot' : 'mum';
    var dn = Math.floor(ms / DAY), pos = Astro.positions(Astro.jdFromMs(ms)), time = '', x = null, i;
    function from(arr) { return arr && arr.length ? arr[dn % arr.length] : null; }
    var ids = ['mercury', 'venus', 'mars'];
    for (i = 0; i < ids.length && !x; i++) {
      var st = station(ids[i], ms);
      if (st) { x = D.station_day[ids[i] + (st.rx ? '_rx' : '_direct')]; time = new Date(st.ms).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' }); }
    }
    var pr = ['venus', 'mars', 'mercury'];
    for (i = 0; i < pr.length && !x; i++) if (signOf(pos[pr[i]]) === si) x = from(D.planet_in_your_sign[pr[i]]);
    for (i = 0; i < ids.length && !x; i++) if (retroAt(ids[i], ms)) x = from(D.retrograde_weather[ids[i]]);
    if (!x) x = D.moon_weather[NAMES[signOf(pos.moon)].toLowerCase()];
    if (!x) return null;
    function fill(t) { return String(t || '').replace(/\{sun\}/g, NAMES[si]).replace(/\{time\}/g, time); }
    return { h: fill(x.h), body: fill(x[tone]) };
  }
  return { NAMES: NAMES, pick: pick, signOf: signOf, retroAt: retroAt };
})();
