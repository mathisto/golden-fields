// Harvest (Matt, 2026-12-04): combines straight-cut the ripe winter wheat (landcover RIPE_SHARE). A field's id says
// whether a combine works it, has finished it, or has not started; where the combine is at time t is a closed-form
// schedule, so the CPU places the machine (machinery.js) and every shader asks the same schedule whether the crop at
// a point is cut yet (cutDelta): stubble behind the header, standing wheat ahead, on every field at any distance.
// The pattern (docs/research/machinery/combine.md): two rounds of the headland first, then back-and-forth lands
// across the field with U-turns in the opened headland. Corners of the rounds are square here (the machine pivots);
// ponytail: square headland corners, round them (loopAt) when a ride-along shows the snap.
import { Fn, float, vec2, floor, fract, min, abs, clamp, select, mod } from 'three/tsl';
import { WHEAT } from './landcover.js';
import { U32 } from './noise.js';

export const COMBINE = { W: 12.2, v: 1.67, share: 0.5, done: 0.25, busy: 0.6, stubble: 0.25 }; // 40 ft draper, 6 km/h, 25 cm stubble (combine.md); shares and busy AUTO
const fr = (x) => x - Math.floor(x);
// a per-field hash from its id that the GPU reproduces (its id is float(hash) / 2^32, as sprayLinesCpu)
const fh = (f, k) => fr(Math.fround((f.id / U32) * k));

// the field's plan: { state: 'work' | 'done' | 'standing', ... } or null when it is not ripe wheat
export function combinePlan(p, f) {
  if (!f.whole || f.crop !== WHEAT || f.hay !== 1) return null;
  const h = fh(f, 13.7);
  if (h >= COMBINE.share) return { state: h < COMBINE.share + COMBINE.done ? 'done' : 'standing' };
  return { state: 'work', ...layout(f.ns, [f.x0, f.z0, f.x1, f.z1]), off: fh(f, 29.3) };
}
// the schedule's lengths (the GPU twin repeats these lines)
function layout(ns, [x0, z0, x1, z1]) {
  const { W } = COMBINE;
  const c0 = ns ? x0 : z0, c1 = ns ? x1 : z1, a0 = ns ? z0 : x0, a1 = ns ? z1 : x1;
  const loop = (r) => { const d = (r + 0.5) * W; return 2 * (c1 - c0 - 2 * d + (a1 - a0 - 2 * d)); };
  const P0 = loop(0), P1 = loop(1), b0 = a0 + 2 * W, b1 = a1 - 2 * W;
  const n = Math.max(Math.floor((c1 - c0 - 4 * W) / W), 1), L = b1 - b0 + (Math.PI * W) / 2;
  const S = P0 + P1 + n * L;
  return { ns, c0, c1, a0, a1, P0, P1, b0, b1, n, L, S, period: S / COMBINE.v / COMBINE.busy };
}
// arc length now on plan pl at time t (past S: idle, the field all cut until the cycle starts again)
export function combineS(pl, t) {
  const tl = ((((t + pl.off * pl.period) % pl.period) + pl.period) % pl.period);
  return tl * COMBINE.v;
}
// the combine at arc length s: [x, z, hx, hz] or null when idle
export function combineAt(pl, s) {
  const { W } = COMBINE, { c0, c1, a0, a1, P0, P1, b0, b1, n, L } = pl;
  let c, a, hc, ha;
  if (s < P0 + P1) {
    const r = s < P0 ? 0 : 1, d = (r + 0.5) * W, u = r ? s - P0 : s;
    const La = a1 - a0 - 2 * d, Lc = c1 - c0 - 2 * d;
    if (u < La) [c, a, hc, ha] = [c0 + d, a0 + d + u, 0, 1];
    else if (u < La + Lc) [c, a, hc, ha] = [c0 + d + (u - La), a1 - d, 1, 0];
    else if (u < 2 * La + Lc) [c, a, hc, ha] = [c1 - d, a1 - d - (u - La - Lc), 0, -1];
    else [c, a, hc, ha] = [c1 - d - (u - 2 * La - Lc), a0 + d, -1, 0];
  } else {
    const v = s - P0 - P1, k = Math.floor(v / L);
    if (k >= n) return null;
    const u = v - k * L, st = b1 - b0, fwd = k % 2 === 0, cc = c0 + 2 * W + (k + 0.5) * W;
    if (u <= st) [c, a, hc, ha] = [cc, fwd ? b0 + u : b1 - u, 0, fwd ? 1 : -1];
    else {
      if (k === n - 1) return null;
      const R = W / 2, th = (u - st) / R, sg = fwd ? 1 : -1;
      [c, a, hc, ha] = [cc + R - R * Math.cos(th), (fwd ? b1 : b0) + sg * R * Math.sin(th), Math.sin(th), sg * Math.cos(th)];
    }
  }
  return pl.ns ? [c, a, hc, ha] : [a, c, ha, hc];
}

