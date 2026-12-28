// The walkers: an elephant, a giraffe and a horse made of stars, taller than towers, going the same way as the road and in no hurry at all.
import { Constellation } from '../props/fauna_stars.js';
import { asset, prepare } from '../props/fauna.js';
import { smooth } from '../../core/math.js';

// x, z: where they are when the player lands from the first leap. They walk towards +z, beside the barrel roll.
const COMPANY = [
  { kind: 'elephant', size: 300, x: 1210, z: -790, y: -30, pace: 0.8, speed: 7, tint: ['#8f7bff', '#ff7ea8', '#ffdf9a'] },
  { kind: 'giraffe', size: 390, x: 1420, z: -1080, y: -40, pace: 0.8, speed: 8, tint: ['#ff7ea8', '#ffb06a', '#fff0c0'] },
  { kind: 'horse', size: 210, x: 1130, z: -470, y: -10, pace: 0.55, speed: 9, tint: ['#6f8bff', '#c79bff', '#ffe0f0'] },
];
const BRIGHT = 1.5;
const SHOW = [14.2, 15, 25.5, 27]; // they shine from the landing to the end of the roll

export async function walkers(ctx) {
  await prepare(
    COMPANY.map(c => c.kind),
    () => ctx.step(0.55),
  );
  const { track } = ctx,
    show = SHOW.map(at => track.sAt(at));
  const company = COMPANY.map((c, i) => {
    const animal = new Constellation({ asset: asset(c.kind), size: c.size, distance: 0, pace: c.pace, seed: i + 2, tint: c.tint });
    animal.group.rotation.y = Math.PI;
    ctx.add(animal.group);
    ctx.onDispose(() => animal.dispose());
    return { ...c, animal, gone: 0 };
  });
  ctx.update((dt, time, { cameras, player }) => {
    const s = player?.s ?? 0,
      eye = cameras?.[0]?.matrixWorld.elements;
    // a film camera out here while the car is still on the grid wants to see them too
    const filming = eye && eye[12] > 480 && player && Math.hypot(eye[12] - player.pos.x, eye[14] - player.pos.z) > 200;
    const glow = filming ? 1 : smooth(show[0], show[1], s) * (1 - smooth(show[2], show[3], s));
    for (const c of company) {
      if (glow < 0.01) c.gone = 0;
      else c.gone += dt * c.speed;
      c.animal.group.position.set(c.x, c.y, c.z + c.gone);
      c.animal.group.updateMatrix();
      c.animal.setGlow(glow * BRIGHT);
      if (glow > 0.01) c.animal.update(dt, time, cameras);
    }
  });
  return company.map(c => c.animal);
}
