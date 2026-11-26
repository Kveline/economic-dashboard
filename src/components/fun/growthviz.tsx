/*
 * Visuals for the growth page. Each answers one question:
 *  - Waterfall: which parts of spending added to, or took from, the quarter's growth;
 *  - PairedColumns: the economy's growth against growth per person;
 *  - Diverging: which industries grew and which shrank.
 * Colours are validated for colour-blind separation on #262735; text uses text colours.
 */

const TEXT = "#f4f5fa";
const FAINT = "#9294ae";

export const ADDS = "#338ced";
export const DRAGS = "#e76624";
export const PER_PERSON = "#00a888";

const pts = (v: number, d = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(d)}`;

/* ------------------------------------------------------------ waterfall */

/** One row per part: a floating bar from the running total before it to after it, then the total. */
export function Waterfall({ parts, total, totalLabel, up = ADDS, down = DRAGS }: { parts: { key: string; name: string; pts: number }[]; total: number; totalLabel: string; up?: string; down?: string }) {
  // Running total before and after each part.
  const steps = parts.map((p, i) => {
    const from = parts.slice(0, i).reduce((acc, q) => acc + q.pts, 0);
    return { ...p, from, to: from + p.pts };
  });
  const lo = Math.min(0, ...steps.map((s) => Math.min(s.from, s.to)), total);
  const hi = Math.max(0, ...steps.map((s) => Math.max(s.from, s.to)), total);
  const pad = (hi - lo) * 0.08 || 0.1;
  const min = lo - pad;
  const max = hi + pad;
  const x = (v: number) => ((v - min) / (max - min)) * 100;
  const grid = "grid grid-cols-[minmax(0,1fr)_64px] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[190px_1fr_72px]";
  const row = ({ name, from, to, color, strong, i, key }: { name: string; from: number; to: number; color: string; strong?: boolean; i: number; key: string }) => (
    <li key={key} className={`${grid} py-1.5 sm:py-2`}>
      <span className={`text-[14px] ${strong ? "font-semibold" : ""}`} style={{ color: strong ? TEXT : "#d3d5e3" }}>
        {name}
      </span>
      <span className="text-right text-[15px] font-semibold tabular-nums sm:order-last" style={{ color: TEXT }}>
        {pts(to - from)}
      </span>
      <span className="relative col-span-2 h-4 sm:col-span-1 sm:h-7">
        <span className="absolute inset-y-[-6px] border-l border-white/25" style={{ left: `${x(0)}%` }} />
        {Math.abs(to - from) < 0.001 ? (
          <span className="absolute top-1/2 h-[3px] w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#6c6e88]" style={{ left: `${x(from)}%` }} />
        ) : (
          <span
            className="fun-pop-in absolute inset-y-0 rounded-[5px]"
            style={{ left: `${x(Math.min(from, to))}%`, width: `${Math.abs(x(to) - x(from))}%`, background: color, transitionDelay: `${250 + i * 80}ms` }}
          />
        )}
      </span>
    </li>
  );
  return (
    <figure aria-label={`${totalLabel} ${pts(total)} points, made up of: ${parts.map((p) => `${p.name} ${pts(p.pts)}`).join(", ")}.`}>
      <ul aria-hidden="true">
        {steps.map((s, i) =>
          row({ key: s.key, i, name: s.name, from: s.from, to: s.to, color: s.pts >= 0 ? up : down }),
        )}
        <li className="my-1 border-t border-white/15" />
        {row({ key: "total", i: steps.length, name: totalLabel, from: 0, to: total, color: TEXT, strong: true })}
      </ul>
    </figure>
  );
}

/* ------------------------------------------------------------ total vs per person */

export function PairedColumns({ rows, labels }: { rows: { date: string; a: number; b: number; label: string }[]; labels: { a: string; b: string } }) {
  const H = 220;
  const max = Math.max(0.5, ...rows.flatMap((r) => [r.a, r.b]));
  const min = Math.min(0, ...rows.flatMap((r) => [r.a, r.b]));
  const span = max - min;
  const zero = (max / span) * 100; // % from top
  const h = (v: number) => (Math.abs(v) / span) * 100;
  const last = rows.length - 1;
  return (
    <figure aria-label={`${labels.a} and ${labels.b}, annual change: ${rows.map((r) => `${r.label} ${pts(r.a)}% and ${pts(r.b)}%`).join("; ")}.`}>
      <div className="relative flex gap-2 sm:gap-3" style={{ height: H }} aria-hidden="true">
        <span className="absolute inset-x-0 border-t border-white/25" style={{ top: `${zero}%` }} />
        {rows.map((r, i) => (
          <div key={r.date} className="relative flex min-w-0 flex-1 gap-[2px]">
            {[
              { v: r.a, c: ADDS },
              { v: r.b, c: PER_PERSON },
            ].map((b, j) => (
              <div key={j} className="relative min-w-0 flex-1">
                <span
                  className="fun-grow absolute inset-x-0"
                  style={
                    b.v >= 0
                      ? { bottom: `${100 - zero}%`, height: `${h(b.v)}%`, background: b.c, borderRadius: "3px 3px 0 0", transformOrigin: "bottom", transitionDelay: `${250 + i * 40}ms` }
                      : { top: `${zero}%`, height: `${h(b.v)}%`, background: b.c, borderRadius: "0 0 3px 3px", transformOrigin: "top", transitionDelay: `${250 + i * 40}ms` }
                  }
                />
                {i === last && (
                  <span className="absolute inset-x-[-8px] text-center text-[11px] font-semibold tabular-nums sm:text-[12px]" style={{ bottom: `calc(${100 - zero + Math.max(0, h(b.v))}% + 4px)`, color: TEXT }}>
                    {pts(b.v)}
                  </span>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-3" aria-hidden="true">
        {rows.map((r, i) => (
          <span key={r.date} className={`min-w-0 flex-1 text-center text-[10px] leading-tight sm:text-[12px] ${i !== last && (last - i) % 2 ? "max-sm:invisible" : ""}`} style={{ color: i === last ? TEXT : FAINT }}>
            {r.label}
          </span>
        ))}
      </div>
    </figure>
  );
}

/* ------------------------------------------------------------ industries */

/** Sorted bars from a centre line: growth to the right, shrinking to the left. */
export function Diverging({ rows, unit = "%", sort = true, labels = ["Shrank", "Grew"], up = ADDS, down = DRAGS }: { rows: { key: string; name: string; value: number; badge?: string; sub?: string }[]; unit?: string; sort?: boolean; labels?: [string, string]; up?: string; down?: string }) {
  const sorted = sort ? [...rows].sort((a, b) => b.value - a.value) : rows;
  const m = Math.max(1, ...sorted.map((r) => Math.abs(r.value)));
  const w = (v: number) => `${(Math.abs(v) / m) * 50}%`;
  return (
    <figure aria-label={`Annual change in output by industry: ${sorted.map((r) => `${r.name} ${pts(r.value)}${unit}`).join(", ")}.`}>
      <div className="mb-2 grid grid-cols-[minmax(0,1fr)_56px] gap-x-4 text-[12px] sm:grid-cols-[200px_1fr_64px]" style={{ color: FAINT }} aria-hidden="true">
        <span className="hidden sm:block" />
        <span className="col-span-2 flex justify-between sm:col-span-1">
          <span>← {labels[0]}</span>
          <span>{labels[1]} →</span>
        </span>
      </div>
      <ul aria-hidden="true">
        {sorted.map((r, i) => (
          <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_56px] items-center gap-x-4 gap-y-1 py-1 sm:grid-cols-[200px_1fr_64px] sm:py-1.5">
            <span className="flex min-w-0 items-center gap-2.5">
              {r.badge && (
                <span className="w-10 shrink-0 rounded-md bg-[#2e2f3e] py-0.5 text-center text-[11px] font-semibold tracking-wide text-[#7fb6f5] tabular-nums">
                  {r.badge}
                </span>
              )}
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[14px]" style={{ color: "#d3d5e3" }}>
                  {r.name}
                </span>
                {r.sub && (
                  <span className="block truncate text-[12px] tabular-nums" style={{ color: FAINT }}>
                    {r.sub}
                  </span>
                )}
              </span>
            </span>
            <span className="text-right text-[14px] font-semibold tabular-nums sm:order-last" style={{ color: TEXT }}>
              {pts(r.value)}
              {unit}
            </span>
            <span className="relative col-span-2 h-3 sm:col-span-1 sm:h-5">
              <span className="absolute inset-y-[-4px] left-1/2 border-l border-white/25" />
              <span
                className="fun-growx absolute inset-y-0 rounded-[4px]"
                style={{
                  ...(r.value >= 0 ? { left: "50%", transformOrigin: "left" } : { right: "50%", transformOrigin: "right" }),
                  width: `max(3px, ${w(r.value)})`,
                  background: r.value >= 0 ? up : down,
                  transitionDelay: `${250 + i * 40}ms`,
                }}
              />
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/* ------------------------------------------------------------ treemap */

export { Treemap, type TreeGroup } from "./Treemap";

/* ------------------------------------------------------------ one split, labelled */

export type SplitPart = { key: string; name: string; value: number; color: string; ink?: string };

/** One bar split into parts that add to 100%, each labelled on the bar (and below it on phones). */
export function SplitBar({ parts }: { parts: SplitPart[] }) {
  const total = parts.reduce((a, b) => a + b.value, 0) || 1;
  return (
    <figure aria-label={parts.map((p) => `${p.name} ${((p.value / total) * 100).toFixed(1)}%`).join(", ")}>
      <div className="flex h-16 gap-[3px] overflow-hidden rounded-2xl sm:h-20" aria-hidden="true">
        {parts.map((p, i) => {
          const w = (p.value / total) * 100;
          return (
            <div
              key={p.key}
              className="fun-growx flex h-full min-w-0 flex-col justify-center px-2 sm:px-4 lg:px-5"
              style={{ width: `${w}%`, background: p.color, color: p.ink ?? "#14151d", transformOrigin: "left", transitionDelay: `${250 + i * 90}ms` }}
            >
              <span className="text-[16px] leading-none font-semibold tracking-[-0.02em] tabular-nums sm:text-[24px] lg:text-[28px]">{w.toFixed(1)}%</span>
              <span className="mt-1 hidden truncate text-[13px] font-medium lg:block">{p.name}</span>
            </div>
          );
        })}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 lg:hidden" aria-hidden="true">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-2 text-[13px]" style={{ color: "#c4c6d6" }}>
            <span className="size-3 rounded-[3px]" style={{ background: p.color }} />
            {p.name}
          </li>
        ))}
      </ul>
    </figure>
  );
}

/* ------------------------------------------------------------ gain or loss on a sum */

export type GainRow = { key: string; label: string; worth: number; value: string; sub?: string };

/**
 * One bar per row against the amount paid: grey for the part of the money you
 * still have, green beyond the line for a gain, red up to the line for a loss.
 */
export function GainBars({ rows, paid, paidLabel, max, colors }: { rows: GainRow[]; paid: number; paidLabel: string; max: number; colors: { gain: string; loss: string; kept: string; line: string } }) {
  const x = (v: number) => (Math.min(v, max) / max) * 100;
  const grid = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[180px_1fr_200px]";
  return (
    <figure aria-label={`${paidLabel}: ${rows.map((r) => `${r.label} ${r.value}${r.sub ? `, ${r.sub}` : ""}`).join("; ")}.`}>
      <div aria-hidden="true">
        <div className={grid}>
          <span className="hidden sm:block" />
          <span className="relative order-3 col-span-2 h-8 sm:order-none sm:col-span-1">
            <span className="absolute bottom-1 -translate-x-1/2 rounded-full px-2.5 py-1 text-[12px] font-semibold whitespace-nowrap text-[#14151d]" style={{ left: `${x(paid)}%`, background: colors.line }}>
              {paidLabel}
            </span>
          </span>
        </div>
        <ul className="mt-2 space-y-4">
          {rows.map((r, i) => {
            const gain = r.worth >= paid;
            return (
              <li key={r.key} className={grid}>
                <span className="text-[14px] text-[#d3d5e3]">{r.label}</span>
                <span className="relative order-3 col-span-2 h-5 sm:order-none sm:col-span-1 sm:h-8">
                  <span className="absolute inset-0 rounded-md bg-[#2e2f3e]" />
                  {/* the part of the money still there */}
                  <span className="fun-growx absolute inset-y-0 left-0 rounded-l-md" style={{ width: `${x(Math.min(r.worth, paid))}%`, background: colors.kept, transformOrigin: "left", transitionDelay: `${250 + i * 90}ms` }} />
                  {/* gain beyond the line, or the loss up to it */}
                  <span
                    className="fun-growx absolute inset-y-0 rounded-r-md"
                    style={{
                      left: `${x(Math.min(r.worth, paid))}%`,
                      width: `${Math.abs(x(r.worth) - x(paid))}%`,
                      background: gain ? colors.gain : colors.loss,
                      transformOrigin: "left",
                      transitionDelay: `${450 + i * 90}ms`,
                    }}
                  />
                  <span className="absolute -inset-y-1.5 -translate-x-1/2 border-l-2 border-dashed border-[#f4f5fa]/85" style={{ left: `${x(paid)}%` }} />
                </span>
                <span className="text-right leading-tight tabular-nums">
                  <span className="block text-[16px] font-semibold text-[#f4f5fa]">{r.value}</span>
                  {r.sub && <span className="block text-[12px] text-[#a3a5bb]">{r.sub}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </figure>
  );
}
