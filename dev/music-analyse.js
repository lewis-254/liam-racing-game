// Analysis for the soundtrack, shared by dev/music.html and dev/music-check.mjs. Not shipped.
// Symbolic checks (does the tune fit the harmony, do parts clash, is the motif there) and signal measurements (loudness, bands, seams, stereo).
import { compile, chordAt, nameOf } from '/src/audio/music/notation.js';
import { fft, lufs, toDb, biquad, filt } from '/src/audio/music/dsp.js';

const PITCHED = id => !['low', 'high'].includes(id);
/** All pitched notes of the chosen stems, with the chord under each. */
export function notesOf(track, ids) {
  const C = compile(track),
    out = [];
  for (const id of ids || Object.keys(C)) {
    const S = C[id];
    if (!S) continue;
    for (const p of S.parts)
      for (let k = 0; k < p.notes.length; k++) {
        const n = p.notes[k],
          a = p.notes[k - 1],
          b = p.notes[k + 1],
          solo = !(a && a.at === n.at) && !(b && b.at === n.at),
          stepOut = solo && b && Math.abs(b.m - n.m) <= 2 && b.m !== n.m;
        out.push({
          solo,
          pass: stepOut && a && Math.abs(a.m - n.m) <= 2 && a.m !== n.m,
          falls: stepOut && b.m < n.m,
          ...n,
          stem: id,
          part: p.def.name || p.def.inst,
          inst: p.def.inst,
          db: p.def.db || 0,
          len: Math.min(n.len, n.dur),
          chord: S.chords.length ? chordAt(S.chords, n.at) : null,
          bars: S.bars,
        });
      }
  }
  return out;
}
const DEG = ['1', 'b9', '9', 'b3', '3', '11', '#11', '5', 'b13', '13', 'b7', '7'];
/** Notes that sit on a strong beat or are held, and do not belong to the chord or its usual colours. */
export function strays(track, ids = ['bed', 'bass', 'harm', 'lead', 'choir', 'lift', 'main', 'tune']) {
  const beat = track.steps / track.beats,
    bad = [];
  for (const n of notesOf(track, ids)) {
    if (!n.chord) continue;
    const c = n.chord.ch,
      i = (((n.m - c.root) % 12) + 12) % 12,
      tone = c.iv.some(x => x % 12 === i) || n.m % 12 === c.bass;
    if (tone) continue;
    const minor = c.minor,
      soft =
        [2, 9].includes(i) ||
        (minor && i === 5) ||
        (minor && i === 10) ||
        (!minor && i === 11 && !c.iv.some(x => x % 12 === 10)) ||
        (c.iv.some(x => x % 12 === 5) && i === 5);
    const strong = Math.abs(n.at / beat - Math.round(n.at / beat)) < 0.01,
      long = n.len >= beat * 0.99;
    if (soft ? false : ((strong && n.len >= beat * 0.5) || long) && (n.len * track.bar) / track.steps > 0.4)
      bad.push({
        bar: Math.floor(n.at / track.steps) + 1,
        beat: +((n.at % track.steps) / beat + 1).toFixed(2),
        stem: n.stem,
        part: n.part,
        note: nameOf(n.m),
        as: DEG[i],
        over: c.sym,
        len: +(n.len / beat).toFixed(2),
      });
  }
  return bad;
}
/** Two parts holding notes a semitone (or minor ninth) apart for at least `secs` seconds. Major sevenths inside a chord are allowed, and so are passing notes and suspensions that fall by step, and a tune a major seventh above a major root or a minor third (maj7 and m9 colours). */
export function clashes(track, ids = ['bed', 'bass', 'harm', 'lead', 'choir', 'main', 'tune'], secs = 0.45) {
  const beat = track.steps / track.beats,
    hold = secs / (track.bar / track.beats),
    base = notesOf(track, ids),
    total = Math.max(...base.map(n => n.bars)),
    N = base
      .flatMap(n => Array.from({ length: Math.floor(total / n.bars) }, (_, k) => (k ? { ...n, at: n.at + k * n.bars * track.steps } : n)))
      .sort((a, b) => a.at - b.at),
    out = [];
  for (let i = 0; i < N.length; i++)
    for (let j = i + 1; j < N.length; j++) {
      const a = N[i],
        b = N[j];
      if (b.at >= a.at + a.len) {
        if (b.at > a.at + track.steps * 2) break;
        continue;
      }
      const ov = (Math.min(a.at + a.len, b.at + b.len) - b.at) / beat;
      if (ov < hold) continue;
      const lo = Math.min(a.m, b.m),
        d = Math.abs(a.m - b.m),
        k = d % 12;
      if ((k !== 1 && k !== 11) || d > 13) continue;
      if (ov <= 1.01 && (a.pass || b.pass)) continue;
      if (ov <= 1.51 && a.falls && a.at < b.at) continue;
      const c = b.chord?.ch,
        has = m => c && (c.iv.some(x => (c.root + x) % 12 === m % 12) || c.bass === m % 12);
      if (k === 11 && has(a.m) && has(b.m)) continue;
      if (d === 11 && c && lo % 12 === (c.minor ? c.root + 3 : c.root) % 12) continue;
      out.push({
        bar: Math.floor(b.at / track.steps) + 1,
        beat: +((b.at % track.steps) / beat + 1).toFixed(2),
        a: `${a.part} ${nameOf(a.m)}`,
        b: `${b.part} ${nameOf(b.m)}`,
        semis: d,
        over: c?.sym,
        beats: +ov.toFixed(2),
      });
    }
  return out;
}
/** Where the five-note motif (up 5, up 2, up 5, down 3) appears as consecutive notes of one part. loose: any register for each step. */
export function motif(track) {
  const C = compile(track),
    want = [5, 2, 5, -3],
    hits = [];
  for (const [id, S] of Object.entries(C))
    for (const p of S.parts) {
      const byAt = new Map();
      for (const n of p.notes) {
        const k = n.at;
        if (!byAt.has(k) || byAt.get(k).m < n.m) byAt.set(k, n);
      }
      const L = [...byAt.values()].sort((a, b) => a.at - b.at);
      for (let i = 0; i + 4 < L.length; i++) {
        let whole = true,
          loose = true;
        for (let k = 0; k < 4; k++) {
          const d = L[i + k + 1].m - L[i + k].m;
          if (d !== want[k]) whole = false;
          if ((((d - want[k]) % 12) + 12) % 12) loose = false;
        }
        if (whole || loose)
          hits.push({
            stem: id,
            part: p.def.name || p.def.inst,
            bar: Math.floor(L[i].at / track.steps) + 1,
            beat: +((L[i].at % track.steps) / (track.steps / track.beats) + 1).toFixed(2),
            whole,
            steps: L.slice(i, i + 5)
              .map((n, k, a) => +((a[k + 1]?.at ?? n.at + n.len) - n.at).toFixed(2))
              .join(' '),
          });
      }
    }
  return hits;
}
/** Text score: chords and one line per part with the role of every note. */
export function score(track, ids) {
  const C = compile(track),
    out = [];
  for (const id of ids || Object.keys(C)) {
    const S = C[id];
    if (!S) continue;
    for (const p of S.parts) {
      if (!p.notes.length) continue;
      out.push(`== ${id} / ${p.def.name || p.def.inst}`);
      for (let b = 0; b < S.bars; b++) {
        const ns = p.notes.filter(n => n.at >= b * track.steps - 0.01 && n.at < (b + 1) * track.steps - 0.01);
        if (!ns.length) continue;
        const cs = S.chords
          .filter(c => c.at >= b * track.steps && c.at < (b + 1) * track.steps)
          .map(c => c.ch.sym)
          .join(' ');
        out.push(
          `${String(b + 1).padStart(3)} [${cs}] ` +
            ns
              .map(n => {
                const c = S.chords.length ? chordAt(S.chords, n.at).ch : null;
                return `${nameOf(n.m)}${c ? '(' + DEG[(((n.m - c.root) % 12) + 12) % 12] + ')' : ''}:${+n.len.toFixed(2)}`;
              })
              .join(' '),
        );
      }
    }
  }
  return out.join('\n');
}

