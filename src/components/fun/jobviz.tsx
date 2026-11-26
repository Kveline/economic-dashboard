/*
 * Visuals for the jobs page. Each answers one question:
 *  - PeopleGrid: of every 100 adults, who is working, wanting more, looking, or out;
 *  - JobsChange: jobs added or lost each month, full-time and part-time;
 *  - DotHistogram: how often the rate has been at each level, and where today sits.
 * Colours are validated for colour-blind separation on #262735.
 * Text uses text colours; colour only marks the data.
 */

const TEXT = "#f4f5fa";
const MUTED = "#a3a5bb";
const FAINT = "#9294ae";

export const WORKING = "#8f7bff";
export const MORE_HOURS = "#00a888";
export const LOOKING = "#e76624";
export const OUT = "#4b4d66";

/* ------------------------------------------------------------ every 100 adults */

export type PeopleGroup = { key: string; label: string; note: string; share: number; people?: number; color: string };

/** Round shares to whole people that still add up to 100 (largest remainder). */
function toHundred(shares: number[]): number[] {
  const raw = shares.map((s) => Math.max(0, s));
  const sum = raw.reduce((a, b) => a + b, 0) || 1;
  const exact = raw.map((s) => (s / sum) * 100);
  const out = exact.map(Math.floor);
  let left = 100 - out.reduce((a, b) => a + b, 0);
  exact
    .map((e, i) => ({ i, r: e - Math.floor(e) }))
    .sort((a, b) => b.r - a.r)
    .forEach(({ i }) => {
      if (left > 0) {
        out[i]++;
        left--;
      }
    });
  return out;
}

function Person({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 20 28" className="block h-auto w-full" aria-hidden="true">
      <circle cx="10" cy="5.5" r="4.5" fill={color} />
      <path d="M3 27v-7.5a7 7 0 0 1 14 0V27z" fill={color} />
    </svg>
  );
}

/** One group: its figures in a wrapping row, labelled on the left. */
function GroupRow({ g, n, start, millions }: { g: PeopleGroup; n: number; start: number; millions?: (people: number) => string }) {
  return (
    <li className="grid gap-3 py-4 sm:grid-cols-[250px_1fr] sm:items-center sm:gap-8">
      <div>
        <p className="flex items-baseline gap-2">
          <span className="text-[34px] leading-none font-medium tracking-[-0.03em] tabular-nums" style={{ color: g.color === OUT ? "#c4c6d6" : g.color }}>
            {n}
          </span>
          <span className="text-[15px] font-medium" style={{ color: TEXT }}>
            {g.label}
          </span>
        </p>
        <p className="mt-1 text-[13px] leading-snug" style={{ color: MUTED }}>
          {g.note}
          {g.people !== undefined && millions ? <span className="block tabular-nums">{millions(g.people)} people</span> : null}
        </p>
      </div>
      <div className="grid max-w-[340px] grid-cols-[repeat(10,minmax(0,1fr))] gap-x-[5px] gap-y-2 sm:max-w-[760px] sm:grid-cols-[repeat(20,minmax(0,1fr))] sm:gap-x-2 sm:gap-y-2.5" aria-hidden="true">
        {Array.from({ length: n }, (_, i) => (
          <span key={i} className="fun-pop-in block" style={{ transitionDelay: `${150 + (start + i) * 6}ms` }}>
            <Person color={g.color} />
          </span>
        ))}
      </div>
    </li>
  );
}

/** A section heading: name, a slim bar for its share of the 100, and the count. */
function SectionHead({ name, n }: { name: string; n: number }) {
  return (
    <div className="flex items-center gap-4 py-4">
      <span className="shrink-0 text-[16px] font-medium tracking-[-0.01em]" style={{ color: TEXT }}>
        {name}
      </span>
      <span className="h-1.5 min-w-8 flex-1 overflow-hidden rounded-full bg-white/[0.07]" aria-hidden="true">
        <span className="fun-growx block h-full rounded-full bg-white/35" style={{ width: `${n}%`, transformOrigin: "left" }} />
      </span>
      <span className="shrink-0 text-[14px] tabular-nums" style={{ color: MUTED }}>
        <span className="text-[18px] font-semibold" style={{ color: TEXT }}>
          {n}
        </span>{" "}
        of 100
      </span>
    </div>
  );
}

