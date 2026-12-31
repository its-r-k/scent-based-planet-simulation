// Stand on the planet. Terrain comes from the real height map; plants from the climate; houses from who lives there that year.
const Ground=(()=>{
let gl,HM,Pm,Pi,Pv,Ps,on=false,sc=null,yaw=0,pit=-.02,px=0,pz=0,walk=0,strafe=0,M={},vq,air=[1,1,1],t0=0,vapB,vap=[],keys={},drag=null;
const HW=2048,HH=1024,D=Math.PI/180;
const km=i=>{const h=HM[i*4+2];return h>40?Math.pow((h-40)/215,2)*7.6:-Math.pow((40-h)/40,2)*7};
function hkm(lon,lat){const x=((lon+180)/360*HW-.5+HW)%HW,y=Math.max(1,Math.min(HH-3,(90-lat)/180*HH-.5)),i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;const g=(a,b)=>km(((j+b)*HW)+((i+a+HW)%HW));const c=(p,q,r,s,t)=>q+.5*t*(r-p+t*(2*p-5*q+4*r-s+t*(3*(q-r)+s-p)));const r=[-1,0,1,2].map(b=>c(g(-1,b),g(0,b),g(1,b),g(2,b),u));return c(r[0],r[1],r[2],r[3],v)}
const h2=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)};
const ns=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);return(h2(i,j)*(1-u)+h2(i+1,j)*u)*(1-v)+(h2(i,j+1)*(1-u)+h2(i+1,j+1)*u)*v-.5};
const fb=(x,y,o)=>{let s=0,a=1;for(let k=0;k<o;k++){s+=a*ns(x,y);a*=.5;x=x*2.03+7;y=y*2.03+3}return s};
const VT=`#version 300 es
in vec3 p,n,col;uniform mat4 V;out vec3 vc,vw,vn;void main(){vc=col;vw=p;vn=n;gl_Position=V*vec4(p,1.);}`;
const COMMON=`uniform vec3 eye,fog,sun;uniform float fd;vec3 lit(vec3 c,vec3 n,vec3 w){float l=max(dot(n,sun),0.);vec3 k=c*(vec3(.44,.45,.52)+vec3(.78,.70,.58)*l);float d=length(w-eye);return mix(k,fog,1.-exp(-pow(d/fd,1.5)));}`;
const FT=`#version 300 es
precision highp float;in vec3 vc,vw,vn;out vec4 o;${COMMON}uniform float sea,tm;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 c=vc*(.80+.26*n2(vw.xz*1.7)+.16*n2(vw.xz*.31));o=vec4(lit(c,normalize(vn),vw),1.);}`;
const VI=`#version 300 es
in vec3 p,n;in vec3 io,is,ic;in float ir;uniform mat4 V;uniform float sway,tm;out vec3 vc,vw,vn;void main(){float c=cos(ir),s=sin(ir);mat2 R=mat2(c,s,-s,c);vec3 q=p*is;q.xz=R*q.xz;q.x+=sway*sin(tm*1.6+io.x*.3+io.z*.2)*q.y*.012;vec3 m=n/is;m.xz=R*m.xz;vn=normalize(m);vw=q+io;vc=ic*(.86+.14*p.y);gl_Position=V*vec4(vw,1.);}`;
const FI=`#version 300 es
precision highp float;in vec3 vc,vw,vn;out vec4 o;${COMMON}void main(){o=vec4(lit(vc,normalize(vn),vw),1.);}`;
const VSK=`#version 300 es
in vec2 p;out vec2 q;void main(){q=p;gl_Position=vec4(p,.9999,1.);}`;
const FSK=`#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform vec3 fog,top,sun,f,r,u;uniform vec2 a;uniform float tm;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 d=normalize(f+r*q.x*a.x+u*q.y*a.y);float e=max(d.y,0.);vec3 c=mix(fog,top,pow(e,.55));float s=max(dot(d,sun),0.);c+=vec3(1.,.86,.66)*(pow(s,900.)*1.2+pow(s,14.)*.22);
 if(d.y>.02){vec2 p=d.xz/d.y*1.3+tm*.008;float k=n2(p)*.55+n2(p*2.1)*.3+n2(p*4.3)*.15;c=mix(c,vec3(1.)*.55+fog*.5,smoothstep(.52,.86,k)*.62*smoothstep(.02,.25,d.y));}o=vec4(c,1.);}`;
