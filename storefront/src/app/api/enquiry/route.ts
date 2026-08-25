import { NextResponse } from "next/server";
import { makeEnquiryId, saveEnquiry, type Enquiry, type EnquiryKind } from "@/lib/enquiry";
import { notifyEnquiry } from "@/lib/notify";

const KINDS: EnquiryKind[] = ["enterprise", "books", "donate"];

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const kind = KINDS.find((k) => k === body.kind);
  if (!kind) return NextResponse.json({ error: "Unknown enquiry type" }, { status: 400 });

  const name = str(body.name, 120);
  const email = str(body.email, 160).toLowerCase();
  const phone = str(body.phone, 40);
  if (!name || !phone || !/.+@.+\..+/.test(email)) {
    return NextResponse.json({ error: "Name, valid email and phone are required" }, { status: 400 });
  }

  const enquiry: Enquiry = {
    id: makeEnquiryId(kind),
    kind,
    name,
    organisation: str(body.organisation, 160) || undefined,
    email,
    phone,
    message: str(body.message, 2000) || undefined,
    status: "new",
    createdAt: new Date().toISOString(),
  };

  await saveEnquiry(enquiry);
  await notifyEnquiry(enquiry);

  return NextResponse.json({ id: enquiry.id });
}
