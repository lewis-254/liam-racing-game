// The story data: everything an event, a story text or a comment refers to must exist, and every comment must have a way of coming up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { EVENTS } from '../public/src/story/campaign.js';
import { CAST, COMMENTS, CREDITS, PLACES as LEADS, STORY } from '../public/src/story/script.js';
import { MARK_IDS } from '../public/src/ui/icons.js';
import { WORLDS as PLACES, WORLD_IDS } from '../public/src/world/info.js';
import { SPECS } from '../public/src/car/specs.js';
import { STYLES } from '../public/src/race/ai.js';
import { CHAMPIONS, eventConfig, freeConfig, judge, rewards, track } from '../public/src/game/goals.js';
import { world, WORLDS } from './support/drive.mjs';

const src = new URL('../public/src/', import.meta.url);
const files = dir =>
  readdirSync(new URL(dir, src), { recursive: true })
    .filter(f => f.endsWith('.js'))
    .map(f => readFileSync(new URL(dir + f, src), 'utf8'))
    .join('\n');
const player = { data: { car: 'farasi', difficulty: 'haraka', events: {} }, driver: 'Test', car: () => ({ up: {} }), ghost: { get: () => null } };
const stats = o => ({
  hits: 0,
  near: 0,
  coins: 0,
  air: 0,
  draft: 0,
  lead: 0,
  drifts: [0, 0, 0, 0],
  sunbirds: 0,
  minWarm: 1,
  dodges: 0,
  geysers: 0,
  ...o,
});

test('every event is set in a real world, in a light that world has', async () => {
  assert.equal(EVENTS.length, 13);
  assert.equal(new Set(EVENTS.map(e => e.id)).size, EVENTS.length);
  for (const e of EVENTS) {
    assert.ok(WORLDS.includes(e.world) && PLACES[e.world], e.id);
    const { def } = await world(e.world);
    assert.ok(def.variants[e.variant], `${e.id}: ${e.world} has no "${e.variant}" (it has ${Object.keys(def.variants).join(', ')})`);
  }
});

test('the rally visits the worlds in order and climbs all the way', () => {
  const seen = [...new Set(EVENTS.map(e => e.world))];
  assert.deepEqual(seen, WORLD_IDS);
  assert.deepEqual(WORLDS, WORLD_IDS);
  for (const id of WORLD_IDS) assert.ok(PLACES[id].blurb);
});

test('every event has three feathers that can be won, and the first is the goal itself', () => {
  for (const e of EVENTS) {
    assert.equal(e.feathers.length, 3, e.id);
    const perfect = {
      finished: true,
      place: 1,
      stats: stats({ near: 99, coins: 99, air: 99, draft: 99, lead: 99, drifts: [9, 9, 9, 9], sunbirds: 9, dodges: 99, geysers: 9 }),
    };
    assert.deepEqual(judge(e, perfect, { gap: 999, stopped: true }).feathers, [true, true, true], `${e.id}: a perfect drive does not earn all three`);
    const lost = judge(e, { finished: false, place: e.field, stats: stats() }, { failed: true });
    assert.deepEqual([lost.won, ...lost.feathers], [false, false, false, false], `${e.id}: losing earns something`);
    for (const f of e.feathers) {
      assert.ok(f.text.length > 5 && f.text.length < 60, `${e.id}: "${f.text}"`);
      const live = track(f, { stats: stats() });
      if (live) assert.ok(live.of > 0 && live.value === 0 && !live.done, `${e.id}: ${f.type}`);
    }
  }
});

test('there are enough shilingi on the road for the feathers that ask for them', async () => {
  for (const e of EVENTS)
    for (const f of e.feathers)
      if (f.type === 'coins') {
        const { track: road } = await world(e.world);
        assert.ok(road.coins.length >= f.n * 1.1, `${e.id} wants ${f.n}, the road has ${road.coins.length}`);
      }
});

test('winning pays more than losing, and finding feathers pays more again', () => {
  const e = EVENTS[0],
    c = { finished: true, place: 1, stats: stats({ coins: 10 }) };
  assert.ok(rewards(e, c, true, 0) > rewards(e, { ...c, place: 5 }, false, 0));
  assert.ok(rewards(e, c, true, 2) > rewards(e, c, true, 0));
});

