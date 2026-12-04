// A rural power line along Highway 1 (docs/research/powerlines/01-look.md; landcover/02-farmyards-lines.md): SaskPower
// 25 kV three-phase distribution on wood poles. A 40 or 45 ft pole set 6-6.5 ft deep stands 10.4 or 11.7 m, class 4: 0.17 m
// round at the top, 0.27 m at the ground. Most are decades old and weathered silver-gray, some mid brown-gray, a few new
// dark brown; old ones show vertical checks, and every one a dark stained foot. A 9-10 ft wood arm (0.15 m square) with
// a pin insulator at each end and one on the pole top (44 in phase spacing), two galvanized braces under it, and the
// neutral on a spool 1.2 m below. Spans 90 m +-15%, each with its own sag (0.010 +- 0.002 of the span; the thinner
// neutral a little more). A field like everything else: pole k near z = k * span, at a fixed offset from the centerline
// (the right-of-way edge, AUTO: no measured offset for Hwy 1). Camera-following over +-2.7 km. Wires are ribbons at
// least a pixel wide, faded by their real width's share of it, so they thin out with distance instead of breaking up.
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  float, vec2, vec3, uint, int, floor, mix, max, min, normalize, cross, length, instanceIndex, atan, abs, fract, smoothstep, attribute,
  vertexIndex, cameraPosition, color, Fn, select, positionWorld, varying, positionGeometry, attributeArray, storage, sin,
} from 'three/tsl';
import { shade } from './light.js';
import { roadCenterXcpu, groundYcpu, roadOffCpu } from './road.js';
import { hash2 } from './noise.js';
import { gnoiseNode } from './noise-gpu.js';
import { yardOfCpu, Q, YARD } from './landcover.js';

const NPOLES = 60;
const SEG = 10; // segments per wire per span
const ARM = 1.12; // m, outer conductors from the pole (44 in)
const TOP = 0.5; // m, pole top above the arm's center
// conductor attachment points relative to the arm's center: two arm pins, the pole-top pin, the neutral spool
const WIRES = [[-ARM, 0.255], [0, TOP + 0.18], [ARM, 0.255], [0, -1.0]];

// a merged template with a kind per vertex: 0 insulator, 1 brace, 2 spool
function hardwareGeometry() {
  const parts = [];
  const add = (g, kind) => { g.setAttribute('kind', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(kind), 1)); parts.push(g.toNonIndexed()); };
  for (const [x, y] of [[-ARM, 0.075 + 0.09], [0, TOP + 0.09], [ARM, 0.075 + 0.09]]) add(new THREE.CylinderGeometry(0.05, 0.075, 0.18, 8).translate(x, y, 0), 0);
  for (const s of [-1, 1]) { // flat braces from the arm's underside at +-0.6 m to the pole 0.6 m down
    const b = new THREE.BoxGeometry(0.032, 0.85, 0.008).rotateZ(s * Math.atan2(0.6, 0.6)).translate(s * 0.3, -0.075 - 0.3, 0.08);
    add(b, 1);
  }
  add(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 8).rotateZ(Math.PI / 2).translate(0, -1.0, -0.16), 2);
  return mergeGeometries(parts);
}

