/*
 * Grouped bars with one reference line, for the cash-rate page's household
 * chapters. Each row: name, one bar, one number. The reference line (the cash
 * rate, or its full rise) runs through every bar so "above or below it" reads
 * at a glance. Text uses text colours; series colour only fills the bars.
 */

export type BarRow = {
  label: string;
  v: number;
  value: string;
  sub?: string;
  color?: string;
  current?: boolean;
};
export type BarGroup = { title?: string; color: string; rows: BarRow[] };

export function MarkerBars({
  groups,
  max,
  marker,
  label,
  sort = true,
}: {
  /** Sort each group largest first (default), or keep the given order. */
  sort?: boolean;
  groups: BarGroup[];
  max: number;
  /** The reference line: where it sits, and what it is called. */
  marker?: { v: number; label: string; color: string };
  /** Screen-reader summary. */
  label: string;
}) {
  const pct = (v: number) => `${Math.min(100, Math.max(0, (v / max) * 100))}%`;
  const grid =
    "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[200px_1fr_96px]";
  let i = 0;

  return (
    <figure role="img" aria-label={label}>
      <div aria-hidden="true">
        {/* the reference line's name, above where it sits */}
        {marker && (
          <div className={grid}>
            <span className="hidden sm:block" />
            <span className="relative order-3 col-span-2 h-8 sm:order-none sm:col-span-1">
              <span
                className="absolute bottom-1 rounded-full px-2.5 py-1 text-[12px] font-semibold whitespace-nowrap text-[#08213a] tabular-nums"
                style={{
                  left: pct(marker.v),
                  transform: `translateX(${marker.v / max > 0.7 ? "-100%" : "-50%"})`,
                  background: marker.color,
                }}
              >
                {marker.label}
              </span>
            </span>
          </div>
        )}

        {groups.map((g, gi) => (
          <div key={g.title ?? gi} className={gi > 0 ? "mt-7" : "mt-2"}>
            {g.title && (
              <p className="mb-3 flex items-center gap-2 text-[13px] font-semibold tracking-wide text-[#a3a5bb] uppercase">
                <span
                  className="size-2.5 rounded-sm"
                  style={{ background: g.color }}
                />
                {g.title}
              </p>
            )}
            <ul className="space-y-3">
              {(sort ? [...g.rows].sort((a, b) => b.v - a.v) : g.rows).map(
                (r) => {
                  const delay = 300 + i++ * 60;
                  return (
                    <li key={r.label} className={grid}>
                      <span
                        className={`text-[14px] ${r.current ? "font-semibold text-[#f4f5fa]" : "text-[#d3d5e3]"}`}
                      >
                        {r.label}
                      </span>
                      <span className="relative order-3 col-span-2 h-5 sm:order-none sm:col-span-1 sm:h-8">
                        <span className="absolute inset-0 rounded-md bg-[#2e2f3e]" />
                        <span
                          className="fun-growx absolute inset-y-0 left-0 rounded-md"
                          style={{
                            width: `max(4px, ${pct(r.v)})`,
                            background: r.color ?? g.color,
                            transformOrigin: "left",
                            transitionDelay: `${delay}ms`,
                          }}
                        />
                        {marker && (
                          <span
                            className="absolute -inset-y-1.5 -translate-x-1/2 border-l-2 border-dashed border-[#f4f5fa]/85"
                            style={{ left: pct(marker.v) }}
                          />
                        )}
                      </span>
                      <span className="text-right leading-tight tabular-nums">
                        <span className="block text-[16px] font-semibold text-[#f4f5fa]">
                          {r.value}
                        </span>
                        {r.sub && (
                          <span className="block text-[12px] text-[#a3a5bb]">
                            {r.sub}
                          </span>
                        )}
                      </span>
                    </li>
                  );
                },
              )}
            </ul>
          </div>
        ))}
      </div>
    </figure>
  );
}
