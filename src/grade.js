// The grade pass (docs/research/grade/01-grade-layer.md): the scene renders into a linear HalfFloat 4x-MSAA target,
// then one quad maps it to the display (live canvas or a shot's 8-bit target). Live view, shots and benches all go
// through render() so they cannot diverge. A leaf module: editing it rebuilds this one quad, no scene material.
import * as THREE from 'three/webgpu';
import { renderOutput, texture, uniform, vec3, vec4, float, min, max, exp, mix, select } from 'three/tsl';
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
  return select(gradeU.greaterThan(0.5), vec4(shoulder(max(raw.rgb, 0)), raw.a), raw);
}

window.__fieldsGradeDispose?.();
const targets = new Map();
window.__fieldsGradeDispose = () => {
  for (const t of targets.values()) { t.lin.dispose(); t.quad.material.dispose(); }
  targets.clear();
};

function get(w, h, samples = 4) {
  const key = `${w}x${h}x${samples}`;
  let t = targets.get(key);
  if (!t) {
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
    renderer.setRenderTarget(out);
    t.quad.render(renderer);
    renderer.outputColorSpace = cs;
  }
  renderer.setRenderTarget(prev);
}
