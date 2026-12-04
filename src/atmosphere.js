// The physical atmosphere (track C1/C2, docs/research/sky-clouds/SYNTHESIS.md): Hillaire 2020, "A Scalable and
// Production Ready Sky and Atmosphere Rendering Technique" (EGSR). Algorithm and uv mappings follow the paper's MIT
// reference (github.com/sebh/UnrealEngineSkyAtmosphere) and its MIT WGSL port (JolifantoBambla/webgpu-sky-atmosphere);
// this is our own TSL. Four LUTs, all deterministic (fixed sample offsets, no jitter, no history):
//   transmittance   256x64   (height, view zenith)            constants only
//   multi-scatter   32x32    (sun zenith, height)             constants only
//   sky-view        192x108  (azimuth from sun, zenith angle) sun and camera height
//   aerial persp.   32x64x32 (same directions, distance)      sun and camera height
// Units: km inside, radiance per unit sun illuminance out. Our surfaces are lit as if the sun's illuminance were pi,
// so callers multiply radiance by pi (skyRadiance / aerial do it) and by skyGain.
import * as THREE from 'three/webgpu';
import {
  Fn, float, vec2, vec3, vec4, ivec2, ivec3, int, uint, exp, sqrt, acos, max, min, abs, clamp, dot, length, normalize,
  select, texture, texture3D, textureStore, instanceIndex, Loop, If, cos, sin, pow, uniform, mix, smoothstep,
} from 'three/tsl';

const RG = 6360, RT = 6460; // km
const H_ATM = Math.sqrt(RT * RT - RG * RG);
const RAY = [5.802e-3, 13.558e-3, 33.1e-3];
const MIE_S = 3.996e-3, MIE_A = 0.444e-3;
const OZONE = [0.65e-3, 1.881e-3, 0.085e-3];
export const AP_MAX = 40; // km, last aerial-perspective slice
const TW = 256, TH = 64, MS = 32, SW = 192, SH = 108, AW = 32, AH = 64, AD = 32;
const PI = Math.PI;

// ---------- shared math (nodes) ----------
function medium(u, h) {
  const dR = exp(h.div(-8)), dM = exp(h.div(-1.2));
  const dO = max(float(0), float(1).sub(abs(h.sub(25)).div(15)));
  const sR = vec3(...RAY).mul(dR).mul(u.atmoRayleigh);
  const sM = dM.mul(MIE_S).mul(u.atmoMie);
  const aM = dM.mul(MIE_A).mul(u.atmoMie);
  const aO = vec3(...OZONE).mul(dO);
  const ext = sR.add(sM).add(aM).add(aO);
  return { sR, sM, scat: sR.add(sM), ext };
}

// nearest positive hit of a ray with a sphere at the origin, -1 if none
function raySphere(ro, rd, R) {
  const b = dot(ro, rd);
  const c = dot(ro, ro).sub(R * R);
  const disc = b.mul(b).sub(c);
  const s = sqrt(max(disc, 0));
  const t0 = b.negate().sub(s), t1 = b.negate().add(s);
  return select(disc.lessThan(0), float(-1), select(t0.greaterThan(0), t0, select(t1.greaterThan(0), t1, float(-1))));
}
// the same for a ray starting on the y axis at radius r with direction cosine mu: exact c = (r - R)(r + R)
function raySphereY(r, mu, R) {
  const b = r.mul(mu);
  const c = r.sub(R).mul(r.add(R));
  const disc = b.mul(b).sub(c);
  const s = sqrt(max(disc, 0));
  const t0 = b.negate().sub(s), t1 = b.negate().add(s);
  return select(disc.lessThan(0), float(-1), select(t0.greaterThan(0), t0, select(t1.greaterThan(0), t1, float(-1))));
}

// transmittance LUT mapping (Bruneton 2017, used by Hillaire); h = r - RG passed separately for precision
const transUV = Fn(({ r, h, mu }) => {
  const rho = sqrt(max(h.mul(r.add(RG)), 0));
  const disc = r.mul(r).mul(mu.mul(mu).sub(1)).add(RT * RT);
  const d = max(float(0), r.negate().mul(mu).add(sqrt(max(disc, 0))));
  const dMin = float(RT).sub(r), dMax = rho.add(H_ATM);
  return vec2(d.sub(dMin).div(max(dMax.sub(dMin), 1e-6)), rho.div(H_ATM));
}, { r: 'float', h: 'float', mu: 'float', return: 'vec2' });

