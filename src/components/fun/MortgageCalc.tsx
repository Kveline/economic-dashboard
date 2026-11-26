"use client";

import { useId, useState } from "react";
import { monthly } from "@/lib/mortgage";

export type Baseline = { key: string; label: string; rate: number; when: string };

const LOAN_MIN = 100_000;
const LOAN_MAX = 2_000_000;
const PRESETS = [300_000, 500_000, 750_000, 1_000_000];
const INTEREST = "#e76624";
const PRINCIPAL = "#00a888";

const money = (v: number) => `A$${Math.round(Math.abs(v)).toLocaleString("en-AU")}`;
const big = (v: number) => (Math.abs(v) >= 1_000_000 ? `A$${(Math.abs(v) / 1_000_000).toFixed(2)}m` : `A$${Math.round(Math.abs(v) / 1000)}k`);
const short = (v: number) => (v >= 1_000_000 ? `A$${v / 1_000_000}m` : `A$${v / 1000}k`);

/**
 * What the rate means for a mortgage. Pick a loan size and a moment (an
 * earlier rate or today); one 100-square grid shows where each dollar of the
 * first repayment goes, and the panel beside it gives the repayment, the
 * change against the other moments and the cost over the full term.
 * Everything is the standard 30-year principal-and-interest formula.
 */
