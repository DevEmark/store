import Anthropic from "@anthropic-ai/sdk";
import { currentTier, getSession } from "@/lib/session";
import { assistantTools, runAssistantTool, runCartTool, systemPrompt } from "@/lib/assistant-tools";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MODEL = "claude-opus-5";
const MAX_TOOL_ROUNDS = 6;

interface ClientMessage {
  role: "user" | "assistant";
  content: string;
}

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return new Response(
      JSON.stringify({ error: "The assistant isn't switched on yet — ANTHROPIC_API_KEY is not set." }),
      { status: 503, headers: { "Content-Type": "application/json" } }
    );
  }

  let history: ClientMessage[];
  try {
    ({ messages: history } = await req.json());
  } catch {
    return new Response(JSON.stringify({ error: "Invalid request" }), { status: 400 });
  }
  if (!Array.isArray(history) || history.length === 0) {
    return new Response(JSON.stringify({ error: "No messages" }), { status: 400 });
  }

  const tier = await currentTier();
  const session = await getSession();
  const client = new Anthropic();

  // Trim to the recent window and drop anything malformed from the client.
  const messages: Anthropic.MessageParam[] = history
    .slice(-16)
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) =>
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));

      // Text can be emitted in more than one round (a lead-in before a tool
      // call, then the answer). Separate them, or the two run together.
      let emittedText = false;
      let roundHasText = false;

      try {
        for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
          roundHasText = false;
          const turn = client.messages.stream({
            model: MODEL,
            max_tokens: 4096,
            // Thinking stays on: with it disabled, tool calls can arrive as plain
            // text and silently never run. Low effort keeps the chat snappy.
            thinking: { type: "adaptive" },
            output_config: { effort: "low" },
            system: systemPrompt(tier, session?.business),
            tools: (await assistantTools()) as unknown as Anthropic.Tool[],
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
            send("text", "I can't help with that one — but I'm happy to help you find a product.");
            break;
          }

          const toolUses = message.content.filter(
            (b): b is Anthropic.ToolUseBlock => b.type === "tool_use"
          );

          if (toolUses.length === 0) break;

          messages.push({ role: "assistant", content: message.content });

          const results: Anthropic.ToolResultBlockParam[] = await Promise.all(
            toolUses.map(async (call): Promise<Anthropic.ToolResultBlockParam> => {
              send("tool", { name: call.name });
              try {
                const input = call.input as Record<string, unknown>;

                // The cart lives in the browser: resolve the lines server-side,
                // then hand them to the client to apply to the real cart.
                if (call.name === "add_to_cart") {
                  const { content, additions } = await runCartTool(input, tier);
                  if (additions.length > 0) send("cart", { additions });
                  return { type: "tool_result", tool_use_id: call.id, content };
                }

                return {
                  type: "tool_result",
                  tool_use_id: call.id,
                  content: await runAssistantTool(call.name, input, tier),
                };
              } catch (e) {
                return {
                  type: "tool_result",
                  tool_use_id: call.id,
                  content: e instanceof Error ? e.message : "Tool failed",
                  is_error: true,
                };
              }
            })
          );

          messages.push({ role: "user", content: results });
        }
      } catch (e) {
        console.error("[emark assistant]", e);
        send("error", {
          message: "Sorry — I lost that one. Try again, or use search if it's quicker.",
        });
      } finally {
        send("done", {});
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
