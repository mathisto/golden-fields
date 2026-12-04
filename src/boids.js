// Simulated blackbird flocks (docs/research/boids/SYNTHESIS.md): StarDisplay's core in SI accelerations, run on the
// GPU, one workgroup per flock. Each blackbird cell (birds.js blackbirdCells) flies episodes: the flock flushes up out
// of the crop, flies, and drops back in; birds below the crop top are not drawn, so an episode boundary never pops.
// A shot replays its episode from the seeded start (fixed 60 Hz steps, chunks of CHUNK steps per dispatch), so the
// same seed, params and t give the same pixels; live slider drags apply to the running flocks at once and mark them
// dirty, and the next exact follow (a shot) replays them.
import {
  Fn, If, Loop, float, int, uint, vec3, vec4, uniform, attributeArray, computeKernel, workgroupArray, workgroupBarrier,
  localId, workgroupId, instanceIndex, hash, floatBitsToUint, normalize, cross, dot, length, max, min, clamp, exp, abs,
  sin, cos, tan, sqrt, select, smoothstep, mix, step, atan, floor,
} from 'three/tsl';
import { birdMesh, blackbirdCells } from './birds.js';

const F = 24, N = 128; // flock slots, birds per slot (the workgroup)
const DT = 1 / 60, CHUNK = 2000, MAXK = 12, G = 9.81, TAU = Math.PI * 2, RNG = 1800;
const RH = 0.2; // m, separation's hard core
const NONE = 0xffffffff;

