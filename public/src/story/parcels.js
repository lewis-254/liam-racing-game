// The parcels: small bundles that people have left beside the road for Bibi Nuru, three in every world. You find them in "Just drive".
//
// Forty-one years ago she did not stop for a car in the snow. She has stopped for everybody since, and these are from them. `say` is one plain sentence for the shelf.
//
// where:  { at, d }              on the ground: control point of the road, metres to the right of its middle
//         { ramp, past, d, h }   in the air: which ramp, metres beyond its lip, height above the road
//         { vent, past, h }      in the air above a geyser: which vent, metres beyond it
export const PARCELS = {
  pwani: [
    {
      at: 2.4,
      d: 11,
      what: 'A jar of lime pickle',
      from: 'a bus driver with a flat tyre',
      hint: 'On the sand, before the causeway',
      say: 'Bibi Nuru fixed his flat tyre. He sends a jar every year.',
    },
    {
      at: 17,
      d: -11,
      what: 'A carved dhow, as long as a finger',
      from: 'a fisherman\u2019s daughter',
      hint: 'On the hill, across the road from the view',
      say: 'Bibi Nuru drove the fisherman to hospital. His daughter carved this.',
    },
    {
      ramp: 0,
      past: 34,
      d: 5,
      h: 5.2,
      what: 'A pair of leather sandals',
      from: 'a boy who walked to school',
      hint: 'Over the harbour, a little to the right',
      say: 'Bibi Nuru drove him to school for three years. He makes shoes now.',
    },
  ],
  nyika: [
    {
      at: 6.2,
      d: 13,
      what: 'A tin of good tea',
      from: 'the driver of the evening train',
      hint: 'On the right, after the big rocks',
      say: 'The train stopped here one night. She brought a torch, and they all had tea.',
    },
    {
      ramp: 0,
      past: 36,
      d: -4,
      h: 4.4,
      what: 'A blue bead on a string',
      from: 'Baraka\u2019s mother',
      hint: 'In the air, over the last red crest',
      say: 'Bibi Nuru helped mend their water cart. Baraka was small then.',
    },
    {
      at: 22.2,
      d: -12.5,
      what: 'A ranger\u2019s whistle',
      from: 'a ranger with wet boots',
      hint: 'In the shallow river, on the left',
      say: 'Bibi Nuru pulled him out of this river. Twice.',
    },
  ],
  jiji: [
    {
      at: 4.4,
      d: 9.4,
      what: 'A cassette with no label',
      from: 'Achieng\u2019s mother',
      hint: 'On the outside of the long curve, high above the street',
      say: 'Her van broke down in the rain, and Bibi Nuru stopped. The baby asleep in the back was Achieng.',
    },
    {
      at: 12,
      d: -9.4,
      what: 'A bus ticket, one way',
      from: 'a girl with one suitcase',
      hint: 'Where the matatus wait',
      say: 'She was on the wrong bus on her first day of university. She is a doctor now.',
    },
    {
      ramp: 0,
      past: 32,
      d: 4.5,
      h: 4.3,
      what: 'A very small spanner',
      from: 'a boy of nine',
      hint: 'Over the ramp on the expressway',
      say: 'Bibi Nuru stopped to help him, and he fixed her car instead.',
    },
  ],
  ziwa: [
    {
      at: 4.6,
      d: -17,
      what: 'A notebook full of numbers',
      from: 'Naserian, aged eight',
      hint: 'Far out on the left, among the birds',
      say: 'Naserian was lost, and counting birds. Bibi Nuru took her home.',
    },
    {
      at: 9,
      d: 14,
      what: 'A smooth white stone',
      from: 'somebody who did not say',
      hint: 'Under the fever trees',
      say: 'No name on this one.',
    },
    {
      vent: 2,
      past: 34,
      h: 4.2,
      what: 'A fish hook in a cork',
      from: 'a man whose canoe left without him',
      hint: 'You cannot reach it from the road. Ask the ground',
      say: 'Bibi Nuru drove him round the lake to meet the canoe on the other side.',
    },
  ],
  moto: [
    {
      at: 4.2,
      d: -10.6,
      what: 'Half an eyebrow pencil',
      from: 'Radi',
      hint: 'On the way down, on the left',
      say: 'Bibi Nuru has stopped to help Radi nine times.',
    },
    {
      ramp: 0,
      past: 40,
      d: -6,
      h: 5.6,
      what: 'A brass steam whistle',
      from: 'the whole night shift',
      hint: 'Over the lava, left of the middle',
      say: 'Bibi Nuru pulled their van up the hill with a rope.',
    },
    {
      at: 21.5,
      d: -10.6,
      what: 'A slice of wedding cake',
      from: 'two sisters on one motorbike',
      hint: 'On the switchbacks, on the outside of a bend',
      say: 'They had no petrol and half an hour to get to the wedding. They made it.',
    },
  ],
  kilele: [
    {
      at: 15.4,
      d: -14,
      what: 'An old photograph',
      from: 'a newspaper',
      hint: 'Far out on the black ice',
      say: 'Bibi Nuru with the summit cup, on the day she drove past Sable.',
    },
    {
      at: 20.4,
      d: -9.4,
      what: 'A pair of thick socks',
      from: 'the keeper of the fires',
      hint: 'By a fire, in the garden of giants',
      say: 'Bibi Nuru stopped for him in the snow, thirty years ago.',
    },
    {
      at: 1.9,
      d: 9.2,
      what: 'A burnt-out headlamp bulb',
      from: 'Bibi Nuru',
      hint: 'At the top, where the road has no wall',
      say: 'From Sable\u2019s car. She went back the next morning, and he was gone.',
    },
  ],
  nyota: [
    {
      at: 5.9,
      d: -6,
      what: 'A bolt, polished',
      from: 'Kivuli',
      hint: 'At the very top of the loop',
      say: 'It fell out in the snow. Kivuli would like you to have it.',
    },
    {
      ramp: 0,
      past: 42,
      d: 5,
      h: 5.9,
      what: 'A flask of tea, still hot',
      from: 'Sable',
      hint: 'In the tail of the comet',
      say: 'Sable is learning to say thank you.',
    },
    {
      at: 34.6,
      d: -8,
      what: 'An empty cloth',
      from: 'Bibi Nuru',
      hint: 'On the last bend, just before you are back',
      say: 'Nothing inside. This one is for you to fill and leave for somebody else.',
    },
  ],
};

export const PARCEL_COUNT = Object.values(PARCELS).reduce((n, list) => n + list.length, 0);
export const PARCEL_COINS = 100;
/** For finding all of them: the colours of the first car she ever fixed. One more paint for every car in the garage. */
export const BIBI_PAINT = ['#0E8C84', '#F6E0A8'];

export const parcelId = (world, i) => `${world}:${i}`;
/** Which of a world's three have been found: [true, false, false] */
export const parcelsFound = (save, world) => PARCELS[world].map((_, i) => !!save.data.parcels?.[parcelId(world, i)]);
export const parcelsTotal = save => Object.keys(PARCELS).reduce((n, w) => n + parcelsFound(save, w).filter(Boolean).length, 0);

/** Where a parcel is, in the road's own measure: { s, d, h } */
export function parcelSpot(track, p) {
  if (p.ramp !== undefined) {
    const r = track.ramps[p.ramp];
    return { s: track.wrap(r.s + r.len + p.past), d: p.d, h: p.h };
  }
  if (p.vent !== undefined) {
    const v = track.vents[p.vent];
    return { s: track.wrap(v.s + p.past), d: v.d, h: p.h };
  }
  return { s: track.sAt(p.at), d: p.d, h: 0 };
}
