// The pattern language: compact strings in, timed events out. Pure functions, no audio.
//
// Lines     'd4 g4 a4:3 d5 b4:4 a4 g4 | e4:2 ...'    pitch[:steps]  | bar line (every bar is checked)  . rest  -:n hold the last note on  % repeat last bar  %2 last two bars
//           modifiers after a note: ! accent  ? ghost  ' short  @.7 exact velocity      before a note: ~ slur from the last one  {b4} quick grace note
//           [c4 e4 g4]:4 chord       for basses, steps of the current chord: 1 3 5 7 8 (also 2 4 6), ^ octave up, _ octave down, > semitone below the next note, < semitone above it
// Chords    'G | G/B C | Am7 D7 | G'                 chords share a bar equally, or say G:9 D:3
// Sections  a form entry of 2.5 bars opens with half a bar
// Grids     'X..x..o.'  one character per step       X accent  x normal  o soft  1-9 level  . rest  f flam  r double  t triple
const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 },
  NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const pcOf = s => {
  const m = /^([a-gA-G])(##|#|bb|b)?/.exec(s);
  if (!m) throw new Error('pitch ' + s);
  return (PC[m[1].toLowerCase()] + ({ '#': 1, '##': 2, b: -1, bb: -2 }[m[2]] || 0) + 12) % 12;
};
export const midi = s => {
  const m = /^([a-g])(##|#|bb|b)?(-?\d)$/.exec(s);
  if (!m) throw new Error('note ' + s);
  return 12 * (+m[3] + 1) + PC[m[1]] + ({ '#': 1, '##': 2, b: -1, bb: -2 }[m[2]] || 0);
};
export const nameOf = m => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);

const QUAL = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  5: [0, 7],
  6: [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  '6/9': [0, 4, 7, 9, 14],
  7: [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11],
  add9: [0, 4, 7, 14],
  madd9: [0, 3, 7, 14],
  9: [0, 4, 7, 10, 14],
  m9: [0, 3, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14],
  m11: [0, 3, 7, 10, 14, 17],
  13: [0, 4, 7, 10, 14, 21],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  sus: [0, 5, 7],
  '7sus4': [0, 5, 7, 10],
  '9sus4': [0, 5, 7, 10, 14],
  dim: [0, 3, 6],
  dim7: [0, 3, 6, 9],
  m7b5: [0, 3, 6, 10],
  aug: [0, 4, 8],
  '7b9': [0, 4, 7, 10, 13],
  '7#5': [0, 4, 8, 10],
  'maj7#11': [0, 4, 7, 11, 18],
  'add#11': [0, 4, 7, 18],
  lyd: [0, 4, 7, 14, 18],
  mmaj7: [0, 3, 7, 11],
};
const chordCache = new Map();
export function chord(sym) {
  let c = chordCache.get(sym);
  if (c) return c;
  const m = /^([A-G](?:#|b)?)(6\/9|[^/]*)(?:\/([A-G](?:#|b)?))?$/.exec(sym);
  if (!m || !(m[2] in QUAL)) throw new Error('chord ' + sym);
  const iv = QUAL[m[2]],
    root = pcOf(m[1]),
    find = l => iv.map(i => i % 12).find(i => l.includes(i));
  c = {
    sym,
    root,
    iv,
    pcs: iv.map(i => (root + i) % 12),
    bass: m[3] ? pcOf(m[3]) : root,
    minor: iv.includes(3),
    third: find([3, 4]) ?? find([5, 2]) ?? 4,
    fifth: find([7, 6, 8]) ?? 7,
    seventh: iv.map(i => i % 12).find(i => i === 10 || i === 11 || (i === 9 && iv.length > 3)),
  };
  chordCache.set(sym, c);
  return c;
}
/** 'G | C D' -> [{ at, len, ch }] in steps. */
export function chords(str, whole, where = '', first = whole) {
  const out = [];
  let at = 0;
  str.split('|').forEach((b, i) => {
    const bar = i ? whole : first;
    const t = b.trim().split(/\s+/).filter(Boolean);
    if (!t.length) throw new Error(`${where} bar ${i + 1}: empty`);
    if (t[0] === '%') {
      const prev = out.filter(c => c.at >= at - bar && c.at < at);
      prev.forEach(c => out.push({ ...c, at: c.at + bar }));
      at += bar;
      return;
    }
    const given = t.map(x => {
        const k = /^(.*?):([\d.]+)$/.exec(x);
        return k ? [k[1], +k[2]] : [x, 0];
      }),
      used = given.reduce((s, g) => s + g[1], 0),
      free = given.filter(g => !g[1]).length,
      each = free ? (bar - used) / free : 0;
    let p = at;
    for (const [s, l] of given) {
      out.push({ at: p, len: l || each, ch: chord(s) });
      p += l || each;
    }
    if (Math.abs(p - at - bar) > 1e-6) throw new Error(`${where} chord bar ${i + 1} is ${p - at} steps, wants ${bar}`);
    at += bar;
  });
  out.len = at;
  return out;
}
export const chordAt = (list, at) => {
  const t = ((at % list.len) + list.len) % list.len;
  let lo = 0,
    hi = list.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (list[m].at <= t + 1e-6) lo = m;
    else hi = m - 1;
  }
  return list[lo];
};

const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
};
export function scale(key) {
  const [t, m = 'major'] = key.split(' ');
  const r = pcOf(t);
  return SCALES[m].map(i => (r + i) % 12);
}
/** Interval in semitones of a chord step (1 3 5 7 8 from the chord, others from the scale). */
function degree(d, ch, sc) {
  const o = Math.floor((d - 1) / 7),
    s = ((d - 1) % 7) + 1,
    base = { 1: 0, 3: ch.third, 5: ch.fifth }[s];
  if (base !== undefined) return base + 12 * o;
  if (s === 7 && ch.seventh > 9) return ch.seventh + 12 * o;
  const want = { 2: 2, 4: 5, 6: 9, 7: ch.minor ? 10 : 10 }[s];
  let best = want,
    e = 9;
  for (const x of [want, want - 1, want + 1]) {
    const inS = sc.includes((ch.root + x) % 12);
    const c = (inS ? 0 : 5) + Math.abs(x - want);
    if (c < e) {
      e = c;
      best = x;
    }
  }
  return best + 12 * o;
}
/** Parse a melodic line. o: { bar, chords, key, lo } -> { notes: [{ at, len, m, v, slur, stac }], len } */
export function line(str, o, where = '') {
  const bar = o.bar,
    one = o.first || bar,
    notes = [],
    bars = [];
  let at = 0,
    last = null;
  const seg = str.split('|').map(s => s.trim());
  if (seg.at(-1) === '') seg.pop();
  for (let bi = 0; bi < seg.length; bi++) {
    const start = at,
      toks = seg[bi].match(/~?(?:\{[^}]*\})?(?:\[[^\]]*\]|[^\s\[\]{}]+)[^\s]*/g) || [];
    const rep = /^%(\d*)$/.exec(toks[0] || '');
    if (rep) {
      const n = +(rep[1] || 1),
        from = at - bar * n;
      const cp = notes.filter(x => x.at >= from - 1e-6 && x.at < at - 1e-6);
      for (const x of cp) {
        const c = { ...x, at: x.at + bar * n, dg: x.dg };
        notes.push(c);
        last = c;
      }
      at += bar * n;
      bars.push(bi);
      continue;
    }
    for (const tk of toks) {
      const m = /^(~)?(?:\{([^}]*)\})?(\[[^\]]*\]|[^\s:!?'@]+)(?::([\d.]+))?([!?']*)(?:@([\d.]+))?([!?']*)$/.exec(tk);
      if (!m) throw new Error(`${where} bar ${bi + 1}: cannot read "${tk}"`);
      const len = m[4] ? +m[4] : 1,
        mods = (m[5] || '') + (m[7] || '');
      let v = m[6] ? +m[6] : 0.78;
      if (mods.includes('!')) v = Math.min(1, v + 0.2);
      if (mods.includes('?')) v *= 0.62;
      const b = m[3];
      if (b === '-') {
        if (last) for (const x of notes) if (x.g === last.g) x.len += len;
        at += len;
        continue;
      }
      if (b === '.') {
        at += len;
        last = null;
        continue;
      }
      const g = notes.length,
        list = b[0] === '[' ? b.slice(1, -1).trim().split(/\s+/) : [b];
      for (const p of list) {
        const n = { at, len, v, slur: !!m[1], stac: mods.includes("'"), g };
        const d = /^(\d+)([\^_]*)$/.exec(p);
        if (d) n.dg = [+d[1], (d[2].match(/\^/g) || []).length - (d[2].match(/_/g) || []).length];
        else if (p === '>' || p === '<') n.dg = p;
        else n.m = midi(p);
        if (m[2]) n.grace = m[2].trim().split(/\s+/).map(midi);
        notes.push(n);
        last = n;
      }
      at += len;
    }
    const wants = bi ? bar : one;
    if (Math.abs(at - start - wants) > 1e-4)
      throw new Error(`${where} bar ${bi + 1} is ${+(at - start).toFixed(3)} steps, wants ${wants}: ${seg[bi]}`);
  }
  if (!o.defer) resolve(notes, o);
  return { notes, len: at };
}
/** Turn chord steps and approach marks into pitches, once the notes sit where they will sound. */
export function resolve(notes, o) {
  const sc = scale(o.key || 'c major');
  if (o.chords)
    for (const n of notes)
      if (Array.isArray(n.dg)) {
        const c = chordAt(o.chords, n.at).ch,
          lo = o.lo ?? 31,
          rootPc = n.dg[0] === 1 && !n.dg[1] ? c.bass : c.root,
          r = lo + ((((rootPc - lo) % 12) + 12) % 12);
        n.m = r + (n.dg[0] === 1 ? 0 : degree(n.dg[0], c, sc)) + 12 * n.dg[1];
      }
  notes.forEach((n, i) => {
    if (n.dg === '>' || n.dg === '<') {
      let k = i + 1;
      while (k < notes.length && !Array.isArray(notes[k].dg) && notes[k].dg) k++;
      const nx = notes[k] || notes.find(x => !x.dg || Array.isArray(x.dg));
      n.m = nx.m + (n.dg === '>' ? -1 : 1);
    }
  });
  return notes;
}
/** Parse a drum grid -> [{ at, v }] */
export function grid(str, bar, where = '', first = bar) {
  const s = str.replace(/[\s|]/g, ''),
    out = [];
  if (str.includes('|'))
    str.split('|').forEach((b, i) => {
      const n = b.replace(/\s/g, '').length;
      if (n !== (i ? bar : first)) throw new Error(`${where} bar ${i + 1}: grid is ${n} steps, wants ${i ? bar : first}: ${b}`);
    });
  if ((s.length - first) % bar && bar % s.length) throw new Error(`${where}: grid is ${s.length} steps, bar is ${bar}: ${str}`);
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '.' || c === '-') continue;
    const v = c === 'X' ? 1 : c === 'x' ? 0.8 : c === 'o' ? 0.5 : c === 'f' || c === 'r' || c === 't' ? 0.8 : +c / 10;
    if (!(v > 0)) throw new Error(`${where}: grid character "${c}"`);
    if (c === 'f') out.push({ at: i - 0.09, v: v * 0.6 });
    out.push({ at: i, v });
    if (c === 'r') out.push({ at: i + 0.5, v: v * 0.8 });
    if (c === 't') out.push({ at: i + 1 / 3, v: v * 0.75 }, { at: i + 2 / 3, v: v * 0.85 });
  }
  return { hits: out, len: s.length };
}

