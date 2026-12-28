// The light of the summit. Night, the slow sunrise of the last race, and the morning after.
import { ATMOSPHERES } from '../../render/sky.js';

/** A direction from a compass bearing (degrees, 0 = down the start straight, + = to the right) and a height above the horizon. */
const toward = (bearing, up) => {
  const a = (bearing * Math.PI) / 180,
    u = (up * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(u), Math.sin(u), -Math.cos(a) * Math.cos(u)];
};

// The moon hangs over the end of the ridge at night. The sun comes up almost in the same place: seen from the ridge it
// rises behind the Eye, stands in the window on the second lap and over it on the last.
export const MOON = 17;
export const SUN = 20;

const moonlit = {
  ...ATMOSPHERES.kilele,
  sunDir: toward(MOON, 30),
  moon: { dir: toward(MOON, 17), size: 5, color: '#eef4ff', intensity: 1.7 },
  sun: { color: '#a8caff', intensity: 1.7 },
  ambient: { sky: '#3f66a4', ground: '#2f4a72', intensity: 0.85 },
};

/** Two in the morning: deep blue, every star there is, snow that seems to hold its own light. */
export const NIGHT = moonlit;

/** The hour before: still night, every star out, but somebody has opened a door in the east. */
const BEFORE = {
  ...moonlit,
  zenith: '#050b22',
  mid: '#142a5c',
  horizon: '#4f5a94',
  ground: '#1a2a4a',
  sunGlow: '#e8877c',
  glow: [7, 0.26, 60, 0.12],
  sunDir: toward(SUN, 9),
  sun: { color: '#b4b8f4', intensity: 1.35 },
  ambient: { sky: '#4a6aa8', ground: '#3a4c78', intensity: 0.85 },
  stars: 1,
  milkyway: 0.85,
  night: 0.85,
};

/** The line of the horizon catches. Stars go out one by one. */
const FIRST_LIGHT = {
  ...ATMOSPHERES.kileleDawn,
  zenith: '#10285a',
  mid: '#5b5f9c',
  horizon: '#ff8a68',
  ground: '#46547c',
  sunGlow: '#ff7a4c',
  sunDir: toward(SUN, 2.5),
  disc: { size: 2.6, color: '#ff9a62', intensity: 2 },
  moon: { dir: toward(MOON - 60, 24), size: 4, color: '#eef4ff', intensity: 0.3 },
  sun: { color: '#ff8e74', intensity: 1.9, dir: toward(SUN, 8) },
  ambient: { sky: '#6676b8', ground: '#6a5f8c', intensity: 0.85 },
  stars: 0.45,
  milkyway: 0.2,
  night: 0.45,
};

/** The sun stands on the cloud. Everything that was blue is pink. */
const ALPENGLOW = {
  ...ATMOSPHERES.kileleDawn,
  zenith: '#2a55a0',
  mid: '#c98aa8',
  horizon: '#ffa884',
  ground: '#8a7898',
  sunGlow: '#ff9058',
  glow: [3.4, 0.42, 42, 0.7],
  sunDir: toward(SUN, 5.5),
  disc: { size: 3.4, color: '#ffd08c', intensity: 9 },
  moon: null,
  clouds: { cover: 0.36, scale: 0.85, speed: 0.8, lit: '#ffb48c', shade: '#6a5c96', soft: 0.2, streak: 0.5, height: 0.35 },
  sun: { color: '#ff9c6e', intensity: 3.6, dir: toward(SUN, 11) },
  ambient: { sky: '#8c98d8', ground: '#c08a94', intensity: 0.85 },
  grade: { contrast: 1.07, saturation: 1.12, warmth: 0.03, tint: 0.05, vignette: 0.24, grain: 0.1 },
  bloom: { threshold: 0.88, strength: 0.4, radius: 0.65 },
  rays: 0.75,
  stars: 0.06,
  milkyway: 0,
  night: 0.15,
};

/** The last lap: pink and gold snow over a burning sea of cloud. */
const GLORY = {
  ...ATMOSPHERES.kileleSunrise,
  zenith: '#3a78c8',
  mid: '#f09cac',
  horizon: '#ffbe92',
  ground: '#c09aa4',
  sunGlow: '#ffa858',
  glow: [3, 0.46, 40, 0.9],
  sunDir: toward(SUN, 9),
  disc: { size: 3.8, color: '#ffe6a8', intensity: 14 },
  sun: { color: '#ffb074', intensity: 4.7, dir: toward(SUN, 14) },
  ambient: { sky: '#a4b0ec', ground: '#dca094', intensity: 0.82 },
  rays: 0.85,
  stars: 0,
  night: 0,
};

export const variants = {
  night: { lights: 0.8, atmosphere: NIGHT, weather: ['snow', 0.5], music: 'kilele', ambience: 'kilele' },
  sunrise: {
    lights: 0.5,
    atmosphere: BEFORE,
    weather: ['snow', 0.3],
    music: 'kilele',
    ambience: 'kilele',
    // Three laps. Each stage starts early enough to be finished before the best places to see it.
    stages: [
      { at: 0.06, atmosphere: FIRST_LIGHT, seconds: 38 },
      { at: 0.36, atmosphere: ALPENGLOW, seconds: 34, lights: 0.25, say: 'sunrise' },
      { at: 0.63, atmosphere: GLORY, seconds: 14, lights: 0.1 },
    ],
  },
  // The morning after. These numbers are the lead's: leave them alone.
  hatched: {
    atmosphere: {
      zenith: '#1f5cb8',
      mid: '#86bdea',
      horizon: '#ffdca4',
      ground: '#7d8fb8',
      sunGlow: '#ffc45a',
      sunDir: [0.8, 0.24, -0.45],
      sun: { color: '#ffe0ae', intensity: 3.4 },
      ambient: { sky: '#8fb4e6', ground: '#8a90b0', intensity: 0.95 },
      fog: { density: 0.0007 },
      exposure: 0.92,
      night: 0,
      snow: 0.7,
    },
  },
};
/** For the tools: the light of one stage on its own, so that it can be looked at without driving there. */
export const STAGES = { before: BEFORE, first: FIRST_LIGHT, alpenglow: ALPENGLOW, glory: GLORY };
