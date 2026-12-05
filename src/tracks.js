// Wheel tracks in the fields, GPU side (the canopy shell and the canola plants read them): the sprayer's tram lines and
// the windrower's and baler's tracks in cut hay, with the CPU lines machinery.js drives (sprayLinesCpu) and the cut
// progress the shell ramps standing hay down over (cutHayDist, cutHay). The field rectangle and the hay constants are
// landcover's.
import { float, vec2, floor, select, step, fract, clamp, length, max, min, abs, ceil } from 'three/tsl';
import { U32 } from './noise.js';
import { sloughSD, DRY } from './slough.js';
import { fieldRect, WINDROW, HAY_INSET, HAY, PASTURE } from './landcover.js';

// Sprayer wheel tracks (landcover research lane 1: tram lines follow the sprayer's wheels; booms 80-120 ft, UNVERIFIED;
// a grower example with 10 ft wheel spacing, SNIPPET), laid out as a controlled-traffic field is driven (machinery
// research 04; the Kentucky drone film's aerial): nL headland loops (1, or 2 in two fields of five) run round the
// field BOOM/2 + i BOOM inside its edge, corners rounded; the passes run with the field's seeding direction, the
// first one boom inside the side headlands, straight between the end headlands, and join in U-turns of radius
// BOOM/2 whose apex touches the innermost loop. Each line is a pair of wheel tracks GAUGE apart. machinery.js drives
// the same lines (sprayLinesCpu). Returns meters from the nearest wheel track's center line.
export const BOOM = 36.6, GAUGE = 3.05, CORNER = 9;
export function sprayLinesCpu(f) {
  const id = f.id / U32, fr = (x) => x - Math.floor(x);
  const ns = fr(Math.fround(id * 7.3)) >= 0.5, nL = fr(Math.fround(id * 5.7)) >= 0.6 ? 2 : 1, H = nL * BOOM;
  const c0 = ns ? f.x0 : f.z0, c1 = ns ? f.x1 : f.z1, a0 = ns ? f.z0 : f.x0, a1 = ns ? f.z1 : f.x1;
  const kmax = Math.floor((c1 - c0 - 2 * H - BOOM) / BOOM), cs = [];
  for (let k = 0; k <= kmax; k++) cs.push(c0 + H + BOOM / 2 + k * BOOM);
  return { ns, nL, H, c0, c1, a0, a1, cs };
}

// sd: the keep-out slough distance at xz when the caller has it (sloughSD)
export function trackDist(u, xz, f, sd = sloughSD(u, xz)) {
  const R = BOOM / 2, G2 = GAUGE / 2;
  const rc = fieldRect(u, xz), X0 = rc.x, Z0 = rc.y, X1 = rc.z, Z1 = rc.w;
  const ns = fract(f.id.mul(7.3)).greaterThanEqual(0.5);
  const c = select(ns, xz.x, xz.y), a = select(ns, xz.y, xz.x);
  const c0 = select(ns, X0, Z0), c1 = select(ns, X1, Z1), a0 = select(ns, Z0, X0), a1 = select(ns, Z1, X1);
  const nL = float(1).add(step(0.6, fract(f.id.mul(5.7)))), H = nL.mul(BOOM);
  const kmax = floor(c1.sub(c0).sub(H.mul(2)).sub(BOOM).div(BOOM));
  const cb = c0.add(H).add(R); // pass 0
  // straight passes between the end headlands
  const k = clamp(floor(c.sub(cb).div(BOOM).add(0.5)), 0, kmax.max(0));
  const inMid = a.greaterThan(a0.add(H)).and(a.lessThan(a1.sub(H))).and(kmax.greaterThanEqual(0));
  const dPass = select(inMid, abs(abs(c.sub(cb.add(k.mul(BOOM)))).sub(G2)), float(1e4));
  // U-turns: at the far end passes 2j and 2j + 1 join, at the near end 2j + 1 and 2j + 2
  const jf = clamp(floor(c.sub(cb).sub(R).div(2 * BOOM).add(0.5)), 0, floor(kmax.sub(1).div(2)).max(0));
  const rf = length(vec2(c.sub(cb.add(R).add(jf.mul(2 * BOOM))), a.sub(a1.sub(H))));
  const dFar = select(a.greaterThan(a1.sub(H)).and(kmax.greaterThanEqual(1)), abs(abs(rf.sub(R)).sub(G2)), float(1e4));
  const jn = clamp(floor(c.sub(cb).sub(R * 3).div(2 * BOOM).add(0.5)), 0, floor(kmax.sub(2).div(2)).max(0));
  const rn = length(vec2(c.sub(cb.add(R * 3).add(jn.mul(2 * BOOM))), a.sub(a0.add(H))));
  const dNear = select(a.lessThan(a0.add(H)).and(kmax.greaterThanEqual(2)), abs(abs(rn.sub(R)).sub(G2)), float(1e4));
  // headland loops: rounded rectangles inset R + i BOOM
  const pc = vec2(c.sub(c0.add(c1).mul(0.5)).abs(), a.sub(a0.add(a1).mul(0.5)).abs());
  const loop = (d) => {
    const q = pc.sub(vec2(c1.sub(c0).mul(0.5), a1.sub(a0).mul(0.5))).add(d + CORNER);
    return abs(abs(length(max(q, 0)).add(min(max(q.x, q.y), 0)).sub(CORNER)).sub(G2));
  };
  const dLoop = min(loop(R), select(nL.greaterThan(1.5), loop(R + BOOM), float(1e4)));
  // the sprayer's way in: a quarter turn of radius R from the inner loop's near side onto pass 0 (machinery.js)
  const dJoin = select(c.greaterThan(c0.add(H)).and(a.lessThan(a0.add(H))),
    abs(abs(length(vec2(c.sub(c0.add(H)), a.sub(a0.add(H)))).sub(R)).sub(G2)), float(1e4));
  // round a slough the machine drives the contour DRY m outside its outline (machinery.js dry): the tracks ring it,
  // and the straight ones stop there
  const dRing = abs(abs(sd.sub(DRY)).sub(G2));
  return min(select(sd.greaterThan(DRY), min(min(min(dPass, dLoop), min(dFar, dNear)), dJoin), float(1e4)), dRing);
}

