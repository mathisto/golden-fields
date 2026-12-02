// July roadside wildflowers (docs/research/wetlands/SYNTHESIS.md, lane 2). Saskatchewan mows a 4 m strip beside the
// shoulder of Highway 1 until July 15 (VERIFIED), so the flowers start past it, on the ditch bottom and backslope:
//   sweet clover   bushy plants 1-1.6 m tall in bands 40-400 m long (about a third of the ditch), yellow or white by
//                  stretch; the band's haze of tiny flowers over green is what reads from the car
//   alfalfa        purple patches near the crop edge (escapes from hay fields)
//   forbs          scattered gaillardia (red and yellow), prairie coneflower (yellow), oxeye daisy (white)
// Like the ditch grass, everything comes from the instance and vertex index on a world-stable grid in road space:
// one plant = a stem and two crossed head cards whose flowers are dots cut out in the fragment (coarser with distance
// so they never alias). The shared wind sways the heads. A new material, not a branch in the grass (lane 3).
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, uint, int, sin, cos, mix, max, min, normalize, cross, dot, length, smoothstep, select, step, hash,
  vertexIndex, instanceIndex, varying, color, Fn, cameraPosition, positionWorld, floor, fract, abs, Discard, If, uniform,
} from 'three/tsl';
import { shade } from './light.js';
import { windAt } from './wind.js';
import { roadCenterX, XS } from './road.js';

const CELL = 0.6;
const NA = 500; // along the road (300 m)
const NX = 16; // across one verge (9.6 m: from the mown strip to the crop)
const D0 = XS.gravelEnd + 3.6; // the mown strip ends ~4 m past the shoulder (lane 2, VERIFIED schedule)
const VPP = 16; // verts per plant: a stem strip (8) and two head cards (4 each)

