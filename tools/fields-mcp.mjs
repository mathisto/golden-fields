#!/usr/bin/env node
// fields MCP server (stdio). One tool call = render a shot in the open fields page, write it to .scratch/shots/,
// and return the numbers AND the image, so the agent loop is edit -> shot instead of edit -> shot -> Read.
// It talks to the page through the dev server (POST /__fields/rpc), so `npm run dev` and an open page are needed.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const BASE = process.env.FIELDS_URL || 'http://localhost:5199';
const PREVIEW_MAX_W = 1280; // image returned to the model; the PNG on disk keeps the full shot size

async function rpc(method, args = [], timeoutMs = 60000) {
  let r;
  try {
    r = await fetch(`${BASE}/__fields/rpc`, { method: 'POST', body: JSON.stringify({ method, args, timeoutMs }) });
  } catch {
    throw new Error(`fields dev server is not reachable at ${BASE}. Start it: preview_start "fields" (or npm run dev).`);
  }
  const j = await r.json();
  if (!j.ok) throw new Error(j.error);
  return j.value;
}

// Integer-factor box downscale, so the returned image fits the model's view without resampling surprises.
function previewPNG(path, maxW = PREVIEW_MAX_W) {
  const buf = readFileSync(path);
  const src = PNG.sync.read(buf);
  const f = Math.max(1, Math.ceil(src.width / maxW));
  if (f === 1) return { data: buf.toString('base64'), w: src.width, h: src.height };
  const w = Math.floor(src.width / f), h = Math.floor(src.height / f);
  const out = new PNG({ width: w, height: h });
  const n = f * f;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const acc = [0, 0, 0];
      for (let dy = 0; dy < f; dy++) {
        let i = ((y * f + dy) * src.width + x * f) * 4;
        for (let dx = 0; dx < f; dx++, i += 4) { acc[0] += src.data[i]; acc[1] += src.data[i + 1]; acc[2] += src.data[i + 2]; }
      }
      const o = (y * w + x) * 4;
      out.data[o] = Math.round(acc[0] / n); out.data[o + 1] = Math.round(acc[1] / n);
      out.data[o + 2] = Math.round(acc[2] / n); out.data[o + 3] = 255;
    }
  }
  return { data: PNG.sync.write(out, { deflateLevel: 1, filterType: 1 }).toString('base64'), w, h };
}

const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const text = (v) => ({ type: 'text', text: typeof v === 'string' ? v : JSON.stringify(v, null, 1) });
const fail = (e) => ({ isError: true, content: [text(String(e?.message || e))] });

// The numbers worth reading first; the full metrics JSON (every param) sits next to the PNG. Params here: the seed
// and this shot's overrides only (all ~300 of them cost ~4k tokens a shot)
function summary(m, set = {}) {
  return {
    name: m.name, golden: m.golden, t: m.t, size: m.size, gold: m.gold, frame: m.frame, ms: m.ms,
    pixelSha256: m.pixelSha256, png: m.file?.png, cam: m.cam, adapter: m.adapter,
    params: { seed: m.params?.seed, ...set },
  };
}

const shotOpts = {
  golden: z.string().optional().describe('golden view: G1-G4 (field), P1 one plant, P2 contact sheet of 10, P3 plant from above, F1/F2 patch (see src/cameras.js)'),
  cam: z.object({ x: z.number(), z: z.number(), h: z.number(), yaw: z.number(), pitch: z.number() }).partial().optional()
    .describe('free camera; h is eye height above ground in m, yaw/pitch in degrees'),
  set: z.record(z.string(), z.number()).optional().describe('param overrides for this shot only, e.g. {"goldCoverage": 0.6}'),
  t: z.number().optional().describe('time in seconds (deterministic clock)'),
  size: z.union([z.enum(['small', 'half', 'full']), z.tuple([z.number().int(), z.number().int()])]).optional()
    .describe('small 1280x360, half 2560x720 (default), full 5120x1440, or [w, h]'),
  box: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional()
    .describe('extra metric region [x0, y0, x1, y1] as fractions, rows from the top'),
};
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

const server = new McpServer({ name: 'fields', version: '0.1.0' });

server.registerTool('shot', {
  title: 'Shot',
  description: 'Render a 32:9 shot in the open fields page and return its metrics (gold share, gold luminance, ' +
    'GPU frame time, pixel hash) plus the image. Writes .scratch/shots/<name>.png and .json. Options apply to this ' +
    'shot only; the live view is restored. Waits for any pending hot reload, so it is safe right after an edit.',
  inputSchema: { name: z.string().optional().describe('file name (default: a timestamp)'), ...shotOpts,
    image: z.boolean().optional().describe('return the image (default true)') },
}, async ({ name, image = true, ...o }) => {
  try {
    const m = await rpc('shot', [name || `mcp-${stamp()}`, clean(o)]);
    const content = [text(summary(m, o.set))];
    if (image) {
      // the dev server writes the preview from the raw pixels it already holds (decoding the full PNG here cost ~65 ms)
      const p = m.file.preview ? { data: readFileSync(m.file.preview).toString('base64'), w: m.file.previewSize[0], h: m.file.previewSize[1] } : previewPNG(m.file.png);
      content.push({ type: 'image', data: p.data, mimeType: 'image/png' });
      content.push(text(`image above is a ${p.w}x${p.h} preview of ${m.size[0]}x${m.size[1]}`));
    }
    return { content };
  } catch (e) { return fail(e); }
});

