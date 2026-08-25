"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "./cart";
import { track } from "@/lib/analytics";

interface Msg {
  role: "user" | "assistant";
  content: string;
}

const SUGGESTIONS = [
  "What's the cheapest laptop you have?",
  "I need 10 phones for staff",
  "Compare the iPhone 17 and Galaxy S26",
  "Add your latest iPhone to my cart",
];

/**
 * The jobs people actually come here to do. The assistant answers questions,
 * but most visits are one of these — so they are offered as destinations
 * rather than as things to type. Typography only: an icon here would be
 * filler.
 */
const TASKS: { label: string; note: string; href: string }[] = [
  { label: "Shop the catalogue", note: "Phones, computers, consoles", href: "/shop" },
  { label: "Trade in a device", note: "Send photos, we grade it", href: "/trade-in" },
  { label: "Your orders", note: "Track or reorder", href: "/account" },
  { label: "Open a business account", note: "Buy for a company", href: "/business" },
  { label: "Find a store", note: "Branches and hours", href: "/stores" },
  { label: "Help and delivery", note: "Warranty, returns, shipping", href: "/help" },
];

/**
 * Where the launcher stays quiet. These are working surfaces — a till mid-sale
 * or the trade desk does not want a shopping assistant opening itself.
 */
const PRIVATE = ["/till", "/desk", "/trade-desk", "/checkout", "/staff-setup", "/hub", "/emarkpay"];

const SEEN_KEY = "emark:assistant-invited";
const AUTO_OPEN_MS = 20_000;

