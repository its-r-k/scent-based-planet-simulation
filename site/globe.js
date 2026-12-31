// The planet: one shaded sphere, river ribbons, drifting scent, and a text layer on top.
const Globe=(()=>{
let gl,cv,ov,cx,W,P={},T={},lut,R=1,cxp,cyp,dpr=1,riverN=0,vaoQ,vaoR,ptBuf,vaoP;
const V={lon:-60,lat:-8,z:1,tl:null};let mode=0,dirty=true,labels=[],provData=null,parts=[],onCentre=null;
const D=Math.PI/180;
const VS=`#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FS=`#version 300 es
precision highp float;precision highp sampler2D;out vec4 o;
uniform vec2 c;uniform float R;uniform mat3 M;uniform sampler2D land,rel,prov,lut,clim;uniform int mode;uniform vec3 air;uniform float px,dark;
float h1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z)*2.-1.;}
vec4 L(vec2 u){vec4 t=texelFetch(prov,ivec2(int(fract(u.x)*2048.),int(clamp(u.y,0.,.9999)*1024.)),0);int id=int(t.r*255.+.5)+int(t.g*255.+.5)*256;return id==0?vec4(-1.):texelFetch(lut,ivec2(id,0),0);}
vec3 ramp(float t,vec3 a,vec3 b,vec3 d,vec3 e){return t<.33?mix(a,b,t*3.):t<.66?mix(b,d,(t-.33)*3.):mix(d,e,(t-.66)*3.);}
void main(){vec2 q=(gl_FragCoord.xy-c)/R;float r2=dot(q,q);
 if(r2>1.){float d=sqrt(r2)-1.;float w=.16;float a=exp(-d/w*3.2)*.62*step(d,w*3.);vec3 k=mix(air,vec3(1.),.35);o=vec4(k*a,a);return;}
 vec3 n=vec3(q,sqrt(1.-r2));vec3 g=n*M;float zoomed=clamp((R/px-900.)/2500.,0.,1.);
 vec3 gw=g;if(zoomed>0.){vec3 s=g*260.;gw=normalize(g+zoomed*.0011*vec3(ns(s),ns(s+31.),ns(s+67.)));}
 vec2 u=vec2(atan(gw.y,gw.x)/6.2831853+.5,.5-asin(clamp(gw.z,-1.,1.))/3.14159265);
 vec2 dx=dFdx(u),dy=dFdy(u);dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
 vec3 alb=textureGrad(land,u,dx,dy).rgb;vec4 rr=textureGrad(rel,u,dx,dy);float h=rr.b*255.;bool isL=h>40.5;
 alb*=1.+zoomed*(.10*ns(g*520.)+.08*ns(g*1400.))*(isL?1.:.35);
 vec2 e=(rr.rg*255.-128.)/127.;vec2 gr=sign(e)*e*e*1.6;
 vec3 east=normalize(vec3(-g.y,g.x,1e-5)),north=cross(g,east);vec3 nn=normalize(g-(east*gr.x-north*gr.y)*(2.3+zoomed));vec3 nv=M*nn;
 vec3 l=normalize(vec3(-.55,.62,.72));float lam=max(dot(nv,l),0.),flatl=max(dot(n,l),0.);float sh=.34+.86*lam+.12*n.z;
 vec3 col=alb;vec4 t=L(u);
 if(mode==1||mode==2||mode==4){if(t.x>=0.&&isL){float w=t.a;col=mix(alb*.75,t.rgb,w);float k=max(1./2048.,px/R/6.2831853*1.1);float ck=k/max(cos(asin(g.z)),.2);
   vec4 a1=L(u+vec2(ck,0)),a2=L(u+vec2(0,k)),a3=L(u-vec2(ck,0)),a4=L(u-vec2(0,k));float bd=0.;if(a1.x>=0.&&distance(a1,t)>.012)bd=1.;if(a2.x>=0.&&distance(a2,t)>.012)bd=1.;if(a3.x>=0.&&distance(a3,t)>.012)bd=1.;if(a4.x>=0.&&distance(a4,t)>.012)bd=1.;col=mix(col,col*.28,bd*.8);}
   else if(!isL)col=alb*.92;}
 else if(mode==3){if(t.x>=0.&&isL)col=mix(alb*.42,t.rgb,t.a);else col=alb*.62;}
 else if(mode==7){if(t.x>=0.&&isL)col=mix(alb*.35,t.rgb,t.a);else col=alb*.6;}
 else if(mode==5){vec3 k=textureGrad(clim,u,dx,dy).rgb;if(isL)col=ramp(k.g,vec3(.93,.72,.50),vec3(.80,.80,.42),vec3(.16,.58,.55),vec3(.10,.22,.55));else col=alb*.7;}
 else if(mode==6){vec3 k=textureGrad(clim,u,dx,dy).rgb;float tt=clamp(k.r*1.02,0.,1.);vec3 q2=ramp(tt,vec3(.92,.95,1.),vec3(.35,.55,.85),vec3(.95,.80,.40),vec3(.88,.22,.16));col=isL?q2:mix(alb*.7,q2,.35);}
 col*=sh;if(!isL){vec3 hv=normalize(l+vec3(0,0,1));col+=pow(max(dot(n,hv),0.),70.)*.32;}
 float rim=pow(1.-n.z,2.6);col=mix(col,mix(air,vec3(1.),.25),rim*.62);
 float aa=clamp((1.-sqrt(r2))*R/px/1.2,0.,1.);o=vec4(col,1.)*aa+vec4(mix(air,vec3(1.),.35)*.62,.62)*(1.-aa);}`;
const RV=`#version 300 es
in vec2 k;in vec3 a,b;in vec2 w;uniform mat3 M;uniform vec2 c,sz;uniform float R,ws;out float vz;
void main(){vec3 A=M*a,B=M*b;vec2 pa=A.xy*R+c,pb=B.xy*R+c;vec2 d=pb-pa;float len=max(length(d),1e-3);d/=len;vec2 n=vec2(-d.y,d.x);float ww=mix(w.x,w.y,k.x)*ws;vec2 p=mix(pa,pb,k.x)+n*k.y*ww*.5+d*(k.x*2.-1.)*ww*.3;vz=mix(A.z,B.z,k.x);gl_Position=vec4(p/sz*2.-1.,0.,1.);}`;
const RF=`#version 300 es
precision highp float;in float vz;out vec4 o;uniform vec4 col;void main(){if(vz<.02)discard;o=col*smoothstep(.02,.25,vz);}`;
const PV=`#version 300 es
in vec3 a;in vec4 col;in float s;uniform mat3 M;uniform vec2 c,sz;uniform float R,ps;out vec4 vc;
void main(){vec3 A=M*a*1.006;vc=col*smoothstep(0.,.22,A.z);gl_Position=vec4((A.xy*R+c)/sz*2.-1.,0.,1.);gl_PointSize=A.z>0.?s*ps:0.;}`;
const PF=`#version 300 es
precision mediump float;in vec4 vc;out vec4 o;void main(){vec2 d=gl_PointCoord-.5;float a=smoothstep(.5,.12,length(d))*vc.a;o=vec4(vc.rgb*a,a);}`;
function prog(vs,fs){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const u={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name)}return{p,u}}
function tex(img,mip,nearest){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,nearest?gl.CLAMP_TO_EDGE:gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,nearest?gl.NEAREST:gl.LINEAR);if(mip)gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,nearest?gl.NEAREST:mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);return t}
const xyz=(lon,lat)=>{const a=lat*D,b=lon*D;return[Math.cos(a)*Math.cos(b),Math.cos(a)*Math.sin(b),Math.sin(a)]};
// rows of the matrix are the view axes, so M*v = view coordinates (column-major for GL)
function axes(){const f=xyz(V.lon,V.lat),e=[-Math.sin(V.lon*D),Math.cos(V.lon*D),0],n=[f[1]*e[2]-f[2]*e[1],f[2]*e[0]-f[0]*e[2],f[0]*e[1]-f[1]*e[0]];return[e,n,f]}
const mat=()=>{const[e,n,f]=axes();return new Float32Array([e[0],n[0],f[0],e[1],n[1],f[1],e[2],n[2],f[2]])};
function project(lon,lat){const v=xyz(lon,lat),[e,n,f]=axes(),d=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];return[cxp+d(v,e)*R,cyp-d(v,n)*R,d(v,f)]}
function unproject(x,y){const q=(x-cxp)/R,p=-(y-cyp)/R,r2=q*q+p*p;if(r2>1)return null;const z=Math.sqrt(1-r2),[e,n,f]=axes(),v=[0,1,2].map(i=>e[i]*q+n[i]*p+f[i]*z);return[Math.atan2(v[1],v[0])/D,Math.asin(Math.max(-1,Math.min(1,v[2])))/D]}
function provAt(lon,lat){const x=Math.floor((((lon+180)/360)%1+1)%1*2048),y=Math.max(0,Math.min(1023,Math.floor((90-lat)/180*1024)));for(const[a,b]of[[0,0],[3,0],[-3,0],[0,3],[0,-3],[5,5],[-5,5],[5,-5],[-5,-5]]){const i=((Math.max(0,Math.min(1023,y+b)))*2048+(x+a+2048)%2048)*4,id=provData[i]+provData[i+1]*256;if(id)return id-1}return-1}
function pixels(img,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,w,h);return x.getImageData(0,0,w,h).data}
function init(canvas,over,world,wind,img){W=world;cv=canvas;ov=over;cx=ov.getContext('2d');gl=cv.getContext('webgl2',{antialias:false,alpha:true,premultipliedAlpha:true,powerPreference:'low-power'});if(!gl)throw Error('WebGL2');
 P.g=prog(VS,FS);P.r=prog(RV,RF);P.p=prog(PV,PF);const mx=gl.getParameter(gl.MAX_TEXTURE_SIZE);let land=img.land;if(mx<4096){const c=document.createElement('canvas');c.width=2048;c.height=1024;c.getContext('2d').drawImage(land,0,0,2048,1024);land=c}
 T.land=tex(land,true);T.rel=tex(img.relief,true);T.prov=tex(img.prov,false,true);T.clim=tex(img.clim,true);provData=pixels(img.prov,2048,1024);
 lut=gl.createTexture();setLUT(new Uint8Array((W.n+1)*4));
 vaoQ=gl.createVertexArray();gl.bindVertexArray(vaoQ);let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);let l=gl.getAttribLocation(P.g.p,'p');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);
 const seg=[];for(const r of W.riv)for(let i=0;i+1<r.x.length;i++)seg.push(...xyz(r.x[i],r.y[i]),...xyz(r.x[i+1],r.y[i+1]),r.w[i],r.w[i+1]);riverN=seg.length/8;
 vaoR=gl.createVertexArray();gl.bindVertexArray(vaoR);b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,-1,1,-1,0,1,1,1]),gl.STATIC_DRAW);l=gl.getAttribLocation(P.r.p,'k');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0);
 b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(seg),gl.STATIC_DRAW);for(const[n,s,o]of[['a',3,0],['b',3,12],['w',2,24]]){l=gl.getAttribLocation(P.r.p,n);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,32,o);gl.vertexAttribDivisor(l,1)}
 vaoP=gl.createVertexArray();gl.bindVertexArray(vaoP);ptBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,ptBuf);for(const[n,s,o]of[['a',3,0],['col',4,12],['s',1,28]]){l=gl.getAttribLocation(P.p.p,n);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,32,o)}gl.bindVertexArray(null);
 wf=wind;controls();resize()}
function setLUT(a){gl.bindTexture(gl.TEXTURE_2D,lut);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W.n+1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,a);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);dirty=true}
let pad={l:0,r:0,t:0,b:0};
let Q_=1;function resize(){dpr=Math.min(2,devicePixelRatio||1);const w=cv.clientWidth,h=cv.clientHeight;cv.width=Math.round(w*dpr*Q_);cv.height=Math.round(h*dpr*Q_);ov.width=Math.round(w*dpr);ov.height=Math.round(h*dpr);place()}
function place(){const w=cv.clientWidth-pad.l-pad.r,h=cv.clientHeight-pad.t-pad.b;cxp=pad.l+w/2;cyp=pad.t+h/2;R=Math.min(w*.47,h*.47)*V.z;dirty=true}
const setPad=p=>{pad={...pad,...p};place()};
// ---------- drifting scent
let wf,src=[],srcW=[],srcT=0,N=1500,H=7,pt=[],season=0;
function setSources(list){src=list;srcT=0;srcW=list.map(s=>srcT+=s[2]);for(const p of pt)if(Math.random()<.5)p.life=Math.min(p.life,20+Math.random()*50)}
function spawn(p){if(!srcT){p.dead=1;return}let r=Math.random()*srcT,a=0,b=srcW.length-1;while(a<b){const m=(a+b)>>1;if(srcW[m]<r)a=m+1;else b=m}const s=src[a];p.dead=0;p.lon=s[0]+(Math.random()-.5)*2.4/Math.max(.2,Math.cos(s[1]*D));p.lat=s[1]+(Math.random()-.5)*2.4;p.c=s[3];p.life=60+Math.random()*190;p.age=0;p.h=[]}
const wv=(f,x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,g=(a,b)=>(f[Math.max(0,Math.min(63,b))*128+((a%128)+128)%128]-128)/8;return(g(i,j)*(1-u)+g(i+1,j)*u)*(1-v)+(g(i,j+1)*(1-u)+g(i+1,j+1)*u)*v};
function windAt(lon,lat){const x=(lon+180)/360*128-.5,y=(90-lat)/180*64-.5,s=.5+.5*Math.sin(season);return[wv(wf.ua,x,y)*s+wv(wf.ub,x,y)*(1-s),wv(wf.va,x,y)*s+wv(wf.vb,x,y)*(1-s)]}
let acc=0;function step(k){season+=.0016*k;acc+=k;while(pt.length<N){const p={};spawn(p);p.age=Math.random()*100;pt.push(p)}const save=acc>=3;if(save)acc=0;
 for(const p of pt){if(p.dead){if(srcT)spawn(p);continue}if(save){p.h.unshift(xyz(p.lon,p.lat));if(p.h.length>H)p.h.pop()}const[u,v]=windAt(p.lon,p.lat);p.lon+=u*.032*k/Math.max(.2,Math.cos(p.lat*D))+(Math.random()-.5)*.05;p.lat+=v*.032*k+(Math.random()-.5)*.05;p.age+=k;if(p.age>p.life||Math.abs(p.lat)>86)spawn(p)}}
const buf=new Float32Array(1500*8*8);
function draw(air,dark,strength){if(V.tl)fly();const M=mat(),w=cv.width,h=cv.height,c=[cxp*dpr,h-cyp*dpr],r=R*dpr;gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.disable(gl.BLEND);
 let p=P.g;gl.useProgram(p.p);['land','rel','prov','lut','clim'].forEach((n,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,n==='lut'?lut:T[n]);gl.uniform1i(p.u[n],i)});gl.activeTexture(gl.TEXTURE0);
 gl.uniform2f(p.u.c,...c);gl.uniform1f(p.u.R,r);gl.uniform1f(p.u.px,dpr);gl.uniformMatrix3fv(p.u.M,false,M);gl.uniform1i(p.u.mode,mode);gl.uniform3f(p.u.air,...air);gl.bindVertexArray(vaoQ);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 p=P.r;gl.useProgram(p.p);gl.uniformMatrix3fv(p.u.M,false,M);gl.uniform2f(p.u.c,...c);gl.uniform2f(p.u.sz,w,h);gl.uniform1f(p.u.R,r);gl.uniform1f(p.u.ws,dpr*.055*Math.min(4,.55+V.z*.42));const al=mode===5||mode===0?.95:.55;gl.uniform4f(p.u.col,.24*al,.62*al,.66*al,al);gl.bindVertexArray(vaoR);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,riverN);
 if(strength>0){let k=0;for(const q of pt){if(q.dead||!q.h)continue;const f=Math.min(1,q.age/18)*Math.min(1,(q.life-q.age)/40)*strength;if(f<=0)continue;for(let i=0;i<q.h.length&&k<buf.length/8;i++){const v=q.h[i],o=k*8;buf[o]=v[0];buf[o+1]=v[1];buf[o+2]=v[2];buf[o+3]=q.c[0];buf[o+4]=q.c[1];buf[o+5]=q.c[2];buf[o+6]=f*(.78-.1*i);buf[o+7]=5.4-i*.35;k++}}
  gl.bindVertexArray(vaoP);gl.bindBuffer(gl.ARRAY_BUFFER,ptBuf);gl.bufferData(gl.ARRAY_BUFFER,buf.subarray(0,k*8),gl.DYNAMIC_DRAW);p=P.p;gl.useProgram(p.p);gl.uniformMatrix3fv(p.u.M,false,M);gl.uniform2f(p.u.c,...c);gl.uniform2f(p.u.sz,w,h);gl.uniform1f(p.u.R,r);gl.uniform1f(p.u.ps,dpr*Math.min(2.4,.72+V.z*.16));gl.drawArrays(gl.POINTS,0,k)}
 gl.bindVertexArray(null);text()}
// ---------- names
function text(){cx.setTransform(dpr,0,0,dpr,0,0);cx.clearRect(0,0,cv.clientWidth,cv.clientHeight);const boxes=[];cx.textAlign='center';cx.textBaseline='middle';cx.lineJoin='round';
 for(const l of labels){if(V.z<l.z0||l.z1&&V.z>l.z1)continue;const[x,y,z]=project(l.lon,l.lat);if(z<.18||x<-40||y<-20||x>cv.clientWidth+40||y>cv.clientHeight+20)continue;const fs=l.s*Math.min(1.5,.86+V.z*.05);cx.font=`${l.it?'italic ':''}${l.b||400} ${fs}px ${l.f||'Caudex, Georgia, serif'}`;const w=l._w&&l._s===fs?l._w:(l._s=fs,l._w=cx.measureText(l.t).width);const ty=l.dot?y-fs*.85:y,bx=[x-w/2-3,ty-fs*.62,x+w/2+3,ty+fs*.62];
  if(boxes.some(b=>b[0]<bx[2]&&b[2]>bx[0]&&b[1]<bx[3]&&b[3]>bx[1]))continue;boxes.push(bx);cx.globalAlpha=Math.min(1,(z-.18)*4);if(l.dot){cx.beginPath();cx.arc(x,y,l.dot,0,7);cx.fillStyle='#fff';cx.fill();cx.lineWidth=1.4;cx.strokeStyle='#1a1018';cx.stroke()}
  if(l.halo!==0){cx.lineWidth=3.4;cx.strokeStyle=l.h||'rgba(22,12,20,.72)';cx.strokeText(l.t,x,ty)}cx.fillStyle=l.c||'#fff';cx.fillText(l.t,x,ty)}cx.globalAlpha=1;
 if(mark){const[x,y,z]=project(mark[0],mark[1]);if(z>0){cx.beginPath();cx.arc(x,y,11,0,7);cx.lineWidth=5;cx.strokeStyle='rgba(22,12,20,.6)';cx.stroke();cx.lineWidth=2.4;cx.strokeStyle='#fff';cx.stroke()}}}
let mark=null;
// ---------- moving about
function fly(){const t=V.tl,k=Math.min(1,(performance.now()-t.s)/t.d),e=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;V.lon=t.a[0]+t.dl*e;V.lat=t.a[1]+(t.b[1]-t.a[1])*e;const dip=Math.sin(Math.PI*k)*t.dip;V.z=Math.exp(Math.log(t.a[2])*(1-e)+Math.log(t.b[2])*e-dip);if(k>=1){V.tl=null;V.lon=((V.lon+540)%360)-180}place()}
function go(lon,lat,z,d){if(matchMedia('(prefers-reduced-motion:reduce)').matches||d===0){V.lon=lon;V.lat=lat;V.z=z||V.z;V.tl=null;place();return}let dl=((lon-V.lon+540)%360)-180;const far=Math.hypot(dl*Math.cos(lat*D),lat-V.lat);V.tl={a:[V.lon,V.lat,V.z],b:[lon,lat,z||V.z],dl,s:performance.now(),d:d||700+Math.min(1500,far*14),dip:Math.min(.5,far/160)*(V.z>1.6||z>1.6?1:.2)}}
let onTap=()=>{},moved=0;const zc=z=>Math.max(.75,Math.min(16,z));
function controls(){const ps=new Map();let last=0,vx=0,vy=0,pd=0,t0=0,sx=0,sy=0,lastTap=0,raf=0;const el=ov;el.style.touchAction='none';
 const spin=()=>{if(Math.abs(vx)+Math.abs(vy)<.02||ps.size){raf=0;return}V.lon-=vx;V.lat=Math.max(-88,Math.min(88,V.lat+vy));vx*=.94;vy*=.94;place();raf=requestAnimationFrame(spin)};
 el.addEventListener('pointerdown',e=>{el.setPointerCapture(e.pointerId);ps.set(e.pointerId,[e.clientX,e.clientY]);V.tl=null;moved=0;t0=e.timeStamp;sx=e.clientX;sy=e.clientY;vx=vy=0;if(ps.size===2){const[a,b]=[...ps.values()];pd=Math.hypot(a[0]-b[0],a[1]-b[1])}});
 el.addEventListener('pointermove',e=>{const p=ps.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];ps.set(e.pointerId,[e.clientX,e.clientY]);moved+=Math.abs(dx)+Math.abs(dy);if(ps.size===2){const[a,b]=[...ps.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pd)V.z=zc(V.z*d/pd);pd=d;moved=99}
  const k=57.3/R/(ps.size),cl=Math.max(.25,Math.cos(V.lat*D));V.lon-=dx*k/cl;V.lat=Math.max(-88,Math.min(88,V.lat+dy*k));vx=dx*k/cl;vy=dy*k;last=e.timeStamp;place()});
 const up=e=>{if(!ps.delete(e.pointerId))return;pd=0;if(ps.size)return;if(moved<9&&e.type==='pointerup'&&e.timeStamp-t0<450){const r=el.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,g=unproject(x,y);if(e.timeStamp-lastTap<300&&g){lastTap=0;go(g[0],g[1],zc(V.z*2.2),500)}else{lastTap=e.timeStamp;if(g)onTap(g[0],g[1],provAt(g[0],g[1]))}}else if(e.timeStamp-last<60&&!raf)raf=requestAnimationFrame(spin)};
 el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('wheel',e=>{e.preventDefault();V.tl=null;V.z=zc(V.z*Math.exp(-e.deltaY*.0014));place()},{passive:false});
 el.tabIndex=0;el.addEventListener('keydown',e=>{const s=8/V.z,m={ArrowLeft:[-s,0],ArrowRight:[s,0],ArrowUp:[0,s],ArrowDown:[0,-s]}[e.key];if(m){V.lon+=m[0];V.lat=Math.max(-88,Math.min(88,V.lat+m[1]));place();e.preventDefault()}else if(e.key==='+'||e.key==='=')go(V.lon,V.lat,zc(V.z*1.5),250);else if(e.key==='-')go(V.lon,V.lat,zc(V.z/1.5),250)})}
return{init,resize,get q(){return Q_},set q(v){Q_=v;dirty=true},place,setPad,setLUT,setMode:m=>{mode=m;dirty=true},setLabels:l=>{labels=l;dirty=true},setSources,step,draw,go,project,provAt,windAt,V,zoom:f=>go(V.lon,V.lat,zc(V.z*f),280),set onTap(f){onTap=f},set mark(m){mark=m;dirty=true},get gl(){return gl},prog,pixels,get dirty(){return dirty},clean(){dirty=false}}
})();
