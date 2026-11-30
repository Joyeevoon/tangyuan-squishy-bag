import * as THREE from 'three';

// 一个共享的形变 uniform 块：汤圆、袋子、配料、果酱一起动
export const U = {
  uPress: { value: new THREE.Vector2() },
  uAmt: { value: 0 },
  uRad: { value: 0.42 },
  uRip: { value: 0 },
  uRipT: { value: 10 },
  uRipP: { value: new THREE.Vector2() },
  uSq: { value: 0 },
  uTime: { value: 0 },
  uIdle: { value: 1 },
  uRim: { value: 1 },
  uSide: { value: 1 },
  uGrab: { value: new THREE.Vector2() },
  uPull: { value: new THREE.Vector3() },
  uGR: { value: 0.36 },
};

const DEFORM_GLSL = /* glsl */`
uniform vec2 uPress; uniform float uAmt; uniform float uRad; uniform float uRip; uniform float uRipT;
uniform vec2 uRipP; uniform float uSq; uniform float uTime; uniform float uIdle; uniform float uSide; uniform vec2 uGrab; uniform vec3 uPull; uniform float uGR;
vec3 deformPos(vec3 p){
  float gw = 1.0 - smoothstep(1.15, 2.15, length(p.xy * vec2(0.92, 1.0)));
  float s = uSq * gw;
  // 整体被压扁：前后变薄、左右摊开
  p.z *= 1.0 - 0.38 * s;
  p.x *= 1.0 + 0.16 * s;
  p.y = p.y * (1.0 - 0.07 * s) - 0.05 * s;
  float front = smoothstep(-0.3, 0.45, p.z * uSide);
  vec2 d = p.xy - uPress; float r2 = dot(d, d); float r = sqrt(r2) + 1e-4;
  float f = exp(-r2 / (uRad * uRad));
  float ring = exp(-r2 / (4.0 * uRad * uRad)) * (1.0 - f);
  float a = uAmt * front * gw;
  p.z *= 1.0 - 0.72 * a * f;
  p.z *= 1.0 + 0.30 * a * ring;
  p.xy += (d / r) * 0.2 * a * f * min(r / uRad, 1.0);
  // 捏住往外拉：抓点附近的面跟着手指走，并朝你鼓起
  vec2 dg = p.xy - uGrab; float gr2 = dot(dg, dg);
  float g1 = exp(-gr2 / (uGR * uGR)); float g2 = exp(-gr2 / (3.2 * uGR * uGR));
  float gk = (0.62 * g1 + 0.38 * g2) * front * gw;
  p.xy += uPull.xy * gk;
  p.z += uPull.z * (0.7 * g1 + 0.3 * g2) * front * gw * uSide;
  vec2 dr = p.xy - uRipP; float rr = length(dr);
  float w = sin(rr * 12.0 - uRipT * 14.0) * exp(-uRipT * 2.0) * exp(-rr * 1.1);
  p.z *= 1.0 + uRip * 0.22 * w * front * gw;
  p.z *= 1.0 + uIdle * 0.018 * gw * sin(uTime * 1.6 + p.x * 2.1 + p.y * 1.3);
  return p;
}
`;

const PROJECT_GLSL = /* glsl */`
vec4 tp = vec4(transformed, 1.0);
vec3 tn = objectNormal;
#ifdef USE_INSTANCING
  tp = instanceMatrix * tp;
  tn = mat3(instanceMatrix) * tn;
#endif
vec3 dp = deformPos(tp.xyz);
{
  vec3 nn = normalize(tn);
  vec3 t1 = normalize(abs(nn.y) < 0.95 ? cross(nn, vec3(0.0, 1.0, 0.0)) : cross(nn, vec3(1.0, 0.0, 0.0)));
  vec3 t2 = cross(nn, t1);
  float e = 0.012;
  vec3 a1 = deformPos(tp.xyz + t1 * e) - dp;
  vec3 a2 = deformPos(tp.xyz + t2 * e) - dp;
  vec3 dn = normalize(cross(a1, a2));
  if (dot(dn, nn) < 0.0) dn = -dn;
  #ifndef FLAT_SHADED
  vNormal = normalize(normalMatrix * dn);
  #endif
}
vec4 mvPosition = modelViewMatrix * vec4(dp, 1.0);
gl_Position = projectionMatrix * mvPosition;
`;

/**
 * 给材质注入形变。opts.twinkle: 亮亮粉闪烁；opts.film: 透明塑料膜（菲涅尔边缘 + 高光提亮）
 */
export function deformMaterial(mat, opts = {}) {
  const key = 'dfm' + (opts.twinkle ? 't' : '') + (opts.film ? 'f' : '') + (opts.key || '');
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + DEFORM_GLSL + (opts.twinkle ? '\nvarying float vTw;' : ''))
      .replace('#include <project_vertex>', PROJECT_GLSL + (opts.twinkle ? `
        #ifdef USE_INSTANCING
        vTw = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        #else
        vTw = 0.5;
        #endif` : ''));
    if (opts.twinkle) {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uTime; varying float vTw;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float tw = pow(max(0.0, sin(uTime * 3.2 + vTw * 40.0)), 10.0);
          totalEmissiveRadiance += diffuseColor.rgb * (0.25 + tw * 2.6);`);
    }
    if (opts.film) {
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uRim;')
        .replace('#include <opaque_fragment>', `
          {
            float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);
            float lum = max(max(outgoingLight.r, outgoingLight.g), outgoingLight.b);
            float clearA = 1.0 - smoothstep(0.25, 0.6, diffuseColor.a);
            outgoingLight = mix(outgoingLight, vec3(1.0), clearA * 0.55) + vec3(1.0) * fr * 0.3 * uRim * clearA;
            diffuseColor.a = clamp(diffuseColor.a + (fr * 0.32 * uRim + smoothstep(0.92, 1.35, lum) * 0.45) * clearA, 0.0, 1.0);
          }
          #include <opaque_fragment>`);
    }
    if (opts.extra) opts.extra(sh);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}
