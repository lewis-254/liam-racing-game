// The sky: gradient, sun, moon, stars, Milky Way and clouds, plus the starting light for all seven worlds (ATMOSPHERES).
// Clouds are real volumes, marched and lit by the sun into a dome-shaped map a few tiles per frame, then drifted and cross-faded.
// So they look like clouds and cost the frame almost nothing: every screen pixel only reads the map.
import * as THREE from 'three';
import { G, GLSL_SKY, GLSL_NOISE } from './shared.js';
import { quality } from '../core/quality.js';
import { Passes, pass } from './post.js';

// ---- atmosphere presets -------------------------------------------------------------------------------------------------
/** Starting looks. Copy one, change what you need: { ...ATMOSPHERES.nyika, exposure: 1.1 }. See docs/CONTRACTS.md for the fields.
 *  World variants: pwani morning = pwani, sunset = pwaniSunset. nyika golden = nyika, storm = nyikaStorm. jiji rain = jiji, neon = jijiNeon. ziwa dawn = ziwa, mist = ziwaMist.
 *  moto dusk = moto, storm = motoStorm. kilele night = kilele, sunrise = kileleDawn, hatched = kileleSunrise. nyota stars = nyota.
 *  below (0..1) goes on with the sky under the horizon instead of the ground colour: for a road that floats.
 *  They are staged for a road that runs toward -Z. On a real track use turned('pwani', yaw) so that the light stands where the best straight is heading.
 *  clouds.height is how tall they build (0 flat sheets, 1 towers); streak draws them out along the wind into cirrus; soft 0 is crisp cumulus, 1 is mist. */
