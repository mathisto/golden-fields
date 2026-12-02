// The sky (docs/STYLE.md "light"): one atmosphere, one cloud field, used by everything.
//
// Atmosphere: Hillaire's LUTs (atmosphere.js); this file only looks them up. Nothing reads TSL's wall-clock `time`:
// our clock is an input (README decision 1).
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
import { displayKnee } from './atmosphere.js';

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
    xz: vec2(xz), seed: int(u.seed), drift: u.cloudDrift, scale: u.cloudScale,
    cover: u.cloudCover, density: u.cloudDensity,
  });
}

function cirrusDensity(u, xz) {
  const seed = int(u.seed);
  const drift = u.cloudDrift.mul(2.5); // cirrus ride the faster upper-level wind
  const p = xz.sub(drift);
  // streaks: stretched along the wind
  const along = dot(p, u.cloudVec), across = dot(p, vec2(u.cloudVec.y.negate(), u.cloudVec.x));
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
  const atmo = u.atmo;
  mat.colorNode = Fn(() => {
    const dir = normalize(positionWorld.sub(cameraPosition));
    const cosTheta = dot(dir, u.sunDir);
    let col = atmo.skyRadiance(dir).mul(u.skyGain);
    // sun disc (0.27 degrees), dimmed by the air in front of it; the display curve turns it white
    const disc = clamp(cosTheta.sub(0.99998907).mul(200000), 0, 1);
    col = col.add(atmo.viewTransmittance(dir).mul(disc).mul(40));

    const up = max(dir.y, 0.0005);
    const sunCol = u.sunTint.mul(1.1); // a sunlit white cloud is about a white Lambert surface under the sun
    const skyAmb = atmo.skyRadiance(vec3(0, 1, 0)).mul(u.skyGain).add(atmo.skyRadiance(normalize(vec3(dir.x, 0.15, dir.z))).mul(u.skyGain)).mul(0.5);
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
    const silver = float(0.51).div(pow(float(1.49).sub(cosTheta.mul(1.4)), 1.5)).clamp(0, 3);
    const edge = d.mul(float(1).sub(d)).mul(4);
    const cloudCol = skyAmb.mul(0.9).add(sunCol.mul(light)).add(sunCol.mul(silver).mul(edge).mul(0.5));
    const alpha = float(1).sub(exp(d.mul(-5))).mul(horizonFade);
    // distant clouds dissolve into the haze
    const aerial = exp(t.div(u.cloudHaze).negate());
    col = mix(col, mix(col, cloudCol, aerial), alpha);
    return displayKnee(col);
  })();
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(15000, 64, 32), mat);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return { mesh, dispose() { mesh.geometry.dispose(); mat.dispose(); } };
}
