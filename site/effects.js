// Flashes, splashes and sparks, played by Effekseer (effects/effekseer.js, MIT). It is fetched only once you are living
// in a town, and it costs nothing on a frame where no effect is showing. Without it the game plays on as before.
const Effects=(()=>{let E=null,C=null,gl,state=0,until=0;const F={},
 // file, size, seconds
 ALL={hit:['ToonHit',.34,1.2],blow:['Blow1',.3,.9],heal:['Cure1',.34,2],splash:['ToonWater',.3,1.6],light:['Light',.35,2.5]};
 const load=g=>{if(state)return;state=1;gl=g;const s=document.createElement('script');s.src='effects/effekseer.js';s.onerror=()=>{state=-1};s.onload=()=>{E=window.effekseer;E.initRuntime('effects/effekseer.wasm',()=>{try{C=E.createContext();C.init(gl,{instanceMaxCount:600,squareMaxCount:2400,enableExtensionsByDefault:true});for(const k in ALL)F[k]=C.loadEffect('effects/'+ALL[k][0]+'.efkefc',1,()=>{F[k].ok=1},()=>{});state=2}catch(e){state=-1;C=null}},()=>{state=-1})};document.head.appendChild(s)};
 const play=(k,x,y,z,size=1,speed=1)=>{const f=F[k];if(state!==2||!f||!f.ok)return false;const h=C.play(f,x,y,z);if(!h)return false;const s=ALL[k][1]*size;h.setScale(s,s,s);h.setSpeed(speed);until=Math.max(until,performance.now()+ALL[k][2]*1000/speed);return true};
 const draw=(P,V,dt)=>{if(!C||performance.now()>until)return false;C.update(Math.min(6,dt*60));C.setProjectionMatrix(P);C.setCameraMatrix(V);C.draw();return true};
 return{load,play,draw,get state(){return state},get ready(){return Object.keys(F).filter(k=>F[k].ok)}}})();
