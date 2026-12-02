// Offscreen capture at an exact size (32:9 by default), through the same output transform as the canvas
// (linear HalfFloat + 4x MSAA scene target, then renderOutput to sRGB 8-bit). Pixels come back to JS for the
// metric and are posted raw to the dev server, which writes the PNG.
import * as THREE from 'three/webgpu';
import { renderOutput, texture } from 'three/tsl';

const targets = new Map();

function getTargets(w, h) {
  const key = `${w}x${h}`;
  let t = targets.get(key);
  if (!t) {
    const lin = new THREE.RenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    const out = new THREE.RenderTarget(w, h, { type: THREE.UnsignedByteType, depthBuffer: false });
    const mat = new THREE.NodeMaterial();
    mat.fragmentNode = renderOutput(texture(lin.texture), THREE.NoToneMapping, THREE.SRGBColorSpace);
    const quad = new THREE.QuadMesh(mat);
    t = { lin, out, quad };
    targets.set(key, t);
  }
  return t;
}

// Render only, no readback (for GPU timing).
export function renderOnly(renderer, scene, camera, w, h) {
  const { lin } = getTargets(w, h);
  scene.userData.prerender?.(renderer, camera, w, h);
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(lin);
  renderer.render(scene, camera);
  renderer.setRenderTarget(prev);
}

export async function capture(renderer, scene, camera, w, h) {
  const { lin, out, quad } = getTargets(w, h);
  scene.userData.prerender?.(renderer, camera, w, h);
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(lin);
  renderer.render(scene, camera);
  renderer.setRenderTarget(out);
  quad.render(renderer);
  renderer.setRenderTarget(prev);
  let px = await renderer.readRenderTargetPixelsAsync(out, 0, 0, w, h);
  const row = w * 4;
  if (px.length !== row * h) {
    // strip the 256-byte row padding of copyTextureToBuffer
    const stride = px.length / h;
    const tight = new Uint8Array(row * h);
    for (let y = 0; y < h; y++) tight.set(px.subarray(y * stride, y * stride + row), y * row);
    px = tight;
  }
  const rgba = new Uint8Array(px.buffer, px.byteOffset, row * h);
  // the screen is opaque (gpu.js alpha: false); alpha-to-coverage leaves alpha < 1 on petal edges in the target,
  // which PNG viewers would show as white specks
  for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
  return rgba;
}

export async function sha256(bytes) {
  const d = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Raw RGBA goes to the dev server, which encodes the PNG (fast deflate) and writes PNG + JSON.
export async function upload(name, meta, rgba) {
  const json = new TextEncoder().encode(JSON.stringify(meta));
  const body = new Uint8Array(4 + json.length + rgba.length);
  new DataView(body.buffer).setUint32(0, json.length);
  body.set(json, 4);
  body.set(rgba, 4 + json.length);
  // gzip natively before sending: localhost uploads through the browser pane run at only ~30 MB/s.
  const t0 = performance.now();
  const gz = await new Response(new Blob([body]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  const t1 = performance.now();
  const r = await fetch(`/__fields/shot?name=${encodeURIComponent(name)}`, { method: 'POST', body: gz });
  if (!r.ok) throw new Error(`shot upload failed: ${r.status} ${await r.text()}`);
  const file = await r.json();
  file.phases = { ...file.phases, gzipMs: +(t1 - t0).toFixed(1), postMs: +(performance.now() - t1).toFixed(1), sentBytes: gz.byteLength };
  return file;
}