const hgPhase = (g, c) => {
  const g2 = g.mul(g);
  return float(1).sub(g2).div(pow(float(1).add(g2).sub(g.mul(2).mul(c)), 1.5).mul(4 * PI));
};
const rayleighPhase = (c) => float(3 / (16 * PI)).mul(float(1).add(c.mul(c)));

// sky-view mapping: direction (zenith cosine at the camera, cosine of azimuth from the sun) <-> uv, with Hillaire's
// horizon squeeze. r = camera radius (km).
const skyUV = Fn(({ dir, sunDir, r }) => {
  const vHor = sqrt(max(r.sub(RG).mul(r.add(RG)), 0));
  const beta = acos(clamp(vHor.div(r), -1, 1));
  const zh = float(PI).sub(beta);
  const vz = acos(clamp(dir.y, -1, 1));
  const above = vz.lessThan(zh);
  const ya = float(1).sub(sqrt(max(float(1).sub(vz.div(zh)), 0))).mul(0.5);
  const yb = sqrt(clamp(vz.sub(zh).div(max(beta, 1e-5)), 0, 1)).mul(0.5).add(0.5);
  const lh = length(dir.xz).mul(length(sunDir.xz));
  const lvc = select(lh.greaterThan(1e-5), dot(dir.xz, sunDir.xz).div(max(lh, 1e-5)), float(1));
  const x = sqrt(clamp(lvc.negate().mul(0.5).add(0.5), 0, 1));
  return vec2(x, select(above, ya, yb));
}, { dir: 'vec3', sunDir: 'vec3', r: 'float', return: 'vec2' });

// inverse of skyUV, in the LUT frame (sun azimuth along +x): returns the view direction
function skyDirFromUV(uv, r) {
  const vHor = sqrt(max(r.sub(RG).mul(r.add(RG)), 0));
  const beta = acos(clamp(vHor.div(r), -1, 1));
  const zh = float(PI).sub(beta);
  const ya = uv.y.mul(2), cA = float(1).sub(float(1).sub(ya).mul(float(1).sub(ya)));
  const yb = uv.y.mul(2).sub(1);
  const vz = select(uv.y.lessThan(0.5), zh.mul(cA), zh.add(beta.mul(yb.mul(yb))));
  const lvc = uv.x.mul(uv.x).mul(2).sub(1).negate();
  const sz = sin(vz);
  return vec3(lvc.mul(sz), cos(vz), sqrt(max(float(1).sub(lvc.mul(lvc)), 0)).mul(sz));
}

