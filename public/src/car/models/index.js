// Every car in the game: who they are, what colours they come in, and createCar().
// One file per car. Each exports build(k) and dims; see the top of toolkit.js for how to write one.
import { construct, CarModel } from './toolkit.js';
import * as farasi from './farasi.js';
import * as swala from './swala.js';
import * as kifaru from './kifaru.js';
import * as tembo from './tembo.js';
import * as duma from './duma.js';
import * as nganya from './nganya.js';
import * as heroe from './heroe.js';
import * as kivuli from './kivuli.js';
import * as yai from './yai.js';
import * as fallback from './fallback.js';

const BUILD = { farasi, swala, kifaru, tembo, duma, nganya, heroe, kivuli, yai };
export const CAR_IDS = Object.keys(BUILD);

// paints: [main, second] pairs. The first is how the car first appears.
export const CAR_INFO = {
  farasi: {
    name: 'Farasi',
    meaning: 'Horse',
    number: 7,
    blurb: 'A red rally berlinetta that does everything well and forgives almost anything.',
    paints: [
      ['#E0221B', '#17153B'],
      ['#F2EEE3', '#E0221B'],
      ['#1F4FA8', '#FFB21A'],
      ['#FFB21A', '#17153B'],
      ['#12B5AE', '#FF6A4D'],
      ['#17153B', '#FFB21A'],
    ],
  },
  swala: {
    name: 'Swala',
    meaning: 'Gazelle',
    number: 21,
    blurb: 'An open buggy on long legs, quick to turn and happy in the air.',
    paints: [
      ['#FFB21A', '#E0221B'],
      ['#12B5AE', '#FFFDF6'],
      ['#F2EEE3', '#C2451E'],
      ['#6E8B3D', '#FFB21A'],
      ['#C2451E', '#FFFDF6'],
      ['#26242E', '#20E3A2'],
    ],
  },
  kifaru: {
    name: 'Kifaru',
    meaning: 'Rhino',
    number: 63,
    blurb: 'A wide, heavy coupe that wins every shove.',
    paints: [
      ['#8C93A0', '#17153B'],
      ['#26272C', '#FFB21A'],
      ['#3F5A4A', '#F2EEE3'],
      ['#E0221B', '#F2EEE3'],
      ['#1F4FA8', '#FFFDF6'],
      ['#B8A27E', '#C2451E'],
    ],
  },
  tembo: {
    name: 'Tembo',
    meaning: 'Elephant',
    number: 4,
    blurb: 'A tall desert truck that barely notices mud, sand or water.',
    paints: [
      ['#D9A95B', '#0B4F6C'],
      ['#4F5B3A', '#FFB21A'],
      ['#F2EEE3', '#12B5AE'],
      ['#C2451E', '#FFFDF6'],
      ['#2F6DB5', '#FFB21A'],
      ['#6B6F78', '#FF6A4D'],
    ],
  },
  duma: {
    name: 'Duma',
    meaning: 'Cheetah',
    number: 99,
    blurb: 'The fastest car on the mountain, and the least forgiving.',
    paints: [
      ['#FFB52E', '#17153B'],
      ['#F2EEE3', '#17130F'],
      ['#FF6A4D', '#17130F'],
      ['#12B5AE', '#17153B'],
      ['#7A5BE0', '#FFB21A'],
      ['#17130F', '#FFB21A'],
    ],
  },
  nganya: {
    name: 'Nganya',
    meaning: 'The matatu',
    number: 58,
    blurb: 'A painted minibus with an enormous boost and the manners of a bus.',
    paints: [
      ['#7A5BE0', '#20E3A2'],
      ['#E0221B', '#FFB21A'],
      ['#17153B', '#FF7E98'],
      ['#12B5AE', '#FFB21A'],
      ['#F2EEE3', '#E0221B'],
      ['#1E7A4C', '#FFB21A'],
    ],
  },
  heroe: {
    name: 'Heroe',
    meaning: 'Flamingo',
    number: 12,
    blurb: 'A long pink streamliner that will hold a slide for ever.',
    paints: [
      ['#FF7E98', '#FFFDF6'],
      ['#F2EEE3', '#FF7E98'],
      ['#FF6A4D', '#17153B'],
      ['#CFEAF5', '#17153B'],
      ['#17153B', '#FF7E98'],
      ['#8FD6C4', '#FF6A4D'],
    ],
  },
  kivuli: {
    name: 'Kivuli',
    meaning: 'Shadow',
    number: 0,
    blurb: 'No windows, no driver, one line of light. It learns how you drive.',
    paints: [
      ['#15131C', '#2B2836'],
      ['#17153B', '#20E3A2'],
      ['#2A0E12', '#FF5A1F'],
      ['#F2EEE3', '#17153B'],
      ['#12305E', '#FFB21A'],
      ['#3A3D45', '#E0221B'],
    ],
  },
  yai: {
    name: 'Yai',
    meaning: 'Egg',
    number: 100,
    blurb: 'It wobbles. People laugh, and then it overtakes them.',
    paints: [
      ['#FFC83D', '#E0221B'],
      ['#F2EEE3', '#FFB21A'],
      ['#FF7E98', '#FFFDF6'],
      ['#12B5AE', '#FFB21A'],
      ['#CFEAF5', '#17153B'],
      ['#17153B', '#FFC83D'],
    ],
  },
};

/** createCar('farasi', { paint, paint2, number, detail: 'high' | 'low', plate, egg, pod }) -> CarModel. Anything left out or null takes the car's own default. */
export function createCar(id, { paint, paint2, number, plate, detail, ...rest } = {}) {
  const who = BUILD[id] ? id : 'farasi',
    info = CAR_INFO[who],
    level = detail === 'low' ? 'low' : 'high';
  let b;
  try {
    b = construct(who, BUILD[who].build, level, BUILD[who].dims);
  } catch (e) {
    console.warn(`car ${who}: using the stand-in,`, e);
    b = construct(who + '-standin', fallback.build, level);
  }
  if (level === 'high' && !b.light) b.light = b.id === who ? construct(who, BUILD[who].build, 'low', BUILD[who].dims) : null; // what it looks like from far away
  const no = number ?? info.number;
  return new CarModel(who, b, {
    paint: paint || info.paints[0][0],
    paint2: paint2 || info.paints[0][1],
    number: no,
    plate: plate || 'KLP ' + String(no).padStart(3, '0'),
    detail: level,
    ...rest,
  });
}
