// Engines, tyres and air. One file, two lives: imported by audio.js on the main thread, and loaded again as an AudioWorklet module,
// so it must never import anything. A single worklet node ("the room") plays every car: firing pulses are dropped into pipes that ring.
//
//   firing order -> impulses (sub-sample accurate) -> blow-down filter -> header pipe -> exhaust pipe -> saturation -> formants -> glue

/* ------------------------------------------------------------ small tools */
const PI = Math.PI,
  TAU = PI * 2;
const sat01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const clampv = (v, a, b) => (v < a ? a : v > b ? b : v);
const mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => {
  const t = sat01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const soft = x => (x < -3 ? -1 : x > 3 ? 1 : (x * (27 + x * x)) / (27 + 9 * x * x)); // cheap tanh
const fsin = p => {
  p -= Math.floor(p);
  p = p * 2 - 1;
  const y = 4 * p * (1 - (p < 0 ? -p : p));
  return -(0.225 * (y * (y < 0 ? -y : y) - y) + y);
}; // sin(2πp), -60 dB error
const onePole = (f, sr) => 1 - Math.exp((-TAU * Math.min(f, sr * 0.45)) / sr);

/** Trapezoidal state variable filter. Safe to sweep at any speed. */
class SVF {
  constructor(sr, f = 1000, q = 0.7) {
    this.sr = sr;
    this.a = 0;
    this.b = 0;
    this.set(f, q);
  }
  set(f, q) {
    const g = Math.tan((PI * clampv(f, 10, this.sr * 0.45)) / this.sr),
      k = 1 / q;
    this.k = k;
    this.a1 = 1 / (1 + g * (g + k));
    this.a2 = g * this.a1;
    this.a3 = g * this.a2;
  }
  bp(x) {
    const v3 = x - this.b,
      v1 = this.a1 * this.a + this.a2 * v3,
      v2 = this.b + this.a2 * this.a + this.a3 * v3;
    this.a = 2 * v1 - this.a;
    this.b = 2 * v2 - this.b;
    return v1 * this.k;
  } // unity gain at the centre
  ring() {
    const v1 = this.a1 * this.a - this.a2 * this.b,
      v2 = this.b + this.a2 * this.a - this.a3 * this.b;
    this.a = 2 * v1 - this.a;
    this.b = 2 * v2 - this.b;
    return v1;
  } // free decay; strike it by adding to .a
  lp(x) {
    const v3 = x - this.b,
      v1 = this.a1 * this.a + this.a2 * v3,
      v2 = this.b + this.a2 * this.a + this.a3 * v3;
    this.a = 2 * v1 - this.a;
    this.b = 2 * v2 - this.b;
    return v2;
  }
  hp(x) {
    const v3 = x - this.b,
      v1 = this.a1 * this.a + this.a2 * v3,
      v2 = this.b + this.a2 * this.a + this.a3 * v3;
    this.a = 2 * v1 - this.a;
    this.b = 2 * v2 - this.b;
    return x - this.k * v1 - v2;
  }
}

/* ------------------------------------------------------------ the nine voices */
// fire: [phase of the 720° cycle, bank, strength, extra header delay in ms]. Uneven banks and unequal pipes are what make a V8 gallop.
const even = (n, banks = 2, vary = 0, late = 0) =>
  Array.from({ length: n }, (_, i) => [i / n, i % banks, 1 + vary * Math.sin(i * 2.4 + 1), (i % banks) * late]);
export const VOICES = {
  // Horse. Flat-plane V8: both banks fire evenly, half a beat apart. High, clean, singing.
  farasi: {
    fire: even(8, 2, 0.03, 0.3),
    idle: 1000,
    max: 8800,
    bankB: 0.84,
    pulse: [620, 3700],
    jit: [0.035, 0.12],
    hdr: [2.35, 0.34, 3000],
    pipe: [7.1, 0.4, 2100],
    drive: [0.75, 1.9],
    asym: 0.12,
    form: [
      [430, 1.1, 0.55],
      [1080, 2, 1],
      [2250, 2.6, 0.5],
    ],
    track: 0.16,
    dry: 0.62,
    noise: [0.2, 1.1],
    intake: [0.5, 410, 860, 2.4],
    tick: [0.05, 3600, 0.0009],
    whine: [0.13, 21],
    pops: 0.5,
    crack: 0.95,
    cut: 0.055,
    wide: 0.42,
    hp: 60,
    lp: 7200,
    gain: 1,
  },
  // Gazelle. Two-stroke twin: small, bright, busy. Goes "on the pipe" near the top.
  swala: {
    fire: [
      [0, 0, 1, 0],
      [0.25, 1, 0.82, 0.2],
      [0.5, 0, 0.96, 0],
      [0.75, 1, 0.86, 0.2],
    ],
    idle: 1350,
    max: 9800,
    bankB: 0.9,
    pulse: [700, 3100],
    jit: [0.05, 0.3],
    hdr: [1.7, 0.42, 2600],
    pipe: [4.4, 0.45, 1900],
    drive: [0.9, 1.7],
    asym: 0.22,
    form: [
      [520, 1.4, 0.8],
      [940, 2.2, 0.9],
      [1900, 2.2, 0.34],
    ],
    track: 0.22,
    dry: 0.55,
    noise: [0.16, 0.9],
    intake: [0.4, 560, 1150, 2],
    tick: [0.05, 3100, 0.0008],
    whine: [0.1, 26],
    pops: 0.25,
    crack: 0.45,
    cut: 0.06,
    wide: 0.3,
    hp: 90,
    lp: 6000,
    skip: 0.42,
    gain: 0.95,
  },
  // Rhino. Cross-plane V8 with a lumpy cam: each bank stumbles, together they gallop.
  kifaru: {
    fire: [
      [0, 0, 1.06, 0],
      [0.125, 1, 0.92, 0.7],
      [0.25, 1, 1.05, 0.2],
      [0.375, 0, 0.9, 0.55],
      [0.5, 1, 1, 0.85],
      [0.625, 0, 1.08, 0.25],
      [0.75, 0, 0.94, 0.7],
      [0.875, 1, 1.04, 0.1],
    ],
    idle: 680,
    max: 6500,
    bankB: 0.94,
    pulse: [330, 2300],
    jit: [0.07, 0.2],
    hdr: [3.5, 0.42, 1900],
    pipe: [12.8, 0.5, 1300],
    drive: [1, 2.6],
    asym: 0.3,
    form: [
      [125, 1.1, 0.8],
      [330, 1.5, 0.95],
      [760, 1.7, 0.6],
      [1650, 2, 0.2],
    ],
    track: 0.08,
    dry: 0.6,
    noise: [0.22, 1.4],
    intake: [0.55, 260, 540, 2.2],
    tick: [0.05, 2600, 0.0012],
    whine: [0.07, 11],
    pops: 0.75,
    crack: 0.8,
    cut: 0.085,
    wide: 0.62,
    hp: 38,
    lp: 5200,
    lope: 0.22,
    gain: 1.05,
  },
  // Elephant. Straight-six turbo diesel: knock, breath and a long low pipe.
  tembo: {
    fire: even(6, 1, 0.06),
    idle: 560,
    max: 3500,
    bankB: 0,
    pulse: [260, 1500],
    jit: [0.06, 0.1],
    hdr: [4.6, 0.35, 1300],
    pipe: [18.5, 0.46, 800],
    drive: [1.1, 2.4],
    asym: 0.35,
    form: [
      [92, 1.2, 1],
      [235, 1.6, 0.9],
      [610, 1.6, 0.5],
      [1350, 1.8, 0.22],
    ],
    track: 0.06,
    dry: 0.55,
    noise: [0.34, 1.6],
    intake: [0.3, 190, 430, 1.8],
    tick: [0.2, 1450, 0.0026],
    whine: [0.08, 8],
    pops: 0.04,
    crack: 0.1,
    cut: 0.17,
    wide: 0.2,
    hp: 32,
    lp: 4300,
    turbo: { f: [900, 3000], sine: 0.2, air: 0.26, up: 1.5, bov: 1.3, bovF: [1500, 520], bovT: 0.5, flut: 0 },
    gain: 1.05,
  },
  // Cheetah. Even-firing V10, straight-cut gears: a scream, kept sweet above 5 kHz.
  duma: {
    fire: even(10, 2, 0.025, 0.22),
    idle: 2300,
    max: 12800,
    bankB: 0.88,
    pulse: [900, 2600],
    jit: [0.03, 0.09],
    hdr: [1.5, 0.32, 2000],
    pipe: [4.6, 0.36, 2700],
    drive: [0.8, 2],
    asym: 0.1,
    form: [
      [640, 1.1, 0.7],
      [1250, 1.7, 1],
      [2500, 2.3, 0.2],
    ],
    track: 0.2,
    dry: 0.55,
    noise: [0.2, 0.8],
    intake: [0.45, 700, 1300, 2.2],
    tick: [0.03, 4000, 0.0007],
    whine: [0.2, 24],
    pops: 0.6,
    crack: 1,
    cut: 0.035,
    wide: 0.36,
    hp: 90,
    lp: 4800,
    gain: 1,
  },
  // The matatu. Big four with a bigger turbo: every firing is a thump you could dance to.
  nganya: {
    fire: [
      [0, 0, 1.08, 0],
      [0.25, 0, 0.9, 0.35],
      [0.5, 0, 1.05, 0.1],
      [0.75, 0, 0.95, 0.5],
    ],
    idle: 740,
    max: 5400,
    bankB: 0,
    pulse: [300, 2000],
    jit: [0.05, 0.14],
    hdr: [3.1, 0.4, 1700],
    pipe: [11.2, 0.5, 1100],
    drive: [1.2, 3],
    asym: 0.3,
    form: [
      [68, 1.8, 1.15],
      [215, 1.5, 0.8],
      [540, 1.7, 0.75],
      [1300, 2, 0.3],
    ],
    track: 0.08,
    dry: 0.5,
    noise: [0.24, 1.3],
    intake: [0.45, 300, 720, 2],
    tick: [0.09, 2300, 0.0014],
    whine: [0.07, 10],
    pops: 0.7,
    crack: 0.7,
    cut: 0.1,
    wide: 0.24,
    hp: 32,
    lp: 5200,
    turbo: { f: [1200, 3700], sine: 0.13, air: 0.3, up: 1.9, bov: 3.2, bovF: [2600, 750], bovT: 0.75, flut: 24 },
    gain: 1.05,
  },
  // Flamingo. Straight six, long stroke, soft pipes. Silk.
  heroe: {
    fire: even(6, 1, 0.02),
    idle: 760,
    max: 7300,
    bankB: 0,
    pulse: [430, 2300],
    jit: [0.02, 0.06],
    hdr: [2.9, 0.28, 2100],
    pipe: [9.4, 0.32, 1500],
    drive: [0.6, 1.35],
    asym: 0.16,
    form: [
      [290, 0.9, 0.9],
      [620, 1.4, 0.85],
      [1240, 2, 0.4],
    ],
    track: 0.14,
    dry: 0.6,
    noise: [0.12, 1.2],
    intake: [0.62, 330, 610, 2.8],
    tick: [0.03, 3000, 0.0009],
    whine: [0.07, 16],
    pops: 0.12,
    crack: 0.28,
    cut: 0.1,
    wide: 0.26,
    hp: 42,
    lp: 5600,
    gain: 1,
  },
  // Shadow. No pistons at all: motor orders, an inverter that sings in steps, and a tone underneath that never stops falling.
  kivuli: { electric: true, idle: 0, max: 1, wide: 0.5, hp: 40, lp: 5200, gain: 1 },
  // Egg. A flat twin the size of a teapot. Two notes: putta, putta.
  yai: {
    fire: [
      [0, 0, 1, 0],
      [0.5, 1, 0.94, 0],
    ],
    idle: 430,
    max: 4300,
    bankB: 1,
    pulse: [420, 1500],
    jit: [0.05, 0.12],
    hdr: [1.9, 0.3, 1500],
    pipe: [5.2, 0.36, 1100],
    drive: [0.7, 1.3],
    asym: 0.2,
    form: [
      [262, 4.2, 1.3],
      [392, 4.6, 1.05],
      [980, 3, 0.3],
    ],
    track: 0.1,
    dry: 0.34,
    noise: [0.12, 1.6],
    intake: [0.3, 480, 900, 2.4],
    tick: [0.06, 2100, 0.0012],
    whine: [0.05, 30],
    pops: 0.16,
    crack: 0.35,
    cut: 0.13,
    wide: 0.7,
    hp: 55,
    lp: 4600,
    gain: 1,
  },
};
export const VOICE_IDS = Object.keys(VOICES);
// Raw level in dB, measured by the bench: rows are load 0, .5, 1, columns are revs 0 .. 1 in fifths; first the full voice, then the distant one.
export const CAL = [
  [
    -39, -39, -39, -37, -34, -31, -27, -26, -25, -22, -20, -17, -21, -20, -19, -17, -15, -12, -40, -34, -36, -31, -28, -29, -27, -21, -22, -17, -14,
    -14, -21, -16, -17, -12, -11, -10,
  ],
  [
    -43, -42, -40, -39, -36, -36, -31, -29, -27, -25, -23, -23, -24, -23, -21, -19, -17, -17, -39, -36, -34, -34, -30, -29, -28, -25, -22, -22, -18,
    -17, -23, -19, -17, -17, -14, -14,
  ],
  [
    -41, -38, -38, -38, -38, -35, -29, -26, -24, -24, -22, -20, -24, -20, -18, -17, -17, -15, -41, -36, -33, -31, -28, -28, -28, -24, -20, -18, -15,
    -15, -23, -19, -16, -14, -12, -12,
  ],
  [
    -39, -39, -38, -37, -37, -36, -32, -32, -29, -28, -27, -26, -27, -26, -24, -22, -21, -20, -45, -42, -39, -36, -35, -35, -34, -29, -27, -24, -22,
    -22, -28, -23, -22, -19, -18, -18,
  ],
  [
    -34, -34, -32, -33, -32, -28, -22, -22, -19, -20, -18, -13, -17, -17, -13, -14, -12, -7, -32, -29, -26, -27, -28, -24, -20, -18, -14, -14, -15,
    -11, -15, -13, -9, -9, -10, -6,
  ],
  [
    -43, -43, -42, -40, -39, -39, -32, -31, -30, -27, -27, -26, -26, -25, -24, -22, -21, -21, -45, -40, -42, -38, -36, -40, -34, -28, -29, -26, -24,
    -27, -28, -24, -25, -22, -20, -24,
  ],
  [
    -41, -42, -37, -36, -37, -37, -29, -29, -24, -22, -22, -21, -22, -22, -18, -16, -15, -15, -42, -41, -35, -33, -33, -29, -30, -27, -22, -19, -18,
    -16, -24, -21, -16, -14, -13, -12,
  ],
  [
    -12, -10, -9, -9, -9, -9, -11, -10, -9, -9, -8, -8, -11, -9, -9, -8, -8, -8, -12, -10, -9, -9, -9, -9, -11, -10, -9, -9, -9, -9, -11, -9, -9, -9,
    -8, -8,
  ],
  [
    -53, -51, -49, -48, -48, -46, -43, -41, -39, -37, -36, -34, -38, -35, -32, -30, -29, -28, -54, -49, -46, -44, -44, -42, -43, -37, -35, -33, -32,
    -31, -37, -32, -29, -27, -26, -25,
  ],
];
export const SURFACES = ['asphalt', 'cobble', 'dirt', 'sand', 'grass', 'gravel', 'water', 'snow', 'ice', 'light'];

/* ------------------------------------------------------------ what the game sends, per car, per frame */
export const FIELDS = [
  'detail',
  'voice',
  'rpm',
  'throttle',
  'gear',
  'speed',
  'gain',
  'pan',
  'distance',
  'doppler',
  'reverb',
  'boost',
  'sunbird',
  'slip',
  'surface',
  'wet',
  'grounded',
  'draft',
  'scrapeSide',
  'scrape',
  'brake',
  'charge',
  'tier',
  'drifting',
  'serial',
  'road',
];
export const F = Object.fromEntries(FIELDS.map((k, i) => [k, i])),
  STRIDE = FIELDS.length,
  SLOTS = 14;

/** Seconds without a word from the game before the engines fade. A slow phone can hang on one picture for more than half a second, and that must not sound like a stalled car. */
const STALL = 1.2;
const RING = 2048,
  RM = RING - 1,
  STEP = 32;

/* ------------------------------------------------------------ one car */
// Half of what is different between left and right. The two pipes often answer each other in opposite phase: at full width a telephone, which adds the two sides
// together, lost up to 6 dB of some engines at some revs, and headphones heard the same notes jump out. The level control listens to both sides for the same reason.
const SIDE = 0.5 * 0.58;
class Voice {
  constructor(sr, seed) {
    this.sr = sr;
    this.s = (seed * 7919 + 12345) | 0;
    this.rA = new Float32Array(RING);
    this.rB = new Float32Array(RING);
    this.hA = new Float32Array(RING);
    this.hB = new Float32Array(RING);
    this.pA = new Float32Array(RING);
    this.pB = new Float32Array(RING);
    this.fA = [0, 1, 2, 3].map(() => new SVF(sr));
    this.fB = [0, 1, 2, 3].map(() => new SVF(sr));
    this.i1 = new SVF(sr);
    this.i2 = new SVF(sr);
    this.t1 = new SVF(sr);
    this.t2 = new SVF(sr);
    this.outL = new SVF(sr);
    this.outR = new SVF(sr);
    this.air = new SVF(sr);
    this.bv = new SVF(sr);
    this.dl = new Float32Array(1024);
    this.dr = new Float32Array(1024);
    this.dw = 0;
    this.popK = 1;
    this.sh = new Float64Array(6);
    this.mp = new Float64Array(8);
    this.fz = new Float64Array(5);
    this.bl = new Float64Array(5);
    this.ph0 = 0;
    this.serial = -1;
    this.reset();
  }
  reset() {
    for (const a of [this.rA, this.rB, this.hA, this.hB, this.pA, this.pB, this.dl, this.dr]) a.fill(0);
    for (const f of [...this.fA, ...this.fB, this.i1, this.i2, this.t1, this.t2, this.outL, this.outR, this.air, this.bv]) f.a = f.b = 0;
    this.w = 0;
    this.ph = 0.999;
    this.k = 0;
    this.r1 = this.r2 = 0;
    this.ld = 0;
    this.inc = 0;
    this.nA = this.nB = this.nI = this.tk = 0;
    this.pop = 0;
    this.popB = 0;
    this.xa1 = this.xa2 = this.xb1 = this.xb2 = this.ha = this.hb = this.la = this.lb = this.qa = this.qb = 0;
    this.ii = 0;
    this.rI = 0;
    this.dcA = this.dcB = 0;
    this.g = 0;
    this.gT = 0;
    this.pL = 0.707;
    this.pR = 0.707;
    this.rho = 1;
    this.agc = 0;
    this.agc0 = 0;
    this.lift = 0;
    this.hold = 0;
    this.heldLd = 0;
    this.popN = 0;
    this.det = 0;
    this.gear = 1;
    this.cut = 0;
    this.pend = 0;
    this.dip = 1;
    this.lim = 0;
    this.limT = 0;
    this.wob = 0;
    this.wobT = 0;
    this.wt = 0;
    this.sp = 0;
    this.bov = 0;
    this.bovA = 0;
    this.bovP = 0;
    this.whP = 0;
    this.gwP = 0;
    this.fresh = 1;
    this.lastLd = 0;
    this.lpc = 1;
    this.lz = 0;
    this.lz2 = 0;
    this.cyc = 1;
    this.sk = 0;
    this.warm = 0;
    this.mA = this.mB = 0;
    this.v = 0;
    this.thud = 0;
    this.thP = 0;
    this.rv = 0;
    this.dopp = 1;
    this.pwm = 0;
    this.pwmP = 0;
    this.gate = 0;
    this.shi = 0;
    this.bst = 0;
    for (let i = 0; i < 6; i++) this.sh[i] = i / 6;
    this.mp.fill(0);
  }
  rnd() {
    this.s = (Math.imul(this.s, 1664525) + 1013904223) | 0;
    return this.s * 4.656612873e-10;
  }

  /** Render n (≤ 128) samples, adding into L/R and the reverb send V. p/o: the parameter block. */
  render(p, o, n, L, R, V) {
    if (p[o + F.serial] !== this.serial) {
      this.reset();
      this.serial = p[o + F.serial];
      this.r1 = this.r2 = p[o + F.rpm];
      this.gear = p[o + F.gear];
      this.dopp = p[o + F.doppler] || 1;
    }
    const car = VOICES[VOICE_IDS[p[o + F.voice] | 0]],
      full = p[o + F.detail] > 1;
    for (let at = 0; at < n; at += STEP) {
      const m = Math.min(STEP, n - at);
      this.control(car, p, o, m, full);
      if (car.electric) this.hum(car, at, m, L, R, V, full);
      else if (full) this.full(car, at, m, L, R, V);
      else this.lite(car, at, m, L, R, V);
    }
  }

  /** Everything that moves slower than audio: smoothing, gear changes, turbo, levels. */
  control(car, p, o, m, full) {
    const sr = this.sr,
      dt = m / sr,
      rpm = clampv(p[o + F.rpm], 0, 1.08),
      thr = sat01(p[o + F.throttle]),
      gear = p[o + F.gear],
      v = p[o + F.speed];
    const boost = sat01(Math.max(p[o + F.boost], p[o + F.sunbird] > 0 ? 1 : 0));
    this.bst += (boost - this.bst) * (1 - Math.exp(-dt * 9));
    const kr = 1 - Math.exp(-dt * (this.cut > 0 ? 60 : 38));
    this.r1 += (rpm - this.r1) * kr;
    this.r2 += (this.r1 - this.r2) * kr;
    this.dopp += ((p[o + F.doppler] || 1) - this.dopp) * (1 - Math.exp(-dt * 14));
    this.v += (v - this.v) * (1 - Math.exp(-dt * 12));
    // gear changes
    if (gear !== this.gear) {
      if (gear > this.gear && this.warm > 0.2) {
        this.cut = car.cut || 0.06;
        this.pend = 1;
        this.hold = 0.26;
        this.heldLd = Math.max(this.ld, thr);
        this.fresh = 1;
        if (car.turbo && this.sp > 0.45) this.vent(car, 0.55);
      } else if (gear < this.gear) {
        this.fresh = Math.max(this.fresh, 0.8);
        this.pend = 0;
        if (this.r2 > 0.3 && car.pops) this.pop = Math.max(this.pop, 0.22 * car.pops);
      }
      this.gear = gear;
    }
    if (this.cut > 0) {
      this.cut -= dt;
      if (this.cut <= 0 && this.pend) {
        this.pend = 0;
        const c = (car.crack || 0) * (0.45 + 0.55 * this.r2) * (0.4 + 0.6 * thr);
        this.pop = Math.max(this.pop, c);
        this.popB = Math.max(this.popB, c * 0.8);
        this.thud = 0.5 * (0.4 + 0.6 * thr);
      }
    }
    // rev limiter: a flutter that gives up after a second, so a long straight in top gear never turns into a machine gun
    const onLim = rpm > 0.992 && thr > 0.55;
    this.lim = onLim ? this.lim + dt : Math.max(0, this.lim - dt * 2.5);
    let limCut = 0;
    if (onLim && !car.electric) {
      this.limT += dt * 15.5;
      limCut = this.limT % 1 < 0.42 ? Math.exp(-this.lim * 2.2) : 0;
    }
    this.hold = Math.max(0, this.hold - dt);
    const lt = Math.max(thr, boost, this.hold > 0 ? this.heldLd : 0) * (this.cut > 0 ? 0.3 : 1) * (1 - limCut);
    this.lift = thr < 0.15 && this.hold <= 0 ? this.lift + dt : 0;
    this.ld += (lt - this.ld) * (1 - Math.exp(-dt * (lt > this.ld ? 70 : 42)));
    this.dip += ((this.cut > 0 ? 0.42 : 1 - 0.7 * limCut) - this.dip) * (1 - Math.exp(-dt * 130));
    // attention: loud when something changes, a little further back when nothing does. This is what keeps ten minutes pleasant.
    const dl = Math.abs(thr - this.lastLd);
    this.lastLd += (thr - this.lastLd) * (1 - Math.exp(-dt * 6));
    if (dl > 0.12 || boost > 0.5 || p[o + F.drifting] > 0.5) this.fresh = Math.min(1, this.fresh + dt * 5);
    else this.fresh += (0 - this.fresh) * (1 - Math.exp(-dt * 0.28));
    // slow life in the note
    this.wt -= dt;
    if (this.wt <= 0) {
      this.wt = 0.18 + 0.3 * Math.abs(this.rnd());
      this.wobT = this.rnd();
    }
    this.wob += (this.wobT - this.wob) * (1 - Math.exp(-dt * 3.2));
    this.warm = Math.min(1, this.warm + dt * 4);
    // turbo
    if (car.turbo) {
      const t = car.turbo,
        sT = this.ld * (0.25 + 0.75 * sstep(0.15, 0.75, this.r2));
      if (thr < 0.3 && this.sp > 0.5 && this.bov < 0.05 && this.gate <= 0) {
        this.vent(car, 1);
        this.gate = 0.9;
      }
      this.gate -= dt;
      this.sp += (sT - this.sp) * (1 - Math.exp(-dt * (sT > this.sp ? t.up : 5.5)));
      this.bov *= Math.exp(-dt / (t.bovT * 0.42));
    }
    // level: gain, distance, pan, reverb
    const d = Math.max(0, p[o + F.distance]),
      dg = full && d < 0.5 ? 1 : 1 / (1 + Math.pow(d / 10, 1.45)),
      pan = clampv(p[o + F.pan], -1, 1),
      a = ((pan + 1) * PI) / 4;
    const kg = 1 - Math.exp(-dt * 22);
    this.g0 = this.g;
    this.gT = p[o + F.gain] * dg * (car.gain || 1) * (full ? 1 : 0.82);
    this.g += (this.gT * this.warm - this.g) * kg;
    this.pL += (Math.cos(a) * 1.4142 - this.pL) * kg;
    this.pR += (Math.sin(a) * 1.4142 - this.pR) * kg;
    this.rv += (p[o + F.reverb] - this.rv) * kg;
    this.lpc = onePole(full ? 16000 : 7500 / (1 + d / 22), sr);
    // loudness is designed, not left to chance: CAL holds the raw level of every car over revs and load, the rest is a slow ride so no resonance jumps out
    const vi = p[o + F.voice] | 0,
      pred = this.level(vi, this.r2, this.ld, full);
    this.popK = pred / this.level(vi, this.r2, 1, full);
    const want =
      0.05 *
      Math.pow(
        10,
        (-6.5 * (1 - this.ld) * (0.5 + 0.5 * this.r2) +
          2.4 * (this.r2 - 0.6) +
          1.5 * this.bst -
          2.6 * (1 - this.fresh) -
          3.5 * (1 - sstep(0, 0.1, this.r2))) /
          20,
      );
    this.rho += (this.det / (pred * pred) - this.rho) * (1 - Math.exp(-dt * 9));
    this.agc0 = this.agc;
    const target = (want / pred) * clampv(Math.pow(this.rho + 1e-6, -0.36), 0.55, 1.8);
    this.agc += (target - this.agc) * (1 - Math.exp(-dt * (target < this.agc ? 260 : 45)));
    this.detAvg = (this.detAvg || 0) + (this.det - (this.detAvg || 0)) * 0.02;
    this.det = 0;
  }
  level(vi, r, ld, full) {
    const c = CAL[vi],
      x = r * 5,
      i = Math.min(4, x | 0),
      u = Math.min(1, x - i),
      y = ld * 2,
      j = Math.min(1, y | 0),
      w = Math.min(1, y - j),
      q = (full ? 0 : 18) + j * 6 + i;
    return Math.pow(10, mix(mix(c[q], c[q + 1], u), mix(c[q + 6], c[q + 7], u), w) / 20);
  }
  vent(car, k) {
    this.bov = 1;
    this.bovA = k * car.turbo.bov * Math.min(1, this.sp * 1.2);
    this.bovP = 0;
    this.sp *= 0.35;
  }

  full(car, at, m, L, R, V) {
    const sr = this.sr,
      r = this.r2,
      ld = this.ld,
      fire = car.fire,
      N = fire.length,
      { rA, rB, hA, hB, pA, pB, fA, fB, i1, i2, t1, t2, outL, outR, air, bv } = this;
    const idle = 1 - sstep(0.02, 0.2, r),
      rough = 1 + 0.0045 * this.wob + idle * 0.02 * this.wob;
    const inc1 = (Math.max(0.5, (car.idle + (car.max - car.idle) * r) / 120) * this.dopp * rough) / sr;
    let inc = this.inc || inc1;
    const dInc = (inc1 - inc) / m;
    const fc = mix(car.pulse[0], car.pulse[1], sat01((0.12 + 0.88 * ld) * (0.3 + 0.7 * r) + 0.16 * this.bst)),
      c = onePole(fc, sr),
      hpc = onePole(car.hp * 0.8, sr);
    const hD = Math.round(car.hdr[0] * 0.001 * sr),
      hG = car.hdr[1],
      hL = onePole(car.hdr[2], sr),
      pD = Math.round(car.pipe[0] * 0.001 * sr),
      pD2 = Math.round(car.pipe[0] * 0.001 * sr * 1.043),
      pG = car.pipe[2] ? car.pipe[1] : 0,
      pL = onePole(car.pipe[2] * (0.7 + 0.5 * ld), sr);
    const drv = mix(car.drive[0], car.drive[1], ld) * (1 + 0.3 * this.bst),
      as = car.asym,
      inv = 1 / (0.55 + 0.45 * drv),
      amp = (0.26 + 0.74 * ld) * this.dip * (1 + idle * 0.5),
      jit = mix(car.jit[0], car.jit[1], Math.max(idle, 1 - ld));
    const over = this.lift > 0 ? sstep(0.22, 0.55, r) : 0,
      popP = (over * car.pops * (17 * Math.exp(-this.lift / 0.4) + 2.2)) / Math.max(20, inc1 * sr * N),
      burble = this.lift > 0 ? 0.3 * car.pops * sstep(0.1, 0.4, r) : 0,
      nK = car.noise[0] * (0.5 + 0.8 * ld),
      nd = Math.exp(-1 / (sr * (0.0004 + 0.0011 * car.noise[1] * (1 - 0.55 * r))));
    const tr = 1 + car.track * (r - 0.45),
      fm = car.form,
      nf = fm.length;
    for (let i = 0; i < nf; i++) {
      const f = fm[i][0] * tr * (1 + 0.012 * this.wob * (i & 1 ? 1 : -1));
      fA[i].set(f, fm[i][1]);
      fB[i].set(f * 1.035, fm[i][1]);
    }
    const g0 = fm[0][2],
      g1 = fm[1][2],
      g2 = fm[2][2] * (0.55 + 0.45 * ld),
      g3 = nf > 3 ? fm[3][2] * (0.5 + 0.5 * ld) : 0,
      dry = car.dry;
    const it = car.intake,
      iG = it[0] * ld * ld * (0.35 + 0.65 * r) * 1.6;
    i1.set(it[1] * (0.9 + 0.25 * r), it[3]);
    i2.set(it[2] * (0.88 + 0.3 * r), it[3]);
    const tG = car.tick[0] * (1.15 - 0.5 * r),
      td = Math.exp(-1 / (sr * car.tick[2]));
    t1.set(car.tick[1], 1.6);
    t2.set(car.tick[1] * 1.72, 2.2);
    const lpf = car.lp * (0.62 + 0.38 * Math.max(ld, 0.4)) * (1 + 0.1 * this.bst);
    outL.set(lpf, 0.62);
    outR.set(lpf * 0.97, 0.62);
    const T = car.turbo,
      wf = T ? mix(T.f[0], T.f[1], this.sp) / sr : 0,
      wG = T ? T.sine * this.sp * this.sp : 0,
      aG = T ? T.air * this.sp * this.sp : 0;
    if (T) {
      air.set(mix(T.f[0], T.f[1], this.sp) * 1.02, 5);
      const u = 1 - this.bov;
      bv.set(mix(T.bovF[0], T.bovF[1], Math.sqrt(u)), 1.1);
    }
    const bG = T ? this.bov * this.bovA * 0.62 : 0,
      bF = T ? T.flut : 0;
    const gw = (this.v * car.whine[1] * this.dopp) / sr,
      gG = car.whine[0] * (0.35 + 0.65 * ld) * sstep(6, 30, this.v);
    const bB = car.bankB,
      wide = car.wide,
      near = 0.5 + wide * 0.5,
      far = 0.5 - wide * 0.5;
    const popD = Math.exp(-1 / (sr * 0.0085));
    const dgA = (this.agc - this.agc0) / m,
      dG = (this.g - this.g0) / m;
    let ag = this.agc0,
      g = this.g0;
    const { pL: panL, pR: panR, rv, dl, dr } = this;
    const REF = 0.05,
      popK = this.popK;
    let dw = this.dw;
    const D1 = Math.round(0.00131 * sr),
      D2 = Math.round(0.00377 * sr),
      D3 = Math.round(0.00173 * sr),
      D4 = Math.round(0.00311 * sr);
    const lope = car.lope || 0,
      skp = (car.skip ? car.skip * (1 - ld) * (1 - 0.6 * r) : 0) + burble;
    let {
      w,
      ph,
      k,
      nA,
      nB,
      nI,
      tk,
      xa1,
      xa2,
      xb1,
      xb2,
      ha,
      hb,
      la,
      lb,
      qa,
      qb,
      dcA,
      dcB,
      pop,
      popB,
      det,
      s,
      ii,
      rI,
      whP,
      gwP,
      bovP,
      thud,
      thP,
      mA,
      mB,
      cyc,
    } = this;
    const thI = 92 / sr,
      thD = Math.exp(-1 / (sr * 0.035));
    for (let i = 0; i < m; i++) {
      inc += dInc;
      ph += inc;
      if (ph >= 1) {
        ph -= 1;
        k = 0;
        s = (Math.imul(s, 1664525) + 1013904223) | 0;
        cyc = 1 + lope * idle * s * 4.656612873e-10;
      }
      while (k < N && ph >= fire[k][0]) {
        const e = fire[k++];
        s = (Math.imul(s, 1664525) + 1013904223) | 0;
        const q = s * 4.656612873e-10;
        let A = amp * e[2] * cyc * (1 + jit * q);
        s = (Math.imul(s, 1664525) + 1013904223) | 0;
        const q2 = s * 2.328306437e-10 + 0.5;
        if (skp && q2 < skp) A *= 0.18;
        let D = (ph - e[0]) / inc;
        D = e[3] * 0.001 * sr + 1 - (D < 0 ? 0 : D > 1 ? 1 : D);
        if (popP && q2 > 1 - popP) {
          const z = 0.12 + 0.88 * q * q;
          A *= 1 + 2 * z;
          if (e[1]) popB = Math.max(popB, z);
          else pop = Math.max(pop, z);
        }
        const j = D | 0;
        D -= j;
        if (e[1]) {
          A *= bB;
          rB[(w + j) & RM] += A * (1 - D);
          rB[(w + j + 1) & RM] += A * D;
          nB += A;
        } else {
          rA[(w + j) & RM] += A * (1 - D);
          rA[(w + j + 1) & RM] += A * D;
          nA += A;
        }
        nI += A;
        tk += 0.4 + 0.6 * A;
        rI += A;
      }
      s = (Math.imul(s, 1664525) + 1013904223) | 0;
      const n1 = s * 4.656612873e-10;
      s = (Math.imul(s, 1664525) + 1013904223) | 0;
      const n2 = s * 4.656612873e-10;
      // blow-down: pulse plus the gas noise it carries, plus anything still burning in the pipe
      let a = rA[w] * 9 + n1 * (nA * nK + pop * popK * 1.5),
        b = rB[w] * 9 + n2 * (nB * nK + popB * popK * 1.5);
      rA[w] = 0;
      rB[w] = 0;
      nA *= nd;
      nB *= nd;
      if (pop > 0.02 && n1 > 0.985) a += pop * popK * 8;
      if (popB > 0.02 && n2 > 0.985) b += popB * popK * 8;
      pop *= popD;
      popB *= popD;
      xa1 += c * (a - xa1);
      xa2 += c * (xa1 - xa2);
      xb1 += c * (b - xb1);
      xb2 += c * (xb1 - xb2);
      ha += hpc * (xa2 - ha);
      hb += hpc * (xb2 - hb);
      a = xa2 - ha;
      b = xb2 - hb;
      // header pipes: an open end sends the wave back upside down
      la += hL * (hA[(w - hD) & RM] - la);
      a -= hG * la;
      hA[w] = a;
      lb += hL * (hB[(w - hD - 2) & RM] - lb);
      b -= hG * lb;
      hB[w] = b;
      // balance pipe, then the long pipe out
      const x = a + b * 0.32,
        y = b + a * 0.32;
      qa += pL * (pA[(w - pD) & RM] - qa);
      qb += pL * (pB[(w - pD2) & RM] - qb);
      a = x - pG * qa;
      b = y - pG * qb;
      pA[w] = a;
      pB[w] = b;
      w = (w + 1) & RM;
      a = soft(a * drv + as) * inv;
      b = soft(b * drv + as) * inv;
      dcA += 0.0016 * (a - dcA);
      dcB += 0.0016 * (b - dcB);
      a -= dcA;
      b -= dcB;
      a = a * dry + fA[0].bp(a) * g0 + fA[1].bp(a) * g1 + fA[2].bp(a) * g2 + (g3 ? fA[3].bp(a) * g3 : 0);
      b = b * dry + fB[0].bp(b) * g0 + fB[1].bp(b) * g1 + fB[2].bp(b) * g2 + (g3 ? fB[3].bp(b) * g3 : 0);
      // intake: the same rhythm heard from the front, honking through the airbox
      ii += 0.12 * (rI * 5 + n2 * nI * 0.3 - ii);
      rI = 0;
      nI *= nd;
      const h = (i1.bp(ii) * 1.5 + i2.bp(ii)) * iG;
      const t = tk * n1;
      tk *= td;
      const me = (t1.bp(t) + t2.bp(t) * 0.6) * tG * 2.6;
      gwP += gw;
      const wh = gG * (fsin(gwP) + 0.4 * fsin(gwP * 2.01));
      thP += thI * (0.6 + 0.4 * thud * 2);
      const td2 = thud * fsin(thP);
      thud *= thD;
      const e = h + me;
      let z = td2 * 1.5;
      if (T) {
        whP += wf;
        z += wG * (fsin(whP) + 0.35 * fsin(whP * 1.503)) + air.bp(n2) * aG * 2.4;
        if (bG > 0.001) {
          bovP += bF / sr;
          z += bv.bp(n1) * bG * (bF ? 0.42 + 0.58 * (0.5 - 0.5 * fsin(bovP + 0.25)) : 1);
        }
      }
      ag += dgA;
      g += dG;
      let l = outL.lp((a * near + b * far) * 1.25 + e),
        q = outR.lp((b * near + a * far) * 1.25 + e);
      if (!bB) {
        q = l * 0.82 + (q + mA * 0.55) * 0.26;
        mA += 0.28 * (l - mA);
      } // two short diffusers a side: the ground, the bodywork, the air behind the car
      let y1 = dl[(dw - D1) & 511],
        x1 = l - 0.5 * y1;
      dl[dw] = x1;
      l = l * 0.35 + (y1 + 0.5 * x1) * 0.75;
      y1 = dl[512 + ((dw - D2) & 511)];
      x1 = l - 0.42 * y1;
      dl[512 + dw] = x1;
      l = y1 + 0.42 * x1;
      y1 = dr[(dw - D3) & 511];
      x1 = q - 0.5 * y1;
      dr[dw] = x1;
      q = q * 0.35 + (y1 + 0.5 * x1) * 0.75;
      y1 = dr[512 + ((dw - D4) & 511)];
      x1 = q - 0.42 * y1;
      dr[512 + dw] = x1;
      q = y1 + 0.42 * x1;
      dw = (dw + 1) & 511;
      const mo = (l + q) * 0.5,
        sd = (l - q) * SIDE;
      mB += 0.02 * (mo - mB);
      const hx = mo - mB;
      det += (hx * hx + sd * sd) * 0.78;
      l = mo + sd;
      q = mo - sd;
      z = (z + wh) * REF;
      l = l * ag + z;
      q = q * ag + z;
      if (l > 0.26 || l < -0.26) l = l > 0 ? 0.26 + 0.2 * soft((l - 0.26) * 5) : -0.26 + 0.2 * soft((l + 0.26) * 5);
      if (q > 0.26 || q < -0.26) q = q > 0 ? 0.26 + 0.2 * soft((q - 0.26) * 5) : -0.26 + 0.2 * soft((q + 0.26) * 5);
      const gl = g * panL * l,
        gr = g * panR * q;
      L[at + i] += gl;
      R[at + i] += gr;
      V[at + i] += (gl + gr) * 0.5 * rv;
    }
    if (ph > 1) ph -= Math.floor(ph);
    this.w = w;
    this.ph = ph;
    this.k = k;
    this.nA = nA + 1e-20;
    this.nB = nB + 1e-20;
    this.nI = nI + 1e-20;
    this.tk = tk + 1e-20;
    this.xa1 = xa1 + 1e-20;
    this.xa2 = xa2;
    this.xb1 = xb1 + 1e-20;
    this.xb2 = xb2;
    this.ha = ha;
    this.hb = hb;
    this.la = la;
    this.lb = lb;
    this.qa = qa;
    this.qb = qb;
    this.dcA = dcA;
    this.dcB = dcB;
    this.pop = pop < 1e-4 ? 0 : pop;
    this.popB = popB < 1e-4 ? 0 : popB;
    this.det = det / m;
    this.s = s;
    this.ii = ii;
    this.rI = rI;
    this.whP = whP % 1000;
    this.gwP = gwP % 1000;
    this.dw = dw;
    this.bovP = bovP % 1;
    this.thud = thud < 1e-4 ? 0 : thud;
    this.thP = thP % 1;
    this.mA = mA;
    this.mB = mB;
    this.cyc = cyc;
    this.inc = inc1;
  }

  /** The same car across the road: one pipe, two formants, air in between. About a quarter of the work. */
  lite(car, at, m, L, R, V) {
    const sr = this.sr,
      r = this.r2,
      ld = this.ld,
      fire = car.fire,
      N = fire.length,
      { rA, pA, fA } = this;
    const inc1 = (Math.max(0.5, (car.idle + (car.max - car.idle) * r) / 120) * this.dopp * (1 + 0.006 * this.wob)) / sr;
    let inc = this.inc || inc1;
    const dInc = (inc1 - inc) / m;
    if (this.g < 2e-4 && this.gT < 2e-4) {
      this.ph = (this.ph + inc1 * m) % 1;
      this.k = 0;
      while (this.k < N && this.ph >= fire[this.k][0]) this.k++;
      this.inc = inc1;
      this.agc = this.agc0;
      return;
    }
    const c = onePole(mix(car.pulse[0], car.pulse[1], (0.15 + 0.85 * ld) * (0.3 + 0.7 * r)) * 0.9, sr),
      hpc = onePole(car.hp, sr),
      pD = Math.round((car.pipe[0] * 0.001 * sr) / this.dopp) | 0,
      pG = car.pipe[1] * 1.1,
      pL = onePole(car.pipe[2], sr),
      drv = mix(car.drive[0], car.drive[1], ld),
      inv = 1 / (0.55 + 0.45 * drv),
      amp = (0.26 + 0.74 * ld) * this.dip,
      jit = car.jit[0] * 1.4,
      bB = car.bankB || 1;
    const fm = car.form;
    fA[0].set(fm[0][0] * this.dopp, fm[0][1]);
    fA[1].set(fm[1][0] * this.dopp * (1 + car.track * (r - 0.45)), fm[1][1]);
    const g0 = fm[0][2] * 1.15,
      g1 = fm[1][2] * 1.2,
      dry = car.dry,
      nK = car.noise[0] * (0.5 + 0.8 * ld),
      nd = Math.exp(-1 / (sr * 0.0009)),
      lp = this.lpc;
    const T = car.turbo,
      wG = 0.05 * (T ? T.sine * 2.2 * this.sp * this.sp : car.whine[0] * 1.6 * sstep(6, 30, this.v)),
      wf = ((T ? mix(T.f[0], T.f[1], this.sp) : this.v * car.whine[1]) * this.dopp) / sr;
    const dgA = (this.agc - this.agc0) / m,
      dG = (this.g - this.g0) / m;
    let ag = this.agc0,
      g = this.g0;
    const { pL: panL, pR: panR, rv } = this;
    let { w, ph, k, nA, xa1, xa2, ha, qa, dcA, pop, det, s, lz, lz2, whP, mB } = this;
    const popD = Math.exp(-1 / (sr * 0.009));
    for (let i = 0; i < m; i++) {
      inc += dInc;
      ph += inc;
      if (ph >= 1) {
        ph -= 1;
        k = 0;
      }
      while (k < N && ph >= fire[k][0]) {
        const e = fire[k++];
        s = (Math.imul(s, 1664525) + 1013904223) | 0;
        const A = amp * e[2] * (e[1] ? bB * 0.92 : 1) * (1 + jit * s * 4.656612873e-10);
        let D = (ph - e[0]) / inc;
        D = e[3] * 0.001 * sr + 1 - (D < 0 ? 0 : D > 1 ? 1 : D);
        const j = D | 0;
        D -= j;
        rA[(w + j) & RM] += A * (1 - D);
        rA[(w + j + 1) & RM] += A * D;
        nA += A;
      }
      s = (Math.imul(s, 1664525) + 1013904223) | 0;
      const n1 = s * 4.656612873e-10;
      let a = rA[w] * 9 + n1 * (nA * nK + pop * 1.5);
      rA[w] = 0;
      nA *= nd;
      pop *= popD;
      xa1 += c * (a - xa1);
      xa2 += c * (xa1 - xa2);
      ha += hpc * (xa2 - ha);
      a = xa2 - ha;
      qa += pL * (pA[(w - pD) & RM] - qa);
      a -= pG * qa;
      pA[w] = a;
      w = (w + 1) & RM;
      a = soft(a * drv + 0.15) * inv;
      dcA += 0.0016 * (a - dcA);
      a -= dcA;
      a = a * dry + fA[0].bp(a) * g0 + fA[1].bp(a) * g1;
      mB += 0.02 * (a - mB);
      const hx = a - mB;
      det += hx * hx;
      ag += dgA;
      g += dG;
      whP += wf;
      a = a * ag + wG * fsin(whP);
      lz += lp * (a - lz);
      lz2 += lp * (lz - lz2);
      const y = lz2 * g;
      L[at + i] += y * panL;
      R[at + i] += y * panR;
      V[at + i] += y * rv;
    }
    this.w = w;
    this.ph = ph;
    this.k = k;
    this.nA = nA + 1e-20;
    this.xa1 = xa1 + 1e-20;
    this.xa2 = xa2;
    this.ha = ha;
    this.qa = qa;
    this.dcA = dcA;
    this.pop = pop < 1e-4 ? 0 : pop;
    this.det = det / m;
    this.s = s;
    this.lz = lz + 1e-20;
    this.lz2 = lz2;
    this.whP = whP % 1000;
    this.mB = mB;
    this.inc = inc1;
  }

  /** Kivuli. Motor orders slightly out of true, an inverter that climbs in steps like a night train, and a Shepard tone that only ever falls. */
  hum(car, at, m, L, R, V, full) {
    const sr = this.sr,
      r = this.r2,
      ld = this.ld,
      mp = this.mp,
      sh = this.sh;
    const f = (58 + 470 * r) * this.dopp,
      steps = [1, 1.5, 2.007, 3.02, 5.03, 7.94],
      n = full ? 6 : 4;
    const amps = [0.5, 0.16 + 0.1 * ld, 0.34, 0.2 * (0.3 + 0.7 * ld), 0.1 * ld, 0.05 * ld];
    // inverter: carrier jumps between plateaus as the motor speeds up, then glides
    const stage = r * 5.2,
      st = Math.floor(stage),
      fr = stage - st,
      car1 = (st < 1 ? 420 + 260 * stage : 380 + 130 * st + 210 * fr) * this.dopp;
    this.pwm += (car1 - this.pwm) * (1 - Math.exp((-m / sr) * 60));
    const pf = this.pwm / sr,
      pG = 0.13 * sstep(0.02, 0.12, r) * (0.35 + 0.65 * ld);
    const dgA = (this.agc - this.agc0) / m,
      dG = (this.g - this.g0) / m;
    let ag = this.agc0,
      g = this.g0,
      det = 0,
      { s, pwmP, lz, lz2, mB, shi, xa1, xa2 } = this;
    const { pL: panL, pR: panR, rv, lpc } = this,
      inc = f / sr,
      trem = 1 + 0.1 * this.wob;
    const sG = 0.4,
      fall = 0.085 / sr;
    const nK = 0.05 + 0.05 * r,
      fz = this.fz,
      bl = this.bl;
    shi += fall * m;
    if (shi >= 1) {
      shi -= 1;
      const t = sh[0];
      for (let q = 0; q < 4; q++) sh[q] = sh[q + 1];
      sh[4] = t;
    }
    for (let q = 0; q < 5; q++) {
      const z = q + 1 - shi;
      fz[q] = (27.5 * Math.pow(2, z)) / sr;
      bl[q] = Math.exp(-0.5 * ((z - 2.6) / 1.05) ** 2) * Math.min(1, z * 2) * Math.min(1, (5 - z) * 2) * sG;
    }
    const nf = onePole(900 + 1800 * r, sr);
    for (let i = 0; i < m; i++) {
      let a = 0,
        b = 0;
      for (let q = 0; q < n; q++) {
        mp[q] += inc * steps[q];
        const x = fsin(mp[q]) * amps[q];
        if (q & 1) {
          a += x * 0.75;
          b += x;
        } else {
          a += x;
          b += x * 0.8;
        }
      }
      pwmP += pf;
      const pw = fsin(pwmP + 0.35 * fsin(mp[0])) + 0.5 * fsin(pwmP * 2 + 0.3 * fsin(mp[2])) + 0.22 * fsin(pwmP * 3.01);
      a += pw * pG;
      b += pw * pG * 0.8;
      // falling undertone: five octave-spaced sines under a fixed bell, each sliding down and starting again at the top, unheard
      let u = 0;
      for (let q = 0; q < 5; q++) {
        sh[q] += fz[q];
        u += fsin(sh[q]) * bl[q];
      }
      s = (Math.imul(s, 1664525) + 1013904223) | 0;
      const n1 = s * 4.656612873e-10;
      xa1 += nf * (n1 - xa1);
      xa2 += 0.02 * (xa1 - xa2);
      const wn = (xa1 - xa2) * nK * 3;
      a = soft((a + u) * 1.25 * trem) * 0.8 + wn;
      b = soft((b + u) * 1.25 * trem) * 0.8 + wn * 0.7;
      if (!full) {
        a = (a + b) * 0.5;
        lz += lpc * (a - lz);
        lz2 += lpc * (lz - lz2);
        a = b = lz2;
      }
      ag += dgA;
      g += dG;
      const mo = (a + b) * 0.5;
      mB += 0.02 * (mo - mB);
      det += (mo - mB) * (mo - mB);
      const gl = a * ag * g * panL,
        gr = b * ag * g * panR;
      L[at + i] += gl;
      R[at + i] += gr;
      V[at + i] += (gl + gr) * 0.5 * rv;
    }
    for (let q = 0; q < 6; q++) {
      mp[q] %= 1000;
    }
    if (sh[0] > 1e4) for (let q = 0; q < 5; q++) sh[q] %= 1;
    this.s = s;
    this.pwmP = pwmP % 1000;
    this.lz = lz;
    this.lz2 = lz2;
    this.mB = mB;
    this.shi = shi;
    this.xa1 = xa1;
    this.xa2 = xa2;
    this.det = det / m;
  }
}

/* ------------------------------------------------------------ under and around the car */
// rumble, Hz | bed, Hz, Q | hiss, Hz | grains per metre, lo Hz, hi Hz, ring s, level | squeal | flutter
const GROUND = {
  asphalt: [0.55, 88, 0.5, 470, 0.6, 0.05, 2600, 0.35, 600, 1800, 0.003, 0.07, 1, 0.12],
  cobble: [0.8, 74, 0.42, 420, 0.6, 0.04, 2200, 2.7, 125, 430, 0.016, 0.2, 0.5, 0.3],
  dirt: [0.95, 84, 0.62, 330, 0.55, 0.1, 1900, 3.2, 330, 1500, 0.004, 0.22, 0, 0.34],
  sand: [0.4, 68, 0.2, 420, 0.5, 0.62, 2100, 1, 700, 2000, 0.003, 0.05, 0, 0.75],
  grass: [0.55, 78, 0.34, 560, 0.5, 0.4, 1500, 2.6, 240, 800, 0.006, 0.18, 0, 0.9],
  gravel: [0.75, 90, 0.34, 520, 0.5, 0.1, 2500, 7.5, 750, 3900, 0.0034, 0.26, 0, 0.3],
  water: [0.4, 74, 0.8, 620, 0.5, 0.42, 1900, 5.5, 380, 1300, 0.02, 0.12, 0, 0.6],
  snow: [0.3, 66, 0.6, 280, 0.6, 0.1, 1300, 6, 210, 900, 0.008, 0.17, 0, 0.26],
  ice: [0.2, 62, 0.2, 340, 0.6, 0.06, 2600, 1.1, 1100, 3400, 0.11, 0.045, 0.2, 0.16],
  light: [0.05, 60, 0.1, 700, 0.6, 0.05, 3200, 0.34, 880, 3520, 0.32, 0.085, 0, 0.1],
};
const GROUNDS = SURFACES.map(k => GROUND[k]),
  NG = 14,
  PENTA = [0, 2, 4, 7, 9];

/** Rolling noise, stones, water, squeal, wind, scrape and the shimmer of a drift charging up. Player cars only. */
class Road {
  constructor(sr, seed) {
    this.sr = sr;
    this.s = (seed * 104729) | 0;
    const f = (n, q) => Array.from({ length: n }, () => new SVF(sr, 800, q || 0.7));
    this.rum = f(1);
    this.bed = f(2);
    this.his = f(2);
    this.gr = f(5, 4);
    this.gp = new Float32Array(5);
    this.gi = 0;
    this.sqN = f(4, 14);
    this.scr = f(1);
    this.wnd = f(4);
    this.met = f(4, 12);
    this.top = f(2);
    this.cur = GROUNDS[0].slice();
    this.serial = -1;
    this.reset();
  }
  reset() {
    this.v = 0;
    this.air = 1;
    this.sq = 0;
    this.sl = 0;
    this.wf = 0;
    this.sc = 0;
    this.scP = 0;
    this.dr = 0;
    this.ch = 0;
    this.p1 = this.p2 = this.p3 = this.p4 = this.trP = 0;
    this.gust = this.gustT = this.gt = 0;
    this.jit = this.jitT = this.jt = 0;
    this.bump = this.bumpT = this.bt = 0;
    this.am = 1;
    this.gs = 0;
    this.g = 0;
    this.wl = 0;
    this.rv = 0;
    this.chF = 293.665;
    this.stick = 0;
    this.stT = 0;
    this.warm = 0;
    this.loose = 0;
    this.pn = 9;
  }
  rnd() {
    this.s = (Math.imul(this.s, 1664525) + 1013904223) | 0;
    return this.s * 4.656612873e-10;
  }
  render(p, o, n, L, R, V, key) {
    if (p[o + F.serial] !== this.serial) {
      this.serial = p[o + F.serial];
      this.reset();
    }
    for (let at = 0; at < n; at += 64) this.block(p, o, at, Math.min(64, n - at), L, R, V, key);
  }
  block(p, o, at, m, L, R, V, key) {
    const sr = this.sr,
      dt = m / sr,
      REF = 0.05,
      k = r => 1 - Math.exp(-dt * r),
      cur = this.cur,
      tgt = GROUNDS[p[o + F.surface] | 0] || GROUNDS[0];
    const ks = k(13);
    for (let i = 0; i < NG; i++) cur[i] += (tgt[i] - cur[i]) * ks;
    this.v += (p[o + F.speed] - this.v) * k(12);
    const v = Math.max(0, this.v),
      slip = Math.abs(p[o + F.slip]),
      wet = sat01(p[o + F.wet]),
      gnd = p[o + F.grounded] > 0.5 ? 1 : 0;
    this.air += (gnd - this.air) * k(gnd ? 90 : 30);
    this.warm = Math.min(1, this.warm + dt * 3);
    const far = p[o + F.distance],
      out = far > 0.5;
    this.g += ((p[o + F.gain] * this.warm) / (out ? 1 + Math.pow(far / 10, 1.45) : 1) - this.g) * k(20);
    this.rv += (p[o + F.reverb] - this.rv) * k(10);
    const pt = clampv(p[o + F.pan], -1, 1);
    this.pn = this.pn > 2 ? pt : this.pn + (pt - this.pn) * k(12);
    const pa = ((this.pn + 1) * PI) / 4,
      gL = this.g * REF * Math.cos(pa) * 1.4142,
      gR = this.g * REF * Math.sin(pa) * 1.4142;
    // three slow random walks: gusts, bumps, and the grip that comes and goes under a sliding tyre
    if ((this.gt -= dt) <= 0) {
      this.gt = 0.35 + 0.8 * Math.abs(this.rnd());
      this.gustT = this.rnd();
    }
    this.gust += (this.gustT - this.gust) * k(2.2);
    if ((this.bt -= dt) <= 0) {
      this.bt = (1.6 / (4 + v)) * (0.4 + Math.abs(this.rnd()));
      this.bumpT = this.rnd();
    }
    this.bump += (this.bumpT - this.bump) * k(12 + v * 0.5);
    if ((this.jt -= dt) <= 0) {
      this.jt = 0.03 + 0.09 * Math.abs(this.rnd());
      this.jitT = this.rnd();
    }
    this.jit += (this.jitT - this.jit) * k(26);
    const roll = sstep(0.5, 30, v) * (0.35 + 0.65 * Math.min(1.25, v / 55)) * this.air,
      loose = 1 - Math.min(1, cur[12]),
      lt = loose * sstep(0.06, 0.5, slip) * sstep(3, 14, v);
    this.loose += (lt - this.loose) * k(12);
    this.rum[0].set(cur[1] * (0.8 + (0.5 * v) / 60), 0.9);
    const bf = cur[3] * (0.62 + (0.62 * v) / 60) * (1 + 0.1 * this.bump);
    this.bed[0].set(bf, cur[4]);
    this.bed[1].set(bf * 1.06, cur[4]);
    const hf = cur[6] * (1 + 0.5 * wet);
    this.his[0].set(hf, 0.55);
    this.his[1].set(hf * 1.08, 0.55);
    const rG = cur[0] * roll * (1 + 0.9 * this.bump) * 4,
      bG = cur[2] * roll * (1 + 0.8 * this.loose) * (1 + 0.35 * this.bump) * 2.4,
      hG = (cur[5] * (1 + 1.4 * this.loose) + wet * 0.3) * roll * (1 + cur[13] * (0.6 * this.jit + 0.5 * this.bump)) * 1.5;
    const pg = ((cur[7] * v * (1 + 1.6 * this.loose)) / sr) * this.air,
      gG = cur[11] * sstep(2, 20, v) * this.air * 7,
      isLight = tgt === GROUND.light;
    // squeal: two tyres a major third apart, breathing noise around a soft tone. It glides with the slide.
    const sq = cur[12] * sstep(0.1, 0.44, slip) * sstep(5, 15, v) * (1 - 0.78 * wet) * gnd;
    this.sq += (sq - this.sq) * k(sq > this.sq ? 26 : 11);
    this.sl += (slip - this.sl) * k(9);
    const f1 = 452 * (1 + 0.3 * sstep(0.1, 0.9, this.sl) + (0.14 * v) / 70) * (1 + 0.014 * this.jit + 0.01 * this.gust),
      f2 = f1 * 1.2574 * (1 - 0.008 * this.jit);
    this.sqN[0].set(f1, 13);
    this.sqN[1].set(f2, 13);
    this.sqN[2].set(f1 * 2.03, 9);
    this.sqN[3].set(f2 * 2.02, 9);
    this.scr[0].set(250 + 1.6 * v, 0.8);
    const qG = this.sq * (0.72 + 0.28 * this.jit) * 1.7,
      i1 = f1 / sr,
      i2 = f2 / sr;
    // wind: quiet and low inside somebody else's air
    const dft = sat01(p[o + F.draft]),
      wv = v / 80,
      wG = wv * wv * (1 + 0.22 * this.gust) * (1 - 0.5 * dft) * (1.25 - 0.25 * this.air) * (out ? 0.12 : 3.8);
    this.wl += (wG - this.wl) * k(8);
    const wF = (260 + 760 * wv) * (1 + 0.16 * this.gust) * (1 - 0.36 * dft);
    this.wnd[0].set(wF, 0.55);
    this.wnd[1].set(wF * 1.13, 0.55);
    this.wnd[2].set(wF * 3.1, 0.8);
    this.wnd[3].set(wF * 3.4, 0.8);
    const buf = dft * 0.5;
    // scrape along a wall: metal that sticks and slips
    const sc = sat01(p[o + F.scrape]) * sstep(1, 10, v);
    this.sc += (sc - this.sc) * k(sc > this.sc ? 60 : 16);
    if ((this.stT -= dt) <= 0) {
      this.stT = 0.012 + 0.03 * Math.abs(this.rnd());
      this.stick = 0.35 + 0.65 * Math.abs(this.rnd());
    }
    const scG = this.sc * this.stick * 3.6,
      side = p[o + F.scrapeSide];
    this.scP += (side - this.scP) * k(20);
    this.top[0].set(5200, 0.6);
    this.top[1].set(5000, 0.6);
    const mf = 1 + (0.12 * v) / 60 + 0.03 * this.jit;
    if (this.sc > 0.003) {
      this.met[0].set(610 * mf, 7);
      this.met[1].set(1130 * mf, 10);
      this.met[2].set(1870 * mf, 12);
      this.met[3].set(340, 1.1);
    }
    const sL = scG * (1 - 0.55 * Math.max(0, this.scP)),
      sR = scG * (1 + 0.55 * Math.min(0, this.scP));
    // drift charge: a small light being wound up
    const on = p[o + F.drifting] > 0.5 && gnd,
      tier = p[o + F.tier],
      ch = sat01(p[o + F.charge]);
    this.ch += ((on ? sstep(0.08, 0.4, tier + ch) * (0.5 + 0.17 * tier) : 0) - this.ch) * k(on ? 7 : 16);
    const step = [0, 7, 12, 16][clampv(tier | 0, 0, 3)] + (tier < 3 ? ch * ch * 2.2 : 0);
    this.chF += (293.665 * Math.pow(2, (step + key) / 12) - this.chF) * k(30);
    const cF = this.chF / sr,
      cG = this.ch * 0.95,
      tr = (7 + 5 * tier + 5 * ch) / sr,
      spk = on && tier > 0 ? (tier * 13) / sr : 0;
    let { s, p1, p2, p3, p4, trP } = this;
    const rv = this.rv,
      { rum, bed, his, gr, gp, sqN, scr, wnd, met, top } = this,
      w1 = this.wl,
      det = 1.004,
      bufF = 9.5 / sr;
    for (let i = 0; i < m; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) | 0;
      const n1 = s * 4.656612873e-10;
      s = (Math.imul(s, 1664525) + 1013904223) | 0;
      const n2 = s * 4.656612873e-10;
      s = (Math.imul(s, 1664525) + 1013904223) | 0;
      const u = s * 2.328306437e-10 + 0.5;
      const ru = rum[0].lp(n1) * rG;
      let l = ru + bed[0].bp(n1) * bG + his[0].bp(n2) * hG,
        r = ru + bed[1].bp(n2) * bG + his[1].bp(n1) * hG;
      if (u < pg + spk) {
        const j = (this.gi = (this.gi + 1) % 5),
          z = Math.abs(n1),
          q = Math.abs(n2),
          sp = u >= pg;
        let f;
        if (sp) f = 2600 + 3200 * q;
        else if (isLight) {
          const d = Math.floor(q * 9.99);
          f = 587.33 * Math.pow(2, (Math.floor(d / 5) * 12 + PENTA[d % 5] + key) / 12);
        } else f = cur[8] * Math.pow(cur[9] / cur[8], q);
        const ring = sp ? 0.004 : cur[10];
        gr[j].set(f, Math.max(0.8, PI * f * ring));
        gp[j] = n1 * 0.7;
        gr[j].a += (sp ? 0.8 * z * z : gG * z * z * (isLight ? 1 : z)) * (n2 > 0 ? 1 : -1);
      }
      for (let j = 0; j < 5; j++) {
        const y = gr[j].ring(),
          pp = gp[j];
        l += y * (1 - pp);
        r += y * (1 + pp);
      }
      if (qG > 1e-4) {
        p1 += i1;
        p2 += i2;
        const c = scr[0].bp(n1) * 1.1,
          a = fsin(p1) + 0.34 * fsin(p1 * 2) + 0.1 * fsin(p1 * 3),
          b = fsin(p2) + 0.34 * fsin(p2 * 2) + 0.1 * fsin(p2 * 3);
        const x = (a * 0.5 + sqN[0].bp(n1) * 3 + sqN[2].bp(n2) * 0.9 + c) * qG,
          y = (b * 0.42 + sqN[1].bp(n2) * 3 + sqN[3].bp(n1) * 0.8 + c) * qG;
        l += x + y * 0.35;
        r += y + x * 0.35;
      }
      let wl = wnd[0].lp(n2) + wnd[2].bp(n1) * 0.2,
        wr = wnd[1].lp(n1) + wnd[3].bp(n2) * 0.2;
      if (buf) {
        p4 += bufF;
        const q = 1 - buf * (0.5 + 0.5 * fsin(p4 + 0.1 * n1));
        wl *= q;
        wr *= q;
      }
      l += wl * w1;
      r += wr * w1;
      if (scG > 0.003) {
        const x = n1 + (n2 > 0.96 ? 3 : 0),
          y = met[0].bp(x) * 2.4 + met[1].bp(x) * 2.2 + met[2].bp(x) * 1.2 + met[3].bp(n2) * 0.8;
        l += y * sL;
        r += y * sR;
      }
      if (cG > 1e-4) {
        p3 += cF;
        trP += tr;
        const q = (0.72 + 0.28 * fsin(trP)) * cG,
          a = fsin(p3) + 0.3 * fsin(p3 * 2.003),
          b = fsin(p3 * det) + 0.3 * fsin(p3 * 1.5);
        l += a * q;
        r += b * q;
      }
      l = top[0].lp(l) * gL;
      r = top[1].lp(r) * gR;
      L[at + i] += l;
      R[at + i] += r;
      V[at + i] += (l + r) * 0.5 * rv;
    }
    this.s = s;
    this.p1 = p1 % 1000;
    this.p2 = p2 % 1000;
    this.p3 = p3 % 1000;
    this.p4 = p4 % 1;
    this.trP = trP % 1;
  }
}

