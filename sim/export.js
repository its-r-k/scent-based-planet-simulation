// Runs history, spins legends out of what really happened, writes site/data/world.json
const fs=require('fs');const H=require('./history.js');const{P,n,cults,pols,faiths,figs,wars,events,wonders,log,stLog,nameLog,names,gone,has,evolve,chain,SN,SC,r,dist,pfull,cap,rom,series,up,nb,air0,deal}=H;const L=Lang;
events.sort((a,b)=>a.y-b.y);
const nameAt=(p,y)=>{let s=nameLog[p][0]?.[1];for(const[a,b]of nameLog[p])if(a<=y)s=b;return s};
const polAt=(p,y)=>{let v=-1;for(const[a,b]of log.pol[p])if(a<=y)v=b;return v},culAt=(p,y)=>{let v=-1;for(const[a,b]of log.cul[p])if(a<=y)v=b;return v};
// ---- legends
const NUMW=['three','seven','nine','eleven','forty','nine hundred','ninety thousand'];
const LG={
 war:[[`They still name the dead here. {N} commanded, {P} was the prize, and {D} did not come home. The song has a verse for each village and takes an evening.`,`{N} was the general and did not want the war. Every version agrees on that. In this one {N} sends the enemy a sealed jar the night before; it holds only the smell of the general’s own kitchen.`,
   `{N} won nothing at {P} except a horse, and rode it home backwards so as not to seem to be leaving. That is the family’s version. The army’s version has {D} dead in it and no horse.`,
   `The cooks of {N} are remembered better than {N}. At {P} they fed both sides, by mistake, in fog, and there was one quiet hour.`],
  [`Now {N} is a giant’s child who could smell a lie at two hundred paces. The war lasts nine hundred years. {P} is a woman.`,`{N} fights alone in this one. The enemy army is made of smoke, and each soldier killed leaves behind the smell of a different meal.`,
   `{N} and the enemy general were twins, or had been married, or were the same person on alternate days. The battle at {P} stops every evening so the two can have supper.`,
   `{N} ties the wind to a post at {P} and wins. The rest of the tale is about the post.`],
  [`Children play it as a game. One child is {N} and walks blindfold; the rest stand still and hold their breath. Whoever breathes is {P}, and loses.`,`{N} is a god of doorways. No one says “war” any more. You leave a dish of salt at the gate for {N}, and nobody can tell you why.`,
   `A lullaby: {N} is coming, {N} is slow, {N} has lost a shoe at {P}. Nobody singing it knows it was ever a threat.`,
   `{P} is the name of a knot now. {N} is the name of the person who can never undo it.`]],
 gone:[[`{N} was the last to smell {S} growing, and was asked about it for the rest of their life. “Like something else,” {N} used to say, and could never say what.`,`People came to {N} with candles, soaps, boiled bark, and asked: is it this? {N} always sniffed politely. It was never that.`,
   `{N} pressed one leaf of it between two boards. Visitors were allowed to look and asked not to breathe out.`],
  [`They say {N} did smell it once more: at the very end, with the window shut. The family has two versions of what {N} said. In one it is “oh”. In the other it is a laugh.`,`{N} stole the last {S} and swallowed the seed. That is why, the story goes, people from {P} are still followed by bees.`,
   `{N} set out from {P} with a dog that had known {S} as a pup. The dog is still walking, in most versions. {N} is a line of small white stones.`],
  [`{S} was never a plant. {S} was {N}’s sister. She went ahead to see what was upwind and forgot to come back, and spring is {N} calling her.`,`In this telling the world used to have a tenth scent, and {N} is the person who agreed to forget it so the rest of us could keep the nine.`,
   `When a baby laughs at nothing, people say it has caught {S}. Ask what that is and they will say: what babies laugh at.`]],
 fire:[[`Those who were children under the ash at {P} tell it in smells: struck flint, wet wool, then nothing, then snow that was not snow.`,`The grey year at {P}. The old say the birds left first and that the dogs knew. They say it to every young person who wants to build on the slope.`],
  [`The mountain at {P} was a stove. Someone let the porridge burn. The name of the someone changes with whoever is out of favour in the village.`,`A mother at {P} breathed for two through the ash until her child could walk out. She is still breathing for someone, which is why you should never sigh at night there.`],
  [`The sun was once sold for a jar of {S}. It took two winters to raise the money to buy it back, and there is a scorch on it from the buyer’s thumb.`,`The world is on its third sky. The first two burned at {P}. This one is wool, and that is why it rains.`]],
 plague:[[`After the fever at {P} they learned to live by the ear. The oldest lullabies in the region have bells in them, and that is where the bells come from.`,`A noseless cook at {P} went on cooking from memory for thirty years. The song about her is mostly a recipe, and it works.`],
  [`Death lost its own nose at {P} and has been taking everybody’s since, trying them on. Wear a bell. It is embarrassed to be heard.`,`Everyone at {P} traded their noses for one more year. The merchant was honest: it was exactly one year.`],
  [`There is a town of people without faces. If you find it, bring bread. They cannot smell it, but they will know from your voice that it is good.`,`The first people had no noses and were perfectly happy. Then somebody sneezed.`]],
 build:[[`{N} built {W} for a ruler whose name the masons’ song leaves out on purpose. It does give the price of the scaffolding.`,`When {W} was finished, {N} stood inside for a whole day and would not say what was wrong with it. Masons still say “{N}’s corner” for a fault only the builder can smell.`,
   `{N} was paid for {W} in promises, and kept them in a chest at {P}. The chest is in a museum. It is full.`,
   `The apprentices of {N} each hid one stone from home in {W}. When it came down, people sorted the rubble by smell for a month.`],
  [`{W} was built in one night by {N} and a crew of nine hundred bees. The last stone was a loaf, and birds got it. That is why it fell.`,`{N} walled their own shadow into {W} so it would not have to leave. On hot days a cold patch still crosses the square at {P}.`,
   `{W} could be seen from the moon, and the moon, being vain, moved closer to look. The tides at {P} date from then. {N} apologised.`,
   `{N} forgot to put in a door. The first guests are still inside {W}, and by all accounts it is a very good party.`],
  [`Nobody believes in {W} now. Grandparents use it to mean “very large”: a {W} of a headache.`,`At the end of the world {N} will come back for the tools left inside {W}. Until then it is bad luck to finish anything completely.`,
   `{W} is what you call the pile a child makes before breakfast. {N} is who you blame when it falls.`,
   `There are two of everything because {N} once built {W} twice, to be safe, and the world picked up the habit.`]],
 sail:[[`{N} steered for {P} by smelling the undersides of the clouds. Navigators laughed at this for a century, then tried it.`,`The crew of {N} kept a jar of home on board and opened it on the worst night. Half the song is an argument about who opened it.`,
   `{N} logged the voyage by smell: tar, tar, tar, onions, tar, someone’s feet, tar, and then, underlined twice, mud.`,
   `On the way to {P} {N} threw the compass overboard, or dropped it. The two halves of the crew never agreed, and settled at opposite ends of the bay.`],
  [`The sea agreed to let {N} through in exchange for a name. That is why, in the story, the sailor has none until the last line, when a child on the beach at {P} makes one up.`,`{N} never landed. The land smelled the ship and came out to meet it. At {P} they show you the place where the hill still leans.`,
   `{N}’s ship was a cedar that had not been told it was cut down. It put out leaves off {P} and refused to go further.`,
   `A whale swallowed {N} and politely asked for directions. That is how whales found {P}, and why they still look so pleased.`],
  [`{N} is a wind now: the one before dawn that comes off the water. You should tell it the names of your children, so it can find the way.`,`{N} is the first person. Before {N} there was only sea and a jar, and the jar was open.`,
   `{N} is the hole in the middle of the net, the part that does the catching.`,
   `Before you launch a boat you ask {N} to look the other way. {N} was a great sailor, and is thought to be jealous.`]],
 faith:[[`{N} taught in a borrowed shed and coughed. The students wrote down the coughs too, not knowing which parts were the teaching.`,`Someone asked {N} for a proof. {N} opened a window. The students at {P} are still split over whether that was the answer or {N} was simply hot.`,
   `{N} had a bad leg and a good memory. Followers copied the limp for two hundred years, until somebody found a letter about the leg.`,
   `Soldiers were sent to {P} to arrest {N} and came back with a recipe, a rash, and no {N}.`],
  [`{N} was born without a shadow or a smell, and the midwife had to be told there was a baby. At {P} they keep the blanket. It smells of nothing at all, and people faint.`,`{N} died three times and was sent back each time for tracking in mud.`,
   `{N} argued with a goat for nine days about the nature of the soul. The goat’s side of it is lost, which the priests admit is a pity.`,
   `Rain followed {N} everywhere, out of interest. The road out of {P} is still the greenest.`],
  [`Two villages near {P} each have the true nose of {N}. On the feast day they are brought within a hundred paces of each other and no closer.`,`{N} is a word for “perhaps”. Swearing by {N} means you may not turn up.`,
   `{N} is the third nostril, the one in the middle, the one you use when you know something without knowing how.`,
   `You leave the first slice for {N}. If it is gone by morning, {N} has forgiven you. If not, you have a clean house.`]],
 make:[[`{N} burned the first eleven tries, and a neighbour who hated the smoke wrote down each date. The neighbour’s complaint is how we know.`,`{N} never made money from it. A cousin did. In {P} “cousin” is still a rude word in a workshop.`,
   `The first one {N} made was ugly and worked. The second was beautiful. The guild at {P} keeps the second, and uses copies of the first.`,
   `{N} was asked to explain it to the council of {P} and brought a kettle. The minutes record that the council enjoyed the tea.`],
  [`{N} got the secret from a wasp, in return for a promise never to say so. {N} said so, and that is where stings come from.`,`{N} cheated a river at dice and won it. The river wants a rematch, and floods {P} whenever it thinks of a new trick.`,
   `{N} dreamed it, woke up, and had to pay the dream a tenth of everything for ever. The tax office at {P} says this is not a joke.`,
   `Death came for {N} and was asked to hold something for a moment. Death is still at {P}, holding it.`],
  [`Before {N} nobody had hands. They had to ask.`,`Every tool has a small {N} asleep inside it. Put it down gently.`,
   `{N} is the noise a thing makes just before it works.`,
   `The left hand was invented by {N}. The right hand is older, and nobody knows where it came from.`]],
 rise:[[`{N} is remembered at {P} as a person who counted things. The spoon that measured the first tax is still used, for soup.`,`A nurse of {N} left a letter. It says the ruler of {P} was afraid of moths. The official song mentions a lion.`,
   `{N} lost the first three elections, to a priest, a cousin and a bridge. The bridge got nineteen votes. {P} likes to be reminded of this.`],
  [`{N} had one nostril for the living and one for the dead, and only blew the first in public. {P} grew out of the handkerchief.`,`{N} asked for as much land as a jar of {S} could scent, and broke the jar in a gale.`,
   `Three birds offered {N} three gifts: a long life, a good name, or {P}. {N} asked what the birds were having.`],
  [`The kings and queens in our card game are all {N}. So is the fool.`,`{N} sleeps under the hill at {P} and will wake up if the bread ever stops smelling right. Bakers take this seriously.`,
   `{N} is the last number. After {N} you start again.`]]};
