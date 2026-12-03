// What the mixer hears, once per frame (live) or per 16 ms step (offline shots): a small Float32 snapshot built from
// the same fields the picture reads. The mixer does the DSP; this file only decides levels, covers and brightness.
//
// The wind bed (M1, v2 after Matt's first listen): the crop is an area source around the listener. A near ring of
// voices stands for the plants within ~8 m, a far ring for the field out to ~200 m; each ring's share of the bed is
// the area integral of 1 / (r^2 + h^2) over its annulus, so the near plants carry about a third at eye height and
// fade fast as the listener climbs. Each voice samples the one wind (windAtCpu, gusts only, no canopy wave) and the
// cover at its point. An air voice ("whoosh" at the ears) follows the wind at the listener's height.
//
// Point emitters (M2): records {id, kind, x, y, z, v, level at 1 m, freq, on/off times} that the mixer evaluates at
// retarded time, so arrival delay and Doppler fall out of the geometry (SYNTHESIS "Doppler and arrival delay").
//
// Layout (keep in step with worklet/mixer.js): [0] seq (Int32, seqlock), [1] layout, [2] world t, [3] listener yaw
// (rad), [4] eye height above ground (m), [5] wind at the listener (m/s), [6] air voice dB(A), then VOICES x
// [bearing, kind, dB(A), brightness (low-pass multiplier)]; then at EH the emitter header (count, listener x y z,
// world t as hi + lo floats, time rate, speed of sound, air T, RH, wind bearing (toward, rad), U10, sun elevation)
// and REC floats per record: [id, kind, x, y, z, vx, vy, vz, dB SPL at 1 m, freq (aspen: taps per second), on - t,
// off - t, height above ground, a (aeolian: Q; aspen: flutter Hz)]. Positions are at world time t; the mixer moves them on by velocity.
import { windAtCpu, windClock, windDirCpu, windProfileCpu } from '../wind.js';
import { fieldAtCpu, fieldMemoFrame, gridDistCpu, NATIVE, WOODS, PASTURE } from '../landcover.js';
import { beltsAt, beltPoint } from '../shelterbelts.js';
import { roadDcpu, roadOffCpu, roadCenterXcpu, XS, groundYcpu } from '../road.js';
import { fenceSidesCpu } from '../roadside.js';
import { listBluffs } from '../bluff.js';
import { vehicleSources } from '../cars.js';
import { birdSources } from '../birds.js';
import { listSloughs } from '../slough.js';
import { herdsAt } from '../cattle.js';
import { fowlOf } from '../waterfowl.js';
import { machinesAround } from '../machinery.js';
import { baleDrops, BALER } from '../hay.js';
import { trainsAround, TRAIN_SPEED, LOCO, TRAIN_GAP } from '../trains.js';
import { crossingsAround, crossingState } from '../crossings.js';
import { GRID_EW } from '../landcover.js';
import { placeTurbines, rotorCpu, MAX_TURBINES } from '../turbines.js';

export const NEAR = 4, FAR = 8, VOICES = NEAR + FAR, HEAD = 7, STRIDE = 4;
export const EH = HEAD + VOICES * STRIDE, EHN = 16, REC = 16, MAX_REC = 512;
export const snapFloats = (n = MAX_REC) => EH + EHN + n * REC;
export const SNAP_FLOATS = snapFloats();
export const EMIT_KIND = { tone: 1, noise: 2, aeolian: 3, aspen: 4, vehicle: 5, turbine: 6, bird: 7, horn: 8, loco: 9, buzz: 10 };

