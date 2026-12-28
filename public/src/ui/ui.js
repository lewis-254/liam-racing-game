// The interface. One async call per screen:  const choice = await ui.go('menu', { canContinue, next });
//   ui.init(root, { save, audio, campaign, cars, specs, worlds })   once
//   ui.go(name, params)      -> Promise of what the player chose (see docs/CONTRACTS.md). 'loading' returns { set, done } at once
//   ui.hud(player, opts)     -> the race display;  ui.touch -> on-screen controls;  ui.wipe(world) / ui.unwipe() -> cloth over the screen
//   ui.close()               -> drop whatever is open;  ui.ready -> fonts are in
import { bus } from '../core/bus.js';
import { WORLDS } from '../world/info.js';
import * as campaign from '../story/campaign.js';
import { SPECS, UPGRADES } from '../car/specs.js';
import { h, frag, calm, nap, cue } from './dom.js';
import { Nav } from './nav.js';
import { useCloth, clothBitmap } from './kanga.js';
import { room } from './room.js';
import { Wipe } from './wipe.js';
import { Hud } from './hud.js';
import { Touch } from './touch.js';
import { logoSvg } from './logo.js';
import { BIBI_PAINT, PARCEL_COUNT, parcelsTotal } from '../story/parcels.js';
import title from './screens/title.js';
import name from './screens/name.js';
import menu from './screens/menu.js';
import map from './screens/map.js';
import briefing from './screens/briefing.js';
import { quick, trial, versus, stroll } from './screens/setup.js';
import challenge from './screens/challenge.js';
import garage from './screens/garage.js';
import shelf from './screens/shelf.js';
import loading from './screens/loading.js';
import story from './screens/story.js';
import pause from './screens/pause.js';
import results from './screens/results.js';
import film from './screens/film.js';
import settings from './screens/settings.js';
import credits from './screens/credits.js';

const SCREENS = {
  title,
  name,
  menu,
  map,
  briefing,
  quick,
  trial,
  versus,
  stroll,
  challenge,
  garage,
  shelf,
  loading,
  story,
  pause,
  results,
  film,
  settings,
  credits,
};
const FONTS = [
  '400 40px "Tac One"',
  '400 40px "Danfo"',
  '500 20px "Barlow Semi Condensed"',
  '600 20px "Barlow Semi Condensed"',
  '700 20px "Barlow Semi Condensed"',
  '800 20px "Barlow Semi Condensed"',
  '700 20px "Barlow Condensed"',
  'italic 800 20px "Barlow Condensed"',
];
const stack = [];
let C = null,
  unlocked = false;

/** Display names come from the garage data when it is there; these fill any gaps. */
const NAMES = {
  farasi: ['Farasi', 'Horse'],
  swala: ['Swala', 'Gazelle'],
  kifaru: ['Kifaru', 'Rhino'],
  tembo: ['Tembo', 'Elephant'],
  duma: ['Duma', 'Cheetah'],
  nganya: ['Nganya', 'The matatu'],
  heroe: ['Heroe', 'Flamingo'],
  kivuli: ['Kivuli', 'Shadow'],
  yai: ['Yai', 'Egg'],
};
const PAINTS = {
  farasi: ['#E0221B', '#17153B'],
  swala: ['#FFB21A', '#E0221B'],
  kifaru: ['#8C93A0', '#17153B'],
  tembo: ['#D9A95B', '#0B4F6C'],
  duma: ['#FFB52E', '#17153B'],
  nganya: ['#7A5BE0', '#20E3A2'],
  heroe: ['#FF7E98', '#FFFDF6'],
  kivuli: ['#15131C', '#2B2836'],
  yai: ['#FFC83D', '#E0221B'],
};

