// What each car says when you press H. Every one is its animal first and a horn second: short, cheerful, and different enough to know who is behind you.
import {
  TAU,
  Mix,
  Sig,
  noise,
  brown,
  saw,
  pulse,
  sine,
  tri,
  bell,
  wing,
  glottis,
  throat,
  drift,
  xseg,
  sseg,
  lerp,
  mtof,
  sat,
  smooth,
  uni,
  range,
} from './synth.js';

/** A reed and a brass bell: the body of a real horn. bend: how far each note scoops up into place, d: how fast. */
const reed = (
  sec,
  notes,
  {
    top = 3300,
    bend = 0.03,
    d = 60,
    body = [
      [900, 1.8, 0.7],
      [1900, 2, 0.6],
    ],
  } = {},
) => {
  const s = new Sig(sec);
  for (const q of notes)
    s.add(saw(sec, t => mtof(q) * (1 - bend * Math.exp(-t * d))).add(pulse(sec, mtof(q) * 1.006, 0.25), 0, 0.6), 0, Math.pow(notes.length, -0.7));
  return s
    .lp(top)
    .ring(body, 0.6)
    .env(sseg(0, 0, 0.012, 1, sec - 0.07, 0.95, sec, 0));
};
/** Air through big nostrils. */
const snort = (sec, f, rate) =>
  noise(sec)
    .bp(f, 1.1)
    .env(t => (0.45 + 0.55 * Math.sin(TAU * rate * t) ** 2) * Math.min(1, t / 0.02) * Math.pow(Math.max(0, 1 - t / sec), 1.4));

