// Dev server for the fields harness. One extra endpoint: POST /__fields/shot writes a PNG and a metrics JSON
// under .scratch/shots/ so the agent can Read and compare shots without screenshotting the browser pane.
import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PNG } from 'pngjs';
import { gunzipSync } from 'node:zlib';

const SHOTS = resolve(import.meta.dirname, '.scratch/shots');

function readBody(req) {
  return new Promise((ok, fail) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => ok(Buffer.concat(chunks)));
    req.on('error', fail);
  });
}

function shotsPlugin() {
  return {
    name: 'fields-shots',
    configureServer(server) {
      server.middlewares.use('/__fields/shot', async (req, res) => {
        if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
        try {
          const url = new URL(req.url, 'http://x');
          const name = (url.searchParams.get('name') || 'shot').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
          // Body (gzipped): 4-byte big-endian JSON length, JSON metrics, then raw RGBA8 rows (top row first).
          // PNG encoding happens here: the browser's canvas PNG encoder took about 1 s per 2560x720 shot.
          const buf = gunzipSync(await readBody(req));
          const jlen = buf.readUInt32BE(0);
          const meta = JSON.parse(buf.subarray(4, 4 + jlen).toString('utf8'));
          const [width, height] = meta.size;
          const rgba = buf.subarray(4 + jlen);
          if (rgba.length !== width * height * 4) throw new Error(`expected ${width * height * 4} bytes, got ${rgba.length}`);
          const t0 = performance.now();
          const png = PNG.sync.write({ width, height, data: rgba }, { deflateLevel: 1, filterType: 1 });
          const encodeMs = +(performance.now() - t0).toFixed(1);
          mkdirSync(SHOTS, { recursive: true });
          const pngPath = resolve(SHOTS, `${name}.png`);
          const pngSha = createHash('sha256').update(png).digest('hex');
          meta.file = { png: pngPath, bytes: png.length, pngSha256: pngSha, encodeMs };
          writeFileSync(pngPath, png);
          writeFileSync(resolve(SHOTS, `${name}.json`), JSON.stringify(meta, null, 2));
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify(meta.file));
        } catch (e) {
          res.statusCode = 500;
          res.end(String(e && e.stack || e));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [shotsPlugin()],
  server: { port: 5199, strictPort: true, host: 'localhost' },
  // Shots and scratch files must never trigger a reload.
  // reference/drive is served in dev only, for the photo pixel metric; it is gitignored and never built.
});
