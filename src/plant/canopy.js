// Far canopy (first cut of the R2 path, SYNTHESIS 3.4 / 2.11): a camera-centered annulus at canopy-top height,
// from just inside the plant ring to the horizon. It draws no plants; it shades what a canola canopy looks like
// from far away, from the same wind field the near plants bend to, so a gust crossing the seam stays one gust.
//   coverage  how much of a pixel is flower: high at grazing angles, lower looking down (the photo lesson)
//   tilt      canopy lean toward/away from the viewer changes coverage and brightness; the SIGN is undecided,
//             so tiltEffect is a signed slider
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, int, mix, step, clamp, dot, normalize, abs, pow, max, min, exp, length, smoothstep, floor, hash, cos,
  sin, cameraPosition, positionGeometry, positionWorld, varying, color, Fn, select, fract, dFdx, dFdy, cross, If,
} from 'three/tsl';
import { palette } from '../palette.js';
import { shade } from '../light.js';
import { poolUniforms, poolLight, addLamps } from '../nightpool.js';
import { windAt } from '../wind.js';
import { roadClear } from '../road.js';
import { bluffSD } from '../bluff.js';
import { grassStraw, STRAW_AXIS, fieldRect, fieldAt, gridRoad, WINDROW, valleyWallAt, valleyWoods, CROP, CROP_H, cropLE, cropIn, fieldTint } from '../landcover.js';
import { yardAt, yardLocal, YARD, LANE } from '../yards.js';
import { trackDist, hayTracks, cutHay, cutHayDist } from '../tracks.js';
import { GRID_GRAVEL, GRID_DITCH_OUT, GRID_DITCH_FADE, GRID_SHELL_RAMP, GRID_CROP_EDGE, GRID_WOODS_CLEAR } from '../grid.js';
// pressed stubble in wheel tracks (machinery 04): half the crushed strip's width (m) and how much darker it reads,
// 0.3 sqrt(ground pressure / 300 kPa): windrower ~150 kPa on 0.6 m tires, tractor ~130 on 0.48 m (AUTO rule)
const HAY_TRACK = { windrower: { hw: 0.3, dark: 0.21 }, baler: { hw: 0.25, dark: 0.2 } };

import { gnoiseNode } from '../noise-gpu.js';
import { cutDelta, isRipe, COMBINE } from '../harvest.js';
import { sloughSD, sloughCellSD, DRY } from '../slough.js';
import { swaleSW } from '../swale.js';

const NR = 280; // rings, log-spaced from 0.3 m (96 rings draw the valley woods' 11 m rise as 170 m sawteeth at 2 km)
const NA = 384; // segments around

