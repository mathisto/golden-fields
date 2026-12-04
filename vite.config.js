// Dev server for the fields harness. Two extra endpoints: POST /__fields/shot writes a PNG and a metrics JSON
// under .scratch/shots/ so the agent can Read and compare shots without screenshotting the browser pane, and
// GET /__fields/diff compares two shots. POST /__fields/rpc forwards a call to window.fields in an open page
// (over Vite's websocket), so tools/fields-mcp.mjs can drive the app without a browser tool.
import { build, defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { extname, posix, resolve } from 'node:path';
import { PNG } from 'pngjs';
import { createDeflate, createGunzip, crc32, gunzipSync } from 'node:zlib';
import { pipeline } from 'node:stream';

const SHOTS = resolve(import.meta.dirname, '.scratch/shots');
const PREVIEWS = resolve(SHOTS, 'preview'); // what the MCP shot tool returns to the model (1280 wide)
const PREVIEW_MAX_W = 1280;

const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
function pngChunk(type, data) {
  const b = Buffer.alloc(12 + data.length);
  b.writeUInt32BE(data.length, 0);
  b.write(type, 4, 'latin1');
  data.copy(b, 8);
  b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
  return b;
}

// Integer-factor box downscale to RGB, so the image the model sees has no resampling surprises.
function preview(px, w, h, ch) {
  const f = Math.max(1, Math.ceil(w / PREVIEW_MAX_W)), pw = Math.floor(w / f), ph = Math.floor(h / f), n = f * f;
  const data = Buffer.alloc(pw * ph * 3);
  for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < f; dy++) for (let dx = 0, i = ((y * f + dy) * w + x * f) * ch; dx < f; dx++, i += ch) { r += px[i]; g += px[i + 1]; b += px[i + 2]; }
    const o = (y * pw + x) * 3;
    data[o] = Math.round(r / n); data[o + 1] = Math.round(g / n); data[o + 2] = Math.round(b / n);
  }
  return { width: pw, height: ph, data };
}

function readBody(req) {
  return new Promise((ok, fail) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => ok(Buffer.concat(chunks)));
    req.on('error', fail);
  });
}

// --- Public site -------------------------------------------------------------------------------------------
// fields.mattkelly.io reaches this dev server through a Cloudflare tunnel. Cloudflare stamps every request with
// cf-connecting-ip (clients cannot remove it); those requests get a production build (one minified bundle, about
// 0.4 MB compressed against about 5 MB of unbundled dev modules) of the committed tree: master is exported with
// git archive and built within seconds of each new commit (Matt, 2026-12-04: commits only, so half-finished edits
// in the working tree never reach visitors; the tailnet door keeps hot-reloading the working tree). They get
// nothing else: agent endpoints (/__fields/*), reference/ (Matt's private photos), docs and shots stay tailnet- and
// localhost-only.
const isPublic = (req) => Boolean(req.headers['cf-connecting-ip']);
const PUBLIC_DIR = resolve(import.meta.dirname, '.scratch/public');
const PUBLIC_SRC = resolve(import.meta.dirname, '.scratch/public-src'); // master, exported
const git = (...a) => new Promise((ok, fail) => execFile('git', a, { cwd: import.meta.dirname, encoding: 'buffer', maxBuffer: 1 << 30 }, (e, out) => (e ? fail(e) : ok(out))));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const publicSockets = new WeakSet(); // net sockets of websockets that came through Cloudflare

