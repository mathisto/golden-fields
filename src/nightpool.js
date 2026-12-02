// Light from the night's lamps on the ground (docs/research/nightlight/): the pools under yard lights and town
// streetlights, and headlight beams on the pavement. The CPU keeps the 16 nearest lamps and the 12 nearest vehicles
// in uniform arrays (nightlights.js, cars.js); a material adds their light after shade() as
//   out = 1 - (1 - s) exp(-E albedo)
// which is plain addition on dark ground and saturates gently under the display knee (shade() applies the knee, and
// a light.js edit rebuilds every material). The counts are 0 by day, so the loops never run.
// Lane 1: from a highway eye height a ground pool 300 m off is a sliver; what reads at distance is the lit walls, so
// the farm buildings take the light too (cosine with the surface normal).
import * as THREE from 'three/webgpu';
import { float, vec2, vec3, uniform, uniformArray, Loop, int, max, min, dot, sqrt, abs, smoothstep, exp, normalize, If, select } from 'three/tsl';
import { gradeU } from './atmosphere.js';

export const POOLS = 16, CARS = 12;

export function poolUniforms(u) {
  u.poolA ??= uniformArray(Array.from({ length: POOLS }, () => new THREE.Vector4(0, -1e6, 0, 1)), 'vec4'); // x, y, z, radius
  u.poolB ??= uniformArray(Array.from({ length: POOLS }, () => new THREE.Vector4()), 'vec4'); // color x intensity
  u.poolN ??= uniform(0);
  u.carA ??= uniformArray(Array.from({ length: CARS }, () => new THREE.Vector4(0, -1e6, 0, 0)), 'vec4'); // x, y, z, intensity
  u.carB ??= uniformArray(Array.from({ length: CARS }, () => new THREE.Vector4()), 'vec4'); // forward x, z
  u.carN ??= uniform(0);
  u.poolGain ??= uniform(1);
}

// light from the lamps at world point p with normal N (1 at the foot of a 9 m pole for a unit lamp)
export function poolLight(u, p, N) {
  const E = vec3(0).toVar();
  If(u.poolN.greaterThan(0.5), () => {
    Loop({ start: int(0), end: int(u.poolN), type: 'int' }, ({ i }) => {
      const A = u.poolA.element(i), B = u.poolB.element(i);
      const d = A.xyz.sub(p);
      const r2 = max(dot(d, d), 1);
      const horiz = sqrt(d.x.mul(d.x).add(d.z.mul(d.z)));
      const cosN = max(dot(N, d.div(sqrt(r2))), 0);
      E.addAssign(B.rgb.mul(cosN.mul(81).div(r2)).mul(smoothstep(A.w, A.w.mul(0.55), horiz)));
    });
  });
  return E.mul(u.poolGain);
}

// headlights on the pavement at p: a widening trapezoid ahead of each vehicle, bright near, ~70 m reach (lane 1:
// low beams light ~40-60 m; grazing asphalt stays dim)
export function headLight(u, p) {
  const E = vec3(0).toVar();
  If(u.carN.greaterThan(0.5), () => {
    Loop({ start: int(0), end: int(u.carN), type: 'int' }, ({ i }) => {
      const A = u.carA.element(i), B = u.carB.element(i);
      const rel = p.xz.sub(A.xz), f = B.xy, rgt = vec2(f.y.negate(), f.x);
      const along = dot(rel, f), lat = dot(rel, rgt);
      const half = along.mul(0.17).add(1.2);
      const beam = smoothstep(half, half.mul(0.6), abs(lat)).mul(smoothstep(0.5, 3, along)).mul(smoothstep(72, 45, along));
      E.addAssign(vec3(1.0, 0.93, 0.8).mul(beam.mul(A.w).div(along.div(14).pow(2).add(1))));
    });
  });
  return E.mul(u.poolGain);
}

// add lamp light to a shaded color s (display units) on a surface of albedo a
// (written as s + (1 - s)(1 - exp(-E a)) so that with no lamps it returns s bit for bit)
// (grade 1: s is radiance and the lamp light simply adds; the grade pass's shoulder does the rest)
export function addLamps(s, E, a) { return select(gradeU.greaterThan(0.5), s.add(E.mul(a)), s.add(float(1).sub(s).mul(float(1).sub(exp(E.mul(a).negate()))))); }
