// Renders sounds away from the main thread. audio.js runs two of these: one fills the sound book, one stands by for voices and places.
import { SR } from './synth.js';
import { BOOK, render } from './sfx.js';
import { SOUNDS, renderPlace } from './ambience.js';
import { speak, blip, VR } from './voice.js';

/** Halve the rate of anything with nothing up there, and fold to mono what is mono: most of the book ends up a third of its size. */
function shrink(ch, sr, tight, loop) {
  let [L, R] = ch;
  const n = L.length;
  if (R) {
    let d = 0,
      s = 0;
    for (let i = 0; i < n; i += 3) {
      const a = L[i] - R[i];
      d += a * a;
      s += L[i] * L[i] + R[i] * R[i];
    }
    if (d < s * 1e-5) R = null;
  }
  if (sr < 40000 || n < 2000 || (loop && n & 1)) return { ch: R ? [L, R] : [L], sr };
  let e = 0,
    h = 0,
    lp = 0,
    lq = 0;
  const k = 1 - Math.exp((-2 * Math.PI * 7500) / sr);
  for (let i = 0; i < n; i++) {
    const x = L[i];
    lp += k * (x - lp);
    const y = x - lp;
    lq += k * (y - lq);
    const z = y - lq;
    e += x * x;
    h += z * z;
  }
  if (h > e * (tight ? 2e-3 : 2e-4)) return { ch: R ? [L, R] : [L], sr };
  const m = n >> 1,
    H = [0.4960937, 0.3105469, 0, -0.0917969, 0, 0.0400391, 0, -0.015625, 0, 0.0039062],
    half = x => {
      const o = new Float32Array(m);
      for (let i = 0; i < m; i++) {
        let s = x[2 * i] * H[0];
        for (let j = 1; j < 10; j++) {
          if (!H[j]) continue;
          const p = 2 * i + j,
            q = 2 * i - j;
          s += H[j] * ((p < n ? x[p] : loop ? x[p - n] : 0) + (q >= 0 ? x[q] : loop ? x[q + n] : 0));
        }
        o[i] = s;
      }
      return o;
    };
  return { ch: R ? [half(L), half(R)] : [half(L)], sr: sr / 2 };
}
/** job: { name, variant } from the book or a place, { plan } a line of speech, { blip, ch } one syllable. -> { ch: [Float32Array], sr } */
export function make(job) {
  if (job.plan) return { ch: [speak(job.plan)], sr: VR };
  if (job.blip) return { ch: [speak(blip(job.blip, job.ch))], sr: VR };
  const e = SOUNDS[job.name] || BOOK[job.name];
  if (!e && !job.name.startsWith('rev:')) throw new Error('No sound called ' + job.name);
  return shrink((SOUNDS[job.name] ? renderPlace : render)(job.name, job.variant), SR, job.tight, !!e?.[3]?.loop);
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope)
  self.onmessage = ({ data }) => {
    try {
      const r = make(data);
      self.postMessage(
        { id: data.id, ...r },
        r.ch.map(c => c.buffer),
      );
    } catch (e) {
      self.postMessage({ id: data.id, error: String(e?.message || e) });
    }
  };
