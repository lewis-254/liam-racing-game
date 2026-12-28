// Results: the place on a rally plate, times, feathers stamped one by one, coins counted into the purse, what it opened, and the next thing to do.
// Pressing go while the counting is still running finishes the counting; pressing it again goes on.
import { h, frag, time, gap, num, ord, plural, calm, nap } from '../dom.js';
import { featherIcon, coin } from '../icons.js';
import { SAYINGS } from '../../world/info.js';
import { carSvg } from '../prints/cars.js';
import { svg } from '../prints/pen.js';
import { clothOf, emblemOf, inks } from '../kanga.js';
import { beside, place as at } from '../room.js';
import { nick } from '../../core/online.js';
const LOST = {
  storm: 'The dust caught you',
  climb: 'The egg went cold',
  elimination: 'Out of the race',
  dash: 'Three strikes',
  race: 'Not yet',
  duel: 'Not yet',
  trial: 'No lap set',
};
/** The settings, from gentle to fierce. After three losses in a row the results offer the one before yours: nobody remembers what they chose on the very first screen. */
const LEVELS = ['pole', 'haraka', 'moto'],
  TRIES = 3;
/** "Watch the film": opens over the results, which are still here afterwards. A ticket with a picture on it: your car, on the cloth of the place you raced in. */
const PLAY =
  '<svg viewBox="0 0 40 40" class="r-play" aria-hidden="true"><circle cx="20" cy="20" r="18.5" fill="#17153B"/><path fill="#FFB21A" d="M14.5 10.5L31 20L14.5 29.5Z"/></svg>';
