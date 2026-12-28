// Places: what each world sounds like when nobody is driving. Beds are seamless loops; spots are single sounds thrown in at random, near and far.
import {
  SR,
  TAU,
  Mix,
  Sig,
  noise,
  pink,
  brown,
  sine,
  saw,
  modal,
  grains,
  kalimba,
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
  mtof,
  smooth,
} from './synth.js';
import { plan, speak, VR } from './voice.js';

/* ---------- small instruments */
const up = (x, k = SR / VR) => {
  const o = new Float32Array(Math.floor(x.length * k));
  for (let i = 0; i < o.length; i++) {
    const p = i / k,
      a = p | 0,
      u = p - a;
    o[i] = x[a] * (1 - u) + (x[a + 1] || 0) * u;
  }
  return new Sig(o).lp(VR * 0.42);
};
const shout = (text, { who = 'other', rate = 1, top = 1900, mood = 'neutral' } = {}) =>
  up(speak(plan(who, text, { rate, mood, radio: false })))
    .hp(320)
    .lp(top); // somebody a street away
const gust = (hz, sec, lo = 0.25) => {
  const a = drift(hz, sec + 4),
    b = drift(hz * 2.7, sec + 4);
  return t => lo + (1 - lo) * sat(0.5 + 0.42 * a(t) + 0.2 * b(t));
};
const bed = (T, X, fill, peak) => {
  const m = new Mix(T + X);
  fill(m, T + X);
  return m.hp(32).loop(X).out(peak);
};
const near = (T, X, fill, peak, tone = false) => {
  const m = new Mix(T + X);
  fill(m, T + X);
  return m.hp(32).loop(X, tone).out(peak, { mono: true });
}; // one thing beside the road, to be placed left or right
const vowel = () => VOWELS['aeiouAO'[Math.floor(uni() * 7)]];
const puff = (sec, f0, f1, { a = 0.04, q = 0.7 } = {}) =>
  noise(sec)
    .bp(xseg(0, f0, a * 2, f1, sec, f0 * 0.7), q)
    .env(t => sat(t / a) * Math.exp(-Math.max(0, t - a) / (sec * 0.3)) * (1 - smooth(sec * 0.8, sec, t)));
const bubbles = (sec, rate, lo, hi, a = 0.4) =>
  grains(sec, rate, () => {
    const f = lo * Math.pow(hi / lo, uni());
    return { f, d: range(6, 15) / f, a: a * uni(), ch: range(0.4, 1.2), p: bi() * 0.9 };
  });

/* one breaker: it draws up, falls along the beach, and drains back through broken coral */
function breaker(m, at, size, from, to) {
  const run = t => lerp(from, to, sat(t / 2.6));
  m.add(
    pink(3.4)
      .lp(xseg(0, 160, 2.1, 720, 3.4, 260))
      .env(sseg(0, 0, 2.1, 1, 3.4, 0)),
    { at, g: 0.9 * size, pan: from * 0.6 },
  );
  for (const [d, f, g] of [
    [0, 1, 1],
    [0.16, 0.8, 0.8],
    [0.4, 1.2, 0.6],
  ])
    m.add(
      noise(3)
        .lp(xseg(0, 700 * f, 0.5, 3900 * f, 3, 620), 0.6)
        .env(t => sat(t / (0.4 + d * 0.4)) * Math.exp(-Math.max(0, t - 0.45) / 0.72) * (1 - smooth(2.4, 3, t))),
      { at: at + 1.75 + d, g: 0.5 * g * size, pan: t => clamp(run(t) + d - 0.2, -0.95, 0.95) },
    );
  m.add(
    noise(4.4)
      .bp(xseg(0, 3300, 4.4, 2100), 0.5)
      .env(t => sat(t / 0.7) * Math.exp(-t / 1.5) * (1 - smooth(3.6, 4.4, t))),
    { at: at + 2.3, g: 0.15 * size, pan: to * 0.7 },
  ).add(
    grains(3.8, seg(0, 30, 0.5, 210, 3.8, 6), () => ({
      f: range(1500, 4600),
      d: range(0.0012, 0.006),
      a: 0.22 * uni() * uni(),
      nz: 0.3,
      ch: 0.2,
      p: clamp(to * 0.6 + bi() * 0.6, -1, 1),
    })),
    { at: at + 2.5, g: size },
  );
}
const cry = (sec, f, rise, fall, rough = 0) => {
  const p = xseg(0, f, sec * 0.22, f * rise, sec, f * fall);
  return saw(sec, t => p(t) * (1 + 0.012 * Math.sin(TAU * 21 * t)))
    .add(noise(sec).bp(p, 6), 0, 0.5)
    .ring(
      [
        [1750, 5, 1.1],
        [2700, 6, 0.9],
        [3700, 7, 0.3],
      ],
      0.12,
    )
    .lp(4300)
    .env(t => sat(t / 0.02) * (1 - smooth(sec * 0.55, sec, t)) * (1 - rough * (0.5 + 0.5 * Math.sin(TAU * 47 * t))));
};
const whistle = (sec, p, { a = 0.02, br = 0.25 } = {}) =>
  sine(sec, p)
    .add(
      sine(sec, t => 2 * p(t)),
      0,
      0.16,
    )
    .add(noise(sec).bp(p, 9), 0, br)
    .env(sseg(0, 0, a, 1, sec * 0.6, 0.8, sec, 0));
const ding = (f, sec, a = 1) =>
  modal(sec, f, [
    [1, a, sec * 0.8],
    [2.76, 0.5 * a, sec * 0.45, 1],
    [5.4, 0.25 * a, sec * 0.22, 2],
    [8.9, 0.1 * a, 0.05],
  ]);
const clank = (k, sec) =>
  modal(
    sec,
    k,
    [
      [1, 0.8, sec * 0.7],
      [1.62, 0.6, sec * 0.55, 1],
      [2.41, 0.5, sec * 0.4, 2],
      [3.77, 0.35, sec * 0.28],
      [5.2, 0.2, sec * 0.16, 1],
    ].map(([r, ...q]) => [r * (1 + bi() * 0.03), ...q]),
  );
const airhorn = (sec, notes, top = 1500) => {
  const m = new Mix(sec);
  notes.forEach((q, i) =>
    m.add(
      saw(sec, mtof(q) * (1 + bi() * 0.003))
        .add(saw(sec, mtof(q) * 1.006))
        .lp(top, 0.8)
        .env(sseg(0, 0, 0.02, 1, sec - 0.06, 0.9, sec, 0)),
      { g: 0.4, pan: (i - 0.5) * 0.2 },
    ),
  );
  return m;
};
const far = (m, t60 = 1.8, mix = 0.5, damp = 2400) => m.verb({ mix, t60, damp, size: 1.3, pre: 0.03 });

