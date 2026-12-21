// 「1年を通して見えない地域」（地図のグレー表示）の格子 PNG を作る
// 使い方: npm i pngjs && node build-reach.js   （先に build-dem.js で ../data/dem_*.png を作っておく）
// 出力: ../data/reach.png, ../data/reach.json
//
// 各マス（約1 km四方）の中の 5×5 点（地面＋目の高さ）について、次の2つを調べる
// （山頂などマスの中の一部からでも見えれば、グレーにしない）
//  1. 富士山頂の方向（方位・見かけの高度）に、太陽・月が来ることがあるか
//     その方向の赤緯 δ を求め、太陽は |δ| ≤ 23.44°＋0.5°（太陽の半径と、山頂をかすめる日の許容）、
//     月は |δ| ≤ 28.7°（最大の赤緯）＋1.5°（視差と、山頂をかすめる日の許容）以内なら来る
//  2. 手前の地形で山頂が隠れないか（diamond.js の sight）
// PNG の赤＝太陽が見えることがある（255）／ない（0）、緑＝月、透明＝計算の範囲外（富士山から 250 km 超）
// 行はメルカトル図法の y で等間隔（Leaflet の imageOverlay でそのまま重ねられる）
const path = require('path'), fs = require('fs'), { PNG } = require('pngjs');
const DATA = path.join(__dirname, '..', 'data');
const Diamond = require(path.join(__dirname, '..', 'diamond.js'));

const meta = JSON.parse(fs.readFileSync(DATA + '/dem.json', 'utf8'));
Diamond.setDem(meta.map(g => {
  const p = PNG.sync.read(fs.readFileSync(DATA + '/' + g.name + '.png')), a = new Uint16Array(g.w * g.h);
  for (let i = 0; i < a.length; i++) a[i] = p.data[i * 4] * 256 + p.data[i * 4 + 1];
  return { ...g, data: a };
}));

const D = Math.PI / 180, F = Diamond.FUJI, MAXKM = 250;
const LON0 = 136.2, LON1 = 141.3, LAT0 = 33.4, LAT1 = 37.4, W = 408;
const my = lat => Math.log(Math.tan(Math.PI / 4 + lat * D / 2));
const lat = y => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / D;
const Y0 = my(LAT1), Y1 = my(LAT0), H = Math.round(W * (Y0 - Y1) / ((LON1 - LON0) * D));
const refr = a => { const h = Math.max(a, -1.5); return 1.02 / Math.tan((h + 10.3 / (h + 5.11)) * D) / 60 };
const LIM = { sun: 23.44 + 0.5, moon: 28.7 + 1.5 };

function point(la, lo) {
  const h = Math.max(0, Diamond.demAt(la, lo) ?? 0) + Diamond.EYE;
  const s = Diamond.toSummit(la, lo, h), a = (s.el - refr(s.el)) * D, A = s.az * D, p = la * D;
  const dec = Math.abs(Math.asin(Math.sin(p) * Math.sin(a) + Math.cos(p) * Math.cos(a) * Math.cos(A)) / D);
  let sun = dec <= LIM.sun, moon = dec <= LIM.moon;
  if (sun || moon) { const v = Diamond.sight(la, lo, h); if (v && !v.ok) sun = moon = false }
  return [sun, moon];
}

function reach(la, lo, dla, dlo) {
  const km = Math.hypot((la - F.lat) * 111.2, (lo - F.lon) * 111.2 * Math.cos(F.lat * D));
  if (km > MAXKM) return null;
  if (km < 3) return [true, true];
  // マスの中の 5×5 点のどれか1つからでも見えれば、見える
  let sun = false, moon = false;
  for (let u = -2; u <= 2 && !(sun && moon); u++) for (let v = -2; v <= 2 && !(sun && moon); v++) {
    const r = point(la + u * dla / 5, lo + v * dlo / 5);
    sun = sun || r[0]; moon = moon || r[1];
  }
  return [sun, moon];
}

const png = new PNG({ width: W, height: H });
let n = [0, 0, 0];
for (let j = 0; j < H; j++) {
  const la = lat(Y0 - (j + 0.5) * (Y0 - Y1) / H), dla = lat(Y0 - j * (Y0 - Y1) / H) - lat(Y0 - (j + 1) * (Y0 - Y1) / H);
  for (let i = 0; i < W; i++) {
    const lo = LON0 + (i + 0.5) * (LON1 - LON0) / W, r = reach(la, lo, dla, (LON1 - LON0) / W), o = (j * W + i) * 4;
    png.data[o + 3] = r ? 255 : 0;
    if (r) { png.data[o] = r[0] ? 255 : 0; png.data[o + 1] = r[1] ? 255 : 0; n[0]++; if (r[0]) n[1]++; if (r[1]) n[2]++ }
  }
  if (j % 50 === 0) console.log('row', j, '/', H);
}
fs.writeFileSync(DATA + '/reach.png', PNG.sync.write(png));
fs.writeFileSync(DATA + '/reach.json', JSON.stringify({ south: LAT0, west: LON0, north: LAT1, east: LON1, w: W, h: H, maxKm: MAXKM }));
console.log('reach.png', W, 'x', H, 'cells', n[0], 'sun', n[1], 'moon', n[2]);
