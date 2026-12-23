// 計算の精度の確認（1/2）：地図の計算で、見える日の太陽・月の位置を書き出す
// 使い方：node tools/accuracy-cases.js cases.json && python3 tools/accuracy-check.py cases.json out.json（要 pip install astropy）
const Dm=require('../diamond.js');
const spots=require('./spots.json');
const D=Math.PI/180,refr=a=>{const h=Math.max(a,-1.5);return 1.02/Math.tan((h+10.3/(h+5.11))*D)/60};
const out=[];
// 地点：spots.json 全部＋遠い所
const pl=spots.map(s=>({name:s.q,lat:s.lat,lon:s.lon,h:s.h})).concat([{name:'東京都庁',lat:35.6896,lon:139.6917,h:202},{name:'高尾山',lat:35.6251,lon:139.2436,h:599},{name:'江の島',lat:35.2995,lon:139.4806,h:5},{name:'千葉 海ほたる',lat:35.4636,lon:139.8753,h:10}]);
for(const body of ['sun','moon'])for(const p of pl)for(const y of [2026,2027]){
  for(const g of Dm.yearFor(p.lat,p.lon,p.h,y,body)){const r=g.best;
    const f=body==='sun'?Dm.sun(r.t,p.lat,p.lon):Dm.moon(r.t,p.lat,p.lon,p.h);
    const f2=body==='sun'?Dm.sun(r.t+60000,p.lat,p.lon):Dm.moon(r.t+60000,p.lat,p.lon,p.h);
    out.push({name:p.name,body,lat:p.lat,lon:p.lon,h:p.h,t:r.t,az:f.az,alt:f.alt,altTrue:f.alt-refr(f.alt-refr(f.alt)),dazdt:((f2.az-f.az+540)%360-180),daltdt:f2.alt-f.alt,diff:r.diff,el:r.el})}}
require('fs').writeFileSync(process.argv[2],JSON.stringify(out));console.log(out.length,out.filter(o=>o.body==='sun').length);