const VV=`#version 300 es
in vec4 a;in vec4 col;uniform mat4 V;uniform float ph;out vec4 vc;void main(){gl_Position=V*vec4(a.xyz,1.);vc=col;gl_PointSize=min(a.w*ph/max(gl_Position.w,1.),ph*.32);}`;
const FV=`#version 300 es
precision mediump float;in vec4 vc;out vec4 o;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.0,d)*vc.a;o=vec4(vc.rgb*a,a);}`;
// ---------- meshes (unit size, base at y=0)
function mesh(tris){const p=[];for(const t of tris){const[a,b,c]=t,u=[0,1,2].map(i=>b[i]-a[i]),v=[0,1,2].map(i=>c[i]-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;for(const q of t)p.push(...q,...n.map(x=>x/l))}return new Float32Array(p)}
const quad=(a,b,c,d)=>[[a,b,c],[a,c,d]];
function lathe(pr,k){const t=[];for(let i=0;i<k;i++){const a=i/k*6.2832,b=(i+1)/k*6.2832;for(let j=0;j+1<pr.length;j++){const[r,y]=pr[j],[s,z]=pr[j+1],P=(R,A,Y)=>[R*Math.cos(A),Y,R*Math.sin(A)];if(r)t.push([P(r,a,y),P(s,b,z),P(r,b,y)]);if(s)t.push([P(r,a,y),P(s,a,z),P(s,b,z)])}}return t}
const box=[...quad([-.5,0,.5],[.5,0,.5],[.5,1,.5],[-.5,1,.5]),...quad([.5,0,-.5],[-.5,0,-.5],[-.5,1,-.5],[.5,1,-.5]),...quad([.5,0,.5],[.5,0,-.5],[.5,1,-.5],[.5,1,.5]),...quad([-.5,0,-.5],[-.5,0,.5],[-.5,1,.5],[-.5,1,-.5]),...quad([-.5,1,.5],[.5,1,.5],[.5,1,-.5],[-.5,1,-.5])];
const gable=[...quad([-.5,0,.5],[.5,0,.5],[.5,1,0],[-.5,1,0]),...quad([.5,0,-.5],[-.5,0,-.5],[-.5,1,0],[.5,1,0]),[[.5,0,.5],[.5,0,-.5],[.5,1,0]],[[-.5,0,-.5],[-.5,0,.5],[-.5,1,0]]];
const SHAPE={box,gable,cone:lathe([[.5,0],[0,1]],9),pyr:lathe([[.72,0],[0,1]],4),dome:lathe([[.5,0],[.47,.4],[.34,.74],[.16,.95],[0,1]],10),cyl:lathe([[.5,0],[.42,1],[0,1]],9),vault:(()=>{const t=[];for(let i=0;i<8;i++){const a=i/8*Math.PI,b=(i+1)/8*Math.PI,P=(A,x)=>[x,Math.sin(A),Math.cos(A)*.5];t.push(...quad(P(a,-.5),P(a,.5),P(b,.5),P(b,-.5)));t.push([P(a,.5),[.5,0,0],P(b,.5)],[P(b,-.5),[-.5,0,0],P(a,-.5)])}return t})(),
 blob:lathe([[0,0],[.34,.14],[.5,.46],[.4,.78],[0,1]],8),tuft:lathe([[.12,0],[.5,.6],[.2,.95],[0,1]],6),umb:lathe([[.05,.5],[.5,.72],[.42,.9],[0,1]],9),trunk:lathe([[.5,0],[.3,1],[0,1]],6),robe:lathe([[.5,0],[.37,.45],[.3,.8],[.16,1],[0,1]],12),ball:lathe([[0,0],[.36,.13],[.5,.45],[.42,.8],[.2,.97],[0,1]],12),hood:lathe([[.56,.1],[.58,.5],[.44,.86],[0,1.08]],12)};
function init(g,relief){gl=g;HM=Globe.pixels(relief,HW,HH);Pm=Globe.prog(VT,FT);Pi=Globe.prog(VI,FI);Ps=Globe.prog(VSK,FSK);Pv=Globe.prog(VV,FV);for(const k in SHAPE){const m=mesh(SHAPE[k]),b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,m,gl.STATIC_DRAW);M[k]={b,n:m.length/6}}
 vq=gl.createVertexArray();gl.bindVertexArray(vq);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const l=gl.getAttribLocation(Ps.p,'p');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);vapB={v:gl.createVertexArray(),b:gl.createBuffer()};gl.bindVertexArray(vapB.v);gl.bindBuffer(gl.ARRAY_BUFFER,vapB.b);for(const[n,o]of[['a',0],['col',16]]){const l=gl.getAttribLocation(Pv.p,n);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,32,o)}gl.bindVertexArray(null)}
// ---------- one scene
const S=920,G=150;
const hex=h=>[0,2,4].map(i=>parseInt(h.substr(i,2),16)/255),mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t),cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const BIO={tundra:['8f8a78','a39d86',.06,'cone'],'high mountain':['8d7f78','a08a80',.05,'cone'],desert:['dca587','f0c3a4',.012,'umb'],steppe:['c9a357','b99c50',.02,'blob'],savanna:['cfa757','b5943f',.08,'umb'],'open woodland':['8f9544','a3a04e',.28,'blob'],'dry forest':['8a8c3f','a08a45',.4,'umb'],'boreal forest':['54684a','6a7550',.85,'cone'],'temperate forest':['4d7145','5f8048',.85,'blob'],'monsoon forest':['3d6b3f','5b7d42',.9,'blob'],rainforest:['245941','2f6a42',1.25,'blob']};
const TREE={cone:['1f4a3c','2f5d47'],blob:['2c5e3c','6d8a3c'],umb:['55702f','8a8a3a']};
function H(x,z){const s=sc,lon=s.lon+x*s.k/s.cl,lat=s.lat-z*s.k;let y=(hkm(lon,lat)-s.h0)*s.vs;const r=Math.hypot(x,z),rough=s.rough;y+=(fb(x*.006+s.sx,z*.006,4)*22+fb(x*.03+s.sx,z*.03,3)*3)*rough*cl(r/260,.10,1);const fl=cl((r-60)/300);y=y*fl+(s.y0)*(1-fl)*(1-cl(r/600));
 if(s.river){const cx=s.ra*z+60*Math.sin(z*.008+s.sx)+s.roff,d=Math.abs(x-cx)/s.river;if(d<2.6)y=Math.min(y,s.wl-3.2+Math.max(0,d-1)*3.4+(d>1?.3:0))}return y}
