// 国土地理院の標高タイル（dem_png）から、見通し判定用の標高格子 PNG を作る
// 使い方: npm i pngjs && node build-dem.js   （curl が必要）
// 出力: ../data/dem_fine.png（約300 m格子）, ../data/dem_wide.png（約1 km格子）, ../data/dem.json
// PNG は赤＝標高 m の上位8ビット、緑＝下位8ビット。海や欠測は 0 m
const path=require('path'),OUT=path.join(__dirname,'..','data'),TILES=path.join(require('os').tmpdir(),'gsi-dem-tiles');
require('fs').mkdirSync(TILES,{recursive:true});
const fs=require('fs'),{execFileSync}=require('child_process'),{PNG}=require('pngjs');
const cache={};
function tile(z,x,y){const k=z+'/'+x+'/'+y;if(k in cache)return cache[k];
  const f=`${TILES}/${z}_${x}_${y}.png`;
  if(!fs.existsSync(f)){try{execFileSync('curl',['-sS','-f','-m','30','-o',f,`https://cyberjapandata.gsi.go.jp/xyz/dem_png/${k}.png`])}catch(e){fs.writeFileSync(f,'')}}
  const b=fs.readFileSync(f);let a=null;
  if(b.length){const p=PNG.sync.read(b);a=new Float32Array(65536);
    for(let i=0;i<65536;i++){const v=p.data[i*4]*65536+p.data[i*4+1]*256+p.data[i*4+2];a[i]=v===8388608?0:(v<8388608?v:v-16777216)*0.01}}
  return cache[k]=a;}
function px(z,X,Y){const x=Math.floor(X/256),y=Math.floor(Y/256),t=tile(z,x,y);if(!t)return 0;return Math.max(0,t[(Y-y*256)*256+(X-x*256)])}
function elev(z,lon,lat){const n=256*2**z,X=(lon+180)/360*n-.5,s=Math.log(Math.tan(Math.PI/4+lat*Math.PI/360)),Y=(1-s/Math.PI)/2*n-.5;
  const x0=Math.floor(X),y0=Math.floor(Y),fx=X-x0,fy=Y-y0;
  return px(z,x0,y0)*(1-fx)*(1-fy)+px(z,x0+1,y0)*fx*(1-fy)+px(z,x0,y0+1)*(1-fx)*fy+px(z,x0+1,y0+1)*fx*fy}
function grid(name,z,lon0,lon1,lat0,lat1,step){
  const w=Math.round((lon1-lon0)/step)+1,h=Math.round((lat1-lat0)/step)+1,png=new PNG({width:w,height:h,colorType:2});
  let mx=0;
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const e=Math.round(Math.min(65535,elev(z,lon0+i*step,lat1-j*step))),o=(j*w+i)*4;
    png.data[o]=e>>8;png.data[o+1]=e&255;png.data[o+2]=0;png.data[o+3]=255;mx=Math.max(mx,e)}
  fs.writeFileSync(OUT+'/'+name+'.png',PNG.sync.write(png,{colorType:2}));
  console.log(name,w,h,'max',mx,'tiles',Object.keys(cache).length);
  return {name,lon0,lat1,step,w,h};
}
const meta=[grid('dem_fine',10,137.3,140.3,34.5,36.3,0.003),grid('dem_wide',8,135.9,141.6,33.0,37.8,0.01)];
fs.writeFileSync(OUT+'/dem.json',JSON.stringify(meta));
