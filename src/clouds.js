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
  uniform, normalize, screenUV,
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
            const nFine = texture3D(noise, q.mul(NOISE_TILE / 260).add(0.37), 0).r;
            const dome = w.mul(mix(float(0.45), float(1.25), nBig));
            const s = smoothstep(0, 0.07, hf).mul(smoothstep(0, 0.1, dome.sub(hf)));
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
              const X = sunCol.mul(phase.mul(beer).mul(0.25).add(msl)).mul(u.cloudLight)
                .add(mix(amb.low.mul(0.3), amb.top, hf).mul(0.85));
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
    return march(dir, u.cloudCamPos, u.cloudSunTint.mul(2.9), amb);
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