export const ui = {
  ready: null,
  el: null,
  init(root, { save, audio = null, cars = {}, specs, worlds } = {}) {
    if (C) return ui;
    root.classList.add('ui');
    ui.el = root;
    const layer = n => {
      const e = h('div.' + n);
      root.append(e);
      return e;
    };
    const huds = layer('ui-huds'),
      touchLayer = layer('ui-touch'),
      screens = layer('ui-screens'),
      wipeLayer = layer('ui-wipe');
    for (const e of [huds, screens, wipeLayer]) e.style.cssText = 'position:absolute;inset:0;pointer-events:none';
    useCloth('farasi');
    root.dataset.cloth = 'farasi';
    C = {
      save,
      audio,
      cars,
      specs: specs?.SPECS || specs || SPECS,
      upgrades: specs?.UPGRADES || UPGRADES,
      worlds: worlds?.WORLDS || worlds || WORLDS,
      events: campaign.EVENTS,
      eventById: campaign.eventById,
      nextEvent: campaign.nextEvent,
      bus,
      ui,
      root,
      huds,
      screens,
      calm,
      input: () => C.nav.kind,
      carInfo: id => {
        const i = cars[id] || {},
          n = NAMES[id] || [id, ''],
          p = [
            ...(i.paints?.length ? i.paints : [PAINTS[id] || ['#E0221B', '#17153B']]),
            ...(save && parcelsTotal(save) === PARCEL_COUNT ? [BIBI_PAINT] : []),
          ];
        return { ...i, id, name: i.name || n[0], meaning: i.meaning || n[1], blurb: i.blurb || '', paints: p, number: i.number ?? 7 };
      },
      carLook: id => {
        const own = save?.data.cars[id],
          i = C.carInfo(id);
        return { paint: own?.paint || i.paints[0][0], paint2: own?.paint2 || i.paints[0][1], number: own?.number ?? i.number };
      },
      play: (n, o) => {
        try {
          audio?.play?.(n, o);
        } catch {
          /* sound is never worth a crash */
        }
      },
    };
    C.nav = new Nav(root, (what, kind) => {
      if (what === 'gesture' && !unlocked) {
        unlocked = true;
        try {
          audio?.unlock?.();
        } catch {
          /* not yet */
        }
      }
    });
    ui.touch = new Touch(touchLayer, C);
    C.wipe = new Wipe(wipeLayer, C);
    ui.ready = Promise.race([Promise.all(FONTS.map(f => document.fonts.load(f).catch(() => {}))), nap(3000)]); // a font that is slow to come does not hold up the game
    addEventListener('resize', () => {
      for (const s of stack) s.resize?.();
      C.wipe.resize();
    });
    return ui;
  },

  /** Open a screen. Resolves with the player's choice. */
  async go(id, params = {}) {
    const make = SCREENS[id];
    if (!make) throw new Error('No screen called ' + id);
    await ui.ready;
    if (id === 'loading') return loading(C, params);
    return new Promise(resolve => {
      let over = false;
      const under = stack.at(-1);
      let s;
      const done = result => {
        if (over) return;
        over = true;
        const i = stack.indexOf(s);
        if (i >= 0) stack.splice(i, 1);
        if (under && stack.at(-1) === under) under.el.classList.remove('under'); // first: what is hidden cannot take the focus back
        C.nav.pop(s.scope);
        s.destroy?.();
        s.cues.forEach(f => f());
        s.el.classList.add('out');
        s.el.inert = true;
        setTimeout(() => s.el.remove(), calm() ? 140 : 260);
        resolve(result);
      };
      s = make(C, params, done);
      s.el.classList.add('screen', 's-' + id);
      s.id = id;
      s.done = done;
      if (s.cloth) s.el.dataset.cloth = useCloth(s.cloth);
      s.scope = { el: s.el, back: s.back, act: s.act, any: s.any, first: s.first };
      if (under) under.el.classList.add('under');
      stack.push(s);
      C.screens.append(s.el);
      C.nav.push(s.scope);
      s.cues = [...s.el.querySelectorAll('.scroll')].map(cue);
      s.mounted?.();
    });
  },
  /** Another screen, made elsewhere: photo mode brings its own. */
  add(id, make) {
    SCREENS[id] = make;
  },
  /** The race display for one player. */
  hud(player = 0, opts = {}) {
    return new Hud(C, player, opts);
  },
  /** Cloth sweeps over the screen. Resolves once nothing can be seen. */
  wipe(world = 'farasi') {
    return C.wipe.cover(world);
  },
  unwipe() {
    return C.wipe.uncover();
  },
  /** The game's name over a live picture, for a few seconds. */
  async titleCard({ title = 'Turbo Dash: Sunbird', sub = '', seconds = 3.4 } = {}) {
    await ui.ready;
    const own = /turbo dash/i.test(title),
      el = h('div.s-title.card', own ? h('div.t-logo', frag(logoSvg('full'))) : h('div.t-card', h('h1.big', title), sub ? h('p.read', sub) : null));
    C.huds.append(el);
    await nap(seconds * 1000);
    el.classList.add('out');
    await nap(320);
    el.remove();
  },
  close(result = { type: 'closed' }) {
    while (stack.length) stack.at(-1).done(result);
  },
  get open() {
    return stack.at(-1)?.id || null;
  },
  /** Where the picture behind the top screen can be seen: see room.js */
  get room() {
    return room(stack.at(-1));
  },
  /** Draw a world's cloth ahead of time so the next wipe starts at once. */
  prepare(world) {
    useCloth(world);
    C.wipe.prepare(world);
  },
  touch: null,
};
export default ui;