function annulus() {
  // position.x = ring fraction 0..1, position.z = angle fraction 0..1; the shader places it
  const pos = new Float32Array((NR + 1) * (NA + 1) * 3);
  let o = 0;
  for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) { pos[o++] = i / NR; pos[o++] = 0; pos[o++] = j / NA; }
  const idx = [];
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) {
    const a = i * (NA + 1) + j, b = a + 1, c = a + NA + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

// The shell's height over the ground at xz (rad: horizontal distance from the camera, which sets how far in from a
// field's edge it slopes down). forage.js roots the grid ditch's blades in it.
export function shellHeight(u, xz, fv, rad) {
  const canopyH = mix(u.plantHeightMin, u.plantHeightMax, 0.5).mul(u.canopyLift);
  // the shell sits at the crop's top: canola's own, others at their July height (UNVERIFIED, lane 1)
  const fvHay = cutHay(u, xz, fv.hay, fv.ns);
  // (each field's shell slopes down toward its edge over about two vertex spacings, rings ~3.6% of the radius apart)
  const edgeW = rad.mul(0.07).add(1.5);
  // standing hay ramps down to the stubble inside its own edge, where its blades stand over the slope
  const standH = mix(float(CROP_H.stubble), float(CROP_H.hay), smoothstep(float(0), edgeW, cutHayDist(u, xz, fv.ns)));
  // ripe winter wheat (harvest.js): heads bowed a little lower, and the stubble where the combine has been
  const ripeH = mix(float(COMBINE.stubble), float(CROP_H.ripe), smoothstep(float(0), edgeW, cutDelta(u, xz, fieldRect(u, xz), fv).y.negate()));
  const cropH = select(cropLE(fv.crop, CROP.CANOLA), canopyH,
    select(cropLE(fv.crop, CROP.DURUM), select(isRipe(fv), ripeH, float(CROP_H.cereal)), select(cropLE(fv.crop, CROP.LENTILS), float(CROP_H.lentils),
      select(cropLE(fv.crop, CROP.PEAS), float(CROP_H.peas), select(cropLE(fv.crop, CROP.FLAX), float(CROP_H.flax),
        // forage: grazed pasture, standing hay, cut fields a stubble (CROP_H)
        select(fvHay.lessThan(0.5), float(CROP_H.grazed), select(fvHay.lessThan(1.5), standH, float(CROP_H.stubble))))))));
  // each field's shell slopes down toward its edge over about two vertex spacings (rings ~3.6% of the radius apart):
  // a step in height between two fields, set per vertex on this polar mesh, would rise along the boundary as a row of
  // triangles
  // a grid road and its ditch lie on the ground, the crop rising past them over the same ramp (held at the crop's
  // height, the gravel would stand a meter up beside canola and roll with the edge ramp)
  // (not to the ground: the terrain grid lies there; a floor 6 cm up near, the crop's own height by ~250 m, where a
  // meter is under a pixel from eye height)
  // a farm lot is an edge too: the shell slopes down to it over the same ramp (cut sheer at the lot line, from above
  // the gap under it would show as a dark rim round every lot)
  const yl = yardLocal(u, xz, 25);
  const lotD = select(yl.x.greaterThan(0.5).and(yl.y.greaterThan(-900)),
    min(max(max(float(-8).sub(yl.y), yl.y.sub(YARD)), max(float(-8).sub(yl.z), yl.z.sub(YARD))),
      max(max(float(LANE[0]).sub(yl.y), yl.y), abs(yl.z.sub(LANE[1])).sub(LANE[2]))), float(1e4)); // (the lot, its lane)
  const fieldHE = mix(min(cropH, float(0.2)), cropH, smoothstep(float(0), edgeW, min(fv.edge, lotD)));
  const cropHE = mix(min(fieldHE, rad.mul(0.004).add(0.06)), fieldHE, smoothstep(float(GRID_SHELL_RAMP), edgeW.add(GRID_CROP_EDGE), gridRoad(u, xz)));
  return { cropHE, edgeW };
}

// (the floor around a lake rises and falls about its level, as marsh: native cover there, not canola, whose stripes
// would show through the water from the air)
const lakeNative = (w) => max(w.x, smoothstep(0.03, 0.12, w.z));

// The shell's per-pixel color, split by what each part computes and run in this order: pixelFrame (view, wind, pixel
// footprints), mottling, grassLook, then per crop (canolaColor or otherCropColor), the swale, valley cover (native
// grass, woods), the grid road and its ditch, and the shading. `v` carries the per-vertex varyings.
function canopyColor(u, v, fFrag) {
  const { vN, vKnoll, vCropSD, vSwale, vVW, vVC, vFloor } = v;
  const gold = color(palette.canolaGold);
  const cWheat = color(palette.cropWheat), cDurum = color(palette.cropDurum), cLentils = color(palette.cropLentils);
  const cRipeC = color(palette.cropWheatRipe), cStubbleC = color(palette.cropStubble);
  const cPeas = color(palette.cropPeas), cFlax = color(palette.cropFlax), cPasture = color(palette.cropPasture);
  const cWeed = color(palette.ditchGreen);
  const cNative = color(palette.nativeGrass), cWoods = color(palette.aspenLeaf), cFloor = color(palette.woodsFloor);
  const cFlaxBloom = color(palette.flaxBloom).mul(vec3(0.82, 0.92, 1.25)); // seen massed, the bloom reads more saturated
  const cHayStanding = color(palette.hayStanding), cStubble = color(palette.hayStubble), cWindrow = color(palette.hayWindrow);
  const cGravel = color(palette.gravel);
  const gap = color(palette.stalkGreen).mul(0.55);
  const cStrawTip = color(STRAW_AXIS[0]), cHead = color(palette.cerealHead); // bleached heads and tips (UNVERIFIED)

  // the view, the wind's lean on the canopy, and the pixel's footprints
  const pixelFrame = () => {
    const N = normalize(vN);
    const p = positionWorld;
    const toCam = cameraPosition.sub(p);
    const dist = length(toCam);
    const V = toCam.div(dist);
    const grazing = float(1).sub(abs(dot(V, N)));
    const w = windAt(u, p.xz, { bands: 2 }); // per pixel: the two large gust bands are what reads at range
    // gusts only: the 4 m canopy wave (ungated here, with two bands) would draw regular stripes over every field from the
    // air, which the drone film's aerials never show (inspiration: Kentucky film); the plants keep it up close
    const sp = w.mean.mul(w.gust);
    const theta = sp.mul(sp).mul(u.bendGain).min(1.2);
    const toViewer = normalize(cameraPosition.xz.sub(p.xz));
    const lean = dot(w.dir, toViewer).mul(theta); // + when the canopy leans toward the viewer
    // a gust's own bend past the mean wind's lean: the heads silver as it passes, seen from any side. The lean alone
    // is zero looking across the wind: there the far cereal would stand still (0.8 levels RMS over 8 s from the road; 6.5
    // with this at 1). Looking downwind the lean already moved it ~3.5
    const gustBend = theta.sub(w.mean.mul(w.mean).mul(u.bendGain).min(1.2));
    const cov = clamp(mix(u.canopyCovDown, float(1), pow(grazing, 3)).add(lean.mul(u.tiltEffect)), 0, 1);
    // derivatives first, in uniform control flow: the crop branches below may not take them (WGSL). Coordinates keep
    // exact footprints; a distance field's is the pixel's own footprint (its gradient is ~1)
    // (.toVar: an expression is otherwise re-emitted where it is used, inside the branch, where derivatives are garbage)
    const dpx = dFdx(p).toVar(), dpy = dFdy(p).toVar();
    const fpx = max(length(dpx.xz), length(dpy.xz)).toVar();
    const fsd = length(dpx.xz).add(length(dpy.xz)).toVar();
    const fwX = abs(dpx.x).add(abs(dpy.x)).toVar(), fwZ = abs(dpx.z).add(abs(dpy.z)).toVar(); // meters per pixel along x and z
    const f = fFrag;
    const pick = (i) => cropIn(f.crop, i, i);
    const fwE = abs(dFdx(f.edge)).add(abs(dFdy(f.edge))).toVar();
    const gd = gridRoad(u, p.xz);
    const fwG = abs(dFdx(gd)).add(abs(dFdy(gd))).toVar();
    return { N, p, dist, V, grazing, lean, gustBend, cov, dpx, dpy, fpx, fsd, fwX, fwZ, f, pick, fwE, gd, fwG };
  };

  // flower-cell hash, the two-scale mottling on every cover, and the cropped-through wet low
  const mottling = ({ p, dist, grazing, pick }) => {
    // cell hash of the canola's flower clusters (and the flax bloom's patchiness)
    const cell = floor(p.xz.div(0.09));
    const hv = hash(int(cell.x).mul(73856093).bitXor(int(cell.y).mul(19349663)).add(int(u.seed).mul(83492791)));
    // smooth two-scale mottling (gradient noise; hashed cells read as tiles up close), on every cover
    const n16 = gnoiseNode(int(u.seed).add(611), p.xz.div(1.6)), n7 = gnoiseNode(int(u.seed).add(613), p.xz.div(7));
    const mott = n16.mul(0.6).add(n7.mul(0.4));
    // (a crop seen edge-on shows its head tops, which even out: at full strength the 1.6 m mottle, squeezed by the
    // grazing view, would draw a durum field as horizontal streaks; grass keeps it)
    const cropy = float(1).sub(pick(CROP.PASTURE)).sub(pick(CROP.NATIVE)).sub(pick(CROP.WOODS));
    const mot = float(1).add(mott.mul(0.35).mul(float(1).sub(smoothstep(40, 300, dist))).mul(float(1).sub(pow(grazing, 2).mul(0.6).mul(cropy))));
    // a cropped-through wet low: the crop there was seeded late (or drowned out and reseeded), so it is shorter, thinner
    // and still green with few flowers; greener toward the middle (wet-lows lane 1; reference aerials)
    const lowW = smoothstep(3, -10, vCropSD).mul(float(1).sub(smoothstep(1200, 2000, dist)));
    return { hv, n16, n7, mott, cropy, mot, lowW };
  };

  // grass and the canopy's phase
  const grassLook = ({ p, V, fpx, n16, n7 }) => {
    // the canopy's phase: a shadow-hiding hot spot with the sun behind the viewer, strong in dense green hay, weak in
    // pale cured grass (Hapke 1998; Konza); blades lit from behind glow (leaf transmission ~ reflection in green); and
    // toward the horizon a grazing view sees only the canopy top, its heads and bleached tips (by the view's elevation:
    // 1 - |V.N| is already 0.92 at 20 m, no distance cue)
    const phase = dot(u.sunDir, V);
    const hotE = exp(phase.sub(1).div(0.034));
    const glow = pow(max(phase.negate(), 0), 8).mul(0.15);
    const tipShare = smoothstep(5, 0.5, V.y.mul(57.3)).mul(0.12);
    const strawAx = cStrawTip.sub(cHayStanding); // green leaf to cured litter
    // grass: its patches are the dead-leaf share (landcover grassStraw), faded by the pixel's footprint, not distance:
    // a 40-300 m distance fade would leave 50-250 m one smooth olive, and looking down the footprint holds further
    const patchNoise = () => ({ n28: gnoiseNode(int(u.seed).add(621), p.xz.div(28)), n85: gnoiseNode(int(u.seed).add(623), p.xz.div(85)) });
    const strawAt = ({ n28, n85 }) => grassStraw(u, p.xz, fpx, { n16, n7, n28, n85 }, vKnoll);
    const grassTone = (c, hotA, straw) => mix(c.add(strawAx.mul(straw)).max(0.005).mul(float(1).add(hotA)).add(cHayStanding.mul(vec3(1, 1, 0.6)).mul(glow)), cHead, tipShare);
    return { hotE, patchNoise, strawAt, grassTone };
  };

  // canola: flower clusters near, averaging out with distance, and the sprayer's wheel tracks
  const canolaColor = ({ p, dist, grazing, lean, cov, fsd, hv, mot, lowW }) => {
    // flower-cluster texture near, averaging out with distance (cells become sub-pixel)
    const wdt = clamp(dist.mul(0.012), 0.04, 0.5);
    // (within ~15 m the plants normally cover the shell; where they stop short, at field edges, the 9 cm cells would draw a
    // hard checkerboard: there the cells fade to their mean coverage, under a soft mottle)
    const nearM = smoothstep(15, 5, dist);
    const soft = gnoiseNode(int(u.seed).add(617), p.xz.div(0.7)).mul(0.25);
    const sel = mix(smoothstep(hv.sub(wdt), hv.add(wdt), cov), clamp(cov.add(soft), 0, 1), nearM);
    const sheen = float(1).add(lean.mul(u.tiltSheen));
    let canolaC = mix(gap, gold, sel).mul(sheen);
    // sprayer wheel tracks: thin dark creases (0.35 m: the crushed strip under the neighbors' branches, machinery 04),
    // band-limited by the pixel footprint; at grazing angles the standing crop
    // hides them, so they show most when looking down the rows or from above
    const td = trackDist(u, p.xz, fFrag, sloughSD(u, p.xz));
    const fwT = fsd;
    const trk = smoothstep(float(0.17).add(fwT), float(0.17).sub(fwT).max(0), td).mul(clamp(float(1).sub(fwT.div(1.5)), 0, 1))
      .mul(float(1).sub(pow(grazing, 2).mul(0.75)));
    canolaC = mix(canolaC, gap.mul(0.8), trk.mul(0.85).mul(float(1).sub(vVC.y)));
    return mix(canolaC, mix(color(0x557a2e), canolaC, 0.2).mul(mot), lowW.mul(0.85));
  };

  // forage by hay state (landcover.js): pasture, standing hay, or stubble once cut, with the wheel tracks pressed in
  const hayColor = ({ p, f, fsd }, fHay, sdK) => {
    let hayC = select(fHay.lessThan(0.5), cPasture, select(fHay.lessThan(1.5), cHayStanding, cStubble));
    // wheel tracks in the cut hay (tracks.js hayTracks): pressed stubble, band-limited like the windrows (far away a
    // track pair averages to its area share); the heavier the machine per tire, the harder it presses (machinery 04)
    const ht = hayTracks(u, p.xz, f, fHay, sdK);
    const press = (d, hw, amt) => {
      const dd = d.min(10), fwd = select(d.lessThan(10), fsd, float(0)); // (the clamp's derivative: none past 10 m)
      return mix(smoothstep(float(hw).add(fwd), float(hw).sub(fwd).max(0), dd), float((4 * hw) / WINDROW), clamp(fwd.div(hw * 4), 0, 1)).mul(amt);
    };
    // (the windrower's tracks are a few days older under the baled field's regrowth)
    const pressed = clamp(press(ht.x, HAY_TRACK.windrower.hw, HAY_TRACK.windrower.dark)
      .mul(select(fHay.greaterThan(2.5), float(0.7), float(1)))
      .add(press(ht.y, HAY_TRACK.baler.hw, HAY_TRACK.baler.dark)), 0, 1);
    hayC = hayC.mul(float(1).sub(pressed.mul(float(1).sub(vVC.y))));
    return hayC;
  };

  // each crop's flat color, the flax bloom, and the windrows over the hay
  const cropColors = ({ p, dist, grazing, f, fwX, fwZ, hv, pick }, hayC, fHay, sdK) => {
    // flax in bloom: a pale blue sheet in the morning that thickens toward grazing angles (the flowers sit on top)
    // (the bloom as an area color only beyond the flowers cereal.js draws, ~25 m: nearer, the sheet under them would look like
    // pale blue water, speckled by the 9 cm cells)
    const flaxC = mix(cFlax, cFlaxBloom, u.flaxBloom.mul(mix(0.15, 0.65, pow(grazing, 2))).mul(mix(0.6, 1.4, hv)).mul(smoothstep(14, 40, dist)));
    const cropC = cWheat.mul(pick(CROP.WHEAT)).add(cDurum.mul(pick(CROP.DURUM))).add(cLentils.mul(pick(CROP.LENTILS))).add(cPeas.mul(pick(CROP.PEAS)))
      // NATIVE, WOODS: the rail right-of-way (valley cover blends below)
      .add(flaxC.mul(pick(CROP.FLAX))).add(hayC.mul(pick(CROP.PASTURE)))
      .add(cNative.mul(pick(CROP.NATIVE))).add(cNative.mul(pick(CROP.WOODS)));
    // windrows: 1.5 m ribbons of drying hay every WINDROW m along the field (headlands left clear), band-limited
    // like the tramlines; far away they average to their area share. Baled fields keep a faint trace of them.
    const sW = select(f.ns.greaterThan(0.5), p.x, p.z).div(WINDROW);
    const dW = abs(fract(sW).sub(0.5)).mul(WINDROW);
    const fwW = select(f.ns.greaterThan(0.5), fwX, fwZ);
    const wr = mix(smoothstep(float(0.75).add(fwW), float(0.75).sub(fwW).max(0), dW), float(1.5 / WINDROW), clamp(fwW.div(3), 0, 1));
    const wrAmt = pick(CROP.PASTURE).mul(step(1.5, fHay)).mul(select(fHay.greaterThan(2.5), float(0.25), float(1))).mul(step(10, f.edge)).mul(step(DRY, sdK));
    return mix(cropC, cWindrow, wr.mul(wrAmt).mul(float(1).sub(vVC.y)));
  };

  // the sprayer's tramlines: every 24 m along a per-field direction (north-south or east-west)
  const tramlines = ({ p, f, grazing, fwX, fwZ, cropy }) => {
    const ns = step(0.5, fract(f.id.mul(7.3)));
    const s = select(ns.greaterThan(0.5), p.x, p.z).div(24);
    // a tramline is the sprayer's two wheel tracks, ~1.9 m apart and ~0.25 m wide, not one dark band; the standing
    // crop hides them toward grazing views (as the canola tracks), and far off they average to their area share
    const dm = abs(abs(fract(s).sub(0.5)).mul(24).sub(0.95)); // meters from the nearer wheel track's center
    const fw = select(ns.greaterThan(0.5), fwX, fwZ); // meters per pixel along the row coordinate
    return mix(smoothstep(float(0.13).add(fw), float(0.13).sub(fw).max(0), dm), float(0.5 / 24), clamp(fw.div(0.5), 0, 1))
      .mul(0.4).mul(float(1).sub(pow(grazing, 2).mul(0.75)))
      .mul(cropy).mul(float(1).sub(vVC.y)); // none in forage, nor on the valley walls
  };

  // ripe winter wheat, and its stubble behind the combine (harvest.js): straw-pale, the residue each pass spread
  // across its 12 m a little paler at the middle, the pairs of tire tracks pressed darker (band-limited, as the
  // tramlines)
  const harvestColor = ({ p, f, fwX, fwZ }, cropC, ripe) => {
    const ripeF = isRipe(f), cutF = ripeF.and(cutDelta(u, p.xz, fieldRect(u, p.xz), f).x.greaterThan(0));
    const acrossW = select(f.ns.greaterThan(0.5), p.x, p.z).div(COMBINE.W), fwH = select(f.ns.greaterThan(0.5), fwX, fwZ);
    const dH = abs(fract(acrossW).sub(0.5)).mul(COMBINE.W); // m from the pass's middle
    const chaff = mix(smoothstep(float(4).add(fwH), float(1).sub(fwH).max(0), dH).mul(0.08), float(0.03), clamp(fwH.div(3), 0, 1));
    const tire = mix(smoothstep(float(0.45).add(fwH), float(0.45).sub(fwH).max(0), abs(dH.sub(1.5))), float(0.9 / COMBINE.W), clamp(fwH.div(1.5), 0, 1)).mul(0.18);
    return { ripeF, cutF, cropC: select(ripeF, select(cutF, cStubbleC.mul(float(1).add(chaff).sub(tire)).mul(mix(0.94, 1.06, ripe)), cRipeC.mul(mix(0.92, 1.05, ripe))), cropC) };
  };

  // under the near stems (cereal.js, out to 20-30 m) the shell is the shaded lower canopy, not the sunlit heads' sheen:
  // else it shows between the stems as pale sand, and the stems end against a paler band
  // (peas and lentils the same under their leaf tufts, legumes.js to 26 m, with lumps of deeper shade at the leaf
  // clusters' scale: a flat sheet in the leaves' own color would look like cutouts pasted on a carpet)
  const nearStemShade = ({ p, dist, fpx, pick }, cereal, cutF) => {
    const pulse = pick(CROP.LENTILS).add(pick(CROP.PEAS));
    const leafy = gnoiseNode(int(u.seed).add(631), p.xz.div(0.22)).mul(smoothstep(0.5, 0.2, fpx.div(0.22)));
    // and the mass itself as leaflets (~1.5 x 0.6 cm, one turned per 3 cm cell, pale on the shaded interior), gone
    // once a cell is under ~4 px: between the tufts the near shell would be a smooth blur
    const lc = p.xz.div(0.03), lcell = floor(lc), lf = fract(lc).sub(0.5);
    const lh = hash(int(lcell.x).mul(73856093).bitXor(int(lcell.y).mul(19349663)).add(int(u.seed).mul(5)));
    const la = lh.mul(6.283), lca = cos(la), lsa = sin(la);
    const lj = lf.sub(vec2(fract(lh.mul(13.7)), fract(lh.mul(29.3))).sub(0.5).mul(0.36)); // off the lattice
    const ld = length(vec2(lj.x.mul(lca).add(lj.y.mul(lsa)), lj.y.mul(lca).sub(lj.x.mul(lsa))).div(vec2(0.42, 0.17))).sub(1);
    const lpx = fpx.div(0.03 * 0.18);
    const leaflet = smoothstep(lpx, lpx.negate(), ld).mul(smoothstep(0.3, 0.18, fpx.div(0.03))).mul(pick(CROP.LENTILS)); // (peas are semi-leafless)
    return cereal.mul(select(cutF, float(0), float(1))).mul(smoothstep(32, 12, dist)).mul(0.4)
      // (past the tufts, a share of that shade fades out to 150 m: the field's mean would step ~18 levels paler at 26 m)
      .add(pulse.mul(mix(smoothstep(150, 26, dist).mul(0.16), leafy.mul(0.25).add(0.42).mul(float(1).sub(leaflet.mul(0.6))), smoothstep(30, 12, dist))));
  };

  // other crops: a per-field color with a tint, tramlines and a weedy edge band, band-limited by the pixel footprint
  const otherCropColor = (px) => {
    const { p, grazing, lean, gustBend, f, fwE, pick, mot, lowW, hotE, patchNoise, strawAt, grassTone } = px;
    const sdK = sloughSD(u, p.xz); // (the hay tracks and windrows keep off the sloughs)
    const fHay = cutHay(u, p.xz, f.hay, f.ns);
    const hayC = hayColor(px, fHay, sdK);
    let cropC = cropColors(px, hayC, fHay, sdK);
    const tint = fieldTint(f);
    const tram = tramlines(px);
    // weedy, darker edge band along field boundaries (hides the hand-off, lane 3)
    const weed = smoothstep(float(2).add(fwE), float(0.5), f.edge).mul(clamp(float(1).sub(fwE.div(6)), 0, 1)).mul(float(1).sub(pick(CROP.NATIVE)).sub(pick(CROP.WOODS)));
    // and the field-scale patchwork that stays at any distance (patches 20-100 m: soil, moisture, grazing): pastures
    // and native grass strongly, greener where grazed short and wet, straw where dry and rank; crops faintly. Past the
    // fine mottle's fade a pasture would be one flat olive plane to the horizon
    const pn = patchNoise();
    const patchN = pn.n28.mul(0.6).add(pn.n85.mul(0.4));
    const grassy = pick(CROP.PASTURE).add(pick(CROP.NATIVE)).add(pick(CROP.WOODS));
    const straw = strawAt(pn);
    const hot = hotE.mul(select(pick(CROP.PASTURE).lessThan(0.5), float(0.03), select(fHay.lessThan(0.5), float(0.08), select(fHay.lessThan(1.5), float(0.2), float(0.03)))));
    const cereal = cropIn(f.crop, CROP.WHEAT, CROP.DURUM).add(pick(CROP.FLAX));
    // cereals ripen unevenly: knolls (thin, dry soil) turn first, paler and yellower, lows and wet patches stay green
    // (landcover lane 3; lane 1: barley turns #8FA64A -> #B6B462). Past the near stems a cereal field would be one flat
    // olive plane to the horizon
    const ripe = smoothstep(-1, 1, vKnoll.mul(0.45).add(patchN.mul(0.8)));
    cropC = mix(cropC, mix(cropC.mul(vec3(0.88, 1.02, 0.84)), mix(cropC, vec3(0.66, 0.64, 0.38), 0.35), ripe), cereal);
    const hr = harvestColor(px, cropC, ripe);
    const { ripeF, cutF } = hr;
    cropC = hr.cropC;
    const headC = mix(cropC, select(ripeF, vec3(0.72, 0.6, 0.34), vec3(0.6, 0.64, 0.4)), cereal.mul(select(cutF, float(0), float(0.35)))); // (no heads on stubble)
    const sheenC = mix(cropC, headC, pow(grazing, 2).mul(0.6));
    const under = nearStemShade(px, cereal, cutF);
    const patchC = mix(sheenC.mul(float(1).add(patchN.mul(0.08))).mul(mot), grassTone(sheenC, hot, straw), grassy);
    const otherC = mix(patchC.mul(float(1).sub(under)).mul(tint)
      .mul(float(1).add(lean.mul(u.tiltSheen).mul(1.5)).add(gustBend.mul(u.gustSheen).mul(cereal)))
      .mul(float(1).sub(tram)), cWeed, weed.mul(0.6));
    return mix(otherC, otherC.mul(vec3(0.8, 1.02, 0.72)).mul(mot), lowW.mul(0.85));
  };

  // a grassed swale through the crop (swale.js, wet-lows step 2): a green strip with a ragged edge, a band-limited
  // edge, gone beyond ~1.5 km where it is under a pixel
  // (evaluated per vertex as a signed distance and interpolated: per pixel it cost ~0.4 ms in a swale region)
  const swaleMask = ({ dist, mott, mot }) => {
    const sw = vec2(abs(vSwale.x), vSwale.y);
    const fwS = abs(dFdx(sw.x)).add(abs(dFdy(sw.x))).max(0.05).min(20);
    const swRag = mot.sub(1).mul(4); // the shell's own mottle frays the edge (no extra noise)
    const swM = smoothstep(sw.y.add(swRag).add(fwS), sw.y.add(swRag).sub(fwS), sw.x).mul(smoothstep(0.5, 2, sw.y))
      .mul(float(1).sub(smoothstep(1000, 1600, dist)));
    const swC = mix(color(0x55733a), color(0x435d2e), mott.mul(0.5).add(0.5)).mul(mot);
    return { swM, swC };
  };

  // native grass on the walls: patchy at every distance (grass mottling at ~30 and ~9 m), with dark clumps of
  // buckbrush and wolf willow (UNVERIFIED shares); a flat tan sheet otherwise beyond ~300 m
  // (soft and low-contrast: hard dark blobs foreshortened on a wall would look like camouflage)
  const nativeCover = ({ p, hotE, patchNoise, strawAt, grassTone }) => {
    const shrub = smoothstep(0.2, 0.6, gnoiseNode(int(u.seed).add(737), p.xz.div(16)));
    return mix(grassTone(cNative, hotE.mul(0.03), strawAt(patchNoise())), cNative.mul(vec3(0.66, 0.76, 0.56)), shrub.mul(0.55));
  };

  // woods: as the bluff shells do it, a canopy seen from outside is mostly shadowed leaves (bluffValue); crowns
  // ~5 m across catch light with dark gaps between them, and big lumps tint whole groups
  const woodsCover = ({ p }) => {
    const crown = gnoiseNode(int(u.seed).add(711), p.xz.div(4.5)).mul(0.6).add(gnoiseNode(int(u.seed).add(713), p.xz.div(1.7)).mul(0.25));
    const lumpT = gnoiseNode(int(u.seed).add(707), p.xz.div(22));
    const woodsC = cWoods.mul(u.bluffValue).mul(mix(0.55, 1.35, crown.mul(0.5).add(0.5))).mul(mix(0.8, 1.15, lumpT.mul(0.5).add(0.5)));
    // near, the shell is the floor under the real crowns: the understory (rose, snowberry, grass; research trees/05)
    // in their shade, not the canopy seen from above (that dark leaf color would make a black floor)
    const floorC = cFloor.mul(mix(0.75, 1.2, crown.mul(0.5).add(0.5))).mul(mix(0.85, 1.1, lumpT.mul(0.5).add(0.5)));
    return mix(woodsC, floorC, vFloor);
  };

  return Fn(() => {
    const px = pixelFrame();
    Object.assign(px, mottling(px), grassLook(px));
    const { p, dist, N, dpx, dpy, gd, fwG, mot } = px;
    // one crop per pixel: the canola and the other crops each compute only their own look (running all of it for every
    // pixel and selecting cost ~7 ms of the M1 Max's frame in Midday at 5120x1440)
    const c0 = vec3(0).toVar();
    If(cropLE(px.f.crop, CROP.CANOLA), () => { c0.assign(canolaColor(px)); }).Else(() => { c0.assign(otherCropColor(px)); });
    // grid roads: 9 m of gravel, then grassy ditches out to GRID_DITCH_OUT (band-limited edges)
    const gravelM = smoothstep(float(GRID_GRAVEL).add(fwG), float(GRID_GRAVEL).sub(fwG), gd);
    const ditchM = smoothstep(float(GRID_DITCH_FADE).add(fwG), float(GRID_DITCH_OUT).sub(fwG), gd); // (over the bank where the shell rises to the crop)
    const { swM, swC } = swaleMask(px);
    c0.assign(mix(c0, swC, swM.mul(0.92)));
    // valley cover over whatever crop (canola included) the field would otherwise grow, only where it is (the smooth
    // masks that raise the woods in the vertex stage)
    const vcf = vec2(valleyWoods(p.xz, vVW), lakeNative(vVW));
    If(vcf.y.greaterThan(0.001), () => { c0.assign(mix(c0, nativeCover(px), vcf.y)); });
    // (the grid road over all of it, down a coulee wall too: else the cover blends over it and the road melts away)
    const wd = vcf.x.mul(float(1).sub(ditchM));
    If(wd.greaterThan(0.001), () => { c0.assign(mix(c0, woodsCover(px), wd)); });
    // (the highway verge's floor, a third of the way to ditch green: ditchGreen alone is a blade color, lit through; as a
    // floor it would be a near-black plane beside the field)
    c0.assign(mix(c0, mix(color(palette.pasture), cWeed, 0.35).mul(mot), ditchM));
    c0.assign(mix(c0, cGravel.mul(mot), gravelM));
    const nF = normalize(cross(dpx, dpy));
    const nWoods = normalize(mix(select(nF.y.lessThan(0), nF.negate(), nF), vec3(0, 1, 0), 0.35));
    const Nc = normalize(mix(N, nWoods, wd.mul(0.8).mul(float(1).sub(vFloor))));
    // yard-light pools at night
    return addLamps(shade(u, c0, Nc, p, { translucent: wd.mul(0.25).mul(float(1).sub(vFloor)),
      sunMul: u.treeSun(p.xz), ambMul: u.treeAmb(p.xz) }),
      poolLight(u, p, Nc), c0);
  })();
}

export function createCanopy(u, groundH) {
  poolUniforms(u);
  const mat = new THREE.MeshBasicNodeMaterial();
  // starts under the outer plants as a dense canopy floor (our near plants are sparser than a real canopy and
  // would show bare ground at grazing angles); the plants' flower tops stand on it
  // as the camera climbs, the plants thin out (3D LOD) and the shell closes in underneath
  const hAbove = max(cameraPosition.y.sub(u.camGround), 0); // a uniform: per pixel it would cost a whole terrain fbm
  const innerFlat = u.lodR2.mul(u.canopyInner);
  // from above, the plant rings thin to their sparse survivors (rings use 3D distance), so the shell comes in much
  // sooner than the geometry alone says: x2.5 on the height closes the bare disk under a flying camera
  const hk = hAbove.mul(2.5);
  const inner = max(innerFlat.mul(innerFlat).sub(hk.mul(hk)), 0.25).sqrt();
  // the mesh reaches in to 0.3 m: other crops have no plants, so their shell covers the near ground too (at 2 m it
  // would leave a dark disc around the camera in wheat, durum, flax...); canola fields cut it out inside `inner` (opacity
  // below), where the plants stand
  const meshInner = float(0.3);
  const outer = float(6000);
  const rf = positionGeometry.x;
  const af = positionGeometry.z.mul(Math.PI * 2);
  const rad = meshInner.mul(pow(outer.div(meshInner), rf));
  const xz = cameraPosition.xz.add(vec2(cos(af), sin(af)).mul(rad));
  const e = 1.5;
  const H = (p) => groundH(p);
  const fv = fieldAt(u, xz);
  const { cropHE } = shellHeight(u, xz, fv, rad);
  // valley cover (landcover.js): native grass, and woods as a crown layer ~11 m up with a lumpy top
  // (under the far crowns of fartrees.js the woods layer is fill: 75% of its height, the crowns make the skyline)
  const woodsH = gnoiseNode(int(u.seed).add(707), xz.div(22)).mul(0.25).add(gnoiseNode(int(u.seed).add(709), xz.div(7)).mul(0.1)).add(1).mul(11).mul(0.75);
  const vw = valleyWallAt(u, xz);
  // (no woods on a grid road crossing a coulee wall)
  const vc = vec2(valleyWoods(xz, vw).mul(smoothstep(GRID_CROP_EDGE, GRID_WOODS_CLEAR, gridRoad(u, xz))), lakeNative(vw));
  // the wall mask is smooth over hundreds of meters: the fragment interpolates it instead of re-evaluating the valley,
  // and redraws the woods patches from it per pixel (interpolated, they would be sawteeth between the coarse vertices)
  const vVW = varying(vw);
  // the swale (swale.js), signed meters and half-width, per vertex; none past 1.6 km (under a pixel there)
  const vSwale = varying(select(rad.lessThan(1600), swaleSW(u, xz), vec2(1e4, 0)));
  // cropped-through basins (slough.js state 3), signed meters, per vertex: the crop runs across them late and greener
  const vCropSD = varying(sloughCellSD(u, xz, { cropped: true }));
  const vVC = { y: lakeNative(vVW) };
  // the woods are a crown shell with nothing under it (real aspens stand only within treeRange): from above it reads
  // as a forest, but from below (down in a coulee, looking up at its wall) the sky would show between the slope and the
  // crowns, as dark ribbons hanging in the air. So the crowns settle onto the slope where the camera looks up at them
  // more steeply than ~2 deg (the ribbons sit 5-15 deg up); far woods on a rim keep their skyline.
  const h0 = H(xz);
  const upSlope = h0.add(woodsH).sub(cameraPosition.y).div(max(rad, 1));
  // and near the camera, where the woods' crowns stand (real aspens to 140 m, the far crowns past it), the shell is
  // the forest floor under them: lifted, its smooth slope would show as a dark green band under the crowns; the
  // crowns, their trunks and the shade between them read as the forest edge
  // (and as the other floors, never on the ground itself: at 0 the terrain grid comes through in dark blotches)
  const woodsLift = woodsH.mul(float(1).sub(smoothstep(0.02, 0.06, upSlope))).mul(smoothstep(160, 320, rad)).max(rad.mul(0.004).add(0.06));
  const vFloor = varying(float(1).sub(smoothstep(160, 320, rad))); // 1 where the shell is the woods' floor
  // each field's shell slopes down toward its edge over about two vertex spacings (rings ~3.6% of the radius apart):
  // a step in height between two fields, set per vertex on this polar mesh, would rise along the boundary as a row of
  // triangles
  const cropHV = mix(mix(cropHE, float(0.35), vc.y), woodsLift, vc.x);
  const y = h0.add(cropHV);
  mat.positionNode = vec3(xz.x, y, xz.y);
  const dx = H(xz.add(vec2(e, 0))).sub(H(xz.sub(vec2(e, 0))));
  const dz = H(xz.add(vec2(0, e))).sub(H(xz.sub(vec2(0, e))));
  const vN = varying(normalize(vec3(dx.negate(), 2 * e, dz.negate())));
  // knolls and lows at the yield map's scale (landcover lane 3: within-field variation at 30-150 m, tied to the land):
  // meters above the ground 70 m round, per vertex (smooth at that scale; the rings are 36 m apart at 1 km)
  const vKnoll = varying(h0.sub(H(xz.add(vec2(70, 0))).add(H(xz.sub(vec2(70, 0)))).add(H(xz.add(vec2(0, 70)))).add(H(xz.sub(vec2(0, 70)))).mul(0.25)));

  // one field lookup per pixel, shared by the color and the opacity (separate calls are compiled separately)
  const fFrag = fieldAt(u, positionWorld.xz, { cover: false });
  mat.colorNode = canopyColor(u, { vN, vKnoll, vCropSD, vSwale, vVW, vVC, vFloor }, fFrag);
  // no canopy over the road and its ditch
  // canola fields: no shell inside `inner`, where the plants stand (other crops cover the near ground)
  const hDist = length(positionWorld.xz.sub(cameraPosition.xz));
  // (except on grid roads, where no plants stand: the shell draws the gravel there)
  // (the swale's grass keeps its shell near the camera, where the canola plants stand around it)
  const canolaHole = step(fFrag.crop, CROP.CANOLA + 0.5).mul(step(hDist, inner)).mul(float(1).sub(vVC.y))
    .mul(float(1).sub(step(gridRoad(u, positionWorld.xz), GRID_CROP_EDGE)));
  // a mask (0 or 1), so it discards before the color is shaded (as opacity + alphaTest it would run after the whole color:
  // research canola-pixels 01 TL;DR 5)
  mat.maskNode = Fn(() => {
    // (the swale from the per-vertex varying: calling it here again would put its noise in the fragment shader)
    const hole = canolaHole.mul(float(1).sub(step(abs(vSwale.x), vSwale.y.add(0.6)).mul(step(0.5, vSwale.y))));
    return float(1).sub(u.road.mul(float(1).sub(step(u.fieldEdge, roadClear(u, positionWorld.xz)))))
      // and none inside bluffs or sloughs
      .mul(step(0, bluffSD(u, positionWorld.xz)))
      .mul(step(0, sloughSD(u, positionWorld.xz)))
      .mul(float(1).sub(hole)).mul(float(1).sub(yardAt(u, positionWorld.xz)))
      .greaterThan(0.5);
  })();
  const mesh = new THREE.Mesh(annulus(), mat);
  mesh.frustumCulled = false;

  function apply(p) { mesh.visible = p.farCanopy > 0.5 && p.plants > 0.5 && p.plantLayout > 2.5; }
  function dispose() { mesh.geometry.dispose(); mat.dispose(); }
  return { mesh, apply, dispose };
}
