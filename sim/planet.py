"""Planet: drifting plates -> elevation -> climate -> rivers -> biomes -> scent ecology."""
import numpy as np, sys, time, heapq, os
from numba import njit, prange
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, map_coordinates, zoom
SEED=int(sys.argv[1]) if len(sys.argv)>1 else 7
rng=np.random.default_rng(SEED); t0=time.time()
def log(*a): print(f'[{time.time()-t0:6.1f}]',*a,flush=True)

perm=np.concatenate([rng.permutation(256)]*3).astype(np.int64)
G=rng.normal(size=(256,3)); G/=np.linalg.norm(G,axis=1)[:,None]
@njit(fastmath=True)
def gn(x,y,z,perm,G):
    xi=np.floor(x);yi=np.floor(y);zi=np.floor(z)
    fx=x-xi;fy=y-yi;fz=z-zi
    X=int(xi)&255;Y=int(yi)&255;Z=int(zi)&255
    u=fx*fx*fx*(fx*(fx*6-15)+10);v=fy*fy*fy*(fy*(fy*6-15)+10);w=fz*fz*fz*(fz*(fz*6-15)+10)
    r=0.0
    for i in range(2):
        for j in range(2):
            for k in range(2):
                g=G[perm[perm[perm[X+i]+Y+j]+Z+k]]
                d=g[0]*(fx-i)+g[1]*(fy-j)+g[2]*(fz-k)
                r+=d*(u if i else 1-u)*(v if j else 1-v)*(w if k else 1-w)
    return r*1.6
@njit(parallel=True,fastmath=True)
def fbm(P,freq,octv,gain,ox,ridged,perm,G):
    n=P.shape[0];out=np.zeros(n,np.float32)
    for i in prange(n):
        a=1.0;f=freq;s=0.0;t=0.0;prev=1.0
        for o in range(octv):
            v=gn(P[i,0]*f+ox+o*17.3+100,P[i,1]*f+ox*1.7+o*9.1+100,P[i,2]*f+ox*.6+o*5.7+100,perm,G)
            if ridged:
                v=1-abs(v)*1.6; v=max(v,0.0); v*=v; v*=prev; prev=min(1.0,v*1.6)
            s+=a*v;t+=a;a*=gain;f*=2.03
        out[i]=s/t
    return out
def N(P,freq,o=5,gain=.5,ox=0.,ridged=False): return fbm(P.reshape(-1,3).astype(np.float64),freq,o,gain,ox,ridged,perm,G).reshape(P.shape[:-1])

# ---------- 1. plates: 260 million years of drift
n=80000; i=np.arange(n)+.5; ph=np.arccos(1-2*i/n); th=np.pi*(1+5**.5)*i
nodes=np.stack([np.cos(th)*np.sin(ph),np.sin(th)*np.sin(ph),np.cos(ph)],1); tree=cKDTree(nodes)
sp=np.sqrt(4*np.pi/n)
NP=int(os.environ.get('NP','12'))
seeds=rng.normal(size=(NP,3)); seeds/=np.linalg.norm(seeds,axis=1)[:,None]
w=nodes+.35*np.stack([N(nodes,1.8,5,ox=k*31.) for k in (1,2,3)],1); w/=np.linalg.norm(w,axis=1)[:,None]
sz=rng.uniform(-.12,.22,NP); plate=np.argmax(w@seeds.T+sz,1)
c=N(nodes,1.1,6,.55,ox=77.)
cont=c>np.quantile(c,.66)
thick=np.where(cont,35+5*np.clip(N(nodes,3,4,ox=5.),-1,1),7.); age=np.where(cont,500.,rng.uniform(10,120,n))
pole=rng.normal(size=(NP,3)); pole/=np.linalg.norm(pole,axis=1)[:,None]
speed=rng.uniform(.25,.8,NP)   # deg / My
mount=np.zeros(n); volc=np.zeros(n)
hot=rng.normal(size=(9,3)); hot/=np.linalg.norm(hot,axis=1)[:,None]
nb=tree.query(nodes,7,workers=-1)[1]
def rot(P,ax,a): 
    ca,sa=np.cos(a),np.sin(a); return P*ca+np.cross(ax,P)*sa+ax*(P@ax)[:,None]*(1-ca)
