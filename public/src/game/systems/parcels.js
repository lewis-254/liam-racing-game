// "Just drive": small parcels left along the road for Bibi Nuru. Drive through one and she tells you who it is from.
import * as THREE from 'three';
import { bus } from '../../core/bus.js';
import { damp, sat, smooth } from '../../core/math.js';
import { Track } from '../../track/track.js';
import {
  PARCELS,
  PARCEL_COINS,
  PARCEL_COUNT,
  PARCEL_FIRST,
  PARCEL_LAST,
  parcelId,
  parcelsFound,
  parcelsTotal,
  parcelSpot,
} from '../../story/parcels.js';
import { parcelMesh } from '../parcel.js';

const REACH = { along: 2.8, across: 2.3, up: 2.4 };
const PACE = 0.8; // share of the top speed: nobody is behind you, and there is a lot to see. Boost is as quick as ever
const UP = new THREE.Vector3(0, 1, 0);

const glow = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color('#ffc36a') }, uK: { value: 1 } },
    vertexShader:
      'varying vec2 vP; void main(){ vP = position.xy * 2.; vec4 p = modelViewMatrix * vec4(0., 0., 0., 1.); p.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader:
      'varying vec2 vP; uniform vec3 uColor; uniform float uK; void main(){ float r = length(vP); gl_FragColor = vec4(uColor * pow(max(0., 1. - r), 2.4) * uK, 1.); }',
  });

export default class Parcels {
  constructor(race) {
    this.race = race;
    this.track = race.track;
    this.world = race.cfg.world;
    this.group = new THREE.Group();
    race.world.group.add(this.group);
    this.time = 0;
    const found = race.app.save ? parcelsFound(race.app.save, this.world) : [];
    this.list = (PARCELS[this.world] || []).map((p, i) => this.build(p, i, found[i]));
  }

  build(p, i, found) {
    const spot = parcelSpot(this.track, p),
      f = this.track.at(spot.s, Track.frame());
    const root = new THREE.Group(),
      mesh = parcelMesh(this.world),
      halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glow());
    root.position.copy(f.p).addScaledVector(f.r, spot.d).addScaledVector(f.u, spot.h);
    root.quaternion.setFromUnitVectors(UP, f.u);
    halo.scale.setScalar(4.2);
    halo.position.y = 0.6;
    halo.renderOrder = 5;
    root.add(mesh, halo);
    root.visible = !found;
    this.group.add(root);
    return { p, i, ...spot, root, mesh, halo, found: !!found, leaving: 0 };
  }

  update(dt, S) {
    const you = S.player;
    if (!you.auto) you.power = PACE;
    for (const o of this.list) {
      if (o.found) continue;
      if (Math.abs(this.track.gap(you.s, o.s)) < REACH.along && Math.abs(you.d - o.d) < REACH.across && Math.abs(you.y - o.h) < REACH.up)
        this.take(o);
    }
  }

  take(o) {
    o.found = true;
    o.leaving = 1;
    const { app, huds, director } = this.race,
      save = app.save;
    if (save) {
      save.data.parcels[parcelId(this.world, o.i)] = 1;
      save.data.coins += PARCEL_COINS;
      save.commit();
    }
    huds[0]?.say(o.p.what, { kind: 'gold' });
    app.audio?.play('feather');
    app.input?.rumble(0, 0.3, 0.5, 200);
    director?.say({ who: 'nuru', mood: 'warm', text: o.p.say });
    if (this.list.every(q => q.found) && !(save && parcelsTotal(save) === PARCEL_COUNT))
      huds[0]?.say('That is all three on this road', { kind: 'note' });
    if (save && parcelsTotal(save) === PARCEL_COUNT) director?.say({ who: 'nuru', mood: 'warm', text: PARCEL_LAST });
    bus.emit('parcel:found', { world: this.world, index: o.i });
  }

  frame(dt, race) {
    this.time += dt;
    const you = race.session.player;
    for (const o of this.list) {
      if (o.found && o.leaving <= 0) {
        o.root.visible = false;
        continue;
      }
      if (o.found) {
        // caught: up, round and gone
        o.leaving -= dt * 1.8;
        const k = 1 - sat(o.leaving);
        o.mesh.position.y = k * 2.4;
        o.mesh.rotation.y += dt * 14;
        o.mesh.scale.setScalar(1.15 * (1 - smooth(0.55, 1, k)));
        o.halo.material.uniforms.uK.value = (1 - k) * 2;
        continue;
      }
      const gap = this.track.gap(you.s, o.s),
        near = gap > -10 && gap < 220;
      if (o.gap > 0 && gap <= 0 && gap > -30 && you.v > 0) race.huds[0]?.say('You just went past a parcel. It will wait for you', { kind: 'note' });
      o.gap = gap;
      o.root.visible = near || Math.abs(gap) < 320;
      if (!o.root.visible) continue;
      const air = o.h > 1 ? 1 : 0;
      o.mesh.position.y = Math.sin(this.time * 2 + o.i) * (0.05 + 0.13 * air);
      o.mesh.rotation.y = this.time * (0.35 + air);
      o.mesh.scale.setScalar(1.25);
      o.halo.material.uniforms.uK.value = damp(o.halo.material.uniforms.uK.value, 0.42 + 0.1 * Math.sin(this.time * 3), 6, dt);
      if (near && gap < 95 && gap > 30 && !this.told && race.app.save && !parcelsTotal(race.app.save)) {
        this.told = true;
        race.director?.say({ who: 'nuru', mood: 'warm', text: PARCEL_FIRST });
      }
    }
  }

  hud(o) {
    // the next one along the road, and where to look for it
    const you = this.race.session.player,
      L = this.track.length,
      way = q => (this.track.gap(you.s, q.s) + L + 4) % L;
    const next = this.list.filter(q => !q.found).sort((a, b) => way(a) - way(b))[0];
    o.place = null;
    o.lap = null;
    o.time = null;
    o.best = null; // nothing to win here
    o.objective = next ? next.p.hint : '';
    o.wrongWay = false; // there is no wrong way to look for something
    o.parcels = this.list.map(q => q.found);
  }

  dispose() {
    for (const o of this.list) {
      o.halo.geometry.dispose();
      o.halo.material.dispose();
    }
    this.group.removeFromParent();
  }
}
