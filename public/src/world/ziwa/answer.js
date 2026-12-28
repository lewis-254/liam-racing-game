// The world answers the horn: birds go up, impala run, people jump and wave, the hot springs blow.
const EARSHOT = { flamingo: 85, impala: 110, people: 95 }; // metres
const CHEER = 3.5; // seconds that people stay excited

export function answer(ctx, { shore, wood, shallows, spit, steam, wade }) {
  const crowds = [shore.crowd, wood.crowd, steam.crowd].map(crowd => ({ crowd, calm: crowd.want, until: 0 }));
  ctx.world.props.crowds = crowds;
  let quietUntil = 0,
    now = 0;
  ctx.update((dt, time) => {
    now = time;
    for (const c of crowds)
      if (c.until && now > c.until) {
        c.until = 0;
        c.crowd.excitement(c.calm);
      }
  });
  ctx.on('car:horn', ({ car }) => {
    let up = 0;
    for (const flock of shallows.flocks) up += flock.horn(car, EARSHOT.flamingo) || 0;
    if (up > 60 && now > quietUntil) {
      quietUntil = now + 7;
      ctx.audio?.play('flamingos', { gain: 0.8 });
    }
    for (const birds of [shore.gulls, spit.birds, wade.birds]) birds.horn(car);
    steam.sneeze(car);
    for (const herd of wood.herds) herd.horn(car, EARSHOT.impala);
    for (const c of crowds) {
      if (!c.crowd.items.some(p => Math.hypot(p.x - car.pos.x, p.z - car.pos.z) < EARSHOT.people)) continue;
      c.until = now + CHEER;
      c.crowd.excitement(1);
    }
  });
}