export function createDitchFlowers(u, groundH) {
  u.flowerZ0 ??= uniform(0);
  u.roadFlowers ??= uniform(1);
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  const inst = instanceIndex;
  const ia = inst.mod(uint(NA)), ix = inst.div(uint(NA));
  const vg = ix.div(uint(NX));
  const side = select(vg.mod(uint(2)).equal(uint(0)), float(-1), float(1));
  const innerV = vg.greaterThanEqual(uint(2));
  const k = ix.mod(uint(NX));
  const cz = int(floor(u.flowerZ0.div(CELL).add(0.5))).add(int(ia));
  const hk = (salt) => hash(uint(cz).mul(73856093).bitXor(uint(ix).mul(19349663)).bitXor(uint(int(u.seed).add(salt)).mul(83492791)));
  const z = float(cz).add(hk(1)).mul(CELL);
  const dAbs = float(D0).add(float(k).add(hk(2)).mul(CELL));
  const lateral = select(innerV, u.roadOff.sub(dAbs), u.roadOff.add(dAbs));
  const xz = vec2(roadCenterX(u, z).add(side.mul(lateral)), z);
  const inVerge = select(innerV, lateral.greaterThan(1), dAbs.lessThan(u.fieldEdge.sub(0.6)))
    .and(u.road.greaterThan(0.5)).and(u.roadFlowers.greaterThan(0));
  // bands along the road: smooth value noise in 1D (cheap hashes, no gnoise per vertex), per verge
  const vnoise = (x, salt) => {
    const i = floor(x), f = fract(x), s = f.mul(f).mul(float(3).sub(f.mul(2)));
    const a = hash(uint(int(i).add(int(salt))).mul(2654435761)), b = hash(uint(int(i).add(1).add(int(salt))).mul(2654435761));
    return mix(a, b, s);
  };
  const vsalt = int(vg).mul(977).add(int(u.seed).mul(31));
  const band = vnoise(z.div(130), vsalt.add(11)).mul(0.65).add(vnoise(z.div(37), vsalt.add(29)).mul(0.35));
  const clover = smoothstep(0.56, 0.62, band).mul(step(dAbs, float(XS.backTop + 1))).mul(u.roadFlowers);
  const whiteStretch = step(0.6, vnoise(z.div(700), vsalt.add(41)));
  const alfalfa = step(0.86, vnoise(z.div(40), vsalt.add(53))).mul(step(XS.backTop - 1.5, dAbs)); // patches near approaches, rare
  // species: 0 none, 1 yellow clover, 2 white clover, 3 alfalfa, 4 gaillardia, 5 coneflower, 6 oxeye
  const r = hk(3);
  const forb = select(r.lessThan(0.012), float(4), select(r.lessThan(0.022), float(5), select(r.lessThan(0.03), float(6), float(0))));
  const sp = select(hk(4).lessThan(clover.mul(0.75)), mix(float(1), float(2), whiteStretch),
    select(hk(5).lessThan(alfalfa.mul(0.3)), float(3), forb));
  // distance thinning (all, 1/2, 1/4 at 40, 80 m), survivors grow their heads
  const dist = length(xz.sub(u.camPos.xz));
  const keep = select(dist.lessThan(40), float(1), select(dist.lessThan(80), float(0.5), float(0.25)));
  const alive = inVerge.and(sp.greaterThan(0.5)).and(hk(6).lessThan(keep)).and(dist.lessThan(150));
  const grow = keep.pow(-0.5);
  const isClover = step(0.5, sp).mul(step(sp, 2.5)), isAlf = step(2.5, sp).mul(step(sp, 3.5));
  const H = select(isClover.greaterThan(0.5), mix(1.0, 1.6, hk(7)), select(isAlf.greaterThan(0.5), mix(0.5, 0.75, hk(7)), mix(0.3, 0.55, hk(7))));
  const headW = select(isClover.greaterThan(0.5), mix(0.45, 0.75, hk(8)), select(isAlf.greaterThan(0.5), float(0.35), float(0.12))).mul(grow);
  const headH = select(isClover.greaterThan(0.5), H.mul(0.55), select(isAlf.greaterThan(0.5), float(0.25), float(0.1))).mul(grow);
  const g = groundH(xz);
  const root = vec3(xz.x, g, xz.y);
  // the plant's sway: the shared wind at the head
  const w = windAt(u, xz, { h: 1.0 });
  const sway = vec3(w.dir.x, 0, w.dir.y).mul(min(w.speed.mul(w.speed).mul(0.004), 0.25).add(sin(u.time.mul(1.7).add(hk(9).mul(6.28))).mul(0.03))).mul(H);
  // vertices: 0-7 the stem (4 rows x 2), 8-11 head card A, 12-15 head card B
  const vid = vertexIndex.toUint();
  const isStem = vid.lessThan(uint(8));
  const row = float(vid.div(uint(2))).div(3), sw = float(vid.mod(uint(2))).mul(2).sub(1);
  const toCam = normalize(cameraPosition.sub(root));
  const perpS = normalize(vec3(toCam.z.negate(), 0, toCam.x));
  const stemTop = H.sub(headH.mul(0.6));
  const stemP = root.add(vec3(0, stemTop.mul(row), 0)).add(sway.mul(row.mul(row))).add(perpS.mul(sw.mul(max(0.006, dist.mul(0.0006)))));
  const card = vid.sub(uint(8)).div(uint(4)), cv = vid.mod(uint(4));
  const ca = hk(10).mul(Math.PI).add(float(card).mul(Math.PI / 2));
  const cdir = vec3(cos(ca), 0, sin(ca));
  const cu = float(cv.mod(uint(2))).mul(2).sub(1), cy = float(cv.div(uint(2)));
  const headC = root.add(vec3(0, H.sub(headH), 0)).add(sway);
  const headP = headC.add(cdir.mul(cu.mul(headW).mul(0.5))).add(vec3(0, cy.mul(headH), 0)).add(sway.mul(cy.mul(0.3)));
  mat.positionNode = select(alive, select(isStem, stemP, headP), vec3(0, -10000, 0));
  const vUV = varying(vec2(cu.mul(0.5).add(0.5), select(isStem, float(-1), cy)));
  const vSp = varying(sp), vSeed = varying(hk(11)), vDist = varying(dist), vHW = varying(headW);
  const vN = varying(normalize(cross(cdir, vec3(0, 1, 0)).add(vec3(0, 0.6, 0))));
  const leaf = color(0x3e5a22);
  mat.colorNode = Fn(() => {
    const p = positionWorld;
    const N0 = normalize(vN);
    const N = select(dot(N0, cameraPosition.sub(p)).lessThan(0), N0.negate(), N0);
    const uv = vUV;
    const c = vec3(0).toVar();
    If(uv.y.lessThan(-0.5), () => { c.assign(leaf.mul(0.8)); }).Else(() => {
      // flower dots on a grid whose cell grows with distance (a dot stays >= ~2 px), denser toward the top; leaves
      // fill some of the gaps below
      const sp2 = vSp;
      // racemes: slender upright spikes (cells 3x taller than wide), each jittered and sized at random; round
      // clusters for the forbs and alfalfa
      const cells = max(float(3), min(float(26), vHW.mul(2400).div(max(vDist, 1))));
      const spike = step(sp2, 2.5);
      const q = uv.mul(vec2(cells, cells.mul(mix(float(1), float(0.4), spike))));
      const cid = floor(q), fq = fract(q).sub(0.5);
      const hc = hash(uint(int(cid.x).add(int(cid.y).mul(57)).add(int(vSeed.mul(9973)))));
      const hj = hash(uint(int(cid.x).mul(13).add(int(cid.y).mul(101)).add(int(vSeed.mul(4099)))));
      const jx = fq.x.sub(hj.sub(0.5).mul(0.5)), jy = fq.y.sub(hc.sub(0.5).mul(0.3));
      const rad = mix(float(0.18), float(0.36), hj);
      const shape = length(vec2(jx.div(mix(float(1), float(0.45), spike)), jy));
      const dens = mix(float(0.2), float(0.75), uv.y.mul(uv.y));
      // a raceme is a column of tiny florets: beads along the spike
      const beads = mix(float(1), step(0.3, fract(jy.mul(4).add(hj.mul(7)))), spike);
      const isFlower = step(hc, dens).mul(step(shape, rad.mul(mix(float(1), float(1.25), spike)))).mul(beads);
      // leaves: small jittered trifoliate ovals in their own cells, mostly in the lower part
      const hl = hash(uint(int(cid.x).mul(31).add(int(cid.y).mul(17)).add(int(vSeed.mul(7919)))));
      const lx = fq.x.sub(hl.sub(0.5).mul(0.4)), ly = fq.y.sub(hj.sub(0.5).mul(0.4));
      const leafShape = length(vec2(lx.mul(1.4), ly.mul(mix(float(1), float(0.5), spike))));
      const isLeaf = step(hl, mix(float(0.6), float(0.12), uv.y)).mul(step(leafShape, 0.27)).mul(float(1).sub(isFlower));
      If(isFlower.add(isLeaf).lessThan(0.5), () => { Discard(); });
      // round-ish card outline
      const ang = floor(fract(uv.x.mul(3.1).add(uv.y.mul(5.3))).mul(9));
      const ragged = float(0.75).add(hash(uint(int(ang).add(int(vSeed.mul(613))))).mul(0.35));
      const rr = length(vec2(uv.x.sub(0.5).mul(2), uv.y.sub(0.55).mul(1.6)));
      If(rr.greaterThan(ragged), () => { Discard(); });
      const fc = select(sp2.lessThan(1.5), color(0xe8d44d), select(sp2.lessThan(2.5), color(0xf2f0e2), select(sp2.lessThan(3.5), color(0x7a5bb5),
        select(sp2.lessThan(4.5), mix(color(0xc8502a), color(0xe8c040), step(0.5, length(fq).mul(2))), select(sp2.lessThan(5.5), color(0xe0b020), color(0xf0eee6))))));
      c.assign(mix(leaf.mul(mix(float(0.75), float(1.2), hl)), fc.mul(mix(float(0.82), float(1.08), hj)), isFlower));
    });
    return shade(u, c, N, p, { translucent: 0.3 });
  })();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(VPP * 3), 3));
  const idx = [];
  for (let s = 0; s < 3; s++) { const i = s * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  for (const o of [8, 12]) idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'ditch-flowers';
  mesh.frustumCulled = false;
  mesh.count = NA * NX * 4;

  function follow(camera) {
    u.flowerZ0.value = Math.floor(camera.position.z / CELL) * CELL - (NA / 2) * CELL;
  }
  function apply(p) { mesh.visible = (p.roadFlowers ?? 1) > 0 && p.road > 0.5 && p.ditchGrass > 0.5; u.roadFlowers.value = p.roadFlowers ?? 1; }
  function dispose() { geo.dispose(); mat.dispose(); }
  return { mesh, follow, apply, dispose };
}
