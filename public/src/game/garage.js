// Bibi Nuru's workshop: your car on the turntable, tools on the wall, the radio on low. Also where the story starts.
import * as THREE from 'three';
import { bus } from '../core/bus.js';
import { G } from '../render/shared.js';
import { createCar } from '../car/models/index.js';
import { playerEntry } from './goals.js';
import { clamp, damp, lerp } from '../core/math.js';
const LIGHT = {
  zenith: '#5b7d94',
  mid: '#d9b98a',
  horizon: '#ffdfa8',
  ground: '#7a5a40',
  sunGlow: '#ffcf86',
  sunDir: [0.62, 0.42, 0.66],
  sun: { color: '#ffd9a0', intensity: 4.2 },
  ambient: { sky: '#d8c3a4', ground: '#7a5234', intensity: 0.62 },
  env: 0.75,
  fog: { density: 0.0012, max: 0.35 },
  exposure: 1.02,
  clouds: null,
  grade: { contrast: 1.05, saturation: 1.06, warmth: 0.12, vignette: 0.4 },
  bloom: { threshold: 1, strength: 0.5, radius: 0.7 },
  rays: 0.3,
  wet: 0,
  snow: 0,
  night: 0,
};
/** On an upright screen the longest car has to fit across, also while it stands sideways: half its length and a little air, and where the camera stands and looks. */
const HALF = 2.62,
  TALL = { dist: 11.5, up: 0.36 };
export class Garage {
  constructor(app) {
    this.app = app;
    const st = app.stage;
    this.group = new THREE.Group();
    st.scene.add(this.group);
    this.t = 0;
    this.angle = 0.7;
    this.want = 0.7;
    this.drag = 0;
    this.idle = 0;
    this.cam = new THREE.PerspectiveCamera(36, 1, 0.1, 400);
    this.view = { camera: this.cam, rect: [0, 0, 1, 1], fx: {} };
    st.views = [this.view];
    st.setReflection(null);
    app.fx?.weather(null, 0, 0);
    st.setAtmosphere(LIGHT, 0);
    st.refreshEnvironment();
    this.spot = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.layout();
    this.show(playerEntry(app.save));
    this.offs = [bus.on('garage:show', e => this.show({ carId: e.car, paint: e.paint, paint2: e.paint2, number: e.number }))];
    import('../world/props/workshop.js')
      .catch(() => import('../world/props/structures.js'))
      .then(m => {
        if (this.gone || !m.Workshop) return;
        const w = (this.set = new m.Workshop());
        this.group.add(w.group);
        if (w.carSpot) this.spot.copy(w.carSpot.position || w.carSpot);
        this.place();
        w.turn?.(this.angle);
        st.compile?.();
      })
      .catch(e => console.warn('workshop', e));
    const cv = st.canvas;
    let last = null;
    this.down = e => {
      last = e.clientX;
    };
    this.move = e => {
      if (last === null) return;
      this.want -= (e.clientX - last) * 0.008;
      last = e.clientX;
      this.idle = 0;
    };
    this.up = () => {
      last = null;
    };
    addEventListener('pointerdown', this.down);
    addEventListener('pointermove', this.move);
    addEventListener('pointerup', this.up);
  }
  layout() {
    this.cam.aspect = innerWidth / innerHeight;
    this.tall = innerHeight > innerWidth;
    this.cam.fov = this.cam.aspect > 1.15 ? 36 : Math.max(36, (2 * Math.atan(HALF / (TALL.dist - 1.1) / this.cam.aspect) * 180) / Math.PI);
    this.cam.updateProjectionMatrix();
  }
  place() {
    this.model?.root.position.copy(this.spot);
  }
  show({ carId, paint, paint2, number, name = this.app.save.driver }) {
    const same = this.model?.id === carId;
    if (same) {
      if (paint) this.model.setPaint(paint, paint2);
      if (number != null) this.model.setNumber(number);
      if (name !== this.model.look?.plate) this.model.setPlate?.(name);
      return;
    }
    if (this.model) {
      this.app.stage.scene.remove(this.model.root);
      this.model.dispose();
    }
    this.model = createCar(carId, {
      paint: paint || undefined,
      paint2: paint2 || undefined,
      number: number ?? undefined,
      plate: name || undefined,
      detail: 'high',
    });
    this.app.stage.scene.add(this.model.root);
    this.drop = 0.5;
    this.place();
  }
  update(dt) {
    this.t += dt;
    this.idle += dt;
    if (this.idle > 4) this.want += dt * 0.1;
    this.angle = damp(this.angle, this.want, 5, dt);
    this.drop = damp(this.drop || 0, 0, 7, dt);
    const m = this.model;
    m.root.position.copy(this.spot);
    m.body.position.y = -this.drop * 0.12;
    m.root.rotation.y = this.angle;
    m.set({
      steer: 0.28,
      spin: 0,
      brake: 0,
      lights: 0.35,
      boost: 0,
      egg: 0.55 + 0.1 * Math.sin(this.t * 1.7),
      crack: 0,
      dirt: 0,
      ghost: 0,
      gold: 0,
      time: this.t,
      dt,
    });
    this.set?.turn?.(this.angle);
    this.set?.update?.(dt, this.t); // the plate turns with the car that stands on it
    const wide = this.cam.aspect > 1.15,
      dist = wide ? 8.4 : TALL.dist;
    this.cam.position.set(this.spot.x + 0.4, this.spot.y + 1.75, this.spot.z + dist);
    this.look.set(
      this.spot.x + (wide ? -1.35 : 0),
      this.spot.y + (wide ? 0.72 : 0.7 - TALL.up * dist * Math.tan((this.cam.fov * Math.PI) / 360)),
      this.spot.z,
    );
    this.cam.lookAt(this.look);
    G.uPlayer.value.copy(this.spot);
    this.app.stage.focus.copy(this.spot);
    this.app.fx?.update(dt, [this.cam]);
  }
  dispose() {
    this.gone = true;
    for (const f of this.offs) f();
    removeEventListener('pointerdown', this.down);
    removeEventListener('pointermove', this.move);
    removeEventListener('pointerup', this.up);
    const sc = this.app.stage.scene;
    sc.remove(this.model.root);
    this.model.dispose();
    this.set?.dispose?.();
    sc.remove(this.group);
  }
}
