// The pipes of Good Lungs: stops, tuning, room.
const Pipes = (() => {
"use strict";
/* The organ: stops, tuning, pipes and room. Needs an AudioContext (or an offline one), the PCM of pipes5.wav and its manifest. */
const STOPS = {
  // id: name, footage, division, pipe family, pure ratio to the unison, level dB, wind use
  pr8:{n:'Principal',ft:'8′',d:0,f:'prin',r:1,l:0,q:1},
  ge8:{n:'Gedackt',ft:'8′',d:0,f:'ged',r:1,l:-4,q:.55},
  oc4:{n:'Octava',ft:'4′',d:0,f:'prin',r:2,l:-4,q:1},
  qu3:{n:'Quinta',ft:'3′',d:0,f:'prin',r:3,l:-10,q:.8},
  oc2:{n:'Octava',ft:'2′',d:0,f:'prin',r:4,l:-8,q:.9},
  mix:{n:'Mixtur',ft:'IV',d:0,f:'mix',r:1,l:-5,q:1.5},
  tr8:{n:'Trompete',ft:'8′',d:0,f:'tru',r:1,l:-1,q:.9},
  lg8:{n:'Lieblich Gedackt',ft:'8′',d:1,f:'ged',r:1,l:-4,q:.5},
  vg8:{n:'Viola da gamba',ft:'8′',d:1,f:'gam',r:1,l:-7,q:.55},
  rf4:{n:'Rohrflöte',ft:'4′',d:1,f:'flu',r:2,l:-7,q:.6},
  na3:{n:'Nasat',ft:'3′',d:1,f:'flu',r:3,l:-10,q:.5},
  wf2:{n:'Waldflöte',ft:'2′',d:1,f:'flu',r:4,l:-11,q:.5},
  vh8:{n:'Vox humana',ft:'8′',d:1,f:'vox',r:1,l:-5,q:.6},
  sb16:{n:'Subbaß',ft:'16′',d:2,f:'ged',r:.5,l:-1,q:1},
  ob8:{n:'Octavbaß',ft:'8′',d:2,f:'prin',r:1,l:0,q:1},
  cb4:{n:'Choralbaß',ft:'4′',d:2,f:'prin',r:2,l:-5,q:1},
  po16:{n:'Posaune',ft:'16′',d:2,f:'pos',r:.5,l:1,q:1.1},
};
const DIVS=['Hauptwerk','Oberwerk','Pedal'];
const RSEMI={.5:-12,1:0,2:12,3:19.01955,4:24};
/* Temperaments: size of each fifth on the circle from C (cents off pure), given in commas. */
const PYC=1200*Math.log2(531441/524288), SYC=1200*Math.log2(81/80);
const TEMPER={
  werck3:{n:'Werckmeister III',fifths:{C:-PYC/4,G:-PYC/4,D:-PYC/4,B:-PYC/4}},
  kirn3:{n:'Kirnberger III',fifths:{C:-SYC/4,G:-SYC/4,D:-SYC/4,A:-SYC/4,'F#':-(PYC-SYC)}},
  mean:{n:'Quarter-comma meantone',fifths:Object.fromEntries(['Eb','Bb','F','C','G','D','A','E','B','F#','C#'].map(k=>[k,-SYC/4]))},
  equal:{n:'Equal',fifths:Object.fromEntries(['C','G','D','A','E','B','F#','C#','G#','Eb','Bb','F'].map(k=>[k,-PYC/12]))},
};
const CIRCLE=['C','G','D','A','E','B','F#','C#','G#','Eb','Bb','F'], PURE5=1200*Math.log2(1.5);
function temperTable(id){ // cents above C for each pitch class; meantone is laid from Eb so that its wolf falls on G#-Eb
  const F=TEMPER[id].fifths, out=Array(12).fill(0); let c=0;
  for(let i=0;i<9;i++){ out[(i*7)%12]=c; c+=PURE5+(F[CIRCLE[i]]||0); }          // C .. G#
  c=0; for(const [k,pc] of [['F',5],['Bb',10],['Eb',3]]){ c-=PURE5+(F[k]||0); out[pc]=c; }
  return out.map(x=>((x%1200)+1200)%1200);
}
function hash(a,b){ let h=(a*374761393+b*668265263)|0; h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; }

/* how wind pressure p (1 = proper) bends a pipe. Flues sink; reeds nearly hold their pitch, then stop speaking. */
const sagFlue=p=>p>=1?6*(p-1)*4:-(38*(1-p)+175*(1-p)**3);
const sagReed=p=>p>=1?3*(p-1)*4:-(10*(1-p)+25*(1-p)**3);
const smooth01=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const gainFlue=p=>smooth01(.03,.30,p)*Math.pow(Math.max(p,0),.45);
const gainReed=p=>smooth01(.22,.50,p)*Math.pow(Math.max(p,0),.5);

class Organ{
  constructor(ctx,pcm,man,opt={}){
    this.ctx=ctx; this.pcm=pcm; this.man=man; this.bufs=new Map(); this.live=new Map(); this.stops=new Set(); this.count=0;
    this.fam={}; for(const p of man.pipes) (this.fam[p[0]]??=[]).push(p);
    this.temper='werck3'; this.table=temperTable('werck3'); this.a4=466; this.trem=0;
    this.build(opt);
  }
  build(opt){
    const c=this.ctx, G=(v=1)=>{const g=c.createGain(); g.gain.value=v; return g};
    this.out=G(opt.level??1);
    const lim=this.lim=c.createDynamicsCompressor(); lim.threshold.value=-9; lim.knee.value=9; lim.ratio.value=5; lim.attack.value=.006; lim.release.value=.22;
    this.pre=G(.029); this.swell=G(1);
    this.pre.connect(this.swell).connect(lim).connect(this.out).connect(c.destination);
    this.dry=G(.62); this.dry.connect(this.pre);
    this.wet=G(.80); const conv=c.createConvolver(); conv.normalize=false; conv.buffer=this.roomBuffer();
    this.wet.connect(conv).connect(this.pre);
    this.fx=G(1); this.fx.connect(this.out); this.fxWet=G(.05); this.fxWet.connect(conv);
    this.div=[0,1,2].map(d=>{
      const D={};
      for(const kind of ['f','r']){
        const g=G(1), lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=15000; lp.Q.value=.3;
        g.connect(lp); lp.connect(this.dry); lp.connect(this.wet);
        const sides=[-1,1].map(s=>{const i=G(1); if(c.createStereoPanner){const p=c.createStereoPanner(); p.pan.value=s*[.42,.24,.62][d]; i.connect(p).connect(g);} else i.connect(g); return i});
        const sag=c.createConstantSource(); sag.offset.value=0; sag.start();
        const scale=[]; for(let i=0;i<9;i++){const s=G(2**((i-4)*.5/12)); sag.connect(s); scale.push(s)}
        D[kind]={g,lp,sides,sag,scale};
      }
      return D;
    });
    // tremulant: a slow beat on the Oberwerk's wind
    const lfo=c.createOscillator(); lfo.frequency.value=5.1; this.tremG=G(0); this.tremA=G(0); lfo.connect(this.tremG); lfo.connect(this.tremA); lfo.start();
    for(const k of ['f','r']){ this.tremG.connect(this.div[1][k].sag.offset); this.tremA.connect(this.div[1][k].g.gain); }
  }
  roomBuffer(){
    const {off,n,sr,g}=this.man.room, R=this.ctx.sampleRate, N=Math.floor(n*R/sr), b=this.ctx.createBuffer(2,N,R), k=g/32767*Math.sqrt(sr/R);
    for(let ch=0;ch<2;ch++){ const o=b.getChannelData(ch), s=off[ch]; for(let i=0;i<N;i++){const x=i*sr/R, j=x|0, u=x-j; o[i]=k*(this.pcm[s+j]*(1-u)+(j+1<n?this.pcm[s+j+1]:0)*u);} }
    return b;
  }
  buffer(p){ let b=this.bufs.get(p); if(!b){ const [,,,sr,o,,n]=p; b=this.ctx.createBuffer(1,n,sr); const d=b.getChannelData(0); for(let i=0;i<n;i++)d[i]=this.pcm[o+i]/32767; this.bufs.set(p,b);} return b; }
  fxBuffer(name){ const k='fx:'+name; let b=this.bufs.get(k); if(!b){ const [o,n,sr]=this.man.fx[name]; b=this.ctx.createBuffer(1,n,sr); const d=b.getChannelData(0); for(let i=0;i<n;i++)d[i]=this.pcm[o+i]/32767; this.bufs.set(k,b);} return b; }
  sfx(name,{t=0,g=.3,rate=1,wet=.6}={}){ const c=this.ctx,s=c.createBufferSource(),a=c.createGain(); s.buffer=this.fxBuffer(name); s.playbackRate.value=rate; a.gain.value=g; s.connect(a); a.connect(this.fx); const w=c.createGain(); w.gain.value=wet; a.connect(w); w.connect(this.fxWet); s.start(Math.max(t,c.currentTime)); s.onended=()=>{a.disconnect();w.disconnect()}; }
  setTemper(id){ this.temper=id; this.table=temperTable(id); }
  freq(key){ const pc=((key%12)+12)%12, oct=Math.floor(key/12)-5; return this.a4*2**((this.table[pc]-this.table[9])/1200+oct+(0)); }
  /* the pipe that a stop plays for a key */
  pipe(id,key){
    const s=STOPS[id]; const f=this.freq(key)*s.r*2**(((hash(key*31+7,id.charCodeAt(0)*17+id.charCodeAt(1))-.5)*3.4)/1200);
    const L=this.fam[s.f]; let best=L[0],bd=1e9;
    for(const p of L){ const pf=s.f==='mix'?p[2]:p[2], d=Math.abs(Math.log2(f/pf)); 
      if(s.f==='mix'&&mixZone(p[1])!==mixZone(key)) continue; if(d<bd){bd=d;best=p} }
    const m=key+(RSEMI[s.r]||0);
    return {p:best,rate:f/best[2],g:best[7]*10**((s.l-(m>84?(m-84)*.13:0)-(s.d===2&&s.r===.5&&m<30?0:0))/20)};
  }
  wants(div){ return [...this.stops].filter(id=>STOPS[id]&&STOPS[id].d===div); }
  speak(id,key,t){
    const {p,rate,g}=this.pipe(id,key), c=this.ctx, s=c.createBufferSource(), a=c.createGain(), S=STOPS[id], B=this.div[S.d][/tru|pos|vox/.test(S.f)?'r':'f'];
    s.buffer=this.buffer(p); s.loop=true; s.loopStart=p[5]/p[3]; s.loopEnd=p[6]/p[3]; s.playbackRate.value=rate;
    const sc=B.scale[Math.max(0,Math.min(8,Math.round(Math.log2(rate)*24)+4))]; sc.connect(s.playbackRate);
    a.gain.value=g; s.connect(a).connect(B.sides[key&1]);
    const late=hash(key,id.length*7+id.charCodeAt(1))*.006; s.start(t+late); this.count++;
    s.onended=()=>{ try{sc.disconnect(s.playbackRate)}catch{} a.disconnect(); this.count--; };
    return {s,a,g,big:S.r===.5};
  }
  hush(v,t){ const tau=v.big?.045:.026; v.a.gain.setValueAtTime(v.g,t); v.a.gain.setTargetAtTime(0,t,tau); v.s.stop(t+tau*8); }
  press(div,key,t){
    const k=div*200+key; let n=this.live.get(k); if(n){n.c++;return} 
    n={c:1,div,key,v:{}}; this.live.set(k,n); for(const id of this.wants(div)) n.v[id]=this.speak(id,key,t);
  }
  release(div,key,t){ const k=div*200+key,n=this.live.get(k); if(!n||--n.c>0) return; this.live.delete(k); for(const id in n.v) this.hush(n.v[id],t); }
  setStops(ids,t){
    const now=new Set(ids); 
    for(const n of this.live.values()){
      for(const id in n.v) if(!now.has(id)){ this.hush(n.v[id],t); delete n.v[id]; }
      for(const id of now) if(STOPS[id]&&STOPS[id].d===n.div&&!n.v[id]) n.v[id]=this.speak(id,n.key,t);
    }
    this.stops=now;
    // a church organ spans far more loudness than a phone can: ease the full organ back a little
    let e=.0; for(const id of now) if(STOPS[id]) e+=10**(STOPS[id].l/10)*(STOPS[id].d===2?.6:1);
    this.swell.gain.setTargetAtTime(Math.pow(Math.max(e,.5)/2,-.10),t,.08);
    const tr=now.has('trem'); this.tremG.gain.setTargetAtTime(tr?.0052:0,t,.1); this.tremA.gain.setTargetAtTime(tr?.075:0,t,.1);
  }
  allOff(t){ for(const n of this.live.values()) for(const id in n.v) this.hush(n.v[id],t); this.live.clear(); }
  /* pressures per division, 1 = proper */
  wind(ps,t,tau=.03){
    if(this.lastP&&ps.every((p,i)=>Math.abs(p-this.lastP[i])<.0004)) return; this.lastP=[...ps];
    for(let d=0;d<3;d++){ const p=ps[d], D=this.div[d];
      D.f.sag.offset.setTargetAtTime(2**(sagFlue(p)/1200)-1,t,tau); D.r.sag.offset.setTargetAtTime(2**(sagReed(p)/1200)-1,t,tau);
      D.f.g.gain.setTargetAtTime(gainFlue(p),t,tau); D.r.g.gain.setTargetAtTime(gainReed(p),t,tau);
      D.f.lp.frequency.setTargetAtTime(900+14000*smooth01(.15,.95,p),t,tau); D.r.lp.frequency.setTargetAtTime(1200+13500*smooth01(.2,.95,p),t,tau);
    }
  }
}
const mixZone=k=>k<48?0:k<60?1:k<72?2:3;
return {Organ,STOPS};
})();
if (typeof module !== 'undefined') module.exports = Pipes;
