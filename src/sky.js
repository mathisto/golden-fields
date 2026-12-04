// The sky (docs/STYLE.md "light"): one atmosphere, one cloud field, used by everything.
//
// Atmosphere: Hillaire's LUTs (atmosphere.js); this file only looks them up. Nothing reads TSL's wall-clock `time`:
// our clock is an input (README decision 1).
//
// Clouds: the volumetric cumulus slab (clouds.js) marched per sky pixel, its shadows from the same weather field;
// a 2D cirrus layer high above. Everything drifts with the one wind (wind.js), so a cloud and its shadow are one
// thing and the shadows slide across the canola at the cloud's speed.
import * as THREE from 'three/webgpu';
import {
  Fn, float, vec2, vec3, int, exp, pow, acos, cos, max, min, clamp, dot, mix, normalize, smoothstep, positionWorld,
  cameraPosition, If, uniform, color, select, floor, fract, sin,
} from 'three/tsl';
import { shade } from './light.js';
import { palette } from './palette.js';
import { gnoiseNode } from './noise-gpu.js';
import { fbmNode } from './noise-gpu.js';
import { displayKnee } from './atmosphere.js';
import { skyAmbient } from './clouds.js';
import { starSky, moonSky } from './stars.js';
import { auroraSky } from './aurora.js';

function cirrusDensity(u, xz) {
  const seed = int(u.seed);
  const drift = u.cloudDrift.mul(2.5); // cirrus ride the faster upper-level wind
  const p = xz.sub(drift);
  // streaks: stretched along the wind
  const along = dot(p, u.cloudVec), across = dot(p, vec2(u.cloudVec.y.negate(), u.cloudVec.x));
  // soft wisps: three octaves (a fourth drew hair-thin lines that read as scratches near the horizon), a wide ramp
  const q = vec2(along.div(9000), across.div(2600));
  const n = fbmNode(seed.add(4242), q.add(fbmNode(seed.add(77), q.mul(0.7), 2).mul(0.6)), 3).mul(0.5).add(0.5);
  // cirrus comes in patches (a sheet of wisps here, clear sky there), not an even hatching over the whole sky
  const patch = smoothstep(0.45, 0.75, fbmNode(seed.add(919), p.div(26000), 2).mul(0.5).add(0.5));
  return smoothstep(0.5, 0.95, n).mul(patch).mul(u.cirrus);
}

// ---------- the sky dome ----------
export function createSky(u) {
  u.camGround ??= uniform(0); // set by world.follow
  u.aurora ??= uniform(0);
  u.auroraDist ??= uniform(500);
  const mat = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false });
  const atmo = u.atmo;
  mat.colorNode = Fn(() => {
    const dir = normalize(positionWorld.sub(cameraPosition));
    const cosTheta = dot(dir, u.sunDir);
    let col = atmo.skyRadiance(dir).mul(u.skyGain);
    // sun disc (0.27 degrees), dimmed by the air in front of it; the display curve turns it white
    const disc = clamp(cosTheta.sub(0.99998907).mul(200000), 0, 1);
    const trans = atmo.viewTransmittance(dir);
    col = col.add(trans.mul(disc).mul(40));
    // stars and the Milky Way (stars.js), seen through the air and against the sky; the clouds cover them below
    // (a uniform branch: by day and at sunset the whole star field is skipped)
    const st = vec3(0).toVar(), au = vec3(0).toVar();
    If(u.starsOut.add(u.milkyWayOut).greaterThan(0.0001).and(u.stars.greaterThan(0.5)), () => { st.assign(starSky(u, dir, col, trans)); });
    // the moon (a uniform branch: skipped when it is new or down)
    If(u.moonOn.greaterThan(0.001), () => { st.assign(st.add(moonSky(u, dir, trans))); });
    // the aurora (aurora.js): a uniform branch, only when switched on and the sky is dark enough for stars
    If(u.aurora.greaterThan(0).and(u.starsOut.greaterThan(0.01)), () => { au.assign(auroraSky(u, dir, trans).mul(u.starsOut)); });
    col = col.add(st).add(au);

    const up = max(dir.y, 0.0005);
    const sunCol = u.cirrusSunTint.mul(1.1); // a sunlit white cloud is about a white Lambert surface under the sun (sun color at 8.5 km)
    const skyAmb = skyAmbient(u).mul(u.skyGain);
    const horizonFade = smoothstep(0.0, 0.035, dir.y);

    // cirrus, high and thin
    const tc = float(8500).sub(cameraPosition.y).div(up);
    const ci = cirrusDensity(u, cameraPosition.xz.add(dir.xz.mul(tc))).mul(horizonFade);
    col = mix(col, skyAmb.mul(1.3).add(sunCol.mul(0.9)), ci.mul(0.55));
    const auSeen = au.mul(float(1).sub(ci.mul(0.55))); // the aurora as it reaches us past the cirrus and the clouds

    // volumetric cumulus over everything (clouds.js, marched at half resolution before the scene)
    // the height fog in front of the sky (20 km of it; looking level through the layer, the horizon goes white)
    { const f = atmo.fog(cameraPosition, dir, float(20000)); col = col.mul(f.T).add(f.L.mul(u.skyGain).mul(float(1).sub(f.T))); }
    col = u.clouds.overSky(col);
    const out = displayKnee(col, 0.75, auSeen.mul(u.clouds.cloudT())).toVar();
    // Below the horizon, past the edge of the land meshes (~4-6 km), the dome showed the dark under-sky as a navy band
    // at the horizon (a sea, from the air: the horizon is ~39 km off at 120 m). There, the far land: where the ray
    // meets the ground (the Earth's curvature lowers it d^2 / 2R), a patchwork of canola gold and greens on the survey
    // scale, lit and hazed by the same shade() as every surface, so it melts into the horizon.
    If(dir.y.lessThan(0), () => {
      const h = max(cameraPosition.y.sub(u.camGround), 1);
      const t = min(h.div(max(dir.y.negate(), 1e-4)), 60000);
      const pg = cameraPosition.add(dir.mul(t));
      // quarter sections (~805 m) on the survey grid, each one crop: canola, cereal green or pasture tan
      const cell = floor(pg.xz.div(804.7));
      const hq = fract(sin(cell.x.mul(127.1).add(cell.y.mul(311.7)).add(float(u.seed).mul(0.173))).mul(43758.5453));
      const crop = select(hq.lessThan(0.4), color(palette.canolaGold), select(hq.lessThan(0.75), color(palette.cropWheat), color(palette.cropPasture)));
      const mott = gnoiseNode(int(u.seed).add(993), pg.xz.div(230)).mul(0.5).add(0.5);
      const land = crop.mul(mix(0.85, 1.1, mott));
      out.assign(shade(u, land.mul(0.85), vec3(0, 1, 0), pg));
    });
    return out;
  })();
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(15000, 64, 32), mat);
  mesh.renderOrder = 10; // after every opaque mesh: early depth rejects the sky's shader wherever the ground covers it
  mesh.frustumCulled = false;
  return { mesh, dispose() { mesh.geometry.dispose(); mat.dispose(); } };
}
