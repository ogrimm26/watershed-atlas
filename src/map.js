// The land, drawn in the Poincaré disc. The walker's edge is always the origin of
// coordinates (Core frames), so nothing loses precision however far they walk.
"use strict";
const MapView = (() => {
  // ---- SL2(R) as [p,q,r,s] = [[p,q],[r,s]]
  const mul = (A, C) => [A[0] * C[0] + A[1] * C[2], A[0] * C[1] + A[1] * C[3], A[2] * C[0] + A[3] * C[2], A[2] * C[1] + A[3] * C[3]];
  const inv = A => [A[3], -A[1], -A[2], A[0]];
  function pow(A, s) { // A^s along its one-parameter group
    let t = (A[0] + A[3]) / 2; if (t < 0) { A = A.map(x => -x); t = -t; }
    let c, k; if (t < 1 - 1e-9) { const th = Math.acos(t); c = Math.cos(s * th); k = Math.sin(s * th) / Math.sin(th); }
    else if (t > 1 + 1e-9) { const e = Math.acosh(t); c = Math.cosh(s * e); k = Math.sinh(s * e) / Math.sinh(e); }
    else { c = 1; k = s; }
    const M = [c + k * (A[0] - t), k * A[1], k * A[2], c + k * (A[3] - t)];
    const d = Math.sqrt(M[0] * M[3] - M[1] * M[2]); return M.map(x => x / d);
  }
  const I = [1, 0, 0, 1], STEP = { L: [1, 1, 0, 1], R: [1, 0, 1, 1], T: [0, -1, 1, 0] };
  const act = (M, z) => { const [x, y] = z, a = M[0] * x + M[1], b = M[0] * y, c = M[2] * x + M[3], d = M[2] * y, n = c * c + d * d; return [(a * c + b * d) / n, (b * c - a * d) / n]; };
  // upper half plane -> disc, with "ahead" (the cusp 1) at the top, left region left, right region right
  const toDisc = z => { const [x, y] = z, n = x * x + (y + 1) * (y + 1); return [-(x * x + y * y - 1) / n, 2 * x / n]; };
  const toHalf = w => { const u = -w[0], v = -w[1], n = (1 - u) * (1 - u) + v * v; return [-2 * v / n, (1 - u * u - v * v) / n]; };

  const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FS = `
#ifdef GL_OES_standard_derivatives
#extension GL_OES_standard_derivatives : enable
#endif
precision highp float;
uniform vec2 res; uniform vec3 disc; uniform vec4 cam; uniform vec3 form; uniform float rootD, time, reveal, showLine, rich;
uniform int fog, nk; uniform vec2 known[64]; uniform vec4 pulse[6]; uniform vec3 gold; uniform vec3 hue[6];
float ss(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
#define smoothstep ss
float F(vec2 p){return form.x*p.x*p.x+form.y*p.x*p.y+form.z*p.y*p.y;}
bool is(vec2 k,vec2 p){return (abs(k.x-p.x)<.5&&abs(k.y-p.y)<.5)||(abs(k.x+p.x)<.5&&abs(k.y+p.y)<.5);}
bool seen(vec2 p){ if(fog==0) return true; for(int i=0;i<64;i++){ if(i>=nk) break; if(is(known[i],p)) return true; } return false; }
bool wet(float a,float b){return a*b<0.||(a==0.&&b!=0.)||(b==0.&&a!=0.);}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
vec3 land(float v){ float t=clamp(log2(max(abs(v),1.))/10.,0.,1.);
  vec3 a,b,c; if(v>0.){a=hue[0];b=hue[1];c=hue[2];} else {a=hue[3];b=hue[4];c=hue[5];}
  return t<.45?mix(a,b,t/.45):mix(b,c,(t-.45)/.55); }
void main(){
  vec2 w=(gl_FragCoord.xy-disc.xy)/disc.z; float r2=dot(w,w), r=sqrt(r2), px=1./disc.z;
  vec2 L2=normalize(vec2(-.55,.83));
  // the gold bezel and its glow, outside the land
  float bez=smoothstep(1.,1.+px*1.5,r)*(1.-smoothstep(1.045-px*1.5,1.045,r));
  float rr=(r-1.)/.045, lit=.5+.5*dot(normalize(w+1e-4),L2)*(rr<.5?-1.:1.);
  vec3 bcol=mix(vec3(.33,.19,.05),vec3(1.,.83,.45),pow(lit,1.6)); bcol*=.8+.2*sin(atan(w.y,w.x)*180.)*smoothstep(.02,.004,px);
  if(r>=1.+px*1.5){ float gl0=.30*exp(-(r-1.045)*9.)*(1.-step(r,1.045)); vec2 ed=min(gl_FragCoord.xy,2.*disc.xy-gl_FragCoord.xy); gl0*=smoothstep(0.,.13*disc.z,min(ed.x,ed.y)); gl_FragColor=vec4(bcol*bez+vec3(.95,.70,.32)*gl0*(1.-bez),max(bez,gl0*.85)); return; }
  r2=min(r2,.99995);
  float uu=-w.x, vv=-w.y, nn=(1.-uu)*(1.-uu)+vv*vv; vec2 z=vec2(-2.*vv/nn, max(1e-7,(1.-r2)/nn));
  { float a=cam.x*z.x+cam.y,b=cam.x*z.y,c=cam.z*z.x+cam.w,d=cam.z*z.y,n=c*c+d*d; z=vec2((a*c+b*d)/n, z.y/n); }
  vec2 z0=z, P=vec2(1.,0.), Q=vec2(0.,1.);
  for(int i=0;i<26;i++){ float n=floor(z.x+.5); z.x-=n; Q+=n*P; float m=dot(z,z); if(m>=.99999) break; z=vec2(-z.x,z.y)/m; vec2 t=P; P=Q; Q=-t; }
  float px_h=2.*px/(1.-r2);
  float s=max(0.,(dot(z,z)-1.)/(2.*z.y)); float d=log(s+sqrt(s*s+1.)), d1=d;
  float A=F(P), B=F(Q); bool kA=seen(P), kB=seen(Q), open=fog==0||r<reveal; kA=kA||open; kB=kB||open;
  vec2 g=vec2(0.,1.);
#ifdef GL_OES_standard_derivatives
  g=vec2(dFdx(d),dFdy(d)); float gm=length(g); g=gm>1e-6?g/gm:vec2(0.);
#endif
  float dome=1.-exp(-d*1.9), face=dot(g,L2);              // how the glass curves up from the wire, and whether it faces the lamp
  vec3 col; float ly=log(z.y);
  if(!kA){ // unseen land: dark cloth with a little drifting dust
    float n=noise(gl_FragCoord.xy*px*9.+time*.05); col=mix(vec3(.035,.115,.115),vec3(.06,.19,.18),n); col+=vec3(.25,.6,.55)*.05*exp(-d*3.);
  } else if(A==0.){ float q=sin(ly*7.-time*1.3+noise(vec2(z.x*4.,ly*3.-time*.3))*3.); col=mix(vec3(.10,.50,.60),vec3(.62,.93,.92),.45+.35*q); }
  else { col=land(A);
    bool au=gold.z>.5&&is(gold.xy,P); if(au) col=mix(vec3(.86,.58,.14),vec3(1.,.86,.45),.5+.5*sin(ly*5.-time*2.));
    // engraving under the enamel: fine horocycles with a slow ripple
    float f=ly*7.+.24*sin(z.x*12.566)*exp(-ly*.8), fw=px_h*7.; float gu=sin(f*6.2832)*(1.-smoothstep(.16,.5,fw)); col*=1.+.085*gu;
    col*=.62+.50*dome;                                      // darker where the glass meets the wire
    col+=col*face*.55*exp(-d*2.6);                         // the lit and the shaded shoulder
    col+=vec3(1.,.95,.88)*pow(max(0.,face),6.)*exp(-pow((d-.16)/.075,2.))*.34; // a highlight running round each tile
    for(int i=0;i<6;i++){ if(pulse[i].w>0.&&is(pulse[i].xy,P)){ float a=pulse[i].z; col+=(col*.9+vec3(.28,.24,.18))*pulse[i].w*exp(-a*3.2)*(.55+.45*exp(-pow((d-a*2.2)/.35,2.)*1.)); } }
  }
  float sp=0.; vec2 q=z0;
  if(rootD>0.&&abs(form.x)>0.){ float r1=(-form.y+rootD)/(2.*form.x), rq=(-form.y-rootD)/(2.*form.x);
    sp=.5*(log((q.x-r1)*(q.x-r1)+q.y*q.y)-log((q.x-rq)*(q.x-rq)+q.y*q.y)); }
  bool shore=wet(A,B)&&kA&&kB; float dw=shore?d:9., dv=9.;
  { float sx=z.x<0.?-1.:1.; vec2 S=Q+sx*P; float Cc=F(S); bool any=(kA&&wet(A,Cc))||(kB&&wet(B,Cc));
    if(any){ if(open||seen(S)){ vec2 e=vec2(z.x-.5*sx,z.y-.8660254); float ch=dot(e,e)/(2.*z.y*.8660254); dw=min(dw,log(1.+ch+sqrt(ch*(ch+2.)))); } } }
  if(kA&&dw<8.) col+=vec3(.25,.85,.85)*.30*exp(-dw*4.2)*(A==0.?0.:1.);       // the water lights its banks
  // gold wire
  float ww=.030, kw=smoothstep(ww+px_h,ww-px_h*.3,d1)*min(1.,2.2*ww/px_h+.12); float gl1=.5+.5*face; vec3 wire=(kA||kB)?mix(vec3(.38,.22,.06),vec3(1.,.84,.46),gl1*gl1+.12):vec3(.14,.33,.30);
  float W=.165;
  if(dw<W+2.5*px_h){
    float k=smoothstep(W+px_h,W-px_h,dw), depth=clamp(dw/W,0.,1.);
    float n1=noise(vec2(sp*5.-time*1.1,dw*26.)), n2=noise(vec2(sp*11.-time*2.0+7.,dw*40.+n1*2.)); float ca=pow(1.-abs(n1+n2-1.),7.);
    vec3 wc=mix(vec3(.08,.62,.72),vec3(.01,.30,.45),1.-depth); wc=mix(wc,vec3(.80,.99,.96),ca*.85*smoothstep(.55,.1,px_h/.09));
    float fo=smoothstep(.72,1.,depth+.12*sin(sp*9.-time*1.5)*n1); wc=mix(wc,vec3(.93,1.,.98),fo*.9);
    wc+=vec3(.5,.9,.9)*.18; col=mix(col,wc,k);
    float rim=smoothstep(W+.045+px_h,W+.02,dw)*smoothstep(W-px_h,W+px_h*.5,dw); col=mix(col,mix(vec3(.42,.25,.07),vec3(1.,.86,.50),gl1),rim*.9*smoothstep(.9,.2,px_h/.05));
  } else col=mix(col,wire,kw);
  if(showLine>0.&&rootD>0.){ float gg=(form.x*dot(q,q)+form.y*q.x+form.z)/(q.y*rootD); float gd=abs(log(abs(gg)+sqrt(gg*gg+1.))); float da=smoothstep(.2,.3,abs(fract(sp*2.-time*.12)-.5));
    col=mix(col,vec3(1.,.93,.66),showLine*.85*da*(1.-smoothstep(.0,1.,gd/max(px_h*1.7,.013)))); }
  if(fog==1&&reveal>0.){ float b=exp(-pow((r-reveal)/.05,2.)); col+=vec3(1.,.82,.42)*b*.8; }
  // the whole piece is a shallow dome of glass
  float sh=1.-.42*pow(r,5.); col*=sh; vec2 hp=w-vec2(-.36,.50); col+=vec3(1.,.97,.9)*.13*exp(-dot(hp*vec2(1.,1.7),hp*vec2(1.,1.7))*5.5);
  col+=vec3(1.)*.08*smoothstep(.93,.99,r)*max(0.,dot(normalize(w+1e-4),L2));
  gl_FragColor=vec4(mix(col,bcol,smoothstep(1.-px,1.+px*.5,r)),1.);
}`;
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const PAL = { night: { ink: '#fff4df', dark: '#2a0d10', gold: '#ffd77a' } };
  function create(glCanvas, ink2d, opts = {}) {
    const gl = opts.gl || glCanvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: false });
    if (!gl) return null;
    gl.getExtension('OES_standard_derivatives');
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    let pr; const U = {}; const boot = () => { gl.getExtension('OES_standard_derivatives'); for (const k in U) delete U[k]; pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr); const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); };
    boot(); if (glCanvas) { glCanvas.addEventListener('webglcontextlost', e => e.preventDefault()); glCanvas.addEventListener('webglcontextrestored', boot); }
    const u = n => (n in U ? U[n] : (U[n] = gl.getUniformLocation(pr, n)));
    const V = { frame: null, cam: I.slice(), hop: 1, hopTurn: 'L', known: null, fog: false, reveal: 0, line: 0, target: null, W: 0, H: 0, dpr: 1, cx: 0, cy: 0, R: 1, pal: 'night', list: [], pulses: [], sparks: [], gold: null, pairs: false, kick: 0, hue: new Float32Array(18), want: null };
    // the two colours of the land, near zero to far from it; a new pair washes in
    V.dye = (six, now) => { V.want = six.flat(); if (now) V.hue.set(V.want); };
    V.setFrame = f => { V.frame = f; V.cam = I.slice(); V.hop = 1; V.scan(); };
    V.step = (f, c) => { V.frame = f; V.cam = mul(V.cam, STEP[c]); if (!(Math.hypot(...V.cam) < 1e4)) V.cam = I.slice(); if (c !== 'T') { V.hop = 0; V.hopTurn = c; } V.scan(); };
    V.layout = (W, H, dpr, cx, cy, R) => { Object.assign(V, { W, H, dpr, cx, cy, R }); };
    // regions near the walker, in local coordinates, with values
    V.scan = () => {
      const f = V.frame; if (!f) return; const out = [], F = (p, q) => f.a * BigInt(p * p) + f.h * BigInt(p * q) + f.b * BigInt(q * q);
      const push = (p, q) => out.push({ p, q, n: F(p, q), k: Core.key([BigInt(p) * f.u[0] + BigInt(q) * f.v[0], BigInt(p) * f.u[1] + BigInt(q) * f.v[1]]) });
      push(1, 0); push(0, 1);
      const rec = (P, Q, d) => { const M = [P[0] + Q[0], P[1] + Q[1]]; if (M[0] * M[0] + M[1] * M[1] > 900 || d > 16) return; push(M[0], M[1]); rec(P, M, d + 1); rec(M, Q, d + 1); };
      rec([1, 0], [0, 1], 0); rec([0, 1], [-1, 0], 0); V.list = out;
      const kn = []; if (V.known) for (const r of out) if (V.known.has(r.k)) kn.push(r); V.kn = kn.slice(0).sort((a, b) => a.p * a.p + a.q * a.q - b.p * b.p - b.q * b.q).slice(0, 64);
    };
    V.circle = (r, H = 1) => { // the horoball of a region, as a circle on screen
      const c = V.cam, p = c[0] * r.p + c[1] * r.q, q = c[2] * r.p + c[3] * r.q, n = p * p + q * q, r0 = (n * H - 1) / (n * H + 1);
      // boundary point: -(z-i)/(z+i) at z=p/q
      const zx = -(p * p - q * q) / n, zy = 2 * p * q / n, m = (1 + r0) / 2; return { x: V.cx + V.R * zx * m, y: V.cy - V.R * zy * m, r: V.R * (1 - r0) / 2 };
    };
    V.screen = zLocal => { const w = toDisc(act(V.cam, zLocal)); return [V.cx + V.R * w[0], V.cy - V.R * w[1]]; };
    V.pick = (x, y) => { let wx = (x - V.cx) / V.R, wy = -(y - V.cy) / V.R; const r = Math.hypot(wx, wy); if (r > 1.02) return null; if (r > .985) { wx *= .985 / r; wy *= .985 / r; } return act(inv(V.cam), toHalf([wx, wy])); };
    // which way to walk to come nearer to a tapped point (local coordinates); null when there
    V.toward = z => { let [x, y] = z; const t = x < 0; if (t) { const n = x * x + y * y; x = -x / n; y = y / n; }
      const far = Math.acosh(1 + (x * x + (y - 1) * (y - 1)) / (2 * y)); if (far < .3) return null; if (t) return 'T';
      return (x * x + y * y > 1) ? 'L' : 'R'; };
    V.tick = dt => { if (V.want) { let far = 0; for (let i = 0; i < 18; i++) { V.hue[i] += (V.want[i] - V.hue[i]) * Math.min(1, dt * 3); far = Math.max(far, Math.abs(V.want[i] - V.hue[i])); } if (far < .004) { V.hue.set(V.want); V.want = null; } } const k = V.speed || 7; V.cam = pow(V.cam, Math.exp(-dt * k)); if (V.hop < 1) V.hop = Math.min(1, V.hop + dt * (V.hopRate || 6)); for (const x of V.pulses) x.t += dt; V.pulses = V.pulses.filter(x => x.t < 1.6); for (const q of V.sparks) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 160 * dt; q.vx *= .985; } V.sparks = V.sparks.filter(q => q.t < q.l); };
    V.settled = () => V.hop >= 1 && Math.abs(V.cam[0] + V.cam[3]) < 2.0004 && Math.abs(V.cam[1]) + Math.abs(V.cam[2]) < .01;
    V.walkerAt = () => { // from the last midpoint, through the vertex, to this one
      const e = V.hop < .5 ? 2 * V.hop * V.hop : 1 - 2 * (1 - V.hop) * (1 - V.hop); let z;
      if (e < .5) { const a = Math.PI / 2 - (Math.PI / 6) * (e * 2); z = [Math.cos(a) - 1, Math.sin(a)]; } else { const a = Math.PI * 2 / 3 - (Math.PI / 6) * (e * 2 - 1); z = [Math.cos(a), Math.sin(a)]; }
      if (V.hopTurn === 'R') { const n = z[0] * z[0] + z[1] * z[1]; z = [z[0] / n, z[1] / n]; } return z;
    };
    V.find = k => V.list.find(r => r.k === k);
    // light a tile up, as when its note is struck
    V.strike = (k, power = 1) => { V.pulses = V.pulses.filter(x => x.k !== k); V.pulses.push({ k, t: 0, a: power }); if (V.pulses.length > 6) V.pulses.shift(); };
    V.burst = (n, x, y, speed = 1) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (30 + Math.random() * 150) * speed; V.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30 * speed, t: 0, l: .5 + Math.random() * .9 * Math.min(1.6, speed), s: 1 + Math.random() * 2 }); } if (V.sparks.length > 260) V.sparks.splice(0, V.sparks.length - 260); };
    V.busy = () => !!V.want || V.pulses.length > 0 || V.sparks.length > 0;
    V.draw = time => {
      const f = V.frame, D = Core.disc(f), ph = Math.round(V.H * V.dpr);
      gl.viewport(0, 0, Math.round(V.W * V.dpr), ph); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(pr);
      gl.uniform3f(u('disc'), V.cx * V.dpr, ph - V.cy * V.dpr, V.R * V.dpr); const ic = inv(V.cam); gl.uniform4f(u('cam'), ic[0], ic[1], ic[2], ic[3]);
      gl.uniform3f(u('form'), Number(f.a), Number(f.h), Number(f.b)); gl.uniform1f(u('rootD'), D > 0n ? Math.sqrt(Number(D)) : 0); gl.uniform1f(u('time'), time % 1000); gl.uniform1f(u('reveal'), V.reveal); gl.uniform1f(u('showLine'), V.line);
      gl.uniform3fv(u('hue[0]'), V.hue); gl.uniform1i(u('fog'), V.fog ? 1 : 0); gl.uniform1i(u('nk'), V.kn.length); if (V.kn.length) { const a = new Float32Array(128); V.kn.forEach((r, i) => { a[2 * i] = r.p; a[2 * i + 1] = r.q; }); gl.uniform2fv(u('known[0]'), a); }
      const pu = new Float32Array(24); V.pulses.forEach((x, i) => { const r = V.find(x.k); if (r) pu.set([r.p, r.q, x.t, x.a], i * 4); }); gl.uniform4fv(u('pulse[0]'), pu);
      const au = V.target && V.list.find(r => V.target(r.n) && (!V.fog || V.known.has(r.k) || V.reveal > .5)); gl.uniform3f(u('gold'), au ? au.p : 0, au ? au.q : 0, au ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3); V.ink(time);
    };
    V.ink = time => { // numbers, sparks and the walker, on the 2D canvas above
      const c = ink2d, P = PAL.night; c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); c.clearRect(0, 0, V.W, V.H); c.textAlign = 'center'; c.textBaseline = 'middle'; const font = s => `600 ${s}px Jost, Futura, "Century Gothic", sans-serif`;
      for (const r of V.list) {
        const o = V.circle(r); if (o.r < 7) continue; const isKnown = !V.fog || (V.known && V.known.has(r.k));
        if (!isKnown && V.dim === r.k && V.reveal === 0) { c.font = font(o.r * .8); c.fillStyle = 'rgba(255,215,122,.9)'; c.fillText('?', o.x, o.y); continue; }
        if (!isKnown && !(V.reveal > 0 && Math.hypot(o.x - V.cx, o.y - V.cy) < V.reveal * V.R)) continue;
        const s = String(r.n).replace('-', '−'), t = Number(r.n), lv = Math.min(1, Math.log2(Math.max(1, Math.abs(t))) / 10), hit = V.target && V.target(r.n), pl = V.pulses.find(x => x.k === r.k), pop = pl ? 1 + .22 * pl.a * Math.exp(-pl.t * 5) : 1;
        let size = Math.min(o.r * .84, o.r * 2.45 / Math.max(1.6, s.length * .58), V.R * .22); if (size < 7) continue; size *= pop;
        const darkText = hit || (t > 0 && lv > .4) || t === 0, y = V.pairs && o.r > 26 ? o.y - size * .16 : o.y + size * .05; c.font = font(size);
        c.fillStyle = darkText ? 'rgba(255,240,214,.5)' : 'rgba(6,8,26,.55)'; c.fillText(s, o.x, y + Math.max(1, size * .045)); c.fillStyle = darkText ? P.dark : P.ink; c.fillText(s, o.x, y);
        if (V.pairs && o.r > 26) { const [a, b] = r.k.split(','); c.font = `500 ${Math.max(10, Math.min(17, o.r * .2))}px Jost, Futura, sans-serif`; c.globalAlpha = .85; c.fillText(`(${a}, ${b})`.replace(/-/g, '−'), o.x, y + size * .72); c.globalAlpha = 1; }
      }
      for (const q of V.sparks) { const k = 1 - q.t / q.l; c.globalAlpha = k * k; c.fillStyle = q.s > 2 ? '#fff3cf' : '#ffcf6b'; c.beginPath(); c.arc(q.x, q.y, q.s * (.5 + k), 0, 7); c.fill(); } c.globalAlpha = 1;
      const [x, y] = V.screen(V.walkerAt()), R = Math.max(10, V.R * .056), bob = Math.sin(V.hop * Math.PI) * R * .8, p2 = V.screen([Math.sin(.3), Math.cos(.3)]), p1 = V.screen([0, 1]), an = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
      const halo = c.createRadialGradient(x, y - bob, R * .2, x, y - bob, R * 3.4); halo.addColorStop(0, 'rgba(255,226,150,.55)'); halo.addColorStop(1, 'rgba(255,214,120,0)'); c.fillStyle = halo; c.beginPath(); c.arc(x, y - bob, R * 3.4, 0, 7); c.fill();
      c.save(); c.translate(x, y); c.fillStyle = 'rgba(4,8,20,.4)'; c.beginPath(); c.ellipse(0, R * .7, R * 1.05, R * .5, 0, 0, 7); c.fill(); c.translate(0, -bob); c.rotate(an + Math.PI / 2);
      const body = c.createLinearGradient(-R, -R, R, R); body.addColorStop(0, '#fff3c9'); body.addColorStop(.45, '#ffcf5e'); body.addColorStop(1, '#c47a14');
      c.lineJoin = 'round'; c.lineWidth = R * .26; c.strokeStyle = '#3a1f08'; c.fillStyle = body; c.beginPath(); c.moveTo(0, -R * 1.8); c.quadraticCurveTo(R * .95, -R * .9, R * .95, 0); c.arc(0, 0, R * .95, 0, Math.PI); c.quadraticCurveTo(-R * .95, -R * .9, 0, -R * 1.8); c.closePath(); c.stroke(); c.fill();
      c.fillStyle = '#3a1f08'; c.beginPath(); c.arc(0, 0, R * .36, 0, 7); c.fill(); c.fillStyle = '#fffbe8'; c.beginPath(); c.arc(-R * .1, -R * .12, R * .13, 0, 7); c.fill(); c.restore();
    };
    return V;
  }
  return { create, PAL, pow, mul, inv, act, toDisc, toHalf };
})();
if (typeof module !== 'undefined') module.exports = MapView;
