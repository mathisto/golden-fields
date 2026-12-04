// July roadside wildflowers (docs/research/wetlands/SYNTHESIS.md, lane 2). Saskatchewan mows a 4 m strip beside the
// shoulder of Highway 1 until July 15 (VERIFIED), so the flowers start past it, on the ditch bottom and backslope:
//   sweet clover   bushy plants 1.2-1.9 m tall (above the 0.5-1.4 m ditch grass) in bands 40-400 m long (about a third of the ditch), yellow or white by
//                  stretch; the band's haze of tiny flowers over green is what reads from the car
//   alfalfa        purple patches near the crop edge (escapes from hay fields)
//   forbs          scattered gaillardia (red and yellow), prairie coneflower (yellow), oxeye daisy (white)
// Like the ditch grass, everything comes from the instance and vertex index on a world-stable grid in road space:
// one plant = a stem and two crossed head cards whose flowers are dots cut out in the fragment (coarser with distance
// so they never alias). The shared wind sways the heads. A new material, not a branch in the grass (lane 3).
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, vec4, uint, int, sin, cos, mix, max, min, normalize, cross, dot, length, smoothstep, select, step, hash,
  vertexIndex, instanceIndex, varying, color, Fn, cameraPosition, positionWorld, floor, fract, abs, Discard, If, uniform, fwidth, varyingProperty,
} from 'three/tsl';
import { shade } from './light.js';
import { windAt } from './wind.js';
import { roadCenterX, XS } from './road.js';

