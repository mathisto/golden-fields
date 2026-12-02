// Hay (docs/research/legumes/SYNTHESIS.md; lane 2 sizes, lane 3 recipe): in July a forage field is grazed, standing,
// cut into windrows, or baled (landcover.js hay state). The far shell draws the stubble and the windrow stripes; this
// adds what stands up from them.
//   windrows  near the camera, a ribbon per windrow segment (vertex-built from a camera-following grid in both
//             directions; a segment draws only inside a windrowed field running its way): 1.5 m wide, ~0.35 m high,
//             a lumpy crest, stalk streaks along the row; they sink into the shell toward the grid's edge
//   bales     net-wrapped round bales on the old windrow lines of baled fields, one every ~90-150 m along a line,
//             axis across the line (the baler drops them behind it), placed on the CPU like the farmyards, with a
//             soft blob shadow; visible for kilometers, as they are on the prairie
// Sizes: bales 1.5-1.8 m across and 1.2-1.8 m wide (lane 2, SNIPPET); windrow width and height UNVERIFIED.
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, uint, int, sin, cos, mix, max, min, abs, normalize, length, smoothstep, select, step, fract,
  hash, vertexIndex, instanceIndex, varying, color, Fn, cameraPosition, positionWorld, positionGeometry, normalLocal,
  floor, dot, dFdx, dFdy, clamp, atan, storage, attributeArray,
} from 'three/tsl';
import { shade } from './light.js';
import { palette } from './palette.js';
import { fieldAt, fieldsOfQuarterCpu, Q, HAY, WINDROW, PASTURE } from './landcover.js';
import { gnoiseNode } from './noise-gpu.js';
import { hash2 } from './noise.js';
import { groundYcpu } from './road.js';

const U32 = 4294967296;
const SEG = 1; // m per windrow segment (lumps along the row need it)
const NL = 34, NS = 300; // lines and segments per direction (~150 m around the camera)
const XS = 5; // cross-section points
const BALE_R = 4000; // m, bale range
const BALE_CAP = 8192;

