// Farmyards (docs/research/landcover/02-farmyards-lines.md): the lived-in prairie. One yard on ~1 quarter in 10
// (landcover.js yardOfCpu), a 170 m lot in a corner of the quarter:
//   shelterbelt  three rows along the lot's two outer sides, 5 m apart (PFRA farmstead rules): spruce 18 m outside,
//                a deciduous row (poplar, elm, maple) 14 m, caragana 4.5 m inside; lumpy tops from noise
//   bins         a row of 4-7 galvanized hopper bins (18-27 ft, roof 30-35 deg), one or two big flat-bottom bins
//   buildings    a house, a quonset (arch shed, galvanized), a colored machine shed
// A kit of instanced shapes (box, gable roof, lathe bin, half-cylinder, hedge), each placed from CPU records
// refreshed when the camera crosses a 200 m cell. Everything sits on the ground field.
import * as THREE from 'three/webgpu';
import {
  float, vec3, sin, cos, normalize, positionLocal, normalLocal, instanceIndex, varying, attributeArray, storage,
  Fn, positionWorld, cameraPosition, dot, max, pow, reflect, mix, smoothstep, select, int, vec2, positionGeometry, step,
  abs, floor, hash, uint, dFdx, dFdy, clamp, min, sign, array,
} from 'three/tsl';
import { shade } from './light.js';
import { poolUniforms, poolLight, headLight, addLamps } from './nightpool.js';
import { yardOfCpu, Q, YARD, townCpu, TOWN_SPACING, TOWN_HALF, TOWN_X1 } from './landcover.js';
import { valleyClearCpu } from './valley.js';
import { groundYcpu } from './road.js';
import { gnoiseNode } from './noise-gpu.js';

// a 3 x 5 block font for the elevators' name bands (rows top to bottom, 3 bits each, left bit first); 0 is a space
const GLYPHS = [
  0b010101111101101, 0b110101110101110, 0b011100100100011, 0b110101101101110, 0b111100110100111, 0b011100101101011,
  0b101101111101101, 0b111010010010111, 0b101110100110101, 0b100100100100111, 0b101111111101101, 0b111101101101111,
  0b110101110100100, 0b110101110101101, 0b011100010001110, 0b111010010010010, 0b101101101101111, 0b101101111111101,
  0b101101010010010, 0, 0, 0b111100110100100,
];
import { hash2 } from './noise.js';

const U32 = 4294967296;

function gableGeometry() {
  // a unit prism: base 1 x 1 at y = 0, ridge along x at y = 1
  const g = new THREE.BufferGeometry();
  const v = [
    -0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 1, 0, -0.5, 1, 0, // south slope
    0.5, 0, 0.5, -0.5, 0, 0.5, -0.5, 1, 0, 0.5, 1, 0, // north slope
    -0.5, 0, 0.5, -0.5, 0, -0.5, -0.5, 1, 0, // west gable
    0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 1, 0, // east gable
    -0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5, // soffit: the eaves' underside, seen from the ground
  ];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex([0, 2, 1, 0, 3, 2, 4, 6, 5, 4, 7, 6, 8, 10, 9, 11, 13, 12, 14, 15, 16, 14, 16, 17]); // wound outward (they faced in: from outside the near slope
  // was culled and the far slope's underside showed behind the walls' flat top)
  g.computeVertexNormals();
  return g;
}
function hopperGeometry() {
  // a hopper bin's bottom: an inverted cone from the bin wall (y 1) down to its spout (y 0.2), unit radius
  const pts = [[0.001, 0.12], [0.1, 0.12], [0.12, 0.22], [1, 1], [0.001, 1.001]].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 20);
}
function binGeometry() {
  // unit radius, wall 0..1, a 32 deg roof cone above (lathe profile), a dark hopper skirt below the wall
  const pts = [[0.001, 0], [1, 0], [1, 1], [0.08, 1 + 0.62], [0.001, 1.64]].map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, 20);
}

