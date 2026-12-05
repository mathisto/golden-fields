// Forage grass near the camera: pastures, hay and the rail right-of-way. The far shell (plant/canopy.js) draws a
// forage field as a flat sheet at its height (grazed 0.3 m, standing hay 0.55 m, stubble 0.08 m); from eye height a
// few meters off it read as a smeared floor under the cattle (K1). This adds the blades that stand out of it, with
// the ditch grass's recipe (ditchgrass.js: tapered strips bending in the shared wind, a minimum width on screen):
//   grazed pasture   short blades just over the sheet, with rank tufts the cattle left (taller, darker, a seed head
//                    color at the tip) in ~12% of the cells
//   standing hay     taller, deeper green blades (alfalfa and tame grass at bud)
//   stubble          cut fields: short, stiff straw stems from the ground, a little green regrowth between them
// A camera-following 0.25 m grid (snapped), 5 blades per tuft, thinned by distance (all, 1/2, 1/4, 1/8 at 6, 12,
// 18 m), sinking into the sheet toward 25 m. Cheap tests first; the field lookup, ground and wind only for the
// tufts that pass them (as in legumes.js).
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, uint, int, sin, cos, mix, max, min, normalize, cross, dot, length, smoothstep, select, step,
  sqrt, hash, vertexIndex, instanceIndex, varying, color, Fn, cameraPosition, positionWorld, floor, If, varyingProperty,
  uniform, abs, dFdx, dFdy,
} from 'three/tsl';
import { stripIndex } from './geom.js';
import { createCompactor } from './compact.js';
import { shade } from './light.js';
import { palette } from './palette.js';
import { windAt } from './wind.js';
import { fieldAt, fieldAtCpu, gridRoad, gridRoadCpu, Q, grassStraw, STRAW_AXIS, plantsMayStand, CROP, CROP_H, cropGE, cropLE, fieldTint } from './landcover.js';
import { yardLocal, yardSurface, yardOfCpu, YARD } from './yards.js';
import { cutHay } from './tracks.js';
import { GRID_DITCH_IN, GRID_DITCH_BLADES_OUT, GRID_DITCH_PROBE } from './grid.js';
import { swaleSW, swaleCpu } from './swale.js';
import { roadClear, groundYcpu, terrainKey } from './road.js';
import { frustumOf, gridInView } from './cull.js';
import { shellHeight } from './plant/canopy.js';

const CELL = 0.25;
const N = 200; // cells per side (50 m)
const BLADES = 5;
const SEG = 3;
const VPB = (SEG + 1) * 2;

