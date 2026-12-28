// The world's own light: the sun with its shadows, image-based light made from the sky, a live cube map for car paint, and the planar mirror.
//
// Layers (THREE.Layers) decide who sees what. Everything is on layer 0 unless it says otherwise:
//   layer 1  seen by the cameras and the car's cube map, NOT by the planar mirror     (the wet road itself, water, grass, small stuff)
//   layer 2  seen by the cameras and the planar mirror, NOT by the car's cube map     (the player's car: it must not reflect itself)
//   layer 3  seen by the cameras only                                                 (anything the mirrors, the car's own included, should not pay for)
// Use hideFromMirror(obj), hideFromCarCube(obj), cameraOnly(obj): they set the layer on every descendant.
import * as THREE from 'three';
import { G, GLSL_NOISE } from './shared.js';
import { quality } from '../core/quality.js';
import { pass } from './post.js';

export const LAYER = { NO_MIRROR: 1, NO_CUBE: 2, CAMERA_ONLY: 3 };
const setLayer = n => o => {
  o.traverse(c => c.layers.set(n));
  return o;
};
export const hideFromMirror = setLayer(LAYER.NO_MIRROR),
  hideFromCarCube = setLayer(LAYER.NO_CUBE),
  cameraOnly = setLayer(LAYER.CAMERA_ONLY);
const CAM_MASK = 0b1111,
  MIRROR_MASK = 0b0101,
  CUBE_MASK = 0b0011;
export const openCamera = cam => {
  cam.layers.mask |= CAM_MASK;
};

// ---- sun and shadows ----------------------------------------------------------------------------------------------------
// Two maps in one atlas: a crisp one around the car and a wide one reaching quality.shadowDist ahead. Both snap to their own texels, so nothing swims.
// three.js already knows lights of this shape (isSunLight); the lookup below replaces its noisy filter with a smooth one and adds drifting cloud shadows.
G.uCloudTex = { value: null };
G.uCloudSh = { value: new THREE.Vector4(0, 0, 0.5, 0) }; // cloud shadow tile; offset x, offset z, threshold, strength

// The hero light: a soft light that stands behind the camera and reaches the player's car and whoever drives beside it, nothing else. Without it the side
// we look at all race long would be black at night and against a low sun. It is level, so the road does not catch it, and comes from the side away from the sun.
G.uFill = { value: new THREE.Color(0, 0, 0) };
G.uFillDir = { value: new THREE.Vector3(0, 0, 1) };
G.uFillAt = { value: new THREE.Vector4(0, 0, 0, 1 / 30) };
G.uGlare = { value: 0 }; // colour; direction and place in view space, 1 / reach squared
const _fd = new THREE.Vector3(0, 0, 1),
  _fa = new THREE.Vector3(),
  _fv = new THREE.Vector3();
const fillFor = cam => {
  G.uFillDir.value.copy(_fd).transformDirection(cam.matrixWorldInverse);
  _fv.copy(_fa).applyMatrix4(cam.matrixWorldInverse);
  const a = G.uFillAt.value;
  a.x = _fv.x;
  a.y = _fv.y;
  a.z = _fv.z;
};
export function aimFill(cam, at, light) {
  const e = cam.matrixWorld.elements,
    l = Math.hypot(e[8], e[10]) || 1,
    side = Math.max(-0.6, Math.min(0.6, -1.5 * (light[0] * e[0] + light[2] * e[2])));
  _fd.set(e[8] / l + e[0] * side, 0, e[10] / l + e[2] * side).normalize();
  _fa.set(at.x, at.y + 0.6, at.z);
  fillFor(cam);
}

