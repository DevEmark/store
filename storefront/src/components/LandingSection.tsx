import Image from "next/image";
import Link from "next/link";

/**
 * A full-bleed landing moment — one idea, huge type, dual CTA, image below.
 * The company surface (emarkzm.com), distinct from the store's dense grid.
 */
export default function LandingSection({
  eyebrow,
  title,
  subtitle,
  primary,
  secondary,
  image,
  imageAlt,
  tone = "light",
  contain = true,
  priority = false,
  tall = false,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  primary?: { label: string; href: string };
  secondary?: { label: string; href: string };
  image: string;
  imageAlt: string;
  tone?: "light" | "tint" | "dark" | "blue";
  /** contain = product cutout; cover = full-bleed lifestyle photography */
  contain?: boolean;
  priority?: boolean;
  tall?: boolean;
}) {
  const bg = {
    light: "bg-white text-ink",
    tint: "bg-paper-2 text-ink",
    dark: "bg-ink text-white",
    blue: "bg-brand text-white",
  }[tone];

  const dark = tone === "dark" || tone === "blue";

  return (
    <section className={`${bg} overflow-hidden`}>
      <div className="mx-auto max-w-[1240px] px-6 pt-16 text-center min-[861px]:pt-20">
        {eyebrow && (
          <span
            className={`mb-3 block text-[13px] font-semibold tracking-[0.02em] ${
              dark ? "text-white/60" : "text-ink-3"
            }`}
          >
            {eyebrow}
          </span>
        )}
        <h2 className="mx-auto max-w-[18ch] text-[clamp(38px,6.4vw,80px)] leading-[1.04] font-bold tracking-[-0.035em] text-balance">
          {title}
        </h2>
        {subtitle && (
          <p
            className={`mx-auto mt-4 max-w-[42ch] text-[clamp(17px,2vw,24px)] leading-snug ${
              dark ? "text-white/75" : "text-ink-2"
            }`}
          >
            {subtitle}
          </p>
        )}
        {(primary || secondary) && (
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            {primary && (
              <Link
                href={primary.href}
                className={`btn ${dark ? "bg-white text-brand hover:-translate-y-0.5" : "btn-brand"}`}
              >
                {primary.label}
              </Link>
            )}
            {secondary && (
              <Link
                href={secondary.href}
                className={`btn ${
                  dark
                    ? "border border-white/40 text-white hover:border-white hover:-translate-y-0.5"
                    : "btn-outline-brand"
                }`}
              >
                {secondary.label}
              </Link>
            )}
          </div>
        )}
      </div>
      <div
        className={`relative mt-10 w-full ${
          tall ? "h-[min(66vh,620px)]" : "h-[min(52vh,470px)]"
        } ${contain ? "" : "mt-12"}`}
      >
        <Image
          src={image}
          alt={imageAlt}
          fill
          priority={priority}
          sizes="100vw"
          className={contain ? "object-contain" : "object-cover"}
        />
      </div>
    </section>
  );
}
