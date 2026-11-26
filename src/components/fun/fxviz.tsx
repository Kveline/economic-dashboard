/*
 * Visuals for the Australian dollar page:
 *  - TravelCards: what A$100 buys in each currency now, against a year ago;
 *  - DailyMoves: how big the dollar's daily moves have been over the past year.
 * Colours are validated for colour-blind separation on #262735; text uses text colours.
 */

const TEXT = "#f4f5fa";
const MUTED = "#a3a5bb";
const FAINT = "#9294ae";
const UP = "#338ced";
const DOWN = "#e76624";


export { TravelCards, type TravelRow } from "./TravelCards";

/** Daily % changes binned by size: falls to the left in orange, rises to the right in blue. */
export function DailyMoves({ changes, step = 0.2, edge = 1.4 }: { changes: { date: string; pct: number }[]; step?: number; edge?: number }) {
  const n = Math.round((2 * edge) / step);
  const bins = Array.from({ length: n }, (_, i) => {
    const from = -edge + i * step;
    const to = from + step;
    const first = i === 0;
    const lastBin = i === n - 1;
    const count = changes.filter((c) => (first || c.pct >= from - 1e-9) && (lastBin || c.pct < to - 1e-9)).length;
    return { from, to, count, first, lastBin };
  });
  const max = Math.max(1, ...bins.map((b) => b.count));
  const latest = changes[changes.length - 1];
  const H = 200;
  return (
    <figure aria-label={`Daily moves in the Australian dollar over the past year, by size: ${bins.map((b) => `${b.first ? "below " + b.to.toFixed(1) : b.lastBin ? "above " + b.from.toFixed(1) : `${b.from.toFixed(1)} to ${b.to.toFixed(1)}`}% ${b.count} days`).join(", ")}.`}>
      <div className="flex items-end gap-[3px] sm:gap-1" style={{ height: H }} aria-hidden="true">
        {bins.map((b, i) => {
          const up = b.from >= -1e-9;
          const hasLatest = latest && (b.first || latest.pct >= b.from - 1e-9) && (b.lastBin || latest.pct < b.to - 1e-9);
          return (
            <div key={i} className="relative flex h-full min-w-0 flex-1 flex-col justify-end">
              {b.count > 0 && (
                <span className="mb-1 text-center text-[10px] tabular-nums sm:text-[11px]" style={{ color: MUTED }}>
                  {b.count}
                </span>
              )}
              <div
                className="fun-grow rounded-t-[4px]"
                style={{
                  height: `${(b.count / max) * 80}%`,
                  minHeight: b.count ? 3 : 0,
                  background: up ? UP : DOWN,
                  opacity: hasLatest ? 1 : 0.75,
                  outline: hasLatest ? `2px solid ${TEXT}` : undefined,
                  outlineOffset: 2,
                  transformOrigin: "bottom",
                  transitionDelay: `${200 + i * 30}ms`,
                }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-[3px] border-t border-white/10 pt-2 sm:gap-1" aria-hidden="true">
        {bins.map((b, i) => (
          <span key={i} className="relative min-w-0 flex-1 text-[10px] tabular-nums sm:text-[11px]" style={{ color: FAINT }}>
            {i > 0 && Math.abs(b.from / (step * 2) - Math.round(b.from / (step * 2))) < 1e-6 && (
              <span className="absolute left-0 -translate-x-1/2 whitespace-nowrap">
                {Math.abs(b.from) < 1e-9 ? "0%" : `${b.from > 0 ? "+" : "−"}${Math.abs(b.from).toFixed(1)}%`}
              </span>
            )}
          </span>
        ))}
      </div>
      <p className="mt-6 flex flex-wrap justify-between gap-2 text-[12px]" style={{ color: FAINT }} aria-hidden="true">
        <span>← Bigger daily falls</span>
        <span>Bigger daily rises →</span>
      </p>
    </figure>
  );
}

/* ------------------------------------------------------------ year by year */

export type YearRange = { y: string; lo: number; hi: number; avg: number; partial?: boolean; change?: number };

/**
 * One row per year: a bar from the year's low to its high and a dot at its
 * average, coloured by whether the year averaged above or below today, with
 * today's rate as a dashed line through every row.
 */
export function YearRanges({ rows, fmt, tickFmt = fmt, unit, now, step = 0.05, up: UPC = UP, down: DOWNC = DOWN }: { rows: YearRange[]; fmt: (v: number) => string; tickFmt?: (v: number) => string; unit: string; now?: number; step?: number; up?: string; down?: string }) {
  // Fit the scale to the data (with a little room), with ticks on round values inside it.
  const dMin = Math.min(...rows.map((r) => r.lo), now ?? Infinity);
  const dMax = Math.max(...rows.map((r) => r.hi), now ?? -Infinity);
  const room = (dMax - dMin) * 0.05;
  const lo = dMin - room;
  const hi = dMax + room;
  const x = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const first = Math.ceil(lo / step) * step;
  const ticks = Array.from({ length: Math.floor((hi - first) / step + 1e-9) + 1 }, (_, i) => first + i * step);
  const best = rows.reduce((a, r) => (r.avg > a.avg ? r : a), rows[0]);
  const worst = rows.reduce((a, r) => (r.avg < a.avg ? r : a), rows[0]);
  const grid = "grid grid-cols-[38px_1fr_54px] items-center gap-x-2.5 sm:grid-cols-[60px_1fr_96px] sm:gap-x-5";
  return (
    <figure aria-label={`Each year's range, ${unit}${now !== undefined ? `, against today's ${fmt(now)}` : ""}: ${rows.map((r) => `${r.y}${r.partial ? " so far" : ""} low ${fmt(r.lo)}, high ${fmt(r.hi)}, average ${fmt(r.avg)}`).join("; ")}.`}>
      <div aria-hidden="true">
        {/* scale, with today's tag */}
        <div className={`${grid} mb-1`}>
          <span className="text-[11px]" style={{ color: FAINT }}>
            Year
          </span>
          <span className="relative h-9">
            {ticks.map((t, i) => (
              <span key={i} className={`absolute bottom-0 -translate-x-1/2 text-[11px] tabular-nums ${i % 2 && ticks.length > 6 ? "max-sm:hidden" : ""}`} style={{ left: `${x(t)}%`, color: FAINT }}>
                {tickFmt(t)}
              </span>
            ))}
            {now !== undefined && (
              <span className="absolute top-0 -translate-x-1/2 rounded-full bg-[#f4f5fa] px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-[#14151d] tabular-nums" style={{ left: `${x(now)}%` }}>
                Today {fmt(now)}
              </span>
            )}
          </span>
          <span className="text-right text-[11px]" style={{ color: FAINT }}>
            Average
          </span>
        </div>
        <ul className="relative">
          {rows.map((r, i) => {
            const tag = r === best ? "Strongest" : r === worst ? "Weakest" : undefined;
            const above = now === undefined || r.avg >= now;
            const c = above ? UPC : DOWNC;
            const strong = r === best || r === worst;
            return (
              <li key={r.y} className={`${grid} border-t border-white/[0.05] py-3.5`}>
                <span className="leading-tight">
                  <span className="block text-[14px] font-medium tabular-nums sm:text-[15px]" style={{ color: TEXT }}>
                    {r.y}
                  </span>
                  {r.partial && (
                    <span className="block text-[11px]" style={{ color: FAINT }}>
                      so far
                    </span>
                  )}
                </span>
                <span className="relative h-7">
                  {ticks.map((t, ti) => (
                    <span key={ti} className="absolute inset-y-[-14px] border-l border-white/[0.04]" style={{ left: `${x(t)}%` }} />
                  ))}
                  {now !== undefined && <span className="absolute inset-y-[-14px] border-l-2 border-dashed border-white/40" style={{ left: `${x(now)}%` }} />}
                  <span
                    className="fun-growx absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full"
                    style={{
                      left: `${x(r.lo)}%`,
                      width: `${x(r.hi) - x(r.lo)}%`,
                      background: strong ? c : `color-mix(in srgb, ${c} 55%, #2e2f3e)`,
                      transformOrigin: "left",
                      transitionDelay: `${200 + i * 40}ms`,
                    }}
                  />
                  {/* low and high at the bar's ends (wide screens) */}
                  <span className="absolute top-1/2 hidden -translate-x-[calc(100%+6px)] -translate-y-1/2 text-[11px] tabular-nums lg:block" style={{ left: `${x(r.lo)}%`, color: FAINT }}>
                    {fmt(r.lo)}
                  </span>
                  <span className="absolute top-1/2 hidden translate-x-[6px] -translate-y-1/2 text-[11px] tabular-nums lg:block" style={{ left: `${x(r.hi)}%`, color: FAINT }}>
                    {fmt(r.hi)}
                  </span>
                  <span className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#f4f5fa] ring-[3px] ring-[#262735]" style={{ left: `${x(r.avg)}%` }} />
                  {tag && (
                    <span className="absolute bottom-full mb-0.5 -translate-x-1/2 rounded-full px-1.5 text-[10px] font-semibold whitespace-nowrap text-[#14151d]" style={{ left: `${x(r.avg)}%`, background: c }}>
                      {tag}
                    </span>
                  )}
                </span>
                <span className="text-right leading-tight tabular-nums">
                  <span className="block text-[14px] font-semibold sm:text-[15px]" style={{ color: TEXT }}>
                    {fmt(r.avg)}
                  </span>
                  {r.change !== undefined && (
                    <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium" style={{ color: MUTED }}>
                      <span className="size-1.5 rounded-full" style={{ background: r.change >= 0 ? UPC : DOWNC }} />
                      {r.change >= 0 ? "↑" : "↓"} {Math.abs(r.change).toFixed(1)}%
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]" style={{ color: MUTED }}>
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-6 rounded-full" style={{ background: UPC }} />
            Averaged above today
          </span>
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-6 rounded-full" style={{ background: DOWNC }} />
            Below today
          </span>
          <span className="flex items-center gap-2">
            <span className="size-3 rounded-full bg-[#f4f5fa]" />
            Year’s average · bar runs low to high
          </span>
        </p>
      </div>
    </figure>
  );
}

/* ------------------------------------------------------------ where it sits */

export type RangeStripRow = { key: string; title: string; lo: number; hi: number; avg: number; ago?: number };

/** For each window: where today sits between its low and high, with the average and a year ago marked. */
export function RangeStrips({ rows, now, fmt, accent }: { rows: RangeStripRow[]; now: number; fmt: (v: number) => string; accent: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:gap-8">
      {rows.map((r) => {
        const span = r.hi - r.lo || 1;
        const pos = Math.min(1, Math.max(0, (now - r.lo) / span));
        const x = (v: number) => `${Math.min(100, Math.max(0, ((v - r.lo) / span) * 100))}%`;
        const verdict = pos <= 0.02 ? "At the low" : pos >= 0.98 ? "At the high" : pos < 0.25 ? "Near the low" : pos > 0.75 ? "Near the high" : pos < 0.45 ? "Below the middle" : pos > 0.55 ? "Above the middle" : "Around the middle";
        return (
          <div key={r.key} className="rounded-2xl bg-[#2e2f3e] p-4 sm:p-5" aria-label={`${r.title}: low ${fmt(r.lo)}, high ${fmt(r.hi)}, average ${fmt(r.avg)}, today ${fmt(now)}, ${Math.round(pos * 100)}% of the way from low to high.`}>
            <p className="text-[13px]" style={{ color: MUTED }}>
              {r.title}
            </p>
            <p className="mt-1 text-[22px] leading-tight font-medium tracking-[-0.02em] lg:text-[26px]" style={{ color: TEXT }}>
              {verdict}
            </p>
            <p className="text-[13px] tabular-nums" style={{ color: MUTED }}>
              {Math.round(pos * 100)}% of the way from low to high
            </p>
            <div className="relative mt-12 h-2 rounded-full bg-[#1f202b]" aria-hidden="true">
              <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: x(now), background: `color-mix(in srgb, ${accent} 35%, #1f202b)` }} />
              <span className="absolute -inset-y-1.5 w-[2px] -translate-x-1/2 rounded-full bg-[#f4f5fa]/70" style={{ left: x(r.avg) }} />
              {r.ago !== undefined && <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#f4f5fa] bg-[#2e2f3e]" style={{ left: x(r.ago) }} />}
              <span className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-[3px] ring-[#2e2f3e]" style={{ left: x(now), background: accent }} />
              <span
                className="absolute bottom-full mb-3 rounded-full bg-[#f4f5fa] px-2.5 py-1 text-[12px] font-semibold whitespace-nowrap text-[#14151d] tabular-nums"
                style={{ left: x(now), transform: `translateX(${pos > 0.8 ? "-100%" : pos < 0.2 ? "0" : "-50%"})` }}
              >
                Now {fmt(now)}
              </span>
            </div>
            <div className="mt-2 flex justify-between text-[12px] tabular-nums" style={{ color: FAINT }}>
              <span>
                Low <span style={{ color: TEXT }}>{fmt(r.lo)}</span>
              </span>
              <span>
                High <span style={{ color: TEXT }}>{fmt(r.hi)}</span>
              </span>
            </div>
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-white/[0.07] pt-3 text-[12px] tabular-nums" style={{ color: MUTED }}>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-[2px] rounded-full bg-[#f4f5fa]/70" aria-hidden="true" />
                Average <span style={{ color: TEXT }}>{fmt(r.avg)}</span>
              </span>
              {r.ago !== undefined && (
                <span className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full border-2 border-[#f4f5fa]" aria-hidden="true" />
                  A year ago <span style={{ color: TEXT }}>{fmt(r.ago)}</span>
                </span>
              )}
            </p>
          </div>
        );
      })}
    </div>
  );
}
