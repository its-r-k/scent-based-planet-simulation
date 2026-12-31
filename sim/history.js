// 10,000 years of history on 790-odd provinces. Ten-year ticks. Everything below is simulated; prose is written from what happened.
const fs=require('fs');require('../site/lang.js');
const SEED=+(process.argv[2]||11),r=Lang.rng(SEED),{rom,cap,name,applyLaw}=Lang;
const P=JSON.parse(fs.readFileSync('/tmp/prov.json')),n=P.n;
const buf=fs.readFileSync('/tmp/Tm.npy');const Tm=new Float32Array(buf.buffer.slice(buf.byteOffset+buf.length-n*n*4,buf.byteOffset+buf.length));
const SC=['cedar','nightwax','fogmoss','bruisefruit','musk','sunbark','greyamber','rainclay','ashlily'];
const SN=['weeping cedar','nightwax','fogmoss','bruisefruit','horn musk','sunbark','whale-grey','rainclay','ash lily'];
const MUL=(process.env.MUL||'.95,1,.9,.8,1.7,.92,1.5,.6,1.7').split(',').map(Number);const HARV=+(process.env.H||.03);const DT=10,END=10000;
const nb=Array.from({length:n},()=>[]),sea=Array.from({length:n},()=>[]);
for(const[a,b,l,s]of P.adj){const w=l/(1+s*5);nb[a].push([b,w]);nb[b].push([a,w])}
for(const[a,b,d]of P.sea){sea[a].push([b,d]);sea[b].push([a,d])}
// upwind sources of each province
const up=Array.from({length:n},(_,j)=>{const a=[];for(let i=0;i<n;i++){const v=Tm[i*n+j];if(v>.06)a.push([i,Math.min(v,4)])}return a.sort((x,y)=>y[1]-x[1]).slice(0,14)});
const pop=new Float64Array(n),tech=new Float64Array(n),cul=new Int32Array(n).fill(-1),pol=new Int32Array(n).fill(-1),fai=new Int32Array(n).fill(-1),hit=new Float64Array(n).fill(1);
const stock=P.sc.map(s=>s.slice()),air=P.sc.map(()=>Array(9).fill(0));
const names=Array(n).fill(null),nameLog=Array.from({length:n},()=>[]),ruin=Array(n).fill(0);
const run=()=>Array.from({length:n},()=>[]);const log={pol:run(),cul:run(),fai:run(),pop:run()},stLog={};
const put=(L,p,y,v)=>{const a=L[p];if(!a.length||a[a.length-1][1]!==v)a.push([y,v])};
const cults=[],pols=[],faiths=[],figs=[],wars=[],events=[],wonders=[],works=[];
let Y=0;const yr=()=>Math.min(END-1,Math.max(0,Y+r.int(DT)));
const decks={};const deal=a=>{const k=a.length+'|'+a.map(x=>x.replace(/\{[^}]*\}/g,'').replace(/[^a-z ]/g,'').slice(0,60)).map(x=>x.slice(-14)).join();const d=decks[k]=(decks[k]&&decks[k].length?decks[k]:a.map((_,i)=>i).sort(()=>r()-.5));return a[d.pop()]};
const T=(k,i,s)=>`{${k}${i}|${s}}`;
const ev=(y,t,i,p,x,o={})=>{x=x.replace(/\s+/g,' ').replace(/(^|[.!?] )(\{\w\d+\|)?(the|a) /g,(m,a,b,c)=>a+(b||'')+c[0].toUpperCase()+c.slice(1)+' ').replace(/(Fires|Bottles|Winters)\} begins/,'$1} begin').replace(/(Fires|Bottles|Winters)\} ends/,'$1} end');const e={y,t,i,p,x,...o};events.push(e);return e};
// ---------- names
const PMOD='old new red dark bright high deep long holy sweet bitter salt stone cedar smoke wind rain snake bird deer king flower river ash'.split(' ').map(x=>x==='ash'?'ashlily':x);
const LV=c=>cults[c].L;
function placeMods(p){const L=[];const s=stock[p].map((v,k)=>[v,k]).sort((a,b)=>b[0]-a[0])[0];const b=P.biome[p];
 let head=P.coast[p]?r.pick(['shore','shore','salt','bird','island']):P.riv[p]>1500?r.pick(['river','water','bridge']):P.E[p]>1.6?r.pick(['mountain','stone']):/desert|steppe/.test(b)?r.pick(['sand','wind','deer','road']):r.pick(['valley','tree','grass','garden','earth']);
 let mod=s[0]>.35&&r()<.7?SC[s[1]]:r.pick(PMOD);if(mod===head)mod='old';return[mod,head]}
function namePlace(p,y){const L=LV(cul[p]);names[p]=name(L,placeMods(p));names[p].l=cul[p];nameLog[p].push([y,cap(rom(names[p].w)),cul[p],names[p].m.join('-')])}
const pn=p=>names[p]?T('p',p,cap(rom(names[p].w))):'an unnamed country';
const GOOD='breath wind sun moon star fire cedar musk sunbark rainclay ashlily bird deer snake bee storm stone river sweet bright holy deep old song flower smoke nightwax greyamber fogmoss sharp'.split(' ');
const TAIL='child son friend hand nose heart eye breath house word'.split(' ').map(x=>x==='son'?'child':x);
function person(c,role,o={}){const L=LV(c),f={id:figs.length,role,c,b:Y-r.int(20)-24,d:null,deeds:[],...o};const m=[r.pick(GOOD),r.pick(TAIL)];const w=name(L,m);f.w=w.w.length>7?w.w.slice(0,r()<.5?5:6):w.w;f.m=m;f.n=cap(rom(f.w));figs.push(f);return f}
const fn=f=>T('f',f.id,f.n);
// ---------- cultures
const HUES=[];
function newCult(L,p,y){const id=L.id,m=L.lex.person;const c={id,L,born:y,died:null,parent:L.parent,home:p,n:ethno(L),lastSplit:y,lastLaw:y+r.int(300),aggr:r.range(.6,1.4),sea:r.range(.5,1.5),arch:r.int(5),fav:0};cults[id]=c;return c}
function ethno(L){for(let t=0;t<40;t++){const a=L.lex[r.pick(['person','word','house','child','breath','we','friend','hand'])],b=L.lex[r.pick(['river','air','sun','old','nose','earth','mountain','sea','wind','musk','fire','sweet','deer','high','rain','valley','stone'])];const w=Lang.tidy((r()<.5?a.concat(b):b.concat(a)).slice(0,r()<.5?5:6));const s=cap(rom(w));if(!cults.some(c=>c&&c.n.slice(0,3)===s.slice(0,3))&&s.length>3&&s.length<10)return s}return cap(rom(L.lex.person))+rom(L.lex.we)}
const popt=()=>pop.reduce((a,b)=>a+b,0);
// founders: scatter over food-rich, mutually distant lands
{const w=[...Array(n).keys()].filter(p=>P.food[p]>60&&P.T[p]>5);let first=w.sort((a,b)=>P.food[b]-P.food[a])[r.int(20)];const ch=[first];
 const X=p=>{const a=P.lat[p]*Math.PI/180,b=P.lon[p]*Math.PI/180;return[Math.cos(a)*Math.cos(b),Math.cos(a)*Math.sin(b),Math.sin(a)]};var dist=(a,b)=>{const x=X(a),z=X(b);return Math.acos(Math.min(1,x[0]*z[0]+x[1]*z[1]+x[2]*z[2]))*6371};
 while(ch.length<8){let b=-1,s=-1;for(const p of w){const d=Math.min(...ch.map(q=>dist(p,q)))*(P.food[p]**.25)*r.range(.8,1.2);if(d>s){s=d;b=p}}ch.push(b)}
 ch.forEach((p,i)=>{const L=Lang.found(i,SEED*100+i,i);newCult(L,p,0);cul[p]=i;pop[p]=8;namePlace(p,0);
  ev(0,'people',4,p,`In the ${P.biome[p]} of ${pn(p)} a few thousand people share one language, {l${i}|${cults[i].n}}. Every tongue of its family will descend from theirs.`,{c:i})})}