const C = THREE.ShaderChunk,
  a0 = C.shadowmap_pars_fragment.indexOf('float getSunShadow('),
  a1 = C.shadowmap_pars_fragment.lastIndexOf('#if NUM_POINT_LIGHT_SHADOWS > 0'),
  SUN_LOOKUP = /* glsl */ `
		uniform sampler2D uCloudTex; uniform vec4 uCloudSh;
		float sunPCF( sampler2DShadow m, vec2 size, vec3 p, float wide ) {
			vec2 uv = p.xy * size, b = floor( uv + .5 ), f = uv + .5 - b; b -= .5; vec2 k = 1. / size;
			if ( wide < 1.5 ) { vec2 w0 = 3. - 2. * f, w1 = 1. + 2. * f, o0 = ( 2. - f ) / w0 - 1., o1 = f / w1 + 1.;
				return ( w0.x * w0.y * texture( m, vec3( ( b + o0 ) * k, p.z ) ) + w1.x * w0.y * texture( m, vec3( ( b + vec2( o1.x, o0.y ) ) * k, p.z ) ) + w0.x * w1.y * texture( m, vec3( ( b + vec2( o0.x, o1.y ) ) * k, p.z ) ) + w1.x * w1.y * texture( m, vec3( ( b + o1 ) * k, p.z ) ) ) / 16.; }
			vec2 w0 = 4. - 3. * f, w2 = 1. + 3. * f, o0 = ( 3. - 2. * f ) / w0 - 2., o1 = ( 3. + f ) / 7., o2 = f / w2 + 2.; float s = 0.;
			s += w0.y * ( w0.x * texture( m, vec3( ( b + o0 ) * k, p.z ) ) + 7. * texture( m, vec3( ( b + vec2( o1.x, o0.y ) ) * k, p.z ) ) + w2.x * texture( m, vec3( ( b + vec2( o2.x, o0.y ) ) * k, p.z ) ) );
			s += 7. * ( w0.x * texture( m, vec3( ( b + vec2( o0.x, o1.y ) ) * k, p.z ) ) + 7. * texture( m, vec3( ( b + o1 ) * k, p.z ) ) + w2.x * texture( m, vec3( ( b + vec2( o2.x, o1.y ) ) * k, p.z ) ) );
			s += w2.y * ( w0.x * texture( m, vec3( ( b + vec2( o0.x, o2.y ) ) * k, p.z ) ) + 7. * texture( m, vec3( ( b + vec2( o1.x, o2.y ) ) * k, p.z ) ) + w2.x * texture( m, vec3( ( b + o2 ) * k, p.z ) ) );
			return s / 144.;
		}
		// cascade data: texel size in metres, direction to the sun
		float getSunShadow( sampler2DShadow shadowMap, SunLightShadow s, int shadowIndex ) {
			vec3 P = vSunShadowWorldPosition.xyz, N = normalize( vSunShadowWorldNormal + 1e-5 ); vec4 c0 = sunShadowCascade[ 0 ], c1 = sunShadowCascade[ 1 ]; vec3 L = c0.yzw;
			float nl = dot( N, L ), sl = sqrt( max( 1. - nl * nl, 0. ) ); N *= nl < 0. ? -1. : 1.;
			vec3 p0 = ( sunShadowMatrix[ 0 ] * vec4( P + N * ( c0.x * 1.6 * sl ) + L * ( c0.x * .8 + .012 ), 1. ) ).xyz; vec2 q0 = abs( vec2( p0.x * 4. - 1., p0.y * 2. - 1. ) ); float e0 = max( q0.x, q0.y ), k = smoothstep( .84, .97, e0 ), lit = 1.;
			if ( k < 1. && p0.z < 1. ) lit = sunPCF( shadowMap, s.shadowMapSize, p0, s.shadowRadius );
			if ( k > 0. ) { vec3 p1 = ( sunShadowMatrix[ 1 ] * vec4( P + N * ( c1.x * 1.6 * sl ) + L * ( c1.x * .8 + .02 ), 1. ) ).xyz; vec2 q1 = abs( vec2( p1.x * 4. - 3., p1.y * 2. - 1. ) ); float e1 = max( q1.x, q1.y ), far = 1.;
				if ( e1 < .985 && p1.z < 1. ) far = mix( sunPCF( shadowMap, s.shadowMapSize, p1, s.shadowRadius ), 1., smoothstep( .80, .98, e1 ) );
				lit = mix( lit, far, k ); }
			lit = mix( 1., lit, s.shadowIntensity );
			if ( uCloudSh.w > 0. ) { vec2 u = ( P.xz + L.xz * ( ( 300. - P.y ) / max( L.y, .25 ) ) ) * .00052; float c = texture( uCloudTex, u + uCloudSh.xy ).r; lit *= 1. - uCloudSh.w * mix( .15, 1., smoothstep( 25., 170., distance( P, cameraPosition ) ) ) * smoothstep( uCloudSh.z, uCloudSh.z + .16, c ); }   // near the player the sun always wins
			return lit;
		}

	#endif

	`;
