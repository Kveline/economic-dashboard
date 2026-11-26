import Link from "next/link";
import type { ReactNode } from "react";
import type { Point } from "@/lib/series";

/* Fun palette: solid colours only. */
export const C = {
  ink: "#0e1116",
  muted: "#667085",
  card: "#f4f5f7",
  sky: "#2563eb",
  butter: "#f5d76e",
  coral: "#e5484d",
  mint: "#16a34a",
  lilac: "#6e56cf",
  pink: "#d6409f",
};

/** Big rounded card with a centred sentence on top and a visual below (Offsuit style). */
export function FunCard({
  href,
  title,
  dark = false,
  delay = 0,
  className = "",
  children,
}: {
  href: string;
  title: ReactNode;
  dark?: boolean;
  delay?: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`fun-rise group relative flex min-w-0 flex-col overflow-hidden rounded-[28px] px-6 pt-9 pb-8 sm:px-9 sm:pt-10 ${
        dark ? "bg-[#0e1116] text-white" : "bg-[#f4f5f7] text-[#0e1116]"
      } ${className}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <h2 className="mx-auto max-w-[24ch] px-8 text-center text-[17px] leading-snug font-medium tracking-tight sm:text-[19px]">{title}</h2>
      {children}
      <span
        className={`absolute top-6 right-6 grid size-8 place-items-center rounded-full transition-colors ${
          dark ? "bg-white/10 text-white/60 group-hover:bg-white group-hover:text-[#0e1116]" : "bg-white text-[#667085] group-hover:bg-[#0e1116] group-hover:text-white"
        }`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M5 11l6-6M6 5h5v5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </Link>
  );
}

/** Small round chip with a white glyph, used inline in the hero headline. */
export function Chip({ color, children, tilt = 0 }: { color: string; children: ReactNode; tilt?: number }) {
  return (
    <span
      className="fun-chip inline-grid size-[0.78em] translate-y-[0.04em] place-items-center rounded-[0.22em] align-baseline text-white"
      style={{ background: color, rotate: tilt ? `${tilt}deg` : undefined }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="size-[0.5em]" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </span>
  );
}

/** Smooth (Catmull-Rom) path through points. */
function smooth(xy: [number, number][]): string {
  if (xy.length < 2) return "";
  let d = `M${xy[0][0].toFixed(1)},${xy[0][1].toFixed(1)}`;
  for (let i = 0; i < xy.length - 1; i++) {
    const p0 = xy[i - 1] ?? xy[i];
    const p1 = xy[i];
    const p2 = xy[i + 1];
    const p3 = xy[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

/** Thin out a long series to about `n` points so the curve stays soft. */
function thin(points: Point[], n: number): Point[] {
  if (points.length <= n) return points;
  const step = (points.length - 1) / (n - 1);
  return Array.from({ length: n }, (_, i) => points[Math.round(i * step)]);
}

/** Edge-to-edge wavy line, thick and solid, with a dot on the latest value. */
export function Wave({ points, color, height = 170, n = 48 }: { points: Point[]; color: string; height?: number; n?: number }) {
  const pts = thin(points, n);
  if (pts.length < 2) return null;
  const W = 1000;
  const pad = 18;
  const vals = pts.map((p) => p.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const xy = pts.map((p, i) => [(i / (pts.length - 1)) * W, pad + (1 - (p.value - min) / span) * (height - pad * 2)] as [number, number]);
  const last = xy[xy.length - 1];
  return (
    <div className="relative pr-[18px]">
      <svg viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" className="block w-full" style={{ height }} aria-hidden="true">
        <path d={smooth(xy)} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="fun-draw" pathLength={1} />
      </svg>
      <span
        className="fun-pop absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white"
        style={{ left: "calc(100% - 18px)", top: last[1], background: color }}
        aria-hidden="true"
      />
    </div>
  );
}

/** Tiny smooth sparkline for small spaces. */
export function Spark({ points, color, width = 120, height = 36 }: { points: Point[]; color: string; width?: number; height?: number }) {
  const pts = thin(points, 24);
  if (pts.length < 2) return null;
  const vals = pts.map((p) => p.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const xy = pts.map((p, i) => [3 + (i / (pts.length - 1)) * (width - 6), 4 + (1 - (p.value - min) / span) * (height - 8)] as [number, number]);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="block w-full" style={{ height }} aria-hidden="true">
      <path d={smooth(xy)} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export type Mood = "happy" | "meh" | "worried";

/** A round, flat mood face: the playful read of a verdict. */
export function Face({ mood, color, size = 96, delay = 0 }: { mood: Mood; color: string; size?: number; delay?: number }) {
  return (
    <svg viewBox="0 0 100 100" style={{ width: size, height: size, animationDelay: `${delay}ms` }} className="fun-bob block" aria-hidden="true">
      <circle cx="50" cy="50" r="46" fill={color} />
      {mood === "worried" && (
        <g stroke="#111114" strokeWidth="4.5" strokeLinecap="round">
          <path d="M27 31 L40 36" />
          <path d="M73 31 L60 36" />
        </g>
      )}
      <ellipse cx="37" cy="46" rx="5.5" ry={mood === "happy" ? 6.5 : 7} fill="#111114" />
      <ellipse cx="63" cy="46" rx="5.5" ry={mood === "happy" ? 6.5 : 7} fill="#111114" />
      <circle cx="39" cy="43.5" r="1.8" fill="#fff" />
      <circle cx="65" cy="43.5" r="1.8" fill="#fff" />
      {mood === "happy" && <path d="M33 62 Q50 78 67 62" fill="none" stroke="#111114" strokeWidth="5" strokeLinecap="round" />}
      {mood === "meh" && <path d="M37 67 L63 67" fill="none" stroke="#111114" strokeWidth="5" strokeLinecap="round" />}
      {mood === "worried" && <path d="M35 72 Q50 60 65 72" fill="none" stroke="#111114" strokeWidth="5" strokeLinecap="round" />}
      {mood === "happy" && (
        <>
          <circle cx="24" cy="60" r="6" fill="#fff" opacity="0.35" />
          <circle cx="76" cy="60" r="6" fill="#fff" opacity="0.35" />
        </>
      )}
    </svg>
  );
}

/** "▲ 0.42%" coloured pill. */
export function Delta({ value, unit, digits = 2, upColor, downColor, dark = false }: { value?: number; unit: string; digits?: number; upColor: string; downColor: string; dark?: boolean }) {
  if (value === undefined) return null;
  const flat = Number(value.toFixed(digits)) === 0;
  const color = flat ? (dark ? "#ffffff" : "#667085") : value > 0 ? upColor : downColor;
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[13px] font-semibold tabular-nums"
      style={{ background: color + "1a", color }}
    >
      {flat ? "–" : value > 0 ? "↑" : "↓"} {Math.abs(value).toFixed(digits)}
      {unit}
    </span>
  );
}
