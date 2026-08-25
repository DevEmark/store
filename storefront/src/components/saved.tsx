"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { track } from "@/lib/analytics";

/**
 * The saved list, client side.
 *
 * Saving is the first thing a retail shopper does — long before they will sign
 * in for it — so the heart works signed out, holding the list in
 * localStorage. When they do sign in, whatever they saved on this device is
 * pushed to their account and the local copy is dropped, so the list follows
 * them to the next device instead of quietly forking.
 *
 * Keyed by SKU, matching the server: a shopper saves the 256GB one.
 */

export interface SavedRef {
  slug: string;
  sku: string;
}

interface SavedCtx {
  saved: SavedRef[];
  count: number;
  isSaved: (sku: string) => boolean;
  toggle: (slug: string, sku: string) => void;
  remove: (sku: string) => void;
  /** False when the list lives only on this device. */
  synced: boolean;
}

const Ctx = createContext<SavedCtx | null>(null);
const STORAGE_KEY = "emark-saved-v1";

export function useSaved(): SavedCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useSaved outside SavedProvider");
  return ctx;
}

function readLocal(): SavedRef[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function SavedProvider({
  signedIn,
  children,
}: {
  signedIn: boolean;
  children: React.ReactNode;
}) {
  const [saved, setSaved] = useState<SavedRef[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const merging = useRef(false);

  // Signed out: the device is the store. Signed in: the account is, and
  // anything held locally is handed over once.
  useEffect(() => {
    let cancelled = false;

    if (!signedIn) {
      setSaved(readLocal());
      setHydrated(true);
      return;
    }

    (async () => {
      const local = readLocal();
      try {
        if (local.length && !merging.current) {
          merging.current = true;
          for (const item of local) {
            await fetch("/api/saved", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(item),
            });
          }
          // Only cleared once the server has them, so a failed merge leaves the
          // shopper's list where it was rather than nowhere.
          localStorage.removeItem(STORAGE_KEY);
        }
        const res = await fetch("/api/saved");
        if (res.ok && !cancelled) {
          const data = (await res.json()) as { saved: SavedRef[] };
          setSaved(data.saved.map((s) => ({ slug: s.slug, sku: s.sku })));
        }
      } catch {
        // Offline or the route is down — fall back to whatever is on the
        // device so the hearts still render filled.
        if (!cancelled) setSaved(local);
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [signedIn]);

  // Persist locally only while signed out; signed in, the server is the record.
  useEffect(() => {
    if (!hydrated || signedIn) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {}
  }, [saved, hydrated, signedIn]);

  const isSaved = useCallback((sku: string) => saved.some((s) => s.sku === sku), [saved]);

  const toggle = useCallback(
    (slug: string, sku: string) => {
      const has = saved.some((s) => s.sku === sku);
      // Saving is the strongest signal a shopper gives before buying, and it
      // happens signed out, so it is worth counting on its own.
      track(has ? "Product Unsaved" : "Product Saved", { slug, sku, signed_in: signedIn });
      // Optimistic: the heart must fill on the tap, not on the round trip.
      setSaved((prev) => (has ? prev.filter((s) => s.sku !== sku) : [{ slug, sku }, ...prev]));
      if (!signedIn) return;
      const req = has
        ? fetch(`/api/saved?sku=${encodeURIComponent(sku)}`, { method: "DELETE" })
        : fetch("/api/saved", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ slug, sku }),
          });
      req.catch(() => {
        // Put it back rather than showing a heart the account does not have.
        setSaved((prev) => (has ? [{ slug, sku }, ...prev] : prev.filter((s) => s.sku !== sku)));
      });
    },
    [saved, signedIn]
  );

  const remove = useCallback(
    (sku: string) => {
      const item = saved.find((s) => s.sku === sku);
      if (item) toggle(item.slug, sku);
    },
    [saved, toggle]
  );

  const value = useMemo(
    () => ({ saved, count: saved.length, isSaved, toggle, remove, synced: signedIn }),
    [saved, isSaved, toggle, remove, signedIn]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The heart. Used on cards and on the product page. */
export function SaveButton({
  slug,
  sku,
  name,
  className = "",
}: {
  slug: string;
  sku: string;
  name: string;
  className?: string;
}) {
  const { isSaved, toggle } = useSaved();
  const on = isSaved(sku);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Remove ${name} from saved` : `Save ${name}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(slug, sku);
      }}
      className={`grid place-items-center rounded-full transition-all duration-200 ${
        on ? "text-pink" : "text-ink-4 hover:text-pink"
      } ${className}`}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill={on ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
        className={on ? "scale-110 transition-transform" : "transition-transform"}
      >
        <path d="M12 20.2l-1.5-1.4C5.7 14.5 3 12 3 8.9 3 6.4 5 4.5 7.5 4.5c1.5 0 2.9.7 3.7 1.8l.8 1 .8-1c.8-1.1 2.2-1.8 3.7-1.8C19 4.5 21 6.4 21 8.9c0 3.1-2.7 5.6-7.5 9.9z" />
      </svg>
    </button>
  );
}
