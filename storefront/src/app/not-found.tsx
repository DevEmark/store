import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-[640px] px-6 py-28 text-center">
      <span className="label">404</span>
      <h1 className="mt-2 text-[clamp(28px,4vw,44px)] font-extrabold tracking-[-0.03em]">
        That page isn&apos;t on the shelf.
      </h1>
      <p className="mt-3 mb-8 text-sm text-ink-3">
        The product or page you&apos;re after has moved or never existed — the range is this way.
      </p>
      <Link href="/shop" className="btn btn-brand">Browse the range</Link>
    </div>
  );
}
