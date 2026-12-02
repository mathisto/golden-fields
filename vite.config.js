// Dev server for the fields harness. Two extra endpoints: POST /__fields/shot writes a PNG and a metrics JSON
// under .scratch/shots/ so the agent can Read and compare shots without screenshotting the browser pane, and
// GET /__fields/diff compares two shots.
import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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

      // GET /__fields/diff?a=<shot>&b=<shot>: changed pixels between two shots, plus a heatmap PNG
      // (.scratch/shots/diff_<a>__<b>.png: black = identical, brighter = larger max-channel difference).
      server.middlewares.use('/__fields/diff', (req, res) => {
        try {
          const url = new URL(req.url, 'http://x');
          const clean = (s) => (s || '').replace(/[^a-zA-Z0-9._-]/g, '_');
          const a = clean(url.searchParams.get('a')), b = clean(url.searchParams.get('b'));
          const A = PNG.sync.read(readFileSync(resolve(SHOTS, `${a}.png`)));
          const B = PNG.sync.read(readFileSync(resolve(SHOTS, `${b}.png`)));
          if (A.width !== B.width || A.height !== B.height) throw new Error(`size differs: ${A.width}x${A.height} vs ${B.width}x${B.height}`);
          const { width: w, height: h } = A;
          const heat = new PNG({ width: w, height: h });
          let changed = 0, maxDiff = 0, sum = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
          for (let y = 0, i = 0; y < h; y++) {
            for (let x = 0; x < w; x++, i += 4) {
              const d = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
              if (d) {
                changed++; sum += d; if (d > maxDiff) maxDiff = d;
                if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
              }
              const v = d ? Math.min(255, 48 + d * 4) : 0;
              heat.data[i] = v; heat.data[i + 1] = v; heat.data[i + 2] = v; heat.data[i + 3] = 255;
            }
          }
          const heatPath = resolve(SHOTS, `diff_${a}__${b}.png`);
          writeFileSync(heatPath, PNG.sync.write(heat, { deflateLevel: 1, filterType: 1 }));
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify({
            a, b, size: [w, h], identical: changed === 0, changedPixels: changed,
            changedShare: +(changed / (w * h)).toFixed(6), maxDiff, meanDiffChanged: changed ? +(sum / changed).toFixed(2) : 0,
            bbox: changed ? [x0, y0, x1, y1] : null, heatmap: heatPath,
          }));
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
