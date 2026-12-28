// What is heard, and when. The real sound code plays into a loudspeaker that only keeps count: see support/sound.mjs.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { level, pass, sounding, started, tape } from './support/sound.mjs';

const { audio } = await import('../public/src/audio/audio.js');

audio.bank.slow = () => ({ ch: [new Float32Array(64)], sr: 48000 }); // whatever is not on tape is made in no time
for (const name of ['boostLoop', 'sunbirdLoop', 'coin']) audio.bank.store.set(name + '#0', { buf: tape(name), p: Promise.resolve(tape(name)) });
audio.unlock();
await pass(40);

/** A player's car as the sound sees it, cruising. */
const car = index => ({
  isPlayer: true,
  index,
  pos: { x: index * 4, y: 0, z: 0 },
  fwd: { x: 0, y: 0, z: -1 },
  up: { x: 0, y: 1, z: 0 },
  vel: { x: 0, y: 0, z: -40 },
  speed: 40,
  gear: 3,
  rpm: 0.6,
  throttle: 1,
  boosting: false,
  boostAmt: 0,
  sunbird: 0,
  warmth: 0.5,
  grounded: true,
});
let cars, engines;
/** Time passes with every car's engine told about it once a frame, as the game does. */
const drive = ms => pass(ms, () => cars.forEach((c, i) => engines[i].update(c, 1 / 60, { pan: 0, distance: 0, doppler: 1 })));
const seats = async n => {
  cars = Array.from({ length: n }, (_, i) => car(i));
  engines = cars.map(() => audio.engine('farasi', { player: true }));
  await drive(600);
};

beforeEach(async () => {
  for (const e of engines || []) e.stop();
  cars = engines = [];
  audio.volumes({ master: 0.9, music: 0.7, sfx: 0.9, voice: 0.8 });
  await pass(1200);
});

test('two players: the boost of each is heard for as long as it lasts, and of nobody else', async () => {
  await seats(2);
  for (const who of [0, 1]) {
    const before = started.length;
    Object.assign(cars[who], { boosting: true, boostAmt: 1 });
    await drive(1000);
    const roar = sounding('boostLoop');
    assert.equal(roar.length, 1, `player ${who + 1}: ${roar.length} roars at once`);
    assert.ok(level(roar[0]) > 0.3, `player ${who + 1}: as loud as ${level(roar[0])}`);
    assert.equal(roar[0].pan?.value === undefined, false);
    assert.ok(started.length - before < 4, `${started.length - before} sounds were started for one boost`);
    Object.assign(cars[who], { boosting: false, boostAmt: 0 });
    await drive(1000);
    assert.equal(sounding('boostLoop').length, 0, `player ${who + 1} has stopped`);
  }
});

test('two players: the Sunbird of one sings, and coins can still be heard', async () => {
  await seats(2);
  for (const who of [1, 0]) {
    const before = started.length;
    cars[who].sunbird = 1;
    await drive(2000);
    const song = sounding('sunbirdLoop');
    assert.equal(song.length, 1, `player ${who + 1}: ${song.length} songs at once`);
    assert.ok(level(song[0]) > 0.3, `player ${who + 1}: as loud as ${level(song[0])}`);
    assert.ok(started.length - before < 8, `${started.length - before} sounds were started for one Sunbird`);
    assert.ok(audio.play('coin'), 'a coin');
    cars[who].sunbird = 0;
    await drive(2500);
    assert.equal(sounding('sunbirdLoop').length, 0, `player ${who + 1} has landed`);
  }
});

test('both players boosting: two roars, one on each side', async () => {
  await seats(2);
  for (const c of cars) Object.assign(c, { boosting: true, boostAmt: 1 });
  await drive(1000);
  assert.equal(sounding('boostLoop').length, 2);
});

