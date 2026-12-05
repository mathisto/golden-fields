// Far grass tufts, 20-300 m (research grass-far/01, C2): pasture, standing hay and native grass, the heads of
// wheat, durum and flax, and the leaf mounds of lentils and peas. Past the forage blades
// (forage.js, to 25 m) the shell is the grass, and a ground pattern cannot draw what reads there: a 0.3 m sward is
// 20 px tall at 50 m and 6.5 px at 150 m, but a 5 m patch painted on the ground is 1.2 px tall at 150 m. Vertical grain
// (tufts against the gaps between them) only comes from geometry. Four camera-snapped rings of world cells, 0.5, 1, 2
// and 4 m (20-38, 38-76, 76-150, 150-300 m), keep a tuft at about the same size on screen; each is five camera-facing
// tapered triangles rising out of the shell, dark at the foot (the gap) and pale at the tip, in the shell's own color
// (field tint, dead-leaf share). Ring edges are dithered per cell, and the last ring sinks into the shell toward 300 m.
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, uint, int, mix, max, length, smoothstep, select, hash, vertexIndex, instanceIndex, color, Fn,
  cameraPosition, positionWorld, floor, If, varying, uniform, normalize, dot, vec4, attributeArray,
} from 'three/tsl';
import { shade } from './light.js';
import { gnoiseNode } from './noise-gpu.js';
import { palette } from './palette.js';
import { windAt } from './wind.js';
import { fieldAt, fieldAtCpu, fieldRect, gridRoad, gridRoadCpu, grassStraw, STRAW_AXIS, plantsMayStand, CROP, CROP_H, cropGE, cropLE, fieldTint } from './landcover.js';
import { yardAt } from './yards.js';
import { cutHay } from './tracks.js';
import { GRID_DITCH_IN, GRID_DITCH_OUT } from './grid.js';
import { shellHeight } from './plant/canopy.js';
import { cutDelta, isRipe } from './harvest.js';
import { roadClear, terrainKey } from './road.js';
import { bluffSD } from './bluff.js';

const N = 156; // cells per ring side
const RINGS = [[0.5, 20, 38], [1, 38, 76], [2, 76, 150], [4, 150, 300]]; // cell, inner, outer (m)
const VPT = 15; // five triangles

