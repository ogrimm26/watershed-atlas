// Watershed: exact arithmetic on Conway's topograph. Everything here is BigInt.
// A Frame is a directed edge of the tree: region u on the left, v on the right,
// and the form written in that basis, f(p·u + q·v) = a p² + h p q + b q².
"use strict";
const Core = (() => {
  const B = BigInt, abs = n => (n < 0n ? -n : n), sgn = n => (n > 0n ? 1 : n < 0n ? -1 : 0);
  const mod = (n, m) => ((n % m) + m) % m;
  const gcd = (a, b) => { a = abs(a); b = abs(b); while (b) [a, b] = [b, a % b]; return a; };
  function isqrt(n) { if (n < 2n) return n; let x = B(Math.floor(Math.sqrt(Number(n)))); while (x * x > n) x--; while ((x + 1n) * (x + 1n) <= n) x++; return x; }
  const add = (p, q) => [p[0] + q[0], p[1] + q[1]], neg = p => [-p[0], -p[1]];

  const frame = (a, h, b, u = [1n, 0n], v = [0n, 1n]) => ({ a: B(a), h: B(h), b: B(b), u, v });
  const L = f => ({ a: f.a, h: 2n * f.a + f.h, b: f.a + f.h + f.b, u: f.u, v: add(f.u, f.v) });
  const R = f => ({ a: f.a + f.h + f.b, h: f.h + 2n * f.b, b: f.b, u: add(f.u, f.v), v: f.v });
  const T = f => ({ a: f.b, h: -f.h, b: f.a, u: f.v, v: neg(f.u) });
  const back = f => { // undo a step: the edge behind on the left or right (turn, step, turn)
    return { L: T(R(T(f))), R: T(L(T(f))) };
  };
  const ahead = f => f.a + f.h + f.b, behind = f => f.a - f.h + f.b;
  const disc = f => f.h * f.h - 4n * f.a * f.b;
  const walk = (f, word) => { for (const c of word) f = c === 'L' ? L(f) : c === 'R' ? R(f) : T(f); return f; };
  const key = v => { const n = v[0] < 0n || (v[0] === 0n && v[1] < 0n); return n ? `${-v[0]},${-v[1]}` : `${v[0]},${v[1]}`; };
  const same = (f, g) => f.a === g.a && f.h === g.h && f.b === g.b;
  const onRiver = f => (f.a > 0n && f.b < 0n) || (f.a < 0n && f.b > 0n);
  // the unique way on along the river; null at a lake
  const riverTurn = f => { const s = ahead(f); if (s === 0n) return null;
    if (f.a === 0n) return sgn(s) === sgn(f.b) ? 'L' : 'R'; // along a lake shore until the river leaves it
    if (f.b === 0n) return sgn(s) === sgn(f.a) ? 'R' : 'L';
    if (!onRiver(f)) return null; return sgn(f.a) !== sgn(s) ? 'L' : 'R'; };
  const riverStep = f => { const t = riverTurn(f); return t && (t === 'L' ? L(f) : R(f)); };

  // Walk downhill to the river (D>0 not a square) or the well (D<0). Returns {f, word}.
  function descend(f) {
    let word = ''; const D = disc(f);
    for (let i = 0; i < 100000; i++) {
      if (D > 0n && (onRiver(f) || f.a === 0n || f.b === 0n)) return { f, word };
      const s = ahead(f), d = behind(f);
      if (D <= 0n && f.h === 0n) return { f, word };
      if (abs(d) < abs(s)) { f = T(f); word += 'T'; }
      // forward is now the downhill side; ahead has replaced the larger neighbour
      const p = ahead(f);
      if (D > 0n && sgn(p) !== sgn(f.a)) { f = L(f); word += 'L'; continue; }
      if (abs(p) >= abs(f.a) && abs(p) >= abs(f.b)) return { f, word };
      if (abs(f.a) > abs(f.b)) { f = R(f); word += 'R'; } else { f = L(f); word += 'L'; }
    }
    throw new Error('descend');
  }
  // Point the walker so that the positive bank is on the left.
  const positiveLeft = f => (f.a > 0n ? f : T(f));

  // The whole river of a form as a cycle of edges, positive bank on the left.
  function river(f, cap = 200000) {
    f = positiveLeft(descend(f).f); const st = [f]; let g = f, word = '';
    for (let i = 0; i < cap; i++) {
      const t = riverTurn(g); if (!t) return null;
      g = t === 'L' ? L(g) : R(g); word += t;
      if (same(g, f)) return { edges: st, word, end: g };
      st.push(g);
    }
    throw new Error('river cap');
  }
  const cmp = (f, g) => (f.a !== g.a ? (f.a < g.a ? -1 : 1) : f.h !== g.h ? (f.h < g.h ? -1 : 1) : f.b < g.b ? -1 : f.b > g.b ? 1 : 0);
  // canonical name of a proper class: the least edge on its river (D>0) or Gauss reduced form (D<0)
  function canon(f) {
    const D = disc(f);
    if (D > 0n) { let m = null; for (const e of river(f).edges) if (!m || cmp(e, m) < 0) m = e; return { a: m.a, h: m.h, b: m.b }; }
    let a = f.a, h = f.h, b = f.b;
    for (;;) {
      if (a > b) { [a, b] = [b, a]; h = -h; }
      const k = (a - h) >= 0n ? (a - h) / (2n * a) : -((h - a + 2n * a - 1n) / (2n * a));
      b = a * k * k + h * k + b; h = h + 2n * a * k; // now -a < h <= a
      if (a < b || (a === b && h >= 0n)) return { a, h, b };
      if (a === b) h = -h;
    }
  }
  const cid = c => `${c.a},${c.h},${c.b}`;
  const id = f => cid(canon(f));

  // Every primitive proper class of non-square discriminant D>0, as rivers.
  function classes(Dn) {
    const D = B(Dn), s = isqrt(D), seen = new Set(), out = [];
    if (s * s === D || mod(D, 4n) > 1n) return [];
    for (let h = -s; h <= s; h++) {
      if (mod(h - D, 2n)) continue;
      const m = (D - h * h) / 4n; // a·(-b)
      for (let a = 1n; a * a <= m; a++) if (m % a === 0n) for (const x of a * a === m ? [a] : [a, m / a]) {
        const b = -(m / x); if (gcd(gcd(x, h), b) !== 1n) continue;
        const f = frame(x, h, b); if (seen.has(cid(f))) continue;
        const r = river(f); let best = null;
        for (const e of r.edges) { seen.add(cid(e)); if (!best || cmp(e, best) < 0) best = e; }
        out.push({ form: { a: best.a, h: best.h, b: best.b }, id: cid(best), len: r.edges.length });
      }
    }
    return out;
  }
  const principal = D => { D = B(D); const h = mod(D, 2n); return frame(1n, h, (h * h - D) / 4n); };
  const inverse = f => frame(f.a, -f.h, f.b);
  const flip = f => frame(-f.a, f.h, -f.b);        // times J, the class of the different
  function egcd(a, b) { let [r0, r1, s0, s1, t0, t1] = [a, b, 1n, 0n, 0n, 1n]; while (r1) { const q = r0 / r1;[r0, r1] = [r1, r0 - q * r1];[s0, s1] = [s1, s0 - q * s1];[t0, t1] = [t1, t0 - q * t1]; } return r0 < 0n ? [-r0, -s0, -t0] : [r0, s0, t0]; }
  // Gauss composition by Dirichlet's united forms
  function compose(f, g) {
    const D = disc(f); let { a: a1, h: b1 } = f, { a: a2, h: b2 } = g;
    const s = (b1 + b2) / 2n;
    const [d1, x1, y1] = egcd(a1, a2), [d, x2, z] = egcd(d1, s);
    const x = x1 * x2, y = y1 * x2; // x a1 + y a2 + z s = d
    const a3 = (a1 * a2) / (d * d);
    let b3 = mod((x * a1 * b2 + y * a2 * b1 + z * ((b1 * b2 + D) / 2n)) / d, 2n * abs(a3));
    return frame(a3, b3, (b3 * b3 - D) / (4n * a3));
  }

  // Where does f take the value n (at a primitive vector)? All square roots of D mod 4|n|.
  function roots(D, n) { const m = 2n * abs(n), o = []; for (let r = 0n; r < m; r++) if (mod(r * r - D, 2n * m) === 0n) o.push(r); return o; }
  const localOK = (D, n) => roots(D, n).length > 0;
  function represents(f, n) {
    const D = disc(f), me = id(f), o = [];
    for (const r of roots(D, n)) { const g = frame(n, r, (r * r - D) / (4n * n)); if (gcd(gcd(g.a, g.h), g.b) !== 1n) continue; if (D < 0n && n < 0n) continue; if (id(g) === me) o.push(g); }
    return o;
  }
  // Fewest edges walked from f until a region with |value| test is beside or ahead of you.
  function nearest(f, test, cap = 4000, depth = 400) {
    let layer = [{ f, w: '' }, { f: T(f), w: 'T' }], n = 0;
    const lim = test.limit;
    for (let d = 0; d <= depth; d++) {
      const next = [];
      for (const s of layer) { const g = s.f; if (test(g.a) || test(g.b) || test(ahead(g))) return { steps: d, word: s.w, f: g }; }
      for (const s of layer) for (const [c, step] of [['L', L], ['R', R]]) {
        const g = step(s.f), p = ahead(g);
        // climbing lemma: once uphill with everything past the limit, nothing smaller lies ahead
        if (sgn(g.a) === sgn(g.b) && sgn(g.h) === sgn(g.a) && abs(p) > lim) continue;
        next.push({ f: g, w: s.w + c }); if (++n > cap * 50) return null;
      }
      if (!next.length) return null; layer = next;
    }
    return null;
  }
  const target = (...ns) => { ns = ns.map(B); const t = x => ns.includes(x); t.limit = ns.map(abs).reduce((a, b) => (a > b ? a : b)); return t; };

  // The smallest t > 2 with t² − Du² = 4: the trace of the step that carries a river of this family once round its loop.
  let loops = [0, 0n]; function loop(D) { if (loops[0] === Number(D)) return loops[1]; let a = 1n, b = 0n, c = 0n, d = 1n; for (const x of river(principal(D)).word) if (x === 'L') { b += a; d += c; } else { a += b; c += d; } loops = [Number(D), a + d]; return a + d; }
  // The symmetries of a river as a piece of music. R: own retrograde; I: own inversion; RI: own retrograde inversion.
  function symmetry(f) { const me = id(f); return { R: id(inverse(f)) === me, I: id(flip(f)) === me, RI: id(inverse(flip(f))) === me }; }
  return { loop, B, abs, sgn, mod, gcd, isqrt, frame, L, R, T, back, ahead, behind, disc, walk, key, same, onRiver, riverTurn, riverStep, descend, positiveLeft, river, canon, id, classes, principal, inverse, flip, compose, roots, localOK, represents, nearest, target, symmetry };
})();
if (typeof module !== 'undefined') module.exports = Core;
