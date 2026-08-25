#!/usr/bin/env node
/**
 * The landing page's artwork, cut out of the approved design.
 *
 * ---- why this exists ----
 *
 * The design (Njavwa, 2026-08-13, "E-MARK Landing Page.pdf") specifies six
 * images we did not otherwise hold: the child at a laptop over the wifi mark,
 * the E-Books phone mockup, the two device photographs on the trade-in and
 * finance cards, the hand holding the Fold8, and the stylus-over-code frame
 * behind the enterprise pitch. The PDF is ten flattened page images with no
 * text layer and no embedded originals, so the pictures were only ever going
 * to come out of the page renders themselves. This is the extraction, written
 * down so the crops are reproducible rather than a thing someone did once by
 * hand.
 *
 * ---- the recolouring, which is the only clever part ----
 *
 * Four of the six sit on the design's flat blue field, #1745BE. That is close
 * to our brand blue but not it, and a rectangle of nearly-right blue on a
 * brand-blue screen is far uglier than one of obviously-wrong blue: the eye
 * reads the seam as a rendering fault. So the field is swapped for #0032BE
 * pixel by pixel, with a soft band between the two thresholds so the
 * anti-aliased edge of the child, the hand or the phone does not halo.
 *
 * The result is a plain rectangle whose background happens to be invisible
 * against the section behind it — NOT a transparent cut-out. That is the right
 * trade for these four: alpha keying a flat field fringes badly on hair and on
 * fingers, and between the child and the two hands every one of them has both.
 * The consequence to remember: IF THE SECTION'S BACKGROUND COLOUR EVER
 * CHANGES, these must be regenerated, or the rectangle appears.
 *
 * The Fold8 photograph is the exception and is keyed to real transparency. Its
 * field is a pale plate rather than a saturated blue, so a fringe is
 * light-on-light and invisible; and being transparent is what lets it bleed
 * past its card's padding. The note on that job explains what went wrong when
 * it was a rectangle.
 *
 * ---- provenance, and the warning that goes with it ----
 *
 * These came to us inside a design deck. Several are plainly stock or press
 * photography — the iPhones, the Fold8, the stylus over code — and we hold no
 * licence for any of them. They are fine for an internal build and for the
 * site as it stands; CLEAR THE LICENCES BEFORE PRINT OR PAID MEDIA. We are
 * already carrying one image with a GSMArena watermark burnt into it and that
 * is the mistake not to repeat.
 *
 * ---- running it ----
 *
 *   node scripts/design-assets.mjs [path-to-pdf-page-pngs]
 *
 * It needs the ten page images, named p01…p10.png, which are extracted from
 * the PDF with any tool that can pull embedded XObjects (`pdfimages -png`, or
 * pypdf's `page.images`). It does not read the PDF itself: parsing a 51MB PDF
 * to get at ten PNGs is not work this script should be doing, and the page
 * renders are the actual input.
 *
 * Output goes straight to public/landing/. LOOK AT THE RESULT — a crop box
 * that is a few pixels generous picks up the corner of a card or a strip of
 * the page behind it, and that shows.
 */

import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import path from "node:path";

/** the design's flat field, and ours */
const DESIGN_BLUE = { r: 0x17, g: 0x45, b: 0xbe };
const BRAND_BLUE = { r: 0x00, g: 0x32, b: 0xbe };

/** the design's card plate, --color-paper-blue */
const PLATE = { r: 0xeb, g: 0xee, b: 0xf7 };

/** below `hard` the pixel is field and is replaced outright; above `soft` it is
 *  subject and is left alone; between the two it is blended, which is what
 *  keeps the edge of a hand from ringing */
const HARD = 26;
const SOFT = 64;

/**
 * Page, crop box [left, top, width, height] in the page image's own pixels,
 * whether the flat blue field needs swapping, and the width to publish at.
 *
 * The boxes are in the coordinate space of the 2420×3387 page renders. If the
 * PDF is ever re-exported at another size these all move — check every one.
 */
