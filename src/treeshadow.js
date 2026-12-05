// Tree shadows on the ground. Trees cast nothing, so a shelterbelt or a bluff stood on sunlit ground on every side
// (jq-s3: the yard's belt rows over bright grass). A world-space sun-occlusion map, 4096^2 over 8.2 km (2 m texels)
// around the camera, redrawn when the casters, the sun or the window change: each caster is a quad over its footprint
// swept along the sun, drawn straight into the map; each texel casts a ray toward the sun from the ground and takes
// the chord through the caster's solid, and the map keeps the max (overlapping crowns do not darken twice). Casters:
// every tree position fartrees.js knows (bluff edges and insides, belt rows, yard rows, town trees; near the camera
// too, where the real trees stand on the same rows) as an ellipsoid crown, and each bluff's interior canopy as an
// elliptic cylinder inside its outline. Ground receivers (terrain, crop shell, pasture blades) take
// sunMul = u.treeSun(xz) and ambMul = u.treeAmb(xz) (the G channel: the sky the crowns hide) in shade().
//
// Terrain shadows (prior-art 01 U1, lighting pick 1) on the same window: a 1024^2 map (8 m texels) where each texel
// marches toward the sun over the ground (48 steps, 12 m to 3 km, growing 12% a step) and keeps the height a point
// over it must reach to see the sun: Ylit = ground + max over the march of (ground there - ground here - t tan(sun)).
// Every material's sun term (light.js shade) compares its own height with it, so the ground in a hill's lee goes
// dark while a tree's crown or a turbine above it stays lit, softened by the sun disk's width at the caster's distance
// (G channel). Redrawn when the sun, the window or the terrain changes; the march stops once the ray clears the
// window's highest ground, so a high sun costs a few steps a texel.
import * as THREE from 'three/webgpu';
import {
  float, vec2, vec3, vec4, max, min, dot, smoothstep, select, step, Fn, varying, attributeArray, storage,
  instanceIndex, positionGeometry, uniform, texture, cos, sin, normalize, length, Loop, If, Break,
} from 'three/tsl';
import { terrainCpu } from './road.js';

const SIZE = 4096, SPAN = 8192, CAP = 40000, STEP = 512, TS = 1024;