test('voices that are turned off make no room for themselves', async () => {
  const says = 'Pole pole. The road is long.',
    room = () => audio.mixer.ducks.has('voice');
  audio.volumes({ voice: 0 });
  const unheard = audio.voice('nuru', says);
  await pass(300);
  assert.equal(room(), false, 'the music dips for a voice nobody hears');
  unheard.stop();
  audio.volumes({ voice: 0.8 });
  const heard = audio.voice('nuru', says);
  await pass(300);
  assert.equal(room(), true);
  heard.stop();
  assert.equal(room(), false);
});

// ── the sound bank and its two workers ──
const { Bank } = await import('../public/src/audio/sfx.js');
/** A worker that does what the test tells it: answer, throw, or say nothing at all. */
class Hand {
  static all = [];
  constructor() {
    this.jobs = [];
    this.gone = false;
    Hand.all.push(this);
  }
  postMessage(job) {
    this.jobs.push(job);
  }
  terminate() {
    this.gone = true;
  }
  answer(job = this.jobs.at(-1)) {
    this.onmessage({ data: { id: job.id, ch: [new Float32Array(8)], sr: 48000 } });
  }
  fail() {
    this.onerror({ preventDefault() {}, message: 'broken' });
  }
}
/** A bank that hires pretend workers; what it has to make on the page itself is written down. */
const bankOf = () => {
  Hand.all = [];
  globalThis.Worker = Hand;
  const b = new Bank(),
    here = [];
  b.ctx = audio.ctx;
  b.here = (data, over) => {
    here.push(data.name);
    over({ ch: [new Float32Array(8)], sr: 48000 });
  };
  return { b, here };
};

test('a worker that breaks: its sound is made on the page, and the other lane never notices', async () => {
  const { b, here } = bankOf();
  try {
    const coin = b.get('coin', 0, 0, 0),
      waves = b.get('waves', 0, 0, 1),
      next = b.get('light', 0, 5, 0);
    await pass(20);
    const [book, places] = Hand.all;
    assert.deepEqual([book.jobs.length, places.jobs.length], [1, 1], 'one job on each lane');
    book.fail();
    await pass(20);
    assert.equal(book.gone, true, 'the broken worker is let go');
    assert.deepEqual(here, ['coin', 'light'], 'what it was making, and what waited behind it, are made here');
    assert.ok(await coin, 'the coin is not lost');
    assert.ok(await next);
    assert.equal(places.gone, false, 'the other worker stays');
    places.answer();
    assert.ok(await waves, 'and its sound arrives');
    assert.equal(b.wait.length, 0);
  } finally {
    delete globalThis.Worker;
  }
});

test('a worker that falls silent is replaced, and its lane goes on', async () => {
  const { b, here } = bankOf(),
    limit = Bank.LIMIT;
  Bank.LIMIT = 2; // the real patience is three quarters of a minute: too long to sit through here
  try {
    const coin = b.get('coin', 0, 0, 0),
      next = b.get('light', 0, 5, 0);
    await pass(20);
    const first = Hand.all[0];
    assert.equal(first.jobs.length, 1);
    await pass(Bank.LIMIT * 1000 - 500);
    assert.equal(first.gone, false, 'it is given its time');
    await pass(1000);
    assert.equal(first.gone, true, 'then it is taken for dead');
    const second = Hand.all[1];
    assert.equal(second?.jobs[0]?.name, 'coin', 'a fresh worker makes the same sound again');
    first.onmessage({ data: { id: first.jobs[0].id, error: 'too late' } }); // a ghost must not be believed
    second.answer();
    assert.ok(await coin);
    await pass(20);
    assert.equal(second.jobs[1]?.name, 'light', 'the queue behind it moves');
    second.answer();
    assert.ok(await next);
    // two silences in a row: the page takes over, and nothing is left waiting
    const egg = b.get('egg', 0, 0, 0).then(
        () => 'made',
        e => e.message,
      ),
      after = b.get('lap', 0, 5, 0);
    await pass(Bank.LIMIT * 1000 + 500);
    const third = Hand.all[2];
    assert.equal(second.gone, true);
    assert.equal(third?.jobs[0]?.name, 'egg', 'once more with a fresh worker');
    assert.deepEqual(here, []);
    await pass(Bank.LIMIT * 1000 + 500);
    assert.deepEqual(here, ['lap'], 'then the page does the work');
    assert.match(await egg, /silent/, 'a sound that failed twice is given up');
    assert.ok(await after);
    assert.equal(b.busy.some(Boolean), false, 'no lane is left waiting');
    assert.equal(b.store.has('egg#0'), false, 'and it can be asked for again');
  } finally {
    delete globalThis.Worker;
    Bank.LIMIT = limit;
  }
});

