// オフライン対応：一度開いたら、電波がなくても計算と表示ができるようにする
// ・ページ本体：まずネットから。つながらなければ保存した物
// ・計算用データ・地図ライブラリ（Leaflet）・フォント：保存した物を使い、裏で新しい物に入れ替える
// ・背景地図：見た範囲を保存（最大 1500 枚）。天気・住所検索はネットのみ
const V = 'v1', APP = 'app-' + V, TILE = 'tiles';
const CORE = ['./', 'index.html', 'i18n.js', 'diamond.js', 'manifest.webmanifest', 'icon-192.png',
  'data/dem.json', 'data/dem_fine.png', 'data/dem_wide.png', 'data/reach.json', 'data/reach.png',
  'data/land.geojson', 'data/cities.geojson', 'data/muni.json', 'lib/leaflet.js', 'lib/leaflet.css'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== APP && k !== TILE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
async function trim(c, max) { const ks = await c.keys(); for (let i = 0; i < ks.length - max; i++) await c.delete(ks[i]) }
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET') return;
  const u = new URL(q.url);
  if (/open-meteo|msearch|mreversegeocoder/.test(u.hostname)) return; // ネットのみ
  if (q.mode === 'navigate') {
    e.respondWith(fetch(q).then(r => { const k = r.clone(); caches.open(APP).then(c => c.put('index.html', k)); return r })
      .catch(() => caches.match('index.html', { ignoreSearch: true }).then(r => r || caches.match('./'))));
    return;
  }
  if (u.hostname === 'cyberjapandata.gsi.go.jp') {
    e.respondWith(caches.open(TILE).then(async c => {
      try { const r = await fetch(q); if (r.ok) { c.put(q, r.clone()); trim(c, 1500) } return r }
      catch (_) { const m = await c.match(q); if (m) return m; throw _ }
    }));
    return;
  }
  if (u.origin === location.origin || /fonts\.(googleapis|gstatic)\.com/.test(u.hostname)) {
    e.respondWith(caches.open(APP).then(async c => {
      const m = await c.match(q, { ignoreSearch: u.origin === location.origin });
      const net = fetch(q).then(r => { if (r.ok || r.type === 'opaque') c.put(q, r.clone()); return r });
      if (m) { e.waitUntil(net.catch(() => {})); return m }
      return net;
    }));
  }
});
