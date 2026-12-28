// Mounts the real interface over a painted scene with real data and a made-up saved game. Not shipped.
import { ui } from '/src/ui/ui.js';
import { bus } from '/src/core/bus.js';
import { save } from '/src/core/save.js';
import { EVENTS, eventById, nextEvent } from '/src/story/campaign.js';
import * as specs from '/src/car/specs.js';
import { WORLDS } from '/src/world/info.js';
import { paintScene } from './ui-scenes.js';
const q = new URLSearchParams(location.search),
  get = (k, d) => q.get(k) ?? d,
  N = (k, d) => (q.has(k) ? +q.get(k) : d);
const screen = get('screen', 'menu'),
  progress = N('progress', 5);
save.commit = () => true;
const D = save.data;
D.name = get('name', 'Liam');
D.coins = N('coins', 1240);
D.dash.best = 18450;
D.settings.quality = 'auto';
EVENTS.slice(0, progress).forEach((e, i) => {
  D.events[e.id] = { done: true, best: 142.33 + i * 7.41, place: 1 + (i % 3 === 2 ? 1 : 0), feathers: [i % 3 !== 2, i % 2 === 0, i % 4 !== 1] };
});
D.trials.pwani = { best: 61.42 };
let cars = {};
try {
  cars = (await import('/src/car/models/index.js')).CAR_INFO;
} catch (e) {
  console.log('[t] no cars yet', e.message);
}
const extra = {
  swala: [
    ['#FFB21A', '#E0221B'],
    ['#12B5AE', '#FFFDF6'],
    ['#5B3FD0', '#FFB21A'],
    ['#FFFDF6', '#17153B'],
  ],
};
for (const id in extra) if (!cars[id]) cars[id] = { paints: extra[id] };
let audio = null;
if (get('audio')) audio = (await import('/src/audio/audio.js')).audio;
else
  audio = {
    unlock() {},
    play() {},
    voice(who, text, { onChar, rate = 1 } = {}) {
      let i = 0;
      const t = setInterval(
        () => {
          if (i >= text.length) return clearInterval(t);
          onChar?.(i++);
        },
        1000 / (24 * rate),
      );
      return { duration: text.length / 24, stop: () => clearInterval(t) };
    },
    volumes() {},
    music: { beat: {} },
  };
const bg = document.getElementById('bg'),
  world = get('bg', get('world', 'pwani')),
  kind = get('kind', ['hud', 'pause', 'radio'].includes(screen) ? 'race' : 'menu');
if (/^#|^flat/.test(world)) bg.style.background = world === 'flat' ? '#7a8a90' : world;
else paintScene(bg, world, kind, get('car', 'farasi'));
window.__log = [];
for (const n of ['ui:move', 'ui:select', 'ui:back', 'garage:show', 'input:pause', 'ui:type']) bus.on(n, e => window.__log.push(n));
ui.init(document.getElementById('ui'), { save, audio, cars, specs: specs.SPECS, worlds: WORLDS });
await ui.ready;
window.ui = ui;
window.save = save;
window.bus = bus;
const ev = eventById(get('event', save.current().id));
const P = {
  menu: { canContinue: progress > 0, next: save.current() },
  name: { name: get('name', '') },
  map: { focus: get('focus') },
  briefing: { event: ev },
  pause: { event: ev },
  quick: {},
  trial: {},
  versus: {},
};
const R = n =>
  ['zawadi', 'baraka', 'filler', 'filler', 'filler', 'filler', 'filler']
    .map((d, i) => ({
      driver: d,
      name: ['Zawadi', 'Baraka', 'Otieno', 'Wanjiku', 'Halima', 'Mutua', 'Kibet'][i],
      carId: ['swala', 'tembo', 'kifaru', 'heroe', 'nganya', 'duma', 'farasi'][i],
      you: false,
    }))
    .slice(0, n);
if (screen === 'results') {
  const place = N('place', 1),
    list = R((ev.field || 6) - 1);
  list.splice(place - 1, 0, { driver: 'you', name: save.driver, carId: D.car, you: true });
  list.forEach((r, i) => {
    r.place = i + 1;
    r.time = i > 5 ? null : 148.37 + i * 1.83 + (i ? 0.4 : 0);
    r.best = 71.2 + i;
  });
  const f = get('feathers', '111');
  P.results = {
    event: get('free') ? null : ev,
    results: list,
    you: list[place - 1],
    feathers: [...f].map(c => c === '1'),
    won: get('won', place <= 3 ? '1' : '0') === '1',
    coins: N('earned', 385),
    best: get('nb') ? 148.37 + (place - 1) * 2.23 : 146.2,
    unlock: get('unlock') || null,
  };
}
if (screen === 'scene') {
  const { SCENES } = await import('/src/story/script.js');
  const s = SCENES[get('scene', 'pwani-1:before')];
  P.scene = { lines: s.lines.slice(N('from', 0)), place: s.place, id: get('scene', 'pwani-1:before') };
}
if (screen === 'hud') {
  const { runHud } = await import('./ui-hud-sim.js');
  runHud(ui, q);
} else if (screen === 'loading') {
  const w = get('world', 'pwani');
  const l = await ui.go('loading', { world: w, title: get('title', ev.name), line: get('line', 'Let go of the drift when the sparks turn gold.') });
  l.set(N('p', 0.6));
  window.__l = l;
} else if (screen === 'wipe') {
  window.__w = ui.wipe(get('world', 'pwani'));
} else {
  const run = async () => {
    const r = await ui.go(screen, P[screen] || {});
    window.__result = r;
    console.log('[t] result ' + JSON.stringify(r));
    if (get('loop')) run();
  };
  run();
}
setTimeout(
  () => {
    window.__ready = true;
  },
  N('settle', 900),
);