// ---------- inventions
const INV=[
 [1,'planting','Planting','begin to sow the grass they used to follow. For the first time a village keeps one smell all year.'],
 [2,'jar','The sealed jar','plug fired clay with wax and fat, and open it a month later to find the scent still there. A smell can now outlive its flower.'],
 [3,'censer','The censer','carry smouldering resin in a pierced bowl on a chain. Priests, armies and quarrelling neighbours all want one.'],
 [4,'boat','The keeled boat','learn to steer at night by the smell of the shore. Coasts that never met start to trade.'],
 [5,'writing','Writing','scratch marks on jar seals to say what is inside. Within two generations the marks are saying other things.'],
 [6,'bronze','Bronze','smelt tin into copper. Old people complain that the whole valley now smells of coins.'],
 [7,'pressing','Fat-pressing','lay petals on cold tallow, night after night, until the fat holds the flower. Gardens become worth more than mines.'],
 [8,'road','Windbreak roads','plant the trade roads with tall hedges so the cargo does not leak its scent to every village on the way.'],
 [9,'iron','Iron','work iron. It is cheaper than bronze and everyone agrees it smells of blood.'],
 [10,'coin','Breath-money','stamp small sealed beads of resin with a weight and a name. A broken coin perfumes the room and is worth nothing.'],
 [11,'still','The still','boil petals under a clay hood and catch the drops. A field fits in a bottle.'],
 [12,'ship','Ocean ships','sail out of smelling distance of land, on purpose, and come back.'],
 [13,'vial','Clear glass','blow glass clear enough to see the oil move. Counterfeiters are put out of work for about ten years.'],
 [14,'print','The press','print from movable type, in inks that carry a scent for each chapter.'],
 [15,'powder','Black powder','pack sulphur, charcoal and bat salts into a tube. Battlefields become places where nobody can smell anything.'],
 [16,'nose','The nose-graft','scratch a mild blight into children so that the great one passes them over.'],
 [17,'steam','Steam','pump wind with coal. For the first time a city chooses which way its air blows.'],
 [18,'false','Counterfeit scent','make {S} out of coal tar. It takes a trained nose two breaths to tell. The market takes one afternoon.'],
 [19,'wire','The wire','send words down copper faster than any smell could follow.'],
 [20,'radio','Radio','shake the air without scenting it. The first voices sound, to those who hear them, like people with no smell: the dead, or gods.']];
const has={},invBy={};const TARGET=t=>20.3*Math.pow(t/9930,1.35);
// ---------- polities
const FORMS=[['hearth-league','council'],['kingdom','king'],['temple-state','first breather'],['city-league','council'],['empire','emperor'],['republic','speaker'],['crown','king'],['commonwealth','speaker']];
const used={};
function newPol(p,y,from){const c=cul[p],t=tech[p];let base=cap(rom(names[p].w));const k=t<5?r.pick([0,1,1,2]):t<11?r.pick([1,1,2,3,6]):t<16?r.pick([1,6,3,2,5]):r.pick([5,5,7,6,3]);
 const o={id:pols.length,c,cap:p,born:y,died:null,form:k,n:`${base}`,coh:r.range(.75,1),peak:1,grudge:{},hue:0,from:from??null,lastWar:-999,rul:null,rulEnd:0,rulers:[],scent:null,tr:0};
 const s=stock[p].map((v,i)=>[v+air[p][i]*.3,i]).sort((a,b)=>b[0]-a[0])[0];o.scent=s[1];pols.push(o);setPol(p,o.id);used[base]=1;crown(o,y);return o}
const pfull=(o,k=o.form)=>[`the ${o.n} hearth-league`,`the kingdom of ${o.n}`,`the temple-state of ${o.n}`,`the ${o.n} league of cities`,`the ${o.n} empire`,`the republic of ${o.n}`,`the crown of ${o.n}`,`the ${o.n} commonwealth`][k];
const on=o=>T('o',o.id,o.n);
const mem=o=>{const a=[];for(let p=0;p<n;p++)if(pol[p]===o.id)a.push(p);return a};
function setPol(p,id){pol[p]=id}
const EPI={war:['the Upwind','Who Broke the Gate','the Iron-Smelling','the Long-Armed','Whom No Scout Smelled Coming'],lose:['the Unscented','Who Gave Back the Valley','the Late','the Damp'],peace:['the Gardener','of the Open Jars','the Still Air','who Planted Hedges'],faith:['the Kneeling','the Smoke-Fed'],plague:['the Survivor','the Noseless'],short:['the Brief','of One Season'],long:['the Old Resin','Who Outlived the Cedar']};
function crown(o,y){const prev=o.rul;if(prev){prev.d=y;const L=y-prev.from;const h=prev.deeds;const k=h.includes('win')?'war':h.includes('lose')?'lose':h.includes('plague')?'plague':L>42?'long':L<6?'short':h.includes('faith')?'faith':r()<.25?'peace':null;if(k&&r()<.7)prev.ep=r.pick(EPI[k])}
 const f=person(o.c,FORMS[o.form][1],{o:o.id,from:y});o.rul=f;o.rulers.push(f.id);o.rulEnd=y+4+Math.floor(Math.abs(r.n())*14+r()*22);return f}
function kill(o,y){o.died=y;if(o.rul){o.rul.d=y}for(const p of mem(o))setPol(p,-1)}
// ---------- faiths
const DOC=[
 ['the Exhaling','The world is the out-breath of a sleeper. Scent is what is left of the dream. One day the sleeper will breathe in.'],
 ['the Jar-Keepers','Souls are scents, and bodies are poor jars. The dead are sealed in wax so nothing is lost.'],
 ['the Open Hand','Hoarding a scent is murder. Every jar must be opened within a year of its sealing.'],
 ['the Nine Doors','Nine scents are nine doors. A person who has honestly smelled all nine may leave the world.'],
 ['the Unscented','Desire enters by the nose. Its saints wash in ash and sand until dogs cannot find them.'],
 ['the Upwind Path','God is upwind. The faithful walk into the wind once in their lives and do not turn back early.'],
 ['the Rot-Blessed','Rot is the honest smell. Whatever is sweet is a lie told by something that wants to be eaten.'],
 ['the Two Nostrils','Two gods share one face and breathe by turns: one in, one out. Every truth has its other nostril.'],
 ['the Rain-Listeners','Only the first rain on dry ground is holy. Everything else is weather.'],
 ['the Counted Breath','Each person is given a fixed number of breaths. Spend them near something worth smelling.']];
