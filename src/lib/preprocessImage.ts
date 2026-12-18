import { flatten } from "./flatten";

/**
 * Prepares a receipt photo for Tesseract: upscale small images, grayscale,
 * remove shadows / uneven lighting. Returns a PNG blob.
 */
export async function preprocessImage(file: File, opts: { flatten?: boolean } = {}): Promise<Blob> {
  const doFlatten = opts.flatten ?? true;
  const bmp = await createImageBitmap(file);

  // Tesseract works best when text is ~30px tall: aim for ~1800px wide, never above 3000.
  const target = Math.min(3000, Math.max(1800, bmp.width));
  const scale = Math.min(3, target / bmp.width);
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);

  const img = ctx.getImageData(0, 0, w, h);
  const gray = new Uint8ClampedArray(w * h);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    gray[i] = 0.299 * img.data[p] + 0.587 * img.data[p + 1] + 0.114 * img.data[p + 2];
  }
  const clean = doFlatten ? flatten(gray, w, h) : gray;
  for (let i = 0, p = 0; i < clean.length; i++, p += 4) {
    img.data[p] = img.data[p + 1] = img.data[p + 2] = clean[i];
    img.data[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png")
  );
}
