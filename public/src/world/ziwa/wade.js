// The long wade: the widest water, and almost nothing in it. The mountain upside down, birds far away, one man in a canoe.
import { Batch } from '../props/signs.js';
import { SkyFlock } from '../props/fauna.js';
import { live } from '../props/scenes.js';
import { alive, across, beside } from './where.js';
import { canoe, lanternArch } from './things.js';

export function wade(ctx) {
  const boat = new Batch({ name: 'fisherman' });
  boat.add(canoe({ who: 'fisher', color: '#7a3b34' }), beside(ctx, 19.12, 1, 17, { afloat: true, turn: 1.1 }));
  live(ctx, boat);
  const mid = across(ctx, 19.2),
    birds = alive(ctx, new SkyFlock({ kind: 'gull', mode: 'stream', count: 13, at: [mid.x - 60, 24, mid.z - 190], r: 150, seed: 12, scale: 1.3 }));
  lanternArch(ctx, 20.3);
  return { birds };
}
