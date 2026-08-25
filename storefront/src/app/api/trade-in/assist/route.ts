import Anthropic from "@anthropic-ai/sdk";
import {
  applyTool,
  dossierGrade,
  intakeSystemPrompt,
  intakeTools,
  missing,
  MAX_PHOTOS,
  type Dossier,
} from "@/lib/tradein-intake";
import { asCosmetic, grade as gradeOf } from "@/lib/tradein";
import { estimateFromHistory } from "@/lib/tradein-history";
import { makeEnquiryId, saveEnquiry, type TradeInEnquiry } from "@/lib/tradein-store";
import { notifyTradeIn } from "@/lib/notify";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MODEL = "claude-opus-5";
const MAX_TOOL_ROUNDS = 4;

/** Photos are the whole point, so the payload is bigger than a chat turn's. */
const MAX_IMAGE_BYTES = 4_000_000;

type ImagePart = { type: "image"; data: string };
type ClientMessage = { role: "user" | "assistant"; content: string; images?: ImagePart[] };

const MEDIA = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type Media = (typeof MEDIA)[number];

/** "data:image/jpeg;base64,XXXX" → an Anthropic image block, or null if unusable. */
function toImageBlock(data: string): Anthropic.ImageBlockParam | null {
  const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(data);
  if (!m) return null;
  const [, mediaType, b64] = m;
  // base64 is 4 chars per 3 bytes; reject before it reaches the API.
  if (b64.length * 0.75 > MAX_IMAGE_BYTES) return null;
  return {
    type: "image",
    source: { type: "base64", media_type: mediaType as Media, data: b64 },
  };
}

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return new Response(
      JSON.stringify({ error: "The trade-in assistant isn't switched on yet — ANTHROPIC_API_KEY is not set." }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }

  let history: ClientMessage[];
  let dossier: Dossier;
  try {
    const body = await req.json();
    history = body.messages;
    dossier = (body.dossier ?? {}) as Dossier;
  } catch {
    return new Response(JSON.stringify({ error: "Invalid request" }), { status: 400 });
  }
  if (!Array.isArray(history) || history.length === 0) {
    return new Response(JSON.stringify({ error: "No messages" }), { status: 400 });
  }

  const session = await getSession();
  if (session?.email && !dossier.email) dossier = { ...dossier, email: session.email };

  const client = new Anthropic();

  // Rebuild the turn list, attaching any photos to the message they arrived with.
  let photosSeen = 0;
  const messages: Anthropic.MessageParam[] = [];
  for (const m of history.slice(-20)) {
    if (m.role !== "user" && m.role !== "assistant") continue;
    const text = typeof m.content === "string" ? m.content.slice(0, 4000) : "";

    const images: Anthropic.ContentBlockParam[] = [];
    if (m.role === "user" && Array.isArray(m.images)) {
      for (const img of m.images.slice(0, MAX_PHOTOS)) {
        if (photosSeen >= MAX_PHOTOS) break;
        const block = img && typeof img.data === "string" ? toImageBlock(img.data) : null;
        if (block) {
          images.push(block);
          photosSeen++;
        }
      }
    }

    if (!text && images.length === 0) continue;
    messages.push({
      role: m.role,
      content: images.length
        ? [...images, { type: "text", text: text || "Here are the photos." }]
        : text,
    });
  }
  if (messages.length === 0) {
    return new Response(JSON.stringify({ error: "No messages" }), { status: 400 });
  }
  dossier = { ...dossier, photoCount: photosSeen };

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) =>
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));

      let emittedText = false;
      let roundHasText = false;

      try {
        for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
          roundHasText = false;

          // Recomputed each round: the device and its grade only become known
          // partway through the conversation, and the answer can change from
          // "no figure" to a real band the moment the last condition lands.
          const band = await quotableBand(dossier);

          const turn = client.messages.stream({
            model: MODEL,
            max_tokens: 4096,
            // Same reasoning as the shopping assistant: with thinking off, tool
            // calls can arrive as plain text and silently never run. Grading a
            // photo is worth more effort than answering a catalog question.
            thinking: { type: "adaptive" },
            output_config: { effort: "medium" },
            system: intakeSystemPrompt(dossier, band),
            tools: intakeTools as unknown as Anthropic.Tool[],
            messages,
          });

          turn.on("text", (delta) => {
            if (!roundHasText) {
              roundHasText = true;
              if (emittedText) send("text", "\n\n");
              emittedText = true;
            }
            send("text", delta);
          });

          const message = await turn.finalMessage();

          if (message.stop_reason === "refusal") {
            send("text", "Sorry — I can't work with that one. Could you send another photo?");
            break;
          }

          const toolUses = message.content.filter(
            (b): b is Anthropic.ToolUseBlock => b.type === "tool_use"
          );
          if (toolUses.length === 0) break;

          messages.push({ role: "assistant", content: message.content });

          const results: Anthropic.ToolResultBlockParam[] = [];
          for (const call of toolUses) {
            const input = call.input as Record<string, unknown>;
            try {
              if (call.name === "submit_enquiry") {
                const outcome = await submit(dossier, input, band);
                if (outcome.ok) send("submitted", { id: outcome.id, grade: outcome.grade });
                results.push({
                  type: "tool_result",
                  tool_use_id: call.id,
                  content: outcome.content,
                  ...(outcome.ok ? {} : { is_error: true as const }),
                });
              } else {
                dossier = applyTool(dossier, call.name, input);
                send("dossier", dossier);
                results.push({
                  type: "tool_result",
                  tool_use_id: call.id,
                  content: "Recorded.",
                });
              }
            } catch (e) {
              console.error("[emark trade-in intake] tool failed", e);
              results.push({
                type: "tool_result",
                tool_use_id: call.id,
                content: e instanceof Error ? e.message : "Tool failed",
                is_error: true,
              });
            }
          }

          messages.push({ role: "user", content: results });
        }
      } catch (e) {
        console.error("[emark trade-in intake]", e);
        send("error", {
          message: "Sorry — that didn't go through. Try again, or send it in with the form instead.",
        });
      } finally {
        send("done", { dossier });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

/**
 * The band the assistant is allowed to say out loud, or null.
 *
 * Null today and until the desk has recorded enough settled trades for this
 * exact model and grade — so the same code path covers "hand off silently" now
 * and "quote from history" later, with no switch to remember to throw.
 */
async function quotableBand(d: Dossier): Promise<{ low: number; high: number } | null> {
  const graded = dossierGrade(d);
  if (!d.model || !graded) return null;
  const verdict = await estimateFromHistory(d.model, graded, d.storage);
  return verdict.quotable ? { low: verdict.estimate.low, high: verdict.estimate.high } : null;
}

/**
 * Persist the enquiry. The grade is computed here from the recorded condition —
 * never taken from the model's own summary — so the same rule holds as for the
 * form: the thing being valued does not get to state its own valuation. The
 * photos are what let a human check the grade rather than take it on trust.
 */
async function submit(
  d: Dossier,
  input: Record<string, unknown>,
  band: { low: number; high: number } | null
): Promise<{ ok: boolean; content: string; id?: string; grade?: string }> {
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const name = str(input.name, 120);
  const phone = str(input.phone, 40);
  const email = str(input.email, 160).toLowerCase();
  const wants = str(input.wants, 200);

  if (!name || !phone || !/.+@.+\..+/.test(email)) {
    return {
      ok: false,
      content: "Can't send it yet — I need a name, a valid email, and a phone number. Ask for whichever is missing.",
    };
  }

  const gaps = missing(d);
  if (gaps.length > 0) {
    return {
      ok: false,
      content: `Not ready to send — still missing: ${gaps.join(", ")}. Ask about these first, then try again.`,
    };
  }

  const condition = {
    powersOn: d.condition?.powersOn === true,
    screenIntact: d.condition?.screenIntact === true,
    unlocked: d.condition?.unlocked === true,
    cosmetic: asCosmetic(d.condition?.cosmetic),
  } as const;

  // grade(), not estimate(): the intake never quotes, so there is no figure to
  // withhold — only a band for the desk to start from.
  const graded = gradeOf(condition);

  // Only what has no column of its own goes in notes. The specs are stored as
  // fields because history-derived estimates read them back later, and a figure
  // cannot be derived from prose — see src/lib/tradein-history.ts.
  const notes = [
    typeof d.proofOfPurchase === "boolean" &&
      `Proof of purchase: ${d.proofOfPurchase ? "yes" : "no"}`,
    wants && `Looking to move to: ${wants}`,
  ]
    .filter(Boolean)
    .join("\n");

  const enquiry: TradeInEnquiry = {
    id: makeEnquiryId(),
    email,
    name,
    phone,
    // family / age_band predate the photo intake and are NOT NULL. Filling them
    // with the model and storage keeps anything reading the old columns sensible.
    family: d.model || "Device",
    ageBand: d.storage || "—",
    model: d.model,
    storage: d.storage,
    batteryHealth: d.batteryHealth,
    serial: d.serial,
    specsVerified: d.specsVerified,
    photoCount: d.photoCount,
    observations: d.observations,
    disputed: d.disputed,
    grade: graded,
    condition,
    notes: notes || undefined,
    status: "new",
    createdAt: new Date().toISOString(),
  };

  await saveEnquiry(enquiry);
  await notifyTradeIn(enquiry);

  return {
    ok: true,
    id: enquiry.id,
    grade: graded,
    content:
      `Sent to the desk. Reference ${enquiry.id}, graded "${graded}". Tell the customer the reference and that the desk replies within 24 hours by email or WhatsApp. ` +
      (band
        ? `You may restate the indicative range K${band.low.toLocaleString()}–K${band.high.toLocaleString()}, and only that range.`
        : `Do NOT quote a figure.`),
  };
}
