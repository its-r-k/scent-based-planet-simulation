// The living age: after year 10,000 nothing is scripted. Peoples evolve programs, traders learn whom to trust,
// a shared radio-tongue emerges word by word, and signals are sent out. Same code runs in the page and in Node.
(function(root){
const L=root.Lang,{rng}=L;
// ---------- programs: small expression trees over whole numbers
const OPS=['+','-','*','/','%','=','<','max'],WORDS={'+':'and','-':'take','*':'market','/':'open','%':'keep','=':'be','<':'small','max':'big',L:'go',F:'remember','?':'who',n:'one',m:'two',a:'breath',i:'road'};
const LIM=1e9,cl=v=>v>LIM?LIM:v<-LIM?-LIM:v;
let fuel=0;const FC=new WeakMap();
function comp(t,lib,d=0){if(typeof t==='number')return()=>t;if(t==='n')return(n)=>n;if(t==='m')return(n,m)=>m;if(t==='a')return(n,m,a)=>a;if(t==='i')return(n,m,a,i)=>i;
 const o=t[0];
 if(o==='F'){const f=lib[t[1]];if(!f||d>4)return()=>0;let g=FC.get(f);if(!g){g=comp(f,lib,d+1);FC.set(f,g)}const x=comp(t[2],lib,d),y=comp(t[3],lib,d);return(n,m,a,i)=>--fuel<0?0:g(x(n,m,a,i),y(n,m,a,i),0,0)}
 const x=comp(t[1],lib,d),y=comp(t[2],lib,d);
 if(o==='L'){const z=comp(t[3],lib,d);return(n,m,a,i)=>{let c=x(n,m,a,i),v=y(n,m,a,i);if(c>40)c=40;for(let k=1;k<=c;k++){if(--fuel<0)return 0;v=z(n,m,v,k)}return v}}
 if(o==='?'){const z=comp(t[3],lib,d);return(n,m,a,i)=>x(n,m,a,i)?y(n,m,a,i):z(n,m,a,i)}
 switch(o){case'+':return(n,m,a,i)=>cl(x(n,m,a,i)+y(n,m,a,i));case'-':return(n,m,a,i)=>cl(x(n,m,a,i)-y(n,m,a,i));case'*':return(n,m,a,i)=>cl(x(n,m,a,i)*y(n,m,a,i));
  case'/':return(n,m,a,i)=>{const q=y(n,m,a,i);return q?Math.trunc(x(n,m,a,i)/q):0};case'%':return(n,m,a,i)=>{const q=y(n,m,a,i);return q?x(n,m,a,i)%q:0};
  case'=':return(n,m,a,i)=>x(n,m,a,i)===y(n,m,a,i)?1:0;case'<':return(n,m,a,i)=>x(n,m,a,i)<y(n,m,a,i)?1:0}
 return(n,m,a,i)=>{const p=x(n,m,a,i),q=y(n,m,a,i);return p>q?p:q}}
const call=(t,n,m,lib)=>{fuel=6000;return comp(t,lib)(n,m,0,0)};
const size=t=>Array.isArray(t)?t.slice(1).reduce((s,x)=>s+size(x),1):1;
const isP=n=>{if(n<2)return 0;for(let i=2;i*i<=n;i++)if(n%i===0)return 0;return 1};
const fact=n=>n<2?1:n*fact(n-1);
const TASKS=[
 {k:'double',q:'One jar for you and one for me: how many jars for n guests?',f:n=>2*n},
 {k:'stronger',q:'Two smells in one room. Which one wins?',f:(n,m)=>Math.max(n,m),two:1},
 {k:'tray',q:'How many vials fill a square tray n wide?',f:n=>n*n},
 {k:'odd one',q:'Pair the guests off. Is somebody left alone?',f:n=>n%2},
 {k:'fair share',q:'Can n petals be split between m noses with none left over?',f:(n,m)=>n%m?0:1,two:1},
 {k:'jar stack',q:'Jars stacked in a triangle n rows high: how many jars?',f:n=>n*(n+1)/2},
 {k:'dilution',q:'Each stage doubles the water. How much water after n stages?',f:n=>2**n},
 {k:'tray stack',q:'A pyramid of square trays, n high: how many vials?',f:n=>n*(n+1)*(2*n+1)/6},
 {k:'orders',q:'In how many different orders can n incenses be burned?',f:n=>fact(n),mx:8},
 {k:'ways to share',q:'Between how many different numbers of guests can n petals be shared fairly?',f:n=>{let c=0;for(let i=1;i<=n;i++)if(n%i===0)c++;return c}},
 {k:'lonely numbers',q:'Which numbers of petals cannot be shared fairly at all? (The primes. A radio picture framed with these has only one honest width.)',f:isP,mx:26},
 {k:'counting the lonely',q:'How many lonely numbers are there up to n?',f:n=>{let c=0;for(let i=2;i<=n;i++)c+=isP(i);return c},mx:22}];
const cases=T=>{if(T.c)return T.c;const c=[];if(T.two)for(const[a,b]of[[1,1],[6,3],[7,3],[9,4],[12,4],[5,5],[2,9],[15,5],[8,3],[10,2],[3,7],[14,7],[11,2],[1,6]])c.push([a,b,T.f(a,b)]);else{const mx=T.mx||13;for(let n=1;n<=mx;n++)c.push([n,3,T.f(n)])}return T.c=c};
// loops may only refer to a,i inside a body
function grow(r,d,lib,inL){if(d<=0||r()<.22){const x=r();if(inL)return x<.36?'a':x<.7?'i':x<.86?'n':x<.9?'m':r.int(3);return x<.62?'n':x<.78?'m':r.int(3)}
 const x=r();if(x<.24&&!inL)return['L',grow(r,d-2,lib,0),r.int(3),grow(r,d-1,lib,1)];if(x<.28)return['?',grow(r,d-1,lib,inL),grow(r,d-1,lib,inL),grow(r,d-1,lib,inL)];
 const ks=Object.keys(lib);if(x<.40&&ks.length)return['F',r.pick(ks),grow(r,d-2,lib,inL),grow(r,d-2,lib,inL)];return[r.pick(OPS),grow(r,d-1,lib,inL),grow(r,d-1,lib,inL)]}
function nodes(t,inL=0,p=null,k=0,o=[]){o.push([t,p,k,inL]);if(Array.isArray(t))for(let j=1;j<t.length;j++){if(t[0]==='F'&&j===1)continue;nodes(t[j],t[0]==='L'&&j===3?1:inL,t,j,o)}return o}
const copy=t=>Array.isArray(t)?t.map(copy):t;
function put(root_,node,v){if(!node[1])return v;node[1][node[2]]=v;return root_}
function mutate(t,r,lib){t=copy(t);const ns=nodes(t),x=r.pick(ns);return put(t,x,r()<.3&&Array.isArray(x[0])&&x[0][0]!=='L'&&x[0][0]!=='F'?copy(x[0][1]):grow(r,1+r.int(3),lib,x[3]))}
function cross(a,b,r){a=copy(a);const x=r.pick(nodes(a)),c=nodes(b).filter(z=>z[3]<=x[3]);if(!c.length)return a;return put(a,x,copy(r.pick(c)[0]))}
function score(t,T,lib){let s=0,hit=0;const c=cases(T),fn=comp(t,lib),R=[];for(const[n,m,w]of c){fuel=1500;const v=fn(n,m,0,0);R.push(v);if(v===w){s+=1;hit++}else{const e=Math.abs(v-w)/(Math.abs(w)+1);s+=.45/(1+e*3)}}
 if(T.f===isP||T.k==='odd one'||T.k==='fair share'){let p=0,pn=0,q=0,qn=0,j=0;for(const[,,w]of c){const v=R[j++];if(w){pn++;if(v===w)p++}else{qn++;if(v===w)q++}}s=c.length*(p/pn+q/qn)/2;}
 return{s:s-size(t)*.012,hit:hit/c.length}}
// ---------- people
const ROLE=['radio keeper','jar trader','distiller','teacher','ferry pilot','archivist','well digger','bell maker','gardener','weather clerk'];
const CON=['breath','river','fire','star','friend','rain','jar','name','song','night','child','stranger'];
function born(S,civ,r,W,par){const c=W.cul[S.civs[civ].c],nm=L.name(lang(c),[r.pick(['breath','wind','sun','star','bird','rainclay','cedar','song','sweet','deep','stone','river','fogmoss']),r.pick(['child','friend','hand','nose','eye','word'])]);
 const w=nm.w.length>7?nm.w.slice(0,5+r.int(2)):nm.w;const p={id:S.nid++,n:L.cap(L.rom(w)),v:civ,role:r.pick(ROLE),b:S.t-(par?0:216+r.int(500)),d:S.t+(par?500:120)+r.int(420),cu:+r().toFixed(2),wd:{},q:{},love:W.pol[S.civs[civ].o].s,g:0};
 for(const k of CON)p.wd[k]=par&&r()<.8?{...par.wd[k]}:{[L.rom(lang(c).lex[k])]:.5};if(par)for(const k in par.q)p.q[k]=par.q[k].map(x=>x*.6);return p}
const LC={};function lang(c){if(LC[c.id])return LC[c.id];const lex={};for(const m in c.lex)lex[m]=L.dec(c.lex[m]);const g={...c.g};for(const k of['pl','past','acc','smelt','told','of'])if(g[k])g[k]=L.dec(g[k]);return LC[c.id]={id:c.id,lex,g,head:c.head,script:c.scr,laws:c.laws}}
const best=o=>{let b=null,m=-1;for(const k in o)if(o[k]>m){m=o[k];b=k}return b};
function init(W,seed=1){const r=rng(seed*7919+11);const S={v:1,t:0,nid:0,rs:0,civs:[],ppl:[],log:[],sig:[],inbox:[],txt:{},ear:[],draw:null,sn:0};
 const pw=o=>{let s=0;for(let p=0;p<W.n;p++){const a=W.log.pol[p],b=W.log.pop[p];if(a.length&&a[a.length-1][1]===o.id)s+=2**(b[b.length-1][1]/2)}return s};
 const live=W.pol.filter(o=>o.d==null).map(o=>[pw(o),o]).sort((a,b)=>b[0]-a[0]),used=new Set(),pick=[];for(const[s,o]of live)if(!used.has(o.c)&&pick.length<8){used.add(o.c);pick.push([s,o])}
 pick.forEach(([s,o],i)=>{S.civs.push({o:o.id,c:o.c,n:o.n,cap:o.cap,pop:Math.round(s),lib:{},how:{},cur:null,gen:0,pool:[],best:0,bt:null})});
 S.civs.forEach((c,i)=>{for(let k=0;k<6;k++)S.ppl.push(born(S,i,r,W))});S.rs=r.state();return S}
const say=(S,W,p,c)=>L.say(lang(W.cul[S.civs[p.v].c]),c);
function note(S,k,x,o={}){S.log.push({t:S.t,k,x,...o});if(S.log.length>220)S.log.splice(0,S.log.length-220)}
const POOL=130;
// next question: the easiest unsolved ones first, with some wandering by temperament
function choose(c,ci,r){const un=TASKS.map((_,i)=>i).filter(i=>c.lib[i]===undefined);return un.length?un[Math.min(un.length-1,r()<.7?0:r.int(3))]:null}
function study(S,ci,r,gens=1){const c=S.civs[ci];if(c.cur===null){c.cur=choose(c,ci,r);if(c.cur===null)return;c.gen=0;c.best=0;c.pool=Array.from({length:POOL},()=>grow(r,1+r.int(4),c.lib,0))}
 const T=TASKS[c.cur];for(let g=0;g<gens;g++){c.gen++;const sc=c.pool.map(t=>{const s=score(t,T,c.lib);return[s.s,s.hit,t]}).sort((a,b)=>b[0]-a[0]);c.best=sc[0][1];c.bt=sc[0][2];
  const win=sc.find(x=>x[1]===1);if(win){let t=win[2];// tidy: keep trying smaller versions that still work
   for(let k=0;k<160;k++){const u=mutate(t,r,c.lib);if(size(u)<size(t)&&score(u,T,c.lib).hit===1)t=u}c.lib[c.cur]=t;c.how[c.cur]={t:S.t,g:c.gen,from:null};const p=r.pick(S.ppl.filter(p=>p.v===ci));
   note(S,'solve',`${p.n} of ${c.n} works out “${T.k}” after ${c.gen} generation${c.gen>1?'s':''} of trying.`,{c:ci,q:c.cur,a:p.id});c.cur=null;return}
  if(c.gen%60===0){c.pool=c.pool.map((t,i)=>i<4?sc[i][2]:grow(r,1+r.int(4),c.lib,0));if(c.gen>=240&&r()<.5){c.cur=null;return}continue}
  const T3=()=>{let b=r.int(POOL);for(let i=0;i<3;i++)b=Math.min(b,r.int(POOL));return sc[b][2]};const nx=[sc[0][2],sc[1][2]];while(nx.length<POOL){let t=r()<.55?cross(T3(),T3(),r):r()<.8?mutate(T3(),r,c.lib):grow(r,3,c.lib,0);if(size(t)>38)t=grow(r,3,c.lib,0);nx.push(t)}c.pool=nx}}
// ---------- meetings: trade as a repeated game, words as a naming game, knowledge passed on trust
function meet(S,W,r){const a=r.pick(S.ppl);let b,z=0;do b=r.pick(S.ppl);while((b===a||r()<.45&&b.v===a.v)&&z++<20);if(b===a)return;const A=S.civs[a.v],B=S.civs[b.v],same=a.v===b.v;
 const Q=(p,o)=>p.q[o]||(p.q[o]=[1+r()*1.6,1+r()*1.1]);const act=(p,o)=>r()<.08?r.int(2):Q(p,o)[0]>=Q(p,o)[1]?0:1;const x=act(a,b.v),y=act(b,a.v);const memory=(p,o)=>{const m=S.mem=S.mem||{};return m[p.v+'>'+o.v]};
 // a keeper who was cheated remembers which people did it, and answers in kind
 const xa=memory(b,a)===1&&r()<.6?1:x,ya=memory(a,b)===1&&r()<.6?1:y;const pay=[[4,-1],[2.6,1]];const ra=pay[xa][ya],rb=pay[ya][xa];Q(a,b.v)[xa]+=.16*(ra-Q(a,b.v)[xa]);Q(b,a.v)[ya]+=.16*(rb-Q(b,a.v)[ya]);
 S.mem=S.mem||{};if(r()<.35)S.mem[a.v+'>'+b.v]=xa;else delete S.mem[a.v+'>'+b.v];if(r()<.35)S.mem[b.v+'>'+a.v]=ya;else delete S.mem[b.v+'>'+a.v];a.g+=ra;b.g+=rb;
 const k=r.pick(CON);const w=best(a.wd[k])||'?';let ok=b.wd[k][w]!==undefined;
 if(ok){for(const p of[a,b]){for(const u in p.wd[k])p.wd[k][u]=u===w?Math.min(1,p.wd[k][u]+.12):p.wd[k][u]-.1;for(const u in p.wd[k])if(p.wd[k][u]<=0)delete p.wd[k][u]}}
 else{b.wd[k][w]=.55;a.wd[k][w]-=.04}
 let taught=null;const trust=!xa&&!ya;
 if(trust&&!same){const mine=Object.keys(A.lib).filter(i=>B.lib[i]===undefined).sort((p,q)=>p-q);if(mine.length&&r()<.05){const i=mine[0];if(needs(A.lib[i]).every(j=>B.lib[j]!==undefined)&&score(A.lib[i],TASKS[i],B.lib).hit===1){B.lib[i]=copy(A.lib[i]);B.how[i]={t:S.t,g:0,from:a.v};if(B.cur===+i)B.cur=null;taught=+i}}}
 const sc=W.SC;let s1,s2,e1,e2;const love=sc[a.love],lb=sc[b.love];
 if(taught!==null){s1=say(S,W,a,{s:{n:'number'in{}?'one':'word'},v:'open',o:{n:'house',a:'new'}});s2=say(S,W,b,{s:{n:'I'},v:'remember',o:{n:'word'}});e1=`“This word opens a new house.” (${TASKS[taught].k})`;e2='“I will remember the word.” They test it on fourteen cases before believing it.'}
 else if(!ok&&r()<.75){s1=say(S,W,a,{s:{n:'we'},v:'speak',o:{raw:w}});s2=say(S,W,b,{s:{n:'I'},v:'know',neg:1,o:{n:'word'}});e1=`“We say ${w}.” (for “${k}”)`;e2='“I do not know the word.” They do now.'}
 else if(xa&&ya){s1=say(S,W,a,{s:{n:'I'},v:'keep',o:{n:lb}});s2=say(S,W,b,{s:{n:'jar'},v:'be',neg:1,o:{n:'friend'}});e1=`“I am keeping my ${W.SN[a.love]}.”`;e2='“A jar is not a friend.” Nobody opens anything.'}
 else if(xa||ya){const[c,d]=xa?[a,b]:[b,a];s1=say(S,W,d,{s:{n:'I'},v:'give',o:{n:sc[d.love]},t:'past'});s2=say(S,W,c,{s:{n:'jar'},v:'be',o:{a:'stale',n:'air'}});e1=`${d.n}: “I gave ${W.SN[d.love]}.”`;e2=`${c.n} hands over a jar of stale air.`}
 else{s1=say(S,W,a,{s:{n:'I'},v:'give',o:{n:love}});s2=say(S,W,b,{s:{n:'friend'},v:'give',o:{n:'air'}});e1=`“I give you ${W.SN[a.love]}.”`;e2='“A friend gives air.” Both jars are opened.'}
 note(S,taught!==null?'teach':trust?'share':xa&&ya?'hold':'cheat','',{a:a.id,b:b.id,an:a.n,bn:b.n,av:a.v,bv:b.v,s1:s1.t,s2:s2.t,g1:s1.g,e1,e2,w:ok?null:[k,w],q:taught,f:xa&&!ya?1:0})}
const needs=(t,o=[])=>{if(Array.isArray(t)){if(t[0]==='F')o.push(+t[1]);t.forEach(x=>needs(x,o))}return o};
// ---------- signals: rows of on and off
const PIC={
 nose:['....#####....','...#.....#...','...#.....#...','..#......#...','..#.......#..','.#........#..','.#.........#.','#...........#','#..##...##..#','#.####.####.#','.#.##...##.#.','..#########..','.............','..#...#...#..','.#...#...#...','..#...#...#..','...#...#...#.'],
 person:['.....###.....','....#####....','....#####....','.....###.....','......#......','...#######...','..#..###..#..','.#...###...#.','.#...###...##','.....###..###','.....#.#..###','....#...#.###','....#...#....','...#.....#...','..##.....##..'],
 jar:['....#####....','.....###.....','.....###.....','...#######...','..#.......#..','.#.........#.','.#..##.##..#.','.#.#######.#.','.#..#####..#.','.#...###...#.','.#....#....#.','.#.........#.','..#.......#..','...#######...'],
 flower:['.....###.....','..##.###.##..','.####.#.####.','.#####.#####.','..##.###.##..','.....###.....','..##.###.##..','.#####.#####.','.####.#.####.','..##.###.##..','......#......','...##.#......','....###.##...','......###....','......#......','......#......'],
 planet:['....#####....','..##.....##..','.#..###....#.','.#.#####...#.','#..####.....#','#...##...##.#','#.......####.','#......#####.','.#......###..','.#...#.....#.','..##.##..##..','....#####....'],
 wind:['.............','..####...#...','.#....#.#.#..','......#...#..','######...#...','........#....','#########....','.............','..#########..','............#','.........#..#','..........##.','.............']};
function glyphBits(sc,w){const W=23,H=13,g=Array.from({length:H},()=>Array(W).fill(0));const n=Math.min(2,w.length);for(let i=0;i<n;i++){const d=L.glyph(sc,w[i]),ox=i*12;const nums=d.match(/[MLQCAVHhvq]|-?\d+\.?\d*/g)||[];let x=0,y=0,k=0;const line=(a,b,c,e)=>{for(let t=0;t<=16;t++){const X=Math.round(ox+a+(c-a)*t/16),Y=Math.round(1+b+(e-b)*t/16);if(X>=0&&X<W&&Y>=0&&Y<H)g[Y][X]=1}};
  while(k<nums.length){const c=nums[k++];const nx=()=>+nums[k++];if(c==='M'){x=nx();y=nx();line(x,y,x,y)}else if(c==='L'){const a=nx(),b=nx();line(x,y,a,b);x=a;y=b}else if(c==='Q'){const p=nx(),q=nx(),a=nx(),b=nx();const mx=(x+2*p+a)/4,my=(y+2*q+b)/4;line(x,y,mx,my);line(mx,my,a,b);x=a;y=b}else if(c==='C'){nx();nx();nx();nx();const a=nx(),b=nx();line(x,y,a,b);x=a;y=b}else if(c==='A'){nx();nx();nx();nx();nx();const a=nx(),b=nx();line(x,y,(x+a)/2+1,(y+b)/2-1);line((x+a)/2+1,(y+b)/2-1,a,b);x=a;y=b}else if(c==='V'){const b=nx();line(x,y,x,b);y=b}else if(c==='H'){const a=nx();line(x,y,a,y);x=a}else if(c==='h')nx();else if(c==='v')nx();else if(c==='q'){nx();nx();nx();nx()}}}return g}
function babble(S,r){const M=S.txt;let s='^^',o='';for(let i=0;i<22;i++){const d=M[s];if(!d)break;const ks=Object.keys(d);const c=r.w(ks,ks.map(k=>d[k]));if(c==='$')break;o+=c;s=(s+c).slice(-2)}return o}
function transmit(S,W,r,ci){const c=S.civs[ci],G=lang(W.cul[c.c]);const P=c.lib[10]!==undefined,w=P?23:24;const rows=[],say_=[];const push=a=>{const b=a.slice(0,w);while(b.length<w)b.push(0);rows.push(b)};const center=p=>{const o=(w-p[0].length)>>1;for(const l of p)push([...Array(o).fill(0),...[...l].map(x=>x==='#'?1:0)])};
 push([]);
 const seq=c.lib[10]!==undefined?[10,n=>n]:c.lib[2]!==undefined?[2]:c.lib[0]!==undefined?[0]:null;
 if(seq){const t=c.lib[seq[0]],vals=[];for(let n=1;n<30&&vals.length<6;n++){const v=call(t,n,3,c.lib);if(seq[0]===10){if(v===1)vals.push(n)}else vals.push(v)}for(const v of vals.filter(v=>v<w))push([0,...Array(v).fill(1)]);say_.push(`They count for us with a program they evolved themselves: ${vals.filter(v=>v<w).join(', ')} (${TASKS[seq[0]].k}).`)}
 else{for(let v=1;v<6;v++)push([0,...Array(v).fill(1)]);say_.push('They count: 1, 2, 3, 4, 5. It is all the arithmetic they are sure of.')}
 push([]);
 let key;if(S.draw&&!S.draw.back&&r()<.7){center(S.draw.b);S.draw.back=1;key='your own drawing, sent back to you';say_.push('Then the picture you sent them, returned. In most of their cultures, giving a smell back means it was received.')}
 else{key=r.pick(Object.keys(PIC));center(PIC[key]);say_.push({nose:'A nose, and the air going into it. As far as they know, this is what a mind looks like.',person:'One of them, holding a jar out. The jar is open.',jar:'A jar with something kept inside. It may be a gift, or a warning about lids.',flower:`A flower. The keeper at ${c.n} says it is nightwax, extinct since ${W.gone[1]?W.gone[1][0]:'long ago'}, drawn from a description.`,planet:'Their world, seen from outside. Nobody there has ever seen it from outside.',wind:'The wind, drawn the way children draw it. They may be asking which way ours blows.'}[key])}
 push([]);const con=r.pick(CON),pp=S.ppl.filter(p=>p.v===ci),sp=r.pick(pp),wd=best(sp.wd[con])||L.rom(G.lex[con]);const gl=G.lex[con];for(const l of glyphBits(G.script,gl))push(l);say_.push(`Last, two letters of the ${W.cul[c.c].n} word for “${con}”.`);
 let hint=null;if(Object.keys(S.txt).length){hint=babble(S,r);if(hint)say_.push(`And an attempt at your writing, pieced together from the letters you sent: “${hint}”.`)}
 push([]);while(P?!isP(rows.length):rows.length%4)push([]);
 let bits='';for(const l of rows)bits+=l.join('');const nn=++S.sn;S.sig.push({id:nn,t:S.t,c:ci,by:sp.n,w,h:rows.length,bits:pack(bits),len:bits.length,say:say_,key,prime:P?1:0,con,wd});if(S.sig.length>40)S.sig.shift();note(S,'radio',`${sp.n}, at the mast in ${c.n}, sends signal ${nn} to the sky: ${bits.length} pulses${P?', framed in lonely numbers':''}.`,{c:ci,a:sp.id,s:nn})}
const B64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const pack=b=>{let o='';for(let i=0;i<b.length;i+=6)o+=B64[parseInt(b.slice(i,i+6).padEnd(6,'0'),2)];return o},unpack=(s,n)=>{let o='';for(const c of s)o+=B64.indexOf(c).toString(2).padStart(6,'0');return o.slice(0,n)};
// ---------- hearing us
function hear(S,W,r,m){const ci=m.to??r.int(S.civs.length),p=r.pick(S.ppl.filter(p=>p.v===ci));
 if(m.k==='word'){for(const q of S.ppl)if(q.v===ci&&(q===p||r()<.5)){for(const u in q.wd[m.c])q.wd[m.c][u]*=.5;q.wd[m.c][m.w]=.8}note(S,'earth',`${p.n} in ${S.civs[ci].n} hears you. The sound “${m.w}” is written down next to a drawing of “${m.c}”.`,{c:ci,a:p.id,w:[m.c,m.w]})}
 else if(m.k==='text'){const s='^^'+m.x.toLowerCase().slice(0,200)+'$';for(let i=0;i+2<s.length;i++){const k=s.slice(i,i+2);(S.txt[k]=S.txt[k]||{})[s[i+2]]=(S.txt[k][s[i+2]]||0)+1}note(S,'earth',`${p.n} in ${S.civs[ci].n} records ${m.x.length} marks from the sky and pins up a chart of which mark tends to follow which.`,{c:ci,a:p.id})}
 else if(m.k==='draw'){S.draw={b:m.b,back:0};note(S,'earth',`A picture arrives from the sky. ${p.n} pins it to the door in ${S.civs[ci].n}, and by evening there is a queue to smell the paper.`,{c:ci,a:p.id})}
 S.ear.push(S.t)}
function tick(S,W){const r=rng(1);r.set(S.rs);S.t++;
 S.civs.forEach((c,i)=>study(S,i,r,3));for(let k=0;k<9;k++)meet(S,W,r);
 for(const m of S.inbox.filter(m=>m.at<=S.t))hear(S,W,r,m);S.inbox=S.inbox.filter(m=>m.at>S.t);
 if(S.t%7===3)transmit(S,W,r,r.int(S.civs.length));
 for(let i=0;i<S.ppl.length;i++){const p=S.ppl[i];if(S.t>=p.d){const c=born(S,p.v,r,W,p);if(p.m&&typeof Mind!=='undefined')c.m=Mind.make(r,10000+S.t/12,p.m);if(typeof Society!=='undefined')Society.heir(p,c);S.ppl[i]=c;note(S,'life',`${p.n}, ${p.role} of ${S.civs[p.v].n}, ${p.slain?'is killed in the street by a stranger,':p.fell?'is killed in the war,':'dies'} aged ${Math.floor((S.t-p.b)/12)}. The jar goes to ${c.n}, who inherits most of the words and a little of the mistrust.`,{c:p.v,a:c.id})}}
 think(S,r);if(typeof Society!=='undefined')Society.month(S,W,r,note);S.rs=r.state()}
// everybody lives a month: works, rests, talks, or sits and thinks
function think(S,r){if(typeof Mind==='undefined')return;const y=10000+S.t/12;for(const p of S.ppl)if(!p.m)p.m=Mind.make(r,y);let told=0;
 for(const p of S.ppl){const near=S.ppl.filter(q=>q!==p&&(q.v===p.v||r()<.12)),o=near.length?r.pick(near):null,s=Mind.step(p.m,r,S.t,o),by=q=>`${p.n}, ${p.role} of ${S.civs[p.v].n},`;
  if(s.a===1&&o){const c=Mind.converse(p.m,o.m,r,S.t,p.n,o.n);if(c&&c.res==='turn'&&told++<1)note(S,'mind',`${p.n} talks ${o.n} of ${S.civs[o.v].n} round. ${o.n} now says: “${Mind.side(c.i,o.m.op[c.i][0])}”`,{a:o.id})}
  else if(s.ev&&told<2&&(s.ev.k==='did'||r()<.4)){told++;note(S,'mind',s.ev.k==='did'?`${by()} is done. “${Mind.GOAL[s.ev.i][2]}”`:`${by()} has thought it over alone, and changed sides. “${Mind.side(s.ev.i,p.m.op[s.ev.i][0])}”`,{a:p.id})}}}
// measures
function agree(S,k){const c={};for(const p of S.ppl){const w=best(p.wd[k]);c[w]=(c[w]||0)+1}const e=Object.entries(c).sort((a,b)=>b[1]-a[1]);return{w:e[0][0],p:e[0][1]/S.ppl.length,all:e}}
function trust(S,a,b){let s=0,n=0;for(const p of S.ppl)if(p.v===a&&p.q[b]){n++;s+=p.q[b][0]>=p.q[b][1]?1:0}return n?s/n:null}
// a program, spelled in its people's own words
const EN={'+':'add','-':'take from','*':'times','/':'split by','%':'left over from','=':'same as?','<':'less than?','max':'stronger of',L:'repeat',F:'recall','?':'if',n:'n',m:'m',a:'so far',i:'step'};
function code(t,sp,d=0){if(!Array.isArray(t))return typeof t==='number'?String(t):sp?sp(t):EN[t];const o=t[0];const f=x=>code(x,sp,d+1),k=sp?sp(o):EN[o];if(o==='F')return`${k} ${sp?'“'+TASKS[t[1]].k+'”':'“'+TASKS[t[1]].k+'”'} (${f(t[2])}, ${f(t[3])})`;return`${k}(${t.slice(1).map(f).join(', ')})`}
const speller=(W,c)=>{const G=lang(W.cul[c]);return k=>L.rom(G.lex[WORDS[k]]||G.lex.word)};
root.Living={init,tick,TASKS,CON,agree,trust,code,speller,call,unpack,pack,lang,best,score,PIC,isP,size};
})(typeof globalThis!=='undefined'?globalThis:this);
