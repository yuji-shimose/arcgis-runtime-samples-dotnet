// 利用数を数える（Cloudflare Web Analytics）。Cookie を使わず、個人を特定しない。
// TOKEN に Cloudflare で出た「トークン」を入れると数え始める。空なら何もしない。
// 住所に ? 以降（地点名・座標・お気に入りの名前など）が付いたページでは数えない（送る住所に含まれないようにするため）。
// 言語の指定（?lang=en）だけのときは数える。
(() => {
  const TOKEN = 'e66a9a3a9d794e82b691baf093db2f79';
  const q = new URLSearchParams(location.search); q.delete('lang');
  const on = !!TOKEN && ![...q.keys()].length && !location.hash && !/^(localhost|127\.|\[::1\])/.test(location.hostname) && location.protocol !== 'file:';
  window.FUJI_STATS = !!TOKEN;
  if (!on) return;
  const s = document.createElement('script');
  s.defer = true; s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.setAttribute('data-cf-beacon', JSON.stringify({ token: TOKEN, spa: false }));
  document.head.append(s);
})();