test('a music worker that falls silent: its stem is cooked again by another, and the piece can begin', async () => {
  const { Kitchen } = await import('../public/src/audio/music/index.js'),
    limit = Kitchen.LIMIT;
  Hand.all = [];
  globalThis.Worker = Hand;
  Kitchen.LIMIT = 2;
  const k = new Kitchen(),
    done = h => h.onmessage({ data: { job: h.jobs.at(-1).job, l: new Float32Array(8), sr: 24000 } });
  try {
    const bed = k.cook('menu', 'bed', 48000, 0, 0),
      main = k.cook('menu', 'main', 48000, 0, 0.01);
    await pass(20);
    const [a, b] = Hand.all;
    assert.deepEqual([a.jobs[0].stem, b.jobs[0].stem], ['bed', 'main'], 'two stems, two workers');
    done(b);
    assert.ok(await main, 'the worker that answers is heard');
    await pass(1500);
    assert.equal(a.gone, false, 'the quiet one is given its time');
    await pass(1000);
    assert.equal(a.gone, true, 'then it is let go');
    const c = Hand.all.find(h => h !== a && h.jobs.at(-1).stem === 'bed');
    assert.ok(c, 'and its stem is given out again');
    done(c);
    assert.ok(await bed, 'the bed arrives after all');
  } finally {
    clearTimeout(k.nap);
    delete globalThis.Worker;
    Kitchen.LIMIT = limit;
  }
});

// ---- the engines as numbers: made here by the very code the worklet runs, at the revs a race is mostly driven at
test('no engine whines: in top gear at racing revs none keeps more than three tenths of its power between 2 and 4 kHz', async () => {
  const { Room, F, VOICE_IDS } = await import('../public/src/audio/engine.js'),
    SR = 48000,
    N = 2048,
    lo = Math.round((2000 * N) / SR),
    hi = Math.round((4000 * N) / SR),
    worst = {};
  for (const id of VOICE_IDS) {
    const room = new Room(SR),
      p = room.p,
      B = Array.from({ length: 7 }, () => new Float32Array(128)),
      x = new Float32Array(2 * SR);
    Object.entries({
      detail: 2,
      voice: VOICE_IDS.indexOf(id),
      gain: 1,
      doppler: 1,
      grounded: 1,
      serial: 1,
      gear: 6,
      rpm: 0.77,
      throttle: 1,
      speed: 70,
    }).forEach(([k, v]) => {
      p[F[k]] = v;
    });
    for (let i = 0; i < x.length; i += 128) {
      for (const b of B) b.fill(0);
      room.render(128, ...B);
      for (let k = 0; k < 128; k++) x[i + k] = (B[0][k] + B[1][k]) / 2;
    }
    let band = 0,
      all = 0;
    for (let at = SR; at + N <= x.length; at += 2 * N) {
      // the second second, every other window
      const w = Float64Array.from({ length: N }, (_, i) => x[at + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)));
      for (const v of w) all += (v * v * N) / 2;
      for (let k = lo; k < hi; k++) {
        let re = 0,
          im = 0;
        const c = Math.cos((2 * Math.PI * k) / N),
          s = Math.sin((2 * Math.PI * k) / N);
        let cr = 1,
          ci = 0;
        for (let i = 0; i < N; i++) {
          re += w[i] * cr;
          im -= w[i] * ci;
          const t = cr * c - ci * s;
          ci = cr * s + ci * c;
          cr = t;
        }
        band += re * re + im * im;
      }
    }
    assert.ok(all > 0, id + ' makes a sound');
    worst[id] = +(band / all).toFixed(2);
  }
  for (const [id, share] of Object.entries(worst)) assert.ok(share < 0.3, `${id} keeps ${share} of its power where the ear tires first`);
});