server.registerTool('metrics', {
  title: 'Metrics',
  description: 'Like shot, but numbers only: no file, no image. About 35 ms.',
  inputSchema: shotOpts,
}, async (o) => {
  try { const m = await rpc('metrics', [clean(o)]); return { content: [text(summary(m, o.set))] }; } catch (e) { return fail(e); }
});

server.registerTool('diff', {
  title: 'Diff two shots',
  description: 'Compare two shots on disk by name: changed pixels, max difference, bounding box. Returns the ' +
    'heatmap image (black = identical, brighter = bigger difference).',
  inputSchema: { a: z.string(), b: z.string(), image: z.boolean().optional() },
}, async ({ a, b, image = true }) => {
  try {
    const d = await rpc('diff', [a, b]);
    const content = [text(d)];
    if (image && !d.identical) content.push({ type: 'image', data: previewPNG(d.heatmap).data, mimeType: 'image/png' });
    return { content };
  } catch (e) { return fail(e); }
});

server.registerTool('listen', {
  title: 'Listen (audio shot)',
  description: 'Render the world\'s sound offline in the open page and return its numbers (LAeq, LAmax, flat Leq, ' +
    'octave bands, centroid, PCM hash, audio-thread cost per 128-frame quantum) plus the spectrogram (log frequency ' +
    '20 Hz-20 kHz, gridlines at 100 Hz, 1 kHz, 10 kHz; dark to gold = 0-100 dB SPL). Writes .scratch/shots/<name>.wav ' +
    '(float, 1.0 = 2 Pa), .spec.png and .audio.json. Levels are physical dB at the listener.',
  inputSchema: {
    name: z.string().optional().describe('file name (default: a timestamp)'),
    golden: shotOpts.golden, cam: shotOpts.cam, set: shotOpts.set, t: shotOpts.t,
    secs: z.number().optional().describe('seconds to render (default 4)'),
    probe: z.object({ kind: z.enum(['sine', 'pink']), freq: z.number().optional(), db: z.number() }).optional()
      .describe('test voice at the listener: sine at freq Hz, or pink noise; db is dB SPL'),
    kind: z.enum(['canola', 'cereal', 'pulse', 'grass', 'stubble', 'woods']).optional()
      .describe('put every rustle-ring voice on one cover (compare covers)'),
    bed: z.union([z.boolean(), z.literal('emitters')]).optional().describe('false: no world sound (probe and emit only); "emitters": the world\'s wires and aspen without the rustle bed (default true)'),
    emit: z.array(z.object({
      kind: z.enum(['tone', 'noise']), x: z.number(), z: z.number(), h: z.number().optional(),
      vx: z.number().optional(), vz: z.number().optional(), db: z.number(), freq: z.number().optional(),
      on: z.number().optional(), off: z.number().optional(),
    })).optional().describe('point emitters: world x/z, height h above ground, velocity m/s, db = dB SPL at 1 m, tone freq Hz, on/off world times'),
    head: z.boolean().optional().describe('the headphone head model (ITD and head shadow) on every point voice'),
    hdr: z.boolean().optional().describe('through the live HDR window at the listening gain (levels then as heard, not physical)'),
    image: z.boolean().optional().describe('return the spectrogram (default true)'),
  },
}, async ({ name, image = true, ...o }) => {
  try {
    const m = await rpc('listen', [name || `listen-${stamp()}`, clean(o)]);
    const content = [text(m)];
    if (image) content.push({ type: 'image', data: readFileSync(m.file.spec).toString('base64'), mimeType: 'image/png' });
    return { content };
  } catch (e) { return fail(e); }
});

server.registerTool('call', {
  title: 'Call the fields bridge',
  description: 'Call any window.fields method in the open page and return its result. Useful: set (args: ' +
    '[{param: value}]) and camera / time, which change the LIVE view; status; photos (pixel metric on the ' +
    'reference crops); calibrate (color check); determinism; help.',
  inputSchema: { method: z.string(), args: z.array(z.any()).optional() },
}, async ({ method, args }) => {
  try { return { content: [text(await rpc(method, args || []))] }; } catch (e) { return fail(e); }
});

await server.connect(new StdioServerTransport());
