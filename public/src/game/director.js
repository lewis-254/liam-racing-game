// Comments on the race. Listens to what happens and puts one line with an icon at the top of the screen. Only the laps are called aloud.
import { COMMENTS, PLACES } from '../story/script.js';
const STAY = 3.2, // seconds a line can be read
  REST = 0.8, // and then nothing for a moment
  FRESH = 2.5; // a line that has waited longer than this is no longer true
export class Director {
  /** where(controlPoint) turns a place on the road into a share of the lap. places: say when the lead changes hands */
  constructor({ id, hud, audio, subtitles = true, where = null, places = false }) {
    this.where = where;
    this.hud = hud;
    this.audio = audio;
    this.subtitles = subtitles;
    this.places = places;
    this.time = 0;
    this.busy = 0;
    this.next = null;
    this.load(id);
  }
  load(id) {
    this.lines = [...(COMMENTS[id] || []), ...(this.places ? PLACES : [])].map(l => ({ ...l, used: false, at: -99 }));
    this.spots = this.lines
      .filter(l => /^(at|cp):/.test(l.on))
      .map(l => {
        const [f, lap] = l.on.slice(3).split('@');
        return { l, f: l.on[0] === 'c' ? (this.where?.(+f) ?? 2) : +f, lap: +(lap || 1) };
      });
  }
  /** Something happened. Brings up the line for it, once, unless the line may repeat */
  fire(on) {
    for (const l of this.lines)
      if (l.on === on && (!l.used || (l.again && this.time - l.at > l.again))) {
        this.take(l);
        return true;
      }
    return false;
  }
  take(l) {
    l.used = true;
    l.at = this.time;
    if (l.teach) this.hud?.learn?.(l.teach);
    else this.next = { ...l, born: this.time }; // one line waits at most: what happened last is what counts
  }
  /** a line that is not in the script file */
  say(icon, text) {
    this.next = { icon, text, born: this.time };
  }
  /** Read out aloud, and at once: the laps. Without an icon it is only heard */
  call(text, icon) {
    this.voice?.stop?.();
    this.voice = this.audio?.voice?.('nuru', text);
    if (icon) this.show({ icon, text });
  }
  show({ icon, text }) {
    this.busy = STAY + REST;
    if (this.subtitles) this.hud?.comment?.({ icon, text, seconds: STAY });
  }
  update(dt, lap, frac) {
    this.time += dt;
    this.busy -= dt;
    for (const p of this.spots) if (!p.l.used && lap === p.lap && frac >= p.f && frac < p.f + 0.2) this.take(p.l);
    if (this.next && this.time - this.next.born > FRESH) this.next = null;
    if (this.busy > 0 || !this.next) return;
    this.show(this.next);
    this.next = null;
  }
  stop() {
    this.voice?.stop?.();
    this.next = null;
    this.busy = 0;
  }
}
