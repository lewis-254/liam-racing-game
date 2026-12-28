// A race, as the simulation was fed it: how long each frame lasted and what the players pressed.
// The physics is exact, so that is all it takes to drive the same race again, rivals, crashes and all.
//
//   recording   tape.write(dt, inputs) before every session.update(dt, inputs), and tape.mark('start') for anything that is not a button
//   replaying   const head = tape.head(); while (head.next()) { for (const m of head.marks) ...; session.update(head.dt, head.inputs); }
//
// The session on both sides must be built from the same configuration (same seed, cars, rivals) in the same world.
// The tape keeps a copy of it (tape.cfg), because the ending on the mountain changes the original afterwards.

const KEYS = ['steer', 'gas', 'brake', 'drift', 'boost', 'keen'],
  WIDE = KEYS.length;

export class Tape {
  constructor(players = 1, cfg = null) {
    this.players = players;
    this.cfg = cfg && { ...cfg };
    this.dt = [];
    this.pressed = [];
    this.marks = [];
  }
  get length() {
    return this.dt.length;
  }
  /** seconds of simulated time so far */
  get seconds() {
    let t = 0;
    for (const dt of this.dt) t += dt;
    return t;
  }

  write(dt, inputs) {
    this.dt.push(dt);
    for (let i = 0; i < this.players; i++) for (const k of KEYS) this.pressed.push(+(inputs[i]?.[k] || 0));
  }
  /** Something that happens before the next frame and is not a button: 'start', 'reset', 'retire', 'auto' (the computer takes the wheel), 'free' (the race is over: no rules from here). */
  mark(what) {
    this.marks.push({ at: this.dt.length, what });
  }

  /** A playing head at the beginning of the tape. */
  head() {
    return new Head(this);
  }
}

class Head {
  constructor(tape) {
    this.tape = tape;
    this.i = -1;
    this.time = 0;
    this.dt = 0;
    this.marks = [];
    this.inputs = Array.from({ length: tape.players }, () => ({ steer: 0, gas: 0, brake: 0, drift: false, boost: false, keen: 0 }));
    this.m = 0;
  }
  get done() {
    return this.i >= this.tape.length - 1;
  }
  /** Step to the next frame. False at the end of the tape. */
  next() {
    if (this.done) return false;
    const { dt, pressed, marks } = this.tape,
      i = ++this.i;
    this.dt = dt[i];
    this.time += this.dt;
    this.inputs.forEach((o, p) => {
      const at = (i * this.inputs.length + p) * WIDE;
      o.steer = pressed[at];
      o.gas = pressed[at + 1];
      o.brake = pressed[at + 2];
      o.drift = !!pressed[at + 3];
      o.boost = !!pressed[at + 4];
      o.keen = pressed[at + 5];
    });
    this.marks.length = 0;
    while (this.m < marks.length && marks[this.m].at <= i) this.marks.push(marks[this.m++].what);
    return true;
  }
}
