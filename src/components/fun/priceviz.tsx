import { Fragment } from "react";
/*
 * Visuals for the inflation page. Each answers one question:
 *  - ContributionBar: what makes up the annual rate, in points;
 *  - MeasureDots: the same rate measured different ways, against the target;
 *  - CityTiles: the rate in each capital, placed roughly where it sits;
 *  - TargetGrid: every quarter since 1990, below / inside / above the target.
 * Text uses text colours; colour only marks the data.
 */

const TEXT = "#f4f5fa";
const MUTED = "#a3a5bb";
const FAINT = "#9294ae";
/* Below / inside / above the target: checked for colour-blind separation on #262735. */
export const BELOW = "#338ced";
export const INSIDE = "#00a888";
export const ABOVE = "#e76624";

const pct1 = (v: number) => `${v.toFixed(1)}%`;

/* ------------------------------------------------------------ what makes up the rate */

/* Five categorical colours, validated for colour-blind separation and contrast on #262735, in this order. */
export const SERIES = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b"];
export const OTHER = "#5a5c78";

/** Each group's colour, fixed by its rank in the contributions so it matches across charts. */
export const groupColors = (items: { name: string }[]): Record<string, string> => Object.fromEntries(items.map((x, i) => [x.name, SERIES[i] ?? OTHER]));

