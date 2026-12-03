// ===== ENGINE START =====
// Astronomy engine: no dependencies. Accuracy is roughly 1-2 arcminutes for the
// planets (JPL approximate Keplerian elements, valid 1800-2050) and a few
// arcminutes for the Moon (truncated Meeus series). Plenty for sign/house/aspect work.
var Astro = (function () {
  var D2R = Math.PI / 180, R2D = 180 / Math.PI;
  function norm(x) { x = x % 360; return x < 0 ? x + 360 : x; }
  function sind(x) { return Math.sin(x * D2R); }
  function cosd(x) { return Math.cos(x * D2R); }
  function tand(x) { return Math.tan(x * D2R); }
  function atan2d(y, x) { return Math.atan2(y, x) * R2D; }
  function asind(x) { return Math.asin(Math.max(-1, Math.min(1, x))) * R2D; }

  function jdFromMs(ms) { return ms / 86400000 + 2440587.5; }
  function msFromJd(jd) { return (jd - 2440587.5) * 86400000; }

  // [a, e, I, L, longPeri, longNode] and their rates per Julian century
  var EL = {
    mercury: [0.38709927, 0.20563593, 7.00497902, 252.25032350, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
    venus: [0.72333566, 0.00677672, 3.39467605, 181.97909950, 131.60246718, 76.67984255, 0.00000390, -0.00004107, -0.00078890, 58517.81538729, 0.00268329, -0.27769418],
    earth: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0.0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0.0],
    mars: [1.52371034, 0.09339410, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
    jupiter: [5.20288700, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
    saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.00125060, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
    uranus: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.95427630, 74.01692503, -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
    neptune: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
    pluto: [39.48211675, 0.24882730, 17.14001206, 238.92903833, 224.06891629, 110.30393684, -0.00031596, 0.00005170, 0.00004818, 145.20780515, -0.04062942, -0.01183482]
  };

  function helio(name, T) {
    var p = EL[name];
    var a = p[0] + p[6] * T, e = p[1] + p[7] * T, I = p[2] + p[8] * T;
    var L = p[3] + p[9] * T, wbar = p[4] + p[10] * T, O = p[5] + p[11] * T;
    var M = norm(L - wbar), w = wbar - O;
    var Mr = M * D2R, E = Mr + e * Math.sin(Mr);
    for (var i = 0; i < 12; i++) E = E - (E - e * Math.sin(E) - Mr) / (1 - e * Math.cos(E));
    var xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
    var cw = cosd(w), sw = sind(w), cO = cosd(O), sO = sind(O), cI = cosd(I), sI = sind(I);
    return {
      x: (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
      y: (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
      z: (sw * sI) * xp + (cw * sI) * yp
    };
  }

  function precession(T) { return (5028.796195 * T + 1.1054348 * T * T) / 3600; }

  function moonLon(T) {
    var Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T * T;
    var D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T * T;
    var M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T * T;
    var Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T * T;
    var F = 93.2720950 + 483202.0175233 * T - 0.0036539 * T * T;
    var E = 1 - 0.002516 * T;
    var terms = [
      [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618],
      [0, 1, 0, 0, -185116], [0, 0, 0, 2, -114332], [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066],
      [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758], [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720],
      [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528], [0, 0, 1, -2, 10980],
      [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888],
      [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036],
      [2, 0, 2, 0, 3994], [4, 0, 0, 0, 3861], [2, 0, -3, 0, 3665], [0, 1, -2, 0, -2689],
      [2, 0, -1, 2, -2602], [2, -1, -2, 0, 2390], [1, 0, 1, 0, -2348], [2, -2, 0, 0, 2236],
      [0, 1, 2, 0, -2120], [0, 2, 0, 0, -2069], [2, -2, -1, 0, 2048], [2, 0, 1, -2, -1773],
      [2, 0, 0, 2, -1595], [4, -1, -1, 0, 1215], [0, 0, 2, 2, -1110], [3, 0, -1, 0, -892],
      [2, 1, 1, 0, -810], [4, -1, -2, 0, 759], [0, 2, -1, 0, -713], [2, 2, -1, 0, -700],
      [2, 1, -2, 0, 691], [2, -1, 0, -2, 596], [4, 0, 1, 0, 549], [0, 0, 4, 0, 537],
      [4, -1, 0, 0, 520], [1, 0, -2, 0, -487]
    ];
    var s = 0;
    for (var i = 0; i < terms.length; i++) {
      var t = terms[i], arg = t[0] * D + t[1] * M + t[2] * Mp + t[3] * F;
      var c = t[4];
      if (Math.abs(t[1]) === 1) c *= E; else if (Math.abs(t[1]) === 2) c *= E * E;
      s += c * sind(arg);
    }
    var A1 = 119.75 + 131.849 * T, A2 = 53.09 + 479264.290 * T;
    s += 3958 * sind(A1) + 1962 * sind(Lp - F) + 318 * sind(A2);
    return norm(Lp + s / 1e6);
  }

  function meanNode(T) { return norm(125.04452 - 1934.136261 * T + 0.0020708 * T * T); }
  function obliquity(T) { return 23.439291 - 0.0130042 * T; }

  var BODIES = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'];

  // Zodiac switch. 'tropical' (Western, tied to the seasons) or 'sidereal' (Vedic, tied to the stars).
  var ZODIAC = 'tropical';
  function setZodiac(z) { ZODIAC = z === 'sidereal' ? 'sidereal' : 'tropical'; }
  function getZodiac() { return ZODIAC; }
  function withZodiac(z, fn) { var prev = ZODIAC; ZODIAC = z === 'sidereal' ? 'sidereal' : 'tropical'; try { return fn(); } finally { ZODIAC = prev; } }
  // Lahiri (Chitrapaksha) ayanamsa, India's official standard: how far the star-based zodiac sits behind the
  // season-based one. Fixed to the Calendar Reform Committee value at 21 Mar 1956, then moved on by general precession.
  function ayanamsa(jd) {
    function prec(T) { return 5028.796195 * T + 1.1054348 * T * T; }
    var T0 = (2435553.5 - 2451545.0) / 36525, T = (jd - 2451545.0) / 36525;
    return 23.245524743 + (prec(T) - prec(T0)) / 3600;
  }

  // Tropical ecliptic longitudes (mean equinox of date) for all bodies at a Julian Day (UT).
  function positionsTrop(jd) {
    var T = (jd - 2451545.0) / 36525;
    var pr = precession(T);
    var ea = helio('earth', T);
    var out = { sun: norm(atan2d(-ea.y, -ea.x) + pr), moon: moonLon(T) };
    ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto'].forEach(function (n) {
      var h = helio(n, T);
      out[n] = norm(atan2d(h.y - ea.y, h.x - ea.x) + pr);
    });
    out.node = meanNode(T);
    return out;
  }

  // Positions in whichever zodiac is switched on. Everything in the app reads from here.
  function positions(jd) {
    var out = positionsTrop(jd);
    if (ZODIAC === 'sidereal') { var a = ayanamsa(jd); for (var k in out) out[k] = norm(out[k] - a); }
    return out;
  }

  function angles(jd, lat, lon) {
    var T = (jd - 2451545.0) / 36525;
    var gmst = norm(280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T);
    var ramc = norm(gmst + lon);
    var eps = obliquity(T);
    var mc = norm(atan2d(sind(ramc), cosd(ramc) * cosd(eps)));
    var asc = norm(atan2d(cosd(ramc), -(sind(ramc) * cosd(eps) + tand(lat) * sind(eps))));
    if (ZODIAC === 'sidereal') { var ay = ayanamsa(jd); asc = norm(asc - ay); mc = norm(mc - ay); }
    return { asc: asc, mc: mc, ramc: ramc, eps: eps };
  }

  function raToLon(ra, eps) { return norm(atan2d(sind(ra), cosd(ra) * cosd(eps))); }

  // Returns 12 cusps (index 0 = 1st house). Placidus falls back to null near the poles.
  function placidus(ang, lat) {
    if (Math.abs(lat) >= 66) return null;
    var eps = ang.eps, ramc = ang.ramc;
    function cusp(frac, above) {
      var lon = above ? norm(ang.mc + 30 * frac * 3) : norm(ang.mc + 180 - 30 * frac * 3);
      for (var i = 0; i < 30; i++) {
        var dec = asind(sind(eps) * sind(lon));
        var x = tand(lat) * tand(dec);
        if (Math.abs(x) > 1) return null;
        var ad = asind(x);
        var ra = above ? ramc + frac * (90 + ad) : ramc + 180 - frac * (90 - ad);
        var nl = raToLon(norm(ra), eps);
        if (Math.abs(((nl - lon + 540) % 360) - 180) < 1e-7) { lon = nl; break; }
        lon = nl;
      }
      return lon;
    }
    var c11 = cusp(1 / 3, true), c12 = cusp(2 / 3, true), c2 = cusp(2 / 3, false), c3 = cusp(1 / 3, false);
    if ([c11, c12, c2, c3].some(function (v) { return v === null || isNaN(v); })) return null;
    var c = [];
    c[0] = ang.asc; c[1] = c2; c[2] = c3; c[3] = norm(ang.mc + 180);
    c[4] = norm(c11 + 180); c[5] = norm(c12 + 180); c[6] = norm(ang.asc + 180);
    c[7] = norm(c2 + 180); c[8] = norm(c3 + 180); c[9] = ang.mc; c[10] = c11; c[11] = c12;
    return c;
  }

  function cusps(system, ang, lat) {
    var c = [], i;
    if (ZODIAC === 'sidereal' && system === 'placidus') system = 'whole';   // Vedic charts use Whole Sign
    if (system === 'placidus') {
      var p = placidus(ang, lat);
      if (p) return { cusps: p, system: 'placidus' };
      system = 'equal';
    }
    if (system === 'whole') {
      var start = Math.floor(ang.asc / 30) * 30;
      for (i = 0; i < 12; i++) c.push(norm(start + 30 * i));
      return { cusps: c, system: 'whole' };
    }
    for (i = 0; i < 12; i++) c.push(norm(ang.asc + 30 * i));
    return { cusps: c, system: 'equal' };
  }

  function houseOf(lon, cs) {
    for (var i = 0; i < 12; i++) {
      var a = cs[i], b = cs[(i + 1) % 12];
      var span = norm(b - a), d = norm(lon - a);
      if (d < span) return i + 1;
    }
    return 1;
  }

  // Timezone: convert a wall-clock time in an IANA zone to a UTC timestamp (handles historical DST).
  function tzOffsetMin(ms, tz) {
    var f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    var p = {}; f.formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; });
    var asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
    return Math.round((asUtc - ms) / 60000);
  }
  function zonedToUtc(y, mo, d, h, mi, tz) {
    var wall = Date.UTC(y, mo - 1, d, h, mi);
    var guess = wall;
    for (var i = 0; i < 4; i++) guess = wall - tzOffsetMin(guess, tz) * 60000;
    return { ms: guess, offsetMin: tzOffsetMin(guess, tz) };
  }

  return { norm: norm, jdFromMs: jdFromMs, msFromJd: msFromJd, positions: positions, positionsTrop: positionsTrop, ayanamsa: ayanamsa, setZodiac: setZodiac, getZodiac: getZodiac, withZodiac: withZodiac, angles: angles, cusps: cusps, houseOf: houseOf, zonedToUtc: zonedToUtc, tzOffsetMin: tzOffsetMin, BODIES: BODIES };
})();
// ===== ENGINE END =====
