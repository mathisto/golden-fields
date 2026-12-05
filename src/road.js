// The road, as a field (README decision 2: fields, not agents). Nothing knows about the road; the ground height,
// the plants and the far canopy all sample the same functions here and react:
//   roadCenterX(z)  centerline, straight with an optional gentle curve (prairie roads run on the survey grid;
//                   they curve where they drop into valleys)
//   roadD(x, z)     signed distance from the centerline (m)
//   divided         Highway 1 is four-lane divided (cars research lane 1): two carriageways, each exactly the
//                   two-lane cross-section below, centered at +-off from the centerline across a depressed median.
//                   roadClear = distance beyond the road zone, 0 inside the median (what plants keep out of)
//   groundY(x, z)   terrain with the road prism cut in: embankment, foreslope, ditch, backslope
// Cross-section (06-real-prairie.md 5.2, 7): 3.7 m lanes, paved shoulder, gravel shoulder 0.8-1.0 m above the
// field, then the ditch; canola starts at fieldEdge. Ditch slopes and marking colors are UNVERIFIED (5.2, 5.3).
// CPU and GPU twins: change both together.
import { Fn, If, float, int, vec2, vec4, abs, sin, cos, atan, mix, smoothstep, select } from 'three/tsl';
import { unitHeightNode, plainMaskNode } from './noise-gpu.js';
import { unitHeight, sstep } from './noise.js';
import { valleyCpu, valleyAt } from './valley.js';

// distances from the centerline (m)
export const XS = {
  laneEdge: 3.7, edgeLine: 0.15, pavedEnd: 4.7, gravelEnd: 6.5,
  ditchStart: 10.5, ditchEnd: 12.5, backTop: 17, blendEnd: 24,
};

// ---------- CPU twin ----------
// Every param the CPU ground, field, valley, rail, grid-road and swale functions read (groundYcpu, valleyCpu,
// fieldAtCpu, valleyCoverSmoothCpu, gridRoadCpu, swaleCpu, railDeckCpu). A CPU placement cache keys on
// terrainKey(p) + its own params + its cell, so a slider change to any of them rebuilds it.
export const TERRAIN_KEYS = ['seed', 'hillAmp', 'hillWavelength', 'hillPlain', 'valley', 'valleyZ', 'valleyDepth', 'valleyWidth',
  'valleyFloor', 'road', 'roadX', 'roadCurve', 'roadCurveLen', 'ditchDepth', 'roadEmbank', 'roadDivided', 'roadMedian',
  'rail', 'railX', 'gridRoads', 'cropMix', 'swaleShare', 'swaleWidth'];
export const terrainKey = (p) => TERRAIN_KEYS.map((n) => p[n]).join('|');
// carriageway offset from the centerline: half the median (between inner pavement edges) plus the paved half-width
export function roadOffCpu(p) { return p.roadDivided > 0.5 ? p.roadMedian / 2 + XS.pavedEnd : 0; }
export function roadClearCpu(p, x, z) { return Math.max(Math.abs(roadDcpu(p, x, z)) - roadOffCpu(p), 0); }
export function roadCenterXcpu(p, z) {
  return p.roadX + p.roadCurve * Math.sin((2 * Math.PI * z) / p.roadCurveLen);
}
// dx/dz of the centerline at z: the road's heading
export function roadSlopeCpu(p, z) {
  return p.roadCurve * ((2 * Math.PI) / p.roadCurveLen) * Math.cos((2 * Math.PI * z) / p.roadCurveLen);
}
export function roadDcpu(p, x, z) {
  return (x - roadCenterXcpu(p, z)) * Math.cos(Math.atan(roadSlopeCpu(p, z)));
}
function profileCpu(p, ad) {
  // relative to the terrain at the centerline
  const fore = p.roadEmbank + (-p.ditchDepth - p.roadEmbank) * sstep(XS.gravelEnd, XS.ditchStart, ad);
  const back = -p.ditchDepth * (1 - sstep(XS.ditchEnd, XS.backTop, ad));
  return ad < XS.ditchStart ? fore : back;
}
// inside a median the two carriageways' foreslopes meet in one swale: beyond the gravel, the distance is stretched
// so the ditch bottom (11.5 m) lands on the median's center
function medianRemapCpu(ad, inner, off) {
  if (!inner || ad <= XS.gravelEnd) return ad;
  return XS.gravelEnd + ((ad - XS.gravelEnd) * (11.5 - XS.gravelEnd)) / Math.max(off - XS.gravelEnd, 1);
}
// the prairie with the valley cut in (valley.js): what the road prism sits on
export function terrainCpu(p, x, z) {
  const t = unitHeight(p.seed, p.hillWavelength, x, z, p.hillPlain) * p.hillAmp;
  const v = valleyCpu(p, x, z, roadCenterXcpu(p, z));
  return v.floorY + (t - v.floorY) * v.P;
}
export function groundYcpu(p, x, z) {
  const terr = terrainCpu(p, x, z);
  if (p.road < 0.5) return terr;
  const off = roadOffCpu(p), ra = Math.abs(roadDcpu(p, x, z));
  const ad = medianRemapCpu(Math.abs(ra - off), ra < off, off);
  if (ad >= XS.blendEnd) return terr;
  const cx = roadCenterXcpu(p, z);
  const base = terrainCpu(p, cx, z);
  const t = Math.min(Math.max((ad - XS.backTop) / (XS.blendEnd - XS.backTop), 0), 1);
  const w = t * t * (3 - 2 * t);
  return (base + profileCpu(p, ad)) * (1 - w) + terr * w;
}

