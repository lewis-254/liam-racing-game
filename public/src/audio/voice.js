// The radio voices. A tiny formant speaker: letters become sounds, sounds become a moving throat, and every character has their own.
// plan() is cheap and runs at once (it knows when each letter is spoken, so the interface can type along); speak() renders the audio, normally in the worker.
import { TAU, clamp, lerp, sat, smooth, soft, seed, bi, uni, db, mtof } from './synth.js';
export const VR = 22050; // plenty for a radio
const CF = 64; // samples per control frame (2.9 ms)

/* ------------------------------------------------------------ the cast */
// f0 Hz, size of the throat, rate, press 0 breathy..1 pushed, breath, range (melody width in semitones), decl (fall over a phrase),
// crisp: consonants, gap: space between words, rough: gravel, trem: age, swing: beat grid in seconds, radio: [low Hz, high Hz, drive, hiss, squelch]
export const CAST = {
  nuru: {
    f0: 158,
    size: 1.02,
    rate: 0.84,
    press: 0.42,
    breath: 0.085,
    range: 3.2,
    decl: 3,
    crisp: 0.9,
    gap: 0.02,
    trem: 0.011,
    creak: 0.5,
    tune: [0, 2, 1, -1, 0, 3],
    radio: [230, 3000, 1.25, 0.5, 0.8],
  },
  zawadi: {
    f0: 236,
    size: 1.15,
    rate: 1.2,
    press: 0.5,
    breath: 0.05,
    range: 5.6,
    decl: 1.5,
    crisp: 1,
    gap: 0,
    tune: [2, 5, 0, 4, 7, 1],
    radio: [330, 3500, 1.2, 0.4, 1],
  },
  baraka: {
    f0: 82,
    size: 0.85,
    rate: 0.76,
    press: 0.34,
    breath: 0.06,
    range: 2.6,
    decl: 2,
    crisp: 0.7,
    gap: 0.025,
    round: 0.12,
    tune: [0, 1, 0, 2, -1, 0],
    radio: [120, 2900, 1.5, 0.8, 1],
    lift: 6,
  },
  achieng: {
    f0: 208,
    size: 1.1,
    rate: 1.04,
    press: 0.66,
    breath: 0.03,
    range: 6.4,
    decl: 0.5,
    crisp: 1,
    gap: 0,
    swing: 0.125,
    tune: [0, 4, 7, 4, 9, 5, 7, 2],
    radio: [110, 6200, 1.7, 0.18, 0.3],
    double: 0.3,
    loud: -16,
  },
  naserian: {
    f0: 196,
    size: 1.11,
    rate: 0.97,
    press: 0.3,
    breath: 0.12,
    range: 1.9,
    decl: 1.4,
    crisp: 1.15,
    gap: 0.034,
    tune: [0, 1, 0, 1, 2, 0],
    radio: [300, 3900, 1, 0.22, 0.5],
  },
  radi: {
    f0: 128,
    size: 0.98,
    rate: 1.13,
    press: 0.86,
    breath: 0.07,
    range: 5,
    decl: 1,
    crisp: 1.1,
    gap: 0,
    rough: 0.55,
    tune: [0, 3, 5, 2, 6, 1],
    radio: [300, 3300, 3, 0.9, 1.3],
    loud: -16,
  },
  sable: {
    f0: 107,
    size: 0.97,
    rate: 0.86,
    press: 0.28,
    breath: 0.15,
    range: 1.1,
    decl: 1.6,
    crisp: 1.3,
    gap: 0.04,
    tune: [0, 0, 1, 0, -1, 0],
    thin: 1,
    radio: null,
    loud: -18,
    lift: 6,
  },
  kivuli: { f0: 146.83, size: 1, rate: 0.5, press: 0.3, breath: 0, range: 0, decl: 0, crisp: 0, gap: 0.1, tone: 1, tune: [0], radio: null },
  other: {
    f0: 170,
    size: 1.04,
    rate: 1.05,
    press: 0.5,
    breath: 0.06,
    range: 3.6,
    decl: 2,
    crisp: 1,
    gap: 0.01,
    tune: [0, 3, 1, 4, 2],
    radio: [300, 3200, 1.3, 0.6, 1],
  },
};
const MOODS = {
  // pitch st, range x, rate x, press +, breath +, loud dB
  neutral: [0, 1, 1, 0, 0, 0],
  warm: [0.4, 0.95, 0.95, -0.06, 0.035, -0.5],
  laugh: [2, 1.35, 1.06, 0.04, 0.02, 1],
  stern: [-1.2, 0.7, 0.97, 0.14, -0.02, 0.5],
  shock: [3.2, 1.45, 1.12, 0.1, 0.03, 1.5],
  sad: [-1.8, 0.6, 0.86, -0.1, 0.06, -2],
  gold: [0, 1, 1, 0, 0, 0],
};