export const HORNS = {
  // a whinny: up in one breath, then down the stairs, and the lips at the end
  'horn:farasi': [
    v => {
      const T = 1.18,
        up = v ? 1.09 : 1,
        f = xseg(0, 470 * up, 0.1, 1090 * up, 0.28, 1150 * up, 0.72, 800, 1.02, 470, T, 380),
        w = t => 1 + 0.115 * smooth(0.1, 0.4, t) * Math.sin(TAU * (12.6 - 3.2 * t) * t),
        m = new Mix(2);
      const s = glottis(T, t => f(t) * w(t), { press: 0.85, breath: 0.16 })
        .add(
          saw(T, t => f(t) * w(t) * 0.5),
          0,
          0.34,
        )
        .ring(
          [
            [t => 760 + 0.28 * f(t), 2, 1.1],
            [1720, 2.4, 0.8],
            [2950, 2.6, 0.5],
          ],
          0.3,
        )
        .sat(1.7)
        .lp(5200)
        .env(sseg(0, 0, 0.05, 1, 0.7, 0.9, T, 0));
      return m
        .add(s, { g: 0.8 })
        .add(snort(0.42, 560, 13), { at: T - 0.1, g: 0.5 })
        .verb({ mix: 0.1, t60: 0.9 })
        .out(-10);
    },
    2,
    1,
  ],
  // an impala is all ankles: two quick bright notes
  'horn:swala': [
    () => {
      const m = new Mix(0.9);
      [
        [0, 81, 0.075],
        [0.115, 86, 0.13],
      ].forEach(([t, q, d]) =>
        m.add(
          reed(d + 0.05, [q], {
            top: 5200,
            bend: 0.12,
            d: 90,
            body: [
              [1500, 1.8, 0.7],
              [3100, 2.2, 0.5],
            ],
          }).add(tri(d + 0.05, mtof(q)), 0, 0.5),
          { at: t, g: 0.5 },
        ),
      );
      return m.verb({ mix: 0.1, t60: 0.7 }).out(-9.5);
    },
    1,
    1,
    { key: 1 },
  ],
  // two tonnes, and a cold
  'horn:kifaru': [
    () => {
      const T = 0.86,
        a = drift(30, 2),
        m = new Mix(1.9),
        s = reed(T, [38, 45, 50], {
          top: 1500,
          bend: 0.12,
          d: 16,
          body: [
            [190, 1.5, 0.8],
            [430, 2, 0.8],
            [980, 2, 0.45],
          ],
        })
          .env(t => 1 - 0.3 * smooth(0.35, 0.8, t) * (0.5 + 0.5 * Math.sin(TAU * 27 * t)) + 0.1 * a(t))
          .sat(2.1);
      return m
        .add(s, { g: 0.9 })
        .add(
          brown(T)
            .lp(150)
            .env(sseg(0, 0, 0.05, 1, T, 0)),
          { g: 0.5 },
        )
        .add(snort(0.34, 380, 17), { at: T + 0.1, g: 0.75 })
        .add(snort(0.2, 470, 21), { at: T + 0.36, g: 0.4 })
        .verb({ mix: 0.1, t60: 1 })
        .out(-8);
    },
    1,
    1,
    { key: 1 },
  ],
  // the trumpet, held in one breath
  'horn:tembo': [
    v => {
      const T = v ? 0.82 : 1.14,
        f = v ? xseg(0, 300, 0.1, 560, 0.5, 620, T, 420) : xseg(0, 250, 0.12, 520, 0.5, 610, 0.85, 560, T, 330),
        r = drift(38, 3),
        w = drift(5, 3);
      const s = saw(T, t => f(t) * (1 + 0.02 * r(t) + 0.014 * w(t)))
        .add(
          glottis(T, t => f(t) * 0.5, { press: 0.9, breath: 0.25 }),
          0,
          1.2,
        )
        .env(t => 1 + 0.35 * r(t + 1))
        .ring(
          [
            [t => 640 + 0.35 * f(t), 2.2, 1.4],
            [t => 1250 + 0.5 * f(t), 2.6, 1.3],
            [2500, 2.4, 0.7],
          ],
          0.22,
        )
        .sat(2.4, 0.12)
        .lp(4100)
        .env(sseg(0, 0, 0.05, 1, T - 0.3, 0.85, T, 0));
      return new Mix(2.2)
        .add(s, { g: 0.8 })
        .add(
          noise(T)
            .bp(t => 900 + f(t), 1.3)
            .env(sseg(0, 0, 0.08, 1, T, 0)),
          { g: 0.28 },
        )
        .verb({ mix: 0.16, t60: 1.3, damp: 2800 })
        .out(-9);
    },
    2,
    1,
  ],
  // cheetahs cannot roar. They purr, and then they chirp, like birds
  'horn:duma': [
    () => {
      const m = new Mix(1.7),
        P = 0.66,
        purr = glottis(P, t => lerp(23, 37, t / P), { press: 0.92, breath: 0.22, jitter: 0.05 })
          .ring(
            [
              [150, 1.6, 1],
              [380, 1.8, 0.9],
              [820, 2, 0.5],
              [1700, 2, 0.2],
            ],
            0.3,
          )
          .lp(2300)
          .sat(2.2)
          .env(sseg(0, 0, 0.16, 1, P - 0.08, 1, P, 0));
      m.add(purr, { g: 1.1 });
      [
        [0.62, 1],
        [0.84, 1.13],
      ].forEach(([t, k]) =>
        m.add(
          tri(0.17, xseg(0, 900 * k, 0.045, 1760 * k, 0.1, 1620 * k, 0.17, 980 * k))
            .add(noise(0.17).bp(2100, 1.5), 0, 0.12)
            .env(sseg(0, 0, 0.02, 1, 0.1, 0.8, 0.17, 0)),
          { at: t, g: 0.5 },
        ),
      );
      return m.verb({ mix: 0.14, t60: 0.9 }).out(-7);
    },
    1,
    1,
  ],
  // the matatu calls its passengers: four pipes, always the same tune
  'horn:nganya': [
    () => {
      const m = new Mix(1.7);
      [
        [0, 74, 0.085],
        [0.115, 78, 0.085],
        [0.23, 81, 0.085],
        [0.345, 86, 0.17],
        [0.56, 81, 0.085],
        [0.675, 86, 0.36],
      ].forEach(([t, q, d]) => m.add(reed(d + 0.08, [q]), { at: t, g: 0.42 }));
      return m.verb({ mix: 0.13, t60: 1.1 }).out(-9.5);
    },
    1,
    1,
    { key: 1 },
  ],
  // a flamingo with opinions
  'horn:heroe': [
    v => {
      const m = new Mix(1.1),
        hz = v ? [350, 395, 330] : [390, 330];
      hz.forEach((h, i) => {
        const d = i ? 0.19 : 0.14;
        m.add(
          throat(
            glottis(d, xseg(0, h * 0.82, 0.035, h * 1.12, d, h * 0.9), { press: 0.95, breath: 0.14, jitter: 0.03 }).add(saw(d, h), 0, 0.3),
            () => [650, 1240, 2500, 3400],
            { size: 1.04, q: 0.8 },
          )
            .sat(1.8)
            .env(sseg(0, 0, 0.015, 1, d - 0.06, 0.85, d, 0)),
          { at: i * 0.2, g: 1 },
        );
      });
      return m.verb({ mix: 0.1, t60: 0.8 }).out(-10);
    },
    2,
    1,
  ],
  // not quite a horn: something breathing in, and gone
  'horn:kivuli': [
    () => {
      const T = 1.15,
        m = new Mix(2.2),
        dip = xseg(0, 1.03, 0.8, 1, T, 0.8),
        env = t => Math.pow(sat(t / 0.82), 1.7) * (1 - smooth(0.86, T, t));
      [
        [50, -0.5],
        [57, 0.5],
        [61, -0.25],
        [69, 0.3],
      ].forEach(([q, p], i) =>
        m.add(
          sine(T, t => mtof(q) * dip(t) * (1 + 0.004 * Math.sin(TAU * (3 + i) * t)))
            .add(saw(T, t => mtof(q) * 1.005 * dip(t)).lp(xseg(0, 260, 0.82, 1900, T, 300), 1.1), 0, 0.4)
            .env(t => env(t) * (0.72 + 0.28 * Math.sin(TAU * lerp(5, 13, t / T) * t + i))),
          { g: 0.4, pan: p },
        ),
      );
      return m
        .add(
          bell(85, { sec: 0.85, hard: 0.5 })
            .reverse()
            .env(sseg(0, 0, 0.8, 1, 0.85, 0)),
          { g: 0.22 },
        )
        .add(wing(0.4, 300), { at: 0.78, g: 0.6 })
        .verb({ mix: 0.24, t60: 1.7 })
        .out(-8.5);
    },
    1,
    1,
    { key: 1 },
  ],
  // it is a very small horn
  'horn:yai': [
    v => {
      const m = new Mix(0.95),
        n = v ? 2 : 3;
      for (let i = 0; i < n; i++) {
        const k = range(0.96, 1.05) * (i === n - 1 ? 1.07 : 1),
          d = range(0.07, 0.09);
        m.add(
          sine(d, xseg(0, 2500 * k, 0.022, 4150 * k, d, 2750 * k))
            .add(sine(d, xseg(0, 5000 * k, 0.022, 8300 * k, d, 5500 * k)), 0, 0.16)
            .env(sseg(0, 0, 0.008, 1, d * 0.6, 0.7, d, 0)),
          { at: i * 0.145 + uni() * 0.01, g: 0.5, pan: (i - 1) * 0.12 },
        );
      }
      return m.verb({ mix: 0.12, t60: 0.7 }).out(-13);
    },
    2,
    1,
  ],
};
