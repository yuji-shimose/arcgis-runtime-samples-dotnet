// 利用数を数える（GoatCounter）。Cookie を使わず、個人を特定しない。
// CODE に GoatCounter で決めた名前（https://○○.goatcounter.com の ○○）を入れると数え始める。空なら何もしない。
// 送るのはページの場所（地点名・座標などの ? 以降は送らない）・どこから来たか・画面の大きさ・ブラウザの種類だけ。
(() => {
  const CODE = 'fujimap';
  window.FUJI_GC = CODE;
  if (!CODE || /^(localhost|127\.|\[::1\])/.test(location.hostname) || location.protocol === 'file:') return;
  window.goatcounter = { endpoint: `https://${CODE}.goatcounter.com/count`, path: () => location.pathname };
  const s = document.createElement('script');
  s.async = true; s.src = 'https://gc.zgo.at/count.js'; s.dataset.goatcounter = window.goatcounter.endpoint;
  document.head.append(s);
})();
