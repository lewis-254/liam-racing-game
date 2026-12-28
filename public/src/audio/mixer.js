// The mixing desk: buses, reverb, ducking, glue and the limiter. Built from native nodes, works on a live or an offline context.
//
//   cars rivals road ─ drive ─┐
//   shots ────────────────────┤
//   place ────────────────────┼─ world (pause, slow motion) ─┬─ sfx volume ──┐
//   reverb return ────────────┘                 interface ───┘               ├─ glue ─ limiter ─ ceiling ─ master
//   music in ─ filter ─ duck ─────────────────────────────── music volume ───┤
//   voice ────────────────────────────────────────────────── voice volume ───┘
const dB = d => Math.pow(10, d / 20),
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** What a compressor node adds on its own (the Web Audio make-up formula), so we can take it back out and stay in charge of the level. */
function makeup(threshold, knee, ratio) {
  const T = dB(threshold),
    slope = 1 / ratio;
  if (knee <= 0) return Math.pow(1 / dB(threshold + (0 - threshold) * slope), 0.6);
  // the knee is an exponential curve whose slope reaches 1/ratio at the knee's end: find its bend k as the browser does
  const sat = (x, k) => (x < T ? x : T + (1 - Math.exp(-k * (x - T))) / k),
    log = v => 20 * Math.log10(v),
    at = dB(threshold + knee),
    slopeAt = k => {
      const x = at,
        x2 = x * 1.001;
      return (log(sat(x2, k)) - log(sat(x, k))) / (log(x2) - log(x));
    };
  let lo = 0.1,
    hi = 10000,
    k = 5;
  for (let i = 0; i < 15; i++) {
    if (slopeAt(k) < slope) hi = k;
    else lo = k;
    k = Math.sqrt(lo * hi);
  }
  const end = log(sat(at, k));
  return Math.pow(1 / dB(end + slope * (0 - threshold - knee)), 0.6);
}
/** A dark stone room: early reflections, then a tail that loses its top first. */
function impulse(ctx, sec = 1.9) {
  const sr = ctx.sampleRate,
    n = Math.floor(sec * sr),
    b = ctx.createBuffer(2, n, sr);
  let s = 12345;
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) | 0) * 4.656612873e-10;
  for (let c = 0; c < 2; c++) {
    const x = b.getChannelData(c);
    let l1 = 0,
      l2 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr,
        k = 1 - Math.exp((-6.283 * (900 + 6200 * Math.exp(-t * 3.4))) / sr);
      l1 += k * (rnd() - l1);
      l2 += k * (l1 - l2);
      x[i] = l2 * Math.exp(-t * 4.1) * Math.min(1, t / 0.018) * (1 - Math.pow(i / n, 4));
    }
    for (const [t, g] of [
      [0.0113, 0.5],
      [0.0197, -0.42],
      [0.0271, 0.36],
      [0.0389, -0.3],
      [0.0523, 0.24],
      [0.0677, -0.18],
    ]) {
      const j = Math.floor((t + c * 0.0017) * sr);
      for (let i = 0; i < 40; i++) x[j + i] += g * 0.5 * Math.exp(-i / 9);
    }
  }
  return b;
}
/** Straight up to 80%, then it leans over and never reaches full scale, whatever arrives. */
function ceiling() {
  const n = 4097,
    c = new Float32Array(n),
    knee = 0.8,
    top = 0.985;
  for (let i = 0; i < n; i++) {
    const x = ((i - 2048) / 2048) * 2,
      a = Math.abs(x),
      y = a < knee ? a : knee + (top - knee) * Math.tanh((a - knee) / (top - knee));
    c[i] = Math.sign(x) * y;
  }
  return c;
}

/** Ducks in dB: [music, cars and road, place, shots]. attack and release are time constants in seconds. */
export const DUCKS = {
  voice: [-4, -4, -5, -2.5],
  aside: [-1.5, -4, -5, -2],
  sunbird: [0, -5, -9, 0],
  ignite: [0, -4, -9, 0],
  finish: [0, -9, -4, 0],
  bolt: [-6, -6, -8, 0],
  reveal: [-12, -10, -12, 0],
  light: [-3, -2, -4, 0],
  old: [-70, -70, -70, 0],
};
/** Two compressors and a pre-gain set how dense the whole game sounds. */
export const DESK = { pre: 1.62, glue: [-16, 10, 1.8, 0.02, 0.22], limit: [-3.5, 0, 20, 0.0015, 0.085] };

