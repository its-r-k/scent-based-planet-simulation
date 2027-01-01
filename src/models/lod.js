// The last step for the models: shares corners between triangles, puts them in the order a graphics chip likes, and makes
// two plainer copies of each part for when it is further off. The work is done by meshoptimizer.
// npm install --no-save meshoptimizer && node src/models/lod.js   (after make.py, heroes.py and smooth.js)
const fs=require('fs'),D=__dirname+'/../../site/data/';
(async()=>{const{MeshoptSimplifier:S,MeshoptEncoder:E}=await import(process.env.MESHOPT||'meshoptimizer');await S.ready;await E.ready;
for(const f of['models','heroes']){const J=JSON.parse(fs.readFileSync(D+f+'.json')),T=[0,0,0];let was=0,now=0;
 for(const k in J){const q=J[k],b=x=>Buffer.from(x,'base64'),P=b(q.p),p=new Int16Array(P.buffer.slice(P.byteOffset,P.byteOffset+P.length)),n=new Int8Array(b(q.k)),c=b(q.c),m=new Int8Array(b(q.m));if(q.i)throw Error(f+' is done already: run smooth.js on a fresh copy first');was+=q.n;
  // corners that are the same in every way become one
  const at=new Map(),keep=[],I=new Uint32Array(q.n);for(let i=0;i<q.n;i++){const key=[p[i*3],p[i*3+1],p[i*3+2],n[i*3],n[i*3+1],n[i*3+2],c[i*3],c[i*3+1],c[i*3+2],m[i]].join();let j=at.get(key);if(j==null){j=keep.length;at.set(key,j);keep.push(i)}I[i]=j}
  const V=keep.length,pos=new Float32Array(V*3),att=new Float32Array(V*6);keep.forEach((i,j)=>{for(let e=0;e<3;e++){pos[j*3+e]=p[i*3+e]/32767*q.s;att[j*6+e]=n[i*3+e]/127;att[j*6+3+e]=c[i*3+e]/255}});
  const L=[I];if(f==='heroes'||I.length>360)for(const[r,e]of[[.25,.03],[.06,.1]]){const[x]=S.simplifyWithAttributes(I,pos,3,att,6,[.35,.35,.35,.5,.5,.5],null,Math.max(36,Math.floor(I.length*r/3)*3),e,['Prune','Permissive']);if(x.length&&x.length<L[L.length-1].length*.85)L.push(x)}
  // one order that suits all three: vertices sorted by the full model, each list then sorted for the cache
  const[map,U]=E.reorderMesh(I.slice(),true,false),O=L.map(x=>{const y=x.map(i=>map[i]);if(x!==I){const z=y.slice(),[mp]=E.reorderMesh(z,true,false),back=new Uint32Array(V);mp.forEach((v,i)=>{if(v<V)back[v]=i});return z.map(v=>back[v])}return y});
  {const z=O[0].slice(),[mp]=E.reorderMesh(z,true,false),back=new Uint32Array(V);mp.forEach((v,i)=>{if(v<V)back[v]=i});O[0]=z.map(v=>back[v])}
  const NP=new Int16Array(V*3),NN=new Int8Array(V*3),NC=new Uint8Array(V*3),NM=new Int8Array(V);keep.forEach((i,j)=>{const t=map[j];for(let e=0;e<3;e++){NP[t*3+e]=p[i*3+e];NN[t*3+e]=n[i*3+e];NC[t*3+e]=c[i*3+e]}NM[t]=m[i]});
  const s=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');Object.assign(q,{n:V,p:s(NP),k:s(NN),c:s(NC),m:s(NM),i:O.map(x=>s(Uint16Array.from(x)))});now+=V;O.forEach((x,i)=>T[i]+=x.length/3);for(let i=O.length;i<3;i++)T[i]+=O[O.length-1].length/3}
 fs.writeFileSync(D+f+'.json',JSON.stringify(J));console.log(f,'corners',was,'->',now,'triangles near, middle, far:',T.join(' '),(fs.statSync(D+f+'.json').size>>10)+' KB')}})();
