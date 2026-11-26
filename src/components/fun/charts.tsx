import type React from "react";
import type { ReactNode } from "react";
import { fmtDayShort, fmtMonth, inDays } from "@/lib/format";
import { daysBetween, type Point } from "@/lib/series";

/* Chart pieces shared by the home page and the detail pages. */

/** The coloured "Now" pill placed by a chart's latest point. */
export function NowPill({ text, style }: { text: string; style: React.CSSProperties }) {
  return (
    <span className="fun-pop-in pointer-events-none absolute right-0 z-10 flex flex-col items-end" style={{ transitionDelay: "1200ms", ...style }} aria-hidden="true">
      <span className="rounded-full bg-[var(--c)] px-3 py-1 text-[13px] font-semibold whitespace-nowrap text-[#08213a] shadow-[0_0_0_4px_#262735]">{text}</span>
    </span>
  );
}

/**
 * A speech-bubble callout above a track: a pill with a small pointed tail
 * aimed at the exact position. The pill shifts in near the edges; the tail
 * always stays on the spot.
 */
export function Callout({ at, color, children }: { at: number; color: string; children: ReactNode }) {
  const anchor = at < 10 ? "left-0 -translate-x-3" : at > 90 ? "right-0 translate-x-3" : "-translate-x-1/2";
  return (
    <div className="fun-pop-in absolute bottom-full mb-1.5" style={{ left: `${at}%`, transitionDelay: "900ms" }} aria-hidden="true">
      <span
        className={`absolute bottom-[7px] rounded-full px-3 py-1 text-[13px] font-semibold whitespace-nowrap text-[#14151d] shadow-[0_6px_16px_-6px_rgba(0,0,0,0.6)] ${anchor}`}
        style={{ background: color }}
      >
        {children}
      </span>
      <span className="absolute bottom-0 h-0 w-0 -translate-x-1/2 border-x-[7px] border-t-[8px] border-x-transparent" style={{ borderTopColor: color }} />
    </div>
  );
}

/**
 * The cash rate as a step chart: gridlines with % labels, a soft solid fill,
 * a dot and +/− label at every change, year ticks, and a "Now" pill.
 */
