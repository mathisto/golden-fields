// The rail line (docs/research/rail/SYNTHESIS.md): the CP main line 650 m west of Highway 1, drawn as two tracks
// 4.3 m apart. The track rides 1 m above the natural prairie at its centerline (the hill field without the valley),
// so where the valley drops away under that grade line the track stays up on a steel trestle.
//   roadbed   one vertex-built ribbon per 8 m segment: ballast prism with 2:1 slopes down to the ground; over the
//             valley a plate-girder deck instead; ties as a band-limited stripe pattern on the ballast top
//   rails     thin camera-facing ribbons, width clamped to ~1.2 px, color faded toward the ballast by their true
//             coverage (opaque: no shimmer, no sorting)
//   trestle   towers every 30 m wherever the ground is more than 4 m below the deck: four battered legs and
//             struts, from the ground up to the girder
// CPU twin of the grade line for anything that stands on the track (trains): railDeckCpu.
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, uint, int, max, min, abs, mix, clamp, smoothstep, select, step, floor, fract, length, normalize,
  cross, dot, dFdx, dFdy, hash, color, Fn, varying, instanceIndex, vertexIndex, cameraPosition, positionWorld,
} from 'three/tsl';
import { shade } from './light.js';
import { unitHeightNode, gnoiseNode } from './noise-gpu.js';
import { unitHeight } from './noise.js';

export const TRACK_SEP = 4.3; // m between the two track centers
export const GAUGE = 1.435;
const SEG = 8, N = 1500; // segments (12 km of line around the camera)
export const TOP_HALF = TRACK_SEP / 2 + 2.6; // ballast top half width
const GIRDER = 2.2; // plate girder depth over the trestle
const TOWER = 30; // m between trestle towers
const NT = 300; // towers drawn (9 km)

// ---------- CPU twin ----------
export function railDeckCpu(p, z) { return unitHeight(p.seed, p.hillWavelength, p.railX, z, p.hillPlain ?? 0) * p.hillAmp + 1.0; }

