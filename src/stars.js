// Stars and the Milky Way (docs/research/night/SYNTHESIS.md, items 2-4), drawn in the sky dome's fragment shader.
//   frame      world -> celestial (RA/Dec) by three CPU uniforms: the pole stands 50 deg up in the north (+z), east is
//              +x (sunAzimuth 90), and the sky turns at the sidereal rate from a July-evening sidereal time
//              (`siderealHours`): the galactic center transits low in the south (~11 deg), the band arches overhead
//   stars      a cube-face cell grid in celestial coordinates (256 cells a face), one star per cell with a small
//              probability, magnitudes from an inverse CDF with ~3x more stars per magnitude down to 7; each star
//              is a Gaussian ~0.65 px wide in screen terms with its peak set by its flux, so a faint star dims
//              instead of flickering as the view moves; B-V tints; a twinkle near the horizon (pure function of t)
//   Milky Way  a band along the galactic plane, brightest and widest toward the center, star clouds from noise,
//              the Great Rift as a dark lane north of the plane from Cygnus to Sagittarius
// Extinction toward the horizon comes from the atmosphere's own view transmittance; stars fade in as the sky
// darkens (their visibility against the sky radiance) and the clouds cover them (they composite after).
import {
  float, int, vec2, vec3, uint, abs, max, min, exp, sin, cos, sqrt, atan, asin, floor, fract, mix, dot, length,
  normalize, select, step, smoothstep, clamp, hash, cameraProjectionMatrix, screenSize, cross,
} from 'three/tsl';
import { fbmNode } from './noise-gpu.js';

const N = 256; // cells per cube face edge
const PROB = 0.045; // a star in a cell
const MMAX = 7.0;

// equatorial unit vectors for the galactic north pole and the galactic center (J2000)
const eq = (raDeg, decDeg) => {
  const a = (raDeg * Math.PI) / 180, d = (decDeg * Math.PI) / 180;
  return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
};
const NGP = eq(192.859, 27.128), GC = eq(266.405, -28.936);
const GY = [NGP[1] * GC[2] - NGP[2] * GC[1], NGP[2] * GC[0] - NGP[0] * GC[2], NGP[0] * GC[1] - NGP[1] * GC[0]];

// CPU: the world -> celestial rows for sidereal time t (s) and latitude (deg)
export function celestialFrame(p, t, lat = 50) {
  const phi = (lat * Math.PI) / 180;
  const lst = ((p.siderealHours ?? 17.6) * 15 * Math.PI) / 180 + (t * 2 * Math.PI) / 86164.1;
  const P = [0, Math.sin(phi), Math.cos(phi)]; // the pole, north (+z)
  const S = [0, Math.cos(phi), -Math.sin(phi)]; // the celestial equator on the south meridian
  const W = [-1, 0, 0]; // west (east is +x)
  const c = Math.cos(lst), s = Math.sin(lst);
  return {
    x: S.map((v, k) => c * v + s * W[k]),
    y: S.map((v, k) => s * v - c * W[k]),
    z: P,
  };
}