/** Same shape as the sound book: name: [render(variant), variants, mix gain, { loop, key }]. */
export const SOUNDS = {
  /* ===== pwani: a beach that never quite repeats, palms, gulls, somebody selling fish ===== */
  waves: [
    () =>
      bed(
        17,
        3.5,
        (m, T) => {
          m.add(
            pink(T)
              .lp(900)
              .env(gust(0.13, T, 0.5)),
            { g: 0.16, pan: -0.5 },
          ).add(
            pink(T)
              .lp(760)
              .env(gust(0.11, T, 0.5)),
            { g: 0.16, pan: 0.5 },
          );
          breaker(m, -0.0, 0.8, -0.7, 0.3);
          breaker(m, 4.6, 1, 0.6, -0.5);
          breaker(m, 9.3, 0.7, -0.3, 0.7);
          breaker(m, 13.2, 0.95, 0.1, -0.8);
        },
        -10,
      ),
    1,
    1,
    { loop: 1 },
  ],
  palms: [
    () =>
      bed(
        11,
        2,
        (m, T) => {
          for (const p of [-0.7, 0.1, 0.75]) {
            const g = gust(0.24, T, 0.1),
              c = drift(13, T + 4),
              f = drift(5, T + 4);
            m.add(
              noise(T)
                .bp(3300 + 700 * p, 0.6)
                .env(t => Math.pow(g(t), 1.8) * (0.35 + 0.65 * Math.pow(sat(0.5 + 0.8 * c(t)), 2)) * (0.7 + 0.3 * f(t))),
              { g: 0.32, pan: p },
            );
          }
          m.add(
            pink(T)
              .lp(t => 330, 0.6)
              .env(gust(0.2, T, 0.2)),
            { g: 0.8 },
          );
        },
        -13,
      ),
    1,
    0.8,
    { loop: 1 },
  ],
  gull: [
    v => {
      const m = new Mix(4.2),
        f = [980, 1120, 900, 1040][v];
      let t = 0.02;
      if (v !== 1)
        for (let i = 0; i < (v === 3 ? 1 : 2); i++) {
          const d = range(0.42, 0.6);
          m.add(cry(d, f * range(0.96, 1.05), 1.42, 0.82), { at: t, g: 0.8 });
          t += d + range(0.1, 0.22);
        }
      for (let i = 0, n = [5, 7, 4, 6][v]; i < n; i++) {
        const d = range(0.16, 0.22);
        m.add(cry(d, f * 1.12 * (1 - i * 0.025), 1.3, 0.78, 0.5), { at: t, g: 0.75 * (1 - i * 0.09) });
        t += d + 0.05 + i * 0.012;
      }
      return far(m, 1.3, 0.22, 3400).out(-10);
    },
    4,
    1,
  ],
  bike: [
    v => {
      const m = new Mix(1.9),
        f = [2050, 2240][v];
      for (const [o, n] of [
        [0, 6],
        [0.5, 8],
      ])
        for (let i = 0; i < n; i++) m.add(ding(f * (i & 1 ? 1.012 : 1), 0.5, 0.7), { at: o + i * 0.062, g: 0.5 * (1 - i * 0.05) });
      return far(m.lp(5200), 1, 0.2, 3000).out(-12);
    },
    2,
    0.8,
  ],
  seller: [
    v => {
      const m = new Mix(5),
        t = [
          ['Samaki! Samaki safi!', 'achieng'],
          ['Maji, maji baridi!', 'radi'],
          ['Karibu! Karibu sana!', 'baraka'],
        ][v];
      m.add(shout(t[0], { who: t[1], rate: 0.9 }), { g: 1 });
      return far(m, 1.5, 0.4).out(-12);
    },
    3,
    0.7,
  ],

  /* ===== nyika: dry wind, a wall of insects, birds a long way off ===== */
  grass: [
    () =>
      bed(
        13,
        2.5,
        (m, T) => {
          for (const p of [-0.65, 0.65]) {
            const g = gust(0.16, T, 0.12),
              r = drift(9, T + 4);
            m.add(
              pink(T)
                .bp(t => 330 + 260 * g(t), 0.6)
                .env(g),
              { g: 1.2, pan: p },
            ).add(
              noise(T)
                .bp(t => 2700 + 900 * g(t), 0.55)
                .env(t => Math.pow(g(t), 2.2) * (0.55 + 0.45 * r(t))),
              { g: 0.3, pan: -p },
            );
          }
        },
        -12,
      ),
    1,
    1,
    { loop: 1 },
  ],
  insects: [
    () =>
      bed(
        12,
        2,
        (m, T) => {
          for (const [f, r, p] of [
            [4350, 113, -0.8],
            [4720, 97, 0.8],
            [3950, 131, 0.15],
          ]) {
            const g = gust(0.12, T, 0.15);
            m.add(
              noise(T)
                .bp(f, 9)
                .env(t => g(t) * (0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(TAU * r * t), 2))),
              { g: 0.5, pan: p },
            );
          }
          const cricket = (f, gap, n, p, a) => {
            for (let t = range(0, gap); t < T - 0.3; t += gap * range(0.94, 1.06))
              for (let k = 0; k < n; k++)
                m.add(sine(0.022, f * range(0.995, 1.005)).env(sseg(0, 0, 0.005, 1, 0.012, 0.9, 0.022, 0)), { at: t + k * 0.034, g: a, pan: p });
          };
          cricket(4180, 0.52, 3, -0.55, 0.2);
          cricket(3760, 0.74, 4, 0.6, 0.16);
          cricket(4460, 1.13, 5, 0.1, 0.1);
          m.lp(7200);
        },
        -16,
      ),
    1,
    0.55,
    { loop: 1 },
  ],
  dove: [
    v => {
      const m = new Mix(4.5),
        f = [470, 520, 440][v],
        coo = (t, d, k, g) => m.add(whistle(d, xseg(0, f * k * 0.94, d * 0.3, f * k, d, f * k * 0.9), { a: 0.05, br: 0.5 }).lp(900), { at: t, g });
      for (let r = 0; r < 2; r++) {
        const o = r * 1.75;
        coo(o, 0.24, 0.96, 0.6);
        coo(o + 0.34, 0.52, 1.12, 1);
        coo(o + 0.96, 0.2, 0.98, 0.6);
        coo(o + 1.2, 0.22, 0.94, 0.5);
      }
      return far(m, 1.4, 0.3, 1600).out(-13);
    },
    3,
    0.9,
  ],
  hornbill: [
    v => {
      const m = new Mix(4);
      let t = 0;
      for (let i = 0, n = 11 + v * 3; i < n; i++) {
        const f = 640 * (1 - i * 0.018) * (v ? 1.12 : 1),
          d = 0.1;
        m.add(
          saw(d, xseg(0, f * 1.2, d, f * 0.85))
            .ring(
              [
                [900, 6, 1.2],
                [1500, 7, 0.6],
              ],
              0.1,
            )
            .lp(2200)
            .env(sseg(0, 0, 0.012, 1, d, 0)),
          { at: t, g: 0.5 + 0.5 * sat(i / 4) - 0.3 * sat((i - n + 5) / 5) },
        );
        t += lerp(0.3, 0.15, sat(i / 7));
      }
      return far(m, 1.5, 0.34, 2200).out(-13);
    },
    2,
    0.8,
  ],
  starling: [
    v => {
      const m = new Mix(2.6);
      let t = 0;
      for (let i = 0; i < 5 + v; i++) {
        const f = range(2100, 3500),
          d = range(0.09, 0.24),
          k = range(0.7, 1.4),
          w = range(0, 0.05);
        m.add(
          whistle(d, x => f * Math.pow(k, x / d) * (1 + w * Math.sin(TAU * 34 * x)), { br: 0.1 }),
          { at: t, g: range(0.4, 1), pan: v * 0.2 - 0.2 },
        );
        t += d + range(0.03, 0.2);
      }
      return far(m.lp(5200), 1, 0.24, 3000).out(-14);
    },
    3,
    0.8,
  ],
  lion: [
    () => {
      const m = new Mix(7),
        groan = (t, d, f, g) =>
          m.add(
            throat(
              glottis(d, x => f * (1 + 0.22 * Math.sin(Math.PI * Math.pow(x / d, 0.7))) * (1 + 0.05 * bi()), {
                press: 0.8,
                breath: 0.35,
                jitter: 0.03,
              }),
              x => {
                const u = Math.sin((Math.PI * x) / d);
                return [lerp(330, 560, u), lerp(760, 1000, u), 2000, 2900];
              },
              { size: 0.8, q: 0.6 },
            )
              .lp(900)
              .env(sseg(0, 0, d * 0.3, 1, d, 0)),
            { at: t, g },
          );
      groan(0, 1.3, 92, 0.9);
      groan(1.6, 1.1, 98, 1);
      groan(2.95, 0.7, 90, 0.7);
      groan(3.8, 0.5, 84, 0.5);
      groan(4.45, 0.42, 80, 0.38);
      return far(m, 2.6, 0.55, 900).out(-12);
    },
    1,
    0.8,
  ],

  /* ===== jiji: a city just after rain ===== */
  city: [
    () =>
      bed(
        14,
        2.5,
        (m, T) => {
          m.add(
            brown(T)
              .lp(150)
              .env(gust(0.1, T, 0.6)),
            { g: 0.55 },
          );
          for (const p of [-0.7, 0.7])
            m.add(
              pink(T)
                .bp(560, 0.5)
                .env(gust(0.12, T, 0.4)),
              { g: 0.8, pan: p },
            );
          for (const [t, p, g] of [
            [0.4, -1, 0.7],
            [3.8, 1, 1],
            [6.9, -1, 0.6],
            [9.2, 1, 0.8],
            [12.4, -1, 0.9],
          ])
            m.add(
              noise(3.4)
                .bp(xseg(0, 1100, 1.7, 2500, 3.4, 1000), 0.6)
                .env(x => Math.exp(-Math.pow((x - 1.7) / 0.62, 2))),
              { at: t, g: 0.17 * g, pan: x => clamp((p * (x - 1.7)) / 1.1, -0.95, 0.95) },
            ).add(
              pink(3.4)
                .lp(260)
                .env(x => Math.exp(-Math.pow((x - 1.75) / 0.5, 2))),
              { at: t, g: 0.6 * g, pan: x => clamp((p * (x - 1.7)) / 1.1, -0.95, 0.95) },
            );
          const hum = drift(0.3, T + 4);
          m.add(
            sine(T, 100)
              .add(sine(T, 200), 0, 0.5)
              .add(sine(T, 300), 0, 0.2)
              .env(t => 0.6 + 0.3 * hum(t)),
            { g: 0.022, pan: 0.4 },
          );
        },
        -12,
      ),
    1,
    1,
    { loop: 1 },
  ],
  gutter: [
    () =>
      bed(
        9,
        1.5,
        (m, T) => {
          m.add(bubbles(T, 34, 420, 1500, 0.3)).add(bubbles(T, 5, 900, 2300, 0.5));
          const a = drift(6, T + 4);
          m.add(
            noise(T)
              .bp(t => 1500 + 500 * a(t), 0.8)
              .env(t => 0.6 + 0.4 * a(t + 2)),
            { g: 0.1, pan: -0.3 },
          );
          for (let t = 0.2; t < T; t += range(0.35, 1.1)) m.add(drop(), { at: t, g: range(0.15, 0.7), pan: bi() * 0.9 });
          m.verb({ mix: 0.1, t60: 1, damp: 3400 });
        },
        -14,
      ),
    1,
    0.5,
    { loop: 1 },
  ],
  hoot: [
    v => {
      const m = new Mix(4.4),
        chords = [
          [66, 69],
          [62, 66, 69],
          [69, 74],
          [57, 64],
        ][v],
        beat = [
          [0, 0.1, 0.16, 0.1, 0.3, 0.1, 0.46, 0.5],
          [0, 0.55],
          [0, 0.14, 0.2, 0.14, 0.4, 0.14, 0.6, 0.14, 0.8, 0.4],
          [0, 0.16, 0.24, 0.3],
        ][v];
      for (let i = 0; i < beat.length; i += 2) m.add(airhorn(beat[i + 1], chords, 1500), { at: beat[i], g: 0.8 });
      m.each(s => s.echo(0.27, 0.35, 0.3, 3));
      return far(m, 2.4, 0.42, 1700).out(-12);
    },
    4,
    0.8,
    { key: 1 },
  ],
  passing: [
    v => {
      const T = 6.5,
        m = new Mix(T),
        b = [0.56, 0.6][v],
        g = t => Math.exp(-Math.pow((t - 3) / 1.25, 2)),
        near = t => 140 + 900 * g(t);
      for (let t = 0, i = 0; t < T - 0.6; t += b / 4, i++) {
        if (i % 4 === 0) m.add(sine(0.4, x => 52 * (1 + 1.6 * Math.exp(-x * 40))).perc(0.002, 0.1), { at: t, g: 1 });
        if (i % 8 === 4) m.add(noise(0.14).bp(1500, 0.7).perc(0.001, 0.03), { at: t, g: 0.7 });
        if ([0, 3, 6, 10, 11, 14][v ? (i * 5) % 6 : i % 6] === i % 16)
          m.add(
            saw(0.24, mtof([38, 38, 41, 36][(i >> 2) % 4]))
              .lp(500)
              .perc(0.004, 0.1),
            { at: t, g: 0.6 },
          );
      }
      m.add(pink(T).bp(700, 0.6).env(g), { g: 0.8 });
      return far(m.lp(near, 0.8).env(g), 1.4, 0.2, 1500).out(-10);
    },
    2,
    0.8,
    { key: 1 },
  ],
  tout: [
    v => {
      const m = new Mix(4.5),
        t = [
          ['Beba beba beba! Tao, tao!', 'radi'],
          ['Mbao, mbao! Twende!', 'achieng'],
          ['Haya, haya! Songa!', 'other'],
        ][v];
      m.add(shout(t[0], { who: t[1], rate: 1.15 }), {});
      m.each(s => s.echo(0.21, 0.3, 0.25, 2));
      return far(m, 1.8, 0.4, 2000).out(-12);
    },
    3,
    0.7,
  ],
  drip: [v => new Mix(1.5).add(drop(v), { g: 1 }).verb({ mix: 0.3, t60: 1.6, damp: 3800 }).out(-16), 4, 0.7],

  /* ===== ziwa: warm shallows, a million birds, the ground breathing ===== */
  lapping: [
    () =>
      bed(
        12,
        2,
        (m, T) => {
          for (let t = 0; t < T - 1; t += range(0.5, 1.2)) {
            const p = bi() * 0.8,
              d = range(0.5, 1.1);
            m.add(
              pink(d)
                .lp(xseg(0, 380, d * 0.3, range(700, 1300), d, 300), 0.9)
                .env(sseg(0, 0, d * 0.28, 1, d, 0)),
              { at: t, g: range(0.25, 0.7), pan: p },
            ).add(bubbles(d, 26, 340, 900, 0.35), { at: t + 0.08, g: range(0.3, 0.8) });
          }
          m.add(
            pink(T)
              .lp(1300)
              .env(gust(0.15, T, 0.5)),
            { g: 0.12 },
          );
        },
        -13,
      ),
    1,
    0.8,
    { loop: 1 },
  ],
  flock: [
    () =>
      bed(
        16,
        2.5,
        (m, T) => {
          for (let i = 0; i < 150; i++) {
            const s = range(0.09, 0.2),
              f = range(260, 420),
              u = range(0.92, 1.16);
            m.add(
              throat(
                glottis(s, t => f * lerp(1, u, t / s) * (1 + 0.06 * Math.sin(TAU * 34 * t)), { press: 0.7, breath: 0.15 }),
                () => [700, 1300, 2400, 3300],
                { size: range(0.9, 1.15) },
              ).env(sseg(0, 0, 0.02, 1, s, 0)),
              { at: uni() * (T - 0.3), g: 0.1 + 0.8 * Math.pow(uni(), 3), pan: bi() * 0.95 },
            );
          }
          m.lp(1500).verb({ mix: 0.45, t60: 1.8, damp: 1700 });
          m.add(grains(T, 60, () => ({ f: range(380, 900), d: range(0.01, 0.024), a: 0.1 * uni(), nz: 0.9, p: bi() })));
        },
        -14,
      ),
    1,
    0.7,
    { loop: 1 },
  ],
  fumarole: [
    v => {
      const T = 3.6,
        m = new Mix(T),
        r = drift(24, T + 4);
      m.add(
        noise(T)
          .bp(xseg(0, 900, 0.5, 2600 + 400 * v, T, 1100), 0.6)
          .env(t => sseg(0, 0, 0.35, 1, 1.4, 0.7, T, 0)(t) * (0.72 + 0.28 * r(t))),
        { g: 0.7, pan: -0.25 },
      )
        .add(
          noise(T)
            .lp(xseg(0, 300, 0.6, 1500, T, 260))
            .env(sseg(0, 0, 0.3, 1, T, 0)),
          { g: 0.7, pan: 0.25 },
        )
        .add(bubbles(2, seg(0, 30, 2, 4), 160, 460, 0.6), { at: 0, g: 0.9 });
      return far(m, 1.2, 0.14, 2600).out(-13);
    },
    3,
    0.8,
  ],
  plop: [
    v =>
      new Mix(1.4)
        .add(sine(0.16, xseg(0, 260 + v * 60, 0.13, 900)).env(sseg(0, 0, 0.012, 1, 0.16, 0)), { g: 0.7 })
        .add(bubbles(0.5, seg(0, 60, 0.5, 4), 300, 1100, 0.5), { at: 0.04 })
        .add(puff(0.3, 900, 1800), { g: 0.25 })
        .verb({ mix: 0.14, t60: 0.9 })
        .out(-15),
    2,
    0.8,
  ],
  eagle: [
    v => {
      const m = new Mix(4.4),
        f = v ? 1750 : 1900;
      m.add(whistle(0.62, seg(0, f * 0.8, 0.16, f * 1.3, 0.42, f * 1.22, 0.62, f * 0.86), { a: 0.03, br: 0.2 }), { g: 1 }).add(
        whistle(0.3, seg(0, f * 1.12, 0.3, f * 0.82)),
        { at: 0.66, g: 0.75 },
      );
      for (let i = 0; i < 4; i++)
        m.add(whistle(0.2, seg(0, f * (1.16 - i * 0.04), 0.2, f * (0.84 - i * 0.02))), { at: 1.06 + i * 0.27, g: 0.8 - i * 0.12 });
      return far(m.lp(4600), 2.4, 0.4, 2600).out(-12);
    },
    2,
    0.9,
  ],
  passover: [
    v => {
      const T = 4.4,
        m = new Mix(T),
        s = v ? 1 : -1,
        g = t => Math.exp(-Math.pow((t - 2.1) / 0.8, 2));
      for (let k = 0; k < 4; k++)
        for (let t = k * 0.13; t < T - 0.3; t += 0.21 + k * 0.006)
          m.add(
            noise(0.12)
              .bp(700, 0.8)
              .env(sseg(0, 0, 0.04, 1, 0.12, 0)),
            { at: t, g: 0.5 * g(t), pan: clamp(s * (t - 2.1) * 0.5, -0.9, 0.9) },
          );
      for (let i = 0; i < 8; i++) {
        const t = 0.8 + i * 0.33 + bi() * 0.1,
          f = range(330, 420);
        m.add(
          throat(
            glottis(0.16, x => f * (1 + 0.1 * Math.sin(20 * x)), { press: 0.75 }),
            () => [720, 1330, 2500, 3300],
          ).env(sseg(0, 0, 0.02, 1, 0.16, 0)),
          { at: t, g: 0.9 * g(t), pan: clamp(s * (t - 2.1) * 0.5, -0.9, 0.9) },
        );
      }
      return far(m, 1.2, 0.16, 2600).out(-13);
    },
    2,
    0.8,
  ],

  /* ===== moto: the ground is awake ===== */
  magma: [
    () =>
      bed(
        15,
        3,
        (m, T) => {
          for (const p of [-0.6, 0.6])
            m.add(
              brown(T)
                .lp(95)
                .env(gust(0.14, T, 0.35)),
              { g: 1.1, pan: p },
            ).add(
              pink(T)
                .bp(230, 0.7)
                .env(gust(0.18, T, 0.2)),
              { g: 1.2, pan: -p },
            );
          m.add(
            grains(T, 5, () => {
              const f = range(75, 210);
              return { f, d: 5 / f, a: 0.9 * uni(), ch: range(0.6, 1.6), p: bi() * 0.7 };
            }),
            { g: 0.8 },
          ).add(
            grains(T, 9, () => {
              const f = range(220, 480);
              return { f, d: 5 / f, a: 0.3 * uni(), ch: range(0.6, 1.6), nz: 0.3, p: bi() * 0.8 };
            }),
          );
        },
        -11,
      ),
    1,
    1,
    { loop: 1 },
  ],
  cinders: [
    () =>
      bed(
        10,
        1.5,
        (m, T) => {
          const g = gust(0.3, T, 0.2);
          m.add(
            noise(T)
              .bp(t => 480 + 300 * g(t), 1.6)
              .env(g),
            { g: 0.5, pan: 0.3 },
          ).add(
            grains(
              T,
              t => 5 + 26 * g(t),
              () => ({ f: range(1400, 4800), d: range(0.0008, 0.004), a: 0.8 * Math.pow(uni(), 4) + 0.06, nz: 0.4, p: bi() * 0.9 }),
            ),
          );
        },
        -14,
      ),
    1,
    0.55,
    { loop: 1 },
  ],
  vent: [
    v => {
      const T = 3.4,
        m = new Mix(T),
        f = [1150, 1480, 940][v],
        r = drift(30, T + 4);
      m.add(
        noise(T)
          .bp(xseg(0, f * 0.7, 0.3, f, T, f * 0.82), 9)
          .env(sseg(0, 0, 0.25, 1, 1.8, 0.8, T, 0)),
        { g: 1.2, pan: 0.2 },
      )
        .add(
          noise(T)
            .bp(xseg(0, 1400, 0.4, 3100, T, 1600), 0.6)
            .env(t => sseg(0, 0, 0.18, 1, 1.6, 0.7, T, 0)(t) * (0.75 + 0.25 * r(t))),
          { g: 0.75, pan: -0.2 },
        )
        .add(clank(210, 0.5), { g: 0.3 });
      return far(m, 1.6, 0.2, 2600).out(-13);
    },
    3,
    0.8,
  ],
  farthunder: [
    v => {
      const T = 7,
        m = new Mix(T);
      let t = 0.05;
      for (let i = 0; i < 4 + v; i++) {
        const d = range(1.2, 2.4),
          g = i === 0 ? 0.8 : range(0.35, 1);
        m.add(
          brown(d)
            .lp(xseg(0, range(120, 320), d, 60))
            .env(sseg(0, 0, range(0.06, 0.3), 1, d, 0)),
          { at: t, g: g * 1.6, pan: bi() * 0.7 },
        ).add(
          pink(d)
            .bp(range(150, 280), 0.8)
            .env(sseg(0, 0, 0.2, 1, d, 0)),
          { at: t, g: g * 0.7, pan: bi() * 0.7 },
        );
        t += range(0.4, 1.1);
      }
      return far(m, 3.2, 0.3, 700).out(-10);
    },
    3,
    1,
  ],
  rocks: [
    v => {
      const m = new Mix(3.4);
      let t = 0;
      for (let i = 0; i < 12 + v * 5; i++) {
        const f = range(260, 900),
          g = Math.exp(-Math.pow((i - 4) / 6, 2));
        m.add(
          modal(0.16, f, [
            [1, 0.8, 0.05],
            [1.71, 0.5, 0.035, 1],
            [2.63, 0.3, 0.02],
          ]).add(noise(0.02).lp(2200).perc(0.0005, 0.004), 0, 0.7),
          { at: t, g: g * range(0.4, 1), pan: lerp(-0.6, 0.4, i / 14) },
        );
        t += range(0.05, 0.28);
      }
      return far(m, 1.8, 0.3, 2000).out(-14);
    },
    2,
    0.7,
  ],
  pipe: [
    v => {
      const m = new Mix(2.6);
      [
        [0, 1],
        [0.24, 0.5],
        [0.41, 0.3],
      ]
        .slice(0, 2 + v)
        .forEach(([t, g]) => m.add(clank([176, 233][v], 1.3), { at: t, g }));
      return far(m, 1.8, 0.3, 1900).out(-15);
    },
    2,
    0.6,
  ],

  /* ===== kilele: thin air ===== */
  thinwind: [
    () =>
      bed(
        18,
        3,
        (m, T) => {
          for (const [f, p, r] of [
            [560, -0.7, 0.17],
            [830, 0.7, 0.13],
            [1240, 0.05, 0.11],
          ]) {
            const a = drift(r * 2, T + 4),
              g = gust(r, T, 0.04);
            m.add(
              noise(T)
                .bp(t => f * Math.pow(2, 0.34 * a(t) + 0.3 * (g(t) - 0.5)), 15)
                .env(t => g(t) * g(t)),
              { g: 1.3, pan: p },
            );
          }
          for (const p of [-0.6, 0.6])
            m.add(
              pink(T)
                .bp(900, 0.4)
                .env(gust(0.15, T, 0.25)),
              { g: 0.4, pan: p },
            );
          m.add(
            brown(T)
              .lp(110)
              .env(gust(0.12, T, 0.2)),
            { g: 0.5 },
          );
          m.lp(4600);
        },
        -12,
      ),
    1,
    0.9,
    { loop: 1 },
  ],
  icecreak: [
    v => {
      const T = 1.7,
        m = new Mix(T + 1),
        r = drift(4, T + 4),
        rate = t => lerp([26, 60, 90, 34][v], [70, 34, 40, 120][v], t / T) * (1 + 0.35 * r(t));
      let p = 0;
      const s = new Sig(T);
      for (let i = 0; i < s.n; i++) {
        p += rate(i / SR) / SR;
        if (p >= 1) {
          p -= 1;
          s.x[i] = range(0.4, 1) * (0.4 + 0.6 * uni());
        }
      }
      m.add(
        s
          .ring(
            [
              [620, 16, 3],
              [1130, 20, 2.4],
              [1890, 22, 1.8],
              [2950, 20, 0.8],
            ],
            0.4,
          )
          .env(sseg(0, 0, 0.15, 1, T * 0.6, 0.9, T, 0)),
        { g: 1 },
      );
      return far(m.lp(4800), 2, 0.3, 2600).out(-14);
    },
    4,
    0.9,
  ],
  lakeice: [
    v => {
      const m = new Mix(3.4),
        f = [2900, 2300, 3400][v];
      m.add(
        sine(0.55, t => 190 + f * Math.exp(-t * 15)).env(t => sat(t / 0.002) * Math.exp(-t * 9)),
        { g: 0.9 },
      )
        .add(
          sine(0.7, t => 90 + f * 0.4 * Math.exp(-t * 11)).env(t => sat(t / 0.003) * Math.exp(-t * 6)),
          { g: 0.6, pan: 0.3 },
        )
        .add(whumpf(130, 0.3), { g: 0.5 });
      m.each(s => s.echo(0.19 + 0.06 * v, 0.45, 0.4, 4));
      return far(m, 3, 0.4, 3000).out(-13);
    },
    3,
    0.9,
  ],
  snowslip: [
    v => {
      const T = 2.8,
        m = new Mix(T);
      m.add(whumpf(74 + 14 * v, 0.5), { g: 1 }).add(
        pink(T)
          .lp(xseg(0, 500, 0.4, 2300, T, 300))
          .env(sseg(0, 0, 0.5, 1, T, 0)),
        { g: 0.7, pan: seg(0, -0.4, T, 0.5) },
      );
      return far(m, 1.4, 0.2, 1800).out(-14);
    },
    2,
    0.8,
  ],

  /* ===== nyota: above the weather ===== */
  aether: [
    () =>
      bed(
        15,
        3,
        (m, T) => {
          [
            [50, 0.5, -0.2],
            [57, 0.42, 0.35],
            [62, 0.4, -0.5],
            [66, 0.3, 0.6],
            [69, 0.34, -0.7],
            [76, 0.2, 0.75],
          ].forEach(([q, g, p], i) => {
            const a = gust(0.09, T, 0.2);
            m.add(choir(T, q, { v0: 'u', v1: i > 3 ? 'u' : 'o', n: i % 2 ? 1 : 2, open: gust(0.07, T, 0) }).env(a), { g, pan: p });
          });
          const g = gust(0.12, T, 0.1);
          m.add(
            noise(T)
              .bp(5200, 1.1)
              .env(t => g(t) * g(t)),
            { g: 0.1, pan: 0.5 },
          ).add(
            noise(T)
              .bp(4300, 1.1)
              .env(t => 0.4 * (1 - g(t))),
            { g: 0.1, pan: -0.5 },
          );
          m.add(sine(T, mtof(38)).add(sine(T, mtof(38) * 1.0018)), { g: 0.06 }).verb({ mix: 0.3, t60: 4, damp: 4200, low: 220 });
        },
        -13,
      ),
    1,
    0.9,
    { loop: 1, key: 1 },
  ],
  starbell: [
    v => {
      const q = [81, 86, 88, 90, 93][v],
        m = new Mix(5)
          .add(bell(q, { sec: 3.4, hard: 0.35 }), { g: 0.6, pan: bi() * 0.4 })
          .add(kalimba(q, { long: 1.6 }), { g: 0.35 })
          .add(bell(q + 7, { sec: 2.4, hard: 0.2 }), { at: 0.16, g: 0.2, pan: bi() * 0.6 });
      return far(m, 4, 0.5, 5200).out(-16);
    },
    5,
    0.8,
    { key: 1 },
  ],
  shooting: [
    v => {
      const T = 2.2,
        m = new Mix(T + 2.4),
        s = v ? 1 : -1,
        p = xseg(0, 4200, T, 1100);
      m.add(
        grains(T, seg(0, 70, T, 8), t => ({
          f: p(t) * range(0.94, 1.06),
          d: range(0.03, 0.12),
          a: 0.3 * uni() * (1 - t / T),
          p: clamp(s * ((t / T) * 1.8 - 0.9), -1, 1),
        })),
      ).add(
        noise(T)
          .bp(p, 5)
          .env(sseg(0, 0, 0.12, 1, T, 0)),
        { g: 0.5, pan: t => s * ((t / T) * 1.8 - 0.9) },
      );
      return far(m, 3.4, 0.5, 5200).out(-15);
    },
    2,
    0.8,
  ],
  lantern: [
    () => {
      const m = new Mix(3.4)
        .add(kalimba(74, { v: 0.5, long: 1.5 }), { g: 0.5 })
        .add(kalimba(62, { v: 0.35, long: 1.2 }), { g: 0.3 })
        .add(bell(74, { sec: 2.4, hard: 0.12 }), { at: 0.012, g: 0.3 })
        .add(choir(1.5, 74, { v0: 'u', v1: 'o', n: 2 }).env(sseg(0, 0, 0.16, 1, 0.5, 0.6, 1.5, 0)), { g: 0.3 })
        .add(
          noise(0.5)
            .bp(xseg(0, 500, 0.14, 1300, 0.5, 420), 0.8)
            .env(sseg(0, 0, 0.12, 1, 0.5, 0)),
          { g: 0.16 },
        );
      return far(m, 2.4, 0.3, 4200).out(-13, { mono: true });
    },
    1,
    1.1,
    { key: 1 },
  ], // warm air under a paper lamp, and one note of the tune
  walker: [
    v => {
      const q = [69, 74][v],
        m = new Mix(5)
          .add(drum(52, { sec: 0.7, slap: 0.03, bend: 0.3 }), { g: 0.5 })
          .add(bell(q, { sec: 3.6, hard: 0.18, odd: 0.3 }), { at: 0.05, g: 0.55 })
          .add(bell(q + 7, { sec: 2.8, hard: 0.12 }), { at: 0.4, g: 0.26, pan: 0.3 })
          .add(choir(2.6, q - 12, { v0: 'u', v1: 'o', n: 2 }).env(sseg(0, 0, 0.7, 1, 2.6, 0)), { at: 0.1, g: 0.3 });
      return far(m, 3.6, 0.45, 3800).out(-13);
    },
    2,
    1,
    { key: 1 },
  ], // a foot of starlight comes down, a long way up a bell swings
  greatlamp: [
    () => {
      const m = new Mix(5.5).add(
        pink(1.6)
          .bp(xseg(0, 180, 0.45, 620, 1.6, 200), 0.7)
          .env(sseg(0, 0, 0.42, 1, 1.6, 0)),
        { g: 0.8 },
      );
      [
        [50, 0.5, -0.1],
        [57, 0.46, 0.4],
        [62, 0.5, -0.45],
        [66, 0.36, 0.5],
        [69, 0.34, -0.5],
        [74, 0.26, 0.1],
      ].forEach(([q, g, p], i) =>
        m.add(
          choir(3.4, q, { v0: 'u', v1: 'a', n: i % 2 ? 1 : 2, open: sseg(0, 0, 0.5, 1, 3.4, 0.1) }).env(
            sseg(0, 0, 0.42 + i * 0.03, 1, 1.5, 0.55, 3.4, 0),
          ),
          { at: i * 0.02, g, pan: p },
        ),
      );
      [74, 78, 81, 86].forEach((q, i) => m.add(bell(q, { sec: 3, hard: 0.15 }), { at: 0.34 + i * 0.09, g: 0.2, pan: (i - 1.5) * 0.3 }));
      return far(m, 3.4, 0.4, 4200).out(-11);
    },
    1,
    1.1,
    { key: 1 },
  ], // it draws breath, and hums the horn's answer
  wingfar: [
    v => {
      const m = new Mix(5);
      for (let i = 0; i < 5; i++)
        m.add(wing(0.66, 360), { at: i * 0.62, g: Math.exp(-Math.pow((i - 2) / 1.7, 2)), pan: (v ? 1 : -1) * (i - 2) * 0.35 });
      [69, 74, 76].forEach((q, i) =>
        m.add(
          whistle([0.18, 0.18, 0.7][i], t => mtof(q + 12) * (1 + 0.01 * Math.sin(TAU * 6 * t))),
          { at: 1.1 + i * 0.24, g: 0.22 },
        ),
      );
      return far(m, 3, 0.45, 3600).out(-13);
    },
    2,
    0.9,
    { key: 1 },
  ],

  /* ===== the garage: a small room with the door open ===== */
  room: [
    () =>
      bed(
        11,
        2,
        (m, T) => {
          m.add(brown(T).lp(170), { g: 0.5 })
            .add(
              pink(T)
                .bp(420, 0.5)
                .env(t => 0.7 + 0.3 * Math.sin(((TAU * 27) / 11) * t)),
              { g: 0.22, pan: -0.2 },
            )
            .add(sine(T, 100).add(sine(T, 200), 0, 0.7).add(sine(T, 300), 0, 0.35).add(sine(T, 600), 0, 0.06), { g: 0.028, pan: 0.5 });
          for (let t = 0.6; t < T; t += range(0.9, 2.6))
            m.add(whistle(0.12, xseg(0, range(2500, 3300), 0.12, range(2300, 3600)), { br: 0.1 }), { at: t, g: 0.025, pan: 0.8 });
          m.verb({ mix: 0.1, t60: 0.4, size: 0.5, damp: 2600 });
        },
        -17,
      ),
    1,
    0.7,
    { loop: 1 },
  ],
  ratchet: [
    v => {
      const m = new Mix(1.6);
      for (let r = 0; r < 2 + v; r++) {
        const n = 6 + 2 * v;
        for (let i = 0; i < n; i++)
          m.add(
            modal(0.04, 1, [
              [2300, 0.5, 0.012],
              [3600, 0.3, 0.009],
              [1250, 0.4, 0.015],
            ]).add(noise(0.006).hp(1500).perc(0.0003, 0.002)),
            { at: r * 0.46 + i * 0.032, g: range(0.4, 0.8) },
          );
      }
      return small(m).out(-15);
    },
    2,
    0.8,
  ],
  spanner: [
    v => {
      const m = new Mix(1.7);
      let t = 0,
        g = 1,
        d = 0.19;
      for (let i = 0; i < 6; i++) {
        m.add(clank(range(1150, 1500), 0.45), { at: t, g: g * 0.7 }).add(noise(0.012).lp(5200).perc(0.0004, 0.003), { at: t, g: g * 0.5 });
        t += d;
        d *= 0.62;
        g *= 0.66;
      }
      return small(m, 0.16).out(-14);
    },
    3,
    0.7,
  ],
  hammer: [
    v => {
      const m = new Mix(1.9);
      for (let i = 0; i < 3 + v; i++)
        m.add(
          modal(
            0.4,
            1,
            [
              [410, 0.8, 0.14],
              [730, 0.6, 0.1, 1],
              [1290, 0.4, 0.07],
              [2110, 0.25, 0.04],
            ].map(([f, ...r]) => [f * (1 + bi() * 0.02), ...r]),
          ).add(noise(0.01).lp(4200).perc(0.0004, 0.003)),
          { at: i * 0.31 + bi() * 0.012, g: range(0.7, 1) },
        );
      return small(m, 0.16).out(-14);
    },
    2,
    0.8,
  ],
  airline: [
    v => {
      const m = new Mix(1.3);
      [
        [0, 0.5],
        [0.62, 0.22],
      ]
        .slice(0, 1 + v)
        .forEach(([t, d]) =>
          m.add(
            noise(d)
              .bp(xseg(0, 2600, d, 3600), 0.7)
              .env(sseg(0, 0, 0.012, 1, d * 0.8, 0.85, d, 0)),
            { at: t, g: 0.6 },
          ),
        );
      return small(m).out(-17);
    },
    2,
    0.6,
  ],
  radio: [
    v => {
      const text = [
          'Na sasa anapiga mpira, anapiga, anapita! Goooli!',
          'Mpira uko katikati. Omondi. Omondi kwa Kibet. Kibet bado.',
          'Habari za asubuhi. Hali ya hewa leo ni nzuri kabisa.',
        ][v],
        T = 7,
        m = new Mix(T),
        x = speak(plan(v === 2 ? 'naserian' : 'radi', text, { rate: v ? 0.95 : 1.2, radio: false }));
      m.add(up(x), { at: 0.4, g: 1 });
      if (v < 2)
        m.add(
          pink(T)
            .bp(900, 0.5)
            .env(v ? t => 0.5 : sseg(0, 0.4, 2.2, 0.5, 3.4, 1, 5.5, 0.8, T, 0)),
          { g: 0.7 },
        );
      m.add(noise(T).bp(2600, 0.8), { g: 0.03 });
      m.each(s => s.hp(420, 0.8).lp(2100, 0.9).sat(2));
      return small(m.env(sseg(0, 0, 0.5, 1, T - 1, 1, T, 0)), 0.2).out(-18);
    },
    3,
    0.6,
  ],
  cockerel: [
    () => {
      const m = new Mix(3.2),
        crow = (t, d, f0, f1, g) => m.add(cry(d, f0, f1 / f0, 0.82, 0.25), { at: t, g });
      crow(0, 0.2, 640, 820, 0.6);
      crow(0.27, 0.16, 700, 900, 0.6);
      crow(0.48, 0.24, 760, 1080, 0.9);
      crow(0.78, 0.95, 880, 1180, 1);
      return far(m.lp(2300), 1.6, 0.5, 1700).out(-16);
    },
    1,
    0.6,
  ],

  /* ===== things that stand beside the road: silent until the player comes to them, see along.js ===== */
  walla: [
    () =>
      bed(
        9,
        1.5,
        (m, T) => {
          for (let i = 0; i < 15; i++) {
            const f0 = i % 3 ? range(92, 150) : range(170, 245),
              p = bi() * 0.95,
              g = 0.07 + 0.42 * Math.pow(uni(), 2);
            let t = range(0, 0.9);
            while (t < T - 0.4) {
              let k = range(1.02, 1.2);
              for (let n = 3 + Math.floor(uni() * 8); n > 0 && t < T - 0.3; n--) {
                const s = range(0.09, 0.19),
                  A = vowel(),
                  B = vowel(),
                  f = f0 * k * range(0.93, 1.09);
                m.add(
                  throat(
                    glottis(s, x => f * (1 - (0.1 * x) / s), { press: 0.5, breath: 0.22 }),
                    x => A.map((q, z) => lerp(q, B[z], x / s)),
                    { size: f0 > 160 ? 1.14 : 1 },
                  ).env(sseg(0, 0, 0.018, 1, s * 0.7, 0.8, s, 0)),
                  { at: t, g, pan: p },
                );
                if (uni() < 0.4) m.add(noise(0.03).bp(range(1700, 3400), 1.2).perc(0.002, 0.009), { at: t, g: g * 0.5, pan: p });
                k *= 0.982;
                t += s + range(0.004, 0.045);
              }
              t += range(0.25, 1.5);
            }
          }
          m.lp(2600).verb({ mix: 0.2, t60: 0.8, damp: 2300, size: 0.8 });
        },
        -13,
      ),
    1,
    0.9,
    { loop: 1 },
  ],
  rails: [
    () =>
      near(
        6,
        1,
        (m, T) => {
          const a = drift(3, T + 4);
          m.add(
            brown(T)
              .lp(130)
              .env(t => 0.8 + 0.2 * a(t)),
            { g: 0.42 },
          )
            .add(
              pink(T)
                .bp(420, 0.6)
                .env(t => 0.75 + 0.25 * a(t + 2)),
              { g: 1.1 },
            )
            .add(
              noise(T)
                .bp(1500, 0.9)
                .env(t => 0.6 + 0.4 * a(t + 5)),
              { g: 0.12 },
            );
          const knock = (t, g) =>
            m.add(
              modal(0.2, 1, [
                [172, 0.9, 0.05],
                [318, 0.7, 0.045, 1],
                [611, 0.5, 0.03, 2],
                [1130, 0.3, 0.02],
                [2240, 0.14, 0.012],
              ]).add(noise(0.014).lp(3000).perc(0.0004, 0.004), 0, 0.6),
              { at: t, g },
            );
          for (let t = 0.12; t < T - 0.3; t += 0.5) {
            knock(t, 2.6);
            knock(t + 0.058, 2.1);
            knock(t + 0.196, 1.9);
            knock(t + 0.254, 1.6);
          }
        },
        -10,
      ),
    1,
    1,
    { loop: 1 },
  ],
  trainhorn: [
    () => {
      const m = new Mix(4.6);
      for (const [t, d] of [
        [0, 1.15],
        [1.42, 0.42],
      ])
        m.add(airhorn(d, [57, 62, 66], 1500), { at: t, g: 1 }).add(airhorn(d, [69], 2100), { at: t, g: 0.3 });
      m.each(s => s.echo(0.38, 0.3, 0.3, 3));
      return far(m, 2.6, 0.34, 2200).out(-9);
    },
    1,
    1,
    { key: 1 },
  ],
  herd: [
    () =>
      near(
        6,
        1,
        (m, T) => {
          const hoof = (t, f, g) =>
            m
              .add(
                sine(0.09, x => f * (1 + 0.7 * Math.exp(-x * 60))).env(x => sat(x / 0.002) * Math.exp(-x * 46)),
                { at: t, g },
              )
              .add(
                pink(0.05)
                  .bp(f * 4.4, 1)
                  .perc(0.001, 0.014),
                { at: t, g: g * 0.9 },
              );
          for (let a = 0; a < 11; a++) {
            const n = pick([13, 14, 15, 16]),
              P = 6 / n,
              o = uni() * P,
              f = range(70, 118),
              g = 0.15 + 0.55 * uni() * uni();
            for (let i = -1; i * P + o < T; i++)
              for (const [q, k] of [
                [0, 0.7],
                [0.22, 0.8],
                [0.42, 1],
                [0.55, 0.5],
              ]) {
                const t = i * P + o + q * P * 0.8;
                if (t > 0 && t < T - 0.1) hoof(t, f * range(0.92, 1.08), g * k);
              }
          }
          m.add(pink(T).bp(700, 0.6), { g: 0.05 });
        },
        -11,
      ),
    1,
    1,
    { loop: 1 },
  ],
  turbine: [
    () => {
      const T = 4,
        X = 0.5,
        a = new Mix(T + X),
        b = new Mix(T + X);
      for (const [f, g] of [
        [100, 0.5],
        [200, 0.8],
        [300, 0.6],
        [400, 0.4],
        [600, 0.24],
        [800, 0.1],
      ])
        a.add(sine(T + X, f), { g: g * 0.4 });
      for (const [f, g] of [
        [1180, 0.1],
        [1770, 0.035],
        [2360, 0.02],
      ])
        a.add(
          sine(T + X, t => f + 3 * Math.sin(TAU * 0.5 * t)),
          { g },
        );
      b.add(brown(T + X).lp(240), { g: 0.4 }).add(pink(T + X).bp(900, 0.5), { g: 0.5 });
      return a.loop(X, true).add(b.hp(32).loop(X)).out(-13, { mono: true });
    },
    1,
    0.8,
    { loop: 1 },
  ],
  steam: [
    () =>
      near(
        7,
        1.4,
        (m, T) => {
          for (const [f, g, r] of [
            [2500, 0.5, 0.5],
            [1500, 0.4, 0.34],
            [3600, 0.16, 0.8],
          ])
            m.add(
              noise(T)
                .bp(f, 0.8)
                .env(gust(r, T, 0.3)),
              { g },
            );
          m.add(bubbles(T, 24, 170, 520, 0.6), { g: 0.8 })
            .add(
              pink(T)
                .lp(420)
                .env(gust(0.4, T, 0.3)),
              { g: 0.5 },
            )
            .lp(5200);
        },
        -13,
      ),
    1,
    0.8,
    { loop: 1 },
  ],
  campfire: [
    () =>
      near(
        7,
        1.2,
        (m, T) => {
          const g = gust(1.1, T, 0.35);
          m.add(
            pink(T)
              .lp(t => 260 + 260 * g(t), 0.7)
              .env(g),
            { g: 0.7 },
          ).add(
            noise(T)
              .bp(1500, 0.7)
              .env(t => 0.3 + 0.7 * g(t)),
            { g: 0.06 },
          );
          let t = 0.05;
          while (t < T - 0.3) {
            const f = range(700, 2600);
            m.add(
              modal(0.07, f, [
                [1, 0.9, 0.012],
                [1.7, 0.6, 0.008, 1],
                [2.9, 0.3, 0.005],
              ]).add(noise(0.012).hp(900).perc(0.0002, 0.0022), 0, 1),
              { at: t, g: 0.1 + 0.9 * Math.pow(uni(), 3) },
            );
            t += uni() < 0.3 ? range(0.012, 0.05) : range(0.05, 0.42);
          }
        },
        -12,
      ),
    1,
    0.8,
    { loop: 1 },
  ],
  pennant: [
    v => {
      const m = new Mix(2.4);
      let t = 0;
      for (let i = 0, n = 7 + 3 * v; i < n; i++) {
        const g = range(0.3, 1);
        m.add(noise(0.07).bp(range(700, 1300), 1).perc(0.0012, 0.013), { at: t, g, pan: bi() * 0.3 }).add(pink(0.05).lp(520).perc(0.002, 0.018), {
          at: t,
          g: g * 0.8,
        });
        t += range(0.05, 0.2);
      }
      return far(m, 0.9, 0.14, 2600).out(-15);
    },
    3,
    0.7,
  ],
  glow: [
    () => {
      const m = new Mix(2.6)
        .add(kalimba(74, { v: 0.55, long: 1.1 }), { g: 0.5 })
        .add(bell(74, { sec: 1.8, hard: 0.15 }), { g: 0.4 })
        .add(sine(1.2, mtof(62)).env(sseg(0, 0, 0.02, 1, 0.3, 0.5, 1.2, 0)), { g: 0.16 });
      return far(m, 2.2, 0.3, 4600).out(-13, { mono: true });
    },
    1,
    1,
    { key: 1 },
  ],

  /* ===== weather, laid over any place ===== */
  rain: [
    () =>
      bed(
        11,
        1.5,
        (m, T) => {
          for (const p of [-0.7, 0.7])
            m.add(
              noise(T)
                .bp(2600, 0.45)
                .env(gust(0.3, T, 0.7)),
              { g: 0.22, pan: p },
            ).add(
              pink(T)
                .bp(700, 0.6)
                .env(gust(0.2, T, 0.7)),
              { g: 0.2, pan: -p },
            );
          m.add(grains(T, 520, () => ({ f: range(1100, 4200), d: range(0.001, 0.004), a: 0.26 * uni() * uni(), nz: 0.5, ch: 0.4, p: bi() }))).add(
            grains(T, 34, () => ({ f: range(420, 1100), d: range(0.006, 0.018), a: 0.26 * uni(), ch: 0.9, p: bi() * 0.9 })),
          );
        },
        -11,
      ),
    1,
    0.9,
    { loop: 1 },
  ],
};
function drop(v = Math.floor(uni() * 4)) {
  const f = [780, 1040, 620, 1310][v] * range(0.94, 1.06);
  return sine(0.11, xseg(0, f, 0.03, f * 0.86, 0.1, f * 1.7))
    .env(t => sat(t / 0.0015) * Math.exp(-t * 46))
    .add(noise(0.008).hp(2200).perc(0.0003, 0.002), 0, 0.3);
}
function whumpf(f, d) {
  return sine(d * 2, t => f * (1 + 0.8 * Math.exp(-t * 16)))
    .env(t => sat(t / 0.008) * Math.exp(-t / (d * 0.4)))
    .add(
      pink(d)
        .lp(420)
        .env(sseg(0, 0, 0.02, 1, d, 0)),
      0,
      0.6,
    );
}
function small(m, mix = 0.12) {
  return m.verb({ mix, t60: 0.5, size: 0.55, damp: 2800, pre: 0.006 });
}

