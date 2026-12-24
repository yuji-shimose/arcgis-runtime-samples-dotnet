// 有名な地点ごとのページを作る（検索で「○○ ダイヤモンド富士 時刻」を探す人向け）
// 地図と同じ計算（diamond.js）で、作った日から1年の見られる日・時刻を書き出す。
//   spots/index.html, spots/<地点>/index.html（日本語）、spots/en/...（英語）、sitemap.xml
// 公開のたび（と毎月1回）に GitHub Actions で作り直す（.github/workflows/pages.yml）。作った物はリポジトリに入れない。
// 使い方（web-apps/diamond-fuji-map で）：node tools/build-spots.js
const fs = require('fs'), path = require('path');
const Dm = require('../diamond.js');
const APP = path.join(__dirname, '..'), OUT = path.join(APP, 'spots');
const SITE = 'https://yuji-shimose.github.io/diamond-fuji-map/diamond-fuji-map/';
const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8'), i18n = fs.readFileSync(path.join(APP, 'i18n.js'), 'utf8');
const SPOTS = Function('return ' + html.match(/const SPOTS=(\[.*?\]);\n/s)[1])();
const NAMES_EN = JSON.parse(i18n.match(/const NAMES_EN = (\{.*?\});/)[1]);
const grpEn = g => (i18n.match(new RegExp(`'${g.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}': '([^']+)'`)) || [])[1] || g;

const NOW = Date.now(), END = NOW + 366 * 864e5, J = t => new Date(t + 9 * 3600e3);
const TODAY = (d => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - 9 * 3600e3)(J(NOW)); // 日本時間の今日の0時
const WDJ = '日月火水木金土', WDE = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const hm = t => { const d = J(t); return `${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, '0')}` };
const dJa = (t, y = true) => { const d = J(t); return `${y ? d.getUTCFullYear() + '年' : ''}${d.getUTCMonth() + 1}月${d.getUTCDate()}日（${WDJ[d.getUTCDay()]}）` };
const dEn = (t, y = true) => { const d = J(t); return `${WDE[d.getUTCDay()]}, ${MS[d.getUTCMonth()]} ${d.getUTCDate()}${y ? ', ' + d.getUTCFullYear() : ''}` };
const ymd = t => J(t).toISOString().slice(0, 10);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const DIRJ = ['北', '北北東', '北東', '東北東', '東', '東南東', '南東', '南南東', '南', '南南西', '南西', '西南西', '西', '西北西', '北西', '北北西'];
const DIRE = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const dir = (az, en) => (en ? DIRE : DIRJ)[Math.round(az / 22.5) % 16];
const slug = (s, used) => { let b = s.toLowerCase().replace(/\bmt\.\s*/g, 'mt-').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'spot', k = b, i = 2; while (used.has(k)) k = `${b}-${i++}`; used.add(k); return k };

// 地点ごとの、これから1年の見られる日
function calc(lat, lon, h) {
  const y0 = J(NOW).getUTCFullYear(), out = { sun: [], moon: [] };
  for (const body of ['sun', 'moon']) for (const y of [y0, y0 + 1]) for (const g of Dm.yearFor(lat, lon, h, y, body)) {
    if (body === 'sun') {
      const days = g.days.filter(d => d.t >= TODAY && d.t <= END); if (!days.length) continue;
      out.sun.push({ best: days.includes(g.best) ? g.best : days.reduce((a, b) => Math.abs(a.diff) <= Math.abs(b.diff) ? a : b), days });
    } else {
      const b = g.best; if (b.t < TODAY || b.t > END) continue;
      if (b.phase.illum < 0.05 || b.sunAlt >= 0) continue; // 細すぎる月・昼間の月は除く（地図の初期設定と同じ）
      out.moon.push(b);
    }
  }
  return out;
}

const used = new Set(), all = [];
for (const [grp, list] of SPOTS) for (const [name, lat, lon, h] of list) {
  const en = NAMES_EN[name] || name, s = Dm.toSummit(lat, lon, h);
  all.push({ grp, name, en, lat, lon, h, slug: slug(en, used), s, ev: calc(lat, lon, h) });
}

