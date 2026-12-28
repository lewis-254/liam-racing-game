// How a photograph is printed. The finished picture goes in as a texture and comes out as one of five prints.
//   const press = new Press(stage, worldId);   press.look = 'kanga';
//   view.print = press                          the stage hands it every picture (see Stage.view)
//   press.nth = 0, 1, 2 ...                     exposures of the same picture, laid over each other: smoother every time. -1: a single one
//   press.onto(target, picture)                 print once more, at any size: for the file that is kept
//   press.samples(w, h, box)                    all five prints at once, tiny, as pixels for the swatches
// All sizes in the prints are counted in units of 1/720 of the picture's short side, so a small and a large print look alike.
import * as THREE from 'three';
import { pass } from '../../render/post.js';
import { GLSL_NOISE } from '../../render/shared.js';

export const LOOKS = [
  { id: 'plain', name: 'Natural' },
  { id: 'faded', name: 'Faded' },
  { id: 'kanga', name: 'Kanga' },
  { id: 'night', name: 'Night' },
  { id: 'tv', name: 'Old TV' },
];
/** What each world prints with: the cloth, the bright ink, the dark ink, and the lamp colour of the night print. */
const INKS = {
  pwani: ['#FFF7E6', '#FF6A4D', '#08384D', '#FFB36B'],
  nyika: ['#FFF0D2', '#D9481C', '#2A120C', '#FFB52E'],
  jiji: ['#FFF6E8', '#FF8A2B', '#24146E', '#FF9A3D'],
  ziwa: ['#FFF1E2', '#FF7390', '#4B1540', '#FF8FA6'],
  moto: ['#FFEFC4', '#FF5A1F', '#1C141F', '#FF7A2E'],
  kilele: ['#F6FBFC', '#5B9BD0', '#0F2A56', '#FF9C7A'],
  nyota: ['#FFF4DC', '#F2A81D', '#1A1250', '#FFC83D'],
};
/** A swatch is so small that dots and lines have to be coarser than in the picture. */
const COARSE = { plain: 1, faded: 1.6, kanga: 3.1, night: 3.1, tv: 2.6 };

const COMMON =
  GLSL_NOISE +
  /* glsl */ `
varying vec2 vUv;
uniform sampler2D tPic;
uniform vec4 uCrop;               // the part of the picture that is printed
uniform vec2 uSize;               // the print, in pixels
uniform float uUnit, uTexel, uFlip;   // pixels in a unit; how many pixels of the picture lie under one of the print
uniform vec3 uCloth, uHot, uDark, uLamp;
uniform int uLook;

float lum(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
vec2 place(vec2 u) { return uCrop.xy + clamp(u, 0., 1.) * uCrop.zw; }
vec3 pic(vec2 u) { return texture2D(tPic, place(u)).rgb; }
/** The picture, blurred over r units. */
vec3 soft(vec2 u, float r) {
  float px = r * uUnit, lod = log2(max(1., px * uTexel * .8));
  vec2 a = px * .55 / uSize, b = vec2(a.x, -a.y);
  return (texture2DLodEXT(tPic, place(u + a), lod) + texture2DLodEXT(tPic, place(u - a), lod)
        + texture2DLodEXT(tPic, place(u + b), lod) + texture2DLodEXT(tPic, place(u - b), lod)).rgb * .25;
}
/** -1 blue .. 0 grey .. 1 red and gold, whatever the light. */
float ember(vec3 c) { float m = max(c.r, max(c.g, c.b)); return (c.r - c.b) / max(m, .12) * smoothstep(.03, .18, m); }
/** An edge between two inks, as sharp as the pixels allow. */
float cut(float edge, float v) { float w = max(fwidth(v), 1e-4) * .7; return smoothstep(edge - w, edge + w, v); }
`;

