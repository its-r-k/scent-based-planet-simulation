// Moves the living age forward and transmits whatever was sent: node living/step.js [months]
const fs=require('fs'),path=require('path'),D=path.join(__dirname,'../site');
require(D+'/lang.js');require(D+'/mind.js');require(D+'/society.js');require(D+'/living.js');
const read=f=>JSON.parse(fs.readFileSync(D+f,'utf8')),W=read('/data/world.json'),S=read('/data/living.json');
const months=+(process.argv[2]??60);
for(let i=0;i<months;i++)Living.tick(S,W);
fs.writeFileSync(D+'/data/living.json',JSON.stringify(S));
const [own,repo]=(process.env.GITHUB_REPOSITORY||'you/mivang').split('/'),base=process.env.SITE_URL||`https://${own}.github.io/${repo}/`;
const x=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const out=S.sig.slice(-30).reverse().map(s=>{const pulses=Living.unpack(s.bits,s.len),picture=[];for(let i=0;i<s.len;i+=s.w)picture.push(pulses.slice(i,i+s.w).replace(/1/g,'█').replace(/0/g,'·'));
  return{id:s.id,year:10000+Math.floor(s.t/12),month:s.t%12+1,from:S.civs[s.c].n,sender:s.by,width:s.w,height:s.h,pulses,picture,says:s.say,word:{[s.con]:s.wd}}});
fs.mkdirSync(D+'/signals',{recursive:true});
fs.writeFileSync(D+'/signals/signals.json',JSON.stringify({world:'Mivang',year:10000+Math.floor(S.t/12),signals:out},null,1));
// each signal keeps the date it was first transmitted
const seenF=__dirname+'/sent.json',seen=fs.existsSync(seenF)?JSON.parse(fs.readFileSync(seenF)):{},now=new Date().toISOString();
for(const s of out)seen[s.id]=seen[s.id]||now;fs.writeFileSync(seenF,JSON.stringify(seen));
fs.writeFileSync(D+'/signals/feed.xml',`<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom"><title>Signals from Mivang</title><id>${x(base)}signals/</id><link href="${x(base)}"/><link rel="self" href="${x(base)}signals/feed.xml"/><updated>${now}</updated><author><name>The peoples of Mivang</name></author>
${out.map((s,i)=>`<entry><id>${x(base)}signals/${s.id}</id><title>Signal ${s.id} from ${x(s.from)}, year ${s.year}</title><link href="${x(base)}"/><updated>${seen[s.id]}</updated>${i<3?`<link rel="enclosure" type="audio/wav" href="${x(base)}signals/${i?`signal-${s.id}`:'latest'}.wav"/>`:''}<content type="html">${x(`<pre>${s.picture.join('\n')}</pre>`+s.says.map(t=>`<p>${x(t)}</p>`).join(''))}</content></entry>`).join('\n')}
</feed>
`);
console.log(`year ${10000+Math.floor(S.t/12)}, ${S.sig.length} signals held, last is ${out[0]&&out[0].id}`);
