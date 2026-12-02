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
  if (window.__fieldsGPU) return window.__fieldsGPU;

  const help = 'Open it in a current Chrome or Edge (or the Claude desktop browser pane) with hardware acceleration on.';
  if (!navigator.gpu) fatal(`This browser has no WebGPU (navigator.gpu is missing).\n\n${help}`);
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) fatal(`WebGPU is present but no adapter was granted.\n\n${help}`);

  const requiredLimits = {};
  for (const k of RAISE) if (k in adapter.limits) requiredLimits[k] = adapter.limits[k];

  const renderer = new WebGPURenderer({
    antialias: true,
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
  return window.__fieldsGPU;
}
