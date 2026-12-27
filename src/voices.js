// Four voices for a river. The river gives the tune: red numbers are the top voice, blue numbers the bass,
// counted in steps of the scale from the keynote. The other voices, and whether a sixth or seventh step is
// raised, come from a search over whole progressions, in the manner of a chorale.
"use strict";
const Voices = (() => {
  const mod = (a, m) => ((a % m) + m) % m;
  // chord: semitones above the keynote, and the scale step (0-6) of its root
  const MIN = { i: [[0, 3, 7], 0], 'ii°': [[2, 5, 8], 1], III: [[3, 7, 10], 2], iv: [[5, 8, 0], 3], V: [[7, 11, 2], 4], V7: [[7, 11, 2, 5], 4], VI: [[8, 0, 3], 5], VII: [[10, 2, 5], 6], 'vii°7': [[11, 2, 5, 8], 6], 'V7/iv': [[0, 4, 7, 10], 0], 'V7/III': [[10, 2, 5, 8], 6], 'V7/V': [[2, 6, 9, 0], 1], IV: [[5, 9, 0], 3], N: [[1, 5, 8], 1], 'ii°7': [[2, 5, 8, 0], 1] };
  const MAJ = { I: [[0, 4, 7], 0], ii: [[2, 5, 9], 1], ii7: [[2, 5, 9, 0], 1], iii: [[4, 7, 11], 2], IV: [[5, 9, 0], 3], V: [[7, 11, 2], 4], V7: [[7, 11, 2, 5], 4], vi: [[9, 0, 4], 5], 'vii°': [[11, 2, 5], 6], 'V7/V': [[2, 6, 9, 0], 1], 'V7/vi': [[4, 8, 11, 2], 2], 'V7/ii': [[9, 1, 4, 7], 5], 'V7/IV': [[0, 4, 7, 10], 0] };
  const GO = { I: {}, i: {}, ii: { V: 0, V7: 0, 'vii°': .6, I: 2.2, 'V7/V': .5 }, ii7: { V: 0, V7: 0, I: 2.4 }, 'ii°': { V: 0, V7: 0, 'vii°7': .5, i: 2.2 }, 'ii°7': { V: 0, V7: 0, i: 2.4, 'vii°7': .5 }, iii: { vi: 0, IV: .4, ii: 1.4 }, III: { VI: .1, iv: .4, VII: .8, 'ii°': .9, 'ii°7': .9, i: 1.4 }, IV: { V: 0, V7: .1, I: .6, ii: .4, 'vii°': .7, 'V7/V': .6, i: .9, VII: .8 }, iv: { V: 0, V7: 0, i: .6, 'ii°': .4, 'ii°7': .4, 'vii°7': .4, VII: .9 },
    V: { I: 0, i: 0, vi: .7, VI: .7, V7: .4 }, V7: { I: 0, i: 0, vi: .8, VI: .8 }, vi: { ii: 0, ii7: .1, IV: .1, V: .7, V7: .9, iii: 1.2, 'V7/V': .3, 'V7/ii': .8, I: 1.6 }, VI: { 'ii°': 0, 'ii°7': 0, iv: .1, V: .6, V7: .7, III: .9, N: .6, VII: 1, i: 1.6 }, VII: { III: 0, i: 1, V: .9, VI: 1.2, 'V7/III': .4 }, 'vii°': { I: 0, V7: .8 }, 'vii°7': { i: 0, V7: .8 },
    'V7/V': { V: 0, V7: .2 }, 'V7/vi': { vi: 0, IV: 1.2 }, 'V7/ii': { ii: 0, ii7: .3 }, 'V7/IV': { IV: 0 }, 'V7/iv': { iv: 0, IV: .8 }, 'V7/III': { III: 0, i: 2 }, N: { V: .1, V7: .1, 'vii°7': .3 } };
  // plain triads are home ground; a chord with a dissonance in it is a guest, and must move on at once
  const BASE = { I: 0, i: 0, V: .1, IV: .15, iv: .15, ii: .3, ii7: 1.2, 'ii°': .9, 'ii°7': 1.5, vi: .2, VI: .15, V7: .6, iii: .8, III: .25, VII: .35, 'vii°': 1.2, 'vii°7': 1.7, 'V7/V': 1.6, 'V7/vi': 1.6, 'V7/ii': 1.6, 'V7/IV': 1.6, 'V7/iv': 1.5, 'V7/III': 1.2, N: 1.8 };
  const make = (T, home, scale) => { const C = {}; for (const n in T) { const [pc, r] = T[n], step = new Map(pc.map((p, j) => [(r + 2 * j) % 7, p])); C[n] = { n, pc, r, step, seventh: pc.length > 3, dim: n.startsWith('vii'), lead: n === 'V' || n === 'V7' || n.startsWith('vii') ? 11 : n.startsWith('V7/') ? pc[1] : -1, sev: pc.length > 3 ? pc[3] : -1, rough: pc.length > 3 || n.includes('°') }; } return { C, home, scale }; };
  const MODE = { min: make(MIN, 'i', [0, 2, 3, 5, 7, 8, 10]), maj: make(MAJ, 'I', [0, 2, 4, 5, 7, 9, 11]) };
  // a pitch is a scale position l (0 = the keynote in the middle, 7 = an octave up) with a semitone height p
  const at = (l, pc) => 12 * Math.floor(l / 7) + pc, natural = (l, M) => at(l, M.scale[mod(l, 7)]);

  // every way to set one river note: [bass, tenor, alto, top] as semitones from the middle keynote
  const sets = new Map();
  function settings(hand, l, mode) {
    const id = mode + hand + l; if (sets.has(id)) return sets.get(id); const M = MODE[mode], out = [];
    for (const n in M.C) {
      const c = M.C[n], pc = c.step.get(mod(l, 7)); if (pc === undefined) continue; const bent = pc !== M.scale[mod(l, 7)] && !(mode === 'min' && mod(l, 7) > 4 && pc === M.scale[mod(l, 7)] + 1) ? 1.3 : 0;
      const g = at(l, pc), tones = []; for (let q = -31; q <= 26; q++) if (c.pc.includes(mod(q, 12))) tones.push(q);
      const tops = hand === 'hi' ? [g] : tones.filter(q => q >= Math.max(2, g + 11) && q <= 21), basses = hand === 'lo' ? [g] : tones.filter(q => q >= -26 && q <= Math.min(-2, g - 9)), here = [];
      for (const b of basses) {
        const inv = c.pc.indexOf(mod(b, 12)), home = n === M.home; let c1 = BASE[n] + bent; if (inv === 1) c1 += .3; if (inv === 2) c1 += c.seventh ? .7 : home ? 1.4 : n === 'V' ? 1.7 : 3; if (inv === 3) c1 += .7; if (n === 'vii°' && inv === 0) c1 += 2; if (n === 'ii°' && inv === 0) c1 += 1.2; if (n === 'N' && inv !== 1) c1 += 1; if (b < -23) c1 += .3; if (b > -5 && hand === 'hi') c1 += .5;
        for (const s of tops) { const c2 = c1 + (hand === 'lo' && (s > 17 || s < 5) ? .4 : 0);
          for (const t of tones) { if (t < Math.max(b, -17) || t > 7 && hand === 'hi' || t > 12 || t > s - 3 || (t - b > 19)) continue;
            for (const a of tones) { if (a < Math.max(t, s - 12) || a >= s || a > t + 12 || a > 16) continue;
              const r = [b, t, a, s].map(q => mod(q, 12)), cnt = x => r.filter(y => y === x).length; let k = c2;
              if (!cnt(c.pc[1])) continue; if (c.seventh && !cnt(c.pc[3])) continue; if (!cnt(c.pc[0])) k += c.dim ? 9 : 3; if (!cnt(c.pc[2])) k += c.seventh || home ? .6 : 1.4;
              if (c.lead >= 0 && cnt(c.lead) > 1) continue; if (c.seventh && cnt(c.pc[3]) > 1) continue; if (!c.seventh && cnt(c.pc[1]) > 1 && !c.dim) k += .8; if (t - b < 3 && b < -12) k += 1; if (t === b) k += 1; if (a === t) k += .7; if (a - t < 3 && a !== t) k += .2;
              here.push({ c, n, inv, v: [b, t, a, s], k, g, r }); } } } }
      here.sort((x, y) => x.k - y.k); out.push(...here.slice(0, 90));
    }
    out.sort((x, y) => x.k - y.k); sets.set(id, out); return out;
  }
  const mt = [0, .04, .08, .14, .2, .3, 1.1, .5, .8, .95, 1.6, 2.4, 1]; // a melodic step in the bass
  const REL = [[3, 4], [8, 9], [10, 11]];
  function link(P, Q, home, cap = 1e9) { // the cost of going from one setting to the next; gives up past the cap
    const o = P.v, v = Q.v; let c = 0;
    if (P.n === Q.n) c += v[3] === o[3] && v[0] === o[0] ? 1.5 : .75; else c += P.n === home ? 0 : GO[P.n][Q.n] ?? 3;
    if (P.n === home && P.inv === 2) c += Q.n[0] === 'V' && Q.n.length < 3 && v[0] === o[0] ? -1.2 : 2; else if (P.inv === 2 && !P.c.seventh && Math.abs(v[0] - o[0]) > 2) c += 1.5;
    if (P.c.rough && Q.c.rough) c += P.n === Q.n ? 2.2 : 1; else if (P.c.rough && (GO[P.n][Q.n] ?? 3) > .4) c += 1; if (P.c.rough && P.n === Q.n) c += .5;
    if (Q.inv === 2 && !Q.c.seventh && Math.abs(v[0] - o[0]) > 4) c += .8;
    const d0 = v[0] - o[0], d1 = v[1] - o[1], d2 = v[2] - o[2], db = Math.abs(d0), e1 = Math.abs(d1), e2 = Math.abs(d2); c += db > 12 ? 2.6 : mt[db]; c += (e1 + e2) * .11; if (e1 > 7 || e2 > 7) c += 1.5; if (c >= cap) return 1e9;
    for (let i = 0; i < 3; i++) { const x = v[i] - o[i]; if (!x) continue; for (let j = i + 1; j < 4; j++) { const q = (v[j] - v[i]) % 12; if (q !== 0 && q !== 7) continue; const y = v[j] - o[j]; if (!y) continue; if ((o[j] - o[i]) % 12 === q) { c += x * y > 0 || i === 0 && j === 3 ? 9 : 5; if (c >= cap) return 1e9; } else if (i === 0 && j === 3 && x * y > 0 && Math.abs(y) > 2) c += .7; } }
    for (let i = 0; i < 3; i++) { if (v[i + 1] < o[i]) c += 1; if (v[i] > o[i + 1]) c += 1; }
    const A = P.r, B = Q.r, other = P.n !== Q.n;
    for (let i = 0; i < 4; i++) { const d = v[i] - o[i], r = A[i]; if (i && i < 3 && (d === 6 || d === -6 || (d === 3 || d === -3) && (r === 8 && B[i] === 11 || r === 11 && B[i] === 8))) c += 1;
      if (other) { if (r === P.c.lead && d !== 1 && d !== 0) c += (i === 3 ? .8 : i === 0 ? 1.2 : 1.8); if (r === P.c.sev && d !== 0 && !(d < 0 && d > -3)) c += 1.8; } }
    if (other) for (const [x, y] of REL) for (let i = 0; i < 4; i++) { const q = A[i] === x ? y : A[i] === y ? x : -1; if (q >= 0 && B[i] !== q && (B[0] === q || B[1] === q || B[2] === q || B[3] === q)) { c += .5; break; } } // false relations
    return c;
  }
  const isPrime = n => { n = Math.abs(n); if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; };

  // how a river number becomes a scale position: doublings, squeezed so that a family fits under two hands
  const span = D => Math.min(1, 1.85 / Math.log2(Math.max(4, Number(D < 0n ? -D : D) / 4)));
  const position = (n, D) => { const v = Number(n); return v ? Math.sign(v) * Math.min(14, Math.round(7 * Math.log2(Math.abs(v)) * span(D))) || 0 : 0; };

  // the family's motif: one step of the tune for each of the first primes. Up if some river of the family touches the
  // prime or its negative, down if none can, and a longer note if the prime divides the discriminant.
  const PRIMES = [2, 3, 5, 7, 11], LEAP = [1, 2, 1, 3, 1];
  function character(D, p) { D = Number(D); if (p === 2) return D % 2 === 0 ? 0 : D % 8 === 1 ? 1 : -1; const r = D % p; if (!r) return 0; for (let x = 1; x < p; x++) if (x * x % p === r) return 1; return -1; }
  function motif(D) { const signs = PRIMES.map(p => character(D, p)), l = [0], d = [1]; signs.forEach((s, i) => { if (s) { l.push(l[l.length - 1] + s * LEAP[i]); d.push(1); } else d[d.length - 1]++; }); while (l.length < 4) { l.push(l[l.length - 1] + (l.length % 2 ? 1 : -2)); d.push(1); } let left = 8 - d.reduce((a, b) => a + b, 0); const long = Number(D) % 3, at = long === 0 ? 0 : long === 1 ? l.length - 1 : l.length >> 1; while (left-- > 0) d[at]++; return { signs, l, d }; }

  // bars for a loop of n beats
  function barsOf(n) { if (n % 4 === 0) return Array(n / 4).fill(4); if (n % 3 === 0) return Array(n / 3).fill(3); if (n < 6) return [n]; const b = [0, 3, 2, 1][n % 4]; if (4 * Math.floor((n - 3 * b) / 4) + 3 * b !== n || n < 3 * b) return [n]; return [...Array((n - 3 * b) / 4).fill(4), ...Array(b).fill(3)]; }
  // where the music comes home: the number nearest zero that fits the keynote chord
  function homeOf(p, D) {
    const n = p.ch.length, val = i => p[p.ch[i]][i], a = x => (x < 0n ? -x : x), pos = Array.from({ length: n }, (_, i) => mod(position(val(i), D), 7)); let best = -1;
    const less = (i, j) => { for (const f of [k => (pos[k] === 0 || pos[k] === 2 || pos[k] === 4 ? 0n : 1n), k => a(val(k))]) if (f(i) !== f(j)) return f(i) < f(j); for (let k = 0; k < n; k++) { const x = (i + k) % n, y = (j + k) % n; for (const h of ['hi', 'lo']) if (p[h][x] !== p[h][y]) return p[h][x] > p[h][y]; if (p.ch[x] !== p.ch[y]) return p.ch[x] === 'hi'; } return false; };
    for (let i = 0; i < n; i++) if (best < 0 || less(i, best)) best = i; return best;
  }
  // the whole loop, found together so that it closes on itself with a cadence
  // neighbouring numbers that round to one note become a single longer note: k numbers in so many beats
  const beatsFor = k => (k < 3 ? 1 : k < 5 ? 2 : k < 8 ? 3 : 4);
  const TINT = [{}, { VI: -.35, iv: -.25, N: -1.5, 'ii°7': -.8, 'V7/iv': -.8, 'vii°7': -.7, III: .35, VII: .45, vi: -.4, iii: -.4, ii: -.2, 'V7/vi': -.7, 'V7/ii': -.5, I: .2, i: .2 }]; // the second is for the shadowed variation
  const memo = [];
  function harmonise(p, D, mode = 'min', tint = 0) {
    const n = p.ch.length, sig = tint + mode + D + p.ch.join('') + p.hi.join() + p.lo.join(), hit = memo.find(m => m.sig === sig); if (hit) return hit;
    const M = MODE[mode], h0 = homeOf(p, D), ev = [], slots = []; // slots: when, in quarters of a beat, each river number arrives
    for (let k = 0; k < n;) {
      const at0 = (h0 + k) % n, hand = p.ch[at0], o = hand === 'hi' ? 'lo' : 'hi', l = position(p[hand][at0], D); let m = 1; while (k + m < n && k > 0 && m < 16) { const j = (h0 + k + m) % n; if (p.ch[j] !== hand || position(p[hand][j], D) !== l) break; m++; }
      const B = beatsFor(m), b0 = ev.length; for (let j = 0; j < m; j++) slots.push(4 * b0 + Math.floor(4 * B * j / m)); for (let b = 0; b < B; b++) ev.push({ i: (h0 + k + Math.floor(m * b / B)) % n, hand, n: p[hand][at0], l, held: natural(position(p[o][at0], D), M), free: b > 0, size: m, beats: B, b }); k += m;
    }
    const N = ev.length, bars = barsOf(N), strong = new Set(), firsts = new Set(); let q = 0; for (const b of bars) { firsts.add(q); strong.add(q); if (b === 4) strong.add(q + 2); q += b; }
    const width = N > 260 ? 14 : N > 90 ? 20 : 32, bias = TINT[tint]; let best = null, bc = 1e9;
    const own = (e, x, k) => { let c = x.k + (bias[x.n] || 0); if (e.hand === 'hi') { const d = Math.abs(x.v[0] - e.held); c += d === 0 ? -.35 : Math.min(.8, d * .03); } else { const d = Math.abs(x.v[3] - e.held); c += d === 0 ? -.45 : Math.min(1, d * .06); } if (strong.has(k) && x.n === M.home && x.inv === 2) c -= .6; if (firsts.has(k) && x.n === M.home && x.inv === 0) c -= .3; return c; };
    const pools = ev.map((e, k) => (e.free ? [-3, -2, -1, 1, 2, 3].filter(d => (e.hand === 'hi' ? e.l + d >= 0 && e.l + d < 16 : e.l + d <= 0 && e.l + d > -15)).flatMap(d => settings(e.hand, e.l + d, mode).slice(0, 60).map(x => [x, own(e, x, k) + .06 * Math.abs(d) + (e.b === e.beats - 1 && Math.abs(d) > 2 ? .2 : 0)])) : settings(e.hand, e.l, mode).map(x => [x, own(e, x, k)])).sort((a, b) => a[1] - b[1]).slice(0, e.free ? 170 : 120));
    const first = pools[0].filter(([x]) => x.n === M.home && x.inv !== 2).slice(0, N > 40 ? 1 : 3), starts = first.length ? first : pools[0].slice(0, 3);
    for (const [s, sc] of starts) {
      let beam = [{ x: s, c: sc, prev: null }];
      for (let k = 1; k <= N; k++) {
        const next = [], pool = k === N ? [[s, 0]] : pools[k], barline = firsts.has(k % N), e = ev[k % N], le = e.hand === 'hi' ? 3 : 0, stay = k < N && ev[k - 1].hand === e.hand;
        for (const [x, xc] of pool) { let b = null, m = 1e9; for (const y of beam) { if (y.c + xc >= m + 1.2) break; let c = y.c + xc + link(y.x, x, M.home, m - y.c - xc + 1); if (stay && y.x.v[le] === x.v[le]) c += 3; if (x.n === M.home && x.inv === 0 && y.x.n[0] === 'V' && y.x.n.length < 3 && y.x.inv === 0) c -= barline ? .9 : .2; if (barline && x.n === y.x.n) c += .4; if (y.prev && x.n === y.x.n && x.n === y.prev.x.n) c += 1.4; if (k === N && !(y.x.n[0] === 'V' && y.x.n.length < 3 || y.x.n.startsWith('vii'))) c += 2.5; const z = y.prev; if (z && x.n === z.x.n && x.v[0] === z.x.v[0] && x.v[3] === z.x.v[3]) c += .6; if (z && z.prev && x.n === z.prev.x.n && y.x.n === z.prev.prev?.x.n) c += .4; if (c < m) { m = c; b = y; } } if (b) next.push({ x, c: m, prev: b }); }
        next.sort((a, b) => a.c - b.c); beam = next.slice(0, width);
      }
      if (beam[0] && beam[0].c < bc) { bc = beam[0].c; best = beam[0].prev; }
    }
    const v = []; for (let b = best; b; b = b.prev) v.unshift(b.x); if (N === 1) v.splice(0, v.length, starts[0][0]);
    const r = { sig, mode, M, D, home: h0, bars, slots, ev: ev.map((e, k) => ({ ...e, set: v[k] })), cost: bc / N }; memo.unshift(r); if (memo.length > 60) memo.pop(); return r;
  }
  // one note at a time, for walking by hand
  function walker(mode = 'min') { let last = null; const M = MODE[mode]; return { last: () => last, next(n, D) { const v = Number(n), hand = v > 0 ? 'hi' : 'lo', l = position(n, D); let b = null, m = 1e9; for (const x of settings(hand, l, mode)) { if (x.k >= m) break; const c = x.k + (last ? link(last, x, M.home) : x.n === M.home ? 0 : 2); if (c < m) { m = c; b = x; } } return (last = b); } }; }
  return { PRIMES, motif, character, beatsFor, MODE, position, natural, settings, harmonise, walker, barsOf, homeOf, isPrime, link, at, mod, span };
})();
if (typeof module !== 'undefined') module.exports = Voices;
