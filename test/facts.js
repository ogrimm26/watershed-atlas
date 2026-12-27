// facts quoted in the level notes
const C=require('../src/core.js');const {B}=C;
// numbers below sqrt(D) must touch the river
let bad=0,cnt=0;for(let D=5;D<700;D++){if(D%4>1||Number.isInteger(Math.sqrt(D)))continue;for(const c of C.classes(D)){const f=C.frame(c.form.a,c.form.h,c.form.b);const on=new Set();for(const e of C.river(f).edges){on.add(e.a);on.add(e.b)}for(let n=1n;n*n<B(D);n++)for(const m of [n,-n]){cnt++;if((C.represents(f,m).length>0)!==on.has(m))bad++}}}console.log('below sqrt D touches river: checked',cnt,'bad',bad);
// words for lakes
function lake(p,q){let z=C.frame(0,q,-p),w='';for(let i=0;i<999;i++){const s=C.ahead(z);if(s===0n)return w;let t=C.riverTurn(z);z=t==='L'?C.L(z):C.R(z);w+=t}}
for(const [p,q] of [[22,7],[333,106],[355,113],[103993,33102],[3,1],[19,6],[179,57]])console.log(p+'/'+q,lake(p,q),lake(p,q).replace(/(.)\1*/g,m=>m[0]+m.length+' '));
for(let p of [157]){console.log('roots of 19 mod',p,[...Array(p).keys()].filter(r=>(r*r-19)%p===0))}
const f=C.frame(1,0,-19),N=C.nearest(f,C.target(157));console.log(N);
console.log('well par',['LRRLRLL','RLLRRLR','RRLRLLRL'].map(w=>C.nearest(C.walk(C.frame(1,1,2),w),C.target(1)).steps));
for(const x of [8,16,20,28,44,56,60,76]){} 
console.log('D=1 mod lists one river',[...Array(300).keys()].filter(D=>D>4&&D%4<2&&!Number.isInteger(Math.sqrt(D))&&C.classes(D).length===1).join(' '));