/** Voice a chord close to the last voicing. o: { lo, hi, n, root: keep the root, only: chord steps allowed, best first, e.g. [5, 9, 1] } */
export function voicing(c, prev, { lo = 52, hi = 74, n = 4, root = true, only } = {}) {
  const pr = [];
  const add = i => {
    const p = (c.root + i) % 12;
    if (!pr.includes(p)) pr.push(p);
  };
  const iv = c.iv.map(i => i % 12);
  for (const i of iv) if (i === 3 || i === 4 || i === 5 || (i === 2 && !iv.some(x => x === 3 || x === 4))) add(i);
  for (const i of iv) if (i === 10 || i === 11 || i === 9) add(i);
  for (const i of iv) if (i === 2 || i === 6 || i === 1) add(i);
  if (iv.includes(8) || iv.includes(6)) add(iv.includes(8) ? 8 : 6);
  const has5 = iv.includes(7);
  if (root && pr.length < n) add(0);
  if (has5 && pr.length < n) add(7);
  if (pr.length < n) add(0);
  if (only) {
    pr.length = 0;
    for (const d of only) {
      const i = { 1: 0, 3: c.third, 5: c.fifth, 7: c.seventh, 9: iv.includes(2) ? 2 : undefined, 6: iv.includes(9) ? 9 : undefined }[d];
      if (i !== undefined) add(i);
    }
  }
  const use = pr.slice(0, n),
    extra = n - use.length,
    opts = use.map(p => {
      const o = [];
      for (let m = lo + ((((p - lo) % 12) + 12) % 12); m <= hi; m += 12) o.push(m);
      return o;
    });
  let best = null,
    bs = 1e9;
  const mid = (lo + hi) / 2;
  const rec = (i, acc) => {
    if (i === opts.length) {
      let v = acc.slice().sort((a, b) => a - b);
      for (let k = 0; k < extra; k++) {
        const d = [...v]
          .reverse()
          .map(x => x + 12)
          .concat(v.map(x => x - 12))
          .find(x => x >= lo && x <= hi && !v.includes(x) && [0, 7].includes((x - c.root + 120) % 12));
        if (d) v = [...v, d].sort((a, b) => a - b);
      }
      let s = 0;
      for (let k = 1; k < v.length; k++) {
        const d = v[k] - v[k - 1];
        if (d < 2) s += 9;
        else if (d < 3) s += v[k] < 64 ? 5 : 1.5;
        if (d < 4 && v[k - 1] < 53) s += 5;
        if (d > 12) s += 3;
      }
      for (let j = 0; j < v.length; j++) for (let k = j + 1; k < v.length; k++) if ((v[k] - v[j]) % 12 === 1) s += 14;
      const cen = v.reduce((a, b) => a + b, 0) / v.length;
      s += Math.abs(cen - mid) * 0.55;
      if (prev) {
        for (const x of v) s += Math.min(...prev.map(y => Math.abs(x - y))) * 1.1;
        s += Math.abs(v.at(-1) - prev.at(-1)) * 0.8;
      }
      if (s < bs) {
        bs = s;
        best = v;
      }
      return;
    }
    for (const m of opts[i]) rec(i + 1, [...acc, m]);
  };
  rec(0, []);
  return best || [lo];
}