export function createForage(u, groundH) {
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  const NX = uniform(N, 'uint'); // columns drawn this frame (follow: the part in view)
  const X0 = uniform(0), Z0 = uniform(0); // m, the grid's corner (follow)
  // one cell of the grid, from its index (the compute pass asks whether it lives; the vertex shader builds it)
  function cellOf(inst) {
    const ix = int(inst.mod(NX)), iz = int(inst.div(NX));
    const cx = int(floor(X0.div(CELL).add(0.5))).add(ix), cz = int(floor(Z0.div(CELL).add(0.5))).add(iz);
    const hk = (salt) => hash(uint(cx).mul(73856093).bitXor(uint(cz).mul(19349663)).add(uint(salt)));
    const xz = vec2(float(cx).add(hk(1)), float(cz).add(hk(2))).mul(CELL);
    const dist = length(xz.sub(u.camPos.xz));
    const keep = select(dist.lessThan(6), float(1), select(dist.lessThan(12), float(0.5), select(dist.lessThan(18), float(0.25), float(0.125))));
    const pre = hk(3).lessThan(keep).and(dist.lessThan(25)).and(u.forage.greaterThan(0.5));
    return { ix, iz, cx, cz, hk, xz, dist, keep, pre };
  }
  // only the cells that pass the cheap test are drawn (compact.js): the rest ran every vertex of a dead tuft
  const comp = createCompactor(N * N, (i) => cellOf(i).pre);
  const { ix, iz, cx, cz, hk, xz, dist, keep, pre } = cellOf(comp.ids.element(instanceIndex));
  const widen = sqrt(float(1).div(keep));
  const vid = vertexIndex.toUint();
  const b = vid.div(uint(VPB)), v = vid.mod(uint(VPB));
  const t = float(v.div(uint(2))).div(SEG);
  const sideW = float(v.mod(uint(2))).mul(2).sub(1);
  const hb = (salt) => hash(uint(cx).mul(2654435761).bitXor(uint(cz).mul(40503)).bitXor(b.mul(97)).add(uint(salt)));
  // kind: 0 grazed, 1 rank tuft, 2 standing hay, 3 stubble, 4 native (right-of-way, valley walls), 5 lawn, 6 grid ditch,
  // 7 the woods' understory; set inside, read in the fragment
  const vKindP = varyingProperty('float', 'vForageKind');
  const vNP = varyingProperty('vec3', 'vForageN');
  const vTintP = varyingProperty('float', 'vForageTint');
  mat.positionNode = Fn(() => {
    const out = vec3(0, -10000, 0).toVar();
    If(pre, () => {
      const f = fieldAt(u, xz);
      const yl = yardLocal(u, xz);
      const inYard = yl.x.greaterThan(0.5);
      const onGravel = yl.y.greaterThan(-500).and(yardSurface(yl.yz).x.greaterThan(0.5)); // no blades on the yard's gravel
      const clear = plantsMayStand(u, xz, { swale: false, yard: inYard.not() }); // (the swale's grass is its own kind, below)
      // farmyards: a mown lawn (kind 5), short blades from the ground (the lawn was flat green paint)
      const lawn = inYard.and(onGravel.not()).and(roadClear(u, xz).greaterThan(u.fieldEdge.add(0.5)));
      // a grassed swale through a crop field (swale.js): tall rank grass with seed heads (kind 1), rising out of the
      // shell's strip like a pasture's ungrazed tufts
      const swv = swaleSW(u, xz);
      const swale = abs(swv.x).lessThan(swv.y.add(0.3)).and(swv.y.greaterThan(0.5)).and(clear);
      // a grid road's ditch (canopy.js paints it from the gravel's edge to the crop): brome from the ground (kind 6); it
      // was a flat dark plane up close (jd-verge)
      const gd = gridRoad(u, xz);
      const gridDitch = gd.greaterThan(GRID_DITCH_IN).and(gd.lessThan(GRID_DITCH_BLADES_OUT)).and(inYard.not()).and(roadClear(u, xz).greaterThan(u.fieldEdge.add(0.5)));
      // the valley woods' floor (crop WOODS): the understory, snowberry, rose and suckers in clumps ~1-2 m across
      // with low forbs between (kind 7; research trees/05, valleys/02); it was a smooth dark sheet under the aspens
      const woods = cropGE(f.crop, CROP.WOODS).and(clear);
      If(cropGE(f.crop, CROP.PASTURE).and(cropLE(f.crop, CROP.NATIVE)).and(clear).or(lawn).or(swale).or(gridDitch).or(woods), () => {
        const hay = cutHay(u, xz, f.hay, f.ns);
        const rank = step(hk(4), 0.12).mul(step(hay, 0.5));
        const kind = select(woods, float(7), select(gridDitch, float(6), select(lawn, float(5), select(cropLE(f.crop, CROP.FLAX).or(cropGE(f.crop, CROP.WOODS)), float(1), select(cropGE(f.crop, CROP.NATIVE), float(4), select(hay.lessThan(0.5), rank, select(hay.lessThan(1.5), float(2), float(3))))))));
        const isLawn = step(4.5, kind).mul(step(kind, 5.5)), isDitch = step(5.5, kind).mul(step(kind, 6.5)), isUnder = step(6.5, kind);
        // a clump's cell (1.6 m, warped so no square shows): shrub or forbs
        const wq = xz.add(vec2(sin(xz.y.mul(1.3)), sin(xz.x.mul(1.1))).mul(0.5)).div(1.6);
        const clumpH = hash(uint(int(floor(wq.x))).mul(73856093).bitXor(uint(int(floor(wq.y))).mul(19349663)).add(uint(911)));
        const isStub = step(2.5, kind).mul(step(kind, 3.5)).add(isLawn); // from the ground, short
        const fromGround = isStub.add(isUnder);
        // the sheet's height (canopy.js): blades rise from inside it and stand a little over it; toward the grid's
        // edge they sink into it
        const sheet = select(kind.lessThan(1.5), float(CROP_H.grazed), select(kind.lessThan(2.5), float(CROP_H.hay), select(kind.lessThan(3.5), float(CROP_H.stubble), select(kind.lessThan(4.5), float(CROP_H.grazed), float(0)))))
          // the ditch: the shell keeps the next field's height over a grid road (canopy.js), so the blades rise from
          // inside it like a pasture's (from the ground they were buried in it)
          .max(isDitch.mul(shellHeight(u, xz, f, dist).cropHE));
        const sink = smoothstep(16, 25, dist);
        const over = select(kind.lessThan(0.5), mix(0.04, 0.2, hb(1)), select(kind.lessThan(1.5), mix(0.2, 0.45, hb(1)),
          select(kind.lessThan(2.5), mix(0.05, 0.25, hb(1)), select(kind.lessThan(3.5), mix(0.0, 0.06, hb(1)), select(kind.lessThan(4.5), mix(0.1, 0.35, hb(1)), select(isDitch.greaterThan(0.5), mix(0.12, 0.4, hb(1)), select(isUnder.greaterThan(0.5),
            select(clumpH.greaterThan(0.45), mix(0.45, 1.1, clumpH.sub(0.45).div(0.55)).mul(mix(0.6, 1, hb(1))), mix(0.12, 0.35, hb(1))), mix(0.05, 0.1, hb(1)))))))));
        const g = groundH(xz);
        const rootY = select(fromGround.greaterThan(0.5), g, g.add(sheet.mul(0.55)));
        const tall = select(fromGround.greaterThan(0.5), sheet.add(over), sheet.mul(0.45).add(over)).mul(float(1).sub(sink.mul(0.8)));
        const ang = hb(2).mul(6.283);
        const base = vec3(xz.x, rootY, xz.y).add(vec3(cos(ang), 0, sin(ang)).mul(hb(3).mul(0.1)));
        const face = hb(4).mul(6.283);
        const leanDir = vec3(cos(face), 0, sin(face));
        const w = windAt(u, xz, { h: 0.4, bands: 2 });
        const wdir = vec3(w.dir.x, 0, w.dir.y);
        // stubble is stiff: a fixed lean, no wind
        const bend = min(w.speed.mul(w.speed).mul(0.006), 0.8).add(sin(u.time.mul(mix(2, 3.2, hb(5))).add(hb(6).mul(6.28))).mul(0.04))
          .mul(float(1).sub(isStub));
        const lean = leanDir.mul(mix(0.1, 0.5, hb(7)).mul(mix(1, 0.3, isStub)).add(isUnder.mul(0.35))).add(wdir.mul(bend.mul(float(1).sub(isUnder.mul(0.7))))); // (leaves spread from a stem; still air under the canopy)
        const p = base.add(vec3(0, tall.mul(t).mul(float(1).sub(t.mul(t).mul(0.15))), 0)).add(lean.mul(tall).mul(t.mul(t)));
        const tangent = normalize(vec3(0, 1, 0).add(lean.mul(t.mul(2))));
        const toCam = normalize(cameraPosition.sub(p));
        const perp = normalize(mix(vec3(leanDir.z.negate(), 0, leanDir.x), normalize(cross(tangent, toCam)), 0.6));
        const pxW = length(cameraPosition.sub(p)).mul(0.0007);
        const w0 = select(isUnder.greaterThan(0.5), float(0.022), select(isStub.greaterThan(0.5), float(0.004), float(0.007))); // (broad leaves)
        const wid = max(w0.mul(widen), pxW).mul(select(isUnder.greaterThan(0.5), sin(t.mul(2.6).add(0.3)).max(0.15), float(1).sub(t).mul(mix(0.9, 0.5, isStub)).add(0.1))); // (a leaf: widest past its middle)
        out.assign(p.add(perp.mul(sideW.mul(wid))));
        vNP.assign(normalize(cross(perp, tangent).add(perp.mul(sideW).mul(0.4))));
        vKindP.assign(kind);
        vTintP.assign(fieldTint(f));
      });
    });
    return out;
  })();

  const vT = varying(t), vH = varying(hb(8));
  const cPasture = color(palette.cropPasture), cHay = color(palette.hayStanding), cStub = color(palette.hayStubble);
  const cNative = color(palette.nativeGrass), green = color(palette.ditchGreen), straw = color(STRAW_AXIS[0]), lawnC = color(palette.lawn);
  const cFloor = color(palette.woodsFloor), cLeaf = color(palette.understoryLeaf); // (as canopy.js's woods floor; snowberry and rose leaves, UNVERIFIED)
  mat.colorNode = Fn(() => {
    const N0 = normalize(vNP);
    const Nn = select(dot(N0, cameraPosition.sub(positionWorld)).lessThan(0), N0.negate(), N0);
    const k = vKindP;
    // the sheet's own color at the base (so the blades grow out of it), greener and lighter blades above; rank tufts
    // darker with a pale seed-head tip; stubble straw with a few green regrowth blades
    const sheetC = select(k.greaterThan(6.5), cFloor.mul(0.8), select(k.greaterThan(5.5), mix(color(palette.pasture), green, 0.35), select(k.lessThan(1.5), cPasture, select(k.lessThan(2.5), cHay, select(k.lessThan(3.5), cStub, select(k.lessThan(4.5), cNative, lawnC.mul(0.8))))))).mul(select(k.lessThan(4.5), vTintP, float(1))); // (the field's tint on field kinds only: the shell leaves lawn, ditch and woods floor untinted)
    const bladeC = select(k.lessThan(0.5), mix(green.mul(1.6), straw, vH.mul(vH).mul(0.8)), select(k.lessThan(1.5), green.mul(0.85),
      select(k.lessThan(2.5), cHay.mul(1.15), select(k.lessThan(3.5), select(vH.lessThan(0.75), straw, green), select(k.lessThan(4.5), mix(cNative, straw, 0.3), mix(lawnC.mul(mix(0.95, 1.3, vH)), straw, vH.mul(vH).mul(0.2)))))));
    const bladeD = select(k.greaterThan(6.5), cLeaf.mul(mix(0.8, 1.25, vH)), select(k.greaterThan(5.5), mix(green.mul(1.45), straw, vH.mul(vH).mul(0.55)), bladeC)); // the understory's leaves; the grid ditch
    const tipC = select(k.greaterThan(0.5).and(k.lessThan(1.5)), mix(bladeC, straw, 0.6), bladeD.mul(mix(0.95, 1.15, vH)));
    // the field's dead-leaf share where the blade stands, as the shell under it (not on the lawn)
    const p = positionWorld.xz;
    const sh = color(STRAW_AXIS[0]).sub(color(STRAW_AXIS[1])).mul(grassStraw(u, p, max(length(dFdx(p)), length(dFdy(p))), {}, u.camKnoll).mul(step(k, 4.5)));
    const c = mix(sheetC.mul(0.8), mix(bladeD, tipC, smoothstep(0.6, 1, vT)), smoothstep(0, 0.5, vT)).add(sh).max(0.005);
    return shade(u, c, Nn, positionWorld, { translucent: 0.35, sunMul: u.treeSun(positionWorld.xz), ambMul: u.treeAmb(positionWorld.xz), hemi: 0 });
  })();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(BLADES * VPB * 3), 3));
  geo.setIndex(stripIndex(BLADES, SEG));
  comp.attach(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'forage-grass';
  mesh.frustumCulled = false;
  mesh.count = 0;
  let P = null;
  const fr = new THREE.Frustum();

  // the grid runs only when a forage field (or the right-of-way) is within its reach: a 7x7 CPU probe of the field
  // map, redone when the camera crosses a 4 m cell (otherwise its 40k empty tufts cost ~0.13 ms in canola, M1)
  let on = false, near = false, key = '';
  function follow(camera, p) {
    const c = camera.position, gx = Math.floor(c.x / CELL) * CELL - (N / 2) * CELL, gz = Math.floor(c.z / CELL) * CELL - (N / 2) * CELL;
    const g = P ? gridInView(frustumOf(camera, fr), c, gx, gz, CELL, N, 26, (x, z) => groundYcpu(P, x, z)) : { i0: 0, j0: 0, ni: N, nj: N };
    X0.value = gx + g.i0 * CELL; Z0.value = gz + g.j0 * CELL;
    NX.value = Math.max(g.ni, 1); mesh.count = g.ni * g.nj;
    if (p) {
      const k = [Math.round(camera.position.x / 4), Math.round(camera.position.z / 4), terrainKey(p), p.farmDensity, p.farmyards].join('|');
      if (k !== key) {
        key = k; near = false;
        for (let i = -3; i <= 3 && !near; i++) for (let j = -3; j <= 3 && !near; j++)
          { const x = camera.position.x + i * 8.4, z = camera.position.z + j * 8.4;
            const c = fieldAtCpu(p, x, z).crop; if (c >= CROP.PASTURE) near = true; // (WOODS too: the woods' floor)
            if (gridRoadCpu(p, x, z) < GRID_DITCH_PROBE) near = true; // a grid road's ditch
            const y = yardOfCpu(p, Math.floor(x / Q), Math.floor(z / Q)); // a farmyard's lawn
            if (y && (x - y.ox) * y.sx >= 0 && (x - y.ox) * y.sx <= YARD && (z - y.oz) * y.sz >= 0 && (z - y.oz) * y.sz <= YARD) near = true;
            const sw = swaleCpu(p, x, z); if (sw.hw > 0.5 && sw.d < sw.hw + 6) near = true; }
      }
    }
    mesh.visible = on && near;
  }
  function apply(p) { P = p; on = p.forage > 0.5 && p.plants > 0.5 && p.cropMix > 0; mesh.visible = on && near; }
  function dispose() { geo.dispose(); mat.dispose(); }
  // the compaction to dispatch before the draw (world.follow)
  function computeNodes() { return mesh.visible && mesh.count ? comp.run(mesh.count) : []; }
  return { mesh, follow, apply, dispose, computeNodes };
}