export const ATMOSPHERES = {
  // Bright early morning on the coast: clean blue, warm low light, fair-weather cumulus out to sea.
  pwani: {
    zenith: '#1766be',
    mid: '#5fbde2',
    horizon: '#fdeccd',
    ground: '#9fb9b4',
    sunGlow: '#ffd79a',
    band: [0.17, 0.74],
    glow: [5, 0.24, 60, 0.55],
    sunDir: [0.62, 0.36, -0.7],
    disc: { size: 2.4, color: '#fff0cf', intensity: 14 },
    clouds: { cover: 0.36, scale: 1, speed: 1, lit: '#fff7ea', shade: '#9dbbdc', soft: 0.12, streak: 0.1, height: 0.55 },
    sun: { color: '#ffe3b4', intensity: 4.3 },
    ambient: { sky: '#b9ddf6', ground: '#c9b48a', intensity: 0.8 },
    env: 0.9,
    fog: { density: 0.00075, base: 0, falloff: 0.006 },
    exposure: 1,
    grade: { contrast: 1.08, saturation: 1.1, warmth: 0.06, vignette: 0.2, grain: 0.08 },
    bloom: { threshold: 0.95, strength: 0.24, radius: 0.5 },
    rays: 0.3,
    haze: 0.15,
  },
  // The same coast at the end of the day: coral cloud, a violet ceiling, gold on the water.
  pwaniSunset: {
    zenith: '#36509e',
    mid: '#dd8590',
    horizon: '#ffc27a',
    ground: '#8a6a78',
    sunGlow: '#ff8f4e',
    band: [0.13, 0.62],
    glow: [4, 0.32, 45, 0.65],
    sunDir: [-0.42, 0.14, -0.9],
    disc: { size: 4.6, color: '#ffcf7a', intensity: 8 },
    clouds: { cover: 0.44, scale: 0.95, speed: 0.8, lit: '#ffb58a', shade: '#87589c', soft: 0.15, streak: 0.45, height: 0.45 },
    sun: { color: '#ff9f62', intensity: 4.4 },
    ambient: { sky: '#9a9ad8', ground: '#c07a6a', intensity: 0.75 },
    env: 0.85,
    fog: { density: 0.001, base: 0, falloff: 0.006 },
    exposure: 1,
    grade: { contrast: 1.09, saturation: 1.1, warmth: 0.05, tint: 0.04, vignette: 0.26, grain: 0.12 },
    bloom: { threshold: 0.9, strength: 0.32, radius: 0.65 },
    rays: 0.7,
    haze: 0.15,
  },
  // Golden hour on red earth, a giant sun and long shadows.
  nyika: {
    zenith: '#35568f',
    mid: '#df8f55',
    horizon: '#ffc561',
    ground: '#8a4a2c',
    sunGlow: '#ff9a3c',
    band: [0.15, 0.7],
    glow: [4, 0.28, 40, 0.6],
    sunDir: [-0.46, 0.17, -0.87],
    disc: { size: 6.5, color: '#ffd468', intensity: 6 },
    clouds: { cover: 0.38, scale: 0.9, speed: 0.7, lit: '#ffcf86', shade: '#9a5a80', soft: 0.15, streak: 0.28, height: 0.4 },
    sun: { color: '#ffb05a', intensity: 4.8 },
    ambient: { sky: '#a9a0c8', ground: '#b0603a', intensity: 0.7 },
    env: 0.8,
    fog: { density: 0.0014, base: 0, falloff: 0.01 },
    exposure: 1,
    grade: { contrast: 1.1, saturation: 1.1, warmth: 0.08, vignette: 0.28, grain: 0.14 },
    bloom: { threshold: 0.9, strength: 0.3, radius: 0.6 },
    rays: 0.75,
    haze: 0.55,
  },
  // The wall of dust: the sun a pale coin, everything beyond the next bend gone to ochre.
  nyikaStorm: {
    zenith: '#8a5a34',
    mid: '#c8793c',
    horizon: '#e8a458',
    ground: '#8a4a26',
    sunGlow: '#ffb45a',
    band: [0.2, 0.8],
    glow: [3, 0.35, 25, 0.35],
    sunDir: [-0.4, 0.24, -0.88],
    disc: { size: 4.2, color: '#fff0c8', intensity: 2.6 },
    clouds: { cover: 0.7, scale: 0.7, speed: 3, lit: '#e8a868', shade: '#8a5232', soft: 0.9, streak: 0.7, height: 0.5 },
    sun: { color: '#ffb878', intensity: 2.6 },
    ambient: { sky: '#c89468', ground: '#96502c', intensity: 0.95 },
    env: 0.85,
    fog: { density: 0.0062, base: 0, falloff: 0.018 },
    exposure: 1,
    grade: { contrast: 1.08, saturation: 1.04, warmth: 0.08, vignette: 0.34, grain: 0.22 },
    bloom: { threshold: 0.9, strength: 0.32, radius: 0.75 },
    rays: 0.5,
    haze: 0.3,
  },
  // City night, rain just gone: violet sky lit orange from below by the streets.
  jiji: {
    zenith: '#0a0b2a',
    mid: '#2a1f56',
    horizon: '#8a4a4a',
    ground: '#120d20',
    sunGlow: '#7a86d8',
    band: [0.13, 0.6],
    glow: [5, 0.1, 80, 0.15],
    sunDir: [0.45, 0.62, -0.64],
    disc: { size: 0, color: '#fff', intensity: 0 },
    moon: { dir: [0.45, 0.34, -0.82], size: 3.2, color: '#dfe6ff', intensity: 1.2 },
    clouds: { cover: 0.52, scale: 1.1, speed: 1.2, lit: '#94607c', shade: '#251c4a', soft: 0.35, streak: 0.35, height: 0.45 },
    stars: 0.35,
    milkyway: 0,
    sun: { color: '#8fa0e8', intensity: 0.6 },
    ambient: { sky: '#3d3a78', ground: '#6a3c48', intensity: 0.8 },
    env: 0.9,
    fog: { density: 0.002, base: 0, falloff: 0.012 },
    exposure: 1.15,
    grade: { contrast: 1.08, saturation: 1.12, warmth: -0.04, tint: 0.08, vignette: 0.34, grain: 0.18 },
    bloom: { threshold: 0.85, strength: 0.85, radius: 0.62 },
    rays: 0.15,
    wet: 1,
    night: 1,
    lensRain: 0,
  },
  // The same streets on a clear night: magenta low down, indigo above, the wet road carrying every sign.
  jijiNeon: {
    zenith: '#0c0a34',
    mid: '#3a1c6a',
    horizon: '#c04a86',
    ground: '#180f2c',
    sunGlow: '#ff70c0',
    band: [0.11, 0.56],
    glow: [5, 0.12, 80, 0.15],
    sunDir: [-0.45, 0.62, -0.64],
    disc: { size: 0, color: '#fff', intensity: 0 },
    moon: { dir: [-0.3, 0.3, -0.9], size: 4.2, color: '#ffe9f4', intensity: 1.3 },
    clouds: { cover: 0.3, scale: 1, speed: 0.8, lit: '#c8608c', shade: '#33205e', soft: 0.3, streak: 0.5, height: 0.35 },
    stars: 0.55,
    milkyway: 0,
    sun: { color: '#a8a0ff', intensity: 0.7 },
    ambient: { sky: '#4a3c92', ground: '#7a3a62', intensity: 0.85 },
    env: 0.9,
    fog: { density: 0.0016, base: 0, falloff: 0.012 },
    exposure: 1.15,
    grade: { contrast: 1.08, saturation: 1.14, warmth: -0.03, tint: 0.1, vignette: 0.32, grain: 0.16 },
    bloom: { threshold: 0.85, strength: 0.9, radius: 0.62 },
    rays: 0.15,
    wet: 0.85,
    night: 1,
  },
  // Dawn on the lake: cream and flamingo pink under a pale blue ceiling, everything soft.
  ziwa: {
    zenith: '#6f9fce',
    mid: '#eec4cc',
    horizon: '#ffe8cf',
    ground: '#d8b7ac',
    sunGlow: '#ffb88e',
    band: [0.16, 0.62],
    glow: [3.6, 0.26, 45, 0.5],
    sunDir: [0.35, 0.155, -0.92],
    disc: { size: 4, color: '#ffe6bc', intensity: 6 },
    clouds: { cover: 0.4, scale: 0.8, speed: 0.45, lit: '#fff0e0', shade: '#d59db6', soft: 0.5, streak: 0.55, height: 0.25 },
    sun: { color: '#ffd3a6', intensity: 3.6 },
    ambient: { sky: '#cdd6f0', ground: '#e2b9a8', intensity: 0.85 },
    env: 0.9,
    fog: { density: 0.0026, base: 0, falloff: 0.024 },
    exposure: 1,
    grade: { contrast: 1.05, saturation: 1.1, warmth: 0.02, tint: 0.05, vignette: 0.18, grain: 0.1 },
    bloom: { threshold: 0.85, strength: 0.34, radius: 0.75 },
    rays: 0.55,
    haze: 0.1,
  },
  // Later, inside the mist: silver and shell pink, the sun a soft white coin.
  ziwaMist: {
    zenith: '#86a6c6',
    mid: '#e2c6d2',
    horizon: '#fbe3d4',
    ground: '#cbb6b4',
    sunGlow: '#ffc49e',
    band: [0.2, 0.74],
    glow: [3.4, 0.2, 34, 0.45],
    sunDir: [0.35, 0.22, -0.91],
    disc: { size: 4.4, color: '#fff4e2', intensity: 5 },
    clouds: { cover: 0.52, scale: 0.6, speed: 0.3, lit: '#fff0e6', shade: '#c0a6c4', soft: 0.95, streak: 0.8, height: 0.2 },
    sun: { color: '#ffe2c8', intensity: 2.5 },
    ambient: { sky: '#d2dcf0', ground: '#d8bcb4', intensity: 0.9 },
    env: 0.95,
    fog: { density: 0.007, base: 0, falloff: 0.03 },
    exposure: 0.97,
    grade: { contrast: 1.07, saturation: 1.12, warmth: 0.01, tint: 0.05, vignette: 0.2, grain: 0.1 },
    bloom: { threshold: 0.9, strength: 0.28, radius: 0.8 },
    rays: 0.3,
  },
  // Dusk under a thunderstorm: bruised violet cloud, a furnace strip along the horizon.
  moto: {
    zenith: '#15122c',
    mid: '#4a3668',
    horizon: '#ff7a38',
    ground: '#3a2028',
    sunGlow: '#ff6a2a',
    band: [0.12, 0.52],
    glow: [5, 0.34, 40, 0.4],
    sunDir: [0.55, 0.13, -0.82],
    disc: { size: 0, color: '#ff9a50', intensity: 0 },
    clouds: { cover: 0.84, scale: 1.1, speed: 1.6, lit: '#ee8258', shade: '#30264a', soft: 0.12, streak: 0.1, height: 0.9 },
    sun: { color: '#ff9560', intensity: 2.8 },
    ambient: { sky: '#6a5c9c', ground: '#7a3a2a', intensity: 0.85 },
    env: 0.9,
    fog: { density: 0.002, base: 0, falloff: 0.008 },
    exposure: 1.08,
    grade: { contrast: 1.12, saturation: 1.1, warmth: 0.02, tint: 0.06, vignette: 0.36, grain: 0.18 },
    bloom: { threshold: 0.85, strength: 0.6, radius: 0.62 },
    rays: 0.5,
    haze: 0.6,
    night: 0.35,
  },
  // Night has come and the storm is overhead: near black, waiting for the next flash.
  motoStorm: {
    zenith: '#0c0a1c',
    mid: '#2a2244',
    horizon: '#a8442c',
    ground: '#22141c',
    sunGlow: '#ff5a2a',
    band: [0.1, 0.46],
    glow: [5, 0.2, 40, 0.25],
    sunDir: [0.45, 0.11, -0.88],
    disc: { size: 0, color: '#fff', intensity: 0 },
    moon: null,
    clouds: { cover: 0.76, scale: 1.15, speed: 2.2, lit: '#c8583f', shade: '#2c2452', soft: 0.1, streak: 0.1, height: 1 },
    stars: 0,
    milkyway: 0,
    sun: { color: '#c08cb4', intensity: 1.2, dir: [0.38, 0.62, -0.68] },
    ambient: { sky: '#4a427c', ground: '#8a3220', intensity: 0.85 },
    env: 0.9,
    fog: { density: 0.0026, base: 0, falloff: 0.009 },
    exposure: 1.15,
    grade: { contrast: 1.12, saturation: 1.1, tint: 0.05, vignette: 0.4, grain: 0.2 },
    bloom: { threshold: 0.85, strength: 0.75, radius: 0.62 },
    rays: 0,
    haze: 0.6,
    lensRain: 0.55,
    wet: 0.7,
    night: 0.9,
  },
  // The summit before dawn: blue, freezing, every star there is.
  kilele: {
    zenith: '#040a1e',
    mid: '#0d2550',
    horizon: '#3a6a9e',
    ground: '#16263f',
    sunGlow: '#7fb0ff',
    band: [0.16, 0.66],
    glow: [6, 0.12, 120, 0.25],
    sunDir: [-0.42, 0.52, -0.74],
    disc: { size: 0, color: '#fff', intensity: 0 },
    moon: { dir: [-0.42, 0.34, -0.84], size: 4, color: '#eef4ff', intensity: 1.6 },
    clouds: { cover: 0.2, scale: 0.8, speed: 0.8, lit: '#6890c4', shade: '#122445', soft: 0.45, streak: 0.6, height: 0.2 },
    stars: 1,
    milkyway: 0.9,
    sun: { color: '#a8caff', intensity: 1.5 },
    ambient: { sky: '#3a5f9a', ground: '#2a4468', intensity: 0.75 },
    env: 0.9,
    fog: { density: 0.0011, base: 0, falloff: 0.006 },
    exposure: 1.15,
    grade: { contrast: 1.08, saturation: 1.05, warmth: -0.1, vignette: 0.32, grain: 0.16 },
    bloom: { threshold: 0.8, strength: 0.45, radius: 0.6 },
    rays: 0.15,
    snow: 1,
    night: 0.9,
  },
  // First light: the bridge between the two. Blend kilele -> kileleDawn -> kileleSunrise.
  kileleDawn: {
    zenith: '#17305f',
    mid: '#5f6399',
    horizon: '#ff9a7a',
    ground: '#4a5878',
    sunGlow: '#ff8a5c',
    band: [0.11, 0.55],
    glow: [4, 0.3, 40, 0.4],
    sunDir: [0.38, 0.045, -0.92],
    disc: { size: 2.6, color: '#ffb27a', intensity: 3 },
    moon: { dir: [-0.42, 0.3, -0.86], size: 4, color: '#eef4ff', intensity: 0.3 },
    clouds: { cover: 0.32, scale: 0.8, speed: 0.8, lit: '#ff9f86', shade: '#3c4470', soft: 0.35, streak: 0.6, height: 0.25 },
    stars: 0.3,
    milkyway: 0.12,
    sun: { color: '#ff9468', intensity: 2 },
    ambient: { sky: '#6a7ab4', ground: '#6a6484', intensity: 0.8 },
    env: 0.9,
    fog: { density: 0.0012, base: 0, falloff: 0.006 },
    exposure: 1.05,
    grade: { contrast: 1.06, saturation: 1.08, warmth: -0.02, tint: 0.04, vignette: 0.28, grain: 0.14 },
    bloom: { threshold: 0.85, strength: 0.36, radius: 0.65 },
    rays: 0.6,
    snow: 1,
    night: 0.3,
  },
  // Sunrise over a sea of cloud: alpenglow, pink and gold, with the blue of the day arriving overhead.
  kileleSunrise: {
    zenith: '#2f6db4',
    mid: '#e8a6a8',
    horizon: '#ffd79a',
    ground: '#b9a7b4',
    sunGlow: '#ffb070',
    band: [0.13, 0.56],
    glow: [3.6, 0.34, 45, 0.75],
    sunDir: [0.38, 0.2, -0.9],
    disc: { size: 3.2, color: '#ffe9ba', intensity: 12 },
    clouds: { cover: 0.38, scale: 0.85, speed: 0.8, lit: '#ffe6c8', shade: '#9a8cc0', soft: 0.18, streak: 0.35, height: 0.4 },
    sun: { color: '#ffc486', intensity: 4.6 },
    ambient: { sky: '#a9bfe8', ground: '#d8a89a', intensity: 0.8 },
    env: 0.9,
    fog: { density: 0.001, base: 0, falloff: 0.006 },
    exposure: 1,
    grade: { contrast: 1.07, saturation: 1.1, warmth: 0.04, tint: 0.03, vignette: 0.22, grain: 0.1 },
    bloom: { threshold: 0.9, strength: 0.34, radius: 0.65 },
    rays: 0.7,
    snow: 1,
  },
  // Above the clouds, among the stars. Indigo, gold and rose.
  nyota: {
    zenith: '#0c0734',
    mid: '#33207c',
    horizon: '#ff80a4',
    ground: '#4a2a78',
    sunGlow: '#ffb85a',
    band: [0.12, 0.58],
    glow: [6, 0.22, 60, 0.5],
    sunDir: [0.3, 0.26, -0.92],
    disc: { size: 0, color: '#fff', intensity: 0 },
    moon: { dir: [0.4, 0.32, -0.86], size: 6, color: '#ffeec8', intensity: 1.5 },
    clouds: { cover: 0.26, scale: 0.7, speed: 0.5, lit: '#ffb0a4', shade: '#432a86', soft: 0.35, streak: 0.45, height: 0.35 },
    stars: 1,
    milkyway: 1,
    below: 0.9,
    sun: { color: '#ffd394', intensity: 2.7, glare: 1.5 },
    ambient: { sky: '#6a55c0', ground: '#c05a8a', intensity: 0.85 },
    env: 0.95,
    fog: { density: 0.0009, base: -40, falloff: 0.01 },
    exposure: 1.05,
    grade: { contrast: 1.07, saturation: 1.12, warmth: 0.02, tint: 0.05, vignette: 0.28, grain: 0.1 },
    bloom: { threshold: 0.85, strength: 0.65, radius: 0.65 },
    rays: 0.3,
    night: 0.7,
  },
};
ATMOSPHERES.kileleNight = ATMOSPHERES.kilele;
/** The same look with sun and moon turned about Y. For a straight heading along h, yaw = atan2(-h.x, -h.z), the same yaw an object facing that way has. */
export const turned = (preset, yaw) => {
  const p = typeof preset === 'string' ? ATMOSPHERES[preset] : preset,
    c = Math.cos(yaw),
    s = Math.sin(yaw),
    t = v => [v[0] * c + v[2] * s, v[1], v[2] * c - v[0] * s];
  return {
    ...p,
    sunDir: t(p.sunDir),
    ...(p.sun?.dir ? { sun: { ...p.sun, dir: t(p.sun.dir) } } : {}),
    ...(p.moon?.dir ? { moon: { ...p.moon, dir: t(p.moon.dir) } } : {}),
  };
};

