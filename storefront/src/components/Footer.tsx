import Image from "next/image";
import Link from "next/link";
import Logo from "./Logo";

const COLS: [string, [string, string][]][] = [
  [
    "Shop",
    [
      ["Phones", "/category/phones"],
      ["Computers", "/category/computers"],
      ["Gaming", "/category/gaming"],
      ["Audio", "/category/audio"],
      ["Accessories", "/category/accessories"],
      ["Device finance", "/finance"],
    ],
  ],
  [
    "Business",
    [
      ["Equip your team", "/business"],
      ["Business IT", "/category/enterprise"],
      ["Ask for a price", "/checkout?method=quote"],
    ],
  ],
  [
    "Software",
    [
      ["Enterprise software", "/enterprise"],
      ["E-Books", "/books"],
    ],
  ],
  [
    "Support",
    [
      ["Help & delivery", "/help"],
      ["Our stores", "/stores"],
      ["Device repair", "/device-repair"],
      ["Trade-in", "/trade-in"],
      ["Sign in", "/signin"],
    ],
  ],
  [
    "Company",
    [
      ["About E-MARK", "/about"],
      ["Innovation Hub", "/hub"],
      ["E-Journal", "/e-journal"],
      ["Careers", "/careers"],
      ["E-waste & donations", "/ewaste"],
      ["Terms of use", "/terms"],
    ],
  ],
];

const PAYMENTS = [
  ["/brand/mtn-min.png", "MTN MoMo"],
  ["/brand/airtel-min.png", "Airtel Money"],
  ["/brand/zamtel-min.png", "Zamtel Kwacha"],
  ["/brand/visa-min.png", "Visa"],
  ["/brand/mastercard-min.png", "Mastercard"],
];

export default function Footer() {
  return (
    <footer className="border-t border-line bg-paper-2">
      <div className="mx-auto grid max-w-[1240px] grid-cols-2 gap-8 px-6 pt-14 pb-8 min-[821px]:grid-cols-[1.25fr_repeat(5,1fr)]">
        <div className="col-span-2 min-[821px]:col-span-1">
          <Logo width={124} />
          <p className="mt-3 max-w-[34ch] text-[13px] text-ink-3">
            One company for everything technology — devices for you, software for your business,
            fleets for your team.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {PAYMENTS.map(([src, alt]) => (
              <span key={alt} className="rounded-xs border border-line bg-white px-2 py-1">
                <Image src={src} alt={alt} width={40} height={26} className="h-[22px] w-auto object-contain" />
              </span>
            ))}
          </div>
        </div>
        {COLS.map(([title, links]) => (
          <div key={title}>
            <h4 className="label mb-3.5">{title}</h4>
            {links.map(([label, href]) => (
              <Link
                key={label}
                href={href}
                className="block py-[5px] text-[13.5px] text-ink-2 transition-colors hover:text-brand"
              >
                {label}
              </Link>
            ))}
          </div>
        ))}
      </div>
      <div className="border-t border-line px-6 py-4 text-center text-xs text-ink-4">
        © {new Date().getFullYear()} E-MARK · Lusaka, Zambia — Genuine stock · Real warranty · Prices in kwacha
      </div>
    </footer>
  );
}
