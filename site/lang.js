// Language engine: phoneme-array words, regular sound change, daughter languages, compounding, grammar, scripts.
// Shared by the offline history simulation (Node) and the page (browser).
(function(root){
const V=new Set(['a','e','i','o','u','ü','ə','ö']);
const isV=p=>V.has(p), isC=p=>p!==undefined&&!V.has(p);
const ROM={'ŋ':'ng','ʃ':'sh','ʒ':'zh','x':'kh','ɣ':'gh','θ':'th','tʃ':'ch','dʒ':'j','j':'y','ə':'ë','ʔ':"'"};
const rng=s=>{let a=s>>>0;const f=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
 f.int=n=>Math.floor(f()*n);f.pick=a=>a[Math.floor(f()*a.length)];f.range=(a,b)=>a+f()*(b-a);
 f.w=(a,w)=>{let s=0;for(const x of w)s+=x;let r=f()*s;for(let i=0;i<a.length;i++)if((r-=w[i])<=0)return a[i];return a[a.length-1]};
 f.n=()=>Math.sqrt(-2*Math.log(1-f()))*Math.cos(6.28318*f());f.state=()=>a;f.set=x=>{a=x|0};return f};
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
const rom=w=>{let o='';for(let i=0;i<w.length;i++){let c=ROM[w[i]]||w[i];if(w[i]===w[i-1]&&c.length>1)c=c[0]+'';o+=c}return o};
const cap=s=>{const m=s[0]==="'"?1:0;return s.slice(0,m)+s.charAt(m).toUpperCase()+s.slice(m+1)};

// ---- meanings. The world's tongues are rich in smell and poor in colour.
const M={
 nature:'air wind breath water river sea rain earth stone mountain fire smoke sun moon star night day ice salt sand tree leaf flower root seed grass fruit bird fish deer snake bee island valley shore cloud storm'.split(' '),
 scent:'scent sweet bitter sharp stale clean rot upwind downwind sniff exhale cedar nightwax fogmoss bruisefruit musk sunbark greyamber rainclay ashlily'.split(' '),
 people:'person woman man child mother father friend stranger king god dead name word song nose hand eye blood heart bone house gate bridge market tower garden road boat jar law'.split(' '),
 quality:'big small old new red dark bright high deep long holy lost'.split(' '),
 verb:'be go come give take burn drink die speak know remember hear build kill love keep open send'.split(' '),
 number:'one two three four five six seven eight nine ten'.split(' '),
 small:'I you we not all who and'.split(' ')};
const MEAN=Object.values(M).flat();

// ---- founding phonologies: [consonants, vowels, syllable shapes, name]
const PROTO=[
 {C:'m n ŋ p t k h l w j s'.split(' '),V:'a e i o u'.split(' '),S:['CV','CV','CV','V'],len:[2,3]},
 {C:'t d k g q s z x ʃ r l n m b h'.split(' '),V:'a i u'.split(' '),S:['CVC','CVC','CV'],len:[1,2]},
 {C:'p t k f s ʃ θ v l r m n h w'.split(' '),V:'a e i o u ə'.split(' '),S:['CV','CVC','CCV','CV'],len:[1,2]},
 {C:'b d g dʒ m n ŋ l r j w v z'.split(' '),V:'a e i o u ö'.split(' '),S:['CV','CVN','CV'],len:[2,2]},
 {C:'p t k ʔ ts tʃ s h m n l j w'.split(' '),V:'a i o u'.split(' '),S:['CV','CVC','VC','CV'],len:[1,3]},
 {C:'t k s ʃ x r l n m v j h'.split(' '),V:'a e i o u ü ö'.split(' '),S:['CV','CVC','CVV'],len:[1,2]},
 {C:'b p d t g k z s ʒ m n r l'.split(' '),V:'a e o u i'.split(' '),S:['CV','CVC','CCV','VC'],len:[1,2]},
 {C:'k g ŋ x ɣ t n l r h s w'.split(' '),V:'a e i o u'.split(' '),S:['CVN','CV','CV'],len:[1,3]}];
function syl(p,r){let o=[];for(const c of r.pick(p.S)){if(c==='C'){let x;do x=r.pick(p.C);while(o.length&&isC(o[o.length-1])&&(x===o[o.length-1]||!okCl(o[o.length-1],x)));o.push(x)}
  else if(c==='N')o.push(r.pick(p.C.filter(x=>'mnŋ'.includes(x))));else o.push(r.pick(p.V))}return o}
const okCl=(a,b)=>'lrwj'.includes(b)||a==='s'||a==='ʃ';
function root_(p,r,used){for(let t=0;t<60;t++){let n=p.len[0]+r.int(p.len[1]-p.len[0]+1),w=[];for(let i=0;i<n;i++)w=w.concat(syl(p,r));w=tidy(w);const k=w.join('');if(w.length>1&&w.length<8&&!used.has(k)){used.add(k);return w}}return syl(p,r).concat(syl(p,r))}
// break up impossible clusters
function tidy(w){let o=[];for(const p of w){const a=o[o.length-1],b=o[o.length-2];
  if(isC(p)&&isC(a)&&isC(b)){o.pop();o.push(p);continue}
  if(isV(p)&&isV(a)&&(isV(b)||p===a&&false)){continue}
  if(p==='ʔ'&&isC(a))continue; if(a==='ʔ'&&isC(p)){o.pop()} o.push(p)}
 if(o.length>2&&isC(o[0])&&isC(o[1])&&!okCl(o[0],o[1]))o.shift();
 if(o.length>2&&isC(o[o.length-1])&&isC(o[o.length-2])&&'ptkbdgqʔ'.includes(o[o.length-2])&&!'s'.includes(o[o.length-1]))o.pop();
 {const z=o[o.length-1],y=o[o.length-2];if(o.length>2&&isC(z)&&isC(y)&&!('mnŋrl'.includes(y)&&'ptkbdgszʃfθx'.includes(z)||'szʃx'.includes(y)&&'ptk'.includes(z)||'ptk'.includes(y)&&z==='s'))o.pop()}
 return o}

// ---- sound laws: regular, exceptionless, applied to the whole lexicon and to every living name
const sub=(f)=>w=>w.map((p,i)=>f(p,w[i-1],w[i+1],i,w)??p);
const between=(a,b)=>isV(a)&&isV(b), front=p=>p==='i'||p==='e'||p==='ü'||p==='ö';
const mapv=o=>f=>f in o?o[f]:null;
const LAWS=[
 ['p became f','p',sub(p=>p==='p'?'f':null)],
 ['f faded to h','f',sub(p=>p==='f'?'h':null)],
 ['h fell silent','h',w=>w.filter(p=>p!=='h')],
 ['k before front vowels became ch','k',sub((p,a,b)=>p==='k'&&front(b)?'tʃ':null)],
 ['g before front vowels softened to y','g',sub((p,a,b)=>p==='g'&&front(b)?'j':null)],
 ['t before i became s','t',sub((p,a,b)=>p==='t'&&b==='i'?'s':null)],
 ['voiceless stops voiced between vowels','ptk',sub((p,a,b)=>between(a,b)?mapv({p:'b',t:'d',k:'g',s:'z'})(p):null)],
 ['voiced stops opened between vowels','bdg',sub((p,a,b)=>between(a,b)?mapv({b:'v',d:'θ',g:'ɣ'})(p):null)],
 ['final stops lost their voice','bdgz',sub((p,a,b)=>b===undefined?mapv({b:'p',d:'t',g:'k',z:'s',v:'f'})(p):null)],
 ['final vowels were dropped','V',w=>w.length>3&&isV(w[w.length-1])&&isC(w[w.length-2])?w.slice(0,-1):w],
 ['a rose to e before a front vowel','a',w=>w.map((p,i)=>{if(p!=='a')return p;for(let j=i+1;j<w.length;j++)if(isV(w[j]))return front(w[j])?'e':p;return p})],
 ['u moved forward to ü','u',sub(p=>p==='u'?'ü':null)],
 ['ü flattened to i','ü',sub(p=>p==='ü'?'i':null)],
 ['ö flattened to e','ö',sub(p=>p==='ö'?'e':null)],
 ['long chain: a to o, o to u','ao',sub(p=>p==='a'?'o':p==='o'?'u':null)],
 ['e rose to i','e',sub((p,a,b)=>p==='e'&&b!==undefined?'i':null)],
 ['middle vowels weakened to ë','V',w=>{let n=0;return w.map((p,i)=>isV(p)?(n++,n===2&&i<w.length-1?'ə':p):p)}],
 ['ë vanished between consonants','ə',w=>w.filter((p,i)=>!(p==='ə'&&w.length>3&&isC(w[i-1])&&isC(w[i+1])&&!(isC(w[i-2])||isC(w[i+2]))))],
 ['ë settled as a','ə',sub(p=>p==='ə'?'a':null)],
 ['s became h before vowels','s',sub((p,a,b)=>p==='s'&&isV(b)?'h':null)],
 ['sh hardened to s','ʃ',sub(p=>p==='ʃ'?'s':null)],
 ['ch wore down to sh','tʃ',sub(p=>p==='tʃ'?'ʃ':null)],
 ['q moved forward to k','q',sub(p=>p==='q'?'k':null)],
 ['kh became k','x',sub(p=>p==='x'?'k':null)],
 ['l and r merged as l','r',sub(p=>p==='r'?'l':null)],
 ['l between vowels became r','l',sub((p,a,b)=>p==='l'&&between(a,b)?'r':null)],
 ['l before consonants became u','l',sub((p,a,b)=>p==='l'&&isV(a)&&isC(b)&&a!=='u'?'u':null)],
 ['w sharpened to v','w',sub(p=>p==='w'?'v':null)],
 ['b became v','b',sub(p=>p==='b'?'v':null)],
 ['y hardened to j','j',sub((p,a)=>p==='j'&&!isC(a)?'dʒ':null)],
 ['e opened to a before a consonant','e',sub((p,a,b)=>p==='e'&&isC(b)?'a':null)],
 ['i lowered to e at word end','i',sub((p,a,b)=>p==='i'&&b===undefined&&isC(a)?'e':null)],
 ['ü returned to u','ü',sub(p=>p==='ü'?'u':null)],
 ['th became t','θ',sub(p=>p==='θ'?'t':null)],
 ['th became s','θ',sub(p=>p==='θ'?'s':null)],
 ['gh disappeared','ɣ',w=>w.filter(p=>p!=='ɣ')],
 ['z became r','z',sub((p,a,b)=>p==='z'&&between(a,b)?'r':null)],
 ['ng split into n and g','ŋ',sub(p=>p==='ŋ'?'n':null)],
 ['final nasals all became ng','mn',sub((p,a,b)=>b===undefined&&(p==='m'||p==='n')?'ŋ':null)],
 ['ts became s','ts',sub(p=>p==='ts'?'s':null)],
 ['the catch in the throat was lost','ʔ',w=>w.filter(p=>p!=='ʔ')],
 ['final k became a catch in the throat','k',sub((p,a,b)=>p==='k'&&b===undefined?'ʔ':null)],
 ['ai closed to e','a',w=>{const o=[];for(let i=0;i<w.length;i++){if(w[i]==='a'&&w[i+1]==='i'){o.push('e');i++}else if(w[i]==='a'&&w[i+1]==='u'){o.push('o');i++}else o.push(w[i])}return o}],
 ['initial s before a consonant took an e','s',w=>w[0]==='s'&&isC(w[1])?['e',...w]:w],
 ['d became z','d',sub((p,a,b)=>p==='d'&&front(b)?'z':null)]];
const applyLaw=(i,w)=>{const o=tidy(LAWS[i][2](w));return o.length>=2&&o.some(isV)?o:w};

const SIM={scent:'air breath',bitter:'salt',cloud:'rain',storm:'wind',child:'small person',market:'give house',tower:'high house',bridge:'road water',garden:'flower house'};
function found(id,seed,p){const r=rng(seed),L={id,parent:null,p,lex:{},laws:[],born:0,died:null,src:{}};const used=new Set();
 const pp=PROTO[p%PROTO.length];
 for(const m of MEAN)L.lex[m]=root_(pp,r,used);
 const c=(...a)=>tidy(a.flatMap(x=>L.lex[x]));
 for(const m in SIM)if(r()<.55){L.lex[m]=c(...SIM[m].split(' '));L.src[m]=SIM[m]}
 const aff=()=>{const s=syl({...pp,S:['CV','V','VC']},r);return s};
 L.g={order:r.pick(['SOV','SOV','SVO','SVO','VSO']),adj:r.pick(['AN','NA']),gen:r.pick(['GN','NG']),post:r()<.5,pl:aff(),past:aff(),acc:r()<.6?aff():null,smelt:aff(),told:aff(),of:r()<.6?aff():null,suf:r()<.75};
 L.script={fam:id,gen:0,style:r.int(5),seed:r.int(1e9)};L.head=r()<.5?0:1;
 L.hist={};for(const m of['breath','scent','river','king','nose','flower','mother','remember','wind','water','dead','name'])L.hist[m]=[[0,rom(L.lex[m])]];
 return L}
function clone(L,id,y){const o=JSON.parse(JSON.stringify(L));o.id=id;o.parent=L.id;o.born=y;o.died=null;o.laws=[];o.script.gen++;o.split=y;return o}
const MUSH=new Set(['middle vowels weakened to ë','u moved forward to ü','e rose to i','ü flattened to i','final nasals all became ng','ng split into n and g']);
// choose and apply a law that actually bites; returns law index
function shift(L,r,y){let best=-1,bn=0;for(let t=0;t<14;t++){const i=r.int(LAWS.length);if(L.laws.some(l=>l[1]===i&&y-l[0]<3500))continue;let n=0;for(const m of MEAN)if(applyLaw(i,L.lex[m]).join()!==L.lex[m].join())n++;if(n>7&&n<100&&n*r.range(.6,1.4)*(MUSH.has(LAWS[i][0])?.3:1)>bn){bn=n;best=i}}
 if(best<0)return -1;let eg=null;
 for(const m of MEAN){const a=L.lex[m],b=applyLaw(best,a);if(!eg&&a.join()!==b.join()&&a.length>2)eg=[m,rom(a),rom(b)];L.lex[m]=b}
 for(const k of['pl','past','acc','smelt','told','of'])if(L.g[k]){const x=LAWS[best][2](['a',...L.g[k],'a']).slice(1,-1);if(x.length)L.g[k]=x}
 // repair: words worn too short or collided get rebuilt from compounds
 const seen={};for(const m of MEAN){const k=L.lex[m].join('');if((seen[k]||L.lex[m].length<2)&&r()<.75){const h=r.pick({number:['hand','one'],verb:['go','keep'],small:['one','be'],quality:['be','big']}[Object.keys(M).find(g=>M[g].includes(m))]||['earth','person','water','breath','old']);if(h!==m){L.lex[m]=tidy(L.lex[m].concat(L.lex[h]));L.src[m]=m+' + '+h}}seen[L.lex[m].join('')]=1}
 L.laws.push([y,best,eg]);for(const m in L.hist){const s=rom(L.lex[m]),h=L.hist[m];if(h[h.length-1][1]!==s)h.push([y,s])}return best}
function borrow(L,from,m,y){if(L.lex[m].join()===from.lex[m].join())return false;const inv=new Set(Object.values(L.lex).flat());
 const near={θ:'t',ɣ:'g',x:'k',q:'k','ʔ':'k',ü:'u',ö:'o',ə:'a',ʒ:'z',ʃ:'s','tʃ':'t','dʒ':'d',ts:'s',ŋ:'n',v:'w',w:'v',f:'p',h:'k',z:'s',r:'l',l:'r',j:'i',b:'p',d:'t',g:'k',e:'i',o:'u',p:'b',s:'h'};
 L.lex[m]=tidy(from.lex[m].map(p=>inv.has(p)?p:near[p]&&inv.has(near[p])?near[p]:p));(L.loans=L.loans||[]).push([y,m,from.id]);return true}
const comp=(L,mods)=>{const ws=mods.map(m=>L.lex[m]);let w=(L.head?ws.slice().reverse():ws).flat();return tidy(w.length>9?ws[0].slice(0,4).concat(ws[1].slice(0,4)):w)};
function name(L,mods){return{w:comp(L,mods),m:mods.slice()}}
// ---- sentences: s = {s:[noun,adj,poss,pl], v, o, t:'past', ev:'smelt'|'told'}
const add=(L,w,a)=>a?tidy(L.g.suf?w.concat(a):a.concat(w)):w;
function np(L,x,acc){if(x==null)return[];if(x.raw)return[[x.raw,x.gl||x.raw]];const g=L.g;let n=add(L,L.lex[x.n],x.pl&&g.pl),gl=x.n+(x.pl?'-PL':'');if(acc&&g.acc){n=add(L,n,g.acc);gl+='-OBJ'}
 let o=[[rom(n),gl]];const put=(w,b)=>o=b?[...w,...o]:[...o,...w];
 if(x.a)put([[rom(L.lex[x.a]),x.a]],g.adj==='AN');
 if(x.of){const q=typeof x.of==='string'?{n:x.of}:x.of;let r=np(L,q);if(g.of&&!q.raw)r=r.map((t,i)=>i===r.length-1?[rom(add(L,L.lex[q.n],g.of)),q.n+'-OF']:t);put(r,g.gen==='GN')}
 if(x.q)put([[rom(L.lex[x.q]),x.q]],true);return o}
function say(L,c){const g=L.g;let v=L.lex[c.v],gl=c.v;if(c.t==='past'){v=add(L,v,g.past);gl+='-PAST'}if(c.ev){v=add(L,v,g[c.ev]);gl+=c.ev==='smelt'?'-SMELT':'-TOLD'}
 const P={S:np(L,c.s),O:np(L,c.o,true),V:[...(c.neg?[[rom(L.lex.not),'not']]:[]),[rom(v),gl]]};const out=[...g.order].flatMap(k=>P[k]);
 return{t:cap(out.map(x=>x[0]).join(' '))+'.',g:out.map(x=>x[1]).join(' ')}}
const PROVERBS=[
 [{s:{n:'dead',pl:1},v:'speak',ev:'smelt'},'The dead speak; I have smelled it.'],
 [{s:{n:'king'},v:'die',t:'past'},{s:{n:'scent',of:'king'},v:'keep',o:{n:'house'}},'The king died; the king’s scent keeps the house.'],
 [{s:{n:'nose'},v:'remember',o:{n:'mother'}},'The nose remembers the mother.'],
 [{s:{n:'stranger'},v:'be',o:{n:'wind',a:'new'}},'A stranger is a new wind.'],
 [{s:{n:'friend'},v:'give',o:{n:'air'}},'A friend gives air. (Said of someone who stands aside so you can smell.)'],
 [{s:{n:'jar',a:'old'},v:'know',o:{n:'garden',a:'lost'}},'The old jar knows the lost garden.'],
 [{s:{n:'eye'},v:'take',o:{n:'day'}},{s:{n:'nose'},v:'take',o:{n:'night'}},'The eye has the day; the nose has the night.'],
 [{s:{n:'person',a:'downwind'},v:'know',o:{n:'king'}},'The one downwind knows the king.'],
 [{s:{n:'rain'},v:'open',o:{n:'earth'}},'Rain opens the earth.'],
 [{s:{n:'child'},v:'be',neg:1,o:{n:'jar'}},'A child is not a jar. (Do not fill them all at once.)']];
// ---- scripts: deterministic strokes for a phoneme; daughters drift from parents
function glyph(sc,ph){const base=rng(hash(sc.fam+':'+ph)^sc.style*977),v=isV(ph),st=sc.style,k=v?1+base.int(2):2+base.int(2);let S=[];
 for(let i=0;i<k;i++){const x=base.int(4)*2+1,y=base.int(4)*2+1+(v?1:0),dx=(base.int(3)-1)*3||2,dy=(base.int(3)-1)*3||3,t=base.int(3);S.push([x,y,x+dx,y+dy,t,base()])}
 for(let g=0;g<sc.gen;g++){const d=rng(hash(sc.seed+':'+g+':'+ph));S=S.map(s=>s.map((q,i)=>i<4?q+(d()-.5)*1.7:q));if(d()<.16&&S.length>1)S.pop();if(d()<.1)S.push([d()*8,d()*8,d()*8,d()*8,d.int(3),d()])}
 const f=n=>Math.max(0,Math.min(10,n)).toFixed(1);
 return S.map(([a,b,c,d,t,u])=>{const mx=(a+c)/2+(d-b)*.5*(u>.5?1:-1),my=(b+d)/2-(c-a)*.5*(u>.5?1:-1);
  if(st===0)return`M${f(a)} ${f(b)}Q${f(mx)} ${f(my)} ${f(c)} ${f(d)}`+(t===2?`q1.4 1.4 2 -.6`:'');           // smoke curls
  if(st===1)return`M${f(a)} ${f(b)}L${f(c)} ${f(d)}`+(t===2?`L${f(mx)} ${f(my)}`:'');                       // knife cuts
  if(st===2)return t===0?`M${f(a)} ${f(b)}h.1`+`M${f(c)} ${f(d)}h.1`:`M${f(a)} ${f(b)}A2.6 2.6 0 0 ${u>.5?1:0} ${f(c)} ${f(d)}`; // drops
  if(st===3)return`M${f(a)} ${f(b)}V${f(d)}H${f(c)}`+(t===2?`v-2`:'');                                      // reed frames
  return`M${f(a)} ${f(b)}C${f(a+4)} ${f(b-3)} ${f(c-4)} ${f(d+3)} ${f(c)} ${f(d)}`}).join('')}
const STYLES=['smoke-curl hand','knife-cut hand','drop-and-arc hand','reed-frame hand','ribbon hand'];
function script(sc,w,h=22){const s=h/11;let x=0,o='';for(const p of w){o+=`<path transform="translate(${x} 0)" d="${glyph(sc,p)}"/>`;x+=isV(p)?9.5:12}
 return`<svg class="gl" viewBox="-1 -1 ${x+1} 12" width="${((x+1)*s*.92).toFixed(0)}" height="${h}" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${o}</svg>`}
// one character per phoneme, for storage
const E1={'tʃ':'c','dʒ':'J','ts':'C'},D1={c:'tʃ',J:'dʒ',C:'ts'};const enc=w=>w.map(p=>E1[p]||p).join(''),dec=s=>[...s].map(c=>D1[c]||c);
root.Lang={enc,dec,V,isV,rng,hash,rom,cap,M,MEAN,PROTO,LAWS,applyLaw,found,clone,shift,borrow,name,comp,say,np,PROVERBS,script,glyph,STYLES,tidy};
})(typeof globalThis!=='undefined'?globalThis:this);