/**
 * 100 adults, one row per group, labelled beside its figures. The first groups
 * are the labour force (`inForce` of them), set apart from those outside it.
 */
export function PeopleGrid({ groups, millions, inForce, title, subtitle }: { groups: PeopleGroup[]; millions?: (people: number) => string; inForce: number; title: string; subtitle?: string }) {
  const counts = toHundred(groups.map((g) => g.share));
  const starts = counts.map((_, i) => counts.slice(0, i).reduce((a, b) => a + b, 0));
  const lfTotal = counts.slice(0, inForce).reduce((a, b) => a + b, 0);
  return (
    <figure aria-label={`Of every 100 adults: ${groups.map((g, i) => `${counts[i]} ${g.label.toLowerCase()}`).join(", ")}.`}>
      <header className="mb-7">
        <h3 className="text-[22px] leading-tight font-medium tracking-[-0.02em] sm:text-[26px]" style={{ color: TEXT }}>
          {title}
        </h3>
        {subtitle && (
          <p className="mt-1.5 text-[14px] sm:text-[15px]" style={{ color: MUTED }}>
            {subtitle}
          </p>
        )}
      </header>
      <div className="rounded-2xl bg-[#2e2f3e]/60 px-4 pb-2 sm:px-6">
        <div className="border-b border-white/[0.06]">
          <SectionHead name="In the labour force" n={lfTotal} />
        </div>
        <ul className="divide-y divide-white/[0.05]">
          {groups.slice(0, inForce).map((g, i) => (
            <GroupRow key={g.key} g={g} n={counts[i]} start={starts[i]} millions={millions} />
          ))}
        </ul>
      </div>
      <div className="mt-3 px-4 sm:px-6">
        <div className="border-b border-white/[0.06]">
          <SectionHead name="Not in the labour force" n={100 - lfTotal} />
        </div>
        <ul>
          {groups.slice(inForce).map((g, j) => {
            const i = inForce + j;
            return <GroupRow key={g.key} g={g} n={counts[i]} start={starts[i]} millions={millions} />;
          })}
        </ul>
      </div>
    </figure>
  );
}

