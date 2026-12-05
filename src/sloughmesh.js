// The slough mesh (placement and the distance fields stay in slough.js, as bluff.js and bluffmesh.js): one
// instanced disk per basin in view, drawn in two passes. The belt and the banks are opaque (so the frame copied for the
// mirror holds them), the open water after: the sky in the mirror direction, wind waves, a sun glint, and the frame's
// own pixels marched back for what stands round the pond (reeds, crop, a pole's foot).
import * as THREE from 'three/webgpu';
import {
  Fn, Loop, float, int, uint, vec2, vec3, cos, sin, atan, min, max, abs, mix, pow, select, floor, sqrt, smoothstep, clamp,
  dot, normalize, reflect, positionGeometry, positionWorld, instanceIndex, cameraPosition, varying, color, attributeArray,
  storage, length, cross, dFdx, dFdy, hash, fwidth, fract, step, vec4, If, Break, Discard, viewportSharedTexture,
  cameraProjectionMatrix, cameraViewMatrix,
} from 'three/tsl';
import { gnoiseNode, worleyNode } from './noise-gpu.js';
import { groundYcpu } from './road.js';
import { frustumOf } from './cull.js';
import { shade } from './light.js';
import { displayKnee } from './atmosphere.js';
import { waveSlope } from './waves.js';
import { windAt } from './wind.js';
import { SALT, edgeNode, reedK, listSloughs, sloughKey } from './slough.js';