function publicSitePlugin() {
  return {
    name: 'fields-public-site',
    apply: 'serve',
    configureServer(server) {
      // export master, build it beside the live copy, then swap, so a visitor never meets a half-written directory
      let building = null, built = '';
      const rebuild = async () => {
        if (building) return building;
        building = (async () => {
          const head = String(await git('rev-parse', 'master')).trim();
          if (head === built) return;
          rmSync(PUBLIC_SRC, { recursive: true, force: true }); mkdirSync(PUBLIC_SRC, { recursive: true });
          await new Promise((ok, fail) => { // git archive | tar -x (tracked files only)
            const tar = execFile('tar', ['-x', '-C', PUBLIC_SRC], (e) => (e ? fail(e) : ok()));
            const arc = execFile('git', ['archive', head], { cwd: import.meta.dirname, encoding: 'buffer', maxBuffer: 1 << 30 });
            arc.stdout.pipe(tar.stdin); arc.on('error', fail);
          });
          const next = `${PUBLIC_DIR}-next`;
          await build({ root: PUBLIC_SRC, configFile: false, logLevel: 'warn', build: { outDir: next, emptyOutDir: true, chunkSizeWarningLimit: 4096 } });
          rmSync(PUBLIC_DIR, { recursive: true, force: true }); renameSync(next, PUBLIC_DIR);
          built = head;
          server.config.logger.info(`[fields] public site built from ${head.slice(0, 7)}`);
        })().catch((e) => server.config.logger.error(`[fields] public build failed: ${e.message}`)).finally(() => { building = null; });
        return building;
      };
      rebuild();
      // a new commit on master (a poll, not a file watch: git rewrites and packs refs)
      const poll = setInterval(rebuild, 2000);
      server.httpServer?.on('close', () => clearInterval(poll));

      server.httpServer?.on('upgrade', (req, socket) => { if (isPublic(req)) publicSockets.add(socket); });
      server.middlewares.use(async (req, res, next) => {
        if (!isPublic(req)) return next();
        if (!existsSync(PUBLIC_DIR)) await building;
        let path;
        try { path = posix.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)); } catch { path = ''; }
        if (path === '/') path = '/index.html';
        const file = resolve(PUBLIC_DIR, `.${path}`);
        if (!file.startsWith(`${PUBLIC_DIR}/`) || !existsSync(file) || !statSync(file).isFile()) {
          res.statusCode = 404;
          return res.end();
        }
        res.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream');
        // hashed bundles never change; the page itself is checked every load, so it always names the newest bundle
        res.setHeader('cache-control', path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache');
        res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
        res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
        res.end(readFileSync(file));
      });
    },
  };
}

