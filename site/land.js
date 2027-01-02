// The whole planet as one flat country you can cross on foot: how high it stands, where its rivers run and how deep,
// and the roads from town to town with their bridges. Everything is worked out from the height map, the towns and the
// rivers of the world, so the same place is always the same. X runs east and Z runs south, in metres. The world is
// 200 km round, and sea level is 0. Nothing here draws. The same code runs in the page and in Node.
const Land=(()=>{
const PW=200000,K=360/PW,HW=2048,HH=1024,CELL=64,U=300,STEP=8;let KM,W,zones=[],zb=new Map(),rb=new Map(),rc=new Map(),eb=new Map(),ec=new Map(),edges=[],slots=[],rivers=[];
const cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),sm=t=>{t=cl(t);return t*t*(3-2*t)},wrap=x=>((x%PW)+PW)%PW,key=(x,z,c)=>Math.floor(wrap(x)/c)*4096+Math.floor(z/c)+2048;
// the short way round from a to b
const dx_=(a,b)=>{let d=(b-a)%PW;if(d>PW/2)d-=PW;if(d<-PW/2)d+=PW;return d};
function hkm(lon,lat){const x=((lon+180)/360*HW-.5+HW*2)%HW,y=Math.max(1,Math.min(HH-3,(90-lat)/180*HH-.5)),i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,r=hkm.r;
 for(let b=0;b<4;b++){const o=(j+b-1)*HW,p=KM[o+(i+HW-1)%HW],q=KM[o+i],s=KM[o+(i+1)%HW],t=KM[o+(i+2)%HW];r[b]=q+.5*u*(s-p+u*(2*p-5*q+4*s-t+u*(3*(q-s)+t-p)))}
 const[p,q,s,t]=r;return q+.5*v*(s-p+v*(2*p-5*q+4*s-t+v*(3*(q-s)+t-p)))}hkm.r=[0,0,0,0];
// kilometres of the map into metres under your feet: low land keeps its shape, and mountains are climbable
const F=h=>h>=0?130*h/(1+.3*h):Math.max(-38,h*70);
// noise on a grid that closes on itself round the world
const hs=(i,j)=>{let h=Math.imul(i,374761393)^Math.imul(j,668265263);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296};
const ns=(x,z,s,f)=>{const n=PW/s,X=wrap(x)/s*1,i=Math.floor(X),z_=z/s,j=Math.floor(z_);let u=X-i,v=z_-j;u=u*u*(3-2*u);v=v*v*(3-2*v);const a=i%n,b=(i+1)%n;return(hs(a+f,j)*(1-u)+hs(b+f,j)*u)*(1-v)+(hs(a+f,j+1)*(1-u)+hs(b+f,j+1)*u)*v-.5};
// how rugged the country is, from a coarse grid
const rg=new Map();function rough(x,z){const c=800,X=wrap(x)/c,Z=z/c,i=Math.floor(X),j=Math.floor(Z),u=X-i,v=Z-j,g=(a,b)=>{a=a%(PW/c);const k=a*4096+b+2048;let q=rg.get(k);if(q==null){let mn=1e9,mx=-1e9;for(let p=-2;p<3;p++)for(let r=-2;r<3;r++){const h=hkm((a*c+p*170)*K-180,-(b*c+r*170)*K);mn=Math.min(mn,h);mx=Math.max(mx,h)}rg.set(k,q=cl(.25+(mx-Math.max(mn,-.1))*.8,.25,1.25))}return q};
 return(g(i,j)*(1-u)+g(i+1,j)*u)*(1-v)+(g(i,j+1)*(1-u)+g(i+1,j+1)*u)*v}
const lonlat=(x,z)=>[wrap(x)*K-180,-z*K],at=(lon,lat)=>[wrap((lon+180)/K),-lat/K];
// the land before anybody dug or built
function raw(x,z){const h=hkm(wrap(x)*K-180,-z*K),r=rough(x,z);let y=F(h)+(ns(x,z,160,0)*22+ns(x,z,80,9000)*10+ns(x,z,40,18000)*5)*r*cl(Math.abs(h)*5,.12,1)+(ns(x,z,25,27000)*2.4+ns(x,z,10,36000)*.8)*r;return h<-.03?Math.min(y,-1.6):y}
const near=[];function zonesAt(x,z){const k=key(x,z,500);let l=zb.get(k);return l||near}
function town(x,z,y){for(const q of zonesAt(x,z)){const a=dx_(q.x,x),b=z-q.z,r=Math.sqrt(a*a+b*b);if(r<380){const f=sm((r-60)/320);y=y*f+(q.y+(ns(x,z,40,18000)*3+ns(x,z,25,27000)*1.6)*cl((r-30)/120))*(1-f)}}return y}
// ---------- rivers
const RL={d:0,w:0,l:0,tx:0,tz:0};
function riverAt(x,z){const L=rb.get(key(x,z,CELL));if(!L){const q=rc.get(key(x,z,1000));if(!q)return null;let n=0;for(const r of q)if(!rivers[r]){build(r);n=1}return n?riverAt(x,z):null}
 {const q=rc.get(key(x,z,1000));if(q&&!q.ok){let n=0;for(const r of q)if(!rivers[r]){build(r);n=1}q.ok=1;if(n)return riverAt(x,z)}}
 let bd=1e9,bi=-1,bu=0,br=null;for(let e=0;e<L.length;e+=2){const r=rivers[L[e]],i=L[e+1],ax=dx_(r.x[i],x),az=z-r.z[i],sx=r.x[i+1]-r.x[i],sz=r.z[i+1]-r.z[i],l=sx*sx+sz*sz||1,u=cl((ax*sx+az*sz)/l),d=(ax-sx*u)**2+(az-sz*u)**2;if(d<bd){bd=d;bi=i;bu=u;br=r}}
 if(!br)return null;const sx=br.x[bi+1]-br.x[bi],sz=br.z[bi+1]-br.z[bi],l=Math.hypot(sx,sz)||1;RL.d=Math.sqrt(bd);RL.w=br.w[bi]+(br.w[bi+1]-br.w[bi])*bu;RL.l=br.l[bi]+(br.l[bi+1]-br.l[bi])*bu;RL.tx=sx/l;RL.tz=sz/l;return RL}
function build(n){const s=W.riv[n],X=[],Z=[],w=[];rivers[n]={x:X,z:Z,w,l:[]};let px=wrap((s.x[0]+180)/K);const gx=[px],gz=[-s.y[0]/K],m=s.x.length;for(let i=1;i<m;i++){px+=dx_(wrap((s.x[i-1]+180)/K),wrap((s.x[i]+180)/K));gx.push(px);gz.push(-s.y[i]/K)}
 const c=(a,b,d,e,u)=>b+.5*u*(d-a+u*(2*a-5*b+4*d-e+u*(3*(b-d)+e-a)));for(let i=0;i+1<m;i++){const a=Math.max(0,i-1),d=Math.min(m-1,i+2),N=Math.max(1,Math.round(Math.hypot(gx[i+1]-gx[i],gz[i+1]-gz[i])/14));for(let q=0;q<N+(i+2===m?1:0);q++){const u=q/N;let x=c(gx[a],gx[i],gx[i+1],gx[d],u),z=c(gz[a],gz[i],gz[i+1],gz[d],u);const e=Math.min(1,(i+u)/2,(m-1-i-u)/2);x+=ns(x,z,100,45000)*56*e;z+=ns(x,z,100,54000)*56*e;X.push(x);Z.push(z);w.push(wide(s.w[i]+(s.w[i+1]-s.w[i])*u))}}
 // it goes round the middle of a town, not through it
 for(let i=0;i<X.length;i++)for(const q of zonesAt(X[i],Z[i])){const a=dx_(q.x,X[i]),b=Z[i]-q.z,r=Math.hypot(a,b),R=78+w[i]*1.3;if(r<260){const t=Math.sqrt(r*r+R*R*(1-sm((r-120)/140))),f=r<1?1:t/r;X[i]+=a*(f-1)+(r<1?t:0);Z[i]+=b*(f-1)}}
 // and it never runs uphill
 const L=rivers[n].l;let v=1e9;for(let i=0;i<X.length;i++){let lv=Math.max(0,F(hkm(wrap(X[i])*K-180,-Z[i]*K))-2.4);v=Math.min(v,lv);L.push(v)}
 for(let i=0;i<X.length;i++)for(const q of zonesAt(X[i],Z[i]))if(Math.hypot(dx_(q.x,X[i]),Z[i]-q.z)<330){(q.rv=q.rv||{})[n]??=L[i];L[i]=q.y-2.6>0?q.y-2.6:0}
 for(let t=0;t<3;t++){const o=L.slice();for(let i=0;i<L.length;i++){let a=0,k=0;for(let e=-5;e<=5;e++)if(o[i+e]!=null){a+=o[i+e];k++}L[i]=a/k}}
 for(let i=0;i+1<X.length;i++)for(const[a,b]of spread(X[i],Z[i],w[i]*1.3+62)){const k=key(a,b,CELL);let l=rb.get(k);if(!l)rb.set(k,l=[]);l.push(n,i)}}
const wide=w=>cl(3.5+Math.sqrt(Math.max(0,w))*.15,4,26);
function spread(x,z,R){const o=[],i0=Math.floor((x-R)/CELL),i1=Math.floor((x+R)/CELL),j0=Math.floor((z-R)/CELL),j1=Math.floor((z+R)/CELL);for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++)o.push([(i+.5)*CELL,(j+.5)*CELL]);return o}
// the ground without its roads, and how high the water stands at a place
function bare(x,z){let y=town(x,z,raw(x,z));const r=riverAt(x,z);if(r){const d=r.d,w=r.w,L=r.l;if(d<w*1.3+62){const e=d-w*1.25;y=Math.min(y,L+1.3+Math.max(0,e)*.55+Math.max(0,e-14)*.8);const v=L+1.3-Math.max(0,e-12)*.3;if(d>w*1.1&&y<v)y=v;y=Math.min(y,L+1.3-Math.min(4.6,1.6+w*.28)*sm((w*1.25-d)/(w*.55)))}}return y}
function water(x,z){const r=riverAt(x,z);return r&&r.d<r.w*1.35+1?Math.max(0,r.l):0}
// ---------- roads: every town has four ways out, along its two avenues
const AV=[[0,1],[.95783,.28735]],DIR=[AV[0],[-AV[0][0],-AV[0][1]],AV[1],[-AV[1][0],-AV[1][1]]];
// slots[p][k] = [edge, which end]. The opposite of way k is k^1
function network(alive){const n=zones.length,C=[],nb=(p,m)=>{const q=zones[p],l=[];for(let j=0;j<n;j++)if(j!==p&&alive(j)){const a=dx_(q.x,zones[j].x),b=zones[j].z-q.z,d=Math.hypot(a,b);if(d<m)l.push([d,j,a/d,b/d])}return l.sort((a,b)=>a[0]-b[0])};
 slots=zones.map(()=>[null,null,null,null]);edges=[];eb=new Map();ec=new Map();const all=[];
 for(let p=0;p<n;p++){if(!alive(p))continue;for(const[d,j,ux,uz]of nb(p,16000).slice(0,16))if(p<j||!all[j])C.push([d,p,j,ux,uz])}
 const seen=new Set(),L=[];for(const[d,p,j,ux,uz]of C){const k=Math.min(p,j)+':'+Math.max(p,j);if(seen.has(k))continue;seen.add(k);let sea=0;for(let i=1;i<12;i++)if(raw(zones[p].x+ux*d*i/12,zones[p].z+uz*d*i/12)<0)sea++;L.push([d*(1+sea*.22),p,j,ux,uz,d])}L.sort((a,b)=>a[0]-b[0]);
 const par=zones.map((_,i)=>i),find=a=>{while(par[a]!==a)a=par[a]=par[par[a]];return a},segs=[];
 const free_=(p,ux,uz,cos)=>{let b=-1,bc=cos;for(let k=0;k<4;k++)if(!slots[p][k]){const c=DIR[k][0]*ux+DIR[k][1]*uz;if(c>bc){bc=c;b=k}}return b};
 const clash=(p,j,d)=>{const a=zones[p],bx=dx_(a.x,zones[j].x),bz=zones[j].z-a.z;for(const s of segs){if(s[0]===p||s[0]===j||s[1]===p||s[1]===j)continue;const cx=dx_(a.x,zones[s[0]].x),cz=zones[s[0]].z-a.z;if(Math.abs(cx)>d+12000||Math.abs(cz)>d+12000)continue;const ex=dx_(zones[s[0]].x,zones[s[1]].x),ez=zones[s[1]].z-zones[s[0]].z,D=bx*ez-bz*ex;if(!D)continue;const t=(cx*ez-cz*ex)/D,u=(cx*bz-cz*bx)/D;if(t>-.05&&t<1.05&&u>-.05&&u<1.05)return true}
  for(let q=0;q<n;q++){if(q===p||q===j)continue;const cx=dx_(a.x,zones[q].x),cz=zones[q].z-a.z,t=(cx*bx+cz*bz)/(d*d);if(t<0||t>1)continue;if(Math.abs(cx*bz-cz*bx)/d<430)return true}return false};
 const join=(c,cos,must)=>{const[,p,j,ux,uz,d]=c;const a=free_(p,ux,uz,cos),b=free_(j,-ux,-uz,cos);if(a<0||b<0||!must&&clash(p,j,d))return false;const e=edges.length;slots[p][a]=[e,0];slots[j][b]=[e,1];edges.push({a:p,b:j,ka:a,kb:b,d});segs.push([p,j]);par[find(p)]=find(j);return true};
 const late=[];for(const c of L)if(c[5]>9000||!join(c,.2))late.push(c);
 // whoever is still cut off gets a road or a long bridge, as straight as can be had
 for(const[cos,must]of[[-.3,0],[-.3,1],[-1.1,1]])for(const c of late)if(find(c[1])!==find(c[2]))join(c,cos,must);
 for(let g=0;g<60;g++){const roots=new Map();for(let p=0;p<n;p++)if(alive(p)){const r=find(p);if(!roots.has(r))roots.set(r,[]);roots.get(r).push(p)}if(roots.size<2)break;const small=[...roots.values()].sort((a,b)=>a.length-b.length)[0];let best=null;for(const p of small)for(const[d,j,ux,uz]of nb(p,1e9))if(find(j)!==find(p)&&slots[p].includes(null)&&slots[j].includes(null)){if(!best||d<best[5])best=[d,p,j,ux,uz,d];break}if(!best||!join(best,-1.1,1))break}
 // ways that lead nowhere yet are streets that end at the last house
 for(let p=0;p<n;p++)if(alive(p))for(let k=0;k<4;k++)if(!slots[p][k]){slots[p][k]=[edges.length,0];edges.push({a:p,b:-1,ka:k,kb:0,d:0})}
 edges.forEach((e,i)=>{const c=curve(e,90);for(let q=0;q<c.length;q++)for(const a of[-250,250])for(const b of[-250,250]){const k=key(c[q][0]+a,c[q][1]+b,500);let l=ec.get(k);if(!l)ec.set(k,l=new Set());l.add(i)}});return{edges,slots,parts:new Set(zones.map((_,i)=>i).filter(alive).map(find)).size}}
