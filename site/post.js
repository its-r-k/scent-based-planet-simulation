// What happens to the picture after the scene is drawn: shafts of light in the haze, glow round bright things,
// a smear when you turn fast, and the colours pulled together at the end.
const Post=(()=>{
let gl,fmt,X={},P={},W=0,H=0,q_,ms=0,tier=-1,ok=false;
const Q=`#version 300 es
in vec2 p;out vec2 q;void main(){q=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
// light that hangs in the air. It walks out along each line of sight and asks the sun's shadow map at every step
const FVOL=`#version 300 es
precision highp float;precision highp sampler2DShadow;in vec2 q;out vec4 o;uniform highp sampler2D dep;uniform sampler2DShadow sh0;uniform mat4 S0;uniform vec3 eye,f,r,u,sun,sunc,fog;uniform vec2 a,nf;uniform float tm,base,thick,far;uniform int nl;uniform vec4 lp[6];uniform vec3 lc[6];
float h(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float n(vec3 x){vec3 i=floor(x),k=fract(x);k=k*k*(3.-2.*k);vec4 s=vec4(0.,1.,57.,58.)+dot(i,vec3(1.,57.,113.));vec4 A=fract(sin(s)*43758.5),B=fract(sin(s+113.)*43758.5);vec4 m=mix(A,B,k.z);return mix(mix(m.x,m.y,k.x),mix(m.z,m.w,k.x),k.y);}
void main(){vec3 d=f+r*(q.x*2.-1.)*a.x+u*(q.y*2.-1.)*a.y;float z=texture(dep,q).r;z=nf.x*nf.y/(nf.y-z*(nf.y-nf.x));float L=length(d),e=min(z*L,far);d/=L;float g=dot(d,sun),ph=.05+.95*pow(max(g*.5+.5,0.),6.);
 float s=e/14.,t=s*h(gl_FragCoord.xy+floor(mod(tm*60.,8.))*5.588),A=0.,T=1.;for(int i=0;i<14;i++,t+=s){vec3 w=eye+d*t;float k=thick*exp(-max(w.y-base,0.)*.11)*(.35+1.3*n(w*.16+vec3(tm*.18,-tm*.03,tm*.1)))*s;vec3 c=(S0*vec4(w,1.)).xyz;vec2 b=abs(c.xy-.5);float l=max(b.x,b.y)<.5?texture(sh0,c):1.;A+=T*k*l;T*=exp(-k*.55);}
 vec3 c=sunc*A*ph*1.5;
 for(int i=1;i<6;i++){if(i>=nl)break;vec3 v=lp[i].xyz-eye;float b=dot(v,d),p=sqrt(max(dot(v,v)-b*b,.05));float q=smoothstep(lp[i].w*.6,0.,p);c+=lc[i]*(atan((e-b)/p)+atan(b/p))/max(p,.35)*thick*.6*q*q*smoothstep(1.5,9.,length(v));}
 o=vec4(c+fog*(1.-T)*.35,T);}`;
const FBR=`#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D a;uniform vec2 px;uniform float cut;void main(){vec3 c=vec3(0.);float w=0.;for(int i=0;i<4;i++){vec3 k=min(texture(a,q+px*vec2(i&1,i>>1)*2.-px).rgb,vec3(24.));float m=1./(1.+max(k.r,max(k.g,k.b)));c+=k*m;w+=m;}c/=w;float l=max(c.r,max(c.g,c.b));o=vec4(c*max(l-cut,0.)/max(l,1e-4),1.);}`;
const FDN=`#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D a;uniform vec2 px;void main(){o=(texture(a,q)*4.+texture(a,q+px)+texture(a,q-px)+texture(a,q+vec2(px.x,-px.y))+texture(a,q+vec2(-px.x,px.y)))/8.;}`;
const FUP=`#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D a;uniform vec2 px;void main(){vec2 p=px;o=(texture(a,q+vec2(-p.x*2.,0.))+texture(a,q+vec2(p.x*2.,0.))+texture(a,q+vec2(0.,p.y*2.))+texture(a,q-vec2(0.,p.y*2.))+2.*(texture(a,q+p)+texture(a,q-p)+texture(a,q+vec2(p.x,-p.y))+texture(a,q+vec2(-p.x,p.y))))/12.;}`;
const FEND=`#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D col,blo,vol;uniform highp sampler2D dep;uniform vec3 eye,f,r,u;uniform vec2 a,nf,vpx;uniform mat4 PV;uniform float ex,smear,mine,fx,tm,nt,hurt,vig;
float h(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 film(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec3 c=texture(col,q).rgb;
 if(smear>0.){float z=texture(dep,q).r;z=nf.x*nf.y/(nf.y-z*(nf.y-nf.x));if(z>mine){vec3 w=eye+(f+r*(q.x*2.-1.)*a.x+u*(q.y*2.-1.)*a.y)*z;vec4 k=PV*vec4(w,1.);if(k.w>.1){vec2 v=(q-(k.xy/k.w*.5+.5))*smear;float l=length(v);v*=min(1.,.045/max(l,1e-5));if(l>.0012){float j=h(gl_FragCoord.xy)-.5,n=1.;for(int i=1;i<7;i++){vec2 s=q-v*((float(i)+j)/6.-.5);float y=texture(dep,s).r;y=nf.x*nf.y/(nf.y-y*(nf.y-nf.x));float m=step(mine,y);c+=texture(col,s).rgb*m;n+=m;}c/=n;}}}}
 if(fx>0.){vec4 v=(texture(vol,q+vpx*vec2(1.,.5))+texture(vol,q+vpx*vec2(-.5,1.))+texture(vol,q-vpx*vec2(1.,.5))+texture(vol,q+vpx*vec2(.5,-1.)))*.25;c=c*mix(1.,v.a,.5)+v.rgb;c+=texture(blo,q).rgb*.26;}
 c=film(c*ex);c=pow(c,vec3(1./2.2));
 // the grade: cool shadows, warm lights, a little more colour in the middle
 float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.06-.08*nt);c+=vec3(-.014,.002,.022)*(1.-smoothstep(0.,.5,l))*(1.-l*2.)*step(l,.5)+vec3(.022,.008,-.02)*smoothstep(.45,1.,l);c=mix(c,c*c*(3.-2.*c),.22);
 vec2 e=(q-.5)*vec2(1.,1.12);float k=dot(e,e);c*=1.-vig*smoothstep(.12,.72,k);c=mix(c,vec3(.62,.05,.12),hurt*smoothstep(.1,.5,k));
 c+=(h(gl_FragCoord.xy+fract(tm)*61.)-.5)*.014;o=vec4(c,1.);}`;
const tex=(w,h,i,f,t,l)=>{const x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);gl.texStorage2D(gl.TEXTURE_2D,1,i,w,h);for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,l],[gl.TEXTURE_MAG_FILTER,l],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);return x};
const into=(w,h,i)=>{const t=tex(w,h,i,0,0,gl.LINEAR),f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,f,w,h}};
function init(g){gl=g;fmt=gl.getExtension('EXT_color_buffer_float')?gl.R11F_G11F_B10F:0;const hf=fmt?gl.RGBA16F:gl.getExtension('EXT_color_buffer_half_float')?gl.RGBA16F:gl.RGBA8;fmt=fmt||hf;X.vf=hf;
 for(const[k,f]of Object.entries({vol:FVOL,br:FBR,dn:FDN,up:FUP,end:FEND}))P[k]=Globe.prog(Q,f);q_=gl.createVertexArray();gl.bindVertexArray(q_);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);for(const k in P){const l=gl.getAttribLocation(P[k].p,'p');gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,2,gl.FLOAT,false,0,0)}gl.bindVertexArray(null);ok=true}
