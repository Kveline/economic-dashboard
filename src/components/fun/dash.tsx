import Link from "next/link";
import type { ReactNode } from "react";
import type { Point } from "@/lib/series";

/* Dark palette after the "Financial Dashboard" reference: one orange accent. */
export const D = {
  page: "#16171f",
  band: "#222330",
  canvas: "#1c1d27",
  card: "#262735",
  inner: "#2e2f3e",
  line: "#ffffff14",
  text: "#f4f5fa",
  muted: "#a3a5bb",
  faint: "#9294ae",
  accent: "#1ea7fd",
  accent2: "#8a3a29",
  accent3: "#55271d",
  accent4: "#36190f",
};

/** Rounded dark card. */
export function Card({ className = "", children, delay = 0 }: { className?: string; children: ReactNode; delay?: number }) {
  return (
    <div className={`fun-rise relative min-w-0 overflow-hidden rounded-[28px] bg-[#262735] ${className}`} style={{ animationDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

/** Outlined pill label, e.g. "Daily". */
export function Pill({ children, dot }: { children: ReactNode; dot?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[12px] font-medium text-[#d3d5e3] ring-1 ring-white/10">
      {children}
      {dot && <span className="size-1.5 rounded-full bg-[#1ea7fd]" aria-hidden="true" />}
    </span>
  );
}

/** Round icon disc. */
export function IconDisc({ children, size = 40, solid = false }: { children: ReactNode; size?: number; solid?: boolean }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full ${solid ? "bg-[#1ea7fd] text-white" : "bg-[#2e2f3e] text-[#d3d5e3] ring-1 ring-white/5"}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="size-[45%]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </span>
  );
}

/** "↗ View on chart mode" orange two-line link. */
export function AccentLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2.5 text-[13px] leading-tight font-medium text-[#1ea7fd]">
      <span className="grid size-6 place-items-center rounded-full bg-[#1ea7fd] text-[#08213a] transition group-hover:scale-110" aria-hidden="true">
        <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M5 11l6-6M6 5h5v5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="max-w-[12ch]">{children}</span>
    </Link>
  );
}

/** Big value with a smaller orange currency/unit, e.g. "$ 23,194.80". */
export function Money({ value, prefix, suffix, size = 26 }: { value: string; prefix?: string; suffix?: string; size?: number }) {
  return (
    <span className="font-medium tracking-[-0.02em] tabular-nums" style={{ fontSize: size, lineHeight: 1 }}>
      {prefix && <span className="mr-1 text-[#1ea7fd]">{prefix}</span>}
      {value}
      {suffix && <span className="ml-0.5 text-[0.6em] text-[#a3a5bb]">{suffix}</span>}
    </span>
  );
}

function smooth(xy: [number, number][]): string {
  if (xy.length < 2) return "";
  let d = `M${xy[0][0].toFixed(1)},${xy[0][1].toFixed(1)}`;
  for (let i = 0; i < xy.length - 1; i++) {
    const p0 = xy[i - 1] ?? xy[i];
    const p1 = xy[i];
    const p2 = xy[i + 1];
    const p3 = xy[i + 2] ?? p2;
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

function thin(points: Point[], n: number): Point[] {
  if (points.length <= n) return points;
  const step = (points.length - 1) / (n - 1);
  return Array.from({ length: n }, (_, i) => points[Math.round(i * step)]);
}

/** Thin orange wave, edge to edge. */
export function Wave({ points, height = 90, label, step = false }: { points: Point[]; height?: number; label?: string; step?: boolean }) {
  if (step && points.length > 1) {
    // Rates move in steps: draw flat runs joined by vertical jumps, spaced by date.
    const t0 = Date.parse(points[0].date);
    const t1 = Date.parse(points[points.length - 1].date) || t0 + 1;
    const vals = points.map((p) => p.value);
    const min = Math.min(...vals);
    const span = Math.max(...vals) - min || 1;
    const x = (p: Point) => ((Date.parse(p.date) - t0) / (t1 - t0 || 1)) * 1000;
    const y = (v: number) => 8 + (1 - (v - min) / span) * (height - 16);
    let d = `M0,${y(points[0].value).toFixed(1)}`;
    for (let i = 1; i < points.length; i++) d += ` H${x(points[i]).toFixed(1)} V${y(points[i].value).toFixed(1)}`;
    return (
      <svg viewBox={`0 0 1000 ${height}`} preserveAspectRatio="none" className="block w-full" style={{ height }} role="img" aria-label={label}>
        <path d={d} fill="none" style={{ stroke: "var(--c, #1ea7fd)" }} strokeWidth="3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="fun-draw" pathLength={1} />
      </svg>
    );
  }
  const pts = thin(points, 56);
  if (pts.length < 2) return null;
  const vals = pts.map((p) => p.value);
  const min = Math.min(...vals);
  const span = Math.max(...vals) - min || 1;
  const xy = pts.map((p, i) => [(i / (pts.length - 1)) * 1000, 8 + (1 - (p.value - min) / span) * (height - 16)] as [number, number]);
  return (
    <svg viewBox={`0 0 1000 ${height}`} preserveAspectRatio="none" className="block w-full" style={{ height }} role="img" aria-label={label} aria-hidden={label ? undefined : true}>
      <path d={smooth(xy)} fill="none" style={{ stroke: "var(--c, #1ea7fd)" }} strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="fun-draw" pathLength={1} />
    </svg>
  );
}

/** Ring gauge on a black disc: orange arc + a short white tail. */
export function Ring({ progress, size = 150, children }: { progress: number; size?: number; children: ReactNode }) {
  const r = 40;
  const c = 2 * Math.PI * r;
  const p = Math.max(0.02, Math.min(1, progress));
  return (
    <div className="relative grid place-items-center rounded-full bg-black" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" stroke="#303142" strokeWidth="5" />
        <circle cx="50" cy="50" r={r} fill="none" style={{ stroke: "var(--c, #1ea7fd)" }} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${p * c} ${c}`} />
        <circle cx="50" cy="50" r={r} fill="none" stroke="#f4f5fa" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${0.12 * c} ${c}`} strokeDashoffset={-(p + 0.05) * c} />
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  );
}

/** Plain bar chart from a zero baseline; the latest bar is orange. */
export function Bars({ values, height = 80, label }: { values: number[]; height?: number; label: string }) {
  if (!values.length) return null;
  const max = Math.max(...values, 0.1);
  return (
    <div role="img" aria-label={label} className="flex items-end gap-[3px]" style={{ height }}>
      {values.map((v, i) => (
        <span
          key={i}
          className="fun-grow flex-1 rounded-t-[3px]"
          style={{
            transitionDelay: `${300 + i * 45}ms`, height: `${Math.max(4, (Math.max(0, v) / max) * 100)}%`, background: i === values.length - 1 ? "var(--c, #1ea7fd)" : "color-mix(in srgb, var(--c, #1ea7fd) 38%, #2e2f3e)" }}
        />
      ))}
    </div>
  );
}

/** Five arcs from frown to smile, one highlighted. */
export function MoodArcs({ selected, labels }: { selected: number; labels: string[] }) {
  const paths = ["M7 15 Q12 7 17 15", "M7 14 Q12 10 17 14", "M7 12 L17 12", "M7 10 Q12 14 17 10", "M7 9 Q12 17 17 9"];
  return (
    <div role="img" aria-label={`${labels[selected]}, on a five-step scale from ${labels[0]} to ${labels[4]}`}>
    <div className="flex justify-between gap-2">
      {paths.map((d, i) => (
        <span
          key={i}
          className={`grid size-12 place-items-center rounded-full ${i === selected ? "bg-[#1ea7fd] text-[#08213a]" : "text-[#d3d5e3] ring-1 ring-white/10"}`}
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d={d} />
          </svg>
        </span>
      ))}
    </div>
    <div className="mt-2 flex justify-between text-[12px] text-[#a3a5bb]" aria-hidden="true">
      <span>{labels[0]}</span>
      <span>{labels[4]}</span>
    </div>
    </div>
  );
}
