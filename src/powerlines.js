// A rural power line along Highway 1 (docs/research/landcover/02-farmyards-lines.md): SaskPower distribution poles,
// 40-45 ft wood (we draw 12.5 m above ground) about 90 m apart, a wooden crossarm with three conductors that sag
// between poles. A field like everything else: pole k sits at z = k * span along the road, at a fixed offset from
// the centerline (the right-of-way edge, AUTO: no measured offset for Hwy 1). Camera-following over +-2.7 km.
// Wires are ribbons with a minimum on-screen width so they stay one pixel at range instead of breaking up.
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, uint, int, floor, mix, max, normalize, cross, length, positionLocal, instanceIndex,
  vertexIndex, cameraPosition, color, Fn, select, positionWorld, varying, positionGeometry, attributeArray, storage,
} from 'three/tsl';
import { shade } from './light.js';
import { roadCenterXcpu, groundYcpu, roadOffCpu } from './road.js';
import { hash2 } from './noise.js';

const NPOLES = 60;
const SEG = 10; // segments per wire per span
const ARM = 1.25; // m, outer conductors from the pole
const H = 12.5; // m above ground

// Pole bases come from the CPU twins (one record per pole, refreshed in follow): the shaders carry no ground or road
// function, which kept three small materials among the slowest to compile (~0.6 s of a shared-shading reload).
export function createPowerLines(u) {
  const group = new THREE.Group();
  const A0 = attributeArray(NPOLES + 1, 'vec4'), A1 = attributeArray(NPOLES + 1, 'vec4');
  const S0 = storage(A0.value, 'vec4', NPOLES + 1).toReadOnly(), S1 = storage(A1.value, 'vec4', NPOLES + 1).toReadOnly();
  const baseOf = (i) => S0.element(i).xyz; // (x, ground y, z), tint
  const extra = (i) => S1.element(i); // lean x, lean z
  const wood = color(0x6b5a48);

  // poles: a tapered cylinder template, raised to the pole base; a slight lean per pole
  const poleMat = new THREE.MeshBasicNodeMaterial();
  {
    const b = baseOf(instanceIndex);
    const lean = extra(instanceIndex).xy;
    const y = positionLocal.y.add(H / 2);
    poleMat.positionNode = b.add(vec3(positionLocal.x.add(lean.x.mul(y)), y, positionLocal.z.add(lean.y.mul(y))));
    // shade at positionWorld: a vertex-stage position here would rebuild the pole base (terrain, road curve) per pixel
    const vTint = varying(S0.element(instanceIndex).w);
    poleMat.colorNode = Fn(() => shade(u, wood.mul(vTint), normalize(vec3(positionGeometry.x, 0.2, positionGeometry.z)), positionWorld))();
  }
  const poleGeo = new THREE.CylinderGeometry(0.13, 0.17, H, 7, 1, true);
  const poles = new THREE.Mesh(poleGeo, poleMat);

  // crossarms: a box across the road direction near the top
  const armMat = new THREE.MeshBasicNodeMaterial();
  {
    const b = baseOf(instanceIndex);
    armMat.positionNode = b.add(vec3(0, H - 0.45, 0)).add(positionLocal);
    armMat.colorNode = Fn(() => shade(u, wood.mul(0.9), vec3(0, 1, 0), positionWorld))();
  }
  const armGeo = new THREE.BoxGeometry(ARM * 2 + 0.3, 0.11, 0.11);
  const arms = new THREE.Mesh(armGeo, armMat);

  // wires: instance = span (pole k to k+1); per span 3 conductors x SEG segments x 2 sides
  const wireMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  {
    const a = baseOf(instanceIndex), b2 = baseOf(instanceIndex.add(1));
    const vid = vertexIndex.toUint();
    const w = vid.div(uint((SEG + 1) * 2));
    const r = vid.mod(uint((SEG + 1) * 2));
    const t = float(r.div(uint(2))).div(SEG);
    const sideW = float(r.mod(uint(2))).mul(2).sub(1);
    const off = float(w).sub(1).mul(ARM); // -ARM, 0 (the middle one rides higher on a pin), +ARM
    const lift = select(w.equal(uint(1)), float(0.45), float(0));
    const pA = a.add(vec3(off, H - 0.3, 0).add(vec3(0, lift, 0)));
    const pB = b2.add(vec3(off, H - 0.3, 0).add(vec3(0, lift, 0)));
    const sag = u.poleSpan.mul(0.016); // ~1.4 m at 90 m
    const p = mix(pA, pB, t).sub(vec3(0, sag.mul(t).mul(float(1).sub(t)).mul(4), 0));
    const tangent = normalize(pB.sub(pA));
    const toCam = cameraPosition.sub(p);
    const perp = normalize(cross(tangent, toCam));
    const wid = max(float(0.012), length(toCam).mul(0.00035));
    wireMat.positionNode = p.add(perp.mul(sideW.mul(wid)));
    wireMat.colorNode = Fn(() => shade(u, vec3(0.05, 0.05, 0.055), vec3(0, 1, 0), positionWorld))();
  }
  const wirePos = new Float32Array(3 * (SEG + 1) * 2 * 3);
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePos, 3));
  const idx = [];
  for (let w = 0; w < 3; w++) for (let s = 0; s < SEG; s++) {
    const i = w * (SEG + 1) * 2 + s * 2;
    idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  }
  wireGeo.setIndex(idx);
  const wires = new THREE.Mesh(wireGeo, wireMat);

  for (const m of [poles, arms, wires]) { m.frustumCulled = false; m.count = NPOLES; group.add(m); }
  wires.count = NPOLES - 1;
  poles.name = 'power-poles'; arms.name = 'power-arms'; wires.name = 'power-wires';

  const U32 = 4294967296;
  function follow(camera, p) {
    group.visible = p.powerLines > 0.5 && p.road > 0.5;
    if (!group.visible) return;
    const k0 = Math.round(Math.floor(camera.position.z / p.poleSpan) - NPOLES / 2);
    const a0 = A0.value.array, a1 = A1.value.array, off = roadOffCpu(p) + p.poleOffset;
    for (let i = 0; i <= NPOLES; i++) {
      const k = k0 + i, h = (j) => hash2(p.seed + 7001 + j, k, 3) / U32;
      const z = k * p.poleSpan + (h(1) - 0.5) * 4; // a little irregular, as set by hand
      const x = roadCenterXcpu(p, z) + off;
      a0[i * 4] = x; a0[i * 4 + 1] = groundYcpu(p, x, z); a0[i * 4 + 2] = z; a0[i * 4 + 3] = 0.8 + 0.3 * h(2);
      a1[i * 4] = (h(3) - 0.5) * 0.012; a1[i * 4 + 1] = (h(4) - 0.5) * 0.012;
    }
    A0.value.needsUpdate = true; A1.value.needsUpdate = true;
  }
  function dispose() { for (const m of [poles, arms, wires]) { m.geometry.dispose(); m.material.dispose(); } }
  return { group, follow, dispose };
}