// The world's own emitters (M3), rebuilt every frame from the same fields the picture draws, in reserved id ranges
// above anything the bridge places (ids are float32: exact below 2^24).
//   wires   Aeolian tones (Selfridge; L1 §2.6, L4 §4): vortices shed at f = St U / D, St 0.2, from the wind across
//           the wire; Q from the Reynolds number; intensity as U^6. Fence sides within 30 m (one voice at the
//           nearest point, D 2.5 mm) and the power line within 60 m (D 12 mm, three conductors at ~12 m).
//   aspen   one voice per bluff within 300 m at its center: a patter of leaf taps whose rate follows the wind at the
//           crown, fluttering at 3-4.5 Hz (Roden and Pearcy via L4 §3); level set at the bluff's edge.
// ponytail: no lock-in to string modes (tension unknown) and no wake noise; add them if the wires sound thin.
const ST = 0.2, NU = 1.5e-5, D_FENCE = 0.0025, D_LINE = 0.012, LINE_H = 11.8;
const aeolian = (U, D) => ({ freq: (ST * U) / D, Q: 100 / (4.624e-5 * ((U * D) / NU) + 0.98) }); // df / f in %
const R_FENCE = 30, R_LINE = 60, R_ASPEN = 300, bluffs = [];
function worldEmitters(p, clock, cam, out, t) {
  const [wx, wz] = windDirCpu(p, 2);
  const across = (dx, dz) => Math.abs(dx * wz - dz * wx); // the wind's share across a wire running (dx, dz)
  for (const s of fenceSidesCpu(p, cam.x, cam.z, R_FENCE + 10)) {
    let x, z;
    if (s.onHwy) { z = Math.min(Math.max(cam.z, Math.min(s.az, s.bz)), Math.max(s.az, s.bz)); x = s.rowX(z); }
    else { const u = Math.min(Math.max((cam.x - s.ax) * s.dx + (cam.z - s.az) * s.dz, 0), s.L); x = s.ax + s.dx * u; z = s.az + s.dz * u; }
    if (Math.hypot(x - cam.x, z - cam.z) > R_FENCE) continue;
    const w = windAtCpu(p, x, z, clock, 0.75), U = w.mean * w.gust * across(s.dx, s.dz);
    if (U < 0.5) continue;
    const a = aeolian(U, D_FENCE), strands = s.type ? 2 : 4;
    out.push({ id: 2e6 + (s.id % 1e6), kind: 'aeolian', x, z, h: 0.75, db: p.wireLevel + 60 * Math.log10(U / 5) + 10 * Math.log10(strands), freq: a.freq, a: a.Q });
  }
  if (p.powerLines > 0.5 && p.road > 0.5) {
    const z = cam.z, x = roadCenterXcpu(p, z) + roadOffCpu(p) + p.poleOffset;
    if (Math.abs(x - cam.x) < R_LINE) {
      const w = windAtCpu(p, x, z, clock, LINE_H), U = w.mean * w.gust * across(0, 1);
      // the thicker conductor sheds more (intensity ~ D per unit length, UNVERIFIED), three of them
      if (U > 0.5) { const a = aeolian(U, D_LINE); out.push({ id: 9e6, kind: 'aeolian', x, z, h: LINE_H, db: p.wireLevel + 60 * Math.log10(U / 5) + 10 * Math.log10((3 * D_LINE) / D_FENCE), freq: a.freq, a: a.Q }); }
    }
  }
  for (const b of listBluffs(p, cam.x, cam.z, R_ASPEN, bluffs)) {
    const w = windAtCpu(p, b.cx, b.cz, clock, b.H), U = w.mean * w.gust, R = b.R * Math.sqrt(b.aspect);
    if (U < 0.3) continue;
    // level at the edge, carried back to the center so spreading from there gives it at the edge
    out.push({ id: 1e7 + b.id, kind: 'aspen', x: b.cx, z: b.cz, h: 0.6 * b.H, db: p.aspenLevel + 20 * Math.log10(R) + 20 * Math.log10(U / 3), freq: Math.min(6000, Math.max(100, 1500 * U / 3)), a: 3 + 1.5 * Math.min(1, U / 4) });
  }
  // traffic (M4): every vehicle within 3 km; the mixer builds its CNOSSOS-EU spectrum from class and speed (freq =
  // km/h, a = class: 1 light, 3 heavy, +10 on gravel), so db is only the trafficLevel trim
  if (p.traffic > 0.5) for (const v of vehicleSources(p, t, cam.x, cam.z, R_TRAFFIC))
    out.push({ id: v.id, kind: 'vehicle', t, x: v.x, z: v.z, vx: v.vx, vz: v.vz, h: v.heavy ? 0.75 : 0.3, db: p.trafficLevel, freq: v.kmh, a: (v.heavy ? 3 : 1) + (v.gravel ? 10 : 0) });
  // turbines (M8): each within 3 km is a broadband voice at the hub (2 MW class, 104 dB(A) sound power, L4 §6:
  // trailing-edge noise 250 Hz-2 kHz), amplitude modulated at the blade-pass rate locked to the drawn rotor (three
  // blades: 3 x its angle); depth 2.6 dB by day, up to 5 dB once the sun is down (a stable atmosphere, L4 §6)
  if (p.turbines > 0.5) {
    const key = [Math.round(cam.x / 250), Math.round(cam.z / 250), p.seed, p.rotorDiameter, p.farmDir, p.farmCover, p.farmScale, p.road, p.roadX, p.roadCurve].join('|');
    if (key !== turb.key) { turb.key = key; turb.n = placeTurbines({ ...p, turbineRange: R_TURBINE + 400 }, Math.round(cam.x / 250) * 250, Math.round(cam.z / 250) * 250, turb.arr); }
    const r = rotorCpu(p, t), w = (3 * r.rpm * 2 * Math.PI) / 60, m = p.sunElevation < 0 ? 0.28 : 0.15;
    if (r.rpm > 0) for (let i = 0; i < turb.n; i++) {
      const o = i * 4, x = turb.arr[o], z = turb.arr[o + 2];
      if (Math.hypot(x - cam.x, z - cam.z) > R_TURBINE) continue;
      out.push({ id: 5e6 + i, kind: 'turbine', t, x, z, h: p.hubHeight, db: p.turbineLevel - 11 + 2 + 20 * Math.log10(Math.max(r.rpm, 0.1) / p.maxRpm) * 2.5,
        freq: w, a: (3 * (r.angle + turb.arr[o + 3] * Math.PI * 2)) % (Math.PI * 2), b: m });
    }
  }
  // birds (M5): the drawn birds call (sound/06 Part B); freq = species (0 hawk, 1 swallow, 2 blackbird flock, 3 gull
  // flock, 4 duck group), a = head count (a hawk's: its scream-rate multiplier), b = the species' activity by the sun
  // (06 Part C), which thins the calls; the mixer builds each call from the species' note tables. db is the loudest
  // note at 1 m: hawk 98, swallow 78, a blackbird's check 78, gull 95, mallard hen 98 (06; only the blackbird OPENED)
  if (p.birds > 0.5) {
    const act = birdActivity(p);
    for (const b of birdSources(p, t, cam.x, cam.z)) {
      if (Math.hypot(b.x - cam.x, b.z - cam.z) > BIRD_R[b.k] || act[b.k] <= 0) continue;
      out.push({ id: b.id, kind: 'bird', t, x: b.x, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, h: b.y - groundYcpu(p, b.x, b.z),
        db: BIRD_DB[b.k] + p.birdLevel, freq: b.k, a: b.count, b: act[b.k] });
    }
  }
  // trains (M7, research sound/05 R1-R4): per train a horn at the nose sounding the crossing signal for the next grid
  // road, an engine voice per locomotive, and the cars' rolling noise as a moving line cut into 9 segments around the
  // listener (finer near). Levels as measured beside the track: hornLevel dB(A) at 30.5 m, locoLevel at 30 m,
  // railLevel at 25 m at 89 km/h; records carry dB(A) at 1 m
  // crossing bells (sound/04 section 8): one per active crossing on its east mast, ringing with the lights; bellLevel
  // dB(A) at 3 m (TC loud tone 85-105), the record's dB at 1 m. The window's on time keys the scripted strikes
  for (const c of crossingsAround(p, cam.z, 3000)) {
    if (!c.active) continue;
    const s = crossingState(p, t, c);
    if (s.on - t > 30 || s.off < t) continue;
    out.push({ id: 16.77e6 + (((c.m % 7000) + 7000) % 7000), kind: 'bird', t, x: c.x + 7.4, z: c.zc - 5.7, h: c.deck + 5, db: p.bellLevel + 9.5, freq: 22, on: s.on, off: s.off, a: 1, b: 1 });
  }
  for (const tr of trainsAround(p, t, cam.z, 6000)) {
    const v = TRAIN_SPEED, jm = ((tr.j % 1e4) + 1e4) % 1e4, id = 15.2e6 + tr.track * 7e5 + jm * 64, vz = tr.d * v;
    const hash = (k) => h01(tr.j, tr.track * 977 + k, 4517);
    // horn: blasts fill the 402 m before each crossing (CROR 14(l)); the record's on/off is that window, kept until
    // its sound has crossed ~7 km
    if (p.gridRoads > 0.5) {
      const T = 402 / v, n = tr.d > 0 ? Math.ceil((tr.hz - 20 * v) / GRID_EW - 0.5) : Math.floor((tr.hz + 20 * v) / GRID_EW - 0.5);
      const tc = t + (tr.d * ((n + 0.5) * GRID_EW - tr.hz)) / v;
      if (tc - T - t < 30) {
        const dx = cam.x - tr.x, dz = cam.z - tr.hz, ang = Math.acos(Math.max(-1, Math.min(1, (tr.d * dz) / Math.max(1, Math.hypot(dx, dz))))) * 180 / Math.PI;
        const dir = ang < 45 ? 0 : ang < 90 ? -5 * (ang - 45) / 45 : -5 - 3 * (ang - 90) / 90; // front, sides -5, rear -8 (R1)
        out.push({ id, kind: 'horn', t, x: tr.x, z: tr.hz, vz, h: 4.6, db: p.hornLevel + 29.7 + dir, freq: hash(1) < 0.7 ? 0 : 1, on: tc - T, off: tc, a: hash(2) });
      }
    }
    // engines: GE four-stroke 12 (75%) or EMD two-stroke 16 at notch 6; units detuned +-1.5% so a pair beats (R3)
    const ge = hash(3) < 0.75, f0 = ge ? (6 * (450 + 75 * 6)) / 60 : (16 * (200 + 88 * 6)) / 60;
    let back = 0, li = 0;
    const Lc = tr.cons.reduce((a, c) => a + c[1] + TRAIN_GAP, 0) - TRAIN_GAP;
    for (const [k, len] of tr.cons) {
      if (k === 0) {
        const z = tr.hz - tr.d * (back + len / 2);
        if (Math.hypot(cam.x - tr.x, cam.z - z) < 3000) out.push({ id: id + 1 + li, kind: 'loco', t, x: tr.x, z, vz, h: 4.4, db: p.locoLevel + 29.5, freq: f0 * (1 + 0.03 * (hash(10 + li) - 0.5)) });
        li++;
      }
      back += len + TRAIN_GAP;
    }
    // wayside: a line source at railLevel + 9 dB(A) per meter at 1 m (L_W' = railLevel + 3 + 10 lg 25, Lp = L_W - 8),
    // +4 dB because a measured wayside level already holds the ground the mixer's ISO term takes again (2.4 dB at
    // 25 m, 4.8 far along the line; calibrated: 82 dB(A) at 25 m); segments at s0 + d0 sinh(0.9 k), each weighted
    // by the length it stands for. A segment's ends move along the train at v while they follow the listener and stand
    // still on the train where clamped to its ends, so its record carries vz minus their mean rate (0 between the ends)
    const d0 = Math.max(10, Math.abs(cam.x - tr.x)), sr = tr.d * (tr.hz - cam.z), s0 = Math.min(Lc, Math.max(0, sr)), ds = s0 === sr ? v : 0;
    if (d0 < 3000 && Math.abs(sr - s0) < 3000) {
      const S = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => s0 + d0 * Math.sinh(0.9 * k));
      for (let k = 0; k < 9; k++) {
        const a = Math.max(0, k ? (S[k - 1] + S[k]) / 2 : -1e9), b = Math.min(Lc, k < 8 ? (S[k] + S[k + 1]) / 2 : 1e9);
        if (b - a < 0.5) continue;
        const da = k && a > 0 ? ds : 0, db = k < 8 && b < Lc ? ds : 0;
        out.push({ id: id + 8 + k, kind: 'vehicle', t, x: tr.x, z: tr.hz - tr.d * (a + b) / 2, vz: vz - tr.d * (da + db) / 2, h: 0.6, db: p.railLevel + 13 - 98 + 10 * Math.log10(b - a), freq: v * 3.6, a: 20 });
      }
    }
  }
  // insects (M6, research sound/06 B15-B18), all UNVERIFIED in level. Air temperature at the ground falls from the
  // afternoon's airTemp by up to 10 C through the night (our guess for a clear prairie night)
  if (p.insects > 0.5) {
    const e = p.sunElevation, T = p.airTemp - 10 * sm(10, -5, e), U = clock.U * windProfileCpu(p, 1.5);
    const grassy = (x, z) => {
      const f = fieldAtCpu(p, x, z);
      return f.crop === NATIVE || f.crop === PASTURE || (p.road > 0.5 && Math.abs(Math.abs(roadDcpu(p, x, z)) - roadOffCpu(p)) < p.fieldEdge);
    };
    // bees over blooming canola: the field hum as four voices 2 m out, each a quarter of the area integral
    // L1 + 10 lg(2 pi rho ln(R / r0)) for the drawn 3 per 100 m2 out to 24 m (-1.4 dB), present where its quarter is canola
    const gBee = (e <= 0 ? 0 : 0.1 + 0.9 * sm(6, 22, e)) * sm(11, 8, U);
    if (gBee > 0.01) for (let k = 0; k < 4; k++) {
      const a = TAU * (k + 0.5) / 4, x = cam.x + 2 * Math.cos(a), z = cam.z + 2 * Math.sin(a);
      if (fieldAtCpu(p, cam.x + 12 * Math.cos(a), cam.z + 12 * Math.sin(a)).crop !== 0) continue;
      out.push({ id: 16.76e6 + k, kind: 'buzz', t, x, z, h: 1.2, db: p.beeLevel - 1.4 + 10 * Math.log10(gBee), freq: 230 * (0.95 + 0.1 * h01(k, 3, 911)), a: 0 });
    }
    // crickets at dusk and night in grass and the ditches (B16): one male per hashed 20 m cell, chirping at Dolbear's
    // (T - 5) / 8 per s, silent below 9 C. Insect ids pack the cell (a hash put two crickets on one id, so the voice
    // jumped between them every snapshot)
    const nightAct = sm(3, -3, e) * (T > 9 ? 1 : 0);
    if (nightAct > 0) for (let i = Math.floor((cam.x - 45) / 20); i <= Math.floor((cam.x + 45) / 20); i++) for (let j = Math.floor((cam.z - 45) / 20); j <= Math.floor((cam.z + 45) / 20); j++) {
      const r = (k) => h01(i, j, p.seed * 7919 + 500 + k), x = (i + r(1)) * 20, z = (j + r(2)) * 20;
      if (Math.hypot(x - cam.x, z - cam.z) > 45 || r(3) >= (grassy(x, z) ? 0.7 : 0.1)) continue;
      out.push({ id: 16.6e6 + (i & 255) * 256 + (j & 255), kind: 'bird', t, x, z, h: 0.1, db: 60, freq: 9, a: (T - 5) / 8, b: nightAct });
    }
    // grasshoppers stridulating by day in grass (B17): sun above 20 deg, over 20 C; one per hashed 8 m cell within 12 m
    const dayAct = sm(15, 25, e) * (T > 20 ? 1 : 0);
    if (dayAct > 0) for (let i = Math.floor((cam.x - 12) / 8); i <= Math.floor((cam.x + 12) / 8); i++) for (let j = Math.floor((cam.z - 12) / 8); j <= Math.floor((cam.z + 12) / 8); j++) {
      const r = (k) => h01(i, j, p.seed * 7919 + 600 + k), x = (i + r(1)) * 8, z = (j + r(2)) * 8;
      if (Math.hypot(x - cam.x, z - cam.z) > 12 || r(3) >= (grassy(x, z) ? 0.7 : 0.15)) continue;
      out.push({ id: 16.7e6 + (i & 127) * 128 + (j & 127), kind: 'bird', t, x, z, h: 0.3, db: 50, freq: 10, a: 1, b: dayAct });
      // two in five are band-wings that take off now and then, crackling in flight (B17 crepitation; UNVERIFIED share)
      if (r(4) < 0.4) out.push({ id: 16.75e6 + (i & 63) * 64 + (j & 63), kind: 'bird', t, x, z, h: 0.5, db: 60, freq: 21, a: 1, b: dayAct });
    }
    // a mosquito at dusk and dawn near a slough (B18): one whining flier orbiting the listener at 0.5-2.5 m
    if (e > -6 && e < 8 && U < 3 && T > 12 && listSloughs(p, cam.x, cam.z, 150, sloughs).length) {
      const th = 1.3 * t, rr = 1.5 + Math.sin(0.7 * t), dr = 0.7 * Math.cos(0.7 * t);
      out.push({ id: 16.765e6, kind: 'buzz', t, x: cam.x + rr * Math.cos(th), z: cam.z + rr * Math.sin(th), h: 1.4,
        vx: dr * Math.cos(th) - 1.3 * rr * Math.sin(th), vz: dr * Math.sin(th) + 1.3 * rr * Math.cos(th), db: 22, freq: 380 * (1 + 0.025 * (T - 23)), a: 1 });
    }
  }
  // cattle and waterfowl (M9, research sound/06 B13, B14, B19): a voice per herd within 1.5 km (its calls scheduled
  // in the mixer, rarer at midday and at night) and per occupied slough within 800 m: its hens, its coots, its brood
  {
    const e = p.sunElevation;
    if ((p.cattle ?? 1) > 0) for (const h of herdsAt(p, t, cam.x, cam.z, true).herds)
      if (Math.hypot(h.x - cam.x, h.z - cam.z) < 1500) out.push({ id: 1e6 + (h.id % 1e5), kind: 'bird', t, x: h.x, z: h.z, vx: h.vx, vz: h.vz, h: 1.3, db: 100, freq: 11, a: 1, b: e < 0 ? 0.3 : e < 15 ? 1 : 0.5 });
    if (p.sloughs > 0.5) for (const b of listSloughs(p, cam.x, cam.z, 800, sloughs)) {
      const fo = fowlOf(p, b);
      if (!fo) continue;
      const id = 1.2e6 + b.id * 4, day = e > -3 ? 1 : 0.3;
      out.push({ id, kind: 'bird', t, x: b.cx, z: b.cz + 0.5 * b.R, h: 0.3, db: 98, freq: 13, a: fo.ducks, b: 0.7 * day });
      if (fo.coots) out.push({ id: id + 1, kind: 'bird', t, x: b.cx, z: b.cz, h: 0.3, db: 88, freq: 12, a: fo.coots, b: 0.8 });
      if (fo.kids && Math.hypot(b.cx - cam.x, b.cz - cam.z) < b.R + 100) out.push({ id: id + 2, kind: 'bird', t, x: b.cx + 0.8 * b.R, z: b.cz, h: 0.2, db: 55, freq: 14, a: fo.kids, b: day });
    }
  }
  // machinery (M9, research sound/05 M1-M3; levels are design values, UNVERIFIED): the sprayer, windrower (with its disc header, 05 M4; 78 dB(A) at 7.5 m) and
  // baler tractor as farm diesels (six cylinders at ~1,900-2,000 rpm: 95-100 Hz firing; 74-75 dB(A) at 7.5 m) within
  // 2 km, the baler's bale cycle scripted against its next drop, the ag plane's propeller (110 Hz blade pass, 111 dB(A)
  // at 4.5 m) within 7 km
  machinesAround(p, t, cam.x, cam.z, (type, m, f, x) => {
    if (type === 'baleField') return;
    const d = Math.hypot(m.x - cam.x, m.z - cam.z), fid = f.id % 1e5, h = (m.y ?? groundYcpu(p, m.x, m.z)) - groundYcpu(p, m.x, m.z);
    if (type === 'plane') {
      out.push({ id: 1.8e6 + fid, kind: 'loco', t, x: m.x, z: m.z, vx: x.vx, vy: x.vy, vz: x.vz, h: Math.max(1, h), db: p.planeLevel + 13.1, freq: 110 * (1 + 0.03 * (x.rpm - 0.5)), a: 2 });
      return;
    }
    if (d > 2000) return;
    const at = type === 'baler' ? x.tractor : m, lvl = type === 'sprayer' ? 74 : type === 'cutter' ? 78 : 75;
    out.push({ id: (type === 'sprayer' ? 1.5e6 : 1.6e6) + fid, kind: 'loco', t, x: at.x, z: at.z, vx: x.vx, vz: x.vz, h: 2.5, db: p.machineLevel + lvl - 75 + 17.5, freq: type === 'sprayer' ? 95 : 100, a: type === 'sprayer' ? 3 : type === 'baler' ? 4 : x.turn ? 6 : 5 }); // (3: + pump whine, 4: + PTO chain and rumble, 5/6: + disc header, cutting/lifted)
    if (type === 'baler' && !x.g.turn) { // the next drop on this line, or the one just past (its cycle still running)
      const u = x.g.s - x.g.k * x.pl.L, drops = baleDrops(p, f, x.pl, x.g.k), into = drops.find((q) => q > u - 6 * BALER.v);
      const td = into === undefined ? null : t + (into - u) / BALER.v;
      if (td !== null && td - 14 - t < 20) out.push({ id: 1.7e6 + fid, kind: 'bird', t, x: m.x, z: m.z, h: 1.5, db: p.machineLevel + 8 + 17.5, freq: 15, on: td - 14, off: td + 6, a: 1, b: 1 });
    }
  });
  // unseen singers (M5 part 2) by habitat around the listener, perched and still: meadowlarks over grass and on the
  // highway fences, red-winged and yellow-headed blackbirds at the sloughs, killdeer anywhere open (06 B1-B3, B7);
  // horned larks on the crops' bare ground, Savannah sparrows in hay, pasture and the ditches, vesper sparrows by
  // pasture and the gravel roads, clay-colored sparrows in the shrub belts, soras in wet sloughs (B8-B12)
  if (p.birds > 0.5) {
    const act = birdActivity(p);
    const sing = (sp, key, x, z, h) => {
      if (act[sp] > 0) out.push({ id: sp < 16 ? 11e6 + (sp - 5) * 1e6 + (key % 1e6) : 9.1e6 + (sp - 16) * 1.5e5 + (key % 1.5e5), kind: 'bird', t, x, z, h, db: BIRD_DB[sp] + p.birdLevel, freq: sp, a: 1, b: act[sp] });
    };
    const C = 200, R = 450, i0 = Math.floor((cam.x - R) / C), i1 = Math.floor((cam.x + R) / C), j0 = Math.floor((cam.z - R) / C), j1 = Math.floor((cam.z + R) / C);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const r = (k) => h01(i, j, p.seed * 7919 + k), x = (i + r(1)) * C, z = (j + r(2)) * C;
      if (Math.hypot(x - cam.x, z - cam.z) > R) continue;
      const nearRoad = p.road > 0.5 && Math.abs(Math.abs(roadDcpu(p, x, z)) - roadOffCpu(p)) < p.fieldEdge + 6;
      const f = fieldAtCpu(p, x, z), grass = f.crop === NATIVE || (f.crop === PASTURE && f.hay === 0);
      if (r(3) < (grass ? 0.6 : nearRoad ? 0.35 : 0.08)) sing(5, (i * 92821 + j * 68917) >>> 0, x, z, 1.2);
      if (r(4) < 0.12) sing(8, (i * 31337 + j * 7331) >>> 0, (i + r(5)) * C, (j + r(6)) * C, 0.3);
      const key = (i * 40503 + j * 9973) >>> 0, at = (k) => [(i + r(k)) * C, (j + r(k + 1)) * C], fa = (q) => fieldAtCpu(p, q[0], q[1]);
      const pl = at(7), fl = fa(pl); // UNVERIFIED densities: territories per 200 m cell
      if (fl.crop >= 0 && fl.crop < PASTURE && r(9) < 0.3) sing(16, key, pl[0], pl[1], 0.2);
      const ps = at(10), fs = fa(ps), ditch = p.road > 0.5 && Math.abs(Math.abs(roadDcpu(p, ps[0], ps[1])) - roadOffCpu(p)) < p.fieldEdge + 6;
      if (r(12) < (fs.crop === PASTURE || fs.crop === NATIVE ? 0.45 : ditch ? 0.4 : 0)) sing(17, key, ps[0], ps[1], 0.6);
      const pv = at(13);
      if (r(15) < (fa(pv).crop === PASTURE ? 0.2 : 0) + (p.gridRoads > 0.5 && gridDistCpu(pv[0], pv[1]) < 150 ? 0.3 : 0)) sing(19, key, pv[0], pv[1], 1);
    }
    for (const b of beltsAt(p, cam.x, cam.z, R + 400)) {
      if (b.sp > 1) continue; // caragana and ash rows, not poplar or spruce
      for (let s = 40, m = 0; s < b.a1 - b.a0; s += 150, m++) {
        const [x, z] = beltPoint(b, s);
        if (Math.hypot(x - cam.x, z - cam.z) < R && h01(b.id, m, 407) < 0.6) sing(18, b.id * 16 + m, x, z, 2);
      }
    }
    for (const b of listSloughs(p, cam.x, cam.z, 700, sloughs)) {
      const n = Math.min(4, 1 + Math.floor(b.R / 20));
      for (let m = 0; m < n; m++) {
        const a = TAU * h01(b.id, m, 401), rr = b.R * (0.8 + 0.3 * h01(b.id, m, 402));
        sing(6, b.id * 8 + m, b.cx + rr * Math.cos(a), b.cz + rr * Math.sin(a), 1.5);
      }
      if (b.state === 0 && h01(b.id, 9, 403) < 0.6) sing(7, b.id, b.cx + 0.6 * b.R, b.cz, 1.3);
      if (b.state <= 1 && h01(b.id, 11, 405) < 0.5) sing(20, b.id, b.cx - 0.5 * b.R, b.cz + 0.3 * b.R, 0.2);
    }
  }
  // night voices (research sound/07), unseen. A displaying male nighthawk per hashed 2 km cell (~1 per 4 km2,
  // UNVERIFIED): peents from the bird looping 150-350 m around its nest at 30-70 m AGL and 8-11 m/s, booms at the bottom
  // of its dives over the nest (4 m). A coyote group in 4 of 5 hashed 3 km cells, yip-howling from its den
  if (p.birds > 0.5) {
    const [ap, ab, ac] = nightActivity(p, clock.U * windProfileCpu(p, 10));
    if (ap + ab > 0) for (let i = Math.floor((cam.x - 1400) / 2000); i <= Math.floor((cam.x + 1400) / 2000); i++) for (let j = Math.floor((cam.z - 1400) / 2000); j <= Math.floor((cam.z + 1400) / 2000); j++) {
      const r = (k) => h01(i, j, p.seed * 7919 + 700 + k), cx = (i + r(1)) * 2000, cz = (j + r(2)) * 2000, key = ((Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0) % 2e5;
      const R = 150 + 200 * r(3), w = ((8 + 3 * r(4)) / R) * (r(5) < 0.5 ? 1 : -1), th = w * t + TAU * r(6), x = cx + R * Math.cos(th), z = cz + R * Math.sin(th);
      if (ap > 0 && Math.hypot(x - cam.x, z - cam.z) < 600) out.push({ id: 15e6 + key, kind: 'bird', t, x, z, vx: -R * w * Math.sin(th), vz: R * w * Math.cos(th), h: 30 + 40 * r(7), db: BIRD_DB[23] + p.birdLevel, freq: 23, a: 1, b: ap });
      if (ab > 0 && Math.hypot(cx - cam.x, cz - cam.z) < 800) out.push({ id: 15.2e6 + key, kind: 'bird', t, x: cx, z: cz, h: 4, db: BIRD_DB[24] + p.birdLevel, freq: 24, a: 1, b: ab });
    }
    if (ac > 0) for (let i = Math.floor((cam.x - 3000) / 3000); i <= Math.floor((cam.x + 3000) / 3000); i++) for (let j = Math.floor((cam.z - 3000) / 3000); j <= Math.floor((cam.z + 3000) / 3000); j++) {
      const r = (k) => h01(i, j, p.seed * 7919 + 800 + k), x = (i + r(1)) * 3000, z = (j + r(2)) * 3000;
      if (r(3) >= 0.8 || Math.hypot(x - cam.x, z - cam.z) > 3000) continue;
      out.push({ id: 15.4e6 + ((Math.imul(i, 83492791) ^ Math.imul(j, 2971215073)) >>> 0) % 2e5, kind: 'bird', t, x, z, h: 0.6, db: BIRD_DB[25] + p.birdLevel, freq: 25, a: 1, b: ac });
    }
  }
  return out.sort((m, n) => m.id - n.id);
}
// night activity (07, design shapes from VERIFIED peaks): nighthawk peents and booms by sun elevation, evening and
// morning apart, times 0.8 for July; a coyote group's chance of a bout per 20 min slot (~1.2 a night: dusk and pre-dawn
// peaks, a deep-night floor, none by day), none in wind over ~5 m/s at 10 m
const pw = (x, k) => { if (x <= k[0]) return k[1]; for (let i = 2; i < k.length; i += 2) if (x <= k[i]) return k[i - 1] + ((k[i + 1] - k[i - 1]) * (x - k[i - 2])) / (k[i] - k[i - 2]); return k[k.length - 1]; };
const NH = {
  pm: [[-13, 0.2, -11, 0.6, -9, 0.6, -7, 1, -1, 1, 1, 0.3, 9, 0.3, 11, 0.02], [-13, 0.25, -11, 0.6, -9, 0.6, -7, 1, -1, 1, 1, 0.1, 9, 0.1, 11, 0], [-12, 0.02, -10, 0.1, 0, 0.1, 2, 0]],
  am: [[-15, 0.2, -13, 0.6, -9, 0.6, -7, 1, -1, 1, 1, 0.3, 6, 0.05, 8, 0.02], [-15, 0.25, -13, 1, -9, 1, -7, 0.5, -1, 0.5, 1, 0.1, 6, 0], [-14, 0.02, -12, 0.09, 0, 0.09, 2, 0]],
};
function nightActivity(p, U10) {
  const e = p.sunElevation, k = NH[((p.sunAzimuth % 360) + 360) % 360 < 180 ? 'am' : 'pm'];
  return [0.8 * pw(e, k[0]), 0.8 * pw(e, k[1]), pw(e, k[2]) * sm(5.5, 4.5, U10)];
}
const TAU = 2 * Math.PI, sloughs = [];
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function h01(a, b, c) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const BIRD_R = [1500, 250, 1000, 1500, 1500], BIRD_DB = [98, 78, 78, 95, 98, 86, 83, 88, 92];
BIRD_DB[16] = 78; BIRD_DB[17] = 74; BIRD_DB[18] = 74; BIRD_DB[19] = 80; BIRD_DB[20] = 85; // 06 B8-B12, all UNVERIFIED
BIRD_DB[23] = 86; BIRD_DB[24] = 88; BIRD_DB[25] = 93; // 07 N1, N2 (UNVERIFIED), C1 (one abstract)
// call rate by the sun (06 Part C, design values): hawks and gulls by day; blackbirds full from dawn to midmorning,
// a third at midday, half in the evening; ducks most at dawn and dusk; swallows chip all day
function birdActivity(p) {
  const e = p.sunElevation, am = ((p.sunAzimuth % 360) + 360) % 360 < 180;
  const bb = 0.8 * sm(-6, -2, e) * (e < 30 ? (am ? 1 : 0.5) : 0.3);
  const duck = sm(-8, -4, e) * (e < 10 ? (am ? 1 : 0.6) : 0.25);
  const lark = 0.5 * (am ? sm(-9, -4, e) * (e < 25 ? 1 : 0.2) : sm(-7, -3, e) * (e < 18 ? 0.5 : 0.2));
  const rw = 0.8 * (am ? sm(-7, -2, e) * (e < 30 ? 1 : 0.3) : sm(-4, -2, e) * (e < 20 ? 0.5 : 0.3));
  const yh = 0.8 * (am ? sm(-7, -2, e) * (e < 30 ? 1 : 0.4) : sm(-4, -2, e) * (e < 20 ? 0.5 : 0.4));
  // 0 hawk, 1 swallow, 2 blackbird flock, 3 gull flock, 4 ducks; unseen: 5 meadowlark, 6 red-winged, 7 yellow-headed, 8 killdeer
  const a = [sm(5, 20, e), 0.85 * sm(-6, -2, e), bb, sm(3, 15, e), duck, lark, rw, yh, e < -6 ? 0.15 : 0.45];
  // 16 horned lark, 17-18 Savannah and clay-colored, 19 vesper (an evening singer), 20 sora (dawn and dusk, a night floor);
  // grassland birds at half a June chorus in July (06 Part C)
  a[16] = 0.5 * (am ? sm(-11, -6, e) * (e < 20 ? 1 : 0.3) : sm(-8, -2, e) * (e < 12 ? 0.4 : 0.3));
  a[17] = a[18] = 0.5 * (am ? sm(-8, -3, e) * (e < 15 ? 1 : 0.15) : sm(-5, -2, e) * (e < 10 ? 0.35 : 0.15));
  a[19] = 0.5 * (am ? sm(-8, -3, e) * (e < 15 ? 1 : 0.1) : sm(-6, -3, e) * (e < 12 ? 0.7 : 0.1));
  a[20] = e < -10 ? 0.2 : e > 5 ? 0.2 : am ? 1 : 0.6;
  return a;
}
const R_TRAFFIC = 3000, R_TURBINE = 3000, turb = { key: '', n: 0, arr: new Float32Array(MAX_TURBINES * 4) };
export const STEP = 768; // offline snapshot step, frames (16 ms at 48 kHz, six render quanta)
const R_NEAR = 3, R_FAR = 25; // where each ring samples wind and cover, m
const R0 = 0.6, R1 = 8, R2 = 200; // nearest plant, near/far split, edge of the far field (m)
// rustle kinds; the mixer holds each kind's band and its A-weighting tables
export const KIND = { none: 0, canola: 1, cereal: 2, pulse: 3, grass: 4, stubble: 5, woods: 6 };
// relative level of each kind in the same wind (dB, UNVERIFIED by ear: canola soft and low, cereal heads tick,
// pulse crops low and quiet, cut hay barely there; woods is a placeholder until the aspen voice in M3)
const KIND_DB = [-99, 0, 2, -4, -2, -10, 3];

