// Wind turbines (docs/BACKLOG.md, requested 2026-12-02). Shape from code, placement from a field, motion from
// the shared wind:
//   shape     tapered tubular tower, nacelle and cooler, spinner, three airfoil blades; built once as geometry
//   placement wind farms are a field: a grid aligned with the prevailing wind (spacing in rotor diameters), kept
//             where a low-frequency farm mask is high, never near the road; positions are a pure function of seed
//   motion    each rotor faces into the current wind and turns at rpm = TSR * U_hub / (pi D), capped, stopped below
//             cut-in; angle = rate * t + per-turbine phase, so it is deterministic
// Sizes (2026-12-02): Golden South, Assiniboia SK (2022): Goldwind GW4S, 100 m hub, 155 m rotor (some 136 m);
// US 2023 average 103 m hub, 134 m rotor (US DOE). Large rotors turn ~6-11 rpm. TSR 7.5 and the farm spacing
// (7 D downwind, 3.5 D across) are common practice from memory: UNVERIFIED. Look (blade, tilt, cone, nacelle, paint):
// docs/research/turbines/01-look.md.
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, vec4, cos, sin, normalize, varying, positionLocal, normalLocal, instanceIndex, attributeArray, color,
  Fn, positionWorld, positionGeometry, attribute, abs, fract, floor, mix, max, step, smoothstep, fwidth, atan, cameraPosition, length,
} from 'three/tsl';
import { shade } from './light.js';
import { palette } from './palette.js';
import { unitHeight } from './noise.js';
import { groundYcpu, roadDcpu, roadClearCpu } from './road.js';
import { windClock, windProfileCpu } from './wind.js';
import { valleyClearCpu } from './valley.js';

export const MAX_TURBINES = 256;

// ---------- geometry (local turbine frame: y up, rotor facing +z, hub at the origin for the rotor) ----------
function push(arr, ...v) { for (const x of v) arr.push(x); }