const CSS = `:root{color-scheme:light dark;--bg:light-dark(#fff,#121416);--ink:light-dark(#1a1c1e,#eef0f2);--mute:light-dark(#5f6670,#a4abb5);--line:light-dark(#dde1e6,#30353b);--top:#e8552d;--panel:light-dark(#f6f7f9,#1b1e22)}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.7 "Zen Kaku Gothic New",system-ui,-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif}
header{background:var(--top);color:#fff;padding:10px 16px}header a{color:#fff;text-decoration:none;font-weight:700}
main{max-width:760px;margin:0 auto;padding:12px 16px 40px}h1{font-size:24px;line-height:1.4;margin:16px 0 6px}h2{font-size:19px;margin:28px 0 8px;padding-bottom:4px;border-bottom:2px solid var(--line)}
h3{font-size:16px;margin:18px 0 6px}.crumb{font-size:13px;color:var(--mute)}.crumb a{color:inherit}.lead{margin:6px 0 12px}
.facts{display:grid;grid-template-columns:auto 1fr;gap:2px 14px;margin:10px 0;padding:10px 14px;background:var(--panel);border-radius:10px;font-size:14px}.facts dt{color:var(--mute)}.facts dd{margin:0}
.go{display:block;text-align:center;margin:16px 0;padding:12px;border-radius:10px;background:var(--top);color:#fff;font-weight:700;text-decoration:none}
table{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}th{font-weight:500;color:var(--mute);text-align:left;padding:6px 4px;border-bottom:1px solid var(--line)}td{padding:7px 4px;border-bottom:1px solid var(--line);vertical-align:top}
td small{display:block;color:var(--mute);font-size:12px}.none{color:var(--mute)}.note{font-size:13px;color:var(--mute)}
ul.sl{list-style:none;padding:0;margin:0;display:grid;gap:6px}ul.sl a{display:block;padding:8px 12px;border:1px solid var(--line);border-radius:8px;text-decoration:none;color:var(--ink)}ul.sl small{display:block;color:var(--mute);font-size:13px}
footer{max-width:760px;margin:0 auto;padding:16px;font-size:12px;color:var(--mute)}footer a{color:inherit}`;