/* ------------------------------------------------------------ the room: all cars, one node */
export class Room {
  constructor(sr) {
    this.sr = sr;
    this.p = new Float32Array(SLOTS * STRIDE);
    this.v = Array.from({ length: SLOTS }, (_, i) => new Voice(sr, i + 1));
    this.roads = [new Road(sr, 3), new Road(sr, 11)];
    this.key = 0;
  }
  /** Adds n (≤ 128) samples: players L/R, rivals L/R, road L/R, reverb send. Buffers arrive zeroed. */
  render(n, pl, pr, rl, rr, dl, dr, V) {
    const p = this.p;
    let q = 0;
    for (let i = 0, o = 0; i < SLOTS; i++, o += STRIDE) {
      const d = p[o];
      if (!d) continue;
      if (d > 1) {
        this.v[i].render(p, o, n, pl, pr, V);
        if (p[o + F.road] && q < 2) this.roads[q++].render(p, o, n, dl, dr, V, this.key);
      } else this.v[i].render(p, o, n, rl, rr, V);
    }
  }
  /** One bad number inside a feedback loop would silence the whole game for good. Checked every block, almost free. */
  guard(...ch) {
    const n = ch[0].length - 1;
    let x = 0;
    for (const c of ch) x += c[n];
    if (Number.isFinite(x) && Math.abs(x) < 1e4) return;
    for (const c of ch) c.fill(0);
    for (const v of this.v) v.serial = -2;
    for (let i = 0; i < 2; i++) this.roads[i] = new Road(this.sr, 3 + 8 * i);
  }
}

