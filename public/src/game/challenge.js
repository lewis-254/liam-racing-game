// A lap in a link. "Send this lap to a friend" makes an address that carries the whole lap inside it: whoever opens it races
// your ghost, in the same car, on the same road. Nothing is stored anywhere and nothing goes through a server: the part of an
// address after the # never leaves the browser.
//
// Inside: a small header, then four smooth curves (when, how far right, height, heading), every six metres. Each value
// is guessed from the two before it and only the surprise is written down, in as few bits as it needs (Rice coding).
// A lap comes to about a thousand letters, exact to a few centimetres and a thousandth of a second.
import { SPECS } from '../car/specs.js';
import { WORLD_IDS } from '../world/info.js';
import { fits } from './recorder.js';

const VERSION = 1;
const CARS = Object.keys(SPECS),
  PARTS = ['engine', 'grip', 'boost'];
const FINE = { t: 500, d: 10, y: 10, a: 40 }; // steps per second, metre, metre, radian
const CHANNELS = Object.keys(FINE);
const NAME = /[^\p{L}\p{N} ._-]/gu;
const COLOR = /^#[0-9a-f]{6}$/i;
const NONE = 1023;

// ── bits ─────────────────────────────────────────────────────────────────────
class Writer {
  bytes = [];
  free = 0;
  bit(b) {
    if (!this.free) {
      this.bytes.push(0);
      this.free = 8;
    }
    this.free--;
    if (b) this.bytes[this.bytes.length - 1] |= 1 << this.free;
  }
  put(value, bits) {
    for (let i = bits - 1; i >= 0; i--) this.bit((value >>> i) & 1);
  }
  /** small numbers in few bits: a count of ones, a zero, then k plain bits. Very large ones are written out in full. */
  rice(n, k) {
    const z = n >= 0 ? n * 2 : -n * 2 - 1,
      q = z >>> k;
    if (q > 23) {
      for (let i = 0; i < 24; i++) this.bit(1);
      this.put(z, 24);
      return;
    }
    for (let i = 0; i < q; i++) this.bit(1);
    this.bit(0);
    this.put(z & ((1 << k) - 1), k);
  }
}
class Reader {
  at = 0;
  constructor(bytes) {
    this.bytes = bytes;
  }
  bit() {
    const i = this.at >> 3;
    if (i >= this.bytes.length) throw new Error('too short');
    return (this.bytes[i] >> (7 - (this.at++ & 7))) & 1;
  }
  put(bits) {
    let v = 0;
    for (let i = 0; i < bits; i++) v = v * 2 + this.bit();
    return v;
  }
  rice(k) {
    let q = 0;
    while (q < 24 && this.bit()) q++;
    const z = q === 24 ? this.put(24) : q * 2 ** k + this.put(k);
    return z % 2 ? -(z + 1) / 2 : z / 2;
  }
}
const riceBits = (list, k) =>
  list.reduce((sum, n) => {
    const z = n >= 0 ? n * 2 : -n * 2 - 1,
      q = z >>> k;
    return sum + (q > 23 ? 48 : q + 1 + k);
  }, 0);

const toText = bytes =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const fromText = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

/** second differences: what is left after guessing that things go on as they were */
const surprises = list => list.map((v, i) => v - (i > 1 ? 2 * list[i - 1] - list[i - 2] : i ? list[i - 1] : 0));

// ── a lap to text and back ───────────────────────────────────────────────────
/** lap: { world, car, up: { engine, grip, boost }, paint, paint2, number, name, length (of the road, metres), rec: { step, n, time, d, t, y, a } } */
export function packLap({ world, car, up, paint, paint2, number, name, length, rec }) {
  const w = new Writer(),
    n = rec.n;
  w.put(VERSION, 4);
  w.put(WORLD_IDS.indexOf(world), 3);
  w.put(CARS.indexOf(car), 4);
  for (const k of PARTS) w.put(Math.min(3, up?.[k] || 0), 2);
  w.put(Math.round(length), 13);
  w.put(Math.round(rec.time * 1000), 20);
  w.put(Number.isFinite(number) ? Math.min(999, Math.max(0, Math.round(number))) : NONE, 10); // a car that was never given a number wears its own
  for (const c of [paint, paint2]) {
    const ok = COLOR.test(c || '');
    w.bit(ok);
    if (ok) w.put(parseInt(c.slice(1), 16), 24);
  }
  const letters = new TextEncoder().encode(cleanName(name));
  w.put(letters.length, 6);
  for (const b of letters) w.put(b, 8);
  w.put(n, 10);
  for (const c of CHANNELS) {
    const list = surprises(Array.from({ length: n }, (_, i) => Math.round(rec[c][i] * FINE[c])));
    let k = 0;
    for (let q = 1; q < 12; q++) if (riceBits(list, q) < riceBits(list, k)) k = q;
    w.put(k, 4);
    for (const v of list) w.rice(v, k);
  }
  return toText(w.bytes);
}

