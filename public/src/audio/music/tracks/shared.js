// THE SUNBIRD THEME, and the two stems every race track shares: the theme at racing speed over the current drums, and the rising drift texture.
//
// The motif is scale steps 5 1' 2' 5' 3' (short short long, short long): "Tur-bo Daaash, Sun-biiird". The full theme is eight bars:
//     5 1' | 2' - - 5' | 3' - - (2' 1') | 6 - - 1' | 5 - - (5 1') | 2' - - 5' | 6' - - (5' 3') | 2' - 3' - | 1' - - -
// Everywhere else the motif is quoted, hidden or cut short. Only when the egg hatches is it heard whole, slow, and resolved IV to I: the "amen" cadence, a blessing.
// The tonics of the first five worlds spell it too: Pwani G, Nyika C, Jiji D, Ziwa G, Moto E. The climb is the tune.
import { pcOf } from '../notation.js';

const N = ['c', 'c#', 'd', 'eb', 'e', 'f', 'f#', 'g', 'ab', 'a', 'bb', 'b'],
  U = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
/** Transpose every chord symbol in a progression written in C. */
export const moveChords = (s, key) => {
  const k = pcOf(key);
  return s.replace(/[A-G](#|b)?(?=[^A-Za-z]|m|sus|add|maj|dim|aug|lyd|$)/g, x => U[(pcOf(x) + k) % 12]);
};
/** Semitones from C to the nearest octave of a key, between -5 and +6. */
export const shift = key => {
  const k = pcOf(key);
  return k > 6 ? k - 12 : k;
};
export const THEME_CHORDS = 'Fadd9 C/E | Dm7 Gsus4:4 G:4 | Am7 D/F# | F/G C',
  THEME_CHORDS_12 = 'Fadd9 C/E | Dm7 Gsus4:3 G:3 | Am7 D/F# | F/G C';

/** The theme over the running drums, in the key of the track. feel 16: straight or half-time fours. feel 12: rolling six-eight. */
export function sunbirdStem(key, feel = 16, { bassLo = 33, db = 0, place = 'plate' } = {}) {
  const t = shift(key),
    s = feel === 12,
    m = s
      ? 'd5:5 g5 e5:4 d5 c5 | a4:5 c5 g4:4 g4 c5 | d5:5 g5 a5:4 g5 e5 | d5:3 e5:3 c5:4 g4 c5'
      : 'd5:6 g5:2 e5:6 d5 c5 | a4:6 c5:2 g4:6 g4 c5 | d5:6 g5:2 a5:6 g5 e5 | d5:5 e5:3 c5:6 g4 c5',
    ch = moveChords(s ? THEME_CHORDS_12 : THEME_CHORDS, key);
  return {
    bars: 4,
    db,
    chords: { A: ch },
    fx: {
      place,
      eq: [
        ['hp', 34, 0.7],
        ['peak', 320, 0.9, -2],
      ],
      limit: -5,
      mono: 140,
    },
    parts: [
      { name: 'theme', inst: 'lead', lu: -18.5, tr: t, rev: 0.26, echo: 0.16, o: { bright: 0.75 }, play: m, vel: 1 },
      { name: 'theme high', inst: 'glock', lu: -29, tr: t + 12, rev: 0.4, pan: 0.25, play: m },
      {
        name: 'horns',
        inst: 'brass',
        lu: -24,
        rev: 0.22,
        gate: 0.8,
        voice: { lo: 53, hi: 70, n: 3 },
        len: s ? 3 : 4,
        comp: s ? 'x..x.xx..x.x' : 'x..x..x.x..x..x.',
      },
      { name: 'choir', inst: 'choir', lu: -22, rev: 0.4, pad: true, voice: { lo: 55, hi: 76, n: 4 }, o: { att: 0.06, rel: 0.3 } },
      { name: 'strings', inst: 'strings', lu: -25, rev: 0.3, tr: 12, pad: true, voice: { lo: 58, hi: 74, n: 3 }, o: { att: 0.05, rel: 0.25 } },
      {
        name: 'bass',
        inst: 'synthbass',
        lu: -20.5,
        lo: bassLo,
        gate: 0.7,
        o: { cut: 380, env: 1500, sub: 0.7 },
        play: s ? '1:2 1 1:2 5? 1:2 1 1:2 8? | % | % | %' : '1:2 1 1 1:2 8 1 1:2 1 1 1:2 8 5 | % | % | %',
      },
      {
        name: 'gold',
        kit: { crash: { lu: -28 }, riser: { lu: -30, dur: 1.1 }, tamb: { lu: -34, pan: 0.3 } },
        rev: 0.1,
        play: {
          crash: s ? 'X...........|............|x...........|............' : 'X...............|................|x...............|................',
          riser: s ? '............|............|............|.....x......' : '................|................|................|......x.........',
          tamb: s ? 'x45x45x45x45' : 'x4x4x4x4x4x4x4x4',
        },
      },
    ],
  };
}

/** Drift: a run up the scale that never arrives. Three octaves play at once and fade in at the bottom as they fade out at the top. */
export function driftStem(key, feel = 16, { db = 0 } = {}) {
  const t = shift(key),
    s = feel === 12,
    steps = s ? [0, 4, 7] : [0, 4, 7, 9],
    n = feel * 2,
    bar = [];
  const run = oct => {
    let o = '';
    for (let k = 0; k < n; k++) {
      const up = steps[k % steps.length],
        p = 48 + oct * 12 + up,
        v = Math.exp(-(((p - 69) / 10.5) ** 2));
      o += `${N[p % 12]}${Math.floor(p / 12) - 1}@${Math.max(0.06, 1 + Math.log10(Math.max(0.05, v)) * 0.9).toFixed(2)} `;
      if (k === feel - 1) o += '| ';
    }
    return o;
  };
  return {
    bars: 2,
    db,
    fx: { place: 'plate', limit: -8 },
    parts: [0, 1, 2, 3].map(o => ({
      name: 'rise ' + o,
      inst: o === 3 ? 'glock' : 'marimba',
      lu: [-26, -25, -26, -33][o],
      tr: t,
      rev: 0.3,
      echo: 0.12,
      pan: [-0.35, 0.35, -0.15, 0.2][o],
      human: [0.002, 0.03],
      o: o === 3 ? { long: 0.4 } : {},
      play: run(o),
    })),
  };
}
