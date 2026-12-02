// The sky (docs/STYLE.md "light"): one atmosphere, one cloud field, used by everything.
//
// Atmosphere: the Preetham analytic daylight model, ported from three.js r187 examples/jsm/objects/SkyMesh.js
// (MIT). The sun-only terms (betaR, betaM, sunE) are computed on the CPU per frame instead of per vertex.
// Unlike SkyMesh, nothing here reads TSL's wall-clock `time`: our clock is an input (README decision 1).
//
// Clouds: a world-space density field, not a skybox texture. A cumulus layer at cloudAlt and a cirrus layer high
// above, both drifting with the wind. The sky shader looks up the cumulus where each view ray crosses its altitude;
// the ground looks up the same field along the sun direction for cloud shadows. So a cloud and its shadow are one
// thing, and the shadows slide across the canola at the cloud's speed.
import * as THREE from 'three/webgpu';
import {
  Fn, float, vec2, vec3, int, exp, pow, acos, cos, max, min, clamp, dot, mix, normalize, smoothstep, positionWorld,
  cameraPosition,
} from 'three/tsl';
import { fbmNode } from './noise-gpu.js';

const TOTAL_RAYLEIGH = [5.804542996261093e-6, 1.3562911419845635e-5, 3.0265902468824876e-5];
const MIE_CONST = [1.8399918514433978e14, 2.7798023919660528e14, 4.0790479543861094e14];

// ---------- CPU: sun-dependent terms ----------
export function updateSkyUniforms(u, p) {
  const y = Math.max(-1, Math.min(1, u.sunDir.value.y));
  const cutoffAngle = 1.6110731556870734, steepness = 1.5, EE = 1000;
  u.skySunE.value = EE * Math.max(0, 1 - Math.exp(-(cutoffAngle - Math.acos(y)) / steepness));
  const r = p.rayleigh; // sunfade is 1 for a unit sun vector, as in SkyMesh
  u.skyBetaR.value.set(TOTAL_RAYLEIGH[0] * r, TOTAL_RAYLEIGH[1] * r, TOTAL_RAYLEIGH[2] * r);
  const c = 0.2 * p.turbidity * 10e-18;
  const m = 0.434 * c * p.mieCoefficient;
  u.skyBetaM.value.set(MIE_CONST[0] * m, MIE_CONST[1] * m, MIE_CONST[2] * m);
}

// ---------- GPU: atmosphere radiance in a direction ----------
function atmosphereCore(dir, sunDir, betaR, betaM, sunE, g) {
  const pi = Math.PI;
  const zenith = acos(max(dir.y, 0));
  const inv = float(1).div(cos(zenith).add(float(0.15).mul(pow(float(93.885).sub(zenith.mul(180 / pi)), -1.253))));
  const Fex = exp(betaR.mul(inv.mul(8.4e3)).add(betaM.mul(inv.mul(1.25e3))).negate());
  const cosTheta = dot(dir, sunDir);
  const cc = cosTheta.mul(0.5).add(0.5);
  const betaRTheta = betaR.mul(float(3 / (16 * pi)).mul(float(1).add(cc.mul(cc))));
  const g2 = g.mul(g);
  const mPhase = float(1 / (4 * pi)).mul(float(1).sub(g2)).div(pow(float(1).sub(g.mul(2).mul(cosTheta)).add(g2), 1.5));
  const betaMTheta = betaM.mul(mPhase);
  const ratio = betaRTheta.add(betaMTheta).div(betaR.add(betaM));
  let Lin = pow(sunE.mul(ratio).mul(float(1).sub(Fex)), vec3(1.5));
  Lin = Lin.mul(mix(vec3(1), pow(sunE.mul(ratio).mul(Fex), vec3(0.5)), clamp(pow(float(1).sub(sunDir.y), 5), 0, 1)));
  const L0 = Fex.mul(0.1);
  const color = Lin.add(L0).mul(0.04).add(vec3(0, 0.0003, 0.00075));
  return { color, Fex, Lin, cosTheta };
}

export function atmosphere(u, dir) {
  return atmosphereCore(dir, u.sunDir, u.skyBetaR, u.skyBetaM, u.skySunE, u.mieG);
}

// the color-only version as a WGSL function: every surface's fog calls it
const atmosphereColor = Fn(({ dir, sunDir, betaR, betaM, sunE, g }) => atmosphereCore(dir, sunDir, betaR, betaM, sunE, g).color,
  { dir: 'vec3', sunDir: 'vec3', betaR: 'vec3', betaM: 'vec3', sunE: 'float', g: 'float', return: 'vec3' });

// Sky radiance to display: Preetham radiance runs well above 1 near the sun and horizon, and we have no tone
// mapping yet (the grade layer will own that, docs/STYLE.md). Until then the sky and the haze, and only they, get a
// Reinhard rolloff, so surface colors and the pre-grade pixel metric are untouched.
export function skyToDisplay(u, c) {
  const e = c.mul(u.skyExposure);
  return e.div(e.add(1));
}

// sky color seen at the horizon toward a direction: the haze color for aerial perspective
export function hazeColor(u, dirToPoint) {
  const d = normalize(vec3(dirToPoint.x, max(dirToPoint.y, 0.02), dirToPoint.z));
  return skyToDisplay(u, atmosphereColor({ dir: d, sunDir: u.sunDir, betaR: u.skyBetaR, betaM: u.skyBetaM, sunE: u.skySunE, g: u.mieG }));
}