export function createBoids(u, H) {
  const Pb = attributeArray(F * N, 'vec4'); // position, landed (1)
  const Vb = attributeArray(F * N, 'vec4'); // velocity, bank (rad, + rolls the up vector to the right)
  const Sb = attributeArray(F * N, 'vec4'); // steering held between 20 Hz refreshes, ground height under the bird
  const Wb = attributeArray(F * N, 'vec4'); // OU wander, turn event heading
  const Ob = attributeArray(F * N, 'float'); // spin: the bird's turn rate (rad/s, + to the right), inertial spin model
  // per flock: (path ox, oz, amplitude, w), (path phases x1 x2 z1 z2), (height scale, count, episode start, reset),
  // (steps to run, first step, seconds past the last step, hash id)
  const FL = attributeArray(F * 4, 'vec4');
  const recs = [0, 1, 2].map(() => attributeArray(F * N, 'vec4'));
  const uSteps = uniform(0, 'int'), uT = uniform(0), uBlur = uniform(1); // uBlur: the wingbeat's amplitude left after frame blur

  // the closed-form leader path (birds.js), absolute time t
  const lead = (a, b, t) => vec3(
    a.x.add(a.z.mul(sin(a.w.mul(t).add(b.x)))).add(a.z.mul(0.35).mul(sin(a.w.mul(2.37).mul(t).add(b.y)))), 0,
    a.y.add(a.z.mul(sin(a.w.mul(1.31).mul(t).add(b.z)))).add(a.z.mul(0.35).mul(sin(a.w.mul(2.9).mul(t).add(b.w)))));

  const stepK = computeKernel(Fn(() => {
    const f = workgroupId.x, lid = localId.x;
    const gi = f.mul(N).add(lid);
    const fl0 = FL.element(f.mul(4)), fl1 = FL.element(f.mul(4).add(1)), fl2 = FL.element(f.mul(4).add(2)), fl3 = FL.element(f.mul(4).add(3));
    const hid = fl3.w.toUint();
    const hb = (c) => hash(hid.mul(131).add(lid.mul(7)).add(c));
    const alive = float(lid).lessThan(fl2.y);
    const informed = hb(4).lessThan(u.boidInformed);
    const delay = hb(3).mul(1.5); // s: the flush ripples out of the crop
    const pos = Pb.element(gi).xyz.toVar(), landed = Pb.element(gi).w.toVar();
    const vel = Vb.element(gi).xyz.toVar(), bank = Vb.element(gi).w.toVar();
    const steer = Sb.element(gi).xyz.toVar(), gy = Sb.element(gi).w.toVar();
    const wan = Wb.element(gi).xyz.toVar(), evA = Wb.element(gi).w.toVar(); // evA: an initiator's heading + 100, else 0
    const om = Ob.element(gi).toVar();

    If(fl2.w.greaterThan(0.5), () => { // a new episode: on the ground in a 12 m patch on the path, about to flush
      const L = lead(fl0, fl1, fl2.z), L1 = lead(fl0, fl1, fl2.z.add(1));
      const d = normalize(L1.sub(L).add(vec3(1e-4, 0, 0)));
      const p0 = L.add(vec3(hb(1).sub(0.5), 0, hb(2).sub(0.5)).mul(12));
      const g0 = H(p0.xz);
      pos.assign(vec3(p0.x, g0.add(0.2), p0.z));
      vel.assign(d.mul(u.boidSpeed.mul(0.6)).add(vec3(0, float(3).add(hb(5).mul(2)), 0)));
      bank.assign(0); steer.assign(vec3(0)); gy.assign(g0); wan.assign(vec3(0)); evA.assign(0); om.assign(0); landed.assign(0);
    });

    const shP = workgroupArray('vec4', N), shV = workgroupArray('vec4', N);
    const keys = Array.from({ length: MAXK }, () => uint(NONE).toVar());
    Loop({ start: int(0), end: uSteps, type: 'int', condition: '<' }, ({ i }) => {
      const k = fl3.y.toInt().add(i);
      const tau = float(k).mul(DT); // s into the episode
      const flying = alive.and(landed.lessThan(0.5)).and(tau.greaterThanEqual(delay));
      shP.element(lid).assign(vec4(pos, select(flying, float(1), float(0))));
      shV.element(lid).assign(vec4(vel, 0));
      workgroupBarrier();
      If(flying.and(float(i).lessThan(fl3.x)), () => {
        // ---- turn events: once in each boidTurnEvery window (at a hashed time) the boidTurnInit birds farthest out
        // along a hashed direction (adjacent birds at one edge) wheel boidTurnDeg and hold that heading for 2.5 s;
        // the rest only follow their neighbors, so the turn crosses the flock as a wave (01 finding 10)
        const every = max(u.boidTurnEvery, 1), m = floor(tau.div(every));
        const he = (c) => hash(hid.mul(977).add(m.toUint().mul(31)).add(uint(c)));
        const tEv = m.add(0.2).add(he(1).mul(0.6)).mul(every);
        const evOn = u.boidTurnEvery.greaterThan(0.5).and(tau.greaterThan(8)).and(tau.lessThan(u.boidEpisode.sub(15)));
        If(evOn.and(tau.greaterThanEqual(tEv)).and(tau.sub(DT).lessThan(tEv)), () => {
          const ea = he(2).mul(TAU), e = vec3(cos(ea), 0, sin(ea));
          const ahead = float(0).toVar();
          Loop({ start: int(0), end: fl2.y.toInt(), type: 'int', condition: '<', name: 'je' }, ({ je }) => {
            const q = shP.element(je);
            If(q.w.greaterThan(0.5).and(je.notEqual(lid.toInt())), () => { ahead.addAssign(step(0, dot(q.xyz.sub(pos), e))); });
          });
          If(ahead.lessThan(u.boidTurnInit), () => {
            const turn = select(he(3).lessThan(0.5), float(-1), float(1)).mul(u.boidTurnDeg).mul(he(4).mul(0.4).add(0.8)).mul(Math.PI / 180);
            evA.assign(atan(vel.z, vel.x).add(turn).add(100));
          });
        });
        If(tau.lessThan(tEv).or(tau.greaterThan(tEv.add(2.5))), () => { evA.assign(0); });
        // ---- steering, every third step per bird (20 Hz, staggered by id) ----
        If(k.add(lid.toInt()).mod(3).equal(0), () => {
          const fw = normalize(vel);
          const sep = vec3(0).toVar(), cen = vec4(0).toVar(), sep1 = vec4(0, 0, 0, 1e9).toVar(); // sep1: nearest's direction, r
          for (const key of keys) key.assign(uint(NONE));
          const cosB = cos(u.boidBlind.mul(Math.PI / 360));
          const sig = u.boidSep.mul(0.34);
          // all pairs from shared memory: separation all round; the k nearest outside the rear blind cone, kept as
          // a sorted list of (distance bits, index) keys, so ties break by index and the result is deterministic
          Loop({ start: int(0), end: fl2.y.toInt(), type: 'int', condition: '<', name: 'j' }, ({ j }) => {
            const q = shP.element(j);
            If(q.w.greaterThan(0.5).and(j.notEqual(lid.toInt())), () => {
              const d = q.xyz.sub(pos);
              const r2 = dot(d, d).max(1e-8), r = sqrt(r2), un = d.div(r);
              const w = select(r.lessThan(RH), float(1), exp(r.sub(RH).div(sig).pow2().negate()));
              sep.subAssign(un.mul(w));
              If(r.lessThan(sep1.w), () => { sep1.assign(vec4(un.mul(w), r)); });
              cen.addAssign(vec4(q.xyz, 1));
              If(dot(un, fw).greaterThanEqual(cosB.negate()), () => {
                const c = floatBitsToUint(r2).bitAnd(uint(~127 >>> 0)).bitOr(j.toUint()).toVar();
                for (const key of keys) { const lo = min(key, c).toVar(); c.assign(max(key, c)); key.assign(lo); }
              });
            });
          });
          const coh = vec3(0).toVar(), ali = vec3(0).toVar(), cs = vec3(0).toVar(), n = float(0).toVar();
          keys.forEach((key, s) => {
            If(int(s).lessThan(u.boidK.toInt()).and(key.notEqual(uint(NONE))), () => {
              const jj = key.bitAnd(uint(127));
              const d = shP.element(jj).xyz.sub(pos);
              const r = length(d).max(1e-4), un = d.div(r);
              coh.addAssign(un.mul(step(RH, r)));
              cs.addAssign(un);
              ali.addAssign(normalize(shV.element(jj).xyz).sub(fw));
              n.addAssign(1);
            });
          });
          const nn = max(n, 1);
          // edge birds cohere harder; a quarter as hard up and down (OURS: full 3D cohesion squashed the flock to a 0.6 m sheet)
          const cohA = coh.div(length(coh).max(1e-4)).mul(u.boidCoh).mul(length(cs).div(nn)).mul(vec3(1, 0.25, 1));
          const aliR = ali.div(nn), aliA0 = aliR.div(max(length(aliR), 1)).mul(u.boidAli);
          // inertial spin (03 item 21, Cavagna/Attanasi): sideways, alignment does not steer the heading directly but
          // torques a turn rate with inertia, d(om)/dt = J * (the neighbors' mean heading to the right) - eta * om, and
          // the bird turns at om. Second order, so a turn crosses the flock as a wave instead of diffusing (starlings
          // 10-20 m/s); up and down, alignment stays first order
          const Rs = normalize(cross(fw, vec3(0, 1, 0)));
          om.assign(clamp(om.add(float(3 * DT).mul(u.boidSpinJ.mul(dot(aliR, Rs)).sub(u.boidSpinEta.mul(om)))), -3, 3));
          const aliA = select(u.boidSpinJ.greaterThan(0), aliA0.sub(Rs.mul(dot(aliA0, Rs))).add(Rs.mul(om.mul(length(vel)))), aliA0);
          // separation from all birds in reach, or (boidSepOne) from the single nearest, which lets birds slip past the
          // rest: Hemelrijk and Hildenbrandt 2015 matched real swapping that way (01 finding 15)
          const sepA = select(u.boidSepOne.greaterThan(0.5), sep1.xyz.negate().mul(u.boidSepW), sep.mul(u.boidSepW).div(max(u.boidK, 1)));
          // informed birds: toward a point 3 s ahead on the path
          const L = lead(fl0, fl1, fl2.z.add(tau).add(3));
          const gd = vec3(L.x.sub(pos.x), 0, L.z.sub(pos.z));
          const goalA = select(informed, gd.div(length(gd).max(1e-3)).sub(vec3(fw.x, 0, fw.z)).mul(u.boidGoal), vec3(0));
          // home: a soft pull back toward the cell, only when heading out past the home radius
          const rel = vec3(pos.x.sub(fl0.x), 0, pos.z.sub(fl0.y)), rr = length(rel).max(1e-3);
          const out = max(dot(fw, rel.div(rr)), 0).mul(smoothstep(u.boidHome.mul(0.8), u.boidHome.mul(1.2), rr));
          const homeA = rel.div(rr).mul(out.mul(-3));
          // height: a damped spring to the flock's height over the ground; in the last seconds, down into the crop
          gy.assign(H(pos.xz));
          const land = smoothstep(u.boidEpisode.sub(12), u.boidEpisode.sub(3), tau);
          const want = mix(fl2.x.mul(u.boidHeight).add(hb(6).sub(0.5).mul(6)), float(-2), land); // each bird its own layer, +-3 m
          const altA = clamp(want.sub(pos.y.sub(gy)).mul(u.boidLayer).sub(vel.y.mul(0.5)), -6, 6);
          // wander: an Ornstein-Uhlenbeck process (0.7 s correlation), hashed from (flock, bird, step)
          const hn = (c) => hash(k.toUint().mul(uint(2654435761)).add(hid.mul(131)).add(lid.mul(7)).add(c));
          const xi = vec3(hn(11), hn(12), hn(13)).sub(0.5).mul(2 * Math.sqrt(3));
          const aOU = Math.exp((-3 * DT) / 0.7);
          wan.assign(wan.mul(aOU).add(xi.mul(u.boidNoise.mul(Math.sqrt(1 - aOU * aOU)))));
          // the flock holds together: a weak pull to the centroid past the closed-form flock's radius (OURS: with k = 7
          // a group of eight can lose contact and drift off as its own flock)
          const toC = cen.xyz.div(max(cen.w, 1)).sub(pos), dc = length(toC).max(1e-3);
          const rf = sqrt(fl2.y).mul(0.9).add(3);
          const cenA = toC.div(dc).mul(smoothstep(rf, rf.mul(2.5), dc).mul(2)).mul(step(0.5, cen.w));
          // an initiator steers hard to its event heading (the bank limit caps the turn rate)
          const evD = vec3(cos(evA.sub(100)), 0, sin(evA.sub(100)));
          const turnA = select(evA.greaterThan(50), evD.sub(vec3(fw.x, 0, fw.z)).mul(30), vec3(0));
          const s = sepA.add(cohA).add(cenA).add(aliA).add(goalA).add(homeA).add(turnA).add(vec3(0, altA, 0)).add(wan);
          steer.assign(s.div(max(length(s).div(40), 1)));
        });

        // ---- flight, every step: lift with the speed squared, tilted by the bank; thrust and drag; cruise spring ----
        const sp = length(vel).max(0.1), fw = vel.div(sp);
        const R0 = normalize(cross(fw, vec3(0, 1, 0))), U0 = cross(R0, fw);
        const bmax = u.boidBank.mul(Math.PI / 180);
        const latMax = tan(bmax).mul(G);
        const aLat = clamp(dot(steer, R0), latMax.negate(), latMax);
        bank.assign(clamp(bank.add(float(DT).mul(u.boidRollIn.mul(aLat).div(G).sub(u.boidRollOut.mul(sin(bank))))), bmax.negate(), bmax));
        const upB = U0.mul(cos(bank)).add(R0.mul(sin(bank)));
        const kq = sp.div(u.boidSpeed).pow2();
        const lift = upB.mul(kq.mul(G)).sub(vec3(0, G, 0)).add(vec3(0, abs(aLat).mul(abs(sin(bank))), 0));
        const takeoff = vec3(0, max(float(1).sub(kq), 0).mul(G).mul(smoothstep(4, 0, tau)), 0); // flapping hard off the ground
        const a = steer.sub(R0.mul(dot(steer, R0))).add(R0.mul(aLat)).add(lift).add(takeoff)
          .add(fw.mul(float(G / 3.3).mul(float(1).sub(kq)).add(u.boidSpeed.sub(sp))));
        const v2 = vel.add(a.mul(DT)).toVar();
        const s2 = length(v2).max(1e-3);
        v2.assign(v2.mul(clamp(s2, u.boidSpeed.mul(0.5), u.boidSpeed.mul(1.5)).div(s2)));
        vel.assign(v2);
        pos.addAssign(v2.mul(DT));
        // the ground: landing birds settle into the crop; the rest are held above it
        If(pos.y.lessThan(gy.add(0.5)).and(tau.greaterThan(u.boidEpisode.sub(12))), () => { landed.assign(1); })
          .Else(() => {
            If(pos.y.lessThan(gy.add(0.3)).and(tau.greaterThan(delay.add(0.5))), () => { pos.y.assign(gy.add(0.3)); vel.y.assign(max(vel.y, 0)); });
          });
      });
      workgroupBarrier();
    });
    Pb.element(gi).assign(vec4(pos, landed));
    Vb.element(gi).assign(vec4(vel, bank));
    Sb.element(gi).assign(vec4(steer, gy));
    Wb.element(gi).assign(vec4(wan, evA));
    Ob.element(gi).assign(om);
  })(), [N]);

  // the three bird records (birdMesh), extrapolated to the frame's time; wings as the closed-form blackbirds
  const prepK = Fn(() => {
    const gi = instanceIndex, f = gi.div(N), lid = gi.mod(N);
    const fl2 = FL.element(f.mul(4).add(2)), fl3 = FL.element(f.mul(4).add(3));
    const p = Pb.element(gi), v = Vb.element(gi);
    const vis = float(lid).lessThan(fl2.y).and(p.w.lessThan(0.5)).and(p.y.greaterThan(Sb.element(gi).w.add(0.9)));
    const q = (c) => hash(fl3.w.toUint().mul(131).add(lid.toUint().mul(7)).add(c));
    // flap bursts and glides (~1.2 Hz), the glide on spread wings swept back a little, as starlings do (it was a full fold
    // to a dart, snapping in and out about once a second: the flock convulsed). The 12 Hz beat fades toward its mean
    // pose when a frame spans too much of a cycle (uBlur): a sharp wing at a random phase each frame twitches
    const gate = smoothstep(-0.5, 0.2, sin(uT.mul(TAU).mul(q(7).mul(0.3).add(1.1)).add(q(8).mul(TAU)))).mul(uBlur);
    const ph = uT.mul(TAU * 12).add(q(9).mul(TAU));
    const th1 = gate.mul(0.7).mul(sin(ph)).add(0.04);
    const th2 = gate.mul(0.9).mul(sin(ph.sub(0.5))).add(0.02);
    recs[0].element(gi).assign(vec4(p.xyz.add(v.xyz.mul(fl3.z)), select(vis, float(0.37), float(0))));
    recs[1].element(gi).assign(vec4(v.xyz.add(vec3(0, 0, 1e-4)), v.w));
    recs[2].element(gi).assign(vec4(th1, th2, 2, float(1).sub(gate).mul(0.18)));
  })().compute(F * N);

  const mesh = birdMesh(u, recs.map((r) => r.value), F * N);
  mesh.name = 'boids';
  mesh.count = F * N;

  const slots = new Array(F).fill(null); // { key, c, start, k, reset, dirty }
  const stats = { flocks: 0, birds: 0, steps: 0 };
  let pkey = '';
  function follow(camera, p, t, renderer, exact = false) {
    mesh.visible = (p.birds ?? 1) > 0.5 && (p.boids ?? 0) > 0.5;
    if (!mesh.visible || !renderer) return;
    const key = JSON.stringify(p);
    if (key !== pkey) { pkey = key; for (const S of slots) if (S) S.dirty = true; }
    const E = p.boidEpisode;
    const cx = camera.position.x, cz = camera.position.z;
    const want = new Map();
    for (const c of blackbirdCells(p, cx, cz, RNG).sort((a, b) => Math.hypot(a.ox - cx, a.oz - cz) - Math.hypot(b.ox - cx, b.oz - cz)).slice(0, F)) {
      const r0 = c.r(8), e = Math.floor(t / E - r0);
      want.set(`${p.seed}|${p.boidSeed}|${E}|${c.i},${c.j},${e}`, { c, e, start: (e + r0) * E });
    }
    for (let s = 0; s < F; s++) if (slots[s] && !want.has(slots[s].key)) slots[s] = null;
    const held = new Set(slots.filter(Boolean).map((S) => S.key));
    for (const [k, w] of want) {
      if (held.has(k)) continue;
      const s = slots.indexOf(null);
      if (s < 0) break;
      slots[s] = { key: k, ...w, k: 0, reset: true, dirty: false };
    }
    const A = FL.value.array;
    let maxNeed = 0, anyReset = false;
    stats.flocks = 0; stats.birds = 0; stats.near = null;
    let nd = Infinity;
    for (let s = 0; s < F; s++) {
      const S = slots[s], o = s * 16;
      if (!S) { A[o + 9] = 0; A[o + 11] = 0; A[o + 12] = 0; continue; }
      const kNow = Math.max(0, Math.floor((t - S.start) / DT));
      if (kNow < S.k || (exact && S.dirty)) { S.k = 0; S.reset = true; }
      if (S.reset) S.dirty = false;
      S.need = kNow - S.k;
      maxNeed = Math.max(maxNeed, S.need);
      anyReset ||= S.reset;
      const { c } = S;
      A.set([c.ox, c.oz, c.tx[0][0], c.tx[0][1], c.tx[0][2], c.tx[1][2], c.tz[0][2], c.tz[1][2], c.alt / 12, c.count, S.start, 0,
        0, 0, (t - S.start) - kNow * DT, ((Math.imul(c.i, 73856093) ^ Math.imul(c.j, 19349663) ^ Math.imul(S.e, 83492791) ^ Math.imul((p.seed | 0) * 1000 + (p.boidSeed | 0), 0x9e3779b1)) >>> 8)], o);
      stats.flocks++; stats.birds += c.count;
      const lx = c.ox + c.tx[0][0] * Math.sin(c.tx[0][1] * t + c.tx[0][2]) + c.tx[1][0] * Math.sin(c.tx[1][1] * t + c.tx[1][2]);
      const lz = c.oz + c.tz[0][0] * Math.sin(c.tz[0][1] * t + c.tz[0][2]) + c.tz[1][0] * Math.sin(c.tz[1][1] * t + c.tz[1][2]);
      const d = Math.hypot(lx - cx, lz - cz);
      if (d < nd) { nd = d; stats.near = [Math.round(lx), Math.round(lz), Math.round(t - S.start)]; } // path point, s into the episode
    }
    stats.steps = maxNeed;
    // chunks: one dispatch runs at most CHUNK steps (the browser's GPU watchdog)
    while (maxNeed > 0 || anyReset) {
      const steps = Math.min(maxNeed, CHUNK);
      for (let s = 0; s < F; s++) {
        const S = slots[s];
        if (!S) continue;
        const n = Math.min(S.need, steps);
        A[s * 16 + 11] = S.reset ? 1 : 0; A[s * 16 + 12] = n; A[s * 16 + 13] = S.k;
        S.k += n; S.need -= n; S.reset = false;
      }
      uSteps.value = steps;
      FL.value.needsUpdate = true;
      renderer.compute(stepK);
      maxNeed -= steps; anyReset = false;
    }
    for (let s = 0; s < F; s++) A[s * 16 + 11] = 0;
    // frame blur: beat cycles per frame (sim time, so play rate counts; a jump keeps the last value). Full beat up to
    // 1/5 cycle a frame (60 fps), down to 30% by 2/5 (30 fps)
    const dtf = t - uT.value;
    if (dtf >= 0 && dtf < 0.1) uBlur.value = Math.min(1, Math.max(0.3, (0.4 - 12 * dtf) / 0.2 + 0.3));
    uT.value = t;
    FL.value.needsUpdate = true;
    renderer.compute(prepK);
  }
  stepK.dispatchSize = [F, 1, 1];
  // the bars (SYNTHESIS): per live flock, from a GPU readback: birds up, centroid, height over the ground, speed,
  // polarization (|mean heading|), mean nearest-neighbor distance, and the shape's axes (sqrt of the covariance's
  // eigenvalues, longest first)
  async function probe(renderer) {
    const [P, V, S] = await Promise.all([Pb, Vb, Sb].map((b) => renderer.getArrayBufferAsync(b.value).then((x) => new Float32Array(x))));
    const out = [];
    slots.forEach((Sl, s) => {
      if (!Sl) return;
      const up = [];
      for (let b = 0; b < Sl.c.count; b++) { const i = (s * N + b) * 4; if (P[i + 3] < 0.5 && P[i + 1] > S[i + 3] + 0.9) up.push(i); }
      const r = { slot: s, cell: [Sl.c.i, Sl.c.j], tEp: +(Sl.k * DT).toFixed(1), count: Sl.c.count, up: up.length };
      if (up.length > 1) {
        const m = [0, 1, 2].map((k) => up.reduce((a, i) => a + P[i + k], 0) / up.length);
        const h = [0, 1, 2].map((k) => up.reduce((a, i) => a + V[i + k] / Math.hypot(V[i], V[i + 1], V[i + 2]), 0) / up.length);
        let nnd = 0;
        for (const i of up) { let d = Infinity; for (const j of up) if (j !== i) d = Math.min(d, Math.hypot(P[i] - P[j], P[i + 1] - P[j + 1], P[i + 2] - P[j + 2])); nnd += d; }
        const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
        for (const i of up) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a][b] += (P[i + a] - m[a]) * (P[i + b] - m[b]) / up.length;
        Object.assign(r, { at: m.map(Math.round), agl: +(m[1] - up.reduce((a, i) => a + S[i + 3], 0) / up.length).toFixed(1),
          speed: +(up.reduce((a, i) => a + Math.hypot(V[i], V[i + 1], V[i + 2]), 0) / up.length).toFixed(1),
          bankDeg: +(up.reduce((a, i) => a + Math.abs(V[i + 3]), 0) / up.length * 180 / Math.PI).toFixed(0),
          polar: +Math.hypot(...h).toFixed(3), nnd: +(nnd / up.length).toFixed(2), axes: eig3(C).map((e) => +Math.sqrt(Math.max(e, 0)).toFixed(1)) });
      }
      out.push(r);
    });
    const med = (k, f = (r) => r[k]) => { const v = out.filter((r) => r.polar !== undefined).map(f).sort((x, y) => x - y); return v.length ? +v[v.length >> 1].toFixed(2) : null; };
    out.median = { polar: med('polar'), nnd: med('nnd'), bankDeg: med('bankDeg'), agl: med('agl'), speed: med('speed'),
      long: med(0, (r) => r.axes[0]), thick: med(0, (r) => r.axes[2]), longOverThick: med(0, (r) => r.axes[0] / Math.max(r.axes[2], 0.05)) };
    return out;
  }
  // a full replay of every live flock, timed (wall clock until the bars' readback lands), and its bars; `before` runs
  // after the queue drains and right before the replay (in one task, so no live frame can land between them)
  async function replay(renderer, camera, p, t, before) {
    await renderer.getArrayBufferAsync(FL.value);
    before?.();
    for (const S of slots) if (S) S.dirty = true;
    const t0 = performance.now();
    follow(camera, p, t, renderer, true);
    const r = { steps: stats.steps, flocks: stats.flocks, birds: stats.birds, cpuMs: +(performance.now() - t0).toFixed(1) };
    const bars = await probe(renderer); // its readback is encoded now, before any live frame
    return { ms: +(performance.now() - t0).toFixed(1), ...r, ...bars.median };
  }
  // the bars over time (SYNTHESIS M2), from a replay to t and then `dur` s (20: a turn event per flock) of steps read back at `hz`:
  // - swap: per bird, the share of its 7 nearest still among them 3 s later (frozen offsets score 1; starlings'
  //   border birds turn theirs over in 0.8-2.5 s, 01 finding 15)
  // - turn wave: in each flock's sharpest turn (mean heading, at least 25 deg over 3 s), each bird's onset (the time it
  //   has turned half the flock's turn), and the wave speed: meters from the first five to turn against onset time,
  //   a least-squares slope (starlings 9.4-21.3 m/s, linear, 01 finding 10)
  async function track(renderer, camera, p, t, before, dur = 20, hz = 20) {
    await renderer.getArrayBufferAsync(FL.value);
    before?.();
    for (const S of slots) if (S) S.dirty = true;
    const fr = [];
    for (let i = 0; i <= dur * hz; i++) {
      follow(camera, p, t + i / hz, renderer, i === 0);
      const [P, V, S, W] = await Promise.all([Pb, Vb, Sb, Wb].map((b) => renderer.getArrayBufferAsync(b.value).then((x) => new Float32Array(x))));
      fr.push({ P, V, S, W, k: slots.map((Sl) => Sl?.k) });
    }
    const out = [];
    slots.forEach((Sl, s) => {
      if (!Sl) return;
      const ids = [];
      for (let b = 0; b < Sl.c.count; b++) {
        const i = (s * N + b) * 4;
        if (fr.every((f) => f.P[i + 3] < 0.5 && f.P[i + 1] > f.S[i + 3] + 0.9)) ids.push(i);
      }
      const r = { slot: s, up: ids.length, tEp: +(fr[0].k[s] * DT).toFixed(1) };
      // turn events: the most initiators at once, and when (s after t)
      fr.forEach((f, n) => { let c = 0; for (let b = 0; b < Sl.c.count; b++) c += f.W[(s * N + b) * 4 + 3] > 50; if (c > (r.init ?? 0)) { r.init = c; r.initAt = n / hz; } });
      out.push(r);
      if (ids.length < 12) return;
      const d2 = (f, i, j) => (f.P[i] - f.P[j]) ** 2 + (f.P[i + 1] - f.P[j + 1]) ** 2 + (f.P[i + 2] - f.P[j + 2]) ** 2;
      const knn = (f, i) => ids.filter((j) => j !== i).sort((a, b) => d2(f, i, a) - d2(f, i, b)).slice(0, 7);
      const f3 = fr[Math.min(3 * hz, fr.length - 1)];
      r.swap = +(ids.reduce((a, i) => { const n3 = new Set(knn(f3, i)); return a + knn(fr[0], i).filter((j) => n3.has(j)).length / 7; }, 0) / ids.length).toFixed(2);
      // twitch: each bird's bank and heading against their own moving average over +-5 samples (1/6 s at 60 Hz): the
      // RMS wobble above ~5 Hz, in degrees. A smooth turn is ~0; a bird rocking at the 20 Hz steering refresh is not
      const jit = (g) => { let q = 0, m = 0; for (const i of ids) { const a = fr.map((f) => g(f, i));
        for (let n = 1; n < a.length; n++) a[n] -= TAU * Math.round((a[n] - a[n - 1]) / TAU);
        for (let n = 5; n + 5 < a.length; n++) { let mu = 0; for (let k = -5; k <= 5; k++) mu += a[n + k]; const d = a[n] - mu / 11; q += d * d; m++; } }
        return +(Math.sqrt(q / Math.max(m, 1)) * 180 / Math.PI).toFixed(2); };
      r.bankJit = jit((f, i) => f.V[i + 3]);
      r.headJit = jit((f, i) => Math.atan2(f.V[i + 2], f.V[i]));
      // the flock's heading (unwrapped), and its sharpest 3 s turn
      const hd = (f, i) => Math.atan2(f.V[i + 2], f.V[i]);
      const unwrap = (a) => { for (let n = 1; n < a.length; n++) a[n] -= TAU * Math.round((a[n] - a[n - 1]) / TAU); return a; };
      const th = unwrap(fr.map((f) => Math.atan2(ids.reduce((a, i) => a + f.V[i + 2], 0), ids.reduce((a, i) => a + f.V[i], 0))));
      const w = 3 * hz;
      // the turn event's 3 s from its start, if one starts in the record, else the flock's sharpest 3 s
      let i0 = 0;
      const ev = fr.findIndex((f) => { for (let b = 0; b < Sl.c.count; b++) if (f.W[(s * N + b) * 4 + 3] > 50) return true; return false; });
      if (ev >= 0 && ev + w < th.length) i0 = ev;
      else for (let n = 0; n + w < th.length; n++) if (Math.abs(th[n + w] - th[n]) > Math.abs(th[i0 + w] - th[i0])) i0 = n;
      r.event = ev >= 0 && i0 === ev;
      const turn = th[i0 + w] - th[i0];
      r.turnDeg = Math.round(turn * 180 / Math.PI);
      if (Math.abs(turn) < 25 * Math.PI / 180) return;
      const on = [];
      for (const i of ids) {
        const a = unwrap(fr.slice(i0, i0 + w + 1).map((f) => hd(f, i)));
        const n = a.findIndex((x) => (x - a[0]) * Math.sign(turn) >= Math.abs(turn) / 2);
        if (n > 0) { const x0 = (a[n - 1] - a[0]) * Math.sign(turn), x1 = (a[n] - a[0]) * Math.sign(turn); on.push({ i, t: (n - 1 + (Math.abs(turn) / 2 - x0) / Math.max(x1 - x0, 1e-6)) / hz }); }
      }
      if (on.length < 12) return;
      on.sort((a, b) => a.t - b.t);
      const fm = fr[i0 + (w >> 1)];
      const c = [0, 1, 2].map((k) => on.slice(0, 5).reduce((a, o) => a + fm.P[o.i + k], 0) / 5);
      const xs = on.map((o) => o.t), ys = on.map((o) => Math.hypot(fm.P[o.i] - c[0], fm.P[o.i + 1] - c[1], fm.P[o.i + 2] - c[2]));
      const mx = xs.reduce((a, x) => a + x, 0) / xs.length, my = ys.reduce((a, y) => a + y, 0) / ys.length;
      const sxy = xs.reduce((a, x, n) => a + (x - mx) * (ys[n] - my), 0), sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0), syy = ys.reduce((a, y) => a + (y - my) ** 2, 0);
      r.waveMs = +(sxy / Math.max(sxx, 1e-9)).toFixed(1);
      r.waveR2 = +(sxy * sxy / Math.max(sxx * syy, 1e-9)).toFixed(2);
      r.crossS = +(xs[Math.floor(xs.length * 0.9)] - xs[Math.floor(xs.length * 0.1)]).toFixed(2); // 10th to 90th percentile onset
      r.spanM = +Math.max(...ys).toFixed(1);
    });
    const med = (k) => { const v = out.filter((r) => r[k] !== undefined).map((r) => r[k]).sort((x, y) => x - y); return v.length ? v[v.length >> 1] : null; };
    return { median: { swap: med('swap'), waveMs: med('waveMs'), waveR2: med('waveR2'), crossS: med('crossS'), turns: out.filter((r) => r.waveMs !== undefined).length }, flocks: out };
  }
  // flock centers for the follow camera (main.js, F): centroid and mean velocity of the birds up, per live flock, from a
  // readback (at most one in flight, so a frame or two old) with the time it was taken; only while someone asks
  const ctr = { list: [], t: 0, pending: false };
  function centers(renderer) {
    if (!ctr.pending && mesh.visible) {
      ctr.pending = true;
      const t = uT.value, live = slots.map((S) => S && { key: S.key, count: S.c.count });
      Promise.all([Pb, Vb, Sb].map((b) => renderer.getArrayBufferAsync(b.value).then((x) => new Float32Array(x)))).then(([P, V, S]) => {
        ctr.list = [];
        live.forEach((L, s) => {
          if (!L) return;
          const c = [0, 0, 0], v = [0, 0, 0];
          let n = 0;
          for (let b = 0; b < L.count; b++) {
            const i = (s * N + b) * 4;
            if (P[i + 3] < 0.5 && P[i + 1] > S[i + 3] + 0.9) { n++; for (let k = 0; k < 3; k++) { c[k] += P[i + k]; v[k] += V[i + k]; } }
          }
          if (n >= 5) ctr.list.push({ key: L.key, n, c: c.map((x) => x / n), v: v.map((x) => x / n) });
        });
        ctr.t = t; ctr.pending = false;
      }, () => { ctr.pending = false; });
    }
    return ctr;
  }
  function dispose() { mesh.geometry.dispose(); mesh.material.dispose(); }
  return { mesh, follow, dispose, stats, probe, replay, track, centers };
}