const _c = new THREE.Color(),
  G22 = 2.2;
const rgb = css => {
  _c.set(css);
  return [Math.pow(_c.r, 1 / G22), Math.pow(_c.g, 1 / G22), Math.pow(_c.b, 1 / G22)];
}; // colours are blended in display-like space: dawn brightens evenly to the eye
/** A blended colour back to linear light. */
export const toLinear = (c, out) => out.setRGB(Math.pow(c[0], G22), Math.pow(c[1], G22), Math.pow(c[2], G22));
const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t),
  unit = v => {
    const l = Math.hypot(...v) || 1;
    return v.map(x => x / l);
  },
  max3 = a => Math.max(a[0], a[1], a[2]);

/** Fill in every missing field of a preset with something sensible derived from the rest. Returns flat, blendable numbers. */
export function resolveAtmosphere(p = {}) {
  const zenith = rgb(p.zenith || '#3a78b8'),
    mid = rgb(p.mid || '#8fc0dc'),
    horizon = rgb(p.horizon || '#f0e4d0'),
    ground = rgb(p.ground || '#8c8476'),
    sunGlow = rgb(p.sunGlow || '#ffd9a0'),
    S = p.sun || {},
    A = p.ambient || {},
    F = p.fog || {},
    GR = p.grade || {},
    B = p.bloom || {};
  const sunInt = S.intensity ?? 3.2,
    dark = p.night !== undefined ? p.night > 0.6 : sunInt < 1.3 && max3(mid) < 0.5,
    dir = unit(p.sunDir || [0.4, 0.5, -0.6]),
    low = Math.max(0, 1 - dir[1] / 0.35);
  const D = p.disc || { size: 2 + low * 1.5, color: S.color || '#fff0d0', intensity: dark ? 0 : 14 - low * 6 },
    M = p.moon === undefined && dark ? { dir, size: 3, color: '#e6eeff', intensity: 1.2 } : p.moon;
  const C = p.clouds === undefined ? { cover: 0.34 } : p.clouds || { cover: 0 },
    lit = C.lit ? rgb(C.lit) : dark ? mix3(mid, horizon, 0.5) : mix3([1, 1, 1], sunGlow, 0.3 + low * 0.4),
    warm = Math.min(1, Math.max(0, (mid[0] - mid[2]) * 2.2)),
    mauve = mix3([mid[0] * 0.7, mid[1] * 0.56, mid[2] * 0.62 + 0.22], zenith, 0.12),
    shade = C.shade ? rgb(C.shade) : dark ? mix3(zenith, mid, 0.5) : mix3(mix3(mix3(mid, zenith, 0.35), horizon, 0.3), mauve, warm);
  return {
    zenith,
    mid,
    horizon,
    ground,
    sunGlow,
    band: p.band || [0.18, 0.75],
    glow: p.glow || [6, 0.35, 90, 0.8],
    sunDir: dir,
    lightDir: S.dir ? unit(S.dir) : dir,
    glare: S.glare ? 1 / S.glare : 0,
    discSize: D.size ?? 2,
    discColor: rgb(D.color || '#fff0d0'),
    discInt: D.intensity ?? 12,
    moonDir: M ? unit(M.dir || dir) : null,
    moonSize: M ? (M.size ?? 3) : 3,
    moonColor: rgb(M?.color || '#e6eeff'),
    moonInt: M ? (M.intensity ?? 1.2) : 0,
    cover: C.cover ?? 0.4,
    cScale: C.scale ?? 1,
    cSpeed: C.speed ?? 1,
    lit,
    shade,
    cSoft: C.soft ?? 0.25,
    streak: C.streak ?? 0.2,
    cHeight: C.height ?? 0.5,
    cShadow: C.shadow ?? 1,
    stars: p.stars ?? (dark ? 0.8 : 0),
    milky: p.milkyway ?? (dark ? 0.4 : 0),
    below: p.below ?? 0,
    sunColor: rgb(S.color || '#fff0d8'),
    sunInt,
    ambSky: rgb(A.sky || '#bcd9f5'),
    ambGround: rgb(A.ground || '#8f7f68'),
    ambInt: A.intensity ?? 0.9,
    env: p.env ?? 1,
    fogD: F.density ?? 0.001,
    fogBase: F.base ?? 0,
    fogFall: F.falloff ?? 0.008,
    fogMax: F.max ?? 1,
    exposure: p.exposure ?? 1,
    contrast: GR.contrast ?? 1.04,
    saturation: GR.saturation ?? 1.04,
    warmth: GR.warmth ?? 0,
    tint: GR.tint ?? 0,
    lift: GR.lift || [0, 0, 0],
    gamma: GR.gamma || [1, 1, 1],
    gain: GR.gain || [1, 1, 1],
    vignette: GR.vignette ?? 0.25,
    grain: GR.grain ?? 0.12,
    bloomT: B.threshold ?? 0.9,
    bloomS: B.strength ?? 0.22,
    bloomR: B.radius ?? 0.65,
    rays: p.rays ?? 0.4,
    haze: p.haze ?? 0,
    lensRain: p.lensRain ?? 0,
    wet: p.wet ?? 0,
    snow: p.snow ?? 0,
    night: p.night ?? (dark ? 1 : 0),
    fill: p.fill ?? 0.15 + 0.85 * (p.night ?? (dark ? 1 : 0)),
  };
}
const slerp = (a, b, t) => {
  const d = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])),
    w = Math.acos(d);
  if (w < 1e-4) return b.slice();
  const s = Math.sin(w),
    p = Math.sin((1 - t) * w) / s,
    q = Math.sin(t * w) / s;
  return unit([a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q]);
};
const angle = (a, b) => Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));

