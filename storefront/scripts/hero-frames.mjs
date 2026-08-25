#!/usr/bin/env node
/**
 * The hero photograph, widened without being cropped.
 *
 * ---- why this exists ----
 *
 * The landing hero used to be cut out of the design deck by
 * scripts/design-assets.mjs. That page crops this photograph hard — the headset
 * spans the full width and both her chin and the top of her head fall outside
 * the frame — so every landscape band of it is a detail shot. Njavwa,
 * 2026-08-19: "can you zoom out maybe, so we have more of her its cut."
 *
 * The whole composition only survives in the supplied original,
 * public/landing/hero-vr-full.webp, which is 940x669 once the black letterbox
 * it arrived inside is trimmed away. That is a landscape 1.4 frame being asked
 * to fill a 1.85 laptop and a 0.5 phone, and cropping it to either shape puts
 * us straight back into the close-up.
 *
 * So for the LAPTOP it is not cropped. The photograph's own vignette is
 * CONTINUED outwards instead: the edge column is replicated and faded to black
 * on a squared falloff until the canvas reaches the target aspect. The subject
 * is never cut; what a wide viewport crops is the haze beside her.
 *
 * For the PHONE that trick was tried and does not survive contact with a real
 * handset — see the note above the TALL block. A phone gets a portrait cut.
 *
 * That trick only works because the picture is already near-black at three of
 * its four edges (measured: 44-63 of 255). The fourth is her white tee along
 * the bottom, which is why the canvas only ever grows OUT and UP, never down.
 *
 * ---- the cost, and how to remove it ----
 *
 * This is a 940px original doing a 2475px job, so it is soft on a large
 * display. That is the same trade the page already made on the fitness frame —
 * "a sharper picture of a third of the subject is not the better picture."
 * GET A LICENSED HIGH-RES ORIGINAL OF THIS SHOT, drop it in as hero-vr-full,
 * and re-run this; nothing downstream changes.
 *
 * Provenance: the original arrived inside a design deck and we hold no licence
 * for it. Clear that before print or paid media.
 *
 *   node scripts/hero-frames.mjs
 */
import sharp from "sharp";
import path from "node:path";

const DIR = path.join(process.cwd(), "public", "landing");
const SRC = path.join(DIR, "hero-vr-full.webp");
const SCALE = 2;          // the original is small; give the encoder room to work
const TRIM_THRESHOLD = 18; // brightness under this is the letterbox, not the picture

/** The photograph inside its black canvas, as raw RGB. */
async function trimmed() {
  const img = sharp(SRC).removeAlpha();
  const { width, height } = await img.metadata();
  const { data } = await img.raw().toBuffer({ resolveWithObject: true });
  let l = width, t = height, r = -1, b = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3;
      const v = (data[i] + data[i + 1] + data[i + 2]) / 3;
      if (v <= TRIM_THRESHOLD) continue;
      if (x < l) l = x;
      if (x > r) r = x;
      if (y < t) t = y;
      if (y > b) b = y;
    }
  }
  return { left: l, top: t, width: r - l + 1, height: b - t + 1 };
}

/**
 * Grow `photo` to `aspect` by continuing its vignette. `side` is "x" to extend
 * left and right, "y" to extend upward only.
 */
function extend(photo, PW, PH, aspect, side) {
  const CW = side === "x" ? Math.round(PH * aspect) : PW;
  const CH = side === "x" ? PH : Math.round(PW / aspect);
  const out = Buffer.alloc(CW * CH * 3, 0);
  const padX = side === "x" ? Math.floor((CW - PW) / 2) : 0;
  const padY = side === "x" ? 0 : CH - PH;
  for (let y = 0; y < PH; y++)
    photo.copy(out, ((y + padY) * CW + padX) * 3, y * PW * 3, (y + 1) * PW * 3);

  const put = (x, y, r, g, b, f) => {
    const i = (y * CW + x) * 3;
    out[i] = r * f; out[i + 1] = g * f; out[i + 2] = b * f;
  };
  if (side === "x") {
    for (let i = 0; i < padX; i++) {
      const f = (1 - (i + 1) / padX) ** 2;
      for (let y = 0; y < PH; y++) {
        const li = (y * PW) * 3, ri = (y * PW + PW - 1) * 3;
        put(padX - 1 - i, y, photo[li], photo[li + 1], photo[li + 2], f);
        put(padX + PW + i, y, photo[ri], photo[ri + 1], photo[ri + 2], f);
      }
    }
  } else {
    for (let i = 0; i < padY; i++) {
      const f = (1 - (i + 1) / padY) ** 2;
      for (let x = 0; x < PW; x++)
        put(x, padY - 1 - i, photo[x * 3], photo[x * 3 + 1], photo[x * 3 + 2], f);
    }
  }
  return { out, CW, CH };
}

