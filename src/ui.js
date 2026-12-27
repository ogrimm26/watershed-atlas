// The game itself: programme, guides, levels, endless commissions, atlas.
"use strict";
{
  const $ = id => document.getElementById(id), C = Core, F = (a, h, b) => C.frame(a, h, b), S = Sound;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { } };
  const num = n => String(n).replace('-', '−');
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const para = (list, cls = '') => list.map(t => `<p${cls && ` class="${cls}"`}>${tint(t)}</p>`).join('');
  const make = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };

  function formText(a, h, b) { // 3x² − 13xy − 5y²
    const t = (n, v, first) => { n = BigInt(n); if (!n) return ''; const m = C.abs(n); return (first ? (n < 0n ? '−' : '') : n < 0n ? ' − ' : ' + ') + (m === 1n ? '' : m) + v; };
    let s = t(a, 'x²', true); s += t(h, 'xy', !s); return s + t(b, 'y²', !s);
  }

  // ---- two soft colours at a time. six: the land from near zero to far from it, positive then negative.
  const LOOKS = [
    { P: 'Coral', N: 'Indigo', six: [[.81, .40, .30], [.90, .54, .39], [.96, .76, .54], [.29, .29, .62], [.20, .20, .46], [.10, .10, .28]], ui: ['#ff8f73', '#a3b0ff'] },
    { P: 'Amber', N: 'Plum', six: [[.78, .45, .08], [.91, .63, .19], [.97, .80, .44], [.50, .21, .53], [.35, .12, .40], [.19, .06, .24]], ui: ['#ffb63d', '#dd9af2'] },
    { P: 'Violet', N: 'Copper', six: [[.51, .29, .77], [.66, .47, .87], [.81, .69, .95], [.64, .32, .14], [.45, .21, .09], [.25, .11, .04]], ui: ['#c9a3ff', '#f09a62'] },
    { P: 'Gold', N: 'Cobalt', six: [[.69, .52, .10], [.87, .71, .21], [.96, .86, .48], [.13, .34, .70], [.08, .22, .51], [.04, .11, .30]], ui: ['#f2cb4a', '#7fb0ff'] },
    { P: 'Rose', N: 'Moss', six: [[.79, .25, .46], [.89, .44, .58], [.95, .69, .74], [.25, .43, .16], [.16, .30, .10], [.08, .16, .05]], ui: ['#ff86ad', '#a6d174'] },
    { P: 'Apricot', N: 'Wine', six: [[.83, .43, .21], [.92, .59, .35], [.97, .77, .54], [.52, .11, .27], [.36, .07, .19], [.19, .03, .11]], ui: ['#ffa869', '#f28aac'] }];
  for (const l of LOOKS) { l.keys = [l.six[0], l.six[3]].map(q => q.map(x => Math.round(x * 235 + 20))); l.tint = l.keys.map(q => `rgb(${q.map(x => Math.round(x * .25 + 191))})`); }
  let look = LOOKS[0], turns = 0, dyed = 0; const NAMES = { P: () => look.P, p: () => look.P.toLowerCase(), N: () => look.N, n: () => look.N.toLowerCase() }, tint = t => String(t).replace(/\{([PpNn])\}/g, (_, k) => NAMES[k]());
  function turn(every, now) { // the next pair of colours, once in so many calls and never in the middle of a puzzle
    if (++turns < every) return; turns = 0; dyed = Date.now(); save.look = ((+save.look || 0) + 1 + LOOKS.length) % LOOKS.length; look = LOOKS[save.look]; store(); if (map) map.dye(look.six, now || calm); document.documentElement.style.setProperty('--pos', look.ui[0]); document.documentElement.style.setProperty('--neg', look.ui[1]);
    for (const e of document.querySelectorAll('[data-hue]')) e.textContent = NAMES[e.dataset.hue](); dirty = 2;
  }

  const squareD = D => { const s = C.isqrt(D); return s * s === D; };
  // ---- saved progress
  let save = { done: {}, best: 0, mute: false, tuning: 'dorian', voice: 'piano', harmony: 'chords', style: 'chorale', sound: 'organ', key: 'auto,min', briefed: false, look: -1 };
  try { Object.assign(save, JSON.parse(localStorage.getItem('watershed-1') || '{}')); } catch (e) { }
  const PACE = { chorale: 6.4, flow: 4, chords: 4, broken: 4, off: 4 }; // notes a second; struck chords like it about half way up the slider
  if (save.edition !== 8) { save.edition = 8; save.style = 'chorale'; delete save.pace; save.paces = {}; } const ownAgain = () => { save.key = 'auto,' + (/maj/.test(save.key) ? 'maj' : 'min'); }; ownAgain(); // a key chosen by hand lasts until the number changes if (!save.paces || typeof save.paces !== 'object') save.paces = {};
  const store = () => { try { localStorage.setItem('watershed-1', JSON.stringify(save)); } catch (e) { } };
  const settings = D => { S.tuning = save.tuning; S.harmony = save.style; S.tempo = +save.paces[save.style] || PACE[save.style] || 4;[S.key, S.mode] = save.key.split(','); if (S.key === 'auto') S.key = D ? Arrange.ownKey(D, S.mode) : 'D'; if (!(Arrange.KEYS[S.mode] || {})[S.key]) { S.key = 'D'; S.mode = 'min'; } };
  settings(); S.voice = save.sound; S.on = !save.mute; let hush = false; // challenges and commissions are silent
  if (S.on) S.fetchSound(); S.onWait = () => { const w = S.on && S.playing() && S.waiting(); $('wait').hidden = !w; $('wait').textContent = S.voice === 'organ' ? 'Fetching the organ pipes…' : 'Fetching the piano…'; };

  // ---- the stage: one map, moved between the three screens
  const stage = $('stage'); let map = null, mapError = '', maxDpr = 2, slow = 0, dirty = 2, last = 0, screen = 'home';
  try { map = MapView.create($('gl'), $('ink').getContext('2d'), window.__mapOpts || {}); } catch (e) { mapError = String(e.message || e); }
  function resize() {
    const h = stage.parentElement; if (!map || !h || !h.classList.contains('host')) return; const w = h.clientWidth, t = h.clientHeight; if (!w || !t) return;
    const dpr = Math.min(maxDpr, devicePixelRatio || 1), W = Math.round(w * dpr), H = Math.round(t * dpr); for (const c of [$('gl'), $('ink')]) if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const m = Math.min(w, t); map.layout(w, t, dpr, w / 2, t / 2, m / 2 - Math.max(8, Math.min(18, m * .045))); dirty = 2;
  }
  function host(id) { $(id).appendChild(stage); resize(); }
  addEventListener('resize', () => { resize(); redrawScores(); });
  try { const ro = new ResizeObserver(resize); for (const h of ['hostHome', 'hostComm', 'hostPlay', 'hostAtlas']) ro.observe($(h)); } catch (e) { }
  $('gl').addEventListener('webglcontextrestored', () => { dirty = 2; });

  // ---- walking
  let land = null, lands = [], lv = null, solved = false, running = 0, queue = [], extra = {}, seenHint = 0, locked = false, chordNow = [-1, 9];
  const addKnown = l => { const f = l.f, up = [f.u[0] + f.v[0], f.u[1] + f.v[1]]; for (const v of l.dim && l.known.size ? [f.u, f.v] : [f.u, f.v, [f.u[0] - f.v[0], f.u[1] - f.v[1]]]) l.known.add(C.key(v)); if (!l.dim) l.known.add(C.key(up)); else if (map) map.dim = C.key(up); const seen = l.dim ? [f.a, f.b] : [f.a, f.b, C.ahead(f)]; for (const n of seen) l.met.add(String(n)); l.here = seen.map(String); if (C.onRiver(f)) { const e = C.positiveLeft(f), k = `${e.a},${e.h},${e.b}`, w = C.key(e.u) + ';' + C.key(e.v), was = l.river.get(k); if (was === undefined) l.river.set(k, w); else if (was !== w) l.repeat = true; else l.repeat = false; } else l.repeat = false; };

  const makeLand = d => {
    const f0 = F(...d.f), l = { f0, f: C.walk(f0, d.at || ''), name: d.name, steps: 0, known: new Set(), river: new Map(), met: new Set(), here: [], repeat: false, D: C.disc(f0), spec: d, dim: !!(lv && lv.dim && screen === 'play') };
    l.start = l.f; if (map) map.dim = null; addKnown(l); return l;
  };
  const open_ = () => screen !== 'play' || (lv && lv.kind === 'guide'); // these maps have no unexplored parts
  function show(l) { land = l; S.rewind(); revealing = 0; if (!map) return; map.known = l.known; map.setFrame(l.f); map.fog = !open_(); map.reveal = 0; map.line = 0; dirty = 2; }
  // the tile just met is struck, and the numbers around the walker choose the chord beneath it
  function sound(c, g) {
    const n = c === 'L' ? g.b : g.a; if (!n) return S.strike(-24 + (S.four() ? S.shift() : 0), 0, .6, 1.2, 0, 'chordB'); if (S.four()) return S.walk(n, land.D, running ? 1 / pace() : 1); S.note(n, land.D, { vel: .64 });
    const near = [n, c === 'L' ? g.a : g.b, land.dim ? C.behind(g) : C.ahead(g)].filter(Boolean).map(v => S.pitch(v, land.D)); if (S.tuning === 'overtone') return;
    const r = Harmony.around(near, n > 0n ? 'hi' : 'lo'); chordNow[1]++; if (running && r === chordNow[0] && chordNow[1] < 5) return; chordNow = [r, 0]; S.chord(r, 0, running ? 3 / pace() : 1, .62, S.harmony === 'off' ? 'off' : 'chords');
  }
  function step(c, quiet) {
    if (!land || (screen === 'play' && !solved && lv && lv.budget && c !== 'T' && land.steps >= lv.budget)) return;
    const g = c === 'L' ? C.L(land.f) : c === 'R' ? C.R(land.f) : C.T(land.f); land.f = g;
    if (c !== 'T') { land.steps++; land.run = land.run && land.run[0] === c ? [c, land.run[1] + 1] : [c, 1]; if (!quiet && S.on) sound(c, g); }
    addKnown(land);
    if (map) { map.known = land.known; if (calm) map.setFrame(g); else map.step(g, c); if (c !== 'T') { map.strike(C.key(c === 'L' ? g.v : g.u), menu() ? .5 : 1); if (!quiet && !calm) { const [x, y] = map.screen(map.walkerAt()); map.burst(4, x, y, .5); } } }
    dirty = 2; if (screen === 'play') moved(c);
    if (screen === 'play' && !S.playing()) $('ink').setAttribute('aria-label', `Left ${land.f.a}, right ${land.f.b}${land.dim ? '' : ', ahead ' + C.ahead(land.f)}, behind ${C.behind(land.f)}`);
  }
  function go(c) { if (locked) return; if (running) halt(); queue = []; S.stop(); step(c); if (c !== 'T') buzz(8); }
  function halt() { if (running) clearTimeout(running); running = 0; $('follow').setAttribute('aria-pressed', 'false'); $('follow').setAttribute('aria-label', 'Follow the river'); if (map) { map.speed = 7; map.hopRate = 6; } }
  const menu = () => screen === 'home' || screen === 'comm';
  const pace = () => (hush ? 3 : S.four() ? Math.max(1, Math.min(S.tempo * .75, 3.4)) : Math.min(S.tempo, 3.4)); // slow enough to read the numbers
  function follow() {
    if (locked) return; if (running) return halt(); queue = []; S.stop(); S.init(); const f = land.f, lakeside = f.a === 0n || f.b === 0n;
    if (!C.onRiver(f) && !lakeside) { const t = C.T(f); say(C.onRiver(t) ? '' : [C.L(f), C.R(f), C.L(t), C.R(t)].some(C.onRiver) ? 'You’re one step from the river. Step onto it first.' : land.D < 0n ? 'This land has no river. All its numbers have the same sign.' : 'You aren’t on the river. Walk towards zero until the two colours meet.'); return; }
    say(''); $('follow').setAttribute('aria-pressed', 'true'); $('follow').setAttribute('aria-label', 'Stop'); if (map) { map.speed = 5; map.hopRate = pace() * 1.15; }
    const tick = () => {
      const t = C.riverTurn(land.f); if (!t) { halt(); if (lv && lv.kind === 'fraction') say('You’re at the far lake. The last step, into it, is yours.'); return; }
      if (land.f.a === 0n || land.f.b === 0n) { const o = land.f.a || land.f.b, s = C.ahead(land.f); if (C.sgn(s) === C.sgn(o) && C.abs(s) >= C.abs(o)) { halt(); say('This way the shore leads away from the river’s mouth. Turn round.'); return; } }
      step(t); if (running) running = setTimeout(tick, 1000 / pace());
    }; running = setTimeout(tick, 30);
  }
  // tap or drag on the map
  let down = null;
  stage.addEventListener('pointercancel', () => { down = null; });
  stage.addEventListener('pointerdown', e => { if (!e.isPrimary || e.button) return; down = [e.clientX, e.clientY]; });
  stage.addEventListener('pointerup', e => {
    if (!down || !map || menu()) return; if (locked) { down = null; return; } const d = [e.clientX - down[0], e.clientY - down[1]]; down = null; S.init();
    if (Math.hypot(...d) > 36) return go(Math.abs(d[1]) > Math.abs(d[0]) ? (d[1] > 0 ? 'T' : 'L') : d[0] < 0 ? 'L' : 'R');
    const r = stage.getBoundingClientRect(); let z = map.pick(e.clientX - r.left, e.clientY - r.top); if (!z) return; if (running) halt(); S.stop();
    queue = []; for (let i = 0; i < 9; i++) { const t = map.toward(z); if (!t) break; queue.push(t); const M = { L: [1, -1, 0, 1], R: [1, 0, -1, 1], T: [0, 1, -1, 0] }[t]; z = MapView.act(M, z); if (t !== 'T' && queue.filter(x => x !== 'T').length > 6) break; }
    if (queue.length) { buzz(8); const next = () => { const c = queue.shift(); if (!c) return; const mine = queue; step(c); if (mine.length) setTimeout(() => { if (queue === mine) next(); }, 170); }; next(); }
  });
  addEventListener('keydown', e => {
    if (e.altKey || e.metaKey || e.ctrlKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || menu() || (screen === 'play' && !land)) return;
    const k = { ArrowLeft: 'L', ArrowRight: 'R', ArrowDown: 'T' }[e.key]; if (k) { e.preventDefault(); if (screen === 'atlas') stopAtlas(); go(k); } else if (e.key === 'ArrowUp' && screen === 'play') { e.preventDefault(); follow(); }
  });


  // ---- the piano on screen
  const LO = -33, HI = 33, WHITE = [1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0]; // semitones up from D
  const isWhite = s => !!WHITE[((s % 12) + 12) % 12]; let struck = [], names = [], piano = null, labels = null;
  S.onNote = (semi, hand, t, len) => { struck.push([Math.round(semi), hand, t, len]); if (struck.length > 240) struck.splice(0, 80); };
  S.onChord = (r, t) => { names.push([r, t]); if (names.length > 60) names.splice(0, 20); };
  function drawKeys() {
    const cv = piano; if (!cv || cv.hidden) return; const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (!w || !h) return; if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const c = cv.getContext('2d'); if (!c) return; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    let n = 0; for (let s = LO; s <= HI; s++) n += isWhite(s); const top = labels ? 30 : 0, k = w / n, kh = h - top, now = S.ctx ? S.ctx.currentTime : 0, lit = new Map(), COL = { hi: look.keys[0], lo: look.keys[1], ch: [255, 200, 90] };
    struck = struck.filter(e => e[2] + e[3] > now); for (const [s, hand, t, len] of struck) if (t <= now) { const a = Math.max(.42, 1 - (now - t) * 1.4), was = lit.get(s); if (!was || was[0] === 'ch' || hand !== 'ch') lit.set(s, [hand, hand === 'ch' ? a * .75 : a]); }
    const paint = (s, x, y, ww, hh, base) => { c.fillStyle = base; c.beginPath(); c.rect(x, y, ww, hh); c.fill(); const l = lit.get(s); if (l) { const q = COL[l[0]]; c.fillStyle = `rgba(${q},${l[1]})`; c.fill(); } };
    const at = new Map(); let i = 0; for (let s = LO; s <= HI; s++) if (isWhite(s)) { at.set(s, i * k + k / 2); const tint = labels ? (s > 0 ? look.tint[0] : s < 0 ? look.tint[1] : '#ffe29a') : '#f3ead6'; paint(s, i * k + .5, top, k - 1, kh, tint); if (s === 0) { c.fillStyle = '#2a1505'; c.beginPath(); c.arc(i * k + k / 2, h - 7, Math.min(2.6, k * .28), 0, 7); c.fill(); } i++; }
    i = 0; for (let s = LO; s <= HI; s++) if (isWhite(s)) i++; else { at.set(s, i * k); paint(s, i * k - k * .32, top, k * .64, kh * .6, '#12201f'); }
    if (labels) { c.font = '600 12px Jost, Futura, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; const end = [-9, -9]; for (const [s, v] of labels) { const x = at.get(s), t = num(v), ww = c.measureText(t).width / 2 + 2, row = x - ww > end[0] ? 0 : x - ww > end[1] ? 1 : -1; if (row < 0) continue; end[row] = x + ww; c.fillStyle = look.ui[v > 0 ? 0 : 1]; c.fillText(t, Math.min(w - ww, Math.max(ww, x)), 22 - row * 14); } }
  }
  function setPiano(id, lab) { struck = []; names = []; piano = id ? $(id) : null; labels = lab || null; for (const k of ['keysPlay', 'keysAtlas']) if ($(k) !== piano) $(k).hidden = k === 'keysPlay'; if (piano) { piano.hidden = false; piano.classList.toggle('tall', !!lab); drawKeys(); } $('chord').textContent = ''; }
  const keyLabels = (r, D) => { const seen = new Map(); for (const e of r.edges) for (const v of [e.a, e.b]) { const s = S.pitch(v, D), n = Number(v), was = seen.get(s); if (was === undefined || Math.abs(n) < Math.abs(was)) seen.set(s, n); } return [...seen].sort((a, b) => a[0] - b[0]); };

  // ---- frame loop
  let homeT = 0, revealing = 0, drawn = 0, twinkle = 0;
  function frame(t) {
    requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (document.hidden) return;
    if (piano && !piano.hidden && struck.length) drawKeys();
    if (names.length && S.ctx) { let hit = ''; while (names.length && names[0][1] <= S.ctx.currentTime) hit = names.shift()[0]; if (hit && S.playing()) { $('chord').textContent = piano && screen === 'play' ? hit : ''; } }
    if (!map || !map.frame || !map.W || stage.getBoundingClientRect().bottom < 0) return;
    slow = dt > .034 ? slow + 1 : 0; if (slow > 25 && maxDpr > 1.25) { maxDpr = 1.25; slow = 0; resize(); }
    if (menu() && !calm) { homeT += dt; if (homeT > .62) { homeT = 0; step(C.riverTurn(land.f) || 'T', true); } }
    if (screen === 'play' && lv && lv.kind === 'guide' && !solved && hits && !calm) { twinkle += dt; if (twinkle > 1.5) { twinkle = 0; for (const k of hits) map.strike(k, .8); } }
    if (!map.settled() || map.busy()) dirty = 2; map.tick(dt);
    if (revealing) { map.reveal = Math.min(1.3, map.reveal + dt * (calm ? 9 : .9)); map.line = Math.max(0, Math.min(1, map.reveal * 2 - 1.4)); dirty = 2; if (map.reveal >= 1.3) revealing = 0; }
    const water = land && land.D >= 0n && !calm; if (dirty > 0 || (water && t - drawn > 40)) { map.draw(t / 1000); drawn = t; dirty--; }
  }

  // ---- strips: a river drawn as two hands either side of the water
  const scores = new Map();
  function drawScore(cv, p, D, o = {}) {
    scores.set(cv, [p, D, o]); const w = cv.clientWidth || o.w || 320, h = cv.clientHeight || 78, dpr = Math.min(2, devicePixelRatio || 1, 8192 / w), CW = Math.round(w * dpr), CH = Math.round(h * dpr); if (cv.width !== CW || cv.height !== CH) { cv.width = CW; cv.height = CH; }
    const c = cv.getContext('2d'); if (!c) return; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    const n = p.hi.length, laps = o.laps || 1, N = n * laps, dx = (w - 4) / N, head = o.chords ? 20 : 0, mid = head + (h - head) / 2, u = ((h - head) / 2 - (o.mini ? 3 : 8)) / 34, th = o.mini ? 2.4 : 5.2;
    if (o.chords) { c.font = '600 13px Jost, Futura, sans-serif'; c.textBaseline = 'middle'; const list = [...o.chords].sort((a, b) => a[0] - b[0]); let end = -9; for (const [i, [r, len]] of list) { const on = o.at !== undefined && (o.at - i + n) % n < len; c.fillStyle = on ? 'rgba(255,207,107,.3)' : 'rgba(255,207,107,.08)'; const x = 2 + i * dx; c.fillRect(x, 0, Math.min(len, n - i) * dx - 1.5, h); if (i + len > n) c.fillRect(2, 0, (i + len - n) * dx - 1.5, h); if (x > end) { c.fillStyle = on ? '#fff3cf' : '#ffcf6b'; c.fillText(r, x + 3, 11); end = x + 3 + c.measureText(r).width; } } }
    if (o.at !== undefined) { c.fillStyle = 'rgba(255,255,255,.26)'; c.fillRect(2 + o.at * dx, head, Math.max(3, dx), h - head); }
    c.fillStyle = '#2fa9b5'; c.fillRect(0, mid - th / 3, w, th * .66); if (laps > 1) { c.fillStyle = '#4a8a82'; for (let k = 1; k < laps; k++) c.fillRect(2 + k * n * dx - .5, 4, 1, h - 8); }
    for (const [arr, col] of [[p.hi, look.ui[0]], [p.lo, look.ui[1]]]) { c.fillStyle = col; const hand = arr === p.hi ? 'hi' : 'lo'; let i0 = 0; for (let i = 1; i <= N; i++) if (i === N || p.ch[i % n] === hand) { const y = mid - S.degree(arr[i0 % n], D) * u + (hand === 'hi' ? -1 : 1) * th * .95; c.fillRect(2 + i0 * dx + .5, y - th / 2, Math.max(1.5, (i - i0) * dx - (o.mini ? .5 : 1.2)), th); i0 = i; } }
  }
  function redrawScores() { for (const [cv, a] of scores) { if (!cv.isConnected) scores.delete(cv); else drawScore(cv, ...a); } drawKeys(); }

  // ---- programme
  const goHash = h => { const was = location.hash.slice(1); if (was !== h) { try { history[known(was) ? 'pushState' : 'replaceState'](null, '', '#' + h); } catch (e) { } } };

  function screenTo(s) { halt(); queue = []; S.stop(); settings(); locked = false; hits = null; setPiano(null); screen = s; quiet(s !== 'atlas'); if (map) map.pairs = false; scores.clear(); for (const x of ['home', 'comm', 'play', 'atlas']) $(x).hidden = x !== s; scrollTo(0, 0); }
  const stripOf = l => { const d = l.D ? C.classes(l.D)[0].form : null, f = d ? F(d.a, d.h, d.b) : l.lands ? F(...l.lands[l.lands.length - 1].f) : null; if (!f) return null; const D = C.disc(f); return D > 0n && !squareD(D) ? [S.piece(C.river(f)), D] : null; };
  const did = l => l.id in save.done, puzzle = l => l.part !== MUSIC;
  function rows(box, parts) { let k = 0; // the levels of these parts, each with a strip of its river
    box.innerHTML = parts.map(p => `<h2>${esc(PARTS[p])}</h2><div class="rows">${LEVELS.map((l, i) => (l.part !== p ? '' : `<button data-i="${i}" class="${did(l) ? 'done' : ''}"><i aria-hidden="true">${l.kind !== 'guide' && ++k && !did(l) ? k : did(l) ? '✓' : '★'}</i><span>${esc(l.title)}${did(l) ? '<span class="sr">, done</span>' : ''}</span><canvas aria-hidden="true"></canvas></button>`)).join('')}</div>`).join('');
    for (const b of box.querySelectorAll('button')) { const s = stripOf(LEVELS[+b.dataset.i]); if (s) drawScore(b.querySelector('canvas'), s[0], s[1], { mini: true, w: 92 }); }
    box.onclick = e => { const b = e.target.closest('button'); if (b) { S.init(); level(+b.dataset.i); } };
  }
  function drift(id, f, w) { host(id); show(makeLand({ f, at: w })); if (map) { map.target = null; map.speed = 2.2; map.hopRate = 1.7; } } // a river going by, behind a menu
  function home() {
    screenTo('home'); lv = null; goHash('challenges'); rows($('list'), [0, 1, 3]); const all = LEVELS.filter(puzzle), n = all.filter(did).length; $('begin').textContent = n === 0 ? 'Begin' : n < all.length ? 'Continue' : 'Play again'; drift('hostHome', [1, 0, -61], 'LL');
  }
  function comm() { screenTo('comm'); lv = null; goHash('commissions'); $('bestText').textContent = save.best ? `Best run: ${save.best}.` : ''; drift('hostComm', [2, -19, -5], ''); }
  $('begin').onclick = () => { S.init(); const i = LEVELS.findIndex(l => puzzle(l) && !did(l)); level(i < 0 ? 0 : i); };
  $('toEndless').onclick = () => { S.init(); streak = 0; commission(); };
  const GO = { atlas: () => atlas(), challenges: home, commissions: comm }; for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => { S.init(); if (!b.hasAttribute('aria-current')) GO[b.dataset.go](); };
  $('quit').onclick = () => (endless ? comm() : lv && !puzzle(lv) ? atlas() : home());
  for (const b of document.querySelectorAll('.snd')) b.onclick = () => { save.mute = !save.mute; S.on = !save.mute && !hush; if (save.mute) { S.stop(); S.silence(); } else S.init(); mute(); store(); };
  const quiet = on => { hush = on; S.on = !save.mute && !hush; document.body.classList.toggle('hush', hush); };
  const mute = () => { document.body.classList.toggle('mute', save.mute); for (const b of document.querySelectorAll('.snd')) b.setAttribute('aria-label', save.mute ? 'Turn sound on' : 'Turn sound off'); }; mute();
  let helpFrom = null; const help = on => { $('help').hidden = !on; $('app').inert = on; if (on) { helpFrom = document.activeElement; $('help').scrollTop = 0; $('helpClose').focus({ preventScroll: true }); } else if (helpFrom) helpFrom.focus({ preventScroll: true }); };
  $('helpBtn').onclick = () => help(true); for (const b of document.querySelectorAll('.helpgo')) b.onclick = () => help(true); $('helpClose').onclick = () => help(false); $('help').onclick = e => { if (e.target === $('help')) help(false); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('help').hidden) help(false); });

  // ---- levels
  const say = t => { $('say').textContent = tint(t); };
  const acts = list => { $('acts').innerHTML = ''; for (const [t, fn, main] of list) { const b = make('button', main ? 'main' : ''); b.textContent = t; b.onclick = fn; $('acts').appendChild(b); } };
  const only = (...ids) => { for (const x of ['walk', 'acts', 'frac', 'proof', 'guide']) $(x).hidden = !ids.includes(x); };
  let index = 0, endless = null, streak = 0, dock = ['walk', 'acts'], hits = null;
  function level(i) { turn(1); index = i; endless = null; open(LEVELS[i]); goHash(LEVELS[i].id); }
  const brief = on => { if (on && (solved || !lv || !lv.brief)) return; $('brief').hidden = !on; $('play').classList.toggle('briefing', on); $('goal').setAttribute('aria-expanded', on); resize(); };
  $('start').onclick = () => { S.init(); brief(false); }; $('goal').onclick = () => { brief(!$('play').classList.contains('briefing') || $('brief').hidden); };
  function open(l) {
    lv = l; solved = false; seenHint = 0; extra = {}; screenTo('play'); quiet(l.part !== MUSIC); $('ink').setAttribute('role', 'img'); $('title').textContent = l.title; $('goalText').textContent = l.goal || ''; $('goal').hidden = !l.goal; $('steps').textContent = ''; say('');
    $('note').hidden = true; $('play').classList.remove('noted'); $('note').classList.remove('mini'); $('fraction').value = $('modulus').value = ''; $('hint').hidden = !l.hints; $('tabs').innerHTML = $('cards').innerHTML = ''; land = null; lands = [];
    const maps = !!l.lands; $('hostPlay').hidden = !maps; dock = maps ? ['walk', 'acts'] : ['acts']; if (l.kind === 'fraction') dock.push('frac');
    if (maps) {
      host('hostPlay'); if (!map) say('This game draws its map with WebGL, which this browser has turned off. ' + mapError);
      lands = l.lands.map(makeLand); if (lands.length > 1) lands.forEach((x, i) => { const b = make('button'); b.setAttribute('role', 'tab'); b.textContent = x.name; b.setAttribute('aria-label', 'Land ' + x.name); b.onclick = () => tab(i); $('tabs').appendChild(b); });
      if (map) { map.speed = 7; map.hopRate = 6; map.pairs = !!l.pairs; const w = l.only || l.want; map.target = w && l.kind !== 'claim' ? n => w.some(x => BigInt(x) === n) : w ? n => BigInt(w[0]) === n : null; }
      $('follow').hidden = l.lands.every(d => C.disc(F(...d.f)) < 0n); tab(0);
    }
    KINDS[l.kind] ? KINDS[l.kind](l) : acts([]); only(...dock);
    if (l.brief) { $('briefHead').textContent = l.title; $('briefBody').innerHTML = para(l.brief); } brief(!!l.brief && !l.quiet); if (!l.brief || l.quiet) { $('brief').hidden = true; $('play').classList.remove('briefing'); }
    if (map) dirty = 2; $('title').tabIndex = -1; $('title').focus({ preventScroll: true });
  }
  const hintBtn = l => (l.hints ? [['Hint', hint]] : []);
  const KINDS = {
    guide: guideLevel, sort: sortLevel, ear: earLevel, page: pageLevel, assign: assignLevel,
    choice: l => acts(l.choices.map((t, i) => [t, () => (lands.some(x => l.needs.some(n => !x.met.has(String(n)))) ? say('See the bottom of both lands first.') : i === l.answer ? win() : wrong('Not that. Look again at the three smallest numbers in each land and the order they come in.'))])),
    lap: l => acts([[l.button, () => {
      if (land.repeat && l.home && !C.same(C.positiveLeft(land.f), land.start)) wrong(land.steps > 72 ? `You walked past it, ${land.steps % 72} step${land.steps % 72 === 1 ? '' : 's'} ago. Home looks exactly like the place you started.` : 'You’ve seen this edge before, but home is where you started.');
      else if (land.repeat) win(); else { const f = C.positiveLeft(land.f), g = land.river; wrong(!C.onRiver(land.f) ? 'You’re not on the river.' : g.has(`${-f.b},${-f.h},${-f.a}`) ? 'Close. The same numbers, but every sign is swapped.' : 'The land hasn’t repeated here yet. You need a place with the same numbers on all four sides as one further back along the river.'); }
    }, true]]),
    pick: l => acts([[l.button, () => { const i = lands.indexOf(land); if (i === l.right && land.here.includes('-1')) win(); else if (i === l.right) say('Show me. Stand beside −1 first.'); else wrong(i === 1 ? 'Not 21. Divide by 3 and x² − 21y² leaves the same remainder as x². −1 would leave 2, and no square does.' : 'Not 34. Follow this river for a whole lap and look for −1.'); }, true]]),
    claim: l => { $('proofLead').textContent = `Why can’t ${num(l.want[0])} be on this map?`; acts([['It isn’t here', () => { say(''); only('proof'); }, true], ...(endless ? [['Give up', giveUp]] : [])]); },
    reach: l => acts(l.budget ? [['Start again', () => { lands[0] = makeLand(l.lands[0]); tab(0); say(''); }]] : []),
    fraction: () => acts([]),
  };
  function tab(i) { halt(); queue = []; S.stop();[...$('tabs').children].forEach((b, j) => b.setAttribute('aria-selected', j === i)); show(lands[i]); if (solved && map) { map.fog = false; map.line = 1; } count(); }
  const count = () => { $('steps').textContent = land && land.steps && !S.playing() && lv.kind !== 'guide' ? (lv.kind === 'fraction' && land.run ? `${land.run[1]} ${land.run[0] === 'L' ? 'left' : 'right'}${land.run[1] === 1 ? '' : 's'}` : `${land.steps} step${land.steps === 1 ? '' : 's'}`) : ''; };
  const wrong = t => { say(t); buzz([20, 40, 20]); if (S.on) S.chime(false); };
  function moved(c) {
    if (S.playing()) return; count(); if (solved) return; if (!running) say(''); if ($('play').classList.contains('briefing')) { $('play').classList.remove('briefing'); resize(); }
    if (lv.kind === 'guide') return guideMoved();
    if ((lv.kind === 'reach' || lv.kind === 'claim') && land.here.some(n => (lv.only || lv.want).some(w => String(w) === n))) win();
    else if (lv.budget && land.steps >= lv.budget && c !== 'T') { say(`That’s ${lv.budget} steps, and 159 isn’t beside you. Start again.`); $('acts').firstChild && $('acts').firstChild.focus({ preventScroll: true }); }
    if (!solved && land.repeat && !land.lapped && (lv.kind === 'pick' || lv.kind === 'claim')) { land.lapped = true; say('That’s a full lap. From here the river repeats.'); }
    if (lv.kind === 'reach' && !solved && C.ahead(land.f) === 0n) say('That’s a lake.');
  }
  for (const [id, c] of [['goL', 'L'], ['goR', 'R'], ['turn', 'T']]) $(id).onclick = () => { S.init(); go(c); }; $('follow').onclick = follow;
  function hint() { const h = lv.hints; if (!h) return; say(h[Math.min(seenHint, h.length - 1)]); seenHint++; } $('hint').onclick = hint;

  // ---- the two guides
  let at_ = 0, advance = 0;
  function guideLevel(l) { at_ = 0; if (l.keys) { S.harmony = 'flow'; S.tempo = PACE.flow; S.key = 'D'; S.mode = 'min'; } dock = []; setTimeout(() => { if (lv === l && !solved) guideStep(); }, 0); $('guideText').textContent = tint(l.steps[0].t); }
  function guideStep() {
    const l = lv, s = l.steps[at_]; clearTimeout(advance); advance = 0; halt(); S.stop(); $('guideText').textContent = tint(s.t); $('guideMore').textContent = tint(s.d || ''); $('dots').innerHTML = l.steps.map((_, i) => `<i class="${i <= at_ ? 'on' : ''}"></i>`).join(''); $('dots').setAttribute('aria-label', `Part ${at_ + 1} of ${l.steps.length}`);
    const walk = l.steps.slice(0, at_ + 1).some(x => x.until); locked = !walk; hits = s.hit || null; twinkle = 9; extra.met = false; if (s.until) { extra.base = land.steps; }
    const lastOne = at_ === l.steps.length - 1, again = s.play ? [[S.playing() ? 'Stop' : 'Play it again', () => guidePlay(s)]] : [];
    acts([...(at_ ? [['Back', () => { at_--; guideStep(); }]] : []), ...again, [lastOne ? 'Done' : 'Next', () => { if (lastOne) win(); else { at_++; guideStep(); } }, !s.until]]); only('guide', 'acts', ...(walk ? ['walk'] : [])); resize();
    if (l.keys) { const r = C.river(land.f0); setPiano('keysPlay', keyLabels(r, land.D)); if (s.play) guidePlay(s); }
  }
  function guideMoved() { const s = lv.steps[at_]; if (s.until && !advance && s.until({ steps: land.steps - extra.base, river: land.river })) advance = setTimeout(() => { if (lv && lv.kind === 'guide' && !solved && screen === 'play') { const keep = running; at_++; guideStep(); if (keep) follow(); } }, 1100); }
  function guidePlay(s) {
    const b = [...$('acts').children].find(x => /Play it again|Stop/.test(x.textContent)); if (S.playing()) { S.stop(); return; } if (s.play === 'motif') { labels = null; S.playMotif(lands[0].D); return; } const f0 = lands[0].f0, g = s.play === 'swap' ? C.flip(f0) : s.play === 'back' ? C.inverse(f0) : f0, l = lv; labels = keyLabels(C.river(g), lands[0].D);
    if (ride(g, lands[0].D, j => { if (j < 0) { if (b) b.textContent = 'Play it again'; if (lv === l) land = lands[0]; } }, s.laps || 2, s.play === 'plain', s.play === 'full') && b) b.textContent = 'Stop';
  }

  // ---- proofs
  function witness(f, n, m) { const a = Number(C.mod(f.a, BigInt(m))), h = Number(C.mod(f.h, BigInt(m))), b = Number(C.mod(f.b, BigInt(m))), t = Number(C.mod(BigInt(n), BigInt(m))); const gcd = (x, y) => { while (y) [x, y] = [y, x % y]; return x; }; for (let x = 0; x < m; x++) for (let y = 0; y < m; y++) if ((a * x * x + h * x * y + b * y * y) % m === t && gcd(gcd(x, y), m) === 1) return [x, y]; return null; }
  const enter = (box, go) => { $(go[0]).onclick = go[1]; $(box).onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go[1](); } }; };
  enter('modulus', ['modGo', () => { const m = +$('modulus').value; if (!(Number.isInteger(m) && m >= 2 && m <= 2000)) return say('Type a whole number from 2 to 2000.'); const n = lv.want[0], w = witness(land.f0, n, m); if (!w) { extra.mod = m; win(); } else wrong(`Dividing by ${m} doesn’t rule it out: x = ${w[0]}, y = ${w[1]} leaves the same remainder as ${num(n)}.`); }]);
  enter('fraction', ['fracGo', () => { const t = $('fraction').value, q = (t.match(/\d+/g) || []).join(); if (/^355\s*\/\s*113$/.test(t.trim()) || q === '3,7,16' || q === '3,7,15,1') { win(); } else if (!q) say('Write it as [a; b, c], with one number for each run of turns.'); else wrong(q === '3,7,15' ? 'Nearly. The river goes one step further, into the lake.' : q === '3,7' ? 'The river goes on after that.' : 'That isn’t it. Count each run again from where you started.'); }]);
  $('noProof').onclick = () => { say(''); only(...dock); };
  $('byLap').onclick = () => { const n = BigInt(lv.want[0]), len = C.river(land.f0).edges.length; if (n * n >= land.D) return wrong(`On this map a lap only settles numbers closer to zero than about ${Math.sqrt(Number(land.D)).toFixed(1)}. A bigger one could live up the bank.`); if (land.river.size < len) return wrong(land.river.size ? `Not yet. You’ve walked ${land.river.size} of this river’s edges, and there are more.` : 'You haven’t been to the river yet.'); if (C.represents(land.f0, n).length) return wrong('It touches the river. You walked past it.'); extra.lap = true; win(); };


  function win(lost) {
    if (solved) return; solved = true; halt(); clearTimeout(advance); queue = []; hits = null; locked = false; buzz([12, 50, 12, 50, 30]); S.stop(); if (S.on && !lost) setTimeout(() => S.chime(true), 250); say(''); only(); if (lv.kind === 'guide') setPiano(null);
    if (endless) { if (!lost) streak++; if (streak > save.best) save.best = streak; store(); }
    else { save.done[lv.id] = Math.min(save.done[lv.id] || 1e9, land ? land.steps : 0); store(); }
    let out = '', par = ''; if (land && land !== lands[0] && lands.length === 1) land = lands[0];
    if (land && (lv.kind === 'reach' || (lv.kind === 'claim' && !extra.mod && !extra.lap && !lost))) { const N = lv.dim ? { steps: lv.budget } : C.nearest(land.start, C.target(...(lv.only || lv.want))); if (N) par = land.steps <= N.steps ? `${land.steps} steps, and nobody can do it in fewer.` : `You took ${land.steps} steps. It can be done in ${N.steps}.`; }
    if (extra.mod) par = `Proved: dividing by ${extra.mod} shows it’s impossible for x and y with no common factor.`; if (extra.lap) par = `Proved: any number on this map closer to zero than about ${Math.sqrt(Number(land.D)).toFixed(1)} touches the river, and ${num(lv.want[0])} doesn’t.`;
    if (lv.mint) { const f = land.f0, d = Number(land.D) / 4, r = C.river(f), t = C.abs(r.end.u[0] + r.end.v[1]), x = t / 2n; let y = C.isqrt((x * x - 1n) / BigInt(d)); out += `<p class="mint">${x}² − ${d} · ${y}² = 1</p>`; }
    if (par) out += `<p class="par">${par}</p>`; out += para(lv.note || []); if (lv.deep) out += `<details><summary>For the number theorist</summary>${para(lv.deep)}</details>`;
    $('noteHead').textContent = endless && streak > 1 ? `${streak} in a row.` : lv.head; $('noteBody').innerHTML = out; $('brief').hidden = true; $('play').classList.remove('briefing'); $('play').classList.add('noted'); $('note').hidden = false; $('note').scrollTop = 0; $('noteHead').tabIndex = -1; $('noteHead').focus({ preventScroll: true });
    const more = after(index); $('hear').hidden = hush || !(land && land.D > 0n && !squareD(land.D)); $('hear').textContent = 'Play this river'; $('next').textContent = endless ? 'Next commission' : more >= 0 ? 'Next' : hush ? 'Try a commission' : 'Back to the atlas'; resize();
    if (map && land) { map.reveal = .3; revealing = 1; dirty = 2; if (!lost && !calm) { const [x, y] = map.screen(map.walkerAt()); map.burst(70, x, y, 1.5); for (const v of [land.f.u, land.f.v]) map.strike(C.key(v), 1); } }
  }
  $('next').onclick = () => { S.stop(); if (endless) return commission(); const i = after(index); if (i >= 0) level(i); else if (hush) comm(); else atlas(); };
  const after = i => LEVELS.findIndex((l, j) => j > i && (l.part === MUSIC) === (LEVELS[i].part === MUSIC)); // the next one in the same menu
  const homeward = (r, D) => C.river(r.edges[Voices.homeOf(S.piece(r), D)]); // begin where the music comes home
  function ride(f, D, onStep, laps, plain, intro = true) { // the walker rides the river while it plays
    const r = homeward(C.river(f), D), p = S.piece(r); land = Object.assign(makeLand({ f: [1, 0, 1] }), { f: r.edges[0], D }); if (map) { map.fog = false; map.reveal = 0; revealing = 0; map.setFrame(land.f); map.line = 1; map.speed = 5; map.hopRate = S.rate() * 1.15; } struck = []; names = [];
    return S.play(p, D, { laps, plain, intro, onStep: (j, i) => { if (i > 0) step(r.word[(j + r.word.length - 1) % r.word.length], true); else if (map) for (const v of [land.f.u, land.f.v]) map.strike(C.key(v), 1); onStep && onStep(j, i); }, onStop: () => { struck = []; names = []; $('chord').textContent = ''; drawKeys(); if (map) { map.speed = 7; map.hopRate = 6; } onStep && onStep(-1); } });
  }
  $('hear').onclick = () => {
    if (S.playing()) { S.stop(); return; } const sel = [...$('tabs').children].findIndex(b => b.getAttribute('aria-selected') === 'true'), keep = lands[Math.max(0, sel)];
    const end = () => { $('hear').textContent = 'Play this river'; $('note').classList.remove('mini'); setPiano(null); resize(); }; $('note').classList.add('mini'); setPiano('keysPlay'); resize(); $('hear').textContent = 'Stop'; $('steps').textContent = ''; if (!ride(keep.f0, keep.D, j => { if (j < 0) end(); })) end();
  };

  // ---- the listening levels
  const rivers = D => C.classes(D).map(c => C.river(F(c.form.a, c.form.h, c.form.b)));
  const player = (p, D, btn, cv, o = {}) => { btn.onclick = () => { const was = btn.dataset.on; S.stop(); if (was) return; btn.dataset.on = 1; btn.textContent = 'Stop'; const done = () => { delete btn.dataset.on; btn.textContent = o.label || 'Play'; if (cv) drawScore(cv, o.get ? o.get() : p, D, { laps: o.laps }); }; if (!S.play(o.get ? o.get() : p, D, { onStep: j => cv && drawScore(cv, o.get ? o.get() : p, D, { laps: o.laps, at: j }), onStop: done })) done(); }; };
  const card = html => { const d = make('div', 'card', html); $('cards').appendChild(d); return d; };
  function sortLevel(l) {
    const rs = rivers(l.D), pick = l.cards.map(() => -1);
    l.cards.forEach(([r, k], i) => { const p = S.rotated(S.piece(rs[r]), k), d = card(`<canvas></canvas><div class="row"><button class="go">Play</button>${[0, 1, 2].map(j => `<button class="pile" aria-label="Recording ${i + 1} belongs to river ${'ABC'[j]}" aria-pressed="false">${'ABC'[j]}</button>`).join('')}</div>`); const cv = d.querySelector('canvas'); drawScore(cv, p, l.D); player(p, l.D, d.querySelector('.go'), cv); const b = [...d.querySelectorAll('.pile')]; b.forEach((x, j) => (x.onclick = () => { pick[i] = j; b.forEach((y, q) => y.setAttribute('aria-pressed', q === j)); buzz(8); })); });
    acts([...hintBtn(l), ['Check', () => { if (pick.includes(-1)) return say('Give every recording a letter first.'); let bad = 0; for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) if ((l.cards[i][0] === l.cards[j][0]) !== (pick[i] === pick[j])) bad++; bad ? wrong(`Not yet. ${new Set(pick).size < 3 ? 'There are three rivers here, so use all three letters.' : 'At least one pair is in the wrong place.'}`) : win(); }, true]]);
  }
  function earLevel(l) {
    let round = 0; const deal = () => { const [D, a, b] = l.rounds[round], rs = rivers(D).map(S.piece), n = rs[a].hi.length, flip = Math.random() < .5, odd = Math.floor(Math.random() * 3); extra.odd = odd; const k0 = Math.floor(Math.random() * n);
      $('cards').innerHTML = ''; scores.clear(); const ps = [0, 1, 2].map(i => S.rotated(rs[(i === odd) === flip ? a : b], (k0 + i * Math.floor(n / 3) + 1) % n));
      ps.forEach((p, i) => { const d = card(`<div class="row"><button class="go">Play ${i + 1}</button><button class="odd">This is the odd one</button></div>`); player(p, D, d.querySelector('.go'), null, { label: `Play ${i + 1}` }); d.querySelector('.odd').onclick = () => { if (solved) return; S.stop(); if (i !== odd) { round = 0; deal(); return wrong('No, that one has a twin. Here are three fresh recordings.'); }
        if (++round < l.rounds.length) { buzz(20); if (S.on) S.chime(true); deal(); return say('Right. Once more, with a different river.'); } win(); d.classList.add('good'); [...$('cards').querySelectorAll('.card')].forEach((c, j) => { const cv = document.createElement('canvas'); c.prepend(cv); drawScore(cv, ps[j], D); }); }; }); };
    deal(); acts(hintBtn(l));
  }
  function assignLevel(l) {
    const pick = l.items.map(() => -1), box = make('div', 'assign'), panel = () => { $('acts').innerHTML = ''; $('acts').appendChild(box); only('acts'); const b = (t, fn, main) => { const x = make('button', main ? 'main' : ''); x.textContent = t; x.onclick = fn; $('acts').appendChild(x); }; b('Keep walking', closed); b('Check', check, true); }, closed = () => { say(''); acts([['Place the numbers', panel, true]]); only('walk', 'acts'); };
    const check = () => { if (pick.includes(-1)) return say('Place all five numbers first.'); const bad = l.where.filter((w, i) => w !== pick[i]).length; bad ? wrong(`${bad} of the five ${bad === 1 ? 'is' : 'are'} in the wrong land.`) : win(); };
    l.items.forEach((n, i) => { const r = make('div', 'row', `<b>${n}</b>` + l.lands.map(d => `<button class="pile" aria-pressed="false" aria-label="${n} lives in land ${d.name}">${d.name}</button>`).join('')), b = [...r.querySelectorAll('button')]; b.forEach((x, j) => (x.onclick = () => { pick[i] = j; b.forEach((y, q) => y.setAttribute('aria-pressed', q === j)); buzz(8); })); box.appendChild(r); }); closed();
  }

  const OPS = { R: ['Backwards', S.reversed], I: ['Swap hands', S.inverted], RI: ['Upside down', p => S.reversed(S.inverted(p))] };
  function pageLevel(l) {
    const st = rivers(l.D).map(r => { const p = S.piece(r), me = { p, op: null }; const d = card(`<canvas></canvas><div class="row">${Object.keys(OPS).map(k => `<button data-k="${k}" aria-pressed="false">${OPS[k][0]}</button>`).join('')}</div><canvas></canvas><div class="row"><button class="g1">Play upper</button><button class="g2" hidden>Play lower</button></div>`); const [a, b] = d.querySelectorAll('canvas'); drawScore(a, p, l.D, { laps: 2 }); b.hidden = true; const low = () => (me.op ? OPS[me.op][1](p) : p); player(p, l.D, d.querySelector('.g1'), a, { laps: 2, label: 'Play upper' }); player(p, l.D, d.querySelector('.g2'), b, { laps: 2, label: 'Play lower', get: low }); { const g2 = d.querySelector('.g2'), run = g2.onclick; g2.onclick = () => { if (me.op) return run(); g2.textContent = 'Pick one above first'; setTimeout(() => { if (!g2.dataset.on) g2.textContent = 'Play lower'; }, 1400); }; } for (const x of d.querySelectorAll('[data-k]')) x.onclick = () => { S.stop(); me.op = x.dataset.k; b.hidden = d.querySelector('.g2').hidden = false; drawScore(b, p, l.D, { laps: 2 }); for (const y of d.querySelectorAll('[data-k]')) y.setAttribute('aria-pressed', y === x); if (!calm && b.animate) b.animate([{ transform: 'none' }, { transform: { R: 'scaleX(-1)', I: 'scaleY(-1)', RI: 'rotate(180deg)' }[me.op] }], { duration: 520, easing: 'ease-in-out' }).onfinish = () => drawScore(b, low(), l.D, { laps: 2 }); else drawScore(b, low(), l.D, { laps: 2 }); buzz(8); }; return me; });
    acts([...hintBtn(l), ['Check', () => { if (st.some(m => !m.op)) return say('Set an operation on every card first.'); const bad = st.filter(m => S.shiftTo(m.p, OPS[m.op][1](m.p)) < 0).length; bad ? wrong(bad === 4 ? 'None of the four match yet.' : `${bad} of the four ${bad === 1 ? 'doesn’t' : 'don’t'} match yet.`) : win(); }, true]]);
  }

  // ---- endless commissions: find it or prove it
  const rnd = n => Math.floor(Math.random() * n);
  const DEEP = [136, 145, 148, 205, 221, 229, 257, 305, 316, 321, 328, 377, 396, 401, 404, 445, 469, 473, 505]; // more classes than genera: congruences aren’t enough
  const squarefree = n => { n = Math.abs(n); for (let p = 2; p * p <= n; p++) if (n % (p * p) === 0) return false; return n > 1; };
  function makeCommission(level, pickFn = rnd) {
    for (let tries = 0; tries < 600; tries++) {
      const mode = pickFn(20), deep = mode >= 13, top = 60 + Math.min(400, level * 40), D = deep || level > 4 ? DEEP[pickFn(Math.min(DEEP.length, 6 + 2 * level))] : 5 + pickFn(top); if (D % 4 > 1 || Number.isInteger(Math.sqrt(D))) continue;
      const cs = C.classes(D), c = cs[pickFn(cs.length)], e = C.river(F(c.form.a, c.form.h, c.form.b)).edges, s = e[pickFn(e.length)], f = [s.a, s.h, s.b].map(Number), f0 = F(...f);
      if (mode < 9) { // on the map, some way along the river and up the bank
        let g = pickFn(2) ? f0 : C.T(f0); for (let i = 2 + pickFn(3 + Math.min(8, level)); i > 0; i--) g = C.riverStep(g); for (let i = 1 + pickFn(3 + Math.min(3, level >> 1)); i > 0; i--) g = C.walk(g, 'LR'[pickFn(2)]);
        const n = Number(C.ahead(g)); if (Math.abs(n) > 1200 || n * n < D || !squarefree(n)) continue; const N = C.nearest(f0, C.target(n)); if (!N || N.steps < 4 + Math.min(5, level >> 1)) continue; return { f, n, D, kind: 'here', steps: N.steps }; }
      const lim = deep ? Math.floor(Math.sqrt(D)) : 90, n = (2 + pickFn(Math.max(1, lim - 1))) * (pickFn(2) ? 1 : -1); if (!squarefree(n) || C.represents(f0, BigInt(n)).length) continue; let small = 0; for (let m = 2; m <= 60 && !small; m++) if (!witness(f0, n, m)) small = m;
      if (deep ? small : !small || small < 4 + Math.min(4, level)) continue; return { f, n, D, kind: small ? 'mod' : 'lap', m: small };
    }
    return { f: [1, 0, -3], n: 11, D: 12, kind: 'mod', m: 3 };
  }

  function giveUp() { const c = endless, was = streak; win(true); streak = 0; $('noteHead').textContent = was ? `The streak ends at ${was}.` : 'Here’s how it goes.'; $('noteBody').textContent = c.kind === 'here' ? `${num(c.n)} was on the map, ${c.steps} steps from where you started.` : c.kind === 'mod' ? `${num(c.n)} is impossible: dividing by ${c.m} rules it out.` : `No divisor up to 60 rules out ${num(c.n)}, but it’s closer to zero than ${Math.sqrt(c.D).toFixed(1)} and it isn’t beside the river. A full lap proves it.`; }
  function commission() {
    turn(1); const c = makeCommission(streak), text = formText(...c.f), n = num(c.n), first = !save.briefed; endless = c; save.briefed = true;
    open({ id: 'commission', title: `Commission ${streak + 1}`, kind: 'claim', quiet: !first, lands: [{ f: c.f, at: '' }], want: [c.n], goal: `${text}: find ${n}, or prove it isn’t here.`, brief: [`This map is ${text}. It belongs to family ${c.D}.`, `Find ${n}, or prove it isn’t here. You can use remainders. And if the number is closer to zero than ${Math.sqrt(c.D).toFixed(1)}, one full lap of the river settles it.`, 'Wrong tries are free. Each commission you finish adds to your run, and they get harder.'], head: 'Delivered.' }); goHash('run'); store();
  }

  // ---- atlas
  let at = { D: 229, list: [], i: 0 };
  const valid = D => D > 4 && D % 4 < 2 && !Number.isInteger(Math.sqrt(D));
  function atlas() { screenTo('atlas'); lv = null; goHash('atlas'); host('hostAtlas'); setPiano('keysAtlas'); rows($('lessons'), [MUSIC]); $('harmony').value = S.harmony; $('key').value = save.key; options(); if (map) { map.target = null; } $('tuning').value = S.tuning; $('voice').value = S.voice; $('tempo').value = S.tempo; setD(at.D, true); }
  function group(list) { // invariant factors from element orders
    const I = C.id(C.principal(at.D)), ord = list.map(c => { const f = F(c.form.a, c.form.h, c.form.b); let g = f, k = 1; while (C.id(g) !== I) { g = C.compose(g, f); k++; } return k; }); const h = list.length; if (h === 1) return { text: 'trivial', ord }; const parts = []; let m = h; for (let p = 2; p <= m; p++) if (m % p === 0) { const col = []; let q = p, prev = 1; for (; ;) { const kill = ord.filter(o => q % o === 0).length; const r = Math.round(Math.log(kill / prev) / Math.log(p)); if (!r) break; col.push(r); prev = kill; q *= p; } for (let i = 0; i < col[0]; i++) { const e = col.filter(r => r > i).length; parts[i] = (parts[i] || 1) * p ** e; } while (m % p === 0) m /= p; } return { text: parts.map(x => 'C' + String(x).replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d])).join(' × '), ord };
  }
  const symText = s => (s.R && s.I ? 'all four ways alike' : s.R ? 'palindrome' : s.RI ? 'same upside down' : s.I ? 'same with hands swapped' : '');
  function setD(D, same) {
    const on = S.playing(); stopAtlas(); if (!same) turn(1); if (D !== at.D) { ownAgain(); $('key').value = save.key; } at.D = D; settings(D); $('disc').value = D; at.list = C.classes(D); const I = C.id(C.principal(D)); at.list.sort((a, b) => (a.id === I ? -1 : b.id === I ? 1 : a.len - b.len || (a.id < b.id ? -1 : 1))); at.list.forEach(c => { c.f = F(c.form.a, c.form.h, c.form.b); c.sym = C.symmetry(c.f); });
    const g = group(at.list); at.ord = g.ord; const h = at.list.length, inert = at.list[0].sym.I; $('sum').textContent = `${h} river${h === 1 ? '' : 's'} of primitive forms. Narrow class group ${g.text}. t² − ${D}u² = −4 ${inert ? 'has a solution' : 'has no solution'}.`;
    $('rivers').innerHTML = at.list.map((c, i) => `<li><button data-i="${i}"><b>${i + 1}</b><span>${formText(c.form.a, c.form.h, c.form.b)}</span><small>${c.len} notes${symText(c.sym) ? ', ' + symText(c.sym) : ''}</small></button></li>`).join('');
    const opt = at.list.map((_, i) => `<option value="${i}">${i + 1}</option>`).join(''); $('mA').innerHTML = $('mB').innerHTML = opt; $('mA').value = $('mB').value = String(Math.min(1, h - 1)); $('mult').hidden = h < 2; for (const m of ['min', 'maj']) $('key').querySelector(`[value="auto,${m}"]`).textContent = `Its own: ${Arrange.ownKey(D, m)} ${m === 'min' ? 'minor' : 'major'}`; prod(); pickRiver(0); if (on) listen();
  }
  // sheet music
  let sheetOn = false, downloads = null; const sheetName = () => `River ${at.i + 1} of discriminant ${at.D}`;
  const bars = () => Score.layout(at.p, v => S.pitch(v, BigInt(at.D)), chordsOf(at.p)), laps = () => { const n = Arrange.get(at.p, BigInt(at.D), S.mode, S.harmony).n; return Math.max(1, Math.min(4, Math.floor(150 / n))); }, page = () => Score.pages([...(S.harmony === 'flow' ? [[Arrange.opening(BigInt(at.D), S.mode), 'Motif']] : []), ...Array.from({ length: laps() }, (_, v) => [Arrange.get(at.p, BigInt(at.D), S.mode, S.harmony, v), Arrange.LAPS[v]])], S.key, S.mode);
  const options = () => { for (const x of document.querySelectorAll('.set [data-for]')) x.hidden = (x.dataset.for === 'four') !== S.four(); }, fractional = () => S.tuning === 'overtone' && !S.four();
  function sheet() { $('sheet').hidden = !sheetOn; $('sheetBtn').setAttribute('aria-expanded', sheetOn); $('sheetBtn').setAttribute('aria-pressed', sheetOn); $('xml').hidden = !(downloads && sheetOn && !fractional()); if (!sheetOn) return; const c = at.list[at.i]; $('sheetTitle').textContent = `${sheetName()}: ${formText(c.form.a, c.form.h, c.form.b)}${S.four() ? `. ${laps() > 1 ? `The theme and its first ${laps() - 1 === 1 ? 'variation' : laps() - 1 + ' variations'}` : 'The theme; the variations are played but not printed'}.` : ''}`;
    if (fractional()) { $('paper').textContent = 'Overtones fall between the keys, so this tuning can’t be written down. Choose white keys or five notes.'; return; }
    if (at.p.hi.length > (S.four() ? 160 : 400)) { $('paper').textContent = 'This river is too long to engrave here.'; return; }
    const want = at.p; Score.load().then(() => { if (want !== at.p || !sheetOn || fractional()) return; const w = Math.max(330, $('sheet').clientWidth - 20); S.four() ? Score.draw4($('paper'), page(), w) : Score.draw($('paper'), bars(), w); }).catch(() => { $('paper').textContent = 'The engraving library didn’t load. The rest of the atlas works without it.'; }); }
  $('sheetBtn').onclick = () => { sheetOn = !sheetOn; sheet(); };
  $('xml').onclick = () => { const x = S.four() ? Score.xml4(page(), sheetName(), S.tempo * 15) : Score.musicXML(bars(), sheetName(), S.tempo * 30); downloads.save({ filename: `river-${at.D}-${at.i + 1}.zip`, data: new Blob([Score.zip(`river-${at.D}-${at.i + 1}.musicxml`, x)], { type: 'application/zip' }) }).catch(() => { $('verdict').textContent = 'The file wasn’t saved.'; }); };
  try { window.claude && claude.use && claude.use('downloads').then(d => { downloads = d; if (screen === 'atlas') sheet(); }).catch(() => { }); } catch (e) { }
  const find = f => at.list.findIndex(c => c.id === C.id(f));
  function prod() { if (at.list.length < 2) return; const a = at.list[+$('mA').value], b = at.list[+$('mB').value]; $('prod').textContent = `= river ${find(C.compose(a.f, b.f)) + 1}`; }
  let progOf = [null, null]; const chordsOf = p => { if (S.harmony === 'off' || fractional()) return null; const tag = [S.harmony, S.tuning, S.key, S.mode].join(); if (progOf[0] === p && progOf[2] === tag) return progOf[1]; let m;
    if (S.four()) { m = new Map(); const h = Voices.harmonise(p, BigInt(at.D), S.mode), n = p.ch.length; let was = null; h.slots.forEach((s, e) => { const t = Arrange.chordName(h.ev[s >> 2].set, S.key, S.mode, true); if (was && was[0] === t) was[1]++; else m.set((h.home + e) % n, was = [t, 1]); }); } else m = new Map([...S.progression(p, BigInt(at.D))].map(([i, [r, len]]) => [i, [Harmony.NAMES[r], len]]));
    progOf = [p, m, tag]; return m; };
  function progLine() { const m = chordsOf(at.p), l = m ? [...m].sort((a, b) => a[0] - b[0]).map(x => x[1][0]) : []; $('prog').innerHTML = l.length ? `Chords: <b>${l.slice(0, 40).join(' ')}${l.length > 40 ? ' …' : ''}</b>` : ''; }
  function bigScore(p, atj) { const cv = $('score'), w = Math.max($('big').clientWidth - 20 || 320, p.hi.length * 8); cv.style.width = w + 'px'; drawScore(cv, p, BigInt(at.D), { at: atj, chords: chordsOf(p) }); if (atj !== undefined) { const x = (w * atj) / p.hi.length, b = $('big'); if (x < b.scrollLeft + 20 || x > b.scrollLeft + b.clientWidth - 50) b.scrollLeft = x - 40; } }
  function pickRiver(i, keep) { at.i = i; const c = at.list[i]; at.r = homeward(C.river(c.f), BigInt(at.D)); at.p = S.piece(at.r);[...$('rivers').querySelectorAll('button')].forEach((b, j) => b.setAttribute('aria-pressed', j === i)); land = Object.assign(makeLand({ f: [1, 0, 1] }), { f: at.r.edges[0], D: BigInt(at.D) }); if (map) { map.fog = false; map.reveal = 0; map.setFrame(land.f); map.line = 1; map.speed = 7; map.hopRate = 6; } struck = []; drawKeys(); if (!keep) $('verdict').textContent = ''; bigScore(at.p); progLine(); motifLine(); whyLine(); dirty = 2; sheet(); }
  function motifLine() { $('motif').hidden = S.harmony !== 'flow'; const m = Voices.motif(BigInt(at.D)), o = Arrange.opening(BigInt(at.D), S.mode); $('motifText').innerHTML = `Family ${at.D}’s motif: <b>${o.parts[0].es.map(e => Arrange.nameOf(e.ps[0], S.key, S.mode)).join(' ')}</b><small>${Voices.PRIMES.map((p, i) => `${p} ${['down', 'holds', 'up'][m.signs[i] + 1]}`).join(', ')}</small>`; }
  // how this number writes its music
  const LAP = ['held chords, with a passing note on some of the primes.', 'many chords strike twice, and others get a passing note.', 'some chords come in late, over the bass.', 'long and short notes, struck twice and passing.'];
  function whyLine() {
    const on = S.four(), D = at.D; $('why').hidden = !on; if (!on) return; const own = Arrange.ownKey(D, S.mode), m = S.mode === 'min' ? 'minor' : 'major', t = String(C.loop(D)), steps = 7 * Voices.span(BigInt(D)), n = at.p.hi.length;
    $('whyHead').textContent = `How ${D} writes this`;
    const L = [['Tune', `the river’s ${n} numbers, in order. 1 and −1 are the keynote, and each doubling lies about ${steps.toFixed(1).replace('.0', '')} steps further out: ${look.P.toLowerCase()} up, ${look.N.toLowerCase()} down.`],
      ['Key', !save.key.startsWith('auto') ? `${S.key} ${m}, as you chose. The next number picks its own again.` : `${own} ${m}. The smallest solution of t² − ${D}u² = 4 takes the river once round its loop. Its t is ${t.length < 13 ? t : `a number of ${t.length} digits`}. As a frequency ratio above D, without its octaves, that lands ${own === 'D' ? 'back on D' : 'on ' + own}.`]];
    if (S.harmony === 'chorale') L.push(['Rhythm', `a shuffle that ${D} and each number on the river fix between them, so this river always plays the same way.`]);
    $('whyList').innerHTML = L.map(([a, b]) => `<li><b>${a}:</b> ${b}</li>`).join(''); lapLine(0);
  }
  function lapLine(v) { $('whyLap').hidden = S.harmony !== 'chorale'; if (S.harmony === 'chorale') $('whyLap').innerHTML = `<b>Lap ${v + 1}:</b> ${LAP[v % 4]}`; }
  S.onLap = v => { if (screen !== 'atlas') return; if (S.four()) lapLine(v); if (!calm && v && Date.now() - dyed > 20000) { turn(1); whyHue(); } };
  const whyHue = () => { const v = $('whyLap').innerHTML; whyLine(); $('whyLap').innerHTML = v; bigScore(at.p); };
  $('motifGo').onclick = () => { stopAtlas(); S.playMotif(BigInt(at.D)); };
  function stopAtlas() { if (S.playing()) S.stop(); $('listen').textContent = 'Play'; }
  function listen() { if (S.playing()) return stopAtlas(); $('listen').textContent = 'Stop'; const p = at.p; if (!ride(at.r.edges[0], BigInt(at.D), j => { if (j < 0) { $('listen').textContent = 'Play'; bigScore(at.p); } else bigScore(p, j); })) $('listen').textContent = 'Play'; }
  $('listen').onclick = listen;
  $('rivers').onclick = e => { const b = e.target.closest('button'); if (!b) return; const on = S.playing(); stopAtlas(); pickRiver(+b.dataset.i); if (on) listen(); };
  for (const b of document.querySelectorAll('[data-op]')) b.onclick = () => {
    const op = b.dataset.op, on = S.playing(); stopAtlas(); const c = at.list[at.i], g = op === 'R' ? C.inverse(c.f) : op === 'I' ? C.flip(c.f) : C.inverse(C.flip(c.f)), j = find(g), word = { R: 'Played backwards', I: 'With the hands swapped', RI: 'Turned upside down' }[op], old = at.p, cv = $('score');
    const fin = () => { if (screen !== 'atlas' || at.p !== old) return; const again = on || S.playing(); stopAtlas(); pickRiver(j, true); $('verdict').textContent = j === find(c.f) ? `${word}, river ${j + 1} is still itself.` : `${word}, river ${find(c.f) + 1} becomes river ${j + 1}.`; if (again) listen(); };
    if (!calm && cv.animate) cv.animate([{ transform: 'none' }, { transform: { R: 'scaleX(-1)', I: 'scaleY(-1)', RI: 'rotate(180deg)' }[op] }], { duration: 560, easing: 'ease-in-out' }).onfinish = fin; else fin();
  };
  const nudge = s => { let D = at.D; do D += s; while (!valid(D) && D > 4); if (D > 4) setD(D); }; $('less').onclick = () => nudge(-1); $('more').onclick = () => nudge(1);
  $('disc').onchange = () => { const v = +$('disc').value; let D = Math.min(20000, Math.max(5, Math.floor(v) || 229)); while (!valid(D)) D++; setD(D); if (D !== v) $('verdict').textContent = `${D} is the nearest I can show. ${v < 0 ? 'A negative discriminant has a well and no river.' : v > 20000 ? 'The atlas stops at 20000.' : Number.isInteger(Math.sqrt(v)) ? `${v} is a square, so its rivers run between lakes and never close up.` : 'A discriminant is 0 or 1 modulo 4.'}`; };
  $('mA').onchange = $('mB').onchange = prod;
  $('voice').onchange = () => { S.setVoice(save.sound = $('voice').value); store(); };
  $('tuning').onchange = () => { S.tuning = save.tuning = $('tuning').value; restyle(); };
  function restyle() { store(); const on = S.playing(); stopAtlas(); options(); bigScore(at.p); progLine(); motifLine(); whyLine(); sheet(); if (on) listen(); }
  $('key').innerHTML = ['min', 'maj'].map(m => `<option value="auto,${m}"></option>`).join('') + ['min', 'maj'].map(m => Object.keys(Arrange.KEYS[m]).map(k => `<option value="${k},${m}">${k} ${m === 'min' ? 'minor' : 'major'}</option>`).join('')).join(''); $('key').onchange = () => { save.key = $('key').value; settings(at.D); restyle(); };
  $('harmony').onchange = () => { save.style = $('harmony').value; settings(at.D); $('tempo').value = S.tempo; restyle(); }; $('tempo').oninput = () => { S.tempo = save.paces[save.style] = +$('tempo').value; store(); if (map) map.hopRate = S.rate() * 1.15; };

  // ---- start
  function known(h) { return ['challenges', 'atlas', 'commissions', 'run'].includes(h) || LEVELS.some(l => l.id === h); }
  function route() { const h = location.hash.slice(1), i = LEVELS.findIndex(l => l.id === h); if (h === 'challenges' || h === 'programme') home(); else if (h === 'commissions') comm(); else if (h === 'run') { streak = 0; commission(); } else if (i >= 0) level(i); else atlas(); }
  addEventListener('hashchange', route); turn(1, true); route(); requestAnimationFrame(frame); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { dirty = 2; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { S.stop(); halt(); } });
  window.__game = { get extra() { return extra; }, get land() { return land; }, get lands() { return lands; }, get solved() { return solved; }, get lv() { return lv; }, go, follow, map, makeCommission, witness, level, get at() { return at; }, get endless() { return endless; } };
}
