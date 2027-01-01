// A small quantum processor, simulated exactly: every amplitude of every state is kept, so n jars cost 2^n complex numbers.
// It follows the rules of a real one (superposition, interference, entanglement, measurement), but runs on an ordinary chip,
// so it is no faster than one. Same code in the page and in Node. Jar 0 is the lowest bit.
const Quantum=(()=>{
const h=Math.SQRT1_2,GATE={H:[h,0,h,0,h,0,-h,0],X:[0,0,1,0,1,0,0,0],Y:[0,0,0,-1,0,1,0,0],Z:[1,0,0,0,0,0,-1,0],S:[1,0,0,0,0,0,0,1],T:[1,0,0,0,0,0,h,h]};
function make(n){const re=new Float64Array(1<<n),im=new Float64Array(1<<n);re[0]=1;return{n,re,im}}
// one gate on jar q; with c, only where jar c is open
function gate(s,g,q,c=-1){const[a,b,d,e,f,i,j,k]=GATE[g],{re,im}=s,m=1<<q,w=c<0?0:1<<c;for(let x=0;x<re.length;x++){if(x&m||(x&w)!==w)continue;const y=x|m,p=re[x],u=im[x],v=re[y],z=im[y];re[x]=a*p-b*u+d*v-e*z;im[x]=a*u+b*p+d*z+e*v;re[y]=f*p-i*u+j*v-k*z;im[y]=f*u+i*p+j*z+k*v}return s}
const flip=(s,x)=>{s.re[x]=-s.re[x];s.im[x]=-s.im[x]},all=(s,g)=>{for(let q=0;q<s.n;q++)gate(s,g,q);return s};
const chances=s=>Array.from(s.re,(a,i)=>a*a+s.im[i]*s.im[i]);
// looking: one state comes out, as often as its chance says, and the rest is gone
function measure(s,r){let x=r()*chances(s).reduce((a,b)=>a+b),k=-1;s.re.forEach((a,i)=>{if(k<0&&(x-=a*a+s.im[i]*s.im[i])<0)k=i});if(k<0)k=s.re.length-1;s.re.fill(0);s.im.fill(0);s.re[k]=1;return k}
// Grover's search. A look marks the right jar by turning its sign, then reflects everything about the average
const spread=n=>all(make(n),'H');
function look(s,hid){flip(s,hid);all(s,'H');for(let x=1;x<s.re.length;x++)flip(s,x);return all(s,'H')}
const best=n=>Math.max(1,Math.floor(Math.PI/4*Math.sqrt(1<<n)));
// a whole search on an imperfect machine: after each look there is a chance that something knocks one jar
function search(n,hid,r,knock=0){const s=spread(n),k=best(n);for(let i=0;i<k;i++){look(s,hid);if(r()<knock)gate(s,'XYZ'[Math.floor(r()*3)],Math.floor(r()*n))}return{looks:k,got:measure(s,r)}}
return{make,gate,chances,measure,spread,look,best,search}})();
if(typeof globalThis!=='undefined')globalThis.Quantum=Quantum;