// A print that has lain on a dashboard for years. The three dyes have lost strength, cyan most of all, and the paper has gone cream.
const FADED = /* glsl */ `
vec3 faded(vec2 u) {
  vec2 p = u * uSize / uUnit, e = min(u, 1. - u) * uSize / uUnit;
  vec3 c = mix(pic(u), soft(u, 2.), .40);
  float sun = smoothstep(.15, 1.25, u.x * .75 + u.y * .55 + .10 * vnoise(p * .006));
  float rim = 1. - smoothstep(0., 90., min(e.x, e.y) + 22. * vnoise(p * .03));
  vec3 dye = min(-log(clamp(c, .01, 1.)), 2.7);
  dye *= mix(vec3(.66, .86, .78), vec3(.40, .70, .52), clamp(sun + rim * .5, 0., 1.));
  vec3 paper = mix(vec3(1., .962, .872), vec3(1., .925, .775), clamp(rim + sun * .4, 0., 1.));
  c = paper * exp(-dye);
  c += vec3(.050, .018, .036) * (1. - lum(c));                                            // blacks turn to plum
  float leak = exp(-pow(distance(u, vec2(1.06, .74)) * 2.6, 2.)) * (.75 + .35 * vnoise(vec2(u.y * 5., 3.)));
  c = 1. - (1. - c) * (1. - vec3(1., .43, .12) * leak * .62);
  float grain = vnoise(p * 1.1) + vnoise(p * .47 + 31.) - 1.;
  c += grain * .024;
  float scuff = step(.90, vnoise(p * vec2(.16, .22) + 7.)) * step(.62, vnoise(p * 1.7)) * (1. - smoothstep(2., 26., min(e.x, e.y)));
  return mix(c, paper, scuff * .8);
}`;

// Two inks on cotton. The dark plate is cut from shadows and outlines, the bright one is dots that swell into solid colour; they never quite line up.
const KANGA = /* glsl */ `
float tone(vec3 c, float wide) { return lum(c) + (.50 - wide) * mix(.22, .85, smoothstep(.42, .10, wide)) + .13 * ember(c); }
vec3 kanga(vec2 u) {
  vec2 p = u * uSize / uUnit, slip = vec2(1.5, -1.1) * uUnit / uSize;
  float salt = (vnoise(p * .30) - .5) * .035 + (vnoise(p * 1.3) - .5) * .025, wide = lum(soft(u, 95.));
  float edge = lum(soft(u, 1.5)) - lum(soft(u, 4.2)), t = tone(soft(u, 2.), wide);
  float dark = 1. - cut(.395 + salt, t + edge * 3.2);
  vec3 c = soft(u + slip, 2.4);
  float mx = max(c.r, max(c.g, c.b)), colour = (mx - min(c.r, min(c.g, c.b))) / max(mx, .05) * smoothstep(.10, .45, mx);
  float want = clamp((.90 - tone(c, wide)) / .47 + (colour - .62) * 1.1, 0., 1.) + salt;     // how much of the cloth the bright ink covers
  vec2 q = mat2(.7071, -.7071, .7071, .7071) * p / 7.4, f = fract(q) - .5;
  float dots = 1. - cut(sqrt(max(want, 0.)) * .745, length(f));
  float hot = want < .035 ? 0. : dots;
  vec2 th = fract(p * .36);
  float weave = 1. - .055 * step(.5, abs(step(.5, th.x) - step(.5, th.y))) - .03 * vnoise(p * vec2(.9, .14));
  vec3 col = mix(uCloth, uHot, hot * (.965 - salt));
  col = mix(col, mix(uDark, uDark * uHot, .25), dark);
  return col * weave;
}`;

// Scratched out of black board with a needle: light is drawn, darkness is what was there already. Lamps and warm paint get a colour of their own.
const NIGHT = /* glsl */ `
float needle(vec2 p, vec2 dir, float gap, float bend, float light) {
  float s = abs(fract(dot(p, dir) / gap + bend) - .5) * 2.;                                   // 0 on the line, 1 between two
  return cut(1. - light, 1. - s);
}
vec3 night(vec2 u) {
  vec2 p = u * uSize / uUnit;
  p += (vec2(vnoise(p * .045), vnoise(p * .045 + 40.)) - .5) * 5.;
  vec3 c = soft(u, 1.6);
  float w = lum(soft(u, 80.)), l = lum(c), near = lum(soft(u, 7.)), hot = ember(c);
  float t = mix(l * .85, .17 + (l - w) * 1.9, .80) + .17 * max(hot, 0.);                          // it is always night: only what stands out is lit
  t = clamp(t * mix(1., .62, smoothstep(.45, 1., u.y) * (1. - max(hot, 0.))), 0., 1.);           // and it comes down from above
  float warm = smoothstep(.25, .62, hot - .5 * max(ember(soft(u, 95.)), 0.));                     // warmer than what is around it
  float bend = near * 2.6;
  float one = needle(p, normalize(vec2(.34, 1.)), 5.4, bend, smoothstep(.03, .72, t) * .92);
  float two = needle(p, normalize(vec2(1., -.52)), 5.4, -bend, smoothstep(.52, 1.05, t) * .95);
  float line = cut(.034, lum(soft(u, 1.1)) - lum(soft(u, 3.4)));                                // the bright side of every edge
  float ink = clamp(max(max(one, two), line * smoothstep(.10, .30, l)), 0., 1.);
  vec3 board = mix(vec3(.050, .040, .135), vec3(.085, .070, .235), vnoise(p * .02) * .6 + .4 * (1. - u.y)) + uDark * .10;
  board += .012 * (vnoise(p * .9) - .5);
  vec3 chalk = mix(vec3(.80, .87, 1.), uLamp, warm);
  return mix(board, chalk * (.80 + .26 * t), ink);
}`;

