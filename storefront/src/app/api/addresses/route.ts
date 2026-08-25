import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { deleteAddress, listAddresses, saveAddress, setDefaultAddress } from "@/lib/customer";

/**
 * The shopper's address book. As with /api/saved, the owner comes from the
 * session cookie only — an id in the body selects *which of your* addresses,
 * never whose.
 */

async function email(): Promise<string | null> {
  return (await getSession())?.email ?? null;
}

const unauthorised = NextResponse.json({ error: "Sign in to manage addresses" }, { status: 401 });

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function GET() {
  const e = await email();
  if (!e) return unauthorised;
  return NextResponse.json({ addresses: await listAddresses(e) });
}

export async function POST(req: Request) {
  const e = await email();
  if (!e) return unauthorised;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const input = {
    id: str(body.id, 60) || undefined,
    label: str(body.label, 40) || "Home",
    recipient: str(body.recipient, 120),
    phone: str(body.phone, 40),
    town: str(body.town, 80),
    street: str(body.street, 300),
    notes: str(body.notes, 300) || undefined,
    isDefault: body.isDefault === true ? true : undefined,
  };
  if (!input.recipient || !input.phone || !input.town || !input.street) {
    return NextResponse.json(
      { error: "Recipient, phone, town and address are all required" },
      { status: 400 }
    );
  }

  // Editing someone else's address by guessing its id would be a real hole:
  // the id is only honoured when it is already in this shopper's book.
  if (input.id) {
    const mine = await listAddresses(e);
    if (!mine.some((a) => a.id === input.id)) input.id = undefined;
  }

  await saveAddress(e, input);
  return NextResponse.json({ addresses: await listAddresses(e) });
}

export async function PATCH(req: Request) {
  const e = await email();
  if (!e) return unauthorised;

  let body: { id?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const id = str(body.id, 60);
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  await setDefaultAddress(e, id);
  return NextResponse.json({ addresses: await listAddresses(e) });
}

export async function DELETE(req: Request) {
  const e = await email();
  if (!e) return unauthorised;

  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  await deleteAddress(e, id);
  return NextResponse.json({ addresses: await listAddresses(e) });
}