// ---------- the module ----------
// The LUTs are RGBA16F. Below the horizon the sky falls to ~1e-7 of daylight, into fp16's subnormals, and the
// twilight adaptation (world.js) multiplies it by up to 2^15: the steps showed as hard color blocks. So the sky-view
// and aerial LUTs are baked x lutScale (the adaptation, set on the CPU) and read back / lutScale in fp32, and the
// multiple-scattering LUT is stored x MS_SCALE (its below-horizon values are tiny too).
const MS_SCALE = 1024;
export function createAtmosphere(u) {
  u.lutScale ??= uniform(1);
  u.fogA ??= uniform(0); u.fogTop ??= uniform(-1e4); u.fogK ??= uniform(1 / 15); // (world.js sets them a frame)
  const mk2 = (w, h) => {
    const t = new THREE.StorageTexture(w, h);
    t.type = THREE.HalfFloatType; t.format = THREE.RGBAFormat;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.generateMipmaps = false;
    return t;
  };
  const trans = mk2(TW, TH), ms = mk2(MS, MS), sky = mk2(SW, SH);
  // the aerial table, and beside it its single-scattered part alone: a cloud's shadow takes that part only, so the
  // rays are deep toward a low sun (its haze glow is all single scattering) and faint away from it
  const mk3 = () => {
    const t = new THREE.Storage3DTexture(AW, AH, AD);
    t.type = THREE.HalfFloatType; t.format = THREE.RGBAFormat;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping;
    t.generateMipmaps = false;
    return t;
  };
  const ap = mk3(), ap1 = mk3();

  const camR = u.atmoCamR; // km, camera radius (rounded on the CPU)
  const T = (r, h, mu) => texture(trans, transUV({ r, h, mu }), 0).rgb;
  const msAt = (h, muS) => texture(ms, vec2(muS.mul(0.5).add(0.5), clamp(h.div(RT - RG), 0, 1)), 0).rgb.mul(1 / MS_SCALE);

  // 1. transmittance
  const transK = Fn(() => {
    const ix = int(instanceIndex.mod(uint(TW))), iy = int(instanceIndex.div(uint(TW)));
    const uv = vec2(float(ix).add(0.5).div(TW), float(iy).add(0.5).div(TH));
    const rho = uv.y.mul(H_ATM);
    const r = sqrt(rho.mul(rho).add(RG * RG));
    const dMin = float(RT).sub(r), dMax = rho.add(H_ATM);
    const d = dMin.add(uv.x.mul(dMax.sub(dMin)));
    const mu = clamp(select(d.lessThan(1e-4), float(1), float(H_ATM * H_ATM).sub(rho.mul(rho)).sub(d.mul(d)).div(r.mul(d).mul(2))), -1, 1);
    const ro = vec3(0, r, 0), rd = vec3(sqrt(max(float(1).sub(mu.mul(mu)), 0)), mu, 0);
    const tMax = max(raySphereY(r, mu, float(RT)), 0);
    const od = vec3(0).toVar();
    const N = 40;
    Loop(N, ({ i }) => {
      const t = float(i).add(0.3).div(N).mul(tMax);
      const P = ro.add(rd.mul(t));
      od.addAssign(medium(u, length(P).sub(RG)).ext.mul(tMax.div(N)));
    });
    textureStore(trans, ivec2(ix, iy), vec4(exp(od.negate()), 1));
  })().compute(TW * TH).setName('atmo.transmittance');

  // 2. multiple scattering (isotropic, 64 directions, series 1 / (1 - f))
  const msK = Fn(() => {
    const ix = int(instanceIndex.mod(uint(MS))), iy = int(instanceIndex.div(uint(MS)));
    const uv = vec2(float(ix).add(0.5).div(MS), float(iy).add(0.5).div(MS));
    const muS = uv.x.mul(2).sub(1);
    const r = float(RG + 0.01).add(uv.y.mul(RT - RG - 0.01));
    const sun = vec3(sqrt(max(float(1).sub(muS.mul(muS)), 0)), muS, 0);
    const ro = vec3(0, r, 0);
    const Lsum = vec3(0).toVar(), fsum = vec3(0).toVar();
    Loop(64, ({ i }) => {
      const a = float(i.mod(8)).add(0.5).div(8).mul(2 * PI);
      const cz = float(1).sub(float(i.div(8)).add(0.5).div(8).mul(2));
      const sz = sqrt(max(float(1).sub(cz.mul(cz)), 0));
      const rd = vec3(cos(a).mul(sz), cz, sin(a).mul(sz)).toVar();
      const tG = raySphereY(r, cz, float(RG)).toVar();
      const tT = raySphereY(r, cz, float(RT));
      const hitG = tG.greaterThan(0);
      const tMax = select(hitG, tG, max(tT, 0)).toVar();
      const thr = vec3(1).toVar(), L = vec3(0).toVar(), f = vec3(0).toVar();
      const N = 20;
      Loop({ start: 0, end: N, type: 'int', name: 'j' }, ({ j }) => {
        const t = float(j).add(0.3).div(N).mul(tMax);
        const dt = tMax.div(N);
        const P = ro.add(rd.mul(t));
        const rP = length(P), h = rP.sub(RG);
        const m = medium(u, h);
        const muP = dot(P, sun).div(rP);
        const lit = select(raySphere(P, sun, RG).greaterThan(0), float(0), float(1));
        const S = m.scat.mul(T(rP, h, muP)).mul(lit).mul(1 / (4 * PI));
        const Ts = exp(m.ext.mul(dt).negate());
        L.addAssign(thr.mul(S.sub(S.mul(Ts)).div(m.ext)));
        f.addAssign(thr.mul(m.scat.sub(m.scat.mul(Ts)).div(m.ext)));
        thr.mulAssign(Ts);
      });
      If(hitG, () => {
        const P = ro.add(rd.mul(tG));
        const n = normalize(P);
        const tSun = T(float(RG), float(0), dot(n, sun));
        L.addAssign(thr.mul(tSun).mul(max(dot(n, sun), 0)).mul(u.groundAlbedo).mul(1 / PI));
      });
      Lsum.addAssign(L); fsum.addAssign(f);
    });
    const L2 = Lsum.div(64), fms = min(fsum.div(64), 0.99);
    textureStore(ms, ivec2(ix, iy), vec4(L2.div(float(1).sub(fms)).mul(MS_SCALE), 1));
  })().compute(MS * MS).setName('atmo.multiscatter');

  // in-scattering along one ray from the camera: quadratic sample spacing (Hillaire), energy-conserving steps
  function scatterStep(P, sun, cosV, dt, thr, L, L1) {
    const rP = length(P), h = rP.sub(RG);
    const m = medium(u, h);
    const muP = dot(P, sun).div(rP);
    const lit = select(raySphere(P, sun, RG).greaterThan(0), float(0), float(1));
    const phase = m.sR.mul(rayleighPhase(cosV)).add(m.sM.mul(hgPhase(u.mieG, cosV)));
    const S1 = phase.mul(T(rP, h, muP)).mul(lit), S = S1.add(m.scat.mul(msAt(h, muP)));
    const Ts = exp(m.ext.mul(dt).negate());
    L.addAssign(thr.mul(S.sub(S.mul(Ts)).div(m.ext)));
    if (L1) L1.addAssign(thr.mul(S1.sub(S1.mul(Ts)).div(m.ext)));
    thr.mulAssign(Ts);
  }

  // 3. sky-view
  const skyK = Fn(() => {
    const ix = int(instanceIndex.mod(uint(SW))), iy = int(instanceIndex.div(uint(SW)));
    const uv = vec2(float(ix).add(0.5).div(SW), float(iy).add(0.5).div(SH));
    const r = camR;
    const rd = skyDirFromUV(uv, r);
    const muS = u.sunDir.y;
    const sun = vec3(sqrt(max(float(1).sub(muS.mul(muS)), 0)), muS, 0);
    const tG = raySphereY(r, rd.y, float(RG));
    const tMax = min(select(tG.greaterThan(0), tG, max(raySphereY(r, rd.y, float(RT)), 0)), 9000);
    const ro = vec3(0, r, 0);
    const cosV = dot(rd, sun);
    const thr = vec3(1).toVar(), L = vec3(0).toVar();
    const N = 30;
    Loop(N, ({ i }) => {
      const a = float(i).div(N), b = float(i).add(1).div(N);
      const t0 = tMax.mul(a.mul(a)), t1 = tMax.mul(b.mul(b));
      const t = t0.add(t1.sub(t0).mul(0.3));
      scatterStep(ro.add(rd.mul(t)), sun, cosV, t1.sub(t0), thr, L);
    });
    textureStore(sky, ivec2(ix, iy), vec4(L.mul(u.lutScale), 1));
  })().compute(SW * SH).setName('atmo.skyview');

  // 4. aerial perspective: one thread per direction marches the 32 distance slices (slice k centered at
  //    d = AP_MAX ((k + 0.5) / 32)^2), storing in-scattered light and mean transmittance
  const apK = Fn(() => {
    const ix = int(instanceIndex.mod(uint(AW))), iy = int(instanceIndex.div(uint(AW)));
    const uv = vec2(float(ix).add(0.5).div(AW), float(iy).add(0.5).div(AH));
    const r = camR;
    const rd = skyDirFromUV(uv, r);
    const muS = u.sunDir.y;
    const sun = vec3(sqrt(max(float(1).sub(muS.mul(muS)), 0)), muS, 0);
    const ro = vec3(0, r, 0);
    const cosV = dot(rd, sun);
    const thr = vec3(1).toVar(), L = vec3(0).toVar(), L1 = vec3(0).toVar();
    const tPrev = float(0).toVar();
    Loop(AD, ({ i }) => {
      const w = float(i).add(0.5).div(AD);
      const tk = w.mul(w).mul(AP_MAX);
      const dt = tk.sub(tPrev).mul(0.5);
      scatterStep(ro.add(rd.mul(tPrev.add(dt.mul(0.5)))), sun, cosV, dt, thr, L, L1);
      scatterStep(ro.add(rd.mul(tPrev.add(dt.mul(1.5)))), sun, cosV, dt, thr, L, L1);
      tPrev.assign(tk);
      textureStore(ap, ivec3(ix, iy, i), vec4(L.mul(u.lutScale), dot(thr, vec3(1 / 3))));
      textureStore(ap1, ivec3(ix, iy, i), vec4(L1.mul(u.lutScale), 1));
    });
  })().compute(AW * AH).setName('atmo.aerial');

  let constKey = '', viewKey = '';
  // dispatch what changed; called before rendering with the camera about to render
  function update(renderer, p, camY) {
    const hM = Math.max(10, Math.round(Math.max(camY, 0) / 10) * 10); // m, rounded: the LUTs depend on height only
    u.atmoCamR.value = RG + hM / 1000;
    const ck = [p.atmoRayleigh, p.atmoMie, p.groundAlbedo].join('|');
    const vk = [ck, u.sunDir.value.x, u.sunDir.value.y, u.sunDir.value.z, hM, p.mieG, u.lutScale.value].join('|');
    if (ck !== constKey) { constKey = ck; renderer.compute(transK); renderer.compute(msK); }
    if (vk !== viewKey) { viewKey = vk; renderer.compute(skyK); renderer.compute(apK); }
  }
  function dispose() { trans.dispose(); ms.dispose(); sky.dispose(); ap.dispose(); ap1.dispose(); }

  // ---------- lookups (nodes) ----------
  // sky radiance in a direction (surface units: x pi), without the sun disc
  function skyRadiance(dir) {
    return texture(sky, skyUV({ dir, sunDir: u.sunDir, r: camR })).rgb.mul(PI).div(u.lutScale);
  }
  // transmittance from the camera toward a direction, to the top of the atmosphere (for the sun disc)
  function viewTransmittance(dir) {
    const h = camR.sub(RG);
    return T(camR, h, dir.y);
  }
  // aerial perspective between the camera and a world point: { L (surface units), T }; single: L's single-scattered
  // part (a cloud's shadow takes that)
  function aerial(worldPos, camPos, single = false) {
    const toP = worldPos.sub(camPos);
    const dist = max(length(toP), 1e-3);
    const dir = toP.div(dist);
    const uv = skyUV({ dir, sunDir: u.sunDir, r: camR });
    const w = sqrt(dist.mul(0.001).mul(u.hazeScale).div(AP_MAX));
    const s = texture3D(single ? ap1 : ap, vec3(uv.x, uv.y, w), 0);
    const near = clamp(w.mul(AD * 2), 0, 1); // fade in from zero before the first slice center
    const L = s.rgb.mul(near).mul(PI).div(u.lutScale), T = float(1).sub(float(1).sub(s.a).mul(near));
    if (single) return { L, T };
    const f = fog(camPos, dir, dist); // the fog in front of the air beyond it
    return { L: L.mul(f.T).add(f.L.mul(float(1).sub(f.T))), T: T.mul(f.T) };
  }
  // height fog (prior-art 01 U4, iq's closed form): a lake of constant density fogA (1/m) up to fogTop and an
  // exponential tail above it (scale height 1/fogK), so the integral along a ray has a closed form split at the top.
  // world.js drives it: radiation fog after a calm clear night, pooled in the valley, burnt off by the morning sun.
  // Returns { T, L } over camPos -> camPos + dir dist, L in the caller's units (they multiply by skyGain)
  // (a function of its own behind a uniform branch: with no fog, as all day, every pixel skips it)
  const fogFn = Fn(([camPos, dir, dist]) => {
    const out = vec4(0, 0, 0, 1).toVar();
    If(u.fogA.greaterThan(0), () => {
      const top = u.fogTop, k = u.fogK;
      const y0 = camPos.y, y1 = camPos.y.add(dir.y.mul(dist)), dy = abs(y1.sub(y0));
      const Y0 = max(y0, top), Y1 = max(y1, top);
      const dAbove = select(dy.lessThan(1e-3), select(y0.greaterThan(top), dist, float(0)), dist.mul(abs(Y1.sub(Y0))).div(dy.max(1e-3)));
      const e0 = exp(k.mul(top.sub(Y0))), e1 = exp(k.mul(top.sub(Y1))), kd = k.mul(Y1.sub(Y0));
      const mean = select(abs(kd).lessThan(1e-3), e0.add(e1).mul(0.5), e0.sub(e1).div(kd)); // of the tail over the part above
      const T = exp(u.fogA.mul(dist.sub(dAbove).add(dAbove.mul(mean))).negate());
      // the droplets' light: the sky from above, the sun scattered strongly forward (a cloud's phase, cheaply)
      const c = max(dot(dir, u.sunDir), 0), c2 = c.mul(c), c8 = c2.mul(c2).mul(c2.mul(c2));
      const sun = u.sunTint.mul(u.sunGain).mul(c8.mul(1.6).add(0.45)).mul(smoothstep(-0.02, 0.05, u.sunDir.y));
      const lit = mix(vec3(u.nightFade), sun.add(u.skyTint.mul(u.ambientGain)), u.lighting).mul(0.9);
      out.assign(vec4(lit.mul(u.exposure).div(u.skyGain), T));
    });
    return out;
  });
  function fog(camPos, dir, dist) {
    const r = fogFn(camPos, dir, dist);
    return { T: r.w, L: r.xyz };
  }
  return { update, dispose, skyRadiance, viewTransmittance, aerial, fog, textures: { trans, ms, sky, ap, ap1 } };
}