/* ------------------------------------------------------------ jobs added each month */

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const mon = (iso: string) => MON[Number(iso.slice(5, 7)) - 1];
const k = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(Math.round(v)).toLocaleString("en-AU")}k`;

/** Monthly change in employment, stacked: full-time and part-time, each up or down from zero. */
export function JobsChange({ months, colors }: { months: { date: string; full: number; part: number }[]; colors: { full: string; part: string } }) {
  const H = 240;
  const up = (m: { full: number; part: number }) => Math.max(0, m.full) + Math.max(0, m.part);
  const down = (m: { full: number; part: number }) => Math.min(0, m.full) + Math.min(0, m.part);
  const max = Math.max(1, ...months.map(up));
  const min = Math.min(-1, ...months.map(down));
  const span = max - min;
  const zero = (max / span) * 100; // % from the top
  const pct = (v: number) => (Math.abs(v) / span) * 100;
  const last = months.length - 1;
  const newYear = (i: number) => i > 0 && months[i].date.slice(5, 7) === "01";
  return (
    <figure aria-label={`Change in employment each month, in thousands: ${months.map((m) => `${mon(m.date)} ${m.date.slice(0, 4)} full-time ${k(m.full)}, part-time ${k(m.part)}`).join("; ")}.`}>
      <div className="flex gap-2" aria-hidden="true">
        <div className="relative w-10 shrink-0 text-right text-[11px] tabular-nums" style={{ height: H, color: FAINT }}>
          <span className="absolute right-0 -translate-y-1/2" style={{ top: 0 }}>
            {k(max)}
          </span>
          <span className="absolute right-0 -translate-y-1/2" style={{ top: `${zero}%` }}>
            0
          </span>
          <span className="absolute right-0 -translate-y-1/2" style={{ top: "100%" }}>
            {k(min)}
          </span>
        </div>
        <div className="relative flex flex-1 gap-1 sm:gap-1.5" style={{ height: H }}>
          <span className="absolute inset-x-0 border-t border-white/30" style={{ top: `${zero}%` }} />
          {months.map((m, i) => {
            // Stack positives upward from zero and negatives downward, full-time nearest zero.
            const segs: { v: number; c: string }[] = [
              { v: m.full, c: colors.full },
              { v: m.part, c: colors.part },
            ];
            let upAt = 0;
            let downAt = 0;
            return (
              <div key={m.date} className={`relative min-w-0 flex-1 ${newYear(i) ? "ml-1.5 sm:ml-3" : ""}`}>
                {segs.map((sg, si) => {
                  if (Math.abs(sg.v) < 0.05) return null;
                  const h = pct(sg.v);
                  const style =
                    sg.v > 0
                      ? { bottom: `calc(${100 - zero}% + ${upAt}%)`, height: `${h}%` }
                      : { top: `calc(${zero}% + ${downAt}%)`, height: `${h}%` };
                  if (sg.v > 0) upAt += h;
                  else downAt += h;
                  return <span key={si} className="absolute inset-x-0 rounded-[3px]" style={{ ...style, background: sg.c, opacity: i === last ? 1 : 0.85, outline: "2px solid #262735", outlineOffset: -1 }} />;
                })}
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-2 flex gap-1 pl-12 sm:gap-1.5" aria-hidden="true">
        {months.map((m, i) => (
          <span key={m.date} className={`min-w-0 flex-1 text-center text-[10px] leading-tight sm:text-[12px] ${newYear(i) ? "ml-1.5 sm:ml-3" : ""} ${i !== last && (last - i) % 3 ? "invisible" : ""}`} style={{ color: i === last ? TEXT : FAINT }}>
            {mon(m.date)}
            {(i === 0 || newYear(i)) && <span className="block" style={{ color: MUTED }}>{m.date.slice(0, 4)}</span>}
          </span>
        ))}
      </div>
    </figure>
  );
}

/* ------------------------------------------------------------ how often at each level */

/** Months grouped into half-point bands, one dot per `per` months; today's band highlighted. */
export function DotHistogram({
  values,
  now,
  accent,
  per = 12,
  step = 0.5,
  fmt = (v: number) => `${v.toFixed(1)}%`,
  tick = (v: number) => (v % 1 ? null : `${v.toFixed(0)}%`),
  what = "unemployment rate",
}: {
  values: number[];
  now: number;
  accent: string;
  per?: number;
  step?: number;
  /** Formats a band edge or today's value. */
  fmt?: (v: number) => string;
  /** The axis label for a band's lower edge, or null to leave it blank. */
  tick?: (v: number) => string | null;
  /** What is being counted, for screen readers. */
  what?: string;
}) {
  const band = (v: number) => Math.floor(v / step) * step;
  const lo = band(Math.min(...values));
  const hi = band(Math.max(...values));
  const bins: { from: number; n: number }[] = [];
  for (let b = lo; b <= hi + 1e-9; b += step) bins.push({ from: Number(b.toFixed(2)), n: values.filter((v) => Math.abs(band(v) - b) < 1e-9).length });
  const tallest = Math.max(...bins.map((b) => Math.ceil(b.n / per)));
  const nowBin = band(now);
  return (
    <figure aria-label={`Months by ${what}: ${bins.map((b) => `${fmt(b.from)}–${fmt(b.from + step)} ${b.n} months`).join(", ")}. Today ${fmt(now)}.`}>
      <div className="flex items-end gap-[3px] pt-4 sm:gap-1.5" style={{ height: tallest * 18 + 24 }} aria-hidden="true">
        {bins.map((b, i) => {
          const dots = Math.ceil(b.n / per);
          const on = Math.abs(b.from - nowBin) < 1e-9;
          return (
            <div key={b.from} className="relative flex min-w-0 flex-1 flex-col-reverse items-center gap-[3px]">
              {Array.from({ length: dots }, (_, d) => (
                <span key={d} className="fun-pop-in block aspect-square w-full max-w-[14px] rounded-full" style={{ background: on ? accent : "#4b4d66", transitionDelay: `${200 + i * 30 + d * 10}ms` }} />
              ))}
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-[3px] border-t border-white/10 pt-2 sm:gap-1.5" aria-hidden="true">
        {bins.map((b) => (
          <span key={b.from} className={`min-w-0 flex-1 text-center text-[10px] whitespace-nowrap tabular-nums sm:text-[11px] ${tick(b.from) === null ? "invisible" : ""}`} style={{ color: Math.abs(b.from - nowBin) < 1e-9 ? TEXT : FAINT }}>
            {tick(b.from) ?? "·"}
          </span>
        ))}
      </div>
      <p className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px]" style={{ color: MUTED }}>
        <span className="flex items-center gap-2">
          <span className="inline-block size-3 rounded-full" style={{ background: accent }} aria-hidden="true" />
          Today’s band, {fmt(nowBin)}–{fmt(nowBin + step)} <span className="font-semibold tabular-nums" style={{ color: TEXT }}>(now {fmt(now)})</span>
        </span>
        <span className="flex items-center gap-2">
          <span className="inline-block size-3 rounded-full bg-[#4b4d66]" aria-hidden="true" />
          Each dot is {per === 12 ? "a year (12 months)" : `${per} months`}
        </span>
      </p>
    </figure>
  );
}

/* ------------------------------------------------------------ one dot per year */

/** A dot per year on a zoomed scale (not from zero), labelling the first, highest and latest. */
export function YearDots({ years, accent, unit }: { years: { y: string; v: number; partial?: boolean }[]; accent: string; unit: string }) {
  const H = 220;
  // A tidy scale: about five steps of 0.5, 1, 2, 5 or 10.
  const vmin = Math.min(...years.map((x) => x.v));
  const vmax = Math.max(...years.map((x) => x.v));
  const step = [0.5, 1, 2, 5, 10, 20].find((st) => (vmax - vmin + 1) / st <= 5) ?? 20;
  const lo = Math.floor((vmin - step * 0.3) / step) * step;
  const hi = Math.ceil((vmax + step * 0.3) / step) * step;
  const y = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => Number((lo + i * step).toFixed(1)));
  const peak = years.reduce((a, b) => (b.v > a.v ? b : a), years[0]);
  const lastI = years.length - 1;
  const labelled = (i: number) => i === 0 || i === lastI || years[i] === peak;
  return (
    <figure aria-label={`${years.map((x) => `${x.y}${x.partial ? " so far" : ""} ${x.v.toFixed(1)} ${unit}`).join(", ")}.`}>
      <div className="flex gap-2" aria-hidden="true">
        <div className="relative w-8 shrink-0" style={{ height: H }}>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 translate-y-1/2 text-[11px] tabular-nums" style={{ bottom: `${y(t)}%`, color: FAINT }}>
              {t}
            </span>
          ))}
        </div>
        <div className="relative flex flex-1" style={{ height: H }}>
          {ticks.map((t) => (
            <span key={t} className="absolute inset-x-0 border-t border-white/[0.06]" style={{ bottom: `${y(t)}%` }} />
          ))}
          {years.map((x, i) => (
            <div key={x.y} className="relative min-w-0 flex-1">
              <span
                className="fun-pop-in absolute left-1/2 -translate-x-1/2 translate-y-1/2 rounded-full ring-2 ring-[#262735]"
                style={{ bottom: `${y(x.v)}%`, width: i === lastI ? 14 : 10, height: i === lastI ? 14 : 10, background: i === lastI ? accent : `color-mix(in srgb, ${accent} 55%, #2e2f3e)`, transitionDelay: `${200 + i * 25}ms` }}
              />
              {labelled(i) && (
                <span
                  className={`absolute -translate-y-full text-[11px] font-semibold whitespace-nowrap tabular-nums sm:text-[12px] ${i === 0 ? "left-0" : i === lastI ? "right-0" : "left-1/2 -translate-x-1/2"}`}
                  style={{ bottom: `calc(${y(x.v)}% + 12px)`, color: TEXT }}
                >
                  {x.v.toFixed(1)}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex pl-10" aria-hidden="true">
        {years.map((x, i) => (
          <span key={x.y} className="min-w-0 flex-1 text-center text-[10px] tabular-nums sm:text-[12px]" style={{ color: i === lastI ? TEXT : FAINT }}>
            {(Number(x.y) % 5 === 0 && Number(years[lastI].y) - Number(x.y) >= 3) || i === lastI ? `’${x.y.slice(2)}${x.partial ? "*" : ""}` : ""}
          </span>
        ))}
      </div>
    </figure>
  );
}