// ---------- GPU: cloud density field ----------
// xz: world position on the cloud layer. octaves trades detail for cost (shadows use fewer).
const CLOUD = {};
function cloudFn(octaves, warp) {
  return (CLOUD[`${octaves}${warp}`] ??= Fn(({ xz, seed, drift, scale, cover, density }) => {
    const q = xz.sub(drift).div(scale);
    const w = warp
      ? vec2(fbmNode(seed.add(311), q.mul(0.5), 2), fbmNode(seed.add(733), q.mul(0.5).add(5.2), 2)).mul(0.55)
      : vec2(0, 0);
    const n = fbmNode(seed.add(997), q.add(w), octaves).mul(0.5).add(0.5);
    const region = fbmNode(seed.add(1999), q.mul(0.13), 2).mul(0.3);
    const cov = clamp(cover.add(region), 0, 1);
    return clamp(n.sub(float(1).sub(cov)).div(0.16), 0, 1).mul(density);
  }, { xz: 'vec2', seed: 'int', drift: 'vec2', scale: 'float', cover: 'float', density: 'float', return: 'float' }));
}
export function cloudDensity(u, xz, { octaves = 4, warp = true } = {}) {
  return cloudFn(octaves, warp)({
    xz: vec2(xz), seed: int(u.seed), drift: u.windVec.mul(u.cloudSpeed).mul(u.time), scale: u.cloudScale,
    cover: u.cloudCover, density: u.cloudDensity,
  });
}

function cirrusDensity(u, xz) {
  const seed = int(u.seed);
  const drift = u.windVec.mul(u.cloudSpeed.mul(2.5)).mul(u.time);
  const p = xz.sub(drift);
  // streaks: stretched along the wind
  const along = dot(p, u.windVec), across = dot(p, vec2(u.windVec.y.negate(), u.windVec.x));
  const q = vec2(along.div(9000), across.div(900));
  const n = fbmNode(seed.add(4242), q.add(fbmNode(seed.add(77), q.mul(0.7), 2).mul(0.6)), 4).mul(0.5).add(0.5);
  return smoothstep(0.52, 0.85, n).mul(u.cirrus);
}

// ---------- GPU: cloud shadow on a surface point (1 = full sun) ----------
export function cloudShadow(u, worldPos) {
  const sy = max(u.sunDir.y, 0.08);
  const t = u.cloudAlt.sub(worldPos.y).div(sy);
  const P = worldPos.xz.add(u.sunDir.xz.mul(t));
  const d = cloudDensity(u, P, { octaves: 3, warp: true });
  const opacity = float(1).sub(exp(d.mul(-4)));
  return float(1).sub(opacity.mul(u.cloudShadowStrength));
}

// ---------- the sky dome ----------
export function createSky(u) {
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false });
  mat.colorNode = Fn(() => {
    const dir = normalize(positionWorld.sub(cameraPosition));
    const atm = atmosphere(u, dir);
    // sun disc (66 arc seconds), occluded by cloud below
    const disc = clamp(atm.cosTheta.sub(0.9999566769464484).mul(50000), 0, 1);
    const discCol = min(u.skySunE.mul(atm.Fex), 80).mul(760).mul(disc).mul(0.04);
    let col = atm.color.add(discCol);

    const up = max(dir.y, 0.0005);
    const sunCol = u.skySunE.mul(atm.Fex).mul(0.22 * 0.04);
    const skyAmb = atm.Lin.mul(0.04).add(vec3(0, 0.0003, 0.00075));
    const horizonFade = smoothstep(0.0, 0.035, dir.y);

    // cirrus, high and thin
    const tc = float(8500).sub(cameraPosition.y).div(up);
    const ci = cirrusDensity(u, cameraPosition.xz.add(dir.xz.mul(tc))).mul(horizonFade);
    col = mix(col, skyAmb.mul(1.3).add(sunCol.mul(0.9)), ci.mul(0.55));

    // cumulus layer: lit from the sun with a self-shadow sample toward it, silver lining near the sun
    const t = u.cloudAlt.sub(cameraPosition.y).div(up);
    const P = cameraPosition.xz.add(dir.xz.mul(t));
    const d = cloudDensity(u, P);
    const toSun = u.sunDir.xz.div(max(u.sunDir.y, 0.15)).mul(220);
    const ds = cloudDensity(u, P.add(toSun), { octaves: 3 });
    const light = mix(float(0.32), float(1), exp(ds.mul(-2.2)));
    const silver = float(0.51).div(pow(float(1.49).sub(atm.cosTheta.mul(1.4)), 1.5)).clamp(0, 3);
    const edge = d.mul(float(1).sub(d)).mul(4);
    const cloudCol = skyAmb.mul(0.9).add(sunCol.mul(light)).add(sunCol.mul(silver).mul(edge).mul(0.5));
    const alpha = float(1).sub(exp(d.mul(-5))).mul(horizonFade);
    // distant clouds dissolve into the haze
    const aerial = exp(t.div(u.cloudHaze).negate());
    col = mix(col, mix(col, cloudCol, aerial), alpha);
    return skyToDisplay(u, col);
  })();
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(15000, 64, 32), mat);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return { mesh, dispose() { mesh.geometry.dispose(); mat.dispose(); } };
}
