import type { Layer, LayerState } from "@/lib/machine";

/**
 * The machine, drawn as a cross-section.
 *
 * The point of this diagram is one thing that a list of six bullet points
 * cannot do: show *where the money stops*. Value enters at the bottom, climbs
 * the conduit through every layer that actually works, and hits a hard stop at
 * the first layer E-MARK is not licensed to operate. Everything above that stop
 * is drawn as an outline, because that is what it is — a shape we have agreed
 * on and not built.
 *
 * Read bottom-up, so the stack is rendered in reverse: distribution is the
 * floor, credit is the roof.
 *
 * Nothing here is decorative. Every fill, break and figure is driven by the
 * layer states in src/lib/machine.ts, which are themselves read from the live
 * database — so if a layer ships, the wall moves up on its own.
 */

const SLAB_X = 132;
const SLAB_W = 856;
const SLAB_H = 92;
const GAP = 14;
const TOP = 44;
const CONDUIT_X = 66;
const CONDUIT_W = 26;

const PITCH = SLAB_H + GAP;

interface Props {
  layers: Layer[];
  /** Value recorded through the machine, formatted. */
  recorded: string;
  /** Value that actually settled, formatted. */
  settled: string;
}

export default function MachineDiagram({ layers, recorded, settled }: Props) {
  // Bottom-up: the floor of the business first.
  const stack = [...layers].reverse();
  const n = stack.length;
  const height = TOP + n * SLAB_H + (n - 1) * GAP + 96;
  const floorY = TOP + n * SLAB_H + (n - 1) * GAP;

  const yOf = (i: number) => TOP + i * PITCH;

  // How far the money gets: up from the floor through every consecutive layer
  // that is not blocked. The first blocked layer is the wall.
  const fromBottom = [...stack].reverse(); // index 0 = bottom layer
  let reached = 0;
  for (const layer of fromBottom) {
    if (layer.state === "gated" || layer.state === "designed") break;
    reached += 1;
  }
  const wallY = floorY - reached * PITCH + (reached > 0 ? GAP : 0);
  const flowTop = Math.max(TOP, wallY);
  const blocked = reached < n;

  return (
    <figure className="not-prose">
      <svg
        viewBox={`0 0 1040 ${height}`}
        className="w-full"
        role="img"
        aria-label={`The machine: ${n} layers. Value climbs ${reached} of them before stopping at ${
          blocked ? fromBottom[reached]?.name : "the top"
        }.`}
      >
        <defs>
          <linearGradient id="m-live" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#0032be" />
            <stop offset="100%" stopColor="#3d6ee0" />
          </linearGradient>
          <linearGradient id="m-flow" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#0032be" />
            <stop offset="100%" stopColor="#06b6d4" />
          </linearGradient>
          <pattern id="m-hatch" width="7" height="7" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
            <rect width="7" height="7" fill="#ffffff" />
            <line x1="0" y1="0" x2="0" y2="7" stroke="#0032be" strokeWidth="2.5" opacity="0.28" />
          </pattern>
        </defs>

        <style>{`
          .m-rise { animation: m-rise 2.6s linear infinite; }
          @keyframes m-rise { to { stroke-dashoffset: -44; } }
          @media (prefers-reduced-motion: reduce) { .m-rise { animation: none; } }
        `}</style>

        {/* ------------------------------------------------------- conduit -- */}
        {/* The empty pipe, running the full height of the machine. */}
        <rect
          x={CONDUIT_X}
          y={TOP}
          width={CONDUIT_W}
          height={floorY - TOP}
          rx={CONDUIT_W / 2}
          fill="#efefef"
        />

        {/* What has actually climbed it. */}
        <rect
          x={CONDUIT_X}
          y={flowTop}
          width={CONDUIT_W}
          height={floorY - flowTop}
          rx={CONDUIT_W / 2}
          fill="url(#m-flow)"
        />
        <line
          className="m-rise"
          x1={CONDUIT_X + CONDUIT_W / 2}
          y1={floorY - 8}
          x2={CONDUIT_X + CONDUIT_W / 2}
          y2={flowTop + 8}
          stroke="#ffffff"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="6 16"
          opacity="0.85"
        />

        {/* The wall: where value stops because of a licence, not a bug. */}
        {blocked && (
          <g>
            <line
              x1={CONDUIT_X - 14}
              y1={flowTop - 3}
              x2={CONDUIT_X + CONDUIT_W + 14}
              y2={flowTop - 3}
              stroke="#d02020"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <text
              x={CONDUIT_X + CONDUIT_W / 2}
              y={flowTop - 18}
              textAnchor="middle"
              fill="#d02020"
              fontSize="12"
              fontWeight="700"
              letterSpacing="0.06em"
            >
              STOPS HERE
            </text>
          </g>
        )}

        {/* Money in, at the floor. */}
        <text
          x={CONDUIT_X + CONDUIT_W / 2}
          y={floorY + 26}
          textAnchor="middle"
          fill="#696c70"
          fontSize="12"
          fontWeight="700"
          letterSpacing="0.06em"
        >
          MONEY IN
        </text>
        <text
          x={CONDUIT_X + CONDUIT_W / 2}
          y={floorY + 46}
          textAnchor="middle"
          fill="#1f1f1f"
          fontSize="15"
          fontWeight="800"
        >
          {recorded}
        </text>
        <text
          x={CONDUIT_X + CONDUIT_W / 2}
          y={floorY + 64}
          textAnchor="middle"
          fill="#a0a0a0"
          fontSize="12"
        >
          {settled} settled
        </text>

        {/* --------------------------------------------------------- slabs -- */}
        {stack.map((layer, i) => (
          <Slab key={layer.id} layer={layer} y={yOf(i)} rank={n - i} />
        ))}
      </svg>
    </figure>
  );
}

