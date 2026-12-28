// Turns one stem of a track into a stereo (or mono) buffer that loops without a seam. Pure maths: runs in the worker, on the page or in Node.
import { hashStr, db, eq, halve, scale, trimTail } from './dsp.js';
import { compileStem } from './notation.js';
import { INST, PHRASED, clearBanks } from './instruments.js';
import { hit } from './drums.js';
import { reverb, echo, addUp2, pump, limit, tape, monoLow } from './space.js';
import LEVELS from './levels.js';

// Sample-rate classes as a share of the output rate. Bass and pads do not need the top octave, and memory is precious on phones.
const RATES = [
  { full: 1, high: 2 / 3, mid: 1 / 2, low: 1 / 3 },
  { full: 2 / 3, high: 1 / 2, mid: 2 / 5, low: 1 / 4 },
  { full: 1 / 2, high: 2 / 5, mid: 1 / 3, low: 1 / 4 },
];
export const stemRate = (st, base, lite) => Math.round(base * RATES[lite][st.rate || 'mid']);
const level = v => Math.pow(10, v - 1); // velocity to gain: 20 dB between a whisper and a full hit

/** Add a note into a circular (or one-shot) stereo pair. */
function mix(L, R, a, b, at, gl, gr, loop) {
  const n = L.length,
    len = a.length;
  let i = 0,
    j = at;
  if (loop) j = ((j % n) + n) % n;
  else if (j < 0) {
    i = -j;
    j = 0;
  }
  while (i < len) {
    const m = Math.min(len - i, n - j);
    if (m <= 0) break;
    if (R)
      for (let k = 0; k < m; k++) {
        L[j + k] += a[i + k] * gl;
        R[j + k] += b[i + k] * gr;
      }
    else for (let k = 0; k < m; k++) L[j + k] += a[i + k] * gl;
    i += m;
    j = 0;
    if (!loop) break;
  }
}

