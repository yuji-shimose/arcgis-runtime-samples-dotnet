// ダイヤモンド富士（太陽）・パール富士（月）の計算
// 太陽：天文年鑑の簡易式（精度 約0.01°）
// 月：Paul Schlyter「How to compute planetary positions」の式と主な摂動項（精度 約0.03°）。
//     観測地点から見た位置（視差、最大約1°）を地球の楕円体上で計算する
// 地球：WGS84楕円体。観測者のローカル座標（東・北・天頂）で方位と仰角を求める
(function (root) {
  const D = Math.PI / 180, R = 6371000, A = 6378137, F = 1 / 298.257223563, E2 = F * (2 - F);
  const K = 0.13; // 地上の光の屈折係数
  const FUJI = { lat: 35.36056, lon: 138.72750, h: 3776, name: '富士山 剣ヶ峰' };
  const HOUR = 3600000, DAY = 86400000;
  const w180 = x => ((x + 540) % 360) - 180;
  const rev = x => ((x % 360) + 360) % 360;

  function ecef(lat, lon, h) {
    const p = lat * D, l = lon * D, n = A / Math.sqrt(1 - E2 * Math.sin(p) ** 2);
    return [(n + h) * Math.cos(p) * Math.cos(l), (n + h) * Math.cos(p) * Math.sin(l), (n * (1 - E2) + h) * Math.sin(p)];
  }
  // ECEFのベクトル v を、地点(lat,lon)の方位（度）・仰角（度）・長さにする
  function enu(lat, lon, v) {
    const p = lat * D, l = lon * D, sp = Math.sin(p), cp = Math.cos(p), sl = Math.sin(l), cl = Math.cos(l);
    const e = -sl * v[0] + cl * v[1], n = -sp * cl * v[0] - sp * sl * v[1] + cp * v[2], u = cp * cl * v[0] + cp * sl * v[1] + sp * v[2];
    const hz = Math.hypot(e, n);
    return { az: rev(Math.atan2(e, n) / D), el: Math.atan2(u, hz) / D, dist: Math.hypot(hz, u) };
  }
  const S = ecef(FUJI.lat, FUJI.lon, FUJI.h);

  // 観測地点から見た山頂の方位・見かけの仰角（度）・距離（m）
  function toSummit(lat, lon, h) {
    const P = ecef(lat, lon, h), r = enu(lat, lon, [S[0] - P[0], S[1] - P[1], S[2] - P[2]]);
    return { az: r.az, el: r.el + (K * r.dist / (2 * R)) / D, dist: r.dist };
  }

  const jdn = t => t / DAY + 2440587.5 - 2451545.0;
  const gmst = n => rev(280.46061837 + 360.98564736629 * n);
  // 大気による浮き上がり（真の高度 → 見かけの高度、Saemundsson）
  const refr = alt => { const h = Math.max(alt, -1.5); return 1.02 / Math.tan((h + 10.3 / (h + 5.11)) * D) / 60 };

  // 太陽の黄経（度）と赤経・赤緯（ラジアン）
  function sunEq(n) {
    const L = 280.460 + 0.9856474 * n, g = (357.528 + 0.9856003 * n) * D;
    const lamD = L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g), lam = lamD * D, eps = (23.439 - 0.0000004 * n) * D;
    return { lon: rev(lamD), ra: Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec: Math.asin(Math.sin(eps) * Math.sin(lam)) };
  }
  // 太陽の方位・見かけの高度（度）。t はUNIXミリ秒
  function sun(t, lat, lon) {
    const n = jdn(t), s = sunEq(n), H = (gmst(n) + lon) * D - s.ra, p = lat * D;
    const alt = Math.asin(Math.sin(p) * Math.sin(s.dec) + Math.cos(p) * Math.cos(s.dec) * Math.cos(H)) / D;
    const az = Math.atan2(-Math.cos(s.dec) * Math.sin(H), Math.sin(s.dec) * Math.cos(p) - Math.cos(s.dec) * Math.sin(p) * Math.cos(H)) / D;
    return { az: rev(az), alt: alt + refr(alt) };
  }

  // 月の地心位置：黄経・黄緯（度）、距離（地球半径）
  function moonEcl(n) {
    const d = n + 1.5; // Schlyter の日数（2000年1月0.0日 UT 起点）
    const N = 125.1228 - 0.0529538083 * d, i = 5.1454 * D, w = 318.0634 + 0.1643573223 * d;
    const a = 60.2666, e = 0.054900, M = rev(115.3654 + 13.0649929509 * d);
    let E = M * D + e * Math.sin(M * D) * (1 + e * Math.cos(M * D));
    for (let k = 0; k < 5; k++) E = E - (E - e * Math.sin(E) - M * D) / (1 - e * Math.cos(E));
    const xv = a * (Math.cos(E) - e), yv = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const v = Math.atan2(yv, xv), r0 = Math.hypot(xv, yv), vw = v + w * D, Nr = N * D;
    const xh = r0 * (Math.cos(Nr) * Math.cos(vw) - Math.sin(Nr) * Math.sin(vw) * Math.cos(i));
    const yh = r0 * (Math.sin(Nr) * Math.cos(vw) + Math.cos(Nr) * Math.sin(vw) * Math.cos(i));
    const zh = r0 * Math.sin(vw) * Math.sin(i);
    let lon = Math.atan2(yh, xh) / D, lat = Math.atan2(zh, Math.hypot(xh, yh)) / D, r = r0;
    const Ms = (356.0470 + 0.9856002585 * d) * D, Ls = Ms + (282.9404 + 4.70935e-5 * d) * D;
    const Mm = M * D, Lm = (N + w + M) * D, Dm = Lm - Ls, Fm = Lm - Nr, s = Math.sin, c = Math.cos;
    lon += -1.274 * s(Mm - 2 * Dm) + 0.658 * s(2 * Dm) - 0.186 * s(Ms) - 0.059 * s(2 * Mm - 2 * Dm) - 0.057 * s(Mm - 2 * Dm + Ms)
      + 0.053 * s(Mm + 2 * Dm) + 0.046 * s(2 * Dm - Ms) + 0.041 * s(Mm - Ms) - 0.035 * s(Dm) - 0.031 * s(Mm + Ms)
      - 0.015 * s(2 * Fm - 2 * Dm) + 0.011 * s(Mm - 4 * Dm);
    lat += -0.173 * s(Fm - 2 * Dm) - 0.055 * s(Mm - Fm - 2 * Dm) - 0.046 * s(Mm + Fm - 2 * Dm) + 0.033 * s(Fm + 2 * Dm) + 0.017 * s(2 * Mm + Fm);
    r += -0.58 * c(Mm - 2 * Dm) - 0.46 * c(2 * Dm);
    return { lon: rev(lon), lat, r };
  }
  // 月の地心位置（ECEF、m）
  function moonEcef(n) {
    const m = moonEcl(n), eps = (23.4393 - 3.563e-7 * (n + 1.5)) * D, L = m.lon * D, B = m.lat * D, rr = m.r * A;
    const x = rr * Math.cos(B) * Math.cos(L), y0 = rr * Math.cos(B) * Math.sin(L), z0 = rr * Math.sin(B);
    const y = y0 * Math.cos(eps) - z0 * Math.sin(eps), z = y0 * Math.sin(eps) + z0 * Math.cos(eps);
    const th = gmst(n) * D;
    return [x * Math.cos(th) + y * Math.sin(th), -x * Math.sin(th) + y * Math.cos(th), z];
  }
  // 月の方位・見かけの高度（度）。観測地点から見た位置（視差込み）
  function moon(t, lat, lon, h = 0) {
    const M = moonEcef(jdn(t)), P = ecef(lat, lon, h), r = enu(lat, lon, [M[0] - P[0], M[1] - P[1], M[2] - P[2]]);
    return { az: r.az, alt: r.el + refr(r.el) };
  }
  // 月齢（日）と輝面比（0〜1）
  function moonPhase(t) {
    const n = jdn(t), m = moonEcl(n), s = sunEq(n), el = rev(m.lon - s.lon);
    const cosE = Math.cos(m.lat * D) * Math.cos(el * D);
    return { age: el / 360 * 29.530589, illum: (1 - cosE) / 2 };
  }

  const BODY = { sun: (t, la, lo) => sun(t, la, lo), moon: (t, la, lo, h) => moon(t, la, lo, h) };

  // 日本時間の日付（y,m,d）の0時のUNIXミリ秒
  const jst0 = (y, m, d) => Date.UTC(y, m - 1, d) - 9 * HOUR;

  // 富士山頂から見て、その日（日本時間）に天体が昇る・沈む時刻（高度2°を横切る時刻）
  const evCache = new Map();
  function events(day0, body) {
    const key = body + day0;
    if (evCache.has(key)) return evCache.get(key);
    const f = t => BODY[body](t, FUJI.lat, FUJI.lon, 0).alt - 2, out = [], st = 10 * 60000;
    let a = day0, fa = f(a);
    for (let b = day0 + st; b <= day0 + DAY; b += st) {
      const fb = f(b);
      if (fa * fb < 0) {
        let x = a, y = b, fx = fa;
        for (let i = 0; i < 14; i++) { const m = (x + y) / 2, fm = f(m); if (fx * fm <= 0) y = m; else { x = m; fx = fm } }
        const t = (x + y) / 2, rise = fb > fa;
        out.push({ t, rise, a: t - (rise ? 1.5 : 3.5) * HOUR, b: t + (rise ? 3.5 : 1.5) * HOUR });
      }
      a = b; fa = fb;
    }
    evCache.set(key, out);
    if (evCache.size > 3000) evCache.delete(evCache.keys().next().value);
    return out;
  }

  // 時間帯 ev の中で天体が山頂の方位に来た瞬間の、天体の中心と山頂の高度差
  function checkIn(ev, lat, lon, h, body, s) {
    s = s || toSummit(lat, lon, h);
    const f = t => w180(BODY[body](t, lat, lon, h).az - s.az);
    let a = ev.a, b = ev.b, fa = f(a), fb = f(b);
    if (fa > 0 || fb < 0) return null; // 天体の方位は時間とともに増える
    for (let i = 0; i < 26; i++) { const m = (a + b) / 2, fm = f(m); if (fm < 0) { a = m; fa = fm } else { b = m; fb = fm } }
    const t = (a + b) / 2, alt = BODY[body](t, lat, lon, h).alt;
    return { t, diff: alt - s.el, el: s.el, az: s.az, dist: s.dist, rise: ev.rise };
  }

  // 地点の1年間の候補日
  //  太陽：中心が山頂から ±0.27°以内の日と、高度差の符号が変わる前後の近い方の日
  //  月：中心が山頂から ±maxMoon°以内の日（月は1日で数度動くので、毎月見られるとは限らない）
  function yearFor(lat, lon, h, year, body = 'sun', maxMoon = 1.0) {
    const s = toSummit(lat, lon, h), rise = s.az < 180, all = [];
    for (let d = new Date(Date.UTC(year, 0, 1)); d.getUTCFullYear() === year; d.setUTCDate(d.getUTCDate() + 1)) {
      const y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, dd = d.getUTCDate();
      for (const ev of events(jst0(y, m, dd), body)) {
        if (ev.rise !== rise) continue;
        const c = checkIn(ev, lat, lon, h, body, s);
        if (c) all.push({ y, m, d: dd, ...c });
      }
    }
    const keep = new Set(), tol = body === 'sun' ? 0.27 : maxMoon;
    all.forEach((r, i) => {
      if (Math.abs(r.diff) <= tol) keep.add(i);
      const n = all[i + 1];
      if (body === 'sun' && n && n.t - r.t < 1.5 * DAY && Math.sign(n.diff) !== Math.sign(r.diff) && Math.abs(n.diff - r.diff) < 3)
        keep.add(Math.abs(r.diff) < Math.abs(n.diff) ? i : i + 1);
    });
    const out = [...keep].sort((a, b) => a - b).map(i => all[i]);
    const groups = [];
    for (const r of out) {
      const g = groups[groups.length - 1];
      if (g && r.t - g.last <= 1.5 * DAY) { g.days.push(r); g.last = r.t } else groups.push({ days: [r], last: r.t });
    }
    groups.forEach(g => {
      g.best = g.days.reduce((a, b) => Math.abs(a.diff) <= Math.abs(b.diff) ? a : b);
      if (body === 'moon') { g.best.phase = moonPhase(g.best.t); g.best.sunAlt = sun(g.best.t, lat, lon).alt }
    });
    return groups;
  }

  // 富士山から方位 brg、距離 d（m）の地点（球面近似）
  function dest(brg, d) {
    const p1 = FUJI.lat * D, l1 = FUJI.lon * D, b = brg * D, a = d / R;
    const p2 = Math.asin(Math.sin(p1) * Math.cos(a) + Math.cos(p1) * Math.sin(a) * Math.cos(b));
    const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(a) * Math.cos(p1), Math.cos(a) - Math.sin(p1) * Math.sin(p2));
    return [p2 / D, l2 / D];
  }

  // ある日にダイヤモンド富士（パール富士）が見える地点の線（標高 h の観測者）
  // 昇る（観測者は富士山の西側）・沈む（東側）ごとに点の列を返す
  function lineFor(y, m, d, h, body = 'sun', maxKm = 250) {
    const day0 = jst0(y, m, d), res = [], step = body === 'sun' ? 0.05 : 0.08;
    for (const ev of events(day0, body)) {
      const azs = [];
      for (let t = ev.a; t <= ev.b; t += 5 * 60000) {
        const s = BODY[body](t, FUJI.lat, FUJI.lon, 0); if (s.alt > -3 && s.alt < 22) azs.push(s.az);
      }
      const pts = [];
      if (azs.length) {
        // 方位の範囲（0°/360°をまたぐ場合を考える）
        const base = azs[0], rel = azs.map(z => w180(z - base));
        const lo = base + Math.min(...rel) - 1.5, hi = base + Math.max(...rel) + 1.5;
        for (let az = lo; az <= hi; az += step) {
          const brg = rev(az + 180);
          const g = km => { const [la, lo2] = dest(brg, km * 1000), c = checkIn(ev, la, lo2, hOf(h, la, lo2), body); return c ? c.diff : NaN };
          let a = 3, fa = g(a);
          for (let b = 3 * 1.15; b <= maxKm; b *= 1.15) {
            const fb = g(b);
            if (fa * fb < 0) {
              let x = a, y2 = b, fx = fa;
              for (let i = 0; i < 22; i++) { const mm = (x + y2) / 2, fm = g(mm); if (fx * fm <= 0) y2 = mm; else { x = mm; fx = fm } }
              const km = (x + y2) / 2, [la, lo2] = dest(brg, km * 1000), hh = hOf(h, la, lo2), c = checkIn(ev, la, lo2, hh, body);
              if (c && Math.abs(c.diff) < 0.1) { const v = sight(la, lo2, hh); pts.push({ lat: la, lon: lo2, km, t: c.t, el: c.el, h: hh, vis: v ? v.ok : null }) }
            }
            a = b; fa = fb;
          }
        }
      }
      res.push({ rise: ev.rise, t: ev.t, pts, phase: body === 'moon' ? moonPhase(ev.t) : null, sunAlt: sun(ev.t, FUJI.lat, FUJI.lon).alt });
    }
    return res;
  }


  // ---- 標高データ（国土地理院 標高タイルから作った格子）と見通し判定 ----
  let DEM = [];
  function setDem(grids) { DEM = grids }
  function demAt(lat, lon) {
    for (const g of DEM) {
      const x = (lon - g.lon0) / g.step, y = (g.lat1 - lat) / g.step;
      if (x < 0 || y < 0 || x > g.w - 1 || y > g.h - 1) continue;
      const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(x0 + 1, g.w - 1), y1 = Math.min(y0 + 1, g.h - 1), fx = x - x0, fy = y - y0, d = g.data;
      return d[y0 * g.w + x0] * (1 - fx) * (1 - fy) + d[y0 * g.w + x1] * fx * (1 - fy) + d[y1 * g.w + x0] * (1 - fx) * fy + d[y1 * g.w + x1] * fx * fy;
    }
    return null;
  }
  const EYE = 1.6;
  // 観測者の高さ：数値ならそのまま、'g' なら地表の標高＋目の高さ
  const hOf = (h, lat, lon) => h === 'g' ? (demAt(lat, lon) ?? 0) + EYE : h;
  // 観測地点から山頂までの見通し。地球の丸みと屈折（係数 K）を含める
  // 返り値：ok（見える）、ang（観測者から見て地形が視線より何度下か。最も小さい所）、margin（そこでの高さの差 m）、at（その地点）
  function sight(lat, lon, h) {
    if (!DEM.length) return null;
    const d = toSummit(lat, lon, h).dist, Re = R / (1 - K), step = Math.max(100, d / 900);
    let worst = { ang: Infinity, margin: Infinity };
    for (let x = 500; x < d - 10000; x += step) { // 観測者のすぐ近く（500 m）と富士山そのもの（山頂から10 km）は除く
      const f = x / d, la = lat + (FUJI.lat - lat) * f, lo = lon + (FUJI.lon - lon) * f;
      const z = demAt(la, lo); if (z == null) continue;
      const m = h + (FUJI.h - h) * f - (z + x * (d - x) / (2 * Re));
      const ang = Math.atan2(m, x) / D; // 観測者から見た、視線と地形の角度の差（度）
      if (ang < worst.ang) worst = { ang, margin: m, lat: la, lon: lo, z, km: (d - x) / 1000 };
    }
    return { ok: worst.margin > 0, margin: worst.margin, ang: worst.ang, at: worst };
  }

  root.Diamond = { FUJI, toSummit, sun, moon, moonPhase, events, yearFor, lineFor, jst0, setDem, demAt, sight, EYE };
  if (typeof module !== 'undefined') module.exports = root.Diamond;
})(typeof window !== 'undefined' ? window : globalThis);