const CELL = 0.6;
const NA = 500; // along the road (300 m)
const NX = 16; // across one verge (9.6 m: from the mown strip to the crop)
const D0 = XS.gravelEnd + 3.6; // the mown strip ends ~4 m past the shoulder (lane 2, VERIFIED schedule)
const NC = 14; // small cards per plant: 4 leaf clusters, then flower spikes (racemes) or heads
const VPP = 8 + NC * 4; // verts per plant: a stem strip (8) and NC cards (4 each)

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
  const H = select(isClover.greaterThan(0.5), mix(1.2, 1.9, hk(7)), select(isAlf.greaterThan(0.5), mix(0.5, 0.75, hk(7)), mix(0.3, 0.55, hk(7))));
  const headW = select(isClover.greaterThan(0.5), mix(0.45, 0.75, hk(8)), select(isAlf.greaterThan(0.5), float(0.35), float(0.12))).mul(grow);
  const headH = select(isClover.greaterThan(0.5), H.mul(0.55), select(isAlf.greaterThan(0.5), float(0.25), float(0.1))).mul(grow);
  const g = groundH(xz);
  const root = vec3(xz.x, g, xz.y);
  // the plant's sway: the shared wind at the head
  const w = windAt(u, xz, { h: 1.0 });
  const sway = vec3(w.dir.x, 0, w.dir.y).mul(min(w.speed.mul(w.speed).mul(0.004), 0.25).add(sin(u.time.mul(1.7).add(hk(9).mul(6.28))).mul(0.03))).mul(H);
  // vertices: 0-7 the stem (4 rows x 2), then NC small cards: 0-3 leaf clusters low on the plant, the rest flowers.
  // Sweet clover is a bushy plant of many slender spikes (racemes ~7 cm by 1 cm of tiny florets) on branching stems;
  // two big crossed head cards read as floating yellow blocks up close (Matt, 2026-12-02). Alfalfa: short purple
  // clusters; the forbs: one round head each.
  const vid = vertexIndex.toUint();
  const isStem = vid.lessThan(uint(8));
  const row = float(vid.div(uint(2))).div(3), sw = float(vid.mod(uint(2))).mul(2).sub(1);
  const toCam = normalize(cameraPosition.sub(root));
  const perpS = normalize(vec3(toCam.z.negate(), 0, toCam.x));
  // clover's main stem stops inside its crown (a full-height stem read from the road as a bare pole under a few dashes)
  const stemTop = select(isClover.greaterThan(0.5), float(0.62), float(0.9));
  const stemP = root.add(vec3(0, H.mul(stemTop).mul(row), 0)).add(sway.mul(row.mul(row))).add(perpS.mul(sw.mul(max(0.003, dist.mul(0.0006)))));
  const card = vid.sub(uint(8)).div(uint(4)), cv = vid.mod(uint(4));
  const hc = (salt) => hash(uint(cz).mul(2654435761).bitXor(uint(ix).mul(40503)).bitXor(card.mul(97)).add(uint(salt)));
  const isLeaf = card.lessThan(uint(4));
  const isForb = sp.greaterThan(3.5);
  // forbs show one head (card 4) and their leaves; alfalfa up to 8 clusters; clover all 10 spikes
  const used = select(isLeaf, float(1), select(isForb, step(float(card), 4.5), select(isAlf.greaterThan(0.5), step(float(card), 11.5), float(1))));
  const ang = hc(1).mul(6.283);
  const rad = select(isLeaf, mix(0.04, 0.16, hc(2)), mix(0.05, 0.28, hc(2)).mul(select(isForb, float(0), float(1)))).mul(grow);
  // clover branches from low on the stem: its crown and leaves run from 0.35 H up (on the top 0.4 alone, far plants
  // read as a bare pole under a few dashes)
  const clo = isClover.greaterThan(0.5);
  const ht = select(isLeaf, select(clo, mix(0.3, 0.7, hc(3)), mix(0.25, 0.6, hc(3))), select(isForb, float(1), select(clo, mix(0.42, 1.0, hc(3).sqrt()), mix(0.6, 1.0, hc(3)))));
  const at = root.add(vec3(cos(ang).mul(rad), H.mul(ht), sin(ang).mul(rad))).add(sway.mul(ht.mul(ht)));
  // card size: spikes are long and thin and stand nearly upright; leaf clusters and heads are round
  const cw = select(isLeaf, select(clo, float(0.085), float(0.07)), select(isForb, float(0.06), select(isAlf.greaterThan(0.5), float(0.035), float(0.24)))).mul(grow).mul(mix(0.8, 1.2, hc(4)));
  const ch = select(isLeaf, select(clo, float(0.08), float(0.06)), select(isForb, float(0.06), select(isAlf.greaterThan(0.5), float(0.04), float(0.27)))).mul(grow).mul(mix(0.8, 1.25, hc(5)));
  // spikes face the camera about their own (tilted) axis; leaves and heads face it fully
  const tilt = select(isLeaf.or(isForb), float(0), hc(6).sub(0.5).mul(0.6));
  const axisU = normalize(vec3(cos(ang).mul(tilt), 1, sin(ang).mul(tilt)));
  const toC = normalize(cameraPosition.sub(at));
  const sideV = normalize(cross(axisU, toC));
  const upV = select(isLeaf.or(isForb), normalize(cross(toC, sideV)), axisU);
  const cu = float(cv.mod(uint(2))).mul(2).sub(1), cy = float(cv.div(uint(2))).mul(2).sub(1);
  // a spike hangs on a stalk from the main stem: its card runs from a point on the stem out to the spike's tip, the
  // lower part drawn as the green stalk, the upper as florets (they floated free of the plant)
  const base = root.add(vec3(0, H.mul(ht).mul(0.72), 0)).add(sway.mul(ht.mul(ht).mul(0.6)));
  const tip = at.add(axisU.mul(ch.mul(0.5)));
  const span = tip.sub(base), L = length(span).max(0.02);
  const axS = span.div(L);
  const sideS = normalize(cross(axS, toC));
  const isSpike = isLeaf.or(isForb).not().and(isAlf.greaterThan(0.5)); // clover cards are crown patches (below)
  const spikeP = base.add(axS.mul(cy.mul(0.5).add(0.5).mul(L))).add(sideS.mul(cu.mul(cw).mul(0.5)));
  const headP = select(isSpike, spikeP, at.add(sideV.mul(cu.mul(cw).mul(0.5))).add(upV.mul(cy.mul(ch).mul(0.5))));
  // the cheap tests first (verge, band, species, thinning, card used); the ground, wind and card frame only for the
  // vertices that pass them (as in ditchgrass.js and cereal.js); varyings that need them are set inside
  const vStalk = varyingProperty('float', 'vFlowerStalk'); // share of the card that is stalk
  const vN = varyingProperty('vec3', 'vFlowerN');
  const vSide = varyingProperty('vec3', 'vFlowerSide'), vUpC = varyingProperty('vec3', 'vFlowerUp');
  const vHt = varyingProperty('float', 'vFlowerHt');
  mat.positionNode = Fn(() => {
    const out = vec3(0, -10000, 0).toVar();
    If(alive.and(isStem.or(used.greaterThan(0.5))), () => {
      out.assign(select(isStem, stemP, headP));
      vStalk.assign(select(isSpike, float(1).sub(ch.div(L)).max(0), float(0)));
      vN.assign(normalize(toC.add(vec3(0, 0.5, 0))));
      vSide.assign(sideV); vUpC.assign(upV); vHt.assign(ht.add(rad.div(H).mul(0.6)));
    });
    return out;
  })();
  const vUV = varying(vec2(cu, select(isStem, float(-2), cy)));
  const vSp = varying(sp), vSeed = varying(hc(7)), vLeaf = varying(select(isLeaf, float(1), float(0)));
  const leaf = color(0x3e5a22);
  const cloverLeaf = color(0x587a34); // sweet clover's leaflets: a lighter, bluish mid-green (the sprigs read as dark clubs)
  mat.colorNode = Fn(() => {
    const p = positionWorld;
    const N = normalize(vN);
    const Nv = N.toVar();
    const uv = vUV;
    // pixel footprints first, in uniform control flow: taken inside the branches below (after discards), they
    // came out wrong at some pixels and drew bright hairlines through the clover
    const fwx = fwidth(uv.x).toVar(), fwy = fwidth(uv.y).toVar();
    const c = vec3(0).toVar();
    If(uv.y.lessThan(-1.5), () => { c.assign(leaf.mul(0.8)); }).Else(() => {
      const sp2 = vSp;
      const fw = fwx.add(fwy).max(1e-3);
      If(vLeaf.greaterThan(0.5), () => {
        // a trifoliate leaf: three narrow oblong leaflets fanned from one point, the middle one longest (round ovals
        // read as white clover's lily pads; sweet clover's leaflets are ~2.5 x 0.8 cm)
        const q = uv.add(vec2(0, 0.55));
        const lf = (dx, dy, Lm) => length(vec2(q.x.mul(dy).sub(q.y.mul(dx)).div(0.2), q.x.mul(dx).add(q.y.mul(dy)).sub(Lm).div(Lm))).mul(0.55);
        const l1 = lf(-0.7, 0.71, 0.5), l2 = lf(0.7, 0.71, 0.5), l3 = lf(0, 1, 0.68);
        const d = min(min(l1, l2), l3);
        If(d.greaterThan(float(0.55).add(fw)), () => { Discard(); });
        // each leaflet tilted its own way (one flat card lit as a dark blob); clover's own bluish green
        const tx = select(l1.equal(d), float(-0.6), select(l2.equal(d), float(0.6), float(0))), ty = select(l3.equal(d), float(0.5), float(-0.2));
        Nv.assign(normalize(N.add(vSide.mul(tx.add(vSeed.sub(0.5)))).add(vUpC.mul(ty))));
        c.assign(select(sp2.lessThan(2.5), cloverLeaf, leaf).mul(mix(0.75, 1.15, vSeed)));
      }).Else(() => {
        If(sp2.greaterThan(3.5), () => {
          // a forb head: a round flower, ray color outside, a darker disc in the middle
          const r = length(uv);
          If(r.greaterThan(float(1).add(fw)), () => { Discard(); });
          const ray = select(sp2.lessThan(4.5), mix(color(0xc8502a), color(0xe8c040), step(0.62, r)), select(sp2.lessThan(5.5), color(0xe0b020), color(0xf0eee6)));
          c.assign(mix(color(0x4a3418), ray, step(0.35, r)));
        }).ElseIf(sp2.lessThan(2.5), () => {
          // sweet clover: the card is a patch of its crown, 4 x 3 cells (6 x 9 cm) with a slender raceme in most,
          // tilted and of its own length, thinning toward the patch's rim (one spike per card read as a bare stick
          // with a few yellow dashes; a plant carries dozens of racemes and its top half reads as a yellow haze)
          const g2 = vec2(uv.x.add(1).mul(2), uv.y.add(1).mul(1.5));
          const id = floor(g2), fc = fract(g2);
          const hh = (k) => fract(sin(id.x.mul(12.9898).add(id.y.mul(78.233)).add(vSeed.mul(437.1)).add(k)).mul(43758.5453));
          // a raceme in about half the cells, a sprig of leaflets in a quarter (the crown's green), fewer at the rim
          const pick = hh(1).add(length(uv).mul(0.35));
          If(pick.greaterThan(0.95), () => { Discard(); });
          const isLf = pick.greaterThan(0.6);
          const y0 = hh(6).mul(0.25), bx = hh(2).mul(0.4).add(0.3), tilt = hh(3).sub(0.5).mul(0.9), len = mix(0.5, 0.75, hh(4));
          const along = fc.y.sub(y0).div(len);
          If(along.greaterThan(1), () => { Discard(); });
          const across = fc.x.sub(bx.add(tilt.mul(fc.y.sub(y0)))).mul(0.67); // in units of the cell's height
          // pixel footprints from the card's smooth uv (fwidth of a fract jumps at every cell edge)
          const fwU = fwx.mul(1.34);
          // below the raceme, its peduncle: a green thread down to the cell's foot (the crown's columns chain into branches)
          If(along.lessThan(0), () => {
            If(abs(across).greaterThan(float(0.006).add(fwU.mul(0.6))), () => { Discard(); });
          });
          const fwc = fwU.add(fwy.mul(1.5)).max(1e-3);
          const halfW = mix(float(0.045), float(0.022), along);
          const solid = smoothstep(0.02, 0.05, fwc); // florets under ~2 px: one soft spindle
          // florets: small pea flowers on short pedicels, two to a step on opposite sides (staggered half a step), each
          // a bell hanging down and out from the axis (sweet clover's florets are deflexed), so the raceme reads as a
          // fuzzy drooping spike with depth; it read as a flat wedge with dots on one edge
          const pitch = len.div(9);
          const dir = normalize(vec2(halfW.mul(1.1), pitch.mul(-0.85))), perp = vec2(dir.y.negate(), dir.x);
          const Lf = length(vec2(halfW.mul(1.1), pitch.mul(0.85))).mul(1.2);
          const flo = (off, flip) => {
            const n = along.mul(9).add(hh(5).mul(3)).add(off);
            const sg = select(fract(floor(n).mul(0.5)).lessThan(0.25), float(-1), float(1)).mul(flip);
            const r = vec2(across.mul(sg), fract(n).sub(0.92).mul(pitch)); // from the pedicel's foot near the step's top
            const t = dot(r, dir).div(Lf);
            const w = dot(r, perp).div(halfW.mul(0.55).mul(mix(0.35, 1, t.clamp(0, 1)))); // the bell widens to its mouth
            return vec4(max(abs(t.sub(0.5)).mul(2), abs(w)), w, t, sg);
          };
          const f = vec4(2, 0, 0.5, 1).toVar(); // (shape distance, across the bell, along it, side)
          If(solid.lessThan(0.99).and(isLf.not()), () => { // florets only where they are drawn (most racemes are spindles)
            const fA = flo(0, 1), fB = flo(0.5, -1);
            f.assign(select(fA.x.lessThan(fB.x), fA, fB));
          });
          const inF = step(f.x, 1);
          const core = step(abs(across), halfW.mul(0.22));
          // a sprig: three leaflets up its stem (narrow ovals off alternate sides)
          const ln = along.mul(3), lc = fract(ln).sub(0.5), ls = select(fract(floor(ln).mul(0.5)).lessThan(0.25), float(-1), float(1));
          const leafD = length(vec2(across.sub(ls.mul(0.07)).div(0.06), lc.div(0.4)));
          const mLf = select(fwc.greaterThan(0.08), step(abs(across), float(0.05)), step(leafD, 1).max(step(abs(across), float(0.008).add(fwc))));
          // seen small, a spindle: rounded at the foot, drawn to a point at the bud tip (a straight bar read as a wedge)
          const taper = step(abs(across), halfW.mul(1.1).mul(smoothstep(-0.04, 0.12, along)).mul(float(1).sub(smoothstep(0.75, 1.0, along).mul(0.6))).add(fwc.mul(0.6)));
          const m = select(isLf, mLf, mix(max(inF, core), taper, solid));
          If(m.lessThan(0.5).and(along.greaterThanEqual(0)), () => { Discard(); });
          // shape normals: each floret a small dome, the raceme a cylinder, each sprig's leaflets tilted their own way
          // (all faced the camera flat, so a bush lit as one sheet); the bush darkens inward and downward
          const e = vec2(f.y.clamp(-1, 1), f.z.sub(0.5).mul(2));
          const v2 = perp.mul(e.x).add(dir.mul(e.y.mul(0.5)));
          const nF = normalize(vSide.mul(v2.x.mul(f.w)).add(vUpC.mul(v2.y)).add(N.mul(float(1).sub(dot(e, e).mul(0.8)).max(0.05).sqrt())));
          const xc = across.div(halfW.mul(1.2)).clamp(-1, 1);
          const nC = normalize(vSide.mul(xc).add(N.mul(float(1).sub(xc.mul(xc)).max(0.02).sqrt())));
          const nL = normalize(N.add(vSide.mul(hh(9).sub(0.5).mul(1.4).add(ls.mul(0.35)))).add(vUpC.mul(hh(10).sub(0.5).mul(0.8))));
          Nv.assign(select(isLf, nL, select(inF.mul(float(1).sub(solid)).greaterThan(0.5), nF, nC)));
          const ao = mix(float(0.55), float(1.05), smoothstep(0.5, 1.1, vHt)).mul(mix(0.82, 1, id.y.mul(0.5)));
          const fcol = select(sp2.lessThan(1.5), color(0xe8d44d), color(0xf2f0e2));
          If(along.lessThan(0), () => { c.assign(leaf.mul(0.85).mul(ao)); }).Else(() => {
          // open florets low on the raceme, green buds at its tip, a green calyx at each floret's foot, the axis in
          // the florets' shade; each raceme its own shade
          const petal = mix(mix(fcol, leaf, 0.45), fcol.mul(mix(0.92, 1.04, f.z)), smoothstep(0.12, 0.3, f.z));
          const body = mix(mix(fcol, leaf, 0.5).mul(0.75), petal, max(inF, solid));
          const flc = mix(body, mix(fcol, leaf, 0.55), smoothstep(0.7, 1, along)).mul(mix(0.85, 1.08, hh(8)));
          c.assign(select(isLf, cloverLeaf.mul(mix(0.8, 1.1, hh(7))), mix(leaf.mul(0.9), flc, step(0.08, along))).mul(ao));
          });
        }).Else(() => {
          // a spike of florets: beads along a slender raceme, tapering to the tip, gaps between them
          // tiny round florets set alternately left and right of the axis, smaller toward the tip; once they are
          // under a few pixels the spike is one soft taper (no ladder of rungs)
          const along0 = uv.y.mul(0.5).add(0.5);
          If(along0.lessThan(vStalk), () => {
            // the stalk: a thin green line (about a pixel at the least)
            If(abs(uv.x).greaterThan(float(0.12).add(fw)), () => { Discard(); });
            c.assign(leaf.mul(0.9));
          }).Else(() => {
          const along = along0.sub(vStalk).div(float(1).sub(vStalk).max(0.01));
          const halfW = mix(float(0.9), float(0.4), along);
          const n = along.mul(11).add(vSeed.mul(3.7));
          const cell = floor(n), f = fract(n).sub(0.5);
          const xc = select(fract(cell.mul(0.5)).lessThan(0.25), float(-0.45), float(0.45)).mul(halfW);
          const fl = length(vec2(uv.x.sub(xc).div(halfW.mul(0.62)), f.mul(1.35)));
          const solid = smoothstep(0.06, 0.16, fw.mul(0.5)); // florets ~2 px: blend to the taper
          const taper = step(abs(uv.x), halfW.mul(0.85));
          const m = mix(step(fl, 0.95), taper, solid);
          If(m.lessThan(0.5), () => { Discard(); });
          const fc = select(sp2.lessThan(1.5), color(0xe8d44d), select(sp2.lessThan(2.5), color(0xf2f0e2), color(0x7a5bb5)));
          c.assign(fc.mul(mix(1.05, 0.8, fl.min(1).mul(float(1).sub(solid)))));
          });
        });
      });
    });
    return shade(u, c, Nv, p, { translucent: 0.3, hemi: 0 });
  })();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(VPP * 3), 3));
  const idx = [];
  for (let s = 0; s < 3; s++) { const i = s * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  for (let k = 0; k < NC; k++) { const o = 8 + k * 4; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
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
