// A small struck-string instrument, and the rule that turns land into notes.
"use strict";
const Sound = (() => {
  // Values ±n go to white keys mirrored about D, the one white note the keyboard is symmetric about.
  const SCALES = { dorian: [0, 2, 3, 5, 7, 9, 10], penta: [0, 2, 5, 7, 10] };
  const S = { tuning: 'dorian', voice: 'organ', harmony: 'flow', key: 'D', mode: 'min', ctx: null, on: true, tempo: 4, files: '' };
  const four = () => S.harmony === 'flow' || S.harmony === 'chorale', shift = () => Arrange.KEYS[S.mode][S.key][0], rate = () => (four() ? S.tempo * .7 : S.tempo); // river notes a second
  const span = D => { const m = Math.log2(Math.max(4, Number(D < 0n ? -D : D) / 4)); return Math.min(1, 2.25 / m); }; // octaves per doubling
  function pitch(n, D) { // semitones from D4 (real number for overtones)
    if (four()) return shift() + (Number(n) ? Voices.natural(Voices.position(n, D), Voices.MODE[S.mode]) : 0);
    const v = Number(n); if (!v) return 0; const s = v > 0 ? 1 : -1, l = Math.log2(Math.abs(v)), o = Math.min(2.8, l * span(D));
    if (S.tuning === 'overtone') { const fr = l - Math.floor(l); return s * 12 * (fr + Math.max(0, Math.round(o - fr))); }
    const sc = SCALES[S.tuning], k = sc.length, d = Math.round(o * k); return s * (12 * Math.floor(d / k) + sc[d % k]);
  }
  const bufs = new Map(); let out, wet;
  function init() {
    if (S.ctx) { ready(); if (S.ctx.state !== 'running') S.ctx.resume(); return true; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return false;
    const c = S.ctx = new AC(); out = c.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 3; const g = c.createGain(); g.gain.value = .8; out.connect(g); g.connect(c.destination);
    const n = Math.floor(c.sampleRate * 2.6), ir = c.createBuffer(2, n, c.sampleRate); // a small warm hall
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate, k = .12 + .55 * Math.min(1, t / 1.2); lp += (Math.random() * 2 - 1 - lp) * (1 - k); d[i] = lp * Math.exp(-t * 2.9) * Math.min(1, t / .012); } }
    const cv = c.createConvolver(); cv.buffer = ir; wet = c.createGain(); wet.gain.value = .34; wet.connect(cv); cv.connect(out); if (c.state !== 'running') c.resume(); let k = -33; const warm = () => { if (k > 33) return; buffer(k); k += 3; setTimeout(warm, 30); }; if (!MAN[S.voice]) setTimeout(warm, 300); ready(); return true;
  }
  // ---- recorded sound: pipes from Good Lungs, and an upright piano. Fetched when chosen, unpacked at the first touch.
  const got = {}, MAN = { organ: ['pipes5.wav', () => globalThis.PIPES], piano: ['piano.webm', () => globalThis.PIANO] }; let organ = null, grand = null, live = [];
  function fetchSound(v = S.voice) { const m = MAN[v]; if (!m || got[v]) return; got[v] = { state: 'loading' }; const g = got[v]; const no = () => { g.state = 'failed'; g.at = Date.now(); S.onWait && S.onWait(); };
    try { fetch(S.files + m[0]).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => { g.data = b; g.state = 'data'; if (S.ctx) ready(); }).catch(no); } catch (e) { no(); } }
  function pcmOf(b, total) { const d = new DataView(b); let i = 12; while (i + 8 <= b.byteLength) { const n = d.getUint32(i + 4, true); if (d.getUint32(i) === 0x64617461) { if (n < total * 2) break; return new Int16Array(b.slice(i + 8, i + 8 + total * 2)); } i += 8 + n + (n & 1); } throw Error('sound file'); } // by its chunks, since a host may add some
  function ready() { const v = S.voice, g = got[v]; if (!MAN[v]) return true; if (g && g.state === 'failed' && Date.now() - g.at > 15000) delete got[v]; if (!got[v]) { fetchSound(v); return false; } if (g.state !== 'data' || !S.ctx) return g.state === 'ready';
    if (v === 'organ') { try { const m = MAN.organ[1](); organ = new Pipes.Organ(S.ctx, pcmOf(g.data, m.total), m, { level: 1.8 }); organ.a4 = 440; organ.setTemper('werck3'); organ.wet.gain.value = .56; organ.tremG.gain.value = .004; organ.tremA.gain.value = .05; organ.wind([1, 1, 1], S.ctx.currentTime, .001); g.state = 'ready'; } catch (e) { g.state = 'failed'; g.at = Date.now(); } g.data = null; }
    else { g.state = 'decoding'; const done = b => { grand = b; g.state = 'ready'; S.onWait && S.onWait(); }, no = () => { g.state = 'failed'; g.at = Date.now(); S.onWait && S.onWait(); }; try { const q = S.ctx.decodeAudioData(g.data, done, no); q && q.catch && q.catch(() => { }); } catch (e) { no(); } g.data = null; }
    S.onWait && S.onWait(); return g.state === 'ready'; }
  const waiting = () => !!MAN[S.voice] && !!got[S.voice] && ['loading', 'data', 'decoding'].includes(got[S.voice].state), sampled = () => !!MAN[S.voice] && !!got[S.voice] && got[S.voice].state === 'ready';
  // the stops for each kind of lap: [lead, chord, full, bass], each stop with how much of it
