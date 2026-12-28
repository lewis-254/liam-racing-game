// Quick race, time trial and two players. The worlds hang in a row like cloth on a line; pick one, set the rest, go.
import { h, time, word } from '../dom.js';
import { drawKanga, useCloth } from '../kanga.js';
import { beside } from '../room.js';
import { RAW } from '../prints/land.js';
import { carCard, picker, owned } from '../carcard.js';
import { lock, parcelIcon } from '../icons.js';
import { PARCELS, parcelsFound } from '../../story/parcels.js';
import { HANDS, pairing } from '../../game/systems/sofa.js';
const LIGHT = {
  morning: 'Morning',
  sunset: 'Sunset',
  golden: 'Golden hour',
  storm: 'Storm',
  rain: 'After rain',
  neon: 'Neon night',
  dawn: 'Dawn',
  mist: 'Mist',
  dusk: 'Dusk',
  night: 'Before dawn',
  sunrise: 'Sunrise',
  stars: 'Stars',
};
/** How hard: the setting, its name, and the same in plain English. */
export const LEVELS = [
  ['pole', 'Pole pole', 'gentle'],
  ['haraka', 'Haraka', 'quick'],
  ['moto', 'Moto sana', 'fierce'],
];
/** For a line of a form, where the name stands alone and has to explain itself. */
export const LEVEL_NAMES = LEVELS.map(([id, name, plain]) => [id, `${name}, ${plain}`]);
const TITLE = {
  quick: ['Quick race', 'Race'],
  trial: ['Time trial', 'Start the clock'],
  versus: ['Two players', 'Race'],
  stroll: ['Just drive', 'Set off'],
};
/** The small things people have left along a road for Bibi Nuru: what you have found, and where to look for the rest. */
const parcelList = (S, world) => {
  const found = parcelsFound(S, world);
  return PARCELS[world].map((p, i) =>
    h('li' + (found[i] ? '' : '.no'), parcelIcon(found[i]), found[i] ? h('span', p.what, h('small', `from ${p.from}`)) : h('span', p.hint)),
  );
};
/** What is in a player's hands, and what it does. */
const held = way => {
  const { steer, drift, boost, name } = HANDS[way],
    keys = (list, does) =>
      h(
        'span',
        { style: { whiteSpace: 'nowrap' } },
        list.map(k => h('kbd', { style: { marginRight: '.2rem', fontSize: '.86rem', padding: '.2rem .42rem .22rem', minWidth: '1.5rem' } }, k)),
        ` ${does}`,
      );
  return steer
    ? h(
        'span',
        { style: { display: 'flex', flexWrap: 'wrap', gap: '.42rem .7rem', alignItems: 'center', marginTop: '.5rem' } },
        keys(steer, 'steer'),
        keys(drift, 'drift'),
        keys(boost, 'boost'),
      )
    : h('span', name);
};
/** The gamepads that are plugged in and awake. A browser shows a pad only after a button on it has been pressed. */
export const padsNow = () => [...(navigator.getGamepads?.() || [])].filter(p => p?.connected && p.axes.length > 1);
const far = (a, b) => {
  const v = q => [1, 3, 5].map(i => parseInt(q.slice(i, i + 2), 16)),
    [x, y] = [v(a), v(b)];
  return Math.hypot(...x.map((c, i) => c - y[i]));
};
/** The second player's paint: one of the car's own, and the one least like the first player's car. */
const second = (C, id, one) => {
  const l = C.carLook(one),
    list = C.carInfo(id).paints,
    near = p => Math.min(far(p[0], l.paint), far(p[1], l.paint));
  return list.slice(1).reduce((a, b) => (near(b) > near(a) ? b : a), list[1] || list[0]);
};
const setup =
  kind =>
  (C, last = {}, done) => {
    const S = C.save,
      ids = Object.keys(C.worlds),
      open = id => S.hasWorld(id),
      free = ids.filter(open);
    const o = {
      world: open(last.world) ? last.world : S.current().world,
      variant: last.variant,
      laps: last.laps || 3,
      difficulty: last.difficulty || S.data.difficulty,
      field: last.field || (kind === 'versus' ? 6 : 8),
      car: last.car && S.hasCar(last.car) ? last.car : S.data.car,
      car2: last.car2 || 'swala',
    };
    const variants = w => [...new Set(C.events.filter(e => e.world === w).map(e => e.variant))].map(v => [v, LIGHT[v] || v]);
    const flags = ids.map(id =>
        h(
          'button.su-flag' + (open(id) ? '' : '.shut'),
          {
            tabIndex: -1,
            'aria-label': C.worlds[id].name + (open(id) ? '' : ', not reached yet'),
            onclick: () => (open(id) ? choose(id) : C.play('denied')),
          },
          h('canvas'),
          h('span' + (id === 'jiji' ? '.bus' : ''), C.worlds[id].name),
          open(id) ? null : lock(),
        ),
      ),
      line = h('div.su-line', { 'data-nav': '', role: 'listbox', 'aria-label': 'Worlds', tabIndex: -1 }, flags);
    const step = d => {
      choose(free[(free.indexOf(o.world) + d + free.length) % free.length]);
      return true;
    };
    line._nav = {
      left: () => step(-1),
      right: () => step(1),
      go: () => {
        C.nav.focus(go, true);
        return true;
      },
    };
    const light = picker(C, 'Light', variants(o.world), o.variant, v => {
        o.variant = v;
      }),
      about = h('p.quiet.su-about');
    const go = h(
      'button.b.su-go',
      {
        'data-nav': '',
        onclick: () => {
          S.data.car = o.car;
          S.commit();
          done({ type: 'go', config: { ...o, ...(two ? dress() : null), variant: o.variant || variants(o.world)[0]?.[0] } });
        },
      },
      TITLE[kind][1],
    );
    const one = carCard(C, {
        ids: owned(C),
        value: o.car,
        stats: false,
        label: 'Your car',
        onpick: id => {
          o.car = id;
          two?.step(0);
        },
      }),
      two =
        kind === 'versus'
          ? carCard(C, {
              ids: Object.keys(C.specs).filter(id => S.hasCar(id) || id === 'swala'),
              value: o.car2,
              stats: false,
              label: 'Second car',
              onpick: id => {
                o.car2 = id;
              },
              look: id => {
                const p = second(C, id, o.car);
                return { paint: p[0], paint2: p[1], number: 2 };
              },
            })
          : null;
    const dress = () => {
      const [paint2, trim2] = second(C, o.car2, o.car);
      return { paint2, trim2, number2: 2 };
    };
    // who holds what. It is looked at again and again: people plug in a gamepad when they read that they may
    const who = ['Player one', 'Player two'].map(name => h('p.su-who', { style: { paddingLeft: '.1rem' } }, name, h('small')));
    let hands = '',
      watch = 0;
    function pair() {
      const pads = padsNow(),
        touch = C.input() === 'touch',
        ways = pairing(pads.length, touch),
        key = ways.join() + pads.length;
      if (key !== hands) {
        hands = key;
        ways.forEach((w, i) => {
          who[i].lastChild.replaceChildren(held(w));
          who[i].style.display = touch && !pads.length ? 'none' : '';
        });
        about.textContent =
          touch && pads.length < 2
            ? pads.length
              ? 'One plays on the screen, one on the gamepad'
              : 'Half of the screen each. A gamepad works too'
            : pads.length
              ? pads.length === 1
                ? 'One gamepad found. Press a button on another for player one'
                : 'Two gamepads found. Press any button to see whose is whose'
              : 'Have a gamepad? Press a button on it and it joins in';
      }
      pads.slice(0, 2).forEach((p, i) => {
        const w = who[pads.length > 1 ? i : 1],
          on = p.buttons.some(b => b.pressed);
        if (on && !w._on)
          w.animate(
            [
              { transform: 'scale(1.08)', transformOrigin: '0 50%' },
              { transform: 'none', transformOrigin: '0 50%' },
            ],
            { duration: 380, easing: 'ease-out' },
          );
        w._on = on;
      });
    }
    // with nobody else on the road there is nothing to choose about them: the line goes, and the rest stays where it is
    const rivals =
        kind === 'quick' || two
          ? picker(C, 'Rivals', LEVEL_NAMES, o.difficulty, v => {
              o.difficulty = v;
            })
          : null,
      alone = () => {
        rivals.disabled = !!two && o.field === 2;
        rivals.style.visibility = rivals.disabled ? 'hidden' : '';
      };
    const bare = kind === 'trial' || kind === 'stroll',
      parcels = kind === 'stroll' ? h('ul.su-parcels') : null;
    const lines = [
      light,
      parcels,
      !bare
        ? picker(
            C,
            'Laps',
            [1, 2, 3, 5, 7].map(n => [n, String(n)]),
            o.laps,
            v => {
              o.laps = v;
            },
          )
        : null,
      kind === 'quick'
        ? picker(
            C,
            'Cars',
            [2, 4, 6, 8].map(n => [n, String(n)]),
            o.field,
            v => {
              o.field = v;
            },
          )
        : kind === 'versus'
          ? picker(
              C,
              'Cars',
              [2, 4, 6].map(n => [n, n === 2 ? 'Just us' : String(n)]),
              o.field,
              v => {
                o.field = v;
                alone();
              },
            )
          : null,
      rivals,
    ];
    const el = h(
      'div',
      h('div.su-top.in-t', line),
      h(
        'section.cloth.hem-t.su-cloth.in-b',
        h('div.su-head', h('h1.big', TITLE[kind][0]), about),
        h('div.su-cars' + (two ? '.two' : ''), two ? h('div', who[0], one.el) : one.el, two ? h('div', who[1], two.el) : null),
        h('div.su-lines', lines),
        h('div.row.su-row', go, h('button.b.sml', { 'data-nav': '', onclick: () => back() }, 'Back')),
      ),
    );
    function choose(id, quiet) {
      const was = o.world;
      o.world = id;
      const V = variants(id);
      if (!V.some(v => v[0] === o.variant)) o.variant = V[0]?.[0];
      light.set(V, o.variant);
      el.dataset.cloth = useCloth(id);
      flags.forEach((f, i) => {
        f.classList.toggle('on', ids[i] === id);
        f.setAttribute('aria-selected', ids[i] === id);
      });
      const t = S.data.trials[id]?.best;
      parcels?.replaceChildren(...parcelList(S, id));
      about.textContent =
        kind === 'stroll'
          ? 'No rivals and no clock. Three small parcels are hidden along every road'
          : kind === 'trial'
            ? t
              ? `Your best lap here is ${time(t)}. Its ghost is waiting for you`
              : 'No lap set here yet. Your best one stays on the road as a ghost to chase'
            : two
              ? about.textContent
              : `${C.worlds[id].name}, ${C.worlds[id].meaning.toLowerCase()}`;
      if (line.scrollWidth > line.clientWidth + 4) {
        const f = flags[ids.indexOf(id)];
        line.scrollTo({ left: f.offsetLeft - line.clientWidth / 2 + f.offsetWidth / 2, behavior: quiet || C.calm() ? 'auto' : 'smooth' });
      }
      if (!quiet && was !== id) C.bus.emit('ui:move', {});
    }
    const draw = () => {
      const D = Math.min(devicePixelRatio || 1, 2);
      let i = 0;
      const next = () => {
        if (i >= ids.length || !el.isConnected) return;
        const id = ids[i],
          c = flags[i].firstChild,
          w = c.clientWidth * D,
          b = c.clientHeight * D;
        i++;
        if (w) {
          c.width = w;
          c.height = b;
          drawKanga(c.getContext('2d'), w, b, id, { px: D, jina: false, border: w * 0.17, plain: open(id) ? null : RAW, fans: false });
        }
        setTimeout(next, 0);
      };
      next();
    };
    const back = () => done({ type: 'back' });
    // the row of flags needs an open sky behind it
    const room = () => ({ box: beside(el.querySelector('.su-cloth')), hide: true });
    return {
      el,
      cloth: o.world,
      room,
      back,
      first: go,
      mounted() {
        draw();
        choose(o.world, true);
        if (two) {
          alone();
          pair();
          watch = setInterval(pair, 120);
        }
      },
      destroy() {
        clearInterval(watch);
      },
      resize: draw,
      act: (a, down) => {
        if (a !== 'prev' && a !== 'next') return false;
        if (down) step(a === 'next' ? 1 : -1);
        return true;
      },
    };
  };
export const quick = setup('quick'),
  trial = setup('trial'),
  versus = setup('versus'),
  stroll = setup('stroll');
