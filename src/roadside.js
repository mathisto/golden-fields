// Fences and roadside furniture (docs/research/roadside/SYNTHESIS.md).
//   fences     around pasture and most hay fields (not cropland, not the highway frontage of crops): 60% barbed
//              wire, 4 strands at 107/79/61/42 cm on weathered wood posts 5 m apart with a heavier brace post at the
//              corners and every 400 m; 40% electric high-tensile, 2 strands on thin posts 9.75 m apart (lane 2,
//              OPENED). Posts are CPU records (no ground function in the shader), rebuilt as the camera moves;
//              wires are ribbons clamped to ~1 px whose opacity is their true coverage.
//   crossings  where a grid road meets Highway 1: a stop sign on each side road (a red octagon, a white border and
//              "STOP" drawn in our own stroke letters) and three crossroad delineators beside it (lane 1, OPENED)
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, max, min, abs, mix, select, step, smoothstep, normalize, cross, dot, length, clamp, Fn, varying,
  attributeArray, storage, instanceIndex, vertexIndex, uint, positionGeometry, positionWorld, cameraPosition,
  cameraProjectionMatrix, screenSize, fwidth, Discard, If, dFdx, dFdy,
} from 'three/tsl';
import { shade } from './light.js';
import { fieldsOfQuarterMemo, Q, PASTURE, HAY, GRID_EW, gridDistCpu } from './landcover.js';
import { groundYcpu, roadCenterXcpu, roadOffCpu } from './road.js';
import { hash2 } from './noise.js';
import { roadCouleeClearCpu, valleyClearCpu } from './valley.js';

const U32 = 4294967296;
const MAXP = 6000, MAXW = 3000, MAXS = 64;
const R_POST = 700, R_WIRE = 260;
const INSET = 2.5; // m inside the field edge (the road allowance is outside it)
const STRANDS = [[1.07, 0.79, 0.61, 0.42], [0.92, 0.55]];
const SP = [5.0, 9.75];

// Fence sides within R of (cx, cz): the one source for the posts and wires drawn here and for the wind singing in
// the wire (src/audio/scene.js). Each side is a straight run from (ax, az) to (bx, bz), or, along Highway 1, a row
// that follows the right-of-way edge (rowX(z)); type 0 barbed (4 strands), 1 electric (2).
export function fenceSidesCpu(p, cx, cz, R) {
  const out = [];
  if ((p.fences ?? 1) < 0.5) return out;
  const q0 = Math.floor((cx - R) / Q), q1 = Math.floor((cx + R) / Q), z0 = Math.floor((cz - R) / Q), z1 = Math.floor((cz + R) / Q);
  const roadOff = roadOffCpu(p);
  for (let qi = q0; qi <= q1; qi++) for (let qj = z0; qj <= z1; qj++) for (const f of fieldsOfQuarterMemo(p, qi, qj)) {
    if (f.crop !== PASTURE) continue;
    const h = (k) => hash2((f.id % 1000003) + 911, k, 3) / U32;
    if (f.hay !== HAY.pasture && h(1) > 0.6) continue; // grazed pasture always, hayland mostly
    const type = h(2) < 0.6 ? 0 : 1;
    // each side's inset: past the road allowance where it lies on a grid road, else just inside the line
    const ins = (x, z) => (p.gridRoads > 0.5 && gridDistCpu(x, z) < 3 ? 12 : INSET);
    const iW = ins(f.x0, (f.z0 + f.z1) / 2), iE = ins(f.x1, (f.z0 + f.z1) / 2), iS = ins((f.x0 + f.x1) / 2, f.z0), iN = ins((f.x0 + f.x1) / 2, f.z1);
    const c = [[f.x0 + iW, f.z0 + iS], [f.x1 - iE, f.z0 + iS], [f.x1 - iE, f.z1 - iN], [f.x0 + iW, f.z1 - iN]];
    // a side along Highway 1 follows the right-of-way edge instead (where the crop starts), curving with the road
    const fcx = (f.x0 + f.x1) / 2;
    const rowX = (z) => { const rc = roadCenterXcpu(p, z); return rc + Math.sign(fcx - rc) * (roadOff + p.fieldEdge + 2); };
    for (let e = 0; e < 4; e++) {
      const [ax, az] = c[e], [bx, bz] = c[(e + 1) % 4];
      const alongZ = Math.abs(bx - ax) < 1e-6;
      const onHwy = p.road > 0.5 && alongZ && Math.abs(ax - roadCenterXcpu(p, (az + bz) / 2)) < roadOff + p.fieldEdge + 40;
      const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L;
      out.push({ f, e, type, ax, az, bx, bz, L, dx, dz, onHwy, rowX, id: (f.id % 1000003) * 4 + e });
    }
  }
  return out;
}

