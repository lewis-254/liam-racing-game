// Small prints used as icons: feather, shilingi, egg, and a few marks. All of them take the cloth's own inks.
import { frag } from './dom.js';
import { Print, svg, ell, ring, star, curve, limb, poly, T, xf } from './prints/pen.js';
import { blade, eggPath, eggMarks } from './prints/emblems.js';
const INK = '#17153B';
const featherPrint = (() => {
  const p = new Print(100, 100);
  const F = curve([
    [50, 97, 1],
    [43, 84],
    [31, 70],
    [27, 48],
    [34, 24],
    [55, 2, 1],
    [71, 22],
    [75, 44],
    [69, 64],
    [58, 80],
  ]);
  p.ink('edge', F);
  p.ink(
    'cut',
    limb(
      [
        [49, 100],
        [50, 74],
        [52, 46],
        [55, 16],
      ],
      [7, 6, 4.4, 0.6],
      { cap: 'flat' },
    ),
    [
      [-1, 58, 27],
      [-1, 40, 25],
      [1, 50, 76],
      [1, 32, 74],
    ].map(([s, y, x]) =>
      poly([
        [x, y - 5],
        [51 + s * -1, y + 9],
        [x, y + 2],
      ]),
    ),
  );
  return p;
})();
/** An earned feather is gold; one still to earn is only stitched on. */
export function featherIcon(got = true, cls = '') {
  const F = featherPrint.L[0][1];
  return frag(
    got
      ? `<svg viewBox="20 -4 62 108" class="feather ${cls}" aria-hidden="true"><path d="${F}" fill="#FFB21A" stroke="${INK}" stroke-width="7" stroke-linejoin="round" paint-order="stroke"/><path d="${featherPrint.L[1][1]}" fill="${INK}"/></svg>`
      : `<svg viewBox="20 -4 62 108" class="feather no ${cls}" aria-hidden="true"><path d="${F}" fill="none" stroke="currentColor" stroke-width="5" stroke-dasharray="9 6" stroke-linejoin="round" opacity=".75"/></svg>`,
  );
}
export function coin(cls = 'coin') {
  return frag(
    `<span class="${cls}"><svg viewBox="0 0 100 100" aria-hidden="true"><path fill="${INK}" d="${ell(50, 50, 49)}"/><path fill="#FFB21A" d="${ell(50, 50, 42)}"/><path fill="${INK}" d="${ring(50, 50, 33, 29)}${star(50, 50, 8, 20, 9)}"/></svg></span>`,
  );
}
export function eggIcon(cls = 'egg') {
  const p = new Print();
  p.ink(INK, eggPath(114, 0.8)).ink('#FFB21A', eggPath(100, 0.78));
  eggMarks(p);
  return frag(`<span class="${cls}">${svg(p, {}, { box: [-50, -60, 100, 120] })}</span>`);
}
const BUNDLE = 'M7 33C3 46 13 55 30 55C47 55 57 46 53 33C48 23 39 20 30 20C21 20 12 23 7 33Z',
  EARS = 'M30 21C23 6 9 1 9 10C10 18 21 20 30 21ZM30 21C37 6 51 1 51 10C50 18 39 20 30 21Z';
/** A parcel tied up in cloth: printed when you have found it, only stitched on while it is still out there. */
export const parcelIcon = (got, cloth = '#FFB21A', tie = '#E0221B') =>
  frag(
    got
      ? `<svg viewBox="0 0 60 60" class="parcel" aria-hidden="true"><g stroke="${INK}" stroke-width="5" stroke-linejoin="round" paint-order="stroke"><path fill="${cloth}" d="${BUNDLE}"/><path fill="${tie}" d="${EARS}"/></g><path fill="none" stroke="${tie}" stroke-width="5" d="M8 41Q30 52 52 41"/></svg>`
      : `<svg viewBox="0 0 60 60" class="parcel no" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="3.4" stroke-dasharray="6 4.4" stroke-linejoin="round" opacity=".8" d="${BUNDLE}${EARS}"/></svg>`,
  );
/** Triangles for left and right, saw-teeth rather than chevrons. */
export const tooth = dir =>
  frag(
    `<svg viewBox="0 0 20 20" class="tooth" aria-hidden="true"><path fill="currentColor" d="${dir === 'left' ? 'M16 2L4 10L16 18Z' : dir === 'right' ? 'M4 2L16 10L4 18Z' : dir === 'up' ? 'M2 16L10 4L18 16Z' : 'M2 4L10 16L18 4Z'}"/></svg>`,
  );
export const lock = () =>
  frag(
    `<svg viewBox="0 0 40 48" class="lock" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="5.5" d="M10 24V14C10 0 30 0 30 14V24"/><path fill="currentColor" d="M3 21H37V46H3Z"/></svg>`,
  );
export const cross = () =>
  frag(
    `<svg viewBox="0 0 20 20" class="tooth" aria-hidden="true"><path fill="currentColor" d="M4 1L10 7L16 1L19 4L13 10L19 16L16 19L10 13L4 19L1 16L7 10L1 4Z"/></svg>`,
  );
