// Where the car stands behind a menu: always in the part of the window that is still open, and never moved for nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { beside, slide } from '../public/src/ui/room.js';

const moved = (car, s) => car.map((v, i) => 0.5 + (v - 0.5) / s.wide + (i % 2 ? s.y : s.x));
globalThis.document ||= { documentElement: {} };
globalThis.getComputedStyle ||= () => ({ fontSize: '16px' });
const cloth = (l, t, w, h) => ({ offsetLeft: l, offsetTop: t, offsetWidth: w, offsetHeight: h });

test('a cloth on any side leaves the rest of the window open, less its hem', () => {
  assert.deepEqual(
    beside(cloth(0, 0, 376, 720), 1280, 720).map(v => +v.toFixed(3)),
    [0.339, 0, 1, 1],
  );
  assert.deepEqual(
    beside(cloth(904, 0, 376, 720), 1280, 720).map(v => +v.toFixed(3)),
    [0, 0, 0.661, 1],
  );
  assert.deepEqual(
    beside(cloth(0, 420, 1280, 300), 1280, 720).map(v => +v.toFixed(3)),
    [0, 0, 1, 0.503],
  );
  assert.equal(beside(cloth(0, 0, 1280, 720), 1280, 720), null);
  assert.deepEqual(beside(null, 1280, 720), [0, 0, 1, 1]);
});

test('a car already in the open is left where the picture was composed', () => {
  assert.deepEqual(slide([0.56, 0.53, 0.9, 0.79], { box: [0.34, 0, 1, 1] }), { x: 0, y: 0, wide: 1 });
  assert.deepEqual(slide(null, { box: [0, 0, 1, 1] }), { x: 0, y: 0, wide: 1 });
  assert.deepEqual(slide([0.1, 0.1, 0.2, 0.2], null), { x: 0, y: 0, wide: 1 });
});

test('a car behind a menu comes out from under it, whole, wherever it stood', () => {
  let n = 0;
  for (const box of [
    [0.34, 0, 1, 1],
    [0, 0, 0.66, 1],
    [0.51, 0, 1, 1],
    [0, 0, 1, 0.5],
    [0, 0.38, 1, 0.82],
  ])
    for (let x = 0.02; x < 0.7; x += 0.07)
      for (let y = 0.3; y < 0.75; y += 0.06) {
        const car = [x, y, x + 0.3, y + 0.2],
          s = slide(car, { box }),
          m = moved(car, s),
          far = Math.abs(s.x) > 0.419 || Math.abs(s.y) > 0.449;
        if (far) continue;
        n++;
        assert.ok(
          m[0] >= box[0] + 0.029 && m[2] <= box[2] - 0.029 && m[1] >= box[1] + 0.034 && m[3] <= box[3] - 0.034,
          `${car} in ${box} went to ${m.map(v => v.toFixed(2))}`,
        );
      }
  assert.ok(n > 200);
});

test('a car too big for the space is shown smaller, and in the middle of it', () => {
  const s = slide([0.1, 0.5, 1, 0.8], { box: [0.42, 0, 1, 0.3] }),
    m = moved([0.1, 0.5, 1, 0.8], s);
  assert.ok(s.wide > 1.3 && s.wide <= 1.7);
  assert.ok(Math.abs((m[0] + m[2]) / 2 - 0.71) < 0.01, 'in the middle of the space');
});

test('behind a row of flags the car goes out of sight instead of being cut in half', () => {
  const s = slide([0.3, 0.43, 0.7, 0.64], { box: [0, 0, 1, 0.5], hide: true }),
    m = moved([0.3, 0.43, 0.7, 0.64], s);
  assert.ok(m[1] >= 0.5);
  assert.equal(s.x, 0);
  assert.equal(slide([0.3, 0.6, 0.7, 0.8], { box: [0, 0, 1, 0.5], hide: true }).y, 0);
});

test('the winner is whole and in the open beside the results, in every world and on every screen', async () => {
  const THREE = await import('three'),
    { world, WORLDS } = await import('./support/drive.mjs'),
    { TvCam } = await import('../public/src/game/camera.js'),
    { Session } = await import('../public/src/race/session.js'),
    { Driver } = await import('../public/src/race/ai.js');
  const v = new THREE.Vector3(),
    r = new THREE.Vector3();
  try {
    for (const id of WORLDS)
      for (const [aspect, box] of [
        [1.78, [0.506, 0.36, 1, 1]],
        [2.16, [0.65, 0.5, 1, 1]],
        [0.46, [0, 0, 1, 0.3]],
        [1.78, null],
      ]) {
        const w = await world(id),
          S = new Session(w, { kind: 'race', laps: 9, players: [{ carId: 'farasi', name: 'You' }], rivals: [] }),
          p = S.player,
          tv = new TvCam(aspect),
          [l, t, rr, b] = box || [0, 0.4, 1, 0.88];
        let bad = 0,
          n = 0;
        TvCam.open = () => box && { box };
        S.drivers.push(new Driver(p, w.line, { style: 'filler', skill: 0.8, seed: 1 }));
        p.auto = true;
        S.start();
        for (let i = 0; i < 60 * 50; i++) {
          S.update(1 / 60);
          if (S.state !== 'race') continue;
          tv.update(p, 1 / 60);
          if (i % 10) continue;
          tv.cam.updateMatrixWorld();
          n++;
          r.crossVectors(p.fwd, p.up);
          for (const a of [-1, 1])
            for (const c of [-1, 1])
              for (const up of [0, 1.2]) {
                v.copy(p.pos)
                  .addScaledVector(p.fwd, a * p.spec.half[1])
                  .addScaledVector(r, c * p.spec.half[0])
                  .addScaledVector(p.up, up)
                  .project(tv.cam);
                const x = 0.5 + v.x / 2,
                  y = 0.5 - v.y / 2;
                if (x < l - 0.02 || x > rr + 0.02 || y < t - 0.02 || y > b + 0.02) {
                  bad++;
                  break;
                }
              }
        }
        assert.ok(n > 200 && bad / n < 0.02, `${id} ${aspect}: out of the open in ${bad} of ${n} pictures`);
        S.dispose();
      }
  } finally {
    TvCam.open = null;
  }
});
