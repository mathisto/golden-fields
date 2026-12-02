// Offscreen capture at an exact size (32:9 by default), through the same grade pass as the canvas (grade.js). Pixels
// come back to JS for the metric and are posted raw to the dev server, which writes the PNG.
import * as THREE from 'three/webgpu';
import { render } from './grade.js';

const targets = new Map();

function getOut(w, h) {
  const key = `${w}x${h}`;
  let out = targets.get(key);
  if (!out) targets.set(key, (out = new THREE.RenderTarget(w, h, { type: THREE.UnsignedByteType, depthBuffer: false })));
  return out;
}

// Render only, no readback (for GPU timing); includes the grade pass, like a live frame
export function renderOnly(renderer, scene, camera, w, h) {
  render(renderer, scene, camera, w, h, getOut(w, h));
}

export async function capture(renderer, scene, camera, w, h) {
  const out = getOut(w, h);
  render(renderer, scene, camera, w, h, out);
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

// Pixels go to the dev server, which encodes the PNG (fast deflate) and writes PNG + JSON. The page is on Lovelace and
// the server on hopper (Wi-Fi), so the upload is split into row strips: workers drop the alpha (always 255) and gzip
// the strips in parallel, and each strip goes onto one streamed POST as soon as it and the strips above it are done,
// so compression overlaps the transfer. Concatenated gzip members are one valid gzip stream for the server.
const STRIPS = Math.max(2, Math.min(8, navigator.hardwareConcurrency || 4));
const WORKER = `onmessage = async ({ data: { id, px, rgb } }) => {
  let b = px;
  if (rgb) { b = new Uint8Array(px.length / 4 * 3); for (let i = 0, j = 0; i < px.length; i += 4, j += 3) { b[j] = px[i]; b[j + 1] = px[i + 1]; b[j + 2] = px[i + 2]; } }
  const gz = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  postMessage({ id, gz }, [gz.buffer]);
};`;
// one pool per page, kept across hot reloads (an edit to WORKER needs a page reload)
const pool = (window.__fieldsGzPool ??= (() => {
  const url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' }));
  const waiting = new Map();
  let ids = 0;
  const workers = Array.from({ length: STRIPS }, () => {
    const w = new Worker(url);
    w.onmessage = ({ data }) => { waiting.get(data.id)(data.gz); waiting.delete(data.id); };
    return w;
  });
  return { gzip: (i, px, rgb) => new Promise((ok) => { const id = ++ids; waiting.set(id, ok); workers[i % workers.length].postMessage({ id, px, rgb }, [px.buffer]); }) };
})());

export async function upload(name, meta, rgba) {
  const t0 = performance.now();
  meta = { ...meta, channels: 3 };
  const json = new TextEncoder().encode(JSON.stringify(meta));
  const head = new Uint8Array(4 + json.length);
  new DataView(head.buffer).setUint32(0, json.length);
  head.set(json, 4);
  const rows = meta.size[1], row = rgba.length / rows, per = Math.ceil(rows / STRIPS);
  const parts = [pool.gzip(0, head, false)];
  for (let y = 0, i = 1; y < rows; y += per, i++) parts.push(pool.gzip(i, rgba.slice(y * row, Math.min(rows, y + per) * row), true));
  let gzipMs = 0, sent = 0;
  parts.at(-1).then(() => { gzipMs = performance.now() - t0; });
  const url = `/__fields/shot?name=${encodeURIComponent(name)}`;
  let r, streamed = true;
  try {
    const body = new ReadableStream({
      async start(c) { for (const p of parts) { const b = await p; sent += b.length; c.enqueue(b); } c.close(); },
    });
    r = await fetch(url, { method: 'POST', body, duplex: 'half' });
  } catch (e) {
    // streaming request bodies need HTTP/2 (the tailnet door has it; plain http://localhost does not)
    streamed = false;
    const all = await Promise.all(parts);
    sent = all.reduce((a, b) => a + b.length, 0);
    r = await fetch(url, { method: 'POST', body: new Blob(all) });
  }
  if (!r.ok) throw new Error(`shot upload failed: ${r.status} ${await r.text()}`);
  const file = await r.json();
  file.phases = { ...file.phases, gzipMs: +gzipMs.toFixed(1), totalMs: +(performance.now() - t0).toFixed(1), sentBytes: sent, strips: parts.length - 1, streamed };
  return file;
}