// ---------- GPU twin ----------
// meters of schedule since the combine cut the point at xz (> 0: cut, < 0: still standing). rect: the field's
// (fieldRect), id and ns its fieldAt id and windrow direction, t the time. Ripe wheat only: callers test crop and hay
const delta = Fn(({ xz, rect, id, ns, t }) => {
  const { W, v, share, done, busy } = COMBINE;
  const h = fract(id.mul(13.7)), alongZ = ns.greaterThan(0.5);
  const across = select(alongZ, xz.x, xz.y), along = select(alongZ, xz.y, xz.x);
  const c0 = select(alongZ, rect.x, rect.y), c1 = select(alongZ, rect.z, rect.w), a0 = select(alongZ, rect.y, rect.x), a1 = select(alongZ, rect.w, rect.z);
  const loop = (r) => c1.sub(c0).add(a1.sub(a0)).sub(4 * (r + 0.5) * W).mul(2);
  const P0 = loop(0), P1 = loop(1), b0 = a0.add(2 * W), b1 = a1.sub(2 * W);
  const n = floor(c1.sub(c0).sub(4 * W).div(W)).max(1), L = b1.sub(b0).add((Math.PI * W) / 2);
  const S = P0.add(P1).add(n.mul(L)), period = S.div(v * busy);
  const sNow = mod(t.add(fract(id.mul(29.3)).mul(period)), period).mul(v);
  // the point's place on the schedule: a headland round (by its nearest edge), or its land
  const dc = min(across.sub(c0), c1.sub(across)), da = min(along.sub(a0), a1.sub(along)), dm = min(dc, da);
  const r = select(dm.lessThan(W), float(0), float(1)), d = r.add(0.5).mul(W);
  const La = a1.sub(a0).sub(d.mul(2)), Lc = c1.sub(c0).sub(d.mul(2));
  const onA = dc.lessThan(da); // nearer a side running along: the left (c0) or right (c1) leg
  const sLoop = select(onA,
    select(across.sub(c0).lessThan(c1.sub(across)), clamp(along.sub(a0).sub(d), 0, La), La.add(Lc).add(clamp(a1.sub(d).sub(along), 0, La))),
    select(along.sub(a0).greaterThan(a1.sub(along)), La.add(clamp(across.sub(c0).sub(d), 0, Lc)), La.mul(2).add(Lc).add(clamp(c1.sub(d).sub(across), 0, Lc))));
  const k = clamp(floor(across.sub(c0).sub(2 * W).div(W)), 0, n.sub(1));
  const fwd = mod(k, 2).lessThan(0.5), into = clamp(select(fwd, along.sub(b0), b1.sub(along)), 0, b1.sub(b0));
  const sPt = select(dm.lessThan(2 * W), select(r.lessThan(0.5), float(0), P0).add(sLoop), P0.add(P1).add(k.mul(L)).add(into));
  // and while the combine works the lands, meters to the cut's edge (> 0 inside the cut): the shell's height ramps
  // over it, since its step from 0.8 m to the stubble, set per vertex, zigzagged across the polar mesh's triangles
  const vL = sNow.sub(P0).sub(P1), kN = floor(vL.div(L)), uN = vL.sub(kN.mul(L)), sg = select(mod(kN, 2).lessThan(0.5), float(1), float(-1));
  const aN = select(sg.greaterThan(0), b0.add(min(uN, b1.sub(b0))), b1.sub(min(uN, b1.sub(b0)))); // the cutterbar along
  const lo = c0.add(2 * W).add(kN.mul(W)), hi = lo.add(W), ahead = along.sub(aN).mul(sg); // > 0: ahead of the header
  const dBelow = min(vec2(lo.sub(across), ahead.negate().max(0)).length(), hi.sub(across)); // a land already cut: to the uncut lane ahead of the header
  const dLane = select(ahead.lessThan(0), min(hi.sub(across), ahead.negate()), min(ahead, across.sub(lo)).negate()); // this land
  const dAbove = min(vec2(across.sub(hi), ahead.max(0)).length(), across.sub(lo)).negate(); // still standing: to the cut lane behind it
  const dEdge = select(across.lessThan(lo), dBelow, select(across.lessThan(hi), dLane, dAbove));
  const lands = vL.greaterThan(0).and(kN.lessThan(n)).and(dm.greaterThanEqual(2 * W)).and(h.lessThan(share));
  const dl = select(h.lessThan(share), sNow.sub(sPt), select(h.lessThan(share + done), float(1e9), float(-1e9)));
  return vec2(dl, select(lands, dEdge, select(dl.greaterThan(0), float(1e9), float(-1e9))));
}, { xz: 'vec2', rect: 'vec4', id: 'float', ns: 'float', t: 'float', return: 'vec2' });
// vec2(meters of schedule since the combine cut xz (> 0: cut), meters to the cut's edge on the lands (> 0: cut))
export function cutDelta(u, xz, rect, f) {
  return delta({ xz: vec2(xz), rect, id: f.id, ns: f.ns, t: u.time });
}
// ripe wheat at fieldAt f (crop wheat, its hay slot 1)
export function isRipe(f) {
  return f.crop.equal(float(WHEAT)).and(abs(f.hay.sub(1)).lessThan(0.5));
}
