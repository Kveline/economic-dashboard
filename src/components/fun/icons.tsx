import type { IndicatorKey } from "@/lib/data/indicators";

/**
 * Solid duotone indicator icons: the main shape in full colour, the second
 * tone at 40% of the same colour. Colour comes from `currentColor`.
 */
const GLYPHS: Record<IndicatorKey, { back: string; front: string }> = {
  // bank: columns behind, roof and base in front
  "cash-rate": {
    back: "M6 10h2.5v7H6zM10.75 10h2.5v7h-2.5zM15.5 10H18v7h-2.5z",
    front: "M12 3l9 5v1.5H3V8zM3 18h18v3H3z",
  },
  // price tag: tag body behind, ring in front
  cpi: {
    back: "M3 4.5A1.5 1.5 0 014.5 3h7.4a1.5 1.5 0 011.06.44l7.6 7.6a1.5 1.5 0 010 2.12l-7.4 7.4a1.5 1.5 0 01-2.12 0l-7.6-7.6A1.5 1.5 0 013 11.9z",
    front: "M8 6.25a1.75 1.75 0 110 3.5 1.75 1.75 0 010-3.5z",
  },
  // briefcase: case behind, handle and clasp in front
  unemployment: {
    back: "M3 9a2 2 0 012-2h14a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z",
    front: "M9 4.5A1.5 1.5 0 0110.5 3h3A1.5 1.5 0 0115 4.5V7h-1.75V4.75h-2.5V7H9zM3 12h18v1.5H3zM10.5 11h3v4h-3z",
  },
  // rising bars: shorter bars behind, tallest bar in front
  gdp: {
    back: "M3 14h4v7H3zM10 10h4v11h-4z",
    front: "M17 4h4v17h-4z",
  },
  // coins: back coin behind, front coin in front
  audusd: {
    back: "M14.5 3a6.5 6.5 0 110 13 6.5 6.5 0 010-13z",
    front: "M9.5 8a6.5 6.5 0 110 13 6.5 6.5 0 010-13zm-.75 2.75v1.1a2 2 0 00.25 3.9h1a.6.6 0 010 1.2H8v1.5h.75v1h1.5v-1.05a2.1 2.1 0 00-.25-4.15h-1a.6.6 0 010-1.2H11v-1.5h-.75v-.8z",
  },
  // gold bars: two bars behind, one on top in front
  gold: {
    back: "M2 21l2.2-6h6.6l2.2 6zM11 21l2.2-6h6.6l2.2 6z",
    front: "M6.5 13l2.2-6h6.6l2.2 6z",
  },
};

/** An indicator's duotone icon on a soft tile of its colour. */
export function IndicatorIcon({ k, color, size = 28, tile = true }: { k: IndicatorKey; color: string; size?: number; tile?: boolean }) {
  const g = GLYPHS[k];
  const svg = (
    <svg viewBox="0 0 24 24" className="block" style={{ width: tile ? size * 0.6 : size, height: tile ? size * 0.6 : size, color }} aria-hidden="true">
      <path d={g.back} fill="currentColor" opacity={0.4} fillRule="evenodd" />
      <path d={g.front} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
  if (!tile) return svg;
  return (
    <span
      className="grid shrink-0 place-items-center rounded-[30%]"
      style={{ width: size, height: size, background: `color-mix(in srgb, ${color} 18%, transparent)` }}
      aria-hidden="true"
    >
      {svg}
    </span>
  );
}