/* ------------------------------------------------------------- the gap -- */

/**
 * Recorded against settled, drawn as one pipe with a break in it.
 *
 * The whole business case is the distance between these two numbers, and a pair
 * of figures in a table does not make anyone feel it. When nothing has settled
 * the filled segment is genuinely zero width — the picture is supposed to be
 * uncomfortable, because the situation is.
 */
export function FlowGap({
  recorded,
  settled,
  recordedLabel,
  settledLabel,
}: {
  recorded: number;
  settled: number;
  recordedLabel: string;
  settledLabel: string;
}) {
  const W = 1000;
  const H = 150;
  const TRACK_Y = 62;
  const TRACK_H = 40;
  const ratio = recorded > 0 ? Math.min(1, settled / recorded) : 0;
  // Inset by the stroke width so a break at zero is still fully drawn rather
  // than half-clipped off the left edge — which is the common case today.
  const X0 = 3;
  const TRACK_W = W - X0 * 2;
  const settledW = Math.round(TRACK_W * ratio);
  const breakX = X0 + settledW;
  // The label belongs over the empty span it is naming, not jammed against the
  // settled figure. At zero settled those two collided.
  const gapLabelX = (breakX + X0 + TRACK_W) / 2;

  return (
    <figure className="not-prose">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img"
        aria-label={`${settledLabel} settled of ${recordedLabel} recorded.`}>
        <defs>
          <pattern id="g-hatch" width="8" height="8" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
            <rect width="8" height="8" fill="#f7f7f7" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="#a0a0a0" strokeWidth="2" opacity="0.5" />
          </pattern>
        </defs>

        {/* Everything recorded. */}
        <rect x={X0} y={TRACK_Y} width={TRACK_W} height={TRACK_H} rx="8" fill="url(#g-hatch)" stroke="#e5e5e5" />

        {/* The part that actually moved. */}
        {settledW > 0 && (
          <rect x={X0} y={TRACK_Y} width={settledW} height={TRACK_H} rx="8" fill="#0032be" />
        )}

        {/* The break, at the boundary between the two. */}
        <line
          x1={breakX}
          y1={TRACK_Y - 12}
          x2={breakX}
          y2={TRACK_Y + TRACK_H + 12}
          stroke="#d02020"
          strokeWidth="4"
          strokeLinecap="round"
        />

        <text
          x={gapLabelX}
          y={TRACK_Y + TRACK_H / 2 + 5}
          textAnchor="middle"
          fill="#d02020"
          fontSize="14"
          fontWeight="800"
          letterSpacing="0.06em"
        >
          THE GAP
        </text>

        <text x={X0} y={TRACK_Y - 20} fill="#1f1f1f" fontSize="15" fontWeight="800">
          {settledLabel}
        </text>
        <text x={X0} y={TRACK_Y + TRACK_H + 30} fill="#696c70" fontSize="13">
          settled through a rail we operate
        </text>

        <text x={W - X0} y={TRACK_Y - 20} textAnchor="end" fill="#1f1f1f" fontSize="15" fontWeight="800">
          {recordedLabel}
        </text>
        <text x={W - X0} y={TRACK_Y + TRACK_H + 30} textAnchor="end" fill="#696c70" fontSize="13">
          recorded by the software
        </text>
      </svg>
    </figure>
  );
}

