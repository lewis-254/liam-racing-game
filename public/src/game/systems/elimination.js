// Last one out: every so often the car in last place goes home.
import { bus } from '../../core/bus.js';
export class Elimination {
  constructor(race) {
    this.race = race;
    this.every = race.cfg.every || 22;
    this.t = this.every + 6 + 3 * (race.cfg.ease || 0);
  }
  update(dt, S) {
    if (!S.running) return;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = this.every;
    const alive = S.order.filter(c => !c.out),
      last = alive[alive.length - 1];
    if (!last || alive.length < 2) return;
    last.out = true;
    last.retire = 2.6;
    S.rank();
    bus.emit('race:out', { car: last, left: alive.length - 1 });
    if (last.isPlayer) S.end({ failed: true });
    else if (alive.length - 1 === 1) S.finish(S.player);
    else if (alive.length - 1 === 2 && S.order.some(c => c.driver === 'naserian')) this.race.radio('two-left'); // it is her line
  }
  hud(state, race) {
    const S = race.session,
      n = S.order.length,
      last = S.player.place === n;
    if (S.time > 2.4) state.timer = Math.max(0, this.t);
    state.timerDanger = last && this.t < 8;
    // on the start line somebody has to be last: first the rule of the game, then how it stands
    state.objective = S.time < 6 ? `Last car out every ${this.every} seconds` : last ? 'You are last. Pass someone' : `${n} cars left`;
  }
}
