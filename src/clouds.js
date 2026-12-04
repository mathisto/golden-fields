// Volumetric cumulus and their ground shadows (track C3/C4, docs/research/sky-clouds/SYNTHESIS.md, items 8-9).
// One slab (cloudBase..cloudTop above the curved ground), the density model of Schneider 2015 (coverage x height
// profile x 3D erosion), lit with Beer, a two-lobe phase and a cheap multiple-scattering lift, integrated with
// Frostbite's energy-conserving step. Deterministic: fixed per-pixel start offsets (interleaved gradient noise), no
// history.
//   weather   2D compute textures, 1024^2 at 125 m over 128 km, in cloud space (world xz minus the wind drift).
//             The window re-centers on an 8 km grid, so it is rebuilt about every 20 minutes of drift.
//   noise     64^3 tileable inverted-Worley fbm, compute-built once; the billows that erode the cloud edges
//   shadows   surfaces march the same weather texture along the sun ray (3 taps): a shadow is its cloud
import * as THREE from 'three/webgpu';
import {
  Fn, float, vec2, vec3, vec4, ivec2, ivec3, int, uint, exp, sqrt, max, min, clamp, dot, mix, pow, fract, floor,
  smoothstep, select, texture, texture3D, textureStore, instanceIndex, Loop, If, Break, screenCoordinate, hash, length,
  uniform, normalize, screenUV, step, uniformArray, abs, log,
} from 'three/tsl';
import { fbmNode } from './noise-gpu.js';

const WN = 1024, WTEX = 125, WSIZE = WN * WTEX; // weather texels, m per texel, window size (m)
const RECENTER = 8000; // m: the window re-centers on an 8 km grid, so it is rebuilt every ~20 min of drift
const NN = 64, NOISE_TILE = 900; // 3D noise texels, meters per tile
const R_EARTH = 6.36e6;
const PI = Math.PI;

// The sky's light on a cloud or a hazy layer: half from the zenith, half from the horizon all around (4 azimuths at
// 8.5 deg). View independent, so a cloud keeps its color wherever it sits in the frame.
export function skyAmbient(u) {
  const a = u.atmo;
  const hz = a.skyRadiance(vec3(0.989, 0.148, 0)).add(a.skyRadiance(vec3(-0.989, 0.148, 0)))
    .add(a.skyRadiance(vec3(0, 0.148, 0.989))).add(a.skyRadiance(vec3(0, 0.148, -0.989)));
  return a.skyRadiance(vec3(0, 1, 0)).add(hz.mul(0.25)).mul(0.5);
}
// the same light split by where it falls on a cloud: its top sees the zenith (blue, purple at sunset), its base the
// horizon all around (warm at sunset); both view-independent
export function skyAmbientSplit(u) {
  const a = u.atmo;
  const hz = a.skyRadiance(vec3(0.989, 0.148, 0)).add(a.skyRadiance(vec3(-0.989, 0.148, 0)))
    .add(a.skyRadiance(vec3(0, 0.148, 0.989))).add(a.skyRadiance(vec3(0, 0.148, -0.989))).mul(0.25);
  const zen = a.skyRadiance(vec3(0, 1, 0));
  return { top: zen.mul(0.75).add(hz.mul(0.25)), low: hz.mul(0.7).add(zen.mul(0.3)) };
}

