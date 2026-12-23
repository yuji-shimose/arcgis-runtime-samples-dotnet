# 計算の精度の確認（2/2）：astropy の太陽・月の位置（屈折なし）と比べ、方位・高度・時刻のずれを出す
import json,sys,math,warnings
warnings.filterwarnings('ignore')
from astropy.utils import iers
iers.conf.auto_download=False; iers.conf.auto_max_age=None; iers.conf.iers_degraded_accuracy='ignore'
from astropy.time import Time
from astropy.coordinates import EarthLocation,AltAz,get_body,solar_system_ephemeris
import astropy.units as u
import numpy as np
C=json.load(open(sys.argv[1]))
D=math.pi/180
def refr(a):
  h=max(a,-1.5);return 1.02/math.tan((h+10.3/(h+5.11))*D)/60
def true_of(app):
  x=app
  for _ in range(20):x=app-refr(x)
  return x
res=[]
for body in ['sun','moon']:
  cs=[c for c in C if c['body']==body]
  t=Time([c['t']/1000 for c in cs],format='unix',scale='utc')
  loc=EarthLocation.from_geodetic([c['lon'] for c in cs]*u.deg,[c['lat'] for c in cs]*u.deg,[c['h'] for c in cs]*u.m)
  with solar_system_ephemeris.set('builtin'):
    b=get_body(body,t,loc)
  aa=b.transform_to(AltAz(obstime=t,location=loc,pressure=0*u.hPa))
  for c,az,alt in zip(cs,aa.az.deg,aa.alt.deg):
    daz=((c['az']-az+540)%360)-180; dalt=true_of(c['alt'])-alt
    # 時刻のずれ：方位が山頂に来る時刻が、方位の誤差だけずれる（秒）
    dt=-daz/c['dazdt']*60
    # その時刻での高さのずれ（方位で時刻を合わせた後の、山頂との高さの差の誤差）
    ddiff=dalt-c['daltdt']*dt/60
    res.append(dict(name=c['name'],body=body,t=c['t'],daz=daz,dalt=dalt,dt=dt,ddiff=ddiff,diff=c['diff']))
json.dump(res,open(sys.argv[2],'w'))
for body in ['sun','moon']:
  r=[x for x in res if x['body']==body]
  f=lambda k:np.array([x[k] for x in r])
  print(body,len(r),'| 方位 max %.4f° rms %.4f° | 高度 max %.4f° rms %.4f° | 時刻 max %.0f s rms %.0f s | 山頂との高さの差 max %.4f°'%(abs(f('daz')).max(),np.sqrt((f('daz')**2).mean()),abs(f('dalt')).max(),np.sqrt((f('dalt')**2).mean()),abs(f('dt')).max(),np.sqrt((f('dt')**2).mean()),abs(f('ddiff')).max()))