// Pole bases come from the CPU twins (one record per pole, refreshed in follow): the shaders carry no ground or road
// function, which kept three small materials among the slowest to compile (~0.6 s of a shared-shading reload).
export function createPowerLines(u) {
  const group = new THREE.Group();
  const A0 = attributeArray(NPOLES + 1, 'vec4'), A1 = attributeArray(NPOLES + 1, 'vec4'), A2 = attributeArray(NPOLES + 1, 'vec4');
  const S0 = storage(A0.value, 'vec4', NPOLES + 1).toReadOnly(), S1 = storage(A1.value, 'vec4', NPOLES + 1).toReadOnly();
  const baseOf = (i) => S0.element(i).xyz; // (x, ground y, z), weathering class * 10 + tint
  const extra = (i) => S1.element(i); // lean x, lean z, height above ground, this span's sag (share of its length)
  const armC = (i) => baseOf(i).add(vec3(0, extra(i).z.sub(TOP), 0));
  // weathering (UNVERIFIED shares and colors, research 2): new dark brown, mid brown-gray, old silver-gray
  const woodOf = (cls) => select(cls.lessThan(0.5), color(0x5a4636), select(cls.lessThan(1.5), color(0x6e6155), color(0x656159)));

  // poles: a tapered cylinder template (unit height), raised to the pole base and stretched to its height; a slight lean
  const poleMat = new THREE.MeshBasicNodeMaterial();
  {
    const b = baseOf(instanceIndex), e = extra(instanceIndex);
    const y = positionGeometry.y.add(0.5).mul(e.z);
    poleMat.positionNode = b.add(vec3(positionGeometry.x.add(e.x.mul(y)), y, positionGeometry.z.add(e.y.mul(y))));
    // shade at positionWorld: a vertex-stage position here would rebuild the pole base (terrain, road curve) per pixel
    const w = S0.element(instanceIndex).w;
    const vCls = varying(floor(w.div(10))), vTint = varying(w.mod(10)), vY = varying(y), vSeed = varying(w.mul(7.31));
    poleMat.colorNode = Fn(() => {
      // vertical checks on weathered wood (3 per pole, 1-3 cm, wandering a little), a stained foot to ~0.5 m
      const ang = atan(positionGeometry.z, positionGeometry.x).div(Math.PI * 2).mul(3).add(vSeed).add(sin(vY.mul(1.3)).mul(0.03));
      const chk = smoothstep(0.03, 0.01, abs(fract(ang).sub(0.5))).mul(step01(vCls)).mul(smoothstep(0.3, 1.2, vY));
      const grain = gnoiseNode(int(17), vec2(ang.mul(9), vY.mul(0.4))).mul(0.12).add(1); // weathered grain along the pole
      const c = woodOf(vCls).mul(vTint).mul(grain).mul(float(1).sub(chk.mul(0.45))).mul(mix(0.55, 1, smoothstep(0.25, 0.6, vY)));
      return shade(u, c, normalize(vec3(positionGeometry.x, 0.2, positionGeometry.z)), positionWorld);
    })();
  }
  const step01 = (cls) => min(cls, 1);
  const poleGeo = new THREE.CylinderGeometry(0.085, 0.135, 1, 12, 1, true);
  const poles = new THREE.Mesh(poleGeo, poleMat);

  // crossarms: a 9.5 ft wood arm across the road, 0.5 m under the pole top
  const armMat = new THREE.MeshBasicNodeMaterial();
  {
    armMat.positionNode = armC(instanceIndex).add(positionGeometry);
    const w = S0.element(instanceIndex).w;
    const vC = varying(woodOf(floor(w.div(10))).mul(w.mod(10)).mul(0.9));
    armMat.colorNode = Fn(() => shade(u, vC, vec3(0, 1, 0), positionWorld))();
  }
  const armGeo = new THREE.BoxGeometry(2.9, 0.15, 0.15);
  const arms = new THREE.Mesh(armGeo, armMat);

  // hardware: gray porcelain pin insulators (a few brown-glazed), galvanized braces, the neutral's spool
  const hwMat = new THREE.MeshBasicNodeMaterial();
  {
    hwMat.positionNode = armC(instanceIndex).add(positionGeometry);
    const kind = attribute('kind', 'float');
    const brown = fract(S0.element(instanceIndex).w.mul(3.7)).lessThan(0.25);
    const vC = varying(select(kind.lessThan(0.5), select(brown, color(0x5b3a26), color(0x9a9a94)), select(kind.lessThan(1.5), color(0x8e908e), color(0x9a9a94))));
    hwMat.colorNode = Fn(() => shade(u, vC, normalize(vec3(positionGeometry.x.sign().mul(0.3), 1, 0.3)), positionWorld))();
  }
  const hwGeo = hardwareGeometry();
  const hardware = new THREE.Mesh(hwGeo, hwMat);

  // wires: instance = span (pole k to k+1); per span 4 conductors x SEG segments x 2 sides
  const wireMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false });
  {
    const a = armC(instanceIndex), b2 = armC(instanceIndex.add(1));
    const vid = vertexIndex.toUint();
    const w = vid.div(uint((SEG + 1) * 2));
    const r = vid.mod(uint((SEG + 1) * 2));
    const t = float(r.div(uint(2))).div(SEG);
    const sideW = float(r.mod(uint(2))).mul(2).sub(1);
    const pick = (k) => select(w.equal(uint(0)), float(WIRES[0][k]), select(w.equal(uint(1)), float(WIRES[1][k]), select(w.equal(uint(2)), float(WIRES[2][k]), float(WIRES[3][k]))));
    const neutral = w.equal(uint(3));
    const at = vec3(pick(0), pick(1), select(neutral, float(-0.16), float(0)));
    const pA = a.add(at), pB = b2.add(at);
    const span = length(pB.xz.sub(pA.xz));
    const sag = span.mul(extra(instanceIndex).w).mul(select(neutral, float(1.15), float(1)));
    const p = mix(pA, pB, t).sub(vec3(0, sag.mul(t).mul(float(1).sub(t)).mul(4), 0));
    const tangent = normalize(pB.sub(pA));
    const toCam = cameraPosition.sub(p);
    const perp = normalize(cross(tangent, toCam));
    // 3/0 ACSR 12.7 mm, the neutral ~6.6 mm; drawn at least ~1 px (0.36 mrad) wide, its coverage the real share of that
    const real = select(neutral, float(0.0033), float(0.0063));
    const wid = max(real, length(toCam).mul(0.00018));
    wireMat.positionNode = p.add(perp.mul(sideW.mul(wid)));
    const vCov = varying(real.div(wid));
    // weathered aluminum, dark gray: against the sky it reads darker than the sky, as in photos (UNVERIFIED albedo)
    wireMat.colorNode = Fn(() => shade(u, vec3(0.1, 0.1, 0.105), normalize(cameraPosition.sub(positionWorld).add(vec3(0, length(cameraPosition.sub(positionWorld)), 0))), positionWorld))();
    wireMat.opacityNode = min(vCov.mul(1.4), 1);
  }
  const wirePos = new Float32Array(WIRES.length * (SEG + 1) * 2 * 3);
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePos, 3));
  const idx = [];
  for (let w = 0; w < WIRES.length; w++) for (let s = 0; s < SEG; s++) {
    const i = w * (SEG + 1) * 2 + s * 2;
    idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
  }
  wireGeo.setIndex(idx);
  const wires = new THREE.Mesh(wireGeo, wireMat);

  // pole-top transformers (research powerlines/01: a 25-50 kVA gray can ~0.8 m tall, 0.5 m across, ~0.5 m under the
  // arm hardware): one on the pole nearest each farmyard within 800 m of the line, hung on the field side
  const S2 = storage(A2.value, 'vec4', NPOLES + 1).toReadOnly();
  const xfMat = new THREE.MeshBasicNodeMaterial();
  {
    const f = S2.element(instanceIndex); // (on, side, 0, 0)
    xfMat.positionNode = select(f.x.greaterThan(0.5), armC(instanceIndex).add(vec3(positionGeometry.x.mul(f.y), positionGeometry.y, positionGeometry.z)), vec3(0, -1e5, 0));
    const kind = attribute('kind', 'float');
    const vC = varying(select(kind.lessThan(0.5), color(0x8a8f92), select(kind.lessThan(1.5), color(0x6f7477), color(0x7a6a58))));
    xfMat.colorNode = Fn(() => shade(u, vC, normalize(vec3(positionGeometry.x.mul(f.y), 0.4, positionGeometry.z)), positionWorld))();
  }
  const xfGeo = (() => {
    const parts = [];
    const add = (g, kind) => { g.setAttribute('kind', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(kind), 1)); parts.push(g.toNonIndexed()); };
    add(new THREE.CylinderGeometry(0.25, 0.25, 0.8, 12).translate(0.42, -1.75, 0), 0); // the can
    add(new THREE.CylinderGeometry(0.27, 0.27, 0.05, 12).translate(0.42, -1.33, 0), 1); // its lid
    add(new THREE.BoxGeometry(0.2, 0.5, 0.08).translate(0.2, -1.75, 0), 1); // the hanger bracket to the pole
    add(new THREE.CylinderGeometry(0.035, 0.05, 0.16, 8).translate(0.42, -1.23, 0.1), 2); // primary bushing (brown)
    return mergeGeometries(parts);
  })();
  const transformers = new THREE.Mesh(xfGeo, xfMat);
  transformers.name = 'power-transformers';

  const meshes = [poles, arms, hardware, wires, transformers];
  for (const m of meshes) { m.frustumCulled = false; m.count = NPOLES; group.add(m); }
  wires.count = NPOLES - 1;
  poles.name = 'power-poles'; arms.name = 'power-arms'; hardware.name = 'power-hardware'; wires.name = 'power-wires';

  const stats = { transformers: [] }; // pole (x, z) of each transformer in range
  const U32 = 4294967296;
  function follow(camera, p) {
    group.visible = p.powerLines > 0.5 && p.road > 0.5;
    if (!group.visible) return;
    const k0 = Math.round(Math.floor(camera.position.z / p.poleSpan) - NPOLES / 2);
    const a0 = A0.value.array, a1 = A1.value.array, off = roadOffCpu(p) + p.poleOffset;
    for (let i = 0; i <= NPOLES; i++) {
      const k = k0 + i, h = (j) => hash2(p.seed + 7001 + j, k, 3) / U32;
      const z = k * p.poleSpan + (h(1) - 0.5) * 0.16 * p.poleSpan; // spans ~ +-15%, as clearance and terrain set them
      const x = roadCenterXcpu(p, z) + off;
      const age = h(5), cls = age < 0.15 ? 0 : age < 0.5 ? 1 : 2; // new 15%, mid 35%, old 50% (UNVERIFIED)
      a0[i * 4] = x; a0[i * 4 + 1] = groundYcpu(p, x, z); a0[i * 4 + 2] = z; a0[i * 4 + 3] = cls * 10 + 0.88 + 0.22 * h(2);
      a1[i * 4] = (h(3) - 0.5) * 0.012; a1[i * 4 + 1] = (h(4) - 0.5) * 0.012;
      a1[i * 4 + 2] = h(6) < 0.6 ? 10.4 : 11.7; a1[i * 4 + 3] = 0.008 + 0.004 * h(7);
    }
    // the pole nearest each farmyard within 800 m of the line takes a transformer, on the yard's side
    const a2 = A2.value.array; a2.fill(0); stats.transformers = [];
    const z0 = k0 * p.poleSpan, z1 = (k0 + NPOLES) * p.poleSpan, xl = roadCenterXcpu(p, camera.position.z) + off;
    for (let qi = Math.floor((xl - 800) / Q); qi <= Math.floor((xl + 800) / Q); qi++) {
      for (let qj = Math.floor(z0 / Q); qj <= Math.floor(z1 / Q); qj++) {
        const y = yardOfCpu(p, qi, qj);
        if (!y) continue;
        const lcx = y.ox + (y.sx * YARD) / 2, lcz = y.oz + (y.sz * YARD) / 2;
        let bi = -1, bd = 1e9;
        for (let i = 0; i <= NPOLES; i++) { const d = Math.abs(a0[i * 4 + 2] - lcz); if (d < bd) { bd = d; bi = i; } }
        if (bi < 0 || bd > p.poleSpan || Math.abs(lcx - a0[bi * 4]) > 800) continue;
        a2[bi * 4] = 1; a2[bi * 4 + 1] = Math.sign(lcx - a0[bi * 4]) || 1;
        stats.transformers.push([Math.round(a0[bi * 4]), Math.round(a0[bi * 4 + 2])]);
      }
    }
    A0.value.needsUpdate = true; A1.value.needsUpdate = true; A2.value.needsUpdate = true;
  }
  function dispose() { for (const m of meshes) { m.geometry.dispose(); m.material.dispose(); } }
  return { group, follow, dispose, stats };
}