const MAX_SLOUGHS = 256;
// water disk and reed ring
const RINGS = [0, 0.35, 0.6, 0.78, 0.86, 0.9, 0.94, 0.97, 1.0];
const NA = 192; // (enough angle steps for clumps ~3 m apart round a 40 m pond's rim)
function disk() {
  const pos = [];
  for (const f of RINGS) for (let j = 0; j <= NA; j++) pos.push(f, 0, j / NA);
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

export function createSloughs(u, groundH) {
  const r0 = attributeArray(MAX_SLOUGHS, 'vec4'), r1 = attributeArray(MAX_SLOUGHS, 'vec4');
  const R0 = storage(r0.value, 'vec4', MAX_SLOUGHS).toReadOnly(), R1 = storage(r1.value, 'vec4', MAX_SLOUGHS).toReadOnly();
  function build(waterPass) {
    const mat = new THREE.MeshBasicNodeMaterial();
    const a0 = R0.element(instanceIndex), a1 = R1.element(instanceIndex);
    const center = a0.xy, R = a0.z, id = a0.w, aspect = a1.x, rot = a1.y;
    // (the geometry's own attribute: positionLocal in a varying is evaluated after positionNode replaces it, so every
    // varying built on f read the world position: vFrac and vDin saturated, the foxtail ring painted as mud)
    const f = positionGeometry.x, th = positionGeometry.z.mul(Math.PI * 2);
    const edge = edgeNode(id, th);
    const lx = cos(th).mul(edge).mul(f).mul(R.mul(aspect)), lz = sin(th).mul(edge).mul(f).mul(R);
    const c = cos(rot), s = sin(rot);
    const xz = center.add(vec2(lx.mul(c).sub(lz.mul(s)), lx.mul(s).add(lz.mul(c))));
    // meters in from the outer edge; the reed band is the outer u.sloughReed meters
    const din = float(1).sub(f).mul(edge).mul(R).mul(reedK(id, th));
    const state = a1.z, salt = a1.w; // 0 open water, 1 wet meadow, 2 dry basin (sloughCellCpu)
    const isMeadow = step(0.5, state).mul(step(state, 1.5)), isDry = step(1.5, state);
    // the belt grows in clumps: its height varies ~+-35% round the rim (~25 clumps a ring, periodic in the angle) so
    // the top is not one smooth bead from across the field
    // and smaller clumps ~3 m apart (+-20%) on those: from across a field the top was one smooth bank
    const clump = gnoiseNode(int(id).add(SALT + 7), vec2(cos(th), sin(th)).mul(4).add(id.mul(0.37)))
      .add(gnoiseNode(int(id).add(SALT + 9), vec2(cos(th), sin(th)).mul(13).add(id.mul(0.71))).mul(0.57));
    const reedTop = smoothstep(0, 1.5, din).mul(smoothstep(u.sloughReed.add(1), u.sloughReed.mul(0.6), din)).mul(1.6)
      .mul(clump.mul(0.35).add(0.9));
    const isWater = din.greaterThan(u.sloughReed).and(state.lessThan(0.5));
    // wet meadow: a short sedge rim (~0.55 m) and a lush sedge island ~0.25 m high; dry basin: a foxtail-barley ring
    // (~0.4 m) on its outer 35%, cracked mud at ground level inside
    const frac = float(1).sub(f); // 0 at the outer edge, 1 at the center
    const meadowY = mix(reedTop.mul(0.35), float(0.25), smoothstep(u.sloughReed.mul(0.6), u.sloughReed, din));
    // (the mud stands 15 cm up away from the rim, as the water does: the terrain mesh's flat cells ride above the true
    // ground in a basin's hollow and covered a 3 cm floor in patches)
    // (the foxtail ring starts at a grazed pasture's shell height, 0.3 m: rising from the ground it left the dark ground
    // under the shell's edge showing as a black outline round the basin from across it)
    const dryY = smoothstep(0, 1.5, din).mul(0.1).add(0.3).mul(float(1).sub(smoothstep(0.3, 0.38, frac))).add(mix(0.03, 0.15, smoothstep(0.5, 2.5, din)));
    const g = groundH(xz);
    // the water follows the ground just above it (terrain slopes of 2-4 % across a pond do not read); the reeds rise
    // from the ground to ~1.6 m at the water's edge
    // near the camera the cattail blades (cattails.js, to 65 m) carry the rim: the band sinks to 40% under them, as a
    // mass of stems (at full height it read as a smooth box with sticks on top)
    const nearRim = smoothstep(45, 65, length(xz.sub(cameraPosition.xz))).mul(0.6).add(0.4);
    const openY = reedTop.mul(select(u.cattails.greaterThan(0.5), nearRim, float(1)));
    const y = select(isWater, g.add(0.15), g.add(mix(mix(openY, meadowY, isMeadow), dryY, isDry)));
    mat.positionNode = vec3(xz.x, y, xz.y);
    const vWater = varying(select(isWater, float(1), float(0)));
    const vState = varying(state), vSalt = varying(salt), vFrac = varying(frac), vDin = varying(din);
    const vRid = varying(id);
    const vC = varying(center), vRR = varying(R), vAsp = varying(aspect), vRot = varying(rot);
    // meters round the rim (stems are striped along it, so on the belt's sloped face they stand vertical)
    const vArc = varying(th.mul(R).mul(edge).mul(aspect.add(1)).mul(Math.PI)), vTop = varying(reedTop.div(1.6));
    const water = color(0x2a3a3c), reed = color(0x3f5226), reedTip = color(0x6b6a3a);
    mat.colorNode = Fn(() => {
      // two passes: the belt and banks opaque (so the frame copied for the mirror holds them), the open water after
      If(waterPass ? vWater.lessThan(0.5) : vWater.greaterThan(0.5), () => { Discard(); });
      const p = positionWorld;
      const V = normalize(cameraPosition.sub(p));
      // water: the sky in the mirror direction (Schlick, F0 0.02), a dark body, a sun glint; haze from the atmosphere
      const edgeAt = (a) => edgeNode(vRid, a);
      const clumpAt = (a) => gnoiseNode(int(vRid).add(SALT + 7), vec2(cos(a), sin(a)).mul(4).add(vRid.mul(0.37)))
        .add(gnoiseNode(int(vRid).add(SALT + 9), vec2(cos(a), sin(a)).mul(13).add(vRid.mul(0.71))).mul(0.57)).mul(0.35).add(0.9);
      const cr = cos(vRot), sr = sin(vRot);
      const local = (q) => {
        const d = q.sub(vC);
        const lx = d.x.mul(cr).add(d.y.mul(sr)).div(vAsp), lz = d.y.mul(cr).sub(d.x.mul(sr));
        const a = atan(lz, lx);
        return [a, edgeAt(a).mul(vRR).sub(length(vec2(lx, lz))).mul(reedK(vRid, a))];
      };
      // wind waves (waves.js): sized by the 10 m wind here (its gust bands sweep cat's-paw patches across) and by the
      // fetch, the open water upwind of this point: glassy along the upwind shore, ruffled toward the downwind one.
      // The fetch is where the wind's line back meets the open water's edge, solved in the pond's own frame (where
      // the open water is about a circle of radius vRR less the reed belt)
      const dq = p.xz.sub(vC);
      const lq = vec2(dq.x.mul(cr).add(dq.y.mul(sr)).div(vAsp), dq.y.mul(cr).sub(dq.x.mul(sr)));
      const wl = vec2(u.windVec.x.mul(cr).add(u.windVec.y.mul(sr)).div(vAsp), u.windVec.y.mul(cr).sub(u.windVec.x.mul(sr)));
      const Rw = max(vRR.sub(u.sloughReed), 1), qw = dot(lq, wl), ww = dot(wl, wl);
      const fetch = qw.add(sqrt(max(qw.mul(qw).sub(ww.mul(dot(lq, lq).sub(Rw.mul(Rw)))), 0))).div(ww).mul(step(vState, 0.5));
      const fpW = length(fwidth(p.xz));
      // cat's paws: gust footprints tens of meters across sweeping over with the air (the wind's own gust bands are
      // 80 m and up, wider than most ponds)
      const paw = smoothstep(-0.5, 0.6, gnoiseNode(int(965), p.xz.sub(u.windVec.mul(u.windTravel).mul(0.8)).div(22)));
      const wv = waveSlope(u, p.xz, windAt(u, p.xz, { h: 10, bands: 2 }).speed.mul(paw.mul(0.6).add(0.6)), fetch, fpW);
      const Nw = normalize(vec3(wv.slope.x.negate(), 1, wv.slope.y.negate()));
      // in view-aligned axes, for nudging the mirror lookups (a reflection stretches along the view far more than across)
      const Vh = normalize(vec2(V.x, V.z).add(1e-5)), sA = dot(wv.slope, Vh), sC = Vh.x.mul(wv.slope.y).sub(Vh.y.mul(wv.slope.x));
      // (a variable here, outside the mirror's loops: re-derived in there, the footprint's derivatives were garbage)
      const nudge = vec2(clamp(sC.mul(-0.01), -0.0015, 0.0015), clamp(sA.mul(0.04), -0.006, 0.006)).toVar();
      const cosV = max(dot(Nw, V), 0);
      const F = float(0.02).add(float(0.98).mul(pow(float(1).sub(cosV), 5)));
      const Rv = reflect(V.negate(), Nw), Rv0 = reflect(V.negate(), vec3(0, 1, 0));
      const Rn = normalize(vec3(Rv.x, max(Rv.y, 0.01), Rv.z));
      const cl = u.clouds.reflect(p, Rn); // the clouds in the mirror (a cheap lookup of the weather map)
      const sky = mix(u.atmo.skyRadiance(Rn).mul(u.skyGain), cl.col, cl.cov);
      // the glint widened by the slope of the waves too small to draw (Toksvig), its energy kept
      const gx = float(300).div(float(1).add(wv.rem.mul(300)));
      const glint = pow(max(dot(Rv, u.sunDir), 0), gx).mul(25).mul(gx.add(2).div(302)).mul(u.sunTint);
      const body = water.mul(u.skyTint).mul(0.5);
      const lin = mix(body, sky, F).add(glint.mul(F));
      const ap = u.atmo.aerial(p, cameraPosition);
      const waterC = displayKnee(lin.mul(ap.T).add(ap.L.mul(u.skyGain))).toVar();
      // what the pond mirrors besides the sky (Matt, 2026-12-04). The frame drawn so far is copied before the sloughs
      // (they draw in the transparent pass); its depth is multisampled and cannot be copied, so the reflected ray is
      // marched against what we know stands round this pond instead: its own reed belt (the mesh's height profile) and
      // the crop beyond it (~0.9 m). A hit takes the frame's pixel at that point (reeds, crop, a pole's foot: whatever
      // was drawn there); a ray that clears the shore takes the frame's pixel in its direction (exact for far trees,
      // yards, clouds); off screen the analytic sky stays.
      if (waterPass) If(u.sloughMirror.greaterThan(0.5), () => {
        const proxy = (q) => {
          const [a, din] = local(q);
          const reedH = smoothstep(0, 1.5, din).mul(smoothstep(u.sloughReed.add(1), u.sloughReed.mul(0.6), din)).mul(1.6).mul(clumpAt(a));
          return select(din.lessThan(0), float(0.9), select(din.greaterThan(u.sloughReed), float(0), reedH));
        };
        // coarse: where the ray reaches the belt; fine: 16 steps from there across the belt and 7 m of crop, then 4
        // halvings; past that the ray meets the crop top (0.9 m) or flies on to the far scene
        const L = min(vRR.mul(max(vAsp, 1)).mul(2.6).add(10), 300), dc = L.div(24);
        const tb = float(-1).toVar();
        Loop(24, ({ i }) => {
          const t = float(i).add(1).mul(dc);
          const [, din] = local(p.xz.add(Rv0.xz.mul(t)));
          If(din.lessThan(u.sloughReed), () => { tb.assign(t); Break(); });
        });
        const t0 = max(tb.sub(dc), 0), df = dc.add(u.sloughReed).add(7).div(16);
        const hitT = float(-1).toVar(), lo = t0.toVar();
        If(tb.greaterThan(0), () => {
          Loop(16, ({ i }) => {
            const t = t0.add(float(i).add(1).mul(df));
            If(Rv0.y.mul(t).lessThan(proxy(p.xz.add(Rv0.xz.mul(t)))), () => { hitT.assign(t); Break(); });
            lo.assign(t);
          });
        });
        const proj = (w) => {
          const c = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(w, 1));
          const n = c.xy.div(c.w);
          const uv = vec2(n.x.mul(0.5).add(0.5), n.y.mul(-0.5).add(0.5));
          const on = step(0, c.w).mul(step(0, uv.x)).mul(step(uv.x, 1)).mul(step(0, uv.y)).mul(step(uv.y, 1));
          return [uv, on];
        };
        const hitP = vec3(0).toVar();
        If(hitT.greaterThan(0), () => {
          const hi = hitT.toVar();
          Loop(4, () => {
            const m = lo.add(hi).mul(0.5);
            If(Rv0.y.mul(m).lessThan(proxy(p.xz.add(Rv0.xz.mul(m)))), () => { hi.assign(m); }).Else(() => { lo.assign(m); });
          });
          hitP.assign(p.add(Rv0.mul(hi)));
        }).Else(() => {
          const tc = float(0.9).div(max(Rv0.y, 1e-4));
          hitP.assign(select(tc.lessThan(400).and(tb.greaterThan(0)).and(tc.greaterThan(t0.add(df.mul(16)))), p.add(Rv0.mul(tc)), cameraPosition.add(Rv0.mul(5000))));
        });
        // the waves nudge the lookup, mostly up and down (as on the lake)
        const [uv0, on] = proj(hitP);
        const uv = uv0.add(nudge);
        const scr = viewportSharedTexture(uv).rgb;
        const bodyC = displayKnee(body.mul(ap.T).add(ap.L.mul(u.skyGain)));
        waterC.assign(mix(waterC, mix(bodyC, scr, F).add(displayKnee(glint.mul(F).mul(ap.T))), on));
      });
      // reeds: faceted, dark at the base, a straw tint on the tips
      const nF = normalize(cross(dFdx(p), dFdy(p)));
      const Nr = select(nF.y.lessThan(0), nF.negate(), nF);
      const hc = hash(uint(floor(vRid.add(0.5))).add(uint(floor(p.x.mul(3)).add(floor(p.z.mul(3)).mul(57)))));
      // the belt as stems (sweep 2026-12-04: it read as one smooth dark moat round every pond): stripes ~0.2 m apart
      // round the rim, dark in the gaps, faded once a stripe is under a pixel; dark at the base, lighter up the stems,
      // brown cattail heads in the upper third; the outer ~40% a paler sedge and foxtail margin, mottled in tussocks
      const sq = vArc.div(0.21), fwS = fwidth(sq), sid = floor(sq);
      const hs = hash(uint(floor(vRid.add(0.5))).mul(uint(7919)).add(uint(sid.add(65536))));
      const gap = smoothstep(0.3, 0.05, abs(fract(sq).sub(0.5))).mul(float(1).sub(clamp(fwS.mul(1.5), 0, 1)));
      const up = vTop;
      const stem = mix(mix(color(0x26341a), reed, smoothstep(0, 0.45, up)), reedTip, smoothstep(0.55, 1, up).mul(hs.mul(0.6).add(0.2)))
        .mul(float(1).sub(gap.mul(0.45))).mul(hs.mul(0.3).add(0.85));
      const head = step(0.9, hs).mul(smoothstep(0.55, 0.7, up)).mul(float(1).sub(clamp(fwS.mul(1.5), 0, 1)));
      // and in clumps ~0.9 m wide (lighter, darker, a dark gap between), which still read past 100 m
      const sq2 = vArc.div(0.9), fw2 = clamp(fwidth(sq2).mul(1.5), 0, 1);
      const h2 = hash(uint(floor(vRid.add(0.5))).mul(uint(104729)).add(uint(floor(sq2).add(65536))));
      const gap2 = smoothstep(0.32, 0.12, abs(fract(sq2).sub(0.5))).mul(float(1).sub(fw2)).mul(smoothstep(0.15, 0.5, up));
      const stemC = mix(stem, color(0x4a2f1c), head).mul(mix(h2.mul(0.35).add(0.8), float(1), fw2)).mul(float(1).sub(gap2.mul(0.35)));
      const tq0 = p.xz.div(1.1);
      const tus0 = smoothstep(-0.15, 0.45, gnoiseNode(int(1815), tq0)).mul(float(1).sub(clamp(fwidth(tq0.x).add(fwidth(tq0.y)).mul(2), 0, 1)));
      const mot0 = gnoiseNode(int(1801), p.xz.div(2.5));
      const sedgeC = mix(color(0x6e7a3c), color(0x8a8450), hc.mul(0.5)).mul(float(1).add(mot0.mul(0.15))).mul(mix(float(1.1), float(0.8), tus0));
      const reedAll = mix(sedgeC, stemC, smoothstep(u.sloughReed.mul(0.3), u.sloughReed.mul(0.55), vDin));
      const reedC = shade(u, reedAll, normalize(Nr.add(vec3(0, 0.6, 0))), p, { translucent: 0.3, hemi: 0 });
      // wet meadow: lush sedge green, darker toward the wet center, mottled; dry basin: a straw foxtail ring, a white
      // salt rim on some, pale cracked mud in the middle (cracks band-limited by the pixel footprint)
      const mot = gnoiseNode(int(1801), p.xz.div(2.5)).mul(0.6).add(gnoiseNode(int(1803), p.xz.div(0.7)).mul(0.4));
      // sedge tussocks: darker clumps ~1 m apart with paler, sun-bleached tops between them (faded once sub-pixel)
      const tq = p.xz.div(1.1);
      const tus = smoothstep(-0.15, 0.45, gnoiseNode(int(1815), tq)).mul(float(1).sub(clamp(fwidth(tq.x).add(fwidth(tq.y)).mul(2), 0, 1)));
      const meadowC = mix(color(0x5c7138), color(0x3e5430), smoothstep(0.3, 0.8, vFrac)).mul(float(1).add(mot.mul(0.22))).mul(0.82)
        .mul(mix(float(1.12), float(0.72), tus));
      const rimC = mix(reed, reedTip, hc.mul(0.4));
      const meadowAll = mix(rimC, meadowC, smoothstep(u.sloughReed.mul(0.5), u.sloughReed, vDin));
      // desiccation cracks: polygons (Worley cell borders, T-junctions) ~0.5 m across with ~3 cm cracks, a younger
      // generation splitting some of them (~0.2 m, ~1 cm cracks), each plate its own tone, its rim curled up paler;
      // band-limited to the cracks' area share (a warped square grid read as tiles)
      const cq = p.xz.div(0.5).add(vec2(gnoiseNode(int(1805), p.xz.div(1.3)), gnoiseNode(int(1807), p.xz.div(1.3))).mul(0.25));
      const w1 = worleyNode(1821, cq), w2 = worleyNode(1823, cq.mul(2.6));
      const fwc = fwidth(cq.x).add(fwidth(cq.y));
      const line = (d, wd, fw) => mix(smoothstep(wd.add(fw), wd.sub(fw).max(0), d), wd.mul(1.6), clamp(fw.div(wd.mul(2)), 0, 1));
      const young = step(0.55, float(hash(w1.y.mul(9973))));
      const crack = max(line(w1.x, float(0.06), fwc), line(w2.x, float(0.05), fwc.mul(2.6)).mul(young).mul(0.7));
      const curl = smoothstep(0.22, 0.05, w1.x).mul(float(1).sub(clamp(fwc.mul(3), 0, 1)));
      const plate = w1.y.sub(0.5).mul(0.14).mul(float(1).sub(clamp(fwc, 0, 1)));
      // mud: damp and darker at the center, paler and dry toward the rim, broad mottling, weeds (kochia, foxtail) creeping
      // in from the edge in patches (a flat pale disc read as a concrete pad)
      const big = gnoiseNode(int(1809), p.xz.div(6)).mul(0.6).add(gnoiseNode(int(1811), p.xz.div(2.2)).mul(0.4));
      const mud0 = mix(color(0x6f6656), color(0x9e9480), smoothstep(0.95, 0.45, vFrac)).mul(float(1).add(big.mul(0.16)));
      const weeds = smoothstep(0.1, 0.45, gnoiseNode(int(1813), p.xz.div(3.2)).add(float(1).sub(smoothstep(0.35, 0.75, vFrac)).mul(0.5)).sub(0.3));
      const mudP = mud0.mul(float(1).add(plate).add(curl.mul(0.1))).mul(float(1).sub(crack.mul(0.55)));
      const mudC = mix(mudP, color(0x5f6b34).mul(float(1).add(mot.mul(0.2))), weeds.mul(0.85));
      const saltBand = vSalt.mul(smoothstep(0.3, 0.36, vFrac)).mul(float(1).sub(smoothstep(0.42, 0.5, vFrac)));
      // foxtail barley's silky heads: a pale, faintly pink silver-tan in July (straw olive matched the pasture around it,
      // so the ring vanished)
      // (tussocks from smooth noise, faded by the footprint: the per-cell hash painted it as a checker of 33 cm squares)
      const fq = p.xz.div(0.8), fwF = clamp(fwidth(fq.x).add(fwidth(fq.y)), 0, 1);
      const foxT = gnoiseNode(int(1817), fq).mul(0.6).add(gnoiseNode(int(1819), fq.mul(2.7)).mul(0.4)).mul(float(1).sub(fwF));
      const foxC = mix(color(0x87835e), color(0xaaa27f), foxT.mul(0.5).add(0.5)).mul(float(1).add(mot.mul(0.12)));
      const dryC = mix(mix(foxC, mudC, smoothstep(0.33, 0.39, vFrac)), color(0xe8e4d8), saltBand);
      const N0 = normalize(Nr.add(vec3(0, 1.5, 0)));
      const landC = shade(u, select(vState.lessThan(1.5), meadowAll, dryC), N0, p, { translucent: 0.2 });
      return select(vWater.greaterThan(0.5), waterC, select(vState.lessThan(0.5), reedC, landC));
    })();
    return mat;
  }
  const geo = disk();
  const solid = new THREE.Mesh(geo, build(false)), wet = new THREE.Mesh(geo, build(true));
  wet.material.transparent = true; // drawn after the opaque scene, so the frame copied for the mirror holds it
  const mesh = new THREE.Group();
  mesh.name = 'sloughs';
  for (const m of [solid, wet]) { m.frustumCulled = false; m.count = 0; mesh.add(m); }

  const list = [];
  let key = '', drawn = [], was = '';
  // only the basins in the frustum (each disk is 1,737 vertices that sample the ground and three noises, twice: the
  // 256 round the camera to 5 km cost the M1 Max 3-8 ms at any size); none in view skips the mirror's pass split too
  const fr = new THREE.Frustum(), sph = new THREE.Sphere();
  function follow(camera, p) {
    const cx = Math.round(camera.position.x / 200) * 200, cz = Math.round(camera.position.z / 200) * 200;
    const k = [cx, cz, sloughKey(p)].join('|');
    if (k !== key) {
      key = k;
      listSloughs(p, cx, cz, 5000, list);
      drawn = list.filter((b) => b.state !== 3); // cropped-through basins: the crop shell paints them
      for (const b of drawn) b.y = groundYcpu(p, b.cx, b.cz);
    }
    frustumOf(camera, fr);
    const A0 = r0.value.array, A1 = r1.value.array;
    let n = 0, ids = '';
    for (const b of drawn) {
      if (n === MAX_SLOUGHS) break;
      sph.center.set(b.cx, b.y, b.cz); sph.radius = b.R * Math.max(b.aspect, 1) * 1.25 + 3;
      if (!fr.intersectsSphere(sph)) continue;
      A0[n * 4] = b.cx; A0[n * 4 + 1] = b.cz; A0[n * 4 + 2] = b.R; A0[n * 4 + 3] = b.id;
      A1[n * 4] = b.aspect; A1[n * 4 + 1] = b.rot; A1[n * 4 + 2] = b.state; A1[n * 4 + 3] = b.salt;
      ids += b.id + ',';
      n++;
    }
    if (ids !== was) { was = ids; r0.value.needsUpdate = true; r1.value.needsUpdate = true; }
    solid.count = n; wet.count = n;
    mesh.visible = n > 0 && p.sloughs > 0.5;
  }
  function dispose() { geo.dispose(); solid.material.dispose(); wet.material.dispose(); }
  return { mesh, follow, dispose, list };
}
