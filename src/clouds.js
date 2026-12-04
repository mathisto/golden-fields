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
  uniform, normalize, screenUV, step, uniformArray, abs, sin, cos, atan, asin, attributeArray, ceil,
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
  // Each storm is a volume (docs/research/storms/02-rendering-storms.md 2.1, Nubis-style envelope eroded by billowy
  // noise) ray-marched once from the camera into an angular window, the impostor, and re-baked only when the view
  // or the sun moves (stormBakes below). The cloud pass samples it and lays the air, rain and lightning over it.
  const NLOBE = 16;
  // per storm k, four vec4 at 4k: A x, z, top (m), stage 0..1; B anvil direction x, z, tower radius (m), the towers'
  // reach across (m; 0 = off); C anvil length, anvil thickness, overshooting dome height, base (m); F lightning: the
  // point (index into u.stormBolt), 0, 0, intensity
  u.storm ??= uniformArray(Array.from({ length: 8 }, () => new THREE.Vector4()), 'vec4');
  // the towers' bubbles, NLOBE per storm: x, y, z offset from the center; radius (> 0 a column standing on the base)
  u.stormLobes ??= uniformArray(Array.from({ length: 2 * NLOBE }, () => new THREE.Vector4(0, -1e6, 0, 1)), 'vec4');
  u.stormSunTint ??= uniform(new THREE.Color(1, 1, 1));
  u.stormSunLow ??= uniform(new THREE.Color(1, 1, 1)); // the sun at the base relative to the tops
  // the impostor: 4 slots of IW x IH (storm k bakes into slot 2k or 2k + 1 and shows the other until done)
  // a refresh goes on over frames, each ray's march state kept in a storage buffer. A frame's cost is the latency of
  // its slowest ray, not the number of rays (a band of whole rays cost 2-7 ms however few its rows), so each frame
  // every REF_G-th row goes on for a budget of REF_COST (a step costs 1, a lit sample REF_LIT_COST: one lit sample
  // or 8 steps): median 0.22 ms, p99 0.91-0.94, max 1.0-1.3 at S2 with the light taps and the towers' union read from
  // the volume below (0.26 / 1.09 / 1.3 with the towers looped; 0.43 / 1.75 / 2.3 tapping the volume itself). REF_V visits finish every ray there (32 left 2% going); the
  // lightning's quarter-size bake follows in the second half, BOLT_G rows apart. A frame before them rebuilds the
  // storm's extinction volume. Then the slots swap (1025 frames, 17 s at 60 fps), matching a whole bake to 3/255
  const IW = 2048, IH = 1024, MAX_STEPS = 300, REF_G = 16, BOLT_G = 8, REF_COST = 8, REF_LIT_COST = 8, REF_V = 64;
  const REF_FRAMES = REF_G * REF_V, BOLT_AT = REF_FRAMES - BOLT_G * REF_V;
  const imp = new THREE.StorageTexture(IW, IH * 4);
  imp.format = THREE.RGBAFormat; imp.type = THREE.HalfFloatType;
  imp.minFilter = imp.magFilter = THREE.LinearFilter;
  imp.wrapS = imp.wrapT = THREE.ClampToEdgeWrapping;
  imp.generateMipmaps = false;
  // per slot: the window (azimuth from, to, elevation from, to; rad, azimuth relative to the frame's) and the frame
  // (bake camera x, y, z; the azimuth to the storm, atan2(x, z))
  u.stormWin ??= uniformArray(Array.from({ length: 4 }, () => new THREE.Vector4(0, 1, 0, 1)), 'vec4');
  u.stormFrame ??= uniformArray(Array.from({ length: 4 }, () => new THREE.Vector4()), 'vec4');
  u.stormShow ??= uniformArray([new THREE.Vector4(), new THREE.Vector4()], 'vec4'); // per storm: slot shown, ready
  u.stormBakeAt ??= uniform(new THREE.Vector4()); // the bake: storm, slot, first row
  // lightning: 4 fixed points per storm (x, z offset from the center, y absolute; storms.js), each flash at one of
  // them. Their light through the volume is baked beside the impostor at a quarter of its size, one point per channel
  // (a unit flash), and scaled by the flash at draw time
  u.stormBolt ??= uniformArray(Array.from({ length: 8 }, () => new THREE.Vector4(0, 5000, 0, 0)), 'vec4');
  const BW = IW / 4, BH = IH / 4, BOLT_GAIN = 25;
  const bolt = new THREE.StorageTexture(BW, BH * 4);
  bolt.format = THREE.RGBAFormat; bolt.type = THREE.HalfFloatType;
  bolt.minFilter = bolt.magFilter = THREE.LinearFilter;
  bolt.wrapS = bolt.wrapT = THREE.ClampToEdgeWrapping;
  bolt.generateMipmaps = false;
  // the storm's extinction volume (Frostbite / Hillaire 2016: the medium voxelized once, then every light tap reads it):
  // the big-billow density (lvl 0) x extinction on a VX x VY x VZ grid over the storm's box, w along the anvil, c
  // across, h up (~450 x 470 x 300 m at S2), the two storms stacked in z. One density evaluation per voxel, so it is
  // rebuilt whole at the start of every bake (~0.3 ms); the far sun taps, the sky taps, the rain's and the
  // lightning's taps read it instead of evaluating the volume (a lit sample went from 13 evaluations to 6)
  const VX = 192, VY = 128, VZ = 48;
  const vol = new THREE.Storage3DTexture(VX, VY, VZ * 2);
  vol.format = THREE.RGBAFormat; vol.type = THREE.HalfFloatType;
  vol.minFilter = vol.magFilter = THREE.LinearFilter;
  vol.wrapS = vol.wrapT = vol.wrapR = THREE.ClampToEdgeWrapping;
  vol.generateMipmaps = false;
  u.stormVol ??= uniformArray(Array.from({ length: 4 }, () => new THREE.Vector4(0, 1, 0, 1)), 'vec4'); // per storm: (w0, w1, c0, c1), (h0, h1, 0, 0) m

  const smin = (a, b, k) => { // polynomial smooth minimum (k in m)
    const h = clamp(float(0.5).add(b.sub(a).mul(0.5 / k)), 0, 1);
    return mix(b, a, h).sub(h.mul(float(1).sub(h)).mul(k));
  };
  const nt = (p, sc) => texture3D(noise, p.div(sc), 0).r; // the billowy (inverted Worley) fbm, sc m per tile
  // where (q, h) falls in storm k's volume: its texture coordinate, and whether it is inside the box
  function volAt(k, q, h) {
    const B = u.stormVol.element(k.mul(2)), H = u.stormVol.element(k.mul(2).add(1)), ad = u.storm.element(k.mul(4).add(1)).xy;
    const p = vec3(dot(q, ad).sub(B.x).div(B.y.sub(B.x)), dot(q, vec2(ad.y.negate(), ad.x)).sub(B.z).div(B.w.sub(B.z)), h.sub(H.x).div(H.y.sub(H.x)));
    const inside = min(min(p.x, p.y), p.z).greaterThanEqual(0).and(max(max(p.x, p.y), p.z).lessThanEqual(1));
    return { inside, uvw: vec3(p.x, p.y, clamp(p.z, 0.5 / VZ, 1 - 0.5 / VZ).add(float(k)).div(2)) };
  }
  // the storm's envelope at q (m from its center, horizontal) and height h: a signed distance (m, < 0 inside) of the
  // towers (the CPU bubbles swept down to the base as columns, smooth-unioned), the overshooting dome and the anvil (a
  // fan in plan: 0.9 R wide at the tower, opening downwind over Ld and closing in an arc at its tip, a short rounded
  // overhang upwind; a shelf in section: Th thick by the tower, thin only far downwind, flat top at the tropopause)
  // lobes: evaluate the towers (the volume's build); otherwise inside the volume's box their union is read from it
  // (it is smooth, a 900 m blend, so ~450 m voxels hold it to a few m) and only outside it are the lobes looped
  function stormEnv(k, S, q, h, lobes = false) {
    const sdTD = float(1e6).toVar();
    const towers = () => {
      Loop({ start: int(0), end: int(NLOBE), type: 'int', name: 'li' }, ({ li }) => {
        const bl = u.stormLobes.element(k.mul(NLOBE).add(li));
        const col = bl.w.greaterThan(0), rw = abs(bl.w);
        const cy = select(col, clamp(h, S.base.add(300), bl.y), bl.y);
        const rr = select(col, rw.mul(mix(float(0.72), float(1), smoothstep(S.base, bl.y, h))), rw);
        const o = q.sub(bl.xz);
        sdTD.assign(smin(sdTD, length(vec3(o.x, h.sub(cy), o.y)).sub(rr), 900));
      });
      const tl = u.stormLobes.element(k.mul(NLOBE).add(7)); // the updraft's top bubble
      const rd = S.R.mul(0.45);
      const oD = q.sub(tl.xz);
      const sdD = select(S.dome.greaterThan(50), length(vec3(oD.x, h.sub(S.top.add(S.dome).sub(rd)), oD.y)).sub(rd), float(1e6));
      sdTD.assign(smin(sdTD, sdD, 400));
    };
    if (lobes) towers();
    else {
      const v = volAt(k, q, h);
      If(v.inside, () => { sdTD.assign(texture3D(vol, v.uvw, 0).g); }).Else(towers);
    }
    const w = dot(q, S.ad), c = dot(q, vec2(S.ad.y.negate(), S.ad.x));
    const s = w.div(S.Ld), h0 = S.R.mul(0.9);
    const sp = max(s, 0), s2 = sp.mul(sp);
    const hw = h0.add(S.Ld.mul(0.35).mul(sqrt(sp.add(0.02)).sub(0.1414))).mul(sqrt(max(float(1).sub(s2.mul(s2)), 0)));
    const thick = S.Th.mul(max(float(1).sub(s2), 0).pow(0.8).mul(0.85).add(0.15));
    const yTop = S.top.add(200).sub(s2.mul(500));
    // a rounded box: the upwind end (0.7 R past the tower's axis) a half-round of the anvil's thickness in section
    // and in plan, so it reads as a billowing mass, never a cut
    const rr = min(thick.mul(0.5), h0).mul(0.95);
    const qv = vec3(abs(c).sub(hw), abs(h.sub(yTop.sub(thick.mul(0.5)))).sub(thick.mul(0.5)), max(S.R.mul(-0.7).sub(w), w.sub(S.Ld))).add(rr);
    const dA = length(max(qv, vec3(0))).add(min(max(qv.x, max(qv.y, qv.z)), 0)).sub(rr);
    const sdA = select(S.Th.greaterThan(800), dA, float(1e6)); // no anvil on a young tower
    const yBot = yTop.sub(thick);
    // the rain under the base, downwind of the updraft, trailing back as it falls (its bounds, for the march's skip)
    const cR = S.ad.mul(S.R.mul(0.45).sub(max(S.base.sub(h), 0).mul(0.6)));
    const sdR = select(S.stage.greaterThan(0.2), max(length(q.sub(cR)).sub(S.R.mul(1.2)), h.sub(S.base.add(100))), float(1e6));
    return { sd: max(smin(sdTD, sdA, 1200), S.base.sub(h)), sdT: sdTD, sdA, s, w, c, hw, yTop, yBot, cR, sdR };
  }
  const stormParams = (k) => {
    const A = u.storm.element(k.mul(4)), B = u.storm.element(k.mul(4).add(1)), C = u.storm.element(k.mul(4).add(2));
    return { A, B, C, ctr: A.xy, top: A.z, stage: A.w, ad: vec2(B.x, B.y), R: B.z, reach: B.w, Ld: max(C.x, 1), Th: C.y, dome: C.z, base: C.w };
  };
  // density and extinction at a point with envelope e: towers eroded into cauliflower by billows ~3 km, 1.2 km and
  // 450 m across (a noise tile holds 4, 8 and 16 cells, so the tiles are 12, 5 and 1.8 km); the anvil by fibers
  // stretched along the wind (softer, thinner, see-through at its tip), but small lumps on its underside (fibers there
  // streak when lit from below at dusk); the anvil's root over the updraft keeps the towers' billows. lvl 0: the big
  // octave only (the far light taps); 1: all the billows (the near taps); 2 (the view ray): also the ragged base, scud
  // and rain
  const SIG_R = 0.0012; // rain's extinction (1/m): a shaft ~7 km across has an optical depth of ~5 at its core
  // the rain's density before its streaks: 2-3 shafts of differing weight with edges ~1 km wide (a Gaussian left a
  // haze with no edge) under the base around cR, the edges ending above the ground (virga)
  function rainCore(S, q, h, cR) {
    const rN = length(q.sub(cR)).div(S.R.mul(0.6));
    const bands = clamp(nt(vec3(q.x, 0, q.y).add(vec3(S.ctr.x, 0, S.ctr.y).mul(0.37)), S.R.mul(2)).mul(3).sub(0.9), 0, 1);
    return smoothstep(1.15, 0.8, rN).mul(mix(float(0.15), float(1), bands))
      .mul(smoothstep(S.base.add(100), S.base.sub(300), h)).mul(smoothstep(0, rN.mul(rN).mul(900).add(200), h)).mul(smoothstep(0.4, 0.8, S.stage));
  }
  function stormDensity(k, S, q, h, e, lvl) {
    const p3 = vec3(q.x, h, q.y).add(vec3(S.ctr.x, 0, S.ctr.y).mul(0.37));
    const n1 = nt(p3, 12000);
    const wA = smoothstep(-500, 500, e.sdT.sub(e.sdA));
    const tl = u.stormLobes.element(k.mul(NLOBE).add(7));
    const oR = q.sub(tl.xz).div(S.R.mul(1.3));
    const wF = wA.mul(float(1).sub(exp(dot(oR, oR).negate()).mul(0.85))).mul(smoothstep(0.05, 0.3, e.s)); // the anvil's fibers, not at its root
    let dT = n1.sub(0.45).mul(2200), dF = float(0), pouch = float(1e6), pn = vec3(0, -1, 0), base = S.base, scud = float(0), densR = float(0), near = float(1e6);
    if (lvl > 0) {
      const n2 = nt(p3.add(vec3(1300, 700, 2100)), 5000), n3 = nt(p3.add(vec3(410, 20, 90)), 1800);
      dT = dT.add(n2.sub(0.45).mul(1100)).add(n3.sub(0.45).mul(300));
      const na = nt(vec3(e.w.mul(0.3), h.mul(1.3), e.c).add(p3.mul(0.01)), 8000);
      const bot = smoothstep(e.yBot.add(900), e.yBot.add(150), h);
      dF = mix(na.sub(0.45).mul(500).add(n2.sub(0.45).mul(150)), n3.sub(0.45).mul(110), bot);
      // within ~3 km of the anvil's sides the fibers reach 3x as far (its side seen from below was a smooth ruled arc)
      const wE = smoothstep(-3000, 0, abs(e.c).sub(e.hw)).mul(smoothstep(0.1, 0.4, e.s));
      // and the edge runs out in streaks ~12x longer along the wind than across (cirrus fibers, not scallops)
      dF = dF.mul(float(1).add(wE.mul(2))).add(nt(vec3(e.w.mul(0.08), h.mul(0.6), e.c), 2500).sub(0.45).mul(1400).mul(wE));
      // mammatus: pouches hanging 0.9 of their radius below a mature anvil's underside, from the tower to mid-anvil,
      // in 70% of 3 km cells (hashed place and size, never reaching into the next cell; on the detailed surface only)
      const P = 3000, cell = vec2(floor(e.w.div(P)), floor(e.c.div(P)));
      const hm = (o) => fract(sin(dot(cell.add(o), vec2(127.1, 311.7))).mul(43758.5453));
      const rp = mix(float(0.17), float(0.32), hm(41.7)).mul(P);
      const wM = smoothstep(-0.05, 0.08, e.s).mul(smoothstep(0.55, 0.3, e.s)).mul(smoothstep(0.9, 0.55, abs(e.c).div(max(e.hw, 1))))
        .mul(smoothstep(0.6, 0.9, S.stage)).mul(step(800, S.Th)).mul(step(hm(63.1), 0.7));
      const om = vec3(e.w.sub(cell.x.add(mix(float(0.35), float(0.65), hm(0))).mul(P)), h.sub(e.yBot.add(rp.mul(0.1))),
        e.c.sub(cell.y.add(mix(float(0.35), float(0.65), hm(17.3))).mul(P)));
      pouch = select(wM.greaterThan(0.02), length(om).sub(rp.mul(wM)), float(1e6));
      // its normal, in the world (w along the anvil, c across)
      pn = normalize(vec3(S.ad.x.mul(om.x).sub(S.ad.y.mul(om.z)), om.y, S.ad.y.mul(om.x).add(S.ad.x.mul(om.z))));
    }
    if (lvl > 1) {
      const n2 = nt(p3.add(vec3(1300, 700, 2100)), 5000), n3 = nt(p3.add(vec3(410, 20, 90)), 1800); // (the same taps)
      base = S.base.add(n3.sub(0.45).mul(500)).add(n2.sub(0.45).mul(250)); // ragged, not ruler-flat
      // scud: ragged fragments 100-900 m under the base on the inflow (upwind) side of the updraft
      const rs = length(vec2(e.w.add(S.R.mul(0.45)), e.c)).div(S.R.mul(0.85));
      const wS = smoothstep(1, 0.6, rs).mul(smoothstep(S.base.sub(800), S.base.sub(550), h))
        .mul(smoothstep(S.base.sub(50), S.base.sub(350), h)).mul(smoothstep(0.5, 0.8, S.stage));
      const nS = nt(p3.add(vec3(700, 50, 300)), 2400).mul(0.6).add(n3.mul(0.4));
      scud = clamp(nS.sub(0.68).mul(5), 0, 1).mul(wS).mul(0.5); // thin wisps
      near = select(wS.greaterThan(0.01), float(0), near);
      // rain: its shafts streaked down at two scales (~1 km and ~350 m)
      const streak = clamp(nt(vec3(q.x, h.mul(0.08), q.y), 4000).mul(1.6).sub(0.3).add(nt(vec3(q.x, h.mul(0.05), q.y), 1400).sub(0.45).mul(1.5)), 0, 1);
      densR = rainCore(S, q, h, e.cR).mul(mix(float(0.2), float(1), streak));
    }
    const dB = e.sd.sub(mix(dT, dF, wF)), wP = smoothstep(-300, 700, dB.sub(pouch)); // wP: a pouch's surface, fading into the underside
    const dD = max(smin(dB, pouch, 700), base.sub(h)); // the pouches flow out of the underside
    const dens = max(clamp(dD.negate().div(mix(mix(float(160), float(350), wF), float(450), wP)), 0, 1) // soft pouches
      .mul(mix(float(1), float(0.25), smoothstep(0.55, 1, e.s).mul(wA))), scud); // the tip thins
    return { dens, dD, densR, near: min(dD, near), sig: mix(float(0.03), float(0.01), wA), wA, wP, pn };
  }
  // the extinction (1/m) at (q, h) from storm k's volume; none outside its box
  function volExt(k, q, h) {
    const v = volAt(k, q, h);
    return select(v.inside, texture3D(vol, v.uvw, 0).r, float(0));
  }
  const volK = Fn(() => {
    const k = int(u.stormBakeAt.x), i = instanceIndex;
    const x = int(i.mod(uint(VX))), y = int(i.div(uint(VX)).mod(uint(VY))), z = int(i.div(uint(VX * VY)));
    const B = u.stormVol.element(k.mul(2)), H = u.stormVol.element(k.mul(2).add(1));
    const S = stormParams(k);
    const w = mix(B.x, B.y, float(x).add(0.5).div(VX)), c = mix(B.z, B.w, float(y).add(0.5).div(VY)), h = mix(H.x, H.y, float(z).add(0.5).div(VZ));
    const q = S.ad.mul(w).add(vec2(S.ad.y.negate(), S.ad.x).mul(c));
    const e = stormEnv(k, S, q, h, true), d = stormDensity(k, S, q, h, e, 0);
    textureStore(vol, ivec3(x, y, z.add(k.mul(VZ))), vec4(d.dens.mul(d.sig), clamp(e.sdT, -30000, 30000), 0, 1)); // g: the towers' union (half float)
  })().compute(VX * VY * VZ).setName('storms.volume');
  // the storm's shadow on the air and the ground (docs/research/storms/04-storm-rays.md, section 3): per storm, a map
  // seen from the sun, SW x SH over the rectangle its box covers across the sun ray, holding the optical depth of the
  // ray through the volume and the rain under it (R) and the sun-axis depth of its first and last cloud or rain (G, B;
  // 0 where it misses). The rain is not in the volume: its shafts' mean extinction is added on the way. A point
  // anti-sunward of the first cloud is in the whole shadow, one sunward of the last in none, between them a ramp.
  // Rebuilt after the volume and when the sun moves 0.1 deg. Per storm, 4 vec4 at 4k: A (across the sun, horizontal)
  // and the map's a from; B (across the sun, up) and a to; S (toward the sun) and b from; b to, ready
  const SW = 512, SH = 256;
  const smap = new THREE.StorageTexture(SW, SH * 2);
  smap.format = THREE.RGBAFormat; smap.type = THREE.HalfFloatType;
  smap.minFilter = smap.magFilter = THREE.LinearFilter;
  smap.wrapS = smap.wrapT = THREE.ClampToEdgeWrapping;
  smap.generateMipmaps = false;
  u.stormSun ??= uniformArray(Array.from({ length: 8 }, () => new THREE.Vector4()), 'vec4');
  const sunMapK = Fn(() => {
    const k = int(u.stormBakeAt.x), i = instanceIndex;
    const x = int(i.mod(uint(SW))), y = int(i.div(uint(SW)));
    const e0 = u.stormSun.element(k.mul(4)), e1 = u.stormSun.element(k.mul(4).add(1)), e2 = u.stormSun.element(k.mul(4).add(2)), e3 = u.stormSun.element(k.mul(4).add(3));
    const a = mix(e0.w, e1.w, float(x).add(0.5).div(SW)), b = mix(e2.w, e3.x, float(y).add(0.5).div(SH));
    const P0 = e0.xyz.mul(a).add(e1.xyz.mul(b)), D = e2.xyz; // the sun ray P0 + D s, storm-local (x, height, z)
    // clip it to the volume's box (w along the anvil, c across, h up), down to the ground for the rain
    const B = u.stormVol.element(k.mul(2)), H = u.stormVol.element(k.mul(2).add(1)), ad = u.storm.element(k.mul(4).add(1)).xy;
    const pr = vec2(ad.y.negate(), ad.x), S = stormParams(k);
    const s0 = float(-1e7).toVar(), s1 = float(1e7).toVar();
    for (const [o, d, lo, hi] of [[dot(P0.xz, ad), dot(D.xz, ad), B.x, B.y], [dot(P0.xz, pr), dot(D.xz, pr), B.z, B.w], [P0.y, D.y, float(0), H.y]]) {
      const dd = select(abs(d).lessThan(1e-6), float(1e-6), d);
      const t1 = lo.sub(o).div(dd), t2 = hi.sub(o).div(dd);
      s0.assign(max(s0, min(t1, t2))); s1.assign(min(s1, max(t1, t2)));
    }
    const tau = float(0).toVar(), fr = float(1e7).toVar(), bk = float(-1e7).toVar();
    If(s1.greaterThan(s0), () => {
      const n = clamp(ceil(s1.sub(s0).div(450)), 1, 256), ds = s1.sub(s0).div(n);
      Loop(256, ({ i: j }) => {
        If(float(j).greaterThanEqual(n), () => { Break(); });
        const sj = s0.add(float(j).add(0.5).mul(ds)), P = P0.add(D.mul(sj));
        const cR = S.ad.mul(S.R.mul(0.45).sub(max(S.base.sub(P.y), 0).mul(0.6))); // as stormEnv slants it
        const ex = volExt(k, P.xz, P.y).add(select(P.y.lessThan(S.base.add(100)), rainCore(S, P.xz, P.y, cR).mul(SIG_R * 0.6), float(0)));
        tau.addAssign(ex.mul(ds));
        If(ex.greaterThan(1e-4), () => { fr.assign(min(fr, sj)); bk.assign(max(bk, sj)); });
      });
    });
    const hit = bk.greaterThan(fr);
    textureStore(smap, ivec2(x, y.add(k.mul(SH))), vec4(min(tau, 30), select(hit, clamp(fr, -6e4, 6e4), 0), select(hit, clamp(bk, -6e4, 6e4), 0), 1));
  })().compute(SW * SH).setName('storms.sunMap');
  // the optical depth toward the sun from storm k at P (storm-local: x, height, z); 0 off its map
  function stormSunTau(k, P) { // k: a number (the cloud pass's loop) or a node (a bake kernel's storm)
    const k4 = int(k).mul(4);
    const e0 = u.stormSun.element(k4), e1 = u.stormSun.element(k4.add(1)), e2 = u.stormSun.element(k4.add(2)), e3 = u.stormSun.element(k4.add(3));
    const a = dot(P, e0.xyz), b = dot(P, e1.xyz), sp = dot(P, e2.xyz);
    const uv = vec2(a.sub(e0.w).div(e1.w.sub(e0.w)), b.sub(e2.w).div(e3.x.sub(e2.w)));
    const inside = min(uv.x, uv.y).greaterThan(0).and(max(uv.x, uv.y).lessThan(1));
    const m = texture(smap, vec2(uv.x, clamp(uv.y, 0.5 / SH, 1 - 0.5 / SH).add(float(k)).div(2)), 0);
    const tau = select(sp.lessThanEqual(m.g), m.r, select(sp.greaterThanEqual(m.b), float(0), m.r.mul(m.b.sub(sp)).div(max(m.b.sub(m.g), 1))));
    return select(inside, tau, float(0));
  }
  // optical depth toward the sun from (q, h): doubling taps from 100 m; the near `fine` of them see all the billows
  // (the coarse one alone left dark blotches on sunlit faces), the far ones reach 25 km and catch the storm's shadow
  // (not when `short`: the anvil, with nothing above it to shade it), read from the volume. The far ones go from hFar: a pouch's from just
  // under the anvil (from its own height they crossed the sheet's skin at one height: a hard line across every pouch)
  function sunTau(k, S, q, h, taps, fine, short, hFar = h) {
    const tau = float(0).toVar();
    for (let j = 0; j < taps; j++) {
      const seg = 100 * 2 ** j, ls = seg * 1.5 - 50; // the middle of the tap's segment: 100, 250, 550, ...
      If(j < 6 ? tau.lessThan(40) : tau.lessThan(40).and(short.not()), () => {
        const ql = q.add(u.sunDir.xz.mul(ls)), hl = (j < fine ? h : hFar).add(u.sunDir.y.mul(ls));
        if (j < fine) {
          const dl = stormDensity(k, S, ql, hl, stormEnv(k, S, ql, hl), 1);
          tau.addAssign(dl.dens.mul(dl.sig).mul(seg));
        } else tau.addAssign(volExt(k, ql, hl).mul(seg)); // the far ones from the volume
      });
    }
    return tau;
  }
  // one bake kernel: march the volume from the bake camera along each texel's direction (W x H per slot), calling
  // sample() at every sample with extinction, and store() at the end. With st, the resumable refresh: each frame
  // (u.stormBakeAt.z) every st.G-th row goes on from its state (t, T, accumulator) in st.A, st.B for a budget of
  // REF_COST, saves it back and stores what it has so far; a ray's first visit starts it
  function bakeKernel(W, H, sample, store, st) {
    return Fn(() => {
      const k = int(u.stormBakeAt.x), slot = int(u.stormBakeAt.y);
      // a refresh frame dispatches only its rows: every st.G-th, offset by the frame
      const frame = int(u.stormBakeAt.z);
      const ix = int(instanceIndex.mod(uint(W))), row = int(instanceIndex.div(uint(W)));
      const iy = st ? row.mul(st.G).add(frame.mod(st.G)) : row, id = iy.mul(W).add(ix);
      const run = () => {
        const Wn = u.stormWin.element(slot), Fr = u.stormFrame.element(slot);
        const az = mix(Wn.x, Wn.y, float(ix).add(0.5).div(W)).add(Fr.w), el = mix(Wn.z, Wn.w, float(iy).add(0.5).div(H));
        const dir = vec3(sin(az).mul(cos(el)), sin(el), cos(az).mul(cos(el)));
        const O = Fr.xyz;
        const S = stormParams(k);
        // the ray inside the storm's cylinder (the anvil's length or the towers' reach) and below its top
        const Rb = max(S.Ld.mul(1.1).add(S.R).add(3000), S.reach.add(2000));
        const oc = O.xz.sub(S.ctr), dl = dir.xz;
        const qa = max(dot(dl, dl), 1e-8), qb = dot(oc, dl), qc = dot(oc, oc).sub(Rb.mul(Rb));
        const disc = qb.mul(qb).sub(qa.mul(qc));
        const sq = sqrt(max(disc, 0));
        const t0 = max(qb.negate().sub(sq).div(qa), 0);
        const ceil = S.top.add(S.dome).add(2500);
        const t1 = select(disc.greaterThan(0), min(qb.negate().add(sq).div(qa), select(dir.y.greaterThan(0.001), tFor(O.y, dir.y, ceil), float(1e7))), float(-1));
        // each texel's ray starts a hashed fraction of a step in and moves in whole steps, so where it meets the skin
        // is grain, not rings of equal depth (jittering each step instead split the GPU's lanes: +65%)
        const jit = fract(sin(dot(vec2(float(ix), float(iy)), vec2(12.9898, 78.233))).mul(43758.5453));
        const tS = t0.add(clamp(t0.mul(0.0025), 50, 250).mul(jit));
        const sA = st?.A.element(id), sB = st?.B.element(id), begin = frame.lessThan(st?.G ?? 0);
        const t = (st ? select(begin, tS, sA.x) : tS).toVar();
        const T = (st ? select(begin, float(1), sA.y) : float(1)).toVar();
        const cost = int(0).toVar(); // a refresh visit's budget spent: a step costs 1, a lit sample REF_LIT_COST
        const ctx = { k, S, dir, T };
        sample.init(ctx, st ? select(begin, vec4(0), vec4(sA.z, sA.w, sB.x, sB.y)) : vec4(0));
        Loop({ start: int(0), end: int(st ? REF_COST : MAX_STEPS), type: 'int', name: 'mi' }, () => {
          If(t.greaterThan(t1).or(T.lessThan(0.01)).or(st ? cost.greaterThanEqual(REF_COST) : false), () => { Break(); });
          if (st) cost.addAssign(1);
          const P = O.add(dir.mul(t));
          const h = heightAt(O.y, dir.y, t);
          const q = P.xz.sub(S.ctr);
          const e = stormEnv(k, S, q, h);
          const dt = clamp(t.mul(0.0025), 50, 250);
          const sdAll = min(e.sd, e.sdR);
          If(sdAll.greaterThan(2200), () => {
            t.addAssign(max(floor(sdAll.sub(2100).div(dt)), 1).mul(dt)); // beyond the billows' reach (0.55 x 3.6 km): skip
          }).Else(() => {
            const d = stormDensity(k, S, q, h, e, 2);
            const ext = d.dens.mul(d.sig).add(d.densR.mul(SIG_R));
            If(ext.greaterThan(1e-6), () => {
              // the anvil's thin sheet: double steps; rain alone: long steps
              const step = select(d.dens.greaterThan(0.001), dt.mul(select(d.wA.greaterThan(0.5).and(d.dens.lessThan(0.5)), float(2), float(1))), max(floor(float(300).div(dt)), 1).mul(dt));
              const Ts = exp(ext.mul(step).negate());
              sample({ ...ctx, q, h, e, d, ext, wgt: float(1).sub(Ts).mul(T) }); // Frostbite: (S - S Ts) / sigma, S = sigma X
              T.mulAssign(Ts);
              t.addAssign(step);
              if (st) cost.addAssign(REF_LIT_COST - 1);
            }).Else(() => {
              t.addAssign(max(floor(min(d.near, e.sdR).mul(0.5).div(dt)), 1).mul(dt)); // outside the billows: half the distance is safe
            });
          });
        });
        if (st) {
          const a = sample.pack(ctx);
          sA.assign(vec4(select(t.greaterThan(t1).or(T.lessThan(0.01)), float(1e9), t), T, a.x, a.y)); sB.assign(vec2(a.z, a.w)); // 1e9: done
        }
        store(ctx, ix, iy, slot);
      };
      if (st) If(frame.lessThan(st.G).or(st.A.element(id).x.lessThan(1e8)), run); // finished rays are left alone
      else run();
    });
  }
  // the impostor. Light per sample: optical depth toward the sun over 8 doubling taps, multiple scattering as 3 octaves
  // (Wrenninge: a = b = c = 1/2) plus a diffuse term, two-lobe phase; skylight by height dimmed by the cloud above (2
  // taps up), by depth and by the billows beside it (2 taps across the view and 1 up: crevices darker, so billows read
  // in shadow too); under the anvil, the daylight through it (dimmer where it is thick, by the tower) and the ground's
  // light, shaded by it; the sun reddened at the base at sunset and gone below the Earth's shadow after it. Rain: the
  // sun from the sun map (storm and rain between), the base above it, the same octaves (bright when backlit). Stores the light (premultiplied) and the
  // transmittance, without the air in front (applied per pixel when drawn)
  const impSample = (c) => {
    const { k, S, dir, q, h, e, d } = c;
    const sp = skyAmbientSplit(u);
    const amb = { top: sp.top.mul(u.skyGain), low: sp.low.mul(u.skyGain) };
    const sunCol = u.stormSunTint.mul(2.9);
    const cosT = dot(dir, u.sunDir);
    const ph = [0, 1, 2].map((i) => mix(hg(-0.2 * 0.5 ** i, cosT), hg(0.7 * 0.5 ** i, cosT), 0.7).mul(4 * PI));
    const hf = clamp(h.sub(S.base).div(S.top.sub(S.base)), 0, 1);
    const sunC = sunCol.mul(mix(vec3(u.stormSunLow), vec3(1), smoothstep(0.05, 0.75, hf)))
      // below the Earth's shadow after sunset: it climbs R dep^2 / 2 (plus ~1 km of air too thick to pass the
      // grazing sun), so at -2 deg only the tops above ~5 km stay lit
      .mul(smoothstep(-600, 900, h.sub(max(u.sunDir.y.negate(), 0).pow(2).mul(R_EARTH / 2)).sub(min(max(u.sunDir.y.negate(), 0).mul(100), 1).mul(1200))));
    const gnd = sunCol.mul(vec3(u.stormSunLow)).mul(max(u.sunDir.y, 0).mul(0.12)).add(amb.top.mul(0.1)).mul(vec3(1, 0.95, 0.8));
    const X = vec3(0).toVar();
    If(d.dens.greaterThan(0.001), () => {
      const inAnvil = d.wA.greaterThan(0.5);
      const tau = sunTau(k, S, q, h, 8, 3, inAnvil, mix(h, e.yBot.sub(300), d.wP));
      const ms = ph[0].mul(exp(tau.negate())).add(ph[1].mul(exp(tau.mul(-0.5))).mul(0.5)).add(ph[2].mul(exp(tau.mul(-0.25))).mul(0.25))
        .add(exp(tau.mul(-0.06)).mul(0.35)); // and the light diffused deep into the body (higher octaves)
      const tauUp = float(0).toVar();
      const hU = mix(h, max(h, e.yBot), d.wP); // a pouch's sky is the anvil over it (its bottom is no window to the sky)
      for (const [lu, sg] of [[400, 800], [1600, 1600]]) {
        tauUp.addAssign(volExt(k, q, hU.add(lu)).mul(sg));
      }
      const sky = exp(tauUp.mul(-0.4));
      // the billows beside: 300 m either way across the view, and up (down on the anvil's underside, so the gaps
      // between the mammatus darken), on the full surface
      const rg = normalize(vec2(dir.z, dir.x.negate())).mul(300);
      const yv = select(d.wA.greaterThan(0.5).and(h.lessThan(e.yBot.add(400))), float(-300), float(300));
      // (not inside the anvil's sheet, smooth and seen mostly from afar: the taps there were the bake's slowest rays)
      const nb = float(0).toVar();
      If(inAnvil.not().or(h.lessThan(e.yBot.add(600))), () => {
        for (const [o, y] of [[rg, float(0)], [rg.negate(), float(0)], [vec2(0), yv]]) {
          const da = stormDensity(k, S, q.add(o), h.add(y), stormEnv(k, S, q.add(o), h.add(y)), 1);
          nb.addAssign(da.dens);
        }
      });
      const ao = exp(nb.mul(-0.9));
      const occ = mix(float(0.2), float(1), smoothstep(-2500, 0, d.dD)).mul(mix(float(0.3), float(1), ao));
      // under the anvil: the daylight through it and the ground's light, both dimmer where it is thick, and the
      // horizon's light, half hidden by the tower close to it
      const thru = d.wA.mul(exp(max(e.yTop.sub(max(h, e.yBot)), 0).mul(-0.0009))); // (a pouch's bottom no darker)
      const byTower = mix(float(1), mix(float(0.45), float(1), smoothstep(0, 0.4, e.s)), d.wA);
      const ambC = mix(amb.low.mul(0.45).mul(byTower), amb.top.mul(0.9), hf.mul(sky)).mul(occ).mul(mix(float(0.35), float(1), sky))
        .add(amb.top.mul(0.7).mul(thru).mul(mix(float(0.5), float(1), ao)))
        .add(gnd.mul(mix(float(1).sub(hf).mul(0.6), float(0.6), float(1).sub(sky))).mul(mix(float(1), mix(float(0.4), float(1), thru.div(max(d.wA, 0.01))), d.wA)).mul(mix(float(0.5), float(1), ao)));
      // a pouch: the light diffused under the anvil and from below lights its bottom more than its flanks, so by day
      // they read as soft lumps
      const pF = mix(float(1), mix(float(0.3), float(1.25), smoothstep(0.3, -0.9, d.pn.y)), d.wP);
      X.assign(sunC.mul(ms).mul(0.25).add(ambC).mul(pF));
    }).Else(() => { // rain alone
      // the sun through the storm and the rain between, from the sun map (the volume holds no rain: two taps of it
      // lit every drop as if the shaft toward the sun were clear, a blown-out white slab when backlit), and multiple
      // scattering as the cloud's octaves: deep in a thick shaft the forward glow spreads and dims
      const tr = stormSunTau(k, vec3(q.x, h, q.y));
      const msR = ph[0].mul(exp(tr.negate())).add(ph[1].mul(exp(tr.mul(-0.5))).mul(0.5)).add(ph[2].mul(exp(tr.mul(-0.25))).mul(0.25));
      const sky = exp(volExt(k, q, max(h.add(1500), S.base.add(500))).mul(-800));
      X.assign(sunC.mul(msR).mul(0.25)
        .add(amb.low.mul(0.25).mul(mix(float(0.3), float(1), sky))).add(gnd.mul(0.2))); // the ground under it is shaded
    });
    c.L.addAssign(X.mul(c.wgt));
  };
  impSample.init = (c, a) => { c.L = a.xyz.toVar(); };
  impSample.pack = (c) => vec4(c.L, 0);
  const impStore = (c, ix, iy, slot) => textureStore(imp, ivec2(ix, iy.add(slot.mul(IH))), vec4(c.L, c.T));
  // a unit flash at each of the 4 points: what reaches a sample through the cloud between (diffusion through an
  // optically thick, forward-scattering medium, ~1 / (1 + 0.75 (1 - g) tau) with g 0.85, 3 taps) and the distance
  const boltSample = (c) => {
    const { k, S, q, h, d } = c;
    If(d.dens.greaterThan(0.001), () => { // the cloud only (the rain's share is small)
      const E = [];
      for (let j = 0; j < 4; j++) {
        const bp = u.stormBolt.element(k.mul(4).add(j));
        const v = vec3(bp.x.sub(q.x), bp.y.sub(h), bp.z.sub(q.y)), r = length(v);
        let tau = float(0);
        for (const f of [0.2, 0.6, 0.92]) { // the last close to the flash: its light must first leave its own cloud
          tau = tau.add(volExt(k, q.add(v.xz.mul(f)), h.add(v.y.mul(f))));
        }
        E.push(float(1).div(tau.mul(r).mul(0.11 / 3).add(1)).div(r.mul(r).div(2500 * 2500).add(1)));
      }
      c.B.addAssign(vec4(...E).mul(c.wgt));
    });
  };
  boltSample.init = (c, a) => { c.B = a.toVar(); };
  boltSample.pack = (c) => c.B;
  const boltStore = (c, ix, iy, slot) => textureStore(bolt, ivec2(ix, iy.add(slot.mul(BH))), c.B);
  const bakeFull = bakeKernel(IW, IH, impSample, impStore)().compute(IW * IH).setName('storms.bake');
  const boltFull = bakeKernel(BW, BH, boltSample, boltStore)().compute(BW * BH).setName('storms.bolt');
  const stImp = { A: attributeArray(IW * IH, 'vec4'), B: attributeArray(IW * IH, 'vec2'), G: REF_G }; // 48 MB: one refresh at a time
  const stBolt = { A: attributeArray(BW * BH, 'vec4'), B: attributeArray(BW * BH, 'vec2'), G: BOLT_G };
  const refImp = bakeKernel(IW, IH, impSample, impStore, stImp)().compute((IW * IH) / REF_G).setName('storms.refresh');
  const refBolt = bakeKernel(BW, BH, boltSample, boltStore, stBolt)().compute((BW * BH) / BOLT_G).setName('storms.boltRefresh');

  // when to bake (CPU): a view that moved a lot (a new storm, a jump of the camera or the clock: shots, benches) bakes
  // the whole window at once; small drifts (the camera driving, the sun sinking, the storm growing) refresh it into
  // the other slot over REF_FRAMES frames, one storm at a time, and swap when done
  const bk = [{ ready: false, slot: 0, key: null }, { ready: false, slot: 2, key: null }];
  let ref = null; // the refresh under way: { k, back, next, frame }
  const wrapPi = (x) => x - 2 * Math.PI * Math.floor((x + Math.PI) / (2 * Math.PI));
  function stormPts(k) { // points around storm k's volume (x, z from its center; height), the billows' reach out
    const S = u.storm.array, A = S[4 * k], B = S[4 * k + 1], C = S[4 * k + 2], Lb = u.stormLobes.array;
    const R = B.z, Ld = Math.max(C.x, 1), Th = C.y, dome = C.z, top = A.z, ad = [B.x, B.y], pr = [-B.y, B.x];
    const M = 1800; // the billows' reach past the envelope
    const pts = [];
    for (let i = 0; i < NLOBE; i++) {
      const l = Lb[NLOBE * k + i];
      if (l.y < -1e5) continue;
      const r = Math.abs(l.w) + M;
      for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) pts.push([l.x + dx, l.z + dz, 0], [l.x + dx, l.z + dz, l.y + r]);
    }
    pts.push([0, 0, top + dome + M]);
    if (Th > 800) {
      const sUp = (0.7 * R) / Ld, h0 = 0.9 * R;
      for (const s of [-sUp, 0, 0.25, 0.5, 0.75, 1]) {
        const hw = (s < 0 ? h0 : h0 + 0.35 * Ld * Math.sqrt(s)) + M, w = s * Ld + Math.sign(s) * M;
        for (const c of [-hw, hw]) for (const y of [top + 200 + M, top - Th - M, 0]) pts.push([ad[0] * w + pr[0] * c, ad[1] * w + pr[1] * c, y]);
      }
    }
    return pts;
  }
  // the volume's box around storm k (w along the anvil, c across; from its base, where the big billows start, to the
  // march's ceiling)
  function setVolBox(k) {
    const S = u.storm.array, A = S[4 * k], B = S[4 * k + 1], C = S[4 * k + 2];
    let w0 = Infinity, w1 = -Infinity, c0 = Infinity, c1 = -Infinity;
    for (const [px, pz] of stormPts(k)) {
      const w = px * B.x + pz * B.y, c = -px * B.y + pz * B.x;
      w0 = Math.min(w0, w); w1 = Math.max(w1, w); c0 = Math.min(c0, c); c1 = Math.max(c1, c);
    }
    u.stormVol.array[2 * k].set(w0, w1, c0, c1);
    u.stormVol.array[2 * k + 1].set(C.w, A.z + C.z + 2500, 0, 0);
  }
  function stormView(k, cam) { // the window around storm k as seen from cam, and the numbers a bake depends on
    const A = u.storm.array[4 * k];
    const az0 = Math.atan2(A.x - cam.x, A.y - cam.z);
    const pts = stormPts(k);
    let a0 = Infinity, a1 = -Infinity, e0 = Infinity, e1 = -Infinity;
    for (const [px, pz, py] of pts) {
      const X = A.x + px - cam.x, Z = A.y + pz - cam.z, d = Math.max(Math.hypot(X, Z), 1);
      const a = wrapPi(Math.atan2(X, Z) - az0), e = Math.atan2(py - cam.y - (d * d) / (2 * R_EARTH), d);
      a0 = Math.min(a0, a); a1 = Math.max(a1, a); e0 = Math.min(e0, e); e1 = Math.max(e1, e);
    }
    a0 = Math.max(a0, -3); a1 = Math.min(a1, 3); e1 = Math.min(e1, 1.45);
    const pa = (a1 - a0) * 0.01, pe = (e1 - e0) * 0.01;
    const sd = u.sunDir.value, tint = u.stormSunTint.value;
    return {
      win: [a0 - pa, a1 + pa, e0 - pe, e1 + pe], frame: [cam.x, cam.y, cam.z, az0],
      x: A.x, z: A.y, stage: A.w, dist: Math.hypot(A.x - cam.x, A.y - cam.z), camY: cam.y,
      sun: [sd.x, sd.y, sd.z], tint: tint.r + tint.g + tint.b,
    };
  }
  // 0: the bake still holds, 1: refresh it over frames, 2: bake it whole now
  function bakeNeed(o, n) {
    // another storm in this slot (storms drift ~7 m/s: that alone is a view change, caught by the angle and distance)
    if (!o || Math.abs(o.x - n.x) > 2000 || Math.abs(o.z - n.z) > 2000) return 2;
    const da = Math.abs(wrapPi(n.frame[3] - o.frame[3])), dd = Math.abs(n.dist / o.dist - 1);
    const dsun = Math.acos(Math.min(1, o.sun[0] * n.sun[0] + o.sun[1] * n.sun[1] + o.sun[2] * n.sun[2]));
    if (da > 0.05 || dd > 0.06 || Math.abs(n.stage - o.stage) > 0.05 || Math.abs(n.camY - o.camY) > 300 || dsun > 0.05) return 2;
    if (da > 0.012 || dd > 0.02 || Math.abs(n.stage - o.stage) > 0.005 || dsun > 0.017 || Math.abs(n.tint / Math.max(o.tint, 1e-6) - 1) > 0.03) return 1;
    return 0;
  }
  function setWin(slot, v) {
    u.stormWin.array[slot].set(...v.win);
    u.stormFrame.array[slot].set(...v.frame);
  }
  // storm k's map seen from the sun: its frame (A across the sun's azimuth, B = S x A, S toward the sun) and the
  // rectangle its box's corners cover in (a, b); then the kernel. Needs the volume and setVolBox(k)
  const mapSun = [new THREE.Vector3(), new THREE.Vector3()];
  function buildSunMap(renderer, k) {
    const S = u.sunDir.value.clone().normalize(), A = new THREE.Vector3(-S.z, 0, S.x).normalize(), Bv = new THREE.Vector3().crossVectors(S, A);
    const V = u.stormVol.array, [w0, w1, c0, c1] = V[2 * k].toArray(), [, h1] = V[2 * k + 1].toArray(), ad = u.storm.array[4 * k + 1];
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const w of [w0, w1]) for (const c of [c0, c1]) for (const h of [0, h1]) { // from the ground: the rain
      const P = new THREE.Vector3(ad.x * w - ad.y * c, h, ad.y * w + ad.x * c);
      const a = P.dot(A), b = P.dot(Bv);
      a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b);
    }
    const E = u.stormSun.array;
    E[4 * k].set(A.x, A.y, A.z, a0); E[4 * k + 1].set(Bv.x, Bv.y, Bv.z, a1); E[4 * k + 2].set(S.x, S.y, S.z, b0); E[4 * k + 3].set(b1, 1, 0, 0);
    u.stormBakeAt.value.set(k, 0, 0, 0);
    renderer.compute(sunMapK);
    mapSun[k].copy(S);
  }
  function bakeWhole(renderer, k, slot, v) {
    setWin(slot, v); setVolBox(k);
    u.stormBakeAt.value.set(k, slot, 0, 0);
    renderer.compute(volK); buildSunMap(renderer, k);
    u.stormBakeAt.value.set(k, slot, 0, 0);
    renderer.compute(bakeFull); renderer.compute(boltFull);
  }
  function refreshStep(renderer) {
    // the volume first, in a frame of its own (~0.7 ms at S2)
    if (!ref.vol) { u.stormBakeAt.value.set(ref.k, 0, 0, 0); setVolBox(ref.k); renderer.compute(volK); buildSunMap(renderer, ref.k); ref.vol = true; return; }
    if (ref.frame === 0) setWin(ref.back, ref.next);
    u.stormBakeAt.value.set(ref.k, ref.back, ref.frame, 0);
    renderer.compute(refImp);
    if (ref.frame >= BOLT_AT) { u.stormBakeAt.value.set(ref.k, ref.back, ref.frame - BOLT_AT, 0); renderer.compute(refBolt); }
    if (++ref.frame >= REF_FRAMES) {
      const b = bk[ref.k];
      b.slot = ref.back; b.key = ref.next; u.stormShow.array[ref.k].set(b.slot, 1, 0, 0);
      ref = null;
    }
  }
  let hold = false; // a bench owns the bakes
  function stormBakes(renderer, camera) {
    if (hold) return;
    for (let k = 0; k < 2; k++) {
      const b = bk[k], show = u.stormShow.array[k];
      if (u.storm.array[4 * k + 1].w <= 0.5) { b.ready = false; b.key = null; if (ref?.k === k) ref = null; show.set(b.slot, 0, 0, 0); u.stormSun.array[4 * k + 3].y = 0; continue; }
      const v = stormView(k, camera.position);
      const need = b.ready ? bakeNeed(b.key, v) : 2;
      if (need === 2) { // whole, into the shown slot
        if (ref?.k === k) ref = null;
        bakeWhole(renderer, k, b.slot, v);
        b.key = v; b.ready = true;
      } else if (need === 1 && !ref) ref = { k, back: b.slot ^ 1, next: v, frame: 0 };
      show.set(b.slot, b.ready ? 1 : 0, 0, 0);
    }
    // the shadow map follows the sun (0.1 deg is ~90 m of shadow at 50 km, below a voxel)
    for (let k = 0; k < 2; k++) if (bk[k].ready && mapSun[k].dot(u.sunDir.value) < Math.cos(0.0017)) buildSunMap(renderer, k);
    if (ref) refreshStep(renderer); // the refresh goes on, into the other slot
  }
  // stormBench: GPU time (compute timestamps around the storm's own dispatches) of storm k's whole bake, median of 3,
  // and of a whole refresh frame by frame, with busy() rendering the view between (an idle GPU's clock drops and it
  // reads ~2.4x high). Leaves the refreshed slot shown (refresh: false leaves a whole bake shown)
  async function stormBench(renderer, camera, busy, { k = 0, refresh = true, order = 'sync' } = {}) {
    // the storm's own dispatches only (the pool keeps each pass's duration by 'c:<call>:<node id>:f<frame>')
    const ids = new Map([volK, bakeFull, boltFull, refImp, refBolt].map((n) => [String(n.id), n.name.replace('storms.', '')]));
    let parts = {};
    const ts = async () => {
      await renderer.resolveTimestampsAsync(THREE.TimestampQuery.COMPUTE);
      let ms = 0; parts = {};
      for (const [uid, d] of renderer.backend.timestampQueryPool.compute?.timestamps ?? []) {
        const n = ids.get(uid.split(':')[2]);
        if (n) { ms += d; parts[n] = +((parts[n] ?? 0) + d).toFixed(3); }
      }
      return ms;
    };
    busy(); // whatever the view needs baked first
    const b = bk[k];
    if (!b.ready) return { err: `storm ${k} is not in view` };
    hold = true; ref = null;
    try {
      const v = stormView(k, camera.position), q = (a, f) => +a[Math.min(a.length - 1, Math.floor(a.length * f))].toFixed(3);
      busy(); await ts();
      const bake = [];
      for (let i = 0; i < 3; i++) { busy(); bakeWhole(renderer, k, b.slot, v); busy(); bake.push(+(await ts()).toFixed(2)); }
      b.key = v;
      if (!refresh) return { bake };
      ref = { k, back: b.slot ^ 1, next: v, frame: 0 };
      const ms = [], all = [];
      while (ref) {
        // order 'sync': the view rendered and finished first (busy, no overlap); 'pre': rendered, not waited for (the
        // refresh overlaps its tail on the GPU: an upper bound); 'idle': nothing between frames
        if (order === 'idle') await ts();
        else { busy(); if (order === 'sync') await renderer.backend.device.queue.onSubmittedWorkDone(); }
        const f = ref.frame;
        refreshStep(renderer);
        if (order === 'both') busy();
        ms.push(await ts()); all.push({ f, ms: +ms.at(-1).toFixed(3), ...parts });
      }
      const total = ms.reduce((a, x) => a + x, 0);
      ms.sort((a, x) => a - x);
      const worst = all.sort((a, x) => x.ms - a.ms).slice(0, 8);
      return { bake, frames: ms.length, p50: q(ms, 0.5), p90: q(ms, 0.9), p99: q(ms, 0.99), max: q(ms, 1),
        over15: ms.filter((x) => x > 1.5).length, over2: ms.filter((x) => x > 2).length, totalMs: +total.toFixed(1), worst };
    } finally { hold = false; }
  }

  // storm k as drawn: the impostor at this direction (rain and all), the lightning's light, and the air in front, all
  // on a vertical plane through the storm's center facing the camera.
  // Returns (light, transmittance)
  function stormMarch(k, dir, camPos) {
    const S = stormParams(k), F = u.storm.element(k.mul(4).add(3));
    const out = vec4(0, 0, 0, 1).toVar();
    const show = u.stormShow.element(k);
    If(S.reach.greaterThan(0.5).and(show.y.greaterThan(0.5)).and(dir.y.greaterThan(-0.02)), () => {
      const slot = int(show.x);
      const Wn = u.stormWin.element(slot), Fr = u.stormFrame.element(slot);
      const daz = atan(dir.x, dir.z).sub(Fr.w);
      const az = daz.sub(floor(daz.add(PI).div(2 * PI)).mul(2 * PI));
      const el = asin(clamp(dir.y, -1, 1));
      const uv = vec2(az.sub(Wn.x).div(Wn.y.sub(Wn.x)), el.sub(Wn.z).div(Wn.w.sub(Wn.z)));
      const toS = normalize(S.ctr.sub(camPos.xz)); // horizontal, camera to storm
      const n3 = vec3(toS.x, 0, toS.y);
      const dn = dot(dir, n3);
      If(dn.greaterThan(0.05).and(uv.x.greaterThan(0)).and(uv.x.lessThan(1)).and(uv.y.greaterThan(0)).and(uv.y.lessThan(1)), () => {
        // a 3x3 tent over the texels (4 bilinear taps half a texel off): the bake's march sets a texel by the 2-3 samples
        // it takes in the cloud's skin, so where the light changes fast (backlit, the sun found through a gap) single
        // texels speckle; the billows span ~20 texels at 36 km
        const vy = clamp(uv.y, 1 / IH, 1 - 1 / IH).add(float(slot)).div(4);
        const im = [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].map(([ox, oy]) => texture(imp, vec2(uv.x.add(ox / IW), vy.add(oy / (4 * IH))), 0))
          .reduce((A, B) => A.add(B)).mul(0.25);
        const t = dot(S.ctr.sub(camPos.xz), toS).div(dn);
        // only where the storm is drawn (most of the window is clear sky)
        If(im.a.lessThan(0.998), () => {
        // in-cloud lightning: the flash's point's baked light through the volume, scaled by the flash
        const bl = texture(bolt, vec2(uv.x, clamp(uv.y, 0.5 / BH, 1 - 0.5 / BH).add(float(slot)).div(4)), 0);
        const glow = F.w.mul(dot(bl, clamp(float(1).sub(abs(vec4(0, 1, 2, 3).sub(F.x))), 0, 1))).mul(BOLT_GAIN);
        // its color by how bright it is (research storms/03): the channel's near field white, the dim wash through the
        // cloud lavender-gray as the dark-adapted eye sees it at dusk and night (it was one blue-white everywhere)
        const Lc = im.rgb.add(mix(vec3(0.62, 0.62, 1.0), vec3(0.95, 0.95, 1.0), smoothstep(0.2, 2.5, glow)).mul(glow));
        const T = im.a;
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
        // (the storm's and its rain's shade on the air in front is stormRayLoss's, from the sun map)
        out.assign(vec4(mix(sky.mul(cov), nearC, Tf), T));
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
  // already attenuated to the camera, and the single-scattered table's increments are what a shadow takes: the light
  // lost is sum (1 - shadow_i) * dA1_i, times the rays param (1 = physical). Marched to the cloud base or 39 km, stratified quadratic steps with the cloud
  // march's per-pixel jitter. Returns the loss in sky units (x skyGain).
  const RAY_STEPS = 24;
  u.rays ??= uniform(1);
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
        const A = u.atmo.aerial(P, cam, true).L;
        loss.addAssign(A.sub(prev).mul(float(1).sub(shadowAt(P))));
        prev.assign(A);
      });
      loss.assign(min(loss.mul(u.rays.mul(fade)), prev).mul(u.skyGain)); // never more than the segment's own in-scatter
    });
    return loss;
  }

  // the sun the storms leave a surface point (1 = full sun): one tap of each storm's sun map, so a storm 40 km off
  // under a low sun lays its shadow across the fields around us. Not below the horizon, where there is no sun to take
  function stormSunVis(p) {
    let vis = float(1);
    for (let k = 0; k < 2; k++) {
      const ctr = u.storm.element(k * 4).xy, on = u.stormSun.element(k * 4 + 3).y.greaterThan(0.5);
      const tau = stormSunTau(k, vec3(p.x.sub(ctr.x), p.y, p.z.sub(ctr.y)));
      vis = vis.mul(select(on, float(1).sub(float(1).sub(exp(tau.negate())).mul(0.95)), float(1)));
    }
    return vis;
  }

  // ---------- rays through the storms (docs/research/storms/04-storm-rays.md, 3.4) ----------
  // The air in a storm's shadow loses its single-scattered in-scatter, as under the slab. The view ray is clipped to
  // the rectangles the storms' sun maps cover, and STORM_RAY_STEPS jittered samples there each take the single-scattered
  // table's increment times the share of sun the storms take away together (one tap of each map; the sun through two
  // storms is the product of their transmittances: added, a storm behind another darkened the same air twice, past
  // black) times the slab's sun (the layers multiply, so the loss adds to shaftLoss without counting twice). Air behind
  // a storm's drawn surface counts through that storm's transmittance (a0, a1). Past the table's 39 km, FAR_STEPS more
  // samples share out the air beyond it. The steps tile the ray; only where the shadow is looked up is jittered (the
  // air near us going in and out by the jitter was grain where the air is most of the pixel, a backlit storm)
  const STORM_RAY_STEPS = 16, FAR_STEPS = 16;
  function stormRayLoss(dir, cam, a0, a1) {
    const loss = vec3(0).toVar();
    // the true sun direction decides, so from just below the horizon (the tops still lit) up
    const fade = smoothstep(-0.05, 0.05, u.sunDir.y);
    If(u.rays.greaterThan(0).and(dir.y.greaterThan(-0.01)).and(fade.greaterThan(0)), () => {
      const jit = hash(uint(screenCoordinate.x).add(uint(screenCoordinate.y).mul(8191)).add(uint(104729)));
      const tA = float(1e9).toVar(), tB = float(0).toVar();
      const K = [0, 1].map((k) => {
        const e0 = u.stormSun.element(k * 4), e1 = u.stormSun.element(k * 4 + 1), e2 = u.stormSun.element(k * 4 + 2), e3 = u.stormSun.element(k * 4 + 3);
        const ctr = u.storm.element(k * 4).xy;
        const Pc = vec3(cam.x.sub(ctr.x), cam.y, cam.z.sub(ctr.y));
        // the (flat) view ray in the map's plane, clipped to its rectangle (and to 150 km)
        const t0 = float(0).toVar(), t1 = float(150000).toVar();
        for (const [o, d, lo, hi] of [[dot(Pc, e0.xyz), dot(dir, e0.xyz), e0.w, e1.w], [dot(Pc, e1.xyz), dot(dir, e1.xyz), e2.w, e3.x]]) {
          const dd = select(abs(d).lessThan(1e-6), float(1e-6), d);
          const ta = lo.sub(o).div(dd), tb = hi.sub(o).div(dd);
          t0.assign(max(t0, min(ta, tb))); t1.assign(min(t1, max(ta, tb)));
        }
        const ok = e3.y.greaterThan(0.5).and(t1.greaterThan(t0));
        If(ok, () => { tA.assign(min(tA, t0)); tB.assign(max(tB, t1)); });
        // the storm's drawn surface: its impostor plane (as stormMarch places it)
        const toS = normalize(ctr.sub(cam.xz)), dn = dot(dir.xz, toS);
        const tPl = select(dn.greaterThan(0.05), dot(ctr.sub(cam.xz), toS).div(max(dn, 0.05)), float(1e9));
        return { k, ctr, ok, tPl, a: k ? a1 : a0 };
      });
      // the share of sun the storms take at t (never all: light diffuses through), and the step [ta, tb]'s share of
      // what is behind each drawn surface
      const lostAt = (t, Pw) => {
        const h = heightAt(cam.y, dir.y, t);
        const vis = K.reduce((v, s) => v.mul(select(s.ok, float(1).sub(float(1).sub(exp(stormSunTau(s.k, vec3(Pw.x.sub(s.ctr.x), h, Pw.z.sub(s.ctr.y))).negate())).mul(0.95)), float(1))), float(1));
        return float(1).sub(vis);
      };
      const seen = (ta, tb) => K.reduce((v, s) => v.mul(mix(float(1), s.a, clamp(tb.sub(s.tPl).div(tb.sub(ta)), 0, 1))), float(1));
      const n0 = tA, n1 = min(tB, 39000); // within the aerial table
      If(n1.greaterThan(n0), () => {
        const ds = n1.sub(n0).div(STORM_RAY_STEPS);
        Loop(STORM_RAY_STEPS, ({ i }) => {
          const t = n0.add(float(i).add(jit).mul(ds));
          const Pw = cam.add(dir.mul(t));
          const lost = lostAt(t, Pw).toVar();
          // only shaded samples pay for the table and the slab: the step's own in-scatter, its two ends
          If(lost.greaterThan(0.002), () => {
            const ta = n0.add(float(i).mul(ds)), tb = ta.add(ds);
            const dA = u.atmo.aerial(cam.add(dir.mul(tb)), cam, true).L.sub(u.atmo.aerial(cam.add(dir.mul(ta)), cam, true).L).max(0);
            const slab = select(u.sunDir.y.lessThan(0.05).or(u.cloudCover.lessThanEqual(0)), float(1), shadowAt(Pw));
            loss.addAssign(dA.mul(lost.mul(slab).mul(seen(ta, tb))));
          });
        });
      });
      // beyond the table: the air there holds the sky's radiance less the table's in-scatter to 39 km; each stretch
      // gets the share of it that its extinction takes out of the transmittance from 39 km (one gray extinction from
      // the ray's own heights, so the loss keeps that light's hue), times the share of sun the storms take away
      const f0 = max(tA, 39000), f1 = tB;
      If(f1.greaterThan(f0), () => {
        const sky = u.atmo.skyRadiance(normalize(vec3(dir.x, max(dir.y, 0.003), dir.z)));
        // (its single-scattered share taken as the table's at 39 km)
        const a39 = u.atmo.aerial(cam.add(dir.mul(39000)), cam), s39 = u.atmo.aerial(cam.add(dir.mul(39000)), cam, true);
        const beyond = sky.sub(a39.L).max(0).mul(s39.L.div(a39.L.max(1e-6)).clamp(0, 1));
        const ext = (h) => exp(max(h, 0).div(-8000)).mul(17.5e-6).add(exp(max(h, 0).div(-1500)).mul(2.5e-5));
        const Tto = (t) => exp(ext(heightAt(cam.y, dir.y, t.add(39000).mul(0.5))).mul(t.sub(39000)).negate());
        const ds = f1.sub(f0).div(FAR_STEPS), lf = float(0).toVar();
        Loop(FAR_STEPS, ({ i }) => {
          const t = f0.add(float(i).add(jit).mul(ds));
          const ta = f0.add(float(i).mul(ds)), tb = ta.add(ds);
          lf.addAssign(Tto(ta).sub(Tto(tb)).max(0).mul(lostAt(t, cam.add(dir.mul(t)))).mul(seen(ta, tb)));
        });
        loss.addAssign(beyond.mul(lf));
      });
      loss.assign(loss.mul(u.rays.mul(fade)).mul(u.skyGain));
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
    const st = vec4(0, 0, 0, 1).toVar(), sa = vec2(1).toVar(); // sa: each storm's own transmittance, for the rays
    Loop({ start: int(0), end: int(2), type: 'int', name: 'si' }, ({ si }) => {
      const s = stormMarch(int(1).sub(si), dir, u.cloudCamPos);
      st.assign(vec4(s.rgb.add(s.a.mul(st.rgb)), s.a.mul(st.a)));
      sa.assign(select(si.equal(0), vec2(sa.x, s.a), vec2(s.a, sa.y)));
    });
    // the rays: the air between us and the cloud base loses the in-scatter of its shadowed parts. That segment is
    // counted once either way (in the sky through a gap, in the march's haze in front of a cloud), so the loss is
    // not scaled by the clouds' transmittance; rgb may go negative (half float), overSky adds it to sky x a
    const aT = slab.a.mul(st.a);
    return vec4(slab.rgb.add(slab.a.mul(st.rgb)).sub(shaftLoss(dir, u.cloudCamPos)).sub(stormRayLoss(dir, u.cloudCamPos, sa.x, sa.y)), aT);
  })();
  const quad = new THREE.QuadMesh(qMat);
  const blank = new THREE.DataTexture(new Uint16Array([0, 0, 0, 15360]), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType);
  blank.minFilter = blank.magFilter = THREE.LinearFilter; // the node keeps its first sampler: a DataTexture's default
  blank.needsUpdate = true; // (nearest) drew the half-resolution clouds in 2x2 blocks on every fresh page load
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
    stormBakes(renderer, camera);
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
  function dispose() {
    weather.dispose(); fieldTex.dispose(); domeTex.dispose(); noise.dispose(); imp.dispose(); bolt.dispose(); vol.dispose(); rt?.dispose(); qMat.dispose(); blank.dispose();
    for (const n of [stImp.A, stImp.B, stBolt.A, stBolt.B]) n.value.dispatchEvent({ type: 'dispose' }); // the refresh's state
  }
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
    update, dispose, prerender, overSky, quad, cloudT: () => cloudTexNode.sample(screenUV).a, stormBench: (...a) => stormBench(...a),
    shadow: (p) => shadowAt(vec3(p)).mul(stormSunVis(vec3(p))),
    reflect: (p, dir) => reflectAt(vec3(p), dir),
  };
}