function scene(o){let{lon,lat}=o;// step to dry ground if the point is at sea
 if(hkm(lon,lat)<=.004){let ok=0;for(let r=1;r<30&&!ok;r++)for(let a=0;a<12;a++){const x=lon+Math.cos(a*.5236)*r*.12/Math.cos(lat*D),y=lat+Math.sin(a*.5236)*r*.12;if(hkm(x,y)>.012){lon=x;lat=y;ok=1;break}}}
 const r=Lang.rng(o.p*977+13),k=1.25/1400;let mn=1e9,mx=-1e9;for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){const h=hkm(lon+i*.1/Math.cos(lat*D),lat+j*.1);mn=Math.min(mn,h);mx=Math.max(mx,h)}
 const h0=hkm(lon,lat),vs=Math.min(420,190/Math.max(.05,mx-Math.max(mn,-.25)));sc={...o,lon,lat,k,cl:Math.cos(lat*D),h0,vs,rough:cl(.25+(mx-mn)*.8,.25,1.3),sx:r()*90,y0:0,river:o.riv>250?cl(6+Math.sqrt(o.riv)*.22,7,34):0,ra:r()*.5-.25,roff:(r()<.5?-1:1)*(70+r()*40),r};
 sc.sea=(0-h0)*vs;if(sc.sea>-2.4){sc.y0=0;sc.sea=-2.4}sc.wl=Math.max(sc.sea+.1,-2.6);sc.coastal=mn<0;
 const b=BIO[o.biome]||BIO.steppe,c1=hex(b[0]),c2=hex(b[1]),snow=o.T<-4,v=[],idx=[],pos=[];const crd=i=>{const u=(i/G)*2-1;return Math.sign(u)*Math.pow(Math.abs(u),1.7)*S*1.25};
 const hs=new Float32Array((G+1)*(G+1));for(let j=0;j<=G;j++)for(let i=0;i<=G;i++)hs[j*(G+1)+i]=H(crd(i),crd(j));
 for(let j=0;j<=G;j++)for(let i=0;i<=G;i++){const x=crd(i),z=crd(j),y=hs[j*(G+1)+i],a=Math.min(G,i+1),bb=Math.max(0,i-1),c=Math.min(G,j+1),d=Math.max(0,j-1);const nx=-(hs[j*(G+1)+a]-hs[j*(G+1)+bb])/(crd(a)-crd(bb)),nz=-(hs[c*(G+1)+i]-hs[d*(G+1)+i])/(crd(c)-crd(d)),l=Math.hypot(nx,1,nz);
  let col=mix(c1,c2,cl(fb(x*.011+3,z*.011,3)+.5));const st=1-1/l;col=mix(col,hex('7d6d68'),cl((st-.12)*5));if(y<sc.wl+2.2)col=mix(col,o.coast&&y<sc.sea+2.4?hex('ead0a6'):hex('8c7a55'),cl((sc.wl+2.2-y)/1.5)*.85);if(snow||y/vs+h0>4.2)col=mix(col,[.95,.96,.98],cl(1.1-st*3));
  if(o.pop>30&&Math.hypot(x,z)<o.town*.92)col=mix(col,hex('b59a7c'),.55*cl(1.2-Math.hypot(x,z)/o.town));v.push(x,y,z,nx/l,1/l,nz/l,...col)}
 for(let j=0;j<G;j++)for(let i=0;i<G;i++){const a=j*(G+1)+i,b=a+1,c=a+G+1,d=c+1;idx.push(a,c,b,b,c,d)}
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);const B=[gl.createBuffer(),gl.createBuffer()];gl.bindBuffer(gl.ARRAY_BUFFER,B[0]);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);for(const[n,o2]of[['p',0],['n',12],['col',24]]){const l=gl.getAttribLocation(Pm.p,n);if(l<0)continue;gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,3,gl.FLOAT,false,36,o2)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,B[1]);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(idx),gl.STATIC_DRAW);gl.bindVertexArray(null);sc.ter={vao,n:idx.length,B};populate()}
function free(){if(!sc)return;if(sc.ter){gl.deleteVertexArray(sc.ter.vao);sc.ter.B.forEach(b=>gl.deleteBuffer(b))}for(const k in sc.in||{}){gl.deleteVertexArray(sc.in[k].vao);gl.deleteBuffer(sc.in[k].b)}}
const WALL=[['c9a27e','b98863','d8b795'],['e2d3bd','d6bfa2','cdb79c'],['8a5a44','a06a4c','73503f'],['b9b0a8','a49b95','c9c2ba'],['b8674e','c98462','a5563f']],ROOF=['8a5b3c','c58a62','4d3a3c','5f6f7a','6d3b34'];
function populate(){const s=sc,o=s,r=Lang.rng(o.p*31+7),I={};const add=(k,x,y,z,sx,sy,sz,rot,c)=>{(I[k]=I[k]||[]).push(x,y,z,sx,sy,sz,...c,rot)};const jit=(c,a=.12)=>c.map(v=>cl(v*(1+(r()-.5)*a*2)));
 // town: ring streets around an open square; form follows the people, scale follows the census, detail follows the century
 const T=o.pop>30?o.town:0,y0=o.year;s.houses=[];
 if(o.pop>=.4){const n=Math.min(520,Math.round(o.pop<30?4+o.pop*.4:18+Math.pow(o.pop,.62)*3.6)),w=WALL[o.arch].map(hex),rf=hex(ROOF[o.arch]);let tries=0;while(s.houses.length<n&&tries++<n*6){const a=r()*6.2832,ring=T?26+Math.pow(r(),.75)*(T-20):18+r()*46;const x=Math.cos(a)*ring,z=Math.sin(a)*ring;if(T&&(Math.abs(x)<5||Math.abs(z-x*.3)<5))continue;const h=H(x,z);if(h<s.wl+.8)continue;if(s.houses.some(q=>Math.abs(q[0]-x)<q[2]&&Math.abs(q[1]-z)<q[2]))continue;
   const big=T?cl(1.25-ring/T)*(o.pop>900?1:.5):0,ind=y0>8700&&o.pop>250,fl=(ind?1.6:1)*(1+Math.floor(big*r()*(y0>7000?4.6:y0>4000?2.8:1.6))),wd=4.6+r()*4+big*3.4,dp=4.4+r()*3.4+big*2,hh=2.7*fl+.5,rot=a+(r()<.5?0:1.5708)+(r()-.5)*.16,c=jit(r.pick(w)),k=o.arch,y=h-.6;s.houses.push([x,z,wd*.62+3.4]);
   if(o.pop<30||y0<2600&&k!==1){add('cyl',x,y,z,wd*.8,2.5,wd*.8,rot,c);add(k===0?'dome':'cone',x,y+2.4,z,wd*1.02,k===0?2.2:3.4,wd*1.02,rot,jit(rf));continue}
   if(k===0){add('cyl',x,y,z,wd,hh,wd,rot,c);add('dome',x,y+hh,z,wd*.92,wd*.5,wd*.92,rot,jit(rf))}
   else if(k===1){add('box',x,y,z,wd,hh,dp,rot,c);if(r()<.6)add('box',x,y+hh,z,wd*.6,2.6,dp*.62,rot,jit(c))}
   else if(k===2){add('box',x,y,z,wd,hh,dp,rot,c);add('gable',x,y+hh,z,wd*1.12,3+wd*.42,dp*1.2,rot,jit(rf))}
   else if(k===3){add('box',x,y,z,wd*.82,hh*1.35,dp*.82,rot,c);add('pyr',x,y+hh*1.35,z,wd*.92,wd*.62,dp*.92,rot+.7854,jit(rf))}
   else{add('box',x,y,z,wd*1.35,hh*.8,dp,rot,c);add('vault',x,y+hh*.8,z,wd*1.4,dp*.42,dp*1.04,rot,jit(rf))}
   for(let f=0;f<Math.min(4,fl);f++)if(k!==0){const cs=Math.cos(rot),sn=Math.sin(rot),L=(k===3?dp*.82:dp)*.5+.03;for(const q of[-.26,.26])for(const sd of[1,-1]){const u=q*wd*.9;add('box',x+u*cs-sd*L*sn,y+1.5+f*2.7,z+u*sn+sd*L*cs,.8,1.2,.12,rot,y0>9400&&r()<.6?[1,.86,.55]:[.16,.12,.14])}}
   if(ind&&r()<.05){add('cyl',x+wd,y,z,2.6,22+r()*16,2.6,0,hex('7a4a40'));s.chim=(s.chim||[]).concat([[x+wd,y+30,z]])}}
  // the censer in the square, or its heirs
  if(T&&y0>2450){const q=H(0,0);add('cyl',0,q-.3,0,7,1,7,0,hex('a49b95'));add('cyl',0,q+.6,0,1.1,3.2,1.1,0,hex('6d5a4a'));add('dome',0,q+3.6,0,3,-1.7,3,0,hex('b87b3c'));s.censer=1}
  if(o.pop>600&&y0>3000){const a=1.1,x=Math.cos(a)*20,z=Math.sin(a)*20,q=H(x,z)-.5;add('box',x,q,z,11,13,11,a,jit(w[0]));add('box',x,q+13,z,8,9,8,a,jit(w[1]));for(let e=0;e<4;e++)for(const u of[-3.2,0,3.2])for(const[v,yy]of[[5.52,3],[5.52,8]]){const b=a+e*1.5708;add('box',x+u*Math.cos(b)-v*Math.sin(b),q+yy,z+u*Math.sin(b)+v*Math.cos(b),1,2.4,.16,b,y0>9400?[1,.86,.55]:[.16,.12,.14])}add('box',x,q+22,z,5,7,5,a,jit(w[2]));add(['dome','box','pyr','pyr','vault'][o.arch],x,q+29,z,6,7,6,a+.7854*(o.arch>1&&o.arch<4),rf)}
  if(y0>9766&&o.pop>400){const x=-34,z=-T*.5,q=H(x,z);for(let i=0;i<9;i++)add('box',x,q+i*6,z,3.2-i*.3,.5,3.2-i*.3,i*.4,hex('b8443a'));add('box',x,q,z,.7,58,.7,0,hex('d8d4d0'))}
  if(o.coast&&y0>2918&&s.coastal)s.boats=1}
 // trees and, near the path, what the place smells of
 const b=BIO[o.biome]||BIO.steppe,dens=b[2]*(y0>5000&&o.pop>400?.55:1),nT=Math.round(1500*Math.min(1.1,dens));const gc=TREE[b[3]].map(hex);
 for(let i=0,t=0;i<nT&&t<nT*4;t++){const a=r()*6.2832,q=(T?T*.8:34)+Math.pow(r(),.62)*S*.95,x=Math.cos(a)*q,z=Math.sin(a)*q,h=H(x,z);if(h<s.wl+1.2||fb(x*.012+9,z*.012,2)+.5<.62-dens*.5)continue;i++;const g=(b[3]==='cone'?1.15:1)*(o.biome==='rainforest'?1.7:1)*(.65+r()*.8),c=jit(mix(gc[0],gc[1],r()),.14),y=h-.4;
  if(b[3]==='cone'){add('trunk',x,y,z,.7*g,3*g,.7*g,0,[.32,.23,.19]);add('cone',x,y+2*g,z,5*g,6*g,5*g,r(),c);add('cone',x,y+5*g,z,3.7*g,6*g,3.7*g,r(),jit(c,.05))}
  else if(b[3]==='umb'){add('trunk',x,y,z,.7*g,6*g,.7*g,0,[.42,.31,.24]);add('umb',x,y+1.4*g,z,8.5*g,6.6*g,8.5*g,r(),c)}
  else{add('trunk',x,y,z,.9*g,5*g,.9*g,0,[.36,.27,.21]);add('blob',x,y+2.6*g,z,6.6*g,6.4*g,6.6*g,r()*6,c);if(g>1)add('blob',x+2*g,y+4.6*g,z+g,4.4*g,4.6*g,4.4*g,r()*6,jit(c,.07))}}
 for(const[k,st]of o.stock){const c=o.cols[k],n=Math.round(st*190);for(let i=0;i<n;i++){const cl_=Math.floor(i/14),ca=h2(cl_+k*7,o.p)*6.28,cd=(T?T*.62:20)+h2(cl_,o.p+k)*150,x=Math.cos(ca)*cd+(r()-.5)*22,z=Math.sin(ca)*cd+(r()-.5)*22,h=H(x,z);if(h<s.wl+.5)continue;const g=.8+r()*1.1;if(k===0||k===5){add('trunk',x,h-.2,z,.4*g,3.2*g,.4*g,0,[.36,.25,.2]);add(k===0?'cone':'umb',x,h+(k===0?1.6*g:-.6*g),z,3.6*g,5.4*g,3.6*g,r()*6,jit(c,.1))}else{add('tuft',x,h-.1,z,1.3*g,1.5*g,1.3*g,r()*6,jit(c,.1));add('tuft',x+g*.7,h-.1,z+.4,.9*g,1.1*g,.9*g,r()*6,[.22,.4,.26])}}}
 const old=s.in||{};for(const k in old){gl.deleteVertexArray(old[k].vao);gl.deleteBuffer(old[k].b)}s.in={};
 for(const k in I){const vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,M[k].b);for(const[n,o2]of[['p',0],['n',12]]){const l=gl.getAttribLocation(Pi.p,n);if(l<0)continue;gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,3,gl.FLOAT,false,24,o2)}const bf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(I[k]),gl.STATIC_DRAW);for(const[n,c,o2]of[['io',3,0],['is',3,12],['ic',3,24],['ir',1,36]]){const l=gl.getAttribLocation(Pi.p,n);if(l<0)continue;gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,c,gl.FLOAT,false,40,o2);gl.vertexAttribDivisor(l,1)}s.in[k]={vao,b:bf,n:I[k].length/10}}gl.bindVertexArray(null);
 vap=[];const tot=o.air.reduce((a,b)=>a+b,0);s.vt=tot;for(let i=0;i<(tot>.02?Math.min(210,60+tot*70):0);i++){let q=r()*tot,k=0;while(k<8&&(q-=o.air[k])>0)k++;vap.push({k,x:(r()-.5)*300,y:1+r()*r()*26,z:(r()-.5)*300,s:5+r()*17,p:r()*6})}}
