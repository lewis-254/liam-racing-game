// The garden beside the road: banks of cloud that hug the rail, with light reeds and star-flowers growing out of them.
// This is what streams past the window, so it lies along every level part of the lap.
import { lightReeds, starFlowers, crystalCluster } from '../props/flora.js';
import { cloudBank } from './clouds.js';
import { roadSpot } from './frame.js';
import { rng } from '../../core/math.js';
import { Track } from '../../track/track.js';

// In the loop and the roll there is no up or down for a cloud to know: small posies hold on to the rail instead.
const TURNING = [
  [2.6, 10.8],
  [18.5, 26.5],
];
const frame = Track.frame();
const LEVEL = [
  [31.6, 34.95],
  [0.42, 2.4],
  [10.9, 14.1],
  [14.75, 18.3],
  [26.6, 28.9],
  [29.5, 31.6],
];

export async function verge(ctx) {
  const { track } = ctx,
    r = rng(23),
    banks = [],
    reeds = [],
    flowers = [],
    crystals = [];
  for (const [from, to] of LEVEL)
    for (const side of [-1, 1]) {
      const a = track.sAt(from),
        b = track.sAt(to) - 14;
      for (let s = a + r() * 30; s < b;) {
        // clumps of cloud with open air between them
        const count = 1 + Math.floor(r() * 3);
        for (let i = 0; i < count && s < b; i++) {
          const size = 3.2 + r() * 3.4,
            wall = side > 0 ? track.wr[Math.floor(s)] : track.wl[Math.floor(s)],
            d = side * (wall + size * 1.05 + 0.4 + r() * 2);
          banks.push(roadSpot(track, s, d, -0.7 + r() * 0.7, { ry: (r() - 0.5) * 0.3 + (r() < 0.5 ? Math.PI : 0), size }));
          for (let k = 0; k < 5; k++) {
            const at = s + (r() - 0.5) * size * 2.6,
              off = side * (wall + 1.4 + r() * r() * size * 1.4);
            (k < 3 ? reeds : flowers).push(roadSpot(track, at, off, -0.75, { ry: r() * 6.283, size: (k < 3 ? 1 : 1.5) + r() * 0.8 }));
          }
          if (r() < 0.3) crystals.push(roadSpot(track, s, side * (wall + 3 + r() * 3), -0.6, { ry: r() * 6.283, size: 0.8 + r() * 1.3 }));
          s += size * (2.4 + r());
        }
        s += 14 + r() * 38;
      }
    }
  for (const [from, to] of TURNING)
    for (let s = track.sAt(from), i = 0; s < track.sAt(to); s += 9 + r() * 8, i++) {
      const side = i % 2 ? 1 : -1,
        lean = Math.abs(track.at(s, frame).r.y);
      // the clearance check measures on the map, where a rail that leans more than 15 degrees lies over the road: it stays bare there
      if (lean > 0.26 && lean < 0.97) continue;
      for (let k = 0; k < 3; k++) {
        const d = side * (10.35 + r() * 0.2);
        const pose = { ry: r() * 6.283, rz: -side * (0.25 + r() * 0.3), size: k ? 1.3 + r() * 0.6 : 0.7 + r() * 0.3 };
        (k ? flowers : reeds).push(roadSpot(track, s + k * 0.8, d, 0.05, pose));
      }
    }
  const fewer = ctx.quality.tier === 'low' ? banks.filter((bank, i) => i % 3) : banks;
  ctx.field([1, 2, 3].map(cloudBank), fewer, { cast: false, receive: false, cell: 60, reach: 1.1 });
  await ctx.step(0.62);
  ctx.field([0, 1].map(lightReeds), ctx.thin(reeds), { cast: false, reach: 1.3 });
  await ctx.step(0.64);
  ctx.field([0, 1, 2].map(starFlowers), ctx.thin(flowers), { cast: false, reach: 1.5 });
  await ctx.step(0.66);
  ctx.field(
    [0, 1, 2].map(i => crystalCluster(i)),
    crystals,
    { cast: false },
  );
}