// ---------------------------------------------------------------- signal
export const BANDS = [
  ['sub', 20, 60],
  ['bass', 60, 120],
  ['lowmid', 120, 300],
  ['mid', 300, 1000],
  ['upper', 1000, 3000],
  ['presence', 3000, 6000],
  ['air', 6000, 16000],
];
/** Average power spectrum of a buffer (mean of both channels), and level per band in dB. */
export function bands(l, r, sr, win = 8192) {
  const re = new Float32Array(win),
    im = new Float32Array(win),
    P = new Float64Array(win / 2),
    hop = Math.max(win, Math.floor(l.length / 160));
  let c = 0;
  for (let o = 0; o + win <= l.length; o += hop) {
    for (let i = 0; i < win; i++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / win);
      re[i] = l[o + i] * w;
      im[i] = (r || l)[o + i] * w;
    }
    fft(re, im);
    for (let k = 1; k < win / 2; k++) P[k] += re[k] * re[k] + im[k] * im[k] + re[win - k] * re[win - k] + im[win - k] * im[win - k];
    c++;
  }
  const norm = 1 / (c * win * win * 0.375 * 2 * 1);
  const at = f => (f / sr) * win,
    out = {};
  for (const [n, a, b] of BANDS) {
    let s = 0;
    for (let k = Math.max(1, Math.ceil(at(a))); k < Math.min(win / 2, at(b)); k++) s += P[k];
    out[n] = 10 * Math.log10(s * norm + 1e-12);
  }
  return { bands: out, power: P, norm, win };
}
/** Third-octave levels, for comparing with a target curve. */
export function thirds(l, r, sr) {
  const { power, norm, win } = bands(l, r, sr, 16384),
    out = [];
  for (let f = 31.5; f < Math.min(16500, sr / 2.3); f *= Math.pow(2, 1 / 3)) {
    let s = 0;
    for (let k = Math.max(1, Math.floor(((f * 0.891) / sr) * win)); k <= Math.min(win / 2 - 1, ((f * 1.122) / sr) * win); k++) s += power[k];
    out.push([f, 10 * Math.log10(s * norm + 1e-12)]);
  }
  return out;
}
/** Loop seam: how sharply the wave bends across the loop point, compared with the sharpest bend its own note attacks make anywhere else. Over 1.2 is a click. */
export function seam(l, r, sr) {
  const one = x => {
    const n = x.length,
      w = Math.floor(sr * 0.02),
      st = [];
    for (let o = w; o + w < n; o += w) {
      let m = 0;
      for (let i = o; i < o + w; i++) m = Math.max(m, Math.abs(x[i] - 2 * x[i - 1] + x[i - 2]));
      st.push(m);
    }
    const typical = st.reduce((a, b) => Math.max(a, b), 1e-6),
      m = Math.max(Math.abs(x[0] - 2 * x[n - 1] + x[n - 2]), Math.abs(x[1] - 2 * x[0] + x[n - 1]));
    let a = 0,
      b = 0;
    for (let i = 0; i < w; i++) {
      a += x[n - 1 - i] ** 2;
      b += x[i] ** 2;
    }
    return { jump: m / Math.max(typical, 1e-5), abs: m, before: 10 * Math.log10(a / w + 1e-10), after: 10 * Math.log10(b / w + 1e-10) };
  };
  const a = one(l);
  if (!r) return a;
  const b = one(r);
  return a.jump > b.jump ? a : b;
}
/** Correlation of the two sides, overall and below 150 Hz. */
export function stereo(l, r, sr) {
  if (!r) return { corr: 1, low: 1, balance: 0, monoLoss: 0 };
  const c = (a, b) => {
    let x = 0,
      y = 0,
      z = 0;
    for (let i = 0; i < a.length; i += 2) {
      x += a[i] * b[i];
      y += a[i] * a[i];
      z += b[i] * b[i];
    }
    return [
      x / Math.sqrt(y * z + 1e-12),
      10 * Math.log10((y + 1e-12) / (z + 1e-12)),
      10 * Math.log10((y + z + 2 * x + 1e-12) / (2 * (y + z) + 1e-12)),
    ];
  };
  const [corr, balance, monoLoss] = c(l, r),
    a = filt(l.slice(), biquad('lp', 150, 0.7, 0, sr)),
    b = filt(r.slice(), biquad('lp', 150, 0.7, 0, sr));
  return { corr, balance, monoLoss, low: c(a, b)[0] };
}
export const peakOf = (l, r) => {
  let p = 0;
  for (const x of r ? [l, r] : [l])
    for (let i = 0; i < x.length; i++) {
      const a = Math.abs(x[i]);
      if (a > p) p = a;
    }
  return p;
};
/** Resample a stem to rate `out` the way the browser plays it (linear interpolation) and add it into a mix, looping. */
export function addStem(mix, s, gain, out) {
  const n = mix[0].length,
    st = s.sr / out,
    N = s.l.length;
  for (const [c, x] of [
    [0, s.l],
    [1, s.r || s.l],
  ]) {
    const d = mix[c];
    let p = 0;
    for (let i = 0; i < n; i++) {
      const k = p | 0,
        f = p - k,
        a = x[k],
        b = x[k + 1 === N ? 0 : k + 1];
      d[i] += (a + (b - a) * f) * gain;
      p += st;
      if (p >= N) p -= N;
    }
  }
}
export { lufs, toDb, PITCHED };