const hashStr = s => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const rnd = seed => {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const pick = (v, s, d) => (v && typeof v === 'object' && !Array.isArray(v) ? (v[s] ?? v['*'] ?? d) : (v ?? d));
const tile = (items, len, total) => {
  const o = [];
  for (let k = 0; k * len < total - 1e-6; k++)
    for (const x of items) if (x.at + k * len < total - 1e-6) o.push({ ...x, at: x.at + k * len, g: x.g === undefined ? undefined : x.g + k * 1e4 });
  return o;
};

/** Compile one stem of a track into events in seconds.
 *  -> { id, bars, sec, form, chords, parts: [{ def, i, notes: [{ t, d, m, v, slur, at, len }], hits: [{ t, voice, v, at }] }] } */
export function compileStem(track, id) {
  const st = track.stems[id],
    bar = track.steps,
    stepSec = track.bar / bar,
    form = st.form || (st.bars ? [['A', st.bars]] : track.form),
    total = form.reduce((s, f) => s + f[1], 0),
    src = st.chords || track.chords || {},
    all = [];
  let b0 = 0;
  const secs = [];
  for (const [name, n] of form) {
    const first = (n * bar) % bar || bar,
      base = src[name] ?? src['*'],
      cs = base ? chords(base, bar, `${track.id}.${id}.chords.${name}`, first) : null;
    if (cs) for (const c of tile(cs, cs.len, n * bar)) all.push({ ...c, at: c.at + b0 * bar });
    secs.push({ name, at: b0 * bar, len: n * bar, cs, first });
    b0 += n;
  }
  all.len = total * bar;
  const sw = (track.swing ?? 0.5) * 2,
    unit = track.swingUnit || 1,
    warp = s => {
      if (sw === 1) return s;
      const p = Math.floor(s / (2 * unit)) * 2 * unit,
        f = (s - p) / unit;
      return p + (f < 1 ? f * sw : sw + (f - 1) * (2 - sw)) * unit;
    };
  const parts = st.parts.map((def, i) => {
    const r = rnd(hashStr(track.id + id + i + (def.inst || 'kit'))),
      g = () => (r() + r() + r() - 1.5) * 0.8,
      [hm, hv] = def.human || (def.kit ? [0.003, 0.05] : [0.005, 0.06]),
      notes = [],
      hits = [];
    let prev = null;
    for (const S of secs) {
      const w = `${track.id}.${id}[${i}].${S.name}`,
        lvl = pick(def.vel, S.name, 1),
        dyn = pick(def.dyn, S.name, null),
        dv = at => {
          if (!dyn) return lvl;
          const s = dyn.replace(/[\s|]/g, ''),
            x = at / bar,
            k = Math.min(s.length - 1, Math.floor(x)),
            a = +s[k],
            b = +(s[k + 1] ?? s[k]);
          return lvl * (0.4 + 0.0667 * (a + (b - a) * (x - k)));
        },
        put = n => notes.push({ ...n, at: n.at + S.at, v: Math.max(0.05, Math.min(1, n.v * dv(n.at) + g() * hv)), h: g() * hm });
      if (def.kit) {
        const flat = Object.values(def.play).every(v => typeof v === 'string'),
          p = flat ? def.play : pick(def.play, S.name, null);
        if (p)
          for (const [voice, s] of Object.entries(p)) {
            const q = grid(s, bar, w + '.' + voice, S.first);
            for (const x of tile(q.hits, q.len, S.len))
              hits.push({ voice, at: x.at + S.at, v: Math.max(0.05, Math.min(1, x.v * dv(x.at) + g() * hv)), h: g() * hm });
          }
        continue;
      }
      const gate = pick(def.gate, S.name, 1);
      if (def.play !== undefined) {
        const p = pick(def.play, S.name, null);
        if (p) {
          const cs = S.cs && Object.assign(S.cs.slice(), { len: S.cs.len }),
            key = pick(track.keys, S.name, track.key),
            q = line(p, { bar, first: S.first, defer: true }, w);
          if (q.len > S.len + 1e-6 || S.len % q.len > 1e-6) throw new Error(`${w}: ${q.len / bar} bars do not fit ${S.len / bar}`);
          if (!cs && q.notes.some(n => n.dg)) throw new Error(w + ': no chords');
          for (const x of resolve(tile(q.notes, q.len, S.len), { chords: cs, key, lo: def.lo })) {
            const n = { ...x, m: x.m + (def.tr || 0) };
            if (n.grace) n.grace = n.grace.map(m => m + (def.tr || 0));
            n.dur = n.stac ? Math.min(n.len * 0.5, 1.2) : n.len * gate;
            put(n);
          }
        }
      }
      const cp = pick(def.comp, S.name, null),
        ar = pick(def.arp, S.name, null),
        pd = pick(def.pad, S.name, null);
      if ((cp || ar || pd) && !S.cs) throw new Error(w + ': no chords');
      const V = {};
      const voiceAt = at => {
        const c = chordAt(S.cs, at);
        if (!V[c.at]) V[c.at] = prev = voicing(c.ch, prev, def.voice);
        return [V[c.at], c];
      };
      if (cp || ar || pd) for (const c of S.cs) voiceAt(c.at);
      if (cp) {
        const q = grid(cp, bar, w);
        const hs = tile(q.hits, q.len, S.len);
        hs.forEach((x, k) => {
          const [v, c] = voiceAt(x.at),
            nxt = hs[k + 1]?.at ?? S.len,
            cEnd = Math.floor(x.at / S.cs.len) * S.cs.len + c.at + c.len,
            L = def.len === 'hold' ? Math.min(nxt, Math.max(cEnd, x.at + 0.5)) - x.at : Math.min(def.len || 1, nxt - x.at);
          v.forEach((m, j) =>
            put({
              at: x.at,
              off: (def.strum || 0) * (Math.round(x.at) % 2 && def.updown ? v.length - 1 - j : j),
              len: L,
              dur: L * gate,
              m: m + (def.tr || 0),
              v: x.v,
            }),
          );
        });
      }
      if (ar) {
        const s = ar.replace(/[\s|]/g, ''),
          n = s.length;
        if (n % bar && bar % n) throw new Error(w + ': arp length ' + n);
        for (let k = 0; k < S.len; k++) {
          const ch = s[k % n];
          if (ch === '.' || ch === '-') continue;
          let L = 1;
          while (s[(k + L) % n] === '-' && L < 32) L++;
          const [v] = voiceAt(k),
            d = parseInt(ch, 36),
            m = v[d % v.length] + 12 * Math.floor(d / v.length);
          put({ at: k, len: L, dur: (def.ring || L) * gate, m: m + (def.tr || 0), v: 0.72 + (k % (bar / track.beats) === 0 ? 0.14 : 0) });
        }
      }
      if (pd) {
        const tl = tile(S.cs, S.cs.len, S.len);
        tl.forEach((c, k) => {
          if (k && def.tie && tl[k - 1].ch === c.ch) return;
          let L = c.len;
          for (let j = k + 1; def.tie && j < tl.length && tl[j].ch === c.ch; j++) L += tl[j].len;
          const [v] = voiceAt(c.at);
          v.forEach(m => put({ at: c.at, len: L, dur: L * gate, m: m + (def.tr || 0), v: 0.8 }));
        });
      }
    }
    for (const n of notes) {
      n.t = warp(n.at) * stepSec + n.h + (n.off || 0) + (def.late || 0);
      n.d = Math.max(0.02, n.dur * stepSec);
    }
    for (const n of hits) n.t = warp(n.at) * stepSec + n.h + ((def.kit[n.voice] || {}).late || 0);
    notes.sort((a, b) => a.t - b.t || a.m - b.m);
    hits.sort((a, b) => a.t - b.t);
    return { def, i, notes, hits };
  });
  return { id, bars: total, sec: total * track.bar, stepSec, form, secs, chords: all, parts };
}
export const compile = track => Object.fromEntries(Object.keys(track.stems).map(id => [id, compileStem(track, id)]));
