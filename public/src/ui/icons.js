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
/** What a comment is about, in one flat shape each. */
const MARKS = {
  flag: 'M4 1H7V23H4ZM8.5 3H21L17.5 8L21 13H8.5Z',
  up: 'M12 2L22 13H16V22H8V13H2Z',
  down: 'M12 22L2 11H8V2H16V11H22Z',
  spark: 'M12 1L14.6 9.4L23 12L14.6 14.6L12 23L9.4 14.6L1 12L9.4 9.4Z',
  jump: 'M1 21L15 10V21ZM15 3L23 5L18 11L17 7.8L9 10.5L8 7.6L16 5.2Z',
  egg: 'M12 1C17 1 21 9 21 14.5C21 19.8 17 23 12 23C7 23 3 19.8 3 14.5C3 9 7 1 12 1Z',
  slide: 'M7 2C12 7 1 11 6 22H10C5 11 16 7 11 2ZM15 2C20 7 9 11 14 22H18C13 11 24 7 19 2Z',
  train: 'M5 2H19V17H5ZM8 5V10H16V5ZM7 12.5V15H10V12.5ZM14 12.5V15H17V12.5ZM6 18H9.5L7 23H3.5ZM14.5 18H18L20.5 23H17Z',
  storm: 'M2 3H22V6.5H2ZM5 9H20V12.5H5ZM8 15H17V18.5H8ZM10.5 20.5H14V23H10.5Z',
  drop: 'M12 1C17 8 20 11.5 20 15.5C20 20 16.5 23 12 23C7.5 23 4 20 4 15.5C4 11.5 7 8 12 1Z',
  note: 'M9 2L21 1V17.5A4 3.4 0 1 1 18 14.2V6L12 6.6V19.5A4 3.4 0 1 1 9 16.2Z',
  bolt: 'M14 1L3 14H10.5L8 23L21 9H13Z',
  fire: 'M13 1C14 7 20 9 20 15.5C20 20 16.5 23 12 23C7.5 23 4 20 4 15.5C4 12 6 10 7 7C8.5 8 9 9.5 9.5 11C11.5 8.5 12.5 5 13 1Z',
  snow: 'M10.5 1H13.5V9.4L20.8 5.2L22.3 7.8L15 12L22.3 16.2L20.8 18.8L13.5 14.6V23H10.5V14.6L3.2 18.8L1.7 16.2L9 12L1.7 7.8L3.2 5.2L10.5 9.4Z',
  sun: 'M12 6A6 6 0 1 1 11.99 6ZM11 0H13V4H11ZM11 20H13V24H11ZM0 11H4V13H0ZM20 11H24V13H20ZM3 4.4L4.4 3L7.2 5.8L5.8 7.2ZM16.8 18.2L18.2 16.8L21 19.6L19.6 21ZM19.6 3L21 4.4L18.2 7.2L16.8 5.8ZM3 19.6L5.8 16.8L7.2 18.2L4.4 21Z',
  lamp: 'M13 3C4 3 2 8 2 12C2 16 4 21 13 21ZM15.5 4H23V7H15.5ZM15.5 10.5H23V13.5H15.5ZM15.5 17H23V20H15.5Z',
  look: 'M12 4C18 4 22 9 23 12C22 15 18 20 12 20C6 20 2 15 1 12C2 9 6 4 12 4ZM12 7.5A4.5 4.5 0 1 0 12.01 7.5Z',
  parcel: 'M2 9H10.5V22H2ZM13.5 9H22V22H13.5ZM12 7C10 2 4 1 4.5 4.5C5 7 9 7.5 12 7.5C15 7.5 19 7 19.5 4.5C20 1 14 2 12 7Z',
};
export const mark = name =>
  frag(
    `<svg viewBox="0 0 24 24" class="mark" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${MARKS[name] || MARKS.flag}"/></svg>`,
  );
export const MARK_IDS = Object.keys(MARKS);