const JOBS = [
  // ---- recut and keyed, 2026-08-18 ----
  //
  // Njavwa: "there are cuts on the side that are square and not fitting
  // properly." Two faults, both made here rather than in the layout.
  //
  // The box started at x=80 and the child starts at x=46, so the crop itself
  // was slicing her sleeve off. Nothing in the design does that; it was a
  // measurement, and it is 36 now, which clears her by ten pixels.
  //
  // The bigger one: this was a RECOLOURED rectangle — an opaque field the
  // colour of the section, which works only for as long as the picture spans
  // the frame. The wifi mark runs off the design page's right edge and its
  // bottom edge (measured: the mark's pixels reach x=2419 of 2420, and y=3386
  // of 3387). Those are bleeds. Park that rectangle in the middle of a wide
  // screen and the same two bleeds become straight cuts standing in open blue,
  // which is exactly what he is pointing at.
  //
  // So the field is recoloured to brand blue AND THEN keyed out of it. Doing
  // both, in that order, is what makes the key safe here: any half-transparent
  // pixel along her braids is left holding #0032BE, which is the colour of the
  // screen it lands on, so the halo that normally rules out keying a saturated
  // flat field cannot show. The mark's own blue (#45BBEF) is far enough from
  // the field to survive the key untouched.
  //
  // What that buys the layout: the rectangle is gone, so the only edges left in
  // the picture are the real ones. The page anchors it to the bottom-right
  // corner of the screen, where the mark's two cuts become the screen's own
  // edges — and the child, whole and with no straight edge anywhere on her,
  // floats on the field like every other cut-out on this site.
  {
    out: "inclusion-child-wifi",
    page: "p04.png",
    crop: [36, 1620, 2384, 1767],
    recolour: true,
    alpha: BRAND_BLUE,
    width: 1600,
  },
  // Widened on 2026-08-18. The box was [260, 1450, 1280, 1937], which stopped
  // 180px short of the gripping hand and sliced it flat down its right side for
  // two thirds of its height — the page was covering for that with a gradient
  // mask, which is a thing to notice and then fix at the source rather than
  // live with. The hand ends at x≈1790 on this page. It runs to the bottom
  // edge (1430 + 1957 = 3387) on purpose: the design holds the phone up INTO
  // the frame, so the wrist is meant to leave it.
  { out: "ebooks-phone", page: "p08.png", crop: [200, 1430, 1640, 1957], recolour: true, width: 1000 },
  { out: "finance-fold-hand", page: "p07.png", crop: [240, 1820, 840, 1170], recolour: true, width: 850 },
  // already on white, and it lands on the one card that is white
  // ---- both p07 crops recut 2026-08-18 ----
  //
  // Njavwa: "the images regarding trading aren't working either." They were
  // not, and it was measurable: scanning the edges of what these two jobs
  // produced, 38 of 40 sampled pixels along the trade-in photograph's bottom
  // edge were a different colour from its top edge, and 12 of 40 along the
  // finance photograph's bottom edge.
  //
  // The cause is the same in both cases. Page 7 draws two rounded cards on a
  // pale field — a white one at y 360-1610 and a blue one at y 1778-3028, both
  // spanning x 200-2218 — and both crop boxes strayed over a card edge. The
  // trade-in box started at y=325, which is 35px ABOVE the white card, so it
  // carried a band of the page's own #EBEEF7 along its top; on our white card
  // that band is a grey stripe. The finance box ran to within 5px of the blue
  // card's left edge and past the curve of its bottom corner, so it picked up
  // the pale page OUTSIDE the radius — a light wedge on a blue card.
  //
  // Both boxes now sit 40px inside their card on every side, which clears the
  // corner radius with room to spare. That is the rule for anything cut off
  // this page: stay inside the card, never on it.
  { out: "tradein-iphones", page: "p07.png", crop: [1340, 400, 838, 1170], recolour: false, width: 850 },
  // Keyed to transparency rather than left on its plate, and the reason is
  // worth keeping. Its background IS `--color-paper-blue`, the same plate the
  // feature card uses, so leaving it as a rectangle looked like it would work —
  // and it did not. Two things showed: a crop box seven pixels generous at the
  // top picked up a line of the white page behind the card, and the optimiser's
  // re-encode moved the flat colour by a value or two, which is enough for the
  // eye to find the edge. Transparency has neither problem, and it lets the
  // photograph bleed past the card's padding the way the design draws it.
  // Safe to key here specifically because the field is very light and the
  // subject is a dark phone in a hand: any fringe is light-on-light.
  //
  // The bottom of the box is well short of the card's own bottom edge, and on
  // purpose: the card has a 26px radius, so a crop that runs to the edge picks
  // up the white page OUTSIDE the rounded corner — and that white is not the
  // plate colour, so the key leaves it, and it lands on the page as an opaque
  // wedge. Stay inside the corners.
  { out: "fold8-hand", page: "p05.png", crop: [1130, 660, 1055, 1225], alpha: PLATE, width: 1000 },
  // the top third of the enterprise page: the only part with no type on it
  {
    out: "enterprise-code-stylus",
    page: "p03.png",
    crop: [0, 0, 2420, 1120],
    recolour: false,
    width: 1900,
  },

  // ---- the full-bleed photographs, and why each is cut twice, 2026-08-18 ----
  //
  // Njavwa: "align the imagery to this […] ensure it works well on mobile and
  // web." Three of the design's frames are photographs the section sits on top
  // of rather than pictures inside a card, and both halves of that note were
  // failing on them.
  //
  // Aligned: the hero we were shipping was a 941px-wide original upsampled to
  // 1599 — the softest image on the site, and flagged as such in <HomeHero> —
  // and the fitness frame was 1274×1024. Both are on these pages at 2420px. So
  // they come out of the deck like everything else now, at the size the deck
  // holds them.
  //
  // Mobile and web: a full-bleed photograph is cropped by the VIEWPORT, and a
  // phone and a laptop crop a single file to opposite shapes. One landscape
  // master on a 390×750 screen keeps about a third of its width — which on the
  // hero is the difference between the headset and a chin, and no
  // `object-position` value fixes it, because the subject is wider than the
  // strip that survives. So each of these is cut twice from the same page: a
  // WIDE file framed for a laptop, and a TALL file framed on the subject for a
  // phone. <Backdrop> picks between them with a media query, so a phone
  // downloads the phone file and nothing else.
  //
  // The crop boxes stop short of the type burnt into each page — that ceiling
  // is what limits how portrait a tall crop can be, and it is why the tall
  // files are narrow rather than long.
  //
  // Provenance: same warning as everything above. These arrived in a deck.
  { out: "hero-vr-headset", page: "p01.png", crop: [0, 0, 2420, 2020], width: 2200 },
  { out: "hero-vr-headset-tall", page: "p01.png", crop: [560, 0, 1520, 2020], width: 1240 },
  // The fitness frame is NOT cut from this page any more, and the reason is
  // worth keeping. Page 9 carries the photograph with type burnt across its
  // middle, so the only clean part of it is the band above the type — which is
  // her head and shoulders, and nothing else. That band shipped for a day.
  //
  // Njavwa, relaying the customer: "we need full images to show even on
  // mobile." The complete photograph — her whole pose, the kettlebell, the
  // rack behind her — was in the supplied original all along (1274x1024), and
  // that original is now the asset, converted straight to WebP with no crop of
  // any kind. A sharper picture of a third of the subject is not the better
  // picture. Same reasoning for the hero: public/landing/hero-vr-full.webp is
  // the supplied frame lifted out of the black canvas it arrived letterboxed
  // inside, at its full 1021x701.
  // The stylus tip and the lit code are both in the LEFT of this strip; a crop
  // taken from the middle is a grey wall, which is what the first attempt at
  // this one was.
  { out: "enterprise-code-stylus-tall", page: "p03.png", crop: [0, 0, 1120, 1120], width: 1120 },
];