/** a -> b at t. If the light has to cross the sky (moon to sun) it fades out where it was and comes up where it is going, so shadows never sweep. */
export function blendAtmosphere(a, b, t, out = {}) {
  t = Math.min(1, Math.max(0, t));
  const o = out;
  for (const k in b) {
    const x = a[k],
      y = b[k];
    if (typeof y === 'number') o[k] = k === 'exposure' ? x * Math.pow(y / x, t) : x + (y - x) * t;
    else if (x && y) {
      const r = o[k] && o[k] !== x && o[k] !== y ? o[k] : (o[k] = []);
      for (let i = 0; i < y.length; i++) r[i] = x[i] + (y[i] - x[i]) * t;
    } else o[k] = y || x;
  }
  if (angle(a.sunDir, b.sunDir) < 0.75) o.sunDir = slerp(a.sunDir, b.sunDir, t);
  else {
    const first = t < 0.5,
      s = first ? a : b,
      k = Math.pow(Math.abs(2 * t - 1), 0.8);
    o.sunDir = s.sunDir;
    o.sunGlow = s.sunGlow;
    o.discInt = s.discInt * k;
    o.discSize = s.discSize;
    o.discColor = s.discColor;
    o.glow = [s.glow[0], s.glow[1] * k, s.glow[2], s.glow[3] * k];
    o.rays = s.rays * k;
  }
  if (angle(a.lightDir, b.lightDir) < 0.75) o.lightDir = slerp(a.lightDir, b.lightDir, t);
  else {
    const s = t < 0.5 ? a : b;
    o.lightDir = s.lightDir;
    o.sunColor = s.sunColor;
    o.sunInt = s.sunInt * Math.pow(Math.abs(2 * t - 1), 0.8);
  }
  if (a.moonDir && b.moonDir) o.moonDir = slerp(a.moonDir, b.moonDir, t);
  return o;
}

// ---- cloud volumes ------------------------------------------------------------------------------------------------------
// Tileable 3D noise. r: billows (Perlin shaped by Worley), g: medium cells, b: fine cells, a: soft Perlin.
const NOISE3 = /* glsl */ `varying vec2 vUv;uniform float uZ;
vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(mod(p,6283.185))*43758.5453);}
float gn(vec3 x,float f){vec3 p=floor(x),w=fract(x);vec3 u=w*w*w*(w*(w*6.-15.)+10.);float r=0.;for(int i=0;i<8;i++){vec3 o=vec3(i&1,(i>>1)&1,i>>2);vec3 g=normalize(h3(mod(p+o,f))*2.-1.);vec3 q=mix(1.-u,u,o);r+=q.x*q.y*q.z*dot(g,w-o);}return r;}
float wo(vec3 u,float f){u*=f;vec3 id=floor(u),p=fract(u);float m=1e4;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 o=vec3(x,y,z);vec3 h=h3(mod(id+o,f))*.5+.5;h+=o;vec3 d=p-h+.25;m=min(m,dot(d,d));}return 1.-m;}
float pf(vec3 p,float f){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*gn(p*f,f);f*=2.;a*=.5;}return s;}
float wf(vec3 p,float f){return wo(p,f)*.625+wo(p,f*2.)*.25+wo(p,f*4.)*.125;}
void main(){vec3 p=vec3(vUv,uZ);float pe=clamp(pf(p,4.)*1.15+.5,0.,1.);float a=clamp(wf(p,4.),0.,1.),b=clamp(wf(p,8.),0.,1.),c=clamp(wf(p,14.),0.,1.);float bi=abs(pe*2.-1.);
 float r=clamp((mix(1.-bi,pe,.35)-(1.-a)*.62)/(1.-(1.-a)*.62),0.,1.);gl_FragColor=vec4(r*.5+a*.5,b,c,pe);}`;

