// The shared light (docs/STYLE.md): one sun, one sky term, one fog. Every material calls shade(); nothing brings
// its own lights. Placeholder model for M0/M1: Lambert + ambient, optional translucency, aerial perspective.
// Sun light is tinted by the atmosphere (warm at low sun) and blocked by the cloud field (cloud shadows); the fog
// haze is the atmosphere's own in-scattering toward that point, so distant ground melts into the actual horizon.
import { max, abs, dot, mix, cameraPosition, vec3, normalize, float, step, smoothstep } from 'three/tsl';
import { displayKnee } from './atmosphere.js';

export function shade(u, base, N, worldPos, { translucent = 0, sunMul = null, ambMul = null, transmit = 0, hemi = 1, spec = null } = {}) {
  const ndl = dot(N, u.sunDir);
  // translucent surfaces (petals) also catch light from behind
  const lambert = max(ndl, 0).add(max(ndl.negate(), 0).mul(translucent));
  // the two gains are params (sunGain, ambientGain): tuning them needs no shader rebuild
  // (with transmit the cloud shadow is looked up once into a variable; without, the code is exactly as before)
  const shadow = transmit ? u.clouds.shadow(worldPos).toVar() : u.clouds.shadow(worldPos);
  let sun = lambert.mul(u.sunGain).mul(shadow).mul(u.sunTint);
  // thin leaves seen against the sun glow: forward-scattered sunlight through the blade, strongest looking straight
  // toward the sun (pow 4 lobe, Crysis vegetation, GPU Gems 3 ch. 16; docs/research/trees-near). Opt-in: a material
  // that does not pass it compiles the same code as before.
  if (transmit) {
    const toSun = max(dot(normalize(worldPos.sub(cameraPosition)), u.sunDir), 0);
    sun = sun.add(toSun.mul(toSun).mul(toSun.mul(toSun)).mul(transmit).mul(u.sunGain).mul(shadow).mul(u.sunTint));
  }
  if (sunMul) sun = sun.mul(sunMul); // extra direct-sun occlusion a caller knows about (bluff shadows on plants)
  if (u.tsTex) sun = sun.mul(terrainSun(u, worldPos));
  // moonlight: a second, weak, shadowless light (0 when the moon is new or down)
  const moon = max(dot(N, u.moonDir), 0).add(max(dot(N, u.moonDir).negate(), 0).mul(translucent)).mul(u.moonLight);
  // hemi: the sky lights from above and the ground bounces less from below (iq's three-light rig, Crysis' ambient),
  // so a roof and a wall differ at any range and a crown's top and underside differ. 1 facing up (flat ground is the
  // reference), 0.7 on a wall, 0.4 facing down. Grass and crop blades pass 0: their normals are shading tricks, and
  // their look is matched to the photos (prior-art LAUNDRY item 2)
  let amb = hemi ? u.skyTint.mul(u.ambientGain).mul(mix(float(1), mix(float(0.4), float(1), N.y.mul(0.5).add(0.5)), hemi)) : u.skyTint.mul(u.ambientGain);
  if (ambMul) amb = amb.mul(ambMul); // the sky a caller knows is hidden (tree crowns over the ground)
  // the flat palette share of `lighting` stands for the open sky's fill, so the sky the crowns hide takes it too: under
  // a closed canopy it kept 40% of every color lit, white aspen trunks over a bright floor in the woods' shade
  const lit = mix(ambMul ? vec3(u.nightFade).mul(ambMul) : vec3(u.nightFade), sun.add(moon).add(amb), u.lighting);
  const c = base.mul(lit).mul(u.exposure);
  // aerial perspective from the same atmosphere that draws the sky: distant ground melts into the real horizon
  const ap = u.atmo.aerial(worldPos, cameraPosition);
  // spec (opt-in): light the surface reflects (sky, sun glint), hazed like the rest of it before the knee
  return displayKnee((spec ? c.add(spec) : c).mul(ap.T).add(ap.L.mul(u.skyGain)));
}

// the terrain's shadow (treeshadow.js): lit where this point stands above the height the sun clears the ground over it,
// softened by the sun disk's width at the caster's distance (+-0.27 deg) and the map's 8 m texels; 1 off the map
function terrainSun(u, p) {
  const uv = p.xz.sub(u.tsOrigin).div(u.tsSpan);
  const s = u.tsTex.sample(uv);
  const w = s.g.mul(0.0047).add(0.4);
  const inside = step(0, uv.x).mul(step(uv.x, 1)).mul(step(0, uv.y)).mul(step(uv.y, 1));
  return mix(float(1), smoothstep(w.negate(), w, p.y.sub(s.r).add(0.3)), inside);
}

export { abs };