export function createClouds(u) {
  const fieldTex = new THREE.StorageTexture(WN, WN); // pass 1: noise excess over the threshold, tallness
  fieldTex.format = THREE.RGBAFormat; fieldTex.type = THREE.HalfFloatType;
  fieldTex.minFilter = fieldTex.magFilter = THREE.NearestFilter;
  fieldTex.generateMipmaps = false;
  const domeTex = new THREE.StorageTexture(WN, WN); // pass 2: dome height, before the blur
  domeTex.format = THREE.RGBAFormat; domeTex.type = THREE.HalfFloatType;
  domeTex.minFilter = domeTex.magFilter = THREE.NearestFilter;
  domeTex.generateMipmaps = false;
  const weather = new THREE.StorageTexture(WN, WN);
  weather.format = THREE.RGBAFormat; weather.type = THREE.HalfFloatType; // 8 bits terraced the domes
  weather.minFilter = weather.magFilter = THREE.LinearFilter;
  weather.wrapS = weather.wrapT = THREE.ClampToEdgeWrapping;
  weather.generateMipmaps = false;
  const noise = new THREE.Storage3DTexture(NN, NN, NN);
  noise.format = THREE.RGBAFormat; noise.type = THREE.UnsignedByteType;
  noise.minFilter = noise.magFilter = THREE.LinearFilter;
  noise.wrapS = noise.wrapT = noise.wrapR = THREE.RepeatWrapping;
  noise.generateMipmaps = false;

  // ---------- compute: weather. Pass 1: the noise field's excess over the cover threshold, and tallness ----------
  const fieldK = Fn(() => {
    const ix = int(instanceIndex.mod(uint(WN))), iy = int(instanceIndex.div(uint(WN)));
    const q = u.weatherOrigin.add(vec2(float(ix).add(0.5), float(iy).add(0.5)).mul(WTEX)).div(u.cloudScale);
    const seed = int(u.seed);
    const w = vec2(fbmNode(seed.add(311), q.mul(0.5), 2), fbmNode(seed.add(733), q.mul(0.5).add(5.2), 2)).mul(0.55);
    const n = fbmNode(seed.add(997), q.add(w), 4).mul(0.5).add(0.5);
    const region = fbmNode(seed.add(1999), q.mul(0.13), 2).mul(0.3);
    const thr = float(1).sub(clamp(u.cloudCover.add(region), 0, 1));
    // per-cloud tallness so the heaps are not all one height
    const tall = fbmNode(seed.add(555), q.mul(0.35), 2).mul(0.5).add(0.5).mul(0.6).add(0.4);
    textureStore(fieldTex, ivec2(ix, iy), vec4(n.sub(thr), tall, 0, 1));
  })().compute(WN * WN).setName('clouds.field');

  // Pass 2: the dome height. Distance to the cloud's edge, first order: excess / |gradient| (central differences
  // over neighbor texels), in meters. Noise maxima are peaks, so the excess itself as a height makes cones; a
  // distance gives round shoulders (a quarter circle with the cloud's own height as radius) and plateau tops.
  const domeK = Fn(() => {
    const ix = int(instanceIndex.mod(uint(WN))), iy = int(instanceIndex.div(uint(WN)));
    const at = (dx, dy) => texture(fieldTex, vec2(float(ix).add(0.5 + dx), float(iy).add(0.5 + dy)).div(WN), 0);
    const c = at(0, 0);
    const xp = at(1, 0).r, xm = at(-1, 0).r, yp = at(0, 1).r, ym = at(0, -1).r;
    const grad = length(vec2(xp.sub(xm), yp.sub(ym))).div(2 * WTEX); // per meter
    // excess / gradient diverges at a maximum (a spike on every small cloud). With the curvature k from the
    // Laplacian, 2e / (g + sqrt(g^2 + 4 e k)) is exact for a quadratic peak and still 0 at the edge.
    // curvature: the larger second derivative (a Laplacian cancels at saddles, so k -> 0 and the cap blows up)
    const k = max(xp.add(xm).sub(c.r.mul(2)).abs(), yp.add(ym).sub(c.r.mul(2)).abs()).div(2 * WTEX * WTEX);
    const e = c.r;
    const dEdge = select(e.greaterThan(0), e.mul(2).div(grad.add(sqrt(grad.mul(grad).add(e.mul(k).mul(4)))).max(1e-7)), e.div(grad.max(1e-7)));
    const H = u.cloudTop.sub(u.cloudBase);
    const radius = H.mul(c.g).max(50);
    const x = clamp(dEdge.div(radius), 0, 1);
    // a distance has a cusp along its middle, so small clouds would be tents. For a quadratic peak the round cap
    // is exactly sqrt(e / k) (zero slope at the top); big clouds take the quarter-circle shoulder instead.
    const cap = sqrt(max(e, 0).div(k.max(1e-12)));
    // (125 m texels see the noise's fine octaves, which overstate k: the cap is scaled up to compensate)
    const domeM = min(cap.mul(8), radius.mul(sqrt(x.mul(float(2).sub(x)))));
    textureStore(domeTex, ivec2(ix, iy), vec4(domeM.div(H), 0, 0, 1));
  })().compute(WN * WN).setName('clouds.dome');

  // Pass 3: a 5x5 box blur of the dome: no one-texel spikes survive, and every shoulder rounds off
  const blurK = Fn(() => {
    const ix = int(instanceIndex.mod(uint(WN))), iy = int(instanceIndex.div(uint(WN)));
    let acc = float(0);
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      acc = acc.add(texture(domeTex, vec2(float(ix).add(0.5 + dx), float(iy).add(0.5 + dy)).div(WN), 0).r);
    }
    textureStore(weather, ivec2(ix, iy), vec4(acc.div(25), 0, 0, 1));
  })().compute(WN * WN).setName('clouds.blur');

  // ---------- compute: tileable inverted-Worley fbm (3 octaves: 4, 8, 16 cells per tile) ----------
  const noiseK = Fn(() => {
    const i = instanceIndex;
    const x = int(i.mod(uint(NN))), y = int(i.div(uint(NN)).mod(uint(NN))), z = int(i.div(uint(NN * NN)));
    const p = vec3(float(x), float(y), float(z)).add(0.5).div(NN); // 0..1 in the tile
    const acc = float(0).toVar();
    for (const [P, wgt] of [[4, 0.625], [8, 0.25], [16, 0.125]]) {
      const c = floor(p.mul(P));
      const best = float(9).toVar();
      Loop(27, ({ i: k }) => {
        const off = vec3(float(k.mod(3)).sub(1), float(k.div(3).mod(3)).sub(1), float(k.div(9)).sub(1));
        const cell = c.add(off);
        const wrapped = cell.sub(floor(cell.div(P)).mul(P)); // periodic lattice: the tile repeats
        const h = uint(wrapped.x).mul(73856093).bitXor(uint(wrapped.y).mul(19349663)).bitXor(uint(wrapped.z).mul(83492791))
          .add(uint(P * 2654435761 >>> 0));
        const fp = cell.add(vec3(hash(h), hash(h.add(1)), hash(h.add(2))));
        best.assign(min(best, length(p.mul(P).sub(fp))));
      });
      acc.addAssign(float(1).sub(clamp(best, 0, 1)).mul(wgt));
    }
    textureStore(noise, ivec3(x, y, z), vec4(acc, 0, 0, 1));
  })().compute(NN * NN * NN).setName('clouds.noise');

  // ---------- sampling helpers (nodes) ----------
  const cloudSpace = (xz) => xz.sub(u.cloudDrift);
  function presence(xz) {
    const uv = cloudSpace(xz).sub(u.weatherOrigin).div(WSIZE);
    const inside = uv.x.greaterThan(0).and(uv.x.lessThan(1)).and(uv.y.greaterThan(0)).and(uv.y.lessThan(1));
    return select(inside, texture(weather, uv, 0).r, float(0));
  }
  // cumulus profile: flat base, and a top at the stored dome height (cores are tall, edges thin)
  function shape(w, hf) {
    return smoothstep(0, 0.07, hf).mul(smoothstep(0, 0.15, w.sub(hf)));
  }
  // height above the curved ground of a point at distance t along a view ray from the camera
  const heightAt = (camY, dy, t) => camY.add(t.mul(dy)).add(t.mul(t).mul(float(1).sub(dy.mul(dy))).div(2 * R_EARTH));
  // distance along a view ray (camera height camY, direction y = dy) to a height H above the curved ground
  const tFor = (camY, dy, H) => {
    const a = float(1).sub(dy.mul(dy)).div(2 * R_EARTH);
    const dh = H.sub(camY);
    return dh.mul(2).div(dy.add(sqrt(max(dy.mul(dy).add(a.mul(dh).mul(4)), 0))));
  };
  const hg = (g, c) => {
    const g2 = g * g;
    return float((1 - g2) / (4 * PI)).div(pow(float(1 + g2).sub(c.mul(2 * g)), 1.5));
  };

  // composite the clouds over the sky color for a view direction from the camera.
  // sunCol: sun color in surface units; amb: sky ambient {top, low} (surface units); returns display-linear color
  // inline (not a Fn layout): a layout function cannot see the uniforms or the fragment coordinate
  function march(dir, camPos, sunCol, amb) {
    const out = vec4(0, 0, 0, 1).toVar(); // (cloud light incl. the haze in front, transmittance)
    If(dir.y.greaterThan(0.002).and(u.cloudCover.greaterThan(0)), () => {
      const base = u.cloudBase, top = max(u.cloudTop, u.cloudBase.add(50));
      const tIn = tFor(camPos.y, dir.y, base), tOut0 = tFor(camPos.y, dir.y, top);
      If(tIn.lessThan(60000), () => {
        const tOut = min(tOut0, tIn.add(12000));
        const N = u.cloudSteps; // a uniform: the loop count can be swept live
        const dt = tOut.sub(tIn).div(N);
        // interleaved gradient noise (Jimenez 2014): a fixed per-pixel offset, so a frame is a pure function
        // a fixed per-pixel start offset (white-noise hash of the pixel): grain, not the diagonal lines of
        // interleaved gradient noise; a frame stays a pure function of its inputs
        const sc = screenCoordinate;
        const jit = hash(uint(sc.x).add(uint(sc.y).mul(8191)));
        const sigma = u.cloudDensity.mul(0.012); // extinction per meter at full density
        const cosT = dot(dir, u.sunDir);
        const phase = mix(hg(-0.25, cosT), hg(0.75, cosT), 0.65).mul(4 * PI);
        const sunUp = max(u.sunDir.y, 0.03);
        const T = float(1).toVar(), L = vec3(0).toVar(), tHit = float(-1).toVar();
        Loop({ start: int(0), end: int(N), type: 'int' }, ({ i }) => {
          const t = tIn.add(float(i).add(jit).mul(dt));
          const P = camPos.add(dir.mul(t));
          const h = heightAt(camPos.y, dir.y, t);
          const hf = h.sub(base).div(top.sub(base));
          const w = presence(P.xz);
          If(w.greaterThan(0.001).and(hf.greaterThan(0)).and(hf.lessThan(1.1)), () => {
            // big billows lift and lower the dome's top (round bulges, cauliflower heaps); fine billows erode edges
            const q = vec3(cloudSpace(P.xz).x, h, cloudSpace(P.xz).y).div(NOISE_TILE);
            // the billows that lift the top are read on a plane at the dome's height: varying with h they grow spires
            const nBig = texture3D(noise, vec3(q.x, w.mul(top.sub(base)).add(base).div(NOISE_TILE), q.z), 0).r;
            // fine billows at 260 m and 85 m: one octave left the bodies airbrushed felt, smooth past their rims
            const nFine = texture3D(noise, q.mul(NOISE_TILE / 260).add(0.37), 0).r.mul(0.65)
              .add(texture3D(noise, q.mul(NOISE_TILE / 85).add(0.71), 0).r.mul(0.35));
            const dome = w.mul(mix(float(0.45), float(1.25), nBig));
            // the base is flat only on average: the fine billows lift it in lumps (a ruler-flat base read as a sheet)
            const s = smoothstep(0, 0.07, hf.sub(float(1).sub(nFine).mul(0.1))).mul(smoothstep(0, 0.1, dome.sub(hf)));
            const d = clamp(s.sub(u.cloudErosion.mul(float(1).sub(nFine)).mul(0.6)), 0, 1);
            If(d.greaterThan(0.001), () => {
              If(tHit.lessThan(0), () => { tHit.assign(t); });
              // light: optical depth toward the sun from 3 taps (cheap density: presence and profile only)
              const tau = float(0).toVar();
              for (const [ls, seg] of [[60, 120], [180, 120], [420, 360]]) {
                const Ps = P.add(u.sunDir.mul(ls));
                const hs = h.add(u.sunDir.y.mul(ls));
                const ds = shape(presence(Ps.xz), hs.sub(base).div(top.sub(base)));
                tau.addAssign(ds.mul(sigma).mul(seg));
              }
              const beer = exp(tau.negate());
              const msl = exp(tau.mul(-0.25)).mul(0.25); // multiple scattering lift (Wrenninge-style, one octave)
              // the light march sees only the smooth weather field, so the billows shade themselves here: crevices
              // (low noise) darker, lobes brighter; without it a body was airbrushed felt
              const lobe = mix(float(0.55), float(1.25), nFine);
              const X = sunCol.mul(phase.mul(beer).mul(0.25).add(msl)).mul(u.cloudLight)
                .add(mix(amb.low.mul(0.3), amb.top, hf).mul(0.85)).mul(lobe);
              const st = d.mul(sigma);
              const Ts = exp(st.mul(dt).negate());
              L.addAssign(X.mul(float(1).sub(Ts)).mul(T)); // Frostbite: (S - S Ts) / sigma with S = sigma X
              T.mulAssign(Ts);
            });
          });
          If(T.lessThan(0.01), () => { Break(); });
        });
        // haze between the camera and the clouds: in-scattering replaces what the cloud hides (approximate)
        const tA = select(tHit.greaterThan(0), tHit, tIn);
        const ap = u.atmo.aerial(camPos.add(dir.mul(tA)), camPos);
        const cl = L.mul(ap.T).add(ap.L.mul(u.skyGain).mul(float(1).sub(T)));
        out.assign(vec4(cl, T));
      });
    });
    return out;
  }

  // ---------- distant thunderstorms (storms.js places them; two at most) ----------
  const NLOBE = 16;
  // per storm k, four vec4 at 4k: A x, z, top (m), stage 0..1; B anvil direction x, z, tower radius (m), the towers'
  // reach across (m; 0 = off); C anvil length, anvil thickness, overshooting dome height, base (m); F lightning x, y,
  // z, intensity. One shader body loops over both storms (two inlined copies cost 2 ms more than one, for nothing)
  u.storm ??= uniformArray(Array.from({ length: 8 }, () => new THREE.Vector4()), 'vec4');
  // the towers' bubbles, NLOBE per storm: x, y, z offset from the center; radius (> 0 a column standing on the base)
  u.stormLobes ??= uniformArray(Array.from({ length: 2 * NLOBE }, () => new THREE.Vector4(0, -1e6, 0, 1)), 'vec4');
  u.stormSunTint ??= uniform(new THREE.Color(1, 1, 1));
  u.stormSunLow ??= uniform(new THREE.Color(1, 1, 1)); // the sun at the base relative to the tops
  // storm k as a lit billboard; returns (light, transmittance). Storms stand 18-190 km off, where parallax is nil, so
  // each is a vertical plane through its center facing the camera: a crisp silhouette (no march, no grain) shaded with
  // pseudo-3D normals. The plane's frame: uu across (meters from the center), vv height above the curved ground.
  //   towers  a smooth union of the CPU bubbles projected onto the plane, the edge pushed into billows by two noise
  //           octaves (~5 px wide at any distance, so the half-resolution pass does not stair-step)
  //   anvil   a fan in plan (0.9 R wide at the tower, opening downwind over its length Ld, a short overhang upwind),
  //           projected exactly: at each uu the smallest downwind distance s that covers it sets the thickness, a
  //           wedge from Th at the tower to a frayed edge at the tip; flat top at the tropopause, the overshooting
  //           dome over the updraft. Smooth-unioned with the tower so the tower flares into it, clipped at its top
  //   rain    soft streaked shafts under the downwind side of the base, the edges ending in virga
  //   air     the aerial table to 39 km, then haze (1.5 km scale height) and air (8 km) along the ray's own heights:
  //           the base and rain melt into the horizon while the tops stay crisp
  // cauliflower: a union of caps on a jittered grid (cell in m) seen face-on, each at its own depth (so the creases
  // between them curve). hard (0-1) picks the cap: a sphere (crisp turrets, sharp rims) or a smooth bump (no rim:
  // overlapping spheres drew their circles inside a soft mass); k (m) is the crease's softness. Returns the cap
  // height over p (0 in the gaps), the blended radius and the blended normal's tilt on the plane
  function domes(p, cell, salt, k, hard) {
    const sw = float(0).toVar(), acc = vec3(0).toVar(); // sum of weights; weighted tilt x, y and radius
    // the 2x2 cells nearest p: with centers 0.15-0.85 into their cell and radii <= 0.65 cell, no other sphere reaches p
    const g = floor(p.div(cell).sub(0.5));
    for (let j = 0; j <= 1; j++) for (let i = 0; i <= 1; i++) {
      const c = g.add(vec2(i, j));
      const h = uint(int(c.x).add(65536)).mul(73856093).bitXor(uint(int(c.y).add(65536)).mul(19349663)).add(uint(salt));
      const f = c.add(vec2(hash(h), hash(h.add(1))).mul(0.7).add(0.15)).mul(cell);
      const r = hash(h.add(2)).mul(hash(h.add(3))).mul(0.25).add(0.4).mul(cell); // mostly small, a few big
      const o = p.sub(f);
      const cap = r.mul(r).sub(dot(o, o));
      const q2 = min(dot(o, o).div(r.mul(r)), 1), bump = float(1).sub(q2);
      const z = mix(r.mul(bump).mul(bump), sqrt(max(cap, 0)), hard).mul(hash(h.add(4)).mul(0.6).add(0.7));
      // a soft max of the caps (log-sum-exp, each weight 0 at its cap's edge): k rounds the creases
      const w = exp(min(z.div(k), 80)).sub(1);
      sw.addAssign(w); acc.addAssign(vec3(o.div(r).mul(mix(bump.mul(2), float(1), hard)), r).mul(w));
    }
    const H = k.mul(log(sw.add(1)));
    const m = acc.div(sw.add(1)); // (fades to 0 in the gaps: a lone cap's edge tilt would draw its circle)
    return { H, r: max(m.z, cell * 0.3), tilt: m.xy };
  }
  function stormMarch(k, dir, camPos, sunCol, amb) {
    const A = u.storm.element(k.mul(4)), B = u.storm.element(k.mul(4).add(1));
    const C = u.storm.element(k.mul(4).add(2)), F = u.storm.element(k.mul(4).add(3));
    const lobes = { element: (i) => u.stormLobes.element(k.mul(NLOBE).add(i)) };
    const out = vec4(0, 0, 0, 1).toVar();
    If(B.w.greaterThan(0.5).and(dir.y.greaterThan(-0.02)), () => {
      const toS = normalize(A.xy.sub(camPos.xz)); // horizontal, camera to storm
      const n3 = vec3(toS.x, 0, toS.y), rgt = vec2(toS.y, toS.x.negate());
      const dn = dot(dir, n3);
      If(dn.greaterThan(0.05), () => {
        const t = dot(A.xy.sub(camPos.xz), toS).div(dn);
        const H = camPos.add(dir.mul(t));
        const uu = dot(H.xz.sub(A.xy), rgt), vv = heightAt(camPos.y, dir.y, t);
        const top = A.z, stage = A.w, R = B.z, Ld = C.x, Th = C.y, base = C.w;
        const ad = vec2(B.x, B.y), au = dot(ad, rgt);
        const sg = select(au.lessThan(0), float(-1), float(1));
        const x = uu.mul(sg); // the anvil streams toward +x
        const a = abs(au), b = sqrt(max(float(1).sub(a.mul(a)), 1e-4));
        // the anvil's depth: a point dz further than the plane looks t / (t + dz) its size on it (capped at 4). The
        // anvil reaches cph s Ld further along the wind and, across it, its near and far edges stand a hw(s) closer
        // and further: from 30-60 km a broad anvil's near edge is half as far as the storm, so the sheet rises
        // toward us as a shelf with its underside in view
        const cph = dot(ad, toS); // > 0: the anvil streams away from us
        const h0 = R.mul(0.9), hwAt = (sv) => h0.add(Ld.mul(0.35).mul(sv)); // its half-width across the wind
        const dzN = (sv) => cph.mul(Ld).mul(sv).sub(a.mul(hwAt(sv)).mul(0.8));
        const dzF = (sv) => cph.mul(Ld).mul(sv).add(a.mul(hwAt(sv)).mul(0.8));
        const kOf = (dz) => t.div(max(t.add(dz), t.mul(0.25)));
        const k1 = kOf(cph.mul(Ld)), kM = max(max(kOf(min(dzN(0), dzN(1))), k1), 1);
        const kLo = min(kOf(max(dzF(0), dzF(1))), 1);
        // inside the bounds, only the tower and rain column or the anvil's heights (the sky under the anvil is free)
        // the towers' reach across (storms.js: the lobes' furthest edge plus the domes), and the rain and its shade
        const reach = max(B.w, R.mul(2.6));
        // the anvil's footprint across, on the plane (below)
        const sUp = R.mul(0.4).div(Ld);
        const LdA = Ld.mul(k1), h1 = h0.add(Ld.mul(0.35)).mul(k1).sub(h0);
        const xLo = min(a.mul(LdA).mul(sUp).negate().sub(b.mul(h0.sub(h1.mul(sUp)))), a.mul(LdA).sub(b.mul(h0.add(h1))));
        const xHi = max(a.mul(LdA).mul(sUp).negate().add(b.mul(h0.sub(h1.mul(sUp)))), a.mul(LdA).add(b.mul(h0.add(h1))));
        const busy = abs(uu).lessThan(reach).or(vv.greaterThan(top.sub(Th.mul(1.4)).mul(kLo).sub(1500))
          .and(x.greaterThan(xLo.sub(3000))).and(x.lessThan(xHi.add(3000))));
        If(abs(uu).lessThan(Ld.mul(kM).add(reach)).and(vv.lessThan(top.add(C.z).add(900).mul(kM))).and(busy), () => {
          const pq = vec2(uu, vv);
          // the anvil's footprint: half-width h0 + h1 s across the wind at downwind distance s Ld (s from -sUp to 1);
          // it covers x where |x - a Ld s| <= b (h0 + h1 s), two linear bounds on s. The anvil is long enough that
          // its depth shows (k above): a receding anvil narrows and sinks toward the horizon, an approaching one
          // rises and spreads overhead. Across, the fan is linearized between its ends as seen; up and down, k is
          // applied per point.
          const RE2 = 2 * R_EARTH;
          const hAppZ = (h, dz) => { // apparent height on the plane of an anvil point at height h, dz further
            const d = t.add(dz);
            return h.sub(d.mul(d).div(RE2)).mul(kOf(dz)).add(t.mul(t).div(RE2));
          };
          const xc = clamp(x, xLo, xHi);
          const D2 = a.mul(LdA).sub(b.mul(h1));
          const q2 = xc.add(b.mul(h0)).div(select(abs(D2).lessThan(1), float(1), D2));
          const sMin = max(max(sUp.negate(), xc.sub(b.mul(h0)).div(a.mul(LdA).add(b.mul(h1)))), select(D2.lessThan(-1), q2, float(-9)));
          const sMax = min(float(1), select(D2.greaterThan(1), q2, float(9)));
          const s0 = min(max(float(0), sMin), sMax); // the thickest part over this x
          // the part seen at this height: along the wind, height on the plane picks the distance (k(s) = vv / top)
          const sSeen = select(abs(cph).greaterThan(0.7),
            clamp(t.mul(top.div(max(vv, 100))).sub(t).div(cph.mul(Ld)), sMin, sMax), s0);
          const sp = max(sSeen, 0);
          // a shelf: thick at the tower, thin only far downwind; the upwind overhang rounds off
          const thAt = (sv) => select(sv.lessThan(0), Th.mul(sqrt(max(float(1).sub(sv.mul(sv).div(sUp.mul(sUp))), 0))),
            Th.mul(max(float(1).sub(sv.max(0).mul(sv.max(0))), 0).pow(0.8).mul(0.85).add(0.15)));
          // seen along the wind, the sheet thins toward its lateral edges (to 0.6 at the rim); side-on its crosswind
          // edges are the near and far rims, handled by depth
          const taper = (sv) => {
            const cf = abs(x.sub(a.mul(LdA).mul(sv))).div(max(b.mul(h0.add(h1.mul(sv))), 1));
            return mix(float(1), sqrt(max(float(1).sub(cf.mul(cf)), 0)).mul(0.4).add(0.6), b);
          };
          const sC = clamp(x.div(max(a.mul(LdA), 1)), sMin, sMax); // the part right under the fan's axis
          const thick = max(thAt(s0).mul(taper(s0)), thAt(sC).mul(taper(sC)));
          const dl = lobes.element(7); // the top bubble of the updraft: the overshooting dome stands over it
          const dlx = dot(dl.xz, rgt);
          const dx = uu.sub(dlx).div(R.mul(0.35));
          // the top edge: the near rim's top, highest over this x
          const topAt = (sv) => hAppZ(top.sub(sv.max(0).pow(2).mul(500)), dzN(sv));
          // the tower's top is cut by the anvil's underside over the storm (from below, the nearer underside hides it);
          // a young tower without an anvil keeps its round heads
          const capY = top.sub(Th.mul(0.45)).add(float(1).sub(smoothstep(0, 1500, Th)).mul(8000));
          // the expensive part only near something: the anvil's slab (its bounds without the noise), the towers below
          // their cut, the rain and the shaded air under the base (the box above is loose: the anvil's near rim can
          // stand at half the distance, so the box reaches twice its height)
          const aHi0 = max(max(topAt(sMin), topAt(sMax)), topAt(s0)).add(C.z).add(1200);
          const loAt = (sv) => hAppZ(top.sub(thAt(sv).mul(0.7)), dzF(sv));
          const aLo0 = min(min(loAt(sMin), loAt(sMax)), min(loAt(s0), loAt(sC))).sub(1500);
          const nearA = Th.greaterThan(800).and(x.greaterThan(xLo.sub(3000))).and(x.lessThan(xHi.add(3000)))
            .and(vv.greaterThan(aLo0)).and(vv.lessThan(aHi0));
          const nearT = abs(uu).lessThan(reach).and(vv.lessThan(capY.add(1700)));
          If(nearA.or(nearT), () => {
          // billows: noise on the plane (a per-storm slice of the 3D noise)
          const seedZ = A.x.mul(0.00013).add(A.y.mul(0.00007));
          const nTap = (q, sc) => texture3D(noise, vec3(q.x, q.y, seedZ.mul(sc)).div(sc), 0).r;
          const n1 = nTap(pq, NOISE_TILE * 2.2), n2 = nTap(pq, NOISE_TILE * 0.9);
          const n0 = nTap(pq, NOISE_TILE * 5.5);
          // the towers: smooth union of the bubbles; their sphere normals blended by closeness
          const sd = float(1e6).toVar(), nAcc = vec3(0).toVar();
          If(abs(uu).lessThan(B.w).and(vv.lessThan(capY.add(1600))), () => { // none under the anvil's long wing, nor above the cut
          Loop({ start: int(0), end: int(NLOBE), type: 'int', name: 'bi' }, ({ bi }) => {
            const bl = lobes.element(bi);
            const col = bl.w.greaterThan(0), rw = abs(bl.w);
            // a column stands on the base under its bubble, narrowing toward the base
            const c = vec2(dot(bl.xz, rgt), select(col, max(vv.min(bl.y), base.add(300)), bl.y));
            const rr = select(col, rw.mul(mix(float(0.72), float(1), smoothstep(base, bl.y, vv))), rw);
            const o = pq.sub(c).div(rr);
            const d = length(o).sub(1).mul(rr);
            const k = float(900);
            const hh = clamp(float(0.5).add(float(0.5).mul(d.sub(sd)).div(k)), 0, 1);
            sd.assign(mix(d, sd, hh).sub(k.mul(hh).mul(float(1).sub(hh))));
            // blended over ~0.6 km: a sharper weight switched bubbles in a hard seam, a softer one lost their roundness
            const w = exp(d.div(-600)).mul(step(bl.y, 1e5));
            nAcc.addAssign(vec3(o.x, o.y, sqrt(max(float(1).sub(dot(o, o)), 0.04))).mul(w));
          });
          });
          // shading on the plane's frame: x across, y up, z toward the camera
          const sunF = vec3(dot(u.sunDir.xz, rgt), u.sunDir.y, dot(u.sunDir, n3).negate());
          // the bubbles' normals, tilted a little by the gradient of the 5 km noise (more spotted the body as leopard dapples)
          const g0 = vec2(0).toVar();
          If(sd.lessThan(1500), () => {
            g0.assign(vec2(nTap(pq.add(vec2(400, 0)), NOISE_TILE * 5.5), nTap(pq.add(vec2(0, 400)), NOISE_TILE * 5.5)).sub(n0));
          });
          const Nt = normalize(normalize(nAcc.add(vec3(0, 0, 0.001))).add(vec3(g0, 0).mul(0.5)));
          const px = max(t.mul(0.0018), 40); // about 5 px of edge at any distance (2.5 in the half-res pass)
          const aTop = max(max(topAt(sMin), topAt(sMax)), topAt(s0)).add(n2.sub(0.5).mul(160))
            .add(nTap(vec2(x.mul(0.3), top), NOISE_TILE * 3).sub(0.5).mul(500))
            // the overshooting dome stands over the updraft, on the plane: from below the near rim may hide it
            .max(select(dx.mul(dx).lessThan(1), top.add(C.z.mul(max(float(1).sub(dx.mul(dx)), 0).pow(0.6))), float(-1e6)));
          // the underside sags and lifts in long swells (6 km), so the sheet is not a ruled plank
          const swell = mix(float(0.82), float(1.15), nTap(vec2(x.mul(0.5), top), NOISE_TILE * 4));
          // the lowest point: the far rim's underside
          const botAt = (sv) => hAppZ(top.sub(thAt(sv).mul(taper(sv)).mul(0.6).mul(swell)), dzF(sv));
          const aBot = min(min(botAt(sMin), botAt(sMax)), min(botAt(s0), botAt(sC)));
          // fibers streaming downwind, only toward the tip: stretched 7x along the anvil
          const fib = nTap(vec2(x.mul(0.15), vv), NOISE_TILE * 1.5);
          const tipF = smoothstep(0.7, 1, sp);
          // the anvil grows out of the updraft's top: its domes continue into the anvil's upwind end
          const ex = uu.sub(dlx).div(R.mul(1.4)), ey = vv.sub(top.sub(Th.mul(0.35))).div(Th.add(1500));
          const wB = exp(ex.mul(ex).add(ey.mul(ey)).negate()).mul(smoothstep(800, 1500, Th)).mul(smoothstep(capY.sub(1200), capY.add(400), vv));
          // where domes read hard: the towers' silhouette and sunlit flank and the anvil's root; inside, they blend
          const hd = max(max(smoothstep(-2400, -250, sd), smoothstep(0.3, 0.75, dot(Nt, sunF)).mul(smoothstep(-2600, -900, sd)))
            .mul(smoothstep(capY.add(1600), capY.add(600), vv)), wB); // (the towers end at their cut)
          const dH1 = float(0).toVar(), dH2 = float(0).toVar(), dN = vec3(0, 0, 1).toVar(), ao = float(1).toVar();
          const dSh = float(0).toVar(); // cast shadow of a nearer dome toward the sun
          // only on the visible tower (below the anvil's cut) and the anvil's root: not on the sky or the long anvil
          If(sd.lessThan(900).and(vv.lessThan(capY.add(1500))).or(wB.greaterThan(0.04)), () => {
            const kd = mix(float(0.35), float(0.03), hd);
            const d1 = domes(pq, 2400, 101, kd.mul(2400), hd);
            dH1.assign(d1.H);
            // each dome a sphere: its own normal; the small domes only where domes read hard (they tilt it further)
            const t2 = vec2(0).toVar();
            If(hd.greaterThan(0.1), () => {
              const d2 = domes(pq.add(vec2(170, 90)), 850, 202, mix(float(0.35), float(0.08), hd).mul(850), hd);
              dH2.assign(d2.H); t2.assign(d2.tilt.mul(smoothstep(0.5, 1, hd).mul(0.35)));
            });
            dN.assign(normalize(vec3(d1.tilt.add(t2), d1.H.div(d1.r).add(0.05))));
            // the creases between domes lie in shadow
            ao.assign(mix(float(0.78), float(1), smoothstep(0, 0.35, d1.H.div(d1.r))));
            // 700 m toward the sun on the plane the domes stand taller than the ray rises: the gap lies in shadow
            If(hd.greaterThan(0.6), () => {
              const sP = vec2(sunF.x, sunF.y), sZ = sunF.z;
              const lam = float(700).div(max(length(sP), 0.05));
              const ds = domes(pq.add(sP.mul(lam)), 2400, 101, kd.mul(2400), hd);
              dSh.assign(smoothstep(0, 120, ds.H.sub(d1.H.add(sZ.mul(lam)))));
            });
          });
          // the anvil: a slab between aBot and aTop and the footprint's ends, its corners rounded (half its thickness):
          // the upwind end is a rounded mass, not a cut; its underside hangs in soft lumps
          const dV = max(vv.sub(aTop), aBot.sub(vv).add(n1.sub(0.5).mul(1000)));
          // seen along the wind, height picks the distance: there the fan's sides bow out and its far end rounds
          // off (an arc, not the footprint's straight cut)
          const sR = clamp(sSeen, 0, 1), hwE = b.mul(h0.add(h1.mul(sqrt(sR)))).mul(sqrt(max(float(1).sub(sR.mul(sR).mul(sR.mul(sR))), 0.01)));
          const dLat = max(max(xLo.sub(x), x.sub(xHi)), abs(x.sub(a.mul(LdA).mul(sR))).sub(hwE).sub(smoothstep(0.85, 0.6, abs(cph)).mul(3e4)));
          const rC = aTop.sub(aBot).mul(0.45).max(1);
          const qx = dLat.add(rC), qy = dV.add(rC);
          const anvBox = length(vec2(max(qx, 0), max(qy, 0))).add(min(max(qx, qy), 0)).sub(rC);
          const anvD = anvBox.add(fib.sub(0.5).mul(1600).mul(tipF))
            .sub(dH1.add(dH2.mul(0.45)).mul(smoothstep(900, -200, anvBox)).sub(800).mul(wB)) // (none floats free)
            .add(float(1).sub(smoothstep(100, 800, Th)).mul(1e5)); // no anvil on a young tower
          // the domes crowd the towers' edges (a dome pushes out only from the body's edge, so none floats free)
          const disp = n0.sub(0.55).mul(1600).sub(dH1.add(dH2.mul(0.45)).mul(smoothstep(300, -300, sd)).sub(900).mul(mix(float(0.3), float(1), hd)));
          const towerD = max(sd.add(disp), vv.sub(capY));
          // smooth union: the tower billows outward into the anvil's underside
          const kU = float(1500);
          const hU = clamp(float(0.5).add(float(0.5).mul(anvD.sub(towerD)).div(kU)), 0, 1);
          const allD = mix(anvD, towerD, hU).sub(kU.mul(hU).mul(float(1).sub(hU)));
          // the anvil where the tower is not: below the junction the tower stands in front of the far underside
          const wA = smoothstep(-500, 500, towerD.sub(anvD)).mul(smoothstep(-400, 100, towerD));
          // from below we see the near edge's face (from its underside up to the top, lit from the side and above)
          // and, under it, the receding underside (facing down, lit only by the ground and the horizon); the line
          // between them is lumpy
          const edgeBot = hAppZ(top.sub(thAt(s0).mul(mix(float(0.15), float(0.6), a)).mul(swell)), dzN(s0)); // end-on: a thin lit rim
          const face = vv.add(n0.sub(0.5).mul(1400)).add(n1.sub(0.5).mul(250)).sub(edgeBot).div(max(aTop.sub(edgeBot), 1));
          const under = float(1).sub(smoothstep(-0.15, 0.2, face)).mul(float(1).sub(wB.mul(0.8)));
          // opaque wherever the ice is thick; the far tip fades in soft fibers. The underside's edge is soft (300 m)
          const ew = mix(px, max(px, 300), under.mul(wA));
          const aC = smoothstep(ew, ew.negate(), allD)
            .mul(smoothstep(base.sub(60), base.add(120), vv.add(n1.sub(0.5).mul(260))))
            .mul(mix(float(1), clamp(float(1).sub(tipF.mul(mix(float(0.7), float(1.4), fib))), 0, 1), wA));
          const NtD = normalize(mix(Nt, dN, mix(float(0.4), float(0.85), hd)));
          const crease = mix(mix(float(1), ao, 0.3), ao, hd).mul(1.06);
          const ay = mix(float(-0.85), mix(float(0.1), float(0.9), smoothstep(0.3, 0.9, face)), smoothstep(-0.15, 0.2, face));
          const Na = normalize(vec3(0, ay, 0.45)); // ice: smooth, but domed at its root over the updraft
          const N = normalize(mix(NtD, mix(Na, dN, wB.mul(float(1).sub(under))), wA));
          const hf = clamp(vv.sub(base).div(top.sub(base)), 0, 1);
          const sunC = sunCol.mul(mix(vec3(u.stormSunLow), vec3(1), smoothstep(0.05, 0.75, hf)));
          const wrap = max(dot(N, sunF).mul(0.6).add(0.4), 0).pow(1.5);
          const deep = mix(float(0.04), float(1), smoothstep(0.02, 0.6, hf)); // the lower tower in its own shadow
          const back = max(sunF.z.negate(), 0); // the sun behind the storm: silver edges
          const rim = pow(float(1).sub(clamp(N.z, 0, 1)), 3).mul(back).mul(2.2);
          const dW = mix(hd, wB, wA).mul(0.92).mul(smoothstep(0.6, 0.9, hd)); // cast shadows: on the domed parts only
          const sunL = sunC.mul(wrap.mul(deep).mul(float(1).sub(back.mul(0.6))).mul(0.55).add(rim))
            .mul(float(1).sub(under.mul(wA))) // no sun on the anvil's underside
            .mul(float(1).sub(dSh.mul(dW))) // nor in the domes' cast shadows
            // nor below the Earth's shadow after sunset: it climbs R dep^2 / 2 (plus ~1 km of air too thick to pass
            // the grazing sun), so at -2 deg only the tops above ~5 km stay lit
            .mul(smoothstep(-600, 900, vv.sub(max(u.sunDir.y.negate(), 0).pow(2).mul(R_EARTH / 2)).sub(min(max(u.sunDir.y.negate(), 0).mul(100), 1).mul(1200))));
          const skyL0 = mix(amb.low.mul(0.2), amb.top.mul(0.85), hf.pow(0.7)).mul(0.75).mul(mix(float(0.5), float(1), smoothstep(0, 0.2, hf)));
          // a face turned down sees the ground (sunlit prairie, albedo ~0.15) and the horizon, not the zenith
          const gnd = sunCol.mul(vec3(u.stormSunLow)).mul(max(u.sunDir.y, 0).mul(0.1)).add(amb.top.mul(0.1))
            .mul(vec3(1, 0.95, 0.8)).add(amb.low.mul(0.08)); // the prairie's color, plus the horizon
          const skyL = mix(skyL0, gnd, max(N.y.negate(), 0));
          // the underside darkest under the thick shelf by the tower, lighter where the sheet thins downwind
          const thinF = smoothstep(0.2, 0.85, float(1).sub(thick.div(max(Th, 1))));
          const fd = length(pq.sub(vec2(dot(F.xz.sub(A.xy), rgt), F.y)));
          // in-cloud lightning lights the cloud body from inside: wide (~5 km), modest, and through the billows
          const glow = F.w.mul(exp(fd.mul(fd).div(-2.5e7))).mul(n1.mul(0.9).add(0.3)).mul(n0.mul(0.6).add(0.6)).mul(2.2);
          // texture: cauliflower creases on the towers, fibers on the anvil's face, lumps on its underside
          const cloudC = sunL.add(skyL).mul(mix(crease, mix(mix(mix(float(0.9), float(1.06), n2), crease, wB),
            mix(float(0.8), float(1.1), n1).mul(mix(float(0.6), float(1.15), thinF)), under), wA))
            .add(vec3(0.75, 0.8, 1.0).mul(glow));
          // rain: soft shafts under the downwind side of the base, trailing back as they fall, split into 2-3 of
          // differing weight, streaked; the edges end above the ground (virga)
          const ru = uu.sub(au.mul(R).mul(0.45)).add(base.sub(vv).mul(0.15).mul(sg)).div(R.mul(0.6));
          const rain = float(0).toVar();
          If(vv.lessThan(base.add(100)).and(abs(ru).lessThan(2.5)), () => {
            const bands = clamp(nTap(vec2(uu.mul(0.5), 0), NOISE_TILE * 3).mul(2).sub(0.3), 0, 1);
            const streak = nTap(vec2(uu, vv.mul(0.08)), NOISE_TILE * 0.6).mul(0.6).add(0.4);
            rain.assign(exp(ru.mul(ru).mul(-2.2)).mul(mix(float(0.35), float(1), bands)).mul(mix(float(0.55), float(1), streak))
              .mul(smoothstep(base.add(100), base.sub(300), vv)).mul(smoothstep(0, ru.mul(ru).mul(900).add(200), vv))
              .mul(0.95).mul(stage));
          });
          const rainC = amb.low.mul(0.2).add(sunC.mul(0.03)); // in the storm's shadow
          const Lc = cloudC.mul(aC).add(rainC.mul(rain).mul(float(1).sub(aC)));
          const T = float(1).sub(aC).mul(float(1).sub(rain));
          const cov = float(1).sub(T);
          // the air in front: the aerial table to 39 km
          const ap = u.atmo.aerial(camPos.add(dir.mul(min(t, 39000))), camPos);
          const nearC = Lc.mul(ap.T).add(ap.L.mul(u.skyGain).mul(cov));
          // beyond it, air and haze along the ray's own heights (4 taps): the storm fades toward the sky behind it
          const seg = max(t.sub(39000), 0).div(4);
          let tau = vec3(0);
          for (let j = 0; j < 4; j++) {
            const hj = max(heightAt(camPos.y, dir.y, seg.mul(j + 0.5).add(39000)), 0);
            tau = tau.add(vec3(5.8e-6, 13.5e-6, 33.1e-6).mul(exp(hj.div(-8000))).add(exp(hj.div(-1500)).mul(2.5e-5)));
          }
          const Tf = exp(tau.mul(seg).negate());
          const sky = u.atmo.skyRadiance(normalize(vec3(dir.x, max(dir.y, 0.003), dir.z))).mul(u.skyGain);
          // the air the storm shades: the last stretch D of the ray, under the base and in front of the lower tower,
          // loses its in-scatter (a storm's base and rain read dark from afar for this, not for their own color).
          // D is about the storm's width, longer when the sun stands behind it and its shadow reaches toward us
          // under the anvil, the stretch from its near rim in lies in its shadow too (the sheet is tens of km wide)
          const uA = under.mul(wA).mul(aC).mul(smoothstep(0.05, 0.3, u.sunDir.y));
          const D = mix(R.mul(float(1.2).add(back.mul(1.5))), max(dzN(s0).negate(), 0).add(15000), uA);
          const fx = uu.sub(au.mul(R).mul(0.3)).div(R.mul(1.4)), foot = exp(fx.mul(fx).mul(fx.mul(fx)).negate());
          const shade = max(foot.mul(smoothstep(base.add(3000), base.sub(300), vv)).mul(mix(float(0.55), float(0.9), back)), uA.mul(mix(float(1), float(0.8), thinF)));
          const apD = u.atmo.aerial(camPos.add(dir.mul(min(max(t.sub(D), 0), 39000))), camPos);
          const hD = max(vv.mul(0.5), 0); // the shaded air's height, for the stretch beyond the table
          const TfD = exp(vec3(5.8e-6, 13.5e-6, 33.1e-6).mul(exp(hD.div(-8000))).add(exp(hD.div(-1500)).mul(2.5e-5)).mul(min(D, t.sub(39000).max(0))).negate());
          // the shaded stretch's part inside the table plus its part beyond (one formula at 39 km left a circular step)
          const segIn = ap.L.sub(apD.L).mul(u.skyGain).add(select(t.greaterThan(39000), sky.mul(vec3(1).sub(TfD)).mul(Tf.div(TfD)), vec3(0)));
          out.assign(vec4(mix(sky.mul(cov), nearC, Tf).sub(min(segIn.max(0).mul(shade), sky.mul(0.85))), T));
          });
        });
      });
    });
    return out;
  }

  // ground shadow at a surface point (1 = full sun): the sun ray through the slab, 3 taps of the same field
  // a pure expression (no variables), so any material can call it, inside a Fn or not. A cloud's shadow is its
  // footprint: one tap of the dome map, projected along the sun to the lower third of the slab, with an optical
  // depth from the dome's thickness (several taps at different heights hit offset slices and streak).
  function shadowAt(p) {
    const sy = max(u.sunDir.y, 0.05);
    const base = u.cloudBase, H = max(u.cloudTop.sub(u.cloudBase), 50);
    const t = base.add(H.mul(0.3)).sub(p.y).div(sy);
    const w = presence(p.xz.add(u.sunDir.xz.mul(t)));
    const tau = smoothstep(0, 0.12, w).mul(w).mul(H).mul(u.cloudDensity.mul(0.012)).div(sy);
    return float(1).sub(float(1).sub(exp(tau.negate())).mul(u.cloudShadowStrength));
  }

  // ---------- crepuscular rays (docs/research/rays/SYNTHESIS.md) ----------
  // The sky's in-scattered light assumes sunlit air all the way. Below the slab, air in a cloud's shadow only gives the
  // multiply scattered part. The aerial LUT's increments along the view ray are the in-scatter of each segment,
  // already attenuated to the camera, so the light lost to shadow is sum (1 - shadow_i) * dA_i, times the share of
  // single scattering (the rays param). Marched to the cloud base or 39 km, stratified quadratic steps with the cloud
  // march's per-pixel jitter. Returns the loss in sky units (x skyGain).
  const RAY_STEPS = 24;
  u.rays ??= uniform(0.8);
  function shaftLoss(dir, cam) {
    const loss = vec3(0).toVar();
    // from 3 deg of sun up (below that the shadow lookup's projection, clamped at 3 deg, is wrong, and the shading
    // clouds are hundreds of km away, outside the weather window), fading out by 30 deg (no rays to speak of)
    const fade = smoothstep(0.05, 0.085, u.sunDir.y).mul(smoothstep(0.5, 0.4, u.sunDir.y));
    If(u.rays.greaterThan(0).and(dir.y.greaterThan(0)).and(fade.greaterThan(0)).and(u.cloudCover.greaterThan(0)), () => {
      const tM = min(tFor(cam.y, dir.y, u.cloudBase), 39000);
      const sc = screenCoordinate;
      const jit = hash(uint(sc.x).add(uint(sc.y).mul(8191)).add(uint(7919)));
      const prev = vec3(0).toVar();
      Loop(RAY_STEPS, ({ i }) => {
        const f = float(i).add(jit).div(RAY_STEPS);
        const P = cam.add(dir.mul(tM.mul(f.mul(f))));
        const A = u.atmo.aerial(P, cam).L;
        loss.addAssign(A.sub(prev).mul(float(1).sub(shadowAt(P))));
        prev.assign(A);
      });
      loss.assign(min(loss.mul(u.rays.mul(fade)), prev).mul(u.skyGain)); // never more than the segment's own in-scatter
    });
    return loss;
  }

  // ---------- the half-resolution cloud pass ----------
  // The march runs in a fullscreen quad at half size per axis (a quarter of the pixels; clouds are soft, so the
  // bilinear upsample is invisible) before the scene renders. The quad has its own camera, so the view ray comes
  // from the real camera's matrices, passed as uniforms. The sky dome samples the result at its screen position.
  u.cloudInvProj = uniform(new THREE.Matrix4());
  u.cloudCamWorld = uniform(new THREE.Matrix4());
  u.cloudCamPos = uniform(new THREE.Vector3());
  const qMat = new THREE.MeshBasicNodeMaterial();
  qMat.depthTest = false; qMat.depthWrite = false;
  qMat.fragmentNode = Fn(() => {
    const ndc = vec2(screenUV.x.mul(2).sub(1), float(1).sub(screenUV.y.mul(2)));
    const v = u.cloudInvProj.mul(vec4(ndc, 0.5, 1));
    const dir = normalize(u.cloudCamWorld.mul(vec4(v.xyz.div(v.w), 0)).xyz);
    // skylight on a cloud does not depend on where we look from: the zenith plus the horizon all around (sampling the
    // horizon in the view direction painted every cloud near a setting sun orange-brown)
    const sp = skyAmbientSplit(u);
    const amb = { top: sp.top.mul(u.skyGain), low: sp.low.mul(u.skyGain) };
    const slab = march(dir, u.cloudCamPos, u.cloudSunTint.mul(2.9), amb);
    // distant storms behind the slab (the far one first)
    const sSun = u.stormSunTint.mul(2.9);
    const st = vec4(0, 0, 0, 1).toVar();
    Loop({ start: int(0), end: int(2), type: 'int', name: 'si' }, ({ si }) => {
      const s = stormMarch(int(1).sub(si), dir, u.cloudCamPos, sSun, amb);
      st.assign(vec4(s.rgb.add(s.a.mul(st.rgb)), s.a.mul(st.a)));
    });
    // the rays: the air between us and the cloud base loses the in-scatter of its shadowed parts. That segment is
    // counted once either way (in the sky through a gap, in the march's haze in front of a cloud), so the loss is
    // not scaled by the clouds' transmittance; rgb may go negative (half float), overSky adds it to sky x a
    const aT = slab.a.mul(st.a);
    return vec4(slab.rgb.add(slab.a.mul(st.rgb)).sub(shaftLoss(dir, u.cloudCamPos)), aT);
  })();
  const quad = new THREE.QuadMesh(qMat);
  const blank = new THREE.DataTexture(new Uint16Array([0, 0, 0, 15360]), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType);
  blank.needsUpdate = true;
  const cloudTexNode = texture(blank); // swapped to the render target's texture once it exists
  let rt = null;
  function prerender(renderer, camera, w, h) {
    const cw = Math.max(1, Math.ceil(w / 2)), ch = Math.max(1, Math.ceil(h / 2));
    if (!rt || rt.width !== cw || rt.height !== ch) {
      rt?.dispose();
      rt = new THREE.RenderTarget(cw, ch, { type: THREE.HalfFloatType, depthBuffer: false });
      rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter;
      cloudTexNode.value = rt.texture;
    }
    camera.updateMatrixWorld();
    u.cloudInvProj.value.copy(camera.projectionMatrixInverse);
    u.cloudCamWorld.value.copy(camera.matrixWorld);
    u.cloudCamPos.value.copy(camera.position);
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    quad.render(renderer);
    renderer.setRenderTarget(prev);
  }
  // the sky: clouds over the atmosphere color (display-linear)
  function overSky(skyCol) {
    const c = cloudTexNode.sample(screenUV);
    return skyCol.mul(c.a).add(c.rgb);
  }

  let noiseBuilt = false, wKey = '';
  function update(renderer, p, camera) {
    if (!noiseBuilt) { renderer.compute(noiseK); noiseBuilt = true; }
    // the camera in cloud space, on a coarse grid: the window re-centers rarely and always by whole texels, so the
    // content never swims and the passes run about once per 20 minutes of drift (and on param changes)
    const d = u.cloudDrift.value;
    const cx = Math.round((camera.position.x - d.x) / RECENTER) * RECENTER;
    const cz = Math.round((camera.position.z - d.y) / RECENTER) * RECENTER;
    const ox = cx - WSIZE / 2, oz = cz - WSIZE / 2;
    const k = [ox, oz, p.seed, p.cloudCover, p.cloudScale, p.cloudBase, p.cloudTop].join('|');
    if (k !== wKey) {
      wKey = k;
      u.weatherOrigin.value.set(ox, oz);
      renderer.compute(fieldK);
      renderer.compute(domeK);
      renderer.compute(blurK);
    }
  }
  function dispose() { weather.dispose(); fieldTex.dispose(); domeTex.dispose(); noise.dispose(); rt?.dispose(); qMat.dispose(); blank.dispose(); }
  // the cloud deck as seen in a mirror (water): the reflected ray meets the slab's lower third; there the weather map
  // says how much cloud, and the cloud takes the light of its base (horizon skylight and a little sun); cheap, no march
  function reflectAt(p, dir) {
    const up = max(dir.y, 0.02);
    const h = u.cloudBase.add(max(u.cloudTop.sub(u.cloudBase), 50).mul(0.3));
    const t = h.sub(p.y).div(up);
    const w = presence(p.xz.add(dir.xz.mul(t)));
    const cov = smoothstep(0, 0.12, w).mul(smoothstep(0.02, 0.08, dir.y)).mul(smoothstep(60000, 20000, t));
    const sp = skyAmbientSplit(u);
    const col = sp.low.mul(u.skyGain).mul(0.8).add(u.cloudSunTint.mul(2.9).mul(0.1));
    return { col, cov: cov.mul(min(w.mul(4), 1)) };
  }
  return {
    update, dispose, prerender, overSky, quad,
    shadow: (p) => shadowAt(vec3(p)),
    reflect: (p, dir) => reflectAt(vec3(p), dir),
  };
}
