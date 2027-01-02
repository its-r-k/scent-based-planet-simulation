// Rounds off the shading of the models: faces that meet at a gentle angle share their light, sharp corners stay sharp.
// node src/models/smooth.js   (after make.py and heroes.py; running it twice changes nothing)
const fs=require('fs'),D=__dirname+'/../../site/data/';
const SHARP={rock:1,box:1,kiosk:30,bench:30,panel:1,window:1,door:20,rooftop:25,car:34,suv:34,van:34,wheel:40,rotor:20,heli:40,scooter:42,sign:20,balcony:20,cooler:20};
for(const f of['models','heroes']){const J=JSON.parse(fs.readFileSync(D+f+'.json'));for(const k in J){const q=J[k];if(q.i)continue;const cos=Math.cos((SHARP[k]??(f==='heroes'?62:50))*Math.PI/180),b=Buffer.from(q.p,'base64'),p=new Int16Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),n=new Int8Array(Buffer.from(q.k,'base64')),F=[],at=new Map();
 for(let t=0;t<q.n;t+=3){const g=i=>[p[(t+i)*3],p[(t+i)*3+1],p[(t+i)*3+2]],[A,B,C]=[0,1,2].map(g),u=B.map((v,i)=>v-A[i]),v=C.map((w,i)=>w-A[i]),N=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...N)||1;F.push([N.map(x=>x/l),l]);for(let i=0;i<3;i++){const key=g(i).map(x=>Math.round(x/12)).join();let a=at.get(key);if(!a)at.set(key,a=[]);a.push(t/3)}}
 for(let i=0;i<q.n;i++){const me=F[i/3|0][0],s=[0,0,0];for(const t of at.get([0,1,2].map(e=>Math.round(p[i*3+e]/12)).join())){const[N,l]=F[t];if(N[0]*me[0]+N[1]*me[1]+N[2]*me[2]>=cos)for(let e=0;e<3;e++)s[e]+=N[e]*l}const l=Math.hypot(...s);if(l>0)for(let e=0;e<3;e++)n[i*3+e]=Math.round(s[e]/l*127)}
 q.k=Buffer.from(n.buffer,n.byteOffset,n.length).toString('base64')}fs.writeFileSync(D+f+'.json',JSON.stringify(J))}