import os
CT=float(os.environ.get('CT','.72'))
DT=4.; STEPS=45; snaps=[]
for s in range(STEPS):
    if s%16==15:   # mantle reorganises
        pole=pole+rng.normal(size=pole.shape)*.7; pole/=np.linalg.norm(pole,axis=1)[:,None]; speed=np.clip(speed+rng.normal(0,.15,NP),.15,.85)
    pos=nodes.copy()
    for p in range(NP): 
        m=plate==p; pos[m]=rot(nodes[m],pole[p],np.radians(speed[p]*DT))
    bestS=np.full(n,-1e9); bi=np.full(n,-1); cnt=np.zeros(n,int); nc=np.zeros(n,int); tsum=np.zeros(n); near=np.full(n,9.); npl=np.zeros(n,int)
    gd,gj=cKDTree(pos).query(nodes,workers=-1); npl=plate[gj]
    for p in range(NP):
        ids=np.nonzero(plate==p)[0]
        if len(ids)==0: continue
        d,jj=cKDTree(pos[ids]).query(nodes,workers=-1,distance_upper_bound=sp*.9); jj=np.where(np.isfinite(d),jj,0); j=ids[jj]
        ok=(d<sp*np.where(thick[j]>20,CT,.5))|((npl==p)&(d<sp*.85))
        isC=thick[j]>20
        sc=np.where(isC,1000+thick[j]*2,-age[j])+(p*1e-3)
        up=ok&(sc>bestS); bestS[up]=sc[up]; bi[up]=j[up]
        cnt+=ok; nc+=ok&isC; tsum+=np.where(ok&isC,thick[j],0)
    new=bi<0; bi2=np.where(new,0,bi)
    np_=np.where(new,npl,plate[bi2]); nt=np.where(new,7.,thick[bi2]); na=np.where(new,0.,age[bi2]+DT)
    nm=np.where(new,0.,mount[bi2]); nv=np.where(new,.3,volc[bi2])*.8
    # collision and subduction
    col=nc>=2; sub=(cnt>=2)&(nc==1); isl=(cnt>=2)&(nc==0)
    nt[col]=np.minimum(nt[col]+.28*(tsum[col]-nt[col]),68); nm[col]+=1.
    nt[sub]+=2.6; nm[sub]+=.55; nv[sub]+=1; nt[isl]=np.minimum(nt[isl]+2.0,17); nv[isl]+=1
    for h in hot: 
        d=np.linalg.norm(nodes-h,axis=1); m=d<.028; nt[m]+=np.where(nt[m]<19,1.6,.5)*(1-d[m]/.028); nv[m]+=1
    for p in range(NP):
        k=(np_==p); f=(col&k).sum()/max(k.sum(),1); speed[p]*=1-min(.5,f*3)
    speed=np.clip(speed,.12,.9)
    # erosion / relaxation of crust, orogens decay
    C=nt>16
    avg=nt[nb].mean(1); r=np.where(C,.10,.02); nt=nt+(avg-nt)*r*np.where(C&(nt[nb].min(1)<14),.25,1); nt=np.where(C,np.where(nt>36,nt-(nt-36)*.028,nt),nt)
    nm=(nm+(nm[nb].mean(1)-nm)*.2)*.955; nv=nv+(nv[nb].mean(1)-nv)*.2
    plate,thick,age,mount,volc=np_,nt,na,nm,nv
cont=thick>20
for _ in range(5): thick=thick+(thick[nb].mean(1)-thick)*.55
cont=thick>19
log('drift done; continental',cont.mean().round(3))
H0=np.where(cont,(thick-31)*.155, -2.6-.33*np.sqrt(np.clip(age,0,120))+np.clip(thick-7,0,12)*.36)
np.savez('/tmp/plates_%d.npz'%SEED,H0=H0,mount=mount,volc=volc,plate=plate)