function page({ lang, title, desc, url, alt, altRel, R, body, ld }) {
  const en = lang === 'en';
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#e8552d">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="${en ? 'en' : 'ja'}" href="${url}"><link rel="alternate" hreflang="${en ? 'ja' : 'en'}" href="${alt}">
<link rel="icon" href="${R}icon.svg" type="image/svg+xml">
<meta property="og:type" content="article"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${SITE}og.jpg"><meta name="twitter:card" content="summary_large_image">
<script src="${R}count.js"></script>
${ld ? `<script type="application/ld+json">${JSON.stringify(ld)}</script>` : ''}
<style>${CSS}</style>
</head>
<body>
<header><a href="${R}${en ? '?lang=en' : ''}">${en ? 'Diamond Fuji & Pearl Fuji Map' : 'ダイヤモンド富士・パール富士マップ'}</a></header>
<main>
${body}
</main>
<footer>${en
    ? `Calculated on ${dEn(NOW)} with the same method as the map (sun and moon positions, earth curvature and atmospheric refraction). Times can shift by a few minutes with weather and air conditions; trees, buildings and clouds are not considered. <a href="${altRel}">日本語</a>`
    : `${dJa(NOW)}に、地図と同じ方法（太陽・月の位置、地球の丸み、大気の屈折）で計算しました。天気や空気の状態で数分ずれることがあります。手前の木や建物、雲は考えていません。<a href="${altRel}">English</a>`}</footer>
</body>
</html>
`;
}

const mapUrl = (p, body, en, R) => `${R}?m=place&p=${p.lat.toFixed(5)},${p.lon.toFixed(5)}&h=${p.h}&n=${encodeURIComponent(p.name)}&b=${body}${en ? '&lang=en' : ''}`;
const spotUrl = (p, en) => `${SITE}spots/${en ? 'en/' : ''}${p.slug}/`;
const spotRel = (p, en, R) => `${R}spots/${en ? 'en/' : ''}${p.slug}/`;
const evName = (rise, body, en) => en ? (body === 'sun' ? (rise ? 'Sunrise' : 'Sunset') : (rise ? 'Moonrise' : 'Moonset')) : (body === 'sun' ? (rise ? '日の出' : '日の入り') : (rise ? '月の出' : '月の入り'));
const nextOf = p => [...p.ev.sun.map(g => ({ t: g.best.t, body: 'sun', r: g.best })), ...p.ev.moon.map(b => ({ t: b.t, body: 'moon', r: b }))].filter(x => x.t >= NOW).sort((a, b) => a.t - b.t);

function spotPage(p, en) {
  const R = en ? '../../../' : '../../';
  const nm = en ? p.en : p.name, grp = en ? grpEn(p.grp) : p.grp, km = (p.s.dist / 1000).toFixed(0), rise = p.s.az < 180;
  const sunRows = p.ev.sun.map(g => {
    const a = g.days[0], z = g.days[g.days.length - 1];
    const period = g.days.length > 1 ? (en ? `${dEn(a.t)} – ${dEn(z.t, false)}` : `${dJa(a.t)}〜${dJa(z.t, false)}`) : (en ? dEn(a.t) : dJa(a.t));
    const each = g.days.map(d => `${en ? `${MS[J(d.t).getUTCMonth()]} ${J(d.t).getUTCDate()}` : `${J(d.t).getUTCDate()}日`} ${hm(d.t)}${d === g.best ? ' ★' : ''}`).join(en ? ', ' : '・');
    return `<tr><td>${period}<small>${each}</small></td><td>${evName(g.best.rise, 'sun', en)} ${hm(g.best.t)}</td></tr>`;
  }).join('');
  const moonRows = p.ev.moon.map(b => `<tr><td>${en ? dEn(b.t) : dJa(b.t)}</td><td>${evName(b.rise, 'moon', en)} ${hm(b.t)}</td><td>${Math.round(b.phase.illum * 100)}%</td></tr>`).join('');
  const nx = nextOf(p)[0], sib = all.filter(q => q.grp === p.grp && q !== p);
  const firstSun = p.ev.sun[0];
  const desc = en
    ? `When to see Diamond Fuji and Pearl Fuji from ${nm} (${km} km from Mt. Fuji, ${p.h} m): ${firstSun ? `next Diamond Fuji ${dEn(firstSun.best.t)} around ${hm(firstSun.best.t)}` : 'dates and times for the coming year'}. Calculated dates and times for the next 12 months.`
    : `${nm}（富士山から${km} km・標高${p.h} m）でダイヤモンド富士・パール富士が見られる日と時刻。${firstSun ? `次のダイヤモンド富士は${dJa(firstSun.best.t)} ${hm(firstSun.best.t)}ごろ（${evName(firstSun.best.rise, 'sun')}）。` : ''}これから1年の日付・時刻を計算しています。`;
  const y0 = J(NOW).getUTCFullYear();
  const title = en ? `Diamond Fuji & Pearl Fuji from ${nm}: dates and times ${y0}–${y0 + 1}` : `${nm}のダイヤモンド富士・パール富士 ${y0}〜${y0 + 1}年の日時`;
  const body = `<p class="crumb"><a href="${R}spots/${en ? 'en/' : ''}">${en ? 'All spots' : '地点の一覧'}</a> › ${esc(grp)}</p>
<h1>${esc(title)}</h1>
<p class="lead">${en
    ? `From ${esc(nm)}, Mt. Fuji's summit is ${km} km away to the ${dir(p.s.az, true)} (bearing ${p.s.az.toFixed(1)}°), ${p.s.el.toFixed(2)}° above the horizon. The ${rise ? 'rising' : 'setting'} sun or moon can line up with the summit.`
    : `${esc(nm)}から見ると、富士山の山頂は${dir(p.s.az)}（方位 ${p.s.az.toFixed(1)}°）の${km} km先、${p.s.el.toFixed(2)}°の高さにあります。${rise ? '昇る' : '沈む'}太陽や月が山頂に重なります。`}</p>
${nx ? `<p><b>${en ? 'Next: ' : '次に見られる日：'}</b>${en ? dEn(nx.t) : dJa(nx.t)} ${evName(nx.r.rise, nx.body, en)} ${hm(nx.t)}${en ? ` (${nx.body === 'sun' ? 'Diamond Fuji' : 'Pearl Fuji'})` : `（${nx.body === 'sun' ? 'ダイヤモンド富士' : 'パール富士'}）`}</p>` : ''}
<dl class="facts"><dt>${en ? 'Area' : '地域'}</dt><dd>${esc(grp)}</dd><dt>${en ? 'Position' : '位置'}</dt><dd>${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}</dd><dt>${en ? 'Elevation' : '標高'}</dt><dd>${p.h} m</dd><dt>${en ? 'To Mt. Fuji' : '富士山まで'}</dt><dd>${km} km${en ? ' · ' : '・'}${dir(p.s.az, en)}</dd></dl>
<a class="go" href="${mapUrl(p, 'sun', en, R)}">${en ? 'Open in the map (view preview, weather, compass)' : '地図で開く（見え方・天気・方角ガイド）'}</a>
<h2>${en ? 'Diamond Fuji (sun)' : 'ダイヤモンド富士（太陽）'}</h2>
${sunRows ? `<table><thead><tr><th>${en ? 'Dates (★ best)' : '日付（★ いちばん重なる日）'}</th><th>${en ? 'Time' : '時刻'}</th></tr></thead><tbody>${sunRows}</tbody></table>` : `<p class="none">${en ? 'Not visible from here in the coming year.' : 'これから1年は、ここからは見られません。'}</p>`}
<h2>${en ? 'Pearl Fuji (moon)' : 'パール富士（月）'}</h2>
${moonRows ? `<table><thead><tr><th>${en ? 'Date' : '日付'}</th><th>${en ? 'Time' : '時刻'}</th><th>${en ? 'Moon lit' : '月の明るい部分'}</th></tr></thead><tbody>${moonRows}</tbody></table><p class="note">${en ? 'Only dates when the moon is at least 5% lit and the sun is below the horizon. The moon moves several degrees a day, so it does not line up every month.' : '月の明るい部分が5%以上で、太陽が沈んでいる日だけを載せています。月は1日に数度動くため、毎月見られるわけではありません。'}</p>` : `<p class="none">${en ? 'No good Pearl Fuji dates from here in the coming year.' : 'これから1年は、ここでは条件の良いパール富士はありません。'}</p>`}
${sib.length ? `<h2>${en ? 'Nearby spots' : '同じ地域の地点'}</h2><ul class="sl">${sib.map(q => `<li><a href="${spotRel(q, en, R)}">${esc(en ? q.en : q.name)}</a></li>`).join('')}</ul>` : ''}`;
  const ld = { '@context': 'https://schema.org', '@type': 'TouristAttraction', name: nm, geo: { '@type': 'GeoCoordinates', latitude: p.lat, longitude: p.lon, elevation: p.h }, url: spotUrl(p, en) };
  return page({ lang: en ? 'en' : 'ja', title: title + (en ? ' | Diamond Fuji & Pearl Fuji Map' : '｜ダイヤモンド富士・パール富士マップ'), desc, url: spotUrl(p, en), alt: spotUrl(p, !en), altRel: spotRel(p, !en, R), R, body, ld });
}

function indexPage(en) {
  const R = en ? '../../' : '../';
  const groups = [...new Set(all.map(p => p.grp))];
  const body = `<h1>${en ? 'When to see Diamond Fuji and Pearl Fuji: all spots' : 'ダイヤモンド富士・パール富士が見られる地点の一覧'}</h1>
<p class="lead">${en ? `Dates and times for ${all.length} well-known spots over the next 12 months. Open a spot for every date.` : `有名な${all.length}か所の、これから1年に見られる日と時刻です。地点を押すと、すべての日付が見られます。`}</p>
<a class="go" href="${R}${en ? '?lang=en' : ''}">${en ? 'Find any place on the map' : '地図で好きな場所を調べる'}</a>
${groups.map(g => `<h2>${esc(en ? grpEn(g) : g)}</h2><ul class="sl">${all.filter(p => p.grp === g).map(p => { const n = nextOf(p)[0]; return `<li><a href="${spotRel(p, en, R)}">${esc(en ? p.en : p.name)}<small>${n ? `${en ? 'Next: ' : '次：'}${en ? dEn(n.t) : dJa(n.t)} ${hm(n.t)} ${n.body === 'sun' ? '☀' : '☾'}` : (en ? 'Not visible in the coming year' : 'これから1年は見られません')}</small></a></li>` }).join('')}</ul>`).join('\n')}`;
  const title = en ? 'Diamond Fuji & Pearl Fuji spots: dates and times' : 'ダイヤモンド富士・パール富士が見られる地点の一覧と日時';
  return page({ lang: en ? 'en' : 'ja', title: title + (en ? ' | Diamond Fuji & Pearl Fuji Map' : '｜ダイヤモンド富士・パール富士マップ'), desc: en ? `Dates and times when Diamond Fuji and Pearl Fuji can be seen from ${all.length} spots around Mt. Fuji, for the next 12 months.` : `富士山の周りの有名な${all.length}か所で、ダイヤモンド富士・パール富士が見られる日と時刻（これから1年）。`, url: `${SITE}spots/${en ? 'en/' : ''}`, alt: `${SITE}spots/${en ? '' : 'en/'}`, altRel: `${R}spots/${en ? '' : 'en/'}`, R, body });
}

fs.rmSync(OUT, { recursive: true, force: true });
const write = (rel, s) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s) };
for (const en of [false, true]) {
  write(`${en ? 'en/' : ''}index.html`, indexPage(en));
  for (const p of all) write(`${en ? 'en/' : ''}${p.slug}/index.html`, spotPage(p, en));
}
const day = ymd(NOW), urls = [SITE, `${SITE}spots/`, `${SITE}spots/en/`, ...all.flatMap(p => [spotUrl(p, false), spotUrl(p, true)])];
fs.writeFileSync(path.join(APP, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${u}</loc><lastmod>${day}</lastmod></url>`).join('\n')}\n</urlset>\n`);
// 同じ物を1つ上（公開サイトのいちばん上 /diamond-fuji-map/sitemap.xml）にも置く。Search Console で sitemap.xml とだけ入れても読めるように
fs.writeFileSync(path.join(APP, '..', 'sitemap.xml'), fs.readFileSync(path.join(APP, 'sitemap.xml')));
console.log(`${all.length} 地点 × 2 言語のページと sitemap.xml（${urls.length} 件）を作りました`);
