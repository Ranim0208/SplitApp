/**
 * Removes uneven lighting / shadows from a grayscale receipt photo.
 * Each pixel is divided by the mean of its neighbourhood (integral image, O(w*h)),
 * then stretched so ink -> black and paper -> white while keeping anti-aliasing.
 * Pure function: no DOM, easy to test.
 */
export function flatten(gray: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const W = w + 1;
  const integral = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += gray[y * w + x];
      integral[(y + 1) * W + (x + 1)] = integral[y * W + (x + 1)] + row;
    }
  }

  const half = Math.max(12, Math.round(Math.min(w, h) / 16));
  const out = new Uint8ClampedArray(w * h);
  const INK = 0.55; // ratio to local mean at/below which a pixel is pure ink
  const PAPER = 0.93; // ratio at/above which a pixel is pure paper

  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - half);
    const y1 = Math.min(h, y + half + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - half);
      const x1 = Math.min(w, x + half + 1);
      const sum =
        integral[y1 * W + x1] - integral[y0 * W + x1] - integral[y1 * W + x0] + integral[y0 * W + x0];
      const mean = sum / ((x1 - x0) * (y1 - y0)) + 1;
      const ratio = gray[y * w + x] / mean;
      const v = (ratio - INK) / (PAPER - INK);
      out[y * w + x] = v <= 0 ? 0 : v >= 1 ? 255 : v * 255;
    }
  }
  return out;
}
