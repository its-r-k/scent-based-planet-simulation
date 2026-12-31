// Letters from Earth. Issues titled "To Mivang..." are read as messages, handed to the simulation,
// and answered by somebody who lives there. Letters are untrusted text: they are only ever parsed, never run.
//   node living/earth.js read      collect letters, let two months pass, write replies to living/replies.json
//   node living/earth.js answer    post the replies and close the letters
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process'),D=path.join(__dirname,'../site'),OUT=path.join(__dirname,'replies.json');
const gh=a=>execFileSync('gh',a,{encoding:'utf8'}),MAX=10;
function parse(body){const b=String(body||'').replace(/\r/g,'').slice(0,4000);
 const w=b.match(/^\s*word:\s*([a-z]+)\s*=\s*([\p{L}'-]{2,12})\s*$/imu);if(w&&Living.CON.includes(w[1].toLowerCase()))return{k:'word',c:w[1].toLowerCase(),w:w[2].toLowerCase()};
 const g=b.split('\n').map(l=>l.trim()).filter(l=>/^[.#]{13}$/.test(l));if(g.length===13&&g.some(l=>l.includes('#')))return{k:'draw',b:g};
 const x=b.replace(/https?:\S+|[<>`@#*_[\]()|\\]/g,' ').replace(/\s+/g,' ').trim().slice(0,200);return x?{k:'text',x}:null}
function reply(S,W,m,n){const r=Lang.rng(n*7919+S.t),p=r.pick(S.ppl),civ=S.civs[p.v],G=Living.lang(W.cul[civ.c]),I={n:'I'},Y={n:'you'};m.to=p.v;m.at=S.t+1;S.inbox.push(m);
 const o=r.pick(m.k==='word'?[[{s:I,v:'keep',o:{n:'word'}},`“${m.w}”. I said it to the wall until the wall got used to it. We will see if anyone else picks it up.`],[{s:Y,v:'give',o:{n:'word'},t:'past',ev:'told'},`So that is what you call ${m.c}. “${m.w}”. It has a good smell in the mouth.`]]:
  m.k==='draw'?[[{s:I,v:'keep',o:{n:'leaf'}},'We printed your drawing in resin so it could be read in the dark. My neighbour says it is a map. I say it is a face.'],[{s:{n:'child',pl:1},v:'know',ev:'told'},'The children say they know exactly what this is. They will not tell us.']]:
  [[{s:{n:'stranger'},v:'speak',ev:'told'},'We cannot read it. But the letters come in an order, and somebody chose that order, and I have not slept.'],[{s:I,v:'hear',o:Y},'It came in on the mast after dark. We are charting which of your marks follows which. Send more, please, we have only the one jar of them.'],[{s:Y,v:'be',o:{n:'friend'}},'It smells of nothing, like all radio. Somebody cried anyway. I will not say who.']]);
 const s=Lang.say(G,o[0]);return{n,k:m.k,who:p.n,role:p.role,civ:civ.n,tongue:W.cul[civ.c].n,say:s.t,en:o[1],t:S.t}}
const back=(S,r)=>{const M=S.txt;let s='^^',o='';for(let i=0;i<22;i++){const d=M[s];if(!d)break;const ks=Object.keys(d),c=r.w(ks,ks.map(k=>d[k]));if(c==='$')break;o+=c;s=(s+c).slice(-2)}return o.replace(/[^\p{L} ]/gu,'').trim()};
module.exports={parse,reply};
if(require.main===module){const mode=process.argv[2],R=process.env.GITHUB_REPOSITORY;
 if(mode==='read'){require(D+'/lang.js');require(D+'/mind.js');require(D+'/society.js');require(D+'/living.js');const read=f=>JSON.parse(fs.readFileSync(D+f,'utf8')),W=read('/data/world.json'),S=read('/data/living.json'),E=read('/data/earth.json');
  const L=JSON.parse(gh(['issue','list','-R',R,'--state','open','--limit','50','--json','number,title,body,author'])).filter(i=>/^to mivang/i.test(i.title)).sort((a,b)=>a.number-b.number),who={},out=[];
  for(const i of L){if(out.length>=MAX)break;if(who[i.author.login]>2)continue;who[i.author.login]=(who[i.author.login]||0)+1;const m=parse(i.body);out.push(m?reply(S,W,m,i.number):{n:i.number,empty:1})}
  if(out.length){Living.tick(S,W);Living.tick(S,W);const r=Lang.rng(S.t);for(const o of out)if(o.k==='text')o.back=back(S,r);fs.writeFileSync(D+'/data/living.json',JSON.stringify(S));fs.writeFileSync(D+'/data/earth.json',JSON.stringify([...E,...out.filter(o=>!o.empty).map(({back,...o})=>o)].slice(-40)))}
  fs.writeFileSync(OUT,JSON.stringify(out));console.log(out.length,'letters')}
 if(mode==='answer')for(const o of JSON.parse(fs.readFileSync(OUT))){const t=o.empty?'The mast hummed, but nothing came through. Write a few words, and somebody will answer.':`**${o.say}**\n\n${o.en}\n\n${o.back?`We tried to write back in your marks. This is the best we can do so far: *${o.back}*\n\n`:''}${o.who}, ${o.role} in ${o.civ}, year ${10000+Math.floor(o.t/12)}. Written in ${o.tongue}.`;gh(['issue','comment',String(o.n),'-R',R,'--body',t]);gh(['issue','close',String(o.n),'-R',R])}}