function drop(){for(const k of['col','vol'])if(X[k]){gl.deleteTexture(X[k].t);gl.deleteFramebuffer(X[k].f)}if(X.dep)gl.deleteTexture(X.dep);for(const b of X.b||[]){gl.deleteTexture(b.t);gl.deleteFramebuffer(b.f)}if(X.mf){gl.deleteFramebuffer(X.mf);gl.deleteRenderbuffer(X.mc);gl.deleteRenderbuffer(X.md)}X={vf:X.vf}}
function size(w,h,t){if(w===W&&h===H&&t===tier)return;drop();W=w;H=h;tier=t;gl.activeTexture(gl.TEXTURE0);X.col=into(w,h,fmt);X.dep=tex(w,h,gl.DEPTH_COMPONENT24,0,0,gl.NEAREST);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,X.dep,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE&&fmt!==gl.RGBA8){fmt=gl.RGBA8;X.vf=gl.RGBA8;W=0;return size(w,h,t)}
 ms=0;if(t>1){const s=gl.getInternalformatParameter(gl.RENDERBUFFER,fmt,gl.SAMPLES);ms=s&&s.length?Math.min(4,s[0]):0}
 if(ms){X.mf=gl.createFramebuffer();X.mc=gl.createRenderbuffer();X.md=gl.createRenderbuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,X.mf);gl.bindRenderbuffer(gl.RENDERBUFFER,X.mc);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,ms,fmt,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,X.mc);gl.bindRenderbuffer(gl.RENDERBUFFER,X.md);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,ms,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,X.md);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){gl.deleteFramebuffer(X.mf);gl.deleteRenderbuffer(X.mc);gl.deleteRenderbuffer(X.md);X.mf=null;ms=0}}
 X.vol=into(Math.max(2,w>>2),Math.max(2,h>>2),X.vf);X.b=[];let a=w>>2,b=h>>2;for(let i=0;i<4;i++){X.b.push(into(Math.max(2,a),Math.max(2,b),fmt));a>>=1;b>>=1}gl.bindFramebuffer(gl.FRAMEBUFFER,null)}
