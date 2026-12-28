// The sound book: every one-shot and loop in the game, written as layers (transient, body, tail, space) and rendered once from code.
// Tuned sounds sit in D major pentatonic; the mixer shifts them into the key of whatever music is playing.
import {
  SR,
  TAU,
  Mix,
  Sig,
  noise,
  pink,
  brown,
  sine,
  tri,
  saw,
  pulse,
  modal,
  grains,
  kalimba,
  marimba,
  bell,
  drum,
  wing,
  glottis,
  throat,
  choir,
  VOWELS,
  seg,
  xseg,
  sseg,
  drift,
  seed,
  bi,
  uni,
  range,
  pick,
  lerp,
  clamp,
  sat,
  semi,
  mtof,
  smooth,
  db,
} from './synth.js';
import { Room, F, STRIDE, VOICE_IDS } from './engine.js';
import { HORNS } from './horns.js';

const HI = [74, 76, 78, 81, 83, 86, 88, 90, 93, 95, 98]; // D5 upwards, pentatonic
const OPEN = [74, 76, 81, 83, 86, 88, 93, 95, 98]; // the same without its third: agrees with any chord the band may be on
export const MOTIF = [69, 74, 76, 81, 78],
  BEAT = [0, 1, 2, 4.2, 5.2]; // the Sunbird's five notes, and their rhythm: short short long, short long

/* ---------- parts used by several sounds */
const whoosh = (sec, f0, f1, f2, q = 0.8, peak = 0.35) =>
  noise(sec)
    .bp(xseg(0, f0, sec * peak, f1, sec, f2), q)
    .env(sseg(0, 0, sec * peak, 1, sec, 0));
const flame = (sec, top = 3200, a = 0.03) =>
  pink(sec)
    .lp(xseg(0, 220, a, top, sec * 0.4, top * 0.42, sec, 260), 0.8)
    .env(t => (1 - Math.exp(-t / a)) * Math.exp(-t / (sec * 0.34)));
const sparks = (sec, r0, { lo = 2600, hi = 7000, a = 0.3, d = 0.003 } = {}) =>
  grains(sec, seg(0, r0, sec, r0 * 0.08), t => ({ f: range(lo, hi), d: d * range(0.6, 2), a: a * uni() * uni(), nz: 0.25, p: bi() * 0.8, ch: -0.1 }));
const shimmer = (sec, rate, { lo = 5, hi = 10, a = 0.12, oct = 12, d = 0.16 } = {}) =>
  grains(sec, rate, () => ({ f: mtof(HI[Math.floor(range(lo, hi + 0.99))] + oct), d: d * range(0.5, 1.4), a: a * range(0.3, 1), p: bi() * 0.9 }));
const boom = (f, sec, k = 1.1) =>
  sine(sec, t => f * (1 + k * Math.exp(-t * 24)))
    .env(t => Math.min(1, t / 0.004) * Math.exp(-t / (sec * 0.27)) * (1 - smooth(sec * 0.7, sec, t)))
    .sat(1.6);
const whump = (f, d, g = 1) => {
  const n = d * 7;
  return noise(n)
    .bp(xseg(0, f * 1.5, n * 0.5, f * 0.8), 1.1)
    .perc(0.0015, d)
    .gain(2.2 * g)
    .add(
      modal(n, 1, [
        [f * 0.62, 0.7, d * 5],
        [f, 0.6, d * 4, 1],
        [f * 1.63, 0.42, d * 3, 2],
        [f * 2.4, 0.22, d * 2],
      ]),
      0,
      g,
    )
    .sat(1.8);
}; // the part of a blow that small speakers can play
const shell = (m, t, g) =>
  m
    .add(noise(0.03).hp(1300).perc(0.0002, 0.004).sat(3), { at: t, g, pan: bi() * 0.4 })
    .add(
      modal(0.12, 1, [
        [range(700, 950), 0.8, 0.05],
        [range(1300, 1700), 0.6, 0.035],
        [range(2200, 2900), 0.4, 0.025],
      ]),
      { at: t, g },
    )
    .add(
      grains(0.24, seg(0, 120, 0.2, 8), () => ({ f: range(1600, 4600), d: range(0.0008, 0.003), a: 0.6 * uni() * uni(), nz: 0.4, p: bi() * 0.6 })),
      { at: t, g },
    );
const heart = (m, t, g) =>
  m
    .add(drum(60, { sec: 0.34, slap: 0.08 }), { at: t, g })
    .add(whump(128, 0.05), { at: t, g: g * 0.34 })
    .add(drum(54, { sec: 0.36, slap: 0.06 }), { at: t + 0.18, g: g * 0.8 })
    .add(whump(112, 0.055), { at: t + 0.18, g: g * 0.26 });
const groan = (sec, a, b, k = 1) => {
  const w = drift(9),
    F = xseg(0, a, sec, b);
  return saw(sec, t => F(t) * (1 + 0.16 * w(t)))
    .ring(
      [
        [470 * k, 9, 1.3],
        [810 * k, 11, 1.1],
        [1290 * k, 9, 0.8],
        [2150 * k, 7, 0.5],
      ],
      0.015,
    )
    .env(sseg(0, 0, sec * 0.25, 1, sec * 0.7, 0.8, sec, 0));
};
const small = s => new Mix(s.x.length / SR + 0.01).add(s.hp(260).lp(4200)).out(-15, { mono: true }); // through the little speaker of an old page
const horns = (sec, notes, { top = 2600, a = 0.03, r = 0.3, det = 0.004 } = {}) => {
  const m = new Mix(sec);
  notes.forEach((n, i) => {
    for (const s of [-1, 1])
      m.add(
        saw(sec, t => mtof(n) * (1 + s * det - 0.018 * Math.exp(-t * 34)))
          .lp(xseg(0, 420, a * 1.6, top, sec, top * 0.35), 0.8)
          .env(t => Math.min(1, t / a) * (1 - smooth(sec - r, sec, t)) * (0.72 + 0.28 * Math.exp(-t * 7))),
        { g: 0.32 / Math.sqrt(notes.length), pan: s * (0.25 + 0.12 * i) },
      );
  });
  return m;
};
const pad = (sec, notes, { v0 = 'u', v1 = 'a', env = null, n = 2, open } = {}) => {
  const m = new Mix(sec);
  notes.forEach((q, i) => {
    const s = choir(sec, q, { v0, v1, n, open });
    if (env) s.env(env);
    m.add(s, { g: 0.8 / Math.sqrt(notes.length), pan: ((i * 0.618) % 1) * 1.5 - 0.75 });
  });
  return m;
};
const run = (m, notes, at, gap, { g = 0.5, v = 0.8, long = 0.8, inst = kalimba, spread = 0.5 } = {}) => {
  notes.forEach((q, i) =>
    m.add(inst(q, { v, long }), { at: at + gap * i, g: g * (0.75 + (0.25 * i) / notes.length), pan: (i % 2 ? 1 : -1) * spread * uni() }),
  );
  return m;
};
const METAL = [
  [212, 0.55, 0.24],
  [341, 0.5, 0.3],
  [527, 0.42, 0.22],
  [803, 0.34, 0.2],
  [1263, 0.24, 0.15],
  [1891, 0.18, 0.11],
  [2870, 0.1, 0.08],
];
const metal = (sec, k = 1, list = METAL) =>
  modal(
    sec,
    1,
    list.map(([f, a, t]) => [f * k * (1 + bi() * 0.05), a * range(0.6, 1), t * sec * 2, uni() * 6]),
  );

const hatch = band => () => {
  const m = new Mix(8);
  [
    [0, 0.5],
    [0.72, 0.65],
    [1.34, 0.8],
  ].forEach(q => heart(m, ...q));
  [
    [0.45, 0.3],
    [1.05, 0.45],
    [1.5, 0.5],
    [1.66, 0.6],
    [1.76, 0.75],
  ].forEach(q => shell(m, ...q));
  const T = 1.95;
  m.add(
    noise(0.5)
      .bp(xseg(0, 400, 0.45, 3200), 0.7)
      .env(sseg(0, 0, 0.45, 1, 0.5, 0)),
    { at: T - 0.48, g: 0.5 },
  )
    .add(boom(43, 1.7, 1.2), { at: T, g: band ? 0.5 : 0.9 })
    .add(flame(1.6, 3600, 0.05), { at: T, g: 0.7 });
  if (band) {
    for (const [t, g] of [
      [0.25, 1],
      [0.9, 0.85],
      [1.62, 0.7],
      [2.4, 0.5],
      [3.25, 0.34],
    ])
      m.add(wing(0.74, 420), { at: T + t, g: g * 1.2, pan: -0.5 }).add(wing(0.74, 390), { at: T + t + 0.014, g: g * 1.2, pan: 0.5 });
    run(m, OPEN, T + 0.05, 0.07, { g: 0.34, long: 1.2 });
  } else {
    m.add(
      pad(5.4, [50, 57, 62, 66, 69, 74, 78, 81], { v0: 'u', v1: 'a', n: 2, open: seg(0, 0.2, 1.2, 1), env: sseg(0, 0, 0.5, 1, 2.6, 0.8, 5.4, 0) }),
      { at: T, g: 1.15 },
    ).add(horns(3.6, [50, 62, 69, 74], { top: 2200, a: 0.3, r: 2.4 }), { at: T, g: 0.7 });
    run(m, HI, T + 0.05, 0.07, { g: 0.34, long: 1.2 });
  }
  m.add(shimmer(4.4, seg(0, 50, 4.4, 5)), { at: T + 0.3 });
  // its first song, small and a little out of breath
  const chirp = (t, q, d, g) =>
    m.add(
      sine(d, x => mtof(q + 12) * (1 + 0.11 * Math.exp(-x * 50) - (0.03 * x) / d + 0.012 * Math.sin(TAU * 28 * x)))
        .add(
          sine(d, x => 2 * mtof(q + 12) * (1 + 0.11 * Math.exp(-x * 50))),
          0,
          0.18,
        )
        .env(sseg(0, 0, 0.012, 1, d * 0.55, 0.8, d, 0)),
      { at: t, g, pan: 0.12 },
    );
  [
    [3.55, 0, 0.13],
    [3.77, 1, 0.12],
    [3.98, 2, 0.13],
    [4.24, 3, 0.16],
    [4.52, 4, 0.3],
  ].forEach(([t, i, d]) => chirp(t, MOTIF[i], d, 0.24));
  return m.verb({ mix: 0.26, t60: 3, damp: 5200 }).out(-6);
};

