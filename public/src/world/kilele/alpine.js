// The one material of the mountain. Every pixel decides for itself whether snow can lie there, so the line between
// black rock and snow is crisp however coarse the ground is. The vertex colour is the colour of what is under the snow: rock, or blue glacier ice.
import * as THREE from 'three';
import { patch, GLSL_NOISE } from '../../render/shared.js';

/** snow: 0 as steep as it lies, above 0 more of it, 1 snow everywhere, below 0 bare. ripple: how strongly the wind has combed it.
 *  facet: 0..1 how much bare rock shows its flat chiselled faces. glow: how much light old ice lets through. */
export function alpineMaterial({ snow = 0, ripple = 1, facet = 0.55, glow = 1, double = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: double ? THREE.DoubleSide : THREE.FrontSide });
  return patch(m, `kilele-alpine-${snow}-${ripple}-${facet}-${glow}`, s => {
    s.vertexShader =
      'varying vec3 vWp,vWn;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      vec3 transformed=position;
      vWp=(modelMatrix*vec4(position,1.)).xyz;
      vWn=normalize(mat3(modelMatrix)*normal);`,
      );
    s.fragmentShader =
      `varying vec3 vWp,vWn;uniform float uNight;
      float gHeight,gSnow,gIce;${GLSL_NOISE}` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        vec2 w=vWp.xz;
        float px=fwidth(vWp.x)+fwidth(vWp.y)+fwidth(vWp.z);
        float mid=smoothstep(1.6,.25,px),fine=smoothstep(.25,.04,px);
        float up=normalize(vWn).y*(gl_FrontFacing?1.:-1.);
        float broad=fbm3(w*.035+vWp.y*.02),small=mix(.5,vnoise(w*.62+vWp.y*.5),mid),grit=mix(.5,vnoise(w*3.7+vWp.y*3.),fine);
        // snow stays on ledges: it follows the slope, broken up by the shape of the rock, in big steps far away and
        // small ones close by
        float big=smoothstep(9.,1.5,px),tilt=(w.x-w.y)*.16;
        float ledge=mix(.5,vnoise(vec2(vWp.y*.42+broad*3.,(w.x+w.y)*.05)),mid);
        float shelfs=mix(.5,vnoise(vec2((vWp.y+tilt)*.075+broad*2.,(w.x+w.y)*.017)),big);
        gIce=smoothstep(.10,.30,vColor.b-vColor.r);
        // gullies: snow runs down the steep faces in long white strips
        float gully=mix(0.,smoothstep(.56,.80,vnoise(vec2((w.x-w.y)*.07+broad*2.2+.75*vnoise(vec2(vWp.y*.04,w.x*.01)),vWp.y*.012+4.))),big);
        float torn=mix(.5,vnoise(vec2((w.x+w.y)*1.3,vWp.y*.85+small*2.)),smoothstep(.9,.2,px));
        float lie=up+(broad-.45)*.34+(small-.5)*.16+(torn-.5)*.17+((ledge-.5)*.26+(shelfs-.5)*.72+gully*.95)*(1.-up)*(1.-.9*gIce)+(${snow.toFixed(2)});
        gSnow=smoothstep(.71,.74+.12*(1.-mid),lie);
        // rock in tilted beds, dark in the cracks
        float beds=mix(.5,vnoise(vec2((vWp.y+tilt)*.9+small*1.6,(w.x+w.y)*.07)),mid);
        float slabs=mix(.5,vnoise(vec2((vWp.y+tilt)*.13+broad*1.5,(w.x+w.y)*.022)),big);
        float crack=mix(1.,smoothstep(.0,.16,abs(vnoise(vec2((w.x-w.y)*.22,vWp.y*.09)+small*.6)-.5)),mid);
        float cleft=mix(1.,smoothstep(.0,.10,abs(vnoise(vec2((w.x-w.y)*.045+broad,vWp.y*.016))-.5)),big);
        vec3 rock=vColor.rgb*(.62+.62*beds)*(.38+1.24*slabs)*(.60+.40*crack)*(.42+.58*cleft)*(.86+.28*grit);
        // old ice: bands of deep and pale blue
        float bands=vnoise(vec2(vWp.y*.55+broad*4.,(w.x+w.y)*.03));
        vec3 ice=mix(vColor.rgb*.55,vec3(.62,.86,.97),bands*bands*.8+.25*small*mid)*mix(1.,cleft*(.7+.3*crack),.62);
        vec3 under=mix(rock,ice,gIce);
        // snow: calm, with wind ripples across it and a sparkle close by
        float comb=(vnoise(vec2(dot(w,vec2(.55,.83))*1.5+small*2.2,dot(w,vec2(.83,-.55))*.24))-.5)*mid;
        vec3 fall=mix(vec3(.80,.87,.97),vec3(.95,.97,1.),smoothstep(.3,.7,broad+comb*.25*${ripple.toFixed(2)}));
        fall+=step(.988,hash21(floor(w*15.)))*fine*smoothstep(.80,.96,up)*.5;
        diffuseColor.rgb=mix(under,fall,gSnow);
        gHeight=mix((beds*.5+crack*.3+grit*.2)*.42,comb*.12*${ripple.toFixed(2)}+small*.05+.34,gSnow);`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.92,.24,gIce),.8,gSnow);')
        .replace(
          '#include <normal_fragment_maps>',
          `{
        vec3 plane=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
        normal=normalize(mix(normal,plane,(1.-gSnow)*${facet.toFixed(2)}));
        vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
        float hx=dFdx(gHeight),hy=dFdy(gHeight);
        vec3 r1=cross(sy,normal),r2=cross(normal,sx);
        float det=dot(sx,r1);
        normal=normalize((abs(det)+1e-9)*normal-sign(det)*(hx*r1+hy*r2)*mid);}`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
        // light soaks into snow and comes out again softly on the shaded side; at night it seems to glow
        float soak=max(0.,.45+.55*dot(normalize(vWn),uSunDir))*.045;
        totalEmissiveRadiance+=gSnow*(uSunCol*soak*vec3(1.,.82,.86)+uNight*vec3(.012,.024,.060));
        totalEmissiveRadiance+=(1.-gSnow)*gIce*(diffuseColor.rgb+.12)*vec3(.05,.13,.20)*(1.-.4*uNight)*${glow.toFixed(2)};`,
        );
  });
}
