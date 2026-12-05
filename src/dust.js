// Dust plumes behind vehicles on the gravel grid roads (docs/research/dust/SYNTHESIS.md, items 3-4). A plume is a
// chain of capsule segments, one per DT seconds of travel, born on a fixed time grid at the vehicle's past rear
// positions (cars.js gridRearAt): a pure function of time, nothing pops (the newest segment grows from zero length,
// the oldest thins to nothing). With age a segment drifts with the wind, rises, widens and thins (coarse grit
// settles in seconds, fine dust lasts about a minute). Each segment is drawn as a camera-facing ribbon along its
// axis: column density = a Gaussian across x an erf window along (neighbors sum to a continuous trail) x the path
// length through the tube (1 / sin of the view angle, capped by the segment's length). Lit with a two-lobe
// Henyey-Greenstein phase (strong forward scattering: a backlit plume glows), aerial perspective like the
// surfaces; thinning toward the ground under it (no depth read); segments sorted far to near on the CPU.
import * as THREE from 'three/webgpu';
import {
  float, int, vec2, vec3, sin, max, min, abs, mix, exp, sign, normalize, cross, dot, length, smoothstep,
  select, Fn, varying, attributeArray, storage, instanceIndex, positionGeometry, positionWorld, cameraPosition,
} from 'three/tsl';
import { gridTrafficAt, gridRearAt, gridDust, gridWake } from './cars.js';
import { groundYcpu } from './road.js';
import { displayKnee } from './atmosphere.js';
import { gnoiseNode } from './noise-gpu.js';

const MAXS = 1024;
const DT = 1.0; // s per segment
const AGE = 55; // s, the oldest segment (04-plume-audit: visible 300-700 m behind a pickup)
const D0 = 7; // column density scale (04-plume-audit: 22 put tau ~1 at 200 m; lane 2 says 0.1-0.5)
const NSEG = Math.ceil(AGE / DT) + 1;

// erf (Abramowitz-Stegun 7.1.26, |error| < 1.5e-7)
function erf(x) {
  const s = sign(x), a = abs(x);
  const t = float(1).div(a.mul(0.3275911).add(1));
  const y = float(1).sub(t.mul(t.mul(t.mul(t.mul(t.mul(1.061405429).sub(1.453152027)).add(1.421413741)).sub(0.284496736)).add(0.254829592)).mul(exp(a.mul(a).negate())));
  return s.mul(y);
}
const hg = (g, c) => float(1 - g * g).div(float(1 + g * g).sub(c.mul(2 * g)).pow(1.5)).div(4 * Math.PI);

