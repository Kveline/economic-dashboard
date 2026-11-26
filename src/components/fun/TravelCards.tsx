"use client";

import { useState } from "react";

const TEXT = "#f4f5fa";
const MUTED = "#a3a5bb";
const FAINT = "#9294ae";
const UP = "#338ced";
const DOWN = "#e76624";

const amount = (v: number) => (v >= 1000 ? Math.round(v).toLocaleString("en-AU") : v.toFixed(2));

export type TravelRow = { code: string; place: string; name: string; symbol: string; now: number; then: number };

/** One card per currency: A$100 in that currency today, a year ago, and the difference. */
const AMOUNTS = [100, 500, 1000, 5000];

export function TravelCards({ rows }: { rows: TravelRow[] }) {
  const [aud, setAud] = useState(100);
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <span className="text-[14px]" style={{ color: MUTED }}>
          You have
        </span>
        <div role="radiogroup" aria-label="Amount in Australian dollars" className="inline-grid grid-cols-4 gap-1 rounded-full bg-[#1f202b] p-1">
          {AMOUNTS.map((a) => (
            <button
              key={a}
              type="button"
              role="radio"
              aria-checked={a === aud}
              onClick={() => setAud(a)}
              className={`h-9 rounded-full px-3 text-[13px] font-medium tabular-nums transition-colors sm:px-4 ${a === aud ? "bg-[#f4f5fa] text-[#14151d]" : "text-[#a3a5bb] hover:text-[#f4f5fa]"}`}
            >
              A${a.toLocaleString("en-AU")}
            </button>
          ))}
        </div>
      </div>
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
      {rows.map((r, i) => {
        const nowAmt = aud * r.now;
        const thenAmt = aud * r.then;
        const ch = (r.now / r.then - 1) * 100;
        const more = ch >= 0;
        return (
          <li
            key={r.code}
            className="fun-pop-in rounded-2xl bg-[#2e2f3e] p-3.5 sm:p-4"
            style={{ transitionDelay: `${200 + i * 50}ms` }}
            aria-label={`A$${aud} buys ${r.symbol}${amount(nowAmt)} ${r.name} now, against ${r.symbol}${amount(thenAmt)} a year ago: ${Math.abs(ch).toFixed(1)}% ${more ? "more" : "less"}.`}
          >
            <p className="flex items-baseline justify-between gap-2 text-[12px] sm:text-[13px]" style={{ color: MUTED }}>
              <span className="truncate">{r.place}</span>
              <span className="font-semibold tracking-wide">{r.code}</span>
            </p>
            <p className="mt-2 truncate text-[22px] leading-none font-medium tracking-[-0.03em] tabular-nums sm:text-[28px]" style={{ color: TEXT }}>
              <span className="mr-0.5 text-[15px] font-normal sm:text-[18px]" style={{ color: MUTED }}>
                {r.symbol}
              </span>
              {amount(nowAmt)}
            </p>
            <p className="mt-2 text-[12px] tabular-nums" style={{ color: FAINT }}>
              A year ago {r.symbol}
              {amount(thenAmt)}
            </p>
            <p className="mt-2.5 flex items-center gap-1.5 text-[13px] font-semibold tabular-nums" style={{ color: TEXT }}>
              <span className="size-2 rounded-full" style={{ background: more ? UP : DOWN }} aria-hidden="true" />
              {more ? "↑" : "↓"} {Math.abs(ch).toFixed(1)}% {more ? "more" : "less"}
            </p>
          </li>
        );
      })}
      </ul>
    </div>
  );
}