const REG = [
    [{ pr8: 1, oc4: .6, oc2: .3 }, { ge8: .85, lg8: .35 }, { pr8: .8, oc4: .8, qu3: .9, oc2: 1 }, { sb16: .6 }],
    [{ pr8: .85, ge8: .4, oc4: .7, oc2: .45 }, { ge8: .85, rf4: .3 }, { ge8: 1, oc4: .7, oc2: .5 }, { sb16: .55 }],
    [{ lg8: 1.4, rf4: .8 }, { lg8: .95 }, { lg8: 1.3, rf4: .9 }, { sb16: .5 }],
    [{ pr8: 1, oc4: .85, qu3: .5, oc2: .7 }, { pr8: .45, ge8: .5, oc4: .35 }, { pr8: .85, oc4: .85, qu3: .9, oc2: 1, mix: .85 }, { sb16: .75, po16: .35 }]];
  // one sounding note, whatever the instrument; len in seconds
  function tone(semi, t, len, vel, role = 'chord', pan = 0) {
    const c = S.ctx; live = live.filter(x => x.end > c.currentTime); let cut;
    if (S.voice === 'organ') { const reg = REG[role.match(/\d/) ? +role.match(/\d/)[0] : 0], set = Object.entries(reg[role.startsWith('full') ? 2 : role.startsWith('lead') ? 0 : 1]), key = Math.round(semi), bend = 2 ** ((semi - key) / 12), swell = Math.max(.5, Math.min(1.2, .3 + 1.15 * vel)); if (role.endsWith('B')) set.push(...Object.entries(reg[3])); const vs = set.map(([id, much]) => { const v = organ.speak(id, 62 + key, t); if (bend !== 1) v.s.playbackRate.value *= bend; v.g *= much * swell; v.a.gain.value = v.g; organ.hush(v, t + len); return v; }); cut = now => { for (const v of vs) { v.a.gain.cancelScheduledValues(now); v.a.gain.setTargetAtTime(0, now, .03); v.s.stop(now + .3); } }; }
    else { const L = vel > .56 ? 1 : 0; let z = null; for (const q of globalThis.PIANO) if (q[1] === L && (!z || Math.abs(q[0] - 62 - semi) < Math.abs(z[0] - 62 - semi))) z = q; const r = 2 ** ((62 + semi - z[0]) / 12), s = c.createBufferSource(), g = c.createGain(), pre = Math.max(0, z[4] - .004); s.buffer = grand; s.playbackRate.value = r; g.gain.setValueAtTime((L ? .68 : 1.1) * (.35 + vel), t); g.gain.setTargetAtTime(0, t + len, semi > 26 ? .3 : .07); const stop = Math.min(t + len + .5, t + (z[3] - pre) / r); s.connect(g); let e = g; if (c.createStereoPanner) { e = c.createStereoPanner(); e.pan.value = pan; g.connect(e); } e.connect(out); e.connect(wet); s.start(t, z[2] + pre); s.stop(stop); cut = now => { g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(0, now, .05); s.stop(now + .3); }; }
    const h = { end: t + len + .3, cut }; live.push(h); return h;
  }
  function silence() { if (!S.ctx) return; const now = S.ctx.currentTime; for (const x of live) try { x.cut(now); } catch (e) { } live = []; }
  // One struck string: stretched partials, two decays, a soft hammer. Pure function, so it can be tested offline.
  function string(f0, sr, secs = 3.2, voice = 'piano') {
    if (voice === 'box') return tine(f0 * 2, sr, 2.4); const hc = voice === 'harpsichord';
    const n = Math.floor(sr * secs), d = new Float32Array(n), Bn = 0.00012 * Math.pow(f0 / 146.8, 1.4), P = Math.min(hc ? 26 : 16, Math.floor(sr * .42 / f0)), bright = hc ? .62 : Math.max(.9, 1.55 - f0 / 1600);
    for (let k = 1; k <= Math.max(1, P); k++) for (const det of [-.35, .4]) {
      const f = k * f0 * Math.sqrt(1 + Bn * k * k) * (1 + det * .0006); if (f > sr * .45) continue;
      const amp = Math.abs(Math.sin(Math.PI * k * (hc ? .17 : .127))) / Math.pow(k, bright) * Math.exp(-k * f0 / (hc ? 9000 : 5200)), w = 2 * Math.PI * f / sr, r1 = Math.exp(-(1.1 + f0 / 420 + k * .55) / sr * 1.6), r2 = Math.exp(-(.35 + f0 / 1500 + k * .16) / sr);
      const c2 = 2 * Math.cos(w); let y1 = Math.sin(-w + k), y2 = Math.sin(-2 * w + k), e1 = amp * .75, e2 = amp * .25;
      for (let i = 0; i < n; i++) { const y = c2 * y1 - y2; y2 = y1; y1 = y; d[i] += y * (e1 + e2); e1 *= r1; e2 *= r2; }
    }
    let lp = 0, sd = 9; const hn = Math.floor(sr * .03); for (let i = 0; i < hn; i++) { sd = (sd * 16807) % 2147483647; lp += (sd / 1073741823 - 1 - lp) * (hc ? .5 : .12); d[i] += lp * (hc ? .35 : .5) * (1 - i / hn) ** 2; }
    const at = Math.floor(sr * .0025), rl = Math.floor(sr * .25); for (let i = 0; i < at; i++) d[i] *= i / at; for (let i = 0; i < rl; i++) d[n - 1 - i] *= i / rl;
    let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] *= .5 / m; return d;
  }
  function tine(f0, sr, secs) { // a music box comb: a bar fixed at one end
    const n = Math.floor(sr * secs), d = new Float32Array(n); for (const [r, a, q] of [[1, 1, 1.9], [2, .16, 3], [6.27, .28, 9], [17.5, .07, 26]]) { const f = f0 * r; if (f > sr * .45) continue; const w = 2 * Math.PI * f / sr; for (let i = 0; i < n; i++) d[i] += a * Math.sin(w * i) * Math.exp(-i / sr * q); }
    const at = Math.floor(sr * .001), rl = Math.floor(sr * .2); for (let i = 0; i < at; i++) d[i] *= i / at; for (let i = 0; i < rl; i++) d[n - 1 - i] *= i / rl; let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] *= .42 / m; return d;
  }
  function setVoice(v) { silence(); S.voice = v; bufs.clear(); fetchSound(v); if (S.ctx) ready(); if (S.ctx && !MAN[v]) for (let k = -33; k <= 33; k += 3) setTimeout(() => buffer(k), 30 * (k + 34)); }
  function buffer(semi) { const base = Math.round(semi / 3) * 3; let b = bufs.get(base); if (!b) { const c = S.ctx, sr = Math.min(32000, c.sampleRate), d = string(293.665 * 2 ** (base / 12), sr, 3.2, S.voice); b = c.createBuffer(1, d.length, sr); b.getChannelData(0).set(d); bufs.set(base, b); } return [b, 2 ** ((semi - base) / 12)]; }
  function strike(semi, when = 0, vel = .7, hold = .9, pan = 0, role = 'chord') {
    if (!S.on || !init()) return null; if (sampled()) { tone(semi, Math.max(S.ctx.currentTime, when), hold, vel, role, pan); return true; } const c = S.ctx, t = Math.max(c.currentTime, when), [b, rate] = buffer(semi), s = c.createBufferSource(), g = c.createGain(), lp = c.createBiquadFilter();
    s.buffer = b; s.playbackRate.value = rate; lp.type = 'lowpass'; lp.frequency.value = S.voice === 'piano' ? 900 + 5200 * vel * vel : 9000; const v = vel * .62; g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + hold); g.gain.exponentialRampToValueAtTime(.0008, t + hold + .7);
    s.connect(lp); lp.connect(g); let e = g; if (c.createStereoPanner) { e = c.createStereoPanner(); e.pan.value = pan; g.connect(e); } e.connect(out); e.connect(wet); s.start(t); s.stop(t + hold + .75); live = live.filter(x => x.end > c.currentTime); live.push({ end: t + hold + .7, cut: now => { g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(0, now, .05); s.stop(now + .3); } }); return g;
  }
  const seen = (semi, hand, when, len) => { if (S.onNote && S.on && S.ctx) S.onNote(semi, hand, Math.max(S.ctx.currentTime, when), len); }; // for the keyboard on screen
  const note = (n, D, o = {}) => { const k = pitch(n, D), g = strike(k, o.when || 0, o.vel || .66, o.hold || .9, Number(n) > 0 ? .22 : -.22, 'lead'); seen(k, Number(n) > 0 ? 'hi' : 'lo', o.when || 0, o.hold || .9); return g; };
  function chime(up = true) { [0, 7, 12, 16].forEach((x, i) => strike(up ? x : -[0, 1, 6, 11][i], S.on && init() ? S.ctx.currentTime + i * .07 : 0, .5, 1.2)); }

  // ---- pieces: a river as a cycle of two-note chords, one hand moving at a time
  // piece = {hi:[..], lo:[..], ch:[..]}: values on each edge, and which hand is struck on entering it
  const piece = r => ({ hi: r.edges.map(e => e.a), lo: r.edges.map(e => e.b), ch: r.edges.map((e, i) => { const w = r.word[(i + r.word.length - 1) % r.word.length]; return w === 'L' ? 'lo' : 'hi'; }) });
  const sw = c => (c === 'hi' ? 'lo' : 'hi'), n1 = x => -x;
  const reversed = p => ({ hi: [...p.hi].reverse(), lo: [...p.lo].reverse(), ch: p.ch.map((_, j) => p.ch[(p.ch.length - j) % p.ch.length]) });
  const inverted = p => ({ hi: p.lo.map(n1), lo: p.hi.map(n1), ch: p.ch.map(sw) });
  const rotated = (p, k) => { const f = a => a.map((_, i) => a[(i + k) % a.length]); return { hi: f(p.hi), lo: f(p.lo), ch: f(p.ch) }; };
  const shiftTo = (p, q) => { const n = p.hi.length; if (n !== q.hi.length) return -1; for (let k = 0; k < n; k++) { let ok = true; for (let i = 0; i < n && ok; i++) { const j = (i + k) % n; ok = p.hi[j] === q.hi[i] && p.lo[j] === q.lo[i]; } if (ok) return k; } return -1; };
  let cur = null;
  function stop() { if (cur) { setTimeout(() => S.onWait && S.onWait(), 0); clearInterval(cur.id); silence(); const c = cur; cur = null; c.onStop && c.onStop(); } }
  function play(p, D, { onStep, onStop, laps = Infinity, plain = false, intro = false } = {}) {
    stop(); if (!init()) return false; if (four()) return playFour(p, D, { onStep, onStop, laps, plain, intro }); const n = p.hi.length, prog = plain || S.tuning === 'overtone' ? new Map() : progression(p, D), me = cur = { onStop, q: [] }; let i = 0, t = S.ctx.currentTime + .12;
    me.id = setInterval(() => {
      if (cur !== me) return; const now = S.ctx.currentTime; if (held(me)) { t = now + .12; return; }
      if (i >= n * laps) { if (now > t + .3) return stop(); } else if (t < now) t = now + .05;
      while (t < now + .18) {
        if (i >= n * laps) break;
        const j = i % n, dt = 1 / S.tempo, hand = p.ch[j], first = i === 0; let k = 1; while (k < 24 && p.ch[(j + k) % n] !== hand) k++; // hold until this hand moves again
        const turn = p.ch[(j + n - 1) % n] !== hand, vel = (hand === 'hi' ? .66 : .56) + (turn ? .1 : 0) + (j === 0 ? .08 : 0), prev = (j + n - 1) % n, again = !turn && j > 0 && pitch(p[hand][prev], D) === pitch(p[hand][j], D) ? .62 : 1; // a repeated note is an echo
        if (S.on) { note(p[hand][j], D, { when: t, vel: vel * again, hold: Math.min(3, k * dt) }); if (first || j === 0) note(p[sw(hand)][j], D, { when: t, vel: .5, hold: dt * 3 }); const c = prog.get(j); if (c) chord(c[0], t, Math.min(c[1], n) * dt, turn || j === 0 ? 1 : .9); else if (i === 0 && prog.size) { let b = j; while (!prog.has(b)) b = (b + n - 1) % n; const q = prog.get(b); chord(q[0], t, (q[1] - (j - b + n) % n) * dt); } if (plain && j === 0) strike(-24, t, .5, 2.2); }
        me.q.push([t, j, i]); t += dt; i++;
      }
      while (me.q.length && me.q[0][0] <= now) { const e = me.q.shift(); onStep && onStep(e[1], e[2]); }
    }, 25); return true;
  }
  const held = me => { if (!me.since) { me.since = Date.now(); S.onWait && S.onWait(); } return waiting() && Date.now() - me.since < 20000; }; // the recording is still on its way
  // four voices: the family's motif, then the river lap by lap, each lap a new variation
  function playFour(p, D, { onStep, onStop, laps, plain, intro }) {
    const n = p.hi.length, style = S.harmony, up = shift(), key = S.key, mode = S.mode, lapAt = v => { const a = Arrange.get(p, D, mode, style, v); if (!a.at) { a.at = Array.from({ length: a.n }, () => []); for (const x of a.notes) a.at[Math.floor(x.t / a.U)].push(x); a.steps = Array.from({ length: a.n }, () => []); a.h.slots.forEach((s, e) => a.steps[s >> 2].push([s / 4 * a.U, e])); } return a; };
    let a = lapAt(0), lap = 0, t = S.ctx.currentTime + .15, closed = false; const home = a.h.home, N = a.n, round = Arrange.lapsOf(N), e0 = (n - home) % n, me = cur = { onStop, q: [] }; let b = a.h.slots[e0] >> 2, left = laps === Infinity ? Infinity : laps * N, lead = intro && !plain && style === 'flow' ? Arrange.opening(D, mode) : null, j = 0, prep = null;
    const sing = (x, w, len) => { const L = Math.max(.07, len - (S.voice === 'organ' ? .012 : 0)); if (S.on) strike(x.p + up, w, x.vel + [0, 0, -.06, .06][lap % 4], L, x.staff === 'hi' ? .16 : -.16, (x.full ? 'full' : x.lead ? 'lead' : 'chord') + lap % 4 + (x.bass ? 'B' : '')); seen(x.p + up, x.lead ? x.staff : 'ch', w, L); };
    me.id = setInterval(() => {
      if (cur !== me) return; const now = S.ctx.currentTime; if (held(me)) { t = now + .15; return; }
      if (lead) { const slot = 4.4 / S.tempo / lead.U; lead.notes.forEach(x => { const w = t + x.t * slot, len = x.len * slot; if (S.on) strike(x.p + up, w, x.vel, len, 0, 'lead0' + (x.bass ? 'B' : '')); seen(x.p + up, x.staff, w, len); }); t += (lead.n * lead.U + 1.5) * slot; lead = null; }
      if (left <= 0) { if (!closed && t < now + .5) { closed = true; const beat = 4 / S.tempo; if (!plain) lapAt(0).h.ev[0].set.v.forEach((q, i) => sing({ p: q, vel: i === 3 ? .6 : .46, staff: i > 1 ? 'hi' : 'lo', lead: i === 3, bass: i === 0 }, t + i * .03, 2 * beat)); t += 2.2 * beat; } if (closed && now > t) return stop(); } else if (t < now) t = now + .05;
      while (t < now + (plain ? .18 : .7) && left > 0) {
        if (plain) { const q = j % n, hand = p.ch[q], dt = 2 / S.tempo; if (S.on) note(p[hand][q], D, { when: t, vel: .62, hold: 1.1 * dt }); me.q.push([t, q, j]); t += dt; j++; if (j >= n * laps) left = 0; continue; }
        const beat = 4 / S.tempo, c0 = Arrange.when(a, b * a.U), at = s => t + (Arrange.when(a, s) - c0) * beat; a.at[b].forEach(x => { const w = at(x.t); sing(x, w, at(x.t + x.len) - w); }); if (S.on && S.onChord) S.onChord(Arrange.chordName(a.h.ev[b].set, key, mode, true), t);
        if (!j || !b) me.q.push([t, -1, lap % round]); for (const [s, e] of a.steps[b]) { if (!j && e !== e0) continue; me.q.push([at(b * a.U + s), (home + e) % n, j++]); }
        t = at((b + 1) * a.U); b++; left--; if (b === N) { b = 0; lap++; a = lapAt(lap % round); } else if (b === 1 && N > 1) prep = Arrange.prepare(p, D, mode, style, (lap + 1) % round);
      }
      if (prep && t > now + .4) { const t0 = performance.now(); while (prep && performance.now() - t0 < 5) if (prep()) prep = null; }
      while (me.q.length && me.q[0][0] <= now) { const e = me.q.shift(); e[1] < 0 ? S.onLap && S.onLap(e[2]) : onStep && onStep(e[1], e[2]); }
    }, 25); return true;
  }
  function playMotif(D) { // the motif alone, once
    stop(); if (!init()) return; const o = Arrange.opening(D, S.mode), up = shift(), dt = 4.4 / S.tempo / o.U, go = () => { const t = S.ctx.currentTime + .08; o.notes.forEach(x => { strike(x.p + up, t + x.t * dt, x.vel, x.len * dt, 0, 'lead0' + (x.bass ? 'B' : '')); seen(x.p + up, x.staff, t + x.t * dt, x.len * dt); }); }; if (waiting()) setTimeout(go, 900); else go();
  }
  // walking by hand: the tile's chord, struck at once for a prime and broken for anything else
  let choir = null, choirOf = ''; const rewind = () => { choir = null; };
  function walk(n, D, gap = 1) {
    if (!S.on || !init()) return null; if (!choir || choirOf !== S.mode) { choir = Voices.walker(S.mode); choirOf = S.mode; } const x = choir.next(n, D); if (!x) return null; silence(); const t = S.ctx.currentTime + .01, hi = Number(n) > 0, up = shift(), order = hi ? [3, 2, 1, 0] : [0, 1, 2, 3], struck = !['unit', 'comp'].includes(Arrange.kindOf(BigInt(n))), dt = struck ? 0 : Math.min(.11, gap / 6), len = struck ? Math.min(.62, gap) : Math.min(1, gap * 1.2), done = new Set();
    order.forEach((i, k) => { const s = x.v[i]; if (done.has(s)) return; done.add(s); strike(s + up, t + k * dt, k ? .42 : .66, len - k * dt, hi ? .12 : -.12, (struck ? 'full0' : 'lead0') + (i === 0 ? 'B' : '')); seen(s + up, k ? 'ch' : hi ? 'hi' : 'lo', t + k * dt, len - k * dt); });
    const name = Arrange.chordName(x, S.key, S.mode, true); S.onChord && S.onChord(name, t); return name;
  }
  // a soft string pad under the chords
  function pad(semis, when, len, vel = 1) {
    if (!S.on || !init() || S.voice === 'organ') return; const c = S.ctx, t = Math.max(c.currentTime, when), g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 760; lp.Q.value = .3;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.05 * vel, t + Math.min(.35, len * .4)); g.gain.setValueAtTime(.05 * vel, t + len); g.gain.linearRampToValueAtTime(.0001, t + len + .7); lp.connect(g); g.connect(out); g.connect(wet);
    for (const s of semis) for (const d of [-4, 5]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 293.665 * 2 ** (s / 12); o.detune.value = d; o.connect(lp); o.start(t); o.stop(t + len + .75); }
  }
  // one chord: a bass note, four notes close round middle D, and the pad
  function chord(r, when = 0, len = .8, vel = 1, style = S.harmony) {
    if (!S.on || style === 'off' || S.tuning === 'overtone' || !init()) return; const v = Harmony.voicing(r), t = Math.max(S.ctx.currentTime, when), dt = 1 / S.tempo; S.onChord && S.onChord(Harmony.NAMES[r], t, len); for (const x of [v.bass, ...v.mid]) seen(x, 'ch', t, len);
    strike(v.bass, t, .46 * vel, Math.min(3, len), -.1, 'chordB'); pad([v.bass + 12 > 0 ? v.bass : v.bass + 12, ...v.mid], t, len, vel);
    if (style === 'broken') { const m = v.mid, order = [0, 2, 1, m.length - 1]; for (let k = 0; (k + .5) * dt < len; k++) strike(m[order[k % 4]], t + (k + .5) * dt, .27 * vel, dt * 2, .05); }
    else { v.mid.forEach((s, i) => strike(s, t + i * .018, .3 * vel, Math.min(3, len), .05)); if (len > 3.5 * dt) v.mid.slice(1).forEach((s, i) => strike(s, t + 2 * dt * Math.max(1, Math.round(len / dt / 4)) + i * .012, .2 * vel, Math.min(2, len / 2), .05)); }
  }
  // the chord progression of a piece, with neighbours that agree joined up: edge -> [chord, length]
  function progression(p, D) {
    const h = Harmony.chords(p, v => pitch(v, D)), n = p.hi.length, at = new Map(); let i0 = h.findIndex((q, i) => q.chord !== h[(i + h.length - 1) % h.length].chord); if (i0 < 0) { at.set(0, [h[0].chord, n]); return at; }
    for (let i = 0; i < h.length;) { const q = h[(i0 + i) % h.length]; let len = 0, k = i; while (k < h.length && h[(i0 + k) % h.length].chord === q.chord) { len += h[(i0 + k) % h.length].len; k++; } at.set(q.at, [q.chord, len]); i = k; } return at;
  }
  const degree = (n, D) => (four() ? Voices.position(n, D) * 12 / 7 * 1.12 : pitch(n, D));
  return Object.assign(S, { playMotif, four, rate, walk, rewind, fetchSound, waiting, sampled, silence, tone, shift, pad, chord, progression, setVoice, init, pitch, degree, string, strike, note, chime, piece, reversed, inverted, rotated, shiftTo, play, stop, playing: () => !!cur, span });
})();
if (typeof module !== 'undefined') module.exports = Sound;
