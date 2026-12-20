import type { SyntheticEvent } from "react";

const masks = new Map<string, string>();

// Only remove the white JPEG backdrop connected to an outer edge.
// Enclosed highlights (e.g. on the megaphone) stay opaque.
export function drawArt({ currentTarget: image }: SyntheticEvent<HTMLImageElement>) {
  const key = image.src;
  let mask = masks.get(key);
  if (!mask) {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 480 / Math.max(image.naturalWidth, image.naturalHeight));
    const w = canvas.width = Math.round(image.naturalWidth * scale);
    const h = canvas.height = Math.round(image.naturalHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(image, 0, 0, w, h);
    const frame = ctx.getImageData(0, 0, w, h);
    const pixels = frame.data;
    const queue: number[] = [];
    function visit(index: number) {
      const i = index * 4;
      if (pixels[i + 3] !== 255) return;
      const light = Math.min(pixels[i], pixels[i + 1], pixels[i + 2]);
      if (light <= 205) return;
      pixels[i + 3] = (245 - light) * 6.35;
      if (light >= 232) queue.push(index);
    }
    for (let x = 0; x < w; x++) {
      visit(x);
      visit(w * (h - 1) + x);
    }
    for (let y = 0; y < h; y++) {
      visit(w * y);
      visit(w * y + w - 1);
    }
    while (queue.length) {
      const p = queue.pop()!;
      if (p % w) visit(p - 1);
      if (p % w < w - 1) visit(p + 1);
      if (p >= w) visit(p - w);
      if (p < w * (h - 1)) visit(p + w);
    }
    ctx.putImageData(frame, 0, 0);
    mask = canvas.toDataURL();
    masks.set(key, mask);
  }
  image.style.mask = 'url("' + mask + '") center / contain no-repeat content-box';
}