export function createRoadside(u) {
  const group = new THREE.Group();
  const wppAt = (p) => length(p.sub(cameraPosition)).mul(2).div(cameraProjectionMatrix.element(1).y.mul(screenSize.y));

  // ---------- posts: (x, y, z, kind) kind 0 barbed line post, 1 brace, 2 electric; (lean x, lean z, tint, _) ----------
  const pa = [0, 1].map(() => attributeArray(MAXP, 'vec4'));
  const [p0, p1] = pa.map((a) => storage(a.value, 'vec4', MAXP).toReadOnly().element(instanceIndex));
  const postMat = new THREE.MeshBasicNodeMaterial();
  postMat.alphaToCoverage = true; // (with no alpha test the MSAA samples take the coverage share, as the cattle's)
  {
    const k = p0.w;
    const brace = step(0.5, k).mul(step(k, 1.5)), elec = step(1.5, k);
    const rad = mix(mix(float(0.045), float(0.07), brace), float(0.028), elec);
    const hgt = mix(mix(float(1.25), float(1.45), brace), float(1.1), elec);
    const q = positionGeometry; // cylinder r 1, y 0..1
    const r = max(rad, wppAt(p0.xyz).mul(0.55)); // never thinner than about a pixel
    const yy = q.y.mul(hgt);
    postMat.positionNode = p0.xyz.add(vec3(q.x.mul(r).add(p1.x.mul(yy)), yy, q.z.mul(r).add(p1.y.mul(yy))));
    const vT = varying(p1.z), vE = varying(elec), vQ = varying(q);
    // widened past its width, a post keeps its real share of the pixel (as the wires do): at full strength a 9 cm post
    // 400 m off drew 3.6 times its width, a row of white pickets along the far fence
    postMat.opacityNode = varying(rad.div(r)).mul(1.3).min(1);
    postMat.colorNode = Fn(() => {
      const N = normalize(vec3(vQ.x, 0.15, vQ.z));
      // weathered gray wood; electric posts a darker fiberglass/steel gray; a darker band where it meets the ground
      const wood = mix(vec3(0.42, 0.39, 0.34), vec3(0.3, 0.29, 0.28), vE).mul(vT);
      const foot = smoothstep(0.0, 0.12, vQ.y).mul(0.35).add(0.65);
      return shade(u, wood.mul(foot), N, positionWorld);
    })();
  }
  const postGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  postGeo.translate(0, 0.5, 0);
  const posts = new THREE.Mesh(postGeo, postMat);
  posts.name = 'fence-posts';

  // ---------- wires: a span between two posts, (A.xyz, kind), (B.xyz, _) ----------
  const wa = [0, 1].map(() => attributeArray(MAXW, 'vec4'));
  const [w0, w1] = wa.map((a) => storage(a.value, 'vec4', MAXW).toReadOnly().element(instanceIndex));
  const wireMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  {
    const vid = vertexIndex.toUint();
    const strand = vid.div(uint(4)), corner = vid.mod(uint(4));
    const elec = w0.w.greaterThan(1.5);
    const sf = float(strand);
    const hB = select(sf.lessThan(0.5), float(STRANDS[0][0]), select(sf.lessThan(1.5), float(STRANDS[0][1]), select(sf.lessThan(2.5), float(STRANDS[0][2]), float(STRANDS[0][3]))));
    const hE = select(sf.lessThan(0.5), float(STRANDS[1][0]), float(STRANDS[1][1]));
    const live = elec.not().or(sf.lessThan(1.5));
    const h = select(elec, hE, hB);
    const end = float(corner.div(uint(2))), side = float(corner.mod(uint(2))).mul(2).sub(1);
    const A = w0.xyz.add(vec3(0, h, 0)), B = w1.xyz.add(vec3(0, h, 0));
    const tsag = end.mul(float(1).sub(end)); // (0 at the ends: no sag drawn for straight segment ends)
    const P = mix(A, B, end).sub(vec3(0, tsag.mul(0.03), 0));
    const tan = normalize(B.sub(A));
    const perp = normalize(cross(tan, cameraPosition.sub(P)));
    const phys = float(0.0028);
    const wid = max(phys, wppAt(P).mul(0.9));
    wireMat.positionNode = select(live, P.add(perp.mul(side.mul(wid).mul(0.5))), vec3(0, -1e5, 0));
    const vCov = varying(phys.div(wid));
    wireMat.colorNode = Fn(() => shade(u, vec3(0.3, 0.29, 0.27), vec3(0, 1, 0), positionWorld))();
    wireMat.opacityNode = vCov.mul(1.3).min(1);
  }
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(16 * 3), 3));
  { const idx = []; for (let s = 0; s < 4; s++) { const b = s * 4; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } wireGeo.setIndex(idx); }
  const wires = new THREE.Mesh(wireGeo, wireMat);
  wires.name = 'fence-wires';
  wires.renderOrder = 1;

  // ---------- crossings: stop signs and delineators, (x, y, z, kind 0 sign, 1 delineator), (facing x, facing z) ----------
  const sa = [0, 1].map(() => attributeArray(MAXS, 'vec4'));
  const [s0, s1] = sa.map((a) => storage(a.value, 'vec4', MAXS).toReadOnly().element(instanceIndex));
  const signMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  {
    // template: a unit box; the sign is a post plus a thin face on top, the delineator a slim white post
    const q = positionGeometry; // [-0.5, 0.5]^3, y up
    // kind 0 the sign face, 1 a delineator, 2 the sign's post
    const isSign = s0.w.lessThan(0.5), isPost = s0.w.greaterThan(1.5);
    const F = normalize(vec3(s1.x, 0, s1.y)), R = vec3(F.z, 0, F.x.negate());
    const W = select(isSign, float(0.76), select(isPost, float(0.07), float(0.09)));
    const H = select(isSign, float(0.76), select(isPost, float(1.95), float(1.2)));
    const D = select(isSign, float(0.03), select(isPost, float(0.07), float(0.06)));
    const base = select(isSign, float(1.55), float(0)); // the face's bottom edge (its post is a separate instance)
    const local = vec3(q.x.mul(W), q.y.add(0.5).mul(H).add(base), q.z.mul(D));
    const behind = select(isPost, float(-0.06), float(0)); // the post stands behind the face
    signMat.positionNode = s0.xyz.add(R.mul(local.x)).add(vec3(0, local.y, 0)).add(F.mul(local.z.add(behind)));
    const vU = varying(vec2(q.x, q.y.add(0.5)).mul(vec2(W, H))), vSign = varying(select(isSign, float(1), float(0)));
    const vFront = varying(step(0.49, q.z)), vPost = varying(select(isPost, float(1), float(0)));
    signMat.colorNode = Fn(() => {
      const p = vU.sub(vec2(0, 0.38)); // sign face coordinates in m, centered
      // octagon: max of |x|, |y| and the 45 deg edges
      const oct = max(max(abs(p.x), abs(p.y)), abs(p.x).add(abs(p.y)).mul(0.7071)).sub(0.36);
      // the letters: our own strokes in a 0.6 x 1 box per letter (S, T, O, P), 0.22 m tall, centered
      const L = [
        [[0.6, 0.85], [0.5, 1], [0.1, 1], [0, 0.85], [0, 0.62], [0.1, 0.5], [0.5, 0.5], [0.6, 0.38], [0.6, 0.15], [0.5, 0], [0.1, 0], [0, 0.15]],
        [[0, 1], [0.6, 1]], [[0.3, 1], [0.3, 0]],
        [[0.1, 0], [0.5, 0], [0.6, 0.12], [0.6, 0.88], [0.5, 1], [0.1, 1], [0, 0.88], [0, 0.12], [0.1, 0]],
        [[0, 0], [0, 1], [0.48, 1], [0.6, 0.88], [0.6, 0.62], [0.48, 0.5], [0, 0.5]],
      ];
      const xoff = [0, 0.85, 0.85, 1.7, 2.55]; // S, T (two strokes), O, P
      const sc = 0.22, x0 = -(3.15 * sc) / 2, y0 = -sc / 2;
      let d = float(1e3);
      L.forEach((poly, li) => {
        for (let i = 0; i < poly.length - 1; i++) {
          const a = vec2(x0 + (poly[i][0] + xoff[li]) * sc, y0 + poly[i][1] * sc), b = vec2(x0 + (poly[i + 1][0] + xoff[li]) * sc, y0 + poly[i + 1][1] * sc);
          const pa2 = p.sub(a), ba = b.sub(a);
          const h = clamp(dot(pa2, ba).div(dot(ba, ba)), 0, 1);
          d = min(d, length(pa2.sub(ba.mul(h))));
        }
      });
      const fw = fwidth(d).max(1e-4);
      const ink = clamp(float(0.022).sub(d).div(fw).add(0.5), 0, 1); // strokes 44 mm wide, filtered by fwidth
      const border = clamp(oct.add(0.03).div(fwidth(oct).max(1e-4)).add(0.5), 0, 1);
      const face = mix(vec3(0.62, 0.04, 0.03), vec3(0.85), max(ink, border));
      const back = vec3(0.45, 0.46, 0.47);
      // the delineator: white with an amber reflector near the top
      const refl = step(0.95, vU.y).mul(step(vU.y, 1.12));
      const deli = mix(vec3(0.82), vec3(0.95, 0.6, 0.08), refl);
      const col = select(vSign.greaterThan(0.5), select(vFront.greaterThan(0.5), face, back), select(vPost.greaterThan(0.5), vec3(0.5, 0.5, 0.52), deli));
      If(vSign.greaterThan(0.5).and(oct.greaterThan(0)), () => { Discard(); });
      const p3 = positionWorld;
      const nF = normalize(cross(dFdx(p3), dFdy(p3)));
      return shade(u, col, select(dot(nF, cameraPosition.sub(p3)).lessThan(0), nF.negate(), nF), p3);
    })();
  }
  const signs = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), signMat);
  signs.name = 'roadside-signs';

  for (const m of [posts, wires, signs]) { m.frustumCulled = false; m.count = 0; group.add(m); }

  const stats = { fencedFields: 0, posts: 0, spans: 0, signs: 0, nearFence: null }; // nearFence: a post near the camera
  let key = '';
  function follow(camera, p) {
    group.visible = (p.fences ?? 1) > 0.5;
    if (!group.visible) return;
    const cx = Math.round(camera.position.x / 40) * 40, cz = Math.round(camera.position.z / 40) * 40;
    const kk = [cx, cz, p.seed, p.cropMix, p.hay, p.road, p.roadX, p.roadCurve, p.roadCurveLen, p.roadDivided, p.roadMedian, p.hillAmp, p.valley].join('|');
    if (kk === key) return;
    key = kk;
    const P0 = pa[0].value.array, P1 = pa[1].value.array, W0 = wa[0].value.array, W1 = wa[1].value.array;
    let np = 0, nw = 0;
    stats.nearFence = null;
    const roadOff = roadOffCpu(p), fieldIds = new Set();
    for (const { f, e, type, ax, az, L, dx, dz, onHwy, rowX } of fenceSidesCpu(p, cx, cz, R_POST)) {
      const sp = SP[type];
      fieldIds.add(f.id);
      {
        // the stretch of this side within reach of the camera
        const t0 = (camera.position.x - ax) * dx + (camera.position.z - az) * dz;
        const dd = Math.abs((camera.position.x - ax) * dz - (camera.position.z - az) * dx);
        if (dd > R_POST) continue;
        const half = Math.sqrt(R_POST * R_POST - dd * dd);
        const k0 = Math.max(0, Math.ceil((t0 - half) / sp)), k1 = Math.min(Math.floor(L / sp), Math.floor((t0 + half) / sp));
        let prev = null;
        for (let k = k0; k <= k1 && np < MAXP; k++) {
          const s = k * sp, z = az + dz * s, x = onHwy ? rowX(z) : ax + dx * s;
          // the ends of east-west sides stop at the right-of-way edge
          if (p.road > 0.5 && !onHwy && Math.abs(x - roadCenterXcpu(p, z)) < roadOff + p.fieldEdge + 1.5) { prev = null; continue; }
          // and no post on a grid road: a side's inset is chosen at its middle, so a road that runs along only part of
          // it (a T-junction) went through the fence corner
          if (p.gridRoads > 0.5 && gridDistCpu(x, z) < 9) { prev = null; continue; }
          const y = groundYcpu(p, x, z);
          const hk = (j) => hash2((f.id % 1000003) + e * 17 + j, k, 5) / U32;
          const brace = type === 0 && (k === 0 || k === Math.floor(L / sp) || Math.round(s) % 400 < sp);
          const i4 = np * 4;
          P0[i4] = x; P0[i4 + 1] = y - 0.05; P0[i4 + 2] = z; P0[i4 + 3] = type === 1 ? 2 : brace ? 1 : 0;
          P1[i4] = (hk(1) - 0.5) * 0.05; P1[i4 + 1] = (hk(2) - 0.5) * 0.05; P1[i4 + 2] = 0.8 + 0.35 * hk(3);
          if (!stats.nearFence || Math.hypot(x - camera.position.x, z - camera.position.z) < Math.hypot(stats.nearFence[0] - camera.position.x, stats.nearFence[1] - camera.position.z)) stats.nearFence = [Math.round(x), Math.round(z), e];
          np++;
          const near = Math.hypot(x - camera.position.x, z - camera.position.z) < R_WIRE;
          if (prev && near && nw < MAXW) {
            const j4 = nw * 4;
            W0[j4] = prev[0]; W0[j4 + 1] = prev[1]; W0[j4 + 2] = prev[2]; W0[j4 + 3] = type === 1 ? 2 : 0;
            W1[j4] = x; W1[j4 + 1] = y - 0.05; W1[j4 + 2] = z;
            nw++;
          }
          prev = [x, y - 0.05, z];
        }
      }
    }
    // ---------- crossings ----------
    const S0 = sa[0].value.array, S1 = sa[1].value.array;
    let ns = 0;
    if (p.road > 0.5 && p.gridRoads > 0.5) {
      const off = roadOffCpu(p);
      for (let m = Math.ceil((cz - 2000) / GRID_EW - 0.5); (m + 0.5) * GRID_EW <= cz + 2000; m++) {
        const zc = (m + 0.5) * GRID_EW, rc = roadCenterXcpu(p, zc);
        // no crossing where the highway runs down its coulee or in the valley (the grid road would meet a cut)
        if (!roadCouleeClearCpu(p, rc, zc, 0) || !valleyClearCpu(p, rc, zc, 0)) continue;
        // east approach heads -x (its right is -z), west approach heads +x (its right is +z); signs face the driver
        for (const [sx, fz, fx] of [[1, -1, 1], [-1, 1, -1]]) {
          const x = rc + sx * (off + 22), z = zc + fz * 6.5;
          const y = groundYcpu(p, x, z);
          const put = (px, py, pz, kind) => { if (ns < MAXS) { const i4 = ns * 4; S0[i4] = px; S0[i4 + 1] = py; S0[i4 + 2] = pz; S0[i4 + 3] = kind; S1[i4] = fx; S1[i4 + 1] = 0; ns++; } };
          put(x, y, z, 0); // the sign face (on its post)
          put(x, y, z, 2); // its post: a slim box, as a delineator-shaped part
          for (let d = 1; d <= 3; d++) put(x + sx * (d * 1.2), y, z, 1);
        }
      }
    }
    for (const a of [...pa, ...wa, ...sa]) a.value.needsUpdate = true;
    posts.count = np; wires.count = nw; signs.count = ns;
    stats.fencedFields = fieldIds.size; stats.posts = np; stats.spans = nw; stats.signs = ns;
  }
  function dispose() { for (const m of [posts, wires, signs]) { m.geometry.dispose(); m.material.dispose(); } }
  return { group, follow, dispose, stats };
}