/** Cut the flat field out to transparency, with the same soft band. */
function keyField(data, channels, field) {
  for (let i = 0; i < data.length; i += channels) {
    const dr = data[i] - field.r;
    const dg = data[i + 1] - field.g;
    const db = data[i + 2] - field.b;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    if (dist >= SOFT_KEY) continue;
    const w = dist <= HARD_KEY ? 0 : ((dist - HARD_KEY) / (SOFT_KEY - HARD_KEY)) * 255;
    data[i + 3] = Math.min(data[i + 3], Math.round(w));
  }
  return data;
}

/** Tighter than the blue thresholds: the plate is a pale colour and the phone
 *  has pale edges, so a generous key eats the screen bezel. */
const HARD_KEY = 10;
const SOFT_KEY = 30;

/** Swap the flat field, blending across the edge band. */
function recolourField(data, channels) {
  for (let i = 0; i < data.length; i += channels) {
    const dr = data[i] - DESIGN_BLUE.r;
    const dg = data[i + 1] - DESIGN_BLUE.g;
    const db = data[i + 2] - DESIGN_BLUE.b;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    if (dist >= SOFT) continue;
    const w = dist <= HARD ? 1 : (SOFT - dist) / (SOFT - HARD);
    data[i] = Math.round(data[i] * (1 - w) + BRAND_BLUE.r * w);
    data[i + 1] = Math.round(data[i + 1] * (1 - w) + BRAND_BLUE.g * w);
    data[i + 2] = Math.round(data[i + 2] * (1 - w) + BRAND_BLUE.b * w);
  }
  return data;
}

const pagesDir = process.argv[2] ?? "design/pages";
const outDir = path.join("public", "landing");
await mkdir(outDir, { recursive: true });

for (const job of JOBS) {
  const [left, top, width, height] = job.crop;
  let pipe = sharp(path.join(pagesDir, job.page)).extract({ left, top, width, height });

  // Both, in this order, for the inclusion artwork: swap the design's blue for
  // ours first, then key that — so the anti-aliased edge is left holding the
  // colour of the screen the picture lands on rather than the design's.
  if (job.recolour) {
    const { data, info } = await pipe.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    pipe = sharp(recolourField(data, info.channels), {
      raw: { width: info.width, height: info.height, channels: info.channels },
    });
  }

  if (job.alpha) {
    const { data, info } = await pipe.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    pipe = sharp(keyField(data, info.channels, job.alpha), {
      raw: { width: info.width, height: info.height, channels: info.channels },
    });
  }

  const file = path.join(outDir, `${job.out}.webp`);
  const out = await pipe.resize({ width: job.width }).webp({ quality: 88, effort: 6 }).toFile(file);
  console.log(`${job.out}  ${out.width}×${out.height}  ${Math.round(out.size / 1024)}KB`);
}
