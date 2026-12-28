// Can a small child get round every road?
import test from 'node:test';
import assert from 'node:assert/strict';
import { listen, onlyGas, race, run, taps, world, WORLDS } from './support/drive.mjs';

for (const id of WORLDS) {
  test(`${id}: one finger on the gas is enough to finish, on the gentle setting`, async () => {
    const s = race(await world(id), { difficulty: 'pole', solo: true });
    const heard = listen(['car:reset'], () => run(s, { hands: onlyGas(), stop: x => x.player.finished, limit: 300 }));
    assert.ok(s.player.finished, `stopped after ${s.player.progress.toFixed(0)} m`);
    assert.ok(heard['car:reset'].length <= 2, `fell ${heard['car:reset'].length} times`);
    s.dispose();
  });

  test(`${id}: slow hands finish on the normal setting`, async () => {
    const w = await world(id),
      s = race(w, { solo: true });
    run(s, { hands: taps(w.track, 0.3), stop: x => x.player.finished, limit: 300 });
    assert.ok(s.player.finished, `stopped after ${s.player.progress.toFixed(0)} m`);
    s.dispose();
  });
}

test('better hands are faster hands', async () => {
  const w = await world('pwani');
  const time = hands => {
    const s = race(w, { solo: true });
    run(s, { hands, stop: x => x.player.finished, limit: 300 });
    s.dispose();
    return s.player.finishTime;
  };
  const slow = time(taps(w.track, 0.35)),
    quick = time(taps(w.track, 0.12, { drift: true, boost: true }));
  assert.ok(quick < slow - 3, `quick hands ${quick.toFixed(1)} s, slow hands ${slow.toFixed(1)} s`);
});
