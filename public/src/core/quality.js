// Quality tiers. Everything that costs frame time reads its budget from here.
const TIERS = {
  low: {
    dpr: 1,
    msaa: 0,
    shadow: 1024,
    shadowDist: 60,
    bloom: 3,
    reflections: 0,
    particles: 0.35,
    foliage: 0.4,
    terrain: 0.6,
    envCube: 0,
    post: 0,
    viewDist: 700,
  },
  medium: {
    dpr: 1.25,
    msaa: 2,
    shadow: 1536,
    shadowDist: 80,
    bloom: 4,
    reflections: 0.35,
    particles: 0.65,
    foliage: 0.7,
    terrain: 0.8,
    envCube: 0,
    post: 1,
    viewDist: 1100,
  },
  high: {
    dpr: 1.5,
    msaa: 4,
    shadow: 2048,
    shadowDist: 110,
    bloom: 5,
    reflections: 0.5,
    particles: 1,
    foliage: 1,
    terrain: 1,
    envCube: 64,
    post: 2,
    viewDist: 1800,
  },
  ultra: {
    dpr: 2,
    msaa: 4,
    shadow: 3072,
    shadowDist: 150,
    bloom: 6,
    reflections: 0.75,
    particles: 1.4,
    foliage: 1.3,
    terrain: 1.2,
    envCube: 128,
    post: 3,
    viewDist: 2600,
  },
};
export const TIER_NAMES = Object.keys(TIERS);

// What the graphics chip calls itself says more than anything else a browser tells: Safari keeps quiet about memory, and a weak laptop can have eight cores.
const WEAK =
  /swiftshader|llvmpipe|software|basic render|intel.*\b(hd graphics|gma)|mali-(t|4|g31|g51|g52|g57)|adreno.*\b([345]\d\d|6[0-3]\d)\b|powervr/i;
const FAIR = /intel|vega|radeon\(?t?m?\)? graphics|adreno.*\b(6[4-9]\d|7[01]\d)\b|mali-g[67]\d\b/i;
const PHONE = /android|iphone|ipad|ipod/i;

function chip() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2'),
      known = gl?.getExtension('WEBGL_debug_renderer_info');
    const name = gl ? String(gl.getParameter(known ? known.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : '';
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch {
    return '';
  }
}

/** The tier to begin with. chip: what the graphics chip calls itself; touch: a phone or tablet; cores, memory (GB): what the browser says, if it says anything. */
export function tierFor({ chip = '', touch = false, cores = 4, memory = 0 }) {
  if (WEAK.test(chip)) return 'low';
  if (touch)
    return /apple/i.test(chip) ||
      FAIR.test(chip) ||
      (cores >= 8 && memory >= 6) ||
      /adreno.*\b(7[2-9]\d|8\d\d)\b|mali-g\d{3}|immortalis|xclipse/i.test(chip)
      ? 'medium'
      : 'low';
  if (FAIR.test(chip)) return 'medium';
  return cores >= 8 ? 'high' : cores >= 4 ? 'medium' : 'low';
}

let first = null;
export const quality = {
  tier: 'high',
  ...TIERS.high,
  set(t) {
    if (!TIERS[t]) return;
    Object.assign(quality, TIERS[t]);
    quality.tier = t;
  },
  /** Best guess before anything has been measured. The Stage then adapts resolution to the real frame rate, and the game steps down a tier if that is not enough. */
  guess() {
    return (first ||= tierFor({
      chip: chip(),
      cores: navigator.hardwareConcurrency,
      memory: navigator.deviceMemory,
      touch:
        PHONE.test(navigator.userAgent) ||
        matchMedia('(pointer:coarse)').matches ||
        (navigator.maxTouchPoints > 1 && /macintosh/i.test(navigator.userAgent)), // an iPad calls itself a Mac, also with a trackpad on
    }));
  },
};