/** Render one place sound. Returns [L, R?] at SR. */
export function renderPlace(name, variant = 0) {
  let h = 7;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) | 0;
  seed(h + variant * 7919);
  return SOUNDS[name][0](variant);
}

/**
 * beds: [sound, gain]. more: beds that only sound on some stretches of the road, see along.js. also: single sounds to have ready for it. spots: [sound, shortest gap, longest gap (s), gain]. reverb: how much every car and hit rings here. wet: the road.
 */
export const PLACES = {
  pwani: {
    reverb: 0.03,
    wet: 0,
    beds: [
      ['waves', 0.55],
      ['palms', 0.32],
    ],
    more: [['walla', 0.75]],
    spots: [
      ['gull', 4, 12, 0.42],
      ['seller', 24, 55, 0.26],
      ['bike', 26, 60, 0.2],
      ['pennant', 30, 80, 0.3],
    ],
  },
  nyika: {
    reverb: 0.02,
    wet: 0,
    beds: [
      ['grass', 0.5],
      ['insects', 0.55],
    ],
    more: [
      ['herd', 0.8],
      ['rails', 2],
    ],
    also: ['trainhorn'],
    spots: [
      ['dove', 9, 22, 0.3],
      ['starling', 6, 16, 0.22],
      ['hornbill', 18, 40, 0.26],
      ['lion', 50, 120, 0.3],
      ['pennant', 50, 120, 0.3],
    ],
  },
  jiji: {
    reverb: 0.12,
    wet: 0.55,
    beds: [
      ['city', 0.5],
      ['gutter', 1.1],
    ],
    more: [['walla', 0.75]],
    spots: [
      ['hoot', 7, 18, 0.26],
      ['passing', 14, 34, 0.3],
      ['tout', 20, 44, 0.22],
      ['drip', 1.5, 6, 0.3],
    ],
  },
  ziwa: {
    reverb: 0.06,
    wet: 0,
    beds: [
      ['lapping', 0.5],
      ['flock', 1.1],
    ],
    more: [
      ['insects', 0.6],
      ['steam', 0.75],
    ],
    spots: [
      ['fumarole', 7, 18, 0.32],
      ['eagle', 22, 50, 0.3],
      ['passover', 12, 28, 0.32],
      ['plop', 4, 12, 0.26],
    ],
  },
  moto: {
    reverb: 0.2,
    wet: 0.1,
    beds: [
      ['magma', 0.6],
      ['cinders', 1],
    ],
    more: [
      ['turbine', 0.5],
      ['steam', 0.75],
      ['walla', 0.7],
    ],
    spots: [
      ['farthunder', 9, 22, 0.5],
      ['vent', 7, 17, 0.32],
      ['rocks', 15, 36, 0.3],
      ['pipe', 12, 30, 0.22],
    ],
  },
  kilele: {
    reverb: 0.1,
    wet: 0,
    beds: [['thinwind', 0.55]],
    more: [
      ['campfire', 1.9],
      ['walla', 0.5],
    ],
    spots: [
      ['icecreak', 8, 22, 0.3],
      ['lakeice', 14, 34, 0.3],
      ['snowslip', 18, 44, 0.3],
      ['pennant', 10, 26, 0.3],
    ],
  },
  nyota: {
    reverb: 0.22,
    wet: 0,
    beds: [['aether', 0.5]],
    also: ['glow', 'lantern', 'walker', 'greatlamp'],
    spots: [
      ['starbell', 2.5, 8, 0.3],
      ['shooting', 9, 22, 0.3],
      ['wingfar', 26, 60, 0.34],
    ],
  },
  garage: {
    reverb: 0.1,
    wet: 0,
    beds: [['room', 0.6]],
    spots: [
      ['ratchet', 7, 18, 0.3],
      ['spanner', 16, 40, 0.24],
      ['hammer', 14, 34, 0.24],
      ['airline', 16, 40, 0.22],
      ['radio', 16, 34, 0.3],
      ['cockerel', 40, 110, 0.22],
    ],
  },
};
/** 'jiji-rain', 'pwani:sunset' and so on fall back to the place itself. */
export const placeOf = id => (id == null ? null : PLACES[id] ? id : PLACES[String(id).split(/[^a-z]/i)[0]] ? String(id).split(/[^a-z]/i)[0] : null);

