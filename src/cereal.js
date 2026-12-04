// Cereal heads (land cover, next step after v1): wheat, durum and flax near the camera. The far shell is the dense
// mass of the crop at its height; this adds only what stands above it, the upper stems and the heads, which is what
// gives a cereal field its texture from a car window. A camera-following grid of 0.15 m cells (snapped, so the
// pattern is world-stable), two stems per cell, thinned by distance (all, 1/2, 1/4 at 10, 20, 30 m) with widening,
// bent by the shared wind. Only cells inside cereal or flax fields (landcover.js) draw.
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, uint, int, sin, cos, mix, max, min, normalize, cross, length, smoothstep, select, step, sqrt,
  hash, vertexIndex, instanceIndex, varying, color, Fn, cameraPosition, positionWorld, floor, dot, If, varyingProperty,
  fract, fwidth, atan, Discard, uniform,
} from 'three/tsl';
import { createCompactor } from './compact.js';
import { shade } from './light.js';
import { palette } from './palette.js';
import { windAt } from './wind.js';
import { fieldAt, fieldRect, yardAt, gridDist } from './landcover.js';
import { cutDelta, isRipe } from './harvest.js';
import { roadClear } from './road.js';
import { sloughSD } from './slough.js';
import { groundYcpu } from './road.js';
import { frustumOf, gridInView } from './cull.js';

const CELL = 0.15;
const N = 400; // cells per side (60 m)
const STEMS = 2;
const SEG = 4;
const VPS = (SEG + 1) * 2;