export function createDust(u) {
  const group = new THREE.Group();
  const arr = [0, 1, 2].map(() => attributeArray(MAXS, 'vec4'));
  const [r0, r1, r2] = arr.map((a) => storage(a.value, 'vec4', MAXS).toReadOnly().element(instanceIndex));
  // r0: A.xyz (the older end), sigma; r1: B.xyz, density (column density scale, already faded); r2: ground y, the trail coordinate of the older end (m of road), age
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  {
    const A = r0.xyz, B = r1.xyz, sg = r0.w;
    const ax0 = B.sub(A), L = max(length(ax0), 1e-3), ax = ax0.div(L);
    const mid = A.add(B).mul(0.5);
    const toCam = normalize(cameraPosition.sub(mid));
    // the axis as seen on screen, and the across direction; seen end-on the axis falls back to "up"
    const inPlane = ax.sub(toCam.mul(dot(ax, toCam)));
    const sinT = length(inPlane);
    const axS = select(sinT.greaterThan(0.02), inPlane.div(max(sinT, 1e-4)), normalize(cross(toCam, vec3(1, 0, 0))));
    const side = normalize(cross(axS, toCam));
    const Lp = L.mul(sinT); // projected length
    const ext = sg.mul(3);
    const q = positionGeometry; // plane: x across (-0.5..0.5), y along (-0.5..0.5)
    const uA = q.y.mul(Lp.add(ext.mul(2))); // meters along the screen axis from the middle
    const vA = q.x.mul(ext.mul(2));
    mat.positionNode = mid.add(axS.mul(uA)).add(side.mul(vA));
    const vU = varying(uA), vV = varying(vA), vS = varying(sg), vLp = varying(Lp), vD = varying(r1.w);
    const vPath = varying(min(float(1).div(max(sinT, 0.05)), float(1).add(L.div(sg.mul(Math.sqrt(2 * Math.PI))))));
    const vMid = varying(mid), vG = varying(r2.x), vTrail = varying(r2.y.add(Lp.mul(0.5).add(uA))), vAge = varying(r2.z);
    const shaded = Fn(() => {
      const s = vS, r2 = Math.SQRT2;
      const across = exp(vV.mul(vV).div(s.mul(s).mul(-2)));
      const win = erf(vLp.mul(0.5).sub(vU).div(s.mul(r2))).add(erf(vLp.mul(0.5).add(vU).div(s.mul(r2)))).mul(0.5);
      const tau = vD.mul(across).mul(win).mul(vPath).div(s.mul(Math.sqrt(2 * Math.PI)));
      // light: two-lobe HG (forward g 0.7, a little back), self-shadow from the segment's own thickness
      const V = normalize(positionWorld.sub(cameraPosition));
      const c = dot(V, u.sunDir);
      const phase = mix(hg(-0.2, c), hg(0.7, c), 0.85).mul(4 * Math.PI);
      const shadow = exp(tau.mul(-0.6)).mul(0.6).add(0.4);
      const sunL = u.sunTint.mul(phase).mul(0.55).mul(shadow).mul(max(u.sunDir.y.add(0.03), 0).mul(8).min(1));
      const amb = u.skyTint.mul(0.55);
      const dustC = vec3(0.62, 0.56, 0.47); // light tan-gray (tune by photo)
      const col = dustC.mul(sunL.add(amb)).mul(u.exposure);
      const ap = u.atmo.aerial(vMid, cameraPosition);
      return displayKnee(col.mul(ap.T).add(ap.L.mul(u.skyGain)));
    });
    mat.colorNode = shaded();
    mat.opacityNode = Fn(() => {
      const s = vS, r2 = Math.SQRT2;
      // the plume's edge heaves in lumps two to four of its widths long (a fixed width read as a flat-topped curtain)
      const heave = gnoiseNode(int(1223), vec2(vTrail.div(s.mul(3)), vAge.mul(0.02))).mul(0.35).add(1);
      const se = s.mul(heave);
      const across = exp(vV.mul(vV).div(se.mul(se).mul(-2)));
      const win = erf(vLp.mul(0.5).sub(vU).div(s.mul(r2))).add(erf(vLp.mul(0.5).add(vU).div(s.mul(r2)))).mul(0.5);
      // billows: round lumps the plume's own size and a third of it, riding with the dust and slowly churning with age
      // (the along scale was a fixed 3-9 m against an across scale of sigma: on an old, wide plume they were vertical
      // streaks under a flat top)
      const n = gnoiseNode(int(1201), vec2(vTrail.div(s.mul(1.4)), vV.div(s.mul(1.4)).add(vAge.mul(0.04)))).mul(0.6)
        .add(gnoiseNode(int(1213), vec2(vTrail.div(s.mul(0.5)), vV.div(s.mul(0.5)).sub(vAge.mul(0.07)))).mul(0.4));
      const tau = vD.mul(across).mul(win).mul(vPath).div(s.mul(Math.sqrt(2 * Math.PI))).mul(n.mul(0.85).add(1).max(0.1));
      // soft against the ground without a depth read (a depth copy would split the pass): thin out toward the
      // ground height under the segment, so the ribbon never shows a hard cut where it meets the terrain
      const soft = smoothstep(vG, vG.add(s.mul(0.3)).add(0.3), positionWorld.y);
      return float(1).sub(exp(tau.negate())).mul(soft);
    })();
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.name = 'dust-plumes';
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.renderOrder = 3;
  group.add(mesh);

  const stats = { plumes: 0, segments: 0, near: null }; // near: the closest dusty vehicle [x, z, heading x, z]
  const segs = [];
  function follow(camera, p, t, windVec) {
    const k = p.dust; // 0..1: a wet road (PM10 ~ moisture^-0.2) to bone dry
    group.visible = k > 0.01 && p.traffic > 0.5 && p.gridRoads > 0.5;
    if (!group.visible) return;
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    const W = 1.6 * p.windSpeed; // m/s at a few meters (UNVERIFIED ratio)
    const wx = (windVec?.x ?? 0) * W, wz = (windVec?.y ?? 0) * W;
    segs.length = 0;
    let plumes = 0, nd = Infinity;
    stats.near = null;
    for (const g of gridTrafficAt(p, t, cx, cz, 4000)) {
      const e = gridDust(g), s0 = gridWake(g);
      plumes++;
      { const d = Math.hypot(g.x - cx, g.z - cz); if (d < nd) { nd = d; stats.near = [Math.round(g.x), Math.round(g.z), g.hx, g.hz]; } }
      const n0 = Math.floor(t / DT);
      // endpoint at birth time tb, seen now: rear position then, drifted, risen; sigma and density by age
      const at = (tb) => {
        const a = Math.max(t - tb, 0);
        const [x0, z0] = gridRearAt(g, t, tb);
        const x = x0 + wx * a, z = z0 + wz * a;
        const sg = s0 + 0.3 * Math.pow(a, 0.85); // the wake starts about vehicle-sized, then spreads
        const lift = Math.max(s0 + 0.12 * a, sg * 0.8);
        const gy = groundYcpu(p, x, z);
        return { x, y: gy + lift, z, a, sg, gy };
      };
      let prev = at(t); // the newest end: the wake right now
      for (let j = 0; j < NSEG; j++) {
        const tb = (n0 - j) * DT;
        const cur = at(tb);
        const a = (prev.a + cur.a) / 2, sg = (prev.sg + cur.sg) / 2;
        // two modes: coarse settles (~3.5 s), fine lasts (~30 s); the oldest fades out
        const m = 0.65 * Math.exp(-a / 3.5) + 0.35 * Math.exp(-a / 30);
        const fade = Math.min(1, Math.max(0, (AGE - a) / 10));
        const dens = D0 * k * e * m * fade;
        if (dens > 0.002) segs.push([cur.x, cur.y, cur.z, sg, prev.x, prev.y, prev.z, dens, Math.hypot((cur.x + prev.x) / 2 - cx, (cur.y + prev.y) / 2 - cy, (cur.z + prev.z) / 2 - cz), Math.min(cur.gy, prev.gy), g.v * tb, a]);
        prev = cur;
      }
    }
    segs.sort((a, b) => b[8] - a[8]); // far to near
    if (segs.length > MAXS) segs.splice(0, segs.length - MAXS); // over the buffer: drop the farthest, keep the nearest
    const A0 = arr[0].value.array, A1 = arr[1].value.array, A2 = arr[2].value.array;
    const n = segs.length;
    for (let i = 0; i < n; i++) {
      const s = segs[i];
      A0[i * 4] = s[0]; A0[i * 4 + 1] = s[1]; A0[i * 4 + 2] = s[2]; A0[i * 4 + 3] = s[3];
      A1[i * 4] = s[4]; A1[i * 4 + 1] = s[5]; A1[i * 4 + 2] = s[6]; A1[i * 4 + 3] = s[7]; A2[i * 4] = s[9]; A2[i * 4 + 1] = s[10] % 100000; A2[i * 4 + 2] = s[11];
    }
    for (const a of arr) a.value.needsUpdate = true;
    mesh.count = n;
    stats.plumes = plumes; stats.segments = n;
  }
  function dispose() { mesh.geometry.dispose(); mat.dispose(); }
  return { group, follow, dispose, stats };
}
