// The sound of the road: what you hear where, in every world. It follows the player by itself; nobody has to call it.
// Positions are control points along the road, the same numbers as in docs/WORLDS.md, so what you hear is what stands there.

const L = -0.55,
  R = 0.55; // the left and the right of the road

/**
 * stretches: [from, to, beds, spots, ring]
 *    beds    { name: level } or { name: [level, side] }: how loud each layer of the place is here (1 = as written in PLACES in ambience.js; layers under `more` are silent elsewhere)
 *    spots   { name: k }: that sound comes k times as often here, 0 = never
 *    ring    how much the walls answer, on top of the place's own echo
 * marks: { at, play, side, gain, lead }: one sound as the player comes by, `lead` seconds early
 * runs: { from, to, step, play }: a phrase that climbs and comes down again as you drive over it
 * answers: { from, to, play, gain }: what says something back when a horn sounds on this stretch, one breath later
 * crowds: where people stand, besides the start line
 */
export const ROAD = {
  pwani: {
    stretches: [
      [25, 3.2, { waves: [1.3, L], palms: 1.2 }], // the beach road
      [3.2, 7.6, { waves: 3.2, palms: 0.1 }, { gull: 2.5 }], // the causeway: sea on both sides
      [7.6, 9.6, { waves: 0.3, palms: 0.1, walla: 0.8 }, { gull: 0.3, pennant: 4 }, 0.3], // through the fort
      [9.6, 14.8, { waves: 0.1, palms: 0.15, walla: 1.2 }, { seller: 6, bike: 6, gull: 0.2 }, 0.15], // the old town, houses close on both sides
      [15, 18.4, { waves: 0.6, palms: 1.6 }, { gull: 0.5 }], // up the hill, over the bay
      [18.4, 19.9, { waves: 2.6, palms: 0.2 }, { gull: 2 }], // the harbour
      [19.9, 25, { waves: [0.6, L], palms: 1.7, walla: 0.5 }, { seller: 3 }], // home under the palms
    ],
    marks: [
      { at: 7.65, play: 'under' },
      { at: 9.5, play: 'under' },
      { at: 18.72, play: 'cheer', gain: 0.55 },
    ],
    crowds: [18.7, 19.4],
  },
  nyika: {
    stretches: [
      [27, 3.2, { grass: 1, insects: 1.3 }], // the plain
      [3.5, 6.6, { grass: 0.8, insects: 0.8 }, { hornbill: 3, dove: 2 }, 0.1], // between the kopjes
      [7, 8.5, { grass: 1.8, insects: 0.5 }], // the crests, all wind
      [8.5, 11.1, { grass: 1.3, insects: 0.3, herd: 1 }, { dove: 0 }], // zebra and ostrich running with you
      [11.1, 14.4, { grass: 1.8, insects: 0.5 }],
      [14.4, 17, { grass: 1.2, insects: 1 }, { pennant: 5 }], // the airstrip and its windsock
      [17.1, 21.45, { grass: 0.5, insects: 0.1, rails: [1, L] }, { dove: 0, starling: 0, lion: 0 }], // the train beside you
      [21.45, 23, { grass: 0.7, insects: 1.4 }, { starling: 3 }], // the river
      [23.4, 27, { grass: 1.1, insects: 1.3 }], // the red road home
    ],
    marks: [
      { at: 17.7, play: 'trainhorn', side: L },
      { at: 21.3, play: 'under', gain: 1.6, lead: 0.2 },
      { at: 21.9, play: 'elephant', side: R, gain: 0.8 },
    ],
  },
  jiji: {
    stretches: [
      [21, 7, { city: 1.3, gutter: 0.2 }, { tout: 0 }], // the expressway, over the roofs
      [7, 9.2, { city: 1, gutter: 0.8 }, { tout: 0.5 }, 0.08], // down between the piers
      [9.2, 11.4, { city: 0.7, gutter: 1.3, walla: 1 }, { tout: 4, hoot: 2.5 }, 0.16], // market street
      [11.4, 12.8, { city: 0.5, gutter: 1, walla: 1.9 }, { tout: 8, hoot: 4, passing: 6 }, 0.16], // the matatu stage
      [12.8, 17.2, { city: 0.7, gutter: 1.3, walla: 1 }, { tout: 3, hoot: 2.5 }, 0.16],
      [17.2, 20.6, { city: 0.1, gutter: 1.6, walla: 0 }, { tout: 0, hoot: 1.5, drip: 4 }], // the tunnel rings by itself
    ],
    marks: [
      { at: 17.55, play: 'under', gain: 0.8 },
      { at: 20.65, play: 'under', gain: 1.1 },
    ],
    crowds: [12],
  },
  ziwa: {
    stretches: [
      [20.5, 2.5, { lapping: 1.2, flock: 0.7 }], // the shore
      [2.5, 6, { lapping: 1.2, flock: 3.2 }, { passover: 4, fumarole: 0 }], // the shallows, and ten thousand birds
      [6.2, 9.6, { lapping: 0.1, flock: 0.3, insects: 1.6 }, { eagle: 2, plop: 0, fumarole: 0 }, 0.06], // under the fever trees
      [10, 12, { lapping: 1.3, flock: 0.5 }, { plop: 2 }], // the spit
      [12.4, 16.6, { lapping: 0.2, flock: 0.1, steam: 1 }, { fumarole: 4, passover: 0 }, 0.08], // the ground breathing
      [17.2, 20.4, { lapping: 1, flock: 0.15 }, { eagle: 2.5, fumarole: 0, passover: 0.4 }], // the long wade: almost nothing
    ],
    marks: [{ at: 2.75, play: 'flamingos', gain: 0.9 }],
  },
  moto: {
    stretches: [
      [24.8, 1.8, { magma: [0.6, R], cinders: 0.3, turbine: [1, L] }, { vent: 2, pipe: 2 }], // the power station
      [1.8, 5.6, { magma: 0.8, cinders: 0.6 }, { rocks: 2 }, 0.08], // going down
      [5.6, 10, { magma: 1.5, cinders: 0.3 }, { rocks: 3, vent: 0, pipe: 0 }, 0.42], // the narrows
      [10.4, 12.1, { magma: 3.2, cinders: 2.6 }, { vent: 0 }, 0.1], // the leap over the lava
      [12.4, 16.2, { magma: 1, cinders: 1.2, walla: 0.8 }, {}, 0.06], // the floor of the gorge, and Radi's camp
      [16.3, 18.7, { magma: 0.6, cinders: 0.3, steam: 1.4 }, { vent: 5, pipe: 6 }, 0.14], // between the pipes
      [18.8, 24.8, { magma: 0.9, cinders: 0.8 }, { rocks: 2 }, 0.05], // back up the wall
    ],
    marks: [
      { at: 5.7, play: 'under', gain: 0.9 },
      { at: 16.5, play: 'under' },
      { at: 18.4, play: 'under' },
      { at: 11.1, play: 'cheer', gain: 0.3 },
    ],
    crowds: [13.6],
  },
  kilele: {
    stretches: [
      [24.4, 0.8, { thinwind: 1.2, walla: 0.4 }, { pennant: 6 }], // the top, everyone in big coats
      [0.8, 2.9, { thinwind: 2.8 }, { snowslip: 0, pennant: 0 }], // the ridge: only wind
      [2.9, 6.2, { thinwind: 1 }, { snowslip: 2, pennant: 0 }],
      [6.2, 7, { thinwind: 0.7, campfire: 1 }, { pennant: 0 }], // the first fire
      [7, 11.3, { thinwind: 1 }, { snowslip: 2, pennant: 0 }],
      [11.3, 14, { thinwind: 0.2 }, { icecreak: 6, snowslip: 0, pennant: 0 }], // inside the ice
      [14, 14.7, { thinwind: 0.5, campfire: 1 }, { lakeice: 5, pennant: 0 }], // the fire by the tarn
      [14.7, 16.9, { thinwind: 0.8 }, { lakeice: 9, snowslip: 0, pennant: 0 }], // black ice, singing
      [17, 20.2, { thinwind: 0.7 }, { snowslip: 2, pennant: 0 }], // the garden, sheltered
      [20.2, 21, { thinwind: 0.4, campfire: 1 }, { pennant: 0 }],
      [21, 23.9, { thinwind: 1 }, { pennant: 0 }],
      [23.9, 24.4, { thinwind: 1, campfire: 1 }, { pennant: 2 }],
    ],
    marks: [
      { at: 11.35, play: 'under' },
      { at: 14, play: 'under' },
    ],
  },
  nyota: {
    stretches: [
      [18.6, 26.6, { aether: 1.5 }, { starbell: 0.3 }],
      [27, 31.2, { aether: 1.2 }, { wingfar: 7 }],
    ],
    runs: [
      { from: 2.9, to: 10.8, step: 0.5, play: 'glow' },
      { from: 18.8, to: 26.4, step: 0.5, play: 'glow' },
    ], // the loop and the roll are instruments
    marks: [
      { at: 14.3, play: 'shooting', gain: 1.4 },
      { at: 15.4, play: 'walker', side: -0.45, lead: 0.15 },
      { at: 16.8, play: 'walker', side: 0.45, lead: 0.15 },
      ...[
        [31.1, -5],
        [31.6, 0],
        [32.15, 2],
        [32.75, 7],
        [34.7, 4],
        [35.1, 0],
      ].map(([at, semi], i) => ({ at, play: 'lantern', side: i & 1 ? 0.25 : -0.25, rate: Math.pow(2, semi / 12) })),
    ], // the lantern arches spell the Sunbird's five notes, and the last one is home
    answers: [{ from: 31, to: 36.45, play: 'greatlamp', gain: 0.9 }], // the great lantern swells when somebody sounds a horn (world/nyota/wayhome.js, EARSHOT)
  },
};
const SCALE = [-12, -10, -8, -5, -3, 0, 2, 4, 7, 9, 12],
  SEAM = 36; // semitones for the runs; metres between the seams of a bridge

