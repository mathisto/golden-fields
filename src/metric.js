// The pixel metric, exactly as defined in reference/README.md:
// a pixel is "bright yellow" when HSV hue is in [40, 65] degrees, saturation > 0.6, value > 0.45, on sRGB values
// (no linearization). Works on any RGBA8 buffer: canvas shots and the reference photos share this code.

export function isGold(r, g, b) {
  const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
  const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
  const d = mx - mn;
  if (mx <= 0.45 * 255 || d <= 0.6 * mx || d === 0) return false;
  let h;
  if (mx === r) h = ((g - b) / d) % 6;
  else if (mx === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return h >= 40 && h <= 65;
}

// box: [x0, y0, x1, y1] as fractions of the image, rows from the top.
export function goldStats(rgba, width, height, box = [0, 0, 1, 1]) {
  const x0 = Math.round(box[0] * width), y0 = Math.round(box[1] * height);
  const x1 = Math.round(box[2] * width), y1 = Math.round(box[3] * height);
  let n = 0, gold = 0, goldLuma = 0;
  for (let y = y0; y < y1; y++) {
    let i = (y * width + x0) * 4;
    for (let x = x0; x < x1; x++, i += 4) {
      const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
      n++;
      if (isGold(r, g, b)) {
        gold++;
        goldLuma += 0.2126 * r + 0.7152 * g + 0.0722 * b;
      }
    }
  }
  return {
    share: n ? gold / n : 0,
    goldLumaMean: gold ? goldLuma / gold / 255 : 0, // B4's second number: brightness within the gold
    pixels: n,
  };
}

// Mean luminance (Rec. 709, sRGB values 0-1) and median color of a box: for value comparisons against the photos
// (e.g. bluff mass vs sky beside it, reference/README.md).
export function boxValue(rgba, width, height, box) {
  const x0 = Math.round(box[0] * width), y0 = Math.round(box[1] * height);
  const x1 = Math.round(box[2] * width), y1 = Math.round(box[3] * height);
  const rs = [], gs = [], bs = [];
  let lum = 0, n = 0;
  for (let y = y0; y < y1; y++) {
    let i = (y * width + x0) * 4;
    for (let x = x0; x < x1; x++, i += 4) {
      const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2];
      lum += 0.2126 * r + 0.7152 * g + 0.0722 * b; n++;
      if ((n & 3) === 0) { rs.push(r); gs.push(g); bs.push(b); }
    }
  }
  const med = (a) => { a.sort((p, q) => p - q); return a[a.length >> 1] ?? 0; };
  const hex = (v) => v.toString(16).padStart(2, '0');
  return { lum: n ? +(lum / n / 255).toFixed(4) : 0, median: `#${hex(med(rs))}${hex(med(gs))}${hex(med(bs))}` };
}

// Reference crops on Matt's photos (reference/drive/, never committed). The original boxes were lost, so these
// were rebuilt 2026-12-01 from a row-by-row profile: band interiors, full width. Expected from the README:
// distant 97-98%, near 0-45%, mid between.
export const PHOTO_CROPS = [
  { id: 'p1-distant', photo: 1, kind: 'distant', box: [0, 0.695, 1, 0.73] },
  { id: 'p2-distant', photo: 2, kind: 'distant', box: [0, 0.735, 1, 0.778] },
  { id: 'p5-mid', photo: 5, kind: 'mid', box: [0, 0.74, 1, 0.78] },
  { id: 'p7-mid', photo: 7, kind: 'mid', box: [0.2, 0.785, 1, 0.85] },
  { id: 'p4-near', photo: 4, kind: 'near', box: [0, 0.76, 1, 0.9] },
  { id: 'p5-near', photo: 5, kind: 'near', box: [0, 0.85, 1, 1] },
];

const EXPECT = { distant: [0.95, 1.0], near: [0, 0.45], mid: [0.45, 0.98] };

async function loadPhoto(n) {
  const blob = await (await fetch(`/reference/drive/${n}.webp`)).blob();
  const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = new OffscreenCanvas(bmp.width, bmp.height);
  const ctx = c.getContext('2d', { colorSpace: 'srgb', willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  return { data: ctx.getImageData(0, 0, bmp.width, bmp.height).data, width: bmp.width, height: bmp.height };
}

export async function photoMetric() {
  const cache = {};
  const rows = [];
  for (const c of PHOTO_CROPS) {
    const img = (cache[c.photo] ??= await loadPhoto(c.photo));
    const s = goldStats(img.data, img.width, img.height, c.box);
    const [lo, hi] = EXPECT[c.kind];
    rows.push({ id: c.id, kind: c.kind, share: +(s.share * 100).toFixed(2), expect: `${lo * 100}-${hi * 100}%`,
      ok: s.share >= lo && s.share <= hi, size: `${img.width}x${img.height}` });
  }
  return rows;
}
