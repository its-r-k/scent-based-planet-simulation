// Turns what the main world already has into files the Unity city can read: node unity/prepare.js
const fs=require('fs'),R=__dirname+'/../',O=__dirname+'/Assets/Resources/';fs.mkdirSync(O,{recursive:true});
const parts=[];const i32=v=>{const b=Buffer.alloc(4);b.writeInt32LE(v);parts.push(b)},f32=v=>{const b=Buffer.alloc(4);b.writeFloatLE(v);parts.push(b)},str=s=>{const b=Buffer.from(s);i32(b.length);parts.push(b)},save=f=>{fs.writeFileSync(O+f,Buffer.concat(parts));parts.length=0};
// models: name, scale, count, places (int16), normals (int8), colours (uint8), surface numbers (int8), then index lists, finest first
const write=(M,f)=>{i32(Object.keys(M).length);for(const k in M){const q=M[k];str(k);f32(q.s);i32(q.n);for(const e of['p','k','c','m'])parts.push(Buffer.from(q[e],'base64'));i32(q.i.length);for(const l of q.i){const b=Buffer.from(l,'base64');i32(b.length/2);parts.push(b)}}save(f)};
const read=f=>JSON.parse(fs.readFileSync(R+'site/data/'+f));write(read('models.json'),'models.bytes');write(read('heroes.json'),'heroes.bytes');
// movement: name, seconds, frames of eleven numbers
const{C}=require(R+'site/motion.js');i32(Object.keys(C).length);for(const k in C){str(k);f32(C[k].s);i32(C[k].f.length);for(const f of C[k].f)for(let e=0;e<11;e++)f32(f[e])}save('motion.bytes');
// eight capitals: who lives there and what they say, in their own language and in ours
const T=JSON.parse(fs.readFileSync(__dirname+'/cities.json')),L=[];L.push(['scents',...T.scents].join('\t'),['colours',...T.colours].join('\t'));for(const k in T.nine){const h=T.nine[k];L.push(['hero',k,h.role,h.at||'-',h.l,h.r,...h.skin].join('\t'))}for(const c of T.cities){L.push(['city',c.name,c.people_of,c.leader,c.roof,...c.walls].join('\t'));for(const p of c.people)L.push(['person',p.n,p.role,p.love].join('\t'));for(const l of c.lines)L.push(['line',...l].join('\t'));for(const l of c.curses)L.push(['curse',...l].join('\t'))}fs.writeFileSync(O+'cities.txt',L.join('\n'));
console.log(Object.keys(C).length,'movements',T.cities.length,'cities');