// the line of a road: out along the avenue, a bend over the country, and in along another avenue. About `st` metres a step
function curve(e,st){const A=zones[e.a],o=[],D=DIR[e.ka],M=T_(e.a);if(e.b<0){for(let s=0;s<=M;s+=st)o.push([A.x+D[0]*s,A.z+D[1]*s]);return o}const B=zones[e.b],E=DIR[e.kb],bx=A.x+dx_(A.x,B.x),x0=A.x+D[0]*U,z0=A.z+D[1]*U,x1=bx+E[0]*U,z1=B.z+E[1]*U,d=Math.hypot(x1-x0,z1-z0),t=Math.min(d*.9,1600),n=Math.max(4,Math.ceil(d*1.1/st));
 for(let s=0;s<U;s+=st)o.push([A.x+D[0]*s,A.z+D[1]*s]);for(let i=0;i<=n;i++){const u=i/n,u2=u*u,u3=u2*u,a=2*u3-3*u2+1,b=u3-2*u2+u,c=3*u2-2*u3,f=u2-u3,w=Math.sin(u*Math.PI)**2*Math.min(90,d*.05);let x=a*x0+b*t*D[0]+c*x1+f*t*E[0],z=a*z0+b*t*D[1]+c*z1+f*t*E[1];x+=ns(x,z,500,63000)*w*2;z+=ns(z,x,500,72000)*w*2;o.push([x,z])}
 for(let s=Math.floor((U-1)/st)*st;s>=0;s-=st)o.push([bx+E[0]*s,B.z+E[1]*s]);return o}
