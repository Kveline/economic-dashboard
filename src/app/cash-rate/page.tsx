import type { Metadata } from "next";
import type React from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Columns } from "@/components/fun/charts";
import { LineChart } from "@/components/fun/LineChart";
import { MortgageCalc, type Baseline } from "@/components/fun/MortgageCalc";
import { CountUp } from "@/components/fun/CountUp";
import { IndicatorIcon } from "@/components/fun/icons";
import { NavLinks } from "@/components/fun/NavLinks";
import { NavShell } from "@/components/fun/NavShell";
import { Reveal } from "@/components/fun/Reveal";
import { MarkerBars } from "@/components/fun/rateviz";
import { upcomingDecisions } from "@/lib/data/calendar";
import { getCashRate, getCpi, getDepositRates, getMortgageRates, getRbaSchedule, getToday, META, type DepositRatesData, type IndicatorKey, type MortgageRatesData } from "@/lib/data/indicators";
import { fmtDay, fmtDayLong, fmtDayShort, fmtMonth, fmtMonthLong, inDays } from "@/lib/format";
import { cyclesOf, gapsOf, median, movesOf, recentLow, sizesOf, timeAtLevels } from "@/lib/cashrate";
import { addYears, daysBetween, toDate, valueAt, type Point } from "@/lib/series";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "Australia’s cash rate · Simple Metrics",
  description: "Australia’s cash rate target, from the Reserve Bank’s record of every change since 1990: cycles, holds, move sizes, history and the meeting calendar.",
};

const BLUE = "#1ea7fd";
/* Chart colours checked for colour-blind separation on the dark card. */
const RISE = "#e76624";
const CUT = "#00a888";
const CASH = "#338ced";
const WEEKDAY_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const OTHERS: { k: IndicatorKey; href: string; color: string }[] = [
  { k: "cpi", href: "/#prices", color: "#f96b75" },
  { k: "unemployment", href: "/#jobs", color: "#8f7bff" },
  { k: "gdp", href: "/#growth", color: "#4fd8f5" },
  { k: "audusd", href: "/#dollar", color: "#5be3c1" },
  { k: "gold", href: "/#gold", color: "#e8d39b" },
];

export default async function CashRatePage() {
  const [result, lending, deposits, cpi, schedule, today] = await Promise.all([getCashRate(), getMortgageRates(), getDepositRates(), getCpi(), getRbaSchedule(), getToday()]);

  return (
    <div className={`fun ${jakarta.className} min-h-screen overflow-x-clip bg-[#1c1d27] text-[#f4f5fa] antialiased`} style={{ "--c": BLUE } as React.CSSProperties}>
      <a href="#main" className="sr-only z-50 rounded-full bg-[#1ea7fd] px-4 py-2 text-[14px] font-semibold text-[#08213a] focus:not-sr-only focus:fixed focus:top-4 focus:left-4">
        Skip to content
      </a>
      <Header today={today} />
      <main id="main" tabIndex={-1} className="outline-none">
        {result.ok ? (
          <Story
            data={result.data}
            lending={lending.ok ? lending.data : undefined}
            deposits={deposits.ok ? deposits.data : undefined}
            inflation={cpi.ok ? cpi.data.series : undefined}
            schedule={schedule.ok ? schedule.data : []}
            today={today}
          />
        ) : (
          <Unavailable />
        )}
      </main>
      <Footer today={today} />
    </div>
  );
}

/* ------------------------------------------------------------------ the story */

type CashData = Extract<Awaited<ReturnType<typeof getCashRate>>, { ok: true }>["data"];

const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][(n % 100 >> 3) ^ 1 && n % 10 < 4 ? n % 10 : 0] ?? "th"}`;
const months = (days: number) => days / 30.44;
const fmtMonths = (days: number) => {
  const m = months(days);
  return m < 1 ? `${Math.round(days)} days` : m < 24 ? `${Math.round(m)} months` : `${(m / 12).toFixed(1)} years`;
};
const pts = (v: number, digits = 2) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(digits)} pts`;
const monYY = (iso: string) => `${fmtMonth(iso).slice(0, 3)} ${iso.slice(0, 4)}`;