// Saturday morning on the set in the corner shop: a round tube, 160 lines, colour that will not stay inside its outline.
const TV = /* glsl */ `
vec3 tv(vec2 u) {
  vec2 q = u * 2. - 1., wide = uSize / min(uSize.x, uSize.y);
  q *= 1. + vec2(.030, .046) * (q.yx * q.yx);
  vec2 edge = (1. - abs(q)) * uSize / uUnit, k = max(vec2(44.) - edge, 0.);
  float glass = 1. - smoothstep(-3., 2., length(k) - 44.);
  u = q * .5 + .5;
  float lines = 160. * wide.y, y = u.y * lines, row = (floor(y) + .5) / lines, off = fract(y) - .5;
  float fine = smoothstep(1.5, 3.6, 4.5 * uUnit);                                                  // finer than the pixels: no pattern
  float shake = (hash11(floor(y) + 3.) - .5) * .8 * uUnit / uSize.x;
  vec2 at = vec2(u.x + shake, mix(u.y, row, .75 * fine)), side = vec2(uUnit / uSize.x, 0.);
  float y0 = lum(soft(at, 1.3)), y1 = lum(soft(at - side * 3., 1.3)), y2 = lum(soft(at + side * 3., 1.3)), ghost = lum(soft(at - side * 19., 2.5));
  float luma = (y0 * 1.9 - (y1 + y2) * .30) / 1.30 + (ghost - .4) * .08;
  vec3 far = soft(at - side * 4.5, 8.);
  vec3 c = luma + (far - lum(far)) * 1.75;                                                        // sharp light, smeared colour
  c = mix(c, c * c * (3. - 2. * c), .45);
  float beam = exp(-off * off * mix(9., 2.2, clamp(lum(c), 0., 1.)));
  vec3 three = fract(u.x * uSize.x / uUnit / 5.4 + vec3(0., .3333, .6667)), mask = mix(vec3(.74), vec3(1.30), smoothstep(.44, .16, abs(three - .5)));
  c *= mix(vec3(1.05), beam * mask * 1.34, fine);
  c += soft(u, 14.) * .16;                                                                         // the glow of the tube
  c += (hash21(floor(vec2(u.x * uSize.x / uUnit * .4, y)) + 9.) - .5) * .05;
  c *= 1.03 + .10 * smoothstep(.09, 0., abs(u.y - .30));                                           // a bar of light, rolling through
  c *= 1. - .42 * smoothstep(.55, 1.35, length(q));
  c += vec3(.05, .06, .07) * smoothstep(.55, 0., length((u - vec2(.24, .84)) * vec2(1., 1.7)));    // the shop window in the glass
  return mix(vec3(.020, .018, .030), c, glass);
}`;

const MAIN = /* glsl */ `
void main() {
  vec2 u = vec2(vUv.x, uFlip > .5 ? 1. - vUv.y : vUv.y);
  vec3 c = uLook == 1 ? faded(u) : uLook == 2 ? kanga(u) : uLook == 3 ? night(u) : uLook == 4 ? tv(u) : pic(u);
  gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
}`;

const rgb = hex => new THREE.Color(hex).convertLinearToSRGB(); // these inks are laid on a finished picture: they are not lit any more
const FULL = [0, 0, 1, 1];

