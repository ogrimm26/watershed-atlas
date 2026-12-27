// A river as playable sheet music: bars, ties and note names, then VexFlow or MusicXML.
"use strict";
const Score = (() => {
  const NAMES = { 0: 'C', 2: 'D', 4: 'E', 5: 'F', 7: 'G', 9: 'A', 11: 'B' };
  const VALUES = [[8, 'whole', 0, 'w'], [6, 'half', 1, 'h'], [4, 'half', 0, 'h'], [3, 'quarter', 1, 'q'], [2, 'quarter', 0, 'q'], [1, 'eighth', 0, '8']];
  function barLengths(n) { for (const q of [8, 6, 7, 9, 5, 10]) if (n % q === 0) return Array(n / q).fill(q); const o = Array(Math.floor(n / 8)).fill(8); if (n % 8) o.push(n % 8); return o; }
  const meter = q => (q === 8 ? [4, 4] : q === 6 ? [3, 4] : q === 4 ? [2, 4] : q === 2 ? [1, 4] : q === 10 ? [5, 4] : [q, 8]);
  // pitchOf: value -> semitones from D4; only white-key tunings can be written down
  function layout(p, pitchOf, chords) {
    const n = p.hi.length, bars = barLengths(n), out = bars.map(q => ({ q, hi: [], lo: [] })), starts = []; let s = 0; for (const q of bars) { starts.push(s); s += q; }
    for (const hand of ['hi', 'lo']) {
      const on = []; for (let i = 0; i < n; i++) if (i === 0 || p.ch[i] === hand) on.push(i);
      on.forEach((a, k) => {
        const end = k + 1 < on.length ? on[k + 1] : n, midi = 62 + pitchOf(p[hand][a]), name = NAMES[((midi % 12) + 12) % 12]; if (!name) throw new Error('not a white key');
        const oct = Math.floor(midi / 12) - 1; let t = a, first = true;
        while (t < end) { let b = starts.length - 1; while (starts[b] > t) b--; const room = Math.min(end, starts[b] + bars[b]) - t, v = VALUES.find(x => x[0] <= room && (x[0] < 3 || (t - starts[b]) % 2 === 0 || x[0] === room || x[0] === 3)) || VALUES[5]; out[b][hand].push({ name, oct, len: v[0], type: v[1], dot: v[2], vf: v[3], from: !first, to: t + v[0] < end }); t += v[0]; first = false; }
      });
    }
    if (chords && chords.size) { let bar = 0; const l = [...chords].map(([i, [c]]) => [i, c]).sort((a, b) => a[0] - b[0]); if (l[0][0]) l.unshift([0, l[l.length - 1][1]]); for (const [i, c] of l) { while (bar + 1 < starts.length && starts[bar + 1] <= i) bar++; (out[bar].chords ||= []).push({ at: i - starts[bar], name: c }); } }
    return out;
  }
  const harmonyXML = (c, unit = 1) => { const m = /^([A-G])([♯♭𝄪𝄫]?)(m|°|ø)?(7)?(?:\/([A-G])([♯♭𝄪𝄫]?))?$/u.exec(c.name), alt = x => ({ '♯': 1, '♭': -1, '𝄪': 2, '𝄫': -2 }[x] || 0), kind = { '': 'major', m: 'minor', '°': 'diminished', '7': 'dominant', m7: 'minor-seventh', '°7': 'diminished-seventh', 'ø7': 'half-diminished' }[(m[3] || '') + (m[4] || '')]; return `<harmony><root><root-step>${m[1]}</root-step>${alt(m[2]) ? `<root-alter>${alt(m[2])}</root-alter>` : ''}</root><kind>${kind}</kind>${m[5] ? `<bass><bass-step>${m[5]}</bass-step>${alt(m[6]) ? `<bass-alter>${alt(m[6])}</bass-alter>` : ''}</bass>` : ''}${c.at ? `<offset>${c.at * unit}</offset>` : ''}</harmony>`; };
  function musicXML(bars, title, qpm) {
    const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`); let prev = 0;
    const note = (x, staff) => `<note><pitch><step>${x.name}</step><octave>${x.oct}</octave></pitch><duration>${x.len}</duration>${x.from ? '<tie type="stop"/>' : ''}${x.to ? '<tie type="start"/>' : ''}<voice>${staff}</voice><type>${x.type}</type>${x.dot ? '<dot/>' : ''}<staff>${staff}</staff>${x.from || x.to ? `<notations>${x.from ? '<tied type="stop"/>' : ''}${x.to ? '<tied type="start"/>' : ''}</notations>` : ''}</note>`;
    const m = bars.map((b, i) => { const [u, d] = meter(b.q), chg = b.q !== prev; prev = b.q;
      return `<measure number="${i + 1}">${i === 0 ? '<barline location="left"><bar-style>heavy-light</bar-style><repeat direction="forward"/></barline>' : ''}${chg ? `<attributes>${i === 0 ? '<divisions>2</divisions><key><fifths>0</fifths></key>' : ''}<time><beats>${u}</beats><beat-type>${d}</beat-type></time>${i === 0 ? '<staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef>' : ''}</attributes>` : ''}${i === 0 ? `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${Math.round(qpm)}</per-minute></metronome></direction-type><sound tempo="${Math.round(qpm)}"/></direction>` : ''}${(b.chords || []).map(c => harmonyXML(c)).join('')}${b.hi.map(x => note(x, 1)).join('')}<backup><duration>${b.q}</duration></backup>${b.lo.map(x => note(x, 2)).join('')}${i === bars.length - 1 ? '<barline location="right"><bar-style>light-heavy</bar-style><repeat direction="backward"/></barline>' : ''}</measure>`; }).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n<score-partwise version="4.0"><work><work-title>${esc(title)}</work-title></work><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">\n${m}\n</part></score-partwise>\n`;
  }
  function draw(el, bars, width) {
    const V = globalThis.Vex.Flow; el.innerHTML = ''; const wOf = b => 34 + Math.max(b.hi.length, b.lo.length) * 27 + b.q * 5, rows = []; let row = null, prev = 0;
    bars.forEach((b, i) => { const chg = b.q !== prev; prev = b.q; const w = wOf(b) + (chg ? 34 : 0); if (!row || row.w + w > width - 8) { row = { w: 52, m: [] }; rows.push(row); } row.w += w; row.m.push([b, w, chg, i]); });
    const H = 232, r = new V.Renderer(el, V.Renderer.Backends.SVG); r.resize(width, rows.length * H + 10); const c = r.getContext(); const ties = [], last = {};
    rows.forEach((row, ri) => {
      const slack = ri === rows.length - 1 && row.w < width * .6 ? 1 : (width - 10 - 52) / (row.w - 52); let x = 18;
      row.m.forEach(([b, w0, chg, i], k) => {
        const w = w0 * slack + (k === 0 ? 34 : 0), [u, d] = meter(b.q), st = [['hi', 'treble', 0], ['lo', 'bass', 94]].map(([hand, clef, dy]) => { const s = new V.Stave(x, ri * H + 32 + dy, w); if (k === 0) s.addClef(clef); if (chg) s.addTimeSignature(`${u}/${d}`); if (i === 0) s.setBegBarType(V.Barline.type.REPEAT_BEGIN); if (i === bars.length - 1) s.setEndBarType(V.Barline.type.REPEAT_END); return s; });
        const x0 = Math.max(...st.map(s => s.getNoteStartX())); st.forEach(s => { s.setNoteStartX(x0); s.setContext(c).draw(); });
        if (k === 0) { for (const t of ['BRACE', 'SINGLE_LEFT']) new V.StaveConnector(st[0], st[1]).setType(V.StaveConnector.type[t]).setContext(c).draw(); }
        const vs = ['hi', 'lo'].map((hand, j) => { const notes = b[hand].map(n => { const sn = new V.StaveNote({ keys: [`${n.name.toLowerCase()}/${n.oct}`], duration: n.vf + (n.dot ? 'd' : ''), clef: j ? 'bass' : 'treble', auto_stem: true }); if (n.dot) V.Dot.buildAndAttach([sn]); if (n.from && last[hand]) ties.push([last[hand].n, sn, last[hand].r, ri]); last[hand] = { n: sn, r: ri }; return sn; }); const v = new V.Voice({ num_beats: b.q, beat_value: 8 }).setStrict(false); v.addTickables(notes); return [v, notes, st[j]]; });
        const beams = vs.map(([, notes]) => V.Beam.generateBeams(notes, { groups: b.q === 8 ? [new V.Fraction(1, 2)] : b.q % 2 === 0 ? [new V.Fraction(1, 4)] : b.q === 9 ? [new V.Fraction(3, 8)] : [new V.Fraction(2, 8), new V.Fraction(3, 8)] }));
        const f = new V.Formatter(); vs.forEach(([v]) => f.joinVoices([v])); f.format(vs.map(q => q[0]), Math.max(20, x + w - x0 - 16)); vs.forEach(([v, , s]) => v.draw(c, s)); beams.flat().forEach(q => q.setContext(c).draw());
        for (const ch of b.chords || []) { let cx = x0 + (x + w - x0 - 16) * ch.at / b.q, t = 0; for (const hand of [0, 1]) { t = 0; b[hand ? 'lo' : 'hi'].forEach((n, j) => { if (t === ch.at) cx = vs[hand][1][j].getAbsoluteX(); t += n.len; }); } c.save(); c.setFont('Jost, Futura, sans-serif', 13, 'bold'); c.fillText(ch.name, cx, ri * H + 20); c.restore(); }
        x += w;
      });
    });
    for (const [a, b, ra, rb] of ties) { if (ra === rb) new V.StaveTie({ first_note: a, last_note: b, first_indices: [0], last_indices: [0] }).setContext(c).draw(); else { new V.StaveTie({ first_note: a, first_indices: [0], last_indices: [0] }).setContext(c).draw(); new V.StaveTie({ last_note: b, first_indices: [0], last_indices: [0] }).setContext(c).draw(); } }
    const sv = el.querySelector('svg'); if (sv) { sv.setAttribute('role', 'img'); sv.style.display = 'block'; }
  }
  // ---- four voices: an arrangement, bar by bar, in the key's own spelling
  const TYPES = { 16: ['whole', 'w', 0], 12: ['half', 'h', 1], 8: ['half', 'h', 0], 6: ['quarter', 'q', 1], 4: ['quarter', 'q', 0], 3: ['eighth', '8', 1], 2: ['eighth', '8', 0], 1: ['16th', '16', 0] };
  function pages(list, key, mode) { // [[arrangement, label]] -> {fifths, mode, bars: [{beats, chords, parts: [[note]], label}]}, durations in sixteenths
    const all = list.map(([a, label]) => { const g = part1(a, key, mode); g[0].label = label; return g; }), a = list[0][0], from = list[0][0].h ? 0 : all[0].length;
    return { from, fifths: Arrange.KEYS[mode][key][2], mode, bars: all.flat(), staves: a.parts.map(x => x.staff), stems: a.parts.map(x => x.stem || 0) };
  }
  function part1(a, key, mode) {
    let q = 0; const U = a.U || 4, barAt = a.barAt || Array(a.n).fill(0), bars = (a.h ? a.h.bars : [a.n]).map(b => { const x = { beats: b, u: U, at: q * U, chords: [], parts: a.parts.map(() => []) }; q += b; return x; });
    if (a.h) a.h.ev.forEach((e, k) => { const b = bars[barAt[k]], name = Arrange.chordName(e.set, key, mode); if (!b.chords.length || b.chords[b.chords.length - 1].name !== name) b.chords.push({ at: U * k - b.at, name }); });
    a.parts.forEach((part, i) => { for (const e of part.es) { let b = bars[barAt[Math.floor(e.t / U)]], t = e.t, left = e.d, first = true; while (left) { const d = [16, 12, 8, 6, 4, 3, 2, 1].find(x => x <= left && (U !== 6 || x !== 16 && x !== 8)); b.parts[i].push({ t: t - b.at, d, type: TYPES[d], ps: e.ps.map(x => Arrange.spell(x, key, mode)), dot: e.dot, slurOn: e.slurOn && first, slurOff: e.slurOff && left === d, from: !first || !!e.from, to: left > d || !!e.to }); t += d; left -= d; first = false; } } });
    return bars;
  }
  function xml4(pg, title, qpm) {
    const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), two = pg.staves.filter(x => x === 'hi').length > 1, voiceOf = i => (pg.staves[i] === 'hi' ? 1 : 5) + pg.staves.slice(0, i).filter(x => x === pg.staves[i]).length; let prev = 0;
    const note = (x, i) => (!x.ps.length ? `<note><rest/><duration>${x.d}</duration><voice>${voiceOf(i)}</voice><type>${x.type[0]}</type>${x.type[2] ? '<dot/>' : ''}<staff>${pg.staves[i] === 'hi' ? 1 : 2}</staff></note>` : '') + x.ps.map((p, j) => { const v = voiceOf(i), staff = pg.staves[i] === 'hi' ? 1 : 2, first = j === 0, nt = `${x.from ? '<tied type="stop"/>' : ''}${x.to ? '<tied type="start"/>' : ''}${first && x.slurOff ? `<slur type="stop" number="${i + 1}"/>` : ''}${first && x.slurOn ? `<slur type="start" number="${i + 1}"/>` : ''}${first && x.dot ? '<articulations><staccato/></articulations>' : ''}`;
      return `<note>${first ? '' : '<chord/>'}<pitch><step>${p.step}</step>${p.alter ? `<alter>${p.alter}</alter>` : ''}<octave>${p.oct}</octave></pitch><duration>${x.d}</duration>${x.from ? '<tie type="stop"/>' : ''}${x.to ? '<tie type="start"/>' : ''}<voice>${v}</voice><type>${x.type[0]}</type>${x.type[2] ? '<dot/>' : ''}${pg.stems[i] ? `<stem>${pg.stems[i] > 0 ? 'up' : 'down'}</stem>` : ''}<staff>${staff}</staff>${nt ? `<notations>${nt}</notations>` : ''}</note>`; }).join('');
    const m = pg.bars.map((b, i) => { const chg = b.beats !== prev; prev = b.beats;
      return `<measure number="${i + 1}">${i === pg.from ? '<barline location="left"><bar-style>heavy-light</bar-style><repeat direction="forward"/></barline>' : ''}${chg ? `<attributes>${i === 0 ? `<divisions>4</divisions><key><fifths>${pg.fifths}</fifths><mode>${pg.mode === 'min' ? 'minor' : 'major'}</mode></key>` : ''}<time><beats>${b.u === 6 ? 3 * b.beats : b.beats}</beats><beat-type>${b.u === 6 ? 8 : 4}</beat-type></time>${i === 0 ? '<staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef>' : ''}</attributes>` : ''}${i === 0 ? `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit>${b.u === 6 ? '<beat-unit-dot/>' : ''}<per-minute>${Math.round(qpm)}</per-minute></metronome></direction-type><sound tempo="${Math.round(qpm * b.u / 4)}"/></direction>` : ''}${b.label ? `<direction placement="above"><direction-type><words font-weight="bold">${b.label}</words></direction-type></direction>` : ''}${b.chords.map(c => harmonyXML(c)).join('')}${b.parts.map((p, j) => (j ? `<backup><duration>${b.u * b.beats}</duration></backup>` : '') + p.map(x => note(x, j)).join('')).join('')}${i === pg.bars.length - 1 ? '<barline location="right"><bar-style>light-heavy</bar-style><repeat direction="backward"/></barline>' : ''}</measure>`; }).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n<score-partwise version="4.0"><work><work-title>${esc(title)}</work-title></work><part-list><score-part id="P1"><part-name>${two ? 'Organ' : 'Keyboard'}</part-name></score-part></part-list><part id="P1">\n${m}\n</part></score-partwise>\n`;
  }
  const SPEC = { min: { '-6': 'Ebm', '-5': 'Bbm', '-4': 'Fm', '-3': 'Cm', '-2': 'Gm', '-1': 'Dm', 0: 'Am', 1: 'Em', 2: 'Bm', 3: 'F#m', 4: 'C#m', 5: 'G#m' }, maj: { '-5': 'Db', '-4': 'Ab', '-3': 'Eb', '-2': 'Bb', '-1': 'F', 0: 'C', 1: 'G', 2: 'D', 3: 'A', 4: 'E', 5: 'B', 6: 'F#' } };
  function draw4(el, pg, wide) {
    const V = globalThis.Vex.Flow, spec = SPEC[pg.mode][pg.fifths], W = Math.max(560, wide), two = pg.staves.filter(x => x === 'hi').length > 1; el.innerHTML = ''; const nk = Math.abs(pg.fifths) * 10, head = 44 + nk;
    const wOf = b => 26 + new Set(b.parts.flatMap(p => p.map(x => x.t))).size * (two ? 27 : 21) + b.beats * 6 + (two ? Math.max(0, b.chords.length * 60 - new Set(b.parts.flatMap(p => p.map(x => x.t))).size * 27) : 0), rows = []; let row = null, prev = 0;
    pg.bars.forEach((b, i) => { const chg = b.beats !== prev; prev = b.beats; const w = wOf(b) + (chg ? 30 : 0) + (i === pg.from || i === pg.bars.length - 1 ? 16 : 0); if (!row || b.label && i > pg.from || row.w + w > W - 24) { row = { w: head, m: [] }; rows.push(row); } row.w += w; row.m.push([b, w, chg, i]); });
    const deep = pg.staves.length === 3 ? 24 : 0, H = two ? 306 : 268 + deep, TOP = two ? 66 : 46, r = new V.Renderer(el, V.Renderer.Backends.SVG); r.resize(W, rows.length * H + 10); const c = r.getContext(), ties = [], slurs = [], last = pg.staves.map(() => null), open = pg.staves.map(() => null);
    rows.forEach((row, ri) => {
      const slack = ri === rows.length - 1 && row.w < W * .6 ? 1 : (W - 24 - head) / (row.w - head); let x = 18;
      row.m.forEach(([b, w0, chg, i], k) => {
        const w = w0 * slack + (k === 0 ? head : 0), st = {}; for (const [hand, clef, dy] of [['hi', 'treble', 0], ['lo', 'bass', two ? 116 : 108 + deep]]) { const s = new V.Stave(x, ri * H + TOP + dy, w); if (k === 0) { s.addClef(clef); s.addKeySignature(spec); } if (chg) s.addTimeSignature(b.u === 6 ? `${3 * b.beats}/8` : `${b.beats}/4`); if (i === pg.from) s.setBegBarType(V.Barline.type.REPEAT_BEGIN); if (i === pg.bars.length - 1) s.setEndBarType(V.Barline.type.REPEAT_END); st[hand] = s; }
        if (b.label) { c.save(); c.setFont('Jost, Futura, sans-serif', 15, 'bold', 'italic'); c.fillText(b.label, x + 4, ri * H + (two ? 62 : 47)); c.restore(); }
        const x0 = Math.max(st.hi.getNoteStartX(), st.lo.getNoteStartX()); for (const s of [st.hi, st.lo]) { s.setNoteStartX(x0); s.setContext(c).draw(); } if (k === 0) for (const t of ['BRACE', 'SINGLE_LEFT']) new V.StaveConnector(st.hi, st.lo).setType(V.StaveConnector.type[t]).setContext(c).draw();
        const beams = [], vs = pg.staves.map((hand, j) => {
          const clef = hand === 'hi' ? 'treble' : 'bass', mid = hand === 'hi' ? 34 : 22, line = x => x.ps.reduce((a, p) => a + p.oct * 7 + 'CDEFGAB'.indexOf(p.step), 0) / x.ps.length, notes = [];
          for (let beat = 0; beat < b.beats; beat++) { const g = b.parts[j].filter(x => Math.floor(x.t / b.u) === beat), heard = g.filter(x => x.ps.length), avg = heard.reduce((a, x) => a + line(x), 0) / (heard.length || 1), dir = pg.stems[j] || (avg >= mid ? -1 : 1), made = g.map(x => { const sn = !x.ps.length ? new V.StaveNote({ keys: [pg.stems[j] ? (pg.stems[j] > 0 ? (clef === 'bass' ? 'f/3' : 'd/5') : clef === 'bass' ? 'b/2' : 'g/4') : clef === 'bass' ? 'd/3' : 'b/4'], duration: x.type[1] + (x.type[2] ? 'd' : '') + 'r', clef }) : new V.StaveNote({ keys: x.ps.map(p => `${p.step.toLowerCase()}${{ '-2': 'bb', '-1': 'b', 0: '', 1: '#', 2: '##' }[p.alter]}/${p.oct}`), duration: x.type[1] + (x.type[2] ? 'd' : ''), clef, stem_direction: dir }); if (x.type[2]) V.Dot.buildAndAttach([sn], { all: true }); if (x.dot) sn.addModifier(new V.Articulation('a.').setPosition(dir > 0 === !!pg.stems[j] ? V.Modifier.Position.ABOVE : V.Modifier.Position.BELOW), 0);
            if (x.from && last[j]) ties.push([last[j].n, sn, last[j].r, ri, x.ps.length]); last[j] = { n: sn, r: ri }; sn.dir = dir; if (open[j]) open[j].push([sn, ri]); if (x.slurOff && open[j]) { slurs.push([open[j], pg.stems[j]]); open[j] = null; } if (x.slurOn) open[j] = [[sn, ri]]; return sn; });
            const small = made.filter((_, q) => g[q].d < 4 && g[q].ps.length); if (small.length > 1) beams.push(new V.Beam(small)); notes.push(...made); }
          const v = new V.Voice({ num_beats: b.beats * b.u, beat_value: 16 }).setStrict(false); v.addTickables(notes); return v; });
        for (const hand of ['hi', 'lo']) V.Accidental.applyAccidentals(vs.filter((_, j) => pg.staves[j] === hand), spec);
        const f = new V.Formatter(); for (const hand of ['hi', 'lo']) f.joinVoices(vs.filter((_, j) => pg.staves[j] === hand)); f.format(vs, Math.max(20, x + w - x0 - (i === pg.bars.length - 1 ? 30 : 14))); vs.forEach((v, j) => v.draw(c, st[pg.staves[j]])); beams.forEach(q => q.setContext(c).draw());
        let end = -9; for (const ch of b.chords) { let cx = x0; vs.forEach((v, j) => b.parts[j].forEach((n, q) => { if (n.t === ch.at) cx = v.getTickables()[q].getAbsoluteX(); })); c.save(); c.setFont('Jost, Futura, sans-serif', 13, 'bold'); const hop = cx < end + 4; c.fillText(ch.name, cx, ri * H + (hop ? 11 : 25)); if (!hop) end = cx + ch.name.length * 8; c.restore(); }
        x += w;
      });
    });
    for (const [a, b, ra, rb, m] of ties) { const ix = Array.from({ length: m }, (_, i) => i); for (const o of ra === rb ? [{ first_note: a, last_note: b }] : [{ first_note: a }, { last_note: b }]) new V.StaveTie({ ...o, first_indices: ix, last_indices: ix }).setContext(c).draw(); }
    for (const [list, stem] of slurs) { // drawn on the note-head side when the stems agree, and clear of everything beneath it
      const up = stem ? stem > 0 : list.some(([n]) => n.dir < 0), dir = up ? -1 : 1, tip = n => { const e = n.getStemExtents(), ys = [e.topY, e.baseY, ...n.getYs()].filter(Number.isFinite); return up ? Math.min(...ys) : Math.max(...ys); }, rowsOf = [...new Set(list.map(q => q[1]))];
      rowsOf.forEach((r0, i) => { const g = list.filter(q => q[1] === r0).map(q => q[0]), sv0 = g[0].getStave(), xs = g.map(n => n.getAbsoluteX() + 6), x1 = i ? sv0.getTieStartX() : xs[0], x2 = i < rowsOf.length - 1 ? W - 8 : xs[xs.length - 1], y1 = tip(g[0]) + 9 * dir, y2 = tip(g[g.length - 1]) + 9 * dir; let h = 8; g.forEach((n, q) => { const u = (xs[q] - x1) / Math.max(1, x2 - x1), w = 3 * u * (1 - u); if (w > .2) h = Math.max(h, ((tip(n) + 7 * dir - (y1 + (y2 - y1) * u)) * dir) / w); });
        const cu = new V.Curve(g[0], g[g.length - 1], { cps: [{ x: 0, y: h }, { x: 0, y: h }], y_shift: 0, thickness: 2 }); cu.setContext(c); cu.renderCurve({ first_x: x1, last_x: Math.max(x2, x1 + 12), first_y: y1, last_y: y2, direction: dir }); }); }
    const sv = el.querySelector('svg'); if (sv) { sv.setAttribute('role', 'img'); sv.setAttribute('viewBox', `0 0 ${W} ${rows.length * H + 10}`); sv.setAttribute('width', '100%'); sv.removeAttribute('height'); sv.style.width = '100%'; sv.style.height = 'auto'; sv.style.display = 'block'; }
  }
  function zip(name, text) { // one stored file; enough for a notation program after unzipping
    const enc = new TextEncoder(), nm = enc.encode(name), d = enc.encode(text); let c = ~0; for (const b of d) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xEDB88320 : 0); } c = ~c >>> 0;
    const u16 = n => [n & 255, n >> 8 & 255], u32 = n => [...u16(n), ...u16(n >>> 16)], meta = [...u16(20), ...u16(0x800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(d.length), ...u32(d.length), ...u16(nm.length), ...u16(0)];
    const head = [0x50, 0x4b, 3, 4, ...meta, ...nm], cen = [0x50, 0x4b, 1, 2, ...u16(20), ...meta, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(0), ...nm], at = head.length + d.length, end = [0x50, 0x4b, 5, 6, 0, 0, 0, 0, 1, 0, 1, 0, ...u32(cen.length), ...u32(at), 0, 0];
    const out = new Uint8Array(at + cen.length + end.length); out.set(head); out.set(d, head.length); out.set(cen, at); out.set(end, at + cen.length); return out;
  }
  let wait = null;
  const load = () => wait || (wait = new Promise((ok, no) => { if (globalThis.Vex) return ok(); const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/vexflow@4.2.5/build/cjs/vexflow-bravura.js'; s.onload = () => ok(); s.onerror = () => { wait = null; no(new Error('blocked')); }; document.head.appendChild(s); }));
  return { zip, pages, xml4, draw4, layout, musicXML, draw, load, barLengths, meter };
})();
if (typeof module !== 'undefined') module.exports = Score;