export function RateStepChart({ points, now }: { points: Point[]; now: number }) {
  const H = 260;
  const vals = points.map((p) => p.value);
  // Gridline step chosen so the axis has at most six gaps.
  const rawLo = Math.min(...vals) - 0.25;
  const rawHi = Math.max(...vals) + 0.25;
  const stepTick = [0.5, 1, 2, 2.5, 5].find((t) => (rawHi - rawLo) / t <= 6) ?? 5;
  const lo = Math.max(0, Math.floor(rawLo / stepTick) * stepTick);
  const hi = Math.ceil(rawHi / stepTick) * stepTick;
  const ticks: number[] = [];
  for (let t = lo; t <= hi + 1e-9; t += stepTick) ticks.push(Number(t.toFixed(2)));
  const t0 = Date.parse(points[0].date);
  const t1 = Date.parse(points[points.length - 1].date);
  const xp = (iso: string) => ((Date.parse(iso) - t0) / (t1 - t0 || 1)) * 100; // %
  const yp = (v: number) => (1 - (v - lo) / (hi - lo || 1)) * 100; // %
  const X = (iso: string) => (xp(iso) * 10).toFixed(1);
  const Y = (v: number) => ((yp(v) / 100) * H).toFixed(1);

  let d = `M0,${Y(points[0].value)}`;
  const changes: { date: string; value: number; diff: number }[] = [];
  for (let k = 1; k < points.length; k++) {
    d += ` H${X(points[k].date)} V${Y(points[k].value)}`;
    const diff = points[k].value - points[k - 1].value;
    if (Math.abs(diff) > 1e-9) changes.push({ date: points[k].date, value: points[k].value, diff });
  }
  const area = `${d} V${H} H0 Z`;
  const allYears = Array.from(new Set(points.map((p) => p.date.slice(0, 4))));
  const every = Math.max(1, Math.ceil(allYears.length / 8)); // at most about eight year labels
  const years = allYears
    .filter((y) => Number(y) % every === 0)
    .map((y) => `${y}-01-01`)
    .filter((iso) => xp(iso) > 8 && xp(iso) < 92); // keep clear of the start and "Now" labels
  const nowY = yp(now);
  // On long ranges every move would crowd the chart: label moves only when there are few, mark them when not too many.
  const showLabels = changes.length <= 14;
  const showDots = changes.length <= 40;

  return (
    <figure role="img" aria-label={`Cash rate over the past 3 years: ${changes.length} changes, now ${now.toFixed(2)}%`}>
      <div className="flex gap-3">
        {/* y labels */}
        <div className="relative w-11 shrink-0" style={{ height: H }} aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2 text-[12px] text-[#9294ae] tabular-nums" style={{ top: `${yp(t)}%` }}>
              {t.toFixed(1)}%
            </span>
          ))}
        </div>

        <div className="relative flex-1" style={{ height: H }} aria-hidden="true">
          {/* gridlines */}
          {ticks.map((t) => (
            <span key={t} className="absolute inset-x-0 border-t border-dashed border-white/[0.07]" style={{ top: `${yp(t)}%` }} />
          ))}
          {/* year ticks */}
          {years.map((iso) => (
            <span key={iso} className="absolute inset-y-0 border-l border-white/[0.07]" style={{ left: `${xp(iso)}%` }} />
          ))}

          <svg viewBox={`0 0 1000 ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
            <path d={area} style={{ fill: "color-mix(in srgb, var(--c) 12%, transparent)" }} />
            <path d={d} fill="none" style={{ stroke: "var(--c)" }} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="fun-draw" />
          </svg>

          {/* each change */}
          {showDots && changes.map((c) => (
            <div key={c.date} className="absolute" style={{ left: `${xp(c.date)}%`, top: `${yp(c.value)}%` }}>
              <span className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#262735]" style={{ background: c.diff > 0 ? "var(--c)" : "#f4f5fa" }} />
              {showLabels && xp(c.date) < 94 && (
              <span
                className={`absolute hidden -translate-x-1/2 text-[11px] font-semibold whitespace-nowrap tabular-nums sm:block ${c.diff > 0 ? "-top-6" : "top-2.5"}`}
                style={{ color: c.diff > 0 ? "var(--c)" : "#f4f5fa" }}
              >
                {c.diff > 0 ? "+" : "−"}
                {Math.abs(c.diff).toFixed(2)}
              </span>
              )}
            </div>
          ))}

          {/* now */}
          <span className="absolute right-0 size-3.5 translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[#262735] bg-[var(--c)]" style={{ top: `${nowY}%` }} />
          <NowPill text={`Now ${now.toFixed(2)}%`} style={{ top: nowY > 50 ? `calc(${nowY}% + 14px)` : `max(0px, calc(${nowY}% - 44px))` }} />
        </div>
      </div>

      {/* x labels */}
      <div className="relative mt-3 ml-14 h-4 text-[12px] text-[#9294ae]" aria-hidden="true">
        <span className="absolute left-0">{fmtMonth(points[0].date)}</span>
        {years.map((iso) => (
          <span key={iso} className="absolute -translate-x-1/2" style={{ left: `${xp(iso)}%` }}>
            {iso.slice(0, 4)}
          </span>
        ))}
        <span className="absolute right-0">Now</span>
      </div>
    </figure>
  );
}

/**
 * The last RBA decisions as one row, oldest on the left: an arrow for a move,
 * a dash for a hold, with the year marked underneath.
 */
export function DecisionTimeline({ steps }: { steps: { date: string; change: number; rate: number }[] }) {
  const raises = steps.filter((x) => x.change > 0).length;
  const cuts = steps.filter((x) => x.change < 0).length;
  const holds = steps.length - raises - cuts;
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-[16px] font-medium">Last {steps.length} decisions</p>
        <p className="text-[14px] text-[#a3a5bb]">
          <span className="text-[var(--c)]">{raises} up</span> · <span className="text-[#f4f5fa]">{cuts} down</span> · {holds} held
        </p>
      </div>
      <p className="sr-only">
        Oldest to newest: {steps.map((x) => `${fmtMonth(x.date)} ${x.change > 0 ? "raised" : x.change < 0 ? "cut" : "held"}`).join(", ")}.
      </p>
      <div className="mt-4 flex gap-1 max-sm:[&>*:nth-child(-n+12)]:hidden" aria-hidden="true">
        {steps.map((x) => (
          <span
            key={x.date}
            title={`${fmtMonth(x.date)}: ${x.change === 0 ? "held" : x.change > 0 ? "raised" : "cut"} at ${x.rate.toFixed(2)}%`}
            className="fun-pop-in grid h-11 flex-1 place-items-center rounded-md text-[13px] font-semibold"
            style={{
              transitionDelay: `${300 + steps.indexOf(x) * 35}ms`,
              ...(x.change > 0
                ? { background: "var(--c)", color: "#08213a" }
                : x.change < 0
                  ? { background: "#f4f5fa", color: "#1c1d27" }
                  : { background: "#343546", color: "#6c6e88" })
            }}
          >
            {x.change > 0 ? "↑" : x.change < 0 ? "↓" : "–"}
          </span>
        ))}
      </div>
      <div className="mt-2 flex gap-1 max-sm:[&>*:nth-child(-n+12)]:hidden" aria-hidden="true">
        {steps.map((x, i) => {
          const year = x.date.slice(0, 4);
          const nextYearAt = steps.findIndex((y) => y.date.slice(0, 4) !== steps[0].date.slice(0, 4));
          // Skip the opening year's label if the next year starts too close to fit both.
          const first = i === 0 ? nextYearAt === -1 || nextYearAt >= 3 : steps[i - 1].date.slice(0, 4) !== year;
          return (
            <span key={x.date} className="relative flex-1">
              {first && <span className="absolute left-0 border-l border-white/20 pl-1 text-[12px] whitespace-nowrap text-[#9294ae]">{year}</span>}
            </span>
          );
        })}
      </div>
      <p className="mt-8 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-[#a3a5bb]" aria-hidden="true">
        <span className="flex items-center gap-1.5">
          <span className="grid size-5 place-items-center rounded bg-[var(--c)] text-[11px] font-bold text-[#08213a]">↑</span>Raised
        </span>
        <span className="flex items-center gap-1.5">
          <span className="grid size-5 place-items-center rounded bg-[#f4f5fa] text-[11px] font-bold text-[#1c1d27]">↓</span>Cut
        </span>
        <span className="flex items-center gap-1.5">
          <span className="grid size-5 place-items-center rounded bg-[#343546] text-[11px] font-bold text-[#6c6e88]">–</span>Held
        </span>
      </p>
    </div>
  );
}

/** Countdown to the next RBA meeting: one cell per day since the last meeting. */
export function NextMeeting({ prev, next, today }: { prev: string; next: string; today: string }) {
  const total = Math.max(1, daysBetween(prev, next));
  const gone = Math.min(total, Math.max(0, daysBetween(prev, today)));
  const left = total - gone;
  const days = Array.from({ length: total + 1 }, (_, i) => i); // day 0 = last meeting, day total = next
  return (
    <div>
      <p className="text-[16px] font-medium">Next decision</p>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-3">
        <span className="text-[36px] leading-none font-medium tracking-[-0.03em]">{fmtDayShort(next)}</span>
        <span className="text-[16px] text-[var(--c)]">{inDays(left)}</span>
      </p>

      <div className="relative mt-10" role="img" aria-label={`Day ${gone} of ${total} between the meeting on ${fmtDayShort(prev)} and the next on ${fmtDayShort(next)}; ${left} days to go`}>
        {/* one cell per day */}
        <div className="flex items-end gap-[3px]" aria-hidden="true">
          {days.map((d) => {
            const isToday = d === gone;
            const meeting = d === 0 || d === total;
            return (
              <span
                key={d}
                className={`fun-grow flex-1 rounded-[3px] ${isToday ? "h-9" : meeting ? "h-7" : "h-5"}`}
                style={{
                  transitionDelay: `${300 + d * 18}ms`,
                  background: isToday
                    ? "#f4f5fa"
                    : meeting
                      ? d === 0
                        ? "#6c6e88"
                        : "transparent"
                      : d < gone
                        ? "color-mix(in srgb, var(--c) 70%, #2e2f3e)"
                        : "#343546",
                  boxShadow: d === total ? "inset 0 0 0 2px var(--c)" : undefined,
                }}
              />
            );
          })}
        </div>
        <span className="absolute -top-6 -translate-x-1/2 text-[12px] font-medium whitespace-nowrap text-[#f4f5fa]" style={{ left: `${((gone + 0.5) / (total + 1)) * 100}%` }} aria-hidden="true">
          Today
        </span>
      </div>
      <p className="mt-3 flex justify-between text-[12px] text-[#9294ae]" aria-hidden="true">
        <span>Last meeting {fmtDayShort(prev)}</span>
        <span className="text-[var(--c)]">Decision {fmtDayShort(next)}</span>
      </p>
      <p className="mt-2 flex gap-4 text-[12px] text-[#a3a5bb]" aria-hidden="true">
        <span>
          <b className="font-medium text-[#f4f5fa]">{gone}</b> days gone
        </span>
        <span>
          <b className="font-medium text-[#f4f5fa]">{left}</b> to go
        </span>
      </p>
    </div>
  );
}

export type LineSeries = { key: string; label: string; color: string; points: Point[]; step?: boolean; dashed?: boolean };

/**
 * Several rates on one time axis: gridlines with % labels, year ticks, and
 * each line's latest value labelled at the right edge.
 */
export function LineCompare({ series, height = 300 }: { series: LineSeries[]; height?: number }) {
  const H = height;
  const all = series.flatMap((s) => s.points);
  if (all.length < 2) return null;
  const vals = all.map((p) => p.value);
  const rawLo = Math.min(...vals) - 0.25;
  const rawHi = Math.max(...vals) + 0.25;
  const stepTick = [0.5, 1, 2, 2.5, 5].find((t) => (rawHi - rawLo) / t <= 6) ?? 5;
  const lo = Math.max(0, Math.floor(rawLo / stepTick) * stepTick);
  const hi = Math.ceil(rawHi / stepTick) * stepTick;
  const ticks: number[] = [];
  for (let t = lo; t <= hi + 1e-9; t += stepTick) ticks.push(Number(t.toFixed(2)));
  const dates = all.map((p) => Date.parse(p.date));
  const t0 = Math.min(...dates);
  const t1 = Math.max(...dates);
  const xp = (iso: string) => ((Date.parse(iso) - t0) / (t1 - t0 || 1)) * 100;
  const yp = (v: number) => (1 - (v - lo) / (hi - lo || 1)) * 100;
  const path = (s: LineSeries) =>
    s.points
      .map((p, i) => {
        const x = (xp(p.date) * 10).toFixed(1);
        const y = ((yp(p.value) / 100) * H).toFixed(1);
        if (i === 0) return `M${x},${y}`;
        return s.step ? `H${x} V${y}` : `L${x},${y}`;
      })
      .join(" ");
  const first = new Date(t0).getUTCFullYear();
  const lastY = new Date(t1).getUTCFullYear();
  const span = lastY - first;
  const every = Math.max(1, Math.ceil(span / 7));
  const years: number[] = [];
  for (let y = first + 1; y <= lastY; y++) if (y % every === 0) years.push(y);
  // End labels, nudged apart so they never overlap.
  const ends = series
    .map((s) => ({ s, last: s.points[s.points.length - 1] }))
    .filter((e) => e.last)
    .sort((a, b) => yp(a.last.value) - yp(b.last.value))
    .reduce<{ s: LineSeries; last: Point; y: number }[]>((acc, e) => {
      const want = (yp(e.last.value) / 100) * H;
      const prev = acc[acc.length - 1];
      return [...acc, { ...e, y: prev ? Math.max(want, prev.y + 22) : want }];
    }, []);

  return (
    <figure role="img" aria-label={series.map((s) => `${s.label} ${s.points.at(-1)?.value.toFixed(2)}%`).join(", ")}>
      <div className="flex gap-3">
        <div className="relative w-11 shrink-0" style={{ height: H }} aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2 text-[12px] text-[#9294ae] tabular-nums" style={{ top: `${yp(t)}%` }}>
              {t.toFixed(stepTick < 1 ? 1 : 0)}%
            </span>
          ))}
        </div>
        <div className="relative flex-1" style={{ height: H }} aria-hidden="true">
          {ticks.map((t) => (
            <span key={t} className="absolute inset-x-0 border-t border-dashed border-white/[0.07]" style={{ top: `${yp(t)}%` }} />
          ))}
          {years.map((y) => (
            <span key={y} className="absolute inset-y-0 border-l border-white/[0.06]" style={{ left: `${xp(`${y}-01-01`)}%` }} />
          ))}
          <svg viewBox={`0 0 1000 ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
            {series.map((s) => (
              <path
                key={s.key}
                d={path(s)}
                fill="none"
                stroke={s.color}
                strokeWidth="2.5"
                strokeDasharray={s.dashed ? "5 5" : undefined}
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
                className="fun-draw"
              />
            ))}
          </svg>
          {series.map((s) => {
            const p = s.points.at(-1);
            return p ? <span key={s.key} className="absolute right-0 size-3 translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#262735]" style={{ top: `${yp(p.value)}%`, background: s.color }} /> : null;
          })}
          {ends.map((e) => (
            <span key={e.s.key} className="absolute right-3 -translate-y-1/2 rounded-full bg-[#262735]/90 px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap tabular-nums" style={{ top: e.y, color: e.s.color }}>
              {e.last.value.toFixed(2)}%
            </span>
          ))}
        </div>
      </div>
      <div className="relative mt-3 ml-14 h-4 text-[12px] text-[#9294ae]" aria-hidden="true">
        <span className="absolute left-0">{first}</span>
        {years.filter((y) => xp(`${y}-01-01`) > 8 && xp(`${y}-01-01`) < 92).map((y) => (
          <span key={y} className="absolute -translate-x-1/2" style={{ left: `${xp(`${y}-01-01`)}%` }}>
            {y}
          </span>
        ))}
        <span className="absolute right-0">{fmtMonth(new Date(t1).toISOString().slice(0, 10)).slice(0, 3)} {lastY}</span>
      </div>
      <p className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-[#a3a5bb]">
        {series.map((s) => (
          <span key={s.key} className="flex items-center gap-2">
            <span className="h-[3px] w-5 rounded-full" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </p>
    </figure>
  );
}

/** Vertical columns with their value on top; one column can be highlighted. */
export function Columns({
  data,
  highlight,
  color,
  height = 220,
  format = (v: number) => String(v),
  label,
}: {
  data: { key: string; label: string; value: number; note?: string }[];
  highlight?: string;
  color: string;
  height?: number;
  format?: (v: number) => string;
  label: string;
}) {
  const max = Math.max(...data.map((d) => d.value), 1e-9);
  return (
    <figure role="img" aria-label={`${label}: ${data.map((d) => `${d.label} ${format(d.value)}`).join(", ")}`}>
      <div className="flex items-end gap-1.5 sm:gap-2.5" style={{ height }} aria-hidden="true">
        {data.map((d, i) => {
          const on = d.key === highlight;
          return (
            <div key={d.key} className="flex h-full min-w-0 flex-1 flex-col justify-end">
              {on ? (
                <span className="mx-auto mb-1.5 rounded-full px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap text-[#08213a] tabular-nums" style={{ background: color }}>
                  {d.note ?? format(d.value)}
                </span>
              ) : (
                <span className="mb-1.5 truncate text-center text-[11px] text-[#a3a5bb] tabular-nums sm:text-[12px]">{d.value > 0 ? format(d.value) : ""}</span>
              )}
              <div
                className="fun-grow rounded-t-[6px]"
                style={{
                  height: `${Math.max(d.value > 0 ? 2 : 0, (d.value / max) * 100)}%`,
                  background: on ? color : `color-mix(in srgb, ${color} 35%, #2e2f3e)`,
                  transitionDelay: `${300 + i * 40}ms`,
                }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1.5 sm:gap-2.5" aria-hidden="true">
        {data.map((d) => (
          <span key={d.key} className={`min-w-0 flex-1 text-center text-[10px] leading-tight break-words sm:text-[12px] ${d.key === highlight ? "font-semibold text-[#f4f5fa]" : "text-[#9294ae]"}`}>
            {d.label}
          </span>
        ))}
      </div>
    </figure>
  );
}