export class Mixer {
  constructor(ctx, out = ctx.destination) {
    this.ctx = ctx;
    const G = (to, v = 1) => {
        const g = ctx.createGain();
        g.gain.value = v;
        if (to) g.connect(to);
        return g;
      },
      C = ([t, k, r, a, d], to) => {
        const c = ctx.createDynamicsCompressor();
        c.threshold.value = t;
        c.knee.value = k;
        c.ratio.value = r;
        c.attack.value = a;
        c.release.value = d;
        const trim = G(to, 1 / makeup(t, k, r));
        c.connect(trim);
        return c;
      };
    this.master = G(out);
    const sh = (this.ceiling = ctx.createWaveShaper());
    sh.curve = ceiling();
    sh.connect(this.master);
    this.half = G(sh, 0.5);
    this.limiter = C(DESK.limit, this.half);
    this.glue = C(DESK.glue, this.limiter);
    this.sum = G(this.glue, DESK.pre);
    this.vol = { sfx: G(this.sum), music: G(this.sum), voice: G(this.sum) };
    // engines sit under everything you need to notice, and level with the band as the ear weighs them
    // the engines give way between 500 and 1600 Hz, where the tune lives: before, seven of its ten notes were under your own car, and an engine that is less nasal is easier to spend an hour with
    this.worldLP = ctx.createBiquadFilter();
    this.worldLP.type = 'lowpass';
    this.worldLP.frequency.value = 20000;
    this.worldLP.Q.value = 0.5;
    this.worldLP.connect(this.vol.sfx);
    this.world = G(this.worldLP);
    this.drive = G(this.world);
    this.dip = ctx.createBiquadFilter();
    this.dip.type = 'peaking';
    this.dip.frequency.value = 900;
    this.dip.Q.value = 0.55;
    this.dip.gain.value = -3.5;
    this.dip.connect(this.drive);
    this.cars = G(this.dip, 1.18);
    this.rivals = G(this.drive, 0.84);
    this.road = G(this.drive, 1.05);
    this.shots = G(this.world);
    this.place = G(this.world, 1);
    this.placeDuck = this.place;
    this.ui = G(this.vol.sfx, 0.9);
    this.ring = G(this.world, 1.4);
    this.send = G(null);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 170;
    hp.Q.value = 0.5;
    this.room = ctx.createConvolver();
    this.room.buffer = impulse(ctx);
    this.send.connect(hp).connect(this.room).connect(this.ring);
    this.shotSend = G(this.send, 0.1); // how much every one-shot rings here
    this.musicIn = G(null, 0.76);
    this.musicLP = ctx.createBiquadFilter();
    this.musicLP.type = 'lowpass';
    this.musicLP.frequency.value = 20000;
    this.musicLP.Q.value = 0.4;
    this.musicDuck = G(this.vol.music);
    this.musicIn.connect(this.musicLP).connect(this.musicDuck);
    this.voice = G(this.vol.voice, 1);
    this.ducks = new Map();
    this.level = [0, 0, 0, 0];
    this.nodes = [this.musicDuck, this.drive, this.place, this.shots];
    this.base = [1, 1, 1, 1];
    this.live = 0;
  }
  /** Lower things for a while. amounts in dB as in DUCKS; hold in seconds, Infinity until undone. */
  duck(name, amounts, hold = Infinity, release = 0.32) {
    if (!amounts) this.ducks.delete(name);
    else this.ducks.set(name, { a: amounts, until: this.ctx.currentTime + hold, release });
    this.settle(release);
  }
  settle(release = 0.32) {
    const t = this.ctx.currentTime;
    for (const [k, d] of this.ducks)
      if (t > d.until) {
        release = d.release;
        this.ducks.delete(k);
      }
    for (let i = 0; i < 4; i++) {
      let low = 0,
        sum = 0;
      for (const d of this.ducks.values()) {
        low = Math.min(low, d.a[i]);
        sum += d.a[i];
      }
      const v = Math.max(-70, low + (sum - low) * 0.4);
      if (Math.abs(v - this.level[i]) < 0.05) continue;
      const p = this.nodes[i].gain;
      p.cancelScheduledValues(t);
      p.setTargetAtTime(dB(v) * this.base[i], t, v < this.level[i] ? 0.045 : release);
      this.level[i] = v;
    }
  }
  /** Slow drift of a bus on top of its ducking, e.g. the place fading behind a fast car. */
  trim(i, g) {
    if (Math.abs(g - this.base[i]) < 0.03) return;
    this.base[i] = g;
    this.nodes[i].gain.setTargetAtTime(dB(this.level[i]) * g, this.ctx.currentTime, 0.4);
  }
  to(param, v, tc = 0.1) {
    const t = this.ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setTargetAtTime(v, t, tc);
  }

  /** Play a buffer once (or looped). bus: 'shots' | 'ui'. Returns { src, g, stop(fade) }. */
  shot(buf, { bus = 'shots', gain = 1, pan = 0, rate = 1, at = 0, cutoff = 0, send = 1, loop = false, offset = 0, fade = 0, done = null } = {}) {
    const { ctx } = this,
      t = Math.max(ctx.currentTime, at),
      s = ctx.createBufferSource(),
      g = ctx.createGain();
    s.buffer = buf;
    s.loop = loop;
    s.playbackRate.value = clamp(rate, 0.1, 6);
    let tail = g,
      f = null,
      w = null;
    if (cutoff) {
      f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = clamp(cutoff, 60, ctx.sampleRate * 0.45);
      s.connect(f);
      f.connect(g);
    } else s.connect(g);
    if (Math.abs(pan) > 0.02 && ctx.createStereoPanner) {
      tail = ctx.createStereoPanner();
      tail.pan.value = clamp(pan, -1, 1);
      g.connect(tail);
    }
    if (fade > 0) {
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain, t + fade);
    } else g.gain.setValueAtTime(gain, t);
    tail.connect(this[bus]);
    if ((bus === 'shots' || bus === 'voice') && send > 0) {
      if (send === 1) tail.connect(this.shotSend);
      else {
        w = ctx.createGain();
        w.gain.value = send;
        tail.connect(w);
        w.connect(this.shotSend);
      }
    }
    s.start(t, offset);
    this.live++;
    let over = false;
    const h = {
      src: s,
      g,
      ends: loop ? Infinity : t + (buf.duration - offset) / s.playbackRate.value,
      stop: (f2 = 0.06) => {
        if (over) return;
        const q = Math.max(ctx.currentTime, t);
        g.gain.cancelScheduledValues(q);
        g.gain.setTargetAtTime(0, q, f2 / 3);
        try {
          s.stop(q + f2 * 1.6);
        } catch {
          /* already over */
        }
      },
    };
    s.onended = () => {
      if (over) return;
      over = true;
      this.live--;
      s.disconnect();
      f?.disconnect();
      g.disconnect();
      if (tail !== g) tail.disconnect();
      w?.disconnect();
      done?.();
    };
    return h;
  }
}