/** Eight bits, smaller copies for the blurs. For the paper, and for prints that are read back. */
export function sheet(w, h, small = true) {
  const t = new THREE.WebGLRenderTarget(w, h, {
    depthBuffer: false,
    generateMipmaps: small,
    minFilter: small ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  t.texture.name = 'photo paper';
  return t;
}

const LAYER = 'varying vec2 vUv;uniform sampler2D tPic;uniform float uShare;void main(){gl_FragColor=vec4(texture2D(tPic,vUv).rgb,uShare);}';
let layer = null;
/** Lay one exposure over the others. share: how much of the result it makes up, 1 for the first. */
export function overlay(passes, picture, onto, share) {
  layer ||= pass(LAYER, { tPic: { value: null }, uShare: { value: 1 } }, {}, { transparent: true, blending: THREE.NormalBlending });
  layer.uniforms.tPic.value = picture.texture;
  layer.uniforms.uShare.value = share;
  passes.draw(layer, onto, 0, 0, onto.width, onto.height, { clear: false });
}

export class Press {
  constructor(stage, world) {
    const [cloth, hot, dark, lamp] = (INKS[world] || INKS.pwani).map(rgb),
      u = v => ({ value: v });
    this.stage = stage;
    this.look = 'plain';
    this.sheet = null; // the picture as it came from the camera
    this.stack = null; // the average of all exposures so far
    this.nth = -1;
    this.u = {
      tPic: u(null),
      uCrop: u(new THREE.Vector4()),
      uSize: u(new THREE.Vector2()),
      uUnit: u(1),
      uTexel: u(1),
      uFlip: u(0),
      uLook: u(0),
      uCloth: u(cloth),
      uHot: u(hot),
      uDark: u(dark),
      uLamp: u(lamp),
    };
    this.mat = pass(COMMON + FADED + KANGA + NIGHT + TV + MAIN, this.u);
  }

  /** The stage asks for something to draw the picture on. */
  paper(w, h) {
    if (!this.sheet || this.sheet.width !== w || this.sheet.height !== h) {
      this.sheet?.dispose();
      this.stack?.dispose();
      this.sheet = sheet(w, h);
      this.stack = null;
    }
    return this.sheet;
  }
  /** The picture is on the paper: put the print on the canvas. */
  press(x, y, w, h) {
    if (this.nth === 0) this.stack ||= sheet(w, h);
    const many = this.nth >= 0 && this.stack;
    if (many) overlay(this.stage.post.passes, this.sheet, this.stack, 1 / (this.nth + 1));
    this.ink(this.look, many ? this.stack : this.sheet, null, x, y, w, h);
  }

  /** Print a picture into a target of any size. flip: upside down, which is how a texture is read back the right way up. */
  onto(target, picture = this.sheet, { look = this.look, flip = false } = {}) {
    this.ink(look, picture, target, 0, 0, target.width, target.height, FULL, 1, flip);
  }

  ink(look, picture, target, x, y, w, h, crop = FULL, coarse = 1, flip = false) {
    const u = this.u;
    u.uLook.value = LOOKS.findIndex(l => l.id === look);
    u.tPic.value = picture.texture;
    u.uCrop.value.fromArray(crop);
    u.uSize.value.set(w, h);
    u.uUnit.value = (Math.min(w, h) / 720) * coarse;
    u.uTexel.value = (picture.height * crop[3]) / h;
    u.uFlip.value = flip ? 1 : 0;
    this.stage.post.passes.draw(this.mat, target, x, y, w, h, { clear: false });
  }

  /** The five prints side by side, w by h pixels each. box: which part of the picture they show. Resolves with the pixels, first row first. */
  async samples(w, h, box) {
    if (!this.sheet || this.busy) return null;
    if (!this.tray || this.tray.width !== w * LOOKS.length || this.tray.height !== h) {
      this.tray?.dispose();
      this.tray = sheet(w * LOOKS.length, h, false);
    }
    LOOKS.forEach((l, i) => this.ink(l.id, this.sheet, this.tray, i * w, 0, w, h, box, COARSE[l.id], true));
    this.stage.renderer.setRenderTarget(null);
    const pixels = new Uint8Array(w * LOOKS.length * h * 4);
    this.busy = true;
    try {
      await this.stage.renderer.readRenderTargetPixelsAsync(this.tray, 0, 0, w * LOOKS.length, h, pixels);
    } catch {
      return null;
    } finally {
      this.busy = false;
    }
    return pixels;
  }

  dispose() {
    for (const t of [this.sheet, this.stack, this.tray]) t?.dispose();
    this.mat.dispose();
    this.sheet = this.stack = this.tray = null;
  }
}
