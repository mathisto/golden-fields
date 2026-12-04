// Wind waves on open water, shared by the valley lake and the sloughs (research buildings/02 section 6).
// The wave shape is afl_ext's: each octave is exp(sin(x) - 1), sharp crests and wide troughs, and each octave's
// position is dragged along by the one before ("Very fast procedural ocean", Shadertoy MdXyzX, MIT, afl_ext 2017-2024).
// Ours differs: the octaves head within ~50 deg of the wind, travel at the gravity-wave speed (omega = sqrt(g k)), and
// their size follows the local wind and the fetch (the open water upwind of the pixel): the fetch-limited laws give the
// peak wavelength and the rms slope (coefficients from memory, UNVERIFIED), the slope shared equally over the octaves
// shorter than the peak. Octaves smaller than a few pixels drop out, and the slope they carried widens the sun glint
// (Toksvig) instead of being lost. Phases are computed on the CPU in doubles around the camera: a 15 cm wave at 10 km
// is 4e5 radians, past float precision.
import * as THREE from 'three/webgpu';
import { float, vec2, exp, sin, cos, dot, max, min, sqrt, pow, smoothstep, clamp, uniformArray, uniform, log } from 'three/tsl';

const N = 12, L0 = 4, RATIO = 1.35; // octaves from 4 m down to ~15 cm
const ANG = [0, 0.55, -0.45, 0.25, -0.75, 0.85, -0.2, 0.4, -0.6, 0.1, -0.35, 0.7]; // radians off the wind
const LAM = [...Array(N)].map((_, i) => L0 / RATIO ** i);
const G = 9.81;

export function createWaves(u) {
  u.waveOct ??= uniformArray([...Array(N)].map(() => new THREE.Vector4()), 'vec4'); // dir.x, dir.z, k, phase at the camera
  u.waveGain ??= uniform(1);
  function update(t, camera, windVec) {
    cameraXZ(u).value.set(camera.position.x, camera.position.z);
    const a0 = Math.atan2(windVec.y, windVec.x);
    for (let i = 0; i < N; i++) {
      const k = (2 * Math.PI) / LAM[i], w = Math.sqrt(G * k), a = a0 + ANG[i];
      const dx = Math.cos(a), dz = Math.sin(a);
      const ph = (k * (dx * camera.position.x + dz * camera.position.z) - w * t) % (2 * Math.PI);
      u.waveOct.array[i].set(dx, dz, k, ph);
    }
  }
  function apply(p) { u.waveGain.value = p.waveGain ?? 1; }
  return { update, apply };
}

// The water's slope (d height / dx, dz) at world xz, for wind speed U10 (m/s) blowing over F meters of open water;
// fp is the pixel's footprint on the water (m). Returns { slope, rem }: rem is the slope variance of the octaves too
// small to draw, for the glint.
export function waveSlope(u, xz, U10, F, fp) {
  const U = max(U10, 0.3);
  const X = max(F, 1).mul(G).div(U.mul(U)); // dimensionless fetch
  const Hs = U.mul(U).div(G).mul(0.0016).mul(sqrt(X));
  const Tp = U.div(G).mul(0.286).mul(pow(X, 1 / 3));
  const lp = Tp.mul(Tp).mul(G / (2 * Math.PI));
  // rms slope of the sea (pi Hs / (lambda sqrt 2)), capped near the open ocean's at a strong wind (Cox and Munk)
  const rms = min(Hs.mul(Math.PI / Math.SQRT2).div(max(lp, 0.05)), 0.2).mul(u.waveGain);
  // octaves at or under the peak share it; an exp(sin) octave of slope amplitude s has an rms slope of about 0.42 s
  const nOn = clamp(log(lp.div(LAM[N - 1])).div(Math.log(RATIO)).add(1), 1, N);
  const s = rms.div(sqrt(nOn).mul(0.42));
  let q = xz.sub(vec2(cameraXZ(u))), sx = float(0), sz = float(0), rem = float(0);
  for (let i = 0; i < N; i++) {
    const o = u.waveOct.element(i), d = o.xy, k = o.z;
    const on = smoothstep(LAM[i] * 0.75, LAM[i] * 1.25, lp);
    const draw = smoothstep(LAM[i] * 0.4, LAM[i] * 0.2, fp); // gone under ~3-5 footprints a wavelength
    const si = s.mul(on);
    const x = dot(d, q).mul(k).add(o.w);
    const w = exp(sin(x).sub(1)), dw = w.mul(cos(x));
    const g = dw.mul(si).mul(draw);
    sx = sx.add(d.x.mul(g)); sz = sz.add(d.y.mul(g));
    rem = rem.add(si.mul(si).mul(float(1).sub(draw)).mul(0.18));
    q = q.sub(d.mul(dw.mul(draw).mul(0.25 / ((2 * Math.PI) / LAM[i])))); // the drag (as afl_ext, a quarter wavelength at most)
  }
  return { slope: vec2(sx, sz), rem };
}

// the camera's xz the phases were taken at (set with them)
function cameraXZ(u) { u.waveCam ??= uniform(new THREE.Vector2()); return u.waveCam; }
