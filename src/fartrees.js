// Distant trees as crowns, not walls (Matt, 2026-12-02: "green lumps on the horizon"). Beyond the real trees' range
// every aspen bluff, field shelterbelt and farmyard tree row was a smooth shell or a flat wall; a 10 m crown 2 km off
// is still ~13 px wide at 5120, so the skyline must break into crowns with sky between their tops.
// One camera-facing quad per tree (cylindrical: trunks stay vertical), placed by the CPU where those shells stand:
// around each bluff's edge and sparsely inside, along each belt's rows, along each yard's three rows. The fragment
// draws a crown of overlapping lobes, each a little sphere lit by the sun (sunlit side, shadowed side, translucent
// when backlit), darker toward the crown's base and inside, a trunk below; spruce are cones. Below a few pixels the
// lobes merge into one soft mass (no sparkle without TAA). Aspen, ash and poplar hand over from the real trees at
// 300-350 m; spruce, caragana and the yard rows (which have no real trees) start at ~80 m.
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, vec4, sin, max, abs, mix, select, step, smoothstep, normalize, cross, length, Fn, varying,
  attributeArray, storage, instanceIndex, vertexIndex, uint, cameraPosition, cameraProjectionMatrix, screenSize,
  positionWorld, fract, fwidth, sqrt, color, Loop, int, If, Discard, atan, floor,
} from 'three/tsl';
import { shade } from './light.js';
import { groundYcpu, roadClearCpu, terrainKey } from './road.js';
import { listBluffs, edgeCpu } from './bluff.js';
import { beltsAt, BELT_SPECIES, beltPoint } from './shelterbelts.js';
import { Q, valleyCoverSmoothCpu, gridRoadCpu } from './landcover.js';
import { yardOfCpu, YARD, townCpu, TOWN_SPACING, TOWN_HALF, TOWN_X1 } from './yards.js';
import { hash2, unit2, U32 } from './noise.js';
import { gnoiseNode } from './noise-gpu.js';
import { valleyBandCpu, woodsReach, valleyClearCpu } from './valley.js';
import { palette } from './palette.js';

const MAXT = 32768;
const RANGE = 5500;
// kinds: 0 aspen (bluffs), 1 ash/elm, 2 poplar, 3 spruce, 4 caragana / yard hedge, 5 aspen woods (closed canopy)

// shadow casters per kind: the crown's base as a share of the height (as the card draws it) and its opacity
const CB = [0.42, 0.3, 0.3, 0.06, 0.05, 0.16], OP = [0.8, 0.8, 0.8, 0.92, 0.9, 0.85], SHCAP = 40000;
// a per-kind table as a shader value: nested selects on the kind (a float), the last entry the else
const kindTable = (tab, k) => tab.slice(0, -1).reduceRight((rest, v, i) => select(k.lessThan(i + 0.5), float(v), rest), float(tab[tab.length - 1]));

// a farmyard's three shelterbelt rows along the lot's two outer sides (farmyards.js): spruce outside, the deciduous
// row (elm, ash), caragana inside. fn(x, z, H, crown width, kind, r) per tree; trees.js builds the deciduous row's real
// trees near the camera from the same list, so the crowns here hand over to them in place
export function yardRowTrees(y, fn) {
  const rnd = (k) => hash2(y.id % 1000003, k, 7) / U32;
  const rows = [[3, 16 + 4 * rnd(1), 3], [9, 12 + 3 * rnd(2), 1], [15, 4.5, 4]];
  for (const [d, h, kind] of rows) for (let a = 3; a < YARD - 3; a += kind === 4 ? 3 : 5.5) {
    for (const side of [0, 1]) {
      const r = unit2(5, y.id + side * 17 + Math.round(d), Math.round(a)), r2 = unit2(11, y.id + side * 29 + Math.round(d), Math.round(a));
      // a planted row a few decades on: some trees lost (gaps), uneven heights, the rows thinning toward their ends;
      // the even, identical cones read as a picket fence from the road
      const end = Math.min(a, YARD - a) / 12;
      if (r2 < 0.08 || r2 < 0.3 * (1 - end)) continue;
      if (side && Math.abs(a - 93) < 7) continue; // the lane's gap (yards.js LANE)
      const la = a + (r - 0.5) * 2.6;
      const x = side ? y.ox + y.sx * d : y.ox + y.sx * la, z = side ? y.oz + y.sz * la : y.oz + y.sz * d;
      const H = h * (0.7 + 0.45 * r) * (0.75 + 0.25 * Math.min(end, 1));
      // white spruce crowns ~0.3 of their height across; the deciduous row's elm and ash crowns are broad and touch; the
      // caragana bushes, 3 m apart, wide enough to close into the hedge they are (no box under them)
      fn(x, z, H, kind === 3 ? H * (0.26 + 0.1 * r2) : kind === 1 ? H * (0.36 + 0.12 * r2) : H * (0.38 + 0.1 * r2), kind, r);
    }
  }
}

