// node shot.js out.png : draws the map alone, no browser involved
const {createCanvas,GlobalFonts}=require('@napi-rs/canvas');const fs=require('fs');
global.Core=require('../src/core.js');const M=require('../src/map.js');
if(fs.existsSync(__dirname+'/Jost.ttf'))GlobalFonts.registerFromPath(__dirname+'/Jost.ttf','Jost');
const W=390,H=460,dpr=2;const gl=require('gl')(W*dpr,H*dpr,{preserveDrawingBuffer:true,premultipliedAlpha:true});
const cv=createCanvas(W*dpr,H*dpr),c=cv.getContext('2d');
function render(opts){const V=M.create(null,c,{gl});V.layout(W,H,dpr,W/2,H/2,W/2-18);V.pairs=!!opts.pairs;for(const k of opts.p||[])V.strikeLater=1;V.fog=!!opts.fog;V.known=opts.known||new Set();V.target=opts.target;V.line=opts.line||0;V.setFrame(opts.f);if(opts.cam)V.cam=opts.cam;for(const i of opts.hit||[]){V.strike(V.list[i].k);V.pulses.forEach(x=>x.t=.12)}V.draw(opts.t||1.3);
 const px=new Uint8Array(W*H*dpr*dpr*4);gl.readPixels(0,0,W*dpr,H*dpr,gl.RGBA,gl.UNSIGNED_BYTE,px);
 const out=createCanvas(W*dpr,H*dpr),o=out.getContext('2d');const bg=o.createRadialGradient(W,H*.7,20,W,H,H*1.5);bg.addColorStop(0,'#12433f');bg.addColorStop(1,'#061a1b');for(let i=0;i<px.length;i+=4){const a=px[i+3];if(a&&a<255){px[i]=Math.min(255,px[i]*255/a);px[i+1]=Math.min(255,px[i+1]*255/a);px[i+2]=Math.min(255,px[i+2]*255/a)}}const t2=createCanvas(W*dpr,H*dpr),tc=t2.getContext('2d'),im=tc.createImageData(W*dpr,H*dpr);for(let y=0;y<H*dpr;y++)im.data.set(px.subarray(y*W*dpr*4,(y+1)*W*dpr*4),(H*dpr-1-y)*W*dpr*4);tc.putImageData(im,0,0);o.fillStyle=bg;o.fillRect(0,0,W*dpr,H*dpr);o.drawImage(t2,0,0);o.drawImage(cv,0,0);return out}
const C=Core;const shots=[
 {f:C.positiveLeft(C.walk(C.frame(1,0,-7),'LL')),line:1,pairs:true},
 {f:C.walk(C.principal(229),'LLLL'),line:.8,hit:[0,2]},
 {f:C.walk(C.frame(1,0,-19),'LLLLRLLLL'),target:x=>x===157n},
 (()=>{let f=C.walk(C.frame(1,0,-10),'LL');const k=new Set();for(const w of 'LLLR'){f=w=='L'?C.L(f):C.R(f);for(const v of [f.u,f.v,[f.u[0]+f.v[0],f.u[1]+f.v[1]],[f.u[0]-f.v[0],f.u[1]-f.v[1]]])k.add(C.key(v))}return{f,known:k,fog:true}})()];
const sheet=createCanvas(W*4,H),s=sheet.getContext('2d');shots.forEach((o,i)=>s.drawImage(render(o),i*W,0,W,H));
fs.writeFileSync(process.argv[2]||'/tmp/shot.png',sheet.toBuffer('image/png'));