/** Renders assistant text: paragraphs, **bold**, and [label](/product/x) links. */
function Rendered({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, i) => {
        const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
        if (link) {
          const [, label, href] = link;
          return href.startsWith("/") ? (
            <Link key={i} href={href} className="font-semibold text-brand underline underline-offset-2">
              {label}
            </Link>
          ) : (
            <span key={i}>{label}</span>
          );
        }
        const bold = /^\*\*([^*]+)\*\*$/.exec(part);
        if (bold) return <b key={i}>{bold[1]}</b>;
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}

export default function Assistant() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [tool, setTool] = useState<string | null>(null);
  const [added, setAdded] = useState(0);
  const { add, setDrawerOpen } = useCart();
  const bodyRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const path = usePathname();
  const working = PRIVATE.some((p) => path === p || path.startsWith(`${p}/`));

  const show = useCallback((trigger: "launcher" | "shortcut" | "invite") => {
    track("Assistant Opened", { trigger });
    setOpen(true);
  }, []);

  const hide = useCallback((how: "close" | "escape" | "backdrop") => {
    track("Assistant Dismissed", { how });
    setOpen(false);
  }, []);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs, busy, tool]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // Escape closes; ⌘K / Ctrl-K opens it from anywhere, the way a command
  // palette does — this is the shortcut people already try.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) hide("escape");
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey) && !working) {
        e.preventDefault();
        if (open) hide("close");
        else show("shortcut");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, working, show, hide]);

  // Offer it once, unprompted, to someone who has been reading for a while and
  // has not been offered it before. Once per browser, never on a working
  // surface, and cancelled the moment they open it themselves.
  useEffect(() => {
    if (working) return;
    let invited: string | null = null;
    try {
      invited = localStorage.getItem(SEEN_KEY);
    } catch {
      invited = "1"; // storage blocked — do not nag on every page view
    }
    if (invited) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(SEEN_KEY, "1");
      } catch {
        /* nothing to remember it with; the invitation still stands */
      }
      setOpen((wasOpen) => {
        if (!wasOpen) track("Assistant Opened", { trigger: "invite" });
        return true;
      });
    }, AUTO_OPEN_MS);
    return () => clearTimeout(t);
  }, [working]);

  // The scroll behind a centred dialog is the classic bug: lock it.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  if (working) return null;

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    setInput("");
    setBusy(true);
    setTool(null);

    // The question itself is not sent — what it cost and whether it worked is.
    track("Assistant Message Sent", {
      turn: msgs.filter((m) => m.role === "user").length + 1,
      length: q.length,
      from_suggestion: SUGGESTIONS.includes(q),
    });

    const next: Msg[] = [...msgs, { role: "user", content: q }];
    setMsgs([...next, { role: "assistant", content: "" }]);

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "The assistant is unavailable right now.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let answer = "";

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          const ev = /^event: (.+)$/m.exec(frame)?.[1];
          const raw = /^data: (.*)$/m.exec(frame)?.[1];
          if (!ev || raw === undefined) continue;
          let data: unknown;
          try {
            data = JSON.parse(raw);
          } catch {
            continue;
          }

          if (ev === "text") {
            answer += data as string;
            setTool(null);
            setMsgs((m) => [...m.slice(0, -1), { role: "assistant", content: answer }]);
          } else if (ev === "tool") {
            setTool((data as { name: string }).name);
          } else if (ev === "cart") {
            // Server resolved these against the live catalog — apply them for real.
            const { additions } = data as { additions: { slug: string; sku: string; qty: number }[] };
            for (const a of additions) add(a.slug, a.sku, a.qty, { silent: true });
            const units = additions.reduce((s, a) => s + a.qty, 0);
            // Each line also fires "Product Added to Cart" with bulk: true.
            // This is the assistant getting credit for the basket.
            track("Assistant Added to Cart", { lines: additions.length, units });
            setAdded((n) => n + units);
          } else if (ev === "error") {
            answer += (answer ? "\n\n" : "") + (data as { message: string }).message;
            setMsgs((m) => [...m.slice(0, -1), { role: "assistant", content: answer }]);
          }
        }
      }
    } catch (e) {
      setMsgs((m) => [
        ...m.slice(0, -1),
        { role: "assistant", content: e instanceof Error ? e.message : "Something went wrong." },
      ]);
    } finally {
      setBusy(false);
      setTool(null);
    }
  }

  return (
    <>
      {/* launcher */}
      <button
        onClick={() => show("launcher")}
        aria-label="Ask E-MARK"
        className={`fixed right-5 bottom-5 z-[80] inline-flex items-center gap-2.5 rounded-full bg-brand py-3.5 pr-5 pl-4 text-[14px] font-bold text-white shadow-[var(--shadow-brand)] transition-all duration-300 [transition-timing-function:var(--ease-emark)] hover:-translate-y-0.5 hover:bg-brand-dark ${
          open ? "pointer-events-none translate-y-3 opacity-0" : "opacity-100"
        }`}
      >
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 12a8 8 0 0 1-11.5 7.2L3 21l1.8-6.5A8 8 0 1 1 21 12z" />
        </svg>
        <span className="hidden sm:inline">Ask E-MARK</span>
      </button>

      {/* backdrop */}
      <div
        onClick={() => hide("backdrop")}
        aria-hidden
        className={`fixed inset-0 z-[95] bg-ink/35 backdrop-blur-[3px] transition-opacity duration-300 [transition-timing-function:var(--ease-emark)] ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      {/* panel — centred, because this is the thing to do next, not a corner
          afterthought. On a phone it sits against the bottom, where thumbs are. */}
      <div
        className={`fixed inset-x-0 bottom-0 z-[96] mx-auto flex w-[min(560px,100%)] max-w-full flex-col overflow-hidden rounded-t-lg border border-line bg-white shadow-[var(--shadow-pop)] transition-all duration-[340ms] [transition-timing-function:var(--ease-emark)] sm:top-1/2 sm:bottom-auto sm:w-[min(560px,calc(100vw-3rem))] sm:-translate-y-1/2 sm:rounded-lg ${
          open
            ? "h-[min(88vh,700px)] opacity-100 sm:h-[min(660px,calc(100vh-6rem))]"
            : "pointer-events-none h-0 translate-y-6 opacity-0 sm:translate-y-[calc(-50%+1.5rem)] sm:scale-[0.97]"
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="Ask E-MARK"
      >
        <div className="flex items-center gap-3 border-b border-line bg-brand px-5 py-4 text-white">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-white/15">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 12a8 8 0 0 1-11.5 7.2L3 21l1.8-6.5A8 8 0 1 1 21 12z" />
            </svg>
          </span>
          <div className="leading-tight">
            <b className="block text-[14.5px]">Ask E-MARK</b>
            <span className="text-[11.5px] text-white/70">Product help · prices · stock</span>
          </div>
          <button
            onClick={() => hide("close")}
            aria-label="Close assistant"
            className="ml-auto grid h-8 w-8 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/15 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div ref={bodyRef} className="flex-1 space-y-3 overflow-y-auto bg-paper-2 px-4 py-4">
          {msgs.length === 0 && (
            <div className="pt-1">
              <p className="px-1 text-[15px] leading-snug font-semibold">What do you need?</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {TASKS.map((t) => (
                  <Link
                    key={t.href}
                    href={t.href}
                    onClick={() => {
                      track("Assistant Task Clicked", { task: t.label, href: t.href });
                      setOpen(false);
                    }}
                    className="group rounded-sm border border-line bg-white px-3.5 py-3 transition-colors hover:border-brand"
                  >
                    <span className="flex items-center gap-1.5 text-[13.5px] font-semibold group-hover:text-brand">
                      {t.label}
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        className="shrink-0 transition-transform group-hover:translate-x-0.5"
                      >
                        <path d="M5 12h14M13 6l6 6-6 6" />
                      </svg>
                    </span>
                    <span className="mt-0.5 block text-[11.5px] text-ink-3">{t.note}</span>
                  </Link>
                ))}
              </div>

              <p className="mt-5 px-1 text-[12px] font-semibold tracking-wide text-ink-3 uppercase">
                Or ask me
              </p>
              <div className="mt-2 space-y-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => ask(s)}
                    className="block w-full rounded-sm border border-line bg-white px-3.5 py-2.5 text-left text-[13px] font-medium transition-colors hover:border-brand hover:text-brand"
                  >
                    {s}
                  </button>
                ))}
              </div>
              <p className="mt-3 px-1 text-[11.5px] text-ink-4">
                I can check prices, stock and specs, and add things to your cart.
              </p>
            </div>
          )}

          {msgs.map((m, i) => (
            <div
              key={i}
              className={`max-w-[86%] rounded-md px-3.5 py-2.5 text-[13.5px] leading-relaxed whitespace-pre-wrap ${
                m.role === "user"
                  ? "ml-auto bg-brand text-white"
                  : "border border-line bg-white text-ink"
              }`}
            >
              {m.role === "assistant" ? <Rendered text={m.content} /> : m.content}
              {m.role === "assistant" && !m.content && busy && (
                <span className="inline-flex gap-1 py-1">
                  {[0, 1, 2].map((d) => (
                    <span
                      key={d}
                      className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-4"
                      style={{ animationDelay: `${d * 0.15}s` }}
                    />
                  ))}
                </span>
              )}
            </div>
          ))}

          {added > 0 && (
            <button
              onClick={() => {
                setOpen(false);
                setDrawerOpen(true);
              }}
              className="flex w-full items-center gap-2.5 rounded-sm border border-brand/30 bg-brand-wash px-3.5 py-2.5 text-left text-[12.5px] font-semibold text-brand transition-colors hover:border-brand"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M20 6L9 17l-5-5" />
              </svg>
              {added} item{added === 1 ? "" : "s"} added to your cart — review it
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                className="ml-auto"
              >
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>
          )}

          {tool && (
            <p className="px-1 text-[12px] text-ink-3">
              {tool === "search_catalog"
              ? "Searching the catalog…"
              : tool === "add_to_cart"
                ? "Adding to your cart…"
                : "Checking product details…"}
            </p>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(input);
          }}
          className="flex items-center gap-2 border-t border-line bg-white px-3 py-3"
        >
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about a product…"
            aria-label="Ask the assistant"
            className="field rounded-full py-2.5 text-[13.5px]"
          />
          <button
            disabled={busy || !input.trim()}
            aria-label="Send"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-white transition-colors hover:bg-brand-dark disabled:opacity-40"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
            </svg>
          </button>
        </form>
        <p className="bg-white px-4 pb-3 text-center text-[10.5px] text-ink-4">
          AI assistant — check important details with the team before ordering.
        </p>
      </div>
    </>
  );
}
