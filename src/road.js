// The road, as a field (README decision 2: fields, not agents). Nothing knows about the road; the ground height,
// the plants and the far canopy all sample the same functions here and react:
//   roadCenterX(z)  centerline, straight with an optional gentle curve (prairie roads run on the survey grid;
//                   they curve where they drop into valleys)
//   roadD(x, z)     signed distance from the centerline (m)
//   groundY(x, z)   terrain with the road prism cut in: embankment, foreslope, ditch, backslope
// Cross-section (06-real-prairie.md 5.2, 7): 3.7 m lanes, paved shoulder, gravel shoulder 0.8-1.0 m above the
// field, then the ditch; canola starts at fieldEdge. Ditch slopes and marking colors are UNVERIFIED (5.2, 5.3).
// CPU and GPU twins: change both together.
import { Fn, float, int, vec2, abs, sin, cos, atan, clamp, mix, smoothstep, select } from 'three/tsl';
import { unitHeightNode } from './noise-gpu.js';
import { unitHeight } from './noise.js';

// distances from the centerline (m)
export const XS = {
  laneEdge: 3.7, edgeLine: 0.15, pavedEnd: 4.7, gravelEnd: 6.5,
  ditchStart: 10.5, ditchEnd: 12.5, backTop: 17, blendEnd: 24,
};

// ---------- CPU twin ----------
export function roadCenterXcpu(p, z) {
  return p.roadX + p.roadCurve * Math.sin((2 * Math.PI * z) / p.roadCurveLen);
}
export function roadDcpu(p, x, z) {
  const slope = p.roadCurve * ((2 * Math.PI) / p.roadCurveLen) * Math.cos((2 * Math.PI * z) / p.roadCurveLen);
  return (x - roadCenterXcpu(p, z)) * Math.cos(Math.atan(slope));
}
function profileCpu(p, ad) {
  const s = (a, b, t) => { const x = Math.min(Math.max((t - a) / (b - a), 0), 1); return x * x * (3 - 2 * x); };
  // relative to the terrain at the centerline
  const fore = p.roadEmbank + (-p.ditchDepth - p.roadEmbank) * s(XS.gravelEnd, XS.ditchStart, ad);
  const back = -p.ditchDepth * (1 - s(XS.ditchEnd, XS.backTop, ad));
  return ad < XS.ditchStart ? fore : back;
}
export function groundYcpu(p, x, z) {
  const terr = unitHeight(p.seed, p.hillWavelength, x, z) * p.hillAmp;
  if (p.road < 0.5) return terr;
  const ad = Math.abs(roadDcpu(p, x, z));
  if (ad >= XS.blendEnd) return terr;
  const cx = roadCenterXcpu(p, z);
  const base = unitHeight(p.seed, p.hillWavelength, cx, z) * p.hillAmp;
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

const ground = Fn(({ xz, seed, wavelength, amp, road, roadX, curve, curveLen, embank, ditch }) => {
  const terr = unitHeightNode(seed, wavelength, xz).mul(amp);
  const ad = abs(signedD({ xz, roadX, curve, curveLen }));
  const cx = centerX({ z: xz.y, roadX, curve, curveLen });
  const base = unitHeightNode(seed, wavelength, vec2(cx, xz.y)).mul(amp);
  const fore = mix(embank, ditch.negate(), smoothstep(XS.gravelEnd, XS.ditchStart, ad));
  const back = ditch.negate().mul(float(1).sub(smoothstep(XS.ditchEnd, XS.backTop, ad)));
  const prof = select(ad.lessThan(XS.ditchStart), fore, back);
  const w = smoothstep(XS.backTop, XS.blendEnd, ad);
  const roadY = mix(base.add(prof), terr, w);
  return select(road.greaterThan(0.5), roadY, terr);
}, {
  xz: 'vec2', seed: 'int', wavelength: 'float', amp: 'float', road: 'float', roadX: 'float', curve: 'float',
  curveLen: 'float', embank: 'float', ditch: 'float', return: 'float',
});

export function roadCenterX(u, z) {
  return centerX({ z: float(z), roadX: u.roadX, curve: u.roadCurve, curveLen: u.roadCurveLen });
}
export function roadD(u, xz) {
  return signedD({ xz: vec2(xz), roadX: u.roadX, curve: u.roadCurve, curveLen: u.roadCurveLen });
}
// the composite ground: terrain with the road prism cut in (terrainH is kept for the signature; the function
// evaluates the terrain itself)
export function makeGround(u) {
  return (xz) => ground({
    xz: vec2(xz), seed: int(u.seed), wavelength: u.hillWavelength, amp: u.hillAmp, road: u.road, roadX: u.roadX,
    curve: u.roadCurve, curveLen: u.roadCurveLen, embank: u.roadEmbank, ditch: u.ditchDepth,
  });
}
