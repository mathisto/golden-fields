// The grade pass (docs/research/grade/01-grade-layer.md): the scene renders into a linear HalfFloat 4x-MSAA target,
// then one quad maps it to the display (live canvas or a shot's 8-bit target). Live view, shots and benches all go
// through render() so they cannot diverge. A leaf module: editing it rebuilds this one quad, no scene material.
import * as THREE from 'three/webgpu';
import { renderOutput, texture, uniform, vec3, vec4, float, min, max, exp, mix, select } from 'three/tsl';
import { fsr1 } from 'three/addons/tsl/display/FSR1Node.js';
import { gradeU } from './atmosphere.js';
import { state } from './state.js';

const kneeU = uniform(0.75), desatU = uniform(0.15), hueU = uniform(0);

// two shoulders, identical while every channel is under the knee (canola, night, dusk), blended by shoulderHue:
// 0, per channel (the legacy knee): a bright red glow clips toward yellow, as eyes (Bezold-Brucke) and film do;
// 1, peak-preserving (study 5.2): today's knee on the brightest channel only, ratios kept, then Khronos Neutral's
// desaturation carries the brightest toward white
function shoulder(c) {
  const k = kneeU, s = float(1).sub(k);
  const knee = (x) => k.add(s.mul(float(1).sub(exp(x.sub(k).div(s).negate()))));
  const per = min(c, k).add(s.mul(float(1).sub(exp(max(c.sub(k), 0).div(s).negate()))));
  const p = max(c.r, max(c.g, c.b)), np = knee(p);
  const g = float(1).sub(float(1).div(desatU.mul(p.sub(np)).add(1)));
  const peak = select(p.greaterThan(k), mix(c.mul(np.div(p)), vec3(np), g), c);
  return mix(per, peak, hueU);
}

// grade 1: the scene target holds radiance (mesopic already applied per material); the shoulder happens here
function graded(raw) {
  // opaque: alpha to coverage leaves alpha < 1 on partly covered edges, and the output weighted the color by it
  // (dark rims round every far crown against fog)
  return vec4(select(gradeU.greaterThan(0.5), shoulder(max(raw.rgb, 0)), raw.rgb), 1);
}

window.__fieldsGradeDispose?.();
const targets = new Map();
let up = null; // the live render scale's upscale: the graded frame at scene size, then FSR 1 to the canvas
window.__fieldsGradeDispose = () => {
  for (const t of targets.values()) { t.lin.dispose(); t.quad.material.dispose(); }
  targets.clear();
  if (up) { up.lo.dispose(); up.quad.material.dispose(); up = null; }
};

// AMD FSR 1 (EASU edge-adaptive upsampling, then RCAS sharpening; three's FSR1Node, MIT) on the display-referred
// frame, as FSR wants it: a spatial upscale with no history, so a live frame is still a pure function of the state
function upscaler(w, h) {
  if (up?.w === w && up?.h === h) return up;
  if (up) { up.lo.dispose(); up.quad.material.dispose(); }
  const lo = new THREE.RenderTarget(w, h, { depthBuffer: false });
  const mat = new THREE.NodeMaterial();
  mat.fragmentNode = fsr1(texture(lo.texture), 0.2);
  return (up = { w, h, lo, quad: new THREE.QuadMesh(mat) });
}

function get(w, h, samples = 4) {
  const key = `${w}x${h}x${samples}`;
  let t = targets.get(key);
  if (t) { targets.delete(key); targets.set(key, t); } // most recent last
  else {
    // keep the 3 most recent sizes: the Auto render scale walks through sizes, and each is ~300 MB at 6.5 Mpx
    for (const [k, o] of targets) { if (targets.size < 3) break; o.lin.dispose(); o.quad.material.dispose(); targets.delete(k); }
    const lin = new THREE.RenderTarget(w, h, { type: THREE.HalfFloatType, samples });
    const mat = new THREE.NodeMaterial();
    mat.fragmentNode = renderOutput(graded(texture(lin.texture)), THREE.NoToneMapping, THREE.SRGBColorSpace);
    t = { lin, quad: new THREE.QuadMesh(mat) };
    targets.set(key, t);
  }
  return t;
}

// out: null for the canvas, or an 8-bit RenderTarget; noOutput: scene only (benches that time the scene alone)
export function render(renderer, scene, camera, w, h, out = null, noOutput = false) {
  const p = state.params, t = get(w, h, p.msaa === 2 ? 2 : 4); // (2 or 4: alpha to coverage needs MSAA)
  gradeU.value = p.grade ?? 0; kneeU.value = Math.min(p.shoulderKnee ?? 0.75, 0.999); desatU.value = p.shoulderDesat ?? 0.15; hueU.value = p.shoulderHue ?? 0;
  scene.userData.prerender?.(renderer, camera, w, h);
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(t.lin);
  renderer.render(scene, camera);
  if (!noOutput) {
    // the quad already encodes sRGB: a linear output space keeps three from adding its own frame-buffer pass
    const cs = renderer.outputColorSpace;
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    const cv = renderer.domElement;
    if (!out && (w < cv.width || h < cv.height)) { // live, scaled: grade into the small target, FSR 1 to the canvas
      const u2 = upscaler(w, h);
      renderer.setRenderTarget(u2.lo);
      t.quad.render(renderer);
      renderer.setRenderTarget(null);
      u2.quad.render(renderer);
    } else {
      renderer.setRenderTarget(out);
      t.quad.render(renderer);
    }
    renderer.outputColorSpace = cs;
  }
  renderer.setRenderTarget(prev);
}