function bodyGeometry(hub) {
  const pos = [], nor = [], idx = [];
  // tower: tapered tube from below ground to under the nacelle
  const segs = 20, rBase = 2.15, rTop = 1.35, y0 = -3, y1 = hub - 2.0;
  for (let j = 0; j <= 1; j++) for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2, r = j ? rTop : rBase, y = j ? y1 : y0;
    push(pos, Math.cos(a) * r, y, Math.sin(a) * r);
    push(nor, Math.cos(a), 0.02, Math.sin(a));
  }
  for (let i = 0; i < segs; i++) { const a = i, b = i + 1, c = i + segs + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  // nacelle: a box, 11 m long, mostly behind the rotor
  const box = (cx, cy, cz, sx, sy, sz) => {
    const faces = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const n of faces) {
      const base = pos.length / 3;
      const u = n[0] ? [0, 1, 0] : [1, 0, 0];
      const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
      for (const [s, t] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        push(pos, cx + (n[0] + u[0] * s + v[0] * t) * sx / 2, cy + (n[1] + u[1] * s + v[1] * t) * sy / 2,
          cz + (n[2] + u[2] * s + v[2] * t) * sz / 2);
        push(nor, ...n);
      }
      idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  };
  // nacelle (Vestas V136, turbines research 1): 12.8 m long, 4.2 m wide, the cooler box on its rear roof to 6.9 m
  // installed; tilted 5 deg nose-up with the shaft, about the hub
  const n0 = pos.length / 3;
  box(0, hub, -4, 4.2, 4.0, 12.8);
  box(0, hub + 2.75, -8.2, 3.6, 1.5, 3.6);
  const tc = Math.cos(TILT), ts = Math.sin(TILT);
  for (let i = n0; i < pos.length / 3; i++) {
    const y = pos[i * 3 + 1] - hub, z = pos[i * 3 + 2], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2];
    pos[i * 3 + 1] = hub + y * tc + z * ts; pos[i * 3 + 2] = z * tc - y * ts;
    nor[i * 3 + 1] = ny * tc + nz * ts; nor[i * 3 + 2] = nz * tc - ny * ts;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

// the IEA Wind Task 37 land-based 3.4 MW reference blade (NREL/TP-73492; turbines research 1), by station eta along
// the blade: chord m, twist deg, relative thickness, prebend m (for its 63.7 m blade; scaled to ours)
const BLADE = [[0, 2.6, 20, 1, 0], [0.02, 2.6, 20, 1, 0], [0.1, 3.4, 17.9, 0.65, 0], [0.2, 4.18, 11.8, 0.41, 0.03],
  [0.26, 4.3, 8.7, 0.37, 0.06], [0.4, 3.8, 3.2, 0.33, 0.18], [0.6, 2.51, 0.6, 0.27, 0.53], [0.8, 1.9, -0.75, 0.22, 1.2],
  [0.9, 1.65, -1.7, 0.21, 1.73], [0.96, 1.01, -3.1, 0.21, 2.15], [1, 0.2, -4.6, 0.21, 2.5]];
const TILT = (5 * Math.PI) / 180, CONE = (3 * Math.PI) / 180; // shaft tilt and rotor cone (same reference)
function bladeAt(s) {
  let i = 0;
  while (i < BLADE.length - 2 && BLADE[i + 1][0] < s) i++;
  const a = BLADE[i], b = BLADE[i + 1], f = (s - a[0]) / (b[0] - a[0]);
  return a.map((v, k) => v + (b[k] - v) * f);
}

function rotorGeometry(D) {
  const pos = [], idx = [];
  const ring = (z, r, segs) => { const base = pos.length / 3; for (let i = 0; i < segs; i++) { const a = (i / segs) * Math.PI * 2; push(pos, Math.cos(a) * r, Math.sin(a) * r, z); } return base; };
  const band = (a, b, segs) => { for (let i = 0; i < segs; i++) { const j = (i + 1) % segs; idx.push(a + i, b + i, a + j, a + j, b + i, b + j); } };
  // spinner: a blunt ogive ~4 m across, ~4 m long
  const sg = 16, rings = [[1.8, 2.0], [3.4, 1.85], [4.6, 1.3], [5.3, 0.6]].map(([z, r]) => ring(z, r, sg));
  for (let k = 0; k < rings.length - 1; k++) band(rings[k], rings[k + 1], sg);
  const tip = pos.length / 3; push(pos, 0, 0, 5.6);
  for (let i = 0; i < sg; i++) idx.push(rings[3] + i, tip, rings[3] + (i + 1) % sg);
  // blades: an airfoil tube per station (round at the root, thin with a sharp trailing edge outboard), twisted,
  // coned forward and prebent upwind (+z), so from the side the rotor is a shallow bowl clear of the tower
  const R = D / 2, r0 = 1.9, span = R - r0, k = span / 63.7, n = 28, m = 10;
  const le = new Array((pos.length / 3) * 2).fill(0); // per vertex: (leading-edge weight, span 0..1); 0 on the hub
  for (let b = 0; b < 3; b++) {
    const ba = (b / 3) * Math.PI * 2, rad = [Math.cos(ba), Math.sin(ba)], tan = [-Math.sin(ba), Math.cos(ba)];
    const base = pos.length / 3;
    for (let q = 0; q <= n; q++) {
      const s = Math.pow(q / n, 1.15); // stations a little denser at the root, where the shape changes
      const [, ch, tw, th, pb] = bladeAt(s), chord = ch * k, r = r0 + s * span, t = (tw * Math.PI) / 180;
      const airfoil = Math.min(Math.max((1 - th) / 0.4, 0), 1); // 0: the round root, 1: a full airfoil
      const cd = [tan[0] * Math.cos(t), tan[1] * Math.cos(t), -Math.sin(t)], nd = [tan[0] * Math.sin(t), tan[1] * Math.sin(t), Math.cos(t)];
      const z0 = 3.2 + r * Math.sin(CONE) + pb * k;
      for (let j = 0; j < m; j++) {
        const a = (j / m) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        // leading edge at -0.3 chord (ca = -1), trailing edge at +0.7 (ca = 1), thinning toward it
        const xc = chord * (0.2 * airfoil + 0.5 * ca), yc = 0.5 * th * chord * sa * (1 - 0.8 * airfoil * Math.max(ca, 0));
        push(pos, rad[0] * r + cd[0] * xc + nd[0] * yc, rad[1] * r + cd[1] * xc + nd[1] * yc, z0 + cd[2] * xc + nd[2] * yc);
        le.push(Math.max(-ca, 0) ** 3, s);
      }
      if (q > 0) band(base + (q - 1) * m, base + q * m, m);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.setAttribute('le', new THREE.Float32BufferAttribute(le, 2));
  return g;
}

// ---------- placement (CPU, pure function of seed + params + area) ----------
function hash01(seed, i, j, k) {
  let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul((seed + k * 7919) | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// lit (optional): per placed turbine, 1 if it is on the farm's edge (a grid neighbor is not a turbine): the turbines
// Transport Canada Standard 621 lights (perimeter and corners, night research lane 3, OPENED)
export function placeTurbines(p, cx, cz, out, lit = null) {
  let n = 0;
  if (p.turbines < 0.5) return 0;
  const D = p.rotorDiameter;
  const sAlong = 7 * D, sAcross = 3.5 * D;
  const a = (p.farmDir * Math.PI) / 180; // prevailing wind, toward
  const ax = Math.sin(a), az = Math.cos(a); // along
  const bx = -az, bz = ax; // across
  const R = p.turbineRange;
  // cell range covering the disc of radius R around the camera, in the rotated grid
  const ca = cx * ax + cz * az, cb = cx * bx + cz * bz;
  const i0 = Math.floor((ca - R) / sAlong), i1 = Math.ceil((ca + R) / sAlong);
  const j0 = Math.floor((cb - R) / sAcross), j1 = Math.ceil((cb + R) / sAcross);
  // whether grid cell (i, j) holds a turbine (the farm mask, clear of the road and the valley)
  function keep(i, j, x, z) {
    if (x === undefined) {
      const al = i * sAlong + (hash01(p.seed, i, j, 1) - 0.5) * 0.35 * sAlong, ac = j * sAcross + (hash01(p.seed, i, j, 2) - 0.5) * 0.25 * sAcross;
      x = al * ax + ac * bx; z = al * az + ac * bz;
    }
    const m = unitHeight(p.seed + 4040, p.farmScale, x, z) * 0.5 + 0.5;
    if (m < 1 - p.farmCover) return false;
    if (p.road > 0.5 && roadClearCpu(p, x, z) < Math.max(80, D)) return false;
    return valleyClearCpu(p, x, z, D); // turbines stand on the prairie, not in the valley
  }
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const ja = (hash01(p.seed, i, j, 1) - 0.5) * 0.35 * sAlong;
    const jb = (hash01(p.seed, i, j, 2) - 0.5) * 0.25 * sAcross;
    const al = i * sAlong + ja, ac = j * sAcross + jb;
    const x = al * ax + ac * bx, z = al * az + ac * bz;
    if (Math.hypot(x - cx, z - cz) > R) continue;
    // farm mask: big patches of turbines, open prairie between
    if (!keep(i, j, x, z)) continue;
    if (n >= MAX_TURBINES) break;
    if (lit) lit[n] = keep(i + 1, j) && keep(i - 1, j) && keep(i, j + 1) && keep(i, j - 1) ? 0 : 1;
    const o = n * 4;
    out[o] = x; out[o + 1] = groundYcpu(p, x, z); out[o + 2] = z;
    out[o + 3] = hash01(p.seed, i, j, 3); // phase + yaw jitter source
    n++;
  }
  return n;
}

// rotor speed from the wind at hub height (shared profile), low-passed by rotor inertia (tau 15 s): the slow pulses
// of the wind clock pass through scaled down, gusts do not. The angle is integrated in closed form, so it is
// continuous and stateless (docs/research/wind/SYNTHESIS.md, R1). Turbine i's angle is angle + 2 pi phase_i (out[o + 3]);
// sound (scene.js) locks the blade-pass swish to it.
export function rotorCpu(p, t) {
  const uHub = p.windSpeed * windProfileCpu(p, p.hubHeight);
  const rpmOf = (U) => {
    if (U < 3 || U > 25) return 0;
    const lin = (p.tsr * U * 60) / (Math.PI * p.rotorDiameter);
    return lin / Math.pow(1 + Math.pow(lin / p.maxRpm, 6), 1 / 6); // smooth knee into the rated cap
  };
  const rpm0 = rpmOf(uHub);
  const slope = (rpmOf(uHub * 1.01) - rpmOf(uHub * 0.99)) / (uHub * 0.02); // rpm per m/s
  const clk = windClock(p, t, 15);
  return { rpm: rpm0 + slope * uHub * clk.mod, hubWind: uHub * (1 + clk.mod),
    angle: ((Math.PI * 2) / 60 * (rpm0 * t + slope * uHub * clk.dmod)) % (Math.PI * 2) };
}

// ---------- rendering ----------
export function createTurbines(u) {
  const group = new THREE.Group();
  const data = attributeArray(MAX_TURBINES, 'vec4').toReadOnly();
  const white = color(palette.turbine);

  // yaw: rotor faces into the wind (local +z -> upwind), with a little per-turbine jitter
  const t = data.element(instanceIndex);
  // rotY(a) * (0,0,1) = (sin a, 0, cos a) must point upwind, so sin a0 = -wind.x, cos a0 = -wind.z
  const jitter = t.w.sub(0.5).mul(0.12);
  const upw = u.hubVec.negate(); // the wind at hub height, veered from the surface wind
  const cy = upw.y, sy = upw.x; // cos(a) = -wz, sin(a) = -wx for the unjittered yaw
  const rotY = (v) => {
    const c = cos(jitter), s = sin(jitter);
    const c2 = cy.mul(c).sub(sy.mul(s)), s2 = sy.mul(c).add(cy.mul(s));
    return vec3(v.x.mul(c2).add(v.z.mul(s2)), v.y, v.z.mul(c2).sub(v.x.mul(s2)));
  };

  const makeMat = (local, nLocal, albedo = () => white) => {
    const mat = new THREE.MeshBasicNodeMaterial();
    const wp = rotY(local).add(t.xyz);
    mat.positionNode = wp;
    const vN = varying(normalize(rotY(nLocal)));
    // shade at positionWorld: a varying of a positionLocal-based expression is evaluated after positionNode replaces
    // positionLocal, which transformed the point twice (haze and cloud shadow at the wrong place)
    mat.colorNode = Fn(() => shade(u, albedo(), normalize(vN), positionWorld))();
    return mat;
  };
  // the tower's wear (research turbines/01, look items 7 and the oil note): faint flange seams between four sections
  // (coverage-faded once under a pixel), road and field dust on the lowest 15 m, and on ~1 machine in 10 an oil streak
  // running 35 m down the lee side from the nacelle's rear
  const vG = varying(positionGeometry), vSeed = varying(t.w);
  const towerAlbedo = () => {
    const g = vG, top = u.hubHeight.sub(2.05);
    const tower = step(g.y, top);
    const L = top.add(3).div(4), yy = g.y.add(3).div(L);
    const dseam = abs(fract(yy.add(0.5)).sub(0.5)).mul(L), fw = max(fwidth(g.y), 1e-3);
    const seam = smoothstep(max(fw, 0.04), 0, dseam).mul(fw.max(0.08).reciprocal().mul(0.08).min(1)).mul(0.25)
      .mul(step(0.5, yy)).mul(step(yy, 3.5));
    const dust = smoothstep(15, 0, g.y).mul(0.5);
    const ang = atan(g.z, g.x).add(Math.PI / 2); // 0 under the nacelle's rear (-z)
    const arc = abs(ang.sub(floor(ang.div(Math.PI * 2).add(0.5)).mul(Math.PI * 2))).mul(1.75);
    const wob = sin(g.y.mul(0.31).add(vSeed.mul(40))).mul(0.4);
    const oil = step(fract(vSeed.mul(7.31)), 0.1).mul(smoothstep(1.3, 0.5, arc.add(wob)))
      .mul(smoothstep(top.sub(38), top.sub(3), g.y)).mul(0.35);
    let c = mix(white, white.mul(vec3(0.82, 0.78, 0.7)), dust.mul(tower));
    c = c.mul(float(1).sub(seam.mul(tower)));
    return mix(c, vec3(0.1, 0.085, 0.06), oil.mul(tower));
  };
  // the blades: rain erosion and insects darken the leading edge of the outer third (research: ~5% from 1 km; more up
  // close, where the band is a dull gray-brown)
  const vLE = varying(attribute('le', 'vec2'));
  const bladeAlbedo = () => mix(white, white.mul(vec3(0.72, 0.7, 0.64)), vLE.x.mul(smoothstep(0.6, 0.85, vLE.y)).mul(0.6));

  // body
  let bodyGeo = bodyGeometry(100);
  const body = new THREE.Mesh(bodyGeo, makeMat(positionLocal, normalLocal, towerAlbedo));
  // rotor: spin about local z, then lift to the hub
  const phi = u.rotorAngle.add(t.w.mul(Math.PI * 2));
  const spin = (v) => vec3(v.x.mul(cos(phi)).sub(v.y.mul(sin(phi))), v.x.mul(sin(phi)).add(v.y.mul(cos(phi))), v.z);
  const tilt = (v) => vec3(v.x, v.y.mul(Math.cos(TILT)).add(v.z.mul(Math.sin(TILT))), v.z.mul(Math.cos(TILT)).sub(v.y.mul(Math.sin(TILT))));
  const rotorLocal = tilt(spin(positionLocal)).add(vec3(0, u.hubHeight, 0));
  const rotorMat = makeMat(rotorLocal, tilt(spin(normalLocal)), bladeAlbedo);
  rotorMat.side = THREE.DoubleSide;
  let rotorGeo = rotorGeometry(136);
  const rotor = new THREE.Mesh(rotorGeo, rotorMat);
  body.name = 'turbine-body'; rotor.name = 'turbine-rotor';
  for (const m of [body, rotor]) { m.frustumCulled = false; m.count = 0; group.add(m); }

  let geoKey = '', placeKey = '', count = 0;
  const stats = { turbines: 0, rpm: 0 };

  function apply(p, t) {
    const gk = `${p.hubHeight}|${p.rotorDiameter}`;
    if (gk !== geoKey) {
      geoKey = gk;
      bodyGeo.dispose(); rotorGeo.dispose();
      body.geometry = bodyGeo = bodyGeometry(p.hubHeight);
      rotor.geometry = rotorGeo = rotorGeometry(p.rotorDiameter);
    }
    const r = rotorCpu(p, t);
    stats.rpm = +r.rpm.toFixed(2);
    stats.hubWind = +r.hubWind.toFixed(2);
    u.rotorAngle.value = r.angle;
    group.visible = p.turbines > 0.5;
  }

  // placement around the camera, recomputed when the camera moves a few hundred meters or params change
  function follow(camera, p) {
    const cx = Math.round(camera.position.x / 250) * 250, cz = Math.round(camera.position.z / 250) * 250;
    const key = [cx, cz, p.seed, p.turbines, p.rotorDiameter, p.farmDir, p.farmCover, p.farmScale, p.turbineRange,
      p.road, p.roadX, p.roadCurve, p.roadCurveLen, p.hillAmp, p.hillWavelength, p.roadEmbank, p.ditchDepth].join('|');
    if (key === placeKey) return;
    placeKey = key;
    const attr = data.value;
    count = placeTurbines(p, cx, cz, attr.array);
    attr.needsUpdate = true;
    body.count = rotor.count = count;
    body.visible = rotor.visible = count > 0;
    stats.turbines = count;
    let best = Infinity; // the nearest one, for looking at it (status().turbineNear)
    for (let i = 0; i < count; i++) { const d = Math.hypot(attr.array[i * 4] - camera.position.x, attr.array[i * 4 + 2] - camera.position.z); if (d < best) { best = d; stats.near = [Math.round(attr.array[i * 4]), Math.round(attr.array[i * 4 + 2]), Math.round(d)]; } }
  }

  function dispose() { bodyGeo.dispose(); rotorGeo.dispose(); body.material.dispose(); rotor.material.dispose(); }
  return { group, apply, follow, dispose, stats };
}
