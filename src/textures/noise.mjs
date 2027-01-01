// Clouds, patches of ground and ripples of light: one tiling picture of noise, so that the phone looks a value up instead of
// working it out for every pixel. Made with FastNoiseLite.   node src/textures/noise.mjs FastNoiseLite.js OUT.raw
import fs from 'fs';import{pathToFileURL}from'url';
const F=(await import(pathToFileURL(process.argv[2]))).default,N=256,o=new Uint8Array(N*N*3);
const mk=(seed,type,freq,oct,set=()=>{})=>{const f=new F(seed);f.SetNoiseType(F.NoiseType[type]);f.SetFrequency(freq);if(oct){f.SetFractalType(F.FractalType.FBm);f.SetFractalOctaves(oct)}set(f);return f};
const warp=new F(5);warp.SetDomainWarpType(F.DomainWarpType.OpenSimplex2);warp.SetFrequency(.014);warp.SetDomainWarpAmp(26);
const clouds=mk(7,'OpenSimplex2',.017,5),land=mk(11,'OpenSimplex2S',.02,3),cells=mk(3,'Cellular',.045,0,f=>f.SetCellularReturnType(F.CellularReturnType.Distance2Sub));
const G=[(x,y)=>{const p={x,y};warp.DomainWarp(p);return clouds.GetNoise(p.x,p.y)},(x,y)=>land.GetNoise(x,y),(x,y)=>-cells.GetNoise(x,y)];
G.forEach((g,c)=>{const v=new Float32Array(N*N);let a=1e9,b=-1e9;for(let y=0;y<N;y++)for(let x=0;x<N;x++){// four copies crossfaded, so that the edges meet; dividing by the length keeps the contrast even
  const u=x/N,w=y/N,k=[(1-u)*(1-w),u*(1-w),(1-u)*w,u*w],s=c===2?1:Math.hypot(...k),q=(g(x+N,y+N)*k[0]+g(x,y+N)*k[1]+g(x+N,y)*k[2]+g(x,y)*k[3])/s;v[y*N+x]=q}
 const t=Float32Array.from(v).sort();a=t[N*N*.005|0];b=t[N*N*.995|0];for(let i=0;i<N*N;i++)o[i*3+c]=Math.max(0,Math.min(255,(v[i]-a)/(b-a)*255))});
fs.writeFileSync(process.argv[3],o);
