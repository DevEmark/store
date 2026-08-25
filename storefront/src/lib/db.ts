/**
 * Connection to the EMARK commerce core (spec C2). Server-only.
 *
 * Two ways in, in order of preference:
 *   1. Postgres directly, when DATABASE_URL is set — the Vercel↔Supabase
 *      integration sets POSTGRES_URL automatically.
 *   2. The Supabase Data API over HTTPS, which gives real persistence without
 *      the app ever holding the database password.
 *
 * Callers fall back to their own defaults when neither is configured, so local
 * dev works offline.
 */

export type StorageMode = "postgres" | "data-api" | "memory";

export function connectionString(): string | undefined {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.SUPABASE_DB_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    undefined
  );
}

/**
 * The secret key bypasses RLS, so it must stay server-side. Every table has RLS
 * enabled with no policies, so the public publishable key reaches nothing.
 */
export function dataApi(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

export function storageMode(): StorageMode {
  if (connectionString()) return "postgres";
  if (dataApi()) return "data-api";
  return "memory";
}

export async function rest(
  path: string,
  init: {
    method?: string;
    body?: string;
    prefer?: string;
    /**
     * Seconds this read may be cached for. Omit for `no-store`, which is right
     * for anything about a specific order — a customer must never be shown a
     * cached copy of someone else's receipt.
     *
     * Catalog reads pass a value instead: `no-store` makes a route
     * undeniably dynamic, so Next throws while prerendering and the caller
     * silently degrades to seed prices at build time.
     */
    revalidate?: number;
    /**
     * Cache tags for this read, so an internal write can expire it immediately
     * instead of leaving ops staring at their own change for a minute
     * (`updateTag` in src/app/desk/actions.ts). Only meaningful alongside
     * `revalidate` — an untagged `no-store` read was never cached.
     */
    tags?: string[];
  } = {}
): Promise<Response> {
  const api = dataApi();
  if (!api) throw new Error("Supabase Data API not configured");
  return fetch(`${api.url}/rest/v1/${path}`, {
    method: init.method ?? "GET",
    headers: {
      apikey: api.key,
      Authorization: `Bearer ${api.key}`,
      "Content-Type": "application/json",
      ...(init.prefer ? { Prefer: init.prefer } : {}),
    },
    body: init.body,
    ...(init.revalidate === undefined
      ? { cache: "no-store" as const }
      : { next: { revalidate: init.revalidate, ...(init.tags ? { tags: init.tags } : {}) } }),
  });
}

export type PgPool = {
  query: (text: string, values?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
};

let pool: PgPool | null = null;
let ready: Promise<PgPool> | null = null;

export async function pg(): Promise<PgPool | null> {
  const url = connectionString();
  if (!url) return null;
  if (ready) return ready;

  ready = (async () => {
    const { Pool } = await import("pg");
    pool = new Pool({
      connectionString: url,
      // Supabase requires TLS; its pooler presents a cert chain node doesn't
      // ship a root for, so verify-full is not available on the platform.
      ssl: url.includes("localhost") ? undefined : { rejectUnauthorized: false },
      max: 3,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
    }) as unknown as PgPool;
    return pool;
  })();

  try {
    return await ready;
  } catch (e) {
    console.error("[emark] Postgres unavailable:", e);
    ready = null;
    pool = null;
    return null;
  }
}
