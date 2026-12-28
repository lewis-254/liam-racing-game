// A full field on each road. Split over two test files so that they run at the same time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { autopilot, listen, race, rivals, run, world } from './drive.mjs';

export function rivalsGetRound(worlds) {
  for (const id of worlds) {
    test(`${id}: eight rivals get round cleanly`, async () => {
      const s = race(await world(id), { rivals: rivals(7) });
      s.elastic = 0;
      autopilot(s);
      const heard = listen(['car:wall', 'car:reset'], () => run(s, { stop: x => x.finished.length === 8 }));
      assert.equal(s.finished.length, 8, `${8 - s.finished.length} never finished`);
      const hard = heard['car:wall'].filter(e => e.force > 7).length / 16,
        falls = heard['car:reset'].length / 16;
      assert.ok(hard < 1, `${hard.toFixed(2)} hard hits on the wall in a lap`);
      assert.ok(falls < 0.3, `${falls.toFixed(2)} falls in a lap`);
      const spread = s.finished[7].finishTime - s.finished[0].finishTime;
      assert.ok(spread > 1 && spread < 45, `first and last are ${spread.toFixed(1)} s apart`);
      s.dispose();
    });
  }
}