// draw the scene in here
function begin(w,h,t){size(w,h,t);gl.bindFramebuffer(gl.FRAMEBUFFER,X.mf||X.col.f);gl.viewport(0,0,w,h)}
const bind=(i,t)=>{gl.activeTexture(gl.TEXTURE10+i);gl.bindTexture(gl.TEXTURE_2D,t);return 10+i};
function pass(p,to,set){const u=P[p].u;gl.useProgram(P[p].p);gl.bindFramebuffer(gl.FRAMEBUFFER,to?to.f:null);gl.viewport(0,0,to?to.w:W,to?to.h:H);set(u);gl.drawArrays(gl.TRIANGLES,0,3)}
function end(o){
 if(X.mf){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,X.mf);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,X.col.f);gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);gl.invalidateFramebuffer&&gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT])}
 gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(false);gl.bindVertexArray(q_);const ray=u=>{gl.uniform3f(u.eye,...o.eye);gl.uniform3f(u.f,...o.F);gl.uniform3f(u.r,...o.R);gl.uniform3f(u.u,...o.U);gl.uniform2f(u.a,o.tx,o.ty);gl.uniform2f(u.nf,o.near,o.far);gl.uniform1i(u.dep,bind(0,X.dep))},fx=tier>0;
 if(fx){pass('vol',X.vol,u=>{ray(u);gl.uniform1i(u.sh0,bind(1,o.sh.t));gl.uniformMatrix4fv(u.S0,false,o.sh.m);gl.uniform3f(u.sun,...o.sun);gl.uniform3f(u.sunc,...o.sunc);gl.uniform3f(u.fog,...o.fog);gl.uniform1f(u.tm,o.tm%4000);gl.uniform1f(u.base,o.base);gl.uniform1f(u.thick,o.thick);gl.uniform1f(u.far,90);gl.uniform1i(u.nl,o.nl);if(o.nl){gl.uniform4fv(u['lp[0]'],o.lp);gl.uniform3fv(u['lc[0]'],o.lc)}});
  const px=(u,b)=>gl.uniform2f(u.px,1/b.w,1/b.h);pass('br',X.b[0],u=>{gl.uniform1i(u.a,bind(1,X.col.t));gl.uniform2f(u.px,1/W,1/H);gl.uniform1f(u.cut,.85/o.ex)});
  for(let i=1;i<X.b.length;i++)pass('dn',X.b[i],u=>{gl.uniform1i(u.a,bind(1,X.b[i-1].t));px(u,X.b[i-1])});gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);for(let i=X.b.length-1;i>0;i--)pass('up',X.b[i-1],u=>{gl.uniform1i(u.a,bind(1,X.b[i].t));px(u,X.b[i])});gl.disable(gl.BLEND)}
 pass('end',null,u=>{ray(u);gl.uniform1i(u.col,bind(1,X.col.t));gl.uniform1i(u.blo,bind(2,X.b[0].t));gl.uniform1i(u.vol,bind(3,X.vol.t));gl.uniform2f(u.vpx,1/X.vol.w,1/X.vol.h);gl.uniformMatrix4fv(u.PV,false,o.prev);gl.uniform1f(u.ex,o.ex);gl.uniform1f(u.smear,fx?o.smear:0);gl.uniform1f(u.mine,o.mine);gl.uniform1f(u.fx,fx?1:0);gl.uniform1f(u.tm,o.tm%100);gl.uniform1f(u.nt,o.nt);gl.uniform1f(u.hurt,o.hurt||0);gl.uniform1f(u.vig,.42)});
 for(let i=0;i<4;i++){gl.activeTexture(gl.TEXTURE10+i);gl.bindTexture(gl.TEXTURE_2D,null)}gl.activeTexture(gl.TEXTURE0);gl.depthMask(true);gl.bindVertexArray(null)}
return{init,begin,end,free(){if(ok){drop();W=0}},get samples(){return ms}}
})();
