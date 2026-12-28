// The first question: who is driving. The name you type becomes the saying printed on the cloth. Works with a keyboard, a phone, or a pad's stick.
import { h } from '../dom.js';
import { clothBitmap } from '../kanga.js';
import { LEVELS } from './setup.js';
const NOTE = { pole: 'The car helps you steer', haraka: 'A fair fight', moto: 'They do not wait for you' },
  ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ ';
const MAX = 12;
export default function name(C, { name: was = '' } = {}, done) {
  let level = C.save.data.difficulty || 'haraka';
  const art = h('canvas.pg-art'),
    input = h('input.nm-input', {
      'data-nav': '',
      type: 'text',
      maxLength: MAX,
      value: was,
      placeholder: 'Liam',
      autocomplete: 'off',
      autocapitalize: 'words',
      spellcheck: false,
      enterkeyhint: 'done',
      'aria-label': 'Your name',
    });
  input.setAttribute('autocorrect', 'off');
  const about = h('p.nm-about');
  const fit = () => {
    const n = Math.max(4, input.value.length || 4);
    input.style.fontSize = Math.min(1, 7.4 / n) + 'em';
  };
  input.addEventListener('input', () => {
    const v = input.value.replace(/[^\p{L}\p{N} .'\u2019-]/gu, '').slice(0, MAX);
    if (v !== input.value) input.value = v;
    fit();
    C.play('type');
  });
  // one press goes. Not on a phone, where the same key only puts the keyboard away: what it covers has not been seen yet. Nor with a pad, which cannot leave the letters any other way
  const onward = () => {
    if (C.input() === 'pad' || matchMedia('(pointer:coarse)').matches) {
      input.blur();
      C.nav.focus(go, true);
    } else go.click();
    return true;
  };
  input._nav = { go: onward };
  const levels = LEVELS.map(([v, label, plain]) =>
    h(
      'button.b.nm-level',
      {
        'data-nav': '',
        'aria-pressed': String(v === level),
        onclick: () => pick(v),
        onfocus: () => {
          about.textContent = NOTE[v];
        },
      },
      label,
      h('small', plain),
    ),
  );
  const pick = v => {
    level = v;
    levels.forEach((b, i) => b.setAttribute('aria-pressed', LEVELS[i][0] === v));
    if (C.input() !== 'mouse' && C.input() !== 'touch') C.nav.focus(go);
  };
  about.textContent = NOTE[level];
  const go = h('button.b.nm-go', { 'data-nav': '', onclick: () => done({ name: input.value.trim(), difficulty: level }) }, 'Set off');
  const el = h(
    'div',
    art,
    h(
      'div.nm-mid',
      h('div.nm-ask', h('h1', 'Who is driving?')),
      h(
        'form.nm-box',
        {
          onsubmit: e => {
            e.preventDefault();
            onward();
          },
        },
        input,
      ),
      h('div.nm-foot', h('div.row.nm-levels', { role: 'group', 'aria-label': 'How hard' }, levels), about, go),
    ),
  );
  // with a pad: up and down change the last letter, right adds one, left takes one away
  const spin = d => {
    const v = input.value,
      c = v.slice(-1).toUpperCase(),
      k = (ABC.indexOf(c) + d + ABC.length) % ABC.length,
      up = v.length < 2 || v.slice(-2, -1) === ' ';
    input.value = v.length ? v.slice(0, -1) + (up ? ABC[k] : ABC[k].toLowerCase()) : 'A';
    fit();
    C.play('type');
  };
  const pad = a => {
    if (a === 'up') spin(1);
    else if (a === 'down') spin(-1);
    else if (a === 'right') {
      if (input.value.length < MAX) {
        input.value += input.value ? 'a' : 'A';
        fit();
        C.play('type');
      }
    } else if (a === 'left') {
      input.value = input.value.slice(0, -1);
      fit();
      C.play('type');
    } else return false;
    return true;
  };
  input.addEventListener('focus', () => {
    if (C.input() === 'pad') about.textContent = 'Up and down change the letter, right adds another';
  });
  const draw = () => {
    const D = Math.min(devicePixelRatio || 1, 1.5),
      a = innerWidth * D,
      b = innerHeight * D,
      bmp = clothBitmap('farasi', a, b, { px: D, jina: false, emblem: false });
    art.width = a;
    art.height = b;
    art.getContext('2d').drawImage(bmp, 0, 0);
  };
  return {
    el,
    cloth: 'farasi',
    first: C.input() === 'touch' ? go : input,
    mounted() {
      draw();
      fit();
      if (C.input() !== 'touch') input.select();
    },
    resize: draw,
    act: (a, down, src) => down && src === 'pad' && document.activeElement === input && pad(a),
  };
}
