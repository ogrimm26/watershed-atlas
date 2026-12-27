const C=require('../src/core.js');const fs=require('fs');const {B}=C;const out={classes:{},rep:[],comp:[],well:[]};
let bad=0;
for(let D=5;D<3000;D++){ if(D%4>1)continue;const s=Math.round(Math.sqrt(D));if(s*s===D)continue;
 const cs=C.classes(D);const J=C.flip(C.principal(D)),I=C.id(C.principal(D));
 out.classes[D]=cs.map(c=>{const f=C.frame(c.form.a,c.form.h,c.form.b);const y=C.symmetry(f);const r=C.river(f);
  const sq=C.id(C.compose(f,f));
  // dictionary checked against composition
  if(y.R!==(sq===I))bad++; if(y.I!==(C.id(J)===I))bad++; if(y.RI!==(sq===C.id(J)))bad++;
  // literal check on the sounded dyads
  const dy=r.edges.map(e=>[e.a,e.b]);const s0=a=>a.map(x=>x.join()).join(' ');const rot=(p,q)=>p.length===q.length&&(s0(q)+' '+s0(q)+' ').includes(s0(p)+' ');
  const ret=[...dy].reverse(),inv=dy.map(([a,b])=>[-b,-a]),ri=[...inv].reverse();
  if(rot(dy,ret)!==y.R||rot(dy,inv)!==y.I||rot(dy,ri)!==y.RI)bad++;
  const u=r.end.u,v=r.end.v;
  return {f:[c.form.a,c.form.h,c.form.b].map(Number),len:c.len,tr:String(C.abs(u[0]+v[1])),R:y.R,I:y.I,RI:y.RI}});
}
console.log('dictionary mismatches',bad);
// representation tests
let seed=7;const rnd=n=>{seed=(seed*1103515245+12345)%2147483648;return seed%n};
for(let i=0;i<1500;i++){let a=1+rnd(9),h=rnd(13)-6,b=-(1+rnd(12));if(i%3===0)b=-b;const D=h*h-4*a*b;if(D===0)continue;const s=Math.round(Math.sqrt(Math.abs(D)));if(D>0&&s*s===D)continue;if(D<0&&a<0)continue;
 const f=C.frame(a,h,b);if(C.gcd(C.gcd(f.a,f.h),f.b)!==1n)continue;let n=1+rnd(60);if(D>0&&rnd(2))n=-n;const N=C.nearest(f,C.target(n));out.rep.push([a,h,b,n,C.represents(f,B(n)).length,N?N.steps:-1]);}
for(let i=0;i<300;i++){const D=-(3+rnd(400));if(C.mod(B(D),4n)>1n)continue;let h=rnd(20)-10;if((h-D)%2)h++;const m=(h*h-D)/4;const a=1;const f=C.walk(C.frame(1,h,m),Array.from({length:8},()=>'LR'[rnd(2)]).join(''));const g=C.descend(f).f;out.well.push([String(f.a),String(f.h),String(f.b),String([f.a,f.b,g.a,g.b,C.ahead(g),C.behind(g)].reduce((x,y)=>x<y?x:y))]);}
fs.writeFileSync('/tmp/dump.json',JSON.stringify(out));
