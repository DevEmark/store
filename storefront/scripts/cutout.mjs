/**
 * Cut the white studio background out of product shots.
 *
 * The hero sits on a tinted mesh wash and the category rail on pale tinted
 * circles, while almost every supplier image in public/products is an opaque
 * JPEG shot on white — so both showed the product inside a visible white
 * rectangle. This writes transparent WebP versions into public/cutout/.
 *
 *   node scripts/cutout.mjs
 *
 * Flood-filled from the border rather than thresholded globally: a global
 * "white becomes transparent" rule punches holes through white products (the
 * silver iPhone body, a MacBook lid). Only background connected to the edge of
 * the frame is removed, so an enclosed white region survives.
 *
 * Re-run it after adding a slide to HERO_SLIDES whose image is boxed. Outputs
 * are committed — this is not part of the build.
 *
 * Always look at the result. Border-connected flooding is safe for a dark or
 * coloured product on white, and wrong for a white-bodied one: on
 * products/hp-elitebook-840.png it eats through the laptop lids, because the
 * lid and the backdrop are the same white with no edge between them. Those need
 * a proper cutout from the supplier, not this.
 */

import sharp from "sharp";
import { mkdir } from "node:fs/promises";

const OUT_DIR = new URL("../public/cutout/", import.meta.url);

/**
 * What counts as backdrop: near-white and near-grey — a studio sheet and its
 * soft falloff — or already transparent. The transparent case matters: some
 * assets are a PNG with a transparent margin wrapped around an opaque white
 * panel (public/landing/ps5pro.png), and a flood that cannot cross the margin
 * never reaches the panel it was meant to remove.
 */
const isBackdrop = (r, g, b, a) => {
  if (a < 24) return true;
  const min = Math.min(r, g, b);
  const chroma = Math.max(r, g, b) - min;
  return min >= 232 && chroma <= 14;
};

/**
 * Sources are chosen per slide rather than taken from the catalog record,
 * because the catalog image is not always the best one we hold.
 *
 * Not here on purpose: products/galaxy-s26-ultra.png. It carries a burnt-in
 * "www.GSMArena.com" watermark — a lifted press image — so the hero shows the
 * S25 Ultra until someone supplies a clean S26 Ultra shot from Samsung.
 */
const JOBS = [
  ["public/products/iphone-17.jpeg", "iphone-17.webp"],
  ["public/products/galaxy-s25-ultra.jpeg", "samsung-s25-ultra.webp"],
  ["public/products/macbook-neo.webp", "macbook-neo.webp"],
  ["public/landing/ps5pro.png", "ps5-pro.webp"],

  // The home page's merchandised products. The home page is a dark ground
  // end to end now, so every product it shows needs cutting — an opaque JPEG
  // on a white studio sheet is a white rectangle on black, which is the exact
  // thing the redesign was meant to remove. Named by catalog slug, because
  // <ProductShowcase> looks them up by slug; the four above are named for the
  // hero slides that predate it and are reused by slug where they match.
  ["public/products/galaxy-tab-a11.jpeg", "galaxy-tab-a11.webp"],
  ["public/products/lenovo-thinkbook.jpeg", "lenovo-thinkbook.webp"],
  ["public/products/jbl-boombox-3.jpeg", "jbl-boombox-3.webp"],
  // the launch band's render, likewise on white
  ["public/landing/samsung-fold-8.jpg", "samsung-fold-8.webp"],

  // The category rail: the same shots, on pale tinted circles, where a white
  // box is just as obvious. phones and gaming reuse the hero files above.
  ["public/products/macbook-air-m2.jpeg", "cat-computers.webp"],
  ["public/products/galaxy-tab-a11.jpeg", "cat-tablets.webp"],
  ["public/products/jbl-boombox-3.jpeg", "cat-audio.webp"],
  ["public/landing/explore-5.png", "cat-wearables.webp"],
  ["public/products/usbc-lightning-cable.jpeg", "cat-accessories.webp"],
  // not the EliteBook the catalog uses for this row — see the warning above
  ["public/products/lenovo-thinkbook.jpeg", "cat-enterprise.webp"],
];

async function cutout(src, outName) {
  const img = sharp(new URL(`../${src}`, import.meta.url).pathname).ensureAlpha();
  const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: ch } = info;

  // BFS from every border pixel that looks like backdrop
  const bg = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const push = (x, y) => {
    const i = y * w + x;
    if (bg[i]) return;
    const p = i * ch;
    if (!isBackdrop(data[p], data[p + 1], data[p + 2], data[p + 3])) return;
    bg[i] = 1;
    queue[tail++] = i;
  };
  for (let x = 0; x < w; x++) {
    push(x, 0);
    push(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    push(0, y);
    push(w - 1, y);
  }
  while (head < tail) {
    const i = queue[head++];
    const x = i % w;
    const y = (i - x) / w;
    if (x > 0) push(x - 1, y);
    if (x < w - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < h - 1) push(x, y + 1);
  }

  const removed = bg.reduce((n, v) => n + v, 0);
  const out = Buffer.from(data);
  for (let i = 0; i < w * h; i++) if (bg[i]) out[i * ch + 3] = 0;

  // Soften the cut by a fraction of a pixel: a hard binary mask leaves stair
  // steps on curved edges, which read as a jagged halo at hero size.
  const alpha = await sharp(out, { raw: { width: w, height: h, channels: ch } })
    .extractChannel(3)
    .blur(0.8)
    .raw()
    .toBuffer();
  for (let i = 0; i < w * h; i++) out[i * ch + 3] = alpha[i];

  await sharp(out, { raw: { width: w, height: h, channels: ch } })
    // drop the empty margin the backdrop left behind, so the product fills the
    // slide's box instead of floating in a frame of nothing
    .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 0 })
    // the hero box is 1100px at most, so 2200 covers a 2× screen. macbook-neo
    // ships at 5120 wide, which is a third of a megabyte for nothing on a phone.
    .resize({ width: 2200, withoutEnlargement: true })
    .webp({ quality: 90, effort: 5 })
    .toFile(new URL(outName, OUT_DIR).pathname);

  const pct = ((removed / (w * h)) * 100).toFixed(1);
  console.log(`${outName.padEnd(26)} ${w}×${h}  background removed: ${pct}%`);
}

await mkdir(OUT_DIR, { recursive: true });
for (const [src, out] of JOBS) await cutout(src, out);
