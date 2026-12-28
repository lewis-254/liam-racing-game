// The parcels: small bundles that people have left beside the road for Bibi Nuru, three in every world. You find them in "Just drive".
//
// Forty-one years ago she did not stop for a car in the snow. She has stopped for everybody since, and these are from them.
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
      say: 'Lime pickle. A bus driver had a flat tyre here once, and forty passengers. He sends a jar every year. It is still too salty.',
    },
    {
      at: 17,
      d: -11,
      what: 'A carved dhow, as long as a finger',
      from: 'a fisherman\u2019s daughter',
      hint: 'On the hill, across the road from the view',
      say: 'I drove her father to the hospital, with his whole catch on the back seat. She carves me one every year. The car smelled of fish until the rains.',
    },
    {
      ramp: 0,
      past: 34,
      d: 5,
      h: 5.2,
      what: 'A pair of leather sandals',
      from: 'a boy who walked to school',
      hint: 'Over the harbour, a little to the right',
      say: 'He walked eleven kilometres to school. I gave him a lift. Then I gave him a lift for three years. He makes shoes now. Of course he does.',
    },
  ],
  nyika: [
    {
      at: 6.2,
      d: 13,
      what: 'A tin of good tea',
      from: 'the driver of the evening train',
      hint: 'On the right, after the big rocks',
      say: 'The train stopped out here one night and nobody knew why. I had a torch. It was a giraffe, and it was in no hurry. So we all had tea.',
    },
    {
      ramp: 0,
      past: 36,
      d: -4,
      h: 4.4,
      what: 'A blue bead on a string',
      from: 'Baraka\u2019s mother',
      hint: 'In the air, over the last red crest',
      say: 'Her water cart lost a wheel out here. Baraka was in it, this high, holding the barrels still with both arms. He has not changed at all.',
    },
    {
      at: 22.2,
      d: -12.5,
      what: 'A ranger\u2019s whistle',
      from: 'a ranger with wet boots',
      hint: 'In the shallow river, on the left',
      say: 'I pulled him out of this river twice. The same river. The same morning. He told me he was counting the fish. I said nothing.',
    },
  ],
  jiji: [
    {
      at: 4.4,
      d: 9.4,
      what: 'A cassette with no label',
      from: 'Achieng\u2019s mother',
      hint: 'On the outside of the long curve, high above the street',
      say: 'Her van had stopped in the rain. In the back were forty speakers and one baby. The baby slept through all of it. You have met the baby.',
    },
    {
      at: 12,
      d: -9.4,
      what: 'A bus ticket, one way',
      from: 'a girl with one suitcase',
      hint: 'Where the matatus wait',
      say: 'Wrong bus, wrong side of the city, first day of university. I drove her across. She is a doctor now, and she still gets lost.',
    },
    {
      ramp: 0,
      past: 32,
      d: 4.5,
      h: 4.3,
      what: 'A very small spanner',
      from: 'a boy of nine',
      hint: 'Over the ramp on the expressway',
      say: 'I stopped to help him, and then my car would not start. He fixed it. He also charged me. I thought, that boy will go far.',
    },
  ],
  ziwa: [
    {
      at: 4.6,
      d: -17,
      what: 'A notebook full of numbers',
      from: 'Naserian, aged eight',
      hint: 'Far out on the left, among the birds',
      say: 'She was eight, and lost, and not worried at all. She was counting birds. She counted me as well. I am on page four.',
    },
    {
      at: 9,
      d: 14,
      what: 'A smooth white stone',
      from: 'somebody who did not say',
      hint: 'Under the fever trees',
      say: 'There is no name on this one. Often there is not. You stop, you help, you drive on. You do not always get to know the end of the story.',
    },
    {
      vent: 2,
      past: 34,
      h: 4.2,
      what: 'A fish hook in a cork',
      from: 'a man whose canoe left without him',
      hint: 'You cannot reach it from the road. Ask the ground',
      say: 'His canoe had gone off across the lake without him. We watched it for a while. Then I drove him round to the other side to meet it.',
    },
  ],
  moto: [
    {
      at: 4.2,
      d: -10.6,
      what: 'Half an eyebrow pencil',
      from: 'Radi',
      hint: 'On the way down, on the left',
      say: 'Radi. I stopped because he was on fire. Only a little. I have stopped for Radi nine times now. He should have his own parking space.',
    },
    {
      ramp: 0,
      past: 40,
      d: -6,
      h: 5.6,
      what: 'A brass steam whistle',
      from: 'the whole night shift',
      hint: 'Over the lava, left of the middle',
      say: 'Twenty people in hard hats, pushing one van up this hill in the rain. I happened to have a rope. I always happen to have a rope.',
    },
    {
      at: 21.5,
      d: -10.6,
      what: 'A slice of wedding cake',
      from: 'two sisters on one motorbike',
      hint: 'On the switchbacks, on the outside of a bend',
      say: 'No petrol, two sisters, and a wedding in half an hour. I drove quite fast. One of them held the cake. Do not eat that. It was a long time ago.',
    },
  ],
  kilele: [
    {
      at: 15.4,
      d: -14,
      what: 'An old photograph',
      from: 'a newspaper',
      hint: 'Far out on the black ice',
      say: 'That is me, with the cup. Look at my face. I have just won the summit, and I look like somebody who has left the stove on.',
    },
    {
      at: 20.4,
      d: -9.4,
      what: 'A pair of thick socks',
      from: 'the keeper of the fires',
      hint: 'By a fire, in the garden of giants',
      say: 'So that is who lights them. I stopped for him thirty years ago, in the snow. He wanted to pay me back. I said no. Pay somebody else.',
    },
    {
      at: 1.9,
      d: 9.2,
      what: 'A burnt-out headlamp bulb',
      from: 'Bibi Nuru',
      hint: 'At the top, where the road has no wall',
      say: 'I left this one here myself. I did go back, you know. The next morning. He was gone. There was only this. So I stopped for the next car. And the next.',
    },
  ],
  nyota: [
    {
      at: 5.9,
      d: -6,
      what: 'A bolt, polished',
      from: 'Kivuli',
      hint: 'At the very top of the loop',
      say: 'This one is from Kivuli. It is a bolt. It is very shiny. I think it is an important one, so we had better give it back.',
    },
    {
      ramp: 0,
      past: 42,
      d: 5,
      h: 5.9,
      what: 'A flask of tea, still hot',
      from: 'Sable',
      hint: 'In the tail of the comet',
      say: 'From Sable. The note says, I owe you eleven hours. I owe him the same eleven. So we are going to sit down together and drink this.',
    },
    {
      at: 34.6,
      d: -8,
      what: 'An empty cloth',
      from: 'Bibi Nuru',
      hint: 'On the last bend, just before you are back',
      say: 'There is nothing in it. Look. This one is for you. Put something in it, and leave it where somebody will need it.',
    },
  ],
};

/** Said the first time you come near one, and when you have found them all. */
export const PARCEL_FIRST = 'Look there, by the road. Somebody has left a parcel. People do that, for me. Pick it up and I will tell you why.';
export const PARCEL_LAST = 'And that is all of them. Forty-one years of other people\u2019s bad days. I would not give back one.';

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