export function createRail(u, groundH) {
  const group = new THREE.Group();
  const deckAt = (z) => unitHeightNode(int(u.seed), u.hillWavelength, vec2(u.railX, z), u.hillPlain).mul(u.hillAmp).add(1);

  // ---------- roadbed ----------
  const bedMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  {
    const z0 = u.railZ0.add(float(instanceIndex).mul(SEG));
    const vid = vertexIndex.toUint();
    const end = float(vid.div(uint(4))); // 0, 1
    const k = vid.mod(uint(4)); // 0 bottom left, 1 top left, 2 top right, 3 bottom right
    const z = z0.add(end.mul(SEG));
    const deck = deckAt(z);
    const side = select(k.lessThan(uint(2)), float(-1), float(1));
    const top = k.equal(uint(1)).or(k.equal(uint(2)));
    const xT = u.railX.add(side.mul(TOP_HALF));
    const gT = groundH(vec2(xT, z));
    const gap = deck.sub(gT);
    const bridge = smoothstep(3.5, 5, gap); // over the valley: a girder, not a fill
    const fill = max(gap, 0.3);
    const xb = u.railX.add(side.mul(mix(fill.mul(2).add(TOP_HALF), float(TOP_HALF - 1.2), bridge)));
    const yb = mix(groundH(vec2(xb, z)).sub(0.3), deck.sub(GIRDER), bridge);
    const pos = select(top, vec3(xT.sub(side.mul(0)), deck, z), vec3(xb, yb, z));
    bedMat.positionNode = select(u.rail.greaterThan(0.5), pos, vec3(0, -1e5, 0));
    const vLat = varying(select(top, side.mul(TOP_HALF), side.mul(TOP_HALF + 1)));
    const vTop = varying(select(top, float(1), float(0)));
    const vBridge = varying(bridge);
    const ballast = color(0x8a8378), tie = color(0x4a3b2d), girder = color(0x5a4a42);
    bedMat.colorNode = Fn(() => {
      const p = positionWorld;
      const nF = normalize(cross(dFdx(p), dFdy(p)));
      const N = select(dot(nF, cameraPosition.sub(p)).lessThan(0), nF.negate(), nF);
      const g = gnoiseNode(9101, p.xz.div(0.7)).mul(0.08).add(gnoiseNode(9103, p.xz.div(6)).mul(0.06));
      let c = ballast.mul(float(1).add(g));
      // ties under each track: 2.6 m long, 0.23 m wide at 0.5 m; band-limited and averaged once sub-pixel
      const lat = p.x.sub(u.railX);
      const onTie = max(step(abs(lat.sub(TRACK_SEP / 2)), 1.3), step(abs(lat.add(TRACK_SEP / 2)), 1.3)).mul(step(0.99, vTop));
      const s = p.z.div(0.5);
      const fw = abs(dFdx(s)).add(abs(dFdy(s)));
      const band = smoothstep(float(0.23).add(fw), float(0.23).sub(fw).max(0), abs(fract(s).sub(0.5)).mul(2).mul(0.5));
      const tieAmt = mix(band, float(0.46), clamp(fw.sub(0.3).mul(2), 0, 1)).mul(onTie);
      c = mix(c, tie, tieAmt.mul(0.9));
      // the girder's web over the valley: weathered steel
      c = mix(c, girder, vBridge.mul(float(1).sub(vTop)));
      return shade(u, c, N, p);
    })();
  }
  const bedGeo = new THREE.BufferGeometry();
  bedGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(8 * 3), 3));
  bedGeo.setIndex([0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 6, 2, 6, 3, 3, 6, 7]);
  const bed = new THREE.Mesh(bedGeo, bedMat);
  bed.name = 'rail-bed';
  bed.frustumCulled = false;
  bed.count = N;
  group.add(bed);

  // ---------- rails: 4 per segment ----------
  const railMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  {
    const seg = instanceIndex.div(uint(4)), r = instanceIndex.mod(uint(4));
    const z0 = u.railZ0.add(float(seg).mul(SEG));
    const vid = vertexIndex.toUint();
    const end = float(vid.div(uint(2))), sideW = float(vid.mod(uint(2))).mul(2).sub(1);
    const z = z0.add(end.mul(SEG));
    const tr = select(r.lessThan(uint(2)), float(-TRACK_SEP / 2), float(TRACK_SEP / 2));
    const rl = select(r.mod(uint(2)).equal(uint(0)), float(-GAUGE / 2 - 0.035), float(GAUGE / 2 + 0.035));
    const p = vec3(u.railX.add(tr).add(rl), deckAt(z).add(0.27), z);
    const toCam = cameraPosition.sub(p);
    const dist = length(toCam);
    const perp = normalize(cross(vec3(0, 0, 1), toCam));
    const trueW = float(0.16); // what a rail's head and web present to the eye
    const w = max(trueW, dist.mul(0.0011)); // ~1.2 px at 5120 wide, 30 deg vertical
    railMat.positionNode = select(u.rail.greaterThan(0.5), p.add(perp.mul(sideW.mul(w.mul(0.5)))), vec3(0, -1e5, 0));
    const vCov = varying(trueW.div(w));
    const steel = color(0x4e4844), ballast = color(0x8a8378);
    railMat.colorNode = Fn(() => {
      const pw = positionWorld;
      const V = normalize(cameraPosition.sub(pw));
      // the polished head catches the sky; coverage fades the rail into the ballast where it is thinner than a pixel
      const sky = u.atmo.skyRadiance(normalize(vec3(V.x.negate(), max(V.y, 0.05), V.z.negate()))).mul(u.skyGain).mul(0.35);
      const c = shade(u, steel, vec3(0, 1, 0), pw).add(sky.mul(0.12));
      return mix(shade(u, ballast, vec3(0, 1, 0), pw), c, vCov);
    })();
  }
  const railGeo = new THREE.BufferGeometry();
  railGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(4 * 3), 3));
  railGeo.setIndex([0, 2, 1, 1, 2, 3]);
  const rails = new THREE.Mesh(railGeo, railMat);
  rails.name = 'rail-rails';
  rails.frustumCulled = false;
  rails.count = N * 4;
  group.add(rails);

  // ---------- trestle towers ----------
  // members as camera-facing ribbons: 4 legs and, per 15 m of height, 2 struts (up to 8 levels)
  const LEVELS = 8, MEMBERS = 4 + LEVELS * 2;
  const towMat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  {
    const z = u.towerZ0.add(float(instanceIndex).mul(TOWER));
    const deck = deckAt(z).sub(GIRDER);
    const gc = groundH(vec2(u.railX, z));
    const h = deck.sub(gc);
    const vid = vertexIndex.toUint();
    const m = vid.div(uint(4)), c = vid.mod(uint(4));
    const t = float(c.div(uint(2))), sideW = float(c.mod(uint(2))).mul(2).sub(1);
    const isLeg = m.lessThan(uint(4));
    // legs: corners of the tower, battered out at the base (1:6 each way)
    const lx = select(m.mod(uint(2)).equal(uint(0)), float(-1), float(1)), lz = select(m.div(uint(2)).mod(uint(2)).equal(uint(0)), float(-1), float(1));
    const topHalf = vec2(2.4, 3.0);
    const bat = h.div(6);
    const legTop = vec3(u.railX.add(lx.mul(topHalf.x)), deck, z.add(lz.mul(topHalf.y)));
    const legBot = vec3(u.railX.add(lx.mul(topHalf.x.add(bat))), gc.sub(0.5), z.add(lz.mul(topHalf.y)));
    // struts: level L at height deck - 15 (L + 1), across x (even) or along z (odd), at the battered width there
    const L = float(m.sub(uint(4)).div(uint(2))), along = m.sub(uint(4)).mod(uint(2)).equal(uint(1));
    const sy = deck.sub(L.add(1).mul(15));
    const bw = topHalf.x.add(deck.sub(sy).div(6));
    const sA = select(along, vec3(u.railX.sub(bw), sy, z.sub(topHalf.y)), vec3(u.railX.sub(bw), sy, z.sub(topHalf.y)));
    const sB = select(along, vec3(u.railX.sub(bw), sy, z.add(topHalf.y)), vec3(u.railX.add(bw), sy, z.sub(topHalf.y)));
    const strutOk = sy.greaterThan(gc.add(2));
    const a = select(isLeg, legTop, sA), b = select(isLeg, legBot, sB);
    const pt = mix(a, b, t);
    const dir = normalize(b.sub(a));
    const toCam = cameraPosition.sub(pt);
    const perp = normalize(cross(dir, toCam));
    const w = max(select(isLeg, float(0.6), float(0.3)), length(toCam).mul(0.0009));
    const alive = u.rail.greaterThan(0.5).and(h.greaterThan(4)).and(isLeg.or(strutOk));
    towMat.positionNode = select(alive, pt.add(perp.mul(sideW.mul(w.mul(0.5)))), vec3(0, -1e5, 0));
    const steel = color(0x5a4a42);
    towMat.colorNode = Fn(() => {
      const pw = positionWorld;
      const nF = normalize(cross(dFdx(pw), dFdy(pw)));
      return shade(u, steel, select(dot(nF, cameraPosition.sub(pw)).lessThan(0), nF.negate(), nF), pw);
    })();
  }
  const towGeo = new THREE.BufferGeometry();
  towGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(MEMBERS * 4 * 3), 3));
  {
    const idx = [];
    for (let i = 0; i < MEMBERS; i++) { const o = i * 4; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
    towGeo.setIndex(idx);
  }
  const towers = new THREE.Mesh(towGeo, towMat);
  towers.name = 'rail-trestle';
  towers.frustumCulled = false;
  towers.count = NT;
  group.add(towers);

  function follow(camera) {
    u.railZ0.value = Math.floor(camera.position.z / SEG) * SEG - (N / 2) * SEG;
    u.towerZ0.value = Math.floor(camera.position.z / TOWER) * TOWER - (NT / 2) * TOWER;
  }
  function apply(p) { group.visible = p.rail > 0.5; }
  function dispose() { for (const m of [bed, rails, towers]) { m.geometry.dispose(); m.material.dispose(); } }
  return { group, follow, apply, dispose };
}
export { hash, min, int };
