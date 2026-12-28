// The stars answer the horn. The ring of gold on the road is in lightroad.js; here everybody who is near says something back.
const EARSHOT = { crowd: 260, train: 420 }; // metres
const CHEER = 3.5; // seconds that people stay excited

export function answer(ctx, { crowd, animals, bird, train, buses, flock }) {
  const { track } = ctx,
    calm = crowd.want;
  const walk = [14.6, 26.5].map(at => track.sAt(at)),
    city = [11.1, 14.2].map(at => track.sAt(at));
  let now = 0,
    until = 0,
    quiet = 0;
  ctx.update((dt, time) => {
    now = time;
    if (until && now > until) {
      until = 0;
      crowd.excitement(calm);
    }
  });
  ctx.on('car:horn', ({ car }) => {
    const { s, pos } = car;
    if (crowd.items.some(p => Math.hypot(p.x - pos.x, p.z - pos.z) < EARSHOT.crowd)) {
      until = now + CHEER;
      crowd.excitement(1);
    }
    bird.horn();
    flock.horn(car, 110);
    if (now < quiet) return;
    quiet = now + 2.5;
    if (s > walk[0] && s < walk[1]) {
      animals.forEach(animal => animal.horn());
      if (car.isPlayer) ctx.audio?.play?.('elephant', { gain: 0.5, delay: 0.5, rate: 0.72, pan: -0.4 });
    } else if (s > city[0] && s < city[1]) {
      buses.forEach((bus, i) => ctx.audio?.play?.('matatu', { gain: 0.6 - i * 0.12, delay: 0.35 + i * 0.42, rate: [1, 1.12, 0.9][i], pan: -0.5 }));
    } else if (train.nose.distanceTo(pos) < EARSHOT.train) {
      ctx.audio?.play?.('trainhorn', { gain: 0.8, delay: 0.35, pan: 0.5 });
    }
  });
}
