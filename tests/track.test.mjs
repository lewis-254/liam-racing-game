// The seven roads: do they join up, stay clear of themselves, and give every jump somewhere to land?
import test from 'node:test';
import assert from 'node:assert/strict';
import { Track } from '../public/src/track/track.js';
import { SPECS } from '../public/src/car/specs.js';
import { ease } from '../public/src/core/math.js';
import { ShotCam } from '../public/src/game/camera.js';
import { world, WORLDS } from './support/drive.mjs';

for (const id of WORLDS) {
  test(`${id}: the road is sound`, async t => {
    const { track, line } = await world(id);
    const N = track.n,
      inLoop = i => track.tagged('mag', i);

    await t.test('it is a closed loop of a sensible length', () => {
      assert.ok(track.length > 2500 && track.length < 6500, `${Math.round(track.length)} m`);
      const gap = Math.hypot(track.px[0] - track.px[N - 1], track.py[0] - track.py[N - 1], track.pz[0] - track.pz[N - 1]);
      assert.ok(gap < track.ds * 1.5, `the ends are ${gap.toFixed(2)} m apart`);
    });

    await t.test('it never runs into itself', () => {
      let nearest = Infinity,
        where = '';
      for (let i = 0; i < N; i += 4)
        for (let j = i + 90; j < N; j += 4) {
          if (N - j + i < 90) continue;
          const dx = track.px[i] - track.px[j],
            dy = track.py[i] - track.py[j],
            dz = track.pz[i] - track.pz[j];
          if (Math.abs(dy) > 7) continue; // one passes over the other
          const clear = Math.hypot(dx, dy, dz) - Math.max(track.wl[i], track.wr[i]) - Math.max(track.wl[j], track.wr[j]);
          if (clear < nearest) {
            nearest = clear;
            where = `${Math.round(i * track.ds)} m and ${Math.round(j * track.ds)} m`;
          }
        }
      assert.ok(nearest > 0, `walls overlap by ${(-nearest).toFixed(1)} m between ${where}`);
    });

    await t.test('no corner is tighter than a car can turn', () => {
      let k = 0,
        at = 0;
      for (let i = 0; i < N; i++)
        if (Math.abs(track.kh[i]) > k) {
          k = Math.abs(track.kh[i]);
          at = i;
        }
      assert.ok(1 / k > 14, `radius ${(1 / k).toFixed(1)} m at ${Math.round(at * track.ds)} m`);
    });

    await t.test('hills are hills, not walls', () => {
      let steep = 0;
      for (let i = 0; i < N; i++) if (!inLoop(i)) steep = Math.max(steep, Math.abs(track.ty[i]));
      assert.ok(steep < 0.5, `steepest slope ${(steep * 100).toFixed(0)}%`);
    });

    await t.test('every ramp has room to take off and land', () => {
      for (const r of track.ramps) {
        for (let m = -40; m <= 90; m += 5) {
          const i = Math.round(track.wrap(r.s + r.len + m) / track.ds) % N;
          assert.ok(
            Math.abs(track.kh[i]) < 0.012,
            `ramp at ${r.at}: a bend of radius ${(1 / Math.abs(track.kh[i])).toFixed(0)} m, ${m} m from the lip`,
          );
        }
      }
    });

    await t.test('everything to pick up is on the road', () => {
      const at = s => Math.round(track.wrap(s) / track.ds) % N;
      for (const [name, list] of [
        ['shilingi', track.coins],
        ['nitro', track.nitros],
        ['egg', track.eggs],
        ['boost pad', track.pads],
        ['ramp', track.ramps],
      ]) {
        for (const p of list)
          assert.ok(
            Math.abs(p.d) < track.hw[at(p.s)],
            `a ${name} at ${Math.round(p.s)} m is ${Math.abs(p.d).toFixed(1)} m from the middle of a road ${track.hw[at(p.s)].toFixed(1)} m wide each way`,
          );
      }
      assert.ok(track.coins.length >= 25, `only ${track.coins.length} shilingi`);
    });

    await t.test('the racing line stays on the road and can be driven', () => {
      const f = Track.frame(),
        speed = line.speeds(SPECS.farasi);
      for (let s = 0; s < track.length; s += 5) {
        track.at(s, f);
        assert.ok(Math.abs(line.d(s)) < f.hw, `${Math.round(s)} m: the line is ${Math.abs(line.d(s)).toFixed(1)} m from the middle`);
        assert.ok(speed(s) > 14, `${Math.round(s)} m: the line slows to ${(speed(s) * 3.6).toFixed(0)} km/h`);
      }
    });
  });
}

for (const id of WORLDS) {
  test(`${id}: every camera move can be filmed`, async () => {
    const { def, track } = await world(id),
      cam = new ShotCam(1.6),
      f = track.at(20, Track.frame());
    const car = { pos: f.p.clone(), fwd: f.t.clone() };
    const sets = { flyover: def.shots, postcard: def.postcard?.shots };
    for (const [name, v] of Object.entries(def.variants)) sets[name] = v.shots;
    for (const [name, shots] of Object.entries(sets))
      (shots || []).forEach((shot, n) => {
        const which = `${name}, shot ${n + 1}`;
        assert.ok(shot.t > 0.5, `${which} lasts ${shot.t} s`);
        if (shot.ease) assert.ok(ease[shot.ease], `${which}: there is no "${shot.ease}"`);
        for (const k of [0, 0.5, 1]) {
          cam.frame(track, shot, k, car);
          const p = cam.cam.position;
          assert.ok([p.x, p.y, p.z, cam.cam.fov].every(Number.isFinite), `${which} points nowhere`);
          assert.ok(cam.cam.quaternion.toArray().every(Number.isFinite), `${which} looks nowhere`);
        }
      });
  });
}
