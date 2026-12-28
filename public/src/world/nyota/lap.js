// The lap as a journey: which of the six worlds each stretch of the road remembers, and in what colours.
// Positions are control points along the road. The last stretch belongs to Nyota itself.

export const GOLD = '#FFC83D',
  ROSE = '#FF7EA8',
  INDIGO = '#3a2aa0',
  CREAM = '#FFF1D6';

/** base: the cloth of the road. main and second: the two threads woven into it. */
export const STRETCHES = [
  { id: 'pwani', from: 0, base: '#0e4a86', main: '#3fe6d2', second: '#ffc83d' },
  { id: 'nyika', from: 2.6, base: '#6a1c50', main: '#ffb52e', second: '#ff7a5a' },
  { id: 'jiji', from: 11.2, base: '#3b1c92', main: '#b79bff', second: '#ff6fbe' },
  { id: 'ziwa', from: 14.6, base: '#7c2c74', main: '#ffa3bd', second: '#ffe9d2' },
  { id: 'moto', from: 18.6, base: '#7a163c', main: '#ff7a2a', second: '#ffd23a' },
  { id: 'kilele', from: 26.7, base: '#234a9c', main: '#c4ecff', second: '#ff9c7a' },
  { id: 'nyota', from: 31.3, base: '#33209a', main: '#ffc83d', second: '#ff7ea8' },
];

/** The stretch at a distance `s` metres along the road. */
export function stretchAt(track, s) {
  let found = STRETCHES[0];
  for (const stretch of STRETCHES) if (s >= track.sAt(stretch.from)) found = stretch;
  return found;
}

/** Parts of the road without a gap in them: rails and strands stop at the leaps. */
export const PIECES = [
  [0, 14.33],
  [14.61, 29.11],
  [29.41, 35.99],
];
