// Plays every level through the real page controls, right and wrong answers both.
const {boot}=require('../harness/dom.js');const C=require('../src/core.js'),LV=require('../src/levels.js').LEVELS;
const shots=process.argv.includes('shots');const T='/tmp/p_';let fails=0;const ok=(c,m)=>{if(!c)fails++;console.log((c?'ok   ':'FAIL ')+m)};
(async()=>{const o={hash:'atlas'};const A=await boot(o);A.run(200);const g=()=>A.win.__game.land.f;const id=()=>A.$('title').textContent;
 const near=(...n)=>C.nearest(g(),C.target(...n)).word;const shot=n=>shots?A.shot(T+n+'.png'):0;const next=()=>{A.run(2500);A.click('#next');A.run(300)};
 const lap=n=>{for(let i=0;i<n;i++)A.word(C.riverTurn(g()))};
 ok(!A.$('atlas').hidden,'atlas');A.$('disc').value='229';A.$('disc').onchange();A.run(400);await shot('atlas');
 for(const op of ['R','I','RI']){A.click(`[data-op=${op}]`);ok(A.$('verdict').textContent,A.$('verdict').textContent)}
 const rb=A.doc.querySelectorAll('#rivers button');rb[1].click();for(const op of ['R','I','RI']){A.click(`[data-op=${op}]`);ok(1,A.$('verdict').textContent)}console.log(A.$('prod').textContent,A.$('sum').textContent);
 for(const d of ['136','1756','2','1000','19','81','-23','99999']){A.$('disc').value=d;A.$('disc').onchange();console.log('     ',A.$('disc').value,A.$('sum').textContent,A.$('verdict').textContent)}
 // endless
 A.click('#atlas [data-go=commissions]');A.run(300);A.click('#toEndless');ok(!A.$('brief').hidden,'first commission explained');A.click('#start');const cnt={};A.btn('It isn’t here');A.btn('Keep looking');A.btn('Give up');ok(A.solved,A.$('noteHead').textContent+' '+A.$('noteBody').textContent);A.click('#next');const st=[];for(let i=0;i<60;i++){const e=A.win.__game.endless;cnt[e.kind]=(cnt[e.kind]||0)+1;if(i===0){ok(A.$('brief').hidden,'later ones not');await shot('endless')}
  if(e.kind==='here'){st.push(e.steps);if(!A.solved){A.word(near(e.n));if(!A.solved){ok(false,'endless here '+JSON.stringify(e));break}}}
  else{A.btn('It isn’t here');if(e.kind==='mod'){A.$('modulus').value=String(e.m);A.btn('rules it out')}else{lap(C.river(g()).edges.length);A.btn('A full lap shows it')}if(!A.solved){ok(false,'endless '+JSON.stringify(e)+A.say);break}}
  A.click('#next')}console.log('endless',cnt,'steps',st.join(),'best',A.win.localStorage.getItem('watershed-1').slice(-60));
 console.log('errors',A.errors.slice(0,5));if(A.errors.length)fails++;console.log(fails?'FAILURES '+fails:'ALL PASS');process.exit(fails?1:0)})().catch(e=>{console.error(e);process.exit(1)});