// ---------- people: bodies are rebuilt every frame because they move
let folk=[],fb_={},VPl=null,vh=1,vw_=1;
function bodies(tm){const I={},add=(k,x,y,z,sx,sy,sz,rot,c)=>{(I[k]=I[k]||[]).push(x,y,z,sx,sy,sz,...c,rot)};
 for(const f of folk){const y=Math.max(H(f.x,f.z),sc.wl)-.05,k=f.h,s=Math.sin(f.yaw),c=Math.cos(f.yaw),st=f.mv?Math.sin(tm*7+f.ph):0,bob=f.mv?Math.abs(st)*.05:Math.sin(tm*1.6+f.ph)*.012,P=(a,b)=>[f.x+(c*a+s*b)*k,f.z+(-s*a+c*b)*k],ro=-f.yaw;
  for(const e of[-1,1]){const[x,z]=P(e*.12,.05+e*st*.17);add('box',x,y,z,.13*k,.12*k,.26*k,ro,[.2,.14,.13])}
  add('robe',f.x,y+(.07+bob)*k,f.z,.66*k,1.32*k,.52*k,ro,f.c);add('robe',f.x,y+(.98+bob)*k,f.z,.62*k,.42*k,.54*k,ro,f.sc);
  for(const e of[-1,1]){const tk=f.talk&&e>0?.2+Math.sin(tm*5+f.ph)*.09:0,[x,z]=P(e*.31,.04-e*st*.13+tk);add('trunk',x,y+(.62+bob+tk*.9)*k,z,.17*k,.56*k,.17*k,ro,f.c);add('ball',x,y+(.54+bob+tk*.9)*k,z,.12*k,.12*k,.12*k,ro,f.sk)}
  {const[x,z]=P(0,.03);add('ball',x,y+(1.34+bob)*k,z,.32*k,.38*k,.32*k,ro,f.sk)}{const[x,z]=P(0,-.03);add('hood',x,y+(1.42+bob)*k,z,.33*k,.32*k,.35*k,ro,f.hr)}
  for(const e of[-1,1]){const[x,z]=P(e*.065,.187);add('box',x,y+(1.5+bob)*k,z,.035*k,.045*k,.02*k,ro,[.08,.05,.07])}{const[x,z]=P(0,.2);add('box',x,y+(1.445+bob)*k,z,.05*k,.07*k,.05*k,ro,f.sk)}
  if(f.jar){const[x,z]=P(0,.34);add('ball',x,y+(.68+bob)*k,z,.24*k,.27*k,.24*k,ro,[.62,.36,.25]);add('ball',x,y+(.91+bob)*k,z,.13*k,.1*k,.13*k,ro,f.sc)}}
 return I}