/** Dome map: the whole upper sky on one disc, zenith in the middle, a little below the horizon at the rim, with most of the texels near the horizon where the player looks. */
const DOME = /* glsl */ `
const float DA=.4,DM=.055,DK=.994;
vec2 domeUv(vec3 d){float s=clamp(1.-(asin(clamp(d.y,-1.,1.))+DM)/(1.5707963+DM),0.,1.);float r=DA*s+(1.-DA)*s*s;return .5+.5*DK*r*d.xz/max(length(d.xz),1e-5);}
vec3 domeDir(vec2 uv){vec2 p=(uv*2.-1.)/DK;float l=length(p),r=min(l,1.);float s=(-DA+sqrt(DA*DA+4.*(1.-DA)*r))/(2.*(1.-DA));float e=(1.-s)*(1.5707963+DM)-DM;vec2 a=l>1e-5?p/l:vec2(1.,0.);return vec3(a.x*cos(e),sin(e),a.y*cos(e));}
`;
const BASE = 1500; // metres to the flat underside of the clouds
const CLOUDS =
  GLSL_NOISE +
  DOME +
  /* glsl */ `varying vec2 vUv;uniform sampler3D tN;uniform vec3 uS;uniform vec4 uC,uL,uW,uRect,uSun;uniform float uSeed;
const float PR=1.1e6;                                                                // a small planet, so clouds sink towards the horizon
float toAlt(float y,float h){float b=PR*y;return -b+sqrt(b*b+2.*PR*h+h*h);}
// Density at a point. Shape first (where clouds stand and how tall they grew), then billows, then fine cauliflower. q: metres / cell size.
float gB=0.,gD=0.,gClear=0.;
float dens(vec3 p,float alt,int fine){
 vec2 x=p.xz+uW.xy;vec2 w=vec2(dot(x,uW.zw),dot(x,vec2(-uW.w,uW.z)));w.x*=mix(1.,.34,uC.z);vec2 q=w/uL.z;
 float h=(alt-uL.x)/uL.y;if(h<=-.02||h>=1.)return 0.;
 float m=fbm3(q*.62+uSeed)*1.14;float lo=mix(.80,.12,uC.x)+gClear;float c=smoothstep(lo,lo+mix(.24,.40,uC.y),m);if(c<=0.)return 0.;
 float top=mix(.30,1.,c*sqrt(c));float bot=.02+.10*vnoise(q*3.1+9.);float env=c*smoothstep(bot-.02,bot+.10,h)*(1.-smoothstep(top*.45,top,h));if(env<=0.)return 0.;
 vec3 t=vec3(q.x,alt/uL.z,q.y)*.92;float b=texture(tN,t).r;gB=b;
 float d=env*1.30-(1.-b)*mix(1.02,.80,uC.y);gD=d;if(d<=0.)return 0.;
 if(fine>0){vec4 e=texture(tN,t*3.1+vec3(.3,.1,.7));float up=smoothstep(.05,.30,h);float cr=mix(1.-e.b,e.g,up);d-=(1.-cr)*mix(.26,.40,uC.y)*(1.-smoothstep(.0,.60,d));if(fine>1){float g=texture(tN,t*9.7+vec3(.6,.2,.4)).g;d-=(1.-g)*.13*(1.-uC.y)*(1.-smoothstep(.0,.35,d));}gD=d;}
 return clamp(d/mix(.10,.55,uC.y),0.,1.);}
void main(){vec2 mu=uRect.xy+vUv*uRect.zw;vec3 d=domeDir(mu);if(length(mu-.5)>.503||d.y<-.05){gl_FragColor=vec4(0.);return;}
 float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 acc=vec3(0.);float T=1.;float sy=max(d.y,-.045);gClear=uSun.w*smoothstep(.940,.992,dot(d,uSun.xyz));
 if(uC.w>.001){float t0=toAlt(sy,uL.x),t1=min(toAlt(sy,uL.x+uL.y),t0+uL.z*14.);
  // long strides through clear air, short ones inside cloud
  float big=max(uL.z*.075,t0*.024),fin=big*.27,t=t0+big*jit,dt=big,relief=0.;int miss=0;vec3 side=normalize(vec3(uS.x,.0,uS.z)+vec3(1e-4,0.,0.))*uL.z*.045;float sg=1./mix(70.,210.,uC.y);
  for(int i=0;i<N*3;i++){if(t>t1||t>130000.||T<.012)break;vec3 p=d*t;float alt=t*sy+t*t*(1.-sy*sy)/(2.*PR);float k=dens(p,alt,FINE);
   if(k>0.){if(dt>fin*1.01){t-=big*(1.-.27*jit);dt=fin;miss=0;t+=dt;continue;}miss=0;
    // the first surface met: does this bump face the sun or turn away from it
    if(relief==0.){vec3 up=vec3(0.,-uL.z*.02,0.);dens(p+side+up,alt+up.y,1);float a=gD;dens(p-side+up,alt+up.y,1);relief=1.+clamp((gD-a)*2.2,-.62,.95);}
    float belly=mix(1.25,.70,smoothstep(.35,.90,gB))*relief;
    float ts=0.,st=uL.z*.020,u=st*.5;for(int j=0;j<LN;j++){ts+=dens(p+uS*u,alt+uS.y*u,j<2?1:0)*st;u+=st*.5;st*=1.8;u+=st*.5;}
    float tau=ts/95.,a=1.-exp(-k*sg*dt),h=(alt-uL.x)/uL.y;acc+=T*a*vec3(exp(-tau),mix(.40*belly,1.,smoothstep(.04,.80,h))*(1.-.25*k),exp(-tau*.16));T*=1.-a;}
   else if(dt<big*.99&&++miss>7)dt=big;
   t+=dt;}}
 // high cirrus behind, drawn out along the wind
 float cv=uC.z*uC.x;if(cv>.01){float tt=toAlt(sy,8200.);vec2 x=d.xz*tt+uW.xy*1.6;vec2 w=vec2(dot(x,uW.zw),dot(x,vec2(-uW.w,uW.z)))/(uL.z*1.9);vec2 q=w*vec2(.42,1.);q+=(vec2(fbm3(w*.7+3.),fbm3(w*.7+11.))-.45)*1.05;
  float f=fbm(q*vec2(.9,3.2)+uSeed*3.)*1.05;float g=fbm3(w*.33+uSeed+20.);float s=smoothstep(mix(.70,.30,uC.x),1.02,f*.72+g*.62);s*=.35+.65*fbm3(q*vec2(3.,13.));float a=clamp(s*1.55,0.,1.)*min(1.,cv*2.6)*smoothstep(-.02,.03,sy)*(1.-step(.001,uSun.w)*.80*smoothstep(.965,.996,dot(d,uSun.xyz)));acc+=T*a*vec3(.92-.35*a,.8,1.);T*=1.-a;}
 gl_FragColor=clamp(vec4(acc,1.-T),0.,1.);}`;
// Tent filter from the freshly marched tile into the map: takes out the grain of the marching. Stored as square roots, dithered.
const SETTLE = /* glsl */ `varying vec2 vUv;uniform sampler2D tA;uniform vec4 uK;vec4 T(vec2 o){return texture2D(tA,vUv*uK.xy+uK.zw*(1.+o));}
void main(){vec4 c=(T(vec2(.5))+T(vec2(-.5))+T(vec2(.5,-.5))+T(vec2(-.5,.5)))*.25;float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;gl_FragColor=sqrt(c)+n/255.;}`;

// Night sky painted once: rgb the Milky Way, a how thickly stars are sown.
const NIGHT =
  GLSL_NOISE +
  DOME +
  /* glsl */ `varying vec2 vUv;
float sq(float x){return x*x;}                 // squaring with pow() is undefined for a negative value, and some phones take that at its word
float rid(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*(1.-abs(vnoise(p)*2.-1.));p=p*2.07+vec2(11.3,7.9);a*=.52;}return s;}
void main(){vec3 d=domeDir(vUv);vec3 n=normalize(vec3(.62,.38,.30)),a=normalize(cross(n,vec3(0.,1.,0.))),b=cross(n,a);float la=dot(d,n),lo=atan(dot(d,b),dot(d,a));
 vec2 g=vec2(lo,la),w=vec2(fbm(g*vec2(2.6,4.)+3.),fbm(g*vec2(2.6,4.)+17.))-.47;float y=la+w.x*.10,bulge=.30+.70*pow(.5+.5*cos(lo+1.9),2.);
 float n1=fbm(g*vec2(4.2,6.6)+w*1.3+9.),n2=fbm(g*vec2(12.,17.)+w*1.6+4.),n3=fbm(g*vec2(38.,48.)+21.);
 float band=exp(-sq(y*3.9)),mid=exp(-sq(y*(7.6-1.6*bulge))),core=exp(-sq(y*12.5))*bulge,clump=smoothstep(.32,.70,n1*.52+n2*.34+n3*.16);
 // the great rift: ragged dust along the middle, with side branches
 float rift=exp(-sq((y+(n1-.47)*.16)*15.))*smoothstep(.36,.60,n2*.55+n1*.50),arms=smoothstep(.60,.84,rid(g*vec2(3.1,6.4)+w*1.5+31.))*mid*.75;float dark=1.-(1.-.86*rift)*(1.-arms);
 float glow=(band*.13+mid*(.08+.42*clump)*(.45+.75*bulge)+core*(.16+.50*clump))*(.70+.62*n3)*(1.-dark);
 vec3 c=mix(vec3(.40,.52,1.),vec3(1.,.83,.64),clamp(core*1.1+mid*bulge*.5,0.,1.));c=mix(c,vec3(1.,.40,.62),smoothstep(.56,.70,n2)*smoothstep(.45,.62,n1)*mid*.6);c=mix(c,vec3(.85,.42,.30),dark*.45*mid);
 gl_FragColor=vec4(sqrt(clamp(c*glow*.62,0.,1.)),clamp(.30+band*.85*(1.-dark),0.,1.));}`;