export function createFarTufts(u, groundH) {
  const tuftFwd = uniform(new THREE.Vector2()); // the camera's heading on the ground (0: looking straight down)
  const tuftZoom = uniform(1); // tan(15 deg) / tan(fov / 2)
  const M = N * N * RINGS.length;
  // per tuft, once a frame (compute): rec0 root (x, the shell's height, z) and height over it (0: no tuft), rec1 color,
  // rec2 the wind's bend
  const recs = [0, 1, 2].map(() => attributeArray(M, 'vec4'));
  const cellOf = (idx) => {
    const ring = idx.div(uint(N * N)), local = idx.mod(uint(N * N));
    const pickR = (k) => select(ring.equal(uint(0)), float(RINGS[0][k]), select(ring.equal(uint(1)), float(RINGS[1][k]), select(ring.equal(uint(2)), float(RINGS[2][k]), float(RINGS[3][k]))));
    const cell = pickR(0);
    // through a long lens the rings sit at their effective distance (d / zoom), so a tuft keeps its size on screen; a
    // ring then reaches past its grid (N cells), which slides ahead along the view to cover the narrower wedge
    const zr = tuftZoom.max(1);
    const ahead = tuftFwd.mul(max(pickR(2).mul(zr).sub(cell.mul(N / 2)), 0));
    const cx = int(floor(u.camPos.x.add(ahead.x).div(cell))).sub(N / 2).add(int(local.mod(uint(N))));
    const cz = int(floor(u.camPos.z.add(ahead.y).div(cell))).sub(N / 2).add(int(local.div(uint(N))));
    return { ring, pickR, cell, cx, cz, zr };
  };
  const cWheat = color(palette.cropWheat), cDurum = color(palette.cropDurum), cFlax = color(palette.cropFlax), cRipe = color(palette.cropWheatRipe);
  const cFlaxBloom = color(palette.flaxBloom).mul(vec3(0.82, 0.92, 1.25)); // (as canopy.js: massed, more saturated)
  const cLentils = color(palette.cropLentils), cPeas = color(palette.cropPeas);
  const cPasture = color(palette.cropPasture), cHay = color(palette.hayStanding), cNative = color(palette.nativeGrass);
  const strawAx = color(STRAW_AXIS[0]).sub(color(STRAW_AXIS[1]));
  const cDitch = color(palette.ditchGreen), cDitchStraw = color(STRAW_AXIS[0]); // (as forage.js's ditch brome)
  const cLeaf = color(palette.understoryLeaf), cLeafPale = color(0x5e7232), cLeafDark = color(0x3a5527); // (cLeaf as forage.js's understory)
  const computeK = Fn(() => {
    const i = instanceIndex;
    const { ring, pickR, cell, cx, cz, zr } = cellOf(i);
    const hk = (salt) => hash(uint(cx).mul(73856093).bitXor(uint(cz).mul(19349663)).bitXor(ring.mul(83492791)).add(uint(salt)));
    const xz = vec2(float(cx).add(hk(1)), float(cz).add(hk(2))).mul(cell);
    const rel = xz.sub(u.camPos.xz), dist = length(rel);
    const jit = hk(3).sub(0.5).mul(0.3).add(1); // ring edges dithered +-15% per cell
    recs[0].element(i).assign(vec4(0));
    // (the first ring still starts at 20 m, where the stems and blades end: scaled, it left a smooth gap past them)
    If(dist.greaterThanEqual(pickR(1).mul(select(ring.equal(uint(0)), float(1), zr)).mul(jit)).and(dist.lessThan(pickR(2).mul(zr).mul(jit)))
      .and(dot(rel, tuftFwd).greaterThan(dist.mul(-0.3))), () => { // (not behind the camera; fwd is 0 looking straight down)
      const f = fieldAt(u, xz);
      const hay = cutHay(u, xz, f.hay, f.ns);
      const native = cropGE(f.crop, CROP.NATIVE);
      // wheat and durum too: their heads over the leaves past the stems' band (cereal.js, to 20-30 m), which ended
      // against a smooth shell
      const flax = cropGE(f.crop, CROP.FLAX).and(cropLE(f.crop, CROP.FLAX));
      const ripe = isRipe(f), stubble = ripe.and(cutDelta(u, xz, fieldRect(u, xz), f).x.greaterThan(0)); // (harvest.js)
      const cereal = cropGE(f.crop, CROP.WHEAT).and(cropLE(f.crop, CROP.DURUM)).and(stubble.not()).or(flax);
      // lentils and peas: their leaf tufts (legumes.js) end at 26 m, and past them the field was a smooth sheet
      const legume = cropGE(f.crop, CROP.LENTILS).and(cropLE(f.crop, CROP.PEAS)), pea = cropGE(f.crop, CROP.PEAS);
      const grass = cropGE(f.crop, CROP.PASTURE).and(cropLE(f.crop, CROP.NATIVE)).and(native.or(hay.lessThan(1.5)))
        .and(native.not().or(hk(5).lessThan(0.5))).or(cereal).or(legume); // native bunchgrass: sparser
      // a grid road's ditch (canopy.js paints it from the gravel's edge to GRID_DITCH_OUT; forage.js's brome stands in it to 25 m): past
      // the blades it was a flat olive band along every grid road
      const gd = gridRoad(u, xz), outside = roadClear(u, xz).greaterThan(u.fieldEdge.add(0.5)).and(yardAt(u, xz).lessThan(0.5));
      const ditch = gd.greaterThan(GRID_DITCH_IN).and(gd.lessThan(GRID_DITCH_OUT)).and(outside);
      If(ditch, () => {
        const g = groundH(xz);
        recs[0].element(i).assign(vec4(xz.x, g.add(shellHeight(u, xz, f, dist).cropHE), xz.y, mix(0.15, 0.45, hk(8)).mul(float(1).sub(smoothstep(240, 300, dist.div(zr))))));
        recs[1].element(i).assign(vec4(mix(cDitch.mul(1.45), cDitchStraw, hk(9).mul(0.35)).mul(mix(0.88, 1.12, hk(7))), cell.mul(0.75).mul(mix(0.7, 1.3, hk(6)))));
        const wnd = windAt(u, xz, { h: 0.4, bands: 2 });
        recs[2].element(i).assign(vec4(wnd.dir.mul(wnd.speed.mul(wnd.speed).mul(0.004).min(0.5)), 0, 0));
      });
      // the valley woods' understory (forage.js's leaves end at 25 m): low mounds of shrub and sucker on the floor,
      // which canopy.js lifts dist * 0.004 + 6 cm; gone by ~190 m, where the shell starts rising to the crowns
      const woods = cropGE(f.crop, CROP.WOODS).and(ditch.not()).and(outside).and(hk(5).lessThan(0.6)).and(bluffSD(u, xz).greaterThan(0));
      If(woods, () => {
        const g = groundH(xz).add(dist.mul(0.004)).add(0.06);
        recs[0].element(i).assign(vec4(xz.x, g, xz.y, mix(0.4, 1.0, hk(8)).mul(float(1).sub(smoothstep(150, 190, dist)))));
        const leaf = select(hk(9).lessThan(0.25), cLeafPale, select(hk(9).lessThan(0.5), cLeafDark, cLeaf)); // rose and saskatoon, chokecherry, aspen suckers
        recs[1].element(i).assign(vec4(leaf.mul(mix(0.88, 1.12, hk(10))), cell.mul(0.75).mul(mix(0.7, 1.3, hk(6))).mul(2.5)));
        recs[2].element(i).assign(vec4(0, 0, 4, 0));
      });
      If(ditch.not().and(grass).and(plantsMayStand(u, xz)).and(bluffSD(u, xz).greaterThan(0)), () => {
        const isHay = native.not().and(hay.greaterThan(0.5));
        const g = groundH(xz);
        const over = select(legume, mix(0.03, select(pea, float(0.12), float(0.08)), hk(8)), select(flax, mix(0.06, 0.15, hk(8)), select(cereal, mix(0.08, 0.22, hk(8)), select(isHay, mix(0.1, 0.3, hk(8)), select(native, mix(0.15, 0.4, hk(8)), mix(0.1, 0.32, hk(8)))))))
          .mul(float(1).sub(smoothstep(240, 300, dist.div(zr))));
        // the shell's color here: the field's kind and tint, and its dead-leaf share (footprint from the distance)
        const kindC = select(legume, select(pea, cPeas, cLentils), select(cereal, select(flax, cFlax, select(cropLE(f.crop, CROP.WHEAT), select(ripe, cRipe, cWheat), cDurum)),
          select(native, cNative, select(isHay, cHay, cPasture))));
        const knoll = g.sub(groundH(xz.add(vec2(70, 0))).add(groundH(xz.sub(vec2(70, 0)))).add(groundH(xz.add(vec2(0, 70)))).add(groundH(xz.sub(vec2(0, 70)))).mul(0.25));
        const straw = grassStraw(u, xz, dist.mul(dist).mul(3.06e-4).div(max(u.camPos.y.sub(g), 1)), {}, knoll).mul(select(cereal.or(legume), float(0), float(1)));
        const wnd = windAt(u, xz, { h: 0.4, bands: 2 });
        recs[0].element(i).assign(vec4(xz.x, g.add(select(legume, select(pea, float(CROP_H.peas), float(CROP_H.lentils)), select(flax, float(CROP_H.flax), select(cereal, select(ripe, float(CROP_H.ripe), float(CROP_H.cereal)), select(isHay, float(CROP_H.hay), float(CROP_H.grazed)))))), xz.y, over));
        recs[1].element(i).assign(vec4(kindC.mul(fieldTint(f)).add(strawAx.mul(straw)).max(0.005).mul(mix(0.92, 1.08, hk(7))), cell.mul(0.75).mul(mix(0.7, 1.3, hk(6))).mul(select(legume, float(2.5), float(1)))));
        recs[2].element(i).assign(vec4(wnd.dir.mul(wnd.speed.mul(wnd.speed).mul(0.004).min(0.5)), select(legume, float(3), select(flax, float(2), select(cereal, float(1), float(0)))), 0));
      });
    });
  })().compute(M).setName('farTufts');

  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  const { ring, cell, cx, cz, zr } = cellOf(instanceIndex);
  const r0 = recs[0].element(instanceIndex), r1 = recs[1].element(instanceIndex), r2 = recs[2].element(instanceIndex);
  const vid = vertexIndex.toUint(), tri = vid.div(uint(3)), corner = vid.mod(uint(3));
  const hb = (salt) => hash(uint(cx).mul(2654435761).bitXor(uint(cz).mul(40503)).bitXor(ring.mul(97)).bitXor(tri.mul(131)).add(uint(salt)));
  const tip = corner.equal(uint(2));
  // a woods shrub (kind 4): the five triangles fan from its foot into a half dome facing the camera, its rim ragged
  // per spoke; lit by the dome's normal, so it rounds into shade on the side away from the sun
  const shrub = r2.z.greaterThan(3.5);
  const hi = (salt) => hash(uint(cx).mul(2654435761).bitXor(uint(cz).mul(40503)).bitXor(ring.mul(97)).add(uint(salt)));
  const spoke = select(corner.equal(uint(1)), tri, tri.add(uint(1)));
  const ang = float(spoke).mul(Math.PI / 5), rag = select(corner.equal(uint(0)), float(0), mix(0.72, 1.05, hash(uint(cx).mul(2654435761).bitXor(uint(cz).mul(40503)).bitXor(ring.mul(97)).bitXor(spoke.mul(7919)).add(uint(17)))));
  const camDir = Fn(() => { const d = u.camPos.xz.sub(r0.xz); return d.div(max(length(d), 1)); })();
  const sPerp = vec2(camDir.y.negate(), camDir.x);
  const sOut = vec3(sPerp.x.mul(ang.cos()), ang.sin(), sPerp.y.mul(ang.cos()));
  mat.positionNode = Fn(() => {
    const out = vec3(0, -10000, 0).toVar();
    If(r0.w.greaterThan(0), () => {
      const xz = r0.xz, over = r0.w, w = r1.w;
      const rel = xz.sub(u.camPos.xz), dist = length(rel);
      const toCam = rel.negate().div(max(dist, 1));
      const perp = vec2(toCam.y.negate(), toCam.x);
      const off = hb(2).sub(0.5).mul(w);
      const root = xz.add(perp.mul(off)).add(toCam.mul(hb(3).sub(0.5).mul(cell).mul(0.4)));
      const half = max(w.mul(mix(0.05, 0.09, hb(4))), dist.div(zr).mul(2.3e-4)); // (at least ~1.5 px wide)
      const h = over.mul(mix(0.5, 1.2, hb(1)));
      const bend = r2.xy.add(perp.mul(hb(5).sub(0.5).mul(1.2))).mul(h);
      const pxz = select(tip, root.add(bend), root.add(perp.mul(select(corner.equal(uint(0)), half.negate(), half))));
      out.assign(vec3(pxz.x, select(tip, r0.y.add(h), r0.y.sub(0.04)), pxz.y));
      If(shrub, () => {
        const W = w.mul(0.5).mul(mix(0.8, 1.2, hi(4))), Hs = over.mul(mix(0.6, 1.1, hi(1)));
        const at = r0.xz.add(perp.mul(hi(2).sub(0.5).mul(w).mul(0.5))).add(sPerp.mul(ang.cos().mul(W).mul(rag)));
        out.assign(vec3(at.x, r0.y.sub(0.04).add(ang.sin().mul(Hs).mul(rag)), at.y));
      });
    });
    return out;
  })();
  const vT = varying(select(shrub, ang.sin().mul(rag), select(tip, float(1), float(0)))), vK = varying(r2.z), vCer = vK.min(1);
  // flax in bloom: green stems, the flowers on top (the whole spike blue read as blue-gray blades near)
  const vC = varying(r1.xyz), flaxT = u.flaxBloom.mul(0.85).mul(select(vK.greaterThan(2.5), float(0), vK.sub(1).max(0)));
  const vShrubN = varying(normalize(sOut.mul(select(corner.equal(uint(0)), float(0), float(1))).add(vec3(camDir.x, 0.4, camDir.y).mul(0.7))));
  const vLeg = select(vK.greaterThan(2.5), float(1), float(0));
  const cHead = color(palette.cerealHead);
  mat.colorNode = Fn(() => {
    const toCam = cameraPosition.sub(positionWorld);
    const V = toCam.div(length(toCam));
    // darker than the shell at the foot (the gap between tufts), paler at the tip; a seeded crop's heads stand
    // closer and more even than bunchgrass (less contrast)
    // (a cereal's also take the shell's sheen at a grazing view, the heads paling it toward vec3(0.6, 0.64, 0.4) by
    // ~0.2 as canopy.js does: in its plain color the far field went ~25% darker than the shell it stood in)
    const pale = vec3(0.6, 0.64, 0.4);
    const c0 = mix(mix(vC, mix(vC, pale, 0.15), vCer).mul(mix(0.72, 0.9, vCer)), mix(mix(vC, mix(vC, pale, 0.3), vCer), cFlaxBloom, flaxT).mul(mix(1.15, 1.06, vCer)), vT);
    // a legume mound: the shaded interior at the foot (as the shell under legumes.js's tufts), its own leaves on top
    const cL = mix(mix(vC.mul(0.62), vC.mul(1.04), vT), c0, float(1).sub(vLeg));
    const c = mix(cL, cHead, smoothstep(5, 0.5, V.y.mul(57.3)).mul(0.12).mul(float(1).sub(vCer))); // the shell's pale lift toward the horizon (grass only)
    // (a cereal's heads are lit as the shell under them, up: leaning toward the camera, they went paler than it with
    // the sun behind the camera and darker against it)
    // a shrub's leaves: ~15 cm clusters, dark gaps into the bush between them, a few lit; flat by ~150 m
    const ln = gnoiseNode(int(7411), vec2(positionWorld.x.add(positionWorld.z), positionWorld.y).mul(6.5));
    const mott = mix(float(1), mix(0.55, 1, smoothstep(-0.45, -0.1, ln)).mul(mix(1, 1.15, smoothstep(0.3, 0.6, ln))),
      smoothstep(150, 90, length(toCam)).mul(select(vK.greaterThan(3.5), float(1), float(0))));
    const Ng = normalize(vec3(0, 1, 0).add(vec3(V.x, 0, V.z).mul(float(0.3).mul(float(1).sub(vCer)))));
    return shade(u, c.mul(mott), select(vK.greaterThan(3.5), normalize(vShrubN), Ng), positionWorld, { translucent: 0.3, hemi: 0, sunMul: u.treeSun(positionWorld.xz), ambMul: u.treeAmb(positionWorld.xz) });
  })();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(VPT * 3), 3));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'far-tufts';
  mesh.frustumCulled = false;
  mesh.count = M;

  // drawn only when a forage, cereal or pulse field or the right-of-way lies within 250 m: an 11x11 CPU probe of the field map at
  // 50 m, redone when the camera crosses a 25 m cell
  let on = false, near = false, key = '';
  const dir = new THREE.Vector3();
  function follow(camera, p, renderer) {
    camera.getWorldDirection(dir);
    tuftZoom.value = Math.tan(Math.PI / 12) / Math.tan((camera.fov * Math.PI) / 360);
    const l = Math.hypot(dir.x, dir.z);
    tuftFwd.value.set(l > 0.3 ? dir.x / l : 0, l > 0.3 ? dir.z / l : 0);
    if (p) {
      const k = [Math.round(camera.position.x / 25), Math.round(camera.position.z / 25), Math.round(tuftZoom.value * 4), terrainKey(p)].join('|');
      if (k !== key) {
        key = k; near = false;
        const st = 50 * Math.max(tuftZoom.value, 1); // (the rings reach out with the zoom)
        for (let i = -5; i <= 5 && !near; i++) for (let j = -5; j <= 5 && !near; j++) {
          const c = fieldAtCpu(p, camera.position.x + i * st, camera.position.z + j * st).crop;
          if (c >= CROP.WHEAT) near = true; // (WOODS too: the woods' understory)
        }
        if (gridRoadCpu(p, camera.position.x, camera.position.z) < 300 * Math.max(tuftZoom.value, 1)) near = true; // a grid road's ditch
      }
    }
    mesh.visible = on && near;
    if (mesh.visible && renderer) renderer.compute(computeK);
  }
  function apply(p) { on = p.forage > 0.5 && p.farTufts > 0.5 && p.plants > 0.5 && p.cropMix > 0; mesh.visible = on && near; }
  function dispose() { geo.dispose(); mat.dispose(); }
  return { mesh, follow, apply, dispose };
}