export function createCereal(u, groundH) {
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide });
  const NX = u.cerealNX ??= uniform(N, 'uint'); // columns drawn this frame (follow: the part in view)
  // one cell of the grid, from its index (the compute pass asks whether it lives; the vertex shader builds it)
  function cellOf(inst) {
    const ix = int(inst.mod(NX)), iz = int(inst.div(NX));
    const cx = int(floor(u.cerealX0.div(CELL).add(0.5))).add(ix), cz = int(floor(u.cerealZ0.div(CELL).add(0.5))).add(iz);
    const hk = (salt) => hash(uint(cx).mul(73856093).bitXor(uint(cz).mul(19349663)).add(uint(salt)));
    const xz = vec2(float(cx).add(hk(1)), float(cz).add(hk(2))).mul(CELL);
    const dist = length(xz.sub(u.camPos.xz));
    const keep = select(dist.lessThan(10), float(1), select(dist.lessThan(20), float(0.5), float(0.25)));
    // the cheap tests first; the field lookup, the ground, the wind and the stem only for cells that pass them (every
    // one of the 160k cells ran the whole shader, field lookup included, even in a view with no cereal at all)
    // each stem ends at its own distance (20-30 m), so the stems thin out instead of stopping in a line
    const endD = mix(20, 30, hk(9));
    const pre = hk(3).lessThan(keep).and(dist.lessThan(endD)).and(u.cereal.greaterThan(0.5));
    return { ix, iz, cx, cz, hk, xz, dist, keep, endD, pre };
  }
  // only the cells that pass the cheap test are drawn (compact.js): the rest ran every vertex of a dead tuft
  const comp = createCompactor(N * N, (i) => cellOf(i).pre);
  const { ix, iz, cx, cz, hk, xz, dist, keep, endD, pre } = cellOf(comp.ids.element(instanceIndex));
  const widen = sqrt(float(1).div(keep));
  const vid = vertexIndex.toUint();
  const s = vid.div(uint(VPS)), v = vid.mod(uint(VPS));
  // rows up the stem: two on the stem, then the head from 62% to the tip (a spindle: full width at rows 2-3, narrow
  // at the tip); with even rows the head was a wedge from a third of the way up, and every one read as a green bar
  const row = float(v.div(uint(2)));
  const tRow = select(row.lessThan(0.5), float(0), select(row.lessThan(1.5), float(0.5), select(row.lessThan(2.5), float(0.64),
    select(row.lessThan(3.5), float(0.9), float(1)))));
  const sideW = float(v.mod(uint(2))).mul(2).sub(1);
  const head = step(1.5, row);
  const tipRow = step(3.5, row);
  const vFlaxP = varyingProperty('float', 'vCerFlax'), vCropP = varyingProperty('float', 'vCerCrop'), vTintP = varyingProperty('float', 'vCerTint');
  const vFarP = varyingProperty('float', 'vCerFar');
  const vFlowerP = varyingProperty('float', 'vCerFlower'), vNP = varyingProperty('vec3', 'vCerN'), vTP = varyingProperty('float', 'vCerT');
  mat.positionNode = Fn(() => {
    const out = vec3(0, -10000, 0).toVar();
    If(pre, () => {
      const f = fieldAt(u, xz);
      const ripe = isRipe(f); // (none on stubble the combine has left: harvest.js)
      const kindOk = step(0.5, f.crop).mul(step(f.crop, 2.5)).add(step(4.5, f.crop).mul(step(f.crop, 5.5))) // cereals, flax
        .mul(select(ripe.and(cutDelta(u, xz, fieldRect(u, xz), f).x.greaterThan(0)), float(0), float(1)));
      const isFlax = step(4.5, f.crop);
      const clear = roadClear(u, xz).greaterThan(u.fieldEdge.add(0.5)).and(yardAt(u, xz).lessThan(0.5))
        .and(gridDist(xz).greaterThan(10.5)).and(sloughSD(u, xz).greaterThan(0)) /* not out over a slough's water and reeds */; // (stems inside a bluff stand under its shell: no test needed)
      If(kindOk.greaterThan(0.5).and(clear), () => {
        const g = groundH(xz);
        const hs = (salt) => hash(uint(cx).mul(2654435761).bitXor(uint(cz).mul(40503)).bitXor(s.mul(97)).add(uint(salt)));
        const off = vec2(hs(1).sub(0.5), hs(2).sub(0.5)).mul(CELL);
        // crop top: wheat ~0.95 m, flax ~0.6 m; the shell sits at 0.85 / 0.6; draw the top 0.3 m
        // toward the edge of the grid the stems sink into the shell, so there is no band where they end
        // (from each stem's own end: on one 18-30 m ramp the stems ending at 20-25 m still stood ~0.15 m over the shell
        // and the band ended in a fringe of heads)
        const sink = smoothstep(endD.sub(10), endD, dist).mul(0.36);
        const top = mix(float(0.88), float(1.06), hs(3)).mul(mix(1, 0.7, isFlax)).sub(sink);
        const y0 = top.sub(0.32);
        const w = windAt(u, xz, { h: 1.0, bands: 2 });
        const wdir = vec3(w.dir.x, 0, w.dir.y);
        const bend = min(w.speed.mul(w.speed).mul(0.008), 0.35).add(sin(u.time.mul(mix(1.6, 2.4, hs(4))).add(hs(5).mul(6.28))).mul(0.02));
        const lean = vec3(hs(6).sub(0.5), 0, hs(7).sub(0.5)).mul(0.12).add(wdir.mul(bend));
        const base = vec3(xz.x.add(off.x), g.add(y0), xz.y.add(off.y));
        const L = top.sub(y0);
        const flower = isFlax.mul(step(hs(8), 0.65)).mul(u.flaxBloom);
        // a flowering flax stem: a thin stalk to 88%, the flower between the top two rows (with the head's rows the
        // strip widened from stalk to flower over a long segment, a green cone under every flower)
        const tF = select(row.lessThan(0.5), float(0), select(row.lessThan(1.5), float(0.5), select(row.lessThan(2.5), float(0.88),
          select(row.lessThan(3.5), float(0.9), float(1)))));
        const t = select(flower.greaterThan(0.5), tF, tRow);
        const p = base.add(vec3(0, L.mul(t), 0)).add(lean.mul(L.mul(t).mul(t).mul(1.5)));
        const tangent = normalize(vec3(0, 1, 0).add(lean.mul(t.mul(3))));
        const toCam = cameraPosition.sub(p);
        const perp = normalize(cross(tangent, toCam));
        // the head: the top third is a spike ~1.4 cm wide (flax: a small boll cluster); the stem below is thin
        const pxW = length(toCam).mul(0.0006);
        // flax in bloom: about two stems in three carry an open flower (15-25 mm across, lane 2) instead of a boll
        // the flower is a cap at the very tip: only the top vertex widens (to ~2.5 cm), so it reads as a blue dot on a stalk
        // (wheat and durum heads narrow to the tip; a flax flower opens at the top two rows, cut round in the fragment)
        // half-widths: stem 3 mm, a wheat head 8 mm (1.6 cm across), its tip 3 mm; flax bolls 4 mm, a flower 12 mm
        const cerealHead = mix(float(0.008), float(0.003), tipRow);
        const flaxHead = select(flower.greaterThan(0.5), select(row.greaterThan(2.5), float(0.012), float(0.0032)), float(0.004));
        const wid = max(mix(float(0.0032), mix(cerealHead, flaxHead, isFlax), head).mul(widen), pxW);
        out.assign(p.add(perp.mul(sideW.mul(wid))));
        vFlaxP.assign(isFlax); vCropP.assign(select(ripe, float(-1), f.crop)); vFlowerP.assign(flower); vTP.assign(t);
        // the field's own tint, as the shell (plant/canopy.js) draws it
        vTintP.assign(mix(0.88, 1.12, f.id).mul(mix(0.94, 1.06, hash(int(floor(f.id.mul(1e4))).add(3)))));
        vNP.assign(normalize(cross(perp, tangent).add(perp.mul(sideW).mul(0.5))));
        vFarP.assign(smoothstep(endD.sub(16), endD.sub(3), dist));
      });
    });
    return out;
  })();

  const vHead = varying(head), vFlax = vFlaxP, vCrop = vCropP, vT = vTP, vFlower = vFlowerP, vSide = varying(sideW);
  const vN = vNP;
  const cWheat = color(palette.cropWheat), cDurum = color(palette.cropDurum), cFlax = color(palette.cropFlax), cBloom = color(palette.flaxBloom);
  const cRipe = color(palette.cropWheatRipe);
  mat.colorNode = Fn(() => {
    // each crop's own green and its field's tint, the shell's (all three took wheat's: a durum field's stems stood as a
    // brighter yellow-green band ending in a line at ~25 m against its paler blue-green shell)
    const stemC = select(vFlax.greaterThan(0.5), cFlax, select(vCrop.greaterThan(1.5), cDurum, select(vCrop.lessThan(0), cRipe, cWheat))).mul(vTintP); // (crop -1: ripe winter wheat)
    const N0 = normalize(vN);
    const Nn = select(dot(N0, cameraPosition.sub(positionWorld)).lessThan(0), N0.negate(), N0);
    // heads: pale green-gold in wheat, bluer in durum, gray-green bolls in flax
    // July heads are still green (heading, not ripe): a little paler and yellower than the stems
    const headC = select(vFlax.greaterThan(0.5), stemC.mul(vec3(0.85, 0.95, 0.85)),
      select(vCrop.greaterThan(1.5), stemC.mul(vec3(1.05, 1.08, 1.04)), stemC.mul(vec3(1.18, 1.12, 0.85))));
    // spikelets: alternating light and shade up the head (gone once they are under a pixel)
    const sp = vT.mul(48);
    const spFw = fwidth(sp);
    const spike = mix(mix(float(1).add(step(0.5, fract(sp)).sub(0.5).mul(0.14)), float(1), smoothstep(0.3, 0.7, spFw)), float(1), vFlax);
    const hC = headC.mul(mix(float(1), spike, vHead));
    // a flax flower: five round petals around a pale eye, cut out of the top two rows (it was a widened square)
    const fy = vT.sub(0.95).div(0.05), fx = vSide;
    const rr = length(vec2(fx, fy));
    const petals = float(0.75).add(cos(atan(fy, fx).mul(5)).mul(0.2));
    const inFlower = vFlower.mul(step(0.64, vT));
    If(inFlower.greaterThan(0.5).and(rr.greaterThan(petals)).and(vT.greaterThan(0.9)), () => { Discard(); });
    const c = mix(mix(stemC.mul(mix(0.6, 0.9, vT)), hC, vHead), mix(cBloom, vec3(0.92, 0.9, 0.7), step(rr, 0.18)), inFlower.mul(step(0.9, vT)));
    // toward where the stems end (20-30 m) they take on the shell's look: the heads' pale sheen at a grazing view and an
    // upward normal, so they melt into it instead of ending as a green band against a paler field
    // (over each stem's own last ~15 m: on one 12-28 m ramp the stems ending first were still their own darker green)
    const far = vFarP;
    const shellC = mix(stemC, vec3(0.6, 0.64, 0.4), 0.34);
    const Nf = normalize(mix(Nn, vec3(0, 1, 0), far));
    return shade(u, mix(c, shellC, far.mul(0.95)), Nf, positionWorld, { translucent: 0.3, hemi: 0 });
  })();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(STEMS * VPS * 3), 3));
  const idx = [];
  for (let a = 0; a < STEMS; a++) {
    const o = a * VPS;
    for (let k = 0; k < SEG; k++) { const i = o + k * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  }
  geo.setIndex(idx);
  comp.attach(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'cereal-heads';
  mesh.frustumCulled = false;
  mesh.count = 0;

  let P = null;
  const fr = new THREE.Frustum();
  function follow(camera) {
    const c = camera.position, gx = Math.floor(c.x / CELL) * CELL - (N / 2) * CELL, gz = Math.floor(c.z / CELL) * CELL - (N / 2) * CELL;
    const g = P ? gridInView(frustumOf(camera, fr), c, gx, gz, CELL, N, 31, (x, z) => groundYcpu(P, x, z)) : { i0: 0, j0: 0, ni: N, nj: N };
    u.cerealX0.value = gx + g.i0 * CELL; u.cerealZ0.value = gz + g.j0 * CELL;
    NX.value = Math.max(g.ni, 1); mesh.count = g.ni * g.nj;
  }
  function apply(p) { P = p; mesh.visible = p.cereal > 0.5 && p.plants > 0.5 && p.cropMix > 0; }
  function dispose() { geo.dispose(); mat.dispose(); }
  // the compaction to dispatch before the draw (world.follow)
  function computeNodes() { return mesh.visible && mesh.count ? comp.run(mesh.count) : []; }
  return { mesh, follow, apply, dispose, computeNodes };
}