/** name: [render(variant) -> [L, R?], variants, mix gain, options].  key: follows the music's key.  world: only rendered for that world.  loop: seamless. */
export const BOOK = {
  ...HORNS,
  /* ===== interface: fingertips, thumb piano, cloth ===== */
  move: [
    v =>
      new Mix(0.2)
        .add(drum(205, { sec: 0.07, slap: 0.35, bend: 0.2 }), { g: 0.5 })
        .add(kalimba([81, 83, 78][v], { v: 0.35, long: 0.22 }), { g: 0.4 })
        .out(-15, { mono: true }),
    3,
    1.4,
    { key: 1 },
  ],
  select: [
    () =>
      run(new Mix(0.95).add(drum(148, { sec: 0.16, slap: 0.5 }), { g: 0.75 }), [74, 81, 86], 0, 0.052, { g: 0.55, long: 0.75 })
        .verb({ mix: 0.1, t60: 0.7, size: 0.6 })
        .out(-10),
    1,
    1,
    { key: 1 },
  ],
  back: [
    () =>
      run(new Mix(0.7).add(drum(124, { sec: 0.14, slap: 0.3 }), { g: 0.7 }), [81, 74], 0, 0.06, { g: 0.5, v: 0.55, long: 0.55 })
        .verb({ mix: 0.08, t60: 0.5, size: 0.6 })
        .out(-12),
    1,
    1,
    { key: 1 },
  ],
  denied: [
    () =>
      new Mix(0.34)
        .add(drum(112, { sec: 0.13, slap: 0.5 }), {})
        .add(drum(98, { sec: 0.16, slap: 0.4 }), { at: 0.1 })
        .add(marimba(69, { v: 0.4, long: 0.25 }), { g: 0.4 })
        .add(marimba(64, { v: 0.45, long: 0.4 }), { at: 0.1, g: 0.6 })
        .add(kalimba(76, { v: 0.5, long: 0.3 }), { g: 0.4 })
        .add(kalimba(71, { v: 0.5, long: 0.4 }), { at: 0.1, g: 0.5 })
        .out(-13, { mono: true }),
    1,
    1.5,
    { key: 1 },
  ],
  type: [
    v =>
      new Mix(0.05)
        .add(
          noise(0.012)
            .bp(2300 + v * 260, 1.6)
            .perc(0.0004, 0.0026),
          {},
        )
        .add(modal(0.04, 1, [[980 + v * 70, 0.5, 0.025]]), {})
        .out(-24, { mono: true }),
    3,
    1,
  ],
  tick: [
    v =>
      new Mix(0.16)
        .add(marimba(86, { v: 0.5, long: 0.28 }), { g: 0.6 })
        .add(noise(0.03).bp(5200, 1.1).perc(0.001, 0.006), { g: 0.3 })
        .out(-15, { mono: true }),
    1,
    1,
    { key: 1 },
  ],
  tally: [
    () =>
      run(new Mix(1.4), [74, 81, 86, 88], 0, 0.035, { g: 0.5, long: 0.9 })
        .add(drum(98, { sec: 0.4 }), { g: 0.7 })
        .verb({ mix: 0.16, t60: 1 })
        .out(-9),
    1,
    1,
    { key: 1 },
  ],
  shutter: [
    () =>
      new Mix(0.2)
        .add(
          modal(0.05, 1, [
            [2350, 0.6, 0.02],
            [3900, 0.4, 0.015],
            [1200, 0.5, 0.03],
          ]).add(noise(0.012).hp(1800).perc(0.0004, 0.003)),
          {},
        )
        .add(
          modal(0.06, 1, [
            [1750, 0.6, 0.03],
            [2900, 0.4, 0.02],
            [880, 0.4, 0.03],
          ]).add(noise(0.02).hp(1500).perc(0.0004, 0.004)),
          { at: 0.07, g: 0.8 },
        )
        .out(-12),
    1,
    1,
  ],
  // a feather pressed into place on the results: one, two, and the third one shines
  stamp1: [
    () =>
      run(new Mix(1.2).add(drum(104, { sec: 0.2, slap: 0.7 }), { g: 0.8 }).add(whump(230, 0.03), { g: 0.3 }), [74, 81], 0.03, 0.05, {
        g: 0.5,
        long: 0.8,
      })
        .add(
          noise(0.3)
            .bp(xseg(0, 900, 0.12, 2200, 0.3, 1200), 0.8)
            .env(sseg(0, 0, 0.08, 1, 0.3, 0)),
          { g: 0.3 },
        )
        .verb({ mix: 0.14, t60: 1 })
        .out(-10),
    1,
    1,
    { key: 1 },
  ],
  stamp2: [
    () =>
      run(new Mix(1.3).add(drum(110, { sec: 0.2, slap: 0.7 }), { g: 0.8 }).add(whump(240, 0.03), { g: 0.3 }), [76, 83, 88], 0.03, 0.05, {
        g: 0.5,
        long: 0.9,
      })
        .add(
          noise(0.3)
            .bp(xseg(0, 1000, 0.12, 2500, 0.3, 1300), 0.8)
            .env(sseg(0, 0, 0.08, 1, 0.3, 0)),
          { g: 0.3 },
        )
        .verb({ mix: 0.15, t60: 1.1 })
        .out(-9),
    1,
    1,
    { key: 1 },
  ],
  stamp3: [
    () =>
      run(
        new Mix(2.6)
          .add(drum(118, { sec: 0.24, slap: 0.8 }), { g: 0.8 })
          .add(drum(59, { sec: 0.5, slap: 0.2 }), { g: 0.6 })
          .add(whump(250, 0.04), { g: 0.3 }),
        [81, 86, 88, 93],
        0.03,
        0.055,
        { g: 0.5, long: 1.2 },
      )
        .add(bell(86, { sec: 1.8, hard: 0.5 }), { at: 0.19, g: 0.35, pan: -0.3 })
        .add(bell(93, { sec: 1.6, hard: 0.5 }), { at: 0.2, g: 0.25, pan: 0.3 })
        .add(wing(0.6, 520), { at: 0.05, g: 0.5, pan: -0.4 })
        .add(wing(0.6, 480), { at: 0.06, g: 0.5, pan: 0.4 })
        .add(shimmer(1.8, seg(0, 40, 1.8, 4), { a: 0.14 }), { at: 0.15 })
        .verb({ mix: 0.2, t60: 1.6 })
        .out(-8),
    1,
    1,
    { key: 1 },
  ],
  // a printed cloth pulled across the screen: air, weave, a run of folds, and the flick at the end
  wipe: [
    () => {
      const s = 0.82,
        fl = t => {
          const r = lerp(11, 30, t / s);
          return 0.42 + 0.58 * Math.pow(0.5 + 0.5 * Math.sin(TAU * r * t + 2 * Math.sin(t * 31)), 1.6);
        };
      return new Mix(s + 0.2)
        .add(
          pink(s)
            .bp(xseg(0, 260, 0.34, 1250, s, 520), 0.7)
            .env(t => sseg(0, 0, 0.22, 1, 0.5, 0.8, s, 0)(t) * fl(t)),
          { g: 1.7, pan: seg(0, -0.75, s, 0.7) },
        )
        .add(
          noise(s)
            .bp(xseg(0, 1800, 0.4, 3900, s, 2400), 0.9)
            .env(t => sseg(0, 0, 0.3, 1, s, 0)(t) * (0.4 + 0.6 * fl(t))),
          { g: 0.22, pan: seg(0, -0.9, s, 0.9) },
        )
        .add(
          noise(0.12)
            .lp(xseg(0, 4200, 0.1, 500))
            .perc(0.001, 0.022),
          { at: 0.6, g: 0.55, pan: 0.45 },
        )
        .add(drum(92, { sec: 0.2, slap: 0, bend: 0.8 }), { at: 0.6, g: 0.5, pan: 0.3 })
        .out(-10);
    },
    1,
    1,
  ],
  unwipe: [
    () => {
      const s = 0.62,
        fl = t => 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(TAU * lerp(27, 13, t / s) * t), 1.5);
      return new Mix(s + 0.1)
        .add(
          pink(s)
            .bp(xseg(0, 620, 0.2, 1350, s, 300), 0.7)
            .env(t => sseg(0, 0, 0.1, 1, s, 0)(t) * fl(t)),
          { g: 1.6, pan: seg(0, -0.6, s, 0.8) },
        )
        .add(
          noise(s)
            .bp(xseg(0, 3600, s, 1900), 0.9)
            .env(sseg(0, 0, 0.12, 1, s, 0)),
          { g: 0.16, pan: seg(0, -0.8, s, 0.9) },
        )
        .out(-12);
    },
    1,
    1,
  ],

  /* ===== start, laps, places ===== */
  light: [
    () =>
      new Mix(0.8)
        .add(drum(98, { sec: 0.5, bend: 0.45, slap: 0.6, tone: 0.9 }), { g: 0.42 })
        .add(whump(240, 0.05), { g: 0.3 })
        .add(marimba(62, { v: 0.8 }), { g: 0.75 })
        .add(marimba(74, { v: 0.6 }), { g: 0.3 })
        .add(horns(0.46, [62, 69, 74], { top: 1900, a: 0.012, r: 0.3 }), { g: 1.5 })
        .verb({ mix: 0.1, t60: 0.8 })
        .out(-8),
    1,
    1,
    { key: 1 },
  ],
  go: [
    () => {
      const m = new Mix(2)
        .add(drum(62, { sec: 0.9, bend: 0.9, slap: 0.9, tone: 0.8 }), { g: 0.5 })
        .add(whump(210, 0.08), { g: 0.45 })
        .add(boom(48, 0.8), { g: 0.3 })
        .add(horns(1.2, [62, 69, 74, 78, 81], { top: 3900, a: 0.014, r: 0.8 }), { g: 1.7 });
      run(m, [74, 78, 81, 86, 90], 0.02, 0.034, { g: 0.42 });
      return m
        .add(whoosh(0.8, 500, 2600, 700), { g: 0.3 })
        .verb({ mix: 0.16, t60: 1.3 })
        .out(-6);
    },
    1,
    1,
    { key: 1 },
  ],
  startPerfect: [
    () => {
      const m = new Mix(1.9);
      run(m, [74, 76, 78, 81, 83, 86, 88, 90, 93], 0, 0.036, { g: 0.5, long: 0.8 });
      m.add(bell(86, { sec: 1.3, hard: 0.7 }), { at: 0.33, g: 0.4, pan: -0.3 })
        .add(bell(90, { sec: 1.2, hard: 0.6 }), { at: 0.35, g: 0.3, pan: 0.35 })
        .add(flame(0.8, 3000), { g: 0.55 })
        .add(boom(56, 0.5), { g: 0.5 })
        .add(shimmer(1, seg(0, 4, 0.35, 34, 1, 5)), { at: 0.2, g: 0.8 });
      return m.verb({ mix: 0.2, t60: 1.4 }).out(-7);
    },
    1,
    1,
    { key: 1 },
  ],
  startGood: [
    () =>
      run(new Mix(1.1).add(flame(0.5, 2200), { g: 0.5 }), [74, 78, 81], 0, 0.055, { g: 0.5 })
        .verb({ mix: 0.14, t60: 0.9 })
        .out(-9),
    1,
    1,
    { key: 1 },
  ],
  startLate: [
    () =>
      new Mix(0.8)
        .add(marimba(66, { v: 0.4, long: 0.6 }), { g: 0.6 })
        .add(marimba(61, { v: 0.35, long: 0.8 }), { at: 0.14, g: 0.6 })
        .add(
          noise(0.5)
            .lp(700)
            .env(sseg(0, 0, 0.1, 1, 0.5, 0)),
          { g: 0.2 },
        )
        .out(-13, { mono: true }),
    1,
    1,
    { key: 1 },
  ],
  startSpin: [
    () =>
      new Mix(1.05)
        .add(
          tri(0.95, t => xseg(0, 560, 0.9, 150)(t) * (1 + 0.035 * Math.sin(TAU * 7.5 * t) * sat(t * 4)))
            .lp(1800)
            .env(sseg(0, 0, 0.03, 1, 0.6, 0.7, 0.95, 0)),
          { g: 0.4 },
        )
        .add(
          noise(0.9)
            .bp(t => 720 - 260 * t + 40 * Math.sin(t * 60), 9)
            .env(sseg(0, 0, 0.04, 1, 0.9, 0)),
          { g: 2.4, pan: -0.2 },
        )
        .add(
          noise(0.9)
            .bp(t => 910 - 320 * t, 9)
            .env(sseg(0, 0, 0.08, 1, 0.8, 0)),
          { g: 1.8, pan: 0.25 },
        )
        .add(drum(70, { sec: 0.3 }), { at: 0.02, g: 0.6 })
        .out(-9),
    1,
    1,
  ],
  lap: [
    () => {
      const m = new Mix(1.9);
      [
        [0, 1],
        [0.2, 0.8],
      ].forEach(([t, g]) =>
        m.add(bell(81, { sec: 1.7, hard: 0.95, odd: 1 }), { at: t, g: g * 0.7, pan: t ? 0.15 : -0.12 }).add(
          modal(0.05, 1, [
            [3100, 0.5, 0.03],
            [4700, 0.3, 0.02],
          ]),
          { at: t, g: 0.3 },
        ),
      );
      return m.verb({ mix: 0.14, t60: 1.2 }).out(-9);
    },
    1,
    1.15,
    { key: 1 },
  ],
  finalLap: [
    () => {
      const m = new Mix(3);
      for (let i = 0; i < 9; i++)
        m.add(bell(i % 2 ? 86 : 81, { sec: 1.3, hard: 1, odd: 1 }), {
          at: i * 0.118,
          g: (0.5 + 0.4 * (i % 2 === 0)) * (1 - i * 0.035),
          pan: i % 2 ? 0.3 : -0.3,
        });
      for (let i = 0; i < 8; i++)
        m.add(drum(i % 4 === 3 ? 92 : 74, { sec: 0.3, slap: 0.6 }), { at: 0.1 + i * 0.118, g: 0.3 + 0.05 * i, pan: bi() * 0.3 });
      return m
        .add(horns(1.5, [62, 69, 74, 78], { top: 2800, a: 0.05, r: 0.9 }), { at: 1.04, g: 0.95 })
        .add(boom(50, 0.9), { at: 1.04, g: 0.75 })
        .verb({ mix: 0.18, t60: 1.5 })
        .out(-7);
    },
    1,
    1,
    { key: 1 },
  ],
  placeUp: [
    () =>
      run(new Mix(0.85).add(whoosh(0.5, 500, 2100, 800), { g: 0.65, pan: seg(0, 0.4, 0.45, -0.5) }), [78, 81, 86], 0.03, 0.07, { g: 0.5, long: 0.6 })
        .verb({ mix: 0.1, t60: 0.7 })
        .out(-10),
    1,
    1.35,
    { key: 1 },
  ],
  placeDown: [
    () =>
      new Mix(0.6)
        .add(marimba(74, { v: 0.4, long: 0.6 }).dull(1800), { g: 0.8 })
        .add(marimba(69, { v: 0.4, long: 0.8 }).dull(1500), { at: 0.085, g: 0.9 })
        .out(-13),
    1,
    1.2,
    { key: 1 },
  ],
  finishWin: [
    () => {
      const m = new Mix(5);
      for (let i = 0; i < 9; i++) m.add(drum(i % 3 ? 88 : 66, { sec: 0.35, slap: 0.7 }), { at: i * 0.062, g: 0.18 + i * 0.07, pan: bi() * 0.5 });
      const T = 0.6;
      m.add(boom(46, 1.4), { at: T, g: 1 })
        .add(drum(58, { sec: 1, slap: 1 }), { at: T, g: 0.9 })
        .add(horns(2.4, [50, 62, 69, 74, 78, 81], { top: 3200, a: 0.02, r: 1.7 }), { at: T, g: 1.2 })
        .add(pad(3.6, [74, 78, 81, 86], { v0: 'a', v1: 'a', env: sseg(0, 0, 0.12, 1, 1.6, 0.6, 3.6, 0) }), { at: T, g: 0.75 });
      run(m, [74, 78, 81, 86, 90, 93, 98], T + 0.02, 0.06, { g: 0.4 });
      return m
        .add(shimmer(2.6, seg(0, 40, 2.6, 4)), { at: T + 0.3 })
        .verb({ mix: 0.22, t60: 2.2 })
        .out(-6);
    },
    1,
    1,
    { key: 1 },
  ],
  finishLow: [
    () =>
      run(
        new Mix(2.4).add(horns(1.4, [62, 69, 76], { top: 1700, a: 0.05, r: 1 }), { g: 0.8 }).add(drum(74, { sec: 0.6 }), { g: 0.7 }),
        [74, 76, 81],
        0,
        0.11,
        { g: 0.5 },
      )
        .verb({ mix: 0.18, t60: 1.4 })
        .out(-9),
    1,
    1,
    { key: 1 },
  ],
  out: [
    () =>
      new Mix(3)
        .add(
          modal(3, 87, [
            [1, 1, 2.6],
            [1.483, 0.6, 2.2, 1],
            [1.932, 0.55, 1.8, 2],
            [2.546, 0.4, 1.5],
            [2.93, 0.3, 1.2, 1],
            [3.61, 0.34, 0.9],
            [4.7, 0.34, 0.7, 2],
            [6.3, 0.28, 0.5],
            [8.4, 0.2, 0.36, 1],
            [11.2, 0.12, 0.24],
          ]).perc(0.004, 1.1),
          { g: 0.7 },
        )
        .add(drum(58, { sec: 0.8, slap: 0.3 }), { g: 0.6 })
        .add(
          tri(1.1, xseg(0, 588, 1, 294))
            .lp(1500)
            .env(sseg(0, 0, 0.06, 1, 1.1, 0)),
          { g: 0.5 },
        )
        .verb({ mix: 0.2, t60: 1.8 })
        .out(-8),
    1,
    1,
  ],
  goal: [() => run(new Mix(1.3), [81, 86, 90], 0, 0.07, { g: 0.5 }).verb({ mix: 0.15, t60: 1 }).out(-11), 1, 1, { key: 1 }],
  alert: [
    () =>
      new Mix(0.5)
        .add(marimba(69, { v: 0.8, long: 0.5 }), { g: 0.7 })
        .add(marimba(69, { v: 0.8, long: 0.5 }), { at: 0.15, g: 0.7 })
        .add(horns(0.3, [57], { top: 900, a: 0.01, r: 0.2 }), { g: 0.6 })
        .out(-11, { mono: true }),
    1,
    1,
    { key: 1 },
  ],

  /* ===== driving: the four verbs ===== */
  // mix gains above 1 here and on move, draft and jump: in taped races these stood no higher than the band and the engines in their own octave, and were lifted until they clear them
  driftStart: [
    v =>
      new Mix(0.34)
        .add(
          noise(0.26)
            .bp(xseg(0, 1080 + v * 70, 0.22, 610), 7)
            .env(sseg(0, 0, 0.02, 1, 0.26, 0)),
          { g: 2.3, pan: -0.2 },
        )
        .add(
          noise(0.24)
            .bp(xseg(0, 1370, 0.22, 770), 8)
            .env(sseg(0, 0, 0.03, 1, 0.24, 0)),
          { g: 1.7, pan: 0.25 },
        )
        .add(noise(0.2).bp(300, 0.8).perc(0.004, 0.05), { g: 0.7 })
        .add(drum(68, { sec: 0.2, slap: 0.1, bend: 0.3 }), { g: 0.55 })
        .out(-13),
    2,
    1.8,
  ],
  tier1: [
    () =>
      new Mix(1.1)
        .add(bell(81, { sec: 1.6, hard: 0.55 }), { g: 0.5 })
        .add(kalimba(81, { v: 0.8, long: 0.6 }), { g: 0.25 })
        .add(bell(93, { sec: 1.5, hard: 0.6 }), { at: 0.01, g: 0.72 })
        .add(sparks(0.25, 200, { a: 0.5 }), { g: 0.6 })
        .verb({ mix: 0.1, t60: 0.8 })
        .out(-10.5),
    1,
    1.45,
    { key: 1 },
  ],
  tier2: [
    () =>
      new Mix(1.2)
        .add(bell(81, { sec: 1.3, hard: 0.5 }), { g: 0.35, pan: -0.25 })
        .add(bell(86, { sec: 1.5, hard: 0.7 }), { at: 0.035, g: 0.55, pan: 0.2 })
        .add(kalimba(86, { v: 1, long: 0.5 }), { at: 0.035, g: 0.5 })
        .add(sparks(0.35, 260, { a: 0.6 }), { g: 0.6 })
        .add(flame(0.35, 1800), { g: 0.25 })
        .verb({ mix: 0.13, t60: 1 })
        .out(-10),
    1,
    1.7,
    { key: 1 },
  ],
  tier3: [
    () =>
      new Mix(1.6)
        .add(bell(81, { sec: 1.1, hard: 0.5 }), { g: 0.32, pan: -0.35 })
        .add(bell(86, { sec: 1.2, hard: 0.7 }), { at: 0.03, g: 0.42 })
        .add(bell(90, { sec: 1.4, hard: 0.85 }), { at: 0.06, g: 0.5, pan: 0.35 })
        .add(flame(0.8, 3400, 0.025), { g: 0.95 })
        .add(boom(64, 0.4), { g: 0.5 })
        .add(sparks(0.55, 380, { a: 0.6 }), { g: 0.7 })
        .verb({ mix: 0.15, t60: 1.2 })
        .out(-8),
    1,
    1.45,
    { key: 1 },
  ],
  kick1: [
    () =>
      new Mix(0.75)
        .add(whoosh(0.6, 420, 2100, 600, 0.7, 0.16), { g: 1.1 })
        .add(boom(62, 0.32), { g: 0.7 })
        .add(
          tri(0.3, xseg(0, 220, 0.26, 520))
            .lp(1600)
            .env(sseg(0, 0, 0.03, 1, 0.3, 0)),
          { g: 0.16 },
        )
        .out(-10),
    1,
    1,
  ],
  kick2: [
    () =>
      new Mix(1)
        .add(whoosh(0.8, 380, 2700, 520, 0.7, 0.14), { g: 1.2 })
        .add(flame(0.6, 2600, 0.02), { g: 0.7 })
        .add(boom(56, 0.45), { g: 0.9 })
        .add(
          tri(0.36, xseg(0, 220, 0.3, 660))
            .lp(2000)
            .env(sseg(0, 0, 0.03, 1, 0.36, 0)),
          { g: 0.16 },
        )
        .add(sparks(0.3, 160), { g: 0.5 })
        .out(-8),
    1,
    1,
  ],
  kick3: [
    () =>
      new Mix(1.5)
        .add(noise(0.1).lp(5200).perc(0.001, 0.014), { g: 0.5 })
        .add(whoosh(1.1, 340, 3200, 420, 0.7, 0.12), { g: 1.2 })
        .add(flame(1.1, 3800, 0.018), { g: 1.2 })
        .add(boom(48, 0.7), { g: 1.1 })
        .add(
          tri(0.45, xseg(0, 220, 0.36, 880))
            .lp(2600)
            .env(sseg(0, 0, 0.03, 1, 0.45, 0)),
          { g: 0.15 },
        )
        .add(sparks(0.6, 260), { g: 0.7 })
        .verb({ mix: 0.1, t60: 0.9 })
        .out(-6),
    1,
    1,
  ],
  boostOn: [
    () =>
      new Mix(1.6)
        .add(
          noise(0.13)
            .bp(xseg(0, 500, 0.12, 2400), 0.8)
            .env(sseg(0, 0, 0.11, 1, 0.13, 0)),
          { g: 0.45 },
        )
        .add(boom(47, 0.95, 1.5), { at: 0.1, g: 1 })
        .add(noise(0.06).lp(4600).perc(0.0008, 0.012), { at: 0.1, g: 0.6 })
        .add(flame(1.35, 4200, 0.02).sat(1.8), { at: 0.1, g: 1.25 })
        .add(brown(1.2).bp(120, 0.9).perc(0.01, 0.4), { at: 0.1, g: 1 })
        .add(
          grains(1.1, seg(0, 110, 1, 16), () => ({ f: range(600, 2400), d: range(0.002, 0.007), a: 0.5 * uni() * uni(), nz: 0.8, p: bi() * 0.6 })),
          { at: 0.12, g: 0.8 },
        )
        .add(
          saw(0.6, xseg(0, 73, 0.3, 147))
            .lp(xseg(0, 200, 0.2, 1100, 0.6, 300))
            .env(sseg(0, 0, 0.06, 1, 0.6, 0)),
          { at: 0.1, g: 0.25 },
        )
        .verb({ mix: 0.08, t60: 0.8 })
        .out(-6),
    1,
    1,
  ],
  boostLoop: [
    () => {
      const a = drift(8),
        b = drift(21),
        c = drift(3),
        m = new Mix(3.2);
      for (const p of [-0.6, 0.6])
        m.add(
          pink(3.2)
            .lp(t => 980 + 320 * a(t + p) + 160 * c(t), 0.8)
            .env(t => 0.8 + 0.24 * a(t + 0.3 + p) + 0.16 * b(t + p)),
          { g: 1.3, pan: p },
        ).add(
          noise(3.2)
            .bp(2300, 0.6)
            .env(t => 0.7 + 0.4 * b(t + 1 + p)),
          { g: 0.1, pan: -p },
        );
      return m
        .add(
          brown(3.2)
            .bp(88, 1.1)
            .env(t => 0.85 + 0.25 * b(t + 2)),
          { g: 1.5 },
        )
        .add(saw(3.2, 147).add(saw(3.2, 147.7)).lp(420), { g: 0.07 })
        .add(grains(3.2, 26, () => ({ f: range(300, 1500), d: range(0.003, 0.009), a: 0.3 * uni() * uni(), nz: 0.85, p: bi() * 0.7 })))
        .loop(0.6)
        .out(-11);
    },
    1,
    1,
    { loop: 1 },
  ],
  boostOff: [
    () => {
      const m = new Mix(0.95)
        .add(
          pink(0.7)
            .lp(xseg(0, 1900, 0.5, 200), 0.8)
            .env(t => Math.exp(-t / 0.16)),
          { g: 1.2 },
        )
        .add(whoosh(0.5, 900, 700, 260, 0.8, 0.2), { g: 0.5 });
      [
        [0.07, 0.8],
        [0.15, 0.55],
        [0.28, 0.35],
      ].forEach(([t, g]) => m.add(noise(0.09).lp(900, 1.2).perc(0.001, 0.014).add(boom(120, 0.08), 0, 0.6), { at: t, g: g * 0.7, pan: bi() * 0.3 }));
      return m.out(-12);
    },
    1,
    1.25,
  ],
  // Sunbird: breath in, ignition, three wing beats, and a chord that climbs out of the fire
  sunbirdOn: [
    () => {
      const m = new Mix(4.4).add(
          noise(0.34)
            .bp(xseg(0, 300, 0.32, 3000), 0.7)
            .env(sseg(0, 0, 0.3, 1, 0.34, 0)),
          { g: 0.5 },
        ),
        T = 0.3;
      m.add(boom(41, 1.8, 1.4), { at: T, g: 1.1 })
        .add(noise(0.08).lp(5000).perc(0.0008, 0.016), { at: T, g: 0.6 })
        .add(flame(2, 4200, 0.03).sat(1.5), { at: T, g: 1.1 })
        .add(sparks(1.4, 260, { a: 0.5 }), { at: T, g: 0.6 });
      [
        [T, 1],
        [T + 0.56, 0.9],
        [T + 1.08, 0.75],
        [T + 1.6, 0.5],
      ].forEach(([t, g], i) =>
        m.add(wing(0.62, 520), { at: t, g: g * 1.1, pan: -0.45 }).add(wing(0.6, 480), { at: t + 0.012, g: g * 1.1, pan: 0.45 }),
      );
      [50, 57, 62, 66, 69, 74, 78].forEach((q, i) =>
        m.add(pad(3.4 - i * 0.1, [q], { v0: 'u', v1: 'a', n: 3, open: seg(0, 0.1, 0.9, 1), env: sseg(0, 0, 0.22, 1, 1.7, 0.75, 3.3 - i * 0.1, 0) }), {
          at: T + 0.02 + i * 0.085,
          g: 0.42,
        }),
      );
      m.add(horns(1.9, [50, 62, 69, 74], { top: 2300, a: 0.16, r: 1.3 }), { at: T, g: 0.8 });
      run(m, [74, 76, 78, 81, 83, 86, 88, 90, 93, 95, 98], T + 0.05, 0.055, { g: 0.34, long: 1 });
      return m
        .add(shimmer(2.8, seg(0, 10, 0.7, 46, 2.8, 6), { a: 0.16 }), { at: T + 0.3 })
        .verb({ mix: 0.24, t60: 2.6, damp: 5200 })
        .out(-6);
    },
    1,
    1,
    { key: 1 },
  ],
  sunbirdLoop: [
    () => {
      const m = new Mix(6.25),
        W = drift(0.8),
        X = drift(0.6);
      [
        [50, -0.1],
        [57, 0.3],
        [62, -0.5],
        [69, 0.55],
        [74, -0.7],
        [76, 0.2],
        [81, 0.75],
      ].forEach(([q, p], i) => m.add(choir(6.25, q, { v0: 'o', v1: 'a', n: 2, open: t => 0.55 + 0.4 * (i & 1 ? W : X)(t) }), { g: 0.24, pan: p }));
      for (let k = 0; k < 10; k++) {
        const g = k % 2 ? 0.42 : 0.55;
        m.add(wing(0.6, 430), { at: k * 0.625, g, pan: -0.5 }).add(wing(0.6, 400), { at: k * 0.625 + 0.01, g, pan: 0.5 });
      }
      m.add(shimmer(6.2, 15, { a: 0.11, d: 0.22 }));
      const a = drift(9);
      return m
        .add(
          pink(6.25)
            .lp(700)
            .env(t => 0.7 + 0.3 * a(t)),
          { g: 0.22 },
        )
        .verb({ mix: 0.2, t60: 1.8, damp: 5000 })
        .loop(1.25)
        .out(-11);
    },
    1,
    1,
    { loop: 1, key: 1 },
  ],
  sunbirdOff: [
    () => {
      const s = 1.5,
        m = new Mix(3.2)
          .add(
            throat(
              noise(s),
              t => {
                const u = smooth(0, s, t);
                return VOWELS.a.map((f, k) => lerp(f, VOWELS.u[k], u));
              },
              { size: 1.1, q: 0.35 },
            ).env(sseg(0, 0, 0.16, 1, 0.55, 0.7, s, 0)),
            { g: 0.8 },
          )
          .add(
            pink(s)
              .lp(xseg(0, 2400, s, 260))
              .env(sseg(0, 0, 0.1, 0.8, s, 0)),
            { g: 0.5 },
          )
          .add(wing(0.8, 300), { at: 0.1, g: 0.5, pan: -0.4 })
          .add(wing(0.8, 280), { at: 0.12, g: 0.5, pan: 0.4 });
      run(m, [86, 81, 78, 74], 0.06, 0.15, { g: 0.32, v: 0.5, long: 1.2 });
      return m
        .add(pad(2, [62, 69, 74], { v0: 'a', v1: 'u', env: sseg(0, 0.8, 0.3, 1, 2, 0) }), { g: 0.5 })
        .verb({ mix: 0.22, t60: 2 })
        .out(-11);
    },
    1,
    1,
    { key: 1 },
  ],
  ready: [
    () => {
      const m = new Mix(1.9).add(drum(62, { sec: 0.3, slap: 0.12 }), { g: 0.7 }).add(drum(58, { sec: 0.34, slap: 0.1 }), { at: 0.17, g: 0.55 });
      run(m, [78, 81, 86, 90], 0.06, 0.06, { g: 0.36, inst: (q, o) => bell(q, { sec: 1.3, hard: 0.4 }) });
      return m
        .add(shimmer(1.1, seg(0, 6, 0.3, 26, 1.1, 3)), { at: 0.1, g: 0.7 })
        .verb({ mix: 0.22, t60: 1.6 })
        .out(-10);
    },
    1,
    1,
    { key: 1 },
  ],
  draft: [
    () =>
      new Mix(1.05)
        .add(
          noise(0.95)
            .bp(xseg(0, 420, 0.42, 1250, 0.95, 560), 0.75)
            .env(sseg(0, 0, 0.4, 1, 0.95, 0)),
          { g: 1.1, pan: -0.55 },
        )
        .add(
          noise(0.95)
            .bp(xseg(0, 480, 0.42, 1400, 0.95, 620), 0.75)
            .env(sseg(0, 0, 0.44, 1, 0.95, 0)),
          { g: 1.1, pan: 0.55 },
        )
        .add(
          noise(0.8)
            .bp(xseg(0, 190, 0.4, 330, 0.8, 210), 3)
            .env(sseg(0, 0, 0.4, 1, 0.8, 0)),
          { g: 0.9 },
        )
        .out(-13),
    1,
    1.4,
  ],
  sling: [
    () =>
      new Mix(0.8)
        .add(
          noise(0.75)
            .bp(xseg(0, 900, 0.12, 2300, 0.7, 480), 0.7)
            .env(sseg(0, 0, 0.1, 1, 0.75, 0)),
          { g: 1.1, pan: seg(0, -0.2, 0.6, 0.6) },
        )
        .add(boom(74, 0.28), { g: 0.4 })
        .out(-12),
    1,
    1.2,
  ],
  nearmiss: [
    v => {
      const d = v & 1 ? 1 : -1,
        s = 0.46,
        c = 0.15 + v * 0.008,
        bump = w => t => Math.exp(-Math.pow((t - c) / (t < c ? w * 0.8 : w * 1.5), 2));
      return new Mix(s)
        .add(
          noise(s)
            .bp(t => 780 + 1500 / (1 + Math.exp((t - c) * 34)), 1)
            .env(bump(0.055)),
          { g: 1.7, pan: t => d * lerp(-0.35, 0.95, smooth(c - 0.1, c + 0.12, t)) },
        )
        .add(
          saw(s, t => (118 + v * 9) * (1 + 0.32 / (1 + Math.exp((t - c) * 30))))
            .lp(760)
            .env(bump(0.07)),
          { g: 0.42, pan: t => d * lerp(-0.3, 0.9, smooth(c - 0.1, c + 0.12, t)) },
        )
        .out(-9);
    },
    4,
    1,
  ],
  jump: [
    () =>
      new Mix(0.75)
        .add(
          noise(0.7)
            .bp(xseg(0, 380, 0.5, 1500), 0.7)
            .env(sseg(0, 0, 0.24, 1, 0.7, 0)),
          { g: 0.9 },
        )
        .add(
          modal(0.16, 1, [
            [172, 0.6, 0.1],
            [298, 0.4, 0.08],
            [610, 0.2, 0.05],
          ]).add(noise(0.03).lp(1800).perc(0.001, 0.007), 0, 0.5),
          { g: 0.5 },
        )
        .out(-15),
    1,
    1.6,
  ],
  land1: [
    v =>
      new Mix(0.42)
        .add(drum(76 + v * 5, { sec: 0.2, bend: 0.45, slap: 0.3 }), { g: 0.42 })
        .add(whump(290 + v * 30, 0.032), { g: 0.75 })
        .add(noise(0.16).lp(1500).perc(0.002, 0.03), { g: 0.5 })
        .add(grains(0.22, seg(0, 90, 0.2, 10), () => ({ f: range(380, 1900), d: range(0.003, 0.01), a: 0.25 * uni(), nz: 0.5, p: bi() * 0.7 })))
        .out(-12),
    2,
    1.3,
  ],
  land2: [
    v =>
      new Mix(0.75)
        .add(drum(60 + v * 4, { sec: 0.36, bend: 0.6, slap: 0.5 }), { g: 0.5 })
        .add(whump(230 + v * 24, 0.055), { g: 0.95 })
        .add(
          noise(0.28)
            .lp(xseg(0, 2900, 0.24, 500))
            .perc(0.002, 0.055),
          { g: 0.8 },
        )
        .add(
          modal(0.3, 1, [
            [172, 0.5, 0.2],
            [296, 0.5, 0.16],
            [545, 0.35, 0.12],
            [890, 0.2, 0.08],
          ]),
          { at: 0.012, g: 0.9 },
        )
        .add(
          grains(0.42, seg(0, 170, 0.4, 8), () => ({ f: range(300, 2600), d: range(0.003, 0.014), a: 0.35 * uni() * uni(), nz: 0.5, p: bi() * 0.8 })),
        )
        .out(-9),
    2,
    1.25,
  ],
  land3: [
    v =>
      new Mix(1.2)
        .add(boom(44, 0.6, 1.6), { g: 0.5 })
        .add(drum(54 + v * 3, { sec: 0.5, bend: 0.8, slap: 0.8 }), { g: 0.5 })
        .add(whump(190 + v * 20, 0.085), { g: 1.1 })
        .add(
          noise(0.4)
            .lp(xseg(0, 4200, 0.34, 420))
            .perc(0.0015, 0.075)
            .sat(2),
          { g: 1 },
        )
        .add(metal(0.6, 0.8), { at: 0.016, g: 0.8 })
        .add(
          grains(0.8, seg(0, 260, 0.7, 8), () => ({ f: range(260, 3000), d: range(0.003, 0.018), a: 0.4 * uni() * uni(), nz: 0.5, p: bi() * 0.9 })),
        )
        .verb({ mix: 0.06, t60: 0.5, size: 0.6 })
        .out(-6),
    2,
    1.15,
  ],
  landClean: [
    () =>
      new Mix(1.3)
        .add(marimba(62, { v: 0.7, long: 1.3 }), { g: 0.8 })
        .add(marimba(69, { v: 0.6, long: 1.2 }), { at: 0.006, g: 0.7 })
        .add(bell(74, { sec: 0.9, hard: 0.2 }), { at: 0.01, g: 0.3 })
        .add(
          noise(0.5)
            .bp(xseg(0, 1500, 0.4, 380), 0.8)
            .env(sseg(0, 0, 0.03, 1, 0.5, 0)),
          { g: 0.5 },
        )
        .verb({ mix: 0.14, t60: 0.9 })
        .out(-10),
    1,
    1.1,
    { key: 1 },
  ], // everything at once and low, like a good handshake: the bells that climb belong to places and drifts
  wall1: [
    v =>
      new Mix(0.6)
        .add(
          noise(0.09)
            .lp(xseg(0, 5200, 0.08, 900))
            .perc(0.0006, 0.018)
            .sat(2.4),
          { g: 0.9 },
        )
        .add(drum(92, { sec: 0.18, slap: 0 }), { g: 0.3 })
        .add(whump(320, 0.03), { g: 0.7 })
        .add(metal(0.4, range(0.9, 1.15)), { g: 0.9 })
        .add(grains(0.18, seg(0, 260, 0.16, 20), () => ({ f: range(500, 2900), d: range(0.002, 0.007), a: 0.5 * uni(), nz: 0.7, p: bi() * 0.5 })))
        .out(-10),
    3,
    1,
  ],
  wall2: [
    v =>
      new Mix(1.5)
        .add(
          noise(0.16)
            .lp(xseg(0, 7000, 0.14, 700))
            .perc(0.0005, 0.034)
            .sat(3.4),
          { g: 1.3 },
        )
        .add(boom(58, 0.45, 1.3), { g: 0.45 })
        .add(whump(230, 0.07), { g: 1 })
        .add(metal(0.9, range(0.75, 0.95)), { g: 1.2, pan: -0.2 })
        .add(metal(0.6, range(1.2, 1.5)), { at: 0.018, g: 0.7, pan: 0.3 })
        .add(
          grains(0.34, seg(0, 520, 0.3, 30), () => ({ f: range(380, 3200), d: range(0.002, 0.01), a: 0.7 * uni() * uni(), nz: 0.75, p: bi() * 0.7 })),
        )
        .add(grains(1.1, seg(0, 2, 0.1, 46, 0.9, 3), () => ({ f: range(2300, 5600), d: range(0.012, 0.045), a: 0.13 * uni(), p: bi() * 0.9 })))
        .add(
          grains(1, seg(0, 40, 0.9, 4), () => ({ f: range(240, 1200), d: range(0.008, 0.02), a: 0.22 * uni(), nz: 0.3, p: bi() * 0.8 })),
          { at: 0.16 },
        )
        .verb({ mix: 0.08, t60: 0.6, size: 0.7 })
        .out(-6),
    3,
    1.35,
  ],
  bump: [
    v =>
      new Mix(0.5)
        .add(
          modal(
            0.4,
            1,
            [
              [136, 0.5, 0.2, 0],
              [241, 0.7, 0.18, 1],
              [388, 0.6, 0.14, 2],
              [702, 0.4, 0.1],
              [1090, 0.22, 0.07, 1],
            ].map(([f, ...r]) => [f * range(0.9, 1.12), ...r]),
          ),
          { g: 0.8 },
        )
        .add(whump(270, 0.03), { g: 0.5 })
        .add(drum(80, { sec: 0.16, slap: 0.3 }), { g: 0.28 })
        .add(noise(0.06).lp(2400).perc(0.0008, 0.011), { g: 0.6 })
        .add(grains(0.16, seg(0, 130, 0.15, 10), () => ({ f: range(500, 2200), d: range(0.002, 0.007), a: 0.3 * uni(), nz: 0.6, p: bi() * 0.6 })))
        .out(-9),
    3,
    1.3,
  ],
  splash: [
    v =>
      new Mix(1.5)
        .add(
          noise(0.9)
            .lp(xseg(0, 700, 0.05, 5200, 0.3, 2200, 0.9, 600), 0.7)
            .env(t => Math.min(1, t / 0.018) * Math.exp(-t / 0.2)),
          { g: 1.1, pan: -0.35 },
        )
        .add(
          noise(0.9)
            .lp(xseg(0, 600, 0.07, 4700, 0.3, 2000, 0.9, 500), 0.7)
            .env(t => Math.min(1, t / 0.026) * Math.exp(-t / 0.22)),
          { g: 1.1, pan: 0.35 },
        )
        .add(drum(64, { sec: 0.3, slap: 0.1 }), { g: 0.7 })
        .add(
          grains(1.2, seg(0, 20, 0.12, 110, 1.1, 8), () => ({
            f: range(420, 1700),
            d: range(0.01, 0.03),
            a: 0.22 * uni(),
            ch: range(0.2, 0.9),
            p: bi() * 0.8,
          })),
          { at: 0.06 },
        )
        .out(-9),
    2,
    1,
  ],
  trick: [
    () => {
      const m = new Mix(1.2);
      [0, 0.19, 0.36].forEach((t, i) => m.add(whoosh(0.26, 600, 1700 + i * 350, 800, 1.1, 0.45), { at: t, g: 0.75, pan: i & 1 ? 0.5 : -0.5 }));
      return m
        .add(
          tri(0.6, t => xseg(0, 440, 0.5, 880)(t) * (1 + 0.012 * Math.sin(TAU * 11 * t)))
            .lp(2200)
            .env(sseg(0, 0, 0.1, 1, 0.6, 0)),
          { g: 0.2 },
        )
        .add(bell(86, { sec: 0.9, hard: 0.5 }), { at: 0.5, g: 0.4 })
        .add(kalimba(90, { long: 0.5 }), { at: 0.5, g: 0.4 })
        .verb({ mix: 0.14, t60: 0.9 })
        .out(-11);
    },
    1,
    1,
    { key: 1 },
  ],
  fall: [
    () =>
      new Mix(1.4)
        .add(
          tri(1.15, t => xseg(0, 620, 1.1, 120)(t) * (1 + 0.02 * Math.sin(TAU * 6 * t)))
            .lp(1600)
            .env(sseg(0, 0, 0.08, 1, 0.8, 0.6, 1.15, 0)),
          { g: 0.3 },
        )
        .add(
          noise(1.2)
            .bp(xseg(0, 500, 1.1, 1900), 0.7)
            .env(sseg(0, 0, 0.9, 1, 1.2, 0)),
          { g: 0.9 },
        )
        .verb({ mix: 0.16, t60: 1 })
        .out(-11),
    1,
    1,
  ],
  reset: [
    () =>
      run(
        new Mix(1.2).add(whoosh(0.6, 300, 1900, 1200, 0.8, 0.7), { g: 0.6 }).add(drum(84, { sec: 0.25, slap: 0.2 }), { at: 0.4, g: 0.6 }),
        [69, 74, 81],
        0.3,
        0.05,
        { g: 0.4 },
      )
        .verb({ mix: 0.15, t60: 0.9 })
        .out(-11),
    1,
    1,
    { key: 1 },
  ],

  /* ===== pickups ===== */
  coin: [
    () =>
      new Mix(0.62)
        .add(bell(86, { sec: 0.34, hard: 0.8 }), { g: 0.42 })
        .add(bell(93, { sec: 0.55, hard: 0.7 }), { at: 0.055, g: 0.5 })
        .add(kalimba(93, { v: 1, long: 0.35 }), { at: 0.055, g: 0.3 })
        .add(
          modal(0.05, 1, [
            [4150, 0.4, 0.03],
            [5900, 0.25, 0.02],
          ]),
          { g: 0.3 },
        )
        .out(-12, { mono: true }),
    1,
    1,
    { key: 1 },
  ],
  nitro: [
    () => {
      const m = new Mix(1.7)
        .add(
          modal(0.22, 1, [
            [1980, 0.5, 0.12],
            [3170, 0.4, 0.1, 1],
            [4420, 0.25, 0.07],
          ]),
          { g: 0.4 },
        )
        .add(noise(0.05).hp(2200).perc(0.0006, 0.009), { g: 0.5 })
        .add(
          noise(0.6)
            .bp(xseg(0, 5200, 0.5, 1900), 0.9)
            .perc(0.008, 0.13),
          { at: 0.025, g: 0.55, pan: 0.15 },
        );
      [
        [0.1, 175, 430],
        [0.21, 205, 560],
        [0.31, 240, 700],
      ].forEach(([t, a, b], i) => m.add(sine(0.13, xseg(0, a, 0.11, b)).env(sseg(0, 0, 0.03, 1, 0.13, 0)), { at: t, g: 0.42 }));
      m.add(horns(1.1, [62, 69, 74, 78], { top: 2600, a: 0.3, r: 0.55 }), { at: 0.12, g: 0.75 })
        .add(flame(1, 2600, 0.12), { at: 0.16, g: 0.6 })
        .add(boom(54, 0.6), { at: 0.34, g: 0.6 });
      return run(m, [74, 78, 81, 86], 0.34, 0.05, { g: 0.34 }).verb({ mix: 0.13, t60: 1.1 }).out(-8);
    },
    1,
    1,
    { key: 1 },
  ],
  egg: [
    () => {
      const m = new Mix(2.8).add(drum(60, { sec: 0.32, slap: 0.1 }), { g: 0.8 }).add(drum(55, { sec: 0.36, slap: 0.08 }), { at: 0.19, g: 0.65 });
      MOTIF.forEach((q, i) =>
        m
          .add(bell(q + 12, { sec: 1.6, hard: 0.4 }), { at: 0.05 + BEAT[i] * 0.105, g: 0.3, pan: (i - 2) * 0.25 })
          .add(kalimba(q + 12, { long: 1.1 }), { at: 0.05 + BEAT[i] * 0.105, g: 0.4, pan: (i - 2) * -0.2 })
          .add(kalimba(q, { long: 1 }), { at: 0.05 + BEAT[i] * 0.105, g: 0.3 }),
      );
      return m
        .add(pad(2.3, [62, 69, 74, 78], { v0: 'u', v1: 'a', env: sseg(0, 0, 0.5, 1, 1.2, 0.8, 2.3, 0) }), { at: 0.1, g: 0.6 })
        .add(shimmer(1.8, seg(0, 8, 0.5, 34, 1.8, 4)), { at: 0.2 })
        .verb({ mix: 0.24, t60: 2 })
        .out(-8);
    },
    1,
    1,
    { key: 1 },
  ],

  /* ===== champions and the wild ===== */
  geyserWarn: [
    () =>
      new Mix(1.9)
        .add(
          grains(1.8, seg(0, 9, 1.7, 64), t => ({
            f: range(170, 420) * (1 + t * 0.35),
            d: range(0.018, 0.05),
            a: 0.3 + 0.5 * uni(),
            ch: range(0.4, 1.1),
            p: bi() * 0.5,
          })),
        )
        .add(
          brown(1.85)
            .lp(170)
            .env(sseg(0, 0, 1.6, 1, 1.85, 0)),
          { g: 1.1 },
        )
        .add(
          noise(1.85)
            .bp(xseg(0, 1200, 1.8, 2600), 0.7)
            .env(t => 0.35 * Math.pow(sat(t / 1.7), 2.4) * (1 - smooth(1.75, 1.85, t))),
          { g: 0.8 },
        )
        .out(-12),
    1,
    1,
    { world: 'ziwa' },
  ],
  geyser: [
    () =>
      new Mix(4)
        .add(boom(50, 0.8, 1), { g: 0.9 })
        .add(
          noise(3.6)
            .lp(xseg(0, 260, 0.09, 5200, 1.4, 3000, 3.6, 500), 0.7)
            .env(sseg(0, 0, 0.07, 1, 1.3, 0.75, 2.4, 0.25, 3.6, 0)),
          { g: 1.1, pan: -0.4 },
        )
        .add(
          noise(3.6)
            .lp(xseg(0, 260, 0.1, 4800, 1.4, 2700, 3.6, 500), 0.7)
            .env(sseg(0, 0, 0.08, 1, 1.3, 0.75, 2.4, 0.25, 3.6, 0)),
          { g: 1.1, pan: 0.4 },
        )
        .add(
          brown(3)
            .lp(150)
            .env(sseg(0, 0, 0.1, 1, 1.4, 0.7, 3, 0)),
          { g: 1.4 },
        )
        .add(
          grains(3.4, seg(0, 0, 0.7, 30, 1.7, 230, 3.3, 14), () => ({
            f: range(1200, 4600),
            d: range(0.003, 0.01),
            a: 0.26 * uni(),
            nz: 0.55,
            p: bi() * 0.95,
          })),
        )
        .add(
          grains(3, seg(0, 4, 1.2, 40, 3, 6), () => ({ f: range(380, 1200), d: range(0.012, 0.03), a: 0.2 * uni(), ch: 0.6, p: bi() * 0.8 })),
          { at: 0.7 },
        )
        .verb({ mix: 0.08, t60: 1 })
        .out(-6),
    1,
    1,
    { world: 'ziwa' },
  ],
  bassWarn: [
    () => {
      const s = 1.15;
      return new Mix(s + 0.05)
        .add(
          saw(s, xseg(0, 55, s, 73))
            .lp(t => 160 + 1500 * Math.pow(t / s, 2) * (0.55 + 0.45 * Math.sin(TAU * lerp(3, 15, t / s) * t)), 2.2)
            .env(sseg(0, 0, 0.9, 1, s, 0)),
          { g: 0.8 },
        )
        .add(
          noise(s)
            .bp(xseg(0, 300, s, 2600), 1)
            .env(t => Math.pow(t / s, 2) * (1 - smooth(s - 0.05, s, t))),
          { g: 0.4 },
        )
        .out(-11);
    },
    1,
    1,
    { world: 'jiji' },
  ],
  bassRing: [
    () => {
      const m = new Mix(2.6);
      m.add(noise(0.03).lp(4200).perc(0.0005, 0.005), { g: 0.5 });
      [
        [0, 1],
        [0.21, 0.5],
        [0.42, 0.26],
      ].forEach(([t, g], i) =>
        m
          .add(
            sine(1.5, xseg(0, 118, 0.06, 55, 0.7, 44, 1.5, 36))
              .env(t2 => Math.min(1, t2 / 0.003) * Math.exp(-t2 / 0.38))
              .sat(2.6),
            { at: t, g: g * 0.7 },
          )
          .add(
            saw(0.7, xseg(0, 118, 0.06, 55, 0.7, 46))
              .lp(xseg(0, 3000, 0.1, 1100, 0.6, 180), 1.4)
              .env(t2 => Math.exp(-t2 / 0.16) * (0.6 + 0.4 * Math.sin(TAU * 21 * t2)))
              .sat(2),
            { at: t, g: g * 0.75 },
          )
          .add(
            noise(0.6)
              .bp(xseg(0, 240, 0.16, 2000, 0.6, 420), 1.1)
              .env(t2 => sseg(0, 0, 0.1, 1, 0.6, 0)(t2) * (0.55 + 0.45 * Math.sin(TAU * 43 * t2))),
            { at: t, g: g * 0.7, pan: [0, -0.6, 0.6][i] },
          ),
      );
      return m
        .add(
          saw(0.5, 55)
            .add(saw(0.5, 82.6))
            .lp(xseg(0, 2400, 0.4, 160), 1.6)
            .perc(0.002, 0.12),
          { g: 0.5 },
        )
        .verb({ mix: 0.1, t60: 1.1, low: 260 })
        .out(-5);
    },
    1,
    1,
    { world: 'jiji' },
  ],
  boltWarn: [
    () => {
      const s = 1.05;
      return new Mix(s + 0.05)
        .add(
          grains(s, xseg(0, 26, s, 420), t => ({
            f: range(1500, 5200),
            d: range(0.0008, 0.003),
            a: (0.25 + 0.6 * t) * uni(),
            nz: 0.55,
            p: bi() * 0.7,
          })),
        )
        .add(
          saw(s, 100)
            .hp(700)
            .bp(xseg(0, 900, s, 2100), 1.4)
            .env(t => Math.pow(t / s, 1.6) * (0.6 + 0.4 * Math.sin(TAU * 50 * t)) * (1 - smooth(s - 0.02, s, t))),
          { g: 1.3 },
        )
        .add(
          noise(s)
            .bp(xseg(0, 400, s, 1700), 2)
            .env(sseg(0, 0, s - 0.05, 1, s, 0)),
          { g: 0.5 },
        )
        .out(-13);
    },
    1,
    1,
    { world: 'moto' },
  ],
  bolt: [
    v => {
      const m = new Mix(5.4);
      let t = 0;
      for (let i = 0; i < 5 + v; i++) {
        const g = i ? range(0.35, 0.8) : 1;
        m.add(
          noise(0.09)
            .lp(xseg(0, 11000, 0.02, 5200, 0.08, 900))
            .perc(0.0003, i ? 0.011 : 0.017)
            .sat(4),
          { at: t, g, pan: bi() * 0.5 },
        );
        t += range(0.022, 0.085);
      }
      m.add(
        noise(0.7)
          .bp(xseg(0, 2600, 0.6, 420), 0.7)
          .env(x => {
            const y = Math.exp(-x / 0.15);
            return y * (0.35 + 0.65 * uni());
          })
          .sat(2),
        { at: 0.03, g: 0.9 },
      ).add(boom(38, 1.6, 1.4), { at: 0.05, g: 1.1 });
      const a = drift(2.6),
        b = drift(9);
      for (const p of [-0.6, 0.6])
        m.add(
          brown(5.2)
            .lp(xseg(0, 700, 0.5, 260, 5.2, 80), 0.8)
            .env(x => Math.min(1, x / 0.05) * Math.exp(-x / 1.5) * (0.62 + 0.5 * a(x + p) + 0.2 * b(x + p)))
            .sat(1.7),
          { at: 0.08, g: 1, pan: p },
        ).add(
          pink(3.4)
            .bp(xseg(0, 900, 0.6, 430, 3.4, 210), 0.7)
            .env(x => Math.min(1, x / 0.03) * Math.exp(-x / 0.75) * (0.5 + 0.55 * a(x * 1.7 + p) + 0.3 * b(x + p)))
            .sat(1.6),
          { at: 0.07, g: 1.9, pan: -p },
        );
      return m.verb({ mix: 0.16, t60: 2.6, damp: 2100, low: 60 }).out(-5);
    },
    2,
    1,
    { world: 'moto' },
  ],
  thunder: [
    v => {
      const m = new Mix(7.5),
        h = [
          [0.2, 0.5],
          [1.1, 1],
          [1.9, 0.7],
          [3.1, 0.55],
          [4.6, 0.3],
        ].map(([t, g]) => [t + bi() * 0.25, g * range(0.7, 1.1)]),
        a = drift(7);
      for (const p of [-0.5, 0.5])
        m.add(
          brown(7.4)
            .lp(xseg(0, 260, 7.4, 85), 0.8)
            .env(t => {
              let e = 0;
              for (const [c, g] of h) e += g * Math.exp(-Math.pow((t - c) / (t < c ? 0.22 : 0.85), 2));
              return e * (0.8 + 0.3 * a(t + p));
            })
            .sat(1.5),
          { g: 1, pan: p },
        ).add(
          pink(7.4)
            .bp(xseg(0, 330, 7.4, 150), 0.8)
            .env(t => {
              let e = 0;
              for (const [c, g] of h) e += g * Math.exp(-Math.pow((t - c) / (t < c ? 0.2 : 0.6), 2));
              return e * (0.6 + 0.6 * a(t * 1.4 + p));
            }),
          { g: 1.1, pan: -p },
        );
      return m.verb({ mix: 0.2, t60: 3, damp: 1200, low: 50 }).out(-10);
    },
    2,
    1,
    { world: 'moto' },
  ],
  barrel: [
    () => {
      const m = new Mix(1.9);
      [
        [0, 1],
        [0.34, 0.7],
        [0.6, 0.5],
        [0.8, 0.34],
        [0.95, 0.22],
      ].forEach(([t, g]) =>
        m.add(
          modal(
            0.5,
            1,
            [
              [88, 1, 0.32],
              [163, 0.7, 0.26, 1],
              [251, 0.5, 0.2],
              [392, 0.35, 0.13, 2],
              [640, 0.2, 0.08],
            ].map(([f, ...r]) => [f * (1 + bi() * 0.03), ...r]),
          ).add(noise(0.03).lp(1500).perc(0.001, 0.006), 0, 0.6),
          { at: t, g: g * 0.7, pan: t * 0.5 - 0.2 },
        ),
      );
      const a = drift(5);
      return m
        .add(
          noise(1.6)
            .bp(t => 620 + 260 * a(t), 1.2)
            .env(t => (0.5 + 0.5 * a(t + 1)) * (1 - t / 1.6)),
          { at: 0.05, g: 0.8 },
        )
        .add(grains(1.5, 26, () => ({ f: range(300, 900), d: range(0.015, 0.04), a: 0.22 * uni(), ch: 0.7, p: bi() * 0.5 })))
        .out(-9);
    },
    1,
    1,
    { world: 'nyika' },
  ],
  dust: [
    () => {
      const a = drift(6);
      return new Mix(3)
        .add(
          pink(2.9)
            .bp(xseg(0, 180, 1, 700, 2.9, 260), 0.6)
            .env(t => sseg(0, 0, 0.7, 1, 1.4, 0.8, 2.9, 0)(t) * (0.8 + 0.3 * a(t))),
          { g: 2, pan: -0.4 },
        )
        .add(
          pink(2.9)
            .bp(xseg(0, 200, 1, 780, 2.9, 280), 0.6)
            .env(t => sseg(0, 0, 0.8, 1, 1.5, 0.8, 2.9, 0)(t) * (0.8 + 0.3 * a(t + 2))),
          { g: 2, pan: 0.4 },
        )
        .add(
          noise(2.8)
            .bp(2600, 0.6)
            .env(sseg(0, 0, 0.9, 1, 2.8, 0)),
          { g: 0.22 },
        )
        .out(-10);
    },
    1,
    1,
    { world: 'nyika' },
  ],
  storm: [
    () => {
      const m = new Mix(7),
        a = drift(0.9),
        b = drift(5),
        c = drift(0.6);
      for (const p of [-0.7, 0.7])
        m.add(
          pink(7)
            .bp(t => 360 + 190 * a(t + p), 0.55)
            .env(t => 0.72 + 0.34 * a(t + 2 + p) + 0.14 * b(t + p)),
          { g: 2, pan: p },
        ).add(
          noise(7)
            .bp(t => 2300 + 700 * c(t + p), 0.7)
            .env(t => 0.5 + 0.45 * a(t + 3 - p)),
          { g: 0.16, pan: -p },
        );
      return m
        .add(
          brown(7)
            .lp(110)
            .env(t => 0.8 + 0.3 * b(t)),
          { g: 1.6 },
        )
        .loop(1.6)
        .out(-9);
    },
    1,
    1,
    { world: 'nyika', loop: 1 },
  ],
  // the rope that was always behind the seat: thrown, hooked, taut after a second, then three and a half seconds of a car coming back out of the snow
  rope: [
    () => {
      const m = new Mix(7),
        pull = t => {
          const u = sat((t - 1.1) / 3.6);
          return Math.sin(Math.PI * u) ** 0.7;
        },
        a = drift(3.2),
        b = drift(11);
      m.add(whoosh(0.5, 500, 1800, 700, 0.8, 0.4), { g: 0.4, pan: seg(0, -0.5, 0.5, 0.3) }).add(
        grains(0.6, seg(0, 70, 0.3, 190, 0.6, 10), () => ({ f: range(480, 1900), d: range(0.002, 0.006), a: 0.5 * uni(), nz: 0.7, p: bi() * 0.6 })),
        { g: 0.9 },
      );
      for (const [t, g] of [
        [0.54, 1],
        [0.68, 0.55],
      ])
        m.add(
          modal(0.5, 1, [
            [1180, 0.6, 0.12],
            [1830, 0.5, 0.1, 1],
            [2970, 0.35, 0.08],
            [4350, 0.2, 0.05],
          ]).add(noise(0.02).hp(1500).perc(0.0004, 0.003)),
          { at: t, g: 0.3 * g, pan: 0.3 },
        );
      m.add(groan(0.42, 30, 66, 0.9), { at: 0.74, g: 0.5, pan: 0.15 })
        .add(
          modal(1.5, 1, [
            [73.4, 1, 0.5],
            [146.8, 0.6, 0.4, 1],
            [220.4, 0.4, 0.28],
            [294.5, 0.3, 0.2, 2],
            [441, 0.16, 0.12],
          ]).add(noise(0.05).lp(1400).perc(0.001, 0.012)),
          { at: 1.1, g: 0.8 },
        )
        .add(whump(120, 0.06), { at: 1.1, g: 0.5 });
      for (const [t, d, f0, f1, k, p] of [
        [1.3, 0.55, 38, 58, 1, -0.2],
        [1.95, 0.7, 42, 74, 1.08, 0.25],
        [2.7, 0.8, 46, 88, 1.16, -0.15],
        [3.5, 0.62, 52, 80, 1.22, 0.2],
        [4.15, 0.5, 58, 40, 1.1, 0],
      ])
        m.add(groan(d, f0, f1, k), { at: t, g: 1.9, pan: p }).add(groan(d * 0.8, f0 * 1.5, f1 * 1.5, k * 1.9), { at: t + 0.04, g: 0.55, pan: -p });
      for (const p of [-0.5, 0.5])
        m.add(
          pink(5)
            .bp(t => 420 + 260 * a(t + p), 0.7)
            .env(t => pull(t) * (0.3 + 0.7 * sat(0.4 + b(t + p)))),
          { g: 0.5, pan: p },
        );
      m.add(
        grains(
          5,
          t => 230 * pull(t) * (0.5 + 0.5 * sat(0.5 + a(t))),
          () => ({ f: range(280, 1700), d: range(0.003, 0.011), a: 0.5 * uni(), nz: 0.8, p: bi() * 0.8 }),
        ),
      ).add(
        brown(5)
          .lp(120)
          .env(t => pull(t) * (0.6 + 0.4 * b(t + 2))),
        { g: 0.22 },
      );
      m.add(drum(50, { sec: 0.6, slap: 0.25 }), { at: 4.72, g: 0.9 })
        .add(whump(105, 0.09), { at: 4.72, g: 0.6 })
        .add(drum(58, { sec: 0.4, slap: 0.1 }), { at: 5.02, g: 0.4 })
        .add(groan(0.3, 90, 58, 1.7), { at: 4.86, g: 0.22, pan: -0.2 })
        .add(
          grains(1.3, seg(0, 150, 1.2, 4), () => ({ f: range(500, 2300), d: range(0.002, 0.007), a: 0.3 * uni(), nz: 0.8, p: bi() * 0.9 })),
          { at: 4.74 },
        );
      return run(m, [69, 74], 5.25, 0.34, { g: 0.34, v: 0.55, long: 1.3, spread: 0.2 }).verb({ mix: 0.13, t60: 1.5, damp: 2600 }).out(-9);
    },
    1,
    1,
    { key: 1, world: 'kilele' },
  ],
  // a fire somebody lit beside the road: it leans toward you as you go by
  under: [
    v => {
      const T = 0.62,
        m = new Mix(T + 0.5),
        s = v ? 1 : -1;
      return m
        .add(
          noise(T)
            .bp(xseg(0, 480, 0.2, 1500, T, 380), 0.8)
            .env(t => Math.exp(-Math.pow((t - 0.2) / 0.075, 2)) + 0.3 * Math.exp(-Math.pow((t - 0.34) / 0.09, 2))),
          { g: 1, pan: seg(0, -0.5 * s, T, 0.5 * s) },
        )
        .add(
          pink(T)
            .lp(260)
            .env(t => Math.exp(-Math.pow((t - 0.2) / 0.06, 2))),
          { g: 1.2 },
        )
        .verb({ mix: 0.1, t60: 0.5, size: 0.6 })
        .out(-10);
    },
    2,
    0.9,
  ], // the air under an arch, a gate, a branch
  joint: [
    v => {
      const m = new Mix(0.4),
        f = [92, 101, 86][v];
      for (const [t, g] of [
        [0, 1],
        [0.046, 0.74],
      ])
        m.add(boom(f, 0.16, 0.5), { at: t, g: 0.42 * g })
          .add(whump(260 + 24 * v, 0.016), { at: t, g: g })
          .add(noise(0.02).bp(1300, 0.9).perc(0.0008, 0.005), { at: t, g: 0.6 * g });
      return m.out(-13, { mono: true });
    },
    3,
    0.8,
  ], // the seams of a bridge
  fire: [
    () => {
      const m = new Mix(2.4)
        .add(flame(1.8, 3100, 0.1), { g: 1.1, pan: seg(0, 0.7, 1.1, -0.7) })
        .add(
          brown(1.5)
            .lp(190)
            .env(sseg(0, 0, 0.14, 1, 1.5, 0)),
          { g: 0.24 },
        )
        .add(
          grains(2, seg(0, 40, 0.35, 80, 2, 5), () => ({
            f: range(1200, 5200),
            d: range(0.001, 0.005),
            a: 1.4 * uni() * uni(),
            nz: 0.5,
            p: bi() * 0.8,
          })),
        )
        .add(pad(2, [62, 66, 69, 74], { v0: 'u', v1: 'a', env: sseg(0, 0, 0.3, 1, 1, 0.8, 2, 0) }), { g: 0.55 });
      return run(m, [74, 78, 81], 0.1, 0.1, { g: 0.32, v: 0.6, long: 1 }).verb({ mix: 0.16, t60: 1.3 }).out(-10);
    },
    1,
    1,
    { key: 1, world: 'kilele' },
  ],
  drain: [
    () => {
      const m = new Mix(1.8);
      for (let i = 0; i < 6; i++)
        m.add(
          sine(1.5, xseg(0, 220 * Math.pow(1.335, i), 1.5, 82 * Math.pow(1.335, i))).env(
            t => sseg(0, 0, 0.5, 1, 1.5, 0)(t) * (0.7 + 0.3 * Math.sin(TAU * (5 + i * 0.7) * t)),
          ),
          { g: 0.16, pan: i % 2 ? 0.6 : -0.6 },
        );
      return m
        .add(
          noise(1.5)
            .bp(xseg(0, 2600, 1.4, 320), 2.2)
            .env(sseg(0, 0, 0.6, 1, 1.5, 0)),
          { g: 0.9 },
        )
        .verb({ mix: 0.2, t60: 1.6, damp: 2400 })
        .out(-12);
    },
    1,
    1,
  ],
  cold: [
    () => {
      const m = new Mix(1.6);
      [90, 88, 83, 81].forEach((q, i) => m.add(bell(q, { sec: 1, hard: 0.9, odd: 2 }), { at: i * 0.11, g: 0.3, pan: bi() * 0.5 }));
      return m
        .add(grains(0.9, 60, () => ({ f: range(2600, 5200), d: range(0.006, 0.03), a: 0.12 * uni(), p: bi() * 0.8 })))
        .add(
          noise(1.1)
            .bp(1900, 1.2)
            .env(t => sseg(0, 0, 0.3, 1, 1.1, 0)(t) * (0.5 + 0.5 * Math.sin(TAU * 13 * t))),
          { g: 0.3 },
        )
        .verb({ mix: 0.2, t60: 1.5 })
        .out(-13);
    },
    1,
    1,
    { key: 1 },
  ],

  // the noon train: horn, engine, bogies over the joints, all pulled past you
  train: [
    () => {
      const T = 9.6,
        C = 4.7,
        near = t => 1 / (1 + Math.pow((t - C) / 1.55, 2)),
        m = new Mix(T),
        pan = t => clamp((t - C) / 2.6, -0.92, 0.92),
        clock = t => {
          const x = (t - C) * 1.2;
          return t - (0.052 * 2.2 * (Math.sqrt(1 + x * x) - 1)) / 1.2;
        };
      const horn = (sec, notes) => {
          const s = new Sig(sec);
          notes.forEach((q, i) =>
            s.add(saw(sec, t => mtof(q) * (1 + (i - 1) * 0.003 - 0.05 * Math.exp(-t * 18))).add(pulse(sec, mtof(q) * 1.002, 0.3), 0, 0.5), 0, 0.3),
          );
          return s
            .lp(2300)
            .ring(
              [
                [620, 2, 0.8],
                [1300, 2.4, 0.6],
              ],
              0.7,
            )
            .env(sseg(0, 0, 0.09, 1, sec - 0.22, 1, sec, 0))
            .sat(1.4);
        },
        dry = new Sig(T + 0.5);
      dry
        .add(horn(1.15, [57, 61, 64, 69]), 0.55, 0.55)
        .add(horn(0.42, [57, 61, 64, 69]), 2, 0.6)
        .add(horn(1.3, [57, 61, 64, 69]), 2.65, 0.75);
      const body = new Sig(T + 0.5),
        eng = brown(T + 0.5)
          .lp(230)
          .env(t => near(t) * (0.75 + 0.25 * Math.sin(TAU * 13.5 * t)));
      body
        .add(eng, 0, 1.5)
        .add(
          pink(T + 0.5)
            .bp(640, 0.5)
            .env(t => Math.pow(near(t), 1.4) * (0.75 + 0.25 * Math.sin(TAU * 13.5 * t))),
          0,
          2,
        )
        .add(
          noise(T + 0.5)
            .bp(2900, 1.4)
            .env(t => Math.pow(near(t), 2) * (0.6 + 0.4 * Math.sin(TAU * 3.7 * t))),
          0,
          0.22,
        );
      for (let t = 0.2; t < T; t += 0.54)
        for (const d of [0, 0.075])
          body.add(
            modal(
              0.2,
              1,
              [
                [148, 0.7, 0.14],
                [317, 0.8, 0.11],
                [742, 0.6, 0.08],
                [1630, 0.32, 0.05],
              ].map(([f, ...r]) => [f * (1 + bi() * 0.02), ...r]),
            ).add(noise(0.03).lp(2600).perc(0.0008, 0.006), 0, 0.9),
            t + d + bi() * 0.004,
            1.5 * near(t),
          );
      return m
        .add(dry.warp(T, clock), { pan, g: 0.8 })
        .add(body.warp(T, clock), { pan, g: 1 })
        .verb({ mix: 0.1, t60: 1.8, damp: 2200 })
        .env(sseg(0, 0, 0.3, 1, T - 1.6, 1, T, 0))
        .out(-7);
    },
    1,
    1,
    { world: 'nyika' },
  ],
  // thousands of flamingos leaving at once: feet on water, then wings, then everyone talking
  flamingos: [
    () => {
      const T = 6.4,
        m = new Mix(T),
        dens = seg(0, 14, 0.5, 90, 1.6, 210, 3.4, 150, T, 8);
      m.add(grains(T, dens, t => ({ f: range(420, 1250), d: range(0.012, 0.03), a: 0.55 * uni(), nz: 0.92, p: bi() * 0.95 }))).add(
        grains(2.6, seg(0, 40, 0.9, 90, 2.6, 4), () => ({
          f: range(700, 2400),
          d: range(0.006, 0.016),
          a: 0.22 * uni(),
          nz: 0.5,
          ch: 0.3,
          p: bi() * 0.9,
        })),
      );
      for (let i = 0; i < 74; i++) {
        const t = 0.15 + Math.pow(uni(), 0.8) * (T - 1.2),
          s = range(0.09, 0.2),
          f = range(270, 430),
          up = range(0.92, 1.18);
        m.add(
          throat(
            glottis(s, t2 => f * lerp(1, up, t2 / s) * (1 + 0.05 * Math.sin(TAU * 37 * t2)), { press: 0.75, breath: 0.12 }),
            () => [720, 1330, 2500, 3300],
            { size: range(0.9, 1.15) },
          ).env(sseg(0, 0, 0.02, 1, s * 0.6, 0.8, s, 0)),
          { at: t, g: (0.16 + 0.95 * Math.pow(uni(), 2.2)) * (1 - (0.55 * t) / T), pan: bi() * 0.9 },
        );
      }
      const a = drift(4);
      for (const p of [-0.6, 0.6])
        m.add(
          pink(T)
            .bp(t => 480 + 240 * a(t + p), 0.6)
            .env(sseg(0, 0, 1.3, 1, 3.6, 0.8, T, 0)),
          { g: 0.5, pan: p },
        );
      return m
        .verb({ mix: 0.1, t60: 1.4, damp: 3000 })
        .env(sseg(0, 0.4, 0.3, 1, T - 1.8, 1, T, 0))
        .out(-8);
    },
    1,
    1,
    { world: 'ziwa' },
  ],
  // lips, a metre and a half of trunk, and a chest the size of a car
  elephant: [
    v => {
      const T = 2.1 + v * 0.3,
        f = v ? xseg(0, 210, 0.18, 470, 0.7, 560, 1.2, 520, 1.7, 610, T, 260) : xseg(0, 240, 0.14, 520, 0.55, 600, 1.2, 540, T, 230),
        r = drift(38, 4),
        w = drift(5, 4);
      const s = saw(T, t => f(t) * (1 + 0.02 * r(t) + 0.014 * w(t)))
        .add(
          glottis(T, t => f(t) * 0.5, { press: 0.9, breath: 0.25 }),
          0,
          1.4,
        )
        .env(t => 1 + 0.4 * r(t + 1));
      s.ring(
        [
          [t => 640 + 0.35 * f(t), 2.2, 1.4],
          [t => 1250 + 0.5 * f(t), 2.6, 1.3],
          [2500, 2.4, 0.7],
        ],
        0.22,
      )
        .sat(2.6, 0.15)
        .lp(3900)
        .env(sseg(0, 0, 0.07, 1, 0.5, 0.85, T - 0.5, 0.8, T, 0));
      return new Mix(4.2)
        .add(s, { g: 0.8 })
        .add(
          noise(T)
            .bp(t => 900 + f(t), 1.3)
            .env(sseg(0, 0, 0.1, 1, T, 0)),
          { g: 0.35 },
        )
        .add(
          brown(1.4)
            .bp(74, 2)
            .env(t => sseg(0, 0, 0.2, 1, 1.4, 0)(t) * (0.6 + 0.4 * Math.sin(TAU * 17 * t))),
          { at: 0.1, g: 1.4 },
        )
        .verb({ mix: 0.22, t60: 2, damp: 2500, pre: 0.07 })
        .out(-9);
    },
    2,
    1,
    { world: 'nyika' },
  ],

  /* ===== people ===== */
  crowd: [
    () => {
      const T = 7,
        m = new Mix(T);
      for (let i = 0; i < 26; i++) {
        let t = uni() * 0.6;
        while (t < T - 0.3) {
          const s = Math.min(T - t, range(0.25, 1.1)),
            f = range(130, 330),
            up = range(0.85, 1.25),
            A = VOWELS[pick(['a', 'e', 'o', 'A', 'O'])],
            B = VOWELS[pick(['a', 'e', 'i', 'o'])];
          m.add(
            throat(
              glottis(s, x => f * lerp(1, up, x / s), { press: range(0.4, 0.8), breath: 0.1 }),
              x => A.map((q, k) => lerp(q, B[k], x / s)),
              { size: f > 200 ? 1.15 : 1 },
            ).env(sseg(0, 0, 0.05, 1, s * 0.7, 0.7, s, 0)),
            { at: t, g: 0.05 + 0.3 * Math.pow(uni(), 2), pan: bi() * 0.95 },
          );
          t += s + uni() * 1.2;
        }
      }
      m.add(grains(T, 30, () => ({ f: range(900, 2000), d: range(0.004, 0.008), a: 0.24 * uni(), nz: 0.95, p: bi() * 0.95 })));
      const a = drift(1.2);
      for (const p of [-0.6, 0.6])
        m.add(
          pink(T)
            .bp(560, 0.7)
            .env(t => 0.7 + 0.3 * a(t + p)),
          { g: 0.3, pan: p },
        );
      return m.verb({ mix: 0.13, t60: 1.2, damp: 2600 }).loop(1.4).out(-13);
    },
    1,
    1,
    { loop: 1 },
  ],
  // a Kenyan finish line: shouting, clapping, whistles, and two aunties ululating
  cheer: [
    v => {
      const T = 4.6,
        m = new Mix(T);
      for (let i = 0; i < 30; i++) {
        const t = uni() * 0.5 + (i > 20 ? uni() * 1.4 : 0),
          s = range(1, 2.8),
          f = range(150, 380),
          hi = range(1.15, 1.6),
          A = VOWELS[pick(['e', 'a', 'o', 'u'])],
          B = VOWELS[pick(['a', 'a', 'A', 'O'])];
        m.add(
          throat(
            glottis(s, x => f * sseg(0, 1, s * 0.25, hi, s, 0.85)(x) * (1 + 0.012 * Math.sin(TAU * 5.5 * x + i)), { press: 0.8, breath: 0.12 }),
            x => {
              const u = smooth(0, s * 0.3, x);
              return A.map((q, k) => lerp(q, B[k], u));
            },
            { size: f > 230 ? 1.15 : 1 },
          ).env(sseg(0, 0, 0.12, 1, s * 0.55, 0.8, s, 0)),
          { at: t, g: 0.07 + 0.36 * Math.pow(uni(), 2), pan: bi() * 0.95 },
        );
      }
      for (const [t, f, p] of [
        [0.35, 820, -0.6],
        [1.15, 930, 0.55],
      ]) {
        const s = 1.9;
        m.add(
          throat(
            glottis(s, x => f * (1 + 0.1 * Math.tanh(3 * Math.sin(TAU * 8.6 * x))), { press: 0.6, breath: 0.05 }),
            x => (Math.sin(TAU * 8.6 * x) > 0 ? VOWELS.i : VOWELS.e),
            { size: 1.2 },
          ).env(sseg(0, 0, 0.1, 1, 1.4, 0.9, s, 0)),
          { at: t + v * 0.3, g: 0.5, pan: p },
        );
      }
      for (const [t, p] of [
        [0.5, 0.7],
        [1.5, -0.75],
        [2.3, 0.3],
      ])
        m.add(sine(0.7, xseg(0, 1500, 0.12, 2300, 0.35, 1900, 0.7, 2600)).env(sseg(0, 0, 0.05, 1, 0.55, 0.9, 0.7, 0)), {
          at: t + v * 0.25,
          g: 0.1,
          pan: p,
        });
      m.add(
        grains(T, seg(0, 60, 0.8, 190, T, 50), () => ({ f: range(850, 2300), d: range(0.004, 0.009), a: 0.3 * uni(), nz: 0.95, p: bi() * 0.95 })),
      );
      for (const p of [-0.6, 0.6])
        m.add(
          pink(T)
            .bp(xseg(0, 450, 0.7, 900, T, 500), 0.7)
            .env(sseg(0, 0.1, 0.6, 1, 2.6, 0.7, T, 0)),
          { g: 0.42, pan: p },
        );
      return m
        .verb({ mix: 0.14, t60: 1.4, damp: 2800 })
        .env(sseg(0, 0, 0.12, 1, T - 1.8, 1, T, 0))
        .out(-9);
    },
    2,
    1,
  ],
  // the matatu's own horn: five pipes and a tune
  matatu: [
    () => {
      const m = new Mix(1.9);
      [
        [0, 74, 0.1],
        [0.13, 74, 0.1],
        [0.26, 78, 0.1],
        [0.39, 81, 0.19],
        [0.62, 78, 0.1],
        [0.75, 81, 0.55],
      ].forEach(([t, q, d]) =>
        m.add(
          saw(d + 0.08, t2 => mtof(q) * (1 - 0.03 * Math.exp(-t2 * 60)))
            .add(pulse(d + 0.08, mtof(q) * 1.006, 0.25), 0, 0.6)
            .lp(3300)
            .ring(
              [
                [900, 1.8, 0.7],
                [1900, 2, 0.6],
              ],
              0.6,
            )
            .env(sseg(0, 0, 0.012, 1, d, 0.95, d + 0.08, 0)),
          { at: t, g: 0.4 },
        ),
      );
      return m.verb({ mix: 0.14, t60: 1.2 }).out(-10);
    },
    1,
    1,
    { world: 'jiji', key: 1 },
  ],

  /* ===== the egg and what it was for ===== */
  feather: [
    () => {
      const m = new Mix(4),
        a = t => lerp(15, 6, t / 1.5);
      m.add(
        noise(1.6)
          .bp(xseg(0, 700, 0.5, 2100, 1.6, 900), 0.8)
          .env(t => sseg(0, 0, 0.35, 1, 1.6, 0)(t) * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(TAU * a(t) * t), 2))),
        { g: 0.8, pan: t => 0.7 * Math.sin(t * 3) },
      );
      MOTIF.forEach((q, i) =>
        m
          .add(bell(q + 12, { sec: 2.2, hard: 0.45 }), { at: 0.1 + BEAT[i] * 0.14, g: 0.3, pan: (i - 2) * 0.3 })
          .add(kalimba(q + 12, { long: 1.3 }), { at: 0.1 + BEAT[i] * 0.14, g: 0.42, pan: (i - 2) * -0.25 })
          .add(kalimba(q, { long: 1.2 }), { at: 0.1 + BEAT[i] * 0.14, g: 0.3 }),
      );
      m.add(bell(98, { sec: 2.4, hard: 0.5 }), { at: 0.95, g: 0.18 })
        .add(pad(3.1, [62, 69, 74, 78, 81], { v0: 'u', v1: 'a', env: sseg(0, 0, 0.9, 1, 1.7, 0.8, 3.1, 0) }), { at: 0.2, g: 0.75 })
        .add(horns(2.2, [50, 62, 69], { top: 1500, a: 0.5, r: 1.2 }), { at: 0.55, g: 0.5 })
        .add(shimmer(2.5, seg(0, 8, 0.8, 40, 2.5, 4)), { at: 0.4 });
      return m.verb({ mix: 0.26, t60: 2.6 }).out(-7);
    },
    1,
    1,
    { key: 1 },
  ],
  unlock: [
    () => {
      const m = new Mix(3);
      [
        [0, 1],
        [0.11, 0.8],
      ].forEach(([t, g]) =>
        m.add(
          modal(0.2, 1, [
            [430, 0.7, 0.08],
            [912, 0.6, 0.07, 1],
            [1720, 0.5, 0.05],
            [2750, 0.3, 0.04],
          ]).add(noise(0.03).lp(5000).perc(0.0006, 0.005), 0, 0.8),
          { at: t, g: g * 0.6 },
        ),
      );
      m.add(drum(66, { sec: 0.5, slap: 0.3 }), { at: 0.3, g: 0.9 }).add(horns(1.8, [50, 62, 69, 74, 78], { top: 2500, a: 0.05, r: 1.2 }), {
        at: 0.3,
        g: 0.9,
      });
      run(m, [62, 69, 74, 78, 81, 86], 0.3, 0.045, { g: 0.42 });
      return m
        .add(shimmer(1.8, seg(0, 30, 1.8, 4)), { at: 0.5 })
        .verb({ mix: 0.2, t60: 1.8 })
        .out(-7);
    },
    1,
    1,
    { key: 1 },
  ],
  crack: [
    v =>
      new Mix(0.6)
        .add(noise(0.03).hp(1300).perc(0.0002, 0.0035).sat(3), { g: 0.8 })
        .add(
          modal(
            0.12,
            1,
            [
              [830, 0.7, 0.05],
              [1470, 0.7, 0.035, 1],
              [2380, 0.5, 0.028],
              [3800, 0.3, 0.02],
            ].map(([f, ...r]) => [f * range(0.88, 1.12), ...r]),
          ),
          { g: 0.7 },
        )
        .add(
          modal(0.16, 1, [
            [390, 0.8, 0.07],
            [610, 0.4, 0.05],
          ]),
          { g: 0.5 },
        )
        .add(
          grains(0.42, seg(0, 8, 0.03, 190, 0.38, 12), () => ({
            f: range(1100, 4300),
            d: range(0.0012, 0.006),
            a: 1.1 * uni() * uni(),
            nz: 0.35,
            p: bi() * 0.6,
          })),
          { at: 0.02 },
        )
        .verb({ mix: 0.06, t60: 0.5, size: 0.6 })
        .out(-9),
    3,
    1,
  ],
  /* ===== the first game, exactly as it used to sound, and the moment it breaks open into the new one ===== */
  'retro-coin': [() => small(sine(0.18, t => (t < 0.07 ? 880 : 1100)).env(xseg(0, 0.2, 0.16, 0.001, 0.18, 0.0001))), 1, 1],
  'retro-near': [() => small(sine(0.3, t => (t < 0.09 ? 440 : 660)).env(xseg(0, 0.22, 0.26, 0.001, 0.3, 0.0001))), 1, 0.8],
  'retro-egg': [() => small(sine(0.4, xseg(0, 330, 0.28, 660)).env(xseg(0, 0.3, 0.38, 0.001, 0.4, 0.0001))), 1, 1.1],
  'retro-crash': [
    () =>
      small(
        noise(0.25)
          .env(t => 0.8 * (1 - t / 0.25))
          .lp(900),
      ),
    1,
    1,
  ],
  'retro-engine': [
    () => {
      const T = (528 * 100) / SR;
      return new Mix(T + 0.3)
        .add(
          tri(T + 0.3, SR / 528)
            .hp(430)
            .lp(3600),
          { g: 0.5 },
        )
        .loop(0.3, true)
        .out(-26, { mono: true });
    },
    1,
    1,
    { loop: 1 },
  ],
  eggCrack: [
    () => {
      const T = 1.06,
        m = new Mix(T + 0.5),
        ck = (t, g) =>
          m.add(noise(0.03).hp(1100).perc(0.0002, 0.004).sat(3), { at: t, g, pan: bi() * 0.5 }).add(
            modal(0.14, 1, [
              [range(520, 800), 0.9, 0.06],
              [range(1200, 1700), 0.6, 0.035],
              [range(2300, 3300), 0.4, 0.025],
            ]),
            { at: t, g },
          );
      [
        [0, 1],
        [0.17, 0.4],
        [0.3, 0.5],
        [0.41, 0.5],
        [0.52, 0.65],
        [0.6, 0.6],
        [0.68, 0.75],
        [0.74, 0.75],
        [0.8, 0.85],
        [0.85, 0.9],
        [0.9, 1],
      ].forEach(([t, g]) => ck(t, g * 0.7));
      m.add(
        grains(T, xseg(0, 24, 0.5, 60, T, 420), t => ({
          f: range(1400, 5200),
          d: range(0.001, 0.006),
          a: 0.8 * uni() * uni() * (0.4 + 0.6 * t),
          nz: 0.35,
          p: bi() * (0.2 + 0.7 * t),
        })),
        { g: 0.9 },
      );
      // everything is sucked toward the egg: air, a rising chord of light, the floor
      return m
        .add(
          noise(T)
            .bp(xseg(0, 240, T, 3600), 0.8)
            .env(t => Math.pow(t / T, 3)),
          { g: 1.3 },
        )
        .add(
          brown(T)
            .lp(xseg(0, 60, T, 260))
            .env(t => Math.pow(t / T, 2)),
          { g: 1.6 },
        )
        .add(pad(T, [62, 69, 74, 81], { v0: 'u', v1: 'a', env: t => Math.pow(t / T, 2.2) }), { g: 1.1 })
        .add(shimmer(T, xseg(0, 8, T, 90), { a: 0.2 }), { g: 0.9 })
        .add(bell(86, { sec: 1.2, hard: 0.5 }), { g: 0.3 })
        .env(t => 1 - smooth(T - 0.012, T + 0.004, t))
        .out(-8);
    },
    1,
    1,
    { key: 1 },
  ],
  shatter: [
    () => {
      const m = new Mix(6),
        T = 0.02;
      m.add(noise(0.12).perc(0.0006, 0.02).sat(2), { at: T, g: 1 })
        .add(boom(38, 2, 1.8), { at: T, g: 1.2 })
        .add(whump(150, 0.16), { at: T, g: 0.9 })
        .add(drum(52, { sec: 1.2, slap: 0.9 }), { at: T, g: 0.9 });
      // panes, then splinters, then dust, thrown outward past both ears
      for (let i = 0; i < 26; i++) {
        const t = T + Math.pow(uni(), 1.6) * 0.9,
          f = range(900, 3400);
        m.add(
          modal(
            0.7,
            1,
            [
              [f, 0.7, range(0.12, 0.4)],
              [f * 1.52, 0.5, 0.2, 1],
              [f * 2.13, 0.4, 0.14, 2],
              [f * 2.91, 0.26, 0.1],
            ].filter(q => q[0] < 9000),
          ).perc(0.0004, 0.12),
          { at: t, g: 0.26 * range(0.3, 1), pan: bi() * 0.95 },
        );
      }
      m.add(
        grains(2.4, xseg(0, 900, 0.5, 260, 2.4, 14), t => ({
          f: range(2200, 8200),
          d: range(0.004, 0.05),
          a: 0.34 * uni() * uni(),
          p: bi() * Math.min(1, 0.3 + t),
        })),
        { at: T, g: 0.9 },
      )
        .add(
          noise(0.9)
            .hp(3200)
            .env(t => Math.exp(-t * 7)),
          { at: T, g: 0.22, pan: -0.5 },
        )
        .add(
          noise(0.9)
            .hp(3000)
            .env(t => Math.exp(-t * 6)),
          { at: T, g: 0.22, pan: 0.5 },
        );
      // and behind the glass there is a world
      for (const p of [-0.8, 0.8])
        m.add(
          pink(4.6)
            .lp(xseg(0, 300, 0.3, 6200, 1.6, 2400, 4.6, 420), 0.7)
            .env(sseg(0, 0, 0.16, 1, 1.2, 0.8, 4.6, 0)),
          { at: T, g: 0.9, pan: p },
        );
      [
        [0.3, 1],
        [0.95, 0.9],
        [1.62, 0.75],
        [2.35, 0.55],
      ].forEach(([t, g]) => m.add(wing(0.72, 430), { at: t, g: g * 1.2, pan: -0.55 }).add(wing(0.72, 400), { at: t + 0.014, g: g * 1.2, pan: 0.55 }));
      [38, 50, 57, 62, 69, 74, 76, 81].forEach((q, i) =>
        m.add(pad(3.6 - i * 0.1, [q], { v0: 'o', v1: 'a', n: 3, open: seg(0, 0, 1.1, 1), env: sseg(0, 0, 0.4, 1, 1.4, 0.65, 3.5 - i * 0.1, 0) }), {
          at: T + 0.04 + i * 0.05,
          g: 0.38,
        }),
      );
      m.add(horns(2.4, [38, 50, 62, 69, 74], { top: 3000, a: 0.12, r: 1.7 }), { at: T + 0.02, g: 1.1 });
      run(m, [62, 69, ...OPEN], 0.2, 0.07, { g: 0.34, long: 1.2 });
      return m
        .add(shimmer(3.6, seg(0, 10, 0.8, 40, 3.6, 5), { a: 0.15 }), { at: 0.4 })
        .verb({ mix: 0.26, t60: 3.2, damp: 5600 })
        .out(-5);
    },
    1,
    1,
    { key: 1 },
  ],
  /* ===== the weight of a big moment without its chord: played when the band has the tune ===== */
  goWith: [
    () =>
      new Mix(1.7)
        .add(drum(62, { sec: 0.9, bend: 0.9, slap: 0.9, tone: 0.5 }), { g: 0.5 })
        .add(whump(190, 0.08), { g: 0.7 })
        .add(boom(46, 1), { g: 0.35 })
        .add(whoosh(1.1, 380, 3000, 520, 0.7, 0.3), { g: 1.2 })
        .verb({ mix: 0.12, t60: 1 })
        .out(-8),
    1,
    1,
  ],
  finalWith: [
    () => {
      const m = new Mix(2.6);
      for (let i = 0; i < 9; i++)
        m.add(bell(i % 2 ? 86 : 81, { sec: 1.3, hard: 1, odd: 1 }), {
          at: i * 0.118,
          g: (0.5 + 0.4 * (i % 2 === 0)) * (1 - i * 0.05),
          pan: i % 2 ? 0.3 : -0.3,
        });
      return m.verb({ mix: 0.16, t60: 1.4 }).out(-10);
    },
    1,
    1.35,
    { key: 1 },
  ],
  finishWith: [
    () => {
      const m = new Mix(3.4)
        .add(boom(44, 1.5, 1.4), { g: 0.5 })
        .add(drum(56, { sec: 1, slap: 0.8 }), { g: 0.6 })
        .add(whump(170, 0.11), { g: 0.7 })
        .add(
          noise(2.6)
            .bp(xseg(0, 5200, 2.4, 2600), 0.5)
            .env(t => Math.min(1, t / 0.004) * Math.exp(-t / 0.55)),
          { g: 0.55 },
        )
        .add(whoosh(1.2, 300, 2400, 420, 0.6, 0.25), { g: 0.8 });
      for (const [t, p] of [
        [0.16, -0.7],
        [0.27, 0.6],
        [0.52, 0.15],
        [0.8, -0.35],
      ])
        m.add(whump(330, 0.018), { at: t, g: 0.55, pan: p }).add(
          grains(1.5, seg(0, 170, 1.4, 6), () => ({
            f: range(2300, 6500),
            d: range(0.002, 0.006),
            a: 0.3 * uni(),
            nz: 0.75,
            p: clamp(p + bi() * 0.5, -1, 1),
          })),
          { at: t + 0.02, g: 0.7 },
        );
      return m.verb({ mix: 0.16, t60: 1.8 }).out(-7);
    },
    1,
    1,
  ],
  eggWith: [
    () => {
      const m = new Mix(2.4);
      heart(m, 0, 0.85);
      heart(m, 0.62, 0.5);
      return m
        .add(pad(2.1, [62, 69, 74], { v0: 'u', v1: 'o', env: sseg(0, 0, 0.4, 1, 1.1, 0.7, 2.1, 0) }), { at: 0.04, g: 0.55 })
        .add(shimmer(1.7, seg(0, 10, 0.4, 34, 1.7, 4)), { at: 0.1 })
        .verb({ mix: 0.22, t60: 1.8 })
        .out(-9);
    },
    1,
    1,
    { key: 1 },
  ],
  sunWith: [
    () => {
      const m = new Mix(3.8).add(
          noise(0.34)
            .bp(xseg(0, 300, 0.32, 3000), 0.7)
            .env(sseg(0, 0, 0.3, 1, 0.34, 0)),
          { g: 0.5 },
        ),
        T = 0.3;
      m.add(boom(41, 1.8, 1.4), { at: T, g: 0.6 })
        .add(whump(150, 0.12), { at: T, g: 0.7 })
        .add(noise(0.08).lp(5000).perc(0.0008, 0.016), { at: T, g: 0.6 })
        .add(flame(2.2, 4400, 0.03).sat(1.5), { at: T, g: 1.5 })
        .add(sparks(1.5, 280, { a: 0.5 }), { at: T, g: 0.7 })
        .add(
          throat(noise(1.6), t => VOWELS.o.map((f, k) => lerp(f, VOWELS.a[k], smooth(0, 0.5, t))), { size: 1.05, q: 0.4 }).env(
            sseg(0, 0, 0.3, 1, 1.6, 0),
          ),
          { at: T, g: 0.9 },
        );
      [
        [T, 1],
        [T + 0.56, 0.95],
        [T + 1.08, 0.8],
        [T + 1.6, 0.6],
        [T + 2.14, 0.4],
      ].forEach(([t, g]) => m.add(wing(0.62, 520), { at: t, g: g * 1.35, pan: -0.5 }).add(wing(0.6, 480), { at: t + 0.012, g: g * 1.35, pan: 0.5 }));
      run(m, OPEN, T + 0.05, 0.055, { g: 0.24, long: 1 });
      return m
        .add(shimmer(2.4, seg(0, 14, 0.6, 46, 2.4, 6), { a: 0.14 }), { at: T + 0.25 })
        .verb({ mix: 0.18, t60: 2, damp: 5200 })
        .out(-6);
    },
    1,
    1,
    { key: 1 },
  ],
  unlockWith: [
    () => {
      const m = new Mix(1.5);
      [
        [0, 1],
        [0.11, 0.8],
      ].forEach(([t, g]) =>
        m.add(
          modal(0.2, 1, [
            [430, 0.7, 0.08],
            [912, 0.6, 0.07, 1],
            [1720, 0.5, 0.05],
            [2750, 0.3, 0.04],
          ]).add(noise(0.03).lp(5000).perc(0.0006, 0.005), 0, 0.8),
          { at: t, g: g * 0.7 },
        ),
      );
      return m
        .add(drum(66, { sec: 0.5, slap: 0.3 }), { at: 0.3, g: 0.5 })
        .add(whump(170, 0.07), { at: 0.3, g: 0.6 })
        .add(shimmer(1, seg(0, 34, 1, 4)), { at: 0.34, g: 1 })
        .verb({ mix: 0.14, t60: 1.2 })
        .out(-10);
    },
    1,
    1,
    { key: 1 },
  ],
  hatchWith: [hatch(1), 1, 1, { key: 1, world: 'kilele' }],
  // the road ends here: the engine lets go, the air goes out of it, two low drums
  fail: [
    () =>
      new Mix(2.8)
        .add(boom(43, 1.6, 0.7), { g: 0.45 })
        .add(whump(120, 0.14), { g: 0.6 })
        .add(whump(98, 0.16), { at: 0.42, g: 0.5 })
        .add(drum(64, { sec: 0.6, slap: 0.3 }), { at: 0.02, g: 0.8 })
        .add(drum(52, { sec: 0.9, slap: 0.15 }), { at: 0.42, g: 0.8 })
        .add(
          pink(2.2)
            .lp(xseg(0, 2600, 0.5, 1100, 2.2, 160), 0.7)
            .env(sseg(0, 0, 0.12, 1, 0.7, 0.6, 2.2, 0)),
          { g: 0.9 },
        )
        .add(
          saw(1.5, t => xseg(0, 92, 1.5, 26)(t) * (1 + 0.03 * Math.sin(TAU * 11 * t)))
            .lp(xseg(0, 900, 1.4, 120), 1)
            .env(sseg(0, 0, 0.04, 1, 0.7, 0.6, 1.5, 0)),
          { g: 0.35 },
        )
        .add(
          tri(1.7, xseg(0, 440, 0.3, 415, 1.7, 207))
            .lp(1700)
            .env(sseg(0, 0, 0.08, 1, 1.7, 0)),
          { at: 0.1, g: 0.3 },
        )
        .verb({ mix: 0.2, t60: 2, damp: 2000 })
        .out(-9),
    1,
    1.2,
  ],

  // on the mountain: a slow heart that is making up its mind, and a first few cracks. `hatch` follows 4.55 seconds later.
  hatching: [
    () => {
      const T = 5.1,
        m = new Mix(T + 0.4),
        up = t => Math.pow(sat(t / 4.6), 1.5) * (1 - smooth(4.6, T, t));
      [
        [0.2, 0.34],
        [1.36, 0.42],
        [2.42, 0.5],
        [3.36, 0.58],
        [4.02, 0.52],
      ].forEach(q => heart(m, ...q));
      [
        [1.66, 0.2],
        [2.66, 0.26],
        [3.5, 0.34],
        [3.66, 0.24],
        [4.2, 0.4],
        [4.38, 0.3],
      ].forEach(q => shell(m, ...q));
      return m
        .add(pad(T, [50, 57, 62, 69], { v0: 'u', v1: 'o', n: 3, env: up }), { g: 0.9 })
        .add(shimmer(T, xseg(0, 1.5, 4.6, 34, T, 4), { a: 0.12 }), { g: 0.8 })
        .add(
          brown(T)
            .lp(xseg(0, 60, T, 190))
            .env(up),
          { g: 0.16 },
        )
        .verb({ mix: 0.24, t60: 2.6 })
        .out(-11);
    },
    1,
    1,
    { key: 1, world: 'kilele' },
  ],
  hatch: [hatch(0), 1, 1, { key: 1 }],
};

