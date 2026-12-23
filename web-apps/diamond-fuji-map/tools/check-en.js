// 英語表示の訳し忘れを探すテスト
// 英語で主な画面を順に開き、日本語のまま残った文字を一覧にする。見つかったら終了コード 1。
// 使い方（web-apps/diamond-fuji-map で）：npm i --no-save playwright && npx playwright install chromium && node tools/check-en.js
// 地図の地名（Leaflet のラベル）・住所・自分で書いたメモ・言語の選択肢「日本語」は対象外。
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.geojson': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };

const server = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
});

// 今見えている日本語の文字と属性を集める
function grab() {
  const JP = /[ぁ-んァ-ヶ一-龠々]/, out = [];
  const skip = el => !el || el.closest('script,style,.leaflet-tooltip,.leaflet-tile-pane,.ad,.memo,#langsel,[data-noi18n]');
  const vis = el => { const d = el.closest('dialog'); if (d && !d.open) return false; if (el.closest('[hidden]')) return false; return el.getClientRects().length > 0 };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = w.nextNode())) {
    if (n.nodeType === 3) {
      const el = n.parentElement, t = n.nodeValue.trim();
      // 見出しの「英語名 (日本語名)」は、括弧の日本語を除いて調べる
      const s = t.replace(/\([^()]*\)$/, m => window.FUJI_NAMES_EN && Object.values(window.FUJI_NAMES_EN).some(v => t.startsWith(v)) ? '' : m);
      if (t && JP.test(s) && !skip(el) && vis(el)) out.push(t);
    } else if (!skip(n)) for (const a of ['placeholder', 'aria-label', 'title']) { const v = n.getAttribute(a); if (v && JP.test(v) && vis(n)) out.push(`[${a}] ${v}`) }
  }
  return out;
}

(async () => {
  await new Promise(r => server.listen(0, r));
  const base = `http://localhost:${server.address().port}/diamond-fuji-map/`;
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', geolocation: { latitude: 35.6586, longitude: 139.7016 }, permissions: ['geolocation'] });
  await ctx.addInitScript(() => {
    localStorage.setItem('diamond-fuji-lang', 'en');
    localStorage.setItem('diamond-fuji-log', JSON.stringify([{ name: '高尾山 山頂', lat: 35.6251, lon: 139.2436, h: 600, t: Date.UTC(2026, 11, 22, 7, 11), rise: false, diff: 0, day: '2026-12-22', body: 'sun', res: 'ok', memo: '' }]));
  });
  const p = await ctx.newPage(), errs = [], left = new Map();
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => r.request().url().startsWith(base.slice(0, base.indexOf('/diamond'))) ? r.continue() : r.abort());
  const look = async tag => { await p.waitForTimeout(500); for (const t of await p.evaluate(grab)) if (!left.has(t)) left.set(t, tag) };
  const step = async (tag, fn) => { try { await fn(); await look(tag) } catch (e) { errs.push(`${tag}: ${e.message.split('\n')[0]}`) } };
  const pick = async name => { await p.click('#placeb'); await p.waitForTimeout(300); const en = await p.evaluate(n => (window.FUJI_NAMES_EN || {})[n] || n, name); const s = await p.$(`#spots button:has-text("${en}")`); await s.evaluate(e => e.closest('details').open = true); await s.click(); await p.waitForTimeout(1500) };

  await p.goto(base); await p.waitForTimeout(3000);
  await step('使い方', async () => { for (let i = 0; i < 3; i++) { await look('使い方'); await p.click('#gnext') } await p.click('#guidex') });
  await step('日付から探す', async () => { await p.click('#next'); await p.waitForTimeout(2000) });
  await step('ポップアップ', async () => { await p.click('#sum button[data-i="0"]'); await p.waitForTimeout(800) });
  await step('見え方', async () => { await p.click('#spinfo .acts button >> nth=0'); await p.waitForTimeout(1500); await p.$eval('#pv', e => e.scrollTop = e.scrollHeight) });
  await step('方角ガイド', async () => { await p.click('#pvcmp'); await p.waitForTimeout(500) });
  await step('カレンダー登録', async () => { await p.click('#cmpx'); await p.click('#pvcal'); await p.waitForTimeout(500) });
  await step('近くで見られる日', async () => { await p.click('#calx'); await p.click('#pvx'); await p.click('#nbday'); await p.waitForTimeout(4000) });
  await step('カレンダー', async () => { await p.click('#nbx'); await p.click('#dateb'); await p.waitForTimeout(2500) });
  await step('メニュー', async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(300); await p.click('#menub'); await p.waitForTimeout(400) });
  await step('撮影記録', async () => { await p.click('#logb'); await p.waitForTimeout(500) });
  await step('このマップについて', async () => { await p.click('#logx'); await p.click('#menub'); await p.click('#infob'); await p.waitForTimeout(300) });
  await step('場所を選ぶ', async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(300); if (await p.isVisible('#menu')) await p.click('#menux'); await p.click('#t-place'); await p.click('#placeb'); await p.waitForTimeout(500) });
  await step('場所から探す（太陽）', async () => { await p.keyboard.press('Escape'); await pick('三伏峠小屋'); await p.$eval('#geo .vmore', e => e.open = true) });
  await step('場所から探す（月）', async () => { await p.click('label:has(#b-moon)'); await p.waitForTimeout(1500) });
  await step('見えない場所', async () => { await pick('二子玉川公園'); await p.$eval('#geo .vmore', e => e.open = true) });

  await b.close(); server.close();
  for (const [t, tag] of left) console.log(`${tag}\t${t}`);
  for (const e of errs) console.log(`エラー\t${e}`);
  console.log(left.size || errs.length ? `日本語のまま ${left.size} 件・エラー ${errs.length} 件` : '訳し忘れはありません');
  process.exit(left.size || errs.length ? 1 : 0);
})();
