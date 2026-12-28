// The garage. The car on the turntable is the car you drive: browse to it and it is yours to paint, number and tune. The real car turns in the 3D scene behind.
import { h, num, frag } from '../dom.js';
import { coin, lock, parcelIcon } from '../icons.js';
import { bars, picture } from '../carcard.js';
/** Where a car is at its best, measured on every road. Three have no favourite, and say what they like instead. */
const HOME = {
  farasi: 'No favourite road. Happy on all of them',
  swala: 'At home in the snow of Kilele',
  kifaru: 'Happiest in a crowd',
  tembo: 'At home in the red dust of Nyika',
  duma: 'At home by the sea, and up among the stars',
  nganya: 'Happiest with a full egg',
  heroe: 'At home in the city, on wet roads',
  kivuli: 'At home in the dark gorge of Moto',
  yai: 'At home in the shallows of Ziwa',
};
export default function garage(C, _, done) {
  const S = C.save,
    ids = Object.keys(C.specs);
  let id = S.data.car,
    note = 0;
  const own = q => S.hasCar(q),
    purse = h('b.tab', num(S.data.coins)),
    body = h('div.g-body.scroll'),
    foot = h('p.g-note', { 'aria-live': 'polite' });
  const thumbs = ids.map(q =>
    h('button.g-thumb.stitch' + (own(q) ? '' : '.shut'), {
      tabIndex: -1,
      'aria-label': C.carInfo(q).name + (own(q) ? '' : ', locked'),
      onclick: () => choose(q),
    }),
  );
  const face = i => {
    const q = ids[i];
    thumbs[i].innerHTML = picture(C, q);
    if (!own(q)) thumbs[i].append(lock());
  };
  ids.forEach((_, i) => face(i));
  const row = h('div.g-row', { 'data-nav': '', role: 'listbox', 'aria-label': 'Cars', tabIndex: -1 }, thumbs);
  const step = d => {
    choose(ids[(ids.indexOf(id) + d + ids.length) % ids.length]);
    return true;
  };
  row._nav = {
    left: () => step(-1),
    right: () => step(1),
    go: () => {
      const n = body.querySelector('[data-nav]');
      if (n) C.nav.focus(n, true);
      return true;
    },
  };
  const emit = () => {
      const l = C.carLook(id);
      C.bus.emit('garage:show', { car: id, paint: l.paint, paint2: l.paint2, number: l.number });
    },
    save = () => {
      if (own(id)) S.data.car = id;
      S.commit();
    };
  const say = (t, bad) => {
    foot.textContent = t;
    foot.classList.toggle('bad', !!bad);
    clearTimeout(note);
    note = setTimeout(() => {
      foot.textContent = '';
    }, 2600);
  };
  function choose(q) {
    if (q === id) return;
    id = q;
    C.bus.emit('ui:move', {});
    if (own(q)) save();
    emit();
    fill();
  }
  function paint(p) {
    const c = S.car(id);
    [c.paint, c.paint2] = p;
    C.bus.emit('ui:select', {});
    save();
    emit();
    face(ids.indexOf(id));
    body.querySelectorAll('.swatch').forEach(b => b.setAttribute('aria-pressed', b._p === p));
  }
  function number(d) {
    const c = S.car(id),
      n = ((c.number ?? C.carInfo(id).number) + d + 100) % 100;
    c.number = n;
    C.bus.emit('ui:move', {});
    save();
    emit();
    face(ids.indexOf(id));
    return n;
  }
  function buy(k, el) {
    const c = S.car(id),
      U = C.upgrades[k],
      l = c.up[k] || 0,
      cost = U.cost[l];
    if (cost == null) return say(`${U.name} is as good as it gets`);
    if (S.data.coins < cost) {
      C.play('denied');
      return say(`You need ${num(cost - S.data.coins)} more shilingi`, true);
    }
    S.data.coins -= cost;
    c.up[k] = l + 1;
    C.play('unlock');
    purse.textContent = num(S.data.coins);
    save();
    emit();
    part(k, el);
    body.querySelector('.bars').replaceWith(bars(C, id));
    say(`${U.name} fitted`);
  }
  function part(k, el) {
    const U = C.upgrades[k],
      l = S.car(id).up[k] || 0,
      cost = U.cost[l];
    el.replaceChildren(
      h('span', h('b', U.name), h('small', U.blurb)),
      h(
        'span.g-steps',
        U.cost.map((_, i) => h('i' + (i < l ? '.on' : ''))),
      ),
      h('span.g-cost', cost == null ? 'Best' : [coin(), num(cost)]),
    );
    el.classList.toggle('dear', cost != null && cost > S.data.coins);
    return el;
  }
  function fill() {
    const i = C.carInfo(id),
      mine = own(id),
      look = C.carLook(id);
    thumbs.forEach((t, k) => {
      t.classList.toggle('on', ids[k] === id);
      t.setAttribute('aria-selected', ids[k] === id);
    });
    const on = thumbs[ids.indexOf(id)],
      sc = row;
    if (sc.scrollWidth > sc.clientWidth)
      sc.scrollTo({ left: on.offsetLeft - sc.clientWidth / 2 + on.offsetWidth / 2, behavior: C.calm() ? 'auto' : 'smooth' });
    let nEl;
    const numb = mine
      ? h(
          'button.line',
          { 'data-nav': '', 'data-quiet': '' },
          h('span', 'Number'),
          h(
            'span.pick',
            h('i', {
              onclick: e => {
                e.stopPropagation();
                nEl.textContent = number(-1);
              },
            }),
            (nEl = h('b.g-num', String(look.number))),
            h('i'),
          ),
        )
      : null;
    if (numb) {
      numb._nav = {
        left: () => {
          nEl.textContent = number(-1);
          return true;
        },
        right: () => {
          nEl.textContent = number(1);
          return true;
        },
      };
      numb.addEventListener('click', () => {
        nEl.textContent = number(1);
      });
    }
    const same = p => p[0].toLowerCase() === (look.paint || '').toLowerCase();
    const old = [...body.querySelectorAll('[data-nav]')],
      end = old.length - old.indexOf(document.activeElement);
    body.replaceChildren(
      h('header', h('h1.big', i.name), h('p.quiet', i.meaning)),
      i.blurb ? h('p.read.g-blurb', i.blurb) : '',
      HOME[id] ? h('p.g-home', HOME[id]) : '',
      bars(C, id),
      ...(mine
        ? [
            h(
              'div.swatches.g-paint',
              i.paints.map((p, n) => {
                const b = h('button.swatch', {
                  'data-nav': '',
                  'data-quiet': '',
                  'aria-label': `Paint ${n + 1} of ${i.paints.length}`,
                  'aria-pressed': String(same(p)),
                  style: { '--p1': p[0], '--p2': p[1] },
                  onclick: () => paint(p),
                });
                b._p = p;
                return b;
              }),
            ),
            numb,
            h(
              'div.g-parts',
              Object.keys(C.upgrades).map(k => {
                const el = h('button.line.g-part', { 'data-nav': '', 'data-quiet': '', onclick: () => buy(k, el) });
                return part(k, el);
              }),
            ),
          ]
        : [h('p.locked', lock(), C.specs[id].unlock?.text || 'Not yet')]),
    );
    // whoever was on a paint, the number or a part is on the same thing of the new car: counted from the end, because the paints differ in number
    if (end <= old.length) {
      const now = [...body.querySelectorAll('[data-nav]')];
      C.nav.focus(now.at(end > Object.keys(C.upgrades).length + 1 ? 0 : -end) || row);
    }
  }
  const el = h(
    'div',
    h(
      'section.cloth.hem-r.g-cloth.in-l',
      body,
      foot,
      h(
        'footer.g-foot',
        h('button.b.g-done', { 'data-nav': '', onclick: () => back() }, 'Done'),
        h(
          'button.b.sml.g-shelf',
          {
            'data-nav': '',
            onclick: async () => {
              const a = await C.ui.go('shelf');
              if (a.type === 'drive') {
                save();
                done(a);
              }
            },
          },
          parcelIcon(true),
          'Shelf',
        ),
        h('p.g-purse', coin(), purse),
      ),
    ),
    h('div.g-line.in-b', row),
  );
  const back = () => {
    save();
    done({ type: 'back' });
  };
  el.querySelector('.g-cloth').addEventListener('pointerdown', e => e.stopPropagation());
  el.querySelector('.g-line').addEventListener('pointerdown', e => e.stopPropagation());
  el.style.pointerEvents = 'none';
  fill();
  return {
    el,
    cloth: 'farasi',
    back,
    first: row,
    mounted: emit,
    act: (a, down) => {
      if (a !== 'prev' && a !== 'next') return false;
      if (down) step(a === 'next' ? 1 : -1);
      return true;
    },
    destroy: () => clearTimeout(note),
  };
}