const docUsed={};
function newFaith(p,y,par){let k=r.int(DOC.length),t=0;while(docUsed[k]&&t++<30)k=r.int(DOC.length);docUsed[k]=(docUsed[k]||0)+1;const f=person(cul[p],'prophet');const L=LV(cul[p]);const nm=cap(rom(name(L,[r.pick(['breath','holy','open','air','wind','song','fire','rain']),r.pick(['road','house','word','hand','jar'])]).w));
 const F={id:faiths.length,n:nm,en:DOC[k][0]+(docUsed[k]>1?' of '+nm:''),doc:DOC[k][1]+(docUsed[k]>1?' '+deal(['This branch adds that women may hold the jar.','This branch says the old teachers had colds.','This branch forbids bells.','This branch meets only in fog.','This branch counts dogs among the faithful.','This branch holds that the founder will return, and will be annoyed.','This branch allows one lie a year, on the feast day.']):''),k,c:cul[p],p,born:y,parent:par??null,f:f.id,zeal:r.range(.6,1.5),max:0,died:null};faiths.push(F);f.deeds.push('faith');return F}
const rn=F=>T('r',F.id,F.n);
// ---------- wars
const pick=(...x)=>deal(x);
const CAUSE={
 scent:(a,b,p,k)=>pick(`${on(b)} holds the ${SN[k]} of ${pn(p)}, and ${on(a)} has none.`,`${on(b)} doubles the price of ${SN[k]} in a year when three weddings and a coronation need it. ${on(a)} sends soldiers with the next order.`,`A bride from ${on(a)} is buried without ${SN[k]} because ${on(b)} has closed the passes. Her brothers command two regiments.`,`${on(a)} has cut its own ${SN[k]} to the ground. ${pn(p)} still has groves.`),
 wind:(a,b,p)=>pick(`${on(b)} burns stubble at ${pn(p)}, and the smoke comes down on ${on(a)}. For two generations the letters ask politely.`,`The tanneries of ${pn(p)} stand exactly upwind of ${pn(a.cap)}. ${on(b)} says there is nowhere else to put them.`,`${on(a)} claims the wind over ${pn(p)}, since it is ${on(a)} that breathes it. ${on(b)} finds this funny until spring.`,`${on(b)} opens a burial ground at ${pn(p)}, and on warm days ${on(a)} can tell.`),
 faith:(a,b)=>pick(`Priests of ${rn(faiths[fai[a.cap]])} are found washed and scentless outside ${pn(b.cap)}.`,`${on(b)} taxes censers. Followers of ${rn(faiths[fai[a.cap]])} call it a tax on prayer.`,`A relic jar of ${rn(faiths[fai[a.cap]])} turns up for sale in the market of ${pn(b.cap)}, already opened.`),
 grudge:(a,b)=>pick(`${on(a)} still keeps jars of air from the towns ${on(b)} took. They are opened, once, in front of the army.`,`Children in ${on(a)} are taught the smell of the valleys lost to ${on(b)} from a set of eleven bottles. The children grow up.`,`An old map is found in ${pn(a.cap)}, and somebody has it copied.`),
 heir:(a,b)=>pick(`Two heirs to ${on(b)} are smelled by the old nurses, and the nurses disagree. ${on(a)} backs the loser.`,`${on(b)} has had four rulers in one winter. ${on(a)} offers a fifth.`,`The garrisons of ${on(b)} have not been paid since harvest, and ${on(a)} has heard.`),
 land:(a,b,p)=>pick(`The herds of ${on(a)} have eaten their own country bare, and ${pn(p)} is green.`,`Harvest fails twice in ${on(a)}. The wind keeps bringing the smell of bread from ${pn(p)}.`),
 fake:(a,b,p,k)=>pick(`A shipment of ${SN[k]} from ${on(b)} turns out to be tallow and tar.`,`${on(b)} is caught selling ${on(a)} its own ${SN[k]}, stolen, at a mark-up.`)};
