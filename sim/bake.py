"""Scent ecology, wind transport, provinces, rivers; bakes textures + world.json for the history sim."""
import numpy as np, json, sys, os, heapq
from numba import njit, prange
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, distance_transform_edt, maximum_filter
SEED=3; z=np.load('/tmp/planet_3_4096.npz'); rng=np.random.default_rng(1003)
OUT='../site/data/'; os.makedirs(OUT,exist_ok=True)
E,T,PR,TR,sR,V,M,jx=[z[k].astype(np.float32) for k in('E','T','PR','TR','sR','V','M','jx')]
H,W=E.shape; lake=z['lake']; A=z['A'].reshape(H,W); rec=z['rec']; order=z['order']
lat=np.pi/2-(np.arange(H)+.5)/H*np.pi; lon=(np.arange(W)+.5)/W*2*np.pi-np.pi
Lt=np.degrees(lat)[:,None]*np.ones((1,W)); land=E>0
arid=PR/(140+22*np.clip(T+4,1,40)*1.0)            # >1 humid
from planet_noise import N3
_la,_lo=np.meshgrid(lat,lon,indexing='ij'); jd=N3(np.stack([np.cos(_la)*np.cos(_lo),np.cos(_la)*np.sin(_lo),np.sin(_la)],-1),42,7,5.).astype(np.float32); del _la,_lo
green=gaussian_filter(np.clip(np.log10(np.maximum(A,1)/3e4),0,2),2.2,mode=('nearest','wrap'))
ar=np.clip(arid*(1+jd*.55)+jx*.18+jd*.22+green*.5,0,3); Tj=T+jx*3+jd*4
# ---- albedo
def lerp(a,b,t): t=np.clip(t,0,1)[...,None]; return a*(1-t)+b*t
C=lambda h: np.array([int(h[i:i+2],16) for i in(0,2,4)],np.float32)
desert=lerp(C('dd9c86'),C('f0c3a4'),.5+jx*1.6); steppe=C('cfa757'); wood=C('7c8b3f'); forest=C('2f5b48'); jungle=C('144339'); tund=C('8f8a78'); ice=C('f4f1f2')
warm=np.clip((Tj-8)/14,0,1)
col=lerp(desert,steppe*np.ones_like(desert),(ar-.22)/.25); col=lerp(col,wood,(ar-.5)/.35); col=lerp(col,lerp(forest*np.ones_like(col),jungle,warm),(ar-.85)/.45)
col=lerp(col,tund,(1.5-Tj)/6); col=lerp(col,C('a08a80')*np.ones_like(col),(E-2.6+jx*.8)/1.6*(1-.3*warm))
col=lerp(col,C('5e4a52')*np.ones_like(col),np.clip(V-1.1,0,1)*.45*(E>.3))
col=lerp(col,ice,(-7.5-Tj)/2.5)
col*=(1+jx*.12+jd*.3)[...,None]
D=-E; sea=lerp(C('3f9a97'),C('17606f'),D/.35); sea=lerp(sea,C('0f4257'),(D-.3)/2.2); sea=lerp(sea,C('0b2d44'),(D-2.5)/3); sea=lerp(sea,C('e6ecee'),(-11.5-T+jx*4)/1.5)
alb=np.where(land[...,None],col,sea); lk=gaussian_filter(lake.astype(np.float32),.7); alb=lerp(alb,C('2a7a83')*np.ones_like(alb),(lk-.3)*3*land)
Image.fromarray(np.clip(alb,0,255).astype('uint8')).save(OUT+'land.webp',quality=82,method=5)
# ---- normals + height at 2048
E2=E.reshape(H//2,2,W//2,2).mean((1,3)); h=np.where(E2>0,E2,E2*.18); cl=np.maximum(np.cos(lat[::2]),.1)[:,None]
gy=np.gradient(h,axis=0); gx=(np.roll(h,-1,1)-np.roll(h,1,1))/2/cl
enc=lambda g: np.clip(128+127*np.sign(g)*np.sqrt(np.clip(np.abs(g)/1.6,0,1)),0,255)
hh=np.where(E2>0,40+215*np.sqrt(np.clip(E2/7.6,0,1)),40-40*np.sqrt(np.clip(-E2/7,0,1)))
Image.fromarray(np.stack([enc(gx),enc(gy),hh],-1).round().astype('uint8')).save(OUT+'relief.webp',lossless=True,method=4)
# ---- provinces on 2048x1024
h2,w2=H//2,W//2; L2=E2>0; T2=T[::2,::2]; P2=PR[::2,::2]; a2=arid[::2,::2]; A2=A.reshape(h2,2,w2,2).max((1,3)); lat2=lat[::2]; cosl=np.cos(lat2)
from scipy.ndimage import label
lab,nl=label(L2); 
for y in range(h2):
    if L2[y,0] and L2[y,-1] and lab[y,0]!=lab[y,-1]: lab[lab==lab[y,-1]]=lab[y,0]
rivw=np.clip(np.log10(np.maximum(A2,1)/3e4),0,2.2)
food=np.clip(np.minimum(a2/.9,1)*np.clip((T2+3)/12,0,1)*np.clip(1.4-E2/3.5,.1,1)*np.where((T2>21)&(a2>1.6),.6,1)+rivw*.55*np.clip((T2-1)/10,0,1)*(E2<1.2),0,2.2)*L2
hab=(T2>-9)&L2
coast2=L2&(maximum_filter((~L2).astype(np.uint8),5,mode=('nearest','wrap'))>0)
wgt=(.05+food+.35*coast2*(food>.1))*cosl[:,None]*hab
ys,xs=np.nonzero(wgt>0); p=wgt[ys,xs]; p/=p.sum()
def xyz(la,lo): return np.stack([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)],-1)
lon2=(np.arange(w2)+.5)/w2*2*np.pi-np.pi
cand=rng.choice(len(ys),60000,p=p); S=[]; pts=xyz(lat2[ys[cand]],lon2[xs[cand]]); keep=np.zeros((0,3)); 
# river mouths/confluences first: people settle on water
score=food[ys[cand]]+rivw[ys[cand],xs[cand]]*1.2 if False else food[ys[cand],xs[cand]]+rivw[ys[cand],xs[cand]]*.8+.5*coast2[ys[cand],xs[cand]]+rng.random(len(cand))*.8
for c in np.argsort(-score):
    f=food[ys[cand[c]],xs[cand[c]]]; r=.040+.075*np.exp(-f*1.6)
    if len(S)==0 or np.min(np.arccos(np.clip(np.array(keep)@pts[c],-1,1)))>r: S.append(cand[c]); keep=np.vstack([keep,pts[c]])
