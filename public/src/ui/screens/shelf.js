// Bibi's shelf: what people have left for her beside the roads, three from every world. Open one you have found and she tells you again
// who it is from. The ones still out there say where to look, and one press takes you to that road.
import { h, calm } from '../dom.js';
import { parcelIcon } from '../icons.js';
import { portrait, talk } from '../../story/portraits.js';
import { BIBI_PAINT, PARCELS, PARCEL_COUNT, PARCEL_LAST, parcelsFound, parcelsTotal } from '../../story/parcels.js';

/** Two of a world's colours that can be seen on dark cloth: the bundle and its knot. */
const bright = hex => {
  const n = parseInt(hex.slice(1), 16);
  return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 70;
};
const pair = ({ a, b, c }) => [a, b, c].filter(bright).slice(0, 2);

export default function shelf(C, _, done) {
  const S = C.save,
    worlds = Object.keys(PARCELS).filter(w => C.worlds[w]);
  const total = parcelsTotal(S),
    full = total === PARCEL_COUNT;
  let voice = null,
    chosen = null,
    first = null;

  const face = h('div.sh-face'),
    what = h('h2.sh-what'),
    from = h('p.quiet'),
    words = h('p.read');
  const drive = h('button.b.sml', { 'data-nav': '', hidden: true, onclick: () => go() }, 'Drive there');
  const note = h('div.sh-note', { 'aria-live': 'polite' }, face, h('div', what, from, words));

  const hush = () => {
    voice?.stop?.();
    voice = null;
    talk(face, false);
  };
  const bibi = mood => {
    if (face._mood !== mood) {
      face._mood = mood;
      face.innerHTML = portrait('nuru', mood, { live: !calm() });
    }
    face.classList.remove('bare');
  };
  function show(p) {
    if (p === chosen) return;
    chosen = p;
    hush();
    drive.hidden = p.got || !p.open;
    if (p.got) {
      bibi('warm');
      what.textContent = p.what;
      from.textContent = `from ${p.from}`;
      words.textContent = p.say;
      return;
    }
    face._mood = '';
    face.replaceChildren(parcelIcon(false));
    face.classList.add('bare');
    what.textContent = p.open ? 'Still out there' : 'Further up the mountain';
    from.textContent = p.open ? `Somewhere in ${C.worlds[p.world].name}` : '';
    words.textContent = p.open ? p.hint : `You have not been to ${C.worlds[p.world].name} yet`;
  }
  /** Found: hear it again. Not found: go and look. A thumb cannot point before it presses, so there it only shows the hint, and the button below drives. */
  function open(p) {
    show(p);
    if (!p.got) {
      if (!p.open) C.play('denied');
      else if (C.input() !== 'touch') go();
      return;
    }
    hush();
    try {
      voice = C.audio?.voice?.('nuru', p.say, { onChar: k => talk(face, /[aeiouy]/i.test(p.say[k])) }) || null;
    } catch {
      voice = null;
    }
  }
  const go = () => {
    if (chosen && !chosen.got && chosen.open) done({ type: 'drive', world: chosen.world });
  };

  const boards = worlds.flatMap(world => {
    const got = parcelsFound(S, world),
      open_ = S.hasWorld(world),
      { name, palette } = C.worlds[world],
      [cloth, knot] = pair(palette);
    return [
      h('p.sh-name' + (world === 'jiji' ? '.bus' : ''), name),
      ...PARCELS[world].map((p, i) => {
        const it = { ...p, world, got: got[i], open: open_ };
        const b = h(
          'button.sh-cell' + (it.got ? '' : '.no'),
          { 'data-nav': '', 'data-quiet': '', 'aria-label': `${name}: ${it.got ? it.what : 'not found yet'}`, onclick: () => open(it) },
          parcelIcon(it.got, cloth, knot),
        );
        b.addEventListener('focus', () => show(it));
        if (!first || (it.got && !first.got) || (!it.got && !first.got && world === S.current().world && first.world !== world))
          first = { b, got: it.got, world };
        return b;
      }),
    ];
  });

  const reward = full
    ? h('p.sh-full', h('i.swatch', { style: { '--p1': BIBI_PAINT[0], '--p2': BIBI_PAINT[1] } }), 'Bibi\u2019s colours: a new paint for every car')
    : h(
        'p.quiet',
        total
          ? `${total} of ${PARCEL_COUNT}. Find them all and Bibi mixes you a paint`
          : 'People leave parcels for Bibi beside every road. Three in every world',
      );
  const back = () => done({ type: 'back' });
  const el = h(
    'div',
    h(
      'section.cloth.hem-r.sh-cloth.in-l',
      h('header', h('h1.big', 'The shelf'), reward),
      h('div.sh-boards', boards),
      note,
      h('footer.row', h('button.b', { 'data-nav': '', onclick: back }, 'Done'), drive),
    ),
  );

  if (full) {
    what.textContent = 'All of them';
    words.textContent = PARCEL_LAST;
    bibi('warm');
  }
  return { el, cloth: 'farasi', back, first: () => first?.b, destroy: hush };
}
