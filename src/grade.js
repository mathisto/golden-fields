// The grade pass (docs/research/grade/01-grade-layer.md): the scene renders into a linear HalfFloat 4x-MSAA target,
// then one quad maps it to the display (live canvas or a shot's 8-bit target). Live view, shots and benches all go
// through render() so they cannot diverge. A leaf module: editing it rebuilds this one quad, no scene material.
import * as THREE from 'three/webgpu';
import { renderOutput, texture } from 'three/tsl';

window.__fieldsGradeDispose?.();
const targets = new Map();
window.__fieldsGradeDispose = () => {
  for (const t of targets.values()) { t.lin.dispose(); t.quad.material.dispose(); }
  targets.clear();
};

function get(w, h) {
  const key = `${w}x${h}`;
  let t = targets.get(key);
  if (!t) {
    const lin = new THREE.RenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    const mat = new THREE.NodeMaterial();
    mat.fragmentNode = renderOutput(texture(lin.texture), THREE.NoToneMapping, THREE.SRGBColorSpace);
    t = { lin, quad: new THREE.QuadMesh(mat) };
    targets.set(key, t);
  }
  return t;
}

// out: null for the canvas, or an 8-bit RenderTarget; noOutput: scene only (benches that time the scene alone)
export function render(renderer, scene, camera, w, h, out = null, noOutput = false) {
  const t = get(w, h);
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
