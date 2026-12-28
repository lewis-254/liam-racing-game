// The cars as the film shows them. There is one actor per car for the whole film, whichever reel it is reading its part from at the moment,
// so that everything that holds on to a car (its model, its smoke, its engine) never notices a cut. An actor has every field a real car has,
// and stands exactly between two ticks of the race: that is what makes slow motion smooth.
import * as THREE from 'three';
import { CarSim } from '../../car/physics.js';
import { Track } from '../../track/track.js';
import { lerp, wrapAngle } from '../../core/math.js';

/** What changes smoothly from tick to tick. */
const FLOWS = [
  'd',
  'y',
  'vy',
  'v',
  'heave',
  'pitch',
  'roll',
  'steer',
  'steerAng',
  'throttle',
  'brake',
  'rpm',
  'boostAmt',
  'kick',
  'warmth',
  'draft',
  'driftCharge',
  'lat',
  'long',
  'airPitch',
  'yawRate',
  'airTime',
  'landing',
];
const TURNS = ['psi', 'phi', 'stunt', 'wheelSpin'];
/** What is simply so. */
const FACTS = [
  'grounded',
  'drifting',
  'driftDir',
  'driftTier',
  'charge',
  'boosting',
  'sunT',
  'sunbird',
  'kickLeft',
  'kickLen',
  'kickTier',
  'spinT',
  'spinDir',
  'falling',
  'safe',
  'ghosted',
  'gear',
  'surface',
  'offroad',
  'frozen',
  'finished',
  'finishTime',
  'place',
  'out',
  'hidden',
  'lap',
  'wet',
  'inDraft',
  'slowT',
  'bumpPhase',
  'auto',
  'lapStart',
  'power',
  'wink',
];
const VECTORS = ['pos', 'vel', 'fwd', 'up'];

/** A car at one tick. */
class Frame {
  constructor() {
    for (const k of VECTORS) this[k] = new THREE.Vector3();
    this.quat = new THREE.Quaternion();
    this.wheelY = [0, 0, 0, 0];
    this.scrape = { side: 0, force: 0 };
    this.trick = { on: false, t: 0, kind: 'roll', dir: 1 };
    this.way = 0;
  }
  read(sim) {
    for (const k of FLOWS) this[k] = sim[k] || 0;
    for (const k of TURNS) this[k] = sim[k] || 0;
    for (const k of FACTS) this[k] = sim[k];
    if (sim.isPlayer) this.ghosted = 0; // the shimmer of a car that nobody can hit is for the one who drives it
    for (const k of VECTORS) this[k].copy(sim[k]);
    this.quat.copy(sim.quat);
    for (let i = 0; i < 4; i++) this.wheelY[i] = sim.wheelY[i];
    this.scrape.side = sim.scrape.side;
    this.scrape.force = sim.scrape.force;
    this.trick.on = !!sim.trick;
    if (sim.trick) {
      this.trick.t = sim.trick.t;
      this.trick.kind = sim.trick.kind;
      this.trick.dir = sim.trick.dir;
    }
    this.way = sim.progress;
  }
}

/** An actor for this car. */
export function actor(sim) {
  const a = Object.create(CarSim.prototype);
  Object.assign(a, {
    track: sim.track,
    spec: sim.spec,
    carId: sim.carId,
    index: sim.index,
    driver: sim.driver,
    name: sim.name,
    isPlayer: sim.isPlayer,
    paint: sim.paint,
    paint2: sim.paint2,
    number: sim.number,
    persona: sim.persona,
    half: sim.spec.half,
    info: { tall: sim.spec.tall || 1.3, index: sim.index },
    f: Track.frame(),
    g: { h: 0, hs: 0, ramp: null },
    quat: new THREE.Quaternion(),
    wheelY: [0, 0, 0, 0],
    scrape: { side: 0, force: 0 },
    trick: null,
    stats: { ...sim.stats },
    lapTimes: [],
    input: {},
  });
  for (const k of VECTORS) a[k] = new THREE.Vector3();
  a.was = new Frame();
  a.is = new Frame();
  a.tumble = { t: 0, kind: 'roll', dir: 1 };
  a.is.read(sim);
  a.was.read(sim);
  pose(a, 1);
  return a;
}
/** The race has moved on by one tick. */
export function tick(a, sim) {
  [a.was, a.is] = [a.is, a.was];
  a.is.read(sim);
}
/** Forget the last tick: the car is somewhere else now. */
export function jump(a, sim) {
  a.is.read(sim);
  a.was.read(sim);
}

/** Stand between the last two ticks: 0 is the one before, 1 the latest. */
export function pose(a, k) {
  const { was, is } = a,
    far = was.pos.distanceToSquared(is.pos) > 25; // put back on the road: there is no way in between
  if (far) k = 1;
  for (const n of FLOWS) a[n] = lerp(was[n], is[n], k);
  for (const n of TURNS) a[n] = was[n] + wrapAngle(is[n] - was[n]) * k;
  for (const n of FACTS) a[n] = is[n];
  for (const n of VECTORS) a[n].lerpVectors(was[n], is[n], k);
  a.fwd.normalize();
  a.up.normalize();
  a.quat.slerpQuaternions(was.quat, is.quat, k);
  for (let i = 0; i < 4; i++) a.wheelY[i] = lerp(was.wheelY[i], is.wheelY[i], k);
  a.scrape.side = is.scrape.side;
  a.scrape.force = is.scrape.force;
  a.trick = null;
  if (is.trick.on) {
    a.trick = a.tumble;
    a.trick.kind = is.trick.kind;
    a.trick.dir = is.trick.dir;
    a.trick.t = was.trick.on && is.trick.t > was.trick.t ? lerp(was.trick.t, is.trick.t, k) : is.trick.t;
  }
  a.way = far ? is.way : lerp(was.way, is.way, k);
  a.lap = Math.floor(a.way / a.track.length);
  a.s = a.track.wrap(a.way);
  a.track.at(a.s, a.f);
  a.track.ground(a.s, a.d, a.g);
}