// ---- what each pixel does -----------------------------------------------------------------------------------------------
const VERT =
  'varying vec3 vD;varying vec2 vP;void main(){vec2 p=position.xy;vec3 v=vec3((p.x+projectionMatrix[2][0])/projectionMatrix[0][0],(p.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.);vP=v.xy;vD=v*mat3(viewMatrix);gl_Position=vec4(p,1.,1.);}';
const FRAG =
  GLSL_SKY +
  GLSL_NOISE +
  DOME +
  /* glsl */ `varying vec3 vD;uniform sampler2D tA,tB,tNight;uniform float uMix,uPx,uStars,uMilky,uTime,uFlash,uSilver,uBelow;uniform vec4 uAdv,uDisc,uMoon,uFl;uniform vec3 uDiscCol,uMoonCol,uLit,uShade,uMoonDir,uFlashCol;
vec3 adv(vec3 d,vec2 s){float y=max(d.y,.03);vec2 q=d.xz-s*y*smoothstep(0.,.12,d.y);return normalize(vec3(q.x,d.y,q.y));}
vec4 clouds(vec3 d){vec4 a=texture2D(tA,domeUv(adv(d,uAdv.xy)));if(uMix>0.)a=mix(a,texture2D(tB,domeUv(adv(d,uAdv.zw))),uMix);return a*a;}
#ifndef ENV
// Offset from a sky body on the picture plane, upright: a wide lens would draw it as an egg near the frame edge, the eye wants it round.
varying vec2 vP;vec2 off(vec3 b){vec3 m=mat3(viewMatrix)*b;vec2 e=m.z<-.05?vP+m.xy/m.z:vec2(9.),u=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xy+vec2(0.,1e-4));return vec2(dot(e,vec2(u.y,-u.x)),dot(e,u));}
vec3 star(vec3 d,float n,float dens,float gain,float seed){vec3 a=abs(d);vec2 u;float f;if(a.x>a.y&&a.x>a.z){u=d.yz/a.x;f=d.x>0.?0.:1.;}else if(a.y>a.z){u=d.xz/a.y;f=d.y>0.?2.:3.;}else{u=d.xy/a.z;f=d.z>0.?4.:5.;}
 vec2 g=(u*.5+.5)*n,id=floor(g);vec2 h=hash22(id+f*37.+seed);float pick=hash21(id*1.7+f*13.+seed*3.);if(pick>dens)return vec3(0.);
 vec2 c=(id+.2+.6*h)/n*2.-1.;vec3 s=f<.5?vec3(1.,c):f<1.5?vec3(-1.,c):f<2.5?vec3(c.x,1.,c.y):f<3.5?vec3(c.x,-1.,c.y):f<4.5?vec3(c,1.):vec3(c,-1.);s=normalize(s);
 float m=pick/dens;float mag=pow(1.-m,3.2);float sz=max(uPx*.62,.00055+.0011*mag);vec3 e=d-s;float r2=dot(e,e)/(sz*sz);if(r2>16.)return vec3(0.);float k=(exp(-r2)+.05*mag/(1.+r2*1.2));
 float en=min(1.,pow(.0011/sz,1.6));float tw=.78+.22*sin(uTime*(2.+5.*h.x)+h.y*40.)*(1.4-d.y);vec3 col=mix(vec3(1.,.78,.58),vec3(.66,.80,1.),smoothstep(.15,.75,h.x));return col*(k*en*tw*gain*(.10+2.6*mag));}
#endif
void main(){vec3 d=normalize(vD);vec3 col=skyGradient(d);float deepK=1.;
 if(d.y<0.&&uBelow>0.){d.y=-d.y;col=mix(col,skyGradient(d)*vec3(.80,.78,.90),uBelow);deepK=uBelow;}   // a second sky underneath, as over a still sea of glass
 float up=smoothstep(-.01,.05,d.y);float mu=dot(d,uSunDir);
#ifndef ENV
 // night: the Milky Way, then stars sown thicker inside it
 if(uStars>.003){float air=smoothstep(-.01,.30,d.y);vec4 nm=texture2D(tNight,domeUv(d));vec3 night=nm.rgb*nm.rgb*uMilky*1.15*air;float sow=mix(.6,nm.a*1.5,min(1.,uMilky));
  night+=(star(d,26.,.16,2.2,3.)+star(d,64.,.34*sow,.85,11.)+star(d,128.,.42*sow*sow,.42,29.))*uStars*air;col+=night*deepK*(1.-.8*smoothstep(.0,.6,dot(col,vec3(.33))));}
#endif
 vec4 m=clouds(d);float inv=1./max(m.a,.02),veil=pow(1.-m.a,1.3)*smoothstep(.96,.80,m.a);
 // moon
 if(uMoon.y>0.){
#ifdef ENV
  float r=length(d-uMoonDir)/uMoon.x;col+=uMoonCol*uMoon.y*.35*exp(-r*r*.35);
#else
  vec2 p=off(uMoonDir)/uMoon.x;float r=length(p);if(r<1.2){float rr=dot(p,p);vec3 n=vec3(p,sqrt(max(1.-rr,0.)));vec2 q=p*(1.+.35*rr);
   float ma=smoothstep(.38,.64,fbm(q*1.7+vec2(4.3,1.1)))*.8+smoothstep(.45,.7,fbm(q*3.9+9.))*.25;float cr=0.;for(int i=0;i<5;i++){vec2 c=hash22(vec2(float(i),7.))*1.5-.75;float R=.05+.10*hash21(vec2(float(i),3.));float l=length(q-c)/R;cr+=(smoothstep(1.25,1.,l)-smoothstep(1.,.75,l))*.16-.08*smoothstep(.9,.4,l);}
   float li=smoothstep(-.12,.85,dot(n,normalize(vec3(-.55,.35,.75))));vec3 mn=uMoonCol*(1.-.40*ma+cr+.10*(fbm3(q*14.)-.45))*(.05+.95*li)*(.82+.18*n.z);float edge=smoothstep(1.,1.-uPx*2.2/uMoon.x,sqrt(rr));col=mix(col,max(col,mn*uMoon.y+col*.25),edge*veil);}   // by day it can only add light
  col+=uMoonCol*uMoon.y*(.10*exp(-max(r-1.,0.)*1.1)+.035*exp(-max(r-1.,0.)*.22))*smoothstep(-.02,.06,d.y)*step(1.,r);
#endif
 }
 // sun: a clean disc, deeper in colour towards its lower edge when it is near the horizon
#ifdef ENV
 if(uDisc.y>0.){float r=length(d-uSunDir)/max(uDisc.x,.03);col+=uDiscCol*min(uDisc.y,3.)*.55*exp(-r*r*.5)*veil;}
#else
 if(uDisc.y>0.){vec2 e=off(uSunDir)/uDisc.x;float r=length(e);if(r<1.1){float edge=smoothstep(1.,1.-uPx*1.8/uDisc.x,r);float limb=.62+.38*sqrt(max(1.-r*r,0.));float lowk=uDisc.z;float v=clamp(e.y*.5+.5,0.,1.);vec3 c=uDiscCol*mix(vec3(1.),mix(vec3(1.,.42,.16),vec3(1.,.92,.72),v),lowk);col=mix(col,max(col,c*uDisc.y*limb),edge*veil*smoothstep(-.03,.02,d.y+.012));}}
#endif
 // clouds: coloured shade, sunlit faces, a warm edge where one turns into the other, and light pouring through thin rims near the sun
 float cl=0.;
 if(m.a>.002){float far=smoothstep(.0,.13,d.y+.012);far=mix(far,1.,.25*up);float dir=min(m.r*inv,1.),sky=min(m.g*inv,1.),deep=min(m.b*inv,1.);float sunny=clamp(dir*.85+deep*deep*.42-.05,0.,1.12);sunny=mix(sunny,sunny*sunny*(3.-2.*min(sunny,1.)),.55);
  float fw=max(mu,0.);float rim=(pow(fw,6.)*.45+pow(fw,40.)*1.6+pow(fw,300.)*3.)*uSilver;
  vec3 sh=uShade*(.30+.92*sky+.42*deep)+uSkyHorizon*(.10*(1.-sky)*(1.-up*.5));float term=sunny*(1.-sunny)*4.;vec3 c=mix(sh,uLit*(.94+.10*sky),sunny)+uSunCol*uLit*term*.10;float thin=1.-m.a;c=mix(c,sh,smoothstep(.70,1.,mu)*.45*m.a*m.a);c+=uSunCol*rim*(dir*.55*(1.-.75*m.a)+thin*(1.1+1.4*m.a)+deep*.10);
 cl=m.a*far*deepK;col=mix(col,c,cl);}
 // lightning: the sky lifts, and the cloud around the strike lights up from inside
 if(uFlash>.002){vec3 e=d-uFl.xyz;float r=dot(e,e);float in1=exp(-r*5.)*1.1+exp(-r*26.)*2.6+exp(-r*160.)*4.;float th=min(m.b*inv,1.),gg=min(m.g*inv,1.);col+=uFlashCol*uFlash*(.04*up+cl*(.07+.12*gg+in1*(.10+1.5*th*th+.55*gg*gg)));}
#ifdef ENV
 col=min(col,vec3(6.));
#endif
 gl_FragColor=vec4(max(col,0.),1.);}`;

