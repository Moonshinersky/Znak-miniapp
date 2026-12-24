(function (global) {
  'use strict';

  const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  const WEEKDAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
  const SIGN_ORDER = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
  const STARTS = [
    [[1, 20], 'aquarius'], [[2, 19], 'pisces'], [[3, 21], 'aries'], [[4, 20], 'taurus'],
    [[5, 21], 'gemini'], [[6, 21], 'cancer'], [[7, 23], 'leo'], [[8, 23], 'virgo'],
    [[9, 23], 'libra'], [[10, 23], 'scorpio'], [[11, 22], 'sagittarius'], [[12, 22], 'capricorn'],
  ];
  const SYNODIC = 29.530588853;
  const PLANETS = ['sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn'];
  const BODIES = ['sun', 'moon', 'mercury', 'venus', 'mars', 'jupiter', 'saturn'];
  const BODY_RU = { sun: 'Солнце', moon: 'Луна', mercury: 'Меркурий', venus: 'Венера', mars: 'Марс', jupiter: 'Юпитер', saturn: 'Сатурн' };
  const BODY_GLYPH = { sun: '☉', moon: '☽', mercury: '☿', venus: '♀', mars: '♂', jupiter: '♃', saturn: '♄' };
  const ASPECT_ANGLES = [['conjunction', 0], ['sextile', 60], ['square', 90], ['trine', 120], ['opposition', 180]];
  const ORBS = { conjunction: 8.0, opposition: 8.0, trine: 7.0, square: 7.0, sextile: 5.0 };
  const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];

  const MERCURY_RETRO = [
    ['2026-02-26', '2026-03-20'], ['2026-06-29', '2026-07-23'], ['2026-10-24', '2026-11-13'],
    ['2027-02-09', '2027-03-03'], ['2027-06-10', '2027-07-04'], ['2027-10-07', '2027-10-28'],
  ];

  const EL = {
    mercury: [48.3313, 3.24587e-5, 7.0047, 5.00e-8, 29.1241, 1.01444e-5, 0.387098, 0.205635, 5.59e-10, 168.6562, 4.0923344368],
    venus:   [76.6799, 2.46590e-5, 3.3946, 2.75e-8, 54.8910, 1.38374e-5, 0.723330, 0.006773, -1.302e-9, 48.0052, 1.6021302244],
    mars:    [49.5574, 2.11081e-5, 1.8497, -1.78e-8, 286.5016, 2.92961e-5, 1.523688, 0.093405, 2.516e-9, 18.6021, 0.5240207766],
    jupiter: [100.4542, 2.76854e-5, 1.3030, -1.557e-7, 273.8777, 1.64505e-5, 5.20256, 0.048498, 4.469e-9, 19.8950, 0.0830853001],
    saturn:  [113.6634, 2.38980e-5, 2.4886, -1.081e-7, 339.3939, 2.97661e-5, 9.55475, 0.055546, -9.499e-9, 316.9670, 0.0334442282],
  };

  let BANKS = {};
  let CITIES = {};
  let ALIASES = {};

  function init(banks, citiesObj) {
    BANKS = banks || {};
    CITIES = (citiesObj && citiesObj.cities) || {};
    ALIASES = (citiesObj && citiesObj.aliases) || {};
  }

  function cGet(...keys) {
    let cur = BANKS;
    for (const k of keys) {
      if (cur == null || typeof cur !== 'object' || !(k in cur)) return undefined;
      cur = cur[k];
    }
    return cur;
  }

  function cStr(...keys) {
    const v = cGet(...keys);
    return typeof v === 'string' ? v : '';
  }

  function cLst(...keys) {
    const v = cGet(...keys);
    return Array.isArray(v) ? v : [];
  }

  function mod(x, m) {
    return ((x % m) + m) % m;
  }

  function rad(deg) {
    return (mod(deg, 360) * Math.PI) / 180;
  }

  // ---- Dates (Moscow UTC+3) ----
  function todayMsk() {
    const now = new Date();
    const msk = new Date(now.getTime() + 3 * 3600 * 1000);
    return { y: msk.getUTCFullYear(), m: msk.getUTCMonth() + 1, d: msk.getUTCDate() };
  }

  function isoDate(dt) {
    return String(dt.y).padStart(4, '0') + '-' + String(dt.m).padStart(2, '0') + '-' + String(dt.d).padStart(2, '0');
  }

  function toOrdinal(dt) {
    // Python date.toordinal(): 0001-01-01 = 1; 1970-01-01 = 719163
    const ms = Date.UTC(dt.y, dt.m - 1, dt.d);
    return Math.floor(ms / 86400000) + 719163;
  }

  function addDays(dt, delta) {
    const ms = Date.UTC(dt.y, dt.m - 1, dt.d) + delta * 86400000;
    const u = new Date(ms);
    return { y: u.getUTCFullYear(), m: u.getUTCMonth() + 1, d: u.getUTCDate() };
  }

  function weekdayRu(dt) {
    const w = new Date(Date.UTC(dt.y, dt.m - 1, dt.d)).getUTCDay();
    const s = WEEKDAYS[w];
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function dateRu(dt) {
    return dt.d + ' ' + MONTHS[dt.m - 1];
  }

  function parseAnyDate(text) {
    const t = String(text || '').trim();
    if (!t) return null;
    let y, m, d;
    let m1 = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m1) {
      y = +m1[1]; m = +m1[2]; d = +m1[3];
    } else {
      m1 = t.match(/^(\d{1,2})[.\-/ ,]+(\d{1,2})[.\-/ ,]+(\d{4}|\d{2})$/);
      if (!m1) return null;
      d = +m1[1]; m = +m1[2]; y = +m1[3];
      if (y < 100) y += y >= 30 ? 1900 : 2000;
    }
    const test = new Date(Date.UTC(y, m - 1, d));
    if (test.getUTCFullYear() !== y || test.getUTCMonth() + 1 !== m || test.getUTCDate() !== d) return null;
    if (y < 1900 || y > 2100) return null;
    return { y, m, d };
  }

  function signByDate(d, m) {
    if (m < 1 || (m === 1 && d < 20)) return 'capricorn';
    let res = 'aquarius';
    for (const [[sm, sd], key] of STARTS) {
      if (m > sm || (m === sm && d >= sd)) res = key;
    }
    return res;
  }

  // ---- Deterministic PRNG ----
  function makeRng(...parts) {
    const s = parts.join('|');
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    let a = h || 1;
    return function next() {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randInt(rng, lo, hi) {
    return lo + Math.floor(rng() * (hi - lo + 1));
  }

  function cyc(bank, key, ordinal, shift = 0) {
    if (!bank || !bank.length) return '';
    const n = bank.length;
    const order = Array.from({ length: n }, (_, i) => i);
    const rng = makeRng('order', key, n);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = order[i]; order[i] = order[j]; order[j] = tmp;
    }
    return bank[order[mod(ordinal + shift, n)]];
  }

  function luck(sign, dt) {
    return randInt(makeRng('luck', isoDate(dt), sign), 2, 10);
  }

  // ---- Astronomy ----
  function jdOf(dt, hour = 12.0) {
    return toOrdinal(dt) + 1721424.5 + hour / 24.0;
  }

  function jdFromUtcMs(ms) {
    return ms / 86400000 + 2440587.5;
  }

  function moonLon(jd) {
    const T = (jd - 2451545.0) / 36525.0;
    const Lp = 218.3164477 + 481267.88123421 * T;
    const D  = 297.8501921 + 445267.1114034 * T;
    const M  = 357.5291092 + 35999.0502909 * T;
    const Mp = 134.9633964 + 477198.8675055 * T;
    const F  = 93.2720950  + 483202.0175233 * T;
    const lon = Lp
      + 6.288774 * Math.sin(rad(Mp))
      + 1.274027 * Math.sin(rad(2 * D - Mp))
      + 0.658314 * Math.sin(rad(2 * D))
      + 0.213618 * Math.sin(rad(2 * Mp))
      - 0.185116 * Math.sin(rad(M))
      - 0.114332 * Math.sin(rad(2 * F))
      + 0.058793 * Math.sin(rad(2 * D - 2 * Mp))
      + 0.057066 * Math.sin(rad(2 * D - M - Mp))
      + 0.053322 * Math.sin(rad(2 * D + Mp))
      + 0.045758 * Math.sin(rad(2 * D - M));
    return mod(lon, 360.0);
  }

  function sunLon(jd) {
    const T = (jd - 2451545.0) / 36525.0;
    const L0 = 280.46646 + 36000.76983 * T;
    const M = 357.52911 + 35999.05029 * T;
    const C = (1.914602 - 0.004817 * T) * Math.sin(rad(M))
      + 0.019993 * Math.sin(rad(2 * M))
      + 0.000289 * Math.sin(rad(3 * M));
    return mod(L0 + C, 360.0);
  }

  function moonAge(dt) {
    const jd = jdOf(dt);
    return (mod(moonLon(jd) - sunLon(jd), 360.0) / 360.0) * SYNODIC;
  }

  function moonPhase(dt) {
    const a = moonAge(dt);
    const edges = [
      [1.85, 'new'], [5.54, 'waxing_crescent'], [9.23, 'first_quarter'], [12.92, 'waxing_gibbous'],
      [16.61, 'full'], [20.30, 'waning_gibbous'], [23.99, 'last_quarter'], [27.68, 'waning_crescent'],
    ];
    for (const [edge, key] of edges) {
      if (a < edge) return key;
    }
    return 'new';
  }

  function lunarDay(dt) {
    return Math.min(30, Math.floor(moonAge(dt)) + 1);
  }

  function moonSign(dt) {
    return mod(Math.floor(moonLon(jdOf(dt)) / 30), 12);
  }

  function aspectBetween(a, b) {
    const ia = typeof a === 'string' ? SIGN_ORDER.indexOf(a) : a;
    const ib = typeof b === 'string' ? SIGN_ORDER.indexOf(b) : b;
    const diff = mod(ia - ib, 12);
    return { 0: 'conjunction', 2: 'sextile', 10: 'sextile', 3: 'square', 9: 'square', 4: 'trine', 8: 'trine', 6: 'opposition' }[diff] || 'none';
  }

  function kepler(M, e) {
    const Er = rad(M);
    let x = Er + e * Math.sin(Er) * (1.0 + e * Math.cos(Er));
    for (let k = 0; k < 12; k++) {
      const dx = (x - e * Math.sin(x) - Er) / (1.0 - e * Math.cos(x));
      x -= dx;
      if (Math.abs(dx) < 1e-9) break;
    }
    return x;
  }

  function sunGeo(d) {
    const w = 282.9404 + 4.70935e-5 * d;
    const e = 0.016709 - 1.151e-9 * d;
    const M = 356.0470 + 0.9856002585 * d;
    const Ea = kepler(M, e);
    const xv = Math.cos(Ea) - e;
    const yv = Math.sqrt(1 - e * e) * Math.sin(Ea);
    const v = Math.atan2(yv, xv);
    const r = Math.hypot(xv, yv);
    return [mod((v * 180) / Math.PI + w, 360.0), r];
  }

  function planetLon(planet, jd) {
    if (planet === 'sun') return sunLon(jd);
    if (planet === 'moon') return moonLon(jd);
    const d = jd - 2451543.5;
    let [N, dN, i, di, w, dw, a, e, de, M, dM] = EL[planet];
    N += dN * d; i += di * d; w += dw * d; e += de * d; M += dM * d;
    const Ea = kepler(M, e);
    const xv = a * (Math.cos(Ea) - e);
    const yv = a * Math.sqrt(1 - e * e) * Math.sin(Ea);
    const v = Math.atan2(yv, xv);
    const r = Math.hypot(xv, yv);
    const Nr = (N * Math.PI) / 180;
    const ir = (i * Math.PI) / 180;
    const vw = v + (w * Math.PI) / 180;
    let xh = r * (Math.cos(Nr) * Math.cos(vw) - Math.sin(Nr) * Math.sin(vw) * Math.cos(ir));
    let yh = r * (Math.sin(Nr) * Math.cos(vw) + Math.cos(Nr) * Math.sin(vw) * Math.cos(ir));
    if (planet === 'jupiter' || planet === 'saturn') {
      const Mj = 19.8950 + 0.0830853001 * d;
      const Ms = 316.9670 + 0.0334442282 * d;
      const pert = planet === 'jupiter'
        ? (-0.332 * Math.sin(rad(2 * Mj - 5 * Ms - 67.6)) - 0.056 * Math.sin(rad(2 * Mj - 2 * Ms + 21))
          + 0.042 * Math.sin(rad(3 * Mj - 5 * Ms + 21)) - 0.036 * Math.sin(rad(Mj - 2 * Ms))
          + 0.022 * Math.cos(rad(Mj - Ms)) + 0.023 * Math.sin(rad(2 * Mj - 3 * Ms + 52))
          - 0.016 * Math.sin(rad(Mj - 5 * Ms - 69)))
        : (0.812 * Math.sin(rad(2 * Mj - 5 * Ms - 67.6)) - 0.229 * Math.cos(rad(2 * Mj - 4 * Ms - 2))
          + 0.119 * Math.sin(rad(Mj - 2 * Ms - 3)) + 0.046 * Math.sin(rad(2 * Mj - 6 * Ms - 69))
          + 0.014 * Math.sin(rad(Mj - 3 * Ms + 32)));
      const lonh = Math.atan2(yh, xh) + (pert * Math.PI) / 180;
      const rxy = Math.hypot(xh, yh);
      xh = rxy * Math.cos(lonh);
      yh = rxy * Math.sin(lonh);
    }
    const [slon, sr] = sunGeo(d);
    const xg = xh + sr * Math.cos((slon * Math.PI) / 180);
    const yg = yh + sr * Math.sin((slon * Math.PI) / 180);
    const lon = (Math.atan2(yg, xg) * 180) / Math.PI + 3.82394e-5 * d;
    return mod(lon, 360.0);
  }

  function planetSign(planet, dt, hour = 12.0) {
    return mod(Math.floor(planetLon(planet, jdOf(dt, hour)) / 30), 12);
  }

  function planetRetro(planet, dt) {
    if (planet === 'sun') return false;
    const jd = jdOf(dt);
    const d1 = mod(planetLon(planet, jd + 0.5) - planetLon(planet, jd - 0.5) + 540.0, 360.0) - 180.0;
    return d1 < 0;
  }

  function mercuryRetro(dt) {
    const iso = isoDate(dt);
    return MERCURY_RETRO.some(([a, b]) => iso >= a && iso <= b);
  }

  function houseOf(userSign, planetSignIdx) {
    const us = typeof userSign === 'string' ? SIGN_ORDER.indexOf(userSign) : userSign;
    return mod(planetSignIdx - us, 12) + 1;
  }

  function planetAspectsToday(dt, orb = 1.5) {
    const jd = jdOf(dt, 12.0);
    const lon = Object.fromEntries(PLANETS.map(p => [p, planetLon(p, jd)]));
    const out = [];
    for (let i = 0; i < PLANETS.length; i++) {
      for (let j = i + 1; j < PLANETS.length; j++) {
        const a = PLANETS[i], b = PLANETS[j];
        if (a === 'sun' && (b === 'mercury' || b === 'venus')) continue;
        let diff = mod(Math.abs(lon[a] - lon[b]), 360.0);
        diff = Math.min(diff, 360.0 - diff);
        for (const [name, ang] of ASPECT_ANGLES) {
          const o = Math.abs(diff - ang);
          if (o <= orb) out.push([a, b, name, Math.round(o * 10) / 10]);
        }
      }
    }
    out.sort((x, y) => x[3] - y[3]);
    return out;
  }

  // ---- Numerology ----
  function reduceNum(n, master = true) {
    let x = Math.abs(Math.trunc(n));
    while (x > 9 && !(master && (x === 11 || x === 22 || x === 33))) {
      let s = 0;
      for (const ch of String(x)) s += Number(ch);
      x = s;
    }
    return x;
  }

  function lifePath(dt) {
    return reduceNum(reduceNum(dt.d) + reduceNum(dt.m) + reduceNum(dt.y), true);
  }

  function personalDay(birth, today) {
    const py = reduceNum(reduceNum(birth.d, false) + reduceNum(birth.m, false) + reduceNum(today.y, false), false);
    const pm = reduceNum(py + today.m, false);
    return reduceNum(pm + today.d, false);
  }

  function dayNumber(today) {
    let ys = 0;
    for (const ch of String(today.y)) ys += Number(ch);
    return reduceNum(today.d + today.m + ys, false);
  }

  // ---- Natal helpers ----
  function normCity(s) {
    return String(s || '').trim().toLowerCase().replace(/ё/g, 'е').replace(/^(г\.?|город)\s+/, '');
  }

  function titleCity(k) {
    return k.split('-').map(p => p.charAt(0).toUpperCase() + p.slice(1)).join('-');
  }

  function searchCities(q) {
    const nq = normCity(q);
    const all = Object.keys(CITIES).sort();
    let matches;
    if (nq) {
      matches = all.filter(c => c.startsWith(nq));
      if (matches.length < 8) {
        for (const c of all) {
          if (c.includes(nq) && !matches.includes(c)) matches.push(c);
        }
      }
    } else {
      matches = ['москва', 'санкт-петербург', 'новосибирск', 'екатеринбург', 'казань', 'нижний новгород', 'самара', 'краснодар'].filter(c => c in CITIES);
    }
    return matches.slice(0, 12).map(titleCity);
  }

  function findCity(text) {
    let t = normCity(text);
    let manual = null;
    const m = t.match(/\s*(?:utc|gmt)?\s*([+-]\s?\d{1,2})$/);
    if (m) {
      manual = parseInt(m[1].replace(/\s+/g, ''), 10);
      t = t.slice(0, m.index).replace(/[ ,]+$/, '');
    }
    if (t in ALIASES) t = ALIASES[t];
    let key = null;
    if (t in CITIES) {
      key = t;
    } else if (t.length >= 3) {
      const cands = Object.keys(CITIES).filter(k => k.startsWith(t));
      if (cands.length === 1) key = cands[0];
    }
    if (!key) return null;
    const [lat, lon, tz, ru] = CITIES[key];
    return { label: titleCity(key), lat, lon, tz: manual !== null ? manual : tz, ru };
  }

  function lastSunday(y, m) {
    const lastDay = (m === 3 || m === 5 || m === 7 || m === 8 || m === 10 || m === 12) ? 31 : 30;
    let d = { y, m, d: lastDay };
    while (new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay() !== 0) {
      d = addDays(d, -1);
    }
    return isoDate(d);
  }

  function tzAdjust(dt, tz, ru) {
    if (!ru) return tz;
    const iso = isoDate(dt);
    if (dt.y >= 1981 && dt.y <= 2010) {
      const endM = dt.y <= 1995 ? 9 : 10;
      if (iso >= lastSunday(dt.y, 3) && iso < lastSunday(dt.y, endM)) return tz + 1;
    } else if (iso >= '2011-03-27' && iso < '2014-10-26') {
      return tz + 1;
    }
    return tz;
  }

  function angles(jd, lat, lon) {
    const T = (jd - 2451545.0) / 36525.0;
    const eps = ((23.439291 - 0.0130042 * T) * Math.PI) / 180;
    const gmst = mod(280.46061837 + 360.98564736629 * (jd - 2451545.0), 360.0);
    const ramc = (mod(gmst + lon, 360.0) * Math.PI) / 180;
    const mc = mod((Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(eps)) * 180) / Math.PI, 360.0);
    const phi = (lat * Math.PI) / 180;
    const asc = mod((Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps))) * 180) / Math.PI, 360.0);
    return [asc, mc];
  }

  function degStr(lon) {
    const d = mod(lon, 30.0);
    const deg = Math.floor(d);
    const min = Math.floor((d - deg) * 60);
    return deg + '°' + String(min).padStart(2, '0') + '′';
  }

  // ---- High-level Payload Builders (exact match to server.py JSON) ----
  function signObj(key) {
    return cGet('signs', key) || {};
  }

  function dl(bank, name, key, o) {
    const idx = SIGN_ORDER.indexOf(key);
    return cyc(cLst(bank, name), bank + '|' + name, o, idx >= 0 ? idx : 0);
  }

  function transitFor(key, dt) {
    const o = toOrdinal(dt);
    const order = ['sun', 'mercury', 'venus', 'mars', 'sun', 'jupiter', 'venus', 'saturn', 'mercury', 'mars'];
    const p = order[(o + SIGN_ORDER.indexOf(key) * 3) % order.length];
    const si = planetSign(p, dt);
    const retro = p === 'mercury' ? mercuryRetro(dt) : planetRetro(p, dt);
    const h = houseOf(key, si);
    const area = cStr('transits', 'houses', String(h));
    const tail = cyc(cLst('transits', 'house_tail', p), 'ht|' + p + '|' + key, o);
    const prep = signObj(SIGN_ORDER[si]).prep || '';
    const pn = cStr('transits', 'names', p) || BODY_RU[p];
    const rw = cStr('transits', 'retro_word', p);
    const title = pn + ' в ' + prep + (retro && rw ? ', ' + rw : '');
    let text = BODY_GLYPH[p] + ' ' + title + ': в вашем ' + h + '-м доме, а это ' + area + '. ' + tail;
    if (retro && ['venus', 'mars', 'jupiter', 'saturn'].includes(p)) {
      text += ' ' + cStr('transits', 'retro_tail', p);
    }
    return text.trim();
  }

  function buildToday(signKey, dateStr, birthStr) {
    if (!SIGN_ORDER.includes(signKey)) signKey = 'aries';
    const day = parseAnyDate(dateStr) || todayMsk();
    const birth = parseAnyDate(birthStr);
    const s = signObj(signKey);
    const o = toOrdinal(day);
    const elKey = s.element || '';
    const elRu = cStr('elements', 'names', elKey) || elKey;

    const lk = luck(signKey, day);
    const lTier = lk >= 8 ? 'high' : lk >= 5 ? 'mid' : 'low';
    const ph = moonPhase(day);
    const mKey = SIGN_ORDER[moonSign(day)];
    const ms = signObj(mKey);
    const asp = aspectBetween(signKey, mKey);
    const mercRetro = mercuryRetro(day);

    const dn = birth ? personalDay(birth, day) : dayNumber(day);

    const skyParts = PLANETS.map(p => {
      const si = planetSign(p, day);
      const retro = p === 'mercury' ? mercRetro : planetRetro(p, day);
      return BODY_GLYPH[p] + ' ' + (signObj(SIGN_ORDER[si]).ru || '') + (retro ? '℞' : '');
    });

    const skyNews = [];
    const prev = addDays(day, -1);
    for (const p of PLANETS) {
      const sNow = planetSign(p, day), sPrev = planetSign(p, prev);
      const pn = cStr('transits', 'names', p) || BODY_RU[p];
      if (sNow !== sPrev) {
        if (p === 'sun') {
          skyNews.push('☀️ ' + cStr('transits', 'sun_season', SIGN_ORDER[sNow]));
        } else {
          const sk = SIGN_ORDER[sNow];
          skyNews.push(BODY_GLYPH[p] + ' ' + pn + ' в ' + (signObj(sk).prep || '') + ': ' + cStr('transits', 'theme', p) + ' теперь ' + cStr('transits', 'manner', sk) + '.');
        }
      }
      if (p !== 'sun' && p !== 'mercury') {
        const rNow = planetRetro(p, day), rPrev = planetRetro(p, prev);
        if (rNow && !rPrev) {
          const rt = cStr('transits', 'retro_tail', p).split(': ').pop();
          skyNews.push(BODY_GLYPH[p] + ' ' + pn + ' разворачивается и идёт назад. ' + rt);
        } else if (rPrev && !rNow) {
          skyNews.push(BODY_GLYPH[p] + ' ' + pn + ' снова идёт вперёд: пауза закончилась, можно ускоряться.');
        }
      }
    }
    for (const [a, b, aname] of planetAspectsToday(day, 1.5).slice(0, 2)) {
      const ta = cStr('transits', 'theme_short', a) || a;
      const tb = cStr('transits', 'theme_short', b) || b;
      const tpl = cStr('transits', 'aspect_pairs', aname).replace('{a}', '«' + ta + '»').replace('{b}', '«' + tb + '»');
      const pna = cStr('transits', 'names', a) || BODY_RU[a];
      const pnb = cStr('transits', 'names', b) || BODY_RU[b];
      skyNews.push('🔭 ' + BODY_GLYPH[a] + BODY_GLYPH[b] + ' ' + pna + ' — ' + pnb + '. ' + tpl);
    }

    const ranking = SIGN_ORDER.map(k => {
      const sk = signObj(k);
      return { key: k, ru: sk.ru || k, glyph: sk.glyph || '', luck: luck(k, day) };
    }).sort((a, b) => (b.luck - a.luck) || (SIGN_ORDER.indexOf(a.key) - SIGN_ORDER.indexOf(b.key)));
    const best = ranking.length ? ranking[0].luck : 10;
    ranking.forEach((it, idx) => { it.rank = idx + 1; it.is_best = it.luck === best && idx < 2; });

    return {
      date: isoDate(day),
      date_ru: dateRu(day),
      weekday_ru: weekdayRu(day),
      sign: {
        key: signKey, ru: s.ru || signKey, prep: s.prep || '', glyph: s.glyph || '',
        element: elKey, element_ru: elRu, ruler: s.ruler || '', modality: s.modality || '',
        cls: s.cls || '', sub: s.sub || '',
      },
      headline: cyc(s.lines || [], 'sig|' + signKey, o),
      luck: lk,
      luck_note: cyc(cLst('daily', 'luck_notes', lTier), 'ln|' + signKey, o),
      moon: {
        phase_key: ph,
        phase_name: cStr('moon', ph, 'name') || ph,
        lunar_day: lunarDay(day),
        sign_key: mKey,
        sign_ru: ms.ru || mKey,
        sign_prep: ms.prep || '',
        sign_glyph: ms.glyph || '',
        aspect_key: asp,
        aspect_name: cStr('astro', 'aspect_names', asp) || asp,
        aspect_line: cyc(cLst('astro', 'aspects', asp), 'asp|' + asp, o, SIGN_ORDER.indexOf(signKey)),
        quip: cyc(cLst('moon', ph, 'quips'), 'mq|' + ph, o),
      },
      mercury_retro: mercRetro,
      mercury_note: mercRetro ? cyc(cLst('astro', 'mercury'), 'merc', o) : '',
      day_number: dn,
      day_number_personal: Boolean(birth),
      day_number_text: cStr('numbers', 'day', String(dn)),
      blocks: {
        quest: dl('daily', 'quest', signKey, o),
        buff: dl('daily', 'buff', signKey, o),
        love: dl('daily', 'love', signKey, o),
        money: dl('daily', 'money', signKey, o),
        taboo: dl('daily', 'taboo', signKey, o),
      },
      transit: transitFor(signKey, day),
      sky_line: '🪐 Небо: ' + skyParts.join(' · '),
      sky_news: skyNews.slice(0, 3),
      ranking,
    };
  }

  function cardObj(c, rev) {
    const n = Number(c.n || 0);
    return {
      n,
      roman: ROMAN[n] || String(n),
      name: c.name || '',
      reversed: Boolean(rev),
      position_ru: rev ? 'перевёрнутая' : 'прямая',
      meaning: rev ? c.rev : c.up,
      about: c.about || '',
      yn: c.yn || 'maybe',
    };
  }

  function buildTarot(mode, seedStr, question) {
    const cards = cLst('tarot', 'cards');
    if (!cards.length) throw new Error('Колода временно недоступна');
    const day = todayMsk();
    const o = toOrdinal(day);
    const seed = String(seedStr || 'guest');
    mode = (mode || 'one').toLowerCase();

    if (mode === 'one') {
      const idx = cyc(cards.map((_, i) => i), 'tarot|' + seed, o, 0);
      const rev = makeRng('rev', isoDate(day), seed, 0)() < 0.35;
      return {
        mode: 'one',
        date: isoDate(day),
        date_ru: dateRu(day),
        card: cardObj(cards[idx], rev),
        tip: cyc(cLst('daily', 'tip'), 'ctip|' + seed, o),
      };
    }

    if (mode === 'three') {
      const r = makeRng('three', isoDate(day), seed);
      const pool = cards.map((_, i) => i);
      const picks = [];
      for (let k = 0; k < 3 && pool.length; k++) {
        const j = Math.floor(r() * pool.length);
        picks.push(pool.splice(j, 1)[0]);
      }
      const labels = [['Прошлое', 'past'], ['Настоящее', 'present'], ['Будущее', 'future']];
      return {
        mode: 'three',
        date: isoDate(day),
        date_ru: dateRu(day),
        cards: labels.map(([label, pk], idx) => {
          const rev = r() < 0.35;
          const item = cardObj(cards[picks[idx]], rev);
          item.position = pk;
          item.label = label;
          item.frame = cyc(cLst('tarot', 'positions', pk), 'pos|' + pk + '|' + seed, o);
          return item;
        }),
      };
    }

    const qNorm = String(question || '').trim().toLowerCase();
    const ynSeed = qNorm ? seed + '|' + qNorm : seed;
    const idx = cyc(cards.map((_, i) => i), 'tarot|' + ynSeed, o, 101);
    const rev = makeRng('rev', isoDate(day), ynSeed, 101)() < 0.35;
    const c = cards[idx];
    let yn = c.yn || 'maybe';
    if (rev) yn = { yes: 'no', no: 'yes' }[yn] || 'maybe';
    const vMap = { yes: 'ДА', no: 'НЕТ', maybe: 'ПОКА НЕ ОПРЕДЕЛЕНО' };
    return {
      mode: 'yn',
      date: isoDate(day),
      date_ru: dateRu(day),
      question: String(question || '').trim(),
      card: cardObj(c, rev),
      verdict_key: yn,
      verdict: vMap[yn] || 'ПОКА НЕ ОПРЕДЕЛЕНО',
      verdict_line: cyc(cLst('tarot', 'yn_verdict', yn), 'yn|' + ynSeed, o),
    };
  }

  function buildNatal(input) {
    const birth = parseAnyDate(input.birth);
    if (!birth) throw new Error('Укажите корректную дату рождения (например, 1995-07-25).');

    let timeS = String(input.time || '').trim();
    let known = false, hh = 12, mm = 0;
    if (timeS && !['не знаю', 'unknown', '-', 'нет'].includes(timeS.toLowerCase())) {
      const tm = timeS.match(/^(\d{1,2})[:.](\d{2})$/);
      if (!tm || +tm[1] > 23 || +tm[2] > 59) {
        throw new Error('Некорректное время рождения. Используйте формат ЧЧ:ММ (например, 14:30).');
      }
      hh = +tm[1]; mm = +tm[2];
      timeS = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
      known = true;
    } else {
      timeS = '';
    }

    const cityRaw = String(input.city || '').trim() || 'Москва';
    let found = null;
    if (Number.isFinite(Number(input.lat)) && Number.isFinite(Number(input.lon)) && input.lat !== '' && input.lon !== '' && input.lat != null && input.lon != null) {
      const latN = Number(input.lat);
      const lonN = Number(input.lon);
      const tzN = (input.tz != null && input.tz !== '' && Number.isFinite(Number(input.tz))) ? Number(input.tz) : Math.round(lonN / 15);
      found = { label: cityRaw, lat: Math.round(latN * 10000) / 10000, lon: Math.round(lonN * 10000) / 10000, tz: tzN, ru: input.ru ? 1 : 0 };
    } else {
      found = findCity(cityRaw);
    }
    if (!found) {
      throw new Error('Город «' + cityRaw + '» не найден в локальной базе. Выберите вариант из выпадающего списка или нажмите «Найти онлайн».');
    }

    const tzEff = tzAdjust(birth, found.tz, found.ru);
    const localMs = Date.UTC(birth.y, birth.m - 1, birth.d, hh, mm);
    const utMs = localMs - tzEff * 3600 * 1000;
    const jd = jdFromUtcMs(utMs);

    const bodyLons = {};
    const retro = {};
    for (const b of BODIES) {
      bodyLons[b] = planetLon(b, jd);
      if (b !== 'sun' && b !== 'moon') {
        const d1 = mod(planetLon(b, jd + 0.5) - planetLon(b, jd - 0.5) + 540.0, 360.0) - 180.0;
        retro[b] = d1 < 0;
      } else {
        retro[b] = false;
      }
    }

    let asc = null, mc = null, houses = {};
    if (known) {
      [asc, mc] = angles(jd, found.lat, found.lon);
      const aSign = mod(Math.floor(asc / 30), 12);
      for (const b of BODIES) {
        houses[b] = mod(mod(Math.floor(bodyLons[b] / 30), 12) - aSign, 12) + 1;
      }
    }

    const bodies = BODIES.map(b => {
      const si = mod(Math.floor(bodyLons[b] / 30), 12);
      const skey = SIGN_ORDER[si];
      const s = signObj(skey);
      const house = known ? houses[b] : null;
      let text = '';
      if (['sun', 'moon', 'mercury', 'venus', 'mars'].includes(b)) {
        text = cStr('natal', b, skey);
      } else {
        const manner = cStr('transits', 'manner', skey);
        const theme = cStr('transits', 'theme', b);
        const extra = (known && house) ? ' Сфера: ' + cStr('transits', 'houses', String(house)) + '.' : '';
        text = (theme.charAt(0).toUpperCase() + theme.slice(1) + ' ' + manner + '.' + extra).trim();
      }
      const houseText = (known && house && (b === 'sun' || b === 'moon')) ? cStr('natal', 'house_' + b, String(house)) : '';
      return {
        id: b, ru: BODY_RU[b], glyph: BODY_GLYPH[b],
        lon: Math.round(bodyLons[b] * 100) / 100,
        sign_idx: si, sign_key: skey, sign_ru: s.ru || skey, sign_prep: s.prep || '', sign_glyph: s.glyph || '',
        deg_str: degStr(bodyLons[b]), retro: retro[b], house, text, house_text: houseText,
      };
    });

    let ascObj = null, mcObj = null;
    if (known) {
      const asi = mod(Math.floor(asc / 30), 12);
      const akey = SIGN_ORDER[asi];
      const asgn = signObj(akey);
      ascObj = {
        lon: Math.round(asc * 100) / 100, sign_idx: asi, sign_key: akey,
        sign_ru: asgn.ru || akey, sign_prep: asgn.prep || '', sign_glyph: asgn.glyph || '',
        deg_str: degStr(asc), text: cStr('natal', 'asc', akey),
      };
      const msi = mod(Math.floor(mc / 30), 12);
      const mkey = SIGN_ORDER[msi];
      const msgn = signObj(mkey);
      mcObj = {
        lon: Math.round(mc * 100) / 100, sign_idx: msi, sign_key: mkey,
        sign_ru: msgn.ru || mkey, sign_glyph: msgn.glyph || '', deg_str: degStr(mc),
      };
    }

    const aspects = [];
    for (let i = 0; i < BODIES.length; i++) {
      for (let j = i + 1; j < BODIES.length; j++) {
        const a = BODIES[i], b = BODIES[j];
        let diff = mod(Math.abs(bodyLons[a] - bodyLons[b]), 360.0);
        diff = Math.min(diff, 360.0 - diff);
        for (const [name, ang] of ASPECT_ANGLES) {
          const o = Math.abs(diff - ang);
          if (o <= ORBS[name]) {
            const ta = cStr('natal', 'pair_theme', a);
            const tb = cStr('natal', 'pair_theme', b);
            const tpl = cStr('natal', 'aspect_natal', name);
            aspects.push({
              a, a_ru: BODY_RU[a], a_glyph: BODY_GLYPH[a],
              b, b_ru: BODY_RU[b], b_glyph: BODY_GLYPH[b],
              type: name, type_ru: cStr('astro', 'aspect_names', name) || name,
              orb: Math.round(o * 10) / 10,
              text: ('«' + ta + '» и «' + tb + '» ' + tpl).trim(),
            });
          }
        }
      }
    }
    aspects.sort((x, y) => x.orb - y.orb);

    const elCounts = { fire: 0, earth: 0, air: 0, water: 0 };
    const elOrder = ['fire', 'earth', 'air', 'water'];
    for (const b of bodies) elCounts[elOrder[b.sign_idx % 4]] += 1;
    if (known) elCounts[elOrder[ascObj.sign_idx % 4]] += 1;
    const elNames = Object.fromEntries(elOrder.map(k => [k, cStr('elements', 'names', k) || k]));
    const top = elOrder.reduce((a, b) => (elCounts[b] > elCounts[a] ? b : a), 'fire');
    const low = elOrder.reduce((a, b) => (elCounts[b] < elCounts[a] ? b : a), 'fire');

    return {
      input: {
        birth: isoDate(birth), birth_ru: dateRu(birth) + ' ' + birth.y,
        time: timeS, known_time: known, city: found.label,
        lat: found.lat, lon: found.lon, tz_eff: tzEff,
      },
      intro: cStr('natal', known ? 'intro_known' : 'intro_unknown'),
      warn_tz: known ? cStr('natal', 'warn_tz') : '',
      disclaimer: cStr('natal', 'disclaimer'),
      asc: ascObj,
      mc: mcObj,
      bodies,
      aspects: aspects.slice(0, 8),
      elements: {
        counts: elCounts,
        names: elNames,
        dominant: { key: top, ru: elNames[top], text: cStr('natal', 'element_dom', top) },
        lacking: elCounts[low] <= 1 ? { key: low, ru: elNames[low], text: cStr('natal', 'element_lack', low) } : null,
      },
    };
  }

  function buildCompat(input) {
    const b1 = parseAnyDate(input.birth1);
    const b2 = parseAnyDate(input.birth2);
    if (b1 && b2) {
      const sunI = x => SIGN_ORDER.indexOf(signByDate(x.d, x.m));
      const moonI = x => moonSign(x);
      const venI = x => planetSign('venus', x);
      const marI = x => planetSign('mars', x);
      const wSun = { trine: 25, sextile: 22, conjunction: 20, opposition: 15, none: 12, square: 10 };
      const wVm  = { trine: 20, conjunction: 18, sextile: 17, opposition: 12, square: 9, none: 7 };

      const s1 = sunI(b1), s2 = sunI(b2), m1 = moonI(b1), m2 = moonI(b2);
      const v1 = venI(b1), ma2 = marI(b2), ma1 = marI(b1), v2 = venI(b2);
      const aSS = aspectBetween(s1, s2), aMM = aspectBetween(m1, m2);
      const aVM1 = aspectBetween(v1, ma2), aVM2 = aspectBetween(v2, ma1);
      const lp1 = lifePath(b1), lp2 = lifePath(b2);
      const grp = n => ({ 1: 0, 4: 0, 7: 0, 2: 1, 5: 1, 8: 1, 3: 2, 6: 2, 9: 2 }[n < 10 ? n : reduceNum(n, false)] ?? 3);
      const sameLp = grp(lp1) === grp(lp2);
      const score = wSun[aSS] + wSun[aMM] + wVm[aVM1] + wVm[aVM2] + (sameLp ? 10 : 6);

      let verdict = '';
      for (const [lo, hi, txt] of cLst('compat', 'verdicts')) {
        if (score >= lo && score < hi) verdict = txt;
      }
      const sInfo = idx => {
        const k = SIGN_ORDER[idx];
        const o = signObj(k);
        return { key: k, ru: o.ru || k, glyph: o.glyph || '' };
      };
      const an = a => cStr('astro', 'aspect_names', a) || a;

      return {
        mode: 'dates',
        score,
        verdict,
        person1: { birth: isoDate(b1), birth_ru: dateRu(b1) + ' ' + b1.y, sun: sInfo(s1), moon: sInfo(m1), venus: sInfo(v1), mars: sInfo(ma1), life_path: lp1 },
        person2: { birth: isoDate(b2), birth_ru: dateRu(b2) + ' ' + b2.y, sun: sInfo(s2), moon: sInfo(m2), venus: sInfo(v2), mars: sInfo(ma2), life_path: lp2 },
        factors: [
          { id: 'sun', icon: '☉', title: 'Солнце · Характер и цели', pair: sInfo(s1).ru + ' и ' + sInfo(s2).ru, aspect: an(aSS), score: wSun[aSS], max_score: 25, text: cStr('compat', 'sun_sun', aSS) },
          { id: 'moon', icon: '☽', title: 'Луна · Эмоции и быт', pair: sInfo(m1).ru + ' и ' + sInfo(m2).ru, aspect: an(aMM), score: wSun[aMM], max_score: 25, text: cStr('compat', 'moon_moon', aMM) },
          { id: 'vm1', icon: '♀♂', title: 'Ваша Венера и их Марс', pair: sInfo(v1).ru + ' и ' + sInfo(ma2).ru, aspect: an(aVM1), score: wVm[aVM1], max_score: 20, text: cStr('compat', 'venus_mars', aVM1) },
          { id: 'vm2', icon: '♂♀', title: 'Ваш Марс и их Венера', pair: sInfo(ma1).ru + ' и ' + sInfo(v2).ru, aspect: an(aVM2), score: wVm[aVM2], max_score: 20, text: cStr('compat', 'venus_mars', aVM2) },
          { id: 'numbers', icon: '🔢', title: 'Числа жизненного пути', pair: lp1 + ' и ' + lp2, aspect: sameLp ? 'родственные' : 'дополняющие', score: sameLp ? 10 : 6, max_score: 10, text: cStr('compat', 'numbers', sameLp ? 'same' : 'diff') },
        ],
        disclaimer: 'Луна определена по полудню, на границе знаков возможна погрешность. ' + cStr('compat', 'disclaimer'),
      };
    }

    const sign1 = String(input.sign1 || '').trim().toLowerCase();
    const sign2 = String(input.sign2 || '').trim().toLowerCase();
    if (SIGN_ORDER.includes(sign1) && SIGN_ORDER.includes(sign2)) {
      const sa = signObj(sign1), sb = signObj(sign2);
      const ek = [sa.element, sb.element].sort().join('-');
      const mk = [sa.modality, sb.modality].sort().join('-');
      const pair = [sign1, sign2].sort().join('-');
      const pct = randInt(makeRng('cmp', pair), 31, 97);
      const tier = pct >= 75 ? 'high' : pct >= 50 ? 'mid' : 'low';
      return {
        mode: 'signs',
        score: pct,
        verdict: cyc(cLst('elements', 'verdicts', tier), 'cv|' + pair, 0),
        sign1: { key: sign1, ru: sa.ru || sign1, glyph: sa.glyph || '' },
        sign2: { key: sign2, ru: sb.ru || sign2, glyph: sb.glyph || '' },
        factors: [
          { id: 'chemistry', icon: '🧪', title: 'Химия стихий', text: cStr('elements', 'pairs', ek) },
          { id: 'dynamics', icon: '⚙️', title: 'Динамика модальностей', text: cStr('elements', 'modality_pairs', mk) },
          { id: 'bug', icon: '🐞', title: 'Главный баг пары', text: cyc(cLst('elements', 'bugs'), 'cb|' + pair, 0) },
          { id: 'advice', icon: '🛠', title: 'Патч и совет', text: cyc(cLst('elements', 'advice'), 'ca|' + pair, 0) },
        ],
        disclaimer: 'Результат постоянный: звёздная химия знаков не меняется от повторного нажатия.',
      };
    }

    throw new Error('Передайте две даты рождения или два знака зодиака.');
  }


  // ---- Rich Detail Sheet Generators (for interactive clickable tiles) ----
  const PHASE_DETAILS = {
    new: {
      meaning: 'Точка обнуления лунного цикла: энергии ещё немного, зато хорошо слышны истинные желания и новые идеи.',
      support: 'Фиксируйте планы на месяц, формулируйте намерения и начинайте с малого, без перегрузки.',
      avoid: 'Не форсируйте события и не требуйте мгновенного результата в первые сутки цикла.',
    },
    waxing_crescent: {
      meaning: 'Энергия постепенно прибывает: первые шаги даются легче, а задумки начинают обретать форму.',
      support: 'Делайте конкретные стартовые действия, собирайте информацию и тестируйте гипотезы.',
      avoid: 'Не распыляйтесь на десять задач сразу — выберите 1–2 приоритета.',
    },
    first_quarter: {
      meaning: 'Фаза проверки на прочность: обстоятельства подталкивают к решению и активному действию.',
      support: 'Проявляйте инициативу, устраняйте мелкие препятствия и закрепляйте договорённости.',
      avoid: 'Не отступайте при первом сопротивлении и не вступайте в споры ради самого спора.',
    },
    waxing_gibbous: {
      meaning: 'Пик подготовки перед кульминацией: время доводить начатое до качества и уточнять детали.',
      support: 'Шлифуйте рабочие проекты, корректируйте планы и используйте высокий запас сил.',
      avoid: 'Не бросайте дела на 90% готовности и не перегружайте нервную систему перфекционизмом.',
    },
    full: {
      meaning: 'Кульминация лунного месяца: эмоции, интуиция и результаты прошлых шагов максимально проявлены.',
      support: 'Подводите промежуточные итоги, замечайте скрытые детали и направляйте энергию в творчество.',
      avoid: 'Не принимайте импульсивных решений на пике эмоций и берегите сон.',
    },
    waning_gibbous: {
      meaning: 'Время осмысления и обмена опытом: напряжение спадает, приходит ясность, что реально работает.',
      support: 'Делитесь знаниями, закрывайте хвосты, благодарите и систематизируйте результаты.',
      avoid: 'Не начинайте тяжёлые долгосрочные авантюры на спаде энергии.',
    },
    last_quarter: {
      meaning: 'Фаза пересмотра и освобождения: легко отпустить лишние обязательства и устаревшие сценарии.',
      support: 'Наводите порядок в делах, бюджете и пространстве, завершайте старые задачи.',
      avoid: 'Не цепляйтесь за то, что уже отработало свой ресурс.',
    },
    waning_crescent: {
      meaning: 'Тихий финал лунного месяца: организм и психика просят восстановления перед новым циклом.',
      support: 'Отдыхайте, анализируйте опыт месяца, снижайте темп и берегите силы.',
      avoid: 'Не перерабатывайте и не ввязывайтесь в чужие конфликты.',
    },
  };

  const ELEMENT_DETAILS = {
    fire: {
      ru: 'Огонь',
      meaning: 'Импульс, смелость, лидерство и способность зажигать идеи. Даёт драйв, скорость и прямоту.',
      support: 'Действуйте решительно, берите инициативу и переводите вдохновение в конкретный шаг.',
      avoid: 'Не сгорайте на старте и делайте паузу перед резкими словами.',
    },
    earth: {
      ru: 'Земля',
      meaning: 'Практичность, устойчивость, терпение и умение доводить дело до осязаемого результата.',
      support: 'Опирайтесь на факты, структуру, график и пошаговый план.',
      avoid: 'Не застревайте в упрямстве и оставляйте место для гибкости.',
    },
    air: {
      ru: 'Воздух',
      meaning: 'Интеллект, общение, гибкость и быстрые связи между идеями и людьми.',
      support: 'Обсуждайте, договаривайтесь, ищите нестандартные решения и новые контакты.',
      avoid: 'Не тоните в бесконечных размышлениях без перехода к делу.',
    },
    water: {
      ru: 'Вода',
      meaning: 'Глубина, интуиция, эмпатия и тонкое чувствование скрытых процессов.',
      support: 'Доверяйте внутреннему отклику, берегите эмоциональные границы и действуйте мягко.',
      avoid: 'Не растворяйтесь в чужих переживаниях и не принимайте всё слишком близко к сердцу.',
    },
  };

  const ASPECT_DETAILS = {
    conjunction: {
      meaning: 'Соединение усиливает и сплавляет энергии воедино — тема дня звучит ярко и концентрированно.',
      support: 'Направляйте сфокусированную энергию в одно главное дело.',
      avoid: 'Не теряйте объективность из-за чрезмерной вовлечённости.',
    },
    sextile: {
      meaning: 'Секстиль открывает мягкое окно возможностей: обстоятельства помогают, если вы делаете шаг навстречу.',
      support: 'Ловите удачные совпадения, пишите нужным людям и проявляйте лёгкую инициативу.',
      avoid: 'Не ждите, что всё сложится совсем без вашего участия.',
    },
    trine: {
      meaning: 'Трин создаёт естественный поток и гармонию — многое складывается плавно и без лишнего трения.',
      support: 'Используйте лёгкость момента для важных переговоров, творчества и укрепления связей.',
      avoid: 'Не расслабляйтесь настолько, чтобы упустить удачный шанс.',
    },
    square: {
      meaning: 'Квадрат даёт рабочее напряжение и вызов: через преодоление приходит заметный рост.',
      support: 'Действуйте структурно, снижайте градус споров и переводите напряжение в конкретный результат.',
      avoid: 'Не ломайте стены лбом и не реагируйте на провокации.',
    },
    opposition: {
      meaning: 'Оппозиция подсвечивает баланс между «я» и «другие» — важно увидеть картину с двух сторон.',
      support: 'Ищите компромисс, слушайте обратную связь и удерживайте внутреннее равновесие.',
      avoid: 'Не уходите в крайности и принцип «всё или ничего».',
    },
    none: {
      meaning: 'Нейтральный фон без жёстких зацепок: вы сами задаёте ритм и настроение этого дня.',
      support: 'Следуйте собственному плану без оглядки на внешнюю суету.',
      avoid: 'Не ищите скрытых подвохов там, где всё спокойно.',
    },
  };

  const PLANET_ARCHETYPES = {
    sun: 'Солнце отвечает за ваше ядро личности, жизненную силу, самовыражение и главную точку опоры.',
    moon: 'Луна отражает эмоциональный мир, привычки, интуицию и то, что даёт чувство безопасности.',
    mercury: 'Меркурий управляет мышлением, речью, обучением, переговорами и обработкой информации.',
    venus: 'Венера показывает язык любви, эстетический вкус, притяжение и отношение к ресурсам.',
    mars: 'Марс отвечает за энергию действия, смелость, мотивацию, границы и способ преодолевать преграды.',
    jupiter: 'Юпитер символизирует рост, масштаб, удачу, мировоззрение и зоны естественного расширения.',
    saturn: 'Сатурн задаёт структуру, зрелость, дисциплину, ответственность и долгие прочные результаты.',
  };

  const SPHERE_META = {
    quest: { icon: '⚔️', title: 'Задача дня', sub: 'Главный фокус и практический вектор', cta: { label: 'Вытянуть карту Таро', tab: 'tarot' } },
    buff:  { icon: '✨', title: 'Фон и энергия дня', sub: 'Настроение, ритм и скрытый ресурс', cta: { label: 'Открыть натальную карту', tab: 'natal' } },
    love:  { icon: '💬', title: 'Любовь и общение', sub: 'Отношения, контакты и эмоциональный тон', cta: { label: 'Проверить совместимость', tab: 'compat' } },
    money: { icon: '💰', title: 'Финансы и дела', sub: 'Ресурсы, решения и материальный контур', cta: { label: 'Спросить Таро «Да / Нет»', tab: 'tarot' } },
    taboo: { icon: '🚫', title: 'Запрет дня', sub: 'Зона риска, которую лучше обойти стороной', cta: null },
  };


  // ==================== СФЕРЫ ДНЯ: УНИКАЛЬНЫЕ ПОДРОБНЫЕ РАЗБОРЫ ====================
  const ELEMENT_GEN = { fire: 'Огня', earth: 'Земли', air: 'Воздуха', water: 'Воды' };

  const SPHERE_DETAILS = {
    quest: {
      el: {
        fire: {
          how: 'Огню задачу дня лучше брать с разбега: начните с самого заметного шага, пока есть запал. Дальше дробите остальное на короткие рывки по 20–25 минут и отмечайте каждый закрытый кусок.',
          sup: 'Назначьте себе конкретное время старта и уберите всё, что отвлекает, хотя бы на первый рывок.',
          av: 'Не хватайтесь за пять дел сразу и не бросайте начатое, когда первый азарт схлынет.',
        },
        earth: {
          how: 'Земле удобнее идти по плану: запишите задачу дня, разбейте её на 2–3 понятных шага и начните с самого простого. Так появится ощущение опоры, а дальше дело пойдёт само.',
          sup: 'Составьте короткий список и вычёркивайте пункты — это лучший мотиватор для вашей стихии.',
          av: 'Не откладывайте старт ради «идеальной подготовки»: достаточно рабочего, а не идеального начала.',
        },
        air: {
          how: 'Воздуху помогает сначала проговорить задачу: обсудите её с коллегой или запишите вслух, что именно нужно получить. После этого разбейте её на шаги и начните с того, где нужна информация или договорённость.',
          sup: 'Задайте уточняющие вопросы заранее — это сэкономит вам переделки.',
          av: 'Не уходите в бесконечное планирование и обсуждения: один реальный шаг сегодня важнее десяти идей.',
        },
        water: {
          how: 'Воде важно поймать подходящее настроение: выберите спокойный момент, уберите шум и начните с той части задачи, которая вызывает меньше внутреннего сопротивления. Дальше двигайтесь в своём ритме, без рывков.',
          sup: 'Создайте себе уютные условия для работы и не оценивайте себя слишком строго по ходу.',
          av: 'Не ждите идеального вдохновения и не откладывайте задачу из-за чужого настроения.',
        },
      },
      done: [
        'Задача считается выполненной, когда результат можно показать другому человеку или хотя бы самому себе без оговорок.',
        'Считайте задачу закрытой, когда её итог зафиксирован: отправлено, записано, сложено на место.',
        'Хороший критерий готовности — вечером вы не вспоминаете об этой задаче с лёгким чувством вины.',
        'Если после выполнения стало чуть спокойнее, значит, задача дня сделана правильно.',
      ],
    },
    buff: {
      el: {
        fire: {
          mood: 'Фон дня для Огня — это заряд, который легко превращается в раздражение, если его некуда направить. Дайте энергии полезный выход: движение, спорт, быстрый проект.',
          rhythm: 'Пик бодрости у Огня обычно приходится на первую половину дня. Используйте его для самого сложного, а вечер оставьте для отдыха.',
        },
        earth: {
          mood: 'Фон дня для Земли — ровный и устойчивый, если есть привычный порядок. Мелкие сбои в расписании могут выбить из колеи сильнее, чем большие задачи.',
          rhythm: 'Земля набирает силы постепенно: не требуйте от себя резкого старта, зато к середине дня вы войдёте в уверенный рабочий ритм.',
        },
        air: {
          mood: 'Фон дня для Воздуха зависит от потока информации и общения. Интересный разговор заряжает, а бесконечная лента новостей незаметно выматывает.',
          rhythm: 'Воздух лучше думает в движении и смене обстановки. Короткая прогулка или смена места часто возвращают ясность.',
        },
        water: {
          mood: 'Фон дня для Воды тонко реагирует на атмосферу вокруг. Рядом с тревожными людьми настроение падает, рядом с тёплыми — восстанавливается.',
          rhythm: 'Воде полезны паузы в тишине: несколько минут без телефона возвращают внутреннее равновесие лучше любого кофе.',
        },
      },
      moon: {
        new: 'Новолуние делает фон тихим и внутренним: силы копятся, а не тратятся. Хорошее время намечать, но не требовать мгновенных результатов.',
        waxing_crescent: 'Растущий серп добавляет лёгкий подъём: энергия прибывает, и настроение постепенно становится бодрее.',
        first_quarter: 'Первая четверть даёт фон действия и небольшого напряжения: хочется двигаться, но возможны препятствия, которые полезно преодолевать спокойно.',
        waxing_gibbous: 'Растущая Луна перед полнолунием усиливает фон: энергии много, ожидания растут, и важно не перегореть на финишной прямой.',
        full: 'Полнолуние делает эмоциональный фон ярче обычного: чувства сильнее, реакции быстрее, а усталость заметнее к вечеру.',
        waning_gibbous: 'Убывающая Луна после полнолуния располагает к осмыслению: энергия мягко снижается, и хочется делиться выводами.',
        last_quarter: 'Последняя четверть — фон пересмотра и освобождения: легче отпускать лишнее, чем начинать новое.',
        waning_crescent: 'Убывающий серп делает фон спокойным и немного сонным: силы стоит беречь и восстанавливать перед новым циклом.',
      },
      sup: 'Замечайте, что именно сегодня добавляет вам сил, и сознательно выделяйте на это время.',
      av: 'Не расходуйте настроение на споры и чужую суету — берегите ресурс для своих дел.',
    },
    love: {
      el: {
        fire: {
          tone: 'В общении Огонь сегодня звучит ярко и прямо. Это подкупает, но резкая фраза может задеть сильнее, чем вы рассчитывали.',
          tip: 'Скажите близкому человеку что-то тёплое прямо, без подколок. Если хочется поспорить, сначала спросите, что он сам думает.',
        },
        earth: {
          tone: 'Земля в общении сегодня ценит надёжность: важнее не красивые слова, а выполненные обещания и спокойное присутствие рядом.',
          tip: 'Покажите заботу делом: помогите с бытовым вопросом, придите вовремя, выполните то, что обещали.',
        },
        air: {
          tone: 'Воздух сегодня легко заводит разговор и находит общий язык. Главное — не превращать беседу в спор ради спора.',
          tip: 'Предложите совместный разговор или прогулку и больше слушайте, чем рассказывайте.',
        },
        water: {
          tone: 'Вода сегодня тонко чувствует настроение близких и может переживать молчание сильнее, чем нужно.',
          tip: 'Если что-то тревожит, скажите об этом мягко и прямо. Близкие не обязаны угадывать, но почти всегда готовы услышать.',
        },
      },
      venusPrep: {
        aries: 'Овне', taurus: 'Тельце', gemini: 'Близнецах', cancer: 'Раке', leo: 'Льве', virgo: 'Деве',
        libra: 'Весах', scorpio: 'Скорпионе', sagittarius: 'Стрельце', capricorn: 'Козероге', aquarius: 'Водолее', pisces: 'Рыбах',
      },
      venus: {
        aries: 'Венера в Овне делает симпатии быстрыми и смелыми: сегодня хорошо работает прямое приглашение и первый шаг.',
        taurus: 'Венера в Тельце ценит спокойствие и удовольствие: тёплый ужин или уютный вечер скажут больше слов.',
        gemini: 'Венера в Близнецах любит лёгкость и разговор: удачная шутка и живой интерес сближают лучше долгих объяснений.',
        cancer: 'Венера в Раке тянется к заботе и дому: внимание к мелочам и семейное тепло сегодня особенно ценны.',
        leo: 'Венера во Льве любит щедрость и восхищение: искренний комплимент сегодня попадёт точно в сердце.',
        virgo: 'Венера в Деве выражает чувства через помощь: полезный совет или конкретная поддержка воспринимаются как забота.',
        libra: 'Венера в Весах ищет гармонию и красоту: вежливость, такт и совместное приятное занятие укрепляют связь.',
        scorpio: 'Венера в Скорпионе углубляет чувства: сегодня важны честность и доверие, а поверхностность быстро считывается.',
        sagittarius: 'Венера в Стрельце любит свободу и новые впечатления: совместный план или поездка оживят отношения.',
        capricorn: 'Венера в Козероге ценит серьёзность и постоянство: надёжность сегодня романтичнее красивых жестов.',
        aquarius: 'Венера в Водолее ценит дружбу и свободу: уважение к личному пространству делает общение теплее.',
        pisces: 'Венера в Рыбах усиливает нежность и сочувствие: мягкость и внимание к чувствам сегодня особенно важны.',
      },
      supFriend: [
        'Поддерживайте лёгкий и уважительный тон даже в спорных темах.',
        'Говорите о своих чувствах от первого лица: «мне важно», а не «ты всегда».',
        'Уделите близким хотя бы десять минут без телефона.',
      ],
      av: [
        'Не выясняйте отношения в переписке на бегу — интонация там теряется первой.',
        'Не делайте поспешных выводов по одному слову или эмодзи.',
        'Не копите обиду молча: недосказанность сегодня звучит громче сказанного.',
      ],
    },
    money: {
      el: {
        fire: {
          flow: 'Огонь в деньгах склонен к быстрым решениям и щедрым жестам. Сегодня это хорошо для старта, но не для крупных трат на эмоциях.',
          tip: 'Перед покупкой дороже обычного подождите хотя бы до вечера: желание либо пройдёт, либо станет понятнее.',
        },
        earth: {
          flow: 'Земля в деньгах практична и осторожна. Сегодня хорошо наводить порядок в бюджете и доводить до конца расчёты.',
          tip: 'Сверьте доходы и расходы за неделю и закройте мелкие платежи, которые давно висят.',
        },
        air: {
          flow: 'Воздух легко находит выгодные варианты и полезные контакты, но может распыляться между несколькими идеями.',
          tip: 'Сравните условия перед решением и запишите плюсы и минусы — так выбор станет очевиднее.',
        },
        water: {
          flow: 'Вода принимает денежные решения через ощущения, поэтому важно отличать интуицию от тревоги.',
          tip: 'Если покупка вызывает сомнение, отложите её. Спокойное «да» обычно приходит само.',
        },
      },
      luck: {
        high: 'Индекс удачи сегодня высокий, поэтому можно смелее обсуждать оплату, предлагать свои услуги и договариваться о выгодных условиях.',
        mid: 'Индекс удачи сегодня средний: лучше двигаться по плану, без рискованных вложений и азартных решений.',
        low: 'Индекс удачи сегодня скромный, поэтому разумно беречь ресурсы, избегать спонтанных трат и переносить крупные решения.',
      },
      sup: [
        'Ведите короткий учёт трат хотя бы сегодня — цифры быстро показывают, где утекают деньги.',
        'Проверяйте чеки и условия, прежде чем соглашаться.',
        'Держите небольшую подушку на непредвиденные расходы.',
      ],
      av: [
        'Не одалживайте деньги на эмоциях и без понятной договорённости.',
        'Не ведитесь на срочность вроде «осталось два часа» — выгодное предложение обычно подождёт.',
        'Не смешивайте дружбу и деньги без ясных условий.',
      ],
    },
    taboo: {
      why: {
        fire: 'Для Огня главный риск — поспешность: решение, принятое на эмоциях, потом приходится долго исправлять.',
        earth: 'Для Земли главный риск — упрямство и нежелание менять план, даже когда обстоятельства уже другие.',
        air: 'Для Воздуха главный риск — лишние слова и обещания, сказанные быстрее, чем обдуманы.',
        water: 'Для Воды главный риск — обидчивость и решения, принятые под влиянием чужого настроения.',
      },
      around: [
        'Если ситуация всё же возникла, сделайте паузу, перечитайте или переспросите и только потом отвечайте.',
        'Обойти риск просто: отложите реакцию на десять минут и займитесь чем-то нейтральным.',
        'Если чувствуете, что затягивает, перенесите разговор или решение на более спокойное время.',
        'Поможет простое правило: сначала уточнить, потом действовать.',
      ],
      instead: [
        'Вместо рискованного шага выберите нейтральный вариант: уточните детали, возьмите паузу или посоветуйтесь с тем, кому доверяете.',
        'Замените резкое действие спокойным: задайте вопрос, проверьте информацию, вернитесь к теме позже.',
        'Лучший обходной путь сегодня — не торопиться и дать ситуации проясниться самой.',
      ],
      sup: 'Держите в голове свою задачу дня и возвращайтесь к ней, если тянет отвлечься на спор или импульс.',
      av: [
        'Не проверяйте этот запрет «просто посмотреть, что будет».',
        'Не оправдывайте риск фразой «один раз можно».',
        'Не принимайте решений, когда устали или раздражены.',
      ],
    },
  };

  function spherePick(list, key, o, shift) {
    return cyc(list, key, o, shift || 0);
  }

  function getTodayDetail(kind, data) {
    if (!data) return null;
    const dateBadge = data.weekday_ru + ', ' + data.date_ru;
    const s = signObj(data.sign.key);
    const elInfo = ELEMENT_DETAILS[data.sign.element] || ELEMENT_DETAILS.fire;

    if (kind === 'sign') {
      return {
        icon: data.sign.glyph,
        title: data.sign.ru + ' · ' + data.sign.cls,
        subtitle: 'Знак дня и ваш архетип · ' + dateBadge,
        badge: 'Стихия: ' + data.sign.element_ru,
        summary: data.headline,
        sections: [
          { label: 'Архетип знака', text: s.archetype || data.sign.sub },
          { label: 'Сильная сторона', text: s.strength || elInfo.meaning },
          { label: 'Уязвимая точка', text: s.weakness || elInfo.avoid },
          { label: 'Управитель и стихия', text: 'Управитель: ' + data.sign.ruler + '. ' + elInfo.meaning },
        ],
        support: elInfo.support,
        avoid: elInfo.avoid,
        cta: { label: 'Построить натальную карту', tab: 'natal' },
      };
    }

    if (kind === 'luck') {
      const lk = data.luck;
      const tierText = lk >= 8
        ? 'Высокий энергетический индекс: день благоволит смелым шагам, инициативам и важным разговорам.'
        : lk >= 5
          ? 'Ровный рабочий ритм: результат напрямую зависит от вашей последовательности и внимания к деталям.'
          : 'Энергосберегающий режим: лучше закрывать проверенные задачи и не распыляться на авантюры.';
      return {
        icon: '🍀',
        title: 'Индекс удачи: ' + lk + ' из 10',
        subtitle: data.sign.ru + ' · ' + dateBadge,
        badge: lk >= 8 ? 'Пик потока' : lk >= 5 ? 'Стабильный ритм' : 'Бережный режим',
        summary: data.luck_note + '. ' + tierText,
        sections: [
          { label: 'Что означает этот уровень удачи', text: lk >= 8
            ? 'Высокий индекс не делает всё лёгким, но заметно снижает трение: договорённости складываются быстрее, а нужные люди оказываются на связи.'
            : lk >= 5
              ? 'Средний индекс означает, что день нейтрален к вам: итог определит не случай, а то, насколько последовательно вы идёте по плану.'
              : 'Низкий индекс — не повод для тревоги, а подсказка беречь силы: сегодня выигрывает тот, кто не распыляется и закрывает понятные дела.' },
          { label: 'Где удача проявится заметнее', text: 'Сильнее всего индекс удачи чувствуется в делах, которые вы начали сами и ведёте в своём темпе. ' + (data.moon.aspect_key === 'trine' || data.moon.aspect_key === 'sextile' ? 'Лунный аспект сегодня добавляет лёгкости.' : data.moon.aspect_key === 'square' || data.moon.aspect_key === 'opposition' ? 'Лунный аспект сегодня добавляет напряжения, поэтому спешка снижает шансы.' : 'Лунный фон сегодня спокойный, без резких поворотов.') },
        ],
        support: lk >= 8 ? 'Решайте задачи, которые долго откладывали, и выходите на связь с нужными людьми.' : 'Держитесь понятного плана и делайте ставку на качество, а не на скорость.',
        avoid: lk >= 8 ? 'Не распыляйте удачный день на десять мелких затей — выберите две-три главные.' : 'Не ждите, что обстоятельства всё сделают за вас: сегодня важнее ваш собственный ритм.',
        cta: { label: 'Вытянуть карту дня', tab: 'tarot' },
      };
    }

    if (kind === 'moon') {
      const phInfo = PHASE_DETAILS[data.moon.phase_key] || PHASE_DETAILS.full;
      const moonInText = cStr('astro', 'moon_in', data.moon.sign_key);
      return {
        icon: '🌙',
        title: data.moon.phase_name + ' · ' + data.moon.lunar_day + '-й лунный день',
        subtitle: 'Луна в ' + data.moon.sign_prep + ' ' + data.moon.sign_glyph + ' · ' + dateBadge,
        badge: 'Лунный ритм',
        summary: phInfo.meaning,
        sections: [
          { label: 'Луна в знаке ' + data.moon.sign_ru, text: moonInText || data.moon.aspect_line },
          { label: 'Настрой фазы', text: data.moon.quip || phInfo.meaning },
          { label: 'Как фаза сочетается с вашим знаком', text: 'Для знака ' + data.sign.ru + ' фаза «' + data.moon.phase_name + '» задаёт общий темп, а знак Луны — оттенок настроения. Подробный разбор лунного аспекта открывается по плитке «Луна и знак».' },
        ],
        support: phInfo.support,
        avoid: phInfo.avoid,
        cta: { label: 'Посмотреть Луну в Натале', tab: 'natal' },
      };
    }

    if (kind === 'moon_aspect') {
      const aspInfo = ASPECT_DETAILS[data.moon.aspect_key] || ASPECT_DETAILS.none;
      return {
        icon: '🌗',
        title: 'Луна в ' + data.moon.sign_prep + ' · ' + data.moon.aspect_name,
        subtitle: 'Аспект к знаку ' + data.sign.ru + ' · ' + dateBadge,
        badge: 'Эмоциональный фон',
        summary: data.moon.aspect_line,
        sections: [
          { label: 'Природа аспекта', text: aspInfo.meaning },
          { label: 'Лунный контекст', text: data.moon.phase_name + ', ' + data.moon.lunar_day + '-й лунный день.' },
        ],
        support: aspInfo.support,
        avoid: aspInfo.avoid,
        cta: { label: 'Проверить союз по Луне', tab: 'compat' },
      };
    }

    if (kind === 'day_number') {
      const lifeRef = cGet('numbers', 'life', String(data.day_number));
      return {
        icon: '🔢',
        title: 'Число дня: ' + data.day_number,
        subtitle: (data.day_number_personal ? 'Персональный расчёт по вашей дате' : 'Общая вибрация даты') + ' · ' + dateBadge,
        badge: lifeRef && lifeRef.title ? '«' + lifeRef.title + '»' : 'Нумерология',
        summary: data.day_number_text || 'Число задаёт главный ритм решений и событий сегодняшнего дня.',
        sections: [
          { label: 'Характер числа ' + data.day_number, text: (lifeRef && lifeRef.text) ? lifeRef.text : 'Это число помогает точнее расставить акценты в делах и общении.' },
          { label: 'Как сделать расчёт персональным', text: data.day_number_personal ? 'Сейчас число рассчитано индивидуально по вашей дате рождения из вкладки «Натал».' : 'Укажите дату рождения во вкладке «Натал», и число дня автоматически станет персональным.' },
        ],
        support: 'Сверяйте ключевые решения с темой числа ' + data.day_number + ' и не спешите с лишними обязательствами.',
        avoid: 'Не идите против естественного темпа дня — перегруз снизит эффективность.',
        cta: { label: 'Настроить дату в Натале', tab: 'natal' },
      };
    }

    if (kind === 'mercury') {
      return {
        icon: '☿',
        title: 'Ретроградный Меркурий',
        subtitle: 'Внимание к документам и связи · ' + dateBadge,
        badge: 'Особый период',
        summary: data.mercury_note || 'Период пересмотра, доработок и возвращения к прежним темам.',
        sections: [
          { label: 'Что работает лучше всего', text: 'Редактирование текстов, закрытие старых задач, наведение порядка в файлах и повторные переговоры.' },
        ],
        support: 'Перепроверяйте даты, адреса, цифры и делайте резервные копии важного.',
        avoid: 'Не подписывайте сложные документы впопыхах и не ссорьтесь из-за недопонимания в переписке.',
        cta: null,
      };
    }

    if (kind === 'transit') {
      return {
        icon: '🪐',
        title: 'Небо и личный транзит',
        subtitle: data.sign.ru + ' · ' + dateBadge,
        badge: 'Планеты сегодня',
        summary: data.transit,
        sections: [
          { label: 'Положение планет на небе', text: data.sky_line },
          ...(data.sky_news && data.sky_news.length ? [{ label: 'Астрособытия дня', text: data.sky_news.join(' ') }] : []),
        ],
        support: 'Учитывайте сферу дома, в котором идёт сегодняшний транзит, — именно там отдача будет выше.',
        avoid: 'Не игнорируйте сигналы усталости и перегрузки в переломные моменты аспектов.',
        cta: { label: 'Открыть свою натальную карту', tab: 'natal' },
      };
    }

    if (kind.startsWith('block:')) {
      const bKey = kind.slice(6);
      const meta = SPHERE_META[bKey];
      if (!meta) return null;
      const text = data.blocks[bKey] || '';
      const el = SPHERE_DETAILS[bKey] ? (data.sign.element in SPHERE_DETAILS.quest.el ? data.sign.element : 'fire') : 'fire';
      const day = parseAnyDate(data.date) || todayMsk();
      const o = toOrdinal(day);
      const si = Math.max(0, SIGN_ORDER.indexOf(data.sign.key));
      const gen = ELEMENT_GEN[el] || data.sign.element_ru;
      const base = { icon: meta.icon, title: meta.title, subtitle: data.sign.ru + ' · ' + dateBadge, badge: meta.sub, summary: text, cta: meta.cta };

      if (bKey === 'quest') {
        const q = SPHERE_DETAILS.quest.el[el];
        return Object.assign(base, {
          sections: [
            { label: 'Как выполнить задачу дня по шагам', text: q.how },
            { label: 'Когда задача считается выполненной', text: spherePick(SPHERE_DETAILS.quest.done, 'sd|quest|done|' + data.sign.key, o, si) },
            { label: 'Подсказка дня', text: cyc(cLst('daily', 'tip'), 'daily|tip|sd', o, si + 3) },
          ],
          support: q.sup,
          avoid: q.av,
        });
      }
      if (bKey === 'buff') {
        const b = SPHERE_DETAILS.buff.el[el];
        return Object.assign(base, {
          sections: [
            { label: 'Энергия и настроение: ' + data.sign.ru + ' (стихия ' + gen + ')', text: b.mood },
            { label: 'Ритм дня для вашей стихии', text: b.rhythm },
            { label: 'Как Луна окрашивает фон', text: SPHERE_DETAILS.buff.moon[data.moon.phase_key] || SPHERE_DETAILS.buff.moon.full },
          ],
          support: SPHERE_DETAILS.buff.sup,
          avoid: SPHERE_DETAILS.buff.av,
        });
      }
      if (bKey === 'love') {
        const l = SPHERE_DETAILS.love.el[el];
        const vk = SIGN_ORDER[planetSign('venus', day)];
        const venusText = SPHERE_DETAILS.love.venus[vk] || '';
        return Object.assign(base, {
          sections: [
            { label: 'Как складывается общение сегодня', text: l.tone },
            { label: 'Практический совет для отношений', text: l.tip },
            { label: 'Венера сегодня', text: venusText + (planetRetro('venus', day) ? ' Венера сейчас ретроградна: возвращаются старые темы и люди из прошлого, поэтому не спешите с выводами.' : '') },
            { label: 'Совет недели об отношениях', text: cyc(cLst('weekly', 'love'), 'weekly|love|sd', o, si + 2) },
          ],
          support: spherePick(SPHERE_DETAILS.love.supFriend, 'sd|love|sup|' + data.sign.key, o, si),
          avoid: spherePick(SPHERE_DETAILS.love.av, 'sd|love|av|' + data.sign.key, o, si),
        });
      }
      if (bKey === 'money') {
        const m = SPHERE_DETAILS.money.el[el];
        const tier = data.luck >= 8 ? 'high' : data.luck >= 5 ? 'mid' : 'low';
        return Object.assign(base, {
          sections: [
            { label: 'Деньги и дела сегодня', text: m.flow },
            { label: 'Покупки и решения', text: m.tip },
            { label: 'Удача и финансы (' + data.luck + '/10)', text: SPHERE_DETAILS.money.luck[tier] },
            { label: 'Деловой совет', text: cyc(cLst('weekly', 'money'), 'weekly|money|sd', o, si + 1) + ' ' + cyc(cLst('weekly', 'work'), 'weekly|work|sd', o, si + 4) },
          ],
          support: spherePick(SPHERE_DETAILS.money.sup, 'sd|money|sup|' + data.sign.key, o, si),
          avoid: spherePick(SPHERE_DETAILS.money.av, 'sd|money|av|' + data.sign.key, o, si),
        });
      }
      if (bKey === 'taboo') {
        return Object.assign(base, {
          sections: [
            { label: 'Почему это риск для знака ' + data.sign.ru, text: SPHERE_DETAILS.taboo.why[el] },
            { label: 'Как обойти ловушку', text: spherePick(SPHERE_DETAILS.taboo.around, 'sd|taboo|around|' + data.sign.key, o, si) },
            { label: 'Чем заменить рискованный шаг', text: spherePick(SPHERE_DETAILS.taboo.instead, 'sd|taboo|instead|' + data.sign.key, o, si) },
          ],
          support: SPHERE_DETAILS.taboo.sup,
          avoid: spherePick(SPHERE_DETAILS.taboo.av, 'sd|taboo|av|' + data.sign.key, o, si),
        });
      }
      return null;
    }

    return null;
  }

  function getTarotDetail(card, extra) {
    if (!card) return null;
    const rev = Boolean(card.reversed);
    const ynText = card.yn === 'yes' ? 'Склонность к открытию и движению вперёд.' : card.yn === 'no' ? 'Карта советует паузу, проверку или пересмотр.' : 'Ситуация гибкая и зависит от вашего выбора.';
    const loveNote = (rev
      ? 'В отношениях важно не додумывать за партнёра: мягкий прямой разговор снимет лишнее напряжение.'
      : 'В общении и чувствах сейчас ценится искренность — опирайтесь на ясные границы и живой интерес.')
      + ' Аркан «' + card.name + '» ' + (rev ? 'в перевёрнутом положении советует сначала разобраться в собственных ожиданиях, а потом выяснять отношения.' : 'подсказывает проявить инициативу в общении и сказать главное спокойно и прямо.');
    const workNote = (rev
      ? 'В делах и финансах перепроверьте расчёты и сроки: лучше укрепить базу, чем ускоряться вслепую.'
      : 'В работе хороший момент перевести идею в действие и зафиксировать конкретный результат.')
      + ' В ключе аркана «' + card.name + '» ' + (rev ? 'полезно вернуться к отложенным делам и закрыть мелкие недоделки.' : 'стоит выбрать одну главную задачу и довести её до видимого итога.');
    const innerNote = (rev
      ? 'Перевёрнутое положение указывает на внутренний блок или спешку — дайте себе немного тишины, чтобы увидеть суть.'
      : 'Прямое положение говорит о свободном течении энергии аркана: доверяйте выбранному курсу.')
      + ' Энергия «' + card.name + '» ' + (rev ? 'сейчас обращена внутрь: прислушайтесь к тому, что вас сдерживает.' : 'сейчас раскрывается свободно: отметьте, что даёт вам ощущение опоры.');

    const sections = [];
    if (extra && extra.verdict) {
      sections.push({ label: 'Вердикт «Да / Нет»: ' + extra.verdict, text: extra.verdict_line || ynText });
    }
    if (extra && extra.label) {
      sections.push({ label: 'Позиция «' + extra.label + '»', text: extra.frame || 'Показывает ключевой акцент этого этапа.' });
    }
    if (card.about) {
      sections.push({ label: 'Архетип аркана', text: card.about });
    }
    sections.push({ label: 'Любовь и отношения', text: loveNote });
    sections.push({ label: 'Дела и финансы', text: workNote });
    sections.push({ label: 'Внутреннее состояние', text: innerNote });

    return {
      icon: '🃏',
      image: './cards/' + String(card.n).padStart(2, '0') + '.webp',
      image_reversed: rev,
      image_alt: 'Карта Таро «' + card.name + '»',
      title: card.roman + ' · ' + card.name,
      subtitle: 'Положение: ' + card.position_ru + (extra && extra.date_ru ? ' · ' + extra.date_ru : ''),
      badge: rev ? 'Перевёрнутый аркан' : 'Прямой аркан',
      summary: card.meaning,
      sections,
      support: (extra && extra.tip ? extra.tip + ' ' : '') + (rev ? 'Снизьте темп, перепроверьте детали и вернитесь к сути вопроса — аркан «' + card.name + '» советует не спешить.' : 'Действуйте осознанно в ключе аркана «' + card.name + '» — сегодня он на вашей стороне.'),
      avoid: rev ? 'Не принимайте решений из тревоги или желания всё контролировать, особенно в теме аркана «' + card.name + '».' : 'Не откладывайте очевидный шаг из-за лишних сомнений — аркан «' + card.name + '» любит ясные действия.',
      cta: { label: 'Сверить с прогнозом дня', tab: 'today' },
    };
  }

  function getNatalDetail(kind, item, natalData) {
    if (!natalData) return null;
    if (kind === 'body' && item) {
      const houseArea = item.house ? cStr('transits', 'houses', String(item.house)) : '';
      const sections = [
        { label: 'За что отвечает ' + item.ru, text: PLANET_ARCHETYPES[item.id] || '' },
        { label: item.ru + ' в знаке ' + item.sign_ru + ' (' + item.deg_str + ')', text: item.text },
      ];
      if (item.house) {
        sections.push({
          label: item.house + '-й дом натальной карты',
          text: item.house_text || ('Планета проявляется через сферу ' + item.house + '-го дома: ' + houseArea + '.'),
        });
      }
      if (item.retro) {
        sections.push({
          label: 'Ретроградность в карте (℞)',
          text: item.ru + ' ретроградна: её энергия направлена глубже внутрь, поэтому в этой сфере вы дольше обдумываете и перепроверяете решения, но часто находите нестандартные сильные ходы.',
        });
      }
      return {
        icon: item.glyph,
        title: item.ru + ' в ' + item.sign_prep + ' ' + item.sign_glyph,
        subtitle: item.deg_str + (item.house ? ' · ' + item.house + '-й дом' : '') + (item.retro ? ' · Ретроградная' : ''),
        badge: 'Положение планеты',
        summary: item.text,
        sections,
        support: 'Осознанно опирайтесь на качества знака ' + item.sign_ru + ' в темах планеты ' + item.ru + '.',
        avoid: 'Не подавляйте естественный стиль планеты ' + item.ru + ' в угоду чужим ожиданиям.',
        cta: { label: 'Проверить совместимость', tab: 'compat' },
      };
    }

    if (kind === 'asc' && natalData.asc) {
      const asc = natalData.asc;
      return {
        icon: '⬆️',
        title: 'Асцендент в ' + asc.sign_prep + ' ' + asc.sign_glyph,
        subtitle: asc.deg_str + (natalData.mc ? ' · MC: ' + natalData.mc.sign_ru : ''),
        badge: 'Точка восхода',
        summary: asc.text,
        sections: [
          { label: 'Что показывает Асцендент', text: 'Это ваша социальная «визитная карточка», манера входа в новые ситуации и первое впечатление, которое вы производите на людей.' },
          ...(natalData.mc ? [{ label: 'Середина неба (MC) в знаке ' + natalData.mc.sign_ru, text: 'Отражает карьерный вектор, амбиции, репутацию и то, к каким вершинам вы стремитесь в социуме.' }] : []),
        ],
        support: 'Используйте сильные качества знака ' + asc.sign_ru + ' при знакомстве, презентации себя и старте новых дел.',
        avoid: 'Не путайте внешнюю маску Асцендента с глубинной потребностью Солнца и Луны.',
        cta: null,
      };
    }

    if (kind === 'element' && item) {
      const elKey = item.key;
      const elInfo = ELEMENT_DETAILS[elKey] || ELEMENT_DETAILS.fire;
      const cnt = natalData.elements.counts[elKey] || 0;
      const status = natalData.elements.dominant.key === elKey
        ? 'Ведущая стихия вашей карты'
        : cnt <= 1
          ? 'Дефицитная стихия (точка роста)'
          : 'Сбалансированное присутствие';
      return {
        icon: elKey === 'fire' ? '🔥' : elKey === 'earth' ? '🌿' : elKey === 'air' ? '💨' : '💧',
        title: 'Стихия «' + elInfo.ru + '» · ' + cnt,
        subtitle: status,
        badge: 'Баланс стихий',
        summary: elInfo.meaning,
        sections: [
          { label: 'В вашей натальной карте', text: natalData.elements.dominant.key === elKey ? natalData.elements.dominant.text : (cnt <= 1 && natalData.elements.lacking && natalData.elements.lacking.key === elKey ? natalData.elements.lacking.text : 'Стихия «' + elInfo.ru + '» гармонично поддерживает остальные элементы карты, не перетягивая одеяло на себя.') },
        ],
        support: elInfo.support,
        avoid: elInfo.avoid,
        cta: null,
      };
    }

    if (kind === 'aspect' && item) {
      const aspInfo = ASPECT_DETAILS[item.type] || ASPECT_DETAILS.none;
      return {
        icon: item.a_glyph + item.b_glyph,
        title: item.a_ru + ' — ' + item.type_ru + ' — ' + item.b_ru,
        subtitle: 'Точность (орб): ' + item.orb + '°',
        badge: 'Натальный аспект',
        summary: item.text,
        sections: [
          { label: 'Механика аспекта (' + item.type_ru + ')', text: aspInfo.meaning + ' Здесь этот механизм связывает ' + item.a_ru + ' и ' + item.b_ru + '.' },
          { label: 'Участвующие планеты', text: (PLANET_ARCHETYPES[item.a] || '') + ' ' + (PLANET_ARCHETYPES[item.b] || '') },
        ],
        support: aspInfo.support + ' В этой связке это касается тем планет ' + item.a_ru + ' и ' + item.b_ru + '.',
        avoid: aspInfo.avoid + ' Особенно следите за этим там, где пересекаются ' + item.a_ru + ' и ' + item.b_ru + '.',
        cta: null,
      };
    }

    return null;
  }

  function getCompatDetail(kind, item, compatData) {
    if (!compatData) return null;
    if (kind === 'score') {
      const isDates = compatData.mode === 'dates';
      const pairTitle = isDates
        ? compatData.person1.sun.ru + ' + ' + compatData.person2.sun.ru
        : compatData.sign1.ru + ' + ' + compatData.sign2.ru;
      return {
        icon: '💞',
        title: 'Союз: ' + pairTitle + ' (' + compatData.score + '%)',
        subtitle: isDates ? 'Синастрия по датам рождения' : 'Совместимость знаков зодиака',
        badge: compatData.score >= 75 ? 'Сильное притяжение' : compatData.score >= 50 ? 'Перспективный баланс' : 'Точка роста',
        summary: compatData.verdict,
        sections: [
          { label: 'Из чего складывается оценка', text: isDates ? 'Учтены аспекты Солнца (характер), Луны (быт и эмоции), перекрёстные связи Венеры и Марса (притяжение) и числа жизненного пути.' : 'Учтены стихийная химия, динамика модальностей, главная зона трения и практический патч для пары.' },
        ],
        support: 'Опирайтесь на те факторы, где у пары максимальный балл, и открыто проговаривайте ожидания.',
        avoid: 'Не воспринимайте проценты как приговор — осознанный диалог всегда сильнее любого прогноза.',
        cta: { label: 'Открыть натальную карту', tab: 'natal' },
      };
    }

    if (kind === 'factor' && item) {
      const hints = {
        sun: { sup: 'Поддерживайте цели и личную свободу друг друга — тогда характеры будут усиливать пару.', av: 'Не соревнуйтесь за лидерство там, где можно разделить зоны ответственности.' },
        moon: { sup: 'Создайте общие тёплые бытовые ритуалы и бережно относитесь к эмоциональному отдыху друг друга.', av: 'Не обесценивайте чувства и привычки партнёра в усталом состоянии.' },
        vm1: { sup: 'Чаще выражайте симпатию, инициативу и благодарность на языке, который понятен партнёру.', av: 'Не переходите в молчаливые обиды вместо живого проявления чувств.' },
        vm2: { sup: 'Направляйте совместную энергию в общие впечатления, поездки и активные дела.', av: 'Не путайте страсть с борьбой за контроль.' },
        numbers: { sup: 'Сверяйте долгосрочные планы и темп жизни — так различия станут взаимодополнением.', av: 'Не требуйте, чтобы партнёр шёл к целям ровно таким же способом, как вы.' },
        chemistry: { sup: 'Подпитывайте природный интерес пары общими проектами и сменой обстановки.', av: 'Не давайте рутине погасить живую искру.' },
        dynamics: { sup: 'Договоритесь заранее, кто запускает идеи, а кто доводит их до результата.', av: 'Не спорьте о темпе без согласования общей цели.' },
        bug: { sup: 'Замечайте этот сценарий на раннем этапе и переводите его в юмор и спокойный разговор.', av: 'Не повторяйте старую реакцию на автопилоте.' },
        advice: { sup: 'Внедрите этот совет как маленькое правило пары на ближайшую неделю.', av: 'Не ждите, что изменения произойдут сами без первого шага.' },
      };
      const h = hints[item.id] || { sup: 'Обсуждайте эту грань отношений спокойно и с интересом к позиции партнёра.', av: 'Не копите мелкие недосказанности.' };
      const scoreNote = (typeof item.score === 'number' && item.max_score)
        ? 'Оценка фактора: ' + item.score + ' из ' + item.max_score + ' (' + Math.round((item.score / item.max_score) * 100) + '%).'
        : 'Ключевая характеристика взаимодействия вашей пары.';
      return {
        icon: item.icon || '✨',
        title: item.title,
        subtitle: item.pair ? item.pair + (item.aspect ? ' · ' + item.aspect : '') : 'Детальный разбор союза',
        badge: (typeof item.score === 'number' && item.max_score) ? item.score + '/' + item.max_score + ' баллов' : 'Анализ пары',
        summary: item.text,
        sections: [
          { label: 'Вклад в совместимость', text: scoreNote },
        ],
        support: h.sup,
        avoid: h.av,
        cta: { label: 'Спросить Таро о паре', tab: 'tarot' },
      };
    }

    return null;
  }

  const api = { init, buildToday, buildTarot, buildNatal, buildCompat, searchCities, getTodayDetail, getTarotDetail, getNatalDetail, getCompatDetail };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.ZnakEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
