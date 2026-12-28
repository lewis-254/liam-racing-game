// Special rules that sit on top of a race. A system may implement any of:
//   init(session)           once, before the grid is shown
//   update(dt, session)     inside the simulation step (120 Hz): rules only, no visuals
//   frame(dt, race)         once per drawn frame: visuals, sound
//   hud(state, race)        add to the display: state.timer, state.objective, state.bar = { label, value 0..1, danger }
//   result(extra)           add facts for the judge: extra.gap, extra.failed, ...
//   dispose()
import { Elimination } from './elimination.js';
const LATER = {
  storm: () => import('./storm.js'),
  climb: () => import('./climb.js'),
  traffic: () => import('./traffic.js'),
  dash: () => import('./dash.js'),
  bass: () => import('./bass.js'),
  geyser: () => import('./geyser.js'),
  lightning: () => import('./lightning.js'),
  shadow: () => import('./shadow.js'),
  sunrise: () => import('./sunrise.js'),
  parcels: () => import('./parcels.js'),
  sofa: () => import('./sofa.js'),
};
export async function makeSystems(race) {
  const c = race.cfg,
    want = [];
  if (c.traffic) want.push('traffic');
  if (['storm', 'climb', 'dash'].includes(c.kind)) want.push(c.kind);
  if (c.kind === 'stroll') want.push('parcels');
  if (c.kind === 'versus') want.push('sofa');
  if (c.trick) want.push(c.trick);
  if (c.event?.sunrise || race.world.v.stages) want.push('sunrise');
  if (race.world.def.hazard && !want.includes(race.world.def.hazard)) want.push(race.world.def.hazard);
  if (race.track.vents.length && c.kind !== 'trial' && !want.includes('geyser')) want.push('geyser'); // the ground is awake wherever there are vents; only a lap against the clock is left in peace
  const out = [];
  if (c.kind === 'elimination') out.push(new Elimination(race));
  for (const k of want) {
    try {
      const m = await LATER[k]();
      out.push(new m.default(race));
    } catch (e) {
      console.warn('[system]', k, e.message);
    }
  }
  return out;
}
