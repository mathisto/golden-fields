// WebGPU device + renderer, created once per page and kept on window so HMR never recreates the device.
// WebGPU only (README decision 8): any fallback is a loud, on-page failure.
import { WebGPURenderer } from 'three/webgpu';

export function fatal(msg) {
  document.getElementById('fatal-msg').textContent = msg;
  document.getElementById('fatal').style.display = 'grid';
  console.error('[fields] FATAL:', msg);
  throw new Error(msg);
}

// Limits we raise to the adapter's maximum (default maxStorageBufferBindingSize is a 128 MiB wall; SYNTHESIS 2.3).
const RAISE = [
  'maxStorageBufferBindingSize',
  'maxBufferSize',
  'maxStorageBuffersPerShaderStage',
  'maxStorageTexturesPerShaderStage',
  'maxSampledTexturesPerShaderStage',
  'maxUniformBufferBindingSize',
  'maxComputeWorkgroupStorageSize',
  'maxComputeInvocationsPerWorkgroup',
  'maxComputeWorkgroupSizeX',
  'maxComputeWorkgroupSizeY',
  'maxComputeWorkgroupsPerDimension',
  'maxTextureDimension2D',
  'maxColorAttachmentBytesPerSample',
  'maxVertexBuffers',
  'maxVertexAttributes',
];

export async function getGPU() {
  if (window.__fieldsGPU) { wholePassTimer(window.__fieldsGPU.renderer); return window.__fieldsGPU; }

  const help = 'Open it in a current Chrome or Edge (or the Claude desktop browser pane) with hardware acceleration on.';
  if (!navigator.gpu) fatal(`This browser has no WebGPU (navigator.gpu is missing).\n\n${help}`);
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) fatal(`WebGPU is present but no adapter was granted.\n\n${help}`);

  const requiredLimits = {};
  for (const k of RAISE) if (k in adapter.limits) requiredLimits[k] = adapter.limits[k];

  const renderer = new WebGPURenderer({
    // no MSAA on the canvas: the scene draws into its own 4x target (grade.js) and only the output quad lands here
    antialias: false,
    // an opaque canvas: alpha-to-coverage leaves alpha < 1 on partly covered petal pixels, which a premultiplied
    // canvas lets the page (and any PNG viewer) show through as white specks
    alpha: false,
    trackTimestamp: true,
    powerPreference: 'high-performance',
    requiredLimits,
  });
  try {
    await renderer.init();
  } catch (e) {
    fatal(`WebGPU device creation failed: ${e.message}\n\n${help}`);
  }
  if (!renderer.backend.isWebGPUBackend) {
    fatal(`three.js fell back to the WebGL2 backend. fields is WebGPU only.\n\n${help}`);
  }

  const device = renderer.backend.device;

  // Report each WGSL compile error once, with the offending source line. Otherwise a broken pipeline re-errors
  // every frame and the root cause scrolls out of the console. Read them with fields.status().shaderErrors.
  const shaderErrors = (window.__fieldsShaderErrors = []);
  const seen = new Set();
  const createShaderModule = device.createShaderModule.bind(device);
  device.createShaderModule = (desc) => {
    const mod = createShaderModule(desc);
    mod.getCompilationInfo().then((info) => {
      for (const m of info.messages) {
        if (m.type !== 'error') continue;
        const line = (desc.code || '').split('\n')[m.lineNum - 1] || '';
        const key = `${m.message}|${line.trim()}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const e = { label: desc.label, line: m.lineNum, message: m.message, source: line.trim().slice(0, 240) };
        shaderErrors.push(e);
        if (shaderErrors.length > 20) shaderErrors.shift();
        console.error('[fields] WGSL error', JSON.stringify(e));
      }
    });
    return mod;
  };
  // a JS exception while building a node graph (THREE.TSL) never reaches WGSL: three logs it and drops the draws, and a
  // whole kit vanished with shaderErrors empty. Report those here too
  const consoleError = console.error.bind(console);
  console.error = (...a) => {
    const msg = a.map(String).join(' ');
    if (msg.startsWith('THREE.TSL:') && !seen.has(msg)) {
      seen.add(msg);
      shaderErrors.push({ label: 'TSL', message: msg.slice(0, 300), source: String(a.find((x) => x?.stack)?.stack ?? '').split('\n')[1]?.trim() });
      if (shaderErrors.length > 20) shaderErrors.shift();
    }
    consoleError(...a);
  };
  const info = adapter.info || {};
  const adapterInfo = {
    vendor: info.vendor, architecture: info.architecture, device: info.device, description: info.description,
    isFallbackAdapter: !!(info.isFallbackAdapter ?? adapter.isFallbackAdapter),
    timestampQuery: device.features.has('timestamp-query'),
    features: [...device.features].sort(),
    limits: Object.fromEntries(Object.keys(requiredLimits).map((k) => [k, device.limits[k]])),
  };
  if (adapterInfo.isFallbackAdapter) {
    fatal('WebGPU gave a software fallback adapter, not the GPU. Check hardware acceleration.');
  }
  console.info('[fields] adapter', JSON.stringify(adapterInfo));

  window.__fieldsGPU = { renderer, adapterInfo };
  wholePassTimer(renderer);
  return window.__fieldsGPU;
}

// A material that reads the frame drawn so far (viewportSharedTexture: the slough mirror) makes three end the scene
// pass, copy, and begin it again with the same timestamp writes, so the GPU timer kept only the part after the copy
// (G1 read 19 ms for 37). The pass begun again writes only its end: the timer spans the whole pass, copy included.
function wholePassTimer(renderer) {
  const be = renderer.backend;
  if (be.__wholePassTimer) return;
  be.__wholePassTimer = true;
  const copy = be.copyFramebufferToTexture.bind(be);
  be.copyFramebufferToTexture = (texture, renderContext, rectangle) => {
    const d = be.get(renderContext), tw = d.descriptor?.timestampWrites;
    if (d.currentPass && tw) d.descriptor.timestampWrites = { querySet: tw.querySet, endOfPassWriteIndex: tw.endOfPassWriteIndex };
    return copy(texture, renderContext, rectangle);
  };
}
