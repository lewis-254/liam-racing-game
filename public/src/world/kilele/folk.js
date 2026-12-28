// People at five thousand metres: big coats, scarves, hands held out to the fire.
import { figure, seated, SKIN, WEAR, Crowd } from '../props/people.js';
import { crowdOf } from '../props/scenes.js';
import { prop, structMaterial } from '../props/signs.js';

const COATS = ['#e0301f', '#ffb21a', '#12b5ae', '#ff6a4d', '#6a4be0', '#2f7d3b'];
const LEGS = ['#24345c', '#33333d', '#5a4636'];

// What somebody by a fire is doing: warming their hands, standing with a mug, or sitting on a log
const POSES = {
  warm: { L: [0.22, 1.05, 0.25, 0.35], R: [0.22, 1.0, 0.25, 0.4], lean: 0.12 },
  mug: { L: [0.12, 0.1, 0.1, 0.3], R: [0.2, 0.55, 0.5, 1.7], head: [0.15, 0.06, 0] },
  sit: { ...seated(0.46, { spread: 0.16, reach: 0.25 }), L: [0.2, 0.7, 0.5, 1], R: [0.2, 0.75, 0.5, 1], lean: 0.25 },
};

/** One person, drawn once and planted many times. */
function person(pose, seed) {
  const coat = COATS[seed % 6],
    o = {
      wear: ['trousers', 'long', 'vest', 'shawl', seed % 3 === 1 ? 'scarf' : 'cap'],
      skin: SKIN[(seed * 3) % 7],
      top: coat,
      bottom: LEGS[seed % 3],
      accent: COATS[(seed + 2) % 6],
      ...POSES[pose],
    };
  const draw = lod => k => {
    k.group({ s: 1.04 }, () => figure(k, { lod, ...o }));
    k.ground(0.6, 0.25);
  };
  return prop(
    [
      [draw(0), 40],
      [draw(1), 110],
      [draw(2), 260],
    ],
    { material: structMaterial({ double: true }) },
  );
}

/** Everyone who sits or stands still goes into the batch of the camps. spots: [{ x, y, z, ry, pose }] */
export function campers(batch, spots) {
  const made = new Map();
  spots.forEach(({ pose, ...at }, i) => {
    const seed = 1 + ((i * 3) % 4),
      key = pose + seed;
    if (!made.has(key)) made.set(key, person(pose, seed + pose.length));
    batch.add(made.get(key), at);
  });
}

const bit = name => 1 << WEAR[name];
const COLD = bit('short') | bit('shorts') | bit('shins') | bit('hat') | bit('umbrella');

/** People who wave and jump, dressed for the snow whatever they had on. */
export function crowd(ctx, items, seed) {
  const list = items.map((it, i) => ({
    action: ['wave', 'cheer', 'clap', 'flag', 'cheer', 'phone'][(i * 5 + seed) % 6],
    kind: ['man', 'kanga', 'man', 'youth', 'child'][(i * 3 + seed) % 5],
    ...it,
  }));
  const c = crowdOf(ctx, list, { seed, reach: 220, mood: 0.35 });
  if (!(c instanceof Crowd)) return c;
  for (let i = 0; i < c.n; i++) {
    const mask = c.A[i * 4 + 2],
      skirt = mask & bit('skirt');
    c.A[i * 4 + 2] = (mask & ~COLD) | bit('long') | bit('vest') | (skirt ? 0 : bit('trousers')) | (i % 2 ? bit('shawl') : 0);
  }
  return c;
}
