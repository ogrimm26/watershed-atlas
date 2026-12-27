# Puts the parts in src/ together into dist/, with the recordings from snd/ beside them
import re,sys
r=lambda n:open('src/'+n).read()
h=r('index.html')
for k,f in [('CSS','style.css'),('CORE','core.js'),('MAP','map.js'),('HARMONY','harmony.js'),('VOICES','voices.js'),('ARRANGE','arrange.js'),('ORGAN','organ.js'),('AUDIO','audio.js'),('SCORE','score.js'),('LEVELS','levels.js'),('UI','ui.js')]:
    h=h.replace('/*%s*/'%k,r(f))
h=h.replace('/*PIPES*/','globalThis.PIPES='+r('pipes.json')+';globalThis.PIANO='+r('piano.json')+';')
import os,shutil;os.makedirs('dist',exist_ok=True);open('dist/index.html','w').write(h);print(len(h))
for f in ('pipes5.wav','piano.webm'):shutil.copy('snd/'+f,'dist/'+f)
