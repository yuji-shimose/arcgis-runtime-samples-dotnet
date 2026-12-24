// 更新のときのテスト：古い版を開いたことがあるブラウザに新しい版が届いても、正しく動くかを調べる
// 古い版を開いて Service Worker に保存させる → サーバーの中身を新しい版に入れ替える → 読み直す → 主なボタンを押す。
// GitHub Pages と同じく「10分は一時保存してよい」（Cache-Control: max-age=600）と ETag を返すので、
// ブラウザの一時保存に古いファイルが残る場合も再現できる。問題があれば終了コード 1。
// 使い方（web-apps/diamond-fuji-map で）：node tools/check-update.js [古い版] [新しい版]
//   古い版：git のコミット（省略時は環境変数 BASE_REF、なければ HEAD~1）
//   新しい版：git のコミット（省略時は今のファイル）
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const APP = path.join(__dirname, '..'), REPO = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: APP }).toString().trim();
const SUB = path.relative(REPO, APP).split(path.sep).join('/');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.geojson': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };

// コミットの中身を一時フォルダに取り出す
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fuji-update-'));
function extract(ref, name) {
  const d = path.join(tmp, name); fs.mkdirSync(d);
  const tar = execFileSync('git', ['archive', '--format=tar', ref, SUB], { cwd: REPO, maxBuffer: 1 << 30 });
  execFileSync('tar', ['-x', '-C', d], { input: tar });
  return path.join(d, SUB);
}
const oldRef = process.argv[2] || process.env.BASE_REF || 'HEAD~1', newRef = process.argv[3] || '';
const OLD = extract(oldRef, 'old'), NEW = newRef ? extract(newRef, 'new') : APP;
const newV = +(fs.readFileSync(path.join(NEW, 'diamond.js'), 'utf8').match(/\bV: (\d+)/) || [])[1] || null;
let root = OLD;

const server = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (!p.startsWith('/diamond-fuji-map/')) { r.writeHead(404); r.end(); return }
  p = p.slice('/diamond-fuji-map/'.length); if (p === '' || p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return }
  const body = fs.readFileSync(f), tag = '"' + crypto.createHash('sha1').update(body).digest('hex') + '"';
  const h = { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600', etag: tag };
  if (q.headers['if-none-match'] === tag) { r.writeHead(304, h); r.end(); return }
  r.writeHead(200, h); r.end(body);
});

(async () => {
  await new Promise(r => server.listen(0, r));
  const origin = `http://localhost:${server.address().port}`, base = origin + '/diamond-fuji-map/';
  const b = await chromium.launch(), fails = [];
  console.log(`古い版 ${oldRef} → 新しい版 ${newRef || '今のファイル'}（計算ファイルの版 ${newV ?? 'なし'}）`);
  for (const [lang, w, h] of [['ja', 1280, 800], ['en', 390, 844]]) {
    root = OLD;
    const tag = `${lang} ${w}x${h}`, bad = m => { fails.push(`${tag}: ${m}`); console.log(`  ✗ ${m}`) }, ok = m => console.log(`  ✓ ${m}`);
    console.log(tag);
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(l => { localStorage.setItem('diamond-fuji-guide', '1'); localStorage.setItem('diamond-fuji-lang', l) }, lang);
    await ctx.route('**/*', r => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    const p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    const settle = async () => { await p.waitForLoadState('load'); await p.waitForTimeout(2500); await p.waitForLoadState('load'); await p.waitForTimeout(1500) };
    try {
      // 1. 古い版を開き、Service Worker に保存させる
      await p.goto(base); await settle();
      await p.waitForFunction(() => navigator.serviceWorker?.controller || !navigator.serviceWorker, null, { timeout: 15000 }).catch(() => {});
      await p.reload(); await settle();
      const ctl = await p.evaluate(() => !!navigator.serviceWorker?.controller);
      ok(`古い版を開いた（Service Worker ${ctl ? 'あり' : 'なし'}）`);
      errs.length = 0;
      // 2. 新しい版に入れ替えて、1回読み直す（ページが自分で読み直すことがあるので、落ち着くまで待つ）
      root = NEW;
      await p.reload(); await settle();
      const v = await p.evaluate(() => window.Diamond?.V ?? null);
      if (newV == null) ok('計算ファイルの版の印がない版なので、版の確認は省略');
      else if (v !== newV) bad(`読み直したあとも計算ファイルが古い（版 ${v}、新しい版は ${newV}）`); else ok(`計算ファイルが新しい版になった（版 ${v}）`);
      // 3. 主なボタン
      await p.click('#t-place'); await p.waitForTimeout(800);
      if (await p.getAttribute('#t-place', 'aria-selected') !== 'true') bad('「場所から日付を探す」に切り替わらない');
      await p.click('#t-date'); await p.waitForTimeout(2000);
      if (await p.getAttribute('#t-date', 'aria-selected') !== 'true') bad('「日付から場所を探す」に切り替わらない');
      else if (!(await p.textContent('#sum')).trim()) bad('「日付から場所を探す」の結果が出ない'); else ok('日付から場所を探す');
      await p.click('#t-place'); await p.waitForTimeout(500);
      await p.click('#placeb'); await p.waitForTimeout(400);
      const s = await p.$('#spots details button');
      if (s) { await s.evaluate(e => { const d = e.closest('details'); if (d) d.open = true }); await s.click(); await p.waitForTimeout(2000) }
      if (!(await p.textContent('#geo').catch(() => '')).trim()) bad('「場所から日付を探す」で地点を選んでも結果が出ない'); else ok('場所から日付を探す');
      if (errs.length) bad('画面のエラー：' + [...new Set(errs)].slice(0, 3).join(' / ')); else ok('画面のエラーなし');
      // 4. 電波なしでも新しい版で開けるか
      errs.length = 0;
      await ctx.setOffline(true); await p.reload({ waitUntil: 'domcontentloaded' }); await settle();
      const v2 = await p.evaluate(() => window.Diamond?.V ?? null);
      if (!(await p.textContent('#sum').catch(() => '')).trim() && !(await p.textContent('#geo').catch(() => '')).trim()) bad('電波なしで開けない');
      else if (newV != null && v2 !== newV) bad(`電波なしで開くと計算ファイルが古い（版 ${v2}）`);
      else if (errs.length) bad('電波なしでのエラー：' + [...new Set(errs)].slice(0, 3).join(' / '));
      else ok('電波なしでも開ける');
    } catch (e) { bad('テストが止まった：' + e.message.split('\n')[0]) }
    await ctx.close();
  }
  await b.close(); server.close(); fs.rmSync(tmp, { recursive: true, force: true });
  console.log(fails.length ? `問題 ${fails.length} 件` : '更新しても問題なく動きます');
  process.exit(fails.length ? 1 : 0);
})();