/* ---------- a car clearing its throat in the garage: the real engine, played for two seconds */
export const REVS = VOICE_IDS.map(id => 'rev:' + id);
function rev(id) {
  const T = 2.7,
    n = Math.ceil(T * SR),
    room = new Room(SR),
    p = room.p,
    m = new Mix(T),
    B = Array.from({ length: 7 }, () => new Float32Array(128));
  Object.entries({ detail: 2, voice: VOICE_IDS.indexOf(id), gain: 1, doppler: 1, grounded: 1, serial: 1, gear: 1, reverb: 0.5 }).forEach(([k, v]) => {
    p[F[k]] = v;
  });
  let r = 0.02;
  const thr = t => (t > 0.28 && t < 0.55 ? 1 : t > 0.92 && t < 1.42 ? 1 : 0);
  for (let i = 0; i < n; i += 128) {
    const t = i / SR;
    r += (thr(t) ? 0.9 - r : 0.03 - r) * (thr(t) ? 0.032 : 0.011);
    p[F.rpm] = r;
    p[F.throttle] = thr(t);
    for (const b of B) b.fill(0);
    room.render(128, ...B);
    const e = Math.min(128, n - i);
    m.L.set(B[0].subarray(0, e), i);
    m.R.set(B[1].subarray(0, e), i);
  }
  return m
    .env(sseg(0, 0, 0.1, 1, T - 0.7, 1, T, 0))
    .verb({ mix: 0.12, t60: 0.7, size: 0.7, damp: 2600 })
    .out(-9);
}
export const NAMES = [...Object.keys(BOOK), ...REVS];
/** Render one sound. Returns [L, R?] at SR. */
export function render(name, variant = 0) {
  if (name.startsWith('rev:')) return rev(name.slice(4));
  let h = 7;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) | 0;
  seed(h + variant * 7919);
  return BOOK[name][0](variant);
}

