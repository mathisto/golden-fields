// The bluff crown shell (trees T2): one opaque, vertex-built mesh per bluff, the far representation and the floor
// under the tree tiers. A polar grid over the bluff outline; the last ring drops to the ground, so a bluff reads as a
// wall with a lumpy, nearly flat top (shape measured from photo 4, reference/README.md):
//   edge height  ~62% of crown height right at the outline, rising to full height ~0.6 R inside
//   top lumps    crown-scale noise (~6 m) of about +/-7% of the height
//   value        wall base darker than the crown (photo: upper crown ~1.7x the lower band)
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, int, cos, sin, mix, smoothstep, clamp, normalize, cross, dFdx, dFdy, select, positionGeometry, length, step,
  positionWorld, instanceIndex, varying, color, Fn, attributeArray, storage, cameraPosition, faceDirection, If, Discard,
} from 'three/tsl';
import { gnoiseNode } from './noise-gpu.js';
import { shade } from './light.js';
import { palette } from './palette.js';
import { listBluffs } from './bluff.js';

export const MAX_BLUFFS = 512;
const SALT = 31337;
// Top rings: x = fraction of the outline radius (y = 1 marks "top"). Wall rings: x = 1, y = height as a fraction of
// the edge height (1 at the crown edge down to 0 on the ground), so the sides carry their own lumps.
const TOP = [0, 0.18, 0.34, 0.48, 0.6, 0.7, 0.78, 0.85, 0.9, 0.94, 0.97, 0.99];
const WALL = [1, 0.8, 0.6, 0.4, 0.2, 0];
const NA = 96;