// Wheel tracks in cut hay (machinery research 04): the windrower straddles the windrow it lays, and the tractor and
// round baler straddle it again when baling (the baler in the tractor's lines), so each windrow line carries a pair
// of tracks per machine, joined at the
// line ends by U-turn arcs of radius WINDROW/2 (hay.js balerAt: lines in order across the field, alternating
// direction, b = HAY_INSET inside the ends). Tracks exist where the machine has been: every line of a field already cut
// (or baled), and in the field being cut (baled) the lines behind the machine (u.cutProg, u.baleProg).
// Returns vec2(m to the nearest windrower track's center line, m to the nearest tractor or baler track's).
const HAY_TREAD = { windrower: 3.0, baling: 2.0 }; // wheel centers (MacDon M1170 2.93-3.29 m, OPENED; tractor and baler ~2.0 m, UNVERIFIED)
export function hayTracks(u, xz, f, hay, sd = sloughSD(u, xz)) {
  const W = WINDROW, R = W / 2, ns = f.ns.greaterThan(0.5);
  const across = select(ns, xz.x, xz.y), along = select(ns, xz.y, xz.x);
  const rc = fieldRect(u, xz);
  const c0 = select(ns, rc.x, rc.y), c1 = select(ns, rc.z, rc.w), b0 = select(ns, rc.y, rc.x).add(HAY_INSET), b1 = select(ns, rc.w, rc.z).sub(HAY_INSET);
  const li0 = ceil(c0.add(HAY_INSET).div(W).sub(0.5)), li1 = ceil(c1.sub(HAY_INSET).div(W).sub(0.5)).sub(1);
  const cl0 = li0.add(0.5).mul(W), nk = li1.sub(li0); // line slots 0..nk
  // passes: the line this point is on
  const li = clamp(floor(across.div(W)), li0, li1), cl = li.add(0.5).mul(W), dc = abs(across.sub(cl));
  const inPass = along.greaterThan(b0).and(along.lessThan(b1)).and(nk.greaterThanEqual(0));
  // U-turns: slots 2j, 2j + 1 join at the far end (b1), 2j + 1, 2j + 2 at the near end (b0)
  const kf = floor(across.sub(cl0).sub(R).div(2 * W).add(0.5)).mul(2), kn = floor(across.sub(cl0).sub(R + W).div(2 * W).add(0.5)).mul(2).add(1);
  const kA = select(along.greaterThanEqual(b1), clamp(kf, 0, nk.sub(1)), clamp(kn, 1, nk.sub(1)));
  const okA = select(along.greaterThanEqual(b1), nk.greaterThanEqual(1), nk.greaterThanEqual(2)).and(inPass.not());
  const cA = cl0.add(kA.mul(W)); // the arc's first line
  const rho = length(vec2(across.sub(cA.add(R)), along.sub(select(along.greaterThanEqual(b1), b1, b0))));
  const arcSide = select(along.greaterThanEqual(b1), along.greaterThanEqual(b1), along.lessThanEqual(b0));
  // where each machine has been: a pass point behind it on its line, an arc once its first line is done
  const behind = (prog, c) => c.lessThan(prog.x.sub(1)).or(abs(c.sub(prog.x)).lessThan(1).and(along.sub(prog.y).mul(prog.z).lessThan(0)));
  const inR = (r) => xz.x.greaterThan(r.x).and(xz.x.lessThan(r.z)).and(xz.y.greaterThan(r.y)).and(xz.y.lessThan(r.w));
  const cutDone = inR(u.cutRect).and(abs(hay.sub(HAY.standing)).lessThan(0.5)).and(select(inPass, behind(u.cutProg, cl), cA.lessThan(u.cutProg.x.sub(1))));
  const windrowed = hay.greaterThan(1.5).or(cutDone).and(f.crop.equal(float(PASTURE)));
  const baleDone = inR(u.baleRect).and(abs(hay.sub(HAY.windrows)).lessThan(0.5)).and(select(inPass, behind(u.baleProg, cl), cA.lessThan(u.baleProg.x.sub(1))));
  const baled = hay.greaterThan(2.5).or(baleDone).and(f.crop.equal(float(PASTURE)));
  // (round a slough on its DRY contour, as trackDist)
  const pair = (T) => min(select(sd.greaterThan(DRY), select(inPass, abs(dc.sub(T / 2)), select(okA.and(arcSide), abs(abs(rho.sub(R)).sub(T / 2)), float(1e4))), float(1e4)),
    abs(abs(sd.sub(DRY)).sub(T / 2)));
  const dW = select(windrowed, pair(HAY_TREAD.windrower), float(1e4));
  const dB = select(baled, pair(HAY_TREAD.baling), float(1e4)); // the baler runs in the tractor's lines
  return vec2(dW, dB);
}


