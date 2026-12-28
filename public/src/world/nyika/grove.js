// Trees and stones that places put down by hand and the ones the wind sowed go into one list, and so do people: each kind is
// modelled once and drawn in one go.
import { FLORA } from '../props/flora.js';
import { Crowd } from '../props/people.js';
import { reachOf } from './tools.js';

const DRAW = {
  acacia: { cell: 180 },
  baobab: { cell: 220, reach: 1.8 },
  kopje: { cell: 220, reach: 1.7 },
  needlesEye: { cell: 220 },
  euphorbia: { cell: 160 },
  doumPalm: { cell: 160, reach: 1.4 },
  feverTree: { cell: 160, reach: 1.2 },
  graniteBoulder: { cell: 90 },
  termiteMound: { cell: 120 },
  reeds: { cell: 60, cast: false },
  papyrus: { cell: 60, cast: false },
  aloe: { cell: 60, cast: false },
};

/** Whose shadows nobody misses on a small machine. */
const NO_SHADOW = { low: /^(?!acacia|baobab|needlesEye)/, medium: /^(graniteBoulder|termiteMound|euphorbia|feverTree|aloe)/ };

/** Small things that come in one shape on low: turned and scaled they still look different, and each shape less saves up to three draw calls. */
const ONE_SHAPE = /^(graniteBoulder|termiteMound)/;

/** What the wind sowed: kind, seeds, how many on the lap, and the options of ctx.plant. */
const WILD = [
  ['acacia', [0, 2, 3], 130, { near: 9, far: 300, bias: 1.6, gap: 17, scale: [1.2, 2.4], sink: 0.15 }],
  ['euphorbia', [0], 40, { near: 5, far: 120, gap: 9, sink: 0.12, scale: [0.9, 1.5] }],
  ['termiteMound', [0, 1], 50, { near: 2.6, far: 90, gap: 9, scale: [0.6, 1.45] }],
  ['graniteBoulder', [0, 2], 110, { near: 2.4, far: 90, cluster: { size: 24, keep: 0.4 }, gap: 2.4, scale: [0.7, 2.2], sink: 0.2, slopeMax: 0.6 }],
];

export class Grove {
  constructor(ctx) {
    this.ctx = ctx;
    this.lists = new Map();
    this.models = new Map();
    this.people = [];
  }

  /** The model itself, for whoever needs to know its shape. */
  model(kind, seed) {
    const key = kind + ':' + seed;
    if (!this.models.has(key)) this.models.set(key, FLORA[kind](seed));
    return this.models.get(key);
  }

  add(kind, seed, items) {
    if (this.ctx.quality.tier === 'low' && ONE_SHAPE.test(kind)) seed = 0;
    const key = kind + ':' + seed,
      list = this.lists.get(key) || this.lists.set(key, []).get(key);
    list.push(...[].concat(items));
    return items;
  }

  sow(mask) {
    WILD.forEach(([kind, seeds, count, o], i) => {
      const spots = this.ctx.plant({ count, seed: 90 + i, mask, ...o });
      seeds.forEach((seed, k) =>
        this.add(
          kind,
          seed,
          spots.filter((_, j) => j % seeds.length === k),
        ),
      );
    });
  }

  /** Everyone along the road is one crowd. They jump at the start and whenever somebody sounds a horn, then calm down. */
  gather() {
    const share = { low: 0.35, medium: 0.5 }[this.ctx.quality.tier] || 1,
      crowd = new Crowd({ items: this.ctx.thin(this.people, share), seed: 3 });
    let mood = 1;
    if (this.ctx.quality.tier === 'low')
      crowd.group.traverse(o => {
        o.castShadow = false;
      });
    this.ctx.add(crowd.group);
    this.ctx.on('car:horn', () => {
      mood = 1;
    });
    this.ctx.on('race:go', () => {
      mood = 1;
    });
    this.ctx.update((dt, t, { cameras }) => {
      mood = Math.max(0.4, mood - dt * 0.22);
      crowd.excitement(mood);
      crowd.update(dt, cameras);
    });
    this.ctx.onDispose(() => crowd.dispose());
  }

  /** Draw everything. Call once, at the end. */
  async plant(progress) {
    const plain = NO_SHADOW[this.ctx.quality.tier],
      near = reachOf(this.ctx);
    for (const [key, items] of this.lists) {
      const [kind, seed] = key.split(':'),
        how = { ...DRAW[kind], reach: (DRAW[kind].reach || 1) * near };
      if (plain?.test(kind)) how.cast = false;
      for (const f of this.ctx.field(this.model(kind, +seed), items, how)) f.group.name = key;
      await this.ctx.step(progress);
    }
  }
}
