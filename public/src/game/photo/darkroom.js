// The darkroom: from what the camera sees to a file that can be kept or sent.
//   const { blob, name, canvas, ms } = await develop(photo, { tall });
//   canSend()                         can this device hand a picture to other apps?
//   await send(blob, name, text)      'sent' | 'cancelled' | 'ask' (it wants to be asked by a fresh tap) | 'no'
//   keep(blob, name)                  into the downloads
import { quality } from '../../core/quality.js';
import { drawCard } from '../postcard.js';
import { sheet, overlay } from './looks.js';

const SIZES = [2400, 1800, 1200]; // pixels on the long side; the next one down is tried when the machine runs out of memory
const FINE = 0.93; // quality of the JPEG
/** The picture is taken several times, each a fraction of a pixel aside, and the exposures are laid over each other: smooth edges, smooth blur. */
const SHAKE = [
  [-0.125, -0.375],
  [0.375, -0.125],
  [0.125, 0.375],
  [-0.375, 0.125],
];

const weak = () => quality.tier === 'low' || (navigator.deviceMemory || 8) < 4;
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/** Everything between the shutter and the finished print. */
export async function develop(photo, { tall }) {
  const began = performance.now(),
    most = Math.min(photo.app.stage.renderer.capabilities.maxTextureSize, weak() ? 1800 : 2400);
  let wrong = null;
  for (const size of SIZES.filter(s => s <= most)) {
    try {
      const print = await enlarge(photo, size, tall),
        blob = await jpeg(print);
      return { blob, name: photo.facts.file, canvas: print, ms: performance.now() - began };
    } catch (e) {
      wrong = e;
    }
  }
  throw wrong || new Error('no size fits');
}

/** One print, size pixels on its long side. */
async function enlarge(photo, size, tall) {
  if (photo.kind !== 'card') {
    const a = photo.aspect,
      W = Math.round(a > 1 ? size : size * a),
      H = Math.round(a > 1 ? size / a : size);
    return expose(photo, W, H);
  }
  const { size: whole, window } = photo.card(tall),
    W = Math.round(tall ? (size * 2) / 3 : size),
    H = Math.round(tall ? size : (size * 2) / 3),
    unit = W / whole[0];
  // the photograph reaches a pixel under the edge of its window, so no paper shows through
  const x = Math.floor(window[0] * unit) - 1,
    y = Math.floor(window[1] * unit) - 1,
    w = Math.ceil(window[2] * unit) + 3,
    h = Math.ceil(window[3] * unit) + 3;
  const [picture] = await Promise.all([expose(photo, w, h), document.fonts.ready]);
  const print = canvas(W, H),
    ctx = print.getContext('2d');
  drawCard(ctx, W, photo.facts, tall);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.drawImage(picture, x, y);
  picture.width = picture.height = 1; // give the memory back at once: phones are short of it
  return print;
}

/** What the camera sees, w by h pixels, printed in the chosen look. Resolves with a canvas. */
async function expose(photo, w, h) {
  const {
      app: { stage },
      camera,
      press,
      view,
    } = photo,
    { renderer, post } = stage,
    gl = renderer.getContext();
  const one = sheet(w, h, false),
    all = sheet(w, h, true),
    focus = view.fx.focus;
  let n = 0;
  const print = { paper: () => one, press: () => overlay(post.passes, one, all, 1 / ++n) };
  while (gl.getError() !== gl.NO_ERROR) {
    /* what happened before is not ours */
  }
  const give = stage.lend({ ...view, rect: [0, 0, 1, 1], print }, w, h);
  try {
    SHAKE.forEach(([x, y], i) => {
      if (focus) {
        // the blur is made of dots in rings: move the rings as well
        const k = 0.92 + 0.05 * i;
        view.fx.focus = { ...focus, radius: focus.radius * k, strength: focus.strength / k };
      }
      camera.setViewOffset(w, h, x, y, w, h);
      stage.render(0);
    });
    if (stage.lost || gl.getError() === gl.OUT_OF_MEMORY) throw new Error('out of memory');
    press.onto(one, all, { flip: true });
    renderer.setRenderTarget(null);
    const pixels = new Uint8Array(w * h * 4),
      read = renderer.readRenderTargetPixelsAsync(one, 0, 0, w, h, pixels);
    finish();
    await read;
    if (!pixels[3]) throw new Error('an empty picture');
    const out = canvas(w, h);
    out.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer), w, h), 0, 0);
    return out;
  } finally {
    finish();
    one.dispose();
    all.dispose();
  }

  /** The stage goes back to the screen, once. */
  function finish() {
    view.fx.focus = focus;
    if (camera.view) camera.clearViewOffset();
    if (stage.views[0]?.print === print) give();
  }
}

const jpeg = c => new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('no picture came out'))), 'image/jpeg', FINE));

// ── out of the door ──────────────────────────────────────────────────────────
const file = (blob, name) => new File([blob], name, { type: 'image/jpeg' });

export function canSend() {
  if (!navigator.share || !navigator.canShare || !matchMedia('(pointer: coarse)').matches) return false;
  try {
    return navigator.canShare({ files: [file(new Blob(['x'], { type: 'image/jpeg' }), 'x.jpg')] });
  } catch {
    return false;
  }
}
export async function send(blob, name, text) {
  try {
    await navigator.share({ files: [file(blob, name)], text });
    return 'sent';
  } catch (e) {
    return e.name === 'AbortError' ? 'cancelled' : e.name === 'NotAllowedError' ? 'ask' : 'no';
  }
}
export function keep(blob, name) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