function kindAt(p, x, z) {
  if (p.road > 0.5) {
    const d = Math.abs(Math.abs(roadDcpu(p, x, z)) - roadOffCpu(p)); // from the nearest carriageway's center
    // asphalt and gravel are silent, the ditch and the median are grass
    if (d < XS.gravelEnd) return KIND.none;
    if (d < p.fieldEdge) return KIND.grass;
  }
  const f = fieldAtCpu(p, x, z);
  if (f.crop === 0) return KIND.canola;
  if (f.crop <= 2) return KIND.cereal;
  if (f.crop <= 5) return KIND.pulse;
  if (f.crop === PASTURE) return f.hay >= 2 ? KIND.stubble : KIND.grass;
  if (f.crop === NATIVE) return KIND.grass;
  if (f.crop === WOODS) return KIND.woods;
  return KIND.grass;
}

// share of an incoherent area source between radii a and b heard from height h: the integral of 2 pi r / (r^2 + h^2)
const share = (a, b, h) => Math.log((b * b + h * h) / (a * a + h * h));
const TOTAL0 = share(R0, R2, 1.35); // the bed's level is set for an eye at 1.35 m (the car window)

// Write the snapshot for world time t and the listener at cam (x, z, h, yaw); force = a KIND name puts every voice
// on that cover (audio shots that compare covers); placed = point sources from the bridge; world = false leaves out
// the world's own emitters. Records beyond the buffer's room are dropped. Returns the floats written.
export function writeScene(f32, p, t, cam, force = null, placed = [], world = true) {
  fieldMemoFrame(p);
  const clock = windClock(p, t), yaw = (cam.yaw * Math.PI) / 180;
  const emitters = world ? worldEmitters(p, clock, cam, [...placed], t) : placed;
  const h = Math.max(cam.h, 0.3);
  // whole-bed level: rural levels of ~45 dB(A) with U10 near 7.5 m/s (ETSU curve, SOURCE), ~1.5 dB(A) per m/s of
  // canopy wind (tree data, SOURCE); faded out below ~1 m/s
  const bed = (U) => p.rustleLevel + p.rustleSlope * (U - 3) + 10 * Math.log10(Math.max(1e-6, Math.min(1, U / 1.2) ** 2));
  // the air at the ears: louder with the wind at eye height (UNVERIFIED by ear: quiet under the rustle at the car
  // window, the main sound once you fly high)
  const a = windAtCpu(p, cam.x, cam.z, clock, h), Uh = a.mean * a.gust;
  f32[1] = 2;
  f32[2] = t;
  f32[3] = yaw;
  f32[4] = h;
  f32[5] = Uh;
  f32[6] = 14 + 2.6 * Uh;
  let o = HEAD;
  for (const [n, r, sh] of [[NEAR, R_NEAR, share(R0, R1, h) / TOTAL0], [FAR, R_FAR, share(R1, R2, h) / TOTAL0]]) {
    const lpDist = 1 / (1 + Math.hypot(r, h) / 50); // farther plants lose their highs (air, ground, canopy)
    for (let k = 0; k < n; k++, o += STRIDE) {
      const b = ((k + (n === NEAR ? 0.5 : 0)) / n) * Math.PI * 2; // world bearing, 0 = north (+z), clockwise
      const x = cam.x + r * Math.sin(b), z = cam.z + r * Math.cos(b);
      const kind = force ? KIND[force] : kindAt(p, x, z), w = windAtCpu(p, x, z, clock);
      const U = w.mean * w.gust; // gusts only: the 1.2 Hz canopy wave read as a wobble, not as wind
      f32[o] = b;
      f32[o + 1] = kind;
      f32[o + 2] = bed(U) + 10 * Math.log10(Math.max(sh, 1e-9) / n) + KIND_DB[kind];
      f32[o + 3] = lpDist * Math.min(1.3, Math.max(0.75, Math.sqrt(w.gust))); // gusts brighten
    }
  }
  // point emitters, in id order (the mixer sums in this order: deterministic)
  const n = Math.min(emitters.length, Math.floor((f32.length - EH - EHN) / REC)), th = Math.fround(t);
  const [wx, wz] = windDirCpu(p, 10), wd = Math.atan2(wx, wz); // bearing the wind blows toward
  f32.set([n, cam.x, groundYcpu(p, cam.x, cam.z) + h, cam.z, th, t - th, 1, 331.3 * Math.sqrt(1 + p.airTemp / 273.15),
    p.airTemp, p.humidity, wd, clock.U * windProfileCpu(p, 10), p.sunElevation], EH);
  for (let i = 0; i < n; i++) {
    const e = emitters[i], vx = e.vx ?? 0, vz = e.vz ?? 0, dt = t - (e.t ?? 0), x = e.x + vx * dt, z = e.z + vz * dt, hs = e.h ?? 1;
    // a record that rides the ground climbs with it: without vy the mixer holds its height and steps it each snapshot
    const D = 1 / 120, vy = e.vy ?? (vx || vz ? (groundYcpu(p, x + vx * D, z + vz * D) - groundYcpu(p, x - vx * D, z - vz * D)) / (2 * D) : 0);
    f32.set([e.id, EMIT_KIND[e.kind] ?? 1, x, groundYcpu(p, x, z) + hs, z, vx, vy, vz, e.db, e.freq ?? 1000,
      (e.on ?? -1e9) - t, (e.off ?? 1e9) - t, hs, e.a ?? 0, e.b ?? 0], EH + EHN + i * REC);
  }
  return snapFloats(n);
}

// Seqlock write into a shared snapshot: odd seq while writing, so the mixer never reads half a frame.
export function publish(buf, p, t, cam, emitters) {
  const seq = new Int32Array(buf, 0, 1), f32 = new Float32Array(buf);
  Atomics.add(seq, 0, 1);
  writeScene(f32, p, t, cam, null, emitters);
  Atomics.add(seq, 0, 1);
}