S=np.array(S)
@njit
def grow(sy,sx,cost,cosl,W,H):
    own=np.full((H,W),-1,np.int32); D=np.full((H,W),1e18); q=[(0.0,0)]; q.pop()
    for i in range(len(sy)): D[sy[i],sx[i]]=0; own[sy[i],sx[i]]=i; heapq.heappush(q,(0.0,int(sy[i])*W+int(sx[i])))
    while len(q):
        d,k=heapq.heappop(q); y=k//W;x=k%W
        if d>D[y,x]: continue
        for dy in(-1,0,1):
            for dx in(-1,0,1):
                yy=y+dy;xx=(x+dx)%W
                if yy<0 or yy>=H or cost[yy,xx]<0: continue
                nd=d+np.sqrt((dx*cosl[y])**2+dy*dy)*cost[yy,xx]
                if nd<D[yy,xx]: D[yy,xx]=nd; own[yy,xx]=own[y,x]; heapq.heappush(q,(nd,yy*W+xx))
    return own
gm=np.hypot(gx,gy); cost=np.where(hab,1+gm*14+rivw*2.0+rng.random(E2.shape)*.3,-1.)
own=grow(ys[S],xs[S],cost,cosl,w2,h2); n=len(S); print('provinces',n)
# ---- province stats
K=own>=0; ids=own[K]; aw=(np.broadcast_to(cosl[:,None],own.shape))[K]; area=np.bincount(ids,aw,n)
mean=lambda F: np.bincount(ids,aw*F[K],n)/area
stat=dict(T=mean(T2),P=mean(P2),E=mean(E2),arid=mean(a2),food=np.bincount(ids,aw*food[K],n)/1.0,coast=mean(coast2.astype(float)),V=mean(V[::2,::2]),TR=mean(TR[::2,::2]),sR=mean(sR[::2,::2]))
riv=np.zeros(n); np.maximum.at(riv,ids,A2[K])
# city site: the original seed cell; prefer best river/coast cell nearby
cy,cx=ys[S],xs[S]; clat,clon=lat2[cy],lon2[cx]; X=xyz(clat,clon)
sizekm=(2*np.pi*6371/w2)**2
# ---- adjacency
adj={}
def bd(a,b,ra):
    m=(a>=0)&(b>=0)&(a!=b)
    for i,j,r in zip(a[m],b[m],ra[m]):
        k=(min(i,j),max(i,j)); v=adj.setdefault(k,[0,0.]); v[0]+=1; v[1]+=r
