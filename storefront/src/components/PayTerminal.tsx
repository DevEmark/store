/**
 * The E-MARK Pay terminal.
 *
 * This is the machine — the thing that goes in an agent's hand and on a shop
 * counter, and the reason any of the rest of it matters. Kazang put a terminal
 * in tens of thousands of Zambian shops and became infrastructure; the terminal
 * is not an accessory to that business, it *is* the business, because it is the
 * only part the customer and the shopkeeper ever touch.
 *
 * Drawn rather than photographed on purpose: there is no hardware yet, and a
 * render of a device that does not exist must not be passed off as a product
 * shot. This is an industrial-design proposal, and the page says so.
 *
 * The form follows what the job actually requires — a thermal printer for the
 * receipt a customer takes to ZESCO, a physical keypad because agents key PINs
 * and meter numbers in sunlight with one hand, a card reader, and a battery
 * that outlasts a load-shedding block. Every one of those is a constraint from
 * the Zambian counter, not a styling choice.
 */

export type TerminalTone = "blue" | "graphite";

/* ------------------------------------------------------------ the device -- */

export function PayTerminal({
  tone = "blue",
  className = "",
}: {
  tone?: TerminalTone;
  className?: string;
}) {
  const id = tone; // gradient ids are per-tone so both can appear on one page

  return (
    <svg
      viewBox="0 0 560 980"
      className={className}
      role="img"
      aria-label="The E-MARK Pay terminal: a handheld payment machine with a thermal printer, colour screen, physical keypad and card reader."
    >
      <defs>
        <linearGradient id={`pt-body-${id}`} x1="0" y1="0" x2="1" y2="1">
          {tone === "blue" ? (
            <>
              <stop offset="0%" stopColor="#3d6ee0" />
              <stop offset="45%" stopColor="#0032be" />
              <stop offset="100%" stopColor="#002694" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#4a4f57" />
              <stop offset="45%" stopColor="#2b2f36" />
              <stop offset="100%" stopColor="#1a1d22" />
            </>
          )}
        </linearGradient>

        {/* The highlight down the left edge that reads as moulded plastic. */}
        <linearGradient id={`pt-sheen-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
          <stop offset="18%" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="82%" stopColor="#000000" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.20" />
        </linearGradient>

        <linearGradient id={`pt-screen-${id}`} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor="#12203f" />
          <stop offset="100%" stopColor="#0a1226" />
        </linearGradient>

        <linearGradient id={`pt-key-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2a2e35" />
          <stop offset="100%" stopColor="#15181d" />
        </linearGradient>
      </defs>

      {/* ------------------------------------------------------------ body */}
      <rect x="30" y="18" width="500" height="944" rx="52" fill={`url(#pt-body-${id})`} />
      <rect x="30" y="18" width="500" height="944" rx="52" fill={`url(#pt-sheen-${id})`} />
      {/* Moulding seam around the fascia. */}
      <rect
        x="46"
        y="34"
        width="468"
        height="912"
        rx="42"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.16"
        strokeWidth="1.5"
      />

      {/* --------------------------------------------------- printer slot */}
      {/* The receipt is the whole reason a bill payment is trusted: the customer
          leaves holding proof. It sits at the top so paper feeds away from the
          operator's hand. */}
      <rect x="150" y="40" width="260" height="12" rx="6" fill="#000000" fillOpacity="0.55" />
      <rect x="150" y="40" width="260" height="4" rx="2" fill="#000000" fillOpacity="0.35" />

      {/* ---------------------------------------------------------- brand */}
      <g transform="translate(280, 96)">
        <ellipse cx="0" cy="0" rx="62" ry="26" fill="#ffffff" />
        <text
          x="0"
          y="6"
          textAnchor="middle"
          fill="#0032be"
          fontSize="21"
          fontWeight="800"
          letterSpacing="-0.02em"
          fontFamily="Helvetica Neue, Helvetica, Arial, sans-serif"
        >
          E-MARK
        </text>
        <text
          x="86"
          y="7"
          textAnchor="middle"
          fill="#ffffff"
          fillOpacity="0.9"
          fontSize="20"
          fontWeight="700"
          letterSpacing="0.14em"
          fontFamily="Helvetica Neue, Helvetica, Arial, sans-serif"
        >
          PAY
        </text>
      </g>

      {/* --------------------------------------------------------- screen */}
      <rect x="74" y="142" width="412" height="322" rx="18" fill="#000000" fillOpacity="0.35" />
      <rect x="80" y="148" width="400" height="310" rx="14" fill={`url(#pt-screen-${id})`} />
      <ScreenContent x={80} y={148} w={400} h={310} />

      {/* --------------------------------------------------------- keypad */}
      <Keypad id={id} />

      {/* -------------------------------------------------- card + contactless */}
      {/* Chip slot along the bottom lip, magstripe down the right flank — both
          still carry real volume in Zambia, so neither can be dropped for a
          cleaner front face. */}
      <g>
        <rect x="176" y="900" width="208" height="10" rx="5" fill="#000000" fillOpacity="0.5" />
        <text
          x="280"
          y="932"
          textAnchor="middle"
          fill="#ffffff"
          fillOpacity="0.55"
          fontSize="13"
          fontWeight="700"
          letterSpacing="0.14em"
          fontFamily="Helvetica Neue, Helvetica, Arial, sans-serif"
        >
          INSERT CARD
        </text>
      </g>

      {/* Contactless mark, top-right of the fascia. */}
      <g transform="translate(452, 96)" opacity="0.85">
        {[0, 1, 2].map((i) => (
          <path
            key={i}
            d={`M ${-6 + i * 7} ${-9 - i * 3} a ${11 + i * 7} ${11 + i * 7} 0 0 1 0 ${18 + i * 6}`}
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeOpacity={0.9 - i * 0.18}
          />
        ))}
      </g>
    </svg>
  );
}

/* ---------------------------------------------------------------- keypad -- */

/** The physical keys. Layout follows what agents already have muscle memory for. */
function Keypad({ id }: { id: string }) {
  const X0 = 80;
  const Y0 = 496;
  const KW = 90;
  const KH = 62;
  const GX = 16;
  const GY = 12;

  const at = (c: number, r: number) => ({ x: X0 + c * (KW + GX), y: Y0 + r * (KH + GY) });

  const soft = [
    { label: "F1", c: 0 },
    { label: "F2", c: 1 },
    { label: "MENU", c: 2 },
  ];

  const digits: { label: string; sub?: string; c: number; r: number }[] = [
    { label: "1", sub: "QZ", c: 0, r: 1 },
    { label: "2", sub: "ABC", c: 1, r: 1 },
    { label: "3", sub: "DEF", c: 2, r: 1 },
    { label: "4", sub: "GHI", c: 0, r: 2 },
    { label: "5", sub: "JKL", c: 1, r: 2 },
    { label: "6", sub: "MNO", c: 2, r: 2 },
    { label: "7", sub: "PRS", c: 0, r: 3 },
    { label: "8", sub: "TUV", c: 1, r: 3 },
    { label: "9", sub: "WXY", c: 2, r: 3 },
    { label: "*", c: 0, r: 4 },
    { label: "0", c: 1, r: 4 },
    { label: "#", c: 2, r: 4 },
  ];

  return (
    <g>
      {/* Soft keys and power. */}
      {soft.map((k) => {
        const p = at(k.c, 0);
        return <Key key={k.label} id={id} {...p} w={KW} h={KH} label={k.label} size={15} />;
      })}
      <Key id={id} {...at(3, 0)} w={KW} h={KH} label="⏻" size={20} fill="#3a3f47" />

      {/* Digits. */}
      {digits.map((d) => {
        const p = at(d.c, d.r);
        return <Key key={d.label} id={id} {...p} w={KW} h={KH} label={d.label} sub={d.sub} />;
      })}

      {/* The three action keys every operator in the market already knows:
          red cancels, yellow corrects, green confirms. Changing these colours
          would retrain thousands of agents for no gain. */}
      <Key id={id} {...at(3, 1)} w={KW} h={KH} label="✕" size={22} fill="#d02020" text="#ffffff" />
      <Key id={id} {...at(3, 2)} w={KW} h={KH} label="←" size={22} fill="#f0a500" text="#1f1f1f" />
      <Key id={id} {...at(3, 3)} w={KW} h={KH} label="○" size={22} fill="#1e7a4d" text="#ffffff" />
      <Key id={id} {...at(3, 4)} w={KW} h={KH} label="▲▼" size={14} fill="#3a3f47" />
    </g>
  );
}

function Key({
  id,
  x,
  y,
  w,
  h,
  label,
  sub,
  size = 22,
  fill,
  text = "#ffffff",
}: {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  sub?: string;
  size?: number;
  fill?: string;
  text?: string;
}) {
  return (
    <g>
      {/* A hair of dark under each key so it reads as sitting in a recess. */}
      <rect x={x} y={y + 3} width={w} height={h} rx="12" fill="#000000" fillOpacity="0.35" />
      <rect x={x} y={y} width={w} height={h} rx="12" fill={fill ?? `url(#pt-key-${id})`} />
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx="12"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.12"
      />
      <text
        x={x + w / 2}
        y={y + h / 2 + (sub ? -1 : size / 3)}
        textAnchor="middle"
        fill={text}
        fontSize={size}
        fontWeight="700"
        fontFamily="Helvetica Neue, Helvetica, Arial, sans-serif"
      >
        {label}
      </text>
      {sub && (
        <text
          x={x + w / 2}
          y={y + h / 2 + 18}
          textAnchor="middle"
          fill={text}
          fillOpacity="0.5"
          fontSize="11"
          fontWeight="700"
          letterSpacing="0.06em"
          fontFamily="Helvetica Neue, Helvetica, Arial, sans-serif"
        >
          {sub}
        </text>
      )}
    </g>
  );
}

/* ------------------------------------------------------- screen, in situ -- */

/** The menu as it appears on the device itself — small, so only the shape reads. */
function ScreenContent({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const pad = 14;
  const innerW = w - pad * 2;
  const tileW = (innerW - 12) / 2;
  const tileH = 62;

  return (
    <g fontFamily="Helvetica Neue, Helvetica, Arial, sans-serif">
      {/* Status strip: the two things an agent checks before every transaction —
          is there signal, and is there float. */}
      <text x={x + pad} y={y + 24} fill="#ffffff" fillOpacity="0.55" fontSize="12" fontWeight="700">
        AGENT · LUSAKA
      </text>
      <text
        x={x + w - pad}
        y={y + 24}
        textAnchor="end"
        fill="#4ade80"
        fontSize="12"
        fontWeight="700"
      >
        ▮▮▮ 4G
      </text>

      <text x={x + pad} y={y + 56} fill="#ffffff" fillOpacity="0.5" fontSize="11" fontWeight="700">
        FLOAT BALANCE
      </text>
      <text
        x={x + pad}
        y={y + 82}
        fill="#ffffff"
        fontSize="26"
        fontWeight="800"
        letterSpacing="-0.02em"
      >
        K —
      </text>

      {SCREEN_TILES.map((t, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const tx = x + pad + col * (tileW + 12);
        const ty = y + 100 + row * (tileH + 10);
        return (
          <g key={t}>
            <rect
              x={tx}
              y={ty}
              width={tileW}
              height={tileH}
              rx="10"
              fill="#ffffff"
              fillOpacity="0.09"
              stroke="#ffffff"
              strokeOpacity="0.14"
            />
            <text
              x={tx + tileW / 2}
              y={ty + tileH / 2 + 5}
              textAnchor="middle"
              fill="#ffffff"
              fillOpacity="0.92"
              fontSize="14"
              fontWeight="700"
            >
              {t}
            </text>
          </g>
        );
      })}
    </g>
  );
}

const SCREEN_TILES = ["Cash out", "Cash in", "Airtime", "Electricity", "Pay a bill", "Send money"];
