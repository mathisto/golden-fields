// Wind turbines (docs/BACKLOG.md, requested 2026-12-02). Shape from code, placement from a field, motion from
// the shared wind:
//   shape     tapered tubular tower, nacelle, spinner, three twisted tapered blades; built once as geometry
//   placement wind farms are a field: a grid aligned with the prevailing wind (spacing in rotor diameters), kept
//             where a low-frequency farm mask is high, never near the road; positions are a pure function of seed
//   motion    each rotor faces into the current wind and turns at rpm = TSR * U_hub / (pi D), capped, stopped below
//             cut-in; angle = rate * t + per-turbine phase, so it is deterministic
// Sizes (2026-12-02): Golden South, Assiniboia SK (2022): Goldwind GW4S, 100 m hub, 155 m rotor (some 136 m);
// US 2023 average 103 m hub, 134 m rotor (US DOE). Large rotors turn ~6-11 rpm. TSR 7.5 and the farm spacing
// (7 D downwind, 3.5 D across) are common practice from memory: UNVERIFIED. Paint color UNVERIFIED (light gray).
import * as THREE from 'three/webgpu';
import {
  float, vec3, vec4, cos, sin, normalize, varying, positionLocal, normalLocal, instanceIndex, attributeArray, color,
  Fn, positionWorld,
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
  box(0, hub, -3.2, 3.8, 3.9, 11);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

function rotorGeometry(D) {
  const pos = [], nor = [], idx = [];
  // spinner: a cone from the hub forward
  const segs = 16, rS = 2.0, zb = 1.8, zt = 5.4;
  const c0 = pos.length / 3;
  push(pos, 0, 0, zt); push(nor, 0, 0, 1);
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    push(pos, Math.cos(a) * rS, Math.sin(a) * rS, zb);
    push(nor, Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0.6);
  }
  for (let i = 0; i < segs; i++) idx.push(c0, c0 + 1 + i, c0 + 2 + i);
  // blades: twisted, tapered plates (double sided); chord peaks near 20% span
  const R = D / 2, r0 = 1.9, span = R - r0, n = 14;
  for (let b = 0; b < 3; b++) {
    const ba = (b / 3) * Math.PI * 2;
    const base = pos.length / 3;
    for (let k = 0; k <= n; k++) {
      const s = k / n, r = r0 + s * span;
      const chord = s < 0.2 ? 2.6 + (4.2 - 2.6) * (s / 0.2) : 4.2 + (0.7 - 4.2) * ((s - 0.2) / 0.8);
      const twist = ((16 * (1 - s) + 1) * Math.PI) / 180; // pitch of the chord out of the rotor plane
      const rad = [Math.cos(ba), Math.sin(ba), 0];
      const tan = [-Math.sin(ba), Math.cos(ba), 0];
      const cdir = [tan[0] * Math.cos(twist), tan[1] * Math.cos(twist), -Math.sin(twist)];
      const nrm = [tan[0] * Math.sin(twist), tan[1] * Math.sin(twist), Math.cos(twist)];
      for (const side of [-0.3, 0.7]) { // leading edge ahead of the pitch axis
        push(pos, rad[0] * r + cdir[0] * chord * side, rad[1] * r + cdir[1] * chord * side, 3.2 + cdir[2] * chord * side);
        push(nor, ...nrm);
      }
    }
    for (let k = 0; k < n; k++) { const i = base + k * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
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

  const makeMat = (local, nLocal) => {
    const mat = new THREE.MeshBasicNodeMaterial();
    const wp = rotY(local).add(t.xyz);
    mat.positionNode = wp;
    const vN = varying(normalize(rotY(nLocal)));
    // shade at positionWorld: a varying of a positionLocal-based expression is evaluated after positionNode replaces
    // positionLocal, which transformed the point twice (haze and cloud shadow at the wrong place)
    mat.colorNode = Fn(() => shade(u, white, normalize(vN), positionWorld))();
    return mat;
  };

  // body
  let bodyGeo = bodyGeometry(100);
  const body = new THREE.Mesh(bodyGeo, makeMat(positionLocal, normalLocal));
  // rotor: spin about local z, then lift to the hub
  const phi = u.rotorAngle.add(t.w.mul(Math.PI * 2));
  const spin = (v) => vec3(v.x.mul(cos(phi)).sub(v.y.mul(sin(phi))), v.x.mul(sin(phi)).add(v.y.mul(cos(phi))), v.z);
  const rotorLocal = spin(positionLocal).add(vec3(0, u.hubHeight, 0));
  const rotorMat = makeMat(rotorLocal, spin(normalLocal));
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
  }

  function dispose() { bodyGeo.dispose(); rotorGeo.dispose(); body.material.dispose(); rotor.material.dispose(); }
  return { group, apply, follow, dispose, stats };
}