test('every rival, unlock and prize exists', () => {
  for (const e of EVENTS) {
    assert.ok(e.rivals.length <= e.field - 1, `${e.id}: more rivals than places on the grid`);
    for (const r of e.rivals) assert.ok(CHAMPIONS[r] && CAST[r] && STYLES[r] && SPECS[CHAMPIONS[r].carId], `${e.id}: ${r}`);
    if (e.unlock) assert.ok(SPECS[e.unlock], `${e.id}: ${e.unlock}`);
  }
  for (const [id, s] of Object.entries(SPECS)) {
    if (s.unlock?.event) assert.equal(EVENTS.find(e => e.id === s.unlock.event)?.unlock, id, `${id} says it comes from ${s.unlock.event}`);
    if (s.unlock?.feathers) assert.ok(s.unlock.feathers <= EVENTS.length * 3, id);
  }
});

test('each event sets up a full grid', () => {
  for (const e of EVENTS) {
    const c = eventConfig(e, player, 'farasi');
    assert.equal(c.players.length + c.rivals.length, e.field, e.id);
    for (const r of c.rivals) assert.ok(SPECS[r.carId] && r.name && STYLES[r.style], `${e.id}: ${JSON.stringify(r)}`);
    assert.equal(new Set(c.rivals.map(r => r.name)).size, c.rivals.length, `${e.id}: two drivers share a name`);
  }
  for (const kind of ['quick', 'trial', 'versus', 'dash', 'stroll']) {
    const c = freeConfig(kind, { world: 'pwani', variant: 'morning', car: 'farasi' }, player);
    assert.ok(c.players.length === (kind === 'versus' ? 2 : 1) && c.kind === kind, kind);
  }
});

test('losing makes the next try quietly easier', () => {
  const e = EVENTS[1],
    again = { ...player, data: { ...player.data, events: { [e.id]: { losses: 3 } } } };
  assert.ok(eventConfig(e, again, 'farasi').skill < eventConfig(e, player, 'farasi').skill);
});

test('the help after a loss is small, grows with every loss and stops growing after six', () => {
  const after = (e, losses) => eventConfig(e, { ...player, data: { ...player.data, events: { [e.id]: { losses } } } }, 'farasi');
  for (const e of EVENTS) {
    const first = after(e, 0),
      once = after(e, 1),
      six = after(e, 6),
      many = after(e, 40);
    assert.equal(first.ease, 0, e.id);
    assert.ok(
      first.skill - once.skill > 0.02 && first.skill - once.skill < 0.08,
      `${e.id}: one loss takes ${(first.skill - once.skill).toFixed(3)} off the others`,
    );
    assert.deepEqual([many.skill, many.ease], [six.skill, six.ease], e.id);
  }
});

test('only champions come with a car that is built for the place', () => {
  for (const e of EVENTS)
    for (const q of eventConfig(e, player, 'farasi').rivals) assert.equal(q.up || 0, q.champion ? e.tune || 0 : 0, `${e.id}: ${q.name}`);
});

test('the setting "Steering help" counts, and on automatic the difficulty decides', () => {
  const help = (assist, kind) => {
    const who = { ...player, data: { ...player.data, settings: { assist } } };
    return (kind ? freeConfig(kind, { world: 'pwani', variant: 'morning', car: 'farasi' }, who) : eventConfig(EVENTS[0], who, 'farasi')).players.map(
      p => p.assist,
    );
  };
  assert.deepEqual(help('auto'), [undefined]);
  assert.deepEqual(help('off'), [0]);
  assert.ok(help('on')[0] > 0.5);
  assert.deepEqual(help('off', 'versus'), [0, 0], 'for both of two players');
  assert.ok(help('on', 'versus').every(a => a > 0.5));
});

test('what is picked up after the flag is not paid for', () => {
  const e = EVENTS[0],
    c = { finished: true, place: 1, stats: stats({ coins: 10 }) };
  assert.equal(rewards(e, { ...c, sheet: c.stats, stats: stats({ coins: 40 }) }, true, 0), rewards(e, c, true, 0));
});