/* ------------------------------------------------------------ worklet half */
if (typeof AudioWorkletProcessor !== 'undefined' && typeof registerProcessor !== 'undefined')
  registerProcessor(
    'sunbird-room',
    class extends AudioWorkletProcessor {
      constructor(o) {
        super();
        this.room = new Room(sampleRate);
        this.script = o?.processorOptions?.script || null;
        this.at = 0;
        this.quiet = 0;
        this.live = true;
        this.port.onmessage = e => this.take(e.data);
      }
      take(d) {
        if (d instanceof Float32Array) {
          this.room.p.set(d);
          this.quiet = 0;
        } else if (d.key !== undefined) this.room.key = d.key;
        else if (d.end) this.live = false;
      }
      process(_, out) {
        if (this.script)
          while (this.at < this.script.length && this.script[this.at].t <= currentTime) this.take(this.script[this.at++].d); // used by the test page: a drive written down in advance
        else if ((this.quiet += 128 / sampleRate) > STALL) {
          const p = this.room.p;
          for (let o = 0; o < p.length; o += STRIDE) p[o + F.gain] = 0;
        } // nobody is driving any more: fade instead of droning on
        const [a, b, c, d] = out;
        this.room.render(a[0].length, a[0], a[1], b[0], b[1], c[0], c[1], d[0]);
        this.room.guard(a[0], a[1], b[0], b[1], c[0], c[1], d[0]);
        return this.live;
      }
    },
  );