bd(own,np.roll(own,-1,1),gm); bd(own[:-1],own[1:],gm[:-1])
adjL=[[int(a),int(b),int(v[0]),round(float(v[1]/v[0]),3)] for (a,b),v in adj.items() if v[0]>=2]
# ---- sea links via water-path distance on 512x256
wc=(~L2).reshape(h2//4,4,w2//4,4).mean((1,3))>.3; wc&=(T2[::4,::4]>-10)
cl4=np.cos(lat2[1::4]); 
@njit
def seadist(sy,sx,wc,cosl,maxd):
    H,W=wc.shape; D=np.full((H,W),1e9); q=[(0.0,int(sy)*W+int(sx))]; D[sy,sx]=0
    while len(q):
        d,k=heapq.heappop(q); y=k//W;x=k%W
        if d>D[y,x] or d>maxd: continue
        for dy in(-1,0,1):
            for dx in(-1,0,1):
                yy=y+dy;xx=(x+dx)%W
                if yy<0 or yy>=H or not(wc[yy,xx] or (abs(yy-sy)<=2 and min(abs(xx-sx),W-abs(xx-sx))<=2)): continue
                nd=d+np.sqrt((dx*cosl[y])**2+dy*dy)
                if nd<D[yy,xx]: D[yy,xx]=nd; heapq.heappush(q,(nd,yy*W+xx))
    return D
isC=stat['coast']>.012; port=np.nonzero(isC)[0]; py=np.zeros(n,int);px=np.zeros(n,int)
sea=[]; cellkm=np.pi*6371/(h2//4)
cyc=coast2&K
for i in port:
    q=np.nonzero(cyc&(own==i)) if False else None
fy,fx=np.nonzero(cyc); fo=own[fy,fx]; so=np.argsort(fo,kind='stable'); fy,fx,fo=fy[so],fx[so],fo[so]; st=np.searchsorted(fo,np.arange(n+1))
for i in port:
    a,b=st[i],st[i+1]
    if a==b: continue
    d=np.sum((xyz(lat2[fy[a:b]],lon2[fx[a:b]])-X[i])**2,1); k=a+np.argmin(d); py[i],px[i]=fy[k],fx[k]
port=[i for i in port if st[i]<st[i+1]]
for i in port:
    D=seadist(py[i]//4,px[i]//4,wc,cl4,220.)
    for j in port:
        if j>i:
            d=D[py[j]//4,px[j]//4]*cellkm
            if d<9000 and (i,j) not in adj: sea.append([int(i),int(j),int(d)])
# ---- scent ecology: nine aromatics
from planet_noise import N3
g=lambda x,m,s: np.exp(-((x-m)/s)**2)
P3=xyz(*(np.meshgrid(lat2,lon2,indexing='ij')))
def patch(k,f=2.6,q=.55):
    v=N3(P3,f,5,k*37.+3); s=np.quantile(v[hab],q); return np.clip((v-s)*7,0,1)
cd=distance_transform_edt(L2); shore=np.exp(-cd/2.5)
nich=[ g(T2,5,6)*g(E2,1.4,1.1)*np.clip(a2-.5,0,1),              # resin: weeping cedar
 g(T2,25,6)*np.clip((a2-.9),0,1)*g(E2,.2,.8),                   # flower: nightwax
 g(T2,8,7)*np.clip(a2-.6,0,1)*shore*1.6,                        # moss: fogmoss
 g(T2,23,6)*np.clip(sR[::2,::2]*2.2,0,1)*np.clip(a2-.35,0,1),   # fruit: bruisefruit
 g(T2,9,10)*g(a2,.42,.25),                                      # musk: horn deer
 g(T2,24,7)*g(a2,.28,.22),                                      # spice: sunbark
 shore*np.clip((T2+4)/8,0,1)*1.3,                               # ambergris: whale-grey
 g(a2,.3,.25)*np.clip(sR[::2,::2]*2,0,1)*g(E2,.6,.8),           # petrichor: rainclay
 np.clip(V[::2,::2]-.9,0,1.5)*np.clip((T2+6)/8,0,1)*1.3]        # smoke: ashlily
rare=[.55,.62,.5,.6,.5,.62,.78,.55,.3]
sc=np.zeros((n,9))
for k in range(9):
    F=nich[k]*patch(k,q=rare[k])*hab; m=mean(F); m[m<np.quantile(m,.80)]=0; sc[:,k]=m/m.max(); print(k,(sc[:,k]>.05).sum(),end=' | ')
sc=np.sqrt(sc)
# ---- wind transport of scent: puffs through the solstice winds
ua,va,ub,vb=[z[k] for k in('ua','va','ub','vb')]
own4=own[::4,::4]
@njit(parallel=True)
def puffs(la0,lo0,U,Vv,own,n,NP,seed):
    H,W=own.shape; T=np.zeros((n,n),np.float32)
    for i in prange(n):
        for p in range(NP):
            la,lo=la0[i],lo0[i]; s=p%2; w=1.0
            for t in range(160):
                y=min(max(int((np.pi/2-la)/np.pi*H),0),H-1); x=int((lo+np.pi)/(2*np.pi)*W)%W
                k=own[y,x]
                if k>=0: T[i,k]+=w/NP
                lo+=(U[s,y,x]*.0024+np.random.normal()*.007)/max(np.cos(la),.15); la+=Vv[s,y,x]*.0024+np.random.normal()*.007; w*=.972
    return T
Tm=puffs(clat,clon,np.stack([ua,ub]),np.stack([va,vb]),own4,n,400,1)
np.fill_diagonal(Tm,np.diag(Tm).clip(3)); 
# ---- rivers as polylines
thr=9e4; flat=A.ravel(); used=np.zeros(H*W,bool); up=np.zeros(H*W,np.int32)
cells=order[::-1]; cells=cells[flat[cells]>thr]; cells=cells[(T.ravel()[cells]>-8)]
cs=set(cells.tolist()); donors={}
for i in cells: donors.setdefault(int(rec[i]),[]).append(int(i))
heads=[int(i) for i in cells if not any(k in cs for k in donors.get(int(i),[]))]
lenm={}
paths=[]
for hd in heads:
    q=[hd]; k=int(rec[hd])
    while k>=0:
        q.append(k)
        if not land.ravel()[k]: break
        k=int(rec[k])
        if len(q)>4000: break
    paths.append(q)
paths.sort(key=len,reverse=True); rivers=[]
for q in paths:
    o=[]
    for k in q:
        o.append(k)
        if used[k]: break
    if len(o)<9: continue
    for k in o: used[k]=True
    o=np.array(o); la=lat[o//W]; lo=np.unwrap(lon[o%W]); q_=flat[o].copy(); q_[-1]=q_[-2]
    for _ in range(3):
        la[1:-1]=(la[:-2]+2*la[1:-1]+la[2:])/4; lo[1:-1]=(lo[:-2]+2*lo[1:-1]+lo[2:])/4
    s=np.unique(np.r_[0:len(o):2,len(o)-1]); x,y=np.degrees(lo[s]),np.degrees(la[s])
    pv=[int(own[c//W//2,(c%W)//2]) for c in o]; pr=[]; [pr.append(v) for v in pv if v>=0 and v not in pr]
    rivers.append(dict(x=[round(float(v),2) for v in x],y=[round(float(v),2) for v in y],w=[int(min(99,np.sqrt(v/thr)*6)) for v in q_[s]],len=int(len(o)*11),q=int(q_.max()*96000/3.15e7),p=pr))
print('\nrivers',len(rivers),'max m3/s',max(r['q'] for r in rivers),'longest km',rivers[0]['len'])
# province id texture
o=own+1; Image.fromarray(np.stack([o&255,o>>8,np.zeros_like(o)],-1).astype('uint8')).save(OUT+'prov.png',optimize=True)
# wind field 128x64
ds=lambda F: np.clip(F.reshape(64,4,128,4).mean((1,3))*8+128,0,255).round().astype(int).ravel().tolist()
comp=np.bincount(lab[lab>0]); ld=[int(lab[cy[i],cx[i]]) for i in range(n)]
def biome(t,a,e):
    if t<-3: return 'tundra'
    if e>2.2: return 'high mountain'
    if a<.25: return 'desert'
    if a<.5: return 'steppe' if t<17 else 'savanna'
    if a<.85: return 'open woodland' if t<18 else 'dry forest'
    return 'boreal forest' if t<5 else 'temperate forest' if t<17 else 'rainforest' if a>1.2 else 'monsoon forest'
json.dump(dict(n=n,lat=np.degrees(clat).round(2).tolist(),lon=np.degrees(clon).round(2).tolist(),T=stat['T'].round(1).tolist(),P=stat['P'].round().astype(int).tolist(),E=stat['E'].round(2).tolist(),
 area=(area*sizekm/1000).round().astype(int).tolist(),food=(stat['food']*sizekm/1000).round(1).tolist(),coast=[int(i in set(port)) for i in range(n)],V=stat['V'].round(2).tolist(),
 biome=[biome(a,b,c) for a,b,c in zip(stat['T'],stat['arid'],stat['E'])],riv=(riv*96000/3.15e7).round().astype(int).tolist(),land=ld,sc=sc.round(3).tolist(),adj=adjL,sea=sea),open('/tmp/prov.json','w'))
np.save('/tmp/Tm.npy',Tm); json.dump(rivers,open('/tmp/rivers.json','w')); json.dump(dict(ua=ds(ua),va=ds(va),ub=ds(ub),vb=ds(vb)),open(OUT+'wind.json','w'))
print('land links',len(adjL),'sea links',len(sea),'food',stat['food'].sum()*sizekm/1e6)
