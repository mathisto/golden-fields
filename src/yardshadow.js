import * as THREE from 'three/webgpu';
import {
  float, vec3, sin, cos, normalize, instanceIndex, varying, attributeArray, storage,
  Fn, positionWorld, cameraPosition, dot, max, mix, smoothstep, select, vec2, positionGeometry,
  abs, min, length, If, acos, cross,
} from 'three/tsl';
import { groundYcpu } from './road.js';

export function createYardShadow(u, groundH, group) {
  // Ground shadows of the buildings (the yards had none: every building stood pasted on the ground, jq-a1). Each
  // caster is a simple solid in its own frame: 0 a box (half extents hx, hz, from yb up to h) under a gable prism
  // (ridge along x, rise, overhang), 1 an upright cylinder (radius hx, yb..h: a hopper bin shows daylight under it),
  // 2 a quonset's arch (half length hx, radius hz). A quad draped on the ground covers the caster's footprint swept
  // along the sun; each pixel casts a ray toward the sun and takes the chord it cuts through the solid, so the edges
  // soften where the chord thins. Opacity is the share of the ground's light the sun gives (shade(): the ground keeps
  // its ambient), under the clouds' own shadow
  const CCAP = 4096;
  const ca = [0, 1, 2].map(() => attributeArray(CCAP, 'vec4'));
  let nC = 0, shadowMesh;
  {
    const [c0, c1, c2] = ca.map((a) => storage(a.value, 'vec4', CCAP).toReadOnly().element(instanceIndex));
    const sMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    const cs = cos(c0.w), sn = sin(c0.w);
    const toW = (v) => vec2(v.x.mul(cs).add(v.y.mul(sn)), v.y.mul(cs).sub(v.x.mul(sn))); // local xz -> world xz
    const dL0 = vec3(u.sunDir.x.mul(cs).sub(u.sunDir.z.mul(sn)), u.sunDir.y, u.sunDir.z.mul(cs).add(u.sunDir.x.mul(sn)));
    const top = c1.y.add(c2.x), dy = max(dL0.y, 0.12);
    const S = vec2(dL0.x, dL0.z).negate().div(dy).mul(top);
    const ex = c1.x.add(c2.z), ez = select(c1.w.lessThan(0.5), c1.z.add(c2.z), select(c1.w.lessThan(1.5), c1.x, c1.z));
    const q = positionGeometry, M = top.mul(0.7).clamp(1.5, 12); // the margin: the soft edge, then the occlusion's reach
    const lx = mix(min(ex.negate(), S.x.sub(ex)).sub(M), max(ex, S.x.add(ex)).add(M), q.x.add(0.5));
    const lz = mix(min(ez.negate(), S.y.sub(ez)).sub(M), max(ez, S.y.add(ez)).add(M), q.z.add(0.5));
    const wxz = c0.xz.add(toW(vec2(lx, lz)));
    sMat.positionNode = vec3(wxz.x, groundH(wxz).add(0.08), wxz.y);
    const vC0 = varying(c0), vC1 = varying(c1), vC2 = varying(c2);
    sMat.colorNode = vec3(0);
    sMat.opacityNode = Fn(() => {
      const cw = cos(vC0.w), sw = sin(vC0.w);
      const toL = (v) => vec3(v.x.mul(cw).sub(v.z.mul(sw)), v.y, v.z.mul(cw).add(v.x.mul(sw)));
      const P = toL(positionWorld.sub(vec3(0, 0.08, 0)).sub(vC0.xyz));
      const d = toL(u.sunDir);
      const hx = vC1.x, h = vC1.y, hz = vC1.z, shape = vC1.w, rise = vC2.x, yb = vC2.y, ov = vC2.z;
      const t0 = float(0).toVar(), t1 = float(1e4).toVar();
      const clip = (a, b) => { // keep a + b t <= 0
        const bb = select(abs(b).lessThan(1e-5), float(1e-5), b), r = a.negate().div(bb);
        t1.assign(select(bb.greaterThan(0), min(t1, r), t1)); t0.assign(select(bb.lessThan(0), max(t0, r), t0));
      };
      const slab = (pp, dd, lo, hi) => { clip(pp.sub(hi), dd); clip(lo.sub(pp), dd.negate()); };
      const chord = float(0).toVar();
      If(shape.lessThan(0.5), () => {
        slab(P.x, d.x, hx.negate(), hx); slab(P.z, d.z, hz.negate(), hz); slab(P.y, d.y, yb, h);
        chord.assign(max(t1.sub(t0), 0));
        If(rise.greaterThan(0.01), () => { // the gable prism on top
          t0.assign(0); t1.assign(1e4);
          const rx = hx.add(ov), rz = hz.add(ov);
          slab(P.x, d.x, rx.negate(), rx); clip(h.sub(P.y), d.y.negate());
          const ay = P.y.sub(h).div(rise).sub(1), by = d.y.div(rise);
          clip(P.z.div(rz).add(ay), d.z.div(rz).add(by)); clip(P.z.div(rz).negate().add(ay), d.z.div(rz).negate().add(by));
          chord.assign(max(chord, t1.sub(t0)));
        });
      }).ElseIf(shape.lessThan(1.5), () => { // upright cylinder
        const o = P.xz, v = d.xz, A = dot(v, v).max(1e-6), B = dot(o, v), C = dot(o, o).sub(hx.mul(hx));
        const disc = B.mul(B).sub(A.mul(C));
        If(disc.greaterThan(0), () => {
          const sq = disc.sqrt();
          t0.assign(max(t0, B.negate().sub(sq).div(A))); t1.assign(min(t1, B.negate().add(sq).div(A)));
          slab(P.y, d.y, yb, h);
          chord.assign(max(t1.sub(t0), 0));
        });
      }).Else(() => { // a quonset: a horizontal half cylinder along x
        const o = vec2(P.y, P.z), v = vec2(d.y, d.z), A = dot(v, v).max(1e-6), B = dot(o, v), C = dot(o, o).sub(hz.mul(hz));
        const disc = B.mul(B).sub(A.mul(C));
        If(disc.greaterThan(0), () => {
          const sq = disc.sqrt();
          t0.assign(max(t0, B.negate().sub(sq).div(A))); t1.assign(min(t1, B.negate().add(sq).div(A)));
          slab(P.x, d.x, hx.negate(), hx);
          chord.assign(max(t1.sub(t0), 0));
        });
      });
      const cov = smoothstep(0, 0.5, chord);
      // ambient occlusion (prior-art 01 U3): the share of the sky the caster hides from this ground point, the exact
      // form factor of each face it shows the point (a polygon's: over its edges, the angle each subtends times the
      // vertical of their plane's normal, over 2 pi). A gable counts as its walls raised by half the rise, a quonset as
      // a box of its section's area, a bin as the rectangle through its axis facing the point (and its floor, seen from
      // under a hopper). Reaches ~0.7 of the caster's height, faded out at the quad's edge
      const ff = (a, b, c, e) => {
        const A = normalize(a), B = normalize(b), C = normalize(c), E = normalize(e);
        const edge = (v, w) => { const x = cross(v, w); return acos(dot(v, w).clamp(-1, 1)).mul(x.y.div(length(x).max(1e-6))); };
        return abs(edge(A, B).add(edge(B, C)).add(edge(C, E)).add(edge(E, A))).div(2 * Math.PI);
      };
      const ao = float(0).toVar(), lo = max(yb, P.y.add(0.01));
      const quad = (x0, z0, x1, z1, hi) => ff(vec3(x0, lo, z0).sub(P), vec3(x1, lo, z1).sub(P), vec3(x1, hi, z1).sub(P), vec3(x0, hi, z0).sub(P));
      If(shape.lessThan(0.5).or(shape.greaterThan(1.5)), () => {
        const hi = select(shape.lessThan(0.5), h.add(rise.mul(0.5)), hz.mul(0.785)).max(lo);
        const sx = select(P.x.greaterThan(0), hx, hx.negate()), sz = select(P.z.greaterThan(0), hz, hz.negate());
        If(abs(P.x).greaterThan(hx), () => { ao.addAssign(quad(sx, hz.negate(), sx, hz, hi)); });
        If(abs(P.z).greaterThan(hz), () => { ao.addAssign(quad(hx.negate(), sz, hx, sz, hi)); });
      }).Else(() => {
        const D = length(P.xz);
        If(D.greaterThan(hx), () => {
          const pr = vec2(P.z, P.x.negate()).div(D).mul(hx);
          ao.assign(quad(pr.x, pr.y, pr.x.negate(), pr.y.negate(), h.add(rise.mul(0.4)).max(lo)));
        }).ElseIf(P.y.lessThan(yb), () => {
          const b = hx.mul(0.886);
          ao.assign(ff(vec3(b.negate(), yb, b.negate()).sub(P), vec3(b, yb, b.negate()).sub(P), vec3(b, yb, b).sub(P), vec3(b.negate(), yb, b).sub(P)));
        });
      });
      const fx = select(shape.lessThan(1.5).and(shape.greaterThan(0.5)), hx, hz);
      const od = length(max(abs(P.xz).sub(vec2(hx, fx)), 0)), Mf = h.add(rise).mul(0.7).clamp(1.5, 12);
      const occ = ao.mul(0.7).mul(smoothstep(Mf, Mf.mul(0.5), od)).min(0.6);
      const lum = vec3(0.2126, 0.7152, 0.0722);
      const sunL = max(u.sunDir.y, 0).mul(u.sunGain).mul(u.clouds.shadow(positionWorld)).mul(u.sunTint);
      const amb = u.skyTint.mul(u.ambientGain), nf = vec3(u.nightFade);
      const ratio = dot(mix(nf, amb, u.lighting), lum).div(dot(mix(nf, sunL.add(amb), u.lighting), lum).max(1e-4));
      const T = dot(u.atmo.aerial(positionWorld, cameraPosition).T, lum);
      // the ground keeps its ambient where the sun is blocked, less what the caster hides of the sky
      const r = ratio.clamp(0, 1);
      return float(1).sub(r).mul(cov).add(r.mul(occ)).mul(T);
    })();
    const plane = new THREE.PlaneGeometry(1, 1, 6, 6); plane.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(plane, sMat);
    mesh.name = 'yard-shadows'; mesh.frustumCulled = false; mesh.count = 0; mesh.renderOrder = 1;
    group.add(mesh);
    shadowMesh = mesh;
  }
  const cast = (x, z, yaw, hx, hz, h, shape, rise, yb, over, p) => {
    if (nC >= CCAP) return;
    const i = nC++, [A0, A1, A2] = ca.map((a) => a.value.array);
    A0.set([x, groundYcpu(p, x, z), z, yaw], i * 4); A1.set([hx, h, hz, shape], i * 4); A2.set([rise, yb, over, 0], i * 4);
  };
  return {
    cast, mesh: shadowMesh,
    get count() { return nC; },
    get full() { return nC >= CCAP; },
    reset() { nC = 0; },
    flush() { for (const a of ca) a.value.needsUpdate = true; shadowMesh.count = nC; },
  };
}
