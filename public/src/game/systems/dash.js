// Endless Dash: the first game, in this one's clothes. Three lives, a road that never ends, and traffic that never thins out.
// The old scoring: 10 x level for passing, 20 x level for a close call (more for several in a row), 15 x level for a shilingi.
// A level lasts about twenty seconds at any speed, and each one is a little faster and a little wilder than the one before:
// a beginner sees level 4, a good driver level 9. Every second level brings a life.
import { bus } from '../../core/bus.js';
import { sat } from '../../core/math.js';
import Traffic from './traffic.js';

const ROOM = [54, 25],
  PACK = [21, 36]; // metres of road for every car: for those that go where they like, on level 1 and in the end; and for the calm ones, on level 1 and when they are the last of their kind
const SIDES = [
    [0, 3],
    [0, 1],
    [2, 3],
  ],
  CROSS = 48,
  FLOW = 29; // the lanes that calm traffic keeps to, for a while each; the open road between two such stretches; and how fast it all moves
const SPEED = [0.74, 0.28]; // share of the car's own top speed: on level 1, and what comes on top
const SOON = 90,
  STEP = 150; // points to level 2, which comes quickly; then 300 more to level 3, 450 to level 4, and so on
const LIVES = 5,
  FIRST = 15,
  FURTHER = 270; // where the first car waits, and how far off the others join
const CALLED = { matatu: 'a matatu', car: 'a car', tuktuk: 'a tuk-tuk', boda: 'a motorbike', lorry: 'a lorry', bus: 'a bus' };
/** Achieng is watching from the studio of Kasi FM. */
const FM = {
  1: ['warm', 'Kasi FM, live above the expressway. One driver against the whole of Jiji. Let us see.'],
  3: ['warm', 'Somebody is in a hurry tonight. Move over, people, move over.'],
  6: ['laugh', 'Level six! Every matatu in town is asking who that is.'],
  10: ['warm', 'Level ten! I have stopped the music. I want to hear this.'],
  15: ['laugh', 'Fifteen! Mama, come and look at this. Come and look!'],
};

export default class Dash {
  constructor(race) {
    this.race = race;
    this.track = race.track;
    this.score = 0;
    this.level = 1;
    this.from = 0;
    this.next = SOON;
    this.lives = 3;
    this.best = race.app.save?.data?.dash?.best || 0;
    this.combo = this.comboT = this.dist = 0;
    this.offs = [];
    this.passed = new Map();
    if (!race.cfg.traffic) this.traffic = new Traffic(race, { count: 38 });
  }

  init(S) {
    this.S = S;
    this.traffic?.init(S);
    this.T = this.traffic || this.race.systems.find(q => q.laneD);
    const p = S.player,
      on = (n, f) => this.offs.push(bus.on(n, f));
    p.warmth = 0.35;
    for (const c of S.traffic) c.s = this.track.wrap(p.s - 60);
    this.side = SIDES[0]; // everybody waits for the lights at the edges of the road, and you start through the middle
    this.run = 9;
    for (const c of S.traffic) {
      this.ahead(c, p, S, FIRST);
      c.v = 16;
    }
    on('race:start-grade', e => {
      if (e.car === p) p.v = Math.max(p.v, 30);
    }); // off the line like a slap: nobody came here to wait
    on('car:nearmiss', e => {
      if (e.car === p) this.close();
    });
    on('car:pickup', e => {
      if (e.car === p) this.pick(e.kind);
    });
    on('car:bump', e => {
      if (!e.traffic || (e.a !== p && e.b !== p)) return;
      if (p.sunT > 0) return this.smash(e.a === p ? e.b : e.a);
      if (p.safe > 0 || e.force < (e.side > 0.72 ? 11 : 5)) return; // a scrape along the side is only a scrape
      this.crash(p, CALLED[(e.a === p ? e.b : e.a).kind] || 'a car');
    });
    on('car:wall', e => {
      if (e.car === p && e.force > 13 && p.safe <= 0 && p.sunT <= 0) this.crash(p, 'the wall');
    });
  }

  // ── points ─────────────────────────────────────────────────────────────────
  say(text, kind) {
    this.race.huds[0]?.say(text, { kind });
  }
  add(n) {
    n = Math.round(n / 5) * 5;
    this.score += n;
    while (this.score >= this.next) {
      this.level++;
      this.from = this.next;
      this.next += STEP * this.level;
      this.say(`Level ${this.level}`, 'big');
      this.race.app.audio?.play('lap');
      if (this.level % 2 === 0) this.life();
      const line = FM[this.level];
      if (line) this.race.director?.say({ who: 'achieng', mood: line[0], text: line[1] });
    }
    if (this.best && !this.told && this.score > this.best) {
      this.told = true;
      this.say('New best', 'gold');
    }
    return n;
  }
  close() {
    this.combo = Math.min(9, this.combo + 1);
    this.comboT = 3.2;
    const got = this.add(20 * this.level * (1 + (this.combo - 1) * 0.25));
    this.say(`Close one${this.combo > 1 ? ` \u00d7${this.combo}` : ''}  +${got}`, 'good');
  }
  pick(kind) {
    if (kind === 'coin') this.add(15 * this.level);
    if (kind === 'egg' && !this.life()) this.say(`Five lives already  +${this.add(100 * this.level)}`, 'gold');
  }
  life() {
    if (this.lives >= LIVES) return false;
    this.lives++;
    this.say('One more life', 'gold');
    return true;
  }
  /** With wings of fire nothing can stop you, and what you hit counts. */
  smash(c) {
    if (c.smashed > this.S.time - 2) return;
    c.smashed = this.S.time;
    this.say(`Out of the way  +${this.add(30 * this.level)}`, 'good');
  }