if os.environ.get('ONLY'): sys.exit()
# ---------- 2. raster elevation with fractal coast
W=int(os.environ.get('RES','4096')); HH=W//2
def grid(W,H):
    lon=(np.arange(W)+.5)/W*2*np.pi-np.pi; lat=np.pi/2-(np.arange(H)+.5)/H*np.pi
    la,lo=np.meshgrid(lat,lon,indexing='ij'); return np.stack([np.cos(la)*np.cos(lo),np.cos(la)*np.sin(lo),np.sin(la)],-1),lat,lon
P,lat,lon=grid(W,HH)
warp=np.stack([N(P,2.2,8,.55,ox=k*13.7) for k in (1,2,3)],-1)
Q=P+.11*warp; Q/=np.linalg.norm(Q,axis=-1)[...,None]
d,j=tree.query(Q.reshape(-1,3).astype(np.float32),6,workers=-1); wt=np.exp(-(d/(sp*.75))**2); wt/=wt.sum(1)[:,None]
def interp(f): return (f[j]*wt).sum(1).reshape(HH,W).astype(np.float32)
E=interp(H0); M=interp(mount); V=interp(volc); del d,j,wt
mn=np.clip(M/np.quantile(mount,.985),0,1.3)
E+=.7*N(P,2.6,9,.52,ox=41.)*1.2+mn*N(P,7,8,.5,ox=61.,ridged=True)*3.6+.34*N(P,9,8,.62,ox=121.)+.12*N(P,20,6,.55,ox=91.)
sea=np.quantile(E.ravel()[rng.integers(0,E.size,400000)],0)  # placeholder
ar=np.cos(lat)[:,None]*np.ones((1,W)); o=np.argsort(E.ravel()[::16]); ca=np.cumsum(ar.ravel()[::16][o]); sea=E.ravel()[::16][o][np.searchsorted(ca,ca[-1]*.69)]
E-=sea
def hyps(E):   # rank-preserving remap of land heights to an Earth-like hypsometry (km)
    L=E>0; s=np.sort(E[L][::37]); r=np.searchsorted(s,E[L])/len(s)
    O=E.copy(); O[L]=np.interp(r,[0,.12,.35,.6,.8,.92,.98,1],[0.004,.09,.28,.62,1.25,2.5,4.3,7.4]).astype(np.float32); return O
E=hyps(E); log('sea level',sea,'max',E.max())