let T_=()=>262;
function path(i){const e=edges[i];if(e.x)return e;const c=curve(e,STEP),n=c.length;e.x=c.map(p=>p[0]);e.z=c.map(p=>p[1]);e.s=[0];for(let q=1;q<n;q++)e.s.push(e.s[q-1]+Math.hypot(e.x[q]-e.x[q-1],e.z[q]-e.z[q-1]));e.len=e.s[n-1];
 const g=[],need=[];for(let q=0;q<n;q++){const y=bare(e.x[q],e.z[q]),w=water(e.x[q],e.z[q]);g.push(y);need.push(y<w+1.1?w+3.9:-1e9)}
 // the road rolls more gently than the land, clears the water, and is never steeper than one in seven
 let h=g.map((y,q)=>Math.max(y,need[q]));const ya=zones[e.a].y,yb=e.b<0?0:zones[e.b].y,pin=q=>{if(e.s[q]<16)h[q]=ya;if(e.b>=0&&e.len-e.s[q]<16)h[q]=yb};
 for(let t=0;t<3;t++){const o=h.slice(),R=t?3:6;for(let q=0;q<n;q++){let a=0,k=0;for(let r=-R;r<=R;r++)if(q+r>=0&&q+r<n){a+=o[q+r];k++}h[q]=a/k}for(let q=0;q<n;q++){if(need[q]>-1e8)for(let r=-3;r<=3;r++)if(h[q+r]!=null)h[q+r]=Math.max(h[q+r],need[q]-Math.max(0,Math.abs(r)-1)*.5);pin(q)}}
 const G=q=>(e.s[q]-e.s[q-1])*.135,up=a=>{for(let q=1;q<n;q++)a[q]=Math.max(a[q],a[q-1]-G(q));for(let q=n-2;q>=0;q--)a[q]=Math.max(a[q],a[q+1]-G(q+1));return a},dn=a=>{for(let q=1;q<n;q++)a[q]=Math.min(a[q],a[q-1]+G(q));for(let q=n-2;q>=0;q--)a[q]=Math.min(a[q],a[q+1]+G(q+1));return a};
 // half of a steep hill is cut away and half of the hollow is filled; the two ends stay where the towns are
 {const a=up(h.slice()),b=dn(h.slice());h=h.map((_,q)=>(a[q]+b[q])/2);const fix=()=>{for(let q=0;q<n;q++){const s0=Math.max(0,e.s[q]-16)*.135,s1=Math.max(0,e.len-e.s[q]-16)*.135;h[q]=cl(h[q],ya-s0,ya+s0);if(e.b>=0)h[q]=cl(h[q],yb-s1,yb+s1)}};fix();for(let q=0;q<n;q++)h[q]=Math.max(h[q],need[q]);up(h)}
 e.h=h;e.br=g.map((y,q)=>need[q]>-1e8||h[q]-y>7?1:0);for(let q=1;q<n-1;q++)if(!e.br[q]&&e.br[q-1]&&e.br[q+1])e.br[q]=1;
 for(let q=0;q+1<n;q++)for(const[a,b]of spread((e.x[q]+e.x[q+1])/2,(e.z[q]+e.z[q+1])/2,46)){const k=key(a,b,CELL);let l=eb.get(k);if(!l)eb.set(k,l=[]);l.push(i,q)}return e}
