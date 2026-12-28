// Shared by the tests: loads worlds, runs whole races without a screen, and stands in for players of different skill.
import { bus } from '../../public/src/core/bus.js';
import { Track } from '../../public/src/track/track.js';
import { racingLine } from '../../public/src/track/line.js';
import { Session } from '../../public/src/race/session.js';
import { Driver } from '../../public/src/race/ai.js';

export const WORLDS = ['pwani', 'nyika', 'jiji', 'ziwa', 'moto', 'kilele', 'nyota'];
export const FIELD = [
  ['swala', 'zawadi'],
  ['tembo', 'baraka'],
  ['nganya', 'achieng'],
  ['heroe', 'naserian'],
  ['duma', 'radi'],
  ['kivuli', 'kivuli'],
  ['kifaru', 'filler'],
];
export const rivals = n => FIELD.slice(0, n).map(([carId, style]) => ({ carId, style, name: carId }));

const loaded = {};
/** a world's definition, its road and the racing line round it */
export async function world(id) {
  if (!loaded[id]) {
    const def = (await import(`../../public/src/world/${id}.js`)).default;
    const track = new Track(def.track);
    loaded[id] = { def, track, line: racingLine(track) };
  }
  return loaded[id];
}

/** Collect everything the game announces while `run` runs. */
export function listen(names, run) {
  const heard = Object.fromEntries(names.map(n => [n, []]));
  const off = names.map(n => bus.on(n, e => heard[n].push({ ...e })));
  try {
    run();
  } finally {
    off.forEach(f => f());
  }
  return heard;
}

/** Put the computer in the player's seat. */
export function autopilot(session, car = session.player, { style = 'filler', skill = 0.95, seed = 50 } = {}) {
  car.auto = true;
  session.drivers.push(new Driver(car, session.line, { style, skill, seed }));
}

/** Run a race to its end, or until `stop(session)` or `limit` seconds. `hands(car, time)` returns what the player presses. */
export function run(session, { hands, stop = s => s.state === 'done', limit = 400 } = {}) {
  session.start();
  const dt = 1 / 60;
  let t = 0;
  while (t < limit && !stop(session)) {
    session.update(dt, hands ? [hands(session.player, t)] : []);
    t += dt;
  }
  return session;
}

export function race(w, cfg) {
  return new Session(
    { track: w.track, line: w.line },
    {
      kind: 'race',
      laps: 2,
      players: [{ carId: 'farasi', name: 'Test' }],
      rivals: [],
      difficulty: 'haraka',
      ...cfg,
    },
  );
}

// ── players ──────────────────────────────────────────────────────────────────
const still = { steer: 0, gas: 0, brake: 0, drift: false, boost: false };

/** One finger on the gas and nothing else. */
export const onlyGas = () => () => ({ ...still, gas: 1 });

/** Left and right taps, looking at the road again only every `pause` seconds. */
export function taps(track, pause, { drift = false, boost = false } = {}) {
  const ahead = Track.frame();
  let wait = 0,
    steer = 0,
    bend = false;
  return car => {
    wait -= 1 / 60;
    if (wait <= 0) {
      wait = pause;
      const f = track.at(car.s + car.v * 0.5, ahead);
      const need = f.kh * 60 - (car.d / f.hw) * 0.9 - car.phi * 2;
      steer = need > 0.25 ? 1 : need < -0.25 ? -1 : 0;
      bend = Math.abs(f.kh) > 0.0065;
    }
    return { ...still, gas: 1, steer, drift: drift && bend && steer !== 0, boost: boost && car.warmth > 0.4 && !bend };
  };
}