function polarGrid() {
  const pos = [];
  for (const f of TOP) for (let j = 0; j <= NA; j++) pos.push(f, 2, j / NA);
  for (const h of WALL) for (let j = 0; j <= NA; j++) pos.push(1, h, j / NA);
  const RINGS = [...TOP, ...WALL];
  const idx = [];
  const w = NA + 1;
  for (let i = 0; i < RINGS.length - 1; i++) for (let j = 0; j < NA; j++) {
    const a = i * w + j, b = a + 1, c = a + w, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

export function createBluffShells(u, groundH) {
  const rec0Attr = attributeArray(MAX_BLUFFS, 'vec4');
  const rec1Attr = attributeArray(MAX_BLUFFS, 'vec4');
  const rec0 = storage(rec0Attr.value, 'vec4', MAX_BLUFFS).toReadOnly();
  const rec1 = storage(rec1Attr.value, 'vec4', MAX_BLUFFS).toReadOnly();
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); // the underside shows near the camera
  const a0 = rec0.element(instanceIndex), a1 = rec1.element(instanceIndex);
  const center = a0.xy, R = a0.z, id = a0.w, aspect = a1.x, rot = a1.y, H = a1.z;
  const f = positionGeometry.x;
  const th = positionGeometry.z.mul(Math.PI * 2);
  const isTop = positionGeometry.y.greaterThan(1.5);
  const wallH = positionGeometry.y.min(1); // wall rings: 1 at the crown edge, 0 on the ground
  const edge = float(1).add(gnoiseNode(int(id).add(SALT), vec2(cos(th).mul(1.3).add(id.mul(0.37)), sin(th).mul(1.3))).mul(0.22));
  // the sides: crowns bulge out at mid height and overhang the stems, which stand slightly inside at the foot
  // sampled on the circle (cos, sin) so the noise is periodic in the angle: no seam at 0 / 2 pi
  const ring = vec2(cos(th), sin(th)).mul(R.mul(0.03).max(1.5));
  const bulge = gnoiseNode(int(id).add(SALT + 21), ring.add(vec2(wallH.mul(2.2), wallH.mul(1.3)))).mul(0.05)
    .add(smoothstep(0, 0.5, wallH).mul(0.04)).sub(float(1).sub(smoothstep(0, 0.25, wallH)).mul(0.05));
  const fr = select(isTop, f, float(1).add(bulge));
  // within real-tree range the edge-band aspens (trees.js) are the bluff's boundary: the shell steps ~7 m inward and
  // its top drops a little, becoming the dark interior behind them (per instance, by the nearest edge's distance)
  const dNear = length(center.sub(u.camPos.xz)).sub(R.mul(aspect));
  const edgeTrees = float(1).sub(step(0.5, u.treeLayout)).mul(step(0.5, u.trees));
  // (only from about eye level: from above the crowns the grove needs its full canopy, or it reads as a ring of trees
  // around a sunken middle)
  const camUp = cameraPosition.y.sub(groundH(center)).div(H);
  const near = smoothstep(u.treeRange, u.treeRange.mul(0.85), dNear).mul(edgeTrees);
  const nearEye = near.mul(smoothstep(2.5, 1.2, camUp)); // the lift to the crown base
  // the lowest wall band keeps the full outline: a shrub skirt (wolf willow, chokecherry) under the edge trees
  // (near the camera there is no skirt: the wall lifts to the crown base below)
  const skirt = mix(select(isTop, float(1), smoothstep(0.15, 0.4, wallH)), float(1), nearEye);
  const shrink = float(1).sub(near.mul(skirt).mul(7).div(R.mul(edge)).min(0.6));
  const lx = cos(th).mul(edge).mul(fr).mul(R.mul(aspect)).mul(shrink);
  const lz = sin(th).mul(edge).mul(fr).mul(R).mul(shrink);
  const c = cos(rot), s = sin(rot);
  const xz = center.add(vec2(lx.mul(c).sub(lz.mul(s)), lx.mul(s).add(lz.mul(c))));
  const din = float(1).sub(select(isTop, f, float(1))).mul(edge).mul(R); // meters inside the outline
  // crown humps: rounded peaks (1 - |noise|) at crown scale plus a broader swell
  const hump = float(1).sub(gnoiseNode(int(id).add(SALT + 7), xz.div(5.5)).abs()).mul(2).sub(1);
  const lump = hump.mul(0.65).add(gnoiseNode(int(id).add(SALT + 13), xz.div(16)).mul(0.35));
  const prof = mix(float(u.bluffEdgeHeight), float(1), smoothstep(0, R.mul(0.6), din)).mul(float(1).add(lump.mul(u.bluffLumps)));
  const g = groundH(xz);
  const yTop = g.add(H.mul(prof).mul(float(1).sub(near.mul(0.12))));
  // Near the camera the wall stops at the edge trees' crown base (~40% of the height): seen from eye level the shell
  // is then a canopy over the grove, and between the edge trees' trunks we look into the stand (the far side's edge
  // trees, the ground) instead of at a black hill; its underside (double-sided) is the shaded ceiling of leaves.
  const foot = g.sub(0.3).add(nearEye.mul(H.mul(0.4).add(0.3)));
  const y0 = select(isTop, yTop, foot.add(yTop.sub(foot).mul(wallH)));
  // within ~30 m of the outline (and inside it) the shell sinks out of sight: closer, its underside hung overhead as a
  // flat dark plank; the real edge trees carry the view there
  const sinkK = smoothstep(30, 15, dNear).mul(edgeTrees).mul(smoothstep(2.5, 1.2, camUp)); // (from about eye level only, as the lift)
  const y = mix(y0, g.sub(2), sinkK);
  const wp = vec3(xz.x, y, xz.y);
  mat.positionNode = wp;
  const vH = varying(clamp(y.sub(g).div(H), 0, 1)); // height fraction above the ground
  const vLump = varying(lump);
  const vNear = varying(nearEye);
  // is the camera inside the outline? (then the underside stays hidden: we look up into the edge trees' crowns)
  const rel = u.camPos.xz.sub(center);
  const relL = vec2(rel.x.mul(cos(rot)).add(rel.y.mul(sin(rot))), rel.y.mul(cos(rot)).sub(rel.x.mul(sin(rot))));
  const vInside = varying(step(length(vec2(relL.x.div(R.mul(aspect)), relL.y.div(R))), 1.1));
  const vOut = varying(normalize(vec3(lx.mul(c).sub(lz.mul(s)), 0, lx.mul(s).add(lz.mul(c)))));
  const leaf = color(palette.aspenLeaf);
  mat.colorNode = Fn(() => {
    const p = positionWorld;
    const nF = normalize(cross(dFdx(p), dFdy(p)));
    const nFace = select(nF.y.lessThan(-0.2), nF.negate(), nF);
    const under = float(1).sub(step(0, faceDirection)); // 1 on the underside (near shells, seen from below)
    // one crown volume: faceted normal bent toward an outward-and-up crown normal
    const N = normalize(mix(nFace, normalize(vOut.add(vec3(0, 0.8, 0))), u.crownNormals.mul(0.9).min(0.85)));
    const band = smoothstep(0.15, 0.55, vH); // dark stem band at the foot, crown above
    // crowns catch light, hollows between them stay dark; per-crown tint variation
    const tint = mix(float(0.78), float(1.15), vLump.mul(0.5).add(0.5));
    // a canopy seen from outside is mostly shadowed interior leaves: its effective albedo is far below one leaf's
    // T4: up close the interior reads as shadowed foliage, not a wall: leaf-cluster mottling at ~0.6 and ~2 m,
    // with sunlit flecks, faded out with distance (beyond ~80 m it is sub-pixel anyway)
    const near = float(1).sub(smoothstep(20, 80, length(p.sub(cameraPosition))));
    const m1 = gnoiseNode(int(id).add(SALT + 31), p.xz.add(vec2(p.y.mul(0.7), p.y.mul(-0.4))).div(0.6));
    const m2 = gnoiseNode(int(id).add(SALT + 37), vec2(p.x.add(p.z), p.y).div(2.1));
    const fleck = smoothstep(0.35, 0.55, m1.mul(0.7).add(m2.mul(0.5)));
    const mott = mix(float(1), mix(float(0.55), float(1.9), fleck), near);
    // (near the camera the shell is the inner canopy behind the edge trees' sunlit crowns: lighter, or it reads as a
    // black band between them)
    // (under the far crowns of fartrees.js the shell is only the stand's lower band, stems and shrub skirt: at the whole
    // crown's value it was so dark that haze turned it a blue-black slab under green crowns at 1 km)
    const fill = mix(float(1), float(3), step(0.5, u.farTrees));
    const cc = leaf.mul(mix(float(u.bluffBaseDark), float(1), band)).mul(tint).mul(u.bluffValue).mul(mott).mul(vNear.mul(0.8).add(1)).mul(fill);
    // the underside: shaded leaves lit by what comes through and around the canopy
    const ccU = leaf.mul(u.bluffValue).mul(mott).mul(0.6);
    const isU = under.greaterThan(0.5);
    If(isU.and(vInside.greaterThan(0.5)), () => { Discard(); });
    return shade(u, select(isU, ccU, cc), select(isU, vec3(0, -1, 0), N), p, { translucent: select(isU, float(0.8), float(0.25)) });
  })();
  const mesh = new THREE.Mesh(polarGrid(), mat);
  mesh.name = 'bluff-shells';
  mesh.frustumCulled = false;
  mesh.count = 0;

  const list = [];
  let key = '';
  // bluffs around the camera, refreshed when the camera moves a few hundred meters or params change
  function follow(camera, p) {
    const cx = Math.round(camera.position.x / 200) * 200, cz = Math.round(camera.position.z / 200) * 200;
    const k = [cx, cz, p.seed, p.bluffs, p.bluffCell, p.bluffDensity, p.bluffRMin, p.bluffRMax, p.bluffElong,
      p.bluffRange, p.treeHeightMin, p.treeHeightMax, p.road, p.roadX, p.roadCurve, p.roadCurveLen, p.fieldEdge,
      p.hillWavelength, p.farTrees].join('|');
    if (k === key) return;
    key = k;
    listBluffs(p, cx, cz, p.bluffRange, list);
    const n = Math.min(list.length, MAX_BLUFFS);
    const r0 = rec0Attr.value.array, r1 = rec1Attr.value.array;
    for (let i = 0; i < n; i++) {
      const b = list[i];
      r0[i * 4] = b.cx; r0[i * 4 + 1] = b.cz; r0[i * 4 + 2] = b.R; r0[i * 4 + 3] = b.id;
      r1[i * 4] = b.aspect; r1[i * 4 + 1] = b.rot; r1[i * 4 + 2] = b.H * ((p.farTrees ?? 1) > 0 ? 0.45 : 1); r1[i * 4 + 3] = 0; // under the far crowns (fartrees.js) the shell is fill
    }
    rec0Attr.value.needsUpdate = true;
    rec1Attr.value.needsUpdate = true;
    mesh.count = n;
    mesh.visible = n > 0;
  }
  function apply(p) { if (p.bluffs < 0.5) mesh.visible = false; }
  function dispose() { mesh.geometry.dispose(); mat.dispose(); }
  return { mesh, follow, apply, dispose, list };
}