# ---------- 3. climate (512x256, two solstices)
cw,ch=512,256
def down(F): return F.reshape(ch,HH//ch,cw,W//cw).mean((1,3))
_,clat,clon=grid(cw,ch); cosl=np.maximum(np.cos(clat),.12)[:,None]
def climate(E):
    e=down(E); land=(down((E>0).astype(np.float32))>.5); h=np.clip(e,0,None)
    def gs(F,s): 
        F=np.pad(F,((0,0),(cw//4,cw//4)),'wrap'); return gaussian_filter(F,s,mode='nearest')[:,cw//4:-cw//4]
    out=[]; dx=2*np.pi/cw
    for sgn in (1,-1):   # +1 northern summer
        dec=np.radians(23)*sgn; L=clat[:,None]
        zon=28.5-43*np.sin(np.abs(L-dec*.5))**2.3
        interior=gs(land.astype(float),6)*land
        seas=np.sin(L)*sgn
        T=zon+interior*seas*17*np.abs(np.sin(L))**.3+(~land)*(-seas*3) ; T0=T-6.2*h
        # pressure anomaly from land heating
        pz=gs(-(T-T.mean(1,keepdims=True)),7)
        gy=-np.gradient(pz,axis=0)/dx; gx=np.gradient(pz,axis=1)/dx/cosl
        x=np.degrees(L)-dec*57.3*.45; ax=np.abs(x)
        u=np.where(ax<30,-7*np.sin(np.pi*ax/30)**.8 if False else -7*np.abs(np.sin(np.pi*np.minimum(ax,30)/30)),0)+np.where((ax>=30)&(ax<62),9*np.sin(np.pi*(ax-30)/32),0)+np.where(ax>=62,-4*np.sin(np.pi*np.minimum(ax-62,28)/28),0)
        v=-np.sign(x)*(np.where(ax<30,3.6*np.sin(np.pi*ax/30),0)-np.where((ax>=30)&(ax<62),2*np.sin(np.pi*(ax-30)/32),0)+np.where(ax>=62,1.6,0))
        f=np.sin(L); K=.075
        u=u+K*(-gx*.7-gy*f*1.1); v=v+K*(-gy*.7+gx*f*1.1)
        u=np.broadcast_to(u,(ch,cw)).copy(); v=np.broadcast_to(v,(ch,cw)).copy()
        hs=gs(h,1.2); hy=-np.gradient(hs,axis=0)/dx; hx=np.gradient(hs,axis=1)/dx/cosl
        g=np.hypot(hx,hy)+1e-6; upc=(u*hx+v*hy)/g; blk=np.clip(g/28,0,.85)*np.clip(upc,0,None)
        lift=np.clip(upc,0,None)*g
        u-=blk*hx/g; v-=blk*hy/g
        rough=np.where(land,.72,1.); u*=rough; v*=rough; u=gs(u,1);v=gs(v,1)
        conv=-(np.gradient(u,axis=1)/dx/cosl-np.gradient(v*cosl,axis=0)/dx/cosl)
        sat=np.exp(.062*np.clip(T0,-35,34))*4.
        q=sat*.6; R=np.zeros_like(q); yy,xx=np.meshgrid(np.arange(ch),np.arange(cw),indexing='ij'); dt=.011/dx/4
        itcz=np.exp(-(x/9.)**2)
        for it in range(260):
            sx=(xx-u*dt/cosl)%cw; sy=np.clip(yy+v*dt,0,ch-1)
            q=map_coordinates(np.concatenate([q,q[:,:1]],1),[sy,sx],order=1,mode='nearest')
            q+=np.where(land,.012*np.clip(R,0,2)*sat*.25,.075*np.clip(sat-q,0,None))
            rh=q/sat
            rate=.010+.055*itcz+.0085*np.clip(lift,0,60)+.004*np.clip(conv,0,12)+.035*np.exp(-((ax-50)/13.)**2)-.012*np.exp(-((ax-27)/8.)**2)
            r=q*np.clip(rate,.002,.6)*np.clip(rh*1.5,.1,1.3)+np.clip(q-sat,0,None)*.6
            q=np.clip(q-r,0,None); R=R*.93+r*.07
        out.append((T0,gs(R,.8),u,v))
    return e,land,out
e,land,cl=climate(E)
(Ta,Ra,ua,va),(Tb,Rb,ub,vb)=cl
def cal(R): return 1000*(R/R0)**.62
R0=((Ra+Rb)/2)[land].mean(); prec=cal((Ra+Rb)/2); log('land precip mm quantiles',np.quantile(prec[land],[.05,.25,.5,.75,.95]).round())
def up(F,order=1):
    F=np.pad(F,((1,1),(2,2)),'wrap'); F[0]=F[1];F[-1]=F[-2]
    yy=(np.arange(HH)+.5)/HH*ch-.5+1; xx=(np.arange(W)+.5)/W*cw-.5+2
    return map_coordinates(F,np.meshgrid(yy,xx,indexing='ij'),order=order,output=np.float32)
PR=np.clip(up(prec),20,None)

# ---------- 4. rivers: priority flood, flow accumulation, implicit stream-power erosion
@njit
def flow(E,PR,cosl,W,H,jit):
    n=W*H; rec=np.full(n,-1,np.int32); order=np.empty(n,np.int32); done=np.zeros(n,np.uint8); no=0
    F=E.copy().ravel(); pq=[(0.0,0)]; pq.pop()
    e=E.ravel()
    for i in range(n):
        if e[i]<=0:
            done[i]=1; y=i//W;x=i%W; edge=False
            for dy in (-1,0,1):
                for dx in (-1,0,1):
                    yy=y+dy
                    if 0<=yy<H and e[yy*W+(x+dx)%W]>0: edge=True
            if edge: heapq.heappush(pq,(0.0,i))
    while len(pq):
        z,i=heapq.heappop(pq); y=i//W;x=i%W
        if e[i]>0: order[no]=i; no+=1
        for dy in (-1,0,1):
            for dx in (-1,0,1):
                yy=y+dy
                if yy<0 or yy>=H or (dx==0 and dy==0): continue
                k=yy*W+(x+dx)%W
                if done[k]: continue
                done[k]=1; rec[k]=i; F[k]=max(e[k]+jit[k],z+1e-6); heapq.heappush(pq,(np.float64(F[k]),k))
    # steepest descent on the filled surface
    for a in range(no):
        i=order[a]; y=i//W;x=i%W; b=0.0; cx=max(cosl[y],.05)
        for dy in (-1,0,1):
            for dx in (-1,0,1):
                yy=y+dy
                if yy<0 or yy>=H or (dx==0 and dy==0): continue
                k=yy*W+(x+dx)%W; s=(F[i]-(F[k] if e[k]>0 else 0.0))/np.sqrt(dx*dx*cx*cx+dy*dy)
                if s>b: b=s; rec[i]=k
    order2=order[:no][np.argsort(F[order[:no]],kind='mergesort')]
    A=np.zeros(n,np.float32); pr=PR.ravel()
    for a in range(no-1,-1,-1):
        i=order2[a]; A[i]+=pr[i]*cosl[i//W]; r=rec[i]
        if r>=0: A[r]+=A[i]
    return rec,order2,A,F
@njit
def erode(E,rec,order,A,cosl,W,k):
    e=E.ravel()
    for a in range(order.size):
        i=order[a]; r=rec[i]
        if r<0: continue
        y=i//W; dx=abs(i%W-r%W); dx=min(dx,1); dy=abs(y-r//W); L=np.sqrt((dx*cosl[y])**2+dy*dy); L=max(L,.1)
        b=max(e[r],0.0)
        if e[i]>b:
            f=k*np.sqrt(A[i])/L; e[i]=max((e[i]+f*b)/(1+f),1e-4)
cl4=np.cos(lat)
base=E.copy()
for it in range(14):
    jit=(rng.random(W*HH)*.02).astype(np.float32)
    rec,order,A,F=flow(E,PR,cl4,W,HH,jit); erode(E,rec,order,A,cl4,W,.00055)
    L=E>0
    E[L]+= (base[L]-E[L])*.10*np.clip(mn[L]+.15,0,1)   # continuing uplift
    if it in(3,8,12):
        g=gaussian_filter(E,.8,mode=('nearest','wrap')); E=np.where(L,np.maximum(E*.6+g*.4,1e-4),E)
    
jit=np.zeros(W*HH,np.float32); 
e,land,cl=climate(E); (Ta,Ra,ua,va),(Tb,Rb,ub,vb)=cl; prec=cal((Ra+Rb)/2)
PR=np.clip(up(prec),20,None)
rec,order,A,F=flow(E,PR,cl4,W,HH,jit); log('rivers; elevation max',E.max())
lake=(F.reshape(HH,W)-E>.035)&(E>0)
T=up((Ta+Tb)/2+6.2*np.clip(e,0,None)); T=T-6.2*np.clip(E,0,None); TR=up(np.abs(Ta-Tb))
sR=up(np.abs(Ra-Rb)/(Ra+Rb+1e-6))
jx=N(P,14,5,ox=3.)
np.savez('/tmp/planet_%d_%d.npz'%(SEED,W)+'',E=E.astype(np.float32),T=T,PR=PR,TR=TR,sR=sR,M=mn.astype(np.float32),V=V,rec=rec,order=order,A=A,F=F,lake=lake,jx=jx,
 ua=ua,va=va,ub=ub,vb=vb,Ta=Ta,Tb=Tb,prec=prec,e=e,land=land,seed=SEED)
log('saved')
