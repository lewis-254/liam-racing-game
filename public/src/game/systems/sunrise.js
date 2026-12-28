// The summit race starts in the dark and ends in the morning. The world lists its stages: variants.<name>.stages = [{ at: 0..1 of the race, atmosphere, seconds, say }]
// On a drive without an end the morning comes up in the first three laps.
import { sat } from '../../core/math.js';

export default class Sunrise {
  constructor(race) {
    this.race = race;
    this.list = (race.world.v.stages || []).slice().sort((a, b) => a.at - b.at);
    this.i = 0;
    this.far = 0;
  }
  update(dt, S) {
    if (S.state !== 'race') return;
    const p = S.player;
    this.far = Math.max(this.far, sat(p.progress / (S.track.length * (S.laps > 90 ? 3 : S.laps))));
  }
  frame() {
    const n = this.list[this.i];
    if (!n || this.far < n.at) return;
    this.i++;
    const st = this.race.app.stage;
    st.setAtmosphere(n.atmosphere, n.seconds ?? 20);
    if (n.say) this.race.radio(n.say);
    if (n.lights !== undefined) this.race.lit_ = n.lights;
  }
}
