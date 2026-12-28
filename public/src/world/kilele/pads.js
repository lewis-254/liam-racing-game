// Level places beside the road, so that whatever is built there stands on flat ground. Each: control point, side,
// metres past the wall, radius.
import { CAMPS } from './camp.js';
import { TOP_PADS } from './top.js';

export const PADS = [...TOP_PADS, ...CAMPS.map(c => ({ at: c.at, side: c.side, past: c.past + 1.5, r: 15 }))];