test('no engine hides on a telephone: one loudspeaker, which adds left and right, keeps at least two fifths of its power', async () => {
  const { Room, F, VOICE_IDS } = await import('../public/src/audio/engine.js'),
    SR = 48000;
  for (const id of VOICE_IDS)
    for (const rpm of [0.4, 0.6, 0.77, 0.93]) {
      const room = new Room(SR),
        p = room.p,
        B = Array.from({ length: 7 }, () => new Float32Array(128));
      let both = 0,
        one = 0;
      Object.entries({
        detail: 2,
        voice: VOICE_IDS.indexOf(id),
        gain: 1,
        doppler: 1,
        grounded: 1,
        serial: 1,
        gear: 6,
        rpm,
        throttle: 1,
        speed: 70,
      }).forEach(([k, v]) => {
        p[F[k]] = v;
      });
      for (let i = 0; i < SR; i += 128) {
        for (const b of B) b.fill(0);
        room.render(128, ...B);
        if (i > SR / 3)
          for (let k = 0; k < 128; k++) {
            const l = B[0][k],
              r = B[1][k];
            both += (l * l + r * r) / 2;
            one += ((l + r) * (l + r)) / 4;
          }
      }
      assert.ok(one > both * 0.4, `${id} at ${rpm}: ${(one / both).toFixed(2)} of its power is left`);
    }
});

test('everything that the road asks for is in the book, and the lantern arches spell the five notes of the Sunbird', async () => {
  const { ROAD } = await import('../public/src/audio/along.js'),
    { SOUNDS, PLACES } = await import('../public/src/audio/ambience.js'),
    { BOOK, MOTIF } = await import('../public/src/audio/sfx.js');
  for (const [place, road] of Object.entries(ROAD)) {
    for (const m of [...(road.marks || []), ...(road.runs || []), ...(road.answers || [])]) {
      assert.ok(BOOK[m.play] || SOUNDS[m.play], `${place}: ${m.play}`);
      if (SOUNDS[m.play])
        assert.ok(
          [...(PLACES[place].also || []), ...PLACES[place].spots.map(q => q[0])].includes(m.play) || m.at > 1,
          `${place} has ${m.play} ready in time`,
        );
    }
    for (const [from, to, beds] of road.stretches) for (const k of Object.keys(beds)) assert.ok(SOUNDS[k], `${place} ${from}-${to}: ${k}`);
  }
  const notes = ROAD.nyota.marks.filter(m => m.play === 'lantern').map(m => Math.round(12 * Math.log2(m.rate)));
  assert.deepEqual(
    notes.slice(0, 5),
    MOTIF.map(q => q - 74),
  );
  assert.equal(notes[5], 0);
});

test('the great lantern answers a horn that sounds near it, and no other', async () => {
  const { Along } = await import('../public/src/audio/along.js'),
    length = 3600,
    wrap = s => ((s % length) + length) % length,
    played = [];
  const track = {
    length,
    wrap,
    sAt: u => u * 100,
    gap: (a, b) => {
      const d = wrap(b - a);
      return d > length / 2 ? d - length : d;
    },
    tagged: () => false,
  };
  const along = new Along({ play: n => played.push(n), scene() {}, pan: () => 0 });
  along.horn(10); // before there is a road
  along.update({ track, s: 500, speed: 60 }, 'nyota');
  along.horn(500);
  assert.deepEqual(played, []);
  along.horn(3350);
  assert.deepEqual(played, ['greatlamp']);
});
