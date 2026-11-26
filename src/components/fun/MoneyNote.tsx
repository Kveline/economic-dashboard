"use client";

import { useState } from "react";

export type MoneyPoint = { key: string; label: string; when: string; level: number };

const money = (v: number) => `A$${Math.round(v).toLocaleString("en-AU")}`;
const HATCH = "repeating-linear-gradient(135deg, rgba(255,255,255,0.08) 0 6px, transparent 6px 14px)";

/**
 * What today's A$100 of shopping cost at each point in time, from the CPI
 * level, as one column per moment ending with "now" at A$100. The hatched top
 * of each column is what prices have added since. Selecting a column updates
 * the sentence above it.
 */
export function MoneyNote({ points, now, nowWhen, accent }: { points: MoneyPoint[]; now: number; nowWhen: string; accent: string }) {
  const cols = [...points, { key: "now", label: "Now", when: nowWhen, level: now }];
  const [pick, setPick] = useState(points[Math.min(2, points.length - 1)]?.key ?? "now");
  const sel = cols.find((p) => p.key === pick) ?? cols[0];
  const cost = (p: { level: number }) => (100 * p.level) / now; // then-price of today's A$100 basket
  const isNow = sel.key === "now";

  return (
    <div>
      {/* the selected moment, in words */}
      <div aria-live="polite" className="min-h-[150px] sm:min-h-[120px]">
        {isNow ? (
          <p className="max-w-[30ch] text-[28px] leading-[1.15] font-medium tracking-[-0.02em] sm:text-[40px]">
            Today’s shopping costs <span style={{ color: accent }}>A$100</span>. Pick a year to see what it cost then.
          </p>
        ) : (
          <>
            <p className="max-w-[30ch] text-[28px] leading-[1.15] font-medium tracking-[-0.02em] sm:text-[40px]">
              What costs A$100 now cost <span style={{ color: accent }}>{money(cost(sel))}</span> in {sel.when}.
            </p>
            <p className="mt-3 text-[15px] text-[#a3a5bb] sm:text-[17px]">
              The other way round: A$100 then buys what <span className="font-semibold text-[#f4f5fa] tabular-nums">{money((100 * now) / sel.level)}</span> does in {nowWhen}.
            </p>
          </>
        )}
      </div>

      {/* one column per moment */}
      <div role="radiogroup" aria-label="Pick a point in time" className="mt-8 grid gap-2 sm:gap-4" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}>
        {cols.map((p, i) => {
          const c = cost(p);
          const on = p.key === sel.key;
          return (
            <button
              key={p.key}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`${p.label}: today's A$100 of shopping cost ${money(c)}`}
              onClick={() => setPick(p.key)}
              className="group flex flex-col items-stretch rounded-2xl p-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#1ea7fd]"
            >
              <span className={`text-center text-[14px] font-semibold tabular-nums sm:text-[20px] ${on ? "text-[#f4f5fa]" : "text-[#c4c6d6]"}`}>{money(c)}</span>
              <span className="relative mt-2 block h-[200px] overflow-hidden rounded-xl bg-[#2e2f3e] sm:h-[260px]" aria-hidden="true">
                {/* what prices have added since */}
                <span className="absolute inset-x-0 top-0 transition-[height] duration-500" style={{ height: `${100 - c}%`, backgroundImage: HATCH }} />
                {/* what it cost then */}
                <span
                  className="fun-grow absolute inset-x-0 bottom-0 rounded-t-lg transition-colors duration-300"
                  style={{
                    height: `${c}%`,
                    background: on ? accent : `color-mix(in srgb, ${accent} 34%, #2e2f3e)`,
                    transformOrigin: "bottom",
                    transitionDelay: `${250 + i * 70}ms`,
                  }}
                />
                {!on && <span className="absolute inset-0 rounded-xl ring-1 ring-transparent transition-colors group-hover:ring-white/25" />}
              </span>
              <span className={`mt-2 text-center text-[12px] leading-tight sm:text-[14px] ${on ? "font-semibold text-[#f4f5fa]" : "text-[#a3a5bb]"}`}>{p.label}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-[#a3a5bb]">
        <span className="flex items-center gap-2">
          <span className="size-3 rounded-[3px]" style={{ background: accent }} aria-hidden="true" />
          What today’s A$100 of shopping cost then
        </span>
        <span className="flex items-center gap-2">
          <span className="size-3 rounded-[3px] bg-[#2e2f3e] ring-1 ring-white/15" style={{ backgroundImage: HATCH }} aria-hidden="true" />
          Added by rising prices since
        </span>
      </p>
    </div>
  );
}