function drawFolk(tm){const I=bodies(tm);gl.uniform1f(Pi.u.sway,0);for(const k in I){let d=fb_[k];if(!d){d=fb_[k]={v:gl.createVertexArray(),b:gl.createBuffer()};gl.bindVertexArray(d.v);gl.bindBuffer(gl.ARRAY_BUFFER,M[k].b);for(const[n,o2]of[['p',0],['n',12]]){const l=gl.getAttribLocation(Pi.p,n);if(l<0)continue;gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,3,gl.FLOAT,false,24,o2)}gl.bindBuffer(gl.ARRAY_BUFFER,d.b);for(const[n,c,o2]of[['io',3,0],['is',3,12],['ic',3,24],['ir',1,36]]){const l=gl.getAttribLocation(Pi.p,n);if(l<0)continue;gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,c,gl.FLOAT,false,40,o2);gl.vertexAttribDivisor(l,1)}}
  gl.bindVertexArray(d.v);gl.bindBuffer(gl.ARRAY_BUFFER,d.b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(I[k]),gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLES,0,M[k].n,I[k].length/10)}}
const clear=(x,z,m=.6)=>Math.hypot(x,z)<S*.5&&H(x,z)>sc.wl+.4&&!sc.houses.some(q=>Math.hypot(q[0]-x,q[1]-z)<q[2]-2.4+m);
// where a point in the scene lands on the screen, in CSS pixels; null when behind the viewer
function proj(x,up,z){if(!VPl)return null;const y=Math.max(H(x,z),sc.wl)+up,v=[0,1,3].map(i=>VPl[i]*x+VPl[4+i]*y+VPl[8+i]*z+VPl[12+i]);return v[2]<.4?null:[(v[0]/v[2]*.5+.5)*vw_,(.5-v[1]/v[2]*.5)*vh,v[2]]}
function face(x,z,k,tilt=-.1){let d=Math.atan2(x-px,z-pz)-yaw;d=Math.atan2(Math.sin(d),Math.cos(d));yaw+=d*k;pit+=(tilt-pit)*k}
let onTap=null;
function enter(o){free();sc=null;yaw=Math.atan2(0,1);scene(o);const s=sc,D0=o.pop>30?o.town*.92+22:58;let b=[0,D0],bh=-1e9;for(let a=0;a<72;a++){const d=D0+(a%3)*9,x=Math.cos(a*.2618)*d,z=Math.sin(a*.2618)*d,h=H(x,z);let cr=99;for(const q of s.houses){cr=Math.min(cr,Math.hypot(q[0]-x,q[1]-z)-q[2]);for(const t of[12,24,36])cr=Math.min(cr,Math.hypot(q[0]-x*(1-t/Math.hypot(x,z)),q[1]-z*(1-t/Math.hypot(x,z)))-q[2]+6)}const sc2=(h>s.wl+1.4?0:-99)-Math.abs(h-9)*.4+Math.min(cr,14)*1.6;if(sc2>bh){bh=sc2;b=[x,z]}}px=b[0];pz=b[1];yaw=Math.atan2(-px,-pz);pit=-.02;on=true;t0=performance.now()}
function update(o){if(!sc)return;const keep=['lon','lat','k','cl','h0','vs','rough','sx','y0','river','ra','roff','r','sea','wl','coastal','ter','in'];const n={...o};for(const k of keep)n[k]=sc[k];sc=n;populate()}
function mul(a,b){const o=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)o[j*4+i]+=a[k*4+i]*b[j*4+k];return o}
let lt=0;function draw(cv,ac){const now=performance.now(),tm=(now-t0)/1000,dt=Math.min(.06,(now-lt)/1000);lt=now;const s=sc,w=cv.width,h=cv.height;let f=walk+(keys.w||keys.ArrowUp?1:0)-(keys.s||keys.ArrowDown?1:0);if(keys.a||keys.ArrowLeft)yaw+=dt*1.4;if(keys.d||keys.ArrowRight)yaw-=dt*1.4;
 if(f){const sp=dt*15*f,nx=px+Math.sin(yaw)*sp,nz=pz+Math.cos(yaw)*sp;const free_=(x,z)=>Math.hypot(x,z)<S*.8&&H(x,z)>s.wl-.5&&!s.houses.some(q=>Math.hypot(q[0]-x,q[1]-z)<q[2]-2.6);if(free_(nx,nz)){px=nx;pz=nz}else if(free_(nx,pz))px=nx;else if(free_(px,nz))pz=nz}
 const ey=Math.max(H(px,pz),s.wl)+2.1+(f?Math.sin(tm*9)*.07:0),F=[Math.sin(yaw)*Math.cos(pit),Math.sin(pit),Math.cos(yaw)*Math.cos(pit)],Rr=[-Math.cos(yaw),0,Math.sin(yaw)],U=[Rr[1]*F[2]-Rr[2]*F[1],Rr[2]*F[0]-Rr[0]*F[2],Rr[0]*F[1]-Rr[1]*F[0]];
 const asp=w/h,ty=asp<1?.66:.52,tx=ty*asp,n=.3,fr=2600;const Pj=new Float32Array([1/tx,0,0,0,0,1/ty,0,0,0,0,-(fr+n)/(fr-n),-1,0,0,-2*fr*n/(fr-n),0]);const e=[px,ey,pz],dt3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];const Vw=new Float32Array([Rr[0],U[0],-F[0],0,Rr[1],U[1],-F[1],0,Rr[2],U[2],-F[2],0,-dt3(Rr,e),-dt3(U,e),dt3(F,e),1]),VP=mul(Pj,Vw);
 const cold=s.T<0,fog=mix(cold?[.86,.9,.95]:[.93,.86,.80],ac,.34+.18*cl(s.vt)),top=mix(cold?[.45,.6,.78]:[.30,.52,.74],ac,.16),sn=[-.52,.46,.72],sl=Math.hypot(...sn),sun=sn.map(x=>x/sl),fd=s.biome==='rainforest'?430:620;
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.clearColor(...fog,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 gl.useProgram(Ps.p);const su=(P)=>{if(P.u.fog)gl.uniform3f(P.u.fog,...fog);if(P.u.sun)gl.uniform3f(P.u.sun,...sun);if(P.u.eye)gl.uniform3f(P.u.eye,...e);if(P.u.fd)gl.uniform1f(P.u.fd,fd);if(P.u.V)gl.uniformMatrix4fv(P.u.V,false,VP);if(P.u.tm)gl.uniform1f(P.u.tm,tm)};su(Ps);gl.uniform3f(Ps.u.top,...top);gl.uniform3f(Ps.u.f,...F);gl.uniform3f(Ps.u.r,...Rr);gl.uniform3f(Ps.u.u,...U);gl.uniform2f(Ps.u.a,tx,ty);gl.bindVertexArray(vq);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.useProgram(Pm.p);su(Pm);gl.bindVertexArray(s.ter.vao);gl.drawElements(gl.TRIANGLES,s.ter.n,gl.UNSIGNED_INT,0);
 gl.useProgram(Pi.p);su(Pi);for(const k in s.in){gl.uniform1f(Pi.u.sway,/blob|tuft|umb/.test(k)?1:0);gl.bindVertexArray(s.in[k].vao);gl.drawArraysInstanced(gl.TRIANGLES,0,M[k].n,s.in[k].n)}
 VPl=VP;vw_=cv.clientWidth;vh=cv.clientHeight;if(folk.length)drawFolk(tm);
 water(VP,su,mix([.10,.40,.45],fog,.22),s.river&&!s.coastal?s.wl:Math.max(s.sea,s.river?s.wl:s.sea),tm,fog,e,fd);
 // scent on the wind
 const[wu,wv]=s.wind,wl=Math.hypot(wu,wv)||1,vx=wu/wl,vz=-wv/wl,sp=dt*(3+wl*1.1),o=new Float32Array(vap.length*8+800);let k=0;for(const v of vap){v.x+=vx*sp;v.z+=vz*sp;for(const q of['x','z']){const d=v[q]-(q==='x'?px:pz);if(d>150)v[q]-=300;if(d<-150)v[q]+=300}const y=Math.max(H(v.x,v.z),s.wl)+v.y+Math.sin(tm*.7+v.p)*1.2,c=s.cols[v.k],d=Math.hypot(v.x-px,v.z-pz);o.set([v.x,y,v.z,v.s,...c,.20*cl((150-d)/50)*cl((d-5)/14)],k);k+=8}
 const puff=(x,y,z,c,N,g)=>{for(let i=0;i<N;i++){const u=((tm*.13+i/N)%1);if(k+8>o.length)return;o.set([x+vx*u*g*2+Math.sin(tm+i)*u*2,y+u*g,z+vz*u*g*2,2+u*g*.75,...c,.34*(1-u)],k);k+=8}};if(s.censer)puff(0,H(0,0)+3.6,0,ac,12,16);for(const q of(s.chim||[]).slice(0,5))puff(...q,[.3,.27,.28],9,30);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.useProgram(Pv.p);su(Pv);gl.uniform1f(Pv.u.ph,h/ty/2*1.4);gl.bindVertexArray(vapB.v);gl.bindBuffer(gl.ARRAY_BUFFER,vapB.b);gl.bufferData(gl.ARRAY_BUFFER,o.subarray(0,k),gl.DYNAMIC_DRAW);gl.drawArrays(gl.POINTS,0,k/8);gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null)}
