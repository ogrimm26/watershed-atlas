global.Core=require('../src/core.js');global.Harmony=require('../src/harmony.js');global.Voices=require('../src/voices.js');global.Arrange=require('../src/arrange.js');const C=Core,S=Object.assign(require('../src/audio.js'),{harmony:'chords'}),H=require('../src/harmony.js');const F=c=>C.frame(c.form.a,c.form.h,c.form.b);
let n=0,badI=0,badR=0,fit=0,tot=0,same=0,links=0;const cnt=Array(7).fill(0);const cyc=(a,b)=>{if(a.length!==b.length)return false;if(!a.length)return true;for(let k=0;k<a.length;k++)if(a.every((x,i)=>x===b[(i+k)%b.length]))return true;return false};
const exI=[],exR=[];
for(let D=5n;D<1500n;D++){if(D%4n>1n||C.isqrt(D)**2n===D)continue;const pf=v=>S.pitch(v,D);for(const c of C.classes(D)){const p=S.piece(C.river(F(c))),h=H.chords(p,pf);n++;const lab=x=>x.map(q=>q.chord+':'+q.len);
 const hi=H.chords(S.inverted(p),pf),hr=H.chords(S.reversed(p),pf);if(!cyc(lab(hi),h.map(q=>H.mirror(q.chord)+':'+q.len))){badI++;exI.push(D+'')}if(!cyc(lab(hr).reverse(),lab(h))){badR++;exR.push(D+'')}
 h.forEach((q,i)=>{cnt[q.chord]++;links++;if(h.length>1&&h[(i+1)%h.length].chord===q.chord)same++;for(let j=0;j<q.len;j++){const e=(q.at+j)%p.hi.length;tot++;if(H.has(q.chord,H.degree(pf(p[p.ch[e]][e]))))fit++}})}}
console.log('pieces',n,'mirror fails',badI,exI.slice(0,5),'retro fails',badR,exR.slice(0,5),'chord tones',(fit/tot*100).toFixed(1)+'%','repeat',(same/links*100).toFixed(0)+'%',H.NAMES.map((x,i)=>x+' '+cnt[i]).join(' '));
for(const [D,i] of [[244,0],[229,0],[229,1],[136,0],[145,1],[28,0]]){const c=C.classes(D)[i],p=S.piece(C.river(F(c)));console.log(D,c.id,H.chords(p,v=>S.pitch(v,BigInt(D))).map(q=>H.NAMES[q.chord]+'×'+q.len).join('  '))}
for(let r=0;r<7;r++){const v=H.voicing(r);console.log(H.NAMES[r],v.mid.join(),'bass',v.bass)}
