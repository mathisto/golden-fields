// Numbers for an audio shot, from a rendered buffer in pascals: A-weighted and flat levels, octave bands, spectral
// centroid, peak, and a spectrogram image. Levels come from Hann-windowed FFT frames (8192 samples, 50% overlap);
// LAeq is the energy mean of the frame levels, exact for steady sounds. ponytail: LAmax uses 85 ms frames, close
// to but not the IEC "Fast" 125 ms exponential; build a time-domain A filter if a bar needs IEC-exact maxima.
const P0SQ = 4e-10; // (20 uPa)^2
const OCTAVES = [63, 125, 250, 500, 1000, 2000, 4000, 8000];

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const p = i + k, q = p + len / 2, tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
        re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}

// IEC 61672 A-weighting as a power factor
function aWeight(f) {
  const f2 = f * f;
  const ra = (12194 ** 2 * f2 * f2) / ((f2 + 20.6 ** 2) * Math.sqrt((f2 + 107.7 ** 2) * (f2 + 737.9 ** 2)) * (f2 + 12194 ** 2));
  return ra * ra * 10 ** 0.2;
}

// Mean-square pressure per bin (one-sided) for each frame of both channels, averaged across channels.
function frames(chans, sr, N, hop, each) {
  const win = new Float64Array(N);
  let w2 = 0;
  for (let i = 0; i < N; i++) { win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N); w2 += win[i] * win[i]; }
  const len = chans[0].length, re = new Float64Array(N), im = new Float64Array(N), ms = new Float64Array(N / 2);
  for (let s = 0; s + N <= len; s += hop) {
    ms.fill(0);
    for (const x of chans) {
      for (let i = 0; i < N; i++) { re[i] = x[s + i] * win[i]; im[i] = 0; }
      fft(re, im);
      for (let k = 1; k < N / 2; k++) ms[k] += (2 * (re[k] * re[k] + im[k] * im[k])) / (N * w2 * chans.length);
    }
    each(ms, sr / N);
  }
}

const db = (ms) => (ms > 1e-24 ? +(10 * Math.log10(ms / P0SQ)).toFixed(2) : null); // null = silence

export function analyze(chans, sr) {
  const N = 8192;
  let n = 0, sumA = 0, sumZ = 0, maxA = 0, cNum = 0, cDen = 0;
  const oct = new Float64Array(OCTAVES.length);
  const aw = new Float64Array(N / 2);
  for (let k = 1; k < N / 2; k++) aw[k] = aWeight((k * sr) / N);
  frames(chans, sr, N, N / 2, (ms, df) => {
    let a = 0, z = 0;
    for (let k = 1; k < ms.length; k++) {
      const f = k * df;
      a += ms[k] * aw[k]; z += ms[k]; cNum += f * ms[k]; cDen += ms[k];
      for (let o = 0; o < OCTAVES.length; o++) if (f >= OCTAVES[o] / Math.SQRT2 && f < OCTAVES[o] * Math.SQRT2) oct[o] += ms[k];
    }
    sumA += a; sumZ += z; maxA = Math.max(maxA, a); n++;
  });
  let peak = 0;
  for (const x of chans) for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]));
  return {
    LAeq: n ? db(sumA / n) : null, LAmax: n ? db(maxA) : null, Leq: n ? db(sumZ / n) : null,
    peakDb: peak > 1e-12 ? +(20 * Math.log10(peak / 20e-6)).toFixed(2) : null,
    octaves: Object.fromEntries(OCTAVES.map((f, o) => [f, n ? db(oct[o] / n) : null])),
    centroidHz: cDen ? Math.round(cNum / cDen) : null,
    frames: n,
  };
}

// Spectrogram: log frequency 20 Hz-20 kHz (H rows, low at the bottom), one column per 512-sample hop, dB SPL per
// band mapped 0-100 dB onto a dark-to-gold ramp, faint lines at 100 Hz, 1 kHz and 10 kHz. Returns RGB rows.
export function spectrogram(chans, sr, H = 256) {
  const N = 2048, cols = [];
  frames(chans, sr, N, 512, (ms, df) => {
    // each row takes the share of every bin [k - 0.5, k + 0.5] * df that overlaps its band, so low rows narrower
    // than a bin are smooth instead of alternately empty and full
    const col = new Float32Array(H);
    for (let r = 0; r < H; r++) {
      const f0 = 20 * 10 ** ((3 * r) / H) / df, f1 = 20 * 10 ** ((3 * (r + 1)) / H) / df;
      for (let k = Math.max(1, Math.round(f0)); k <= Math.min(ms.length - 1, Math.round(f1)); k++)
        col[r] += ms[k] * Math.max(0, Math.min(f1, k + 0.5) - Math.max(f0, k - 0.5));
    }
    cols.push(col);
  });
  const W = Math.max(1, cols.length), rgb = new Uint8Array(W * H * 3);
  const grid = new Set([100, 1000, 10000].map((f) => H - 1 - Math.floor((Math.log10(f / 20) / 3) * H)));
  cols.forEach((col, x) => {
    for (let r = 0; r < H; r++) {
      const v = Math.min(1, Math.max(0, (10 * Math.log10(Math.max(col[r], 1e-30) / P0SQ)) / 100));
      const y = H - 1 - r, o = (y * W + x) * 3;
      rgb[o] = Math.min(255, 400 * v); rgb[o + 1] = Math.min(255, Math.max(0, 330 * v - 70)); rgb[o + 2] = Math.min(255, Math.max(0, 420 * v - 280));
      if (grid.has(y)) { rgb[o] = Math.max(rgb[o], 70); rgb[o + 1] = Math.max(rgb[o + 1], 70); rgb[o + 2] = Math.max(rgb[o + 2], 70); }
    }
  });
  return { width: W, height: H, rgb };
}

// 32-bit float WAV, stereo, scaled so 1.0 = 2 Pa (100 dB SPL): quiet scenes stay quiet, nothing clips.
export function wav(chans, sr) {
  const n = chans[0].length, c = chans.length, buf = new ArrayBuffer(44 + n * c * 4), v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * c * 4, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 3, true); v.setUint16(22, c, true); v.setUint32(24, sr, true); v.setUint32(28, sr * c * 4, true);
  v.setUint16(32, c * 4, true); v.setUint16(34, 32, true); str(36, 'data'); v.setUint32(40, n * c * 4, true);
  for (let i = 0, o = 44; i < n; i++) for (let ch = 0; ch < c; ch++, o += 4) v.setFloat32(o, chans[ch][i] / 2, true);
  return new Uint8Array(buf);
}