  // ── trouble ────────────────────────────────────────────────────────────────
  crash(p, into) {
    const r = this.race;
    this.lives--;
    this.combo = 0;
    this.into = into;
    p.safe = 0;
    p.spinOut(1.0, 0.42);
    p.safe = 2.6;
    p.ghosted = this.lives > 0 ? 1.4 : 0;
    r.fxs[0].hit = 1;
    r.freeze(0.12);
    r.app.audio?.play('retro-crash', { gain: 0.5 });
    r.app.input?.rumble(0, 1, 1, 420);
    this.say(`That was ${into}`, 'bad');
    if (this.lives <= 0) {
      r.slowmo(0.25, 1.4);
      r.fail('lives');
      return;
    }
    this.say(this.lives === 1 ? 'Last life' : `${this.lives} lives left`, 'good'); // waits its turn
  }

  // ── the road ───────────────────────────────────────────────────────────────
  /** 0 on the first level, close to 1 from the fifteenth. */
  get heat() {
    return 1 - Math.exp(-(this.level - 1) / 7);
  }
  update(dt, S) {
    this.traffic?.update(dt, S);
    if (S.state !== 'race') return;
    const p = S.player;
    if (!this.on) {
      this.on = true;
      if (FM[1]) this.race.director?.say({ who: 'achieng', mood: FM[1][0], text: FM[1][1] });
    }
    this.dist += Math.max(0, p.v) * dt;
    this.comboT -= dt;
    if (this.comboT <= 0) this.combo = 0;
    p.power = SPEED[0] + SPEED[1] * this.heat + 0.1 * sat((this.level - 10) / 10);
    this.T.pace = 1.35 + 0.015 * Math.min(10, this.level); // they hurry as well: it feels fast, and there is still time to look
    for (const c of S.traffic) {
      const g = this.track.gap(p.s, c.s),
        was = this.passed.get(c) || 0;
      if (was > 0 && g <= 0 && g > -30) this.add(10 * this.level);
      this.passed.set(c, Math.abs(g) < 60 ? g : 0);
      if (g < -45 && g > -200) this.ahead(c, p, S);
      if (c.keeps && c.to !== c.lane) {
        c.to = c.lane;
        c.blink = 0;
      }
    }
  }
  /** How much of the traffic does as it likes: nobody on level 1, everybody from level 10. The others keep to two lanes at a time, all at one pace. */
  get wild() {
    return sat((this.level - 1) / 9);
  }
  /** Metres of open road that a car who goes where it likes wants on both sides of it: room to breathe at first, then a little less with every level. */
  get spacing() {
    return ROOM[0] + (ROOM[1] - ROOM[0]) * this.heat;
  }
  /** Cars you have passed come round again up the road, out of sight, into the first gap that is wide enough. Calm ones fill two lanes and leave you
   *  the other two; after a handful of them the free lanes are on another side, with enough open road before that to get there. */
  ahead(c, p, S, from = FURTHER) {
    const calm = S.r() >= this.wild,
      need = (calm ? PACK[0] + (PACK[1] - PACK[0]) * this.wild : this.spacing) * (0.62 + S.r() * 0.76),
      taken = [],
      turn = calm && this.run <= 0,
      lead = turn ? CROSS : 0;
    c.lead = 0;
    for (const o of S.traffic)
      if (o !== c) {
        const g = this.track.gap(p.s, o.s);
        if (g > from - 90) taken.push([g, o.lead || 0, o.lane]);
      }
    let q = from;
    for (let moved = true; moved && q < 1600;) {
      moved = false;
      for (const [g, open] of taken)
        if (g > q ? g - q < Math.max(need, open) : q - g < Math.max(need, lead)) {
          q = g + Math.max(need, lead) + 0.01;
          moved = true;
        }
    }
    if (q >= 1600) return;
    c.s = this.track.wrap(p.s + q);
    c.own ??= c.cruise;
    c.keeps = calm;
    c.cruise = calm ? FLOW : c.own;
    if (calm) {
      if (turn) {
        const other = SIDES.filter(l => l !== this.side);
        this.side = other[Math.floor(S.r() * other.length)];
        this.run = 6 + Math.floor(S.r() * 5);
        c.lead = lead;
      }
      this.run--;
      const near = [...new Set(taken.filter(([g]) => Math.abs(g - q) < CROSS).map(t => t[2]))],
        lanes = near.length > 1 ? near : near.length && !this.side.includes(near[0]) ? near : this.side;
      c.lane = lanes[Math.floor(S.r() * lanes.length)];
    } else c.lane = Math.floor(S.r() * 4);
    c.to = c.lane;
    c.d = this.T.laneD(c.lane, c.s);
    c.v = c.cruise;
    c.blink = c.push = c.shock = 0;
  }
  frame(dt, race) {
    this.traffic?.frame(dt, race);
  }

  // ── what is shown ──────────────────────────────────────────────────────────
  hud(o) {
    const n = v => v.toLocaleString('en-GB');
    o.score = this.score;
    o.level = this.level;
    o.lives = this.lives;
    o.objective = this.S.time < 6 ? (this.best ? `Three lives. Your best is ${n(this.best)}` : 'Three lives. Go as far as you can') : '';
    if (this.S.time >= 6) o.bar = { label: `Level ${this.level + 1}`, value: (this.score - this.from) / (this.next - this.from), danger: false };
    o.place = null;
    o.lap = null;
  }
  result(extra) {
    extra.score = this.score;
    extra.level = this.level;
    extra.distance = this.dist;
    extra.into = this.into;
    extra.before = this.best;
    extra.record = this.score > this.best;
    extra.failed = false;
  }
  dispose() {
    for (const f of this.offs) f();
    this.traffic?.dispose();
  }
}