// ---------- GPU twin ----------
// As WGSL functions (Fn with layouts), so every material calls them instead of inlining them (see noise-gpu.js).
const centerX = Fn(({ z, roadX, curve, curveLen }) => roadX.add(curve.mul(sin(z.mul(2 * Math.PI).div(curveLen)))),
  { z: 'float', roadX: 'float', curve: 'float', curveLen: 'float', return: 'float' });

const signedD = Fn(({ xz, roadX, curve, curveLen }) => {
  const k = float(2 * Math.PI).div(curveLen);
  const slope = curve.mul(k).mul(cos(xz.y.mul(k)));
  return xz.x.sub(centerX({ z: xz.y, roadX, curve, curveLen })).mul(cos(atan(slope)));
}, { xz: 'vec2', roadX: 'float', curve: 'float', curveLen: 'float', return: 'float' });

// inside a median: one swale (see medianRemapCpu)
function medianRemap(ad, ra, off) {
  const st = float(XS.gravelEnd).add(ad.sub(XS.gravelEnd).mul(11.5 - XS.gravelEnd).div(off.sub(XS.gravelEnd).max(1)));
  return select(ra.lessThan(off).and(ad.greaterThan(XS.gravelEnd)), st, ad);
}
const ground = Fn(({ xz, seed, wavelength, amp, plain, masks, road, roadX, curve, curveLen, embank, ditch, off, vp, vOn }) => {
  const cx = centerX({ z: xz.y, roadX, curve, curveLen });
  // the prairie with the valley cut in (valley.js), here and at the road's centerline
  const vt = valleyAt({ seed, valleyZ: vp.x, valleyDepth: vp.y, valleyWidth: vp.z, valleyFloor: vp.w, valley: vOn, road }, xz, cx);
  const terr = mix(vt.floorY, unitHeightNode(seed, wavelength, xz, plain, masks.x).mul(amp), vt.P);
  const ra = abs(signedD({ xz, roadX, curve, curveLen }));
  const ad = medianRemap(abs(ra.sub(off)), ra, off);
  const out = terr.toVar();
  // the road prism only within its blend distance: a real branch, so the terrain at the centerline (and its valley)
  // is evaluated only near the road
  If(road.greaterThan(0.5).and(ad.lessThan(XS.blendEnd)), () => {
    const vb = valleyAt({ seed, valleyZ: vp.x, valleyDepth: vp.y, valleyWidth: vp.z, valleyFloor: vp.w, valley: vOn, road }, vec2(cx, xz.y), cx);
    const base = mix(vb.floorY, unitHeightNode(seed, wavelength, vec2(cx, xz.y), plain, masks.y).mul(amp), vb.P);
    const fore = mix(embank, ditch.negate(), smoothstep(XS.gravelEnd, XS.ditchStart, ad));
    const back = ditch.negate().mul(float(1).sub(smoothstep(XS.ditchEnd, XS.backTop, ad)));
    const prof = select(ad.lessThan(XS.ditchStart), fore, back);
    const w = smoothstep(XS.backTop, XS.blendEnd, ad);
    out.assign(mix(base.add(prof), terr, w));
  });
  return out;
}, {
  xz: 'vec2', seed: 'int', wavelength: 'float', amp: 'float', plain: 'float', masks: 'vec2', road: 'float', roadX: 'float', curve: 'float',
  curveLen: 'float', embank: 'float', ditch: 'float', off: 'float', vp: 'vec4', vOn: 'float', return: 'float',
});

export function roadCenterX(u, z) {
  return centerX({ z: float(z), roadX: u.roadX, curve: u.roadCurve, curveLen: u.roadCurveLen });
}
export function roadD(u, xz) {
  return signedD({ xz: vec2(xz), roadX: u.roadX, curve: u.roadCurve, curveLen: u.roadCurveLen });
}
// the distance the cross-section profile uses (the median remapped to one swale)
export function roadProfileDist(u, xz) {
  const ra = abs(roadD(u, xz));
  return medianRemap(abs(ra.sub(u.roadOff)), ra, u.roadOff);
}
// distance beyond the road zone; 0 inside the median, so nothing grows there
export function roadClear(u, xz) { return abs(roadD(u, xz)).sub(u.roadOff).max(0); }
// the composite ground: terrain with the road prism cut in
export function makeGround(u) {
  return (xz) => ground({
    xz: vec2(xz), seed: int(u.seed), wavelength: u.hillWavelength, amp: u.hillAmp, plain: u.hillPlain, road: u.road, roadX: u.roadX,
    // the plain/moraine mask here and at the road's centerline (sampled out here: see noise-gpu.js plainMaskNode)
    masks: vec2(plainMaskNode(xz), plainMaskNode(vec2(roadCenterX(u, vec2(xz).y), vec2(xz).y))),
    curve: u.roadCurve, curveLen: u.roadCurveLen, embank: u.roadEmbank, ditch: u.ditchDepth, off: u.roadOff,
    vp: vec4(u.valleyZ, u.valleyDepth, u.valleyWidth, u.valleyFloor), vOn: u.valley,
  });
}