const U = v => ({ value: v }),
  lin = toLinear,
  KEEP = { clear: false };
const TIER = {
  low: { map: 768, n: 24, ln: 4, fine: 1, tiles: 8, every: 16, noise: 48 },
  medium: { map: 1280, n: 30, ln: 4, fine: 1, tiles: 12, every: 11, noise: 64 },
  high: { map: 2048, n: 40, ln: 5, fine: 2, tiles: 16, every: 8, noise: 96 },
  ultra: { map: 2560, n: 48, ln: 6, fine: 2, tiles: 20, every: 7, noise: 96 },
};

export class Sky {
  constructor(renderer, passes) {
    this.r = renderer;
    this.p = passes || new Passes(renderer);
    this.maps = [null, null];
    this.cur = 0;
    this.state = 'idle';
    this.t = 0;
    this.wind = [0, 0];
    this.windDir = [0.86, 0.51];
    this.at = [
      [0, 0],
      [0, 0],
    ];
    this.a = null;
    this.flash = 0;
    this.flashT = 9;
    this.peak = 1;
    this.calm = false;
    this.last = this.n = 0;
    const u = (this.u = {
      tA: U(null),
      tB: U(null),
      tNight: U(null),
      uMix: U(0),
      uPx: U(0.001),
      uStars: U(0),
      uMilky: U(0),
      uSilver: U(1),
      uBelow: U(0),
      uAdv: U(new THREE.Vector4()),
      uDisc: U(new THREE.Vector4()),
      uMoon: U(new THREE.Vector4(0.03, 0, 0, 0)),
      uMoonDir: U(new THREE.Vector3(0, 1, 0)),
      uFl: U(new THREE.Vector4(0, 0.3, -1, 0)),
      uDiscCol: U(new THREE.Color()),
      uMoonCol: U(new THREE.Color()),
      uLit: U(new THREE.Color()),
      uShade: U(new THREE.Color()),
      uFlashCol: U(new THREE.Color(0.72, 0.8, 1.25)),
    });
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const make = defines =>
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: u,
        defines,
        depthWrite: false,
        depthTest: true,
        depthFunc: THREE.LessEqualDepth,
        fog: false,
        toneMapped: false,
      });
    // drawn after everything solid, at the far plane, so hidden sky costs nothing
    this.mesh = new THREE.Mesh(tri, make({}));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1e5;
    this.mesh.name = 'sky';
    this.mesh.matrixAutoUpdate = false;
    const sz = new THREE.Vector4();
    this.mesh.onBeforeRender = (r, s, cam) => {
      r.getCurrentViewport(sz);
      u.uPx.value = 2 / (Math.abs(cam.projectionMatrix.elements[5]) * Math.max(1, sz.w));
    };
    // the same sky for image-based light: softened sun, no stars, drawn into cube faces by env.js
    this.envMat = pass(
      FRAG,
      { ...u, uBF: U(null), uBR: U(null), uBU: U(null) },
      { ENV: 1 },
      { vertexShader: 'uniform vec3 uBF,uBR,uBU;varying vec3 vD;void main(){vec2 p=position.xy;vD=uBF+p.x*uBR+p.y*uBU;gl_Position=vec4(p,0.,1.);}' },
    );
    this.configure();
  }
  /** Allocate maps for the current quality tier. */
  configure() {
    const q = TIER[quality.tier] || TIER.high;
    if (this.q === q && this.maps[0]) return;
    this.q = q;
    this.free();
    this.noise = new THREE.WebGL3DRenderTarget(q.noise, q.noise, q.noise, {
      depthBuffer: false,
      type: THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      generateMipmaps: false,
    });
    this.noise.texture.wrapR = THREE.RepeatWrapping;
    this.maps = [0, 1].map(
      () => new THREE.WebGLRenderTarget(q.map, q.map, { depthBuffer: false, type: THREE.UnsignedByteType, generateMipmaps: false }),
    );
    this.bake = pass(
      CLOUDS,
      {
        tN: U(this.noise.texture),
        uS: U(new THREE.Vector3(0, 1, 0)),
        uC: U(new THREE.Vector4()),
        uL: U(new THREE.Vector4()),
        uW: U(new THREE.Vector4()),
        uRect: U(new THREE.Vector4()),
        uSun: U(new THREE.Vector4()),
        uSeed: U(5.3),
      },
      { N: q.n, LN: q.ln, FINE: q.fine },
    );
    const t = (this.ts = Math.ceil(q.map / q.tiles));
    this.tmp = new THREE.WebGLRenderTarget(t + 2, t + 2, { depthBuffer: false, type: THREE.HalfFloatType, generateMipmaps: false });
    this.settle = pass(SETTLE, { tA: U(this.tmp.texture), uK: U(new THREE.Vector4(t / (t + 2), t / (t + 2), 1 / (t + 2), 1 / (t + 2))) });
    this.night = null;
    this.ready = false;
    this.state = 'idle';
    if (this.a) {
      if (this.a.stars > 0 || this.a.milky > 0) this.makeNight();
      this.bakeNow();
    } // the stars went with the old maps
  }
  free() {
    this.noise?.dispose();
    for (const m of this.maps) m?.dispose();
    this.night?.dispose();
    this.bake?.dispose();
    this.tmp?.dispose();
    this.settle?.dispose();
    this.noise = this.night = null;
    this.maps = [null, null];
  }
  makeNoise() {
    const n = this.noise.width,
      m = this.noiseMat || (this.noiseMat = pass(NOISE3, { uZ: U(0) }));
    for (let i = 0; i < n; i++) {
      m.uniforms.uZ.value = (i + 0.5) / n;
      this.p.draw(m, this.noise, 0, 0, n, n, { layer: i, clear: false });
    }
    this.ready = true;
  }
  makeNight() {
    const s = Math.min(1536, this.q.map),
      m = this.nightMat || (this.nightMat = pass(NIGHT));
    this.night = new THREE.WebGLRenderTarget(s, s, { depthBuffer: false, type: THREE.UnsignedByteType, generateMipmaps: false });
    this.p.draw(m, this.night, 0, 0, s, s);
    this.u.tNight.value = this.night.texture;
  }
  /** Take the look from a resolved atmosphere. */
  set(a) {
    this.a = a;
    const u = this.u,
      rad = Math.PI / 180,
      S = a.sunDir;
    lin(a.lit, u.uLit.value);
    lin(a.shade, u.uShade.value);
    lin(a.discColor, u.uDiscCol.value);
    lin(a.moonColor, u.uMoonCol.value);
    u.uDisc.value.set(Math.max(0.0005, a.discSize * 0.5 * rad), a.discSize > 0 ? a.discInt : 0, Math.max(0, 1 - S[1] / 0.32), 0);
    u.uMoon.value.set(Math.max(0.0005, a.moonSize * 0.5 * rad), a.moonDir ? a.moonInt : 0, 0, 0);
    if (a.moonDir) u.uMoonDir.value.fromArray(a.moonDir);
    u.uStars.value = a.stars;
    u.uMilky.value = a.milky;
    u.uSilver.value = a.discInt > 0 ? 1 : 0.45;
    u.uBelow.value = a.below;
    if ((a.stars > 0 || a.milky > 0) && !this.night) this.makeNight();
  }
  bakeUniforms() {
    const a = this.a,
      u = this.bake.uniforms,
      S = a.sunDir,
      thick = 260 + 2700 * a.cHeight * a.cHeight + 700 * a.cHeight,
      cov = Math.min(1, a.cover);
    u.uS.value.set(S[0], Math.max(S[1], 0.06), S[2]).normalize();
    u.uC.value.set(cov, a.cSoft, a.streak, cov > 0.01 && a.streak < 0.97 ? 1 : 0);
    {
      const L = a.discInt > 0 && a.discSize > 0 ? S : a.moonInt > 0 && a.moonDir;
      u.uSun.value.set(...(L || S), L ? 0.24 : 0);
    } // clouds part a little around the sun or moon
    u.uL.value.set(BASE, thick, 1700 / Math.max(0.15, a.cScale), 0);
    u.uW.value.set(this.wind[0], this.wind[1], this.windDir[0], this.windDir[1]);
  }
  /** March tile i (with a border of one texel), then settle it into the map. */
  tile(map, i) {
    const n = this.q.tiles,
      t = this.ts,
      m = this.q.map,
      x = (i % n) * t,
      y = Math.floor(i / n) * t;
    this.bake.uniforms.uRect.value.set((x - 1) / m, (y - 1) / m, (t + 2) / m, (t + 2) / m);
    this.p.draw(this.bake, this.tmp, 0, 0, t + 2, t + 2);
    this.p.draw(this.settle, map, x, y, t, t, KEEP);
  }
  /** Render the whole cloud map at once (loading, or an instant change of weather). */
  bakeNow() {
    if (!this.a || (this.ready && this.state === 'idle' && this.key() === this.baked)) return;
    if (!this.ready) this.makeNoise();
    this.bakeUniforms();
    const n = this.q.tiles ** 2;
    for (let i = 0; i < n; i++) this.tile(this.maps[this.cur], i);
    this.at[this.cur] = [...this.wind];
    this.state = 'idle';
    this.u.uMix.value = 0;
    this.last = this.t;
    this.baked = this.key();
    this.sync();
  }
  key() {
    const a = this.a;
    return [a.cover, a.cSoft, a.streak, a.cHeight, a.cScale, ...a.sunDir].map(v => Math.round(v * 40)).join();
  }
  sync() {
    const u = this.u,
      c = this.cur,
      k = 1 / BASE,
      A = this.at[c],
      B = this.at[1 - c],
      w = this.wind;
    u.tA.value = this.maps[c].texture;
    u.tB.value = this.maps[1 - c].texture;
    u.uAdv.value.set((A[0] - w[0]) * k, (A[1] - w[1]) * k, (B[0] - w[0]) * k, (B[1] - w[1]) * k);
  }
  /** Each frame: drift, bake a few tiles, cross-fade. Also runs the lightning. fwd: where the camera looks, so strikes land in view. */
  update(dt, fwd) {
    this.t += dt;
    const a = this.a,
      v = 26 * a.cSpeed * dt;
    this.wind[0] -= this.windDir[0] * v;
    this.wind[1] -= this.windDir[1] * v;
    if (a.cover > 0.005) {
      if (
        this.state === 'idle' &&
        (this.t - this.last > this.q.every || (this.t - this.last > 1.5 && !(this.n = (this.n + 1) % 20) && this.key() !== this.baked))
      ) {
        this.bakeUniforms();
        this.at[1 - this.cur] = [...this.wind];
        this.baked = this.key();
        this.state = 'bake';
        this.i = 0;
      }
      if (this.state === 'bake') {
        const n = this.q.tiles ** 2;
        this.tile(this.maps[1 - this.cur], this.i++);
        if (this.i >= n) {
          this.state = 'fade';
          this.f = 0;
        }
      } else if (this.state === 'fade') {
        this.f += dt / 2.2;
        if (this.f >= 1) {
          this.cur = 1 - this.cur;
          this.f = 0;
          this.state = 'idle';
          this.last = this.t;
        }
        this.u.uMix.value = this.f * this.f * (3 - 2 * this.f);
      }
    }
    this.sync();
    // lightning: anyone sets G.uFlash to 1; a new strike picks a place in view and flickers on its way down
    const g = G.uFlash,
      f = g.value;
    if (f <= 0) {
      this.flash = 0;
      return;
    }
    if (f > this.flash + 0.25) {
      this.flashT = 0;
      this.peak = Math.min(f, 1.5);
      const s = Math.sin(this.t * 91.7) * 0.8,
        x = fwd ? fwd.x : 0,
        z = fwd ? fwd.z : -1,
        c = Math.cos(s),
        q = Math.sin(s),
        l = Math.hypot(x, z) || 1,
        y = 0.16 + 0.18 * Math.abs(Math.sin(this.t * 37.1)),
        k = 1 / Math.hypot(1, y);
      this.u.uFl.value.set(((x * c - z * q) / l) * k, y * k, ((x * q + z * c) / l) * k, 0);
    }
    const T = this.flashT;
    this.flashT += dt;
    this.flash = this.calm
      ? 0.17 * this.peak * Math.min(1, 0.15 + T * 6) * Math.exp(-T * 2.2)
      : this.peak * Math.exp(-T * 4.6) * (T < 0.05 ? 1 : T < 0.1 ? 0.3 : T < 0.17 ? 1.1 : T < 0.22 ? 0.4 : T < 0.3 ? 0.9 : 0.8); // calm: one soft swell, no flicker
    if (this.flash < 0.004) this.flash = 0;
    g.value = this.flash;
  }
  /** After a lost graphics context: everything baked has to be baked again. */
  restore() {
    this.q = null;
    this.configure();
    if (this.a) this.set(this.a);
  }
  dispose() {
    this.free();
    this.noiseMat?.dispose();
    this.nightMat?.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.envMat.dispose();
  }
}