let Pw,wv_;function water(VP,su,col,y,tm,fog,e,fd){if(!sc.river&&!sc.coastal)return;if(!Pw){Pw=Globe.prog(`#version 300 es
in vec2 p;uniform mat4 V;uniform float y;out vec3 w;void main(){w=vec3(p.x*1150.,y,p.y*1150.);gl_Position=V*vec4(w,1.);}`,`#version 300 es
precision highp float;in vec3 w;out vec4 o;uniform vec3 eye,fog,sun,col;uniform float fd,tm;void main(){float d=length(w-eye);vec2 g=vec2(cos(w.x*.35+tm*1.3)+cos(w.x*.9+w.z*.7-tm*1.9),cos(w.z*.42-tm)+cos(w.z*1.1-w.x*.5+tm*2.1))*.045/(1.+d*.02);vec3 n=normalize(vec3(g.x,1.,g.y)),v=normalize(eye-w);float f=pow(1.-max(dot(n,v),0.),3.);vec3 c=mix(col,fog,f*.8);c+=vec3(1.,.9,.7)*pow(max(dot(reflect(-sun,n),v),0.),120.)*.7;c=mix(c,fog,1.-exp(-pow(d/fd,1.5)));o=vec4(c,1.);}`);wv_=gl.createVertexArray();gl.bindVertexArray(wv_);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const l=gl.getAttribLocation(Pw.p,'p');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0)}
 gl.useProgram(Pw.p);su(Pw);gl.uniform3f(Pw.u.col,...col);gl.uniform1f(Pw.u.y,y);gl.bindVertexArray(wv_);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
function look(el){el.addEventListener('pointerdown',e=>{if(!on)return;el.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,e.pointerId,e.clientX,e.clientY,performance.now()]});el.addEventListener('pointerup',e=>{if(on&&drag&&onTap&&Math.hypot(e.clientX-drag[3],e.clientY-drag[4])<12&&performance.now()-drag[5]<600)onTap(e.clientX,e.clientY)});el.addEventListener('pointermove',e=>{if(!on||!drag||drag[2]!==e.pointerId)return;yaw+=(e.clientX-drag[0])*.0052;pit=cl(pit+(e.clientY-drag[1])*.004,-.7,.8);drag[0]=e.clientX;drag[1]=e.clientY});for(const n of['pointerup','pointercancel'])el.addEventListener(n,()=>drag=null);addEventListener('keydown',e=>{if(on&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){keys[e.key]=1}});addEventListener('keyup',e=>{delete keys[e.key]})}
return{init,enter,update,draw,look,proj,face,clear,set folk(v){folk=v},set onTap(f){onTap=f},get pos(){return{x:px,z:pz,yaw,town:sc.town,pop:sc.pop}},leave(){on=false;folk=[];keys={};walk=0},set walk(v){walk=v},get on(){return on}}
})();