const WNP={scent:(a,b,p,k,N)=>[`the ${cap(SN[k])} War`,`the ${N} Harvest`,`the War of the Empty Jars`,`the Brothers’ War`,`the Grove War`],wind:(a,b,p,k,N)=>[`the Smoke War`,`the War of Shut Windows`,`the Tanners’ War`,`the Downwind War`,`the ${N} Fires`],faith:(a,b)=>['the War of the Washed Priests','the Censer War','the Relic War',`the ${faiths[fai[a.cap]].n} War`],grudge:(a,b,p,k,N)=>[`the ${a.n} Return`,'the War of the Eleven Bottles',`the Second Taking of ${N}`],heir:(a,b,p,k,N)=>['the Nurses’ War',`the ${b.n} Succession`,'the War of Four Winters'],land:(a,b,p,k,N)=>['the Bread War',`the ${N} Pastures War`],fake:(a,b,p,k,N)=>['the Tallow War',`the ${N} Swindle`]};
const usedW={};const WN=(c,a,b,p,k)=>{const N=cap(rom(names[p].w));const l=WNP[c](a,b,p,k,N).filter(x=>!usedW[x]);const nm=l.length&&r()<.8?r.pick(l):r.pick([`the War for ${N}`,`the ${a.n}–${b.n} War`]);usedW[nm]=1;return nm};
const warCount={};const ORD=['First','Second','Third','Fourth','Fifth','Sixth','Seventh','Eighth','Ninth','Tenth'];
const BAT=['The {W} line holds because its scouts smell the ambush.','Rain falls an hour before dawn, and nobody can smell the other side moving.','{G} lights wet hay upwind and walks in behind the smoke.','The wind turns at noon and carries the {L} camp’s own fires back into it.','{G} has every soldier rub down with river mud. The {L} dogs never bark.','The {L} commander sells the gate for eleven jars of {S}.','It is decided in a bean field, by exhaustion.','{G} attacks at the feast, when every nose in {L} is full of roasting meat.','The {L} cavalry breaks on hedges planted for the perfume trade.','Both sides stop at dusk to bury the dead by scent, and only the {W} side comes back in the morning.','{G} loses two horses and an ear and keeps the bridge.','The {L} well has been fouled for a week before anyone admits it.'];
const BAT2=['The {W} guns fire until no one on the field can smell anything at all.','{G} has the railway cut and waits nine days.','The {W} side pumps {S} oil into the trenches. Men climb out weeping and are shot.','Fog and powder. {G} walks through it holding a rope.'];
function strength(o,m){let s=0;for(const p of m)s+=pop[p]*Math.pow(1+tech[p]*.12,3);const c=[0,0,0,0,0,0,0,0,0];for(const p of m)for(let k=0;k<9;k++)c[k]=Math.max(c[k],stock[p][k]);o.hold=c;return Math.pow(s,.8)*o.coh*(1+c.reduce((a,b)=>a+b,0)*.12)}
function war(a,b,y,cause,p0,k){const ma=mem(a),mb=mem(b);let sa=strength(a,ma)*r.range(.7,1.3)*(1+a.rul.id%3*.1),sb=strength(b,mb)*r.range(.8,1.35);
 let w0=WN(cause,a,b,p0,k),c=warCount[w0]=(warCount[w0]||0)+1;const wn=c>1?w0.replace(/^the /,`the ${ORD[c-1]||c+'th'} `):w0;
 const W={id:wars.length,n:wn,a:a.id,b:b.id,y0:y,y1:y,why:cause,k,bt:[],dead:0,cause:CAUSE[cause](a,b,p0,k),res:''};wars.push(W);
 const gA=person(a.c,'general',{o:a.id}),gB=person(b.c,'general',{o:b.id});let front=[p0],taken=[],yy=y;
 const len=1+r.int(3)+(sa/sb>.6&&sa/sb<1.6?r.int(4):0);let score=0;
 for(let i=0;i<len;i++){const win=r()<sa/(sa+sb);const p=win?(taken.length?r.pick(taken.flatMap(q=>nb[q].map(z=>z[0])).filter(z=>pol[z]===b.id&&!taken.includes(z)).concat([-1])):p0):(taken.length&&r()<.5?taken[taken.length-1]:r.pick([...nb[p0].map(z=>z[0]).filter(z=>pol[z]===a.id),p0]));
  yy+=r.int(4);const q=p<0?p0:p,dd=Math.round((pop[q]*.03+Math.min(pop[a.cap],400)*.02)*r.range(.4,2)*(1+tech[q]*.05)*10)/10;W.dead+=dd;
  const[Wn,Ln,G]=win?[a,b,gA]:[b,a,gB];const tx=r.pick(tech[p0]>15?BAT2.concat(BAT.slice(0,6)):BAT).replace(/\{W\}/g,Wn.n).replace(/\{L\}/g,Ln.n).replace(/\{G\}/g,G.n).replace(/\{S\}/g,SN[k??Wn.scent]);
  W.bt.push([yy,q,win?1:0,tx,Math.round(dd*1000)]);pop[q]*=1-Math.min(.25,.04+r()*.1);
  if(win){if(!taken.includes(q)&&pol[q]===b.id)taken.push(q);score++}else{if(taken.includes(q)){taken=taken.filter(z=>z!==q)}score--}
  if(score<=-3)break}
 W.y1=yy;const win=score>0||taken.length>0;const wq=win?gA:gB;wq.deeds.push('won '+wn);wq.d=yy+5+r.int(30);(win?gB:gA).d=r()<.4?yy:yy+r.int(30);(win?gB:gA).deeds.push('lost '+wn);
 W.g=[gA.id,gB.id];a.lastWar=b.lastWar=y;
 a.rul.deeds.push(win?'win':'lose');b.rul.deeds.push(win?'lose':'win');
 if(win){let extra=Math.floor(Math.sqrt(mb.length)*r.range(0,1.4)*Math.min(2,sa/sb));let fr=taken.slice();while(extra-->0){const z=fr.flatMap(q=>nb[q].map(z=>z[0])).filter(z=>pol[z]===b.id&&!taken.includes(z));if(!z.length)break;const q=r.pick(z);taken.push(q);fr.push(q)}
  for(const q of taken){setPol(q,a.id);if(r()<.3&&fai[a.cap]>=0)fai[q]=fai[a.cap]}
  const rest=mem(b);b.grudge[a.id]=(b.grudge[a.id]||0)+taken.length;b.coh-=.18;a.coh-=.03;
  if(!rest.length||(taken.includes(b.cap)&&(rest.length<4||r()<.45))){for(const q of rest)if(r()<.6&&nb[q].some(z=>pol[z[0]]===a.id))setPol(q,a.id);kill(b,yy);W.res=`${on(b)} ceases to exist. ${on(a)} takes ${taken.length>1?taken.length+' provinces':pn(taken[0])}.`;W.end=1}
  else{if(taken.includes(b.cap)){b.cap=rest.sort((x,z)=>pop[z]-pop[x])[0]}W.res=`${on(a)} takes ${taken.length>2?`${pn(taken[0])} and ${taken.length-1} other provinces`:taken.map(pn).join(' and ')}.`}}
 else{a.coh-=.12;W.res=r.pick([`${on(a)} goes home with nothing.`,`Nothing changes hands but prisoners.`,`${on(a)} pays ${on(b)} in ${SN[a.scent]} for eleven years.`,`Both sides claim it. ${on(b)} keeps the land.`])}
 W.dead=Math.round(W.dead*1000);
 const rel=W.dead/(popt()*1000);const imp=(W.end&&b.peak>7)||rel>.0045?4:W.end||taken.length>4||rel>.0015?3:2;W.imp=imp;
 ev(y,'war',imp,p0,`${cap(T('w',W.id,wn))} begins. ${W.cause}`,{w:W.id,o:a.id});if(imp>2)ev(yy,'peace',imp-1,p0,`${cap(T('w',W.id,wn))} ends after ${Math.max(1,yy-y)} year${yy-y>1?'s':''} and ${W.dead.toLocaleString('en-GB')} dead. ${W.res}`,{w:W.id,o:a.id});
 if(taken.includes(p0)&&W.dead>40000&&r()<.6){W.sack=1;pop[p0]*=.4;ruin[p0]=y}
 return W}