/* ------------------------------------------------------------ letters to sounds */
const V = {
  a: [760, 1270, 2550, 0.094],
  A: [690, 1640, 2450, 0.09],
  e: [510, 1850, 2560, 0.084],
  i: [300, 2260, 3000, 0.08],
  I: [410, 1960, 2600, 0.068],
  o: [500, 900, 2480, 0.09],
  O: [610, 960, 2480, 0.094],
  u: [330, 860, 2280, 0.08],
  U: [450, 1080, 2300, 0.068],
  V: [640, 1210, 2450, 0.076],
  '@': [520, 1420, 2450, 0.052],
  R: [490, 1340, 1750, 0.098],
};
const GLIDE = { 1: 'aI', 2: 'eI', 3: 'OI', 4: 'aU', 5: 'oU', 6: 'iu' }; // two-part vowels
// kind, voiced, locus F1 F2 F3, seconds, noise Hz, noise Q, noise level
const C = {
  p: ['stop', 0, 260, 880, 2200, 0.06, 900, 0.7, 0.5],
  b: ['stop', 1, 240, 860, 2200, 0.052, 700, 0.7, 0.32],
  t: ['stop', 0, 280, 1750, 2650, 0.06, 3700, 1, 0.7],
  d: ['stop', 1, 260, 1720, 2650, 0.05, 3200, 1, 0.42],
  k: ['stop', 0, 280, 2000, 2450, 0.064, 1850, 1.8, 0.75],
  g: ['stop', 1, 260, 1950, 2400, 0.054, 1650, 1.8, 0.42],
  C: ['stop', 0, 280, 1900, 2600, 0.085, 2600, 1.2, 0.8, 1],
  J: ['stop', 1, 270, 1880, 2550, 0.07, 2400, 1.2, 0.5, 1],
  f: ['fric', 0, 300, 1000, 2200, 0.07, 3000, 0.4, 0.26],
  v: ['fric', 1, 280, 1000, 2200, 0.05, 2400, 0.4, 0.14],
  s: ['fric', 0, 300, 1700, 2600, 0.074, 4600, 1.5, 0.62],
  z: ['fric', 1, 280, 1700, 2600, 0.058, 4300, 1.4, 0.34],
  S: ['fric', 0, 300, 1850, 2550, 0.078, 2700, 1.3, 0.7],
  T: ['fric', 0, 300, 1400, 2500, 0.062, 3600, 0.5, 0.2],
  D: ['fric', 1, 280, 1400, 2500, 0.038, 2600, 0.5, 0.1],
  h: ['asp', 0, 0, 0, 0, 0.046, 0, 0, 0],
  m: ['nasal', 1, 260, 980, 2150, 0.056],
  n: ['nasal', 1, 270, 1580, 2550, 0.05],
  N: ['nasal', 1, 270, 2050, 2500, 0.058],
  l: ['liq', 1, 360, 1130, 2700, 0.044],
  r: ['tap', 1, 400, 1380, 1850, 0.036],
  w: ['liq', 1, 310, 690, 2250, 0.044],
  y: ['liq', 1, 280, 2250, 2950, 0.04],
};
const WORDS = {
  a: '@',
  an: 'An',
  the: 'D@',
  to: 'tu',
  of: 'Ov',
  and: 'And',
  you: 'yu',
  your: 'yOr',
  i: '1',
  im: '1m',
  is: 'Iz',
  it: 'It',
  its: 'Its',
  was: 'wOz',
  are: 'ar',
  were: 'wR',
  be: 'bi',
  he: 'hi',
  she: 'Si',
  we: 'wi',
  me: 'mi',
  my: 'm1',
  by: 'b1',
  they: 'D2',
  there: 'Der',
  their: 'Der',
  this: 'DIs',
  that: 'DAt',
  what: 'wOt',
  who: 'hu',
  one: 'wVn',
  once: 'wVns',
  two: 'tu',
  some: 'sVm',
  someone: 'sVmwVn',
  come: 'kVm',
  love: 'lVv',
  have: 'hAv',
  give: 'gIv',
  said: 'sed',
  says: 'sez',
  do: 'du',
  does: 'dVz',
  dont: 'd5nt',
  wont: 'w5nt',
  go: 'g5',
  no: 'n5',
  so: 's5',
  know: 'n5',
  knew: 'n6',
  road: 'r5d',
  okay: '5k2',
  eye: '1',
  egg: 'eg',
  year: 'yir',
  years: 'yirz',
  here: 'hir',
  good: 'gUd',
  look: 'lUk',
  put: 'pUt',
  all: 'Ol',
  again: '@gen',
  nobody: 'n5bOdi',
  any: 'eni',
  people: 'pipOl',
  woman: 'wUm@n',
  water: 'wOtR',
  world: 'wRld',
  word: 'wRd',
  every: 'evri',
  very: 'veri',
  ive: '1v',
  ill: '1l',
  id: '1d',
  could: 'kUd',
  would: 'wUd',
  should: 'SUd',
  mountain: 'm4nt@n',
  father: 'faDR',
  mother: 'mVDR',
  against: '@genst',
  minute: 'mInIt',
  machine: 'm@Sin',
  geyser: 'gizR',
  stopped: 'stOpt',
  stop: 'stOp',
  warm: 'wOrm',
  heart: 'hart',
  car: 'kar',
  oh: '5',
  ha: 'ha',
  nuru: 'nuru',
  haha: 'haha',
  achieng: 'atSjeN',
  nyika: 'nyika',
  moto: 'moto',
  on: 'On',
  off: 'Of',
  in: 'In',
  fly: 'fl1',
  sky: 'sk1',
  why: 'w1',
  try: 'tr1',
  dry: 'dr1',
  cry: 'kr1',
};
const WEAK = new Set(
  'a an the to of and is it its was are were be he she we me my by they that this for in on at as or but your you will with from had has have do does can would could there i im'.split(
    ' ',
  ),
);
const RULES = [
  // [pattern, sounds]; first match wins
  [/^tch/, 'C'],
  [/^dge/, 'J'],
  [/^ch/, 'C'],
  [/^sh/, 'S'],
  [/^th/, 'T'],
  [/^ph/, 'f'],
  [/^wh/, 'w'],
  [/^ck/, 'k'],
  [/^ght/, 't'],
  [/^igh/, '1'],
  [/^eigh/, '2'],
  [/^ough/, 'O'],
  [/^augh/, 'O'],
  [/^gh/, 'g'],
  [/^ng(?![aeiou])/, 'N'],
  [/^ng/, 'Ng'],
  [/^qu/, 'kw'],
  [/^x/, 'ks'],
  [/^tion/, 'S@n'],
  [/^c(?=[eiy])/, 's'],
  [/^c/, 'k'],
  [/^ge$/, 'J'],
  [/^j/, 'J'],
  [/^ee|^ea(?!r[dt])|^ie(?=[a-z])|^ei/, 'i'],
  [/^ey$/, 'i'],
  [/^oo(?=k)/, 'U'],
  [/^oo|^ue$/, 'u'],
  [/^ou/, '4'],
  [/^ow$|^oa|^ow(?=n$)/, '5'],
  [/^ow/, '4'],
  [/^oi|^oy/, '3'],
  [/^ai|^ay|^ey/, '2'],
  [/^au|^aw/, 'O'],
  [/^ew/, '6'],
  [/^(er|ir|ur)(?![aeiou])/, 'R'],
  [/^ar(?![aeiou])/, 'ar'],
  [/^or(?![aeiou])/, 'Or'],
  [/^all/, 'Ol'],
  [/^a(?=[^aeiouwxy']e(s|d)?$)/, '2'],
  [/^i(?=[^aeiouwxy']e(s|d)?$)/, '1'],
  [/^o(?=[^aeiouwxy']e(s|d)?$)/, '5'],
  [/^u(?=[^aeiouwxy']e(s|d)?$)/, 'u'],
  [/^e(d|s)?$/, '$1'],
  [/^y$/, 'i'],
  [/^y(?=[aeiou])/, 'y'],
  [/^y/, 'I'],
  [/^a/, 'A'],
  [/^e/, 'e'],
  [/^i/, 'I'],
  [/^o/, 'O'],
  [/^u/, 'V'],
  [/^([bcdfghjklmnpqrstvwz])\1/, '$1'],
  [/^[bdfghklmnprstvwz]/, '$0'],
];
const SWAHILI = /^(?:(?:ng'?|ny|sh|ch|th|dh|gh|mb|nd|nj|nz|mw|kw|bw|mk|mt|ms|mch|[bcdfghjklmnprstvwyz])?[aeiou])+$/,
  ENGLISH = new Set(
    'are here there were where more some same time one home like made take make came race before fire side gone done none line nine five late line hole pole rule fine move love give have live sure name game wire tire hate date care rare safe wide wife life mine nice ice like bite road idea into also area hello polite machine minute tomato potato before hope use'.split(
      ' ',
    ),
  );
/** word -> [{ p, i: letter index, n: letters covered }] */
export function sounds(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, ''),
    known = WORDS[w];
  if (!w) return [];
  if (known !== undefined) {
    const p = [...known];
    return p.map((c, k) => ({ p: c, i: Math.floor((k / p.length) * word.length), n: 1 }));
  }
  const pure =
      (w.length > 3 && SWAHILI.test(w) && !ENGLISH.has(w) && !/e$/.test(w)) ||
      /^(bibi|susu|shosh|koko|kogo|haraka|haina|baraka|jiji|moto|kilele)$/.test(w),
    out = [];
  let i = 0;
  while (i < w.length) {
    const rest = w.slice(i);
    if (pure && 'aeiou'.includes(w[i])) {
      out.push({ p: w[i], i, n: 1 });
      i++;
      continue;
    }
    let hit = null;
    for (const [re, to] of RULES) {
      const m = re.exec(rest);
      if (m) {
        hit = [m[0].length, to.replace('$0', m[0]).replace('$1', m[1] || '')];
        break;
      }
    }
    if (!hit) {
      i++;
      continue;
    }
    const [n, to] = hit;
    [...to].forEach((c, k) => out.push({ p: c === 'c' ? 'k' : c, i: i + Math.min(k, n - 1), n: k === to.length - 1 ? n - Math.min(k, n - 1) : 1 }));
    i += n;
  }
  if (!out.some(s => V[s.p] || GLIDE[s.p])) out.push({ p: '@', i: w.length - 1, n: 1 });
  return out;
}

/* ------------------------------------------------------------ the plan: what is said, when, and on which note */
/** Returns { duration, times: Float32Array (one per character), segs, who, ... }. Pure arithmetic, well under a millisecond. */
export function plan(who, text, { rate = 1, mood = 'neutral', radio } = {}) {
  const v = CAST[who] || CAST.other,
    M = MOODS[mood] || MOODS.neutral,
    spd = v.rate * rate * M[2],
    segs = [],
    times = new Float32Array(text.length),
    rad = radio === false ? null : v.radio;
  let t = rad ? 0.13 : 0.04;
  let h = 0;
  for (const c of who + text) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const at = k => ((h >>> ((k * 5) % 27)) & 15) / 15;
  if (v.tone) return tone(v, text, t, spd, who);
  // before the words: a gasp, or a laugh that could not wait
  if (mood === 'laugh' && text.length > 14 && at(1) > 0.35 && who !== 'naserian') {
    const n = 2 + (at(2) > 0.6 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      segs.push(
        { t, d: 0.035, a: 'h', v: 'V', st: 4 - k * 1.6, av: 0, ah: 0.5 },
        { t: t + 0.035, d: 0.07, a: 'V', v: 'V', st: 4 - k * 1.8, av: 0.7 - k * 0.12, ah: 0.2 },
      );
      t += (0.135 / spd) * v.rate;
    }
    t += 0.05;
  } else if (mood === 'shock' && at(1) > 0.3) {
    segs.push({ t, d: 0.13, a: 'V', v: 'V', st: 5, av: 0, ah: 0.42, inh: 1 });
    t += 0.2;
  }
  // phrases end at punctuation; each has its own melody
  const re = /([A-Za-z0-9\u2019']+)|([^A-Za-z0-9\u2019']+)/g,
    toks = [];
  for (let m; (m = re.exec(text));) toks.push({ s: m[0], i: m.index, word: !!m[1] });
  let k = 0,
    beat = 0;
  while (k < toks.length) {
    let e = k;
    while (e < toks.length && (toks[e].word || !/[.,!?;:\u2026\u2014]/.test(toks[e].s))) e++;
    const stop = e < toks.length ? toks[e].s : '.',
      q = /\?/.test(stop),
      x = /!/.test(stop),
      comma = /[,;:\u2014]/.test(stop) && !/[.!?]/.test(stop),
      words = toks.slice(k, e).filter(o => o.word);
    const P = [];
    let sy = 0;
    words.forEach((o, wi) => {
      const caps = o.s.length > 1 && /^[A-Z]+$/.test(o.s) && !/^(FM|II)$/.test(o.s),
        num = /^\d/.test(o.s),
        S = sounds(num ? 'number' : o.s),
        weak = WEAK.has(o.s.toLowerCase().replace(/[^a-z]/g, '')) && !caps;
      let first = true;
      for (const q2 of S) {
        const vow = !!(V[q2.p] || GLIDE[q2.p]);
        P.push({ ...q2, i: o.i + (num ? 0 : q2.i), vow, sy: vow ? sy++ : sy, word: wi, weak, caps, stress: vow && first && !weak, end: false });
        if (vow) first = false;
      }
      if (S.length) P[P.length - 1].end = true;
    });
    const total = Math.max(1, sy),
      hi = (x ? 2.4 : 0) + M[0];
    let last = -1;
    P.forEach((o, j) => {
      if (o.vow) last = j;
    });
    P.forEach((o, j) => {
      const next = P[j + 1],
        u = o.sy / total,
        mel = v.tune[(o.sy + (h & 7)) % v.tune.length] / 7,
        acc = o.stress ? 1 : 0;
      let st = hi + v.range * M[1] * (mel * 0.75 + acc * 0.3 - 0.2 + (o.caps ? 0.75 : 0)) - v.decl * u;
      const lastSyl = o.sy >= total - 1;
      let st2 = st;
      if (q && o.sy >= total - 2) {
        st = hi + (lastSyl ? 1.5 : -0.8);
        st2 = lastSyl ? hi + 6.5 : st + 1;
      } else if (lastSyl && comma) {
        st2 = st + 1.6;
      } else if (lastSyl) {
        st = hi - v.decl * 0.7 + (x ? 1.5 : 0);
        st2 = st - (x ? 4.5 : 3.4);
      }
      let dur;
      const len = (o.vow ? (o.stress ? 1.16 : o.weak ? 0.74 : 0.96) * (o.caps ? 1.4 : 1) * (j === last ? 1.5 : 1) : 1) / spd;
      times[o.i] = t;
      const wa = (o.weak ? 0.72 : o.stress ? 1 : 0.86) * (o.caps ? 1.25 : 1);
      if (o.vow) {
        const g = GLIDE[o.p];
        dur = (g ? 0.125 : V[o.p][3]) * len;
        if (v.swing) {
          const step = v.swing / rate,
            end = Math.ceil((t + dur - 0.02) / step) * step;
          if (o.stress && end - t < dur * 1.9) dur = Math.max(dur, end - t);
        }
        if (g) segs.push({ t, d: dur, a: g[0], v: g[1] === 'u' ? 'u' : g[1], st, st2, av: wa });
        else segs.push({ t, d: dur, a: o.p, v: o.p, st, st2, av: wa });
      } else {
        dur = C[o.p][5] * (0.62 + 0.38 / spd) * (j && !P[j - 1].vow ? 0.8 : 1);
        segs.push({ t, d: dur, c: o.p, st, st2: st, av: wa, next: next ? next.p : null });
      }
      t += dur;
      if (o.end) t += v.gap / spd;
    });
    // punctuation, and the breath after it
    if (e < toks.length) {
      const tk = toks[e];
      times[tk.i] = t;
      t += ((comma ? 0.13 : /\u2026|\.\./.test(stop) ? 0.42 : 0.25) / Math.sqrt(spd)) * (e === toks.length - 1 ? 0 : 1);
      if (v.swing) t = Math.ceil(t / v.swing) * v.swing;
    }
    k = e + 1;
  }
  // every letter gets a time, spread evenly between the sounds we know
  let li = -1,
    lt = segs.length ? 0 : t;
  for (let i = 0; i < text.length; i++)
    if (times[i] > 0 || i === 0) {
      const a = Math.max(0, li),
        ta = li < 0 ? times[i] || t : lt;
      for (let j = a + 1; j < i; j++) times[j] = ta + ((times[i] - ta) * (j - a)) / (i - a);
      if (times[i] < ta) times[i] = ta;
      li = i;
      lt = times[i];
    }
  for (let j = li + 1; j < text.length; j++) times[j] = lt + ((t - lt) * (j - li)) / Math.max(1, text.length - li);
  const voiced = t;
  t += rad ? 0.2 : 0.12;
  return { who, v, segs, times, voiced, duration: t, M, rad, seed: h | 1, text };
}
/** Kivuli does not speak. It sings one note, and the vowels are places it stops on the way up the harmonics. */
function tone(v, text, t0, spd, who) {
  const vow = [...text.toLowerCase()].filter(c => 'aeiou'.includes(c));
  const n = Math.max(1, vow.length),
    d = (0.8 / spd) * 0.6 + n * 0.34,
    times = new Float32Array(text.length);
  for (let i = 0; i < text.length; i++) times[i] = t0 + 0.12 + (d * 0.7 * i) / Math.max(1, text.length);
  return {
    who,
    v,
    tone: vow.length ? vow : ['a'],
    up: /\?/.test(text),
    times,
    voiced: t0 + d,
    duration: t0 + d + 1.7,
    segs: [],
    rad: null,
    M: MOODS.neutral,
    seed: 5,
    t0,
    d,
  };
}

/* ------------------------------------------------------------ the throat */
const smoothTrack = (x, r) => {
  if (r < 1) return x;
  const n = x.length,
    y = new Float32Array(n);
  let s = 0,
    c = 0;
  for (let i = -r; i < n; i++) {
    const a = i + r,
      b = i - r - 1;
    if (a < n) {
      s += x[a];
      c++;
    }
    if (b >= 0) {
      s -= x[b];
      c--;
    }
    if (i >= 0) y[i] = s / c;
  }
  return y;
};
class Res {
  constructor() {
    this.a = 1;
    this.b = 0;
    this.c = 0;
    this.y = 0;
    this.z = 0;
  }
  set(f, bw) {
    const r = Math.exp((-Math.PI * bw) / VR);
    this.c = -r * r;
    this.b = 2 * r * Math.cos((TAU * Math.min(f, VR * 0.46)) / VR);
    this.a = 1 - this.b - this.c;
  }
  run(x) {
    const y = this.a * x + this.b * this.y + this.c * this.z;
    this.z = this.y;
    this.y = y;
    return y;
  }
}
class Bq {
  constructor(type, f, q, g = 0) {
    const w = (TAU * Math.min(f, VR * 0.47)) / VR,
      c = Math.cos(w),
      al = Math.sin(w) / (2 * q),
      A = Math.pow(10, g / 40);
    let b0,
      b1,
      b2,
      a0,
      a1 = -2 * c,
      a2;
    if (type === 'lp') {
      b1 = 1 - c;
      b0 = b2 = b1 / 2;
      a0 = 1 + al;
      a2 = 1 - al;
    } else if (type === 'hp') {
      b1 = -(1 + c);
      b0 = b2 = (1 + c) / 2;
      a0 = 1 + al;
      a2 = 1 - al;
    } else if (type === 'hs') {
      const q2 = 2 * Math.sqrt(A) * al;
      b0 = A * (A + 1 + (A - 1) * c + q2);
      b1 = -2 * A * (A - 1 + (A + 1) * c);
      b2 = A * (A + 1 + (A - 1) * c - q2);
      a0 = A + 1 - (A - 1) * c + q2;
      a1 = 2 * (A - 1 - (A + 1) * c);
      a2 = A + 1 - (A - 1) * c - q2;
    } else if (type === 'bp') {
      b0 = al;
      b1 = 0;
      b2 = -al;
      a0 = 1 + al;
      a2 = 1 - al;
    } else {
      b0 = 1 + al * A;
      b1 = -2 * c;
      b2 = 1 - al * A;
      a0 = 1 + al / A;
      a2 = 1 - al / A;
    }
    this.k = [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
    this.p = 0;
    this.q = 0;
  }
  on(x) {
    const [b0, b1, b2, a1, a2] = this.k;
    let { p, q } = this;
    for (let i = 0; i < x.length; i++) {
      const v = x[i],
        y = b0 * v + p;
      p = b1 * v - a1 * y + q;
      q = b2 * v - a2 * y;
      x[i] = y;
    }
    return x;
  }
}

/** Render a plan. Returns a mono Float32Array at VR. */
export function speak(pl) {
  const { v, M } = pl,
    n = Math.ceil(pl.duration * VR),
    x = new Float32Array(n);
  seed(pl.seed);
  if (pl.tone) return sing(pl, x);
  const m = Math.ceil(n / CF) + 2,
    T = {};
  for (const k of ['f0', 'av', 'ah', 'af', 'ff', 'fq', 'f1', 'f2', 'f3', 'bw']) T[k] = new Float32Array(m);
  T.ff.fill(3000);
  T.fq.fill(1);
  T.bw.fill(1);
  let pf = V['@'],
    ps = 0,
    last = 0;
  const put = (a, b, fn) => {
    const i0 = Math.max(0, Math.round((a * VR) / CF)),
      i1 = Math.min(m, Math.max(i0 + 1, Math.round((b * VR) / CF)));
    for (let i = i0; i < i1; i++) fn(i, (i - i0) / Math.max(1, i1 - i0));
    last = Math.max(last, i1);
  };
  const tgt = p => V[p] || V[GLIDE[p]?.[0]] || V['@'];
  const crisp = v.crisp,
    rd = v.round || 0;
  let filled = 0;
  for (const s of pl.segs) {
    // hold the mouth where it was during gaps
    put(filled, s.t, i => {
      T.f1[i] = pf[0];
      T.f2[i] = pf[1];
      T.f3[i] = pf[2];
      T.f0[i] = ps;
    });
    filled = s.t + s.d;
    if (!s.c) {
      const A = V[s.a] || V['@'],
        B = V[s.v] || A;
      put(s.t, s.t + s.d, (i, u) => {
        const w = smooth(0.25, 0.85, u);
        T.f1[i] = lerp(A[0], B[0], w);
        T.f2[i] = lerp(A[1], B[1], w) * (1 - rd);
        T.f3[i] = lerp(A[2], B[2], w);
        T.av[i] = s.av * (1 - 0.18 * u);
        T.ah[i] = s.ah || 0;
        T.f0[i] = s.st + ((s.st2 ?? s.st) - s.st) * Math.pow(u, 1.5);
        if (s.inh) T.ah[i] = s.ah * Math.sin(Math.PI * Math.sqrt(u));
      });
      pf = [B[0], B[1] * (1 - rd), B[2]];
      ps = s.st2 ?? s.st;
      continue;
    }
    const c = C[s.c],
      [kind, vd, l1, l2, l3, , nf, nq, na] = c,
      nx = s.next ? tgt(s.next) : pf,
      loc = kind === 'asp' ? nx : [l1, s.c === 'k' || s.c === 'g' ? clamp(nx[1] * 1.12, 1100, 2400) : lerp(l2, nx[1], 0.22), l3];
    put(s.t, s.t + s.d, i => {
      T.f1[i] = loc[0];
      T.f2[i] = loc[1];
      T.f3[i] = loc[2];
      T.f0[i] = s.st;
    });
    pf = loc;
    ps = s.st;
    const e = s.t + s.d;
    if (kind === 'stop') {
      const b = c[9] ? 0.045 : vd ? 0.011 : 0.015,
        cl = Math.max(0.012, s.d - b - (vd ? 0 : 0.012)),
        f = s.c === 'k' || s.c === 'g' ? clamp(nx[1] * 1.1, 1000, 2600) : nf;
      if (vd)
        put(s.t, s.t + cl, i => {
          T.av[i] = 0.16;
          T.bw[i] = 1.8;
        });
      put(s.t + cl, s.t + cl + b, (i, u) => {
        T.af[i] = na * crisp * (1 - 0.5 * u);
        T.ff[i] = f;
        T.fq[i] = nq;
        if (vd) T.av[i] = 0.3;
      });
      if (!vd)
        put(s.t + cl + b, e + 0.014, i => {
          T.ah[i] = 0.34;
        });
    } else if (kind === 'fric')
      put(s.t, e, (i, u) => {
        T.af[i] = na * crisp * Math.sin(Math.PI * (0.12 + 0.8 * u));
        T.ff[i] = nf;
        T.fq[i] = nq;
        if (vd) T.av[i] = 0.42;
      });
    else if (kind === 'asp')
      put(s.t, e, i => {
        T.ah[i] = 0.5;
      });
    else if (kind === 'nasal')
      put(s.t, e, i => {
        T.av[i] = 0.52 * s.av;
        T.bw[i] = 1.9;
      });
    else if (kind === 'liq')
      put(s.t, e, i => {
        T.av[i] = 0.7 * s.av;
      });
    else if (kind === 'tap')
      put(s.t, e, (i, u) => {
        T.av[i] = s.av * (0.75 - 0.5 * Math.sin(Math.PI * u));
      });
  }
  put(filled, pl.duration, i => {
    T.f1[i] = pf[0];
    T.f2[i] = pf[1];
    T.f3[i] = pf[2];
    T.f0[i] = ps - 1;
  });
  const S = { f0: 13, f1: 5, f2: 6, f3: 6, av: 2, ah: 2, af: 0, bw: 2 };
  for (const k in S) T[k] = smoothTrack(T[k], S[k]);
  T.f0 = smoothTrack(T.f0, 5);
  // breathe life into it: source, then five resonances in a row, then the hiss of the consonants
  const press = sat(v.press + M[3]),
    br = Math.max(0, v.breath + M[4]),
    oq = lerp(0.8, 0.44, press),
    kt = 1 - Math.exp((-TAU * lerp(1200, 4200, press)) / VR),
    R = [0, 1, 2, 3, 4].map(() => new Res()),
    sz = v.size;
  let p = 0,
    y = 0,
    g0 = 1,
    wob = 0,
    wt = 0,
    wa = 0,
    sub = 0,
    b1 = 0,
    b2 = 0,
    lpn = 0,
    fk = -1,
    fd = 1,
    a1 = 0,
    a2 = 0,
    a3 = 0;
  R[3].set(3500 * sz, 230);
  R[4].set(4500 * sz, 320);
  const rough = v.rough || 0,
    trem = v.trem || 0,
    creak = v.creak || 0;
  for (let i = 0; i < n; i++) {
    const c = i / CF,
      k = c | 0,
      u = c - k;
    if (i % CF === 0) {
      const bw = T.bw[k];
      R[0].set(T.f1[k] * sz, 75 * bw);
      R[1].set(T.f2[k] * sz, 100 * bw);
      R[2].set(T.f3[k] * sz, 150 * bw);
      if ((wt -= CF) <= 0) {
        wt = VR * (0.03 + 0.05 * uni());
        wa = bi();
      }
      wob += (wa - wob) * 0.12;
    }
    const av = T.av[k] + (T.av[k + 1] - T.av[k]) * u,
      ah = T.ah[k] + (T.ah[k + 1] - T.ah[k]) * u,
      af = T.af[k],
      st = T.f0[k] + (T.f0[k + 1] - T.f0[k]) * u,
      t = i / VR;
    const f0 = v.f0 * Math.pow(2, st / 12) * (1 + trem * Math.sin(TAU * 5.1 * t) + (0.006 + 0.03 * rough) * wob);
    p += f0 / VR;
    if (p >= 1) {
      p -= 1;
      sub ^= 1;
      const low = creak * smooth(-2.5, -5, st);
      g0 = 1 + (0.03 + 0.2 * rough) * bi() - (rough * 0.55 + low * 0.6) * sub;
    }
    const q = p / oq,
      gl = q < 1 ? 2 * q - 3 * q * q : 0;
    y += kt * (gl - y);
    const w = bi();
    lpn += 0.55 * (w - lpn);
    let s = y * av * g0 * 1.1 + lpn * (ah * 0.55 + br * av * (q < 1 ? 1 : 0.3));
    for (let j = 4; j >= 0; j--) s = R[j].run(s);
    if (af > 0.001) {
      if (k !== fk) {
        fk = k;
        const g = Math.tan((Math.PI * Math.min(T.ff[k], 8000)) / VR);
        fd = 1 / T.fq[k];
        a1 = 1 / (1 + g * (g + fd));
        a2 = g * a1;
        a3 = g * a2;
      }
      const v3 = w - b2,
        v1 = a1 * b1 + a2 * v3,
        v2 = b2 + a2 * b1 + a3 * v3;
      b1 = 2 * v1 - b1;
      b2 = 2 * v2 - b2;
      s += v1 * fd * af * 0.9;
    } else {
      b1 *= 0.9;
      b2 *= 0.9;
    }
    x[i] = s;
  }
  return finish(x, pl);
}
/** Even out, then put it through the right radio. */
function finish(x, pl) {
  const { v, rad, M } = pl,
    n = x.length;
  new Bq('hp', 70, 0.7).on(x);
  new Bq('hs', 1250, 0.6, v.lift ?? 7).on(x);
  // a quick compressor, so a whisper and a shout both reach the driver
  let e = 0;
  const at = 1 - Math.exp(-1 / (0.004 * VR)),
    re = 1 - Math.exp(-1 / (0.09 * VR));
  let pk = 0;
  for (const s of x) pk = Math.max(pk, Math.abs(s));
  const nrm = 0.8 / (pk || 1);
  for (let i = 0; i < n; i++) {
    const s = x[i] * nrm,
      a = Math.abs(s);
    e += (a - e) * (a > e ? at : re);
    x[i] = s * Math.pow(Math.max(e, 0.02) / 0.3, -0.5);
  }
  if (v.thin) {
    new Bq('hp', 330, 0.8).on(x);
    new Bq('hp', 260, 0.7).on(x);
    new Bq('pk', 2700, 0.9, 4).on(x);
    new Bq('lp', 7600, 0.7).on(x);
  }
  if (!rad) {
    let a = 0;
    for (const s of x) a += s * s;
    const g = 0.3 / Math.sqrt(a / (n * 0.7) || 1);
    for (let i = 0; i < n; i++) x[i] = soft(x[i] * g * 1.1) * 0.42;
    level(x, pl, v.loud ?? -18);
    const f = Math.min(n, 300);
    for (let i = 0; i < f; i++) {
      x[i] *= i / f;
      x[n - 1 - i] *= i / f;
    }
    return x;
  }
  const [lo, hi, drv, hiss, sq] = rad;
  for (const f of [new Bq('hp', lo, 0.8), new Bq('hp', lo * 0.9, 0.7), new Bq('pk', Math.min(1700, hi * 0.55), 0.9, 4.5)]) f.on(x);
  let a = 0;
  for (const s of x) a += s * s;
  const k = 0.3 / Math.sqrt(a / (n * 0.7) || 1),
    dn = 1 / soft(drv * 0.9);
  for (let i = 0; i < n; i++) x[i] = soft(x[i] * k * drv) * dn * 0.42;
  if (v.double) {
    const d = Math.round(0.021 * VR);
    for (let i = n - 1; i >= d; i--) x[i] += x[i - d] * v.double;
  }
  // carrier hiss under the words, a click and a breath of static either end
  const on = 0.02,
    off = Math.min(pl.duration - 0.15, pl.voiced + 0.02);
  let y = 0,
    z = 0,
    cr = 0;
  for (let i = 0; i < n; i++) {
    const t = i / VR,
      w = bi();
    if (uni() > 0.9994) cr = 0.5 * bi();
    cr *= 0.86;
    let g = t > on && t < off + 0.02 ? 0.011 * hiss : 0;
    if (t > on && t < on + 0.075) g += 0.12 * sq * Math.exp(-(t - on) / 0.026);
    if (t > off && t < off + 0.13) g += 0.17 * sq * (1 - smooth(0.09, 0.13, t - off)) * (0.5 + 0.5 * Math.exp(-(t - off) / 0.03));
    y += 0.5 * (w - y);
    z += 0.12 * (y - z);
    x[i] += (y - z) * g * 1.7 + cr * g * 2;
  }
  const cl = (t, g) => {
    const i0 = Math.round(t * VR);
    for (let i = 0; i < 90 && i0 + i < n; i++) x[i0 + i] += g * Math.exp(-i / 14) * Math.sin((TAU * 1450 * i) / VR);
  };
  cl(on, 0.13 * sq);
  cl(off + 0.11, 0.16 * sq);
  new Bq('lp', hi, 0.8).on(x);
  new Bq('lp', hi * 1.12, 0.7).on(x);
  level(x, pl, (v.loud ?? -17) + M[5]);
  const f = 200;
  for (let i = 0; i < f; i++) {
    x[i] *= i / f;
    x[n - 1 - i] *= i / f;
  }
  return x;
}
/** Set the speaking level (gated rms, close enough to loudness for a band-limited voice) and round off anything over -6 dBFS. */
function level(x, pl, target) {
  const w = Math.round(0.05 * VR),
    z = [];
  for (let i = 0; i + w <= x.length; i += w) {
    let a = 0;
    for (let k = 0; k < w; k++) a += x[i + k] * x[i + k];
    z.push(a / w);
  }
  const m = Math.max(...z),
    on = z.filter(q => q > m * 0.04),
    g = db(target - 1.2) / Math.sqrt(on.reduce((a, b) => a + b, 0) / (on.length || 1) || 1);
  for (let i = 0; i < x.length; i++) {
    const s = x[i] * g,
      a = Math.abs(s);
    x[i] = a < 0.32 ? s : Math.sign(s) * (0.32 + 0.18 * soft((a - 0.32) / 0.18));
  }
}
/** One note, twenty-four harmonics, and a mouth made of light moving between them. */
function sing(pl, x) {
  const n = x.length,
    f = pl.v.f0,
    N = 26,
    ph = new Float64Array(N),
    vw = pl.tone,
    d = pl.d,
    F = t => {
      const u = clamp((t - pl.t0) / d, 0, 0.9999) * vw.length,
        i = Math.min(vw.length - 1, u | 0),
        j = Math.min(vw.length - 1, i + 1),
        w = smooth(0.35, 1, u - i);
      const A = V[vw[i]],
        B = V[vw[j]];
      return [lerp(A[0], B[0], w), lerp(A[1], B[1], w)];
    };
  const det = Array.from({ length: N }, () => bi() * 0.0016);
  const amp = new Float32Array(N);
  for (let i = 0; i < n; i++) {
    const t = i / VR,
      u = sat((t - pl.t0) / d),
      lift = pl.up ? 1 + (Math.pow(2, 5 / 12) - 1) * smooth(0.42, 0.78, u) : 1,
      env = smooth(pl.t0, pl.t0 + 0.3, t) * (t > pl.t0 + d ? Math.exp(-(t - pl.t0 - d) / 0.5) : 1);
    if (i % 32 === 0) {
      const [f1, f2] = F(t);
      for (let k = 0; k < N; k++) {
        const h = f * lift * (k + 1),
          a = Math.exp(-Math.pow((h - f1) / 150, 2)) + 0.6 * Math.exp(-Math.pow((h - f2) / 170, 2)) + (k < 2 ? 0.3 : 0.035 / (1 + k * 0.2));
        amp[k] += (a - amp[k]) * 0.08;
      }
    }
    let s = 0;
    for (let k = 0; k < N; k++) {
      ph[k] += (f * lift * (k + 1) * (1 + det[k])) / VR;
      s += Math.sin(TAU * ph[k]) * amp[k];
    }
    x[i] = s * env * (1 + 0.06 * Math.sin(TAU * 3.1 * t));
  }
  // a long, dark, very large room
  const D = [1487, 1777, 2131, 2557],
    B = D.map(q => new Float32Array(q)),
    ix = [0, 0, 0, 0],
    lp = [0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    let s = 0;
    const o = [];
    for (let j = 0; j < 4; j++) {
      lp[j] += 0.3 * (B[j][ix[j]] - lp[j]);
      o[j] = lp[j] * 0.86;
      s += o[j];
    }
    s *= 0.5;
    for (let j = 0; j < 4; j++) {
      B[j][ix[j]] = o[j] - s + x[i] * 0.4;
      if (++ix[j] === D[j]) ix[j] = 0;
    }
    x[i] = x[i] * 0.75 + (o[0] - o[1] + o[2] - o[3]) * 0.55;
  }
  let p = 0;
  for (const s of x) p = Math.max(p, Math.abs(s));
  const T = Math.min(n, 0.4 * VR);
  for (let i = 0; i < n; i++) x[i] *= (0.36 / (p || 1)) * Math.min(1, (n - i) / T);
  return x;
}
/** The shortest possible word, for typing without a voice line. */
export const blip = (who, ch = 'a') => {
  const c = 'aeiou'.includes(ch.toLowerCase()) ? ch.toLowerCase() : 'aeiou'[ch.charCodeAt(0) % 5],
    pl = plan(who, c, { radio: false });
  pl.duration = pl.voiced + 0.05;
  return pl;
};