/** Plays places. host: { ctx, out, close, get(name, variant) -> Promise<AudioBuffer>, gain(name), rate(name) }. What stands beside the road goes to `close`, which does not fade as you speed up. */
export class Ambience {
  constructor(host) {
    this.h = host;
    this.place = null;
    this.part = null;
    this.cur = null;
    this.sky = null;
  }
  /** Cross-fade to a place, or to nothing. */
  go(id, fade = 1.5) {
    const place = placeOf(id);
    if (place === this.place) return;
    this.place = place;
    this.part = null;
    this.drop(this.cur, fade);
    this.cur = null;
    if (!place) return;
    const { ctx } = this.h,
      P = PLACES[place],
      L = (this.cur = this.layer(fade));
    for (const [n, g] of P.beds) this.bed(L, n, g);
    for (const [n, g] of P.more || []) this.bed(L, n, g, 0);
    L.spots = P.spots.map(s => ({ s, k: 1, at: ctx.currentTime + 0.8 + uni01() * s[2] * 0.6, v: Math.floor(uni01() * 8) }));
  }
  layer(fade) {
    const { ctx, out, close = out } = this.h,
      t = ctx.currentTime,
      G = to => {
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(1, t + Math.max(0.05, fade));
        g.connect(to);
        return g;
      };
    return { g: G(out), near: G(close), src: [], beds: [], live: true, spots: null };
  }
  /** One layer. rest: how loud it is where the road says nothing about it, 0 for those that belong to one stretch only. */
  async bed(L, name, gain, rest = 1) {
    const { ctx } = this.h,
      b = await this.h.get(name, 0).catch(() => null);
    if (!b || !L.live) return;
    const s = ctx.createBufferSource(),
      g = ctx.createGain(),
      t = ctx.currentTime;
    s.buffer = b;
    s.loop = true;
    s.playbackRate.value = this.h.rate(name);
    g.gain.setValueAtTime(0, t);
    s.connect(g);
    let tail = g,
      pan = null;
    if (ctx.createStereoPanner) {
      tail = pan = ctx.createStereoPanner();
      g.connect(pan);
    }
    tail.connect(rest ? L.g : L.near);
    s.start(t, uni01() * b.duration);
    L.src.push(s);
    const q = { name, g: g.gain, pan: pan?.pan, full: gain * this.h.gain(name), rest, now: 0, side: 0 };
    L.beds.push(q);
    this.level(q, 0.25);
  }
  /** Bring a layer to where the present stretch of road wants it. */
  level(q, tc) {
    const w = this.part?.beds[q.name],
      k = w === undefined ? q.rest : w.length ? w[0] : w,
      side = w?.length ? w[1] : 0,
      t = this.h.ctx.currentTime;
    if (k !== q.now) {
      q.now = k;
      q.g.cancelScheduledValues(t);
      q.g.setTargetAtTime(k * q.full, t, tc);
    }
    if (side !== q.side && q.pan) {
      q.side = side;
      q.pan.setTargetAtTime(side, t, 0.5);
    }
  }
  /** The player has come to another stretch of the road: some things are closer now, others fall behind. */
  scene(part) {
    this.part = part;
    const L = this.cur;
    if (!L) return;
    for (const q of L.beds) this.level(q, 0.4);
    if (L.spots)
      for (const q of L.spots) {
        const k = part?.spots[q.s[0]] ?? 1,
          t = this.h.ctx.currentTime;
        if (k > q.k) q.at = Math.min(q.at, t + (0.3 + uni01() * q.s[2] * 0.6) / k);
        q.k = k;
      }
  }
  drop(L, fade) {
    if (!L) return;
    const { ctx } = this.h,
      t = ctx.currentTime,
      f = Math.max(0.05, fade);
    L.live = false;
    for (const g of [L.g, L.near]) {
      g.gain.cancelScheduledValues(t);
      g.gain.setTargetAtTime(0, t, f / 3.5);
    }
    for (const s of L.src)
      try {
        s.stop(t + f * 1.6);
      } catch {
        /* never started */
      }
    setTimeout(
      () => {
        L.g.disconnect();
        L.near.disconnect();
      },
      f * 1700 + 200,
    );
  }
  /** Rain and other weather, over whatever is playing. */
  weather(kind, amount = 0, fade = 2) {
    const name = kind === 'rain' ? 'rain' : null,
      a = name ? amount : 0;
    if (this.sky && (!a || this.sky.name !== name)) {
      this.drop(this.sky, fade);
      this.sky = null;
    }
    if (!a) return;
    if (!this.sky) {
      this.sky = this.layer(fade);
      this.sky.name = name;
      this.bed(this.sky, name, 1);
    }
    const t = this.h.ctx.currentTime;
    this.sky.g.gain.cancelScheduledValues(t);
    this.sky.g.gain.setTargetAtTime(a, t, fade / 3);
  }
  /** Called a few times a second: throw in whatever is due. */
  tick() {
    const L = this.cur;
    if (!L?.spots) return;
    const { ctx } = this.h,
      t = ctx.currentTime;
    for (const q of L.spots) {
      if (t < q.at) continue;
      const [name, lo, hi, gain] = q.s;
      q.at = t + (lo + (hi - lo) * uni01()) / Math.max(q.k, 0.2);
      if (!q.k) continue;
      q.v++;
      this.spot(L, name, gain, q.v);
    }
  }
  async spot(L, name, gain, v) {
    const { ctx } = this.h,
      n = SOUNDS[name][1],
      b = await this.h.get(name, v % n).catch(() => null);
    if (!b || !L.live || ctx.state !== 'running') return;
    const d = Math.pow(uni01(), 0.8),
      s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    s.buffer = b;
    s.playbackRate.value = this.h.rate(name) * (SOUNDS[name][3]?.key ? 1 : 0.95 + 0.1 * uni01());
    f.type = 'lowpass';
    f.frequency.value = 7500 * Math.pow(0.24, d);
    g.gain.value = gain * this.h.gain(name) * (1 - 0.72 * d);
    s.connect(f).connect(g);
    let tail = g;
    if (ctx.createStereoPanner) {
      tail = ctx.createStereoPanner();
      tail.pan.value = (uni01() * 2 - 1) * 0.85;
      g.connect(tail);
    }
    tail.connect(L.g);
    s.start();
    s.onended = () => {
      tail.disconnect();
      g.disconnect();
    };
  }
  /** every sound a place needs, for rendering ahead of time */
  static needs(id) {
    const p = PLACES[placeOf(id)];
    return p ? [...[...p.beds, ...(p.more || []), ...p.spots].map(x => x[0]), ...(p.also || [])] : [];
  }
}
const uni01 = () => Math.random();
