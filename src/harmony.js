// Chords for a river. White-key triads only, chosen by a rule that commutes with playing
// backwards and with swapping the hands, so the harmony keeps every symmetry of the piece.
// Degrees count white keys up from D: 0 D, 1 E, 2 F, 3 G, 4 A, 5 B, 6 C.
"use strict";
const Harmony = (() => {
  const NAMES = ['Dm', 'Em', 'F', 'G', 'Am', 'B°', 'C'], SEMI = [0, 2, 3, 5, 7, 9, 10];
  const mod = (a, m) => ((a % m) + m) % m, tones = r => [r, (r + 2) % 7, (r + 4) % 7];
  const mirror = r => mod(3 - r, 7); // reflection about D swaps major and minor: Dm-G, Em-F, Am-C
  const degree = semi => { const k = SEMI.indexOf(mod(Math.round(semi), 12)); return k; };
  const has = (r, d) => { const k = mod(d - r, 7); return k === 0 || k === 2 || k === 4; };
  // how a triad sits on a held note, read upwards for the right hand and downwards for the left
  const rank = (r, held, hand) => (hand === 'hi' ? mod(held - r, 7) : mod(r + 4 - held, 7));
  function fit(r, notes, held, heldW) { let s = r === 5 ? -1.1 : 0; for (const d of notes) s += has(r, d) ? .5 : -.22; if (held !== null) s += has(r, held) ? heldW : -.3 * heldW; return s; }
  const link = (a, b, n, m) => (a === b ? (m === 1 ? 1.5 : n <= 4 ? .9 : -.9) : [3, 4].includes(mod(a - b, 7)) ? .4 : [2, 5].includes(mod(a - b, 7)) ? .15 : 0);
  // piece -> [{at, len, chord}], cyclic; pitchOf gives semitones from D4
  function chords(p, pitchOf) {
    const n = p.hi.length, deg = { hi: p.hi.map(v => degree(pitchOf(v))), lo: p.lo.map(v => degree(pitchOf(v))) }, runs = [];
    let s0 = 0; while (s0 < n && p.ch[s0] === p.ch[mod(s0 - 1, n)]) s0++; if (s0 === n) s0 = 0;
    for (let i = 0; i < n;) { const a = (s0 + i) % n, h = p.ch[a]; let k = 1; while (i + k < n && p.ch[(a + k) % n] === h) k++; runs.push([a, k, h]); i += k; }
    const parts = []; // long runs change chord about every four notes, cut the same way from either end
    for (const [a, k, h] of runs) { let m = Math.max(1, Math.round(k / 4.4)); if (m % 2 === 0 && k % 2) m++; const cut = []; for (let i = 0; i <= m; i++) cut.push(i * 2 <= m ? Math.floor(i * k / m) : k - Math.floor((m - i) * k / m)); for (let i = 0; i < m; i++) if (cut[i + 1] > cut[i]) parts.push({ at: (a + cut[i]) % n, len: cut[i + 1] - cut[i], hand: h }); }
    for (const q of parts) { const o = q.hand === 'hi' ? 'lo' : 'hi'; q.notes = []; for (let j = 0; j < q.len; j++) q.notes.push(deg[q.hand][(q.at + j) % n], deg[q.hand][mod(q.at + j - 1, n)]); // the note arrived at and the one left, so both directions agree
      q.held = deg[o][q.at]; q.other = o; }
    const N = parts.length, base = parts.map((q, i) => { const near = [parts[mod(i - 1, N)], parts[(i + 1) % N]]; return [0, 1, 2, 3, 4, 5, 6].map(r => fit(r, q.notes, q.held, 1.3) + (N > 2 ? .12 * (fit(r, near[0].notes, null, 0) + fit(r, near[1].notes, null, 0)) : 0)); });
    const best = (i, f) => { const q = parts[i]; let b = -1, bs = -1e9; for (let r = 0; r < 7; r++) { const s = f(r) - 1e-4 * rank(r, q.held, q.other); if (s > bs + 1e-9) { bs = s; b = r; } } return b; };
    let cur = parts.map((_, i) => best(i, r => base[i][r])), top = null, topS = -1e9;
    for (let it = 0; it < 6; it++) { // every part reconsiders at once, so no direction is favoured
      let tot = 0; cur.forEach((r, i) => { tot += base[i][r] + (N > 1 ? link(r, cur[(i + 1) % N], parts[i].len + parts[(i + 1) % N].len, Math.min(parts[i].len, parts[(i + 1) % N].len)) : 0); }); if (tot > topS + 1e-9) { topS = tot; top = cur; }
      if (N < 2) break; const was = cur; cur = parts.map((q, i) => best(i, r => base[i][r] + .7 * (link(r, was[mod(i - 1, N)], q.len + parts[mod(i - 1, N)].len, Math.min(q.len, parts[mod(i - 1, N)].len)) + link(r, was[(i + 1) % N], q.len + parts[(i + 1) % N].len, Math.min(q.len, parts[(i + 1) % N].len)))));
    }
    return parts.map((q, i) => ({ at: q.at, len: q.len, chord: top[i] })).sort((a, b) => a.at - b.at);
  }
  // the triad that best fits a handful of numbers, for walking by hand
  function around(semis, handOfFirst) { const d = semis.map(degree); let b = 0, bs = -1e9; for (let r = 0; r < 7; r++) { const s = fit(r, d.slice(1), d[0], 1.4) - 1e-4 * rank(r, d[0], handOfFirst); if (s > bs) { bs = s; b = r; } } return b; }
  // four notes close around D4, and a bass root; semitones from D4
  function voicing(r) { const t = tones(r).map(d => SEMI[d]), mid = []; for (let s = -7; s <= 7; s++) if (t.includes(mod(s, 12))) mid.push(s); return { mid, bass: [-12, -10, -9, -19, -17, -15, -14][r] }; }
  return { NAMES, mirror, chords, around, voicing, tones, has, degree };
})();
if (typeof module !== 'undefined') module.exports = Harmony;
