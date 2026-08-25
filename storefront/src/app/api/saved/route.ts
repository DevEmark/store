import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { addSaved, listSaved, removeSaved } from "@/lib/customer";

/**
 * The saved list. Every method resolves the email from the session cookie and
 * never from the body — the shape of the request cannot name whose list to
 * touch.
 */

async function email(): Promise<string | null> {
  return (await getSession())?.email ?? null;
}

const unauthorised = NextResponse.json({ error: "Sign in to save items" }, { status: 401 });

export async function GET() {
  const e = await email();
  if (!e) return unauthorised;
  return NextResponse.json({ saved: await listSaved(e) });
}

export async function POST(req: Request) {
  const e = await email();
  if (!e) return unauthorised;

  let body: { slug?: unknown; sku?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const slug = typeof body.slug === "string" ? body.slug.trim().slice(0, 120) : "";
  const sku = typeof body.sku === "string" ? body.sku.trim().slice(0, 120) : "";
  if (!slug || !sku) return NextResponse.json({ error: "slug and sku are required" }, { status: 400 });

  await addSaved(e, slug, sku);
  return NextResponse.json({ saved: await listSaved(e) });
}

export async function DELETE(req: Request) {
  const e = await email();
  if (!e) return unauthorised;

  const sku = new URL(req.url).searchParams.get("sku");
  if (!sku) return NextResponse.json({ error: "sku is required" }, { status: 400 });

  await removeSaved(e, sku);
  return NextResponse.json({ saved: await listSaved(e) });
}