function Story({
  data,
  lending,
  deposits,
  inflation,
  schedule,
  today,
}: {
  data: CashData;
  lending?: MortgageRatesData;
  deposits?: DepositRatesData;
  inflation?: Point[];
  /** Board decision dates from the RBA's published schedule; empty if it couldn't be read. */
  schedule: string[];
  today: string;
}) {
  const { series, decisions } = data;
  const current = decisions[decisions.length - 1];
  const moves = movesOf(decisions);
  const last = moves[moves.length - 1];
  const next = upcomingDecisions(schedule, today, 1)[0];
  const thisYear = today.slice(0, 4);
  const movesThisYear = moves.filter((m) => m.date.startsWith(thisYear));
  const firstYear = decisions[0].date.slice(0, 4);
  const lowStart = recentLow(decisions, today);
  const recordSpan = `${monYY(decisions[0].date)} – ${monYY(decisions[decisions.length - 1].date)}`;

  // 1 · cycles
  const cycles = cyclesOf(decisions);
  const cur = cycles[cycles.length - 1];
  const sameDir = cycles.filter((c) => c.dir === cur.dir);
  const rank = [...sameDir].sort((a, b) => Math.abs(b.total) - Math.abs(a.total)).indexOf(cur) + 1;
  const allLine: Point[] = [...series.filter((p) => p.date <= today), { date: today, value: current.rate }];

  // 2 · holds
  const gaps = gapsOf(decisions);
  const medianGap = median(gaps.map((g) => g.days));
  const longest = gaps.reduce((a, b) => (b.days > a.days ? b : a), gaps[0]);
  const waiting = daysBetween(last.date, today);
  const longerThanNow = gaps.filter((g) => g.days > waiting).length;
  const holdBuckets = [
    { key: "1", label: "< 1 mo", lo: 0, hi: 1 },
    { key: "2", label: "1–2 mo", lo: 1, hi: 2 },
    { key: "3", label: "2–3 mo", lo: 2, hi: 3 },
    { key: "6", label: "3–6 mo", lo: 3, hi: 6 },
    { key: "12", label: "6–12 mo", lo: 6, hi: 12 },
    { key: "24", label: "1–2 yrs", lo: 12, hi: 24 },
    { key: "inf", label: "2+ yrs", lo: 24, hi: Infinity },
  ].map((b) => ({ ...b, value: gaps.filter((g) => months(g.days) >= b.lo && months(g.days) < b.hi).length }));
  const waitBucket = holdBuckets.find((b) => months(waiting) >= b.lo && months(waiting) < b.hi)?.key;

  // 3 · sizes
  const sizes = sizesOf(decisions);
  const quarter = sizes.find((x) => x.size === 0.25);
  const quarterShare = quarter ? (quarter.up + quarter.down) / moves.length : 0;
  const maxSize = Math.max(...sizes.flatMap((x) => [x.up, x.down]));

  // 4 · levels
  const levels = timeAtLevels(decisions, today, current.rate);
  const years = (d: number) => d / 365.25;

  // 5 · calendar
  const scheduled = schedule.filter((d) => d >= today);
  const byYear = scheduled.reduce<Record<string, string[]>>((acc, d) => ((acc[d.slice(0, 4)] ??= []).push(d), acc), {});

  return (
    <>
      {/* ---------------------------------------------- hero */}
      <section className="mx-auto flex max-w-[1200px] flex-col items-start justify-center px-4 pt-16 pb-10 sm:min-h-[min(80vh,760px)] sm:px-8 sm:py-20">
        <Reveal>
          <div className="flex items-center gap-3">
            <IndicatorIcon k="cash-rate" color={BLUE} size={44} />
            <p className="leading-tight">
              <span className="block text-[13px] text-[#9294ae]">Set by the Reserve Bank of Australia</span>
              <span className="block text-[17px] font-medium">Interest rates</span>
            </p>
          </div>
          <h1 className="mt-8 max-w-[18ch] text-[44px] leading-[1.05] font-medium tracking-[-0.04em] sm:text-[84px]">
            Australia’s cash rate is{" "}
            <span className="text-[#1ea7fd]">
              <CountUp text={`${current.rate.toFixed(2)}%`} />
            </span>
            .
          </h1>
        </Reveal>
        <Reveal delay={120}>
          <p className="mt-8 max-w-[32ch] text-[24px] leading-[1.3] tracking-[-0.02em] text-[#9294ae] sm:text-[36px]">
            {last.change > 0 ? "Raised" : "Cut"} {Math.abs(last.change).toFixed(2)} points, effective {fmtDay(last.date)}
            {movesThisYear.length > 1 ? `, the ${ordinal(movesThisYear.length)} move this year` : ""}.
          </p>
        </Reveal>
        <Reveal delay={200}>
          <dl className="mt-10 grid grid-cols-2 gap-x-4 gap-y-5 sm:flex sm:flex-wrap sm:gap-y-4">
            <HeroFact label={`Moves in ${thisYear}`} value={`${movesThisYear.filter((m) => m.change > 0).length} up · ${movesThisYear.filter((m) => m.change < 0).length} down`} />
            <HeroFact label="Moves since 1990" value={`${moves.length}`} divider />
            {next && <HeroFact label="Next scheduled meeting" value={`${fmtDayShort(next)} · ${inDays(daysBetween(today, next))}`} divider />}
          </dl>
        </Reveal>
      </section>

      {/* ---------------------------------------------- 1 · cycles */}
      <Chapter
        id="cycles"
        n={1}
        name="Every cycle since 1990"
        title={
          <>
            This is the {ordinal(sameDir.length)} {cur.dir > 0 ? "rising" : "falling"} cycle since {firstYear}.
          </>
        }
        facts={[
          { label: "This cycle so far", value: `${pts(cur.total)} in ${cur.moves} ${cur.moves === 1 ? "move" : "moves"}`, tone: cur.dir > 0 ? "bad" : "good" },
          { label: `Rank among ${sameDir.length} ${cur.dir > 0 ? "rising" : "falling"} cycles`, value: rank === 1 ? "The largest" : rank === sameDir.length ? "The smallest so far" : `${ordinal(rank)} largest` },
          { label: "Started", value: fmtDay(cur.start) },
        ]}
        note={`A cycle is a run of moves in the same direction. Source: RBA cash rate record, ${recordSpan}.`}
      >
        <p className="text-[16px] font-medium">The cash rate since {firstYear}</p>
        <div className="mt-6">
          <LineChart label={`The cash rate from ${firstYear} to today`} series={[{ key: "cash", label: "Cash rate", color: CASH, step: true, points: allLine }]} />
        </div>

        <div className="mt-12 border-t border-white/5 pt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <p className="text-[16px] font-medium">How far each cycle moved, newest first</p>
            <Legend items={[{ label: "↑ Rising", color: RISE, kind: "box" }, { label: "↓ Falling", color: CUT, kind: "box" }]} />
          </div>
          <div className="mt-4">
            <MarkerBars
              sort={false}
              label={`Every cycle since ${firstYear}, newest first: ${[...cycles].reverse().map((c) => `${monYY(c.start)} to ${c === cur ? "now" : monYY(c.end)}, ${c.dir > 0 ? "rising" : "falling"} ${pts(c.total)}`).join("; ")}.`}
              max={Math.max(...cycles.map((c) => Math.abs(c.total)))}
              groups={[
                {
                  color: CASH,
                  rows: [...cycles].reverse().map((c) => ({
                    label: `${monYY(c.start)} – ${c === cur ? "now" : monYY(c.end)}`,
                    v: Math.abs(c.total),
                    value: `${c.dir > 0 ? "↑" : "↓"} ${pts(c.total)}`,
                    sub: `${c.moves} ${c.moves === 1 ? "move" : "moves"}`,
                    color: c.dir > 0 ? RISE : CUT,
                    current: c === cur,
                  })),
                },
              ]}
            />
          </div>
        </div>
      </Chapter>


      {/* ---------------------------------------------- 2 · your mortgage (RBA table F5) */}
      {lending && lending.discounted.length > 1 && (() => {
        const disc = lending.discounted;
        const latest = disc[disc.length - 1];
        const std = lending.standard.at(-1);
        const fix = lending.fixed3.at(-1);
        const cashAt = (iso: string) => valueAt(series, iso) ?? series[0].value;
        // Pass-through since the cash rate's recent low.
        const recentLow = lowStart;
        const discAtLow = disc.find((p) => p.date >= recentLow.date)?.value;
        const cashRise = cashAt(latest.date) - recentLow.rate;
        const discRise = discAtLow !== undefined ? latest.value - discAtLow : undefined;
        const yearAgo = valueAt(disc, addYears(latest.date, -1));
        const baselines: Baseline[] = [
          ...(yearAgo !== undefined ? [{ key: "year", label: "A year earlier", rate: yearAgo, when: fmtMonthLong(addYears(latest.date, -1)) }] : []),
          ...(discAtLow !== undefined ? [{ key: "low", label: `The ${recentLow.date.slice(0, 4)} low`, rate: discAtLow, when: fmtMonthLong(recentLow.date) }] : []),
        ];
        return (
          <Chapter
            id="mortgage"
            n={2}
            name="Your mortgage"
            title={
              discRise !== undefined ? (
                <>
                  Home-loan rates rose <span className="text-[#f96b75]">{discRise.toFixed(2)} points</span> as the cash rate rose {cashRise.toFixed(2)}.
                </>
              ) : (
                <>Banks’ home-loan rates follow the cash rate.</>
              )
            }
            facts={[
              { label: "Discounted variable", value: `${latest.value.toFixed(2)}%` },
              ...(std ? [{ label: "Standard variable", value: `${std.value.toFixed(2)}%` }] : []),
              ...(fix ? [{ label: "3-year fixed", value: `${fix.value.toFixed(2)}%` }] : []),
            ]}
            note={`Source: RBA lending rates (F5), banks’ owner-occupier loans, ${fmtMonthLong(latest.date)}.${last.date > latest.date ? ` The cash rate moved again on ${fmtDay(last.date)}, after this.` : ""}`}
          >
            <div>
              <MortgageCalc
                rate={latest.value}
                baselines={baselines}
                baseLabel="Discounted variable"
                when={fmtMonthLong(latest.date)}
                rateNote={`At ${latest.value.toFixed(2)}%, banks’ average discounted variable rate in ${fmtMonthLong(latest.date)}, over 30 years.`}
              />
            </div>
          </Chapter>
        );
      })()}


      {/* ---------------------------------------------- 3 · savers vs borrowers (RBA F4 + F5) */}
      {lending && deposits && lending.discounted.length > 0 && deposits.bonus.length > 0 && (() => {
        const month = [lending.discounted.at(-1)!.date, deposits.bonus.at(-1)!.date].sort()[0];
        const at = (pts: Point[]) => valueAt(pts, month);
        const cashMonth = valueAt(series, month) ?? current.rate;
        const rows = [
          { label: "Standard variable home loan", v: at(lending.standard), kind: "borrow" as const },
          { label: "3-year fixed home loan", v: at(lending.fixed3), kind: "borrow" as const },
          { label: "Discounted variable home loan", v: at(lending.discounted), kind: "borrow" as const },
          { label: "Bonus savings account", v: at(deposits.bonus), kind: "save" as const },
          { label: "1-year term deposit", v: at(deposits.td1y), kind: "save" as const },
          { label: "Cash rate", v: cashMonth, kind: "cash" as const },
          { label: "Online savings account", v: at(deposits.online), kind: "save" as const },
          { label: "Transaction account", v: at(deposits.transaction), kind: "save" as const },
        ]
          .filter((x): x is { label: string; v: number; kind: "borrow" | "save" | "cash" } => x.v !== undefined)
          .sort((a, b) => b.v - a.v);
        const disc = rows.find((x) => x.label.startsWith("Discounted"))!;
        const bestSave = rows.filter((x) => x.kind === "save").reduce((a, b) => (b.v > a.v ? b : a));
        return (
          <Chapter
            id="savers"
            n={3}
            name="Savers vs borrowers"
            title={
              <>
                Borrowers pay <span className="text-[#e76624]">{disc.v.toFixed(2)}%</span>. Savers earn up to <span className="text-[#00a888]">{bestSave.v.toFixed(2)}%</span>.
              </>
            }
            facts={[
              { label: "Gap between them", value: `${(disc.v - bestSave.v).toFixed(2)} pts` },
              { label: "Cash rate that month", value: `${cashMonth.toFixed(2)}%` },
              { label: "As at", value: fmtMonthLong(month) },
            ]}
            note={`Source: RBA lending rates (F5) and deposit rates (F4), ${fmtMonthLong(month)}. Savings rates are for a A$10,000 balance.`}
          >
            <MarkerBars
              label={`Rates in ${fmtMonthLong(month)}, against the cash rate of ${cashMonth.toFixed(2)}%: ${rows.filter((x) => x.kind !== "cash").map((x) => `${x.label} ${x.v.toFixed(2)}%`).join(", ")}.`}
              max={Math.ceil(Math.max(...rows.map((x) => x.v)) / 2) * 2}
              marker={{ v: cashMonth, label: `Cash rate ${cashMonth.toFixed(2)}%`, color: CASH }}
              groups={[
                { title: "Home loans", color: RISE, kind: "borrow" as const },
                { title: "Savings", color: CUT, kind: "save" as const },
              ].map((g) => ({
                title: g.title,
                color: g.color,
                rows: rows.filter((x) => x.kind === g.kind).map((x) => ({ label: x.label.replace(/ home loan$/, "").replace(/ account$/, ""), v: x.v, value: `${x.v.toFixed(2)}%` })),
              }))}
            />
          </Chapter>
        );
      })()}

      {/* ---------------------------------------------- 4 · who felt the rises */}
      {lending && deposits && lending.discounted.length > 0 && deposits.online.length > 0 && (() => {
        const month = [lending.discounted.at(-1)!.date, deposits.online.at(-1)!.date].sort()[0];
        const lowD = lowStart;
        const cashMove = (valueAt(series, month) ?? current.rate) - lowD.rate;
        const endsOf = (pts: Point[]) => {
          // First monthly figure after the low took effect, and the latest month.
          const from = pts.find((p) => p.date >= lowD.date)?.value;
          const to = valueAt(pts, month);
          return from !== undefined && to !== undefined ? { from, to } : undefined;
        };
        const rows = [
          { label: "Cash rate", e: { from: lowD.rate, to: lowD.rate + cashMove }, color: CASH },
          { label: "Discounted variable loan", e: endsOf(lending.discounted), color: RISE },
          { label: "Standard variable loan", e: endsOf(lending.standard), color: RISE },
          { label: "1-year term deposit", e: endsOf(deposits.td1y), color: CUT },
          { label: "Bonus savings", e: endsOf(deposits.bonus), color: CUT },
          { label: "Online savings", e: endsOf(deposits.online), color: CUT },
        ]
          .filter((x): x is { label: string; e: { from: number; to: number }; color: string } => x.e !== undefined)
          .map((x) => ({ label: x.label, color: x.color, from: x.e.from, to: x.e.to, v: x.e.to - x.e.from }));
        const share = (v: number) => Math.round((v / cashMove) * 100);
        const loanShares = rows.filter((x) => x.color === RISE).map((x) => share(x.v));
        const saveShares = rows.filter((x) => x.color === CUT).map((x) => share(x.v));
        const span = (xs: number[]) => (Math.min(...xs) === Math.max(...xs) ? `${xs[0]}%` : `${Math.min(...xs)}–${Math.max(...xs)}%`);
        return (
          <Chapter
            id="passthrough"
            n={4}
            name="Who felt the rises"
            title={
              loanShares.length && saveShares.length ? (
                <>
                  Home loans passed on <span className="text-[#e76624]">{span(loanShares)}</span> of the rise. Savings, <span className="text-[#00a888]">{span(saveShares)}</span>.
                </>
              ) : (
                <>How the rises flowed through.</>
              )
            }
            facts={[
              { label: "Cash rate rise", value: `${pts(cashMove)}` },
              { label: "Since", value: fmtMonthLong(lowD.date) },
              { label: "To", value: fmtMonthLong(month) },
            ]}
            note={`Source: RBA cash rate record, lending rates (F5) and deposit rates (F4), ${fmtMonthLong(lowD.date)} – ${fmtMonthLong(month)}.`}
          >
            <MarkerBars
              label={`Share of the cash rate's ${pts(cashMove)} rise passed on, ${fmtMonthLong(lowD.date)} to ${fmtMonthLong(month)}: ${rows.slice(1).map((x) => `${x.label} ${share(x.v)}%`).join(", ")}.`}
              max={Math.max(120, Math.ceil(Math.max(...rows.slice(1).map((x) => share(x.v))) / 20) * 20)}
              marker={{ v: 100, label: `Cash rate’s full rise ${pts(cashMove)}`, color: CASH }}
              groups={[
                { title: "Home loans", color: RISE },
                { title: "Savings", color: CUT },
              ].map((g) => ({
                title: g.title,
                color: g.color,
                rows: rows
                  .filter((x) => x.color === g.color)
                  .map((x) => ({ label: x.label.replace(/ loan$/, ""), v: share(x.v), value: `${share(x.v)}%`, sub: `${pts(x.v)}` })),
              }))}
            />
          </Chapter>
        );
      })()}

      {/* ---------------------------------------------- 5 · after inflation (RBA + ABS) */}
      {inflation && inflation.length > 12 && (() => {
        const cpiNow = inflation.at(-1)!;
        const real = current.rate - cpiNow.value;
        const from = inflation.find((p) => p.date >= decisions[0].date)?.date ?? inflation[0].date;
        const infl = inflation.filter((p) => p.date >= from);
        const realPts = infl.map((p) => ({ date: p.date, value: (valueAt(series, p.date) ?? 0) - p.value }));
        // Share of time below zero: each reading counts for as long as it applied (quarterly before 2025, monthly since).
        const span = (i: number) => daysBetween(realPts[i].date, realPts[i + 1]?.date ?? today);
        const totalDays = realPts.reduce((a, _, i) => a + span(i), 0);
        const negShare = realPts.reduce((a, p, i) => a + (p.value < 0 ? span(i) : 0), 0) / totalDays;
        const lastNeg = [...realPts].reverse().find((p) => p.value < 0);
        return (
          <Chapter
            id="real"
            n={5}
            name="After inflation"
            title={
              <>
                After inflation, the cash rate is <span className={real < 0 ? "text-[#e76624]" : "text-[#00a888]"}>{real >= 0 ? "+" : "−"}{Math.abs(real).toFixed(2)}%</span>.
              </>
            }
            facts={[
              { label: "Cash rate", value: `${current.rate.toFixed(2)}%` },
              { label: `Inflation, ${fmtMonthLong(cpiNow.date)}`, value: `${cpiNow.value.toFixed(1)}%` },
              { label: `Below zero since ${from.slice(0, 4)}`, value: `${Math.round(negShare * 100)}% of the time` },
            ]}
            note={`Below zero, prices rise faster than the rate, so borrowing is cheap in real terms. Source: RBA cash rate and ABS Consumer Price Index, ${fmtMonthLong(cpiNow.date)}.${lastNeg && real >= 0 ? ` It was last below zero in ${fmtMonthLong(lastNeg.date)}.` : ""}`}
          >
            <p className="text-[16px] font-medium">Cash rate minus inflation, since {from.slice(0, 4)}</p>
            <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-[13px] text-[#a3a5bb]">
              <li><span className="font-semibold text-[#f4f5fa]">Above 0</span>: the rate beats rising prices</li>
              <li><span className="font-semibold text-[#f4f5fa]">Below 0</span>: prices rise faster than the rate</li>
            </ul>
            <div className="mt-6">
              <LineChart label={`The cash rate minus annual inflation since ${from.slice(0, 4)}`} digits={2} series={[{ key: "real", label: "Cash rate minus inflation", color: CASH, points: realPts }]} />
            </div>
          </Chapter>
        );
      })()}

      {/* ---------------------------------------------- 2 · holds */}
      <Chapter
        id="holds"
        n={6}
        name="How long it stays put"
        title={
          <>
            The rate usually holds for <span className="text-[#1ea7fd]">{fmtMonths(medianGap)}</span> between moves.
          </>
        }
        facts={[
          { label: "Since the last move", value: `${fmtMonths(waiting)} (${fmtDayShort(last.date)})` },
          { label: "Longest hold", value: `${fmtMonths(longest.days)} · ${monYY(longest.from)} – ${monYY(longest.to)}` },
          { label: "Gaps longer than today’s", value: `${longerThanNow} of ${gaps.length}` },
        ]}
        note={`Source: RBA cash rate record, ${recordSpan}.`}
      >
        <p className="text-[16px] font-medium">How many holds lasted this long</p>
        <p className="mt-1 text-[13px] text-[#a3a5bb]">Number of gaps between moves since {firstYear}, by length</p>
        <div className="mt-6">
          <Columns
            data={holdBuckets.map((b) => ({ key: b.key, label: b.label, value: b.value, note: b.key === waitBucket ? "Today" : undefined }))}
            highlight={waitBucket}
            color={BLUE}
            label="Number of gaps between moves, by length"
          />
        </div>
      </Chapter>

      {/* ---------------------------------------------- 3 · sizes */}
      <Chapter
        id="sizes"
        n={7}
        name="How big the moves are"
        title={
          <>
            <span className="text-[#1ea7fd]">{Math.round(quarterShare * 100)}%</span> of moves were a quarter point.
          </>
        }
        facts={[
          { label: "Rises since 1990", value: `${moves.filter((m) => m.change > 0).length}` },
          { label: "Cuts since 1990", value: `${moves.filter((m) => m.change < 0).length}` },
          { label: "Largest single move", value: (() => { const big = moves.reduce((a, b) => (Math.abs(b.change) > Math.abs(a.change) ? b : a)); return `${pts(big.change)} · ${fmtMonth(big.date)}`; })() },
        ]}
        note={`Source: RBA cash rate record, ${recordSpan}.`}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <p className="text-[16px] font-medium">Number of moves by size</p>
          <Legend items={[{ label: "↓ Cuts", color: CUT, kind: "box" }, { label: "↑ Rises", color: RISE, kind: "box" }]} />
        </div>
        <div className="mt-6 grid grid-cols-[1fr_76px_1fr] gap-y-2.5" role="table" aria-label="Number of rises and cuts by size since 1990">
          <span className="pb-1 text-right text-[12px] text-[#9294ae]" role="columnheader">Cuts</span>
          <span className="pb-1 text-center text-[12px] text-[#9294ae]" role="columnheader">Size</span>
          <span className="pb-1 text-[12px] text-[#9294ae]" role="columnheader">Rises</span>
          {sizes.map((x) => (
            <div key={x.size} role="row" className="contents">
              <span role="cell" className="flex items-center justify-end gap-2">
                <span className="text-[13px] font-medium text-[#f4f5fa] tabular-nums">{x.down || ""}</span>
                <span className="fun-growx h-7 rounded-l-md" style={{ width: `${(x.down / maxSize) * 85}%`, background: CUT, transformOrigin: "right" }} aria-hidden="true" />
              </span>
              <span role="cell" className="grid place-items-center text-[14px] font-medium tabular-nums">
                {x.size.toFixed(2)}
              </span>
              <span role="cell" className="flex items-center gap-2">
                <span className="fun-growx h-7 rounded-r-md" style={{ width: `${(x.up / maxSize) * 85}%`, background: RISE, transformOrigin: "left" }} aria-hidden="true" />
                <span className="text-[13px] font-medium text-[#f4f5fa] tabular-nums">{x.up || ""}</span>
              </span>
            </div>
          ))}
        </div>
      </Chapter>

      {/* ---------------------------------------------- 4 · levels */}
      <Chapter
        id="levels"
        n={8}
        name="Where today sits"
        title={
          <>
            The rate has been higher than today <span className="text-[#1ea7fd]">{Math.round(levels.above * 100)}%</span> of the time since {firstYear}.
          </>
        }
        facts={[
          { label: "Time above today’s rate", value: `${years(levels.above * levels.total).toFixed(1)} years` },
          { label: "Time below", value: `${years(levels.below * levels.total).toFixed(1)} years` },
          { label: "Highest", value: `${Math.max(...decisions.map((d) => d.rate)).toFixed(2)}% · ${fmtMonth(decisions.reduce((a, b) => (b.rate > a.rate ? b : a)).date)}` },
        ]}
        note={`Source: RBA cash rate record, ${recordSpan}.`}
      >
        <p className="text-[16px] font-medium">Years spent in each band</p>
        <div className="mt-6">
          <Columns
            data={(() => {
              // One-point bands up to 8%; everything higher (only the early 1990s) in one column.
              const CAP = Math.max(8, Math.floor(current.rate) + 1);
              const band = (r: number) => Math.min(Math.floor(r), CAP);
              return Array.from({ length: CAP + 1 }, (_, b) => {
                const days = levels.rows.filter((r) => band(r.from) === b).reduce((a, r) => a + r.days, 0);
                return { key: String(b), label: b === CAP ? `${b}%+` : `${b}–${b + 1}%`, value: years(days), note: band(current.rate) === b ? `Today ${current.rate.toFixed(2)}%` : undefined };
              });
            })()}
            highlight={String(Math.min(Math.floor(current.rate), Math.max(8, Math.floor(current.rate) + 1)))}
            color={BLUE}
            format={(v) => `${v.toFixed(1)}`}
            label="Years the cash rate spent in each one-point band since 1990"
          />
        </div>
      </Chapter>

      {/* ---------------------------------------------- 5 · calendar */}
      {scheduled.length > 0 && (
        <Chapter
          id="calendar"
          n={9}
          name="Meeting calendar"
          title={
            <>
              <span className="text-[#1ea7fd]">{scheduled.length}</span> Board meetings are scheduled ahead.
            </>
          }
          facts={[
            { label: "Next", value: `${fmtDay(scheduled[0])} · ${inDays(daysBetween(today, scheduled[0]))}` },
            { label: "Meetings a year", value: `${schedule.filter((d) => d.startsWith(thisYear)).length}` },
          ]}
          note={`Source: RBA Board meeting schedule, ${scheduled[0].slice(0, 4)}–${scheduled[scheduled.length - 1].slice(0, 4)}.`}
        >
          <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
            <div className="rounded-2xl bg-[#1ea7fd] p-5 text-[#08213a]">
              <p className="text-[13px] font-medium">Next decision</p>
              <p className="mt-2 text-[44px] leading-none font-semibold tracking-[-0.03em] tabular-nums">{toDate(scheduled[0]).getUTCDate()}</p>
              <p className="mt-1 text-[17px] font-medium">{fmtMonthLong(scheduled[0])}</p>
              <p className="mt-4 text-[14px]">{inDays(daysBetween(today, scheduled[0]))}</p>
            </div>
            <div className="space-y-6">
              {Object.keys(byYear).map((y) => (
                <div key={y}>
                  <p className="text-[15px] font-medium">{y}</p>
                  <ol className="mt-3 grid grid-cols-6 gap-1.5 sm:grid-cols-12" aria-label={`Board meetings in ${y}`}>
                    {Array.from({ length: 12 }, (_, m) => {
                      const iso = `${y}-${String(m + 1).padStart(2, "0")}`;
                      const meeting = schedule.find((d) => d.startsWith(iso));
                      const past = meeting ? meeting < today : `${iso}-31` < today;
                      const isNext = meeting === scheduled[0];
                      return (
                        <li
                          key={m}
                          className={`flex h-[68px] flex-col items-center justify-between rounded-xl py-2 ${isNext ? "bg-[#1ea7fd] text-[#08213a]" : meeting && !past ? "bg-[#2e2f3e]" : "bg-[#2e2f3e]/40"}`}
                        >
                          <span className={`text-[11px] ${isNext ? "font-semibold" : past ? "text-[#6c6e88]" : "text-[#9294ae]"}`}>{["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m]}</span>
                          {meeting ? (
                            <span className={`text-[20px] leading-none font-medium tabular-nums ${past ? "text-[#6c6e88]" : ""}`}>
                              {toDate(meeting).getUTCDate()}
                              <span className="sr-only">
                                {" "}
                                {fmtMonthLong(meeting)}
                                {past ? ", already held" : isNext ? ", next meeting" : ""}
                              </span>
                            </span>
                          ) : (
                            <span className="text-[13px] text-[#4a4c60]" aria-label="No meeting">
                              –
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ))}
            </div>
          </div>
        </Chapter>
      )}

      {/* ---------------------------------------------- closing */}
      <section className="mx-auto flex max-w-[1200px] flex-col items-center px-4 py-20 text-center sm:px-8 sm:py-28">
        <Reveal>
          <h2 className="text-[40px] leading-[1.05] font-medium tracking-[-0.04em] sm:text-[72px]">
            One number down.
            <br />
            <span className="text-[#8a8ca6]">Five more to explore.</span>
          </h2>
        </Reveal>
        <Reveal delay={120}>
          <div className="mx-auto mt-12 flex max-w-[760px] flex-wrap justify-center gap-2.5">
            {OTHERS.map((o) => (
              <Link
                key={o.k}
                href={o.href}
                style={{ "--k": o.color } as React.CSSProperties}
                className="group/link inline-flex items-center gap-2.5 rounded-full px-5 py-3 text-[15px] font-medium text-[#d7d9e6] ring-1 ring-white/15 transition-[background-color,color,box-shadow] duration-300 hover:bg-[color-mix(in_srgb,var(--k)_14%,transparent)] hover:text-white hover:ring-[color-mix(in_srgb,var(--k)_60%,transparent)]"
              >
                <IndicatorIcon k={o.k} color={o.color} size={24} tile={false} />
                {META[o.k].name}
                <span className="text-[var(--k)] transition-transform duration-300 group-hover/link:translate-x-1" aria-hidden="true">
                  →
                </span>
              </Link>
            ))}
          </div>
        </Reveal>
      </section>
    </>
  );
}

function Legend({ items }: { items: { label: string; color: string; kind: "box" | "line" | "dash" }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-[#c4c6d6]">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-2">
          {it.kind === "box" ? (
            <span className="size-3 rounded-[3px]" style={{ background: it.color }} aria-hidden="true" />
          ) : (
            <span className="w-5 border-t-[3px]" style={{ borderColor: it.color, borderStyle: it.kind === "dash" ? "dashed" : "solid" }} aria-hidden="true" />
          )}
          {it.label}
        </li>
      ))}
    </ul>
  );
}

function HeroFact({ label, value, divider = false }: { label: string; value: string; divider?: boolean }) {
  return (
    <div className={`sm:pr-8 ${divider ? "sm:border-l sm:border-white/10 sm:pl-8" : ""}`}>
      <dt className="text-[13px] text-[#9294ae]">{label}</dt>
      <dd className="mt-0.5 text-[17px] leading-snug font-medium sm:text-[20px]">{value}</dd>
    </div>
  );
}

/* ------------------------------------------------------------------ chapter, as on the home page */

type FactItem = { label: string; value: string; tone?: "good" | "bad" };

function Chapter({ id, n, name, title, facts, note, children }: { id: string; n: number; name: string; title: ReactNode; facts: FactItem[]; note: string; children: ReactNode }) {
  return (
    <section id={id} className="mx-auto flex max-w-[1200px] scroll-mt-16 flex-col justify-center px-4 py-14 sm:min-h-[min(90vh,860px)] sm:px-8 sm:py-24">
      <Reveal>
        <div className="flex items-center gap-3">
          <IndicatorIcon k="cash-rate" color={BLUE} size={44} />
          <p className="leading-tight">
            <span className="block text-[13px] text-[#9294ae]">Chapter {n}</span>
            <span className="block text-[17px] font-medium">{name}</span>
          </p>
        </div>
        <h2 className="mt-6 max-w-[18ch] text-[44px] leading-[1.05] font-medium tracking-[-0.04em] sm:text-[76px]">{title}</h2>
      </Reveal>
      <Reveal delay={100}>
        <dl className="mt-8 grid grid-cols-2 gap-x-4 gap-y-5 sm:flex sm:flex-wrap sm:gap-y-4">
          {facts.map((f, i) => (
            <div key={f.label} className={`sm:pr-8 ${i > 0 ? "sm:border-l sm:border-white/10 sm:pl-8" : ""}`}>
              <dt className="text-[13px] text-[#9294ae]">{f.label}</dt>
              <dd className={`mt-0.5 text-[17px] leading-snug font-medium sm:text-[20px] ${f.tone === "bad" ? "text-[#f96b75]" : f.tone === "good" ? "text-[#5be3c1]" : ""}`}>{f.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 max-w-[56ch] text-[17px] leading-relaxed text-[#a3a5bb] sm:text-[18px]">{note}</p>
      </Reveal>
      <Reveal delay={200} className="mt-12">
        <div className="rounded-[28px] bg-[#262735] p-5 sm:rounded-[36px] sm:p-10">{children}</div>
      </Reveal>
    </section>
  );
}

/* ------------------------------------------------------------------ frame */

function Header({ today }: { today: string }) {
  const d = toDate(today);
  const S = "group-data-[scrolled=true]:";
  return (
    <NavShell>
      <div
        className={`mx-auto flex h-20 max-w-[1200px] items-center justify-between gap-3 border-b border-white/[0.08] px-1 transition-[height,max-width,border-radius,background-color,box-shadow,padding,border-color] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] sm:px-2 ${S}h-14 ${S}max-w-[1100px] ${S}rounded-full ${S}border-transparent ${S}bg-[#232430]/[0.88] ${S}pr-2 ${S}pl-2.5 ${S}shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_12px_32px_-12px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.14)] ${S}backdrop-blur-2xl`}
      >
        <Link href="/" aria-label={`Simple Metrics home, ${WEEKDAY_LONG[d.getUTCDay()]} ${fmtDayLong(today)}`} className="flex shrink-0 items-center gap-3 rounded-full pr-2">
          <span className="grid size-12 place-items-center rounded-full bg-white/[0.04] text-[20px] font-medium tracking-[-0.02em] text-[#4ea8ff] tabular-nums ring-1 ring-white/[0.1] transition-[width,height,font-size] duration-500 group-data-[scrolled=true]:size-10 group-data-[scrolled=true]:text-[17px]" aria-hidden="true">
            {d.getUTCDate()}
          </span>
          <span className="hidden text-[14px] leading-[1.25] sm:block" aria-hidden="true">
            {WEEKDAY_LONG[d.getUTCDay()].slice(0, 3)},
            <br />
            {fmtMonthLong(today).split(" ")[0]} <span className="text-[#a8aac0]">{today.slice(0, 4)}</span>
          </span>
        </Link>
        <NavLinks base="/" current="rates" />
        <Link href="/" className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[14px] font-medium text-[#d7d9e6] ring-1 ring-white/15 transition-colors hover:bg-white/[0.06] hover:text-white">
          <span aria-hidden="true">←</span> Overview
        </Link>
      </div>
    </NavShell>
  );
}

function Footer({ today }: { today: string }) {
  return (
    <footer className="mt-10 rounded-t-[40px] bg-[#222330]">
      <div className="mx-auto max-w-[1200px] px-5 pt-12 sm:px-8">
        <p className="text-[13px] font-medium text-[#9294ae]">Data extracted from</p>
        <a
          href="https://www.rba.gov.au/statistics/"
          target="_blank"
          rel="noreferrer"
          className="group mt-4 flex max-w-[420px] items-center gap-4 rounded-2xl bg-[#2a2b3a] p-4 ring-1 ring-white/[0.06] transition-colors hover:bg-[#30313f]"
        >
          <span className="grid h-9 min-w-9 place-items-center rounded-full bg-[#1ea7fd]/15 px-2 text-[11px] font-bold tracking-wide text-[#1ea7fd]" aria-hidden="true">
            RBA
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium">Reserve Bank of Australia</span>
            <span className="block text-[13px] text-[#a3a5bb]">Cash rate, Board schedule, lending (F5) and deposit (F4) rates · ABS inflation</span>
          </span>
          <span className="text-[#9294ae] group-hover:text-white" aria-hidden="true">
            ↗
          </span>
          <span className="sr-only">(opens in a new tab)</span>
        </a>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 py-6 text-[13px] text-[#9294ae]">
          <span>Public data from the RBA · Not financial advice</span>
          <span>Simple Metrics · {today.slice(0, 4)}</span>
        </div>
      </div>
    </footer>
  );
}

function Unavailable() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-24 sm:px-8">
      <h1 className="text-[40px] font-medium tracking-[-0.03em]">The cash rate is unavailable right now.</h1>
      <p className="mt-4 text-[18px] text-[#a3a5bb]">The Reserve Bank’s data couldn’t be loaded. Please try again shortly.</p>
    </div>
  );
}
