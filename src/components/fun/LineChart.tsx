"use client";

import { useRef, useState } from "react";

type P = { date: string; value: number };
export type ChartSeries = { key: string; label: string; color: string; points: P[]; step?: boolean; dashed?: boolean };
export type ChartBand = { from: string; to: string; color: string };
/** Shade the space between two series (by key), labelled where it is widest. */
export type ChartBetween = { a: string; b: string; color: string; label?: string };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmtDate = (t: number) => {
  const d = new Date(t);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

/** Value of a series at time t: the last point at or before t. */
function valueAt(points: P[], t: number): number | undefined {
  let v: number | undefined;
  for (const p of points) {
    if (Date.parse(p.date) <= t) v = p.value;
    else break;
  }
  return v;
}

/**
 * Line chart with a crosshair: hover, touch or arrow keys move a hairline
 * that reads every series at that date. Shaded bands mark periods behind the
 * lines. Text uses text colours; colour only marks the series.
 */
export function LineChart({
  series,
  bands = [],
  height = 300,
  label,
  digits = 2,
  between,
  unit = "%",
}: {
  /** Suffix for values and the scale ("%" by default; "" for an index). */
  unit?: string;
  between?: ChartBetween;
  series: ChartSeries[];
  bands?: ChartBand[];
  height?: number;
  label: string;
  digits?: number;
}) {
  const plot = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const all = series.flatMap((s) => s.points);
  const vals = all.map((p) => p.value);
  const ts = all.map((p) => Date.parse(p.date));
  const t0 = Math.min(...ts);
  const t1 = Math.max(...ts);
  // Pad the range a little: 0.25 for percentages, less for small-range series like exchange rates.
  const pad = Math.min(0.25, (Math.max(...vals) - Math.min(...vals)) * 0.12 || 0.25);
  const rawLo = Math.min(...vals) - pad;
  const rawHi = Math.max(...vals) + pad;
  const tick = [0.01, 0.02, 0.025, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100].find((t) => (rawHi - rawLo) / t <= 6) ?? 100;
  const lo = Math.min(...vals) < 0 ? Math.floor(rawLo / tick) * tick : Math.max(0, Math.floor(rawLo / tick) * tick);
  const hi = Math.ceil(rawHi / tick) * tick;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + 1e-9; v += tick) ticks.push(Number(v.toFixed(3)));
  const xp = (t: number) => ((t - t0) / (t1 - t0 || 1)) * 100;
  const yp = (v: number) => (1 - (v - lo) / (hi - lo || 1)) * 100;
  const H = height;
  const d = (s: ChartSeries) =>
    s.points
      .map((p, i) => {
        const x = (xp(Date.parse(p.date)) * 10).toFixed(1);
        const y = ((yp(p.value) / 100) * H).toFixed(1);
        return i === 0 ? `M${x},${y}` : s.step ? `H${x} V${y}` : `L${x},${y}`;
      })
      .join(" ");
  const y0 = new Date(t0).getUTCFullYear();
  const y1 = new Date(t1).getUTCFullYear();
  const every = Math.max(1, Math.ceil((y1 - y0) / 6));
  const years: number[] = [];
  for (let y = y0 + 1; y <= y1; y++) if (y % every === 0 && xp(Date.UTC(y, 0, 1)) < 90) years.push(y);
  const fmt = (v: number) => `${v.toFixed(digits)}${unit}`;

  // Area between two series, sampled on the second series' dates.
  const fill = (() => {
    const A = series.find((x) => x.key === between?.a);
    const B = series.find((x) => x.key === between?.b);
    if (!between || !A || !B) return null;
    const pts = B.points
      .map((p) => ({ t: Date.parse(p.date), top: p.value, bot: valueAt(A.points, Date.parse(p.date)) }))
      .filter((p): p is { t: number; top: number; bot: number } => p.bot !== undefined);
    if (pts.length < 2) return null;
    const X = (t: number) => (xp(t) * 10).toFixed(1);
    const Y = (v: number) => ((yp(v) / 100) * H).toFixed(1);
    const path = `M${pts.map((p) => `${X(p.t)},${Y(p.top)}`).join(" L")} L${[...pts].reverse().map((p) => `${X(p.t)},${Y(p.bot)}`).join(" L")} Z`;
    const wide = pts.reduce((m, p) => (p.top - p.bot > m.top - m.bot ? p : m));
    return { path, wide };
  })();

  const step = 30 * 86_400_000; // keyboard moves a month at a time
  const at = hover ?? null;
  const readout = at !== null ? series.map((s) => ({ s, v: valueAt(s.points, at) })) : [];
  const move = (clientX: number) => {
    const r = plot.current?.getBoundingClientRect();
    if (!r) return;
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    setHover(t0 + f * (t1 - t0));
  };

  return (
    <figure aria-label={label}>
      <div className="flex gap-3">
        <div className="relative w-10 shrink-0" style={{ height: H }} aria-hidden="true">
          {ticks.map((v) => (
            <span key={v} className="absolute right-0 -translate-y-1/2 text-[12px] text-[#9294ae] tabular-nums" style={{ top: `${yp(v)}%` }}>
              {v % 1 ? v.toFixed(tick < 0.1 ? 2 : 1) : v}{unit}
            </span>
          ))}
        </div>
        <div
          ref={plot}
          role="application"
          tabIndex={0}
          aria-label={`${label}. Use the left and right arrow keys to read values by date.`}
          className="relative flex-1 cursor-crosshair touch-none rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[#1ea7fd]"
          style={{ height: H }}
          onPointerMove={(e) => move(e.clientX)}
          onPointerDown={(e) => move(e.clientX)}
          onPointerLeave={() => setHover(null)}
          onBlur={() => setHover(null)}
          onKeyDown={(e) => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            e.preventDefault();
            const cur = hover ?? t1;
            setHover(Math.min(t1, Math.max(t0, cur + (e.key === "ArrowRight" ? step : -step))));
          }}
        >
          {/* periods behind the lines */}
          {bands.map((b) => (
            <span
              key={b.from}
              className="absolute inset-y-0"
              style={{ left: `${xp(Date.parse(b.from))}%`, width: `${Math.max(0.3, xp(Date.parse(b.to)) - xp(Date.parse(b.from)))}%`, background: b.color }}
              aria-hidden="true"
            />
          ))}
          {ticks.map((v) => (
            <span key={v} className={`absolute inset-x-0 border-t ${v === 0 && lo < 0 ? "border-white/40" : "border-white/[0.07]"}`} style={{ top: `${yp(v)}%` }} aria-hidden="true" />
          ))}
          <svg viewBox={`0 0 1000 ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
            {fill && <path d={fill.path} fill={between!.color} />}
            {series.map((s) => (
              <path
                key={s.key}
                d={d(s)}
                fill="none"
                stroke={s.color}
                strokeWidth="2"
                strokeDasharray={s.dashed ? "6 5" : undefined}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                className="fun-draw"
              />
            ))}
          </svg>
          {fill && between?.label && (
            <span
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#14151d]/90 px-2.5 py-1 text-[12px] font-medium whitespace-nowrap text-[#f4f5fa] ring-1 ring-white/10"
              style={{ left: `${Math.min(85, Math.max(15, xp(fill.wide.t)))}%`, top: `${yp((fill.wide.top + fill.wide.bot) / 2)}%` }}
              aria-hidden="true"
            >
              {between.label}
            </span>
          )}
          {/* latest values: dot in the series colour, number in text colour */}
          {series.map((s) => {
            const p = s.points.at(-1);
            return p ? (
              <span key={s.key} className="absolute right-0 size-3 translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[#262735]" style={{ top: `${yp(p.value)}%`, background: s.color }} aria-hidden="true" />
            ) : null;
          })}
          {/* crosshair + readout */}
          {at !== null && (
            <>
              <span className="pointer-events-none absolute inset-y-0 w-px bg-[#f4f5fa]/60" style={{ left: `${xp(at)}%` }} aria-hidden="true" />
              {readout.map(({ s, v }) =>
                v === undefined ? null : (
                  <span key={s.key} className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[#262735]" style={{ left: `${xp(at)}%`, top: `${yp(v)}%`, background: s.color }} aria-hidden="true" />
                ),
              )}
              <div
                className={`pointer-events-none absolute top-2 z-10 min-w-[170px] rounded-xl bg-[#14151d]/95 px-3 py-2.5 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.7)] ring-1 ring-white/10 ${xp(at) > 60 ? "-translate-x-[calc(100%+12px)]" : "translate-x-3"}`}
                style={{ left: `${xp(at)}%` }}
                role="status"
                aria-live="polite"
              >
                <p className="text-[12px] text-[#a3a5bb]">{fmtDate(at)}</p>
                {readout.map(({ s, v }) =>
                  v === undefined ? null : (
                    <p key={s.key} className="mt-1 flex items-center gap-2 text-[13px]">
                      <span className="h-[3px] w-3.5 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden="true" />
                      <span className="font-semibold text-[#f4f5fa] tabular-nums">{fmt(v)}</span>
                      <span className="text-[#a3a5bb]">{s.label}</span>
                    </p>
                  ),
                )}
              </div>
            </>
          )}
        </div>
      </div>
      <div className="relative mt-2.5 ml-[52px] h-4 text-[12px] text-[#9294ae]" aria-hidden="true">
        <span className="absolute left-0">{y0}</span>
        {years.filter((y) => xp(Date.UTC(y, 0, 1)) > 8 && xp(Date.UTC(y, 0, 1)) < 84).map((y, i) => (
          <span key={y} className={`absolute -translate-x-1/2 ${i % 2 || xp(Date.UTC(y, 0, 1)) < 18 || xp(Date.UTC(y, 0, 1)) > 72 ? "max-sm:hidden" : ""}`} style={{ left: `${xp(Date.UTC(y, 0, 1))}%` }}>
            {y}
          </span>
        ))}
        <span className="absolute right-0">{MONTHS[new Date(t1).getUTCMonth()]} {y1}</span>
      </div>
    </figure>
  );
}