export function createFarmyards(u) {
  poolUniforms(u);
  const group = new THREE.Group();
  const kinds = {};
  // instanced kit: rec0 (x, y, z, yaw), rec1 (sx, sy, sz, metal), rec2 (r, g, b, lumps)
  function kit(name, geo, cap, arch = false) {
    const a0 = attributeArray(cap, 'vec4'), a1 = attributeArray(cap, 'vec4'), a2 = attributeArray(cap, 'vec4');
    const R0 = storage(a0.value, 'vec4', cap).toReadOnly(), R1 = storage(a1.value, 'vec4', cap).toReadOnly();
    const R2 = storage(a2.value, 'vec4', cap).toReadOnly();
    const r0 = R0.element(instanceIndex), r1 = R1.element(instanceIndex), r2 = R2.element(instanceIndex);
    const mat = new THREE.MeshBasicNodeMaterial();
    const GLYPH_ARR = array(GLYPHS.map((g) => uint(g)));
    const yaw = r0.w, c = cos(yaw), s = sin(yaw);
    const rot = (v) => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s)));
    let lp = positionLocal.mul(r1.xyz);
    // hedges: lumpy tops (crowns) and ragged sides from noise in world space
    const wpre = r0.xyz.add(rot(lp));
    const lump = gnoiseNode(int(7101), wpre.xz.div(4.5)).mul(0.5).add(gnoiseNode(int(7103), wpre.xz.div(1.6)).mul(0.25));
    const top = smoothstep(0.3, 1, positionLocal.y.add(0.5));
    // crowns: lumps up to ~35% of the height on top; ragged sides (tree crowns stick out of the row by ~1.5 m)
    const side = gnoiseNode(int(7109), wpre.xz.div(3.2).add(positionLocal.y.mul(2.3))).mul(1.6).mul(r2.w);
    lp = lp.add(vec3(0, lump.mul(r1.y).mul(0.35).mul(top).mul(r2.w), positionLocal.z.sign().mul(side).mul(smoothstep(0.15, 0.5, positionLocal.y.add(0.5)))));
    // hedges: the row ends round off over its last ~10 m instead of standing as a sheer cut face
    const endM = float(0.5).sub(abs(positionLocal.x)).mul(r1.x);
    const taper = mix(float(1), smoothstep(0, 10, endM).mul(0.75).add(0.25), r2.w);
    lp = vec3(lp.x, lp.y.mul(taper), lp.z.mul(mix(float(1), taper, r2.w)));
    const wp = r0.xyz.add(rot(lp));
    mat.positionNode = wp;
    const vN = varying(normalize(rot(normalLocal.div(r1.xyz))));
    const vNL = varying(normalLocal); // the box's own axes: walls are found and measured in these (a yawed shed swapped them)
    const vCol = varying(r2.xyz), vMetal = varying(r1.w), vHedge = varying(r2.w);
    // dwellings (metal < 0): windows on the walls, dark glass by day, lamplight at dusk (u.lightsOn)
    const vG = varying(positionGeometry), vS = varying(r1.xyz), vAx = varying(rot(vec3(1, 0, 0)));
    mat.colorNode = Fn(() => {
      const p = positionWorld;
      const V = normalize(cameraPosition.sub(p));
      const N0 = normalize(vN);
      const N = normalize(mix(N0, vec3(0, 1, 0), vHedge.mul(0.5)));
      // hedges: leaf-cluster mottling (sunlit tufts, dark holes) and a darker foot, faded once sub-pixel (they were flat
      // gray-green boxes between the spruce up close)
      const q = vec2(p.x.add(p.z), p.y).div(1.3);
      const fwq = clamp(abs(dFdx(q.x)).add(abs(dFdy(q.x))), 0, 1);
      const tuft = gnoiseNode(int(7141), q).mul(0.6).add(gnoiseNode(int(7143), q.mul(2.6)).mul(0.4)).mul(float(1).sub(fwq));
      const foot = smoothstep(0, 2.5, vG.y.add(0.5).mul(vS.y));
      const cH = vCol.mul(tuft.mul(0.45).add(1)).mul(mix(0.6, 1.1, foot)).mul(vec3(0.95, 1.08, 0.9));
      const cB = select(vHedge.greaterThan(0.5), cH, vCol);
      let col = addLamps(shade(u, cB, N, p, { translucent: vHedge.mul(0.2) }), poolLight(u, p, N), cB); // the yard light on the walls
      // galvanized steel: the sky in the mirror direction, a soft sun sheen. Bin and shed walls are corrugated
      // (~7.6 cm pitch): the normal rocks up and down with the ribs, which smears the sun's highlight into a vertical
      // streak and lines the walls; the ribs fade out before they alias, with a seam at every ~0.8 m ring.
      // A quonset's ribs run over the arch instead: phase along its axis, the normal rocking along it, the whole shell
      // (not the end walls). Bin rings on it lined its flanks and stopped half-way up
      const ribPh = arch ? vG.x.mul(vS.x).div(0.076) : p.y.div(0.076);
      const fwR = abs(dFdx(ribPh)).add(abs(dFdy(ribPh)));
      const wall = (arch ? step(abs(normalize(vNL).x), 0.5) : step(abs(N0.y), 0.6)).mul(step(0.01, vMetal));
      const rib = sin(ribPh.mul(6.2832)).mul(0.45).mul(float(1).sub(smoothstep(0.25, 0.5, fwR))).mul(wall);
      const Nm = normalize(N0.add(arch ? vAx.mul(rib) : vec3(0, rib, 0)));
      const wallV = arch ? float(0) : wall; // the vertical sun streak is for upright ribbed walls
      const seamPh = arch ? vG.x.mul(vS.x).div(0.81) : p.y.div(0.81);
      const fwS2 = abs(dFdx(seamPh)).add(abs(dFdy(seamPh)));
      const sd = min(seamPh.fract(), float(1).sub(seamPh.fract())); // phase distance to the nearest seam
      const seam = clamp(float(0.02).sub(sd).div(fwS2.max(1e-4)).add(0.5), 0, 1).mul(float(1).sub(smoothstep(0.05, 0.2, fwS2))).mul(wall);
      col = col.mul(float(1).sub(seam.mul(0.25)));
      const R = reflect(V.negate(), Nm);
      // (on ribbed walls the mirror direction's elevation is smeared by the ribs: half-way toward the sun's, so the sun's
      // bright halo in the sky reflects as a vertical streak, not a round spot)
      const Ry = mix(R.y, u.sunDir.y, wallV.mul(0.6));
      const sky = u.atmo.skyRadiance(normalize(vec3(R.x, max(Ry, 0.02), R.z))).mul(u.skyGain);
      const fres = float(0.5).add(float(0.5).mul(pow(float(1).sub(max(dot(N0, V), 0)), 3)));
      // on corrugated walls the ribs spread the reflection up and down: a vertical streak where the sun lines up across
      // the bin, not a round spot
      const hAl = max(dot(normalize(R.xz), normalize(u.sunDir.xz)), 0);
      const sunStreak = pow(hAl, 60).mul(smoothstep(0.9, 0.15, abs(R.y.sub(u.sunDir.y)))).mul(1.1);
      const sun = mix(pow(max(dot(R, u.sunDir), 0), 40).mul(2), sunStreak, wallV).mul(u.sunTint);
      col = col.add(sky.mul(fres).mul(0.22).add(sun.mul(0.6)).mul(max(vMetal, 0)));
      const dwelling = step(vMetal, -0.25).mul(step(-1.5, vMetal)).mul(step(abs(N0.y), 0.5));
      const NL = normalize(vNL);
      const along = select(abs(NL.x).greaterThan(abs(NL.z)), vG.z.mul(vS.z), vG.x.mul(vS.x)); // meters along the wall
      const up = vG.y.mul(vS.y);
      const cellW = floor(along.div(3.2));
      const inWin = step(abs(along.div(3.2).fract().sub(0.5)), 0.19).mul(step(1.0, up)).mul(step(up, 2.2))
        .mul(step(abs(along), max(vS.x, vS.z).mul(0.5).sub(1)));
      const lit = step(0.35, hash(uint(int(cellW).add(1000)).add(uint(int(vS.x.mul(13).add(vS.z.mul(7)))))));
      const glass = mix(vec3(0.05, 0.06, 0.07).add(sky.mul(0.08)), vec3(1.0, 0.72, 0.4).mul(1.6), u.lightsOn.mul(lit));
      // window trim (white frames ~8 cm), lap siding every ~20 cm (faded once sub-pixel), and a door on one long wall
      const frame = step(abs(along.div(3.2).fract().sub(0.5)), 0.215).mul(step(0.92, up)).mul(step(up, 2.28))
        .mul(step(abs(along), max(vS.x, vS.z).mul(0.5).sub(0.9))).mul(float(1).sub(inWin));
      const fwS = abs(dFdx(up.mul(5))).add(abs(dFdy(up.mul(5))));
      const lap = step(0.85, up.mul(5).fract()).mul(float(1).sub(clamp(fwS, 0, 1)));
      const longWall = select(abs(NL.x).greaterThan(abs(NL.z)), step(vS.x, vS.z), step(vS.z, vS.x)); // its along runs the long way
      const doorAt = floor(max(vS.x, vS.z).mul(0.18).div(3.2).add(0.5)).mul(3.2); // on a gap between two window cells
      const door = step(abs(along.sub(doorAt)), 0.48).mul(step(up, 2.05)).mul(longWall).mul(step(0, NL.x.add(NL.z)));
      col = mix(col, col.mul(0.9), lap.mul(dwelling).mul(0.6));
      col = mix(col, col.add(0.12).min(1), frame.mul(dwelling));
      col = mix(col, vec3(0.22, 0.14, 0.09).mul(0.35), door.mul(dwelling));
      col = mix(col, glass, inWin.mul(dwelling).mul(float(1).sub(door)));
      // the window's mullions (a white cross ~5 cm), and the concrete foundation showing under the siding (0.4 m)
      const wx = along.div(3.2).fract().sub(0.5);
      const mull = step(abs(wx), 0.008).add(step(abs(up.sub(1.6)), 0.03)).min(1).mul(inWin);
      col = mix(col, vec3(0.85, 0.85, 0.82), mull.mul(dwelling).mul(float(1).sub(door)).mul(float(1).sub(clamp(fwS.mul(4), 0, 1))));
      col = mix(col, vec3(0.42, 0.41, 0.38), step(up, 0.4).mul(dwelling));
      // elevators (metal < -1.5): weathered board siding with rain streaks, and the painted name band near the top of
      // the walls that face the track (lane 3: town names were painted there; we draw the band, not the letters)
      const elev = step(vMetal, -1.5).mul(step(abs(N0.y), 0.5));
      const fwB = abs(dFdx(along.mul(6.5))).add(abs(dFdy(along.mul(6.5))));
      const board = step(0.85, along.mul(6.5).fract()).mul(float(1).sub(clamp(fwB, 0, 1))).mul(0.18);
      const streak = gnoiseNode(int(7131), vec2(along.mul(1.7), up.mul(0.08))).mul(0.5).add(0.5);
      const weather = mix(float(0.82), float(1.08), streak).mul(float(1).sub(board));
      const nameBand = step(vS.y.sub(5.5), up).mul(step(up, vS.y.sub(3.2))).mul(step(0.5, abs(N0.x))).mul(step(15, vS.y));
      // and a grimy foot (grain dust, splash off the gravel), darkest at the ground, ~3 m up
      col = mix(col, col.mul(weather).mul(mix(0.7, 1, smoothstep(0, 3, up))), elev);
      // old paint, in world space so no two walls match: chalky fade in big patches, dark run-off streaks hanging from
      // the eave, and peeled patches down to gray boards (more toward the foot); the fine ones fade before they alias.
      // The walls were one even color up close
      const wa = p.x.add(p.z);
      const fade = gnoiseNode(int(7151), vec2(wa.div(4), p.y.div(6))).mul(0.5).add(0.5);
      const lum = dot(col, vec3(0.3, 0.55, 0.15));
      col = mix(col, mix(vec3(lum), col, 0.6).mul(1.12).add(0.02), fade.mul(0.45).mul(elev));
      const fwW = abs(dFdx(wa)).add(abs(dFdy(wa)));
      const run = gnoiseNode(int(7153), vec2(wa.mul(1.4), up.mul(0.06))).mul(0.5).add(0.5);
      const runoff = smoothstep(0.45, 0.85, run).mul(smoothstep(vS.y.sub(9), vS.y.sub(0.5), up)).mul(float(1).sub(smoothstep(0.3, 1, fwW)));
      col = col.mul(float(1).sub(runoff.mul(0.3).mul(elev)));
      const pn = gnoiseNode(int(7155), vec2(wa.div(2.6), p.y.div(2))).mul(0.7).add(gnoiseNode(int(7157), vec2(wa.div(0.5), p.y.div(0.35))).mul(0.3));
      const peel = smoothstep(0.5, 0.56, pn.add(smoothstep(vS.y.mul(0.6), 0, up).mul(0.25))).mul(float(1).sub(smoothstep(0.15, 0.5, fwW)));
      col = mix(col, shade(u, vec3(0.42, 0.4, 0.36), N, p).mul(weather), peel.mul(elev).mul(float(1).sub(nameBand)));
      // trim: corner boards (~35 cm) at the vertical edges, white on the dark paints, darker on the pale ones
      const NLe = normalize(vNL);
      const halfA = select(abs(NLe.x).greaterThan(abs(NLe.z)), vS.z, vS.x).mul(0.5);
      const fwA2 = abs(dFdx(along)).add(abs(dFdy(along))).max(1e-3);
      const corner = clamp(abs(along).sub(halfA.sub(0.35)).div(fwA2).add(0.5), 0, 1).mul(float(1).sub(smoothstep(0.1, 0.35, fwA2)));
      const trimC = select(dot(vCol, vec3(0.33)).lessThan(0.5), vec3(0.8, 0.79, 0.75), vCol.mul(0.62));
      col = mix(col, shade(u, trimC, N, p).mul(weather), corner.mul(elev));
      // the name band carries the company's and the town's name: block capitals from a 3 x 5 font (GLYPHS, with a few
      // spaces), a hash per letter; drawn as letters while one spans a few pixels, then as their average
      const lx = along.mul(sign(NLe.x).negate()).add(halfA).div(1.5) /* left to right as seen from outside */, cell = floor(lx), gxL = lx.fract().sub(0.15).div(0.7);
      const gyL = up.sub(vS.y.sub(5.1)).div(1.5);
      const inGlyph = step(0, gxL).mul(step(gxL, 0.999)).mul(step(0, gyL)).mul(step(gyL, 0.999)).mul(step(1, cell)).mul(step(cell, floor(halfA.div(0.75)).sub(2))); // whole letters, a cell's margin each end
      const glyphSeed = int(vCol.x.mul(997).add(vCol.y.mul(631))).add(int(sign(N0.x)).mul(53));
      const gi = int(hash(uint(int(cell).add(glyphSeed).add(20000))).mul(GLYPHS.length).min(GLYPHS.length - 1));
      const bi = int(4).sub(int(floor(gyL.mul(5)))).mul(3).add(int(floor(gxL.mul(3)))).clamp(0, 14);
      const bitOn = float(GLYPH_ARR.element(gi).shiftRight(uint(int(14).sub(bi))).bitAnd(uint(1)));
      const fwL = abs(dFdx(lx)).add(abs(dFdy(lx)));
      const ink = mix(bitOn, float(0.35), smoothstep(0.08, 0.25, fwL)).mul(inGlyph);
      const bandC = mix(shade(u, vec3(0.86, 0.85, 0.8), N, p), shade(u, vec3(0.12, 0.11, 0.1), N, p), ink);
      col = mix(col, bandC, nameBand.mul(elev).mul(0.85));
      // the cupola's window (one per face) and the driveway's doors at both ends (trucks drive through along z)
      const cupola = step(vS.y, 6).mul(step(max(vS.x, vS.z), 6));
      const cWin = step(abs(along), 0.6).mul(step(abs(up.sub(2.6)), 0.7)).mul(cupola);
      const drive = step(vS.y, 6).mul(step(6, max(vS.x, vS.z))).mul(step(0.5, abs(N0.z)));
      const dDoor2 = step(abs(along), 1.8).mul(step(up, 4.2)).mul(drive);
      col = mix(col, vec3(0.04, 0.04, 0.045), max(cWin, dDoor2).mul(elev));
      // the cues that make a building read from the road at 300 m: the eave's shadow along the top of every wall (houses
      // and sheds), and on a machine shed (metal 0.3) a big sliding door on each long wall, its edges in shadow, with a
      // grimy splash band along the foot. The shed was a featureless box, both walls the same flat value
      const anyWall = step(abs(N0.y), 0.5).mul(step(vMetal, 0.5)).mul(float(1).sub(vHedge)); // (elevators too: a crisp box without it)
      const fwU = abs(dFdx(up)).add(abs(dFdy(up))).max(1e-3);
      const eave = clamp(up.sub(vS.y.sub(0.45)).div(fwU).add(0.5), 0, 1);
      col = col.mul(float(1).sub(eave.mul(anyWall).mul(0.35)));
      const shed = step(0.2, vMetal).mul(step(vMetal, 0.4)).mul(step(abs(N0.y), 0.5));
      const halfL = max(vS.x, vS.z).mul(0.5);
      const fwA = abs(dFdx(along)).add(abs(dFdy(along))).max(1e-3);
      const dDoor = max(abs(along).sub(halfL.mul(0.36)).div(fwA), up.sub(vS.y.mul(0.82)).div(fwU)); // < 0 inside the door
      const inDoor = clamp(float(0.5).sub(dDoor), 0, 1).mul(longWall);
      const doorEdge = clamp(float(1).sub(abs(dDoor).div(2.5)), 0, 1).mul(longWall); // a few pixels of shadow round it
      col = mix(col, col.mul(0.78), inDoor.mul(shed));
      col = col.mul(float(1).sub(doorEdge.mul(shed).mul(0.5)));
      col = col.mul(mix(float(1), mix(0.72, 1, smoothstep(0, 0.7, up)), shed));
      return col;
    })();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = `yard-${name}`;
    mesh.frustumCulled = false;
    mesh.count = 0;
    group.add(mesh);
    kinds[name] = { mesh, a0, a1, a2, cap, n: 0 };
  }
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const hedge = new THREE.BoxGeometry(1, 1, 1, 48, 3, 2); hedge.translate(0, 0.5, 0); // (48 along: the end taper needs ~3.5 m steps)
  const quon = new THREE.CylinderGeometry(1, 1, 1, 18, 1, false, 0, Math.PI); // the +x half...
  quon.rotateZ(Math.PI / 2); // ...turned up: axis along x, arch over the ground (from -PI/2 it stood half underground, bulging sideways)
  kit('box', box, 512);
  kit('roof', gableGeometry(), 512);
  kit('bin', binGeometry(), 1024);
  kit('quonset', quon, 256, true);
  kit('hopper', hopperGeometry(), 1024);
  kit('leg', box, 4096);
  kit('hedge', hedge, 1024);

  const put = (name, x, z, yaw, sx, sy, sz, rgb, metal = 0, lumps = 0, yOff = 0, p) => {
    const k = kinds[name];
    if (k.n >= k.cap) return;
    const i = k.n++;
    const A0 = k.a0.value.array, A1 = k.a1.value.array, A2 = k.a2.value.array;
    A0[i * 4] = x; A0[i * 4 + 1] = groundYcpu(p, x, z) + yOff; A0[i * 4 + 2] = z; A0[i * 4 + 3] = yaw;
    A1[i * 4] = sx; A1[i * 4 + 1] = sy; A1[i * 4 + 2] = sz; A1[i * 4 + 3] = metal;
    A2[i * 4] = rgb[0]; A2[i * 4 + 1] = rgb[1]; A2[i * 4 + 2] = rgb[2]; A2[i * 4 + 3] = lumps;
  };

  let key = '';
  const stats = { yards: 0 };
  function follow(camera, p) {
    group.visible = p.farmyards > 0.5 || p.rail > 0.5;
    const cx = Math.round(camera.position.x / 200) * 200, cz = Math.round(camera.position.z / 200) * 200;
    const k = [cx, cz, p.seed, p.farmDensity, p.farmyards, p.hillAmp, p.hillWavelength, p.road, p.roadDivided, p.rail, p.railX, p.valley, p.farTrees].join('|');
    if (k === key) return;
    key = k;
    for (const kd of Object.values(kinds)) kd.n = 0;
    const R = 6000;
    const q0 = Math.floor((cx - R) / Q), q1 = Math.floor((cx + R) / Q);
    const r0 = Math.floor((cz - R) / Q), r1 = Math.floor((cz + R) / Q);
    let yards = 0;
    if (p.farmyards > 0.5) for (let qi = q0; qi <= q1; qi++) for (let qj = r0; qj <= r1; qj++) {
      const y = yardOfCpu(p, qi, qj);
      if (!y) continue;
      if (Math.hypot(y.ox - cx, y.oz - cz) > R) continue;
      yards++;
      const rnd = (n) => hash2(y.id % 1000003, n, 7) / U32;
      // lot-local (a, b) meters inward from the outer corner -> world
      const W = (a, b) => [y.ox + y.sx * a, y.oz + y.sz * b];
      // shelterbelts along the two outer sides: spruce outside, deciduous, caragana inside
      // a shelterbelt seen whole is mostly shadowed interior foliage: dark, like the bluffs
      const rows = [[3, 16 + 4 * rnd(1), [0.035, 0.06, 0.035]], [9, 12 + 3 * rnd(2), [0.07, 0.1, 0.045]], [15, 4.5, [0.1, 0.13, 0.06]]];
      // with the crowns of fartrees.js (every distance) the rows are those trees: the hedge boxes under them, at any
      // height, read as smooth green walls with sheer ends from the road
      if ((p.farTrees ?? 1) <= 0) for (const [d, h, col] of rows) {
        let [x, z] = W(YARD / 2, d); put('hedge', x, z, 0, YARD, h, 4.5, col, 0, 1, 0, p);
        [x, z] = W(d, YARD / 2); put('hedge', x, z, Math.PI / 2, YARD, h, 4.5, col, 0, 1, 0, p);
      }
      // house with a gable roof
      const houseC = [[0.82, 0.8, 0.74], [0.78, 0.74, 0.62], [0.6, 0.66, 0.7], [0.85, 0.85, 0.85]][Math.floor(rnd(3) * 4)];
      let [x, z] = W(58, 62);
      put('box', x, z, 0, 12, 3.2, 9, houseC, -1, 0, 0, p);
      put('roof', x, z, 0, 12.6, 2.4, 9.6, [0.18, 0.16, 0.15], 0, 0, 3.2, p);
      put('box', x + 3.2, z + 1.6, 0, 0.7, 3.3, 0.7, [0.42, 0.2, 0.15], 0, 0, 2.6, p); // the brick chimney through the roof
      // quonset: arch shed, galvanized
      [x, z] = W(110, 55);
      const qw = 14 + 6 * rnd(4);
      put('quonset', x, z, 0, 30 + 20 * rnd(5), qw * 0.5, qw * 0.5, [0.4, 0.41, 0.42], 1, 0, 0, p);
      // machine shed: colored steel with a low gable roof
      const shedC = [[0.45, 0.09, 0.07], [0.2, 0.34, 0.2], [0.82, 0.82, 0.8], [0.55, 0.56, 0.57], [0.2, 0.3, 0.45]][Math.floor(rnd(6) * 5)];
      [x, z] = W(60, 118);
      put('box', x, z, Math.PI / 2, 30, 5.5, 18, shedC, 0.3, 0, 0, p);
      put('roof', x, z, Math.PI / 2, 30.6, 2.2, 18.6, [0.5, 0.5, 0.5], 0.5, 0, 5.5, p);
      // a row of hopper bins and one or two big flat-bottom bins
      const nb = 4 + Math.floor(rnd(7) * 4);
      const dia = [5.5, 7.3, 8.2][Math.floor(rnd(8) * 3)];
      for (let i = 0; i < nb; i++) {
        [x, z] = W(100 + i * (dia + 2.2), 120);
        put('bin', x, z, 0, dia / 2, dia * 0.6, dia / 2, [0.42, 0.43, 0.44], 1, 0, 1.6, p);
        // the hopper: a galvanized cone on four (six on the big ones) steel legs, the spout ~0.3 m up (a dark box stood in for it)
        put('hopper', x, z, 0, dia / 2, 1.6, dia / 2, [0.4, 0.41, 0.42], 1, 0, 0, p);
        const nl = dia > 7 ? 6 : 4;
        for (let l = 0; l < nl; l++) {
          const a = (l / nl) * Math.PI * 2 + 0.4, lr = dia / 2 * 0.86;
          put('leg', x + Math.cos(a) * lr, z + Math.sin(a) * lr, a, 0.14, 1.7, 0.14, [0.35, 0.36, 0.37], 1, 0, -0.1, p);
        }
      }
      for (let i = 0; i < 1 + Math.floor(rnd(9) * 2); i++) {
        [x, z] = W(132 + i * 13, 148);
        put('bin', x, z, 0, 5.5, 8.5, 5.5, [0.44, 0.45, 0.46], 1, 0, 0, p);
      }
    }
    // rail towns (docs/research/rail/SYNTHESIS.md, item 7): elevators beside the siding, a grid of houses behind
    let towns = 0;
    if (p.rail > 0.5) {
      const k0 = Math.floor((cz - R - TOWN_HALF) / TOWN_SPACING) - 1, k1 = Math.ceil((cz + R + TOWN_HALF) / TOWN_SPACING) + 1;
      for (let k = k0; k <= k1; k++) {
        const t = townCpu(p, k);
        if (Math.abs(t.zc - cz) > R + TOWN_HALF || Math.abs(p.railX - cx) > R) continue;
        if (!valleyClearCpu(p, p.railX + 150, t.zc, 400)) continue; // no town on the trestle
        towns++;
        const rnd = (n) => hash2(t.id % 1000003, n, 13) / U32;
        // elevators: 9 x 9 m crib to ~22 m, gable roof along the track, cupola, annex on the far side, driveway east
        // paint (lane 3, colors only): old CPR red, white, silver gray, orange; weathered
        const PAINTS = [[0.43, 0.14, 0.1], [0.82, 0.81, 0.77], [0.6, 0.61, 0.6], [0.72, 0.4, 0.16]];
        const nE = 1 + Math.floor(rnd(1) * 3);
        for (let e = 0; e < nE; e++) {
          const ex = p.railX + 21, ez = t.zc - 40 + e * 34;
          const pc = PAINTS[Math.floor(rnd(10 + e) * PAINTS.length)];
          const f = 0.78 + 0.22 * rnd(20 + e);
          const col = pc.map((c) => c * f), roofC = [0.2, 0.19, 0.18];
          const eave = 20.5 + 2.5 * rnd(30 + e);
          put('box', ex, ez, 0, 9, eave, 9, col, -2, 0, 0, p);
          put('roof', ex, ez, Math.PI / 2, 9.4, 3.4, 9.4, roofC, 0, 0, eave, p);
          put('box', ex, ez, 0, 4, 5, 5, col, -2, 0, eave + 1.6, p); // cupola
          put('roof', ex, ez, Math.PI / 2, 5.4, 1.6, 4.4, roofC, 0, 0, eave + 6.6, p);
          put('box', ex + 4.5 + 2.5, ez, 0, 5, 5, 8, col, -2, 0, 0, p); // driveway
          put('roof', ex + 4.5 + 2.5, ez, 0, 5.4, 1.8, 8.4, roofC, 0, 0, 5, p);
          if (rnd(40 + e) < 0.6) { // a crib annex along the track
            put('box', ex, ez + 4.5 + 6, 0, 8, 9, 12, col.map((c) => c * 0.95), -2, 0, 0, p);
            put('roof', ex, ez + 4.5 + 6, Math.PI / 2, 12.4, 2.2, 8.4, roofC, 0, 0, 9, p);
          }
        }
        // a few steel bins by the elevators
        for (let b = 0; b < 3; b++) put('bin', p.railX + 42, t.zc - 60 - b * 9, 0, 3.6, 5, 3.6, [0.45, 0.46, 0.47], 1, 0, 0.5, p);
        // houses on a grid east of the tracks: 10 x 8 m, gabled, in varied paint
        const HOUSE = [[0.86, 0.84, 0.78], [0.82, 0.78, 0.66], [0.6, 0.66, 0.72], [0.55, 0.42, 0.3], [0.74, 0.76, 0.7], [0.68, 0.3, 0.24]];
        let hi = 0;
        for (let gx = 0; gx < 4; gx++) for (let gz = -3; gz <= 3; gz++) {
          if (rnd(100 + hi++) < 0.35) continue;
          const hx = p.railX + 110 + gx * 45 + (rnd(200 + hi) - 0.5) * 8, hz = t.zc + gz * 40 + (rnd(300 + hi) - 0.5) * 8;
          const hc = HOUSE[Math.floor(rnd(400 + hi) * HOUSE.length)];
          put('box', hx, hz, 0, 10, 3.6, 8, hc, -1, 0, 0, p);
          put('roof', hx, hz, 0, 10.6, 2.6, 8.6, [0.22, 0.2, 0.2], 0, 0, 3.6, p);
        }
        // a church with a steeple at the town's south edge
        const chx = p.railX + 150, chz = t.zc - 190;
        put('box', chx, chz, 0, 9, 6, 16, [0.88, 0.87, 0.83], -1, 0, 0, p);
        put('roof', chx, chz, Math.PI / 2, 16.6, 5, 9.6, [0.25, 0.22, 0.2], 0, 0, 6, p);
        put('box', chx, chz + 9, 0, 3.5, 13, 3.5, [0.88, 0.87, 0.83], 0, 0, 0, p);
        put('roof', chx, chz + 9, 0, 3.7, 6, 3.7, [0.25, 0.22, 0.2], 0, 0, 13, p);
        // shelterbelts on the north and west of the houses
        // (with the crowns of fartrees.js the belts are those trees, as the yards' rows)
        if ((p.farTrees ?? 1) <= 0) {
          put('hedge', p.railX + 190, t.zc + TOWN_HALF - 6, 0, 280, 10, 6, [0.06, 0.09, 0.05], 0, 1, 0, p);
          put('hedge', p.railX + TOWN_X1 - 6, t.zc, Math.PI / 2, 2 * TOWN_HALF, 9, 6, [0.07, 0.1, 0.05], 0, 1, 0, p);
        }
      }
    }
    stats.towns = towns;
    for (const kd of Object.values(kinds)) {
      for (const a of [kd.a0, kd.a1, kd.a2]) a.value.needsUpdate = true;
      kd.mesh.count = kd.n;
      kd.mesh.visible = kd.n > 0;
    }
    stats.yards = yards;
  }
  function dispose() { for (const kd of Object.values(kinds)) { kd.mesh.geometry.dispose(); kd.mesh.material.dispose(); } }
  return { group, follow, dispose, stats };
}