/** The lap in a piece of text, or null if it is not one. Everything is checked: links come from anywhere. */
export function unpackLap(text) {
  try {
    if (typeof text !== 'string' || text.length > 4000 || !/^[\w-]+$/.test(text)) return null;
    const r = new Reader(fromText(text));
    if (r.put(4) !== VERSION) return null;
    const world = WORLD_IDS[r.put(3)],
      car = CARS[r.put(4)],
      up = Object.fromEntries(PARTS.map(k => [k, r.put(2)])),
      length = r.put(13),
      time = r.put(20) / 1000,
      worn = r.put(10),
      number = worn > 999 ? null : worn;
    const color = () => (r.bit() ? '#' + r.put(24).toString(16).padStart(6, '0') : null),
      paint = color(),
      paint2 = color();
    const name = cleanName(new TextDecoder().decode(Uint8Array.from({ length: r.put(6) }, () => r.put(8))));
    const n = r.put(10);
    if (!world || !car || time < 15 || time > 900 || n < 20) return null;
    const rec = { step: 6, n, time };
    for (const c of CHANNELS) {
      const k = r.put(4),
        list = [];
      for (let i = 0; i < n; i++) list.push(r.rice(k) + (i > 1 ? 2 * list[i - 1] - list[i - 2] : i ? list[i - 1] : 0));
      rec[c] = list.map(v => v / FINE[c]);
    }
    const sane =
      rec.t.every((t, i) => t >= 0 && t <= time + 1 && (!i || t >= rec.t[i - 1])) &&
      rec.d.every(d => Math.abs(d) < 40) &&
      rec.y.every(y => y > -100 && y < 60) &&
      rec.a.every(a => Math.abs(a) < 7);
    if (!sane) return null;
    // the speed is not in the link: it follows from the times
    rec.v = rec.t.map((_, i) => {
      const a = Math.max(0, i - 2),
        b = Math.min(n - 1, i + 2);
      return ((b - a) * rec.step) / Math.max(0.01, rec.t[b] - rec.t[a]);
    });
    return { world, car, up, paint, paint2, number, name, length, rec };
  } catch {
    return null;
  }
}

/** A lap from the recorder, with everything a friend needs to race it. */
export const lapToSend = (rec, world, name) => ({
  world,
  car: rec.car,
  up: rec.up,
  paint: rec.paint,
  paint2: rec.paint2,
  number: rec.number,
  name,
  length: rec.length,
  rec,
});

/** letters, digits, spaces and . _ - only, twelve at most */
export const cleanName = name =>
  String(name || '')
    .replace(NAME, '')
    .trim()
    .slice(0, 12) || 'A friend';

export const lapLink = lap => `${location.origin}${location.pathname}#lap=${packLap(lap)}`;
export const lapFromAddress = (hash = location.hash) => {
  const m = /^#lap=([\w-]+)$/.exec(hash);
  return m ? unpackLap(m[1]) : null;
};

/** The same, but only if the road is still the one it was driven on. A lap from another road is dropped quietly: null, as if there had been none. */
export async function fittingLap(hash) {
  const lap = lapFromAddress(hash);
  if (!lap) return null;
  try {
    const [{ default: def }, { Track }] = await Promise.all([import(`../world/${lap.world}.js`), import('../track/track.js')]);
    return fits({ ...lap.rec, length: lap.length }, new Track(def.track)) ? lap : null;
  } catch {
    return lap;
  } // the road could not be fetched: let the game say so
}

/** Hands the link to the phone's own share sheet, or copies it. Says which: 'shared', 'copied' or 'failed'. */
export async function sendLap(lap, text) {
  const url = lapLink(lap);
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title: 'Turbo Dash: Sunbird', text, url });
      return 'shared';
    } catch (e) {
      if (e.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    return 'copied';
  } catch {
    return 'failed';
  }
}