// eigenvalues of a symmetric 3x3 (the closed form for real roots), largest first
function eig3(A) {
  const p1 = A[0][1] ** 2 + A[0][2] ** 2 + A[1][2] ** 2, q = (A[0][0] + A[1][1] + A[2][2]) / 3;
  if (p1 < 1e-12) return [A[0][0], A[1][1], A[2][2]].sort((a, b) => b - a);
  const p2 = (A[0][0] - q) ** 2 + (A[1][1] - q) ** 2 + (A[2][2] - q) ** 2 + 2 * p1, p = Math.sqrt(p2 / 6);
  const B = A.map((row, i) => row.map((v, j) => (v - (i === j ? q : 0)) / p));
  const det = B[0][0] * (B[1][1] * B[2][2] - B[1][2] * B[2][1]) - B[0][1] * (B[1][0] * B[2][2] - B[1][2] * B[2][0]) + B[0][2] * (B[1][0] * B[2][1] - B[1][1] * B[2][0]);
  const phi = Math.acos(Math.min(1, Math.max(-1, det / 2))) / 3;
  const e1 = q + 2 * p * Math.cos(phi), e3 = q + 2 * p * Math.cos(phi + (2 * Math.PI) / 3);
  return [e1, 3 * q - e1 - e3, e3];
}