const living=cults.filter(c=>!c.died).map(c=>c.id);
const desc=c=>living.filter(d=>chain(d).includes(c));
const usedT={};const tell=(k,s)=>{const a=LG[k][s],u=usedT[k+s]=usedT[k+s]||[0,0];if(!u.d||!u.d.length)u.d=a.map((_,i)=>i).sort(()=>r()-.5);return a[u.d.pop()]};
const legends=[];const CAPS={rise:3,war:4,make:4,faith:4,plague:2,fire:2,build:4,sail:4,gone:3};const some=(k,a)=>{const m=CAPS[k];a=a.slice().sort((x,y)=>x.y-y.y);if(a.length<=m)return a;const o=[];for(let i=0;i<m;i++)o.push(a[Math.floor((i+.3)*a.length*.92/m)]);return o};
function legend(kind,e,f,score){const c0=f?f.c:e.c??culAt(e.p,e.y);if(c0<0)return;const D=desc(c0);const T=[];const w0=e.pn||nameAt(e.p,e.y);
 const stages=[[e.y+60+r.int(60),c0],[e.y+800+r.int(700),null],[e.y+2300+r.int(1500),null]];
 const pw=nameWords(e.p,e.y);
 stages.forEach(([y,c],s)=>{if(y>9990||s>0&&!D.length)return;let d=c;if(s){const o=D.length?r.pick(D):c0;d=chain(o).filter(x=>cults[x].born<=y).pop()}
  if(cults[d].died&&cults[d].died<y)return;
  const nm=f?cap(rom(evolve(f.w,c0,e.y,d,y)||f.w)):'';const pl=pw?cap(rom((pw.l!=null&&evolve(pw.w,pw.l,e.y,d,y))||pw.w)):w0;
  const wo=e.wo!=null?wonders[e.wo].n:'';const word=e.k!=null?cap(rom(cults[d].L.lex[SC[e.k]])):'';
  const x=tell(kind,s).replace(/\{N\}/g,nm).replace(/\{P\}/g,pl).replace(/\{S\}/g,s===2&&word?word:e.k!=null?SN[e.k]:SN[pols[e.o]?.scent??0]).replace(/\{W\}/g,wo).replace(/\{D\}/g,(e.dead||0).toLocaleString('en-GB'));
  T.push({y,c:d,x:x[0].toUpperCase()+x.slice(1),nm,pl})});
 if(T.length)legends.push({k:kind,y:e.y,p:e.p,e:e.id,f:f?f.id:null,t:T,sc:score})}