const box = await trimmed();
console.log(`original ${box.width}x${box.height} (letterbox trimmed)`);

// WIDE — laptops. 1.85 is the shape a full-height hero actually takes on one.
{
  const PW = box.width * SCALE, PH = box.height * SCALE;
  const photo = await sharp(SRC).extract(box).resize(PW, PH, { kernel: "lanczos3" })
    .removeAlpha().raw().toBuffer();
  const { out, CW, CH } = extend(photo, PW, PH, 1.85, "x");
  await sharp(out, { raw: { width: CW, height: CH, channels: 3 } })
    .webp({ quality: 88, effort: 6 }).toFile(path.join(DIR, "hero-vr-wide.webp"));
  console.log(`hero-vr-wide.webp ${CW}x${CH}`);
}

// TALL — phones. A PORTRAIT CUT of the photograph, not the extended canvas.
//
// ---- why this changed, 2026-08-24 ----
//
// This block used to grow the frame upward to 0.72 the same way the wide one
// grows sideways. That works on paper and fails on a phone, for a reason the
// aspect numbers give away: a 375x812 screen is 0.46, and 0.72 is WIDER than
// that. `object-cover` therefore fitted the file by its HEIGHT and cropped it
// sideways — so `focusTall` had no vertical effect whatsoever, and every pixel
// of the upward extension was on screen. Measured: the top half of the file we
// were shipping was pure black (mean luminance 0.0), so a phone opened on a
// black rectangle with the subject squashed into the bottom third and the
// headline lying across her face.
//
// Extending cannot fix it. The photograph is landscape 1.46; scaled to a phone's
// width it only ever covers a third of the height, and whatever fills the other
// two thirds is invented. On a phone the frame has to be CUT to the subject —
// which is what a portrait crop of a standing figure costs least: she is the
// vertical thing in the picture, and what the cut loses is the haze either side
// of her, exactly what the wide frame keeps.
//
// The cut is centred on her rather than on the canvas: SUBJECT_X is the
// horizontal centroid of the picture's own bright pixels, so the framing follows
// the photograph instead of a number someone eyeballed. TALL_ASPECT is a little
// wider than the narrowest common phone so that a shorter, squarer handset
// crops the sides — never the top of her head.
//
// The centroid is taken over the HEAD BAND only, not the whole frame. Measured
// over all of it the first time, and the brightest thing in this photograph by
// some distance is her white tee — which sits to the RIGHT of her face, because
// she is turned. The cut followed the tee, and the left edge landed across her
// mouth: the exact "her chin is cut" that this whole file exists to undo. Her
// head is what has to be framed, so her head is what gets measured.
{
  const TALL_ASPECT = 0.5;   // 0.46 is a 19.5:9 iPhone; the margin is for squarer phones
  const OUT_W = 1200;        // ~3x the CSS width of the widest phone this serves
  const BRIGHT = 96;         // "this pixel is her, not the room"
  const HEAD_BAND = 0.6;     // the top of the frame: headset, face, jaw — no tee

  const { data } = await sharp(SRC).extract(box).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let sum = 0, weight = 0;
  for (let y = 0; y < Math.round(box.height * HEAD_BAND); y++) {
    for (let x = 0; x < box.width; x++) {
      const i = (y * box.width + x) * 3;
      const v = (data[i] + data[i + 1] + data[i + 2]) / 3;
      if (v < BRIGHT) continue;
      sum += x * v;
      weight += v;
    }
  }
  const subjectX = weight ? sum / weight : box.width / 2;

  const cutW = Math.min(box.width, Math.round(box.height * TALL_ASPECT));
  const left = Math.max(0, Math.min(box.width - cutW, Math.round(subjectX - cutW / 2)));
  const cut = { left: box.left + left, top: box.top, width: cutW, height: box.height };

  await sharp(SRC)
    .extract(cut)
    .resize(OUT_W, Math.round((OUT_W / cutW) * box.height), { kernel: "lanczos3" })
    .webp({ quality: 88, effort: 6 })
    .toFile(path.join(DIR, "hero-vr-tall.webp"));
  console.log(
    `hero-vr-tall.webp ${OUT_W}x${Math.round((OUT_W / cutW) * box.height)} ` +
      `(cut ${cutW}x${box.height} at x=${cut.left}, subject centroid x=${subjectX.toFixed(0)})`
  );
}
