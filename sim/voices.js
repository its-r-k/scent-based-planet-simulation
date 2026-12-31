// Speaks two proverbs in every tongue with espeak-ng phoneme input; writes site/voice/<id>.mp3
const fs=require('fs'),cp=require('child_process');require('../site/lang.js');require('../site/living.js');const W=require('../site/data/world.json');
const MAP={'tʃ':'tS','dʒ':'dZ','ʃ':'S','ʒ':'Z','x':'x','ɣ':'Q','θ':'T','ŋ':'N','ʔ':'?','ts':'ts','j':'j','q':'k',r:'r',a:'a:',e:'e:',i:'i:',o:'o:',u:'u:','ü':'y:','ə':'@','ö':'Y:'};
const S='a:';
const ph=w=>{const v=w.map((p,i)=>Lang.isV(p)?i:-1).filter(i=>i>=0);const st=v[Math.max(0,v.length-2)];return w.map((p,i)=>(i===st?"'":'')+(MAP[p]||p)).join('')};
const RE=/tch|ch|sh|zh|kh|gh|th|ts|ng|[a-zäöüë']/gi,BACK={sh:'ʃ',zh:'ʒ',kh:'x',gh:'ɣ',th:'θ',ch:'tʃ',ng:'ŋ',j:'dʒ',y:'j','ë':'ə',"'":'ʔ',ch:'tʃ'};
const de=s=>(s.toLowerCase().match(RE)||[]).map(c=>BACK[c]||c);
fs.mkdirSync('../site/voice',{recursive:true});const bad=new Set();
const jobs=W.cul.map(c=>()=>{const G=Living.lang(c);const pr=[Lang.PROVERBS[c.id%10],Lang.PROVERBS[(c.id+3)%10]];
 const txt=pr.map(p=>p.filter(x=>typeof x==='object').map(x=>Lang.say(G,x).t.replace('.','').split(' ').map(w=>'[['+ph(de(w))+']]').join(' ')).join(', ')).join('. ... ');
 const wav=`/tmp/v${c.id}.wav`;const o=cp.spawnSync('espeak-ng',['-v','de+'+['m3','f2','m1','f4','m7','f3','m4','f5'][c.id%8],'-s',String(118+c.id*7%26),'-p',String(28+c.id*13%44),'-w',wav,txt],{encoding:'utf8'});if(o.stderr)bad.add(o.stderr.trim());
 cp.spawnSync('ffmpeg',['-y','-loglevel','error','-i',wav,'-af','highpass=f=90,lowpass=f=6500,aecho=0.8:0.6:38:0.18,loudnorm=I=-18','-ar','22050','-ac','1','-b:a','32k',`../site/voice/${c.id}.mp3`])});
jobs.forEach(j=>j());console.log('unknown phoneme messages:',[...bad].slice(0,5));