if (a0 < 0 || a1 < a0) console.error('[env] three.js shadow chunk has changed shape');
else C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.slice(0, a0) + SUN_LOOKUP + C.shadowmap_pars_fragment.slice(a1);

// Ambient light comes from the sky picture itself, so the hemisphere light is only a painter's fill: it must not show up in reflections as well,
// and the picture gives a little under half of its light to diffuse surfaces so that sunlight and shadow keep their contrast.
{
  const swap = (k, a, b) => {
    if (!C[k].includes(a)) console.error('[env] three.js chunk has changed shape: ' + k);
    C[k] = C[k].replace(a, b);
  };
  swap('envmap_physical_pars_fragment', 'return PI * envMapColor.rgb * envMapIntensity;', 'return ( PI * .45 ) * envMapColor.rgb * envMapIntensity;');
  swap(
    'lights_pars_begin',
    'uniform vec3 ambientLightColor;',
    'uniform vec3 ambientLightColor;\nuniform vec3 uFill, uFillDir;\nuniform vec4 uFillAt;\nuniform float uGlare;',
  );
  swap(
    'lights_fragment_begin',
    'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );',
    'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );\n{ vec3 fd = geometryPosition - uFillAt.xyz; irradiance += uFill * ( max( dot( geometryNormal, uFillDir ), 0. ) * exp( - dot( fd, fd ) * uFillAt.w ) ); }',
  );
  // Seen at a flat angle, a low sun on a half smooth road smears into a wide white hole. uGlare (1 / the brightest it may get, 0 = no limit) bends it over so that it keeps its colour.
  swap(
    'lights_physical_pars_fragment',
    'reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;',
    'vec3 sp = irradiance * specularBRDF * material.multiScatteringCompensation; float spK = max( sp.r, max( sp.g, sp.b ) ) * uGlare * ( 1. - .96 * smoothstep( .25, .7, dot( geometryNormal, geometryViewDir ) ) ); reflectedLight.directSpecular += sp / sqrt( 1. + spK * spK );',
  );
  swap(
    'lights_pars_begin',
    'vec3 getIndirectLightRadiance( const in vec3 lookupVec, const in vec3 lookupNormal, const in float roughness ) {',
    'vec3 getIndirectLightRadiance( const in vec3 lookupVec, const in vec3 lookupNormal, const in float roughness ) {\n#if defined( USE_ENVMAP )\n\treturn vec3( 0. );\n#endif',
  );
}

const CLOUD_TILE =
  GLSL_NOISE +
  /* glsl */ `varying vec2 vUv;float tn(vec2 p,float f){vec2 i=floor(p*f),u=fract(p*f);u=u*u*(3.-2.*u);vec2 a=mod(i,f),b=mod(i+1.,f);return mix(mix(hash21(a+f),hash21(vec2(b.x,a.y)+f),u.x),mix(hash21(vec2(a.x,b.y)+f),hash21(b+f),u.x),u.y);}
void main(){vec2 p=vUv;vec2 w=vec2(tn(p,5.),tn(p+.37,5.))-.5;p+=w*.07;float s=tn(p,3.)*.5+tn(p,7.)*.28+tn(p,15.)*.14+tn(p,31.)*.08;gl_FragColor=vec4(vec3(smoothstep(.22,.78,s)),1.);}`;

const _p = new THREE.Vector3(),
  _x = new THREE.Vector3(),
  _y = new THREE.Vector3(),
  _z = new THREE.Vector3(),
  _q = new THREE.Vector3(),
  _basis = new THREE.Matrix4(),
  _f = new THREE.Vector3();