test('every event has a few plain sentences of story, short enough to read while the car waits', () => {
  for (const e of EVENTS) assert.ok(STORY[e.id], `${e.id} has no story`);
  for (const [id, text] of Object.entries(STORY)) {
    assert.ok(
      EVENTS.some(e => e.id === id.split(':')[0]),
      id,
    );
    const words = text.split(' ').length;
    assert.ok(words <= (id.includes(':') ? 12 : 42), `${id}: ${words} words`);
    assert.ok(!/['"]/.test(text), `${id}: a typewriter quote in: ${text}`);
  }
  assert.ok(CREDITS.length > 5);
});

test('no proverbs, not on the cloths, the signs or the screens', () => {
  const words = files('') + readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  for (const saying of [
    /haina baraka/i,
    /haba na haba/i,
    /penye (wengi|nia)/i,
    /moto ni moto/i,
    /marefu yasiyo/i,
    /hula mbivu/i,
    /haiozi/i,
    /ndio mwendo/i,
    /has no blessing/i,
  ])
    assert.doesNotMatch(words, saying);
});

test('every comment is one short line with an icon, and something in the game brings it up', () => {
  const code = files('game/') + files('game/systems/') + files('world/');
  const fired = name => new RegExp(`(note|fire)(\\?\\.)?\\((['"\`])${name}\\3`).test(code) || new RegExp(`say: ['"\`]${name}['"\`]`).test(code);
  for (const [id, lines] of Object.entries({ ...COMMENTS, everywhere: LEADS })) {
    const seen = new Set();
    for (const l of lines) {
      assert.ok(!seen.has(l.on), `${id}: two lines wait for "${l.on}", so the second never comes`);
      seen.add(l.on);
      if (l.teach) assert.ok(['gas', 'drift', 'boost'].includes(l.teach), l.teach);
      else {
        assert.ok(l.text.length <= 38 && !/['"]/.test(l.text), `${id}: ${l.text.length} letters: ${l.text}`);
        assert.ok(MARK_IDS.includes(l.icon), `${id}: no icon called ${l.icon}`);
      }
      if (/^(at|cp):[\d.]+(@\d+)?$/.test(l.on)) continue;
      const [kind, n] = l.on.split(':');
      assert.ok(fired(n ? kind + ':' : kind), `${id}: nothing in the game ever says "${l.on}"`);
    }
  }
});

test('on a free drive a few sights are named, in the order you reach them', async () => {
  for (const id of WORLDS) {
    const { track: road } = await world(id),
      at = COMMENTS[`stroll:${id}`].map(l => {
        assert.ok(+l.on.slice(3) < road.nPts, `${id}: ${l.on} of ${road.nPts}`);
        return road.sAt(+l.on.slice(3));
      });
    assert.ok(at.length >= 2 && at.length <= 4, id);
    for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] > 150, `${id}: only ${Math.round(at[i] - at[i - 1])} m apart (${i})`);
  }
});

test('only the laps are spoken; everything else is a line at the top, one at a time, and an old one is dropped', async () => {
  const { Director } = await import('../public/src/game/director.js');
  const spoken = [],
    shown = [],
    taught = [];
  const hud = { comment: l => shown.push(l.text), learn: w => taught.push(w) },
    audio = { voice: (who, text) => (spoken.push(text), { stop() {} }) };
  const d = new Director({ id: 'pwani-1', hud, audio, places: true });
  d.fire('grid');
  d.update(0.1, 1, 0);
  assert.deepEqual([taught, shown], [['gas'], []], 'a lesson shows the key, not a line');
  d.fire('lead');
  d.update(0.1, 1, 0);
  d.fire('lost-lead');
  d.update(0.1, 1, 0);
  assert.deepEqual(shown, ['You are in the lead'], 'one at a time');
  d.update(3, 1, 0);
  d.update(1, 1, 0);
  assert.equal(shown.length, 1, 'by then it is no longer news');
  d.fire('lead');
  d.update(0.1, 1, 0);
  assert.equal(shown.length, 1, 'nor is the same again a moment later');
  assert.deepEqual(spoken, []);
  d.call('Lap 2', 'flag');
  d.call('Final lap');
  assert.deepEqual(spoken, ['Lap 2', 'Final lap']);
  assert.deepEqual(shown, ['You are in the lead', 'Lap 2']);
  d.subtitles = false;
  d.call('Lap 3', 'flag');
  assert.equal(shown.length, 2, 'comments are switched off');
});