export function starSky(u, dir, skyRad, trans) {
  // celestial direction
  const c = vec3(dot(dir, u.celX), dot(dir, u.celY), dot(dir, u.celZ));
  // cube face: the dominant axis; face coordinates in [-1, 1]
  const a = abs(c);
  const fx = a.x.greaterThanEqual(a.y).and(a.x.greaterThanEqual(a.z));
  const fy = fx.not().and(a.y.greaterThanEqual(a.z));
  const face = select(fx, select(c.x.greaterThan(0), float(0), float(1)), select(fy, select(c.y.greaterThan(0), float(2), float(3)), select(c.z.greaterThan(0), float(4), float(5))));
  const m = select(fx, a.x, select(fy, a.y, a.z));
  const uvf = select(fx, vec2(c.y, c.z), select(fy, vec2(c.z, c.x), vec2(c.x, c.y))).div(m);
  const g = uvf.mul(0.5).add(0.5).mul(N);
  const cell = floor(g);
  const id = uint(face).mul(uint(N * N)).add(uint(cell.y).mul(uint(N))).add(uint(cell.x));
  const h1 = hash(id.mul(uint(3)).add(uint(11))), h2 = hash(id.mul(uint(7)).add(uint(5)));
  const h3 = hash(id.mul(uint(13)).add(uint(17))), h4 = hash(id.mul(uint(29)).add(uint(23)));
  const has = step(h1, float(PROB));
  // the star inside its cell (kept off the edges, so no neighbor cells are needed), back to a direction
  const sp = cell.add(vec2(h2, h3).mul(0.6).add(0.2)).div(N).mul(2).sub(1);
  const sgn = (v) => select(v.greaterThan(0), float(1), float(-1));
  const sdir = normalize(select(fx, vec3(sgn(c.x), sp.x, sp.y), select(fy, vec3(sp.y, sgn(c.y), sp.x), vec3(sp.x, sp.y, sgn(c.z)))));
  // magnitude: N(<m) ~ 10^(0.48 m) up to MMAX (h1 / PROB is uniform in 0..1 for the cells that hold a star)
  const uu = max(h1.div(PROB), 1e-6);
  const mag = float(MMAX).add(uu.log().div(Math.log(10) * 0.48));
  const flux = exp(mag.mul(-0.4 * Math.log(10))); // 10^(-0.4 m)
  // the pixel's angular size, and a Gaussian ~0.65 px wide (peak fixed in pixels: flux conserved per pixel)
  const pix = float(2).div(cameraProjectionMatrix.element(1).y.mul(screenSize.y));
  const sig = pix.mul(0.65);
  const d = length(c.sub(sdir));
  const g2 = exp(d.mul(d).div(sig.mul(sig).mul(-2)));
  // color from B-V: most stars near the sun's, a few hot blue and cool orange ones (desaturated)
  const bv = h4.mul(h4).mul(1.7).sub(0.25);
  const tint = mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.8, 0.58), clamp(bv.div(1.4), 0, 1));
  // twinkle: stronger low in the sky (more air), a pure function of the clock
  const low = smoothstep(0.5, 0.03, dir.y);
  const tw = float(1).add(low.mul(0.35).mul(sin(u.time.mul(h2.mul(9).add(6))).mul(0.6).add(sin(u.time.mul(h3.mul(13).add(4)).add(h4.mul(6.28))).mul(0.4))));
  let stars = tint.mul(flux.mul(has).mul(g2).mul(tw).mul(u.starGain));

  // ---------- the Milky Way ----------
  const ngp = vec3(...NGP), gcd = vec3(...GC), gyd = vec3(...GY);
  const b = asin(clamp(dot(c, ngp), -1, 1));
  const l = atan(dot(c, gyd), dot(c, gcd)); // 0 at the center, + toward Cygnus
  const bulge = exp(l.mul(l).div(-0.18));
  const width = float(0.11).mul(float(1).add(bulge.mul(0.9)));
  const along = float(0.35).add(cos(l).mul(0.5).add(0.5).pow(2).mul(0.65));
  const band = exp(b.mul(b).div(width.mul(width)).negate()).mul(along).mul(float(1).add(bulge.mul(1.6)));
  const q = vec2(l.mul(9), b.mul(14));
  const clouds = fbmNode(int(7301), q, 4).mul(0.5).add(0.5);
  // the Great Rift: a dark lane just north of the plane from about l = -10 to +60 deg
  const rift = smoothstep(-0.25, 0.0, l).mul(smoothstep(1.15, 0.85, l))
    .mul(exp(b.sub(0.035).sub(fbmNode(int(7313), q.mul(0.7), 2).mul(0.02)).pow(2).div(-0.0012)));
  const lanes = smoothstep(0.35, 0.65, fbmNode(int(7321), q.mul(1.8), 3).mul(0.5).add(0.5));
  const mw = band.mul(mix(0.45, 1.25, clouds)).mul(float(1).sub(rift.mul(0.75))).mul(mix(1, 0.7, lanes.mul(band.min(1))));
  const mwc = vec3(0.92, 0.9, 0.84).mul(mw.mul(u.milkyWayGain));
  // the night-sky floor (airglow and unresolved starlight), a little brighter toward the horizon
  const floorC = vec3(0.55, 0.65, 0.6).mul(float(1).add(exp(dir.y.max(0).div(-0.12)).mul(1.5))).mul(u.milkyWayGain.mul(0.18));

  // seen through the air (extinction) and against the sky (a star shows once the sky is darker than it)
  const lum = dot(skyRad, vec3(0.2126, 0.7152, 0.0722));
  const vis = clamp(float(1).sub(lum.mul(u.starFade)), 0, 1).pow(2).mul(u.stars);
  // and by the sun's depression: stars come out through nautical twilight, the Milky Way only once it is dark
  return stars.mul(u.starsOut).add(mwc.add(floorC).mul(u.milkyWayOut)).mul(trans).mul(vis);
}

// ---------- the moon (docs/research/night: lanes 1-2) ----------
// a sphere ~0.52 deg across shaded per pixel: Lommel-Seeliger (a flat full moon), maria from noise, earthshine on the
// dark side; its lit limb faces the sun; a halo in the haze. u.moonDir, u.moonSun (the sun's direction in the moon's
// view frame: x toward the sun's side, z toward us), u.moonIllum (0 new .. 1 full) come from the CPU (world.js).
export function moonSky(u, dir, trans) {
  const m = u.moonDir;
  const cosA = dot(dir, m);
  const R = float(0.00454); // radius, rad (0.26 deg)
  // the moon's frame: z toward the viewer (-m), x toward the sun's side, y the rest
  const ex = u.moonX, ey = normalize(cross(m, ex));
  const off = dir.sub(m.mul(cosA));
  const px = dot(off, ex).div(R), py = dot(off, ey).div(R);
  const r2 = px.mul(px).add(py.mul(py));
  const inside = clamp(float(1).sub(r2).mul(40), 0, 1).mul(step(0, cosA));
  const nz = sqrt(max(float(1).sub(r2), 0));
  const n = vec3(px, py, nz);
  const mu0 = max(dot(n, u.moonSun), 0), mu = max(nz, 0.05);
  const ls = mu0.div(mu0.add(mu)).mul(2);
  const maria = fbmNode(int(9101), vec2(px, py).mul(1.6).add(vec2(0.3, -0.2)), 3).mul(0.5).add(0.5);
  const alb = mix(0.62, 1.0, smoothstep(0.38, 0.62, maria));
  const earthshine = float(0.012).mul(float(1).sub(u.moonIllum));
  const disc = vec3(1.0, 0.97, 0.92).mul(ls.mul(alb).mul(1.6).add(earthshine)).mul(inside);
  // the halo: a soft glow a few degrees around it, as bright as the lit fraction
  const th = sqrt(max(float(2).mul(float(1).sub(cosA)), 0)).div(0.0175); // degrees from the moon
  const halo = vec3(0.75, 0.8, 0.9).mul(float(0.06).div(float(1).add(th.mul(th)).pow(1.2))).mul(u.moonIllum);
  return disc.add(halo).mul(trans).mul(u.moonOn);
}