/* ------------------------------------------------------------ main-thread half */
const NONE = {},
  SURF = Object.fromEntries(SURFACES.map((k, i) => [k, i])),
  now = () => (typeof performance === 'undefined' ? Date.now() : performance.now()) / 1000;

const far2 = (a, b) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y) + (a.z - b.z) * (a.z - b.z);
/** One car as the game sees it: { update(sim, dt, { pan, distance, doppler, reverb }), stop() }. Everything not supplied is worked out from the player's car. */
class Engine {
  constructor(E, id, player) {
    this.E = E;
    this.voice = Math.max(0, VOICE_IDS.indexOf(id));
    this.player = !!player;
    this.slot = -1;
    this.at = -9;
    this.over = false;
    this.gear = 1;
    this.shiftAt = -9;
    this.shiftV = -9;
    this.dir = 1;
    this.hR = 0;
    this.hV = 1;
    this.r = 0.1;
    this.blip = 0;
    this.blipIn = 0.3 + 2 * Math.random();
    this.pull = 0;
  }
  update(sim, dt = 1 / 60, { pan, distance, doppler, reverb, gain = 1 } = NONE) {
    if (this.over || !sim) return;
    const E = this.E,
      p = E.p,
      t = now(),
      real = t - this.at,
      me = this.player || !!sim.isPlayer;
    this.at = t;
    if (this.slot < 0 && !E.seat(this)) return;
    const o = this.slot * STRIDE;
    if (me) {
      if (real > 0.001 && real < 0.07) {
        const k = dt / real;
        E.slow += ((k < 0.72 ? Math.max(k, 0.05) : 1) - E.slow) * (1 - Math.exp(-real * 10));
      } else E.slow = 1;
      if (sim.isPlayer) E.seen(sim, t);
    }
    if (distance === undefined) {
      const e = me ? null : E.near(sim.pos, t);
      pan = 0;
      distance = 0;
      doppler = 1;
      if (e && e !== sim) {
        const dx = sim.pos.x - e.pos.x,
          dy = sim.pos.y - e.pos.y,
          dz = sim.pos.z - e.pos.z,
          f = e.fwd,
          u = e.up,
          d = Math.hypot(dx, dy, dz) || 1;
        distance = d;
        pan = clampv(
          ((0.8 * (dx * (f.y * u.z - f.z * u.y) + dy * (f.z * u.x - f.x * u.z) + dz * (f.x * u.y - f.y * u.x))) / d) * (E.two ? 0.5 : 1) + E.side(e),
          -1,
          1,
        );
        doppler = clampv(1 + ((e.vel.x - sim.vel.x) * dx + (e.vel.y - sim.vel.y) * dy + (e.vel.z - sim.vel.z) * dz) / d / 343, 0.75, 1.35);
      }
    }
    const seat = me && distance < 0.5;
    if (seat) pan = E.side(sim);
    if (sim === E.ear) E.inSeat = seat;
    if (reverb === undefined) reverb = E.reverb + (sim.track?.tagged?.('tunnel', sim.f?.i ?? 0) ? 0.75 : 0);
    // The simulated gearbox has no clutch and no hysteresis. Give it both, or it chatters at the change points.
    const v = sim.speed || 0;
    let gear = sim.gear || 1,
      rpm = sim.rpm || 0,
      thr = sim.throttle || 0;
    if (gear === 6 && rpm > 0.52) rpm = 0.52 + 0.48 * Math.pow((rpm - 0.52) / 0.48, 0.5); // top gear is very long: at full speed the car should be singing, not cruising
    if (gear !== this.gear) {
      const dir = gear > this.gear ? 1 : -1;
      if (dir === this.dir ? t - this.shiftAt > 0.12 : Math.abs(v - this.shiftV) > 2.4) {
        this.gear = gear;
        this.dir = dir;
        this.shiftAt = t;
        this.shiftV = v;
      } else {
        rpm = Math.min(1, (this.hR * v) / Math.max(1, this.hV));
        gear = this.gear;
      }
    }
    if (gear === (sim.gear || 1)) {
      this.hR = rpm;
      this.hV = v;
    }
    // Held still by the game: it revs on the line, its rivals blip, and with the revs held up from outside it is towing something.
    if (sim.frozen) {
      thr = sim.input?.gas || 0;
      this.pull = seat && !thr && rpm > 0.55 ? this.pull + dt : 0;
      if (this.pull > 0.3) thr = 0.8;
      if (!seat && thr < 0.5) {
        if ((this.blipIn -= dt) < 0) {
          this.blipIn = 0.5 + 3.4 * Math.random() ** 1.5;
          this.blip = 0.14 + 0.22 * Math.random();
        }
        this.blip -= dt;
        if (this.blip > 0) thr = 0.85;
        rpm = this.blip > 0 ? 0.72 : 0.1;
      }
      this.r += (Math.max(rpm, thr > 0.5 ? 0.55 : 0) - this.r) * (1 - Math.exp(-dt * (thr > 0.5 ? 9 : 3.6)));
      rpm = this.r;
      if (rpm > 0.74 && thr > 0.5) rpm = 0.77 + 0.02 * Math.sin(t * 31);
    } else {
      if (gear === 1 && thr > 0.5) rpm = Math.max(rpm, 0.56 + 0.012 * v);
      if (!sim.grounded && thr > 0.5) rpm = Math.min(1, rpm + 0.11 * sat01((sim.airTime || 0) * 2.6));
      if (sim.drifting) rpm = Math.min(1, rpm + 0.05);
      if (sim.spinT > 0) rpm = Math.max(rpm, 0.5);
      this.r = rpm;
    }
    const slow = E.slow < 0.97 ? Math.pow(Math.max(E.slow, 0.08), 0.36) : 1,
      sl = sim.slip || 0;
    p[o] = me ? 2 : 1;
    p[o + F.road] = me ? 1 : 0;
    p[o + F.rpm] = rpm;
    p[o + F.throttle] = thr;
    p[o + F.gear] = gear;
    p[o + F.speed] = v;
    p[o + F.gain] = gain;
    p[o + F.pan] = pan || 0;
    p[o + F.distance] = distance;
    p[o + F.doppler] = (doppler || 1) * slow;
    p[o + F.reverb] = reverb;
    p[o + F.boost] = sim.frozen ? 0 : sim.boostAmt || 0;
    p[o + F.sunbird] = sim.frozen ? 0 : sim.sunbird || 0;
    p[o + F.slip] = sl;
    const sf = sim.surface;
    p[o + F.surface] = SURF[sf] || 0;
    p[o + F.wet] = Math.max(sim.wet || 0, sf === 'asphalt' || sf === 'cobble' ? E.wet : 0);
    p[o + F.grounded] = sim.grounded === false ? 0 : 1;
    p[o + F.draft] = sim.draft || 0;
    p[o + F.scrapeSide] = sim.scrape?.side || 0;
    p[o + F.scrape] = sim.scrape?.force || 0;
    p[o + F.brake] = sim.brake || 0;
    p[o + F.charge] = sim.driftCharge || 0;
    p[o + F.tier] = sim.driftTier || 0;
    p[o + F.drifting] = sim.drifting ? 1 : 0;
    E.touch();
    if (me) E.onPlayer?.(sim, dt, seat);
  }
  stop() {
    if (this.over) return;
    this.over = true;
    if (this.slot >= 0) this.E.leave(this);
  }
}

