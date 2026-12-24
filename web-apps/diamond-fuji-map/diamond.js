// ダイヤモンド富士（太陽）・パール富士（月）の計算
// 太陽：天文年鑑の簡易式（精度 約0.01°）
// 月：Meeus『Astronomical Algorithms』47章の式（精度 約0.003°）。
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

  // 月の地心位置：黄経・黄緯（度、その日の平均春分点）、距離（地球半径）
  // Meeus『Astronomical Algorithms』47章（ELP-2000/82 の主な項。精度 約0.003°）
  const LR = [ // D, M, M', F, 黄経の係数, 距離の係数
    [0,0,1,0,6288774,-20905355],[2,0,-1,0,1274027,-3699111],[2,0,0,0,658314,-2955968],[0,0,2,0,213618,-569925],[0,1,0,0,-185116,48888],
    [0,0,0,2,-114332,-3149],[2,0,-2,0,58793,246158],[2,-1,-1,0,57066,-152138],[2,0,1,0,53322,-170733],[2,-1,0,0,45758,-204586],
    [0,1,-1,0,-40923,-129620],[1,0,0,0,-34720,108743],[0,1,1,0,-30383,104755],[2,0,0,-2,15327,10321],[0,0,1,2,-12528,0],
    [0,0,1,-2,10980,79661],[4,0,-1,0,10675,-34782],[0,0,3,0,10034,-23210],[4,0,-2,0,8548,-21636],[2,1,-1,0,-7888,24208],
    [2,1,0,0,-6766,30824],[1,0,-1,0,-5163,-8379],[1,1,0,0,4987,-16675],[2,-1,1,0,4036,-12831],[2,0,2,0,3994,-10445],
    [4,0,0,0,3861,-11650],[2,0,-3,0,3665,14403],[0,1,-2,0,-2689,-7003],[2,0,-1,2,-2602,0],[2,-1,-2,0,2390,10056],
    [1,0,1,0,-2348,6322],[2,-2,0,0,2236,-9884],[0,1,2,0,-2120,5751],[0,2,0,0,-2069,0],[2,-2,-1,0,2048,-4950],
    [2,0,1,-2,-1773,4130],[2,0,0,2,-1595,0],[4,-1,-1,0,1215,-3958],[0,0,2,2,-1110,0],[3,0,-1,0,-892,3258],
    [2,1,1,0,-810,2616],[4,-1,-2,0,759,-1897],[0,2,-1,0,-713,-2117],[2,2,-1,0,-700,2354],[2,1,-2,0,691,0],
    [2,-1,0,-2,596,0],[4,0,1,0,549,-1423],[0,0,4,0,537,-1117],[4,-1,0,0,520,-1571],[1,0,-2,0,-487,-1739],
    [2,1,0,-2,-399,0],[0,0,2,-2,-381,-4421],[1,1,1,0,351,0],[3,0,-2,0,-340,0],[4,0,-3,0,330,0],
    [2,-1,2,0,327,0],[0,2,1,0,-323,1165],[1,1,-1,0,299,0],[2,0,3,0,294,0],[2,0,-1,-2,0,8752]];
  const LB = [ // D, M, M', F, 黄緯の係数
    [0,0,0,1,5128122],[0,0,1,1,280602],[0,0,1,-1,277693],[2,0,0,-1,173237],[2,0,-1,1,55413],[2,0,-1,-1,46271],
    [2,0,0,1,32573],[0,0,2,1,17198],[2,0,1,-1,9266],[0,0,2,-1,8822],[2,-1,0,-1,8216],[2,0,-2,-1,4324],
    [2,0,1,1,4200],[2,1,0,-1,-3359],[2,-1,-1,1,2463],[2,-1,0,1,2211],[2,-1,-1,-1,2065],[0,1,-1,-1,-1870],
    [4,0,-1,-1,1828],[0,1,0,1,-1794],[0,0,0,3,-1749],[0,1,-1,1,-1565],[1,0,0,1,-1491],[0,1,1,1,-1475],
    [0,1,1,-1,-1410],[0,1,0,-1,-1344],[1,0,0,-1,-1335],[0,0,3,1,1107],[4,0,0,-1,1021],[4,0,-1,1,833],
    [0,0,1,-3,777],[4,0,-2,1,671],[2,0,0,-3,607],[2,0,2,-1,596],[2,-1,1,-1,491],[2,0,-2,1,-451],
    [0,0,3,-1,439],[2,0,2,1,422],[2,0,-3,-1,421],[2,1,-1,1,-366],[2,1,0,1,-351],[4,0,0,1,331],
    [2,-1,1,1,315],[2,-2,0,-1,302],[0,0,1,3,-283],[2,1,1,-1,-229],[1,1,0,-1,223],[1,1,0,1,223],
    [0,1,-2,-1,-220],[2,1,-1,-1,-220],[1,0,1,1,-185],[2,-1,-2,-1,181],[0,1,2,1,-177],[4,0,-2,-1,176],
    [4,-1,-1,-1,166],[1,0,1,-1,-164],[4,0,1,-1,132],[1,0,-1,-1,-119],[4,-1,0,-1,115],[2,-2,0,1,107]];
  const DT = 69 / 86400; // 地球時と世界時の差（ΔT、約69秒）
  function moonEcl(n) {
    const T = (n + DT) / 36525, T2 = T * T, T3 = T2 * T, T4 = T3 * T;
    const Lp = rev(218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841 - T4 / 65194000);
    const Dd = rev(297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868 - T4 / 113065000) * D;
    const Ms = rev(357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000) * D;
    const Mm = rev(134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699 - T4 / 14712000) * D;
    const Fm = rev(93.2720950 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000 + T4 / 863310000) * D;
    const A1 = (119.75 + 131.849 * T) * D, A2 = (53.09 + 479264.290 * T) * D, A3 = (313.45 + 481266.484 * T) * D;
    const Ec = 1 - 0.002516 * T - 0.0000074 * T2, ef = m => m === 0 ? 1 : Math.abs(m) === 1 ? Ec : Ec * Ec;
    let sl = 0, sr = 0, sb = 0;
    for (const [d, m, mp, f, l, r] of LR) { const x = d * Dd + m * Ms + mp * Mm + f * Fm, e = ef(m); sl += l * e * Math.sin(x); sr += r * e * Math.cos(x) }
    for (const [d, m, mp, f, b] of LB) sb += b * ef(m) * Math.sin(d * Dd + m * Ms + mp * Mm + f * Fm);
    const L = Lp * D;
    sl += 3958 * Math.sin(A1) + 1962 * Math.sin(L - Fm) + 318 * Math.sin(A2);
    sb += -2235 * Math.sin(L) + 382 * Math.sin(A3) + 175 * Math.sin(A1 - Fm) + 175 * Math.sin(A1 + Fm) + 127 * Math.sin(L - Mm) - 115 * Math.sin(L + Mm);
    return { lon: rev(Lp + sl / 1e6), lat: sb / 1e6, r: (385000.56 + sr / 1000) * 1000 / A };
  }
  // 月の地心位置（ECEF、m）
  // 赤道座標（m）。計算が重いので10分ごとの値を覚えておき、その間は3次式で補う（誤差は1 m 未満）
  function moonEqAt(n) {
    const m = moonEcl(n), eps = (23.4392911 - 0.0130042 * n / 36525) * D, L = m.lon * D, B = m.lat * D, rr = m.r * A;
    const x = rr * Math.cos(B) * Math.cos(L), y0 = rr * Math.cos(B) * Math.sin(L), z0 = rr * Math.sin(B);
    return [x, y0 * Math.cos(eps) - z0 * Math.sin(eps), y0 * Math.sin(eps) + z0 * Math.cos(eps)];
  }
  const MSTEP = 1 / 144, mGrid = new Map();
  const mNode = i => { let v = mGrid.get(i); if (!v) { if (mGrid.size > 20000) mGrid.clear(); v = moonEqAt(i * MSTEP); mGrid.set(i, v) } return v };
  function moonEq(n) {
    const u = n / MSTEP, i = Math.floor(u), f = u - i;
    const p0 = mNode(i - 1), p1 = mNode(i), p2 = mNode(i + 1), p3 = mNode(i + 2);
    const w0 = -f * (f - 1) * (f - 2) / 6, w1 = (f + 1) * (f - 1) * (f - 2) / 2, w2 = -(f + 1) * f * (f - 2) / 2, w3 = (f + 1) * f * (f - 1) / 6;
    return [0, 1, 2].map(k => w0 * p0[k] + w1 * p1[k] + w2 * p2[k] + w3 * p3[k]);
  }
  function moonEcef(n) {
    const [x, y, z] = moonEq(n);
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
    // 方位は時刻にほぼ比例して変わるので、直線で見当をつけて挟み込む（Illinois 法。二分法より速く、精度は同じ 1 ms 以内）
    let t = a, side = 0;
    for (let i = 0; i < 40 && b - a > 1; i++) {
      t = (a * fb - b * fa) / (fb - fa);
      if (!(t > a && t < b)) t = (a + b) / 2;
      const ft = f(t);
      if (ft === 0) { a = b = t; break }
      if (ft < 0) { a = t; fa = ft; if (side === -1) fb /= 2; side = -1 } else { b = t; fb = ft; if (side === 1) fa /= 2; side = 1 }
    }
    t = (a + b) / 2;
    const alt = BODY[body](t, lat, lon, h).alt;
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

  // ある1日だけの候補（yearFor と同じ判定を、前後の日だけ計算して行う。速い）
  //  同じ年の中だけで前後を比べる点も yearFor と同じ
  const dayCache = new Map();
  function recsOn(lat, lon, h, y, m, d, body, s, rise) {
    const k = [lat, lon, h, body, y, m, d].join();
    let r = dayCache.get(k);
    if (!r) {
      r = [];
      for (const ev of events(jst0(y, m, d), body)) {
        if (ev.rise !== rise) continue;
        const c = checkIn(ev, lat, lon, h, body, s);
        if (c) r.push({ y, m, d, ...c });
      }
      if (dayCache.size > 30000) dayCache.clear();
      dayCache.set(k, r);
    }
    return r;
  }
  function dayFor(lat, lon, h, y, m, d, body = 'sun', maxMoon = 1.0) {
    const s = toSummit(lat, lon, h), rise = s.az < 180, tol = body === 'sun' ? 0.27 : maxMoon;
    const all = [];
    for (const k of [-1, 0, 1]) {
      const t = new Date(Date.UTC(y, m - 1, d + k));
      if (t.getUTCFullYear() !== y) continue;
      for (const r of recsOn(lat, lon, h, y, t.getUTCMonth() + 1, t.getUTCDate(), body, s, rise)) all.push({ r, me: k === 0 });
    }
    let best = null;
    all.forEach(({ r, me }, i) => {
      let keep = Math.abs(r.diff) <= tol;
      if (body === 'sun') for (const j of [i - 1, i + 1]) {
        const o = all[j]?.r; if (!o) continue;
        const [p, q] = j < i ? [o, r] : [r, o];
        if (q.t - p.t < 1.5 * DAY && Math.sign(q.diff) !== Math.sign(p.diff) && Math.abs(q.diff - p.diff) < 3
          && (j < i ? Math.abs(p.diff) >= Math.abs(q.diff) : Math.abs(p.diff) <= Math.abs(q.diff))) keep = true;
      }
      if (me && keep && (!best || Math.abs(r.diff) < Math.abs(best.diff))) best = r;
    });
    return best;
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

  // V：index.html が求める版。足りなければ index.html が古い保存を消して読み直す
  root.Diamond = { V: 2, FUJI, toSummit, sun, moon, moonPhase, events, yearFor, dayFor, lineFor, jst0, setDem, demAt, sight, EYE };
  if (typeof module !== 'undefined') module.exports = root.Diamond;
})(typeof window !== 'undefined' ? window : globalThis);