// ---------- CPU twin: transmittance toward the sun from a height (km; the ground by default) ----------
function transmittanceCpu(p, mu, hKm = 0.01) {
  const r = RG + hKm;
  const b = r * mu, c = (r - RT) * (r + RT);
  const tMax = -b + Math.sqrt(Math.max(b * b - c, 0));
  const N = 80;
  const od = [0, 0, 0];
  const sx = Math.sqrt(Math.max(1 - mu * mu, 0));
  for (let i = 0; i < N; i++) {
    const t = ((i + 0.5) / N) * tMax;
    const px = sx * t, py = r + mu * t;
    const h = Math.hypot(px, py) - RG;
    if (h < 0) return [0, 0, 0];
    const dR = Math.exp(-h / 8), dM = Math.exp(-h / 1.2), dO = Math.max(0, 1 - Math.abs(h - 25) / 15);
    for (let k = 0; k < 3; k++) {
      od[k] += (RAY[k] * dR * p.atmoRayleigh + (MIE_S + MIE_A) * dM * p.atmoMie + OZONE[k] * dO) * (tMax / N);
    }
  }
  return od.map((v) => Math.exp(-v));
}

// sun color for surfaces: transmittance toward the sun, normalized to the zenith-sun value so midday keeps its tuning
export function sunTintCpu(p, sunY, hKm = 0.01) {
  const t = transmittanceCpu(p, Math.max(sunY, -0.05), hKm);
  const z = transmittanceCpu(p, 1);
  return t.map((v, k) => v / z[k]);
}