/* ---------- the bank: renders ahead in a worker, most needed first, and hands out buffers */
/** What to have ready, in this order. Sounds tied to one world wait until that world is chosen. */
export const ORDER = [
  'move',
  'select',
  'back',
  'type',
  'wipe',
  'unwipe',
  'denied',
  'retro-coin',
  'retro-near',
  'retro-egg',
  'retro-crash',
  'retro-engine',
  'eggCrack',
  'shatter',
  'light',
  'goWith',
  'startPerfect',
  'startGood',
  'startLate',
  'startSpin',
  'driftStart',
  'tier1',
  'kick1',
  'coin',
  'wall1',
  'wall2',
  'boostOn',
  'boostLoop',
  'boostOff',
  'tier2',
  'kick2',
  'tier3',
  'kick3',
  'nearmiss',
  'bump',
  'land1',
  'land2',
  'jump',
  'nitro',
  'draft',
  'sling',
  'placeUp',
  'placeDown',
  'ready',
  'sunWith',
  'sunbirdLoop',
  'sunbirdOff',
  'landClean',
  'land3',
  'lap',
  'finalWith',
  'eggWith',
  'trick',
  'splash',
  'fall',
  'reset',
  'finishWith',
  'finishLow',
  'cheer',
  'crowd',
  'under',
  'joint',
  'tick',
  'tally',
  'stamp1',
  'stamp2',
  'stamp3',
  'unlockWith',
  'unlock',
  'out',
  'goal',
  'alert',
  'fail',
  'shutter',
  'drain',
  'cold',
];
/** Big moments: [how they sound under the band, the flourish the band plays]. On their own they carry their own chord. */
export const WITH = {
  go: ['goWith', 'start'],
  finalLap: ['finalWith', 'finalLap'],
  finishWin: ['finishWith', null],
  egg: ['eggWith', 'egg'],
  sunbirdOn: ['sunWith', 'sunbird'],
  unlock: ['unlockWith', 'unlock'],
  hatch: ['hatchWith', null],
  feather: ['stamp3', 'feather'],
};
export class Bank {
  constructor({ make = null } = {}) {
    this.store = new Map();
    this.wait = [];
    this.busy = [false, false];
    this.w = [null, null];
    this.cur = [null, null];
    this.sacked = [0, 0];
    this.id = 1;
    this.open = new Map();
    this.slow = make;
    this.last = new Map();
    this.bytes = 0;
    this.tight = typeof navigator !== 'undefined' && ((navigator.deviceMemory || 8) <= 3 || /iPhone|Android/i.test(navigator.userAgent || ''));
    this.done = 0;
  }
  key(name, v) {
    return name + '#' + v;
  }
  /** more: other books to draw on, such as the places */
  count(name) {
    return (BOOK[name] || this.more?.[name])?.[1] || 1;
  }
  /** Ask for sounds ahead of time. rank: smaller is sooner. */
  want(names, rank = 50) {
    for (const n of names) for (let v = 0; v < this.count(n); v++) this.get(n, v, rank + v * 8).catch(() => {});
    return this;
  }
  /** -> Promise<AudioBuffer> */
  get(name, v = 0, rank = 0, lane = BOOK[name] || name.startsWith('rev:') ? 0 : 1) {
    const k = this.key(name, v);
    let e = this.store.get(k);
    if (!e) {
      e = { buf: null };
      e.p = this.job({ name, variant: v, tight: this.tight }, rank, lane, e).then(
        b => {
          e.buf = b;
          this.bytes += b.length * b.numberOfChannels * 4;
          return b;
        },
        err => {
          this.store.delete(k);
          throw err;
        },
      );
      this.store.set(k, e);
    } else if (!e.buf && e.job && rank < e.job.rank) e.job.rank = rank;
    return e.p;
  }
  /** a buffer if it is ready now: the next variant in turn */
  ready(name) {
    const n = this.count(name),
      from = this.last.get(name) ?? Math.floor(Math.random() * n);
    for (let i = 1; i <= n; i++) {
      const v = (from + i) % n,
        e = this.store.get(this.key(name, v));
      if (e?.buf) {
        this.last.set(name, v);
        return e.buf;
      }
    }
    return null;
  }
  /** speech and place sounds use the second worker, so they never wait behind the book */
  live(job, rank = 0) {
    return this.job(job, rank, 1, null);
  }
  drop(name) {
    for (const [k, e] of this.store)
      if (k.startsWith(name + '#') && e.buf) {
        this.bytes -= e.buf.length * e.buf.numberOfChannels * 4;
        this.store.delete(k);
      }
  }
  job(data, rank, lane, e) {
    return new Promise((ok, no) => {
      const j = { data: { ...data, id: this.id++ }, rank, lane, ok, no, n: this.id };
      if (e) e.job = j;
      this.wait.push(j);
      queueMicrotask(() => this.pump(lane));
    });
  }
  pump(lane) {
    if (this.busy[lane]) return;
    let best = -1;
    for (let i = 0; i < this.wait.length; i++) {
      const j = this.wait[i];
      if (j.lane === lane && (best < 0 || j.rank < this.wait[best].rank || (j.rank === this.wait[best].rank && j.n < this.wait[best].n))) best = i;
    }
    if (best < 0) return;
    const j = this.wait.splice(best, 1)[0];
    this.busy[lane] = true;
    this.run(j, lane);
  }
  /** One job on its lane: in the worker if there is one, else on this thread. Whatever answers first ends it; an answer that comes after that is not heard. */
  run(j, lane) {
    const over = r => {
      if (this.open.get(j.data.id) !== over) return;
      clearTimeout(this.cur[lane]?.t);
      this.cur[lane] = null;
      this.busy[lane] = false;
      this.open.delete(j.data.id);
      this.done++;
      if (r.error) j.no(new Error(r.error));
      else j.ok(this.buffer(r));
      this.pump(lane);
    };
    this.open.set(j.data.id, over);
    const w = this.worker(lane);
    if (!w) {
      this.here(j.data, over);
      return;
    }
    this.cur[lane] = { j, over, t: setTimeout(() => this.sack(lane, w, true), Bank.LIMIT * 1000) };
    w.postMessage(j.data);
  }
  worker(lane) {
    if (this.slow || this.w[lane] === false) return null;
    if (!this.w[lane])
      try {
        const w = (this.w[lane] = new Worker(new URL('./worker.js', import.meta.url), { type: 'module', name: 'sound-' + lane }));
        w.onmessage = e => {
          if (this.w[lane] !== w) return;
          this.sacked[lane] = 0;
          this.open.get(e.data.id)?.(e.data);
        };
        w.onerror = e => {
          e.preventDefault?.();
          this.sack(lane, w, false);
        };
      } catch {
        this.w[lane] = false;
      }
    return this.w[lane] || null;
  }
  /** A worker that broke, or has said nothing for LIMIT seconds (a phone can take one away without a word). Only its own lane is touched, and the sound it was making is not lost:
   *  it is made again, by a fresh worker after a silence, by the page itself after an error or a second silence in a row. A job that fails twice is given up. */
  sack(lane, w, silent) {
    if (this.w[lane] !== w) return;
    try {
      w.terminate?.();
    } catch {
      /* gone already */
    }
    this.w[lane] = silent && ++this.sacked[lane] < 2 ? null : false;
    const c = this.cur[lane];
    this.cur[lane] = null;
    if (!c) return;
    clearTimeout(c.t);
    if (c.j.again) {
      c.over({ error: silent ? 'worker silent' : 'worker stopped' });
      return;
    }
    c.j.again = true;
    this.open.delete(c.j.data.id);
    this.run(c.j, lane);
  }
  /** no module workers here: do it on this thread, one sound per idle moment */
  async here(data, over) {
    try {
      const make = this.slow || (this.slow = (await import('./worker.js')).make);
      (globalThis.requestIdleCallback || (f => setTimeout(f, 30)))(() => {
        let r;
        try {
          r = make(data);
        } catch (e) {
          r = { error: String(e?.message || e) };
        }
        over(r);
      });
    } catch (e) {
      over({ error: String(e?.message || e) });
    }
  }
  buffer({ ch, sr }) {
    const n = Math.max(1, ch[0].length),
      b =
        typeof AudioBuffer === 'function'
          ? new AudioBuffer({ length: n, sampleRate: sr, numberOfChannels: ch.length })
          : this.ctx.createBuffer(ch.length, n, sr);
    ch.forEach((c, i) => b.copyToChannel(c, i));
    return b;
  }
}
/** Seconds a worker may spend on one sound before it is taken for dead. The longest sound took 5 s on a busy laptop and a slow phone can need eight times that,
 *  so the limit is twice as long again: a worker sacked by mistake costs more (the sound is begun again) than a dead one waited for. */
Bank.LIMIT = 90;
