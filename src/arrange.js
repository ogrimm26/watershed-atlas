// From four voices to a playable page: either a song in phrases, with a line, a current and a bass (style 'flow'),
// or one struck chord to a beat (style 'chorale').
"use strict";
const Arrange = (() => {
  const { mod, at, isPrime, MODE } = Voices, dl = (a, b) => b.l - a.l, dp = (a, b) => b.p - a.p, PC5 = q => { q = mod(q, 12); return q === 0 || q === 7; };
  const letterOf = (p, c) => { const pc = mod(p, 12); for (const [l, x] of c.step) if (x === pc) return l; return -1; }, pitch = (p, c) => ({ l: 7 * Math.floor(p / 12) + letterOf(p, c), p });
  const chordal = (x, c) => c.step.get(mod(x.l, 7)) === mod(x.p, 12);
  // the scale as this chord bends it; the sixth step may be raised next to a raised seventh
  const inScale = (l, c, M) => { const pc = c.step.get(mod(l, 7)); return { l, p: at(l, pc ?? M.scale[mod(l, 7)]) }; };
  const variants = (l, c, M) => { const x = inScale(l, c, M); return mod(l, 7) === 5 && !c.step.has(5) && c.step.get(6) === 11 && M.scale[5] === 8 ? [x, { l, p: x.p + 1 }] : [x]; };
  const kindOf = n => { const a = Number(n < 0n ? -n : n); return a === 1 ? 'unit' : a === 2 ? 'two' : isPrime(a) ? (a % 4 === 1 ? 'p1' : 'p3') : 'comp'; };

  function frame(h) { const starts = [], barAt = []; let q = 0; h.bars.forEach((b, i) => { starts.push(q); for (let k = 0; k < b; k++) barAt.push(i); q += b; }); return { starts: new Set(starts), barAt }; }

  // ---- a river as a song without words: one line that sings in long phrases, a current of broken chords that
  // keeps moving under it, and a bass that holds. A beat is a dotted quarter, six slots long (the metre of a barcarolle).
  const hash = (...a) => { let h = 2166136261; for (const x of a) { h ^= Math.round(Number(x)) | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; } return ((Math.imul(h, 1274126177) >>> 0) % 1000) / 1000; };
  // the motif in this metre: when its notes begin, in slots over two beats, and what each beat of it does
  const LILT = [0, 2, 4, 5], swing = mo => { let c = 0; const at4 = mo.d.map(d => { const q = c; c += d; return q; }); return at4.map(q => (q % 4 === 3 && !at4.includes(q - 1) ? 4 : LILT[q % 4]) + 6 * (q >> 2)); };
  const headOf = mo => { const pos = swing(mo); return [0, 1].map(b => { const on = pos.map((q, i) => [q - 6 * b, mo.l[i]]).filter(([q]) => q >= 0 && q < 6); if (!on.length || on[0][0] > 0) { const j = pos.filter(q => q < 6 * b).length - 1; on.unshift([0, mo.l[Math.max(0, j)]]); } const g = on.filter(([, l], i) => !i || l !== on[i - 1][1]); return { d: g.map(([q], i) => (g[i + 1] ? g[i + 1][0] : 6) - q), l: g.map(q => q[1] - g[0][1]) }; }); };
  const SONG = 6, LAPS = ['Theme', 'Running', 'Shadowed', 'Full'];
  // how each lap likes its line: calls per beat at the quiet ends and at the crest of a phrase, then the price of each kind of figure
  const TASTE = [
    { low: 1.2, high: 2.7, hold: .15, sing: 0, twist: .5, lean: .3, sus: -.05, late: .5 },
    { low: 1.5, high: 3.6, hold: .3, sing: .05, twist: .15, lean: .3, sus: .05, late: .45 },
    { low: 1, high: 2.1, hold: -.1, sing: .05, twist: .55, lean: .1, sus: -.35, late: .15 },
    { low: 1.4, high: 3.1, hold: .15, sing: 0, twist: .3, lean: .25, sus: 0, late: .5 }];
  // the current: how many notes to a beat it likes, and how far it bends out of the way of a busy line
  const CURRENT = [{ n: 3, six: .7, long: .15 }, { n: 4.6, six: -.15, long: .5 }, { n: 2.4, six: 1, long: -.1 }, { n: 4.2, six: 0, long: .5 }];

  // each lap keeps one figure for its current, rising in one beat and falling in the next
  const FIGURE = [[2, 2, 2], [2, 1, 1, 2], [4, 2], [2, 2, 1, 1]], WAVES = { 3: [[1, 1], [2, -1]], 4: [[1, 1, -1], [1, 1, 1]], 2: [[1], [2]] };

  // phrases of three to nine beats, cut where the harmony settles or the river changes hands
  function phrases(h) {
    const { ev, bars } = h, n = ev.length, { starts } = frame(h), home = h.M.home; if (n < 6) return [[0, n]];
    const cut = b => { if (b === n) return 0; const a = ev[b - 1], e = ev[b], dom = a.set.n[0] === 'V' && a.set.n.length < 3 || a.set.n.startsWith('vii'); return (starts.has(b) ? -.7 : 0) + (dom && e.set.n === home ? -.8 : e.set.n === home ? -.3 : dom ? .5 : 0) + (a.hand !== e.hand ? -.35 : .1) + (e.free ? .6 : 0) + .5 * hash(h.D, b, 0, 3); };
    const LEN = { 3: .9, 4: .1, 5: .15, 6: 0, 7: .15, 8: .2, 9: .7 }, best = Array.from({ length: n + 1 }, () => ({})); best[0][0] = [0, null];
    for (let b = 3; b <= n; b++) for (let L = 3; L <= 9 && L <= b; L++) for (const P in best[b - L]) { const c = best[b - L][P][0] + LEN[L] + cut(b) + .45 + (+P === L ? .45 : 0); if (!best[b][L] || c < best[b][L][0]) best[b][L] = [c, +P]; }
    let L = Object.keys(best[n]).sort((x, y) => best[n][x][0] - best[n][y][0])[0], b = n; const out = []; if (L === undefined) return [[0, n]]; while (b > 0) { const p = best[b][L][1]; out.unshift([b - L, +L]); b -= L; L = p; } return out;
  }

  const flow = (h, v, before, theme, ph) => { const g = compose(h, v, before, theme, ph); let r; do r = g.next(); while (!r.done); return r.value; };
  function* compose(h, v, before = [], theme = null, ph = phrases(h)) { // pauses after each phrase, so that a phone can write the next lap while it plays this one
    const { ev, M } = h, n = ev.length, { barAt } = frame(h), mo = Voices.motif(h.D), kindly = v % 4, T = TASTE[kindly], W = CURRENT[kindly], ch = ev.map(e => e.set.v.map(p => pitch(p, e.set.c))), C = k => ev[(k + n) % n].set.c;
        const HEAD = headOf(mo), tune0 = theme && theme.roll, P = { S: [], T: [], B: [] }, sigs = [], TURNS = []; for (const s of [1, -1]) { const d = mo.l.slice(1).map((x, i) => s * (x - mo.l[i])); TURNS.push(d, [...d].reverse()); }
    const quoted = iv => { let m = 0; for (const d of TURNS) for (let e = 1; e <= d.length; e++) { let q = 0; while (q < e && q < iv.length && d[e - 1 - q] === iv[iv.length - 1 - q]) q++; m = Math.max(m, q); } return m; };
    const ladder = (k, l) => { const st = [...C(k).step.keys()], o = []; for (let q = l - 9; q <= l + 9; q++) if (st.includes(mod(q, 7))) o.push(q); return o; };

    // everything the line can do in one beat, with x its note there and z its next; letters, with null for a rest
    function cells(k, x, z, i, L, lo, hi, head) {
      const l = x.l, out = [], c = C(k), lad = ladder(k, l), at0 = lad.indexOf(l), ct = j => lad[at0 + j] ?? l + 2 * j, tz = z ? z.l : l, s = Math.sign(tz - l) || (hash(k, v, l) < .5 ? 1 : -1), end = i === L - 1, seenIt = new Set();
      const add = (kind, d, ls, o = {}) => { const id = d + '|' + ls + '|' + (o.tie || ''); if (seenIt.has(id)) return; seenIt.add(id); const y = []; let need = false, pen = 0;
        for (let q = 0; q < ls.length; q++) { if (ls[q] === null) { y.push(null); continue; } const w = y[q - 1]; let r = null; if (o.tie && q === 0) { r = { l: ls[0], p: null }; for (const g of [inScale(ls[0], C(k - 1), M), inScale(ls[0], c, M)]) if (r.p === null) r.p = g.p; } else r = variants(ls[q], c, M).find(g => !w || !(Math.abs(dl(w, g)) === 1 && Math.abs(dp(w, g)) > 2)); if (!r || r.p <= lo || r.p >= hi) return; r.c = chordal(r, c);
          if (w) { const P = Math.abs(dp(w, r)), S = Math.abs(dl(w, r)); if (P === 0 || P > 12 || S > 1 && (!w.c || !r.c && !(q === ls.length - 1)) || [6, 10, 11].includes(P) && !(w.c && r.c)) return; if (!w.c && S !== 1) return; if (S > 3) pen += .06 * (S - 3); }
          if (!r.c && w && Math.abs(dl(w, r)) > 1) return; if (!r.c && d[q] > (o.tie || kind === 'lean' ? 3 : 2)) return; y.push(r); }
        const e = y[y.length - 1]; need = !!e && !e.c; if (o.tie === 'sus' && Math.abs(dp(y[0], y[1])) > 2) return; if (e && z && !end) { const g = Math.abs(dl(e, z)); pen += e.p === z.p ? .25 : g === 1 ? 0 : .05 * g; }
        out.push({ kind, d, y, head: o.head || 0, sg: o.sg || 0, tie: o.tie, need, pen, ds: (o.tie ? '~' : '') + d.map((q, j) => (ls[j] === null ? 'r' : '') + q).join(), calls: ls.filter((q, j) => q !== null && !(o.tie && j === 0)).length }); };
      if (head) for (const sg of [1, -1]) { const g = head.l.map(q => l + sg * q); add('head', head.d, g, { head: 2, sg }); let ways = [[l]]; for (let q = 1; q < g.length; q++) { const dir = Math.sign(g[q] - g[q - 1]); ways = ways.flatMap(w => { const e = w[w.length - 1], st = ladder(k, e), j = st.findIndex(y => y * dir > e * dir), nx = dir > 0 ? st.find(y => y > e) : [...st].reverse().find(y => y < e); return [[...w, e + dir], ...(nx !== undefined && nx !== e + dir ? [[...w, nx]] : [])]; }); } for (const w of ways) add('head', head.d, w, { head: 1, sg }); }
      add('hold', [6], [l]); if (end) { add('hold', [4, 2], [l, null]); add('hold', [5, 1].slice(0, 0).concat([4, 2]), [l, tz - s]); }
      const near = [l + 1, l - 1, ct(1), ct(-1), tz + 1, tz - 1].filter(q => q !== l && Math.abs(q - l) < 6);
      for (const y of near) { add('sing', [4, 2], [l, y]); add('sing', [2, 4], [l, y]); add('sing', [3, 3], [l, y]); }
      const pairs = [[l + 1, l + 2], [l - 1, l - 2], [l + 1, l], [l - 1, l], [ct(1), ct(2)], [ct(-1), ct(-2)], [ct(1), l], [ct(-1), l], [ct(1), ct(1) - 1], [ct(-1), ct(-1) + 1], [ct(1), tz + 1], [ct(1), tz - 1], [ct(-1), tz + 1], [ct(-1), tz - 1], [tz - 2 * s, tz - s], [tz + 2 * s, tz + s], [ct(2), ct(2) - 1]];
      for (const [y, w] of pairs) { add('sing', [2, 2, 2], [l, y, w]); add('sing', [3, 1, 2], [l, y, w]); add('twist', [4, 1, 1], [l, y, w]); }
      for (const u of [1, -1]) { add('twist', [3, 1, 1, 1], [l, l + u, l, l - u]); add('twist', [2, 1, 1, 2], [l, l + u, l, l - u]); add('twist', [2, 1, 1, 2], [l, l + u, l + 2 * u, l + 3 * u]); add('twist', [1, 1, 4], [l, l + u, l]); add('twist', [1, 1, 2, 2], [l, l + u, l, l - u]); add('twist', [2, 1, 1, 1, 1], [l, l + u, l + 2 * u, l + u, l]); add('twist', [2, 1, 1, 1, 1], [l, l + u, l + 2 * u, l + 3 * u, l + 4 * u]); add('twist', [2, 1, 1, 1, 1], [l, l + u, l, l - u, l]);
        add('lean', [2, 4], [l + u, l]); add('lean', [3, 3], [l + u, l]); add('lean', [2, 2, 2], [l + u, l, l - u]); add('lean', [2, 1, 1, 2], [l + u, l, l - u, l]); }
      add('twist', [3, 1, 1, 1], [l, tz - 3 * s, tz - 2 * s, tz - s]); add('twist', [2, 2, 1, 1], [l, ct(s), tz - 2 * s, tz - s]); add('twist', [2, 2, 1, 1], [l, ct(-s), tz - 2 * s, tz - s]);
      for (const y of near.slice(0, 4)) add('late', [2, 2, 2], [null, l, y]); add('late', [2, 4], [null, l]);
      if (k) { for (const u of [1, -1]) { add('sus', [2, 4], [l + u, l], { tie: 'sus' }); add('sus', [4, 2], [l + u, l], { tie: 'sus' }); for (const y of near.slice(0, 4)) add('sus', [2, 2, 2], [l + u, l, y], { tie: 'sus' }); add('twist', [2, 1, 1, 2], [l + u, l, l - u, l], { tie: 'sus' }); }
        add('hold', [6], [l], { tie: 'same' }); for (const y of near) { add('sing', [4, 2], [l, y], { tie: 'same' }); add('sing', [2, 4], [l, y], { tie: 'same' }); } for (const [y, w] of pairs) add('sing', [2, 2, 2], [l, y, w], { tie: 'same' }); for (const u of [1, -1]) add('twist', [3, 1, 1, 1], [l, l + u, l, l - u], { tie: 'same' }); }
      return out;
    }

    let heads = [], carry = null, tmpl = {}, way = 0, call = HEAD[0];
    for (const [pi, [k0, L]] of ph.entries()) {
      yield;
      // who sings: the hand the river uses more here
      let bal = 0; for (let k = k0; k < k0 + L; k++) bal += ev[k].hand === 'hi' ? 1 : -1; const up = bal + L * .3 + .3 * L * (hash(h.D, k0, 0, 9) - .5) >= 0, li = up ? 3 : 0, crest = .45 + .25 * hash(k0, h.D, 0, 4), form = L < 3 ? 'C' : pi % 4 === 2 ? 'B' : 'A', like = tmpl[form], headAt = i => (form === 'A' ? HEAD[i] : form === 'B' && i < Math.min(3, L - 1) ? HEAD[0] : null);
      let beam = [{ c: 0, last: carry && carry.up === up ? carry.x : null, need: !!(carry && carry.up === up && carry.need), held: carry && carry.up === up ? carry.held : 0, iv: [], ds: [], prev: null, cell: null }];
      for (let i = 0; i < L; i++) {
        const k = k0 + i, x = ch[k][li], z = ch[(k + 1) % n][li], u = L > 1 ? i / (L - 1) : 1, w = u < crest ? u / crest : (1 - u) / (1 - crest), goal = i === L - 1 ? 1 : T.low + (T.high - T.low) * Math.sin(w * Math.PI / 2), e = ev[k], kind = kindOf(e.n), mine = e.hand === (up ? 'hi' : 'lo') && !e.free, prime = mine && !['unit', 'comp'].includes(kind);
        const opts = cells(k, x, z, i, L, up ? Math.max(ch[k][1].p, ch[k][0].p + 9) : -28, up ? 28 : ch[k][3].p - 5, headAt(i)).map(c => { let q = (c.head ? 0 : T[c.kind]) + c.pen + .34 * Math.abs(c.calls - goal) + .34 * hash(h.D, e.n, k, v, c.d.length, c.y[1]?.l ?? 0, c.y[2]?.l ?? 0, c.d[0]);
          if (prime && (c.kind === 'twist' || c.kind === 'lean' || c.kind === 'sus')) q -= .35; if (mine && kind === 'unit' && c.kind === 'hold') q -= .5; if (i === L - 1) q += c.d[c.d.length - 1] < 3 && c.y[c.y.length - 1] ? .35 : 0; if (k === 0 && (c.tie || !c.y[0] || !c.y[0].c)) q += 1; if (i && c.kind === 'late') q += .6; const hd = headAt(i); if (hd && c.ds.replace(/[~r]/g, '') === hd.d.join()) q -= kindly === 1 ? .6 : 1; if (c.head) q -= .15 * c.head + (way && c.sg === way ? .2 : 0); if (!hd && like && like[i] === c.ds) q -= .4;
          if (tune0) { let same = 0, t = SONG * k; c.d.forEach((d, j) => { for (let e = 0; e < d; e++, t++) if (c.y[j] && tune0[t] === c.y[j].p) same++; }); same /= SONG; q -= 1.1 * same; if (same === 1 && theme.sig[k] === c.ds) q += kindly === 1 ? .8 : .45; } q += .1 * before.reduce((a, b) => a + (b !== theme && b.sig[k] === c.ds ? 1 : 0), 0); return [q, c]; }).sort((a, b) => a[0] - b[0]).slice(0, n > 300 ? 34 : 70);
        const next = []; for (const b of beam) for (const [q0, c] of opts) { const a = b.last, f = c.y[0]; let q = b.c + q0, held = c.d[c.d.length - 1];
          if (c.tie) { if (!a || a.p !== f.p) continue; if (c.tie === 'sus' && b.need) continue; if (b.need && !f.c) continue; const all = b.held + c.d[0]; if (all > 13) continue; if (all > 9) q += .5; if (!i) q += .45; if (c.d.length === 1) held = all; }
          else if (a && f) { const P = Math.abs(dp(a, f)), S = Math.abs(dl(a, f)); if (P === 0 || P > 12 || b.need && (S !== 1 || P > 2)) continue; if ((P === 6 || P === 10 || P === 11) && !(a.c && f.c)) continue; if (c.kind === 'lean' && S > 3) q += .3; q += S > 2 ? .05 * (S - 2) : 0; } else if (!f && b.need) continue;
          const d1 = b.ds[b.ds.length - 1], d2 = b.ds[b.ds.length - 2]; if (d1 === c.ds && !(c.head && form === 'B')) q += c.d.length > 1 ? .55 : .45; if (d2 === c.ds && !c.head) q += .12; if (d1 && d2 && d1[0] !== '~' && d2[0] !== '~' && !c.tie) q += .16;
          const iv = b.iv.slice(-6); let w2 = a; c.y.forEach((y, j) => { if (!y) { iv.length = 0; w2 = null; return; } if (w2 && !(c.tie && j === 0)) iv.push(dl(w2, y)); w2 = y; }); for (let j = Math.max(1, b.iv.slice(-6).length); j < iv.length; j++) { const x = iv[j], y = iv[j - 1]; if (x === -y) q += Math.abs(x) > 1 ? .3 : .16; else if (x * y < 0) q += .09; if (Math.abs(x) > 1 && Math.abs(y) > 1 && x * y < 0) q += .12; } const m = c.d.length > 1 || iv.length ? quoted(iv) : 0; if (m >= 3) q -= (.2 * Math.min(m, 5) - .25) * (i < 3 ? 1.6 : 1);
          next.push([q, b, c, held, iv]); }
        if (!next.length) { for (const b of beam) next.push([b.c + 3, b, { kind: 'hold', d: [6], y: [{ ...x, c: true }], ds: '6', calls: 1 }, 6, []]); }
        next.sort((a, b) => a[0] - b[0]); const keep = {}, nb = []; for (const [q, b, c, held, iv] of next) { const y = c.y[c.y.length - 1], id = (y ? y.p : 'r') + '/' + held + c.ds; if (keep[id] >= 2) continue; keep[id] = (keep[id] || 0) + 1; nb.push({ c: q, last: y, need: !!c.need, held, iv, ds: [...b.ds.slice(-1), c.ds], prev: b, cell: c }); if (nb.length >= (n > 300 ? 6 : 14)) break; } beam = nb;
      }
      const end = beam[0], line = []; for (let b = end; b.cell; b = b.prev) line.unshift(b.cell); carry = { up, x: end.last, need: end.need, held: end.held }; tmpl[form] = tmpl[form] || line.map(c => c.ds); if (!way && line[0].head) { way = line[0].sg; call = { d: line[0].d, l: line[0].y.map(y => y.l - line[0].y[0].l) }; } line.forEach((c, i) => { sigs[k0 + i] = c.ds; });
      const me = up ? P.S : P.B, slur = []; line.forEach((c, i) => { let t = SONG * (k0 + i); c.y.forEach((y, j) => { const e = { t, d: c.d[j], ps: y ? [{ l: y.l, p: y.p }] : [], beats: [k0 + i], lead: true, first: j === 0 && !c.tie, how: c.kind, phrase: pi, from: !!(c.tie && j === 0) }; if (e.from) me[me.length - 1].to = true; me.push(e); t += c.d[j]; }); });

      // the current: chord notes that wash up and down, quicker where the line rests and slower where it runs
      const light = kindly !== 3 && form === 'B', main = FIGURE[kindly], sway = WAVES[main.length][Math.floor(hash(h.D, kindly, 77) * WAVES[main.length].length)], pen = up ? P.T : P.S; let last = null, back = 1, lastShape = '', prevShape = '';
      for (let i = 0; i < L; i++) {
        const k = k0 + i, own = me.filter(e => e.t < SONG * (k + 1) && e.t + e.d > SONG * k), sung = own.flatMap(e => e.ps.map(y => y.p)), on = new Set(own.filter(e => e.ps.length && !e.from).map(e => e.t - SONG * k)), c = C(k), b = ch[k][0].p, quick = [1, 3, 5].filter(q => on.has(q)).length;
        const floor = up ? b + (b < -14 ? 5 : 3) : Math.max(...sung, ch[k][1].p) + 1, top = up ? Math.min(...sung, 9) - 1 : 21, pool = []; for (let p = floor; p <= top; p++) if (c.pc.includes(mod(p, 12))) pool.push(pitch(p, c)); let mid = pool; if (up) mid = pool.filter(y => y.p >= -14); if (mid.length < 2) mid = pool; if (mid.length > 5) { const g = last ? last.p : up ? -3 : 12; mid = [...mid].sort((y, w) => Math.abs(y.p - g) - Math.abs(w.p - g)).slice(0, 5).sort((y, w) => y.p - w.p); }
        const third = c.pc[1], has3 = [...sung, b].some(p => mod(p, 12) === third), topNote = ch[k][3]; if (!up && !mid.some(y => y.p === topNote.p)) mid.push(topNote), mid.sort((y, w) => y.p - w.p);
        let best = null, bc = 1e9; const N = mid.length, walk = (st, moves) => { const ix = [st]; for (const m of moves) ix.push(ix[ix.length - 1] + m); return ix.every(q => q >= 0 && q < N) ? ix : null; };
        const SH = [[[2, 2, 2], [[1, 1], [-1, -1], [1, -1], [-1, 1], [2, -1], [-2, 1], [1, -2], [-1, 2]]], [[4, 2], [[1], [-1], [2], [-2]]], [[2, 4], [[1], [-1]]], [[6], [[]]], [[2, 1, 1, 2], [[1, 1, -1], [-1, -1, 1], [1, 1, 1], [-1, -1, -1], [1, -1, 1], [-1, 1, -1]]], [[2, 2, 1, 1], [[1, 1, -1], [-1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [[1, 1, 1, 1, 1, 1], [[1, 1, 1, -1, -1], [-1, -1, -1, 1, 1], [1, 1, -1, 1, -1], [-1, -1, 1, 1, 1], [1, 1, 1, 1, -1], [1, -1, 1, 1, -1], [-1, 1, -1, -1, 1]]], [[3, 1, 2], [[1, 1], [-1, -1], [1, -1]]]];
        for (const [d, ms] of SH) for (const mv of ms) for (let st = 0; st < N; st++) { if (!up && mid[st].p !== topNote.p) continue; const ix = walk(st, mv); if (!ix) continue; const f = mid[st], shape = d + ':' + mv; let q = .22 * Math.abs(d.length - (W.n - .7 * quick)) + .3 * hash(h.D, k, v, d.length, mv[0] || 0, mv[1] || 0, st);
          if (last && last.p === f.p) q += up ? .8 : .3; if (last) q += .035 * Math.max(0, Math.abs(last.p - f.p) - 4); const ons = new Set([0]); let t = 0; for (const x of d) { ons.add(t); t += x; } if (d.length === 6) q += W.six + .3 * quick; if (d.length < 3) q += W.long; if (d.join() === main.join()) { q -= .55; if (mv.join() === sway.join() || mv.join() === sway.map(g => -g).join()) q -= .3; } if (shape === lastShape) q += .15;
          for (const g of [2, 4]) if (!ons.has(g) && !on.has(g) && !(on.has(g - 1) || on.has(g + 1) || ons.has(g + 1))) q += i === L - 1 ? .3 : 1.15; if (!has3 && !ix.some(y => mod(mid[y].p, 12) === third)) q += .6; if (mv.length > 1 && Math.sign(mv[0]) === back) q += .12; 
          if (q < bc) { bc = q; best = { d, y: ix.map(g => mid[g]), shape, mv }; } }
        // while the line rests on its last note, the current answers with the head of the motif
        if (i === L - 1 && L > 2 && !quick && on.size < 3) for (const sg of [1, -1]) for (const f of up || call.d[0] > 3 ? mid : [topNote]) for (const lead of call.d[0] > 3 ? (up ? mid : [topNote]) : [null]) { const y = [...(lead ? [lead] : []), ...call.l.map(g => variants(f.l + sg * g, c, M)[0])], ok = y.length > 2 && !(lead && call.d[0] > 5) && y.every((g, j) => { const w = y[j - 1], n2 = y[j + 1], cy = chordal(g, c); return g.p > floor - 1 && g.p <= top && !(w && w.p === g.p) && (cy || w && n2 && Math.abs(dl(w, g)) === 1 && Math.abs(dl(g, n2)) === 1) && !(w && Math.abs(dp(w, g)) > 9); }); if (ok && !(last && last.p === y[0].p) && bc < 50) { bc = -9 + .1 * Math.abs(y[0].p - (last ? last.p : y[0].p)) + .05 * Math.abs(y[1].p - y[0].p); if (!best || !best.echo || bc < best.bc) best = { d: lead ? [2, call.d[0] - 2, ...call.d.slice(1)] : call.d, y, shape: 'echo', mv: [], echo: true, bc }; } }
        if (!best) best = { d: [6], y: [N ? mid[0] : null], shape: '-', mv: [] };
        let t = SONG * k; best.y.forEach((y, j) => { pen.push({ t, d: best.d[j], ps: y ? [{ l: y.l, p: y.p }] : [], beats: [k], lead: false, wash: true, light: light && !best.echo && best.d.length === 3 && j > 0, phrase: pi }); t += best.d[j]; }); prevShape = lastShape; lastShape = best.shape; back = Math.sign(best.mv[0] || 0) || back; if (best.y[best.y.length - 1]) last = best.y[best.y.length - 1]; (sigs.wash ||= [])[k] = best.shape;

        // the bass holds, or walks to the next one; under a singing bass the tenor holds instead
        if (up) { const x = ch[k][0], z = ch[(k + 1) % n][0], ceil = Math.min(...best.y.filter(Boolean).map(y => y.p), 99), pr = P.B[P.B.length - 1], tied = k && i && pr && pr.ps[0]?.p === x.p && pr.t + pr.d === SONG * k && !pr.from && pr.d === 6, D = dl(x, z); let w = null;
          if (!tied && z.p !== x.p && hash(h.D, k, v, 31) < (quick ? .15 : ev[k].hand === 'lo' ? .6 : .32)) { const s = Math.sign(D), cand = Math.abs(D) === 2 ? [x.l + s] : Math.abs(D) > 2 ? [z.l - s, z.l + s, ...ladder(k, x.l).filter(q => Math.abs(q - x.l) < 5)] : ladder(k, x.l).filter(q => q !== x.l && Math.abs(q - x.l) < 5); for (const l of cand) { const y = variants(l, c, M).find(g => Math.abs(dl(g, z)) !== 1 || Math.abs(dp(g, z)) < 3); if (!y || y.p === x.p || y.p === z.p || y.p < -28 || y.p >= ceil - 2) continue; const cy = chordal(y, c); if (!cy && !(Math.abs(dl(x, y)) === 1 && Math.abs(dl(y, z)) === 1) || [6, 10, 11].includes(Math.abs(dp(x, y))) || Math.abs(dp(y, z)) > 9) continue; w = y; break; } }
          if (tied) pr.to = true; P.B.push({ t: SONG * k, d: w ? 4 : 6, ps: [{ l: x.l, p: x.p }], beats: [k], first: !tied, from: !!tied, phrase: pi }); if (w) P.B.push({ t: SONG * k + 4, d: 2, ps: [{ l: w.l, p: w.p }], beats: [k], phrase: pi }); }
        else { const y = ch[k][1], low = Math.min(...best.y.filter(Boolean).map(w => w.p), 99), ok = y.p > Math.max(...sung) + 2 && y.p < low, pr = P.T[P.T.length - 1], tied = ok && i && pr && pr.ps[0]?.p === y.p && !pr.from; if (tied) pr.to = true; P.T.push({ t: SONG * k, d: 6, ps: ok ? [{ l: y.l, p: y.p }] : [], beats: [k], from: !!tied, phrase: pi, inner: true }); }
      }
      // in the last lap the line is doubled in thirds and sixths
      if (kindly === 3 && up) for (const e of me) if (e.phrase === pi && e.ps.length && e.d > 1 && !e.from && !e.to) { const k = e.beats[0], c = C(k), under = P.T.filter(q => q.t < e.t + e.d && q.t + q.d > e.t).flatMap(q => q.ps.map(y => y.p)), p = e.ps[0].p; for (const g of [3, 4, 8, 9, 5]) if (c.pc.includes(mod(p - g, 12)) && p - g > Math.max(...under, -9) + 1 && c.pc.includes(mod(p, 12))) { e.ps.unshift(pitch(p - g, c)); break; } }
    }
    // slurs: the line joins up as far as its breaths, never over more than two bars; a light current is detached
    for (const s of ['S', 'T', 'B']) { const es = P[s]; let i = 0; while (i < es.length) { const e = es[i]; if (!e.ps.length || e.from || e.light || e.inner || !e.lead && !e.wash) { if (e.light) e.dot = true; i++; continue; } let j = i; const span = e.lead ? 2 : 1, bar = barAt[e.beats[0]]; while (j + 1 < es.length && es[j + 1].ps.length && es[j + 1].phrase === e.phrase && !es[j + 1].light && !!es[j + 1].lead === !!e.lead && (e.lead ? barAt[es[j + 1].beats[0]] - bar < span : es[j + 1].beats[0] === e.beats[0])) j++; const heads = es.slice(i, j + 1).filter(q => !q.from).length; if (heads > 1) { e.slurOn = true; es[j].slurOff = true; } i = j + 1; } }
    const roll = []; for (const s of [P.S, P.B]) for (const e of s) if (e.lead && e.ps.length) for (let t = e.t; t < e.t + e.d; t++) roll[t] = e.ps[e.ps.length - 1].p; const sig = sigs, a = { roll, h, v, U: SONG, sig, wash: sigs.wash, style: 'flow', n, barAt, ph, parts: [{ staff: 'hi', stem: 0, es: P.S }, { staff: 'lo', stem: 1, es: P.T }, { staff: 'lo', stem: -1, es: P.B }] }; return a;
  }

  // nothing but struck chords, four voices to a beat, with air between them; the variations change the rhythm
  function chorale(h, v) {
    const { ev, M } = h, n = ev.length, { barAt } = frame(h), ch = ev.map(e => e.set.v.map(p => pitch(p, e.set.c))), lead = k => (ev[k].hand === 'hi' ? 3 : 0), prime = k => !['unit', 'comp'].includes(kindOf(ev[k].n));
    const beat = ev.map((e, k) => { const q = hash(h.D, e.n, k, v); return k === 0 ? 'whole' : v % 4 === 0 ? (prime(k) && q < .5 ? 'step' : 'whole') : v % 4 === 1 ? (q < .4 ? 'twice' : q < .75 ? 'step' : 'whole') : v % 4 === 2 ? (q < .5 ? 'whole' : q < .8 ? 'late' : 'step') : q < .35 ? 'twice' : q < .7 ? 'step' : 'dotted'; });
    const parts = [3, 2, 1, 0].map(i => { const es = []; for (let k = 0; k < n; k++) { const x = ch[k][i], me = lead(k) === i, z = ch[(k + 1) % n][i], base = { beats: [k], lead: me, full: true }, E = (t, d, ps, o = {}) => es.push({ t: 4 * k + t, d, ps, ...base, ...o }); let B = beat[k], y = null;
      if (B === 'step' && (me || i === 3)) for (const q of [Math.sign(dl(x, z)) || 1, -1, 1]) { y = variants(x.l + q, ev[k].set.c, M).find(r => Math.abs(r.p - x.p) < 3 && Math.abs(r.p - z.p) < 5 && r.p !== z.p && (i === 0 || r.p > ch[k][i - 1].p) && (i === 3 || r.p < ch[k][i + 1].p) && !ch[k].some((w, j) => j !== i && Math.abs(w.p - r.p) === 1)); if (y) break; }
      if (B === 'twice') { E(0, 2, [x], { dot: true, first: me }); E(2, 2, [x], { dot: true }); } else if (B === 'late') { if (i === 0) E(0, 4, [x], { air: .85 }); else { E(0, 2, []); E(2, 2, [x], { dot: true }); } } else if (B === 'dotted') { E(0, 3, [x], { air: .7, first: me }); E(3, 1, [x], { dot: true }); } else if (y) { E(0, 2, [x], { slurOn: true, first: me }); E(2, 2, [y], { slurOff: true }); } else E(0, 4, [x], { first: me, dot: prime(k), air: .78 }); } return { staff: i > 1 ? 'hi' : 'lo', stem: i % 2 ? 1 : -1, es }; });
    return { h, v, U: 4, style: 'chorale', n, barAt, parts, ph: phrases(h) };
  }
  // the player's breathing, as a clock: how many beats have gone by at each slot. A phrase starts broadly, gathers way
  // to its crest and settles; the river hurries on a straight and eases at a bend; and there's a breath before the next phrase
  function clock(a) {
    const { U, n, h, ph } = a, w = Array(n * U).fill(1), song = a.style === 'flow', much = song ? 1 : .6, runs = h.ev.map((e, k) => { let m = 1; for (let q = k - 1; q >= 0 && m < 4 && h.ev[q].hand === e.hand; q--) m++; for (let q = k + 1; q < n && m < 4 && h.ev[q].hand === e.hand; q++) m++; return m; });
    ph.forEach(([k0, L], i) => {
      const lastOne = i === ph.length - 1, big = lastOne ? 1 : .45 + .4 * hash(h.D, k0, a.v, 51), N = L * U, crest = .5 + .2 * hash(k0, h.D, a.v, 4); let top = -1, best = -99; if (song) for (const p of a.parts) for (const e of p.es) if (e.lead && e.t >= k0 * U && e.t < (k0 + L - 1) * U && e.d > 2 && e.ps.length) { const q = e.ps[0].p * (p.staff === 'hi' ? 1 : -1) + e.d; if (q > best) { best = q; top = e.t; } }
      for (let s = 0; s < N; s++) { const u = s / N, t = k0 * U + s, k = k0 + Math.floor(s / U), g = u < crest ? 1 - u / crest : (u - crest) / (1 - crest); let f = .93 + .13 * g * g; const left = (N - s) / U; if (left <= 1.5) f += (.09 + .22 * big) * (1.5 - left) / 1.5; f += runs[k] > 2 ? -.06 : h.ev[k].hand !== h.ev[(k + n - 1) % n].hand ? .05 : 0; if (top >= 0 && t >= top - 1 && t < top + 3) f += .1; f += [.03, 0, -.03][Math.floor(3 * (s % U) / U)] + .05 * (hash(h.D, k, a.v, 61) - .5); w[t] = 1 + much * (f - 1); }
      w[(k0 + L) * U - 1] += much * (lastOne ? 1.3 : .5 + .5 * big) * U / 12; });
    const out = [0]; for (const x of w) out.push(out[out.length - 1] + x / U); return out;
  }
  const when = (a, t) => { const c = a.clock, N = c.length - 1; if (t >= N) return c[N] + (t - N) / a.U; const i = Math.floor(t); return c[i] + (t - i) * (c[i + 1] - c[i]); };

  // sounding notes: [{t, d, len, p, staff, lead, vel, bass}], t, d and len in slots
  function sounding(a) {
    const out = [], { starts } = frame(a.h), U = a.U, top = a.h.ev.reduce((m, e) => Math.max(m, Math.abs(e.l)), 1), at = a.ph.flatMap(q => Array(q[1]).fill(q)), swell = t => { const p = at[Math.floor(t / U)], u = (t / U - p[0]) / p[1]; return Math.sin(Math.PI * Math.min(1, Math.max(0, .12 + .8 * u))) - .5; };
    a.parts.forEach((part, pi) => { let slur = false; const open = []; part.es.forEach((e, i) => { if (e.slurOn) slur = true; const k = e.beats[0], song = a.style === 'flow', close = part.es[i + 1] && part.es[i + 1].phrase !== e.phrase, ln = e.to ? e.d : song ? (e.dot ? e.d * .5 : close ? e.d * .9 : e.d * .98) : e.dot ? (e.d >= 4 ? 2.3 : e.d * .55) : e.air ? e.d * e.air : slur && !e.slurOff ? e.d * .98 : e.d * .85; if (e.slurOff) slur = false;
      if (e.from) { for (const x of e.ps) { const o = open.find(q => q.p === x.p); if (o) { o.len = e.t + ln - o.t; o.d = e.t + e.d - o.t; } } if (!e.to) open.length = 0; return; } open.length = 0;
      const river = song && e.first && a.h.ev[k].hand === part.staff && !a.h.ev[k].free, vel = song ? (e.lead ? .6 : part.stem === -1 ? .46 : e.inner ? .3 : .34) + .22 * swell(e.t) * (e.lead ? 1 : .7) + .06 * Math.abs(a.h.ev[k].l) / top + (river ? .05 : 0) - (e.lead && e.d < 2 ? .04 : 0) + .03 * (hash(e.t, a.v, pi) - .5) : (e.lead ? .56 : .42) + .1 * Math.abs(a.h.ev[k].l) / top + (e.first ? .1 : 0) + (e.t % U === 0 && starts.has(k) ? .05 : 0) + .05 * (hash(e.t, a.v, pi) - .5);
      e.ps.forEach((x, j) => { const under = e.lead && song && j < e.ps.length - 1, o = { t: e.t, d: e.d, len: ln, p: x.p, staff: part.staff, lead: !!e.lead && !under || !!e.full, full: !!e.full, vel: e.full && !e.lead ? vel + .06 : under ? vel - .16 : vel, part: pi }; out.push(o); open.push(o); }); }); });
    a.h.ev.forEach((e, k) => { const low = out.filter(x => x.t >= U * k && x.t < U * k + U).sort((x, y) => x.p - y.p)[0]; if (low && low.t === U * k) low.bass = true; }); if (a.style === 'flow') for (const x of out) if (x.part === 2) x.bass = true; return out.sort((x, y) => x.t - y.t || x.p - y.p);
  }
  // the motif alone, in octaves, before the river comes in: two swinging beats
  function opening(D, mode) { const M = MODE[mode], mo = Voices.motif(D), up = mo.l.some(x => x > 7) ? -7 : 0; const pos = swing(mo); const es = mo.l.map((q, i) => { const nx = mo.l[i + 1], l = q + up, raise = mode === 'min' && mod(l, 7) === 6 && nx === q + 1, t = pos[i], d = (pos[i + 1] ?? 12) - t; return { t, d, ps: [{ l, p: at(l, M.scale[mod(l, 7)] + (raise ? 1 : 0)) }], beats: [Math.floor(t / 6)], lead: true, first: i === 0 }; }); es[0].slurOn = true; es[es.length - 1].slurOff = true;
    const low = es.map(e => ({ ...e, ps: e.ps.map(x => ({ l: x.l - 7, p: x.p - 12 })) })); return { n: 2, U: SONG, parts: [{ staff: 'hi', stem: 0, es }, { staff: 'lo', stem: 1, es: [{ t: 0, d: 12, ps: [], beats: [0] }] }, { staff: 'lo', stem: -1, es: low }], notes: [...es, ...low].map((e, i) => ({ t: e.t, d: e.d, len: e.d * (e.slurOff ? .85 : .98), p: e.ps[0].p, staff: i < es.length ? 'hi' : 'lo', lead: true, vel: .62, bass: i >= es.length })) }; }
  // four laps: theme, running, shadowed, full; then round again
  const TINTS = [0, 0, 1, 0, 1, 0, 0, 1], lapsOf = n => (n < 20 ? 12 : n < 44 ? 8 : 4); // short loops need more ways round
  const store = [], tintOf = (p, v) => (p.ch.length > 160 ? 0 : TINTS[v % 8]), seek = (h, style, v) => store.find(x => x.h === h && x.style === style && x.v === v), keep = a => { a.notes = sounding(a); a.clock = clock(a); store.unshift(a); if (store.length > 60) store.pop(); return a; };
  const earlier = (p, D, mode, style, v) => { const near = Array.from({ length: Math.min(v, 2) }, (_, i) => get(p, D, mode, style, v - 1 - i)), theme = v ? get(p, D, mode, style, 0) : null; return [near, theme, theme ? theme.ph : undefined]; };
  function get(p, D, mode = 'min', style = 'flow', v = 0) { const h = Voices.harmonise(p, D, mode, tintOf(p, v)); return seek(h, style, v) || keep(style === 'chorale' ? chorale(h, v) : flow(h, v, ...earlier(p, D, mode, style, v))); }
  // the same, a phrase at a time: call it until it says true
  function prepare(p, D, mode, style, v) { let g = null, h = null; return () => { if (!h) { h = Voices.harmonise(p, D, mode, tintOf(p, v)); return false; } if (style !== 'flow' || seek(h, style, v)) { get(p, D, mode, style, v); return true; } g = g || compose(h, v, ...earlier(p, D, mode, style, v)); const r = g.next(); if (r.done) keep(r.value); return r.done; }; }

  // ---- names and keys
  const L7 = ['C', 'D', 'E', 'F', 'G', 'A', 'B'], N7 = [0, 2, 4, 5, 7, 9, 11], ACC = { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' };
  const KEYS = { // keynote nearest the middle D: [semitones from D4, letter, fifths]
    min: { 'G♯': [-6, 4, 5], A: [-5, 5, 0], 'B♭': [-4, 6, -5], B: [-3, 6, 2], C: [-2, 0, -3], 'C♯': [-1, 0, 4], D: [0, 1, -1], 'E♭': [1, 2, -6], E: [2, 2, 1], F: [3, 3, -4], 'F♯': [4, 3, 3], G: [5, 4, -2] },
    maj: { 'A♭': [-6, 5, -4], A: [-5, 5, 3], 'B♭': [-4, 6, -2], B: [-3, 6, 5], C: [-2, 0, 0], 'D♭': [-1, 1, -5], D: [0, 1, 2], 'E♭': [1, 2, -3], E: [2, 2, 4], F: [3, 3, -1], 'F♯': [4, 3, 6], G: [5, 4, 1] } };
  // a discriminant's own key: the t of its river's loop, heard as a frequency ratio above D with the octaves dropped
  const ownKey = (D, mode) => { const t = Core.loop(D), cut = Math.max(0, t.toString(2).length - 50), st = mod(Math.round(12 * (Math.log2(Number(t >> BigInt(cut))) + cut)) + 6, 12) - 6; return Object.keys(KEYS[mode]).find(k => KEYS[mode][k][0] === st); };
  function spell(x, key, mode) { const [k, let0] = KEYS[mode][key], midi = 62 + k + x.p, base = 62 + k, oct0 = Math.round((base - N7[let0]) / 12), n = oct0 * 7 + let0 + x.l, step = mod(n, 7), oct = Math.floor(n / 7), alter = midi - (12 * oct + N7[step]); return { step: L7[step], oct: oct - 1, alter, midi }; }
  const nameOf = (x, key, mode) => { const s = spell(x, key, mode); return s.step + ACC[s.alter]; };
  function chordName(set, key, mode, plain) { const c = set.c, root = pitch(at(c.r, c.pc[0]), c), q = [1, 2, 3].map(j => mod((c.pc[j] ?? 0) - c.pc[0], 12)); let t = q[0] === 4 ? '' : q[1] === 6 ? (c.seventh ? (q[2] === 9 ? '°7' : 'ø7') : '°') : 'm'; if (c.seventh && q[1] !== 6) t += '7'; const s = nameOf(root, key, mode) + t; return plain || !set.inv ? s : s + '/' + nameOf(pitch(set.v[0], c), key, mode); }
  return { ownKey, get, prepare, when, LAPS, lapsOf, opening, flow, chorale, KEYS, spell, nameOf, chordName, kindOf, pitch, frame };
})();
if (typeof module !== 'undefined') module.exports = Arrange;