export function ContributionBar({ items, total }: { items: { name: string; pts: number; annual?: number }[]; total: number; accent?: string }) {
  const named = items.slice(0, SERIES.length);
  const rest = items.slice(SERIES.length);
  const restPts = rest.reduce((a, b) => a + Math.max(0, b.pts), 0);
  const segments = [
    ...named.map((x, i) => ({ name: x.name, pts: x.pts, color: SERIES[i], ink: "#14151d" })),
    ...(restPts > 0 ? [{ name: `${rest.length} other groups`, pts: restPts, color: OTHER, ink: TEXT }] : []),
  ].filter((x) => x.pts > 0);
  const sum = segments.reduce((a, b) => a + b.pts, 0) || 1;

  return (
    <figure aria-label={`What makes up the ${total.toFixed(1)}% annual rate: ${items.map((x) => `${x.name} ${x.pts.toFixed(2)} points`).join(", ")}.`}>
      <div aria-hidden="true">
        {/* one bar, one segment per driver: the points inside, the name and share underneath */}
        <div className="flex gap-[3px]">
          {segments.map((x, i) => {
            const w = (x.pts / sum) * 100;
            return (
              <div key={x.name} className="min-w-[3px]" style={{ width: `${w}%` }}>
                <div
                  className={`fun-growx flex h-16 items-end overflow-hidden pb-2 sm:h-20 sm:pb-3 ${w < 9 ? "px-1.5" : "px-2 sm:px-3"} ${i === 0 ? "rounded-l-xl" : ""} ${i === segments.length - 1 ? "rounded-r-xl" : ""}`}
                  style={{ background: x.color, color: x.ink, transformOrigin: "left", transitionDelay: `${300 + i * 70}ms` }}
                >
                  {w > 4 && <span className={`font-semibold tracking-[-0.02em] tabular-nums ${w < 9 ? "text-[15px] sm:text-[16px]" : "text-[20px] sm:text-[24px]"} ${w < 9 ? "max-lg:hidden" : w < 14 ? "max-sm:hidden" : ""}`}>{x.pts.toFixed(2)}</span>}
                </div>
                {/* label under its segment (wide screens; the list below covers phones) */}
                <div className="mt-3 hidden pr-1 lg:block">
                  <span className="mb-1.5 block h-1 w-5 rounded-full" style={{ background: x.color }} />
                  <p className="text-[13px] leading-snug font-medium break-words" style={{ color: TEXT }}>
                    {x.name}
                  </p>
                  <p className="mt-0.5 text-[12px] tabular-nums" style={{ color: MUTED }}>
                    {Math.round((x.pts / total) * 100)}%
                  </p>
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-right text-[13px] sm:mt-5" style={{ color: MUTED }}>
          Adds up to <span className="font-semibold tabular-nums" style={{ color: TEXT }}>{pct1(total)}</span>
        </p>
      </div>
      {/* key for smaller screens, where names don't fit under the segments */}
      <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:hidden" aria-hidden="true">
        {segments.map((x) => (
          <li key={x.name} className="flex items-start gap-2.5">
            <span className="mt-1 size-3 shrink-0 rounded-[3px]" style={{ background: x.color }} />
            <span className="min-w-0 leading-tight">
              <span className="block text-[14px]" style={{ color: TEXT }}>{x.name}</span>
              <span className="block text-[13px] tabular-nums" style={{ color: MUTED }}>
                {x.pts.toFixed(2)} pts · {Math.round((x.pts / total) * 100)}%
              </span>
            </span>
          </li>
        ))}
      </ul>

      {rest.length > 0 && (
        <p className="mt-6 border-t border-white/[0.06] pt-5 text-[14px] leading-relaxed" style={{ color: MUTED }}>
          <span className="mr-2 inline-block size-3 translate-y-[1px] rounded-[3px]" style={{ background: OTHER }} aria-hidden="true" />
          <span className="font-medium" style={{ color: TEXT }}>The {rest.length} other groups:</span>{" "}
          {rest.map((x, i) => (
            <Fragment key={x.name}>
              <span className="whitespace-nowrap">
                {x.name} <span className="tabular-nums" style={{ color: TEXT }}>{x.pts.toFixed(2)}</span>
              </span>
              {i < rest.length - 1 ? " · " : ""}
            </Fragment>
          ))}
        </p>
      )}
    </figure>
  );
}

/* ------------------------------------------------------------ ways to measure it */

export function MeasureDots({ rows, band, accent }: { rows: { key: string; name: string; value: number; note?: string; main?: boolean }[]; band: [number, number]; accent: string }) {
  const max = Math.max(6, Math.ceil(Math.max(...rows.map((r) => r.value)) + 0.5));
  const x = (v: number) => `${(Math.max(0, v) / max) * 100}%`;
  const ticks = Array.from({ length: max + 1 }, (_, i) => i);
  const grid = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 sm:grid-cols-[210px_1fr]";
  return (
    <figure aria-label={`Annual inflation measured different ways, against the ${band[0]}–${band[1]}% target: ${rows.map((r) => `${r.name} ${pct1(r.value)}`).join(", ")}.`}>
      <div aria-hidden="true">
        {/* scale */}
        <div className={grid}>
          <span className="hidden sm:block" />
          <span className="relative col-span-2 h-6 sm:col-span-1">
            {ticks.map((t) => (
              <span key={t} className={`absolute bottom-0 -translate-x-1/2 text-[11px] tabular-nums ${t % 2 && max > 8 ? "max-sm:hidden" : ""}`} style={{ left: x(t), color: FAINT }}>
                {t}%
              </span>
            ))}
          </span>
        </div>
        <ul className="relative mt-2">
          {rows.map((r, i) => (
            <li key={r.key} className={`${grid} py-2.5 sm:py-3 ${i ? "border-t border-white/[0.05]" : ""}`}>
              <span className="leading-tight">
                <span className={`block text-[14px] ${r.main ? "font-semibold" : ""}`} style={{ color: r.main ? TEXT : "#d3d5e3" }}>
                  {r.name}
                </span>
                {r.note && <span className="block text-[12px]" style={{ color: FAINT }}>{r.note}</span>}
              </span>
              <span className="text-[16px] font-semibold tabular-nums sm:hidden" style={{ color: TEXT }}>
                {pct1(r.value)}
              </span>
              <span className="relative col-span-2 h-6 sm:col-span-1 sm:h-9">
                {/* gridlines and the target band */}
                {ticks.map((t) => (
                  <span key={t} className="absolute inset-y-0 border-l border-white/[0.05]" style={{ left: x(t) }} />
                ))}
                <span className="absolute inset-y-0" style={{ left: x(band[0]), width: `${((band[1] - band[0]) / max) * 100}%`, background: `color-mix(in srgb, ${INSIDE} 22%, transparent)` }} />
                {/* a line from the target's top edge to the reading */}
                {r.value > band[1] && <span className="absolute top-1/2 h-[2px] -translate-y-1/2" style={{ left: x(band[1]), width: `${((r.value - band[1]) / max) * 100}%`, background: r.main ? accent : "#5a5c78" }} />}
                <span
                  className="fun-pop-in absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-[3px] ring-[#262735]"
                  style={{ left: x(r.value), width: r.main ? 18 : 14, height: r.main ? 18 : 14, background: r.main ? accent : "#d3d5e3", transitionDelay: `${300 + i * 80}ms` }}
                />
                <span className="absolute top-1/2 ml-4 hidden -translate-y-1/2 text-[15px] font-semibold tabular-nums sm:block" style={{ left: x(r.value), color: TEXT }}>
                  {pct1(r.value)}
                </span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 flex items-center gap-2 text-[13px]" style={{ color: MUTED }}>
          <span className="inline-block h-3 w-6 rounded-[3px]" style={{ background: `color-mix(in srgb, ${INSIDE} 22%, transparent)` }} />
          The Reserve Bank’s {band[0]}–{band[1]}% target
        </p>
      </div>
    </figure>
  );
}

/* ------------------------------------------------------------ around the country */

/* Rough positions on a 4-column grid, north at the top. */
const CITY_POS: Record<string, { col: number; row: number }> = {
  Darwin: { col: 2, row: 1 },
  Brisbane: { col: 4, row: 2 },
  Perth: { col: 1, row: 3 },
  Adelaide: { col: 2, row: 4 },
  Sydney: { col: 4, row: 3 },
  Canberra: { col: 4, row: 4 },
  Melbourne: { col: 3, row: 4 },
  Hobart: { col: 3, row: 5 },
};

export function CityTiles({
  cities,
  national,
  accent,
  hiLabel = "Fastest",
  loLabel = "Slowest",
  ink = "#2a0c10",
}: {
  /** `place` is the capital city that fixes the tile's position (defaults to `name`). */
  cities: { key: string; name: string; value: number; place?: string }[];
  national?: number;
  accent: string;
  hiLabel?: string;
  loLabel?: string;
  /** Dark text colour used on the strongest tiles. */
  ink?: string;
}) {
  const lo = Math.min(...cities.map((c) => c.value));
  const hi = Math.max(...cities.map((c) => c.value));
  const strength = (v: number) => (hi === lo ? 70 : 22 + ((v - lo) / (hi - lo)) * 78);
  return (
    <figure aria-label={`Annual inflation by capital city: ${[...cities].sort((a, b) => b.value - a.value).map((c) => `${c.name} ${pct1(c.value)}`).join(", ")}.`}>
      <div className="mx-auto grid max-w-[520px] grid-cols-4 gap-2 sm:gap-3" aria-hidden="true">
        {cities.map((c, i) => {
          const p = CITY_POS[c.place ?? c.name];
          const s = strength(c.value);
          const dark = s > 62;
          return (
            <div
              key={c.key}
              className="fun-pop-in flex aspect-square flex-col justify-between rounded-2xl p-2.5 sm:p-4"
              style={{ gridColumn: p?.col, gridRow: p?.row, background: `color-mix(in srgb, ${accent} ${s}%, #2e2f3e)`, color: dark ? ink : TEXT, transitionDelay: `${250 + i * 60}ms` }}
            >
              <span className="text-[12px] font-medium sm:text-[14px]">{c.name}</span>
              <span className="leading-none">
                <span className="block text-[20px] font-semibold tracking-[-0.02em] tabular-nums sm:text-[34px]">{pct1(c.value)}</span>
                {(c.value === hi || c.value === lo) && <span className="mt-1 block text-[10px] font-semibold tracking-wide uppercase sm:text-[11px]">{c.value === hi ? hiLabel : loLabel}</span>}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mx-auto mt-6 flex max-w-[520px] flex-wrap items-center justify-between gap-3 text-[13px]" style={{ color: MUTED }} aria-hidden="true">
        <span className="flex items-center gap-2">
          <span className="tabular-nums">{pct1(lo)}</span>
          <span className="flex h-3 w-28 overflow-hidden rounded-full">
            {[22, 48, 74, 100].map((s) => (
              <span key={s} className="h-full flex-1" style={{ background: `color-mix(in srgb, ${accent} ${s}%, #2e2f3e)` }} />
            ))}
          </span>
          <span className="tabular-nums">{pct1(hi)}</span>
        </span>
        {national !== undefined && (
          <span>
            Australia <span className="font-semibold tabular-nums" style={{ color: TEXT }}>{pct1(national)}</span>
          </span>
        )}
      </div>
    </figure>
  );
}

/* ------------------------------------------------------------ every quarter since 1990 */

export type Cell = { key: string; label: string; value?: number };
export type CellState = "below" | "inside" | "above" | "none";

export function stateOf(v: number | undefined, band: [number, number]): CellState {
  if (v === undefined) return "none";
  return v < band[0] ? "below" : v > band[1] ? "above" : "inside";
}

const STATE_COLOR: Record<CellState, string> = { below: BELOW, inside: INSIDE, above: ABOVE, none: "#2e2f3e" };

/** One row per decade, one square per quarter. */
export function TargetGrid({
  decades,
  band,
  colors,
  words = { below: "below target", inside: "inside target", above: "above target", none: "not yet" },
  label,
}: {
  decades: { label: string; cells: Cell[] }[];
  band: [number, number];
  /** Override the below / inside / above colours. */
  colors?: Partial<Record<CellState, string>>;
  /** How each state reads for screen readers. */
  words?: Record<CellState, string>;
  label?: string;
}) {
  const fill = { ...STATE_COLOR, ...colors };
  return (
    <figure aria-label={label ?? `Every quarter's annual inflation against the ${band[0]}–${band[1]}% target, one row per decade.`}>
      <div className="space-y-3 sm:space-y-4">
        {decades.map((d, di) => (
          <div key={d.label} className="grid grid-cols-[44px_1fr] items-center gap-3 sm:grid-cols-[60px_1fr]">
            <span className="text-[13px] font-medium tabular-nums sm:text-[15px]" style={{ color: MUTED }}>
              {d.label}
            </span>
            {/* ten years per row, four quarters per year */}
            <ol className="grid grid-cols-5 gap-x-2 gap-y-1.5 sm:grid-cols-10 sm:gap-x-2.5" aria-label={`The ${d.label}`}>
              {Array.from({ length: d.cells.length / 4 }, (_, yi) => (
                <li key={yi} className="grid grid-cols-4 gap-[2px]">
                  {d.cells.slice(yi * 4, yi * 4 + 4).map((c, qi) => {
                    const st = stateOf(c.value, band);
                    const i = yi * 4 + qi;
                    return (
                      <span
                        key={c.key}
                        title={c.value !== undefined ? `${c.label}: ${pct1(c.value)}` : c.label}
                        className="fun-pop-in block aspect-[1/1.6] rounded-[3px]"
                        style={{ background: fill[st], transitionDelay: `${200 + di * 120 + i * 8}ms` }}
                      >
                        <span className="sr-only">{c.value !== undefined ? `${c.label}: ${pct1(c.value)}, ${words[st]}` : `${c.label}: ${words.none}`}</span>
                      </span>
                    );
                  })}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </figure>
  );
}

/* ------------------------------------------------------------ month by month */

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const mon = (iso: string) => MON[Number(iso.slice(5, 7)) - 1];

/** Annual inflation each month as bars, the trimmed mean as a dot on each, and the target band across. */
export function MonthlyBars({ months, band, accent }: { months: { date: string; value: number; trimmed?: number }[]; band: [number, number]; accent: string }) {
  const H = 260;
  const top = Math.max(band[1] + 1, Math.ceil(Math.max(...months.flatMap((m) => [m.value, m.trimmed ?? 0])) + 0.5));
  const y = (v: number) => (Math.max(0, v) / top) * 100;
  const last = months.length - 1;
  const ticks = [0, band[0], band[1], top];
  const newYear = (i: number) => i > 0 && months[i].date.slice(5, 7) === "01";
  return (
    <figure aria-label={`Annual inflation each month from ${mon(months[0].date)} ${months[0].date.slice(0, 4)} to ${mon(months[last].date)} ${months[last].date.slice(0, 4)}: ${months.map((m) => `${mon(m.date)} ${m.date.slice(0, 4)} ${pct1(m.value)}${m.trimmed !== undefined ? `, trimmed mean ${pct1(m.trimmed)}` : ""}`).join("; ")}.`}>
      <div className="flex gap-2" aria-hidden="true">
        <div className="relative w-8 shrink-0" style={{ height: H }}>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 translate-y-1/2 text-[11px] tabular-nums" style={{ bottom: `${y(t)}%`, color: FAINT }}>
              {t}%
            </span>
          ))}
        </div>
        <div className="relative flex-1" style={{ height: H }}>
          <span className="absolute inset-x-0 bottom-0 border-t border-white/10" />
          <div className="pointer-events-none absolute inset-x-0 z-10 border-y border-dashed border-white/45 bg-white/[0.07]" style={{ bottom: `${y(band[0])}%`, height: `${y(band[1]) - y(band[0])}%` }} />
          <div className="absolute inset-0 flex items-end gap-1 sm:gap-1.5">
            {months.map((m, i) => (
              <div key={m.date} className={`relative flex h-full min-w-0 flex-1 flex-col justify-end ${newYear(i) ? "ml-1.5 sm:ml-3" : ""}`}>
                <span
                  className={`absolute inset-x-0 z-20 text-center text-[10px] font-medium tabular-nums sm:text-[12px] ${i === last ? "font-semibold" : ""} ${i !== last && (last - i) % 2 ? "max-sm:invisible" : ""}`}
                  style={{ bottom: `calc(${y(Math.max(m.value, m.trimmed ?? 0))}% + ${m.trimmed !== undefined && m.trimmed >= m.value - 0.3 ? 12 : 4}px)`, color: i === last ? TEXT : MUTED }}
                >
                  {m.value.toFixed(1)}
                </span>
                <div className="fun-grow relative rounded-t-[5px]" style={{ height: `${y(m.value)}%`, background: i === last ? accent : `color-mix(in srgb, ${accent} 36%, #2e2f3e)`, transformOrigin: "bottom", transitionDelay: `${250 + i * 35}ms` }} />
                {m.trimmed !== undefined && (
                  <span className="absolute left-1/2 z-20 size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-[#f4f5fa] ring-2 ring-[#262735] sm:size-3" style={{ bottom: `${y(m.trimmed)}%` }} />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-2 flex gap-1 pl-10 sm:gap-1.5" aria-hidden="true">
        {months.map((m, i) => (
          <span key={m.date} className={`min-w-0 flex-1 text-center text-[10px] leading-tight sm:text-[12px] ${newYear(i) ? "ml-1.5 sm:ml-3" : ""} ${i !== last && (last - i) % 2 ? "max-sm:invisible" : ""}`} style={{ color: i === last ? TEXT : FAINT }}>
            {mon(m.date)}
            {(i === 0 || newYear(i)) && <span className="block" style={{ color: MUTED }}>{m.date.slice(0, 4)}</span>}
          </span>
        ))}
      </div>
    </figure>
  );
}

/** Change from the month before, rises up and falls down from zero. */
export function MonthlyChanges({ months, accent }: { months: { date: string; change: number }[]; accent: string }) {
  const H = 150;
  const max = Math.max(0.2, ...months.map((m) => Math.abs(m.change)));
  const h = (v: number) => (Math.abs(v) / max) * 38; // % of the height, each side of zero
  const newYear = (i: number) => i > 0 && months[i].date.slice(5, 7) === "01";
  const last = months.length - 1;
  const hiI = months.reduce((b, m, i) => (m.change > months[b].change ? i : b), 0);
  const loI = months.reduce((b, m, i) => (m.change < months[b].change ? i : b), 0);
  const keep = (i: number) => i === last || i === hiI || i === loI;
  return (
    <figure aria-label={`Change in annual inflation from the month before: ${months.map((m) => `${mon(m.date)} ${m.date.slice(0, 4)} ${m.change >= 0 ? "+" : "−"}${Math.abs(m.change).toFixed(1)} points`).join("; ")}.`}>
      <div className="flex gap-2" aria-hidden="true">
        <div className="relative w-8 shrink-0 text-right text-[11px]" style={{ height: H, color: FAINT }}>
          <span className="absolute top-1/2 right-0 -translate-y-1/2">0</span>
        </div>
        <div className="relative flex flex-1 gap-1 sm:gap-1.5" style={{ height: H }}>
          <span className="absolute inset-x-0 top-1/2 border-t border-white/25" />
          {months.map((m, i) => {
            const up = m.change > 0.05;
            const down = m.change < -0.05;
            return (
              <div key={m.date} className={`relative min-w-0 flex-1 ${newYear(i) ? "ml-1.5 sm:ml-3" : ""}`}>
                <span
                  className="absolute inset-x-0"
                  style={
                    up
                      ? { bottom: "50%", height: `${h(m.change)}%`, background: accent, borderRadius: "4px 4px 0 0" }
                      : down
                        ? { top: "50%", height: `${h(m.change)}%`, background: "#c4c6d6", borderRadius: "0 0 4px 4px" }
                        : { top: "calc(50% - 2px)", height: 4, background: "#6c6e88", borderRadius: 2 }
                  }
                />
                <span
                  className={`absolute inset-x-0 text-center text-[10px] font-medium tabular-nums sm:text-[11px] ${keep(i) ? "" : "max-lg:hidden"}`}
                  style={up ? { bottom: `calc(50% + ${h(m.change)}% + 2px)`, color: TEXT } : { top: `calc(50% + ${down ? h(m.change) : 0}% + 4px)`, color: down ? TEXT : MUTED }}
                >
                  {m.change > 0.05 ? "+" : m.change < -0.05 ? "−" : ""}
                  {Math.abs(m.change).toFixed(1)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-2 flex gap-1 pl-10 sm:gap-1.5" aria-hidden="true">
        {months.map((m, i) => (
          <span key={m.date} className={`min-w-0 flex-1 text-center text-[10px] sm:text-[12px] ${newYear(i) ? "ml-1.5 sm:ml-3" : ""} ${i !== last && (last - i) % 2 ? "max-sm:invisible" : ""}`} style={{ color: i === last ? TEXT : FAINT }}>
            {mon(m.date)}
          </span>
        ))}
      </div>
    </figure>
  );
}