/** What stands wholly inside the crisp map need not be drawn into the wide one as well: seen along the light, a thing and its shadow lie in the same spot, and there only the crisp map is read. */
class WideFrustum extends THREE.Frustum {
  constructor(crisp) {
    super();
    this.crisp = crisp;
    this.edge = 0;
  }
  intersectsSphere(s) {
    if (!super.intersectsSphere(s)) return false;
    const p = this.crisp.planes,
      r = s.radius + this.edge;
    for (let i = 0; i < 4; i++) if (p[i].distanceToPoint(s.center) < r) return true;
    return false;
  }
}
class SunShadow extends THREE.LightShadow {
  constructor() {
    super(new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600));
    this.isSunLightShadow = true;
    this.camera.layers.mask = -1;
    this._viewportCount = 2;
    this._frameExtents.set(2, 1);
    this._viewports = [new THREE.Vector4(0, 0, 1, 1), new THREE.Vector4(1, 0, 1, 1)];
    this.cams = [0, 1].map(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600));
    this.mats = [new THREE.Matrix4(), new THREE.Matrix4()];
    this.frus = [new THREE.Frustum()];
    this.frus.push(new WideFrustum(this.frus[0]));
    this._cascadeData = [new THREE.Vector4(), new THREE.Vector4()];
    this.view = null;
    this.focus = null;
    this.near = 17;
    this.reach = 260; // reach: how far toward the sun something may stand and still cast into view
    this.frus[1].edge = this.near * 0.17 + 0.4; // the crisp map starts to fade into the wide one at .84 of its width
  }
  free() {
    this.map?.depthTexture?.dispose();
    this.map?.dispose();
    this.map = null;
  }
  getCamera(i = 0) {
    return this.cams[i];
  }
  getMatrix(i = 0) {
    return this.mats[i];
  }
  getFrustum(i = 0) {
    return this.frus[i];
  }
  updateMatrices(light, camera) {
    const cam = this.view || camera,
      L = light.position,
      far = quality.shadowDist;
    _z.copy(L).normalize();
    _x.set(0, 1, 0).cross(_z);
    if (_x.lengthSq() < 1e-4) _x.set(1, 0, 0);
    _x.normalize();
    _y.crossVectors(_z, _x);
    _basis.makeBasis(_x, _y, _z);
    const e = cam.matrixWorld.elements;
    _p.set(e[12], e[13], e[14]);
    _f.set(-e[8], 0, -e[10]);
    if (_f.lengthSq() < 1e-4) _f.set(0, 0, -1);
    _f.normalize();
    for (let i = 0; i < 2; i++) {
      const R = i ? far * 0.56 : this.near,
        c = this.cams[i];
      if (i) _q.copy(_p).addScaledVector(_f, R * 0.8);
      else {
        _q.copy(this.focus || _p);
        if (!this.focus || _q.distanceToSquared(_p) > 60 * 60) _q.copy(_p).addScaledVector(_f, R * 0.5);
        _q.addScaledVector(_f, R * 0.42);
      }
      const N = this.mapSize.x,
        tx = (2 * R) / N;
      let u = _q.dot(_x),
        v = _q.dot(_y);
      const w = _q.dot(_z);
      u = Math.round(u / tx) * tx;
      v = Math.round(v / tx) * tx;
      c.left = -R;
      c.right = R;
      c.top = R;
      c.bottom = -R;
      c.near = 1;
      c.far = this.reach + R + 80;
      c.updateProjectionMatrix();
      c.position
        .set(0, 0, 0)
        .addScaledVector(_x, u)
        .addScaledVector(_y, v)
        .addScaledVector(_z, w + this.reach);
      c.quaternion.setFromRotationMatrix(_basis);
      c.updateMatrixWorld();
      this._cascadeData[i].set(tx, _z.x, _z.y, _z.z);
      this._updateMatrix(c, this.mats[i], this.frus[i], this._viewports[i]);
    }
  }
}
/** Shines from .position toward the origin, everywhere the same. Stage owns one as stage.sun. */
export class Sun extends THREE.Light {
  constructor() {
    super(0xffffff, 3);
    this.isSunLight = true;
    this.type = 'SunLight';
    this.position.set(0, 1, 0);
    this.shadow = new SunShadow();
    this.castShadow = true;
    this.target = new THREE.Object3D();
  }
  dispose() {
    this.shadow.dispose();
  }
}
/** The tile that cloud shadows are read from. */
export function cloudTile(passes) {
  const n = 256,
    rt = new THREE.WebGLRenderTarget(n, n, {
      depthBuffer: false,
      type: THREE.UnsignedByteType,
      wrapS: THREE.RepeatWrapping,
      wrapT: THREE.RepeatWrapping,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
  const m = pass(CLOUD_TILE);
  passes.draw(m, rt, 0, 0, n, n);
  rt.addEventListener('dispose', () => m.dispose());
  G.uCloudTex.value = rt.texture;
  return rt;
}

// ---- image-based light ----------------------------------------------------------------------------------------------------
// The sky (clouds, glow, a tamed sun) drawn into a small cube and blurred for every roughness, in the layout three.js expects of a PMREM.
// Can be built at once or a level per frame, so the light can follow a sunrise without a hitch.
export const FACES = [
  [
    [1, 0, 0],
    [0, 0, -1],
    [0, -1, 0],
  ],
  [
    [-1, 0, 0],
    [0, 0, 1],
    [0, -1, 0],
  ],
  [
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, 1],
  ],
  [
    [0, -1, 0],
    [1, 0, 0],
    [0, 0, -1],
  ],
  [
    [0, 0, 1],
    [1, 0, 0],
    [0, -1, 0],
  ],
  [
    [0, 0, -1],
    [-1, 0, 0],
    [0, -1, 0],
  ],
].map(f => f.map(v => new THREE.Vector3(...v))); // forward, right, up of each face
const FILTER = /* glsl */ `varying vec2 vUv;uniform samplerCube tC;uniform float uRough,uSize;uniform vec3 uBF,uBR,uBU;uniform int uN;
float vdc(uint b){b=(b<<16u)|(b>>16u);b=((b&0x55555555u)<<1u)|((b&0xAAAAAAAAu)>>1u);b=((b&0x33333333u)<<2u)|((b&0xCCCCCCCCu)>>2u);b=((b&0x0F0F0F0Fu)<<4u)|((b&0xF0F0F0F0u)>>4u);b=((b&0x00FF00FFu)<<8u)|((b&0xFF00FF00u)>>8u);return float(b)*2.3283064365386963e-10;}
void main(){vec2 p=vUv*2.-1.;vec3 N=normalize(uBF+p.x*uBR+p.y*uBU);if(uRough<.01){gl_FragColor=vec4(textureLod(tC,N,0.).rgb,1.);return;}
 float a=uRough*uRough,a2=a*a;vec3 t=normalize(cross(abs(N.y)<.99?vec3(0.,1.,0.):vec3(1.,0.,0.),N)),b=cross(N,t);vec3 s=vec3(0.);float w=0.;
 for(int i=0;i<uN;i++){float x=(float(i)+.5)/float(uN),y=vdc(uint(i));float ct=sqrt((1.-x)/(1.+(a2-1.)*x)),st=sqrt(max(1.-ct*ct,0.)),ph=6.2831853*y;vec3 H=t*(cos(ph)*st)+b*(sin(ph)*st)+N*ct;vec3 L=2.*dot(N,H)*H-N;float nl=dot(N,L);if(nl>0.){float D=a2/(3.14159*pow(ct*ct*(a2-1.)+1.,2.));float lod=max(0.,.5*log2(6.*uSize*uSize/(float(uN)*D*.25*12.566))+1.);s+=textureLod(tC,L,lod).rgb*nl;w+=nl;}}
 gl_FragColor=vec4(s/max(w,1e-3),1.);}`;
export class EnvMap {
  constructor(passes, sky) {
    this.p = passes;
    this.sky = sky;
    this.step = -1;
    this.size = 128;
    this.levels = 5;
    const o = { type: THREE.HalfFloatType, depthBuffer: false, colorSpace: THREE.LinearSRGBColorSpace, minFilter: THREE.LinearMipmapLinearFilter };
    this.src = new THREE.WebGLCubeRenderTarget(this.size, { ...o, generateMipmaps: true });
    this.src.texture.mipmapsAutoUpdate = false;
    this.out = new THREE.WebGLCubeRenderTarget(this.size, { ...o, generateMipmaps: false });
    for (let l = 0; l < this.levels; l++) this.out.texture.mipmaps.push({ width: this.size >> l, height: this.size >> l });
    this.out.texture.isPMREMTexture = true;
    this.out.texture.name = 'sky light';
    this.m = pass(FILTER, {
      tC: { value: this.src.texture },
      uRough: { value: 0 },
      uSize: { value: this.size },
      uN: { value: 32 },
      uBF: { value: null },
      uBR: { value: null },
      uBU: { value: null },
    });
  }
  get texture() {
    return this.out.texture;
  }
  face(m, i) {
    const u = m.uniforms,
      f = FACES[i];
    u.uBF.value = f[0];
    u.uBR.value = f[1];
    u.uBU.value = f[2];
  }
  run(step) {
    if (step === 0) {
      const m = this.sky.envMat,
        s = this.size;
      for (let i = 0; i < 6; i++) {
        this.face(m, i);
        this.src.texture.mipmapsAutoUpdate = i === 5;
        this.p.draw(m, this.src, 0, 0, s, s, { layer: i });
      }
      this.src.texture.mipmapsAutoUpdate = false;
      return;
    }
    const l = step - 1,
      s = this.size >> l,
      M = this.levels - 1,
      u = this.m.uniforms;
    u.uRough.value = 1 - Math.sqrt(1 - l / M);
    u.uN.value = l < 2 ? 28 : l < 4 ? 40 : 96;
    for (let i = 0; i < 6; i++) {
      this.face(this.m, i);
      this.p.draw(this.m, this.out, 0, 0, s, s, { layer: i, mip: l, clear: false });
    }
  }
  now() {
    for (let s = 0; s <= this.levels; s++) this.run(s);
    this.step = -1;
  }
  /** Ask for a rebuild spread over the next few frames. */
  begin() {
    if (this.step < 0) this.step = 0;
  }
  update() {
    if (this.step < 0) return false;
    this.run(this.step++);
    if (this.step > this.levels) this.step = -1;
    return true;
  }
  free() {
    this.src.dispose();
    this.out.dispose();
  }
  dispose() {
    this.free();
    this.m.dispose();
  }
}

// ---- live cube map for car paint --------------------------------------------------------------------------------------------
// userData.coarse on a camera: how much sooner things may be drawn simply for it. The road's mirror has none, because it draws the shadows as well and they have to fit the picture.
export class CarCube {
  constructor(renderer) {
    this.r = renderer;
    this.rt = null;
    this.i = 0;
    this.seen = 0;
  }
  configure() {
    const s = quality.envCube;
    if ((this.rt?.width || 0) === s) return;
    this.rt?.dispose();
    this.rt = null;
    this.seen = 0;
    G.uCarCubeOn.value = 0;
    G.uCarCube.value = null;
    if (!s) return;
    this.rt = new THREE.WebGLCubeRenderTarget(s, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.rt.texture.name = 'car cube';
    this.cam = new THREE.CubeCamera(0.4, 320, this.rt);
    this.cam.coordinateSystem = this.r.coordinateSystem;
    this.cam.updateCoordinateSystem();
    this.cam.layers.mask = CUBE_MASK;
    for (const c of this.cam.children) c.userData.coarse = 9;
    G.uCarCube.value = this.rt.texture;
  }
  /** One face every second frame, seen from the car at focus; own: that car, left out of the picture. The four faces around the horizon come first, they are what the paint shows most. */
  update(scene, focus, own = null) {
    if (!this.rt || (this.seen > 11 && (this.odd = !this.odd))) return;
    const order = [5, 0, 4, 1, 2, 3],
      f = order[this.i];
    this.i = (this.i + 1) % 6;
    this.cam.position.set(focus.x, focus.y + 1.05, focus.z);
    this.cam.updateMatrixWorld(true);
    const on = G.uCarCubeOn.value;
    const fw = G.uFillAt.value.w;
    G.uCarCube.value = null;
    G.uCarCubeOn.value = 0;
    G.uFillAt.value.w = 1e6; // nobody may read the map while it is being drawn, and the hero light is not for it
    const vis = own && own.visible;
    if (vis) own.visible = false;
    this.r.setRenderTarget(this.rt, f);
    this.r.clear(true, true, false);
    this.r.render(scene, this.cam.children[f]);
    if (vis) own.visible = true;
    G.uFillAt.value.w = fw;
    G.uCarCube.value = this.rt.texture;
    G.uCarCubeOn.value = on;
    if (this.seen < 40) {
      this.seen++;
      G.uCarCubeOn.value = Math.min(1, Math.max(0, this.seen - 6) / 20);
    }
  }
  dispose() {
    this.rt?.dispose();
    this.rt = null;
    G.uCarCubeOn.value = 0;
    G.uCarCube.value = null;
  }
}

// ---- planar mirror ------------------------------------------------------------------------------------------------------------
const _n = new THREE.Vector3(),
  _o = new THREE.Vector3(),
  _look = new THREE.Vector3(),
  _cp = new THREE.Vector3(),
  _plane = new THREE.Plane(),
  _clip = new THREE.Vector4(),
  _k = new THREE.Vector4(),
  BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
export class Mirror {
  constructor(renderer) {
    this.r = renderer;
    this.v = [];
  }
  /** One target per view (split screen gets two), so each player sees their own reflection. */
  slot(i, w, h) {
    const v = this.v[i] || (this.v[i] = { rt: null, cam: new THREE.PerspectiveCamera(), mat: new THREE.Matrix4() });
    if (!v.rt || v.rt.width !== w || v.rt.height !== h) {
      v.rt?.dispose();
      v.rt = new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType,
        samples: quality.msaa ? 2 : 0,
        resolveDepthBuffer: false,
        storeMultisampledDepthBuffer: false,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
      });
      v.rt.texture.name = 'mirror';
    }
    return v;
  }
  render(scene, i, cam, plane, w, h) {
    const s = quality.reflections;
    _n.copy(plane.normal).normalize();
    _cp.setFromMatrixPosition(cam.matrixWorld);
    if (!s || _cp.sub(plane.point).dot(_n) <= 0.02) return false;
    _cp.setFromMatrixPosition(cam.matrixWorld);
    const v = this.slot(i, Math.max(8, Math.round(w * s)), Math.max(8, Math.round(h * s))),
      c = v.cam;
    // the camera's twin under the surface
    c.position.copy(_cp).sub(plane.point).reflect(_n).add(plane.point);
    _look.set(0, 0, -1).transformDirection(cam.matrixWorld).reflect(_n).add(c.position);
    c.up.set(0, 1, 0).transformDirection(cam.matrixWorld).reflect(_n);
    c.lookAt(_look);
    c.near = cam.near;
    c.far = cam.far;
    c.layers.mask = MIRROR_MASK;
    c.updateMatrixWorld();
    const P = c.projectionMatrix.copy(cam.projectionMatrix),
      e = P.elements;
    e[8] *= -1;
    v.mat.multiplyMatrices(BIAS, P).multiply(c.matrixWorldInverse);
    // cut away everything below the surface by tilting the near plane onto it
    _plane.setFromNormalAndCoplanarPoint(_n, _o.copy(plane.point).addScaledVector(_n, -0.03)).applyMatrix4(c.matrixWorldInverse);
    _clip.set(_plane.normal.x, _plane.normal.y, _plane.normal.z, _plane.constant);
    _k.set((Math.sign(_clip.x) + e[8]) / e[0], (Math.sign(_clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    _clip.multiplyScalar(2 / _clip.dot(_k));
    e[2] = _clip.x;
    e[6] = _clip.y;
    e[10] = _clip.z + 1;
    e[14] = _clip.w;
    c.projectionMatrixInverse.copy(P).invert();
    const on = G.uReflOn.value,
      t = G.uReflTex.value;
    G.uReflOn.value = 0;
    G.uReflTex.value = null;
    fillFor(c);
    this.r.setRenderTarget(v.rt);
    this.r.clear(true, true, false);
    this.r.render(scene, c);
    fillFor(cam);
    G.uReflOn.value = on;
    G.uReflTex.value = t;
    return true;
  }
  use(i, amount) {
    const v = this.v[i];
    if (!v?.rt || !amount) {
      G.uReflOn.value = 0;
      return;
    }
    G.uReflTex.value = v.rt.texture;
    G.uReflMatrix.value.copy(v.mat);
    G.uReflOn.value = amount;
  }
  free() {
    for (const v of this.v) v?.rt?.dispose();
    this.v = [];
    G.uReflTex.value = null;
    G.uReflOn.value = 0;
  }
}