// low-light (mesopic) vision at dusk (research/twilight/02: Jensen et al. 2000): dim pixels drift toward their
// luminance in a scotopic blue (0.72, 1, 1.86 has Rec. 709 luminance 1); bright ones (lamps, beacons) keep their
// color. world.js sets the strength from the sun's depression; 0 by day, where mix() returns c exactly.
export const mesopicU = uniform(0);
// grade 1 (docs/research/grade/01-grade-layer.md): materials return scene-referred radiance and the grade pass
// (grade.js) does the shoulder once per pixel; grade 0 keeps the per-material knee below, bit for bit
export const gradeU = uniform(0);
function mesopic(c, m) {
  const y = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return mix(c, vec3(0.72, 1.0, 1.86).mul(y), m.mul(float(1).sub(smoothstep(0.03, 0.3, y))));
}
// the display curve shared by sky and surfaces: identity below the knee, a smooth exponential shoulder above
export function displayKnee(c0, knee = 0.75, keep = null) { // (keep: light that has had its own low-light shift)
  const c = vec3(c0).toVar();
  // a uniform branch: by day (mesopicU 0) the canola's heavy overdraw skips it (it cost ~0.3 ms at G1 unbranched).
  // It stays per material in both grades, so lamp light added afterwards keeps its color (addLamps)
  If(mesopicU.greaterThan(0), () => { c.assign(keep ? mesopic(c.sub(keep), mesopicU).add(keep) : mesopic(c, mesopicU)); });
  If(gradeU.lessThan(0.5), () => {
    const k = float(knee);
    const over = max(c.sub(k), 0);
    c.assign(min(c, k).add(float(1 - knee).mul(float(1).sub(exp(over.div(-(1 - knee)))))));
  });
  return c;
}
