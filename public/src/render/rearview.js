// The mirror at the top of the windscreen: a small second picture of the road behind you, laid over the finished frame.
//   const m = stage.inset = new RearView();   m.show(car, share) once a frame while it is wanted; it swings away by itself when nobody asks.   m.height: how much of the top it takes, in CSS pixels
import * as THREE from 'three';
import { G } from './shared.js';
import { quality } from '../core/quality.js';
import { openCamera, LAYER } from './env.js';
import { pass, LIB, FILM } from './post.js';

const ASPECT = 3.3,
  FOV = 35,
  TILT = 0.11,
  FAR = 1500,
  UP = new THREE.Vector3(0, 1, 0),
  _f = new THREE.Vector3(),
  _t = new THREE.Vector3();
const FRAG =
  LIB +
  FILM +
  /* glsl */ `
varying vec2 vUv;uniform sampler2D tA;uniform vec4 uBox;uniform vec2 uSize;uniform float uExposure,uContrast,uSat,uPx;uniform vec3 uWB,uLift,uGamma,uGain,uInk,uChalk;
float box(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
void main(){
 vec2 p=vUv*uSize,h=uBox.zw*.5,q=p-uBox.xy-h;float r=h.y*.42,rim=4.*uPx,d=box(q,h,r);
 float stem=box(p-vec2(uSize.x*.5,uBox.y+uBox.w+20.*uPx),vec2(11.*uPx,26.*uPx),3.*uPx),o=min(d-rim,stem);float a=1.-smoothstep(-.7,.7,o);if(a<=0.)discard;
 vec3 c=uInk;float line=1.-smoothstep(.0,1.,abs(d-rim*.42)-.55*uPx);c=mix(c,uChalk,line*.9);
 if(d<1.){vec2 u=q/uBox.zw;u.x=-u.x;float bulge=dot(u*vec2(1.,.6),u*vec2(1.,.6));u*=1.+.10*(bulge-.25);                                     // left is right in a mirror, and this one is a little round
  vec3 g=min(max(noNaN(texture2D(tA,clamp(u+.5,0.,1.)).rgb),0.),64.);g*=uExposure*uWB*uGain;g=.18*pow(max(g,1e-6)/.18,vec3(uContrast));g=toSRGB(film(g));g=max(g+uLift*(1.-g),0.);g=pow(g,uGamma);float l=dot(g,vec3(.299,.587,.114));g=max(mix(vec3(l),g,uSat),0.);
  g*=vec3(.93,.98,1.)*(1.-.28*smoothstep(.12,.40,bulge));g+=.10*smoothstep(.10,.0,abs(u.x*.8+u.y*.5+.30))*vec3(.8,.9,1.);c=mix(g,c,smoothstep(-1.,1.,d));}
 gl_FragColor=vec4(c,a);}`;

export class RearView {
  constructor() {
    this.cam = new THREE.PerspectiveCamera(FOV, ASPECT, 0.4, FAR);
    this.cam.userData.coarse = 8;
    this.rt = null;
    this.k = 0;
    this.want = false;
    this.car = null;
    this.n = 0;
    this.height = 0;
    const v = () => ({ value: new THREE.Vector3(1, 1, 1) });
    this.mat = pass(
      FRAG,
      {
        tA: { value: null },
        uBox: { value: new THREE.Vector4() },
        uSize: { value: new THREE.Vector2() },
        uPx: { value: 1 },
        uExposure: { value: 1 },
        uContrast: { value: 1 },
        uSat: { value: 1 },
        uWB: v(),
        uLift: v(),
        uGamma: v(),
        uGain: v(),
        uInk: { value: new THREE.Color('#17153B').convertLinearToSRGB() },
        uChalk: { value: new THREE.Color('#FFFDF6').convertLinearToSRGB() },
      },
      {},
      { transparent: true, blending: THREE.NormalBlending },
    );
  }
  /** Ask for it this frame. car: the simulated car to look back from; root: its model, left out of the picture. share: how much of the width it takes. */
  show(car, root = null, share = 0.25) {
    this.want = true;
    this.car = car;
    this.root = root;
    this.share = share;
  }
  aim(car) {
    const tall = Math.max(1.25, car.spec.tall || 1.25);
    this.cam.position
      .copy(car.pos)
      .addScaledVector(car.up, tall + 0.12)
      .addScaledVector(car.fwd, -0.6);
    _f.copy(car.fwd).negate();
    _f.y += TILT;
    this.cam.up.copy(UP).lerp(car.up, 0.5).normalize();
    this.cam.lookAt(_t.copy(this.cam.position).add(_f));
    this.cam.updateMatrixWorld();
  }
  draw(stage, dt) {
    const go = this.want && this.car;
    this.want = false;
    this.k = Math.max(0, Math.min(1, this.k + ((go ? 1 : -1) * (dt || 1 / 60)) / 0.35));
    if (this.k <= 0) {
      this.height = 0;
      return;
    }
    const r = stage.renderer,
      dpr = stage.pw / stage.w,
      w = Math.round(Math.max(230, Math.min(460, stage.w * this.share)) * dpr),
      h = Math.round(w / ASPECT),
      gap = Math.round(13 * dpr),
      slip = 1 - (1 - this.k) * (1 - this.k) * (1 - this.k);
    this.height = ((h + gap * 1.6) / dpr) * (go ? 1 : this.k);
    if (go && this.n++ % 2 === 0) this.look(stage, w, h); // every other frame is plenty for something this small
    if (!this.rt) return;
    const m = this.mat.uniforms,
      a = stage.now,
      pad = Math.round(8 * dpr),
      W = w + pad * 2,
      H = h + gap + pad,
      wm = a.warmth,
      tn = a.tint;
    m.tA.value = this.rt.texture;
    m.uSize.value.set(W, H);
    m.uBox.value.set(pad, pad, w, h);
    m.uPx.value = dpr;
    m.uExposure.value = a.exposure;
    m.uContrast.value = a.contrast;
    m.uSat.value = a.saturation;
    m.uWB.value.set(1 + 0.13 * wm + 0.05 * tn, 1 - 0.05 * tn + 0.01 * wm, 1 - 0.18 * wm + 0.05 * tn);
    m.uLift.value.fromArray(a.lift);
    m.uGamma.value.set(1 / a.gamma[0], 1 / a.gamma[1], 1 / a.gamma[2]);
    m.uGain.value.fromArray(a.gain);
    stage.post.passes.draw(this.mat, null, Math.round((stage.pw - W) / 2), Math.round(stage.ph - H * slip), W, H);
  }
  look(stage, w, h) {
    const r = stage.renderer;
    if (!this.rt || this.rt.width !== w || this.rt.height !== h) {
      this.rt?.dispose();
      this.rt = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        samples: quality.msaa ? 2 : 0,
        resolveDepthBuffer: false,
        storeMultisampledDepthBuffer: false,
      });
      this.rt.texture.name = 'rear view';
    }
    this.aim(this.car);
    openCamera(this.cam);
    this.cam.layers.disable(LAYER.CAMERA_ONLY); // small and flat things are not missed in a picture the size of a hand
    const wet = G.uReflOn.value,
      seen = this.root?.visible;
    G.uReflOn.value = 0;
    if (this.root) this.root.visible = false;
    r.shadowMap.needsUpdate = false;
    r.setRenderTarget(this.rt);
    r.clear(true, true, false);
    r.render(stage.scene, this.cam);
    if (this.root) this.root.visible = seen;
    G.uReflOn.value = wet;
  }
  free() {
    this.rt?.dispose();
    this.rt = null;
  }
  dispose() {
    this.free();
    this.mat.dispose();
  }
}
