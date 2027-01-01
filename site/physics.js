// Solids and water. Solids: things that stand still, kept in a grid so that only the nearest are checked, and loose things
// that fall, slide, tip over, bounce and float. Water: a patch of surface around you that carries waves (the wave equation).
// Nothing here draws. Same code in the page and in Node.
const Phys=(()=>{
const C=8,key=(i,j)=>i*4096+j;let grid=new Map(),loose=[],stamp=0;
function reset(){grid=new Map();loose=[]}
// a post {x,z,r} or a block {x,z,hw,hd,cs,sn}, solid up to the height top. top(x,z,m) may be a function, for roofs
function add(s){const R=s.r??Math.hypot(s.hw,s.hd);s.R=R;for(let i=Math.floor((s.x-R-1)/C);i<=Math.floor((s.x+R+1)/C);i++)for(let j=Math.floor((s.z-R-1)/C);j<=Math.floor((s.z+R+1)/C);j++){const k=key(i,j);let g=grid.get(k);if(!g)grid.set(k,g=[]);g.push(s)}return s}
const NONE=[],near=(x,z)=>grid.get(key(Math.floor(x/C),Math.floor(z/C)))||NONE;
// how far a round thing of radius r at x,z is inside s, and which way is out: writes O, returns false when clear
const O={x:0,z:0,d:0};
function inside(s,x,z,r){const a=x-s.x,b=z-s.z;if(s.r!=null){const m=s.r+r,d=a*a+b*b;if(d>=m*m)return false;const l=Math.sqrt(d)||1e-4;O.x=a/l;O.z=b/l;O.d=m-l;return true}
 const u=a*s.cs+b*s.sn,v=-a*s.sn+b*s.cs,cu=Math.max(-s.hw,Math.min(s.hw,u)),cv=Math.max(-s.hd,Math.min(s.hd,v));let nu=u-cu,nv=v-cv;
 if(nu||nv){const l=Math.hypot(nu,nv);if(l>=r)return false;nu/=l;nv/=l;O.d=r-l}else{const eu=s.hw-Math.abs(u),ev=s.hd-Math.abs(v);if(eu<ev){nu=u<0?-1:1;nv=0;O.d=eu+r}else{nu=0;nv=v<0?-1:1;O.d=ev+r}}
 O.x=nu*s.cs-nv*s.sn;O.z=nu*s.sn+nv*s.cs;return true}
const topAt=(s,x,z,m)=>typeof s.top==='function'?s.top(x,z,m):s.top;
// slide a round body out of everything it touches. p is changed; the return value is the last thing it met
function free(p,r,foot,step=.5){let hit=null;for(let n=0;n<3;n++){let again=false;for(const s of near(p.x,p.z)){if(s.off||s.base>foot+1.9||!inside(s,p.x,p.z,r))continue;const ox=O.x,oz=O.z,d=O.d;if(topAt(s,p.x,p.z,r)<=foot+step)continue;p.x+=ox*d;p.z+=oz*d;p.nx=ox;p.nz=oz;hit=s;again=true}if(!again)break}return hit}
function touch(x,z,r,foot,step=.5){for(const s of near(x,z))if(!s.off&&!(s.base>foot+1.9)&&inside(s,x,z,r)&&topAt(s,x,z,r)>foot+step)return s;return null}
// ---------- loose things. E says where the floor and the water are
// e: bounce, m: weight, up: stands on its foot and can be tipped over, fl: how deep it sits in water, as a share of its height
function drop(o){const b={vx:0,vy:0,vz:0,tilt:0,w:0,rot:0,e:.3,m:1,fl:.5,...o,awake:0};loose.push(b);return b}
function kick(b,x,z,y=0){b.vx+=x/b.m;b.vz+=z/b.m;b.vy+=y/b.m;b.awake=1;b.still=0;const v=Math.hypot(b.vx,b.vz);if(b.up&&v>2.2&&Math.abs(b.tilt)<.2){b.rot=Math.atan2(-b.vx,b.vz);b.w=Math.min(9,v*1.3)}}
function step(dt,E){for(const b of loose){if(!b.awake&&!(b.boat&&b.near))continue;const n=Math.min(6,Math.ceil(Math.max(Math.hypot(b.vx,b.vy,b.vz)*dt/.3,dt/.02))),h=dt/n;let wet=0;
  for(let i=0;i<n;i++){const fl=E.floor(b.x,b.z,b.y),wl=E.water(b.x,b.z);wet=wl==null||wl<fl?0:Math.max(0,Math.min(1,(wl-b.y)/b.h));
   b.vy-=19*h;if(wet){b.vy+=19*wet/b.fl*h;const k=Math.exp(-h*wet*3.2);b.vy*=Math.exp(-h*(2+wet*5));const c=E.flow(b.x,b.z);b.vx=c[0]+(b.vx-c[0])*k;b.vz=c[1]+(b.vz-c[1])*k}
   b.x+=b.vx*h;b.z+=b.vz*h;b.y+=b.vy*h;const s=free(b,b.r,b.y,.25);if(s){const v=b.vx*b.nx+b.vz*b.nz;if(v<0){b.vx-=(1+b.e)*v*b.nx;b.vz-=(1+b.e)*v*b.nz}}
   const g=E.floor(b.x,b.z,b.y);if(b.y<=g){b.y=g;if(b.vy<-1.2){b.vy=-b.vy*b.e;if(b.vy<.8)b.vy=0}else b.vy=Math.max(0,b.vy);const f=Math.exp(-h*(b.roll?.55:Math.abs(b.tilt)>1?2.2:4.5));b.vx*=f;b.vz*=f;
    // round things run downhill
    if(b.roll){const sx=E.floor(b.x+.5,b.z,b.y)-E.floor(b.x-.5,b.z,b.y),sz=E.floor(b.x,b.z+.5,b.y)-E.floor(b.x,b.z-.5,b.y);if(Math.hypot(sx,sz)>.05){b.vx-=sx*9*h;b.vz-=sz*9*h}}}
   if(b.roll){b.rot=Math.atan2(-b.vx,b.vz);b.tilt+=Math.hypot(b.vx,b.vz)/b.r*h;if(b.tilt>Math.PI)b.tilt-=2*Math.PI}
   else if(b.up&&b.w){b.w+=Math.sin(Math.min(1.57,b.tilt))*14*h;b.tilt+=b.w*h;if(b.tilt>=1.5){b.tilt=1.5;b.w=b.w>3?-b.w*.25:0}else if(b.tilt<=0){b.tilt=0;b.w=0}}}
  b.wet=wet;const v=Math.hypot(b.vx,b.vy,b.vz);b.still=v<.12&&!b.w?(b.still||0)+dt:0;if(b.still>.5&&!wet){b.awake=0;b.vx=b.vy=b.vz=0}}}
// something heavy and round moving at vx,vz against the loose things. Returns how much of its own way it is pushed back
function shove(x,z,y,r,vx,vz,m=3){let bx=0,bz=0;for(const b of loose){const a=b.x-x,c=b.z-z,R=b.r+r,d=a*a+c*c;if(d>=R*R||b.y>y+1.9||b.y+b.h<y+.05)continue;const l=Math.sqrt(d)||1e-3,nx=a/l,nz=c/l,v=(vx-b.vx)*nx+(vz-b.vz)*nz,o=R-l,q=m/(m+b.m);b.x+=nx*o*q;b.z+=nz*o*q;bx-=nx*o*(1-q);bz-=nz*o*(1-q);if(v>0)kick(b,nx*v*1.15*q*b.m,nz*v*1.15*q*b.m,b.roll?v*.25*b.m:v*.08*b.m);else b.awake=1}return[bx,bz]}
// a blow: everything loose in front flies
function smash(x,z,y,yaw,far,f){let n=0;for(const b of loose){const a=b.x-x,c=b.z-z,d=Math.hypot(a,c);if(d>far+b.r||Math.abs(b.y-y)>2||(a*Math.sin(yaw)+c*Math.cos(yaw))<d*.2)continue;kick(b,Math.sin(yaw)*f,Math.cos(yaw)*f,f*.35);n++}return n}
// ---------- water: N by N cells of D metres around a centre that follows you
const N=96,D=.36;let a=new Float32Array(N*N),b_=new Float32Array(N*N),land=new Uint8Array(N*N),ci=null,cj=0,acc=0,live=0;
function pool(x,z,dry){const i=Math.round(x/D),j=Math.round(z/D);if(ci!=null&&Math.abs(i-ci)<6&&Math.abs(j-cj)<6)return;const di=ci==null?999:i-ci,dj=j-cj,A=new Float32Array(N*N),B=new Float32Array(N*N);if(Math.abs(di)<N&&Math.abs(dj)<N)for(let v=0;v<N;v++){const q=v+dj;if(q<0||q>=N)continue;for(let u=0;u<N;u++){const p=u+di;if(p<0||p>=N)continue;A[v*N+u]=a[q*N+p];B[v*N+u]=b_[q*N+p]}}a=A;b_=B;ci=i;cj=j;for(let v=0;v<N;v++)for(let u=0;u<N;u++)land[v*N+u]=dry((i+u-N/2)*D,(j+v-N/2)*D)?1:0}
const cell=(x,z)=>{const u=Math.round(x/D)-ci+N/2,v=Math.round(z/D)-cj+N/2;return ci==null||u<2||v<2||u>N-3||v>N-3?-1:v*N+u};
function poke(x,z,f,r=1){const c=cell(x,z);if(c<0)return;const n=Math.ceil(r);for(let v=-n;v<=n;v++)for(let u=-n;u<=n;u++){const k=c+v*N+u,w=1-Math.hypot(u,v)/(r+1);if(w>0&&a[k]!==undefined&&!land[k])a[k]=Math.max(-.7,Math.min(.7,a[k]+f*w))}live=1}
function waves(dt){if(!live||ci==null)return false;acc=Math.min(acc+dt,.05);let m=0;while(acc>1/60){acc-=1/60;m=0;for(let v=1;v<N-1;v++)for(let u=1;u<N-1;u++){const k=v*N+u;if(land[k]){b_[k]=0;continue}const h=a[k],L=land[k-1]?h:a[k-1],R=land[k+1]?h:a[k+1],U=land[k-N]?h:a[k-N],W=land[k+N]?h:a[k+N],e=u<7||v<7||u>N-8||v>N-8?.9:.988,n=(2*h-b_[k]+.2*(L+R+U+W-4*h))*e+(1-e)*0;b_[k]=n;if(n>m||-n>m)m=Math.abs(n)}const t=a;a=b_;b_=t;if(m<.002){a.fill(0);b_.fill(0);live=0;break}}return true}
const height=(x,z)=>{const c=cell(x,z);return c<0?0:a[c]};
return{reset,add,near,inside,O,free,touch,drop,kick,step,shove,smash,pool,poke,waves,height,N,D,get grid(){return a},get at(){return[(ci-N/2)*D,(cj-N/2)*D]},get live(){return live},get loose(){return loose},dryUp(){ci=null;a.fill(0);b_.fill(0);live=0}}})();
if(typeof globalThis!=='undefined')globalThis.Phys=Phys;