// --- RPC to the page ---------------------------------------------------------------------------------------
// Pages announce themselves (src/rpc.js). A call goes to exactly one page: the focused one, else a visible one,
// else the most recent. GET /__fields/rpc lists the pages.
function rpcPlugin() {
  return {
    name: 'fields-rpc',
    configureServer(server) {
      const pages = new Map(); // id -> { id, visible, focused, href, at, client }
      const pending = new Map(); // rid -> resolve
      let rids = 0;
      const alive = (p) => !p.client.socket || p.client.socket.readyState === 1;

      // pages opened through the public site never become RPC targets and cannot answer calls
      const trusted = (client) => !publicSockets.has(client?.socket?._socket);
      server.ws.on('fields:hello', (data, client) => { if (trusted(client)) pages.set(data.id, { ...data, at: performance.now(), client }); });
      server.ws.on('fields:rpc-result', (data, client) => { if (trusted(client)) pending.get(data.rid)?.(data); });

      function pick() {
        for (const [id, p] of pages) if (!alive(p)) pages.delete(id);
        const list = [...pages.values()].sort((a, b) =>
          (b.focused - a.focused) || (b.visible - a.visible) || (b.at - a.at));
        return list[0];
      }

      // An edit and a call sent in the same breath race the file watcher: the call could reach the page before Vite
      // has even seen the change, and run the old code. Hold a call until the watcher has caught up with src/.
      let seen = 0;
      const saw = (f) => { try { seen = Math.max(seen, statSync(f).mtimeMs); } catch {} };
      server.watcher.on('change', saw).on('add', saw);
      const newest = () => readdirSync(resolve(import.meta.dirname, 'src'), { withFileTypes: true, recursive: true })
        .reduce((m, e) => (e.isFile() ? Math.max(m, statSync(resolve(e.parentPath, e.name)).mtimeMs) : m), 0);
      const caughtUp = async () => {
        if (newest() <= seen) return;
        for (let i = 0; i < 50 && newest() > seen; i++) await new Promise((r) => setTimeout(r, 20));
        await new Promise((r) => setTimeout(r, 50)); // let Vite send the update ahead of the call
      };
      seen = newest();

      server.middlewares.use('/__fields/rpc', async (req, res) => {
        res.setHeader('content-type', 'application/json');
        if (req.method === 'GET') {
          pick();
          return res.end(JSON.stringify([...pages.values()].map(({ client, ...p }) => p)));
        }
        try {
          const { method, args = [], timeoutMs = 60000 } = JSON.parse((await readBody(req)).toString('utf8'));
          const page = pick();
          if (!page) {
            res.statusCode = 503;
            return res.end(JSON.stringify({ ok: false, error: 'No fields page is open. Open http://localhost:5199 (preview_start "fields").' }));
          }
          await caughtUp();
          const rid = ++rids;
          const result = await new Promise((ok) => {
            const timer = setTimeout(() => { pending.delete(rid); ok({ ok: false, error: `timed out after ${timeoutMs} ms (is the page hidden or stuck?)` }); }, timeoutMs);
            pending.set(rid, (d) => { clearTimeout(timer); pending.delete(rid); ok(d); });
            page.client.send('fields:rpc', { rid, target: page.id, method, args });
          });
          if (!result.ok) res.statusCode = 500;
          res.end(JSON.stringify({ ...result, page: { id: page.id, href: page.href, visible: page.visible, focused: page.focused } }));
        } catch (e) {
          res.statusCode = 500;
          res.end(JSON.stringify({ ok: false, error: String(e?.stack || e) }));
        }
      });
    },
  };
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
          // Body (gzip, possibly several members): 4-byte big-endian JSON length, JSON metrics, then raw 8-bit rows
          // (RGB from the page; top row first). The PNG is encoded as the body streams in: each complete row is
          // Sub-filtered and fed to deflate, so only deflate's tail is left when the last byte lands.
          const tr = performance.now();
          const gun = createGunzip();
          pipeline(req, gun, (err) => { if (err) gun.destroy(err); });
          let head = [], meta, w, h, ch, stride, pixels, filled = 0, rows = 0;
          const def = createDeflate({ level: 1 }), idat = [];
          def.on('data', (c) => idat.push(c));
          const deflated = new Promise((ok, fail) => { def.on('end', ok); def.on('error', fail); });
          for await (let c of gun) {
            if (!meta) {
              head.push(c);
              const b = Buffer.concat(head);
              if (b.length < 4 || b.length < 4 + b.readUInt32BE(0)) continue;
              const jlen = b.readUInt32BE(0);
              meta = JSON.parse(b.subarray(4, 4 + jlen).toString('utf8'));
              [w, h] = meta.size;
              ch = meta.channels ?? 4;
              stride = w * ch;
              pixels = Buffer.alloc(stride * h);
              c = b.subarray(4 + jlen);
            }
            if (filled + c.length > pixels.length) throw new Error(`more than ${pixels.length} pixel bytes`);
            c.copy(pixels, filled);
            filled += c.length;
            for (; rows < h && (rows + 1) * stride <= filled; rows++) {
              const row = pixels.subarray(rows * stride, (rows + 1) * stride), out = Buffer.allocUnsafe(stride + 1);
              out[0] = 1; // Sub filter
              for (let x = 0; x < stride; x++) out[x + 1] = row[x] - (x >= ch ? row[x - ch] : 0);
              def.write(out);
            }
          }
          if (!meta || filled !== pixels.length) throw new Error(`expected ${pixels?.length} pixel bytes, got ${filled}`);
          const tg = performance.now();
          def.end();
          await deflated;
          const ihdr = Buffer.alloc(13);
          ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = ch === 3 ? 2 : 6;
          const png = Buffer.concat([PNG_SIG, pngChunk('IHDR', ihdr), pngChunk('IDAT', Buffer.concat(idat)), pngChunk('IEND', Buffer.alloc(0))]);
          const te = performance.now();
          mkdirSync(PREVIEWS, { recursive: true });
          const pngPath = resolve(SHOTS, `${name}.png`), previewPath = resolve(PREVIEWS, `${name}.png`);
          const pv = preview(pixels, w, h, ch);
          meta.file = { png: pngPath, bytes: png.length, pngSha256: createHash('sha256').update(png).digest('hex'), preview: previewPath, previewSize: [pv.width, pv.height] };
          writeFileSync(pngPath, png);
          writeFileSync(previewPath, PNG.sync.write(pv, { deflateLevel: 1, filterType: 1, colorType: 2, inputColorType: 2, inputHasAlpha: false }));
          writeFileSync(resolve(SHOTS, `${name}.json`), JSON.stringify(meta, null, 2));
          meta.file.phases = { recvMs: +(tg - tr).toFixed(1), encodeTailMs: +(te - tg).toFixed(1), serverMs: +(performance.now() - tr).toFixed(1) };
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify(meta.file));
        } catch (e) {
          res.statusCode = 500;
          res.end(String(e && e.stack || e));
        }
      });

      // POST /__fields/listen?name=: an audio shot (src/audio/engine.js listen). Gzipped body: three 4-byte lengths
      // (JSON, WAV, spectrogram RGB), then those parts. Writes <name>.wav, <name>.spec.png and <name>.audio.json.
      server.middlewares.use('/__fields/listen', async (req, res) => {
        if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
        try {
          const name = (new URL(req.url, 'http://x').searchParams.get('name') || 'listen').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
          const buf = gunzipSync(await readBody(req));
          const jl = buf.readUInt32BE(0), wl = buf.readUInt32BE(4), sl = buf.readUInt32BE(8);
          const meta = JSON.parse(buf.subarray(12, 12 + jl).toString('utf8'));
          const [width, height] = meta.spec;
          if (sl !== width * height * 3) throw new Error(`spectrogram: expected ${width * height * 3} bytes, got ${sl}`);
          mkdirSync(SHOTS, { recursive: true });
          const file = { wav: resolve(SHOTS, `${name}.wav`), spec: resolve(SHOTS, `${name}.spec.png`), json: resolve(SHOTS, `${name}.audio.json`) };
          writeFileSync(file.wav, buf.subarray(12 + jl, 12 + jl + wl));
          writeFileSync(file.spec, PNG.sync.write({ width, height, data: buf.subarray(12 + jl + wl) }, { colorType: 2, inputColorType: 2, inputHasAlpha: false }));
          writeFileSync(file.json, JSON.stringify({ ...meta, file }, null, 2));
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify(file));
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

// Edits to the audio worklet swap the mixer in place (src/audio/engine.js) instead of reloading the page: the
// worklet is loaded by URL, not imported, so Vite would otherwise fall back to a full reload.
function workletPlugin() {
  return {
    name: 'fields-worklet',
    handleHotUpdate({ file, server }) {
      if (!file.includes('/src/audio/worklet/')) return;
      server.ws.send({ type: 'custom', event: 'fields:worklet', data: { file } });
      return [];
    },
  };
}

export default defineConfig({
  plugins: [publicSitePlugin(), shotsPlugin(), rpcPlugin(), workletPlugin()],
  // allowedHosts: the page is also served tailnet-only over HTTPS from hopper (tailscale serve -> localhost:5199;
  // WebGPU needs a secure context), whose Host header is the tailnet name
  // headers: cross-origin isolation, so the audio engine can share a SharedArrayBuffer with its worklet
  // (docs/research/sound/SYNTHESIS.md); the page loads nothing cross-origin
  server: {
    port: 5199, strictPort: true, host: 'localhost', allowedHosts: ['.ts.net', 'fields.mattkelly.io'],
    headers: { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' },
    // shots, scratch files and the exported tree for the public build must never trigger a reload
    watch: { ignored: ['**/.scratch/**'] },
  },
  // reference/drive is served in dev only, for the photo pixel metric; it is gitignored and never built.
});