export class Renderer {
  constructor({ base = 48000, lite = 0 } = {}) {
    this.base = base;
    this.lite = lite;
    this.cache = new Map();
  }
  clear() {
    this.cache.clear();
    clearBanks();
  }
  sample(key, sr, make) {
    let s = this.cache.get(key);
    if (!s) {
      s = make();
      this.cache.set(key, (s = trimTail(s.l, s.r, sr)));
    }
    return s;
  }
  /** Render stem `id` of `track` in one go. -> { l, r, sr, sec, bars, gr } */
  stem(track, id, opts) {
    const g = this.run(track, id, opts);
    for (;;) {
      const s = g.next();
      if (s.done) return s.value;
    }
  }
  /** The same, a slice at a time, for browsers that cannot render in a worker. */
  async stemAsync(track, id, slice = 7) {
    const g = this.run(track, id);
    for (;;) {
      const t = performance.now();
      do {
        const s = g.next();
        if (s.done) return s.value;
      } while (performance.now() - t < slice);
      await new Promise(r => setTimeout(r, 4));
    }
  }
  /** solo / voice: one part or one drum (for calibration), raw: ignore the level table. Pauses between notes and between effects. */
  *run(track, id, { solo = -1, voice = null, dry = false, raw = false } = {}) {
    const table = raw ? null : LEVELS[track.id],
      lv = i => table?.stems?.[id]?.[i] ?? 0;
    const st = track.stems[id],
      C = compileStem(track, id),
      sr = stemRate(st, this.base, this.lite),
      loop = track.loop !== false && st.loop !== false,
      extra = loop ? 0 : (st.tail ?? track.tail ?? 3),
      n = Math.round(((C.sec + extra) * sr) / 2) * 2,
      h = n >> 1,
      hr = sr / 2,
      mono = !!st.mono,
      fx = { ...track.fx, ...st.fx };
    const L = new Float32Array(n),
      R = mono ? null : new Float32Array(n),
      W = {};
    const bus = k => W[k] || (W[k] = [new Float32Array(h), new Float32Array(h)]);
    const place = (s, t, g, pan, rev, ec) => {
      const at = Math.round(t * sr),
        a = ((pan + 1) * Math.PI) / 4,
        st2 = !!s.r,
        gl = g * (st2 ? Math.min(1, 1 - pan) * 0.7071 : Math.cos(a)),
        gr = g * (st2 ? Math.min(1, 1 + pan) * 0.7071 : Math.sin(a));
      if (mono) mix(L, null, s.l, null, at, g * 0.7071, 0, loop);
      else mix(L, R, s.l, s.r || s.l, at, gl, gr, loop);
      if ((rev || ec) && !mono && !dry) {
        if (!s.hl) {
          s.hl = halve(s.l);
          s.hr = s.r ? halve(s.r) : s.hl;
        }
        if (rev) {
          const [x, y] = bus('rev');
          mix(x, y, s.hl, s.hr, at >> 1, gl * rev, gr * rev, loop);
        }
        if (ec) {
          const [x, y] = bus('echo');
          mix(x, y, s.hl, s.hr, at >> 1, gl * ec, gr * ec, loop);
        }
      }
    };
    for (const p of C.parts) {
      if (solo >= 0 && p.i !== solo) continue;
      this.cache.clear();
      const d = p.def,
        g0 = db((d.db || 0) + (d.kit ? 0 : lv(p.i))),
        kv = d.kit ? lv(p.i) || {} : null,
        rev = d.rev || 0,
        ec = d.echo || 0,
        seed0 = hashStr(track.id + d.inst + p.i),
        o = d.o || {},
        ok = d.inst + JSON.stringify(o) + sr;
      if (d.kit) {
        const rr = {};
        for (const e of p.hits) {
          if (voice && e.voice !== voice) continue;
          const k = d.kit[e.voice];
          if (!k) throw new Error(`${track.id}.${id}: kit has no ${e.voice}`);
          const name = k.use || e.voice,
            vq = Math.max(0.25, Math.round(e.v * 4) / 4),
            q = (rr[e.voice] = ((rr[e.voice] || 0) + 1) % (k.rr || 3)),
            tune = (k.tune || 0) + (k.tr || 0);
          const s = this.sample(`${name}|${tune}|${vq}|${q}|${sr}|${k.dur || 0}`, sr, () =>
            hit(name, { vel: vq, sr, seed: q * 17 + 3, tune: tune + (q - 1) * 0.12, dur: k.dur }),
          );
          place(
            s,
            e.t - (k.pre || 0),
            g0 * db((k.db || 0) + (kv[e.voice] || 0)) * level(e.v),
            (k.pan || 0) * (k.alt && q % 2 ? -1 : 1),
            k.rev ?? rev,
            k.echo ?? ec,
          );
          yield;
        }
        continue;
      }
      if (PHRASED.has(d.inst)) {
        for (const ph of phrases(p.notes, C.stepSec, d.join ?? 1.05)) {
          const t0 = ph[0].t,
            notes = [];
          for (const e of ph) {
            const a = notes.at(-1),
              t = Math.max(a ? a.t + 0.02 : 0, e.t - t0);
            if (e.grace)
              e.grace.forEach((m, k) => notes.push({ t: Math.max(0, t - 0.05 * (e.grace.length - k)), d: 0.06, m, v: e.v * 0.8, slur: k > 0 }));
            if (a && a.t + a.d > t) a.d = t - a.t;
            notes.push({ t, d: e.d, m: e.m, v: Math.round(e.v * 10) / 10, slur: e.slur || !!e.grace });
          }
          const key =
            ok +
            notes
              .map(e => `${e.m},${Math.round((e.t / C.stepSec) * 4)},${Math.round((e.d / C.stepSec) * 4)},${Math.round(e.v * 4)}${e.slur ? 's' : ''}`)
              .join(' ');
          const s = this.sample(key, sr, () => INST[d.inst]({ notes, sr, seed: seed0 % 9973, o }));
          place(s, t0, g0, d.pan || 0, rev, ec);
          yield;
        }
        continue;
      }
      let c = 0;
      for (const e of p.notes) {
        const vq = Math.max(0.2, Math.round(e.v * 5) / 5),
          dq = Math.round(e.d * 50) / 50 || 0.02,
          q = c++ % (d.rr || 1);
        const pan = d.fan ? Math.max(-1, Math.min(1, (d.pan || 0) + d.fan * (((e.m * 7) % 5) / 2 - 1))) : d.pan || 0;
        const play = (m, dur, v, t) =>
          place(
            this.sample(`${ok}|${m}|${dur}|${v}|${q}`, sr, () => INST[d.inst]({ m, dur, vel: v, sr, seed: (seed0 % 9973) + q * 37 + m, o })),
            t,
            g0 * level(e.v),
            pan,
            rev,
            ec,
          );
        if (e.grace) e.grace.forEach((m, k) => play(m, 0.06, Math.max(0.2, Math.round((vq - 0.2) * 5) / 5), e.t - 0.055 * (e.grace.length - k)));
        play(e.m, dq, vq, e.t);
        yield;
      }
    }
    this.cache.clear();
    if (!dry && !mono) {
      const wet = [new Float32Array(h), new Float32Array(h)];
      let any = false;
      if (W.echo) {
        const E = fx.echo || {},
          tm = (E.steps || (track.steps / track.beats) * 0.75) * C.stepSec * hr;
        const [a, b] = W.echo;
        echo(a, b, wet[0], wet[1], { time: tm, fb: E.fb ?? 0.38, lp: E.lp ?? 3400, hp: E.hp ?? 300, gain: E.gain ?? 1 }, hr, loop);
        any = true;
        if (E.rev !== 0) {
          const [x, y] = bus('rev'),
            k = E.rev ?? 0.35;
          for (let i = 0; i < h; i++) {
            x[i] += wet[0][i] * k;
            y[i] += wet[1][i] * k;
          }
        }
      }
      if (W.rev) {
        reverb(fx.place || 'court', hr, W.rev[0], W.rev[1], wet[0], wet[1], 1, loop);
        any = true;
      }
      yield;
      if (any) {
        addUp2(wet[0], L, 1, loop);
        addUp2(wet[1], R, 1, loop);
      }
    }
    const chs = R ? [L, R] : [L],
      pre = loop ? Math.min(n, (sr * 0.25) | 0) : 0;
    if (dry) return { l: L, r: R, sr, sec: C.sec, bars: C.bars, gr: 0 };
    yield;
    if (sr < this.base * 0.9) for (const x of chs) eq(x, [['hs', sr * 0.36, 0.6, 4.5]], sr, pre); // browsers stretch low-rate buffers with straight lines, which dulls the top: lean against it
    yield;
    if (fx.eq) for (const x of chs) eq(x, fx.eq, sr, pre);
    yield;
    if (fx.pump) {
      const hits = kicks(track, C.sec, sr);
      if (hits.length) pump(chs, hits, fx.pump.depth ?? 3, (fx.pump.rel ?? 0.16) * sr, sr);
    }
    if (R && fx.width !== undefined) {
      const w = (1 - fx.width) / 2;
      for (let i = 0; i < n; i++) {
        const d = (L[i] - R[i]) * w;
        L[i] -= d;
        R[i] += d;
      }
    }
    if (R && fx.mono !== 0) monoLow(L, R, fx.mono || 120, sr, pre);
    {
      const g = db((st.db || 0) + (table?.trim || 0) + ((id === 'sunbird' && table?.sunbird) || 0));
      if (g !== 1) for (const x of chs) scale(x, g);
    }
    if (fx.tape) tape(chs, fx.tape);
    yield;
    let gr = 0;
    if (fx.limit) gr = limit(chs, db(fx.limit), sr, { loop, rel: fx.rel ?? 0.08 });
    return { l: L, r: R, sr, sec: C.sec, bars: C.bars, gr, tail: extra };
  }
}
/** Group a monophonic line into breaths: notes closer than `join` steps belong together. */
function phrases(notes, step, join) {
  const out = [];
  let cur = null,
    end = -9;
  for (const n of notes) {
    if (!cur || n.t - end > join * step) out.push((cur = []));
    cur.push(n);
    end = n.t + Math.max(n.d, n.len * step);
  }
  return out;
}
const kickCache = new WeakMap();
/** Kick times (samples) of the low drum stem, repeated to fill `sec`. */
function kicks(track, sec, sr) {
  let k = kickCache.get(track);
  if (!k) {
    const id = track.pumpFrom || 'low';
    k = { len: 1, t: [] };
    if (track.stems[id]) {
      const C = compileStem(track, id);
      k.len = C.sec;
      for (const p of C.parts) for (const e of p.hits) if (/^kick/.test(p.def.kit[e.voice]?.use || e.voice) && e.v > 0.45) k.t.push(e.t);
    }
    kickCache.set(track, k);
  }
  const o = [];
  for (let a = 0; a < sec - 0.01; a += k.len) for (const t of k.t) if (a + t < sec) o.push(Math.round((a + t) * sr));
  return o;
}