/* ------------------------------------------------------------------ slab -- */

const FILL: Record<LayerState, string> = {
  live: "url(#m-live)",
  partial: "url(#m-hatch)",
  designed: "#ffffff",
  gated: "#ffffff",
};

const STROKE: Record<LayerState, string> = {
  live: "none",
  partial: "#0032be",
  designed: "#e5e5e5",
  gated: "#e5e5e5",
};

const TITLE: Record<LayerState, string> = {
  live: "#ffffff",
  partial: "#1f1f1f",
  designed: "#a0a0a0",
  gated: "#a0a0a0",
};

const BODY: Record<LayerState, string> = {
  live: "rgba(255,255,255,0.72)",
  partial: "#3d3d3d",
  designed: "#a0a0a0",
  gated: "#a0a0a0",
};

function Slab({ layer, y, rank }: { layer: Layer; y: number; rank: number }) {
  const solid = layer.state === "live";
  const ghost = layer.state === "gated" || layer.state === "designed";

  return (
    <g>
      <rect
        x={SLAB_X}
        y={y}
        width={SLAB_W}
        height={SLAB_H}
        rx="10"
        fill={FILL[layer.state]}
        stroke={STROKE[layer.state]}
        strokeWidth={layer.state === "partial" ? 2 : 1.5}
        strokeDasharray={ghost ? "7 6" : undefined}
      />

      {/* The rank number, so the reading order is unambiguous. Kept legible on
          the hatched fill, where a near-white grey disappears entirely. */}
      <text
        x={SLAB_X + 26}
        y={y + SLAB_H / 2 + 6}
        fill={solid ? "rgba(255,255,255,0.55)" : ghost ? "#cbcbcb" : "#9aa0a6"}
        fontSize="19"
        fontWeight="800"
      >
        {String(rank).padStart(2, "0")}
      </text>

      <text
        x={SLAB_X + 74}
        y={y + 38}
        fill={TITLE[layer.state]}
        fontSize="21"
        fontWeight="800"
        letterSpacing="-0.02em"
      >
        {layer.name}
      </text>
      <text x={SLAB_X + 74} y={y + 62} fill={BODY[layer.state]} fontSize="13.5">
        {layer.role}
      </text>

      {/* Right edge: the live figure, or the reason there isn't one. */}
      {layer.figure ? (
        <>
          <text
            x={SLAB_X + SLAB_W - 24}
            y={y + 40}
            textAnchor="end"
            fill={TITLE[layer.state]}
            fontSize="20"
            fontWeight="800"
            letterSpacing="-0.02em"
          >
            {layer.figure.value}
          </text>
          <text
            x={SLAB_X + SLAB_W - 24}
            y={y + 60}
            textAnchor="end"
            fill={BODY[layer.state]}
            fontSize="12"
          >
            {layer.figure.caption}
          </text>
        </>
      ) : (
        <text
          x={SLAB_X + SLAB_W - 24}
          y={y + SLAB_H / 2 + 5}
          textAnchor="end"
          fill={ghost ? "#d02020" : BODY[layer.state]}
          fontSize="12"
          fontWeight="700"
          letterSpacing="0.06em"
        >
          {ghost ? "NEEDS A LICENCE" : ""}
        </text>
      )}
    </g>
  );
}
