#!/bin/sh
# Bakes the recorded movements into site/motion.js. OZZ is a clone of ozz-animation with its libraries built into OZZ_BUILD.
set -eu
cd "$(dirname "$0")"
c++ -std=c++17 -O2 -I "$OZZ/include" bake.cc "$OZZ_BUILD/src/animation/runtime/libozz_animation_r.a" "$OZZ_BUILD/src/base/libozz_base_r.a" -o "$OZZ_BUILD/bake"
J=$("$OZZ_BUILD/bake" "$OZZ/media/bin/quaternius" Walk_Loop:20 Sprint_Loop:16 Idle_Loop:12 Idle_Talking_Loop:30 Swim_Fwd_Loop:20 Sword_Attack:24 Hit_Chest:10)
cat > ../../site/motion.js <<END
// How a real person walks, runs, talks, swims, swings a sword and takes a blow. Movements by Quaternius (CC0), read with
// ozz-animation and baked by src/motion/build.sh. A frame is [left thigh, right thigh, left arm, right arm, lean, nod,
// lift, left knee, right knee, left elbow, right elbow].
const Motion=(()=>{const C=$J;
 // the frame at part u of the clip (0 to 1), written into o
 const at=(k,u,o)=>{const F=C[k].f,loop=k.endsWith('Loop'),n=F.length,x=loop?(u-Math.floor(u))*n:Math.max(0,Math.min(1,u))*(n-1),i=Math.floor(x),t=x-i,a=F[loop?i%n:Math.min(i,n-1)],b=F[loop?(i+1)%n:Math.min(i+1,n-1)];for(let e=0;e<11;e++)o[e]=a[e]+(b[e]-a[e])*t;return o};
 const A=new Float32Array(11),B=new Float32Array(11),mix=(a,b,w,n=11)=>{if(w>.001)for(let e=0;e<n;e++)a[e]+=(b[e]-a[e])*w;return a};
 // everybody carries four weights that ease from one way of moving to the next, so that nobody ever snaps
 const pose=(f,t,dt)=>{const w=f.mw||(f.mw=[0,0,0,0]),ease=(i,v,r)=>w[i]+=(v-w[i])*(1-Math.exp(-dt*r));
  ease(0,f.me?Math.min(1,f.amp*3.2):f.mv?1:0,10);ease(1,f.me?Math.max(0,Math.min(1,f.amp*1.5-.5)):f.run?1:0,6);ease(2,f.talk?1:0,6);ease(3,f.swim?1:0,8);
  f.g=f.me?f.gait:((f.g??f.ph)+dt*(4.9+4.4*w[1]))%628.3185;const u=f.g/6.28318;
  at('Idle_Loop',t/2.5+f.ph,A);A[0]=A[1]=-.02;A[7]=A[8]=.04;A[2]*=.5;A[3]*=.5;
  if(w[2]>.01){at('Idle_Talking_Loop',t/2.93+f.ph,B);B[0]=B[1]=-.02;B[7]=B[8]=.04;mix(A,B,w[2])}
  if(w[0]>.01){at('Walk_Loop',u,B);const a=B.slice();mix(a,at('Sprint_Loop',u,B),w[1]);if(w[2]>.3){a[2]=A[2];a[9]=A[9]}mix(A,a,w[0])}
  A[4]*=.3+.55*w[0]*(.35+.65*w[1]);A[5]*=.3;
  // the hips ride as high as the straighter leg lets them
  const up=e=>Math.cos(A[e])+Math.cos(A[e]+A[7+e]);A[6]=Math.min(0,Math.max(up(0),up(1))/2-1)+.05*w[1]*Math.abs(Math.sin(u*6.2832));
  for(let e=0;e<4;e++)A[e]-=A[4];
  if(w[3]>.01){at('Swim_Fwd_Loop',t/1.33+f.ph,B);for(let e=0;e<4;e++)B[e]-=1.5;B[4]=B[6]=0;B[5]=-.55;mix(A,B,w[3])}return A};
 return{at,pose,C}})();
if(typeof module!=='undefined')globalThis.Motion=module.exports=Motion;
END