export function createHay(u, groundH) {
  const group = new THREE.Group();

  // ---------- windrows ----------
  const wMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  {
    const inst = instanceIndex;
    const o = inst.div(uint(NL * NS)); // 0: rows run along x (ns = 0), 1: along z
    const rest = inst.mod(uint(NL * NS));
    const k = int(rest.div(uint(NS))), j = int(rest.mod(uint(NS)));
    const alongX = o.equal(uint(0));
    const camA = select(alongX, cameraPosition.x, cameraPosition.z), camC = select(alongX, cameraPosition.z, cameraPosition.x);
    const c = float(int(floor(camC.div(WINDROW))).add(k).sub(NL / 2)).add(0.5).mul(WINDROW); // windrow centerline
    const a0 = float(int(floor(camA.div(SEG))).add(j).sub(NS / 2)).mul(SEG);
    const vid = vertexIndex.toUint();
    const end = float(vid.div(uint(XS))); // 0 or 1: segment start, end
    const xi = vid.mod(uint(XS));
    const uX = float(xi).div(XS - 1).mul(2).sub(1); // -1..1 across
    const a = a0.add(end.mul(SEG));
    const toXZ = (along, across) => select(alongX, vec2(along, across), vec2(across, along));
    const mid = toXZ(a0.add(SEG / 2), c);
    const f = fieldAt(u, mid);
    const want = select(alongX, float(0), float(1));
    const alive = f.crop.equal(float(PASTURE)).and(f.hay.equal(float(HAY.windrows))).and(f.ns.equal(want))
      .and(f.edge.greaterThan(10)).and(u.hay.greaterThan(0.5));
    // a windrow wanders a little and its crest is lumpy (rake and swather), all from noise along the row
    const n1 = gnoiseNode(int(811).add(k.mul(7)), vec2(a.div(6), c.mul(0.13)));
    const n2 = gnoiseNode(int(823), vec2(a.div(1.7), c.mul(0.29)));
    const wob = n1.mul(0.25);
    const halfW = float(0.9).mul(float(1).add(n2.mul(0.15)));
    const dist = length(mid.sub(cameraPosition.xz));
    const sink = float(1).sub(smoothstep(110, 150, dist));
    const hgt = float(0.45).mul(float(1).add(n1.mul(0.25)).add(n2.mul(0.3))).mul(sink);
    const prof = max(float(1).sub(uX.mul(uX)), 0).pow(0.6);
    const xz = toXZ(a, c.add(wob).add(uX.mul(halfW)));
    const y = groundH(xz).add(prof.mul(hgt));
    wMat.positionNode = select(alive, vec3(xz.x, y, xz.y), vec3(0, -10000, 0));
    // normal from the profile's slope across the row
    const slope = uX.negate().mul(1.2).mul(hgt).div(halfW).mul(float(1).sub(uX.mul(uX)).max(0.05).pow(-0.4));
    const acrossDir = select(alongX, vec3(0, 0, 1), vec3(1, 0, 0));
    const vN = varying(normalize(vec3(0, 1, 0).sub(acrossDir.mul(slope))));
    const vAlong = varying(a), vAcross = varying(uX.mul(halfW)), vSeed = varying(float(k)), vHalf = varying(halfW);
    const cW = color(palette.hayWindrow);
    wMat.colorNode = Fn(() => {
      const N0 = normalize(vN);
      const N = select(dot(N0, cameraPosition.sub(positionWorld)).lessThan(0), N0.negate(), N0);
      // cut hay lies in clumps of stalks along the row: anisotropic noise (long along the row), fine streaks that
      // fade once sub-pixel, sun-bleached on top, darker at the feet where it sits on the stubble
      const s = vAcross.mul(40).add(vSeed.mul(3.1));
      const fw = abs(dFdx(s)).add(abs(dFdy(s)));
      const streak = hash(uint(int(floor(s)).add(10000))).sub(0.5).mul(float(1).sub(clamp(fw, 0, 1))).mul(0.18);
      const clump = gnoiseNode(int(829), vec2(vAlong.div(0.35), vAcross.mul(5))).mul(0.6)
        .add(gnoiseNode(int(831), vec2(vAlong.div(1.3), vAcross.mul(1.5))).mul(0.4));
      const dry = mix(0.8, 1.15, clump.mul(0.5).add(0.5));
      const bleach = smoothstep(0.6, 1, N0.y).mul(0.25);
      const foot = mix(0.72, 1, smoothstep(1, 0.55, abs(vAcross).div(vHalf)));
      const c = cW.mul(dry).mul(float(1).add(streak)).mul(float(1).add(bleach)).mul(foot);
      return shade(u, c, N, positionWorld, { translucent: 0.15 });
    })();
    // ragged feet: loose stalks thin out toward the edges
    wMat.opacityNode = Fn(() => {
      const rag = gnoiseNode(int(839), vec2(vAlong.mul(2.3), vSeed)).mul(0.5).add(0.5);
      return step(abs(vAcross).div(vHalf), mix(0.72, 1.02, rag));
    })();
    wMat.alphaTest = 0.5;
  }
  const wGeo = new THREE.BufferGeometry();
  wGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(2 * XS * 3), 3));
  {
    const idx = [];
    for (let i = 0; i < XS - 1; i++) idx.push(i, i + XS, i + 1, i + 1, i + XS, i + XS + 1);
    wGeo.setIndex(idx);
  }
  const windrows = new THREE.Mesh(wGeo, wMat);
  windrows.name = 'hay-windrows';
  windrows.frustumCulled = false;
  windrows.count = 2 * NL * NS;
  group.add(windrows);

  // ---------- bales (CPU records: rec0 x, y, z, yaw; rec1 width, radius, weather, seed) ----------
  const A0 = attributeArray(BALE_CAP, 'vec4'), A1 = attributeArray(BALE_CAP, 'vec4');
  const R0 = storage(A0.value, 'vec4', BALE_CAP).toReadOnly(), R1 = storage(A1.value, 'vec4', BALE_CAP).toReadOnly();
  const r0 = R0.element(instanceIndex), r1 = R1.element(instanceIndex);
  const yaw = r0.w, cy = cos(yaw), sy = sin(yaw);
  const rot = (v) => vec3(v.x.mul(cy).add(v.z.mul(sy)), v.y, v.z.mul(cy).sub(v.x.mul(sy)));
  const bMat = new THREE.MeshBasicNodeMaterial();
  {
    // template: a unit cylinder, axis along x (-0.5..0.5), radius 1
    const lp = positionGeometry.mul(vec3(r1.x, r1.y, r1.y));
    bMat.positionNode = r0.xyz.add(rot(lp));
    const nl = normalLocal;
    const vN = varying(normalize(rot(nl)));
    const vL = varying(positionGeometry), vNL = varying(nl), vB = varying(r1); // the template, not the displaced position
    const cHay = color(palette.hayBale), cNet = color(palette.baleNet);
    bMat.colorNode = Fn(() => {
      const width = vB.x, R = vB.y, weather = vB.z, seed = vB.w;
      const cap = step(0.5, abs(vNL.x));
      const ang = atan(vL.z, vL.y);
      const rr = length(vL.yz);
      // rolled hay: fine streaks around the barrel; on the caps a spiral
      const streak = gnoiseNode(int(911), vec2(vL.x.mul(width).mul(14), ang.mul(2.5).add(seed))).mul(0.12);
      const sp = fract(rr.mul(R).div(0.07).add(ang.div(6.2832)));
      const fwS = abs(dFdx(rr)).add(abs(dFdy(rr))).mul(R).div(0.07);
      const spiral = smoothstep(0.35, 0.5, abs(sp.sub(0.5))).mul(float(1).sub(clamp(fwS, 0, 1))).mul(0.25);
      // net wrap on the barrel: a diamond mesh ~12 cm, averaged to a light veil once sub-pixel
      const ua = vL.x.mul(width).div(0.12), va = ang.mul(R).div(0.12);
      const fwN = abs(dFdx(ua)).add(abs(dFdy(ua))).add(abs(dFdx(va))).add(abs(dFdy(va)));
      const g1 = abs(fract(ua.add(va)).sub(0.5)), g2 = abs(fract(ua.sub(va)).sub(0.5));
      const line = smoothstep(0.42, 0.47, max(g1, g2));
      const net = mix(line, float(0.18), clamp(fwN.sub(0.5), 0, 1)).mul(float(1).sub(cap)).mul(0.8);
      const base = mix(cHay, cHay.mul(vec3(0.82, 0.84, 0.88)), weather).mul(float(1).add(streak)).mul(float(1).sub(spiral.mul(cap)));
      // contact: the underside sits in its own shadow
      const ao = mix(0.45, 1, smoothstep(-0.9, 0.1, vL.y));
      const col = mix(base, cNet, net).mul(ao);
      // rounded shoulders: bend the normal toward the axis near the caps
      const N = normalize(vN);
      return shade(u, col, N, positionWorld);
    })();
  }
  const bGeo = new THREE.CylinderGeometry(1, 1, 1, 24, 1, false);
  bGeo.rotateZ(Math.PI / 2);
  const bales = new THREE.Mesh(bGeo, bMat);
  bales.name = 'hay-bales';
  bales.frustumCulled = false;
  bales.count = 0;
  group.add(bales);

  // blob shadows, pushed away from the sun and stretched along it
  const sMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  {
    const sd = u.sunDir.xz.negate();
    const sdl = max(length(sd), 1e-3);
    const dir = sd.div(sdl);
    const L = clamp(r1.y.mul(2).mul(sdl).div(max(u.sunDir.y, 0.05)), 1.2, 9); // shadow length on the ground
    const q = positionGeometry; // plane template [-0.5, 0.5]^2 in x, z
    const along = vec3(dir.x, 0, dir.y), across = vec3(dir.y.negate(), 0, dir.x);
    const ctr = r0.xyz.sub(vec3(0, r1.y.sub(0.05), 0)).add(along.mul(L.mul(0.5).sub(0.4)));
    sMat.positionNode = ctr.add(along.mul(q.z.mul(L.add(1.2)))).add(across.mul(q.x.mul(r1.x.add(0.6)))).add(vec3(0, 0.1, 0));
    const vQ = varying(vec2(q.x, q.z));
    sMat.colorNode = vec3(0, 0, 0);
    sMat.opacityNode = Fn(() => {
      const d = length(vQ.mul(2));
      return smoothstep(1, 0.6, d).mul(0.5).mul(max(u.sunDir.y, 0).mul(2).min(1));
    })();
  }
  const plane = new THREE.PlaneGeometry(1, 1);
  plane.rotateX(-Math.PI / 2);
  const shadows = new THREE.Mesh(plane, sMat);
  shadows.name = 'hay-bale-shadows';
  shadows.renderOrder = 1;
  shadows.frustumCulled = false;
  shadows.count = 0;
  group.add(shadows);

  let key = '';
  const stats = { bales: 0, fields: 0 };
  function follow(camera, p) {
    const cx = Math.round(camera.position.x / 200) * 200, cz = Math.round(camera.position.z / 200) * 200;
    const kk = [cx, cz, p.seed, p.cropMix, p.hay, p.hillAmp, p.hillWavelength, p.road, p.roadDivided].join('|');
    if (kk === key) return;
    key = kk;
    let n = 0, fields = 0;
    const a0 = A0.value.array, a1 = A1.value.array;
    if (p.hay > 0.5) {
      const q0 = Math.floor((cx - BALE_R) / Q), q1 = Math.floor((cx + BALE_R) / Q);
      const s0 = Math.floor((cz - BALE_R) / Q), s1 = Math.floor((cz + BALE_R) / Q);
      for (let qi = q0; qi <= q1; qi++) for (let qj = s0; qj <= s1; qj++) {
        for (const f of fieldsOfQuarterCpu(p, qi, qj)) {
          if (f.crop !== PASTURE || f.hay !== HAY.baled) continue;
          const fx = (f.x0 + f.x1) / 2, fz = (f.z0 + f.z1) / 2;
          if (Math.hypot(fx - cx, fz - cz) > BALE_R + Q) continue;
          fields++;
          // lines across the field; positions along each line from a per-line hash
          const alongX = f.ns === 0; // ns 0: windrows run along x at constant z
          const c0 = alongX ? f.z0 : f.x0, c1 = alongX ? f.z1 : f.x1;
          const b0 = (alongX ? f.x0 : f.z0) + 12, b1 = (alongX ? f.x1 : f.z1) - 12;
          for (let li = Math.ceil((c0 + 12) / WINDROW - 0.5); (li + 0.5) * WINDROW < c1 - 12; li++) {
            const c = (li + 0.5) * WINDROW;
            const rh = (s) => hash2(f.id % 1000003, li, s) / U32;
            let along = b0 + rh(1) * 110;
            for (let s = 2; along < b1 && n < BALE_CAP; s++) {
              const x = alongX ? along : c, z = alongX ? c : along;
              if (Math.hypot(x - cx, z - cz) < BALE_R) {
                const R = 0.78 + 0.1 * rh(s * 3);
                const W = 1.25 + 0.3 * rh(s * 3 + 1);
                a0[n * 4] = x; a0[n * 4 + 1] = groundYcpu(p, x, z) + R - 0.06; a0[n * 4 + 2] = z;
                // axis across the line (the template's axis is x): rows along x need the axis along z
                a0[n * 4 + 3] = (alongX ? Math.PI / 2 : 0) + (rh(s * 3 + 2) - 0.5) * 0.35;
                a1[n * 4] = W; a1[n * 4 + 1] = R; a1[n * 4 + 2] = rh(s * 5) * 0.8; a1[n * 4 + 3] = rh(s * 7) * 6.28;
                n++;
              }
              along += 90 + rh(s * 11) * 60;
            }
          }
        }
      }
    }
    A0.value.needsUpdate = true; A1.value.needsUpdate = true;
    bales.count = shadows.count = n;
    bales.visible = shadows.visible = n > 0;
    stats.bales = n; stats.fields = fields;
  }
  function apply(p) { group.visible = p.hay > 0.5 && p.cropMix > 0; }
  function dispose() { for (const m of [windrows, bales, shadows]) { m.geometry.dispose(); m.material.dispose(); } }
  return { group, follow, apply, dispose, stats };
}