export function createTreeShadow(u, groundH) {
  // the map, its texture node and its corner live on u (as the terrain's below), so the materials that sample them
  // (u.treeSun, u.treeAmb) survive this module's hot reload without rebuilding with it
  u.treeRT ??= new THREE.RenderTarget(SIZE, SIZE, { format: THREE.RGFormat, type: THREE.UnsignedByteType, depthBuffer: false });
  const rt = u.treeRT;
  rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter;
  rt.texture.generateMipmaps = false;
  u.treeOrigin ??= uniform(new THREE.Vector2(-1e7, -1e7)); // m, the map's corner (far away until drawn)
  const origin = u.treeOrigin;
  const arr = [0, 1].map(() => attributeArray(CAP, 'vec4'));
  const [c0, c1] = arr.map((a) => storage(a.value, 'vec4', CAP).toReadOnly().element(instanceIndex));
  // c0 (x, ground y, z, height), c1: crowns (radius, crown base share, opacity, 0; 2 in a closed canopy, the valley
  // woods); bluff insides (radius, aspect, rot, 1)
  const mat = new THREE.MeshBasicNodeMaterial({
    depthTest: false, depthWrite: false, side: THREE.DoubleSide, transparent: true,
    blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  });
  {
    const sd = u.sunDir, dy = max(sd.y, 0.1);
    const isBluff = c1.w.greaterThan(0.5).and(c1.w.lessThan(1.5));
    // half extent of the footprint, and the reach of the sky occlusion past it (~2 crown radii; 4 m round a bluff)
    const ext = select(isBluff, c1.x.mul(c1.y), c1.x).add(2).add(select(isBluff, float(4), c1.x));
    const S = vec2(sd.x, sd.z).negate().div(dy).mul(c0.w).clamp(-120, 120); // the top's shadow offset
    const q = positionGeometry; // plane in x, y (-0.5..0.5)
    const lx = select(q.x.lessThan(0), min(ext.negate(), S.x.sub(ext)), max(ext, S.x.add(ext)));
    const lz = select(q.y.lessThan(0), min(ext.negate(), S.y.sub(ext)), max(ext, S.y.add(ext)));
    const wxz = c0.xz.add(vec2(lx, lz));
    mat.positionNode = vec3(wxz.x, 0, wxz.y); // seen by a top-down orthographic camera over the map (a clip-space
    // vertexNode lost the instance varyings: the fragment read zeros)
    const vC0 = varying(c0), vC1 = varying(c1), vW = varying(wxz);
    mat.colorNode = Fn(() => {
      const P = vec3(vW.x, groundH(vW), vW.y).sub(vC0.xyz);
      const d = u.sunDir, Hh = vC0.w;
      // (both solids are computed and one selected: a nested If/Else here never ran its first branch)
      // a crown: an ellipsoid from the crown base to the top
      const R = vC1.x, cb = vC1.y;
      const ry = Hh.mul(float(1).sub(cb)).mul(0.5);
      const rad = vec3(R, ry, R);
      const o = P.sub(vec3(0, Hh.mul(cb).add(ry), 0)).div(rad), v = d.div(rad);
      const A = dot(v, v), B = dot(o, v), C = dot(o, o).sub(1);
      const disc = B.mul(B).sub(A.mul(C)), sq = disc.max(0).sqrt();
      // (a closed canopy's crowns are wide and flat, 12 m by ~4.6 m: their chord is measured against the height, or most
      // of each footprint let half the sun through)
      const chord = B.negate().add(sq).div(A).sub(max(B.negate().sub(sq).div(A), 0));
      const crown = smoothstep(0, select(vC1.w.greaterThan(1.5), ry.mul(1.2), R.mul(0.8)), chord).mul(step(0, disc)).mul(vC1.z);
      // a bluff's interior canopy: an elliptic cylinder at 0.78 of the outline, 0.35-0.95 of its height
      const Rb = vC1.x.mul(0.78), a = vC1.y, ro = vC1.z;
      const cr = cos(ro), sr = sin(ro);
      const lo = vec2(P.x.mul(cr).add(P.z.mul(sr)).div(Rb.mul(a)), P.z.mul(cr).sub(P.x.mul(sr)).div(Rb));
      const lv = vec2(d.x.mul(cr).add(d.z.mul(sr)).div(Rb.mul(a)), d.z.mul(cr).sub(d.x.mul(sr)).div(Rb));
      const A2 = dot(lv, lv).max(1e-8), B2 = dot(lo, lv), C2 = dot(lo, lo).sub(1);
      const disc2 = B2.mul(B2).sub(A2.mul(C2)), sq2 = disc2.max(0).sqrt();
      const dyc = d.y.max(1e-3);
      const t0 = max(max(B2.negate().sub(sq2).div(A2), Hh.mul(0.35).sub(P.y).div(dyc)), 0);
      const t1 = min(B2.negate().add(sq2).div(A2), Hh.mul(0.95).sub(P.y).div(dyc));
      const bluff = smoothstep(0, 3, t1.sub(t0)).mul(step(0, disc2)).mul(0.9);
      // sky occlusion (G; prior-art 01 U3): a crown as the sphere of its volume, iq's closed form for a sphere over an
      // upward normal (cos to its center times (r / distance)^2). The map keeps the max, so a belt row gets one crown's
      // worth: x1.6 stands in for the neighbors (ponytail: a second, additive pass if rows read too light). Under a
      // bluff's canopy the sky is mostly gone: 0.6, eased out across its outline
      const dc = vec3(0, Hh.mul(cb).add(ry), 0).sub(P), L = length(dc).max(0.5);
      const rS = R.mul(R).mul(ry).pow(1 / 3);
      const aoCrown = dc.y.div(L).max(0).mul(rS.mul(rS).div(L.mul(L))).mul(1.6).mul(vC1.z).min(0.5);
      const aoBluff = smoothstep(1.25, 0.8, length(lo)).mul(0.6);
      // a closed canopy's crown (the valley woods, crowns touching): under it ~15-25% of the sky shows, and the leaves pass some green light (0.72, UNVERIFIED: the
      // usual canopy-openness range for closed broadleaf stands); one crown's worth (at most 0.5, the map keeps the max)
      // left the woods' floor and trunks lit by half the sky, a park lawn under white poles
      const closed = vC1.w.greaterThan(1.5);
      const aoC = select(closed, max(aoCrown, smoothstep(R.mul(1.3), R.mul(0.7), length(P.xz)).mul(0.72)), aoCrown);
      return vec4(select(vC1.w.lessThan(0.5).or(closed), crown, bluff), select(vC1.w.lessThan(0.5).or(closed), aoC, aoBluff), 0, 1);
    })();
  }
  const plane = new THREE.PlaneGeometry(1, 1);
  const mesh = new THREE.Mesh(plane, mat);
  mesh.frustumCulled = false; mesh.count = 0;
  const scene = new THREE.Scene(); scene.add(mesh);
  const cam = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 1, 5000);
  cam.up.set(0, 0, -1); // screen up is -z: the map's rows run with z

  // receivers: 1 in sun, down to the crown's transmission in its shadow; 1 outside the map
  u.treeTex ??= texture(rt.texture);
  const tex = u.treeTex;
  u.treeSun = (xz) => {
    const uv = vec2(xz).sub(origin).div(SPAN);
    const inside = step(0, uv.x).mul(step(uv.x, 1)).mul(step(0, uv.y)).mul(step(uv.y, 1));
    return float(1).sub(tex.sample(uv).r.mul(inside)); // (texture v 0 is the target's top row: -z, the camera's up)
  };
  // and the share of the sky the crowns leave the ground (shade's ambMul)
  u.treeAmb = (xz) => {
    const uv = vec2(xz).sub(origin).div(SPAN);
    const inside = step(0, uv.x).mul(step(uv.x, 1)).mul(step(0, uv.y)).mul(step(uv.y, 1));
    return float(1).sub(tex.sample(uv).g.mul(inside));
  };

  // terrain: the target and its uniforms live on u, so materials built against them survive this module's hot reload
  u.tsRT ??= new THREE.RenderTarget(TS, TS, { format: THREE.RGFormat, type: THREE.HalfFloatType, depthBuffer: false });
  u.tsRT.texture.minFilter = u.tsRT.texture.magFilter = THREE.LinearFilter;
  u.tsRT.texture.generateMipmaps = false;
  u.tsTex ??= texture(u.tsRT.texture);
  u.tsOrigin ??= uniform(new THREE.Vector2(-1e7, -1e7));
  u.tsSpan = SPAN;
  const tsMax = uniform(50); // m, the highest ground in the window (+ margin): above it a ray is in the clear
  const tMat = new THREE.MeshBasicNodeMaterial({ depthTest: false, depthWrite: false });
  {
    const q = positionGeometry;
    const wxz = u.tsOrigin.add(vec2(q.x, q.y).add(0.5).mul(SPAN));
    tMat.positionNode = vec3(wxz.x, 0, wxz.y);
    const vW = varying(wxz);
    tMat.colorNode = Fn(() => {
      const G0 = groundH(vW);
      const sd = u.sunDir, hl = length(sd.xz).max(1e-3);
      const dir = sd.xz.div(hl), tanS = sd.y.div(hl);
      const best = float(-1e4).toVar(), tb = float(0).toVar(), t = float(12).toVar();
      If(sd.y.greaterThan(0), () => { // (at night every point is "lit": the sun term is 0 anyway)
        Loop(48, () => {
          If(tsMax.sub(G0).sub(t.mul(tanS)).lessThan(best), () => { Break(); }); // nothing further can rise above best
          const h = groundH(vW.add(dir.mul(t))).sub(G0).sub(t.mul(tanS));
          If(h.greaterThan(best), () => { best.assign(h); tb.assign(t); });
          t.mulAssign(1.12);
        });
      });
      return vec4(G0.add(best), tb, 0, 1);
    })();
  }
  const tPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), tMat);
  tPlane.frustumCulled = false;
  const tScene = new THREE.Scene(); tScene.add(tPlane);
  const TP = ['seed', 'hillAmp', 'hillWavelength', 'hillPlain', 'valley', 'valleyZ', 'valleyDepth', 'valleyWidth', 'valleyFloor', 'road', 'roadX',
    'roadCurve', 'roadCurveLen', 'ditchDepth', 'roadEmbank', 'roadDivided', 'roadMedian'];
  let tKey = '';
  function updateTerrain(renderer, ox, oz, s, p) {
    const k = [ox, oz, s.x.toFixed(3), s.y.toFixed(3), s.z.toFixed(3), ...TP.map((n) => p[n])].join('|');
    if (k === tKey) return;
    tKey = k;
    const t0 = performance.now();
    let hi = -1e9; // the window's highest terrain, on a 128 m lattice (~2 ms), + margin for the finer octaves between and
    // the road's embankment (too high only costs steps)
    for (let z = oz; z <= oz + SPAN; z += 128) for (let x = ox; x <= ox + SPAN; x += 128) hi = Math.max(hi, terrainCpu(p, x, z));
    tsMax.value = hi + p.hillAmp * 0.6 + 3;
    u.tsOrigin.value.set(ox, oz);
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(u.tsRT);
    renderer.render(tScene, cam);
    renderer.setRenderTarget(prev);
    stats.terrainDraws++; stats.terrainCpuMs = +(performance.now() - t0).toFixed(1);
  }

  let key = '', lastSrc = null;
  const cc = new THREE.Color();
  const stats = { casters: 0, draws: 0, terrainDraws: 0, terrainCpuMs: 0 };
  // casters: [x, y, z, H, R, cb, opacity] crowns from fartrees, [cx, y, cz, H, R, aspect, rot] bluffs; version bumps on change
  function update(renderer, camera, p, src) {
    if (!renderer || !src) return;
    const ox = Math.round(camera.position.x / STEP) * STEP - SPAN / 2, oz = Math.round(camera.position.z / STEP) * STEP - SPAN / 2;
    const s = u.sunDir.value;
    cam.position.set(ox + SPAN / 2, 3000, oz + SPAN / 2); cam.lookAt(ox + SPAN / 2, 0, oz + SPAN / 2); cam.updateMatrixWorld();
    updateTerrain(renderer, ox, oz, s, p);
    // a hot-reloaded fartrees.js hands a new casters object that reaches the same version: redraw for it
    if (src !== lastSrc) { lastSrc = src; key = ''; }
    const k = [ox, oz, src.version, s.x.toFixed(3), s.y.toFixed(3), s.z.toFixed(3), p.trees, p.farTrees].join('|');
    if (k === key) return;
    key = k;
    const A0 = arr[0].value.array, A1 = arr[1].value.array;
    let n = 0;
    const on = p.trees > 0.5 && (p.farTrees ?? 1) > 0 && s.y > 0;
    if (on) {
      const cr = src.crowns;
      for (let i = 0; i < src.nCrowns && n < CAP; i++, n++) {
        const j = i * 8;
        A0.set([cr[j], cr[j + 1], cr[j + 2], cr[j + 3]], n * 4); A1.set([cr[j + 4], cr[j + 5], cr[j + 6], cr[j + 7]], n * 4);
      }
      for (const b of src.bluffs) {
        if (n >= CAP) break;
        A0.set([b.cx, b.y, b.cz, b.H], n * 4); A1.set([b.R, b.aspect, b.rot, 1], n * 4); n++;
      }
    }
    for (const a of arr) a.value.needsUpdate = true;
    mesh.count = n;
    origin.value.set(ox, oz);
    cam.position.set(ox + SPAN / 2, 3000, oz + SPAN / 2); cam.lookAt(ox + SPAN / 2, 0, oz + SPAN / 2); cam.updateMatrixWorld();
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    renderer.getClearColor(cc); const ca = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    if (n) renderer.render(scene, cam);
    renderer.setRenderTarget(prev);
    renderer.setClearColor(cc, ca);
    stats.casters = n; stats.draws++;
  }
  function dispose() { plane.dispose(); mat.dispose(); tPlane.geometry.dispose(); tMat.dispose(); } // (u.treeRT and u.tsRT stay: materials sample them)
  return { update, dispose, stats, rt };
}