export function MortgageCalc({
  rate,
  baselines,
  margin = 0,
  rateNote,
  baseLabel = "Rate",
  when = "",
}: {
  rate: number;
  baselines: Baseline[];
  margin?: number;
  /** Where the rate comes from. */
  rateNote?: string;
  /** Name of the rate used, e.g. "Discounted variable". */
  baseLabel?: string;
  /** When today's rate is from, e.g. "October 2026". */
  when?: string;
}) {
  const [loan, setLoan] = useState(600_000);
  const [pick, setPick] = useState("now");
  const id = useId();

  // Oldest first, today last.
  const rows = [
    ...[...baselines].reverse().map((b) => ({ key: b.key, label: b.label, when: b.when, r: b.rate + margin })),
    { key: "now", label: "Today", when, r: rate + margin },
  ].map((x) => {
    const pay = monthly(loan, x.r);
    const interest = (loan * x.r) / 100 / 12; // first month's interest
    return { ...x, pay, interest, share: Math.round((interest / pay) * 100), total: pay * 360 };
  });
  const sel = rows.find((x) => x.key === pick) ?? rows[rows.length - 1];
  const others = rows.filter((x) => x.key !== sel.key);

  return (
    <div>
      {/* loan size */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <label htmlFor={id} className="leading-tight">
          <span className="block text-[15px] text-[#a3a5bb]">Your loan</span>
          <span className="block text-[32px] font-medium tracking-[-0.02em] tabular-nums">{money(loan)}</span>
        </label>
        <div className="grid w-full grid-cols-4 gap-2 sm:flex sm:w-auto sm:flex-wrap">
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setLoan(p)}
              aria-pressed={loan === p}
              className={`h-9 rounded-full px-2 text-[13px] font-medium transition-colors sm:px-4 ${
                loan === p ? "bg-[#f4f5fa] text-[#14151d]" : "text-[#d7d9e6] ring-1 ring-white/15 hover:bg-white/[0.06]"
              }`}
            >
              {short(p)}
            </button>
          ))}
        </div>
      </div>
      <input
        id={id}
        type="range"
        min={LOAN_MIN}
        max={LOAN_MAX}
        step={10_000}
        value={loan}
        onChange={(e) => setLoan(Number(e.target.value))}
        className="mt-4 h-2 w-full cursor-pointer appearance-none rounded-full bg-[#343546] accent-[#1ea7fd]"
        aria-valuetext={money(loan)}
      />

      <div className="mt-8 grid gap-8 rounded-[24px] sm:bg-[#2e2f3e] sm:p-7 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-10">
        {/* ---- left: the numbers */}
        <div>
          <div role="radiogroup" aria-label="Rate to show" className="grid grid-cols-3 gap-1 rounded-full bg-[#1f202b] p-1 sm:inline-grid">
            {rows.map((x) => (
              <button
                key={x.key}
                type="button"
                role="radio"
                aria-checked={x.key === sel.key}
                onClick={() => setPick(x.key)}
                className={`h-9 rounded-full px-2 text-[12px] font-medium whitespace-nowrap transition-colors sm:px-4 sm:text-[13px] ${
                  x.key === sel.key ? "bg-[#f4f5fa] text-[#14151d]" : "text-[#a3a5bb] hover:text-[#f4f5fa]"
                }`}
              >
                {x.label}
              </button>
            ))}
          </div>

          <p className="mt-6 text-[14px] text-[#a3a5bb]">
            {baseLabel} {sel.r.toFixed(2)}%{sel.when ? ` · ${sel.when}` : ""}
          </p>
          <p className="mt-1 text-[48px] leading-none font-medium tracking-[-0.035em] tabular-nums sm:text-[64px]" aria-live="polite">
            {money(sel.pay)}
            <span className="ml-2 text-[16px] font-normal tracking-normal text-[#a3a5bb]">a month</span>
          </p>

          <dl className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-[#2e2f3e] px-3.5 py-3 sm:bg-[#262735] sm:px-4 sm:py-3.5">
              <dt className="flex items-center gap-2 text-[12px] text-[#a3a5bb] sm:text-[13px]">
                <span className="size-2.5 rounded-[3px]" style={{ background: INTEREST }} aria-hidden="true" />
                Interest<span className="max-sm:hidden"> to the bank</span>
              </dt>
              <dd className="mt-1 text-[26px] leading-tight font-medium tabular-nums">
                {sel.share}¢ <span className="text-[13px] font-normal text-[#a3a5bb] max-sm:hidden">of each A$1</span>
              </dd>
              <dd className="text-[12px] text-[#9294ae] tabular-nums">{money(sel.interest)}<span className="max-sm:hidden"> in month one</span></dd>
            </div>
            <div className="rounded-2xl bg-[#2e2f3e] px-3.5 py-3 sm:bg-[#262735] sm:px-4 sm:py-3.5">
              <dt className="flex items-center gap-2 text-[12px] text-[#a3a5bb] sm:text-[13px]">
                <span className="size-2.5 rounded-[3px]" style={{ background: PRINCIPAL }} aria-hidden="true" />
                <span className="max-sm:hidden">Paying off your loan</span>
                <span className="sm:hidden">Your loan</span>
              </dt>
              <dd className="mt-1 text-[26px] leading-tight font-medium tabular-nums">
                {100 - sel.share}¢ <span className="text-[13px] font-normal text-[#a3a5bb] max-sm:hidden">of each A$1</span>
              </dd>
              <dd className="text-[12px] text-[#9294ae] tabular-nums">{money(sel.pay - sel.interest)}<span className="max-sm:hidden"> in month one</span></dd>
            </div>
          </dl>

          {/* against the other moments */}
          <ul className="mt-6 space-y-2 border-t border-white/[0.07] pt-5">
            {others.map((o) => {
              const diff = Math.round(sel.pay) - Math.round(o.pay);
              return (
                <li key={o.key} className="flex flex-col gap-0.5 text-[14px] sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                  <span className="text-[#a3a5bb]">
                    vs {o.label.toLowerCase()} <span className="text-[12px] text-[#9294ae] tabular-nums">({o.r.toFixed(2)}%)</span>
                  </span>
                  <span className="text-right tabular-nums">
                    <span className="font-semibold text-[#f4f5fa]">
                      {diff === 0 ? "Same" : `${diff > 0 ? "↑ +" : "↓ −"}${money(diff)}`}
                    </span>
                    {diff !== 0 && <span className="text-[#a3a5bb]"> a month · {diff > 0 ? "+" : "−"}{money(diff * 12)} a year</span>}
                  </span>
                </li>
              );
            })}
          </ul>

          {/* the whole loan */}
          <div className="mt-6 border-t border-white/[0.07] pt-5">
            <p className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[14px] text-[#a3a5bb]">Total repaid over 30 years</span>
              <span className="text-[22px] font-medium tabular-nums">{big(sel.total)}</span>
            </p>
            <div className="mt-3 flex h-3 gap-[3px] overflow-hidden rounded-full" aria-hidden="true">
              <span className="h-full rounded-l-full transition-[width] duration-500" style={{ width: `${(loan / sel.total) * 100}%`, background: PRINCIPAL }} />
              <span className="h-full flex-1 rounded-r-full" style={{ background: INTEREST }} />
            </div>
            <p className="mt-2 flex justify-between gap-4 text-[12px] text-[#a3a5bb] tabular-nums">
              <span>{big(loan)} borrowed</span>
              <span>{big(sel.total - loan)} interest</span>
            </p>
          </div>
        </div>

        {/* ---- right: one grid, 100 squares = A$1 of the first repayment */}
        <figure className="mx-auto w-full max-w-[400px] lg:max-w-none" aria-label={`${sel.share} of every 100 cents of the first repayment is interest; ${100 - sel.share} pays off the loan.`}>
          <div className="grid grid-cols-10 gap-[5px]" aria-hidden="true">
            {Array.from({ length: 100 }, (_, i) => (
              <span key={i} className="fun-pop-in block aspect-square" style={{ transitionDelay: `${150 + i * 5}ms` }}>
                <span
                  className="block size-full rounded-[4px]"
                  style={{ background: i < sel.share ? INTEREST : PRINCIPAL, transition: "background-color 350ms ease", transitionDelay: `${(99 - i) * 4}ms` }}
                />
              </span>
            ))}
          </div>
          <figcaption className="mt-4 text-[13px] leading-snug text-[#a3a5bb]">
            Each square is 1¢ of every dollar in your first repayment.{" "}
            <span className="text-[#f4f5fa]">
              {sel.share} go to interest, {100 - sel.share} to your loan.
            </span>
          </figcaption>
        </figure>
      </div>

      <p className="mt-5 text-[12px] leading-relaxed text-[#9294ae]">
        {rateNote ? `${rateNote} ` : ""}A guide based on banks’ average rates; your own bank’s rate and loan terms will differ.
      </p>
    </div>
  );
}