// words of a place at a date: replay from its log is lossy, so rebuild phonemes from the romanised form
const RE=/tch|ch|sh|zh|kh|gh|th|ts|ng|[a-zäöüë']/gi,BACK={sh:'ʃ',zh:'ʒ',kh:'x',gh:'ɣ',th:'θ',ch:'tʃ',ng:'ŋ',j:'dʒ',y:'j','ë':'ə',"'":'ʔ'};
function nameWords(p,y){let v=null;for(const l of nameLog[p])if(l[0]<=y)v=l;if(!v)return null;return{w:(v[1].toLowerCase().match(RE)||[]).map(c=>BACK[c]||c),l:v[2]}}
events.forEach((e,i)=>e.id=i);
// second pass on wording only (own dice, so the history itself does not move): the same kind of event never reads the same twice running
{const v=L.rng(77),dk={};const d=(k,a)=>{if(!dk[k]||!dk[k].length)dk[k]=a.slice().sort(()=>v()-.5);return dk[k].pop()};
const LOST=['is pulled down for its bricks.','burns for six days. People walk in from three valleys to smell it.','falls in the night. In the morning there is one good minute of very old air.','is closed, then forgotten, then used for goats.','is sold to a man who only wanted the door.','goes under in a flood, and fishermen say the water there still tastes of it.','is declared unsafe by a clerk who has never been inside.','is taken apart so carefully that nobody can put it back.','loses its roof to a storm and its floor to neighbours.','is emptied by a crowd in one afternoon. Most of them are polite about it.','sinks a hand’s width a year until there is nothing to charge admission to.','is walled up with the keeper’s chair still in it.','cracks along its whole length during a wedding.','is swapped for a road.'];
const SPL=[(p,a,b,g)=>`Traders notice they need an interpreter at ${p}. What is spoken there is no longer ${a}; its speakers call it ${b}.${g}`,(p,a,b,g)=>`A joke told at ${p} stops being funny two valleys over. ${a} has become two languages, and the new one is ${b}.${g}`,(p,a,b,g)=>`A letter from ${p} is returned unread: the clerk took it for a drawing. The people there now say they speak ${b}, not ${a}.${g}`,(p,a,b,g)=>`Children at ${p} are corrected by visiting cousins, and correct them back. ${b} parts from ${a}.${g}`,(p,a,b,g)=>`A judge at ${p} asks for the oath to be repeated in words she can follow. ${b} is no longer ${a}.${g}`,(p,a,b,g)=>`The market at ${p} counts in ${b} now. Old ${a} is kept for funerals.${g}`,(p,a,b,g)=>`Two pilgrims share a fire near ${p} and find they can only talk about food. One speaks ${a}, the other what will be called ${b}.${g}`];
const NOSE=['Families put bells on the doors, so the noseless will know who has come in.','Cooks begin to work by sound. The word for “done” becomes the word for a certain hiss.','For forty years afterwards, letters end with the sentence “I am told it is spring.”','Perfumers go hungry. So do their dogs, who are blamed.'];
const ASH=['Ash falls for # days, and the sun smells of struck flint. There is no summer that year, or the next.','Ash falls for # days, and downwind the snow is grey.','For # days it rains ash. Bread baked that month is kept as a curiosity.','For # days the lamps are lit at noon. Beekeepers a thousand kilometres away find their hives silent.','Ash falls for # days. Whole orchards are washed by hand, leaf by leaf.','After # days of ash the river runs like porridge, and people learn to drink through cloth.'];
for(const e of events){let m;
 if(e.t==='lost'&&(m=e.x.match(/^(.*? at \{p\d+\|[^}]*\}) /)))e.x=m[1]+' '+d('l',LOST);
 if(e.t==='tongue'&&(m=e.x.match(/interpreter at (\{[^}]*\})\. What is spoken there is no longer (\{[^}]*\}); its speakers call it (\{[^}]*\})\.(.*)$/)))e.x=d('s',SPL)(m[1],m[2],m[3],m[4]);
 if(e.nose)e.x=e.x.replace(/Families put bells.*$/,d('n',NOSE));
 if(e.t==='fire'&&(m=e.x.match(/^(.*? opens\.) Ash falls for (\d+) days/)))e.x=m[1]+' '+d('a',ASH).replace('#',m[2]);}}