function filmButton(film, hurry, world, car, two) {
  let on = false;
  const button = h(
    'button.r-film',
    { 'data-nav': '' },
    h('span.r-screen', { html: svg(emblemOf(world), inks(world), { box: [-102, -102, 204, 204], cls: 'r-crest' }) + car + PLAY }),
    h('span.r-ticket', h('b', 'Watch the film'), h('small', two ? 'Starring the two of you' : 'Starring you')),
  );
  button.onclick = async () => {
    if (on) return;
    on = true;
    hurry(); // no feathers are stamped while a film is running
    await film();
    on = false;
    if (button.isConnected) button.focus({ preventScroll: true }); // back where the player left off
  };
  // while the cloth comes down the results are still underneath: no key may press anything there. Back is passed on to the film
  button.hold = (name, down) => {
    if (on && down && name === 'back') film.back();
    return on;
  };
  return button;
}
/** "Send this lap": the link carries the whole lap, so there is nothing to wait for and nothing to sign up to. */
const SENT = {
  shared: 'Sent',
  copied: 'Link copied. Paste it to a friend',
  cancelled: 'Send this lap to a friend',
  failed: 'This browser would not copy it',
};
function sendButton(send) {
  const button = h('button.b', { 'data-nav': '' }, SENT.cancelled);
  button.onclick = async () => {
    const how = await send().catch(() => 'failed');
    button.textContent = SENT[how] || SENT.failed;
  };
  return button;
}
export default function results(
  C,
  { event, results: rows = [], you, feathers = [], fresh, coins = 0, best, unlock, won, kind, record, cfg, lap, send, board, film } = {},
  done,
) {
  const out = { ...you },
    k = event?.kind || kind || 'race',
    two = k === 'versus' ? rows.filter(r => r.you) : null;
  if (two?.length) out.place = two[0].place; // two at the wheel: the plate is for whoever of them was ahead
  const X = out.extra || {},
    W = event?.world || cfg?.world || 'farasi',
    w = C.worlds[W];
  const place = out.place,
    plated = rows.length > 1 && place && (out.time || won || k === 'elimination'),
    open = Array.isArray(unlock) ? unlock : unlock ? [unlock] : [],
    had = event ? C.save.event(event.id).feathers : [];
  const ran = r => r.time > 0,
    winner = rows.find(ran)?.time;
  won ??= place === 1;
  const beat = lap && best ? lap.rec.time - best : 0;
  const said =
    lap && best
      ? beat > 0
        ? `You beat ${lap.name}`
        : `${lap.name} is still ahead`
      : k === 'trial'
        ? best
          ? record
            ? 'Your best yet'
            : 'Time set'
          : LOST.trial
        : k === 'dash'
          ? record
            ? 'Your longest run'
            : 'End of the road'
          : k === 'versus' && rows[0]
            ? `${rows[0].name} won`
            : !won
              ? LOST[k] || LOST.race
              : place === 1 && rows.length > 1
                ? 'You won'
                : k === 'storm'
                  ? 'Clear of the dust'
                  : k === 'climb'
                    ? 'Still warm'
                    : 'Well driven';
  const say = !won && k !== 'trial' && k !== 'dash' && k !== 'versus' ? SAYINGS.retry : null;
  const rec = event ? C.save.event(event.id) : null,
    firstGo = !!rec && !won && !rec.done && (rec.losses || 0) <= 1; // a first try that was lost has nothing to be the best of: the tag would only sound hollow
  const topped = !!(best && event && out.time) && best >= out.time - 0.005 && !firstGo,
    score = out.extra?.score,
    purse = h('b.tab', num(Math.max(0, C.save.data.coins - coins))),
    got = h('b.tab', '0'),
    lost = i => !won && !had[i] && !!out.reached?.[i], // done on the road, but the race was not won
    stamps = event
      ? event.feathers.map((f, i) => {
          const g = !!feathers[i],
            old = had[i] && !(fresh ? fresh[i] : g);
          return h(
            'li',
            { class: g || old ? 'has' : lost(i) ? 'no lost' : 'no' },
            h('span.r-stamp', featherIcon(false), g || old || lost(i) ? featherIcon(true, 'gold') : null),
            h('span', f.text),
          );
        })
      : [];
  const plate = plated
    ? h(
        'div.r-place.h-place.plate' + (place === 1 ? '.first' : ''),
        h('b', String(place)),
        h('sup', ord(place).replace(/\d+/, '')),
        h('small', `of ${rows.length}`),
      )
    : null;
  const facts = [
    score != null ? ['Points', num(score), record && X.before ? 'New best' : null] : null,
    k === 'dash' && X.level ? ['Level', num(X.level)] : null,
    ...(two && X.wins ? (cfg?.players || two).slice(0, 2).map((p, i) => [p.name, num(X.wins[i])]) : []),
    out.time && k !== 'trial' && !two ? ['Time', time(out.time), topped ? 'New best' : null] : null,
    (!two && out.best) || (k === 'trial' && best) ? ['Best lap', time(out.best || best), lap && beat ? gap(-beat) : null] : null,
    lap ? [`${lap.name}\u2019s lap`, time(lap.rec.time)] : null,
    best && event && out.time && !topped && !firstGo ? ['Your best', time(best)] : null,
    out.extra?.gap && k === 'storm' ? ['Clear by', Math.round(out.extra.gap) + ' m'] : null,
  ].filter(Boolean);
  const top = event?.need?.place,
    keep =
      k === 'elimination'
        ? 'Be the last car running to keep your feathers'
        : !top || out.extra?.failed
          ? 'Reach the flag to keep your feathers'
          : top === 1
            ? 'Win to keep your feathers'
            : `Finish in the top ${top} to keep your feathers`;
  // what happened, in a sentence, where the figures alone would leave you wondering
  const far =
      X.before && score != null
        ? score > X.before
          ? `${num(score - X.before)} more than ever before`
          : score < X.before
            ? `${num(X.before - score)} short of your best`
            : 'Exactly your best'
        : '',
    note =
      event && !won && event.feathers.some((_, i) => lost(i))
        ? [keep]
        : k === 'dash'
          ? [X.into ? `You ran into ${X.into}` : '', far].filter(Boolean)
          : two?.length > 1 && rows.length > 2 && !rows[0].you
            ? [`${two[0].name} came home before ${two[1].name}`]
            : [];
  const level = LEVELS.indexOf(C.save.data.difficulty),
    gentle = event && !won && (rec.losses || 0) >= TRIES && level > 0 ? LEVELS[level - 1] : null;
  const main =
      won || !event ? (event ? ['next', C.nextEvent(event.id) ? 'Next stop' : 'Back to the map'] : ['retry', 'Go again']) : ['retry', 'Try again'],
    rest = (won && event ? [['retry', 'Drive it again']] : [])
      .concat(gentle ? [['retry', 'Try it gently', { gentle }]] : [])
      .concat(event ? (won ? [] : [['map', 'Back to the map']]) : [['map', 'Change the race']]);
  const btn = ([type, label, more], first) =>
    h(
      'button.b' + (first ? '.r-main' : ''),
      {
        'data-nav': '',
        onclick: () => {
          if (first && busy) return hurry();
          done({ type, ...more });
        },
      },
      label,
    );
  const go = btn(main, true);
  const post = send ? sendButton(send) : null,
    star = two?.[0]?.car || out.car,
    look = star?.carId ? star : { carId: C.save.data.car, ...C.carLook(C.save.data.car) },
    watch = film
      ? filmButton(
          film,
          () => hurry(),
          clothOf(W),
          carSvg(look.carId, look.paint || C.carLook(look.carId).paint, look.paint2 || C.carLook(look.carId).paint2, {
            number: look.number ?? 7,
            edge: '#FFFDF6',
          }),
          !!two,
        )
      : null;
  const gifts = open.map(id => {
    const c = C.carInfo(id),
      l = C.carLook(id);
    return h(
      'div.r-gift',
      { html: carSvg(id, l.paint, l.paint2, { number: l.number, edge: '#FFFDF6' }) },
      h('p', h('b.lil', c.name), ' is in the garage'),
    );
  });
  const sheet =
    rows.length > 1 && rows.some(r => ran(r) || r.out)
      ? h(
          'ol.r-sheet.plate.in-r',
          rows
            .slice(0, 8)
            .map(r =>
              h(
                'li' + (r.you ? '.you' : ''),
                h('b.tab', String(r.place)),
                h('span', r.name, h('small', C.carInfo(r.carId).name)),
                h('b.run', r.out ? 'Out' : !ran(r) && !(r.est > 0) ? '' : r.time === winner ? time(r.time, 1) : gap((r.time || r.est) - winner, 1)),
              ),
            ),
        )
      : null;
  // a tall screen has no room for the sheet beside the cloth; without feathers to show it goes on the cloth instead
  const inside = sheet && !stamps.length ? h('ol.r-sheet.r-inside.plate', { html: sheet.innerHTML }) : null;
  // the figures go across the cloth, and next to the picture where there are no feathers to stand there
  const told = [
    facts.length
      ? h(
          'dl.r-facts',
          facts.map(([a, b, tag]) => h('div', h('dt', a, tag ? h('i', tag) : null), h('dd.run', b))),
        )
      : null,
    note.length
      ? h(
          'p.r-note',
          note.map(t => h('span', t)),
        )
      : null,
  ];
  const el = h(
    'div',
    h(
      'section.cloth.hem-r.r-cloth.in-l',
      h(
        'div.r-in.scroll',
        h(
          'header.r-head',
          plate,
          h(
            'div',
            h(
              'p.quiet',
              event ? event.name : { trial: 'Time trial', versus: 'Two players', dash: 'Endless dash' }[k] || 'Quick race',
              w ? `, ${w.name}` : '',
            ),
            h('h1.big' + (W === 'jiji' ? '.bus' : ''), said),
          ),
        ),
        stamps.length ? told : null,
        say ? h('p.r-say', h('b.lil', say.sw), h('span.quiet', say.en)) : null,
        h('div.r-two', stamps.length ? h('ul.r-feathers', stamps) : h('div.r-told', told), watch, gifts.length > 1 ? h('div.r-gifts', gifts) : gifts),
        inside,
      ),
      h(
        'footer.r-foot',
        h('p.r-coins', coin(), h('span', '+', got), h('span.quiet', 'Purse ', purse)),
        h(
          'div.row',
          go,
          post,
          rest.map(r => btn(r)),
        ),
      ),
    ),
    sheet,
  );
  // everybody's best results, for the modes that keep a shared board. It may come late, or never
  const crowd = list => {
    if (!list?.length || !el.isConnected) return;
    const me = nick().toLowerCase(),
      rows = () => [
        h('h2.lil', k === 'dash' ? 'Longest runs' : 'Fastest laps'),
        h(
          'ol',
          list.map((r, i) =>
            h(
              'li' + (String(r.nickname).toLowerCase() === me ? '.you' : ''),
              h('b.tab', String(i + 1)),
              h('span', String(r.nickname), h('small', C.carInfo(r.car).name)),
              h('b.run', k === 'dash' ? num(Math.round(r.value)) : time(+r.value)),
            ),
          ),
        ),
      ];
    el.append(h('section.r-sheet.r-board.plate.in-r', rows()));
    el.querySelector('.r-in').append(h('section.r-sheet.r-inside.r-board.plate', rows()));
  };
  board?.then(crowd, () => {});
  let busy = true,
    fast = calm();
  const hurry = () => {
      fast = true;
      el.classList.add('fast');
    },
    wait = ms =>
      fast
        ? null
        : Promise.race([
            nap(ms),
            new Promise(r => {
              const t = setInterval(() => {
                if (fast || !el.isConnected) {
                  clearInterval(t);
                  r();
                }
              }, 40);
              setTimeout(() => clearInterval(t), ms + 60);
            }),
          ]);
  async function count() {
    await wait(620);
    if (plate) {
      plate.classList.add('in');
      C.play(place === 1 ? 'lap' : 'tally');
      await wait(420);
    }
    el.classList.add('s1');
    await wait(facts.length ? 260 : 0);
    for (const s of stamps) {
      if (!s.classList.contains('has')) {
        s.classList.add('in');
        await wait(110);
        continue;
      }
      s.classList.add('in');
      C.play('feather', { gain: fast ? 0 : 1 });
      await wait(400);
    }
    if (coins > 0) {
      const from = C.save.data.coins - coins,
        t0 = performance.now(),
        ms = Math.min(1100, 380 + coins * 1.4);
      let tk = 0;
      while (!fast && el.isConnected) {
        const q = Math.min(1, (performance.now() - t0) / ms),
          v = Math.round(coins * (1 - (1 - q) ** 2));
        got.textContent = num(v);
        purse.textContent = num(from + v);
        if (performance.now() - tk > 90) {
          tk = performance.now();
          C.play('tick', { gain: 0.5 });
        }
        if (q >= 1) break;
        await new Promise(r => setTimeout(r, 32));
      }
      got.textContent = num(coins);
      purse.textContent = num(C.save.data.coins);
    }
    if (gifts.length) {
      await wait(200);
      el.classList.add('s2');
      el.querySelector('.r-in').scrollTop = 9999;
      C.play('unlock');
      await wait(300);
    }
    busy = false;
    el.classList.add('fin');
  }
  /** What is left of the window for the winner: beside the cloth, and under the standings where there is enough room below them. */
  const room = (w, hi) => {
    const box = beside(el.querySelector('.r-cloth'), w, hi),
      list = [...el.querySelectorAll('.r-sheet')].find(e => !e.matches('.r-inside') && e.offsetHeight),
      low = list ? at(list).b / hi : 0;
    if (box && low && low < 0.72) box[1] = Math.max(box[1], low);
    return { box };
  };
  return {
    el,
    room,
    cloth: W,
    first: go,
    act: (name, down) => !!watch?.hold(name, down),
    mounted() {
      count();
    },
    back: () => (busy ? hurry() : done({ type: event ? 'map' : 'map' })),
    destroy() {
      fast = true;
    },
  };
}