// ---------- main loop
const series=[];const gone=Array(9).fill(null),first={};let lastErup=0,frontier=0;const fire={};
function computeAir(){for(let j=0;j<n;j++){const a=air[j];for(let k=0;k<9;k++)a[k]=0;for(const[i,w]of up[j])for(let k=0;k<9;k++)a[k]+=w*stock[i][k]}}
computeAir();const air0=air.map(a=>a.slice());
const WOND=[['the Tower of Held Breath',5,'A hollow tower with no windows. The air inside was sealed in on the day it was finished.'],['the Nine-Mouthed Gate',5,'Nine openings, each smoking with a different resin. Travellers knew the hour by which was lit.'],['the Wind Library',10,'Forty thousand jars, shelved by season and district. No two readers agreed on the catalogue.'],['the Drowned Censer',7,'A bronze bowl the size of a threshing floor, set in the harbour so ships could find it in fog.'],['the Street of Doors',8,'A road of a thousand doorways and no houses, planted so that each step smelled of a different year.'],['the Still of Kings',11,'A copper still six storeys high. It ran for one summer and made nine drops.'],['the Hanging Orchard',9,'Fruit trees grown on chains over the river, so the rot would fall on the water and not the street.'],['the House of No Smell',12,'A room of polished stone, scrubbed hourly. People paid to sit in it and wept.'],['the Glass Mountain',13,'A greenhouse built over a whole hill, to keep its last grove from the wind.'],['the Exchange of Airs',14,'The trading hall where futures in rain were sold.'],['the Great Bellows',17,'Steam engines that turned the wind away from the slaughter-yards and onto the poor.'],['the Wall of Hedges',9,'Four hundred kilometres of thorn and jasmine, meant to keep a neighbour’s smell out.'],['the Bone Organ',6,'Pipes of whale rib, played by the sea wind. Each note was rubbed with a different oil.'],['the Well of First Rain',4,'A dry shaft opened one day a year, when the first storm came.']];const wUsed={};
for(let tick=0;tick<END/DT;tick++){Y=tick*DT;
 // weather and disasters
 for(let p=0;p<n;p++)hit[p]=Math.min(1,hit[p]+.12);
 if(r()<.012&&Y-lastErup>300){lastErup=Y;const c=[...Array(n).keys()].filter(p=>P.V[p]>1.1);const p=r.w(c,c.map(q=>P.V[q]**3)),mag=r.range(.3,1);const y=yr();for(let q=0;q<n;q++)hit[q]=Math.min(hit[q],1-mag*(.18+.5*Math.exp(-dist(p,q)/1200)));if(cul[p]>=0){pop[p]*=1-mag*.8;}
  ev(y,'fire',mag>.7?4:3,p,`${cul[p]>=0?`The mountain above ${pn(p)}`:'A mountain nobody has named'} opens. Ash falls for ${Math.round(mag*40)+5} days${mag>.6?`, and the sun smells of struck flint. There is no summer that year, or the next.`:`, and downwind the snow is grey.`}`,{mag});if(stock[p][8]>0)stock[p][8]=Math.min(1,stock[p][8]+.4)}
 if(r()<.007){const p=r.int(n);const y=yr();if(cul[p]>=0&&/desert|steppe|savanna|dry|woodland/.test(P.biome[p])){for(let q=0;q<n;q++)if(dist(p,q)<2600)hit[q]=.55-r()*.2;ev(y,'dry',3,p,`The rains fail around ${pn(p)}, and go on failing for ${20+r.int(50)} years. People walk toward any smell of wet ground.`)}}
 if(tick%5===0)computeAir();
 // population, technology
 const pace=Math.max(.05,Math.min(4,1+(TARGET(Y+60)-frontier)*1.6));let mx=0,mp=0;
 for(let p=0;p<n;p++){if(cul[p]<0)continue;const t=tech[p];const k=t<1?.06:t<17?.9+t*.42:9+(t-17)*8;const K=Math.max(.4,P.food[p]*k*hit[p]*(pol[p]>=0?1.15:1));const g=t<1?.02:t<17?.045:.16;pop[p]+=pop[p]*g*(1-pop[p]/K);if(pop[p]<.05)pop[p]=.05;
  let best=t;for(const[q]of nb[p])if(tech[q]>best)best=tech[q];if(t>4)for(const[q,d]of sea[p])if(d<3000+t*300&&tech[q]>best+1)best=tech[q]-.8;
  tech[p]=t+pace*(.0028+.0045*Math.log10(1+pop[p])*(pol[p]>=0?1.3:.7))*r.range(.6,1.4)*(DT/10)*1.0+(best-t)*.035;if(tech[p]>mx){mx=tech[p];mp=p}}
 frontier=mx;
 for(const[k,id,nm,tx]of INV)if(!has[id]&&mx>=k){{const c=[...Array(n).keys()].filter(p=>cul[p]>=0&&tech[p]>mx-.9);const by={};for(const p of c)if(!by[cul[p]]||tech[p]*pop[p]>tech[by[cul[p]]]*pop[by[cul[p]]])by[cul[p]]=p;const w=Object.values(by);mp=r.w(w,w.map(p=>(invBy[cul[p]]?.25:1)));invBy[cul[mp]]=1}has[id]=Y;const y=yr();const f=k>1?person(cul[mp],r.pick(['potter','distiller','priest','smith','widow of a trader','apprentice','clerk'])):null;if(f){f.deeds.push('made '+nm);f.d=y+10+r.int(30)}
  const s=stock[mp].map((v,i)=>[v,i]).sort((a,b)=>b[0]-a[0])[0][1];const e=ev(y,'make',5,mp,`<b>${nm}.</b> The {l${cul[mp]}|${cults[cul[mp]].n}} of ${pn(mp)} ${tx.replace('{S}',SN[s])}${f?` The work is credited to ${fn(f)}, ${/^[aeiou]/.test(f.role)?'an':'a'} ${f.role}.`:''}`,{c:cul[mp],inv:id});if(f)f.ev=events.length-1;if(id==='false')for(const o of pols)if(!o.died){o.coh-=.25}
  if(id==='writing')for(const c of cults)c.wr=0}
 // migration
 for(let p=0;p<n;p++){if(cul[p]<0)continue;const crowd=pop[p]/(P.food[p]*(tech[p]<1?.06:.9+tech[p]*.42)+.1);
  if(r()<.10+crowd*.12)for(const[q,w]of nb[p])if(cul[q]<0&&r()<.3){cul[q]=cul[p];pop[q]=Math.max(.3,pop[p]*.12);pop[p]*=.9;tech[q]=tech[p];namePlace(q,yr());if(pol[p]>=0&&r()<.3)setPol(q,pol[p]);break}
  if(P.coast[p]&&r()<.012*cults[cul[p]].sea*(tech[p]>4?2.2:.35))for(const[q,d]of sea[p])if(cul[q]<0&&d<(tech[p]>12?9000:tech[p]>4?2400:500)&&r()<.3){cul[q]=cul[p];pop[q]=.8;tech[q]=tech[p];const y=yr();namePlace(q,y);if(P.land[q]!==P.land[p]&&!fire['l'+P.land[q]]){fire['l'+P.land[q]]=1;const f=person(cul[p],'navigator');f.deeds.push('found '+cap(rom(names[q].w)));f.d=y+20;
    ev(y,'sail',d>1500?4:3,q,`${fn(f)} of ${pn(p)} lands ${d>600?`after ${Math.round(d/90)} days without the smell of land`:'on a shore no one has stood on'}, and calls it ${pn(q)}, “${names[q].m.join(' ')}”.`,{c:cul[p]})}break}}
 // assimilation
 if(tick%3===0)for(let p=0;p<n;p++)if(cul[p]>=0&&pol[p]>=0){const oc=pols[pol[p]].c;if(oc!==cul[p]&&r()<.022*Math.min(1.5,pop[pols[pol[p]].cap]/pop[p])){const old=cul[p];cul[p]=oc;renamed(p,old)}}
  else if(cul[p]>=0&&r()<.004){const q=r.pick(nb[p].length?nb[p]:[[p]])[0];if(cul[q]>=0&&pop[q]>pop[p]*3&&cul[q]!==cul[p]){const o=cul[p];cul[p]=cul[q];renamed(p,o)}}
 // languages change
 const cnt={};for(let p=0;p<n;p++)if(cul[p]>=0)(cnt[cul[p]]=cnt[cul[p]]||[]).push(p);
 for(const c of cults.slice()){if(c.died)continue;const m=cnt[c.id];if(!m){c.died=Y;c.L.died=Y;ev(yr(),'tongue',4,c.lastP??c.home,`The last person who dreams in {l${c.id}|${c.n}} dies ${r.pick(['at','near','on the road to'])} ${pn(c.lastP??c.home)}. ${deal(['Her grandchildren keep three words: the ones for bread, for rain, and for a smell nobody can now identify.','A clerk writes down forty of the old words and spells most of them wrong.','He had been talking to the dog.','No one notices for a generation.','The lullabies survive another two centuries as nonsense.','Its word for “downwind” lives on next door as an insult.','A temple goes on chanting in it, with no idea what is being asked for.','Two sisters had stopped speaking to each other in it eleven years before.'])}`,{c:c.id});continue}c.lastP=m[0];c.max=Math.max(c.max||0,m.length);
  if(Y-c.lastLaw>520+r()*620){c.lastLaw=Y;const y=yr(),i=Lang.shift(c.L,r,y);if(i>=0){for(const p of m)if(names[p].l===c.id){names[p].w=applyLaw(i,names[p].w);const s=cap(rom(names[p].w)),l=nameLog[p];if(l[l.length-1][1]!==s)l.push([y,s,c.id,names[p].m?names[p].m.join('-'):''])}}
   const near=[...new Set(m.flatMap(p=>nb[p].map(z=>cul[z[0]])))].filter(z=>z>=0&&z!==c.id&&!cults[z].died);if(near.length)for(let t=0;t<2;t++){const q=r.pick(near);Lang.borrow(c.L,cults[q].L,r.pick(Lang.MEAN.slice(0,90)),y)}}
  const alive=cults.filter(x=>!x.died).length;
  if(m.length>9&&Y-c.lastSplit>550&&alive<34&&r()<.035*Math.min(3,m.length/22)){ // split: grow from far end
   const far=m.slice().sort((x,z)=>dist(c.home,z)-dist(c.home,x))[r.int(3)];const S=new Set([far]),q=[far];const want=Math.floor(m.length*r.range(.25,.5));while(q.length&&S.size<want){const p=q.shift();for(const[z]of nb[p].slice().sort(()=>r()-.5))if(cul[z]===c.id&&!S.has(z)&&S.size<want){S.add(z);q.push(z)}}
   if(S.size<want)for(const p of m.slice().sort((x,z)=>dist(far,x)-dist(far,z)))if(S.size<want)S.add(p);
   if(S.size>3&&!S.has(c.home)){const L=Lang.clone(c.L,cults.length,Y);const y=yr();for(let t=0;t<2;t++)Lang.shift(L,r,y);const d=newCult(L,far,y);d.arch=r()<.7?c.arch:r.int(5);d.aggr=c.aggr*r.range(.8,1.25);c.lastSplit=Y;for(const p of S){cul[p]=L.id;names[p].l=L.id}
    ev(y,'tongue',3,far,`Traders notice they need an interpreter at ${pn(far)}. What is spoken there is no longer {l${c.id}|${c.n}}; its speakers call it {l${d.id}|${d.n}}.${L.laws[0]&&L.laws[0][2]?` “${cap(L.laws[0][2][0])}”, once <i>${L.laws[0][2][1]}</i>, is now <i>${L.laws[0][2][2]}</i>.`:''}`,{c:d.id})}}}
 // states rise
 for(let p=0;p<n;p++)if(cul[p]>=0&&pol[p]<0&&tech[p]>2.3&&pop[p]>25&&r()<.012*Math.min(3,pop[p]/80)){const y=yr(),o=newPol(p,y);
   ev(y,'rise',tech[p]<6?3:2,p,deal([`${fn(o.rul)} is accepted as ${o.rul.role==='council'?'first of the council':o.rul.role} at ${pn(p)}. This is the start of ${T('o',o.id,pfull(o))}.`,`The families around ${pn(p)} agree on one granary, one wall and one ${SN[o.scent]} store. Out of the quarrel over who holds the key comes ${T('o',o.id,pfull(o))}.`,`${fn(o.rul)} buys the loyalty of nine villages with ${SN[o.scent]} and calls the result ${T('o',o.id,pfull(o))}.`]),{o:o.id})}
 // states live
 const live=pols.filter(o=>!o.died);const M=new Map(live.map(o=>[o.id,[]]));for(let p=0;p<n;p++)if(pol[p]>=0)M.get(pol[p]).push(p);
 for(const o of live){if(o.died)continue;const m=mem(o);if(!m.length){kill(o,Y);continue}
  if(m.length>o.peak){o.peak=m.length;o.peakY=Y}
  if(pol[o.cap]!==o.id)o.cap=m.sort((x,z)=>pop[z]-pop[x])[0];
  while(Y>=o.rulEnd)crown(o,Math.max(o.rul.from+1,Math.min(o.rulEnd,Y+9)));
  o.coh+=.021-(tech[o.cap]>15?.004:Math.min(.022,(Y-o.born)*.00002))-(m.length>12?.0011*(m.length-12):0)*(tech[o.cap]>16?.35:tech[o.cap]>10?.65:1)+r.n()*.035;o.coh=Math.min(1.15,o.coh);
  if(m.length>=14&&o.form!==4&&![5,7].includes(o.form)&&r()<.12){const was=pfull(o);o.form=4;const y=yr(),nw=T('o',o.id,pfull(o));ev(y,'rise',o.empd?3:4,o.cap,deal([`${fn(o.rul)} burns ${SN[o.scent]} for forty days in ${pn(o.cap)} and stops answering letters addressed to ${was}. It is now ${nw}, ${m.length} provinces wide.`,`Fourteen governors are told to bring a jar of earth each. ${fn(o.rul)} has them emptied into one pot and calls it ${nw}.`,`${cap(was)} has outgrown its name. From ${pn(o.cap)}, ${fn(o.rul)} now rules ${m.length} provinces as ${nw}.`,`${fn(o.rul)} has the smell of ${pn(o.cap)} bottled and set on every magistrate’s desk. ${cap(nw)} begins as a rule about desks.`,`${fn(o.rul)} marries the third neighbour in ten years. Clerks at ${pn(o.cap)} give up on hyphens and write ${nw}.`,`A roll of the wind-tax is read aloud at ${pn(o.cap)}. It takes nine hours and names ${m.length} provinces. ${fn(o.rul)} announces that whatever takes nine hours to read is ${nw}.`,`${fn(o.rul)} walks from one border to the other in new boots, handing out ${SN[o.scent]}. By the end ${was} is ${nw}, and the boots are in a shrine.`]),{o:o.id})}
  if(tech[o.cap]>14&&[1,2,4,6].includes(o.form)&&r()<.012){const y=yr();const old=o.rul;o.form=r.pick([5,7]);crown(o,y);old.fate='deposed';ev(y,'rise',3,o.cap,`A crowd at ${pn(o.cap)} opens the palace jars and lets everyone smell what the taxes bought. ${fn(old)} is not harmed. ${T('o',o.id,pfull(o))} begins the next morning, with a headache.`,{o:o.id})}
  // collapse and civil war
  if(o.coh<.3&&m.length>2){const y=yr();const by={};for(const p of m)if(p!==o.cap)(by[cul[p]]=by[cul[p]]||[]).push(p);const seeds=m.filter(p=>p!==o.cap).sort((x,z)=>dist(o.cap,z)*pop[z]-dist(o.cap,x)*pop[x]).slice(0,Math.min(6,1+Math.floor(m.length/5)));const kids=[];
   if(o.coh<.12||m.length>18&&r()<.35){kill(o,y);for(const s of[o.cap,...seeds])if(pol[s]<0){const k=newPol(s,y,o.id);kids.push(k)}}else{for(const s of seeds.slice(0,Math.max(1,seeds.length>>1))){setPol(s,-1);kids.push(newPol(s,y,o.id))}}
   for(const p of m){if(kids.some(k=>k.cap===p))continue;if(p===o.cap&&!o.died)continue;let b=null,bd=o.died?1e9:dist(p,o.cap)*(cul[p]===o.c?.7:1.6);for(const k of kids){const d=dist(p,k.cap)*(cul[p]===k.c?.8:1.3);if(d<bd){bd=d;b=k}}if(b)setPol(p,b.id)}
   o.coh=.7;for(const k of kids)k.grudge[o.id]=1;
   if(kids.length)ev(y,'fall',o.died?(o.peak>14?5:4):3,o.cap,o.died?`${T('o',o.id,pfull(o))}, ${y-o.born} years old and once ${o.peak} provinces, comes apart. ${deal([`The granary keys go missing in three cities on the same night.`,`${fn(o.rul)} is found alone in the jar-house with every seal broken.`,`The army is asked to choose, and goes home.`,`The tax boats stop, and for a week nobody at court says so.`,`Three governors discover they have all been promised the same daughter.`,`The coins stop smelling of anything, and then the soldiers stop taking them.`,`A comet is blamed. So is the price of tallow.`,`Nobody can agree which of the two seals on the last decree is real.`])} What follows: ${kids.slice(0,4).map(on).join(', ')}${kids.length>4?` and ${kids.length-4} more`:''}.`:`${kids.map(on).join(' and ')} break${kids.length>1?'':'s'} from ${on(o)}. ${deal(['The envoys sent to argue arrive smelling of the wrong city.','It begins with a tax on opened jars.','The border posts change their resin overnight, and that is how the villages find out.','Nobody dies until the second winter.','The governor’s mother is refused a grave upwind.','They keep the old anthem and change the words.','The last shared festival ends with a fight over who brought the resin.'])}`,{o:o.id});continue}
  // peaceful growth
  if(r()<.45*o.coh){const q=[];for(const p of m)for(const[z]of nb[p])if(pol[z]<0&&cul[z]>=0)q.push(z);if(q.length){const z=r.w(q,q.map(z=>(.3+Math.min(3,stock[z].reduce((a,b)=>a+b,0)))*(cul[z]===o.c?1.6:.7)*Math.min(3,.2+P.food[z]/60)));setPol(z,o.id)}}
  if(P.coast[o.cap]&&tech[o.cap]>11&&r()<.05){const z=sea[o.cap].filter(([q,d])=>pol[q]<0&&cul[q]>=0);if(z.length){const q=r.pick(z)[0];setPol(q,o.id)}}
  // war
  const rest=tech[o.cap]>15?45:28;
  if(Y-o.lastWar>rest&&o.coh>.5&&r()<.015*cults[o.c].aggr*(m.length>20?1.5:1)){const cand=new Map();for(const p of m){for(const[z]of nb[p])if(pol[z]>=0&&pol[z]!==o.id)cand.set(z,pol[z]);if(tech[o.cap]>11&&P.coast[p]&&r()<.2)for(const[z,d]of sea[p])if(d<3500&&pol[z]>=0&&pol[z]!==o.id&&r()<.2)cand.set(z,pol[z])}
   if(cand.size){const sA=strength(o,m);let b=null,bs=.55;const mine=new Set(m);
    for(const[z,q]of cand){const e=pols[q];if(e.died||Y-e.lastWar<12)continue;const why=[];for(let k=0;k<9;k++)if(stock[z][k]>.3&&o.hold[k]<.12&&!has.false)why.push([.35+stock[z][k]*1.5,'scent',k]);
     let wv=0;for(const c of[o.cap])for(const[i,w]of up[c])if(i===z)wv+=w;if(wv>.5)why.push([Math.min(1.05,wv*.5),'wind',0]);
     if(fai[o.cap]>=0&&fai[e.cap]>=0&&fai[o.cap]!==fai[e.cap])why.push([.75*faiths[fai[o.cap]].zeal,'faith',0]);if(o.grudge[q])why.push([Math.min(1.6,.5+o.grudge[q]*.2),'grudge',0]);if(e.coh<.5)why.push([.95,'heir',0]);if(P.food[z]>90&&hit[o.cap]<.8)why.push([1.2,'land',0]);if(tech[z]>11&&e.hold&&r()<.12)why.push([1,'fake',e.scent]);
     for(const[v,c,k]of why){const s=v*r.range(.4,1.4)*Math.min(1.5,sA/(strength(e,M.get(q)||mem(e))+1));if(s>bs){bs=s;b=[e,c,z,k]}}}
    if(b){const[e,c,z,k]=b;const W=war(o,e,yr(),c,z,k);if(o.grudge[e.id]&&W.res)delete o.grudge[e.id]}}}
  // wonders
  if(!o.died&&m.length>5&&o.coh>.8&&r()<.012){const c=WOND.filter(w=>!wUsed[w[0]]&&tech[o.cap]>=w[1]&&tech[o.cap]<w[1]+7);if(c.length){const w=r.pick(c);wUsed[w[0]]=1;const y=yr();const W={id:wonders.length,n:w[0],x:w[2],p:o.cap,o:o.id,y,end:null};wonders.push(W);const f=person(cul[o.cap],r.pick(['mason','perfumer','architect','gardener']));f.deeds.push('built '+w[0]);f.d=y+12;f.ev=events.length;W.f=f.id;ev(y,'build',4,o.cap,`<b>${cap(w[0])}</b> is finished at ${pn(o.cap)}, designed by ${fn(f)}. ${w[2]}`,{o:o.id,wo:W.id})}}
 }
 for(const W of wonders)if(!W.end&&(Y-W.y>300&&r()<.006||ruin[W.p]===Y&&ruin[W.p])){W.end=yr();ev(W.end,'lost',3,W.p,`${cap(W.n)} at ${pn(W.p)} ${r.pick(['is pulled down for its bricks.','burns for six days. People walk in from three valleys to smell it.','falls in the night. In the morning there is one good minute of very old air.','is closed, then forgotten, then used for goats.'])}`,{wo:W.id})}
 // faiths
 if(tech.some(t=>t>3)&&faiths.filter(f=>!f.died).length<13&&r()<.026){const c=[...Array(n).keys()].filter(p=>pop[p]>60&&tech[p]>3);if(c.length){const p=r.pick(c);const par=fai[p];const y=yr();const F=newFaith(p,y,par>=0?par:null);fai[p]=F.id;ev(y,'faith',4,p,`${fn(figs[F.f])}, ${r.pick(['a tanner','a ferry-keeper','a jar-washer','a deserter','a widow','a goatherd with no sense of smell','a tax clerk'])} at ${pn(p)}, begins to teach ${rn(F)}, ${F.en}. ${F.doc}${par>=0?` It is a quarrel with ${rn(faiths[par])}.`:''}`,{f:F.id})}}
 for(let p=0;p<n;p++){const f=fai[p];if(f<0||cul[p]<0)continue;const F=faiths[f];if(r()<.05*F.zeal){const q=r()<.8||!sea[p].length||tech[p]<5?r.pick(nb[p].length?nb[p]:[[p]])[0]:r.pick(sea[p])[0];if(cul[q]>=0&&fai[q]!==f&&r()<(fai[q]<0?.7:pol[q]===pol[p]&&pol[p]>=0?.35:.08))fai[q]=f}}
 if(tick%10===0){const c={};for(let p=0;p<n;p++)if(fai[p]>=0)c[fai[p]]=(c[fai[p]]||0)+1;for(const F of faiths)if(!F.died){const k=c[F.id]||0;F.max=Math.max(F.max,k);if(!k){F.died=Y}else F.zeal=Math.max(.35,F.zeal*.985)}}
 // plague
 if(r()<(Y<2500?.002:has.nose?.005:.014)){const c=[...Array(n).keys()].filter(p=>pop[p]>80);if(c.length){const p=r.w(c,c.map(q=>pop[q]));const y=yr(),nose=r()<.4,dl=r.range(.08,.36)*(has.nose&&Y>has.nose+100?.5:1);const S=new Map([[p,0]]),q=[p];const lim=20+r.int(320);while(q.length&&S.size<lim){const z=q.shift();for(const[a]of nb[z].concat(tech[z]>4?sea[z].filter(s=>s[1]<2500).slice(0,6):[]))if(cul[a]>=0&&!S.has(a)&&r()<.6){S.set(a,1);q.push(a)}}let dead=0;for(const a of S.keys()){const d=pop[a]*dl*r.range(.5,1.3);dead+=d;pop[a]-=d;if(pol[a]>=0){const o=pols[pol[a]];o.coh-=.012;if(o.rul&&a===o.cap)o.rul.deeds.push('plague')}}
   ev(y,'plague',S.size>150||nose?5:S.size>50?4:3,p,nose?`<b>The Unsmelling</b> breaks out at ${pn(p)}. The fever takes ${(dead/1000).toFixed(1)} million people in ${S.size} provinces, and many of those who live never smell anything again. Families put bells on the doors, so the noseless will know who has come in.`:`A coughing sickness leaves ${pn(p)} with the ${r.pick(['wool','grain','pilgrim','resin'])} carts. It reaches ${S.size} provinces and kills ${dead>1000?(dead/1000).toFixed(1)+' million':Math.round(dead)+' thousand'} people. Doctors can tell the doomed by a smell of ${r.pick(['wet feathers','apples','new rope','pears'])}.`,{nose,dead:Math.round(dead)})}}
 // scent stocks: the rarer a thing gets, the further people walk to cut it
 const rarity=Array(9).fill(0).map((_,k)=>{let a=0,b=0;for(let p=0;p<n;p++)if(P.sc[p][k]){a+=stock[p][k];b+=P.sc[p][k]}return Y<3000?1:1+(+(process.env.RAR||8))*Math.pow(1-a/b,3)});
 for(let p=0;p<n;p++){if(cul[p]<0)continue;const t=tech[p];const o=pol[p]>=0?pols[pol[p]]:null;for(let k=0;k<9;k++){const b=P.sc[p][k];if(!b)continue;let s=stock[p][k];if(s<=0)continue;const garden=t>7&&![4,6,8].includes(k)&&k!==1;const dem=(has.false?.35:1)*Math.min(1.9,(.10+.052*Math.min(t,17))*Math.pow(pop[p]/(P.area[p]+1),.33)*(o?1.15:.8)*MUL[k]*rarity[k]);
   s+=s*(1-s/b)*.05-s*dem*HARV;if(garden)s=Math.max(s,b*.28);if(s<b*.05||s<.012){s=0;const left=stock.reduce((a,q,i)=>a+(i!==p&&q[k]>0?1:0),0);stock[p][k]=0;if(left===0&&gone[k]===null){const y=yr();gone[k]=[y,p];const f=person(cul[p],r.pick(['gatherer','child','perfumer','nun']));f.b=y-r.int(60)-8;f.d=y+r.int(50);f.deeds.push('smelled the last '+SN[k]);f.ev=events.length;gone[k].push(f.id);ev(y,'gone',5,p,`<b>The last ${SN[k]}.</b> It is cut at ${pn(p)}. ${fn(f)}, a ${f.role}, is the last person to smell it growing. From this year on it exists only in jars, and jars leak.`,{k})}
     else if(left===3&&!fire['g'+k]){fire['g'+k]=1;ev(yr(),'warn',4,p,`${cap(SN[k])} now grows in three places in the world. A thimble of it buys a farm.`,{k})}}
   stock[p][k]=s}}
 // log
 if(tick%5===0){for(let p=0;p<n;p++){if(cul[p]<0)continue;put(log.pol,p,Y,pol[p]);put(log.cul,p,Y,cul[p]);put(log.fai,p,Y,fai[p]);put(log.pop,p,Y,Math.max(0,Math.round(Math.log2(pop[p]+1)*2)))}}
 if(tick%10===0)series.push([Math.round(popt()),pols.filter(o=>!o.died).length,cults.filter(c=>!c.died).length,...Array(9).fill(0).map((_,k)=>{let a=0,b=0;for(let p=0;p<n;p++){a+=stock[p][k];b+=P.sc[p][k]}return Math.round(a/b*100)})]);
 if(tick%10===0)for(let p=0;p<n;p++)for(let k=0;k<9;k++)if(P.sc[p][k]){const L=stLog[p+'_'+k]||(stLog[p+'_'+k]=[]);const v=Math.round(stock[p][k]*9);if(!L.length||L[L.length-1][1]!==v)L.push([Y,v])}
}
function renamed(p,old){const L=LV(cul[p]);if(r()<.35){namePlace(p,yr())}else{const from=cults[old].L;const t={lex:{x:names[p].w},p:L.p};const inv=new Set(Object.values(L.lex).flat());const near={θ:'t',ɣ:'g',x:'k',q:'k','ʔ':'k',ü:'u',ö:'o',ə:'a',ʒ:'z',ʃ:'s','tʃ':'t','dʒ':'d',ts:'s',ŋ:'n',v:'w',w:'v',f:'p',h:'k',z:'s',r:'l',l:'r',j:'i',b:'p',d:'t',g:'k',e:'i',o:'u',p:'b',s:'h'};names[p].w=Lang.tidy(names[p].w.map(c=>inv.has(c)?c:inv.has(near[c])?near[c]:c));names[p].l=cul[p];const s=cap(rom(names[p].w)),l=nameLog[p];if(l[l.length-1][1]!==s)l.push([yr(),s,cul[p],''])}}
Y=END;
// words handed down: apply every law in the lineage between two dates
function chain(c){const a=[];while(c!=null){a.unshift(c);c=cults[c].parent}return a}
function evolve(w,c0,y0,c1,y1){const ch=chain(c1);const i=ch.indexOf(c0);if(i<0)return null;let o=w;for(let j=i;j<ch.length;j++){const L=cults[ch[j]].L,until=j+1<ch.length?cults[ch[j+1]].born:y1;for(const[y,l]of L.laws)if(y>y0&&y<=until)o=applyLaw(l,o)}return o}
module.exports={series,up,air0,deal,P,n,cults,pols,faiths,figs,wars,events,wonders,log,stLog,nameLog,names,gone,has,up,pop,tech,cul,pol,fai,stock,air0,evolve,chain,SN,SC,INV,r,dist,pfull,frontier,cap,rom,sea,nb,LV,END,computeAir,air};
if(require.main===module){events.sort((a,b)=>a.y-b.y);console.log('events',events.length,'pols',pols.length,'live',pols.filter(o=>!o.died).length,'cults',cults.length,cults.filter(c=>!c.died).length,'wars',wars.length,'faiths',faiths.length,'figs',figs.length,'wonders',wonders.length,'pop M',Math.round(popt()/1000),'frontier',frontier.toFixed(2));console.log('inv',has);console.log(series.filter((_,i)=>i%10===5||i===99).map(s=>s.slice(3).join(',')).join(' | '));console.log('gone',gone.map((g,i)=>g?SN[i]+' '+g[0]:0).filter(Boolean),'peaks',pols.map(o=>o.peak).sort((a,b)=>b-a).slice(0,12));
 const im={};for(const e of events)im[e.t+e.i]=(im[e.t+e.i]||0)+1;console.log(im);console.log('alive after',cults.filter(c=>!c.died).map(c=>c.n).join(' '));
 const st=x=>x.replace(/\{\w\d+\|([^}]*)\}/g,'$1');for(const e of events.filter(e=>e.i>=4).filter((_,i,a)=>i%Math.ceil(a.length/60)===0))console.log(e.y,st(e.x))}