const by=(t,f)=>events.filter(e=>e.t===t&&(!f||f(e)));const figOf=e=>{const m=e.x.match(/\{f(\d+)\|/);return m?figs[+m[1]]:null};
for(const e of by('gone'))legend('gone',e,figOf(e),9);
for(const e of some('fire',by('fire',e=>e.mag>.5&&/above \{p/.test(e.x))))legend('fire',e,null,6);
for(const e of some('plague',by('plague',e=>e.nose)))legend('plague',e,null,7);
for(const e of some('build',by('build')))legend('build',e,figOf(e),5);
for(const e of some('sail',by('sail')))legend('sail',e,figOf(e),5);
for(const e of some('faith',by('faith',e=>faiths[e.f].max>25)))legend('faith',e,figOf(e),6);
for(const e of some('make',by('make',e=>figOf(e))))legend('make',e,figOf(e),5);
const bigW=wars.slice().sort((a,b)=>b.dead/(b.y0+800)-a.dead/(a.y0+800)).slice(0,24).map(w=>{const e=events.find(e=>e.w===w.id&&e.t==='war');e.dead=w.dead;return e});
for(const e of some('war',bigW)){const w=wars[e.w];legend('war',e,figs[w.g[r()<.6?0:1]],6)}
const bigP=pols.slice().sort((a,b)=>b.peak-a.peak).slice(0,14).map(o=>events.find(e=>e.t==='rise'&&e.o===o.id&&figOf(e))).filter(Boolean);
for(const e of some('rise',bigP))legend('rise',e,figOf(e),5);
legends.sort((a,b)=>a.y-b.y);
// ---- figures worth keeping
const keep=new Map();const refs=new Set();for(const e of events)for(const m of e.x.matchAll(/\{f(\d+)\|/g))refs.add(+m[1]);for(const f of faiths)refs.add(f.f);for(const w of wars)if(w.imp>=4)w.g.forEach(i=>refs.add(i));for(const l of legends)if(l.f!=null)refs.add(l.f);
const F=[...refs].map(i=>{const f=figs[i];return{id:i,n:f.n,w:L.enc(f.w),r:f.role,c:f.c,b:f.b,d:f.d??null,m:f.m,o:f.o,ep:f.ep,de:f.deeds.filter(x=>x.length>9).slice(0,3)}});
const big=pols.filter(o=>o.peak>=5||!o.died);
const words=c=>{const o={};for(const m of L.MEAN)o[m]=L.enc(c.L.lex[m]);return o};
const encG=g=>{const o={...g};for(const k of['pl','past','acc','smelt','told','of'])if(o[k])o[k]=L.enc(o[k]);return o};
const out={v:1,seed:+(process.argv[2]||11),SC,SN,n,
 prov:{lat:P.lat,lon:P.lon,T:P.T,P:P.P,E:P.E,area:P.area,biome:P.biome,coast:P.coast,riv:P.riv,land:P.land,sc:P.sc.map(a=>a.map((v,k)=>[k,+v.toFixed(2)]).filter(x=>x[1]>0))},
 up:up.map(a=>a.map(([i,w])=>[i,+w.toFixed(2)])),nb:nb.map(a=>a.map(x=>x[0])),
 names:nameLog.map(a=>a.map(([y,s,c,m])=>m?[y,s,c,m]:[y,s,c])),last:names.map(w=>w?L.enc(w.w):0),
 log,st:stLog,series,has,gone,
 cul:cults.map(c=>({id:c.id,n:c.n,par:c.parent,b:c.born,d:c.died,home:c.home,arch:c.arch,max:c.max,wr:c.wr??null,lex:words(c),g:encG(c.L.g),head:c.L.head,scr:c.L.script,laws:c.L.laws,loans:(c.L.loans||[]).slice(-14),src:c.L.src,hist:c.L.hist})),
 pol:pols.map(o=>({id:o.id,n:o.n,f:pfull(o),c:o.c,cap:o.cap,b:o.born,d:o.died,pk:o.peak,py:o.peakY,s:o.scent,from:o.from,ru:(o.peak>=4||!o.died)?o.rulers.map(i=>{const f=figs[i];return[f.n,f.from,f.d??H.END,f.ep||0]}):[]})),
 fai:faiths.map(f=>({id:f.id,n:f.n,en:f.en,doc:f.doc,c:f.c,p:f.p,b:f.born,d:f.died,par:f.parent,f:f.f,max:f.max})),
 war:wars.map(w=>({n:w.n,a:w.a,b:w.b,y:[w.y0,w.y1],c:w.cause,r:w.res,d:w.dead,i:w.imp,bt:w.bt})),
 fig:F,won:wonders,ev:events.map(e=>{const o={y:e.y,t:e.t,i:e.i,p:e.p,x:e.x};for(const k of['w','o','c','f','k','wo'])if(e[k]!=null)o[k]=e[k];return o}),leg:legends.map(({sc,...l})=>l)};
// rivers: drawn lines plus names for the long ones
const R=JSON.parse(fs.readFileSync('/tmp/rivers.json')).sort((a,b)=>b.q*b.len-a.q*a.len);let nn=0;const uN={};
out.riv=R.filter((x,i)=>x.len>110).map(x=>{const o={x:x.x,y:x.y,w:x.w};if(nn<170&&x.len>350&&x.p.length){const c=H.cul[x.p[x.p.length-1]];if(c>=0){const mods=[r.pick('old big red dark holy long sweet mother king deer bird snake salt god first'.split(' ').filter(m=>L.MEAN.includes(m))),r.pick(['river','water'])];const w=L.name(cults[c].L,mods);const s=cap(rom(w.w));if(!uN[s]){uN[s]=1;o.n=s;o.m=mods.join(' ');o.len=x.len;o.q=x.q;nn++}}}return o});
// seas and lands, named by whoever lives nearest
const GEO=[['sea',-2,18,'big river'],['sea',-150,5,'long water'],['sea',122,25,'high sea'],['sea',-57,1,'king sea'],['sea',-48.5,47,'deep water'],['sea',22,-50,'dark sea'],['sea',42,-22,'sweet sea'],['sea',30,45,'cloud sea'],['sea',-112,-22,'wind sea'],['sea',-46,-49,'long river'],['sea',-105,30,'storm sea'],
['land',-78,-13,'old earth'],['land',-108,50,'cedar earth'],['land',-37,41,'deer earth'],['land',8,3,'high earth'],['land',55,42,'bright grass'],['land',68,2,'sun earth'],['land',-85,-47,'mother earth'],['land',-35,-43,'grass earth'],['land',95,-43,'lost earth'],['land',137,-9,'bee island'],['land',45,-72,'dead ice'],['land',15,72,'star ice'],['land',-122,-22,'snake valley'],['land',-56,8,'red sand']];
out.geo=GEO.map(([k,lon,lat,m])=>{let b=0,bd=1e9;for(let p=0;p<n;p++){if(H.cul[p]<0)continue;const x=(P.lon[p]-lon)*Math.cos(lat*.01745),d=x*x+(P.lat[p]-lat)**2;if(d<bd){bd=d;b=p}}const c=H.cul[b];let w=L.name(cults[c].L,m.split(' ')).w;if(w.length>9)w=L.tidy(w.slice(0,9));return{k,lon,lat,n:cap(rom(w)),m,c}});
fs.writeFileSync('../site/data/world.json',JSON.stringify(out));
const st=x=>x.replace(/\{\w\d+\|([^}]*)\}/g,'$1');
if(process.argv[3]){for(const l of legends){console.log('\n#',l.y,l.k,st(events[l.e].x).slice(0,150));for(const t of l.t)console.log('   ',t.y,cults[t.c].n,'|',t.x)}}
console.log('events',events.length,'wars',wars.length,'pols',pols.length,'legends',legends.length,'fig',F.length,'rivers',out.riv.length,'kB',fs.statSync('../site/data/world.json').size>>10,'gone',gone.map((g,i)=>g?SN[i]+g[0]:'').join(' '),'faith',faiths.length);
for(const k in out)console.log(k,JSON.stringify(out[k]).length>>10);