/** host: { play(name, options), scene(stretch or null), pan(sim) } */
export class Along {
  constructor(host) {
    this.h = host;
    this.more = new WeakMap();
    this.track = this.place = this.part = null;
    this.crowds = [0];
    this.seams = 0;
  }
  /** Extra marks for one road, from whoever built it: add(track, [{ at: 9.9, play: 'under' }]). */
  add(track, marks) {
    this.more.set(track, [...(this.more.get(track) || []), ...marks]);
    if (this.track === track) this.track = null;
  }
  /** Work out where everything lies on this particular road. */
  lay(track, place) {
    const road = ROAD[place] || {},
      at = u => track.wrap(track.sAt(u)),
      marks = [...(road.marks || []), ...(this.more.get(track) || [])];
    for (const r of road.runs || []) {
      const n = Math.round((r.to - r.from) / r.step);
      for (let i = 0; i <= n; i++)
        marks.push({
          at: r.from + i * r.step,
          play: r.play,
          side: i & 1 ? 0.5 : -0.5,
          rate: Math.pow(2, SCALE[Math.round(Math.sin((Math.PI * i) / n) * (SCALE.length - 1))] / 12),
        });
    }
    this.marks = marks.map(m => ({
      name: m.play,
      s: at(m.at),
      lead: m.lead ?? (m.play === 'under' ? 0.2 : 0),
      done: false,
      o: { pan: m.side || 0, gain: m.gain ?? 1, rate: m.rate || 1 },
    }));
    this.parts = (road.stretches || []).map(([from, to, beds = {}, spots = {}, ring = 0]) => ({
      name: from + '-' + to,
      a: at(from),
      len: track.wrap(at(to) - at(from)) || track.length,
      beds,
      spots,
      ring,
    }));
    this.answers = (road.answers || []).map(q => ({ ...q, a: at(q.from), len: track.wrap(at(q.to) - at(q.from)) }));
    this.crowds = [0, ...(road.crowds || []).map(at)];
    this.track = track;
    this.place = place;
    this.s = -1e9;
    this.leave();
  }
  leave() {
    if (this.part) {
      this.part = null;
      this.h.scene(null);
    }
  }
  /** Somebody sounded a horn at s: whatever stands here answers. */
  horn(s) {
    for (const q of this.track ? this.answers : []) if (this.track.wrap(s - q.a) < q.len) this.h.play(q.play, { gain: q.gain ?? 1, delay: 0.12 });
  }
  /** Metres to the nearest crowd. */
  people(s) {
    let d = 1e9;
    for (const c of this.crowds) d = Math.min(d, Math.abs(this.track.gap(c, s)));
    return d;
  }
  /** Every frame, for the first player. */
  update(sim, place) {
    const { track } = sim;
    if (!track?.sAt) return;
    if (track !== this.track || place !== this.place) this.lay(track, place);
    const s = sim.s,
      v = sim.speed || 0,
      step = this.s < -1 ? 1e9 : Math.abs(track.gap(this.s, s));
    for (const m of this.marks) {
      const past = track.gap(m.s, s) + v * m.lead;
      if (past < 0 || past > 30) m.done = false;
      else if (!m.done) {
        m.done = true;
        if (v > 8 && step < 60) this.h.play(m.name, m.o);
      }
    } // not when standing on it, nor when put down on it
    if (v > 14 && step < 60 && sim.grounded !== false && Math.floor(s / SEAM) !== Math.floor(this.s / SEAM) && track.tagged('bridge', sim.f?.i ?? 0))
      this.h.play('joint', {
        gain: (0.35 + 0.5 * Math.min(1, v / 70)) * Math.max(0.4, 1 - 0.09 * this.seams++),
        rate: 0.94 + 0.12 * Math.random(),
        pan: this.h.pan(sim),
      });
    if (!track.tagged('bridge', sim.f?.i ?? 0)) this.seams = 0; // the first seams tell you that this is a bridge, the fortieth would only drum
    this.s = s;
    if (this.part && track.wrap(s - this.part.a) < this.part.len) return;
    let p = null;
    for (const q of this.parts)
      if (track.wrap(s - q.a) < q.len) {
        p = q;
        break;
      }
    if (p !== this.part) {
      this.part = p;
      this.h.scene(p);
    }
  }
}