// The valley woods' one placement rule, shared by the real aspens (trees.js draws them near the camera; each casts its
// own crown's shadow) and the far canopy's clumps (their LOD): a tree or clump stands only where the woods mask is
// at least WOODS.mask, clear of the highway (fieldEdge), the rail line and the grid roads, 9-13 m tall. Returns the
// mask there, or 0 where nothing stands.
export const WOODS = { mask: 0.5, railClear: 25, gridClear: 14, h0: 9, hRange: 4 };
export const woodsHeight = (h) => WOODS.h0 + WOODS.hRange * h; // h: a 0..1 hash
export function woodsAt(p, x, z) {
  const w = valleyCoverSmoothCpu(p, x, z).woods;
  if (w < WOODS.mask) return 0;
  if (p.road > 0.5 && roadClearCpu(p, x, z) < p.fieldEdge) return 0; // (the road coulee's walls carry woods right down to the pavement)
  if (p.rail > 0.5 && Math.abs(x - p.railX) < WOODS.railClear) return 0;
  if (gridRoadCpu(p, x, z) < WOODS.gridClear) return 0; // nor a grid road down a coulee wall
  return w;
}

// the valley woods' real aspens (woodsAt's rule): a 7 m jittered grid within R of (cx, cz); fn(x, z, H, k, dist, woods)
// returns false to stop
const ihash = (x) => { let h = Math.imul(x ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function woodsAspens(p, cx, cz, R, fn) {
  if (!(p.valley > 0.5) || valleyBandCpu(p, cx, cz) >= woodsReach(p) + R) return; // wherever the far crowns can stand
  const G = 7, gx0 = Math.round(cx / G), gz0 = Math.round(cz / G), m = Math.floor(R / G);
  for (let i = -m; i <= m; i++) for (let j = -m; j <= m; j++) {
    const gi = gx0 + i, gj = gz0 + j;
    const k = (gi * 73856093) ^ (gj * 19349663);
    const x = (gi + (ihash(k) - 0.5) * 0.8) * G, z = (gj + (ihash(k + 5) - 0.5) * 0.8) * G;
    const dist = Math.hypot(x - cx, z - cz);
    if (dist > R) continue;
    const w = woodsAt(p, x, z);
    if (!w) continue;
    if (fn(x, z, woodsHeight(ihash(k + 9)), k, dist, w) === false) return;
  }
}

// The crown card's fragment color, split by what each part computes and run in this order: the crown frame, the lobes
// (deciduous) and the spruce cone, the far ellipse, the trunk, then the normal, leaf color, leaf clusters and the shade.
// `v` carries the card's varyings.
function farTreeColor(u, v, cAspen) {
  const { vUV, vRH, vKind, vSeed, vFade, vTrunkFar, vRgt, vFwd, vUp, vAir } = v;

  // lobes: 7 spheres at hashed spots inside the crown ellipse; the frontmost one under the pixel shades it
  const lobes = ({ sd, cx, cy, halfH, cardTop, fw, nearDet }) => {
    const best = float(-1).toVar(), nrm = vec3(0, 0, 1).toVar(), cov = float(0).toVar();
    Loop({ start: int(0), end: int(7), type: 'int' }, ({ i }) => {
      const fi = float(i);
      const a = fract(sin(sd.mul(91.7).add(fi.mul(12.9))).mul(43758.5)), b = fract(sin(sd.mul(47.3).add(fi.mul(78.2))).mul(24634.6));
      const c = fract(sin(sd.mul(13.1).add(fi.mul(37.7))).mul(9631.3));
      const lr = mix(0.42, 0.62, c);
      const lx = a.sub(0.5).mul(float(2).sub(lr.mul(2))).mul(0.9);
      // (kept inside the card: a lobe past its top edge was cut flat, a lid on the crown)
      const ly = b.sub(0.5).mul(halfH.mul(2).sub(lr.mul(2)).max(0)).add(select(fi.lessThan(0.5), halfH.sub(lr).mul(0.7), float(0)))
        .min(cardTop.sub(lr.mul(1.15)));
      const d = vec2(cx.sub(lx), cy.sub(ly));
      // a ragged lobe: its radius wobbles with the angle (leaf clusters sticking out), not a sphere's clean edge
      const ang = atan(d.y, d.x);
      // near, finer clusters break the rim too (a smooth arc read as a green hill at ~150 m)
      const wob = sin(ang.mul(5).add(c.mul(20))).mul(0.08).add(sin(ang.mul(9).add(a.mul(30))).mul(0.05)).add(1)
        .add(sin(ang.mul(17).add(c.mul(50))).mul(0.05).add(sin(ang.mul(31).add(a.mul(70))).mul(0.035)).mul(nearDet));
      const r = length(d).div(lr.mul(wob));
      // (edges about a pixel wide: at +-1.5 px a lobe on a crown ~5 px in radius was mostly partial coverage, and
      // alpha to coverage dithered whole crowns into a halftone)
      const inside = smoothstep(float(1).add(fw.mul(0.6).div(lr)), float(1).sub(fw.mul(0.6).div(lr)), r);
      const z = sqrt(max(float(1).sub(r.mul(r)), 0)).mul(lr).add(c.mul(0.2)); // depth toward us
      If(inside.greaterThan(0.01).and(z.greaterThan(best)), () => {
        best.assign(z);
        nrm.assign(vec3(d.x.div(lr), d.y.div(lr), sqrt(max(float(1).sub(r.mul(r)), 0.05))));
      });
      cov.assign(max(cov, inside));
    });
    return { nrm, cov };
  };

  // spruce: a narrow cone with a ragged edge instead of lobes
  const spruceCone = ({ sd, uv, cx, cb, fw, isCone }) => {
    const coneT = uv.y.sub(cb).div(float(1).sub(cb)); // 0 at the base, 1 at the tip
    // branch whorls: ~14 drooping tiers, each widest at its lower lip (a spruce, not a smooth cone); the notches
    // fade once a tier is under ~2 px
    const tierN = coneT.mul(14);
    const tierFw = fwidth(tierN);
    const tier = mix(float(1).sub(fract(tierN).mul(0.22)), float(0.89), smoothstep(0.25, 0.5, tierFw));
    // each side its own outline: a few long branches out and gaps where some died, the leader a thin spire (a clean
    // cone, the same on both sides and on every tree, read as cut paper through a long lens)
    const sideK = select(cx.lessThan(0), float(0), float(2.3));
    const wob = sin(coneT.mul(7).add(sd.mul(31)).add(sideK)).mul(0.13).add(sin(coneT.mul(16).add(sd.mul(17)).add(sideK.mul(1.7))).mul(0.07)).add(1);
    const spire = mix(float(1), float(0.55), smoothstep(0.82, 0.97, coneT));
    const coneR = float(1).sub(coneT).mul(0.95).mul(tier).mul(wob).mul(spire);
    const rag = fract(sin(uv.y.mul(57.0).add(sd.mul(9.1))).mul(4375.5)).mul(0.25);
    // near (a tier over ~2 px): the tiers broken into sprays by noise, clumps longer than tall along the branches,
    // with dark holes between them that open to the sky toward the silhouette (one wandering shade line per tier,
    // continuous across the tree, read as wavy cloth at 25 m; regular cells as shingles)
    const tierD = float(1).sub(smoothstep(0.25, 0.5, tierFw)).mul(isCone);
    const sy = tierN.add(abs(cx).mul(0.8)); // the sprays droop toward their tips
    const sv = float(0.5).toVar(), clumpS = float(1).toVar(), grain = float(0).toVar();
    If(tierD.greaterThan(0.001), () => {
      const so = vec2(sd.mul(97), sd.mul(53));
      const n1 = gnoiseNode(int(7301), vec2(cx.mul(3), sy.mul(2)).add(so)), n2 = gnoiseNode(int(7303), vec2(cx.mul(8), sy.mul(5)).add(so));
      sv.assign(fract(sy.add(n1.mul(0.35)))); // 0 at a tier's lip
      clumpS.assign(smoothstep(-0.3, 0.3, n1.mul(0.6).add(n2.mul(0.4)).sub(sv.sub(0.45).mul(0.9))));
      // and up close the sprigs: needle tufts ~1/25 of a radius, gone under ~2 px
      If(fw.lessThan(0.06), () => { grain.assign(gnoiseNode(int(7307), vec2(cx.mul(26), sy.mul(14)).add(so)).mul(float(1).sub(smoothstep(0.03, 0.06, fw)))); });
    });
    const hole = smoothstep(0.5, 0.85, abs(cx).div(coneR.max(1e-3))).mul(smoothstep(0.35, 0.1, clumpS)).mul(tierD);
    const coneCov = smoothstep(coneR.add(fw).add(0.02), coneR.sub(fw), abs(cx).add(rag.mul(coneR).mul(float(1).sub(tierD.mul(0.8))))).mul(step(0, coneT)).mul(step(coneT, 1)).mul(float(1).sub(hole));
    return { coneR, coneCov, sv, clumpS, grain, tierD };
  };

  // leaf clusters inside the lobes (and near, a third octave), shading the clumps and the gaps between them
  const leafClusters = ({ sd, cx, cy, fw, nearDet, isCone, isTrunk }) => {
    // leaf clusters inside the lobes: two octaves of crossed sines (~10 and ~20 per radius), shading the clumps and
    // the gaps between them, so a crown 20-60 px across is foliage, not a flat rounded shape (Matt's grove at
    // ~400 m); gone once a clump is under ~1.5 px
    const s1 = sd.mul(17.3), s2 = sd.mul(29.1);
    const cl = sin(cx.mul(9.1).add(cy.mul(3.3)).add(s1)).mul(sin(cy.mul(8.7).sub(cx.mul(2.9)).add(s2))).mul(0.6)
      .add(sin(cx.mul(19.7).sub(cy.mul(6.1)).add(s2)).mul(sin(cy.mul(18.3).add(cx.mul(5.3)).add(s1))).mul(0.4));
    const detail = float(1).sub(smoothstep(0.03, 0.08, fw)).mul(float(1).sub(isCone)).mul(float(1).sub(isTrunk));
    // and near, a third octave (~40 per radius): single leaf clusters and the dark gaps between them
    const cl3 = float(0).toVar();
    If(nearDet.greaterThan(0.001).and(isCone.lessThan(0.5)), () => { // only near deciduous crowns pay for it
      // (warped: a plain product of sines tiled as an egg crate)
      const wu = cx.add(sin(cy.mul(11.3).add(s2)).mul(0.09)).add(sin(cy.mul(23.1).add(s1)).mul(0.04));
      const wv = cy.add(sin(cx.mul(12.7).add(s1)).mul(0.09)).add(sin(cx.mul(25.3).sub(s2)).mul(0.04));
      // round clusters on a staggered, jittered grid (~13 per radius), lit on top, dark gaps between them
      const gy = wv.mul(13), gx = wu.mul(13).add(floor(gy).mul(0.5));
      const gid = vec2(floor(gx), floor(gy)), gf = vec2(fract(gx), fract(gy)).sub(0.5);
      const gj = vec2(fract(sin(gid.x.mul(12.99).add(gid.y.mul(78.23)).add(s1)).mul(43758.5)), fract(sin(gid.x.mul(39.35).add(gid.y.mul(11.13)).add(s2)).mul(24634.6))).sub(0.5).mul(0.3);
      const gd = gf.sub(gj);
      cl3.assign(smoothstep(0.5, 0.12, length(gd)).mul(float(1.6).add(gd.y.mul(1.6))).sub(0.8));
    });
    const clump = float(1).add(cl.mul(0.28).mul(detail)).add(cl3.mul(0.2).mul(nearDet).mul(float(1).sub(isCone)).mul(float(1).sub(isTrunk)));
    return clump;
  };

  return Fn(() => {
    // the per-crown seed, quantized: as an interpolated varying it differs by a few ULP from pixel to pixel, and the
    // lobe hashes (sin x 43758) blow that up into lobes jumping per pixel: whole crowns drew as a random stipple
    const sd = floor(vSeed.mul(4096).add(0.5)).div(4096);
    const uv = vUV;
    const k = vKind;
    const isCone = step(2.5, k).mul(step(k, 3.5));
    const cb = kindTable(CB, k); // crown base (belt spruce are skirted to the ground; the woods' edge is leafy nearly to the ground)
    // crown space: x in radii, y in radii from the crown's middle
    const rh = vRH;
    const midY = cb.add(float(1).sub(cb).mul(0.5));
    const halfH = float(1).sub(cb).mul(0.5).div(rh); // crown half height in radii
    const cx = uv.x, cy = uv.y.sub(midY).div(rh);
    const cardTop = float(1.04).sub(midY).div(rh); // the card's top edge, in radii from the crown's middle
    const fw = fwidth(cx).add(fwidth(cy)).mul(0.5).max(1e-4);
    const nearDet = float(1).sub(smoothstep(0.01, 0.03, fw)); // features ~1/30 of a radius are over ~2 px
    const { nrm, cov } = lobes({ sd, cx, cy, halfH, cardTop, fw, nearDet });
    const { coneR, coneCov, sv, clumpS, grain, tierD } = spruceCone({ sd, uv, cx, cb, fw, isCone });
    const crownCov = mix(cov, coneCov, isCone);
    // far away the lobes are sub-pixel: one soft ellipse instead
    // (the ellipse grows from the crown's middle as the lobes shrink, crisp-edged: blending it in by a partial
    // weight left the gaps between lobes half covered, which alpha to coverage dithered into a halftone screen)
    const far = smoothstep(0.08, 0.2, fw);
    const ell = smoothstep(far.add(fw.mul(0.6)), far.sub(fw.mul(0.6)), length(vec2(cx, cy.div(halfH.max(0.6))))).mul(step(0.001, far));
    const crown = max(crownCov, ell.mul(float(1).sub(isCone)));
    // the trunk below the crown (aspen white, others dark)
    // ~30 cm wide; below a pixel it keeps one pixel's width and fades by its true coverage (fat white posts otherwise)
    const trunkT = float(0.0125).div(rh); // half-width in radii (R ~ H/4)
    const trunkW = max(trunkT, fw.mul(0.5));
    const trunk = step(abs(cx), trunkW).mul(step(uv.y, cb.add(0.1))).mul(trunkT.div(trunkW).min(1)).mul(float(1).sub(vAir)).mul(vTrunkFar); // from the air the crown hides it
    const alpha = max(crown, trunk).mul(vFade);
    If(alpha.lessThan(0.02), () => { Discard(); });
    // world normal of the lobe (billboard frame: x right, y up, z toward the camera); cones lean outward
    // a round cone (two flat halves met at a hard seam down every spruce: paper through a long lens)
    const ncx = cx.div(coneR.max(1e-3)).clamp(-1, 1);
    const nCone = vec3(ncx.mul(0.85), 0.45, float(1).sub(ncx.mul(ncx)).max(0).sqrt().mul(0.85).add(0.1));
    const nl = normalize(mix(mix(nrm, vec3(0, 0.3, 1), far.mul(0.6)), nCone, isCone));
    const N = normalize(vRgt.mul(nl.x).add(vUp.mul(nl.y)).add(vFwd.mul(nl.z)));
    // color by kind with per-tree variation; darker toward the crown's base and its inside
    const leaf = select(k.lessThan(0.5).or(k.greaterThan(4.5)), cAspen, select(k.lessThan(1.5), cAspen.mul(vec3(0.95, 0.95, 0.85)),
      select(k.lessThan(2.5), cAspen.mul(vec3(1.05, 1.08, 0.9)), select(k.lessThan(3.5), cAspen.mul(vec3(0.42, 0.53, 0.6)), cAspen.mul(vec3(0.9, 1.0, 0.8))))));
    // the real aspens' sunlit yellow-green, varying tree to tree; less self-shadow (it read as one dark lump), the
    // tops lit by the sky
    const vari = mix(0.85, 1.3, sd);
    const ao = mix(0.7, 1, smoothstep(-1.2, 0.8, cy)).mul(mix(0.85, 1, nl.z)).mul(float(1).add(max(nl.y, 0).mul(0.25)));
    // in the crown's shade (the real trees' trunks take their crown's shadow): fully lit, the aspens' white trunks under a
    // bluff at 300-600 m stood as a row of pale pickets
    const bark = select(k.lessThan(0.5).or(k.greaterThan(4.5)), vec3(0.62, 0.6, 0.52), vec3(0.16, 0.14, 0.12)).mul(0.5);
    const isTrunk = trunk.mul(float(1).sub(crown));
    const clump = leafClusters({ sd, cx, cy, fw, nearDet, isCone, isTrunk });
    // a spruce's sprays: the upper face lit toward the lip, the shade under the tier above, the gaps dark, and near
    // (a spray tens of px) the needle sprigs
    const face = mix(float(1.08), float(0.7), smoothstep(0.1, 0.9, sv)).mul(mix(0.42, 1.1, clumpS));
    const sprig = grain.mul(0.22).mul(clumpS);
    const whorl = mix(float(1), face.add(sprig), tierD);
    const base = mix(leaf.mul(vari).mul(ao).mul(1.2).mul(clump).mul(whorl), bark, isTrunk);
    // coverage goes to alpha to coverage (MSAA): soft, stable edges without TAA
    return vec4(shade(u, base, N, positionWorld, { translucent: float(0.35).mul(float(1).sub(isTrunk)), transmit: u.leafGlow.mul(0.6).mul(float(1).sub(isTrunk)), hemi: 0.7 }), alpha);
  })();
}

export function createFarTrees(u) {
  const casters = { crowns: new Float32Array(SHCAP * 8), nCrowns: 0, bluffs: [], version: 0 };
  const group = new THREE.Group();
  const arrs = [0, 1].map(() => attributeArray(MAXT, 'vec4'));
  const [r0, r1] = arrs.map((a) => storage(a.value, 'vec4', MAXT).toReadOnly().element(instanceIndex));
  // r0 (x, ground y, z, height), r1 (crown radius, kind, seed 0..1, near fade start m)
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  mat.alphaToCoverage = true;
  {
    const H = r0.w, R = r1.x, kind = r1.y, seed = r1.z, near = r1.w;
    const root = r0.xyz;
    const toCam = cameraPosition.sub(root);
    const dist = length(toCam.xz).max(1);
    const fwd = vec3(toCam.x, 0, toCam.z).div(dist); // horizontal, toward the camera
    const rgt = vec3(fwd.z, 0, fwd.x.negate());
    // pixel clamp: a crown never narrower than ~2 px
    const wpp = length(toCam).mul(2).div(cameraProjectionMatrix.element(1).y.mul(screenSize.y));
    const grow = max(float(1), wpp.mul(2).div(R.mul(2)));
    const vid = vertexIndex.toUint();
    const cu = float(vid.mod(uint(2))).mul(2).sub(1), cv = float(vid.div(uint(2)));
    const halfW = R.mul(1.18).mul(grow);
    // the card stands at the crown's front (one radius toward the camera), not through the trunk: a belt wall or bluff
    // shell as wide as the crown otherwise hid everything but the tops poking over it
    // Seen from the air the card tilts back toward the camera about the crown's middle (a spherical billboard), so
    // a crown seen from above is a crown, not an edge-on sliver; level views keep the upright card and its trunk.
    const center = root.add(vec3(0, H.mul(0.65), 0));
    const n3 = normalize(cameraPosition.sub(center));
    const upv = normalize(cross(n3, rgt));
    const pos = center.add(n3.mul(R)).add(rgt.mul(cu.mul(halfW))).add(upv.mul(cv.mul(1.04).sub(0.65).mul(H).mul(grow)));
    // the near hand-over: each crown switches on whole at its own distance between near + 5 and near + 50 m (an
    // alpha fade dithered them into gray ghosts over the real trees)
    const fadeIn = select(near.lessThan(1), float(1), step(near.add(5).add(seed.mul(45)), dist)); // near 0: always
    mat.positionNode = select(fadeIn.greaterThan(0.001), pos, vec3(0, -1e5, 0));
    const vUV = varying(vec2(cu.mul(1.18), cv.mul(1.04))); // x in crown radii, y in tree heights
    const vRH = varying(R.div(H)), vKind = varying(kind), vSeed = varying(seed), vFade = varying(fadeIn);
    // trunks show under the crowns while they are over ~half a pixel wide (~600-1000 m at 30 deg, further through a
    // long lens), then the crowns merge over a dark base (07-far-impostors.md, rule 6)
    const vTrunkFar = varying(smoothstep(0.25, 0.5, H.mul(0.025).div(wpp)));
    const vRgt = varying(rgt), vFwd = varying(n3), vUp = varying(upv), vAir = varying(smoothstep(0.25, 0.55, n3.y));
    const cAspen = color(palette.aspenLeaf);
    mat.colorNode = farTreeColor(u, { vUV, vRH, vKind, vSeed, vFade, vTrunkFar, vRgt, vFwd, vUp, vAir }, cAspen);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(4 * 3), 3));
  geo.setIndex([0, 1, 2, 1, 3, 2]);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'far-trees';
  mesh.frustumCulled = false;
  mesh.count = 0;
  group.add(mesh);

  const stats = { trees: 0, bluffs: 0, belts: 0, yards: 0, woods: 0 };
  // the valley woods (the far canopy's crown layer): clumps of aspens on a world-aligned 24 m grid where the woods
  // mask is high, within 4 km; sampled only when the camera moves 400 m (valleyCoverSmoothCpu is not cheap)
  const woods = []; let wKey = '';
  // chunks of 480 m, each sampled once (until a valley param changes); moving only samples the chunks coming into
  // range (re-sampling the whole 7 km window every 400 m of travel was a ~100 ms hitch)
  const CH = 480, chunks = new Map(); let chKey = '';
  function woodsChunk(p, qx, qz) {
    const out = [];
    const G = 15, C = 60;
    const bandMax = woodsReach(p);
    const wAt = (x, z) => valleyCoverSmoothCpu(p, x, z).woods;
    // The walls with woods reach past the main band: side coulees ~1.8 km from the centerline, and the road coulee
    // ~3 km along the highway (its woods had no crowns). So: a 60 m coarse pass, then the 15 m grid only inside
    // coarse cells that touch woods (the mask changes over ~100 m).
    if (valleyBandCpu(p, qx * CH + CH / 2, qz * CH + CH / 2) > bandMax + CH) return out;
    for (let a = 0; a < CH / C; a++) for (let b = 0; b < CH / C; b++) {
      const x0 = qx * CH + a * C, z0 = qz * CH + b * C;
      if (valleyBandCpu(p, x0 + C / 2, z0 + C / 2) > bandMax) continue;
      if (Math.max(wAt(x0, z0), wAt(x0 + C, z0), wAt(x0, z0 + C), wAt(x0 + C, z0 + C), wAt(x0 + C / 2, z0 + C / 2)) < 0.2) continue;
      for (let i = 0; i < C / G; i++) for (let j = 0; j < C / G; j++) {
        const gx = Math.round(x0 / G) + i, gz = Math.round(z0 / G) + j;
        const r = unit2(8811, gx, gz);
        const x = gx * G + (r - 0.5) * 14, z = gz * G + (unit2(8813, gx, gz) - 0.5) * 14; // nearly the whole cell: +/-5 m showed the grid's rows
        if (!woodsAt(p, x, z)) continue;
        out.push([x, z, r, groundYcpu(p, x, z)]); // its ground height once, here
      }
    }
    return out;
  }
  function sampleWoods(p, cx, cz) {
    const ck = [terrainKey(p), p.fieldEdge].join('|');
    const kk = [Math.round(cx / 400), Math.round(cz / 400), ck].join('|');
    if (kk === wKey) return;
    wKey = kk;
    if (ck !== chKey) { chunks.clear(); chKey = ck; }
    woods.length = 0;
    if (!(p.valley > 0.5)) return;
    const R = 3500;
    for (let qx = Math.floor((cx - R) / CH); qx <= Math.floor((cx + R) / CH); qx++) {
      for (let qz = Math.floor((cz - R) / CH); qz <= Math.floor((cz + R) / CH); qz++) {
        const k = qx + ',' + qz;
        let ch = chunks.get(k);
        if (!ch) { ch = woodsChunk(p, qx, qz); chunks.set(k, ch); }
        for (const w of ch) if (Math.hypot(w[0] - cx, w[1] - cz) <= R) woods.push(w);
      }
    }
    if (chunks.size > 2000) chunks.clear(); // a long flight: start over (the next refresh refills what is near)
  }
  const bl = [];
  let key = '';
  // ground heights by tree position, kept across refreshes (the same trees recur as the camera moves; the lookups
  // were most of a ~70 ms refresh every 150 m of travel); cleared when the world's params change
  const gy = new Map(); let gyKey = '';
  const bluffTrees = new Map();
  // The pieces of a refresh, each putting the trees of one source; ctx = { p, camera, cx, cz, put, nearReal, groundAt }.
  function putBluffs(ctx) {
    const { p, cx, cz, put, nearReal, groundAt } = ctx;
    // bluffs: around the edge every ~6 m, a sparse inside on a jittered 10 m grid
    listBluffs(p, cx, cz, RANGE, bl);
    for (const b of bl) {
      // each bluff's trees once (until a param changes): [x, z, H, R, near, seed] by bluff id; ground from the memo
      const bk = b.id + '|' + b.cx + '|' + b.cz;
      let tr = bluffTrees.get(bk);
      if (!tr) {
        tr = [];
        const c = Math.cos(b.rot), s = Math.sin(b.rot);
        const ring = 2 * Math.PI * b.R * Math.sqrt((1 + b.aspect * b.aspect) / 2);
        const m = Math.max(8, Math.round(ring / 6));
        for (let k = 0; k < m; k++) {
          const th = (k + unit2(3, b.id, k)) / m * 2 * Math.PI;
          const e = edgeCpu(b.id, th) + 0.5 / b.R; // at the outline, so the edge trees' trunks stand in front of the shell
          const lx = Math.cos(th) * e * b.R * b.aspect, lz = Math.sin(th) * e * b.R;
          const r = unit2(7, b.id, k);
          const H = b.H * (0.62 + 0.25 * r); // a bluff domes: younger, shorter suckers at its edge
          const x = b.cx + lx * c - lz * s, z = b.cz + lx * s + lz * c;
          tr.push(x, z, H, H * (0.17 + 0.08 * unit2(9, b.id, k)), -1, unit2(11, b.id, k), groundAt(x, z)); // near -1: nearReal
        }
        for (let gx = -b.R * b.aspect; gx < b.R * b.aspect; gx += 10) for (let gz = -b.R; gz < b.R; gz += 10) {
          const jx = gx + (unit2(Math.round(gz), b.id + 7, Math.round(gx)) - 0.5) * 7, jz = gz + (unit2(Math.round(gz), b.id + 9, Math.round(gx)) - 0.5) * 7;
          const lx = jx / (b.R * b.aspect), lz = jz / b.R;
          if (Math.hypot(lx, lz) > edgeCpu(b.id, Math.atan2(lz, lx)) * 0.82) continue;
          const r = unit2(Math.round(jz), b.id + 3, Math.round(jx));
          const rad = Math.hypot(lx, lz);
          const H = b.H * (0.78 + 0.32 * (1 - rad * rad)) * (0.9 + 0.2 * r);
          const x = b.cx + jx * c - jz * s, z = b.cz + jx * s + jz * c;
          tr.push(x, z, H, H * 0.2, 60, r, groundAt(x, z)); // real trees stand only in the edge band: the inside's crowns come in from 60 m
        }
        bluffTrees.set(bk, tr);
      }
      for (let i = 0; i < tr.length; i += 7) put(tr[i], tr[i + 1], tr[i + 2], tr[i + 3], 0, tr[i + 5], tr[i + 4] < 0 ? nearReal : tr[i + 4], tr[i + 6]);
      stats.bluffs = bl.length;
    }
    if (bluffTrees.size > 4000) bluffTrees.clear();
  }
  function putBelts(ctx) {
    const { p, cx, cz, put, nearReal } = ctx;
    // field shelterbelts: along each row every ~5 m (ash and poplar hand over from real trees; spruce, caragana do not)
    if (p.shelterbelts > 0) {
      const belts = beltsAt(p, cx, cz, RANGE);
      stats.belts = belts.length;
      for (const b of belts) {
        const S = BELT_SPECIES[b.sp], kind = [4, 1, 2, 3][b.sp];
        const L = b.a1 - b.a0, step = b.sp === 0 ? 3.5 : 5;
        const near = b.sp === 1 || b.sp === 2 ? nearReal : 0; // spruce and caragana have no real trees: crowns at every distance
        for (let s = 4; s < L - 4; s += step) {
          const r = unit2(3, b.id + 51, Math.round(s));
          const [x, z] = beltPoint(b, s + (r - 0.5) * 2);
          const H = S.H * (0.8 + 0.35 * r);
          put(x, z, H, b.sp === 3 ? H * 0.2 : Math.max(S.W * (0.75 + 0.4 * r), H * 0.2), kind, r, near);
        }
      }
    }
  }
  function putYards(ctx) {
    const { p, cx, cz, put, nearReal } = ctx;
    // farmyard shelterbelts: the three rows along the lot's two outer sides (farmyards.js), spruce, deciduous, caragana
    if (p.farmyards > 0.5) {
      const R = RANGE * 0.8;
      const q0 = Math.floor((cx - R) / Q), q1 = Math.floor((cx + R) / Q), s0 = Math.floor((cz - R) / Q), s1 = Math.floor((cz + R) / Q);
      let yards = 0;
      for (let qi = q0; qi <= q1; qi++) for (let qj = s0; qj <= s1; qj++) {
        const y = yardOfCpu(p, qi, qj);
        if (!y || Math.hypot(y.ox - cx, y.oz - cz) > R) continue;
        yards++;
        yardRowTrees(y, (x, z, H, w, kind, r) => put(x, z, H, w, kind, r, kind === 1 ? nearReal : 0)); // the deciduous row hands over to real trees (trees.js)
      }
      stats.yards = yards;
    }
  }
  function putTowns(ctx) {
    const { p, cx, cz, put } = ctx;
    // rail towns (farmyards.js lays out the houses): a prairie town from the road is a clump of old elms, ash and
    // poplars with the elevators standing over it; its two shelterbelts were 9-10 m walls with nothing above them
    if (p.rail > 0.5) {
      const k0 = Math.floor((cz - RANGE - TOWN_HALF) / TOWN_SPACING) - 1, k1 = Math.ceil((cz + RANGE + TOWN_HALF) / TOWN_SPACING) + 1;
      for (let k = k0; k <= k1; k++) {
        const t = townCpu(p, k);
        if (Math.abs(t.zc - cz) > RANGE + TOWN_HALF || Math.abs(p.railX - cx) > RANGE) continue;
        if (!valleyClearCpu(p, p.railX + 150, t.zc, 400)) continue; // no town on the trestle (as farmyards.js)
        const id = t.id % 1000003;
        const tree = (x, z, h, i, j) => {
          const r = unit2(5, id + i, j), r2 = unit2(11, id + i, j);
          const H = h * (0.75 + 0.45 * r);
          put(x + (r2 - 0.5) * 3, z + (r - 0.5) * 3, H, H * (0.34 + 0.14 * r2), r2 < 0.25 ? 2 : 1, r, 0); // no real trees in towns
        };
        // the belts on the north and east sides (where farmyards.js's hedges stand), with a few trees lost
        for (let a = 4; a < 280; a += 5.5) if (unit2(3, id, Math.round(a)) > 0.12) tree(p.railX + 50 + a, t.zc + TOWN_HALF - 6, 14, 1, Math.round(a));
        for (let a = 4; a < 2 * TOWN_HALF; a += 5.5) if (unit2(4, id, Math.round(a)) > 0.12) tree(p.railX + TOWN_X1 - 6, t.zc - TOWN_HALF + a, 13, 2, Math.round(a));
        // street trees on the verges of the avenues between the house columns (houses at railX + 110 + 45 gx), every ~11 m,
        // about two in three
        for (let gx = 0; gx < 5; gx++) for (let b = -160; b <= 160; b += 11) {
          if (unit2(6, id + 3 + gx, b + 200) < 0.35) continue;
          tree(p.railX + 87.5 + gx * 45 + (unit2(7, id + 9 + gx, b + 200) < 0.5 ? -7.5 : 7.5), t.zc + b, 15, 4 + gx, b + 200); // on a verge of the avenue
        }
      }
    }
  }
  function putWoods(ctx) {
    const { p, camera, put } = ctx;
    // valley woods: clumps of a few aspens each (a wider, lumpier crown), from beyond the real woods' 140 m
    sampleWoods(p, camera.position.x, camera.position.z);
    for (const [x, z, r, y] of woods) {
      const H = woodsHeight(r);
      put(x, z, H, H * (0.3 + 0.1 * unit2(5, Math.round(x), Math.round(z))), 5, r, 140, y); // wide clumps that close the canopy (from 60 m they read as cardboard cutouts when seen from above)
    }
    stats.woods = woods.length;
  }
  function follow(camera, p) {
    group.visible = p.trees > 0.5;
    if (!group.visible) return;
    const cx = Math.round(camera.position.x / 150) * 150, cz = Math.round(camera.position.z / 150) * 150;
    const gk = [terrainKey(p), p.bluffs, p.bluffCell, p.bluffDensity, p.bluffRMin, p.bluffRMax, p.bluffElong, p.treeHeightMin,
      p.treeHeightMax, p.shelterbelts, p.farmyards, p.farmDensity, p.treeRange, p.treeCrownWidth, p.fieldEdge].join('|');
    const kk = [cx, cz, gk].join('|');
    if (kk === key) return;
    key = kk;
    if (gk !== gyKey || gy.size > 400000) { gy.clear(); bluffTrees.clear(); gyKey = gk; }
    const groundAt = (x, z) => {
      const k = x + ',' + z; // exact: a rounded key could hand one tree another's height (history-dependent shots)
      let y = gy.get(k);
      if (y === undefined) { y = groundYcpu(p, x, z); gy.set(k, y); }
      return y;
    };
    const A0 = arrs[0].value.array, A1 = arrs[1].value.array;
    let n = 0, nc = 0;
    const cr = casters.crowns;
    const nearReal = p.treeRange - 50;
    const put = (x, z, H, R, kind, seed, near, y) => {
      const d = Math.hypot(x - camera.position.x, z - camera.position.z);
      // every tree is a shadow caster (treeshadow.js), the near ones too (the real trees stand on the same rows)
      if (d < 4400 && nc < SHCAP) { const j = nc++ * 8; cr[j] = x; cr[j + 1] = y ?? groundAt(x, z); cr[j + 2] = z; cr[j + 3] = H; cr[j + 4] = kind === 5 ? Math.max(R, 12) : R; cr[j + 5] = CB[kind]; cr[j + 6] = OP[kind]; cr[j + 7] = kind === 5 ? 2 : 0; } // (2: a closed canopy's crown; the woods' clumps stand on a 15 m grid, so their shadows close only at ~12 m (the clumps sit ~19 m apart), where
      // the real aspens under them (trees.js, a 7 m grid) meet: at the cards' 3-5 m the floor was sunlit between ovals)
      if (n >= MAXT) return;
      if (d > RANGE || d < near - 5) return;
      const i = n * 4;
      A0[i] = x; A0[i + 1] = y ?? groundAt(x, z); A0[i + 2] = z; A0[i + 3] = H;
      A1[i] = R; A1[i + 1] = kind; A1[i + 2] = seed; A1[i + 3] = near;
      n++;
    };
    const ctx = { p, camera, cx, cz, put, nearReal, groundAt };
    putBluffs(ctx);
    putBelts(ctx);
    putYards(ctx);
    putTowns(ctx);
    putWoods(ctx);
    // and the real aspens' own crowns (as trees.js's: radius ~0.2 H x treeCrownWidth), all those trees.js can draw before this rebuilds
    // (140 m of a camera up to 106 m off the 150 m snap); never drawn as cards
    const t0 = performance.now();
    const nc0 = nc;
    woodsAspens(p, cx, cz, 250, (x, z, H) => { put(x, z, H, H * 0.2 * p.treeCrownWidth, 0, 0, Infinity); return nc < SHCAP; });
    stats.aspens = nc - nc0;
    stats.aspenMs = +(performance.now() - t0).toFixed(1);
    for (const a of arrs) a.value.needsUpdate = true;
    mesh.count = n;
    stats.trees = n;
    casters.nCrowns = nc;
    casters.bluffs = bl.filter((b) => Math.hypot(b.cx - camera.position.x, b.cz - camera.position.z) < 4400).map((b) => ({ ...b, y: groundAt(b.cx, b.cz) }));
    casters.version++;
  }
  function dispose() { geo.dispose(); mat.dispose(); }
  return { group, follow, dispose, stats, casters };
}
