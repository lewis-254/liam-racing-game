// The part of the window that the screen on top leaves open, and how far the camera's lens must slide to put the car there.
//   room(screen) -> { box: [left, top, right, bottom] in fractions of the window, hide }.  hide: the car would only be cut in half, so keep it out of sight
import { clamp } from '../core/math.js';
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
/** An element's place in the layout, whatever its animation is doing. */
export const place = e => ({ l: e.offsetLeft, t: e.offsetTop, r: e.offsetLeft + e.offsetWidth, b: e.offsetTop + e.offsetHeight });
/** What a cloth hung along one side leaves over, its printed hem included. */
export function beside(cloth, W = innerWidth, H = innerHeight) {
  if (!cloth) return [0, 0, 1, 1];
  const p = place(cloth),
    hem = 3.6 * rem(),
    wide = p.r - p.l > W * 0.9,
    high = p.b - p.t > H * 0.9;
  if (wide && high) return null;
  if (wide) return p.t > H - p.b ? [0, 0, 1, (p.t - hem) / H] : [0, (p.b + hem) / H, 1, 1];
  if (high) return p.l > W - p.r ? [0, 0, (p.l - hem) / W, 1] : [(p.r + hem) / W, 0, 1, 1];
  return [0, 0, 1, 1];
}
export function room(screen) {
  if (!screen) return null;
  const r = screen.room ? screen.room(innerWidth, innerHeight) : { box: beside(screen.el.querySelector('.cloth')) };
  return r?.box && r.box[2] - r.box[0] > 0.2 && r.box[3] - r.box[1] > 0.12 ? r : null;
}
const EDGE = [0.03, 0.035];
/** How far to move the span c0..c1 so that it lies within r0..r1. What does not fit goes in the middle. */
const inside = (c0, c1, r0, r1) => (c1 - c0 > r1 - r0 ? (r0 + r1 - c0 - c1) / 2 : c0 < r0 ? r0 - c0 : c1 > r1 ? r1 - c1 : 0);
/** car: its box in the picture, [left, top, right, bottom]. -> { x, y } the way to slide, right and down, in fractions of the window; wide: how much more to show, when the car is too large for the space. Never further than needed: the picture was composed by hand. */
export function slide(car, r, aspect = 1.78) {
  if (!car || !r) return { x: 0, y: 0, wide: 1 };
  if (r.hide) return { x: 0, y: clamp(r.box[3] + 0.012 - car[1], 0, 0.42), wide: 1 };
  const far = 0.42 * Math.max(1, 1.78 / aspect); // an upright phone shows a narrow slice of a wide picture: it may slide further
  const [l, t, w, h] = [r.box[0] + EDGE[0], r.box[1] + EDGE[1], r.box[2] - EDGE[0], r.box[3] - EDGE[1]],
    wide = clamp(Math.max((car[2] - car[0]) / (w - l), (car[3] - car[1]) / (h - t)), 1, 1.7),
    c = car.map(v => 0.5 + (v - 0.5) / wide);
  return { x: clamp(inside(c[0], c[2], l, w), -far, far), y: clamp(inside(c[1], c[3], t, h), -0.45, 0.45), wide };
}