/** Owns the node and hands out engines. Works before it has started: cars simply become audible when the sound does. */
export class Engines {
  constructor() {
    this.p = new Float32Array(SLOTS * STRIDE);
    this.who = Array(SLOTS).fill(null);
    this.going = [];
    this.serial = 1;
    this.node = null;
    this.room = null;
    this.queued = false;
    this.key = 0;
    this.wet = 0;
    this.reverb = 0;
    this.slow = 1;
    this.pl = [null, null];
    this.plAt = [-9, -9];
    this.inSeat = false;
    this.onPlayer = null;
    this.mode = 'off';
    this.flush = this.flush.bind(this);
    this.sweep = this.sweep.bind(this);
  }
  /** out: { cars, rivals, road, send } audio nodes */
  async start(ctx, out, script = null) {
    try {
      if (!ctx.audioWorklet || typeof AudioWorkletNode === 'undefined') throw 0;
      await ctx.audioWorklet.addModule(new URL('./engine.js', import.meta.url));
      const n = (this.node = new AudioWorkletNode(ctx, 'sunbird-room', {
        numberOfInputs: 0,
        numberOfOutputs: 4,
        outputChannelCount: [2, 2, 2, 1],
        processorOptions: { script },
      }));
      n.connect(out.cars, 0);
      n.connect(out.rivals, 1);
      n.connect(out.road, 2);
      n.connect(out.send, 3);
      this.mode = 'worklet';
    } catch {
      this.plain(ctx, out);
    }
    this.setKey(this.key);
    this.touch();
    return this.mode;
  }
  /** No worklets (an insecure page, an old browser): the same code in a script node, with a little more delay. */
  plain(ctx, out) {
    const N = 1024,
      n = (this.node = ctx.createScriptProcessor(N, 0, 7)),
      room = (this.room = new Room(ctx.sampleRate)),
      sp = ctx.createChannelSplitter(7),
      T = Array.from({ length: 7 }, () => new Float32Array(128));
    n.onaudioprocess = e => {
      const b = e.outputBuffer,
        ch = Array.from({ length: 7 }, (_, i) => b.getChannelData(i));
      if (now() - this.sent > STALL) for (let o = 0; o < room.p.length; o += STRIDE) room.p[o + F.gain] = 0;
      for (let i = 0; i < N; i += 128) {
        for (const t of T) t.fill(0);
        room.render(128, ...T);
        room.guard(...T);
        for (let c = 0; c < 7; c++) ch[c].set(T[c], i);
      }
    };
    n.connect(sp);
    [
      [out.cars, 0],
      [out.rivals, 2],
      [out.road, 4],
    ].forEach(([to, c]) => {
      const m = ctx.createChannelMerger(2);
      sp.connect(m, c, 0);
      sp.connect(m, c + 1, 1);
      m.connect(to);
    });
    sp.connect(out.send, 6);
    this.mode = 'script';
  }
  engine(id, { player = false } = {}) {
    return new Engine(this, id, player);
  }
  seat(e) {
    let i = this.who.indexOf(null);
    if (i < 0) {
      if (!this.going.length) return false;
      this.free(this.going.shift());
      i = this.who.indexOf(null);
    }
    this.who[i] = e;
    e.slot = i;
    const o = i * STRIDE;
    this.p.fill(0, o, o + STRIDE);
    this.p[o + F.voice] = e.voice;
    this.p[o + F.serial] = this.serial++;
    return true;
  }
  leave(e) {
    this.p[e.slot * STRIDE + F.gain] = 0;
    e.t0 = now();
    this.going.push(e);
    this.touch();
    setTimeout(this.sweep, 420);
  }
  sweep() {
    const t = now();
    while (this.going.length && t - this.going[0].t0 > 0.4) this.free(this.going.shift());
    this.touch();
  }
  free(e) {
    this.p[e.slot * STRIDE] = 0;
    this.who[e.slot] = null;
    e.slot = -1;
  }
  touch() {
    if (!this.queued) {
      this.queued = true;
      queueMicrotask(this.flush);
    }
  }
  flush() {
    this.queued = false;
    this.sent = now();
    if (this.room) this.room.p.set(this.p);
    else this.node?.port?.postMessage(this.p);
  }
  setKey(k) {
    this.key = k;
    if (this.room) this.room.key = k;
    else this.node?.port?.postMessage({ key: k });
  }
  /** one or two players: who they are, and which ear they get in split screen */
  seen(sim, t) {
    const { pl, plAt } = this;
    if (pl[0] !== sim && t - plAt[0] > 0.6) {
      pl[0] = sim;
      if (pl[1] === sim) pl[1] = null;
    }
    const i = pl[0] === sim ? 0 : 1;
    pl[i] = sim;
    plAt[i] = t;
  }
  /** split screen: both players have driven in the last half second */
  get two() {
    return !!this.pl[1] && Math.abs(this.plAt[0] - this.plAt[1]) < 0.5;
  }
  /** The player closest to a place, or null when nobody has driven for a while. */
  near(pos, t = now()) {
    const a = this.pl[0],
      b = this.pl[1];
    if (!pos || !a?.pos || t - this.plAt[0] > 1.5) return null;
    return b?.pos && this.two && far2(b.pos, pos) < far2(a.pos, pos) ? b : a;
  }
  get ear() {
    return this.pl[0];
  }
  get earAt() {
    return this.plAt[0];
  }
  slotOf(sim) {
    return this.pl[0] === sim ? 0 : this.pl[1] === sim ? 1 : -1;
  }
  side(sim) {
    const { pl } = this;
    return this.two ? ((pl[0] === sim) === pl[0].index <= pl[1].index ? -0.62 : 0.62) : 0;
  }
  /** how many cars are sounding */
  get count() {
    let n = 0;
    for (const w of this.who) if (w && !w.over) n++;
    return n;
  }
}
