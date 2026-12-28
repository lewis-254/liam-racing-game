// The first light: the grid over the sea of cloud. Friends and strangers stand on flying kangas on both sides, and lanterns go up all round.
import { StartGate } from '../props/structures.js';
import { crowdOf } from '../props/scenes.js';
import { Batch } from '../props/signs.js';
import { quality } from '../../core/quality.js';
import { rng } from '../../core/math.js';
import { onRoad, roadSpot } from './frame.js';
import { Track } from '../../track/track.js';
import { carpet, CARPET } from './carpets.js';
import { lanterns } from './lanterns.js';

const frame = Track.frame();
const CLOTHS = ['jua', 'bahari', 'pink', 'nyota', 'machungwa', 'zambarau', 'coral', 'mango'];
const PEOPLE = { low: 6, medium: 8 }[quality.tier] || 11; // on each cloth
const ROWS = [
  [4.2, 0.4],
  [11.8, 3.6],
  [19.6, 7.4],
]; // metres beyond the rail, metres above the road

export function firstLight(ctx) {
  const { track } = ctx,
    gate = new StartGate({ world: 'nyota', width: 24.4 });
  onRoad(track, gate.group, 0);
  ctx.add(gate.group);
  ctx.onDispose(() => gate.dispose());
  ctx.on('race:light', ({ n }) => gate.setLights(n));
  ctx.on('race:go', () => gate.setLights(0));
  ctx.on('race:final-lap', () => gate.showFinish(true));
  ctx.on('race:gate', ({ finish }) => gate.showFinish(finish));

  const r = rng(12),
    batch = new Batch({ name: 'flying kangas', cast: false }),
    people = [];
  const cloths = CLOTHS.map(carpet);
  let n = 0;
  for (const side of [-1, 1])
    ROWS.forEach(([past, h], row) => {
      for (let i = 0; i < 6; i++) {
        // thinner towards the back and the ends, like a cloud of boats round a harbour mouth
        if (r() < row * 0.18 || (row === 2 && quality.tier === 'low')) continue;
        const s = track.wrap(-62 + i * 15.5 + (r() - 0.5) * 3 + row * 5),
          i0 = Math.floor(s);
        const d = side * ((side > 0 ? track.wr : track.wl)[i0] + past + CARPET.l / 2 + r() * 0.8);
        const spot = roadSpot(track, s, d, h + r() * 0.6, { ry: (-side * Math.PI) / 2 + (r() - 0.5) * 0.16 });
        spot.rx = spot.rz = 0;
        batch.add(cloths[n++ % cloths.length], spot);
        const c = Math.cos(spot.ry),
          q = Math.sin(spot.ry);
        for (let k = 0; k < PEOPLE; k++) {
          const x = ((k + 0.5) / PEOPLE - 0.5) * (CARPET.w - 1.6),
            z = (k % 2 ? 1.9 : 0.2) + (r() - 0.5) * 0.9;
          people.push({
            x: spot.x + x * c + z * q,
            y: spot.y + 0.02,
            z: spot.z - x * q + z * c,
            ry: spot.ry + (r() - 0.5) * 0.3,
            action: r() < 0.5 ? 'wave' : r() < 0.6 ? 'cheer' : null,
          });
        }
      }
    });
  ctx.add(batch.group);
  ctx.update((dt, time, { cameras }) => batch.update(cameras));
  const crowd = crowdOf(ctx, people, { seed: 9 });
  crowd.group.traverse(o => {
    o.castShadow = false;
  });

  // lanterns: a loose ring round the grid, and more along the first straight
  lanterns(ctx, {
    count: 130,
    seed: 3,
    rise: 110,
    seconds: 46,
    home: r2 => {
      const s = track.wrap(-150 + r2() * 520),
        f = track.at(s, frame),
        side = r2() < 0.5 ? -1 : 1,
        d = side * (34 + r2() * r2() * 170);
      return [f.p.x + f.r.x * d, f.p.y - 34 - r2() * 20, f.p.z + f.r.z * d];
    },
  });
  return { gate, crowd };
}