// the nearest road to a place, within 44 m: d how far to the side, h how high it lies, br a bridge, s how far along it
function roadAt(x,z){const k5=key(x,z,500),c=ec.get(k5);if(!c)return null;if(!c.ok){for(const i of c)path(i);c.ok=1}const L=eb.get(key(x,z,CELL));if(!L)return null;let bd=1e9,be=null,bi=0,bq=0,bu=0;for(let t=0;t<L.length;t+=2){const e=edges[L[t]];if(e.off)continue;const q=L[t+1],ax=dx_(e.x[q],x),az=z-e.z[q],sx=e.x[q+1]-e.x[q],sz=e.z[q+1]-e.z[q],l=sx*sx+sz*sz||1,u=cl((ax*sx+az*sz)/l),d=(ax-sx*u)**2+(az-sz*u)**2;if(d<bd){bd=d;be=e;bi=L[t];bq=q;bu=u}}
 if(!be||bd>2000)return null;RO.d=Math.sqrt(bd);RO.h=be.h[bq]+(be.h[bq+1]-be.h[bq])*bu;RO.br=be.br[bq]||be.br[bq+1];RO.e=bi;RO.s=be.s[bq]+(be.s[bq+1]-be.s[bq])*bu;return RO}
const RO={d:0,h:0,br:0,e:0,s:0};
// the ground as it is, with cuttings and banks where a road runs. on: are there roads in this year?
let on=true;function H(x,z){let y=bare(x,z);if(!on)return y;const r=roadAt(x,z);if(!r)return y;const t=1-sm((r.d-6.2)/(r.br?4:12+Math.min(25,Math.abs(y-r.h)*1.3)));if(t<=0)return y;if(r.br)return Math.min(y,y*(1-t)+(r.h-.7)*t);return y*(1-t)+(r.h-.02)*t}
// a place s metres along a road, seen from end a (or b, when back)
function along(i,s){const e=path(i);s=cl(s,0,e.len);let a=0,b=e.s.length-2;while(a<b){const m=(a+b+1)>>1;if(e.s[m]<=s)a=m;else b=m-1}const u=(s-e.s[a])/(e.s[a+1]-e.s[a]||1),sx=e.x[a+1]-e.x[a],sz=e.z[a+1]-e.z[a],l=Math.hypot(sx,sz)||1;return{x:e.x[a]+sx*u,z:e.z[a]+sz*u,h:e.h[a]+(e.h[a+1]-e.h[a])*u,tx:sx/l,tz:sz/l,br:e.br[a]}}
function init(km,w){KM=km;W=w;const P=w.prov;rb.clear();rc.clear();rivers=[];zb.clear();
 zones=Array.from({length:w.n},(_,p)=>{let lon=P.lon[p],lat=P.lat[p];if(hkm(lon,lat)<=.015){let ok=0;for(let r=1;r<30&&!ok;r++)for(let a=0;a<12;a++){const x=lon+Math.cos(a*.5236)*r*.1,y=lat+Math.sin(a*.5236)*r*.1;if(hkm(x,y)>.02){lon=x;lat=y;ok=1;break}}}const[x,z]=at(lon,lat);return{p,x,z,y:Math.max(3.2,F(hkm(lon,lat)))}});
 for(const q of zones)for(const a of[-400,0,400])for(const b of[-400,0,400]){const k=key(q.x+a,q.z+b,500);let l=zb.get(k);if(!l)zb.set(k,l=[]);if(!l.includes(q))l.push(q)}
 w.riv.forEach((r,i)=>{for(let q=0;q<r.x.length;q++){const[x,z]=at(r.x[q],r.y[q]);for(const a of[-350,350])for(const b of[-350,350]){const k=key(x+a,z+b,1000);let l=rc.get(k);if(!l)rc.set(k,l=[]);if(!l.includes(i))l.push(i)}}})}
return{zonesAt,init,network,PW,K,AV,DIR,H,bare,water,riverAt,roadAt,along,path,lonlat,at,dx:dx_,wrap,ns,hs,rivers:n=>{const q=rivers[n];return q},riversIn:(x,z)=>rc.get(key(x,z,1000)),edgesIn:(x,z)=>ec.get(key(x,z,500)),get zones(){return zones},get edges(){return edges},get slots(){return slots},get roads(){return on},set roads(v){on=v},set reach(f){T_=f},hkm,
 // the town nearest to a place, and how far it is
 nearest(x,z,skip=-1){let b=-1,bd=1e18;for(const q of zones){if(q.p===skip)continue;const a=dx_(q.x,x),c=z-q.z,d=a*a+c*c;if(d<bd){bd=d;b=q.p}}return[b,Math.sqrt(bd)]}}})();
if(typeof module!=='undefined')globalThis.Land=module.exports=Land;
