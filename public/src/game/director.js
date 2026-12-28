// The radio. Listens to the race and decides who says what, one voice at a time.
import { RADIO, CHATTER } from '../story/script.js';
export class Director {
  /** where(controlPoint) turns a place on the road into a share of the lap */
  constructor({ id, hud, audio, subtitles = true, where = null }) {
    this.where = where;
    this.hud = hud;
    this.audio = audio;
    this.subtitles = subtitles;
    this.time = 0;
    this.busy = 0;
    this.lastTalk = -20;
    this.queue = [];
    this.counts = {};
    this.load(id);
  }
  load(id) {
    this.sights = /^stroll/.test(id); // just driving: a word about a place is no use once the place has gone by
    this.lines = (RADIO[id] || []).map(l => ({ ...l, used: false, at: -99 }));
    this.hud?.prepare?.(this.lines);
    this.places = this.lines
      .filter(l => /^(at|cp):/.test(l.on))
      .map(l => {
        const [f, lap] = l.on.slice(3).split('@');
        return { l, f: l.on[0] === 'c' ? (this.where?.(+f) ?? 2) : +f, lap: +(lap || 1) };
      });
  }
  /** something happened. Plays the matching line, once, unless the line may repeat */
  fire(on) {
    if (on === 'grid' && this.hud?.touch && this.fire('grid-thumbs')) return true; // with thumbs there is no gas to press: the car sets off by itself, and Bibi says so
    for (const l of this.lines)
      if (l.on === on && (!l.used || (l.again && this.time - l.at > l.again))) {
        l.used = true;
        l.at = this.time;
        this.queue.push({ ...l, born: this.time });
        return true;
      }
    return false;
  }
  /** a line that is not in the script file, spoken as soon as nobody else is talking */
  say(l) {
    this.queue.push({ ...l, born: this.time, keep: true });
  }
  /** nth time something happens: near misses, walls */
  count(kind) {
    const n = (this.counts[kind] = (this.counts[kind] || 0) + 1);
    return this.fire(`${kind}:${n}`);
  }
  /** an unscripted remark from Bibi, rarely */
  chatter(kind, chance = 0.5, gap = 16) {
    if (this.muted || this.busy > 0 || this.queue.length || this.time - this.lastTalk < gap || Math.random() > chance) return;
    const list = CHATTER[kind];
    if (!list) return;
    const text = list[Math.floor(Math.random() * list.length)];
    if (text === this.lastText) return;
    this.play({ who: 'nuru', mood: 'neutral', text });
  }
  play(l) {
    this.lastText = l.text;
    this.lastTalk = this.time;
    const v = this.audio?.voice(l.who, l.text);
    this.voice = v;
    this.busy = (v?.duration || l.text.length * 0.05) + 0.9;
    if (this.subtitles) this.hud?.radio({ who: l.who, mood: l.mood, text: l.text, seconds: this.busy + 0.8 });
  }
  update(dt, lap, frac) {
    this.time += dt;
    this.busy -= dt;
    for (const p of this.places)
      if (!p.l.used && lap === p.lap && frac >= p.f && frac < p.f + 0.2) {
        p.l.used = true;
        this.queue.push({ ...p.l, born: this.time - (this.sights ? 4 : 0) });
      }
    while (this.queue.length && !this.queue[0].keep && this.time - this.queue[0].born > 7) this.queue.shift();
    if (this.busy <= 0 && this.queue.length && !this.muted) this.play(this.queue.shift());
  }
  stop() {
    this.voice?.stop?.();
    this.queue.length = 0;
    this.busy = 0;
  }
}