// meters from xz to the hay laid so far in the field being cut (0 on it): the windrows of the passes before the current
// one, the current pass behind the machine, all inside cutRect. The shell (canopy.js) ramps standing hay down over it:
// a 0.55 -> 0.08 m step set per vertex zigzagged across the polar mesh's triangles at the cut edge
export function cutHayDist(u, xz, ns) {
  const across = select(ns.greaterThan(0.5), xz.x, xz.y), along = select(ns.greaterThan(0.5), xz.y, xz.x);
  const lo = floor(u.cutProg.x.div(WINDROW)).mul(WINDROW); // the current pass's low edge (cutProg.x is its center)
  const ahead = along.sub(u.cutProg.y).mul(u.cutProg.z);
  const laid = min(across.sub(lo), length(vec2(max(across.sub(lo.add(WINDROW)), 0), max(ahead, 0))));
  const r = u.cutRect;
  const out = length(vec2(max(max(r.x.sub(xz.x), xz.x.sub(r.z)), 0), max(max(r.y.sub(xz.y), xz.y.sub(r.w)), 0)));
  return max(max(laid, out), 0);
}
// in the field being cut (hay.js, the nearest one), standing hay behind the windrower reads as windrows (hay state 2)
export function cutHay(u, xz, hay, ns) {
  const inCut = xz.x.greaterThan(u.cutRect.x).and(xz.x.lessThan(u.cutRect.z)).and(xz.y.greaterThan(u.cutRect.y)).and(xz.y.lessThan(u.cutRect.w));
  const across = select(ns.greaterThan(0.5), xz.x, xz.y), along = select(ns.greaterThan(0.5), xz.y, xz.x);
  const c = floor(across.div(WINDROW)).add(0.5).mul(WINDROW);
  const laid = c.lessThan(u.cutProg.x.sub(1)).or(abs(c.sub(u.cutProg.x)).lessThan(1).and(along.sub(u.cutProg.y).mul(u.cutProg.z).lessThan(0)));
  return select(inCut.and(laid).and(abs(hay.sub(1)).lessThan(0.5)), float(2), hay);
}
