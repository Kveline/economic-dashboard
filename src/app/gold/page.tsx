import type { Metadata } from "next";
import type React from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import { CountUp } from "@/components/fun/CountUp";
import { RangeStrips, YearRanges } from "@/components/fun/fxviz";
import { DRAGS, Diverging, GainBars, Waterfall } from "@/components/fun/growthviz";
import { IndicatorIcon } from "@/components/fun/icons";
import { LineChart } from "@/components/fun/LineChart";
import { MarkerBars } from "@/components/fun/rateviz";
import { Reveal } from "@/components/fun/Reveal";
import { Chapter, Closing, HeroFact, Legend, StoryFooter, StoryHeader } from "@/components/fun/story";
import { GRAMS_PER_TROY_OUNCE } from "@/lib/data/gold";
import { getCashRate, getCpi, getCpiDetail, getDepositRates, getGold, getToday, type GoldData } from "@/lib/data/indicators";
import { fmtDayShort, fmtMonthLong } from "@/lib/format";
import { addYears, valueAt, type Point } from "@/lib/series";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "Gold in Australian dollars · Simple Metrics",
  description: "The gold price in Australian dollars: the past year, how much is gold and how much is the dollar, what A$1,000 of gold became, year by year and distance from the record.",
};

const GOLD = "#e8d39b";
/* Gain and loss: checked for colour-blind separation on the dark card; always paired with ↑/↓ and words. */
const GAIN = "#34c47c";
const LOSS = "#e5484d";

export default async function GoldPage() {
  const [gold, cpi, deposits, cash, cpiAnnual, today] = await Promise.all([getGold(), getCpiDetail(), getDepositRates(), getCashRate(), getCpi(), getToday()]);
  return (
    <div className={`fun ${jakarta.className} min-h-screen overflow-x-clip bg-[#1c1d27] text-[#f4f5fa] antialiased`} style={{ "--c": GOLD } as React.CSSProperties}>
      <a href="#main" className="sr-only z-50 rounded-full bg-[#1ea7fd] px-4 py-2 text-[14px] font-semibold text-[#08213a] focus:not-sr-only focus:fixed focus:top-4 focus:left-4">
        Skip to content
      </a>
      <StoryHeader today={today} current="gold" />
      <main id="main" tabIndex={-1} className="outline-none">
        {gold.ok ? (
          <Story
            g={gold.data}
            cpiLevel={cpi.ok ? cpi.data.level : []}
            savings={deposits.ok ? deposits.data.bonus : []}
            cashRate={cash.ok ? cash.data.series : []}
            inflation={cpiAnnual.ok ? cpiAnnual.data.series : []}
          />
        ) : (
          <Unavailable />
        )}
      </main>
      <StoryFooter
        today={today}
        source={{
          badge: "Au",
          name: "Gold price, converted with RBA exchange rates",
          detail: "Spot gold (gold-api.com, freegoldapi.com, metalpriceapi.com) in A$ using the RBA’s A$/US$ rate · ABS CPI",
          href: "https://gold-api.com",
          publisher: "price providers and the RBA",
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ helpers */

const pct1 = (v: number) => `${v.toFixed(1)}%`;
const signed = (v: number, d = 1) => {
  const r = Number(v.toFixed(d));
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(r).toFixed(d)}`;
};
const aud = (v: number) => `A$${v.toFixed(2)}`;
const aud0 = (v: number) => `A$${Math.round(v).toLocaleString("en-AU")}`;
const monYY = (iso: string) => `${fmtMonthLong(iso).slice(0, 3)} ${iso.slice(0, 4)}`;
const last = (pts: Point[]) => pts[pts.length - 1];
/** The last point on or before a date. */
const at = (pts: Point[], iso: string) => [...pts].reverse().find((p) => p.date <= iso);

function Story({ g, cpiLevel, savings, cashRate, inflation }: { g: GoldData; cpiLevel: Point[]; savings: Point[]; cashRate: Point[]; inflation: Point[] }) {
  const now = last(g.series);
  const usdOz = last(g.usdPerOz);
  const yearAgo = at(g.series, addYears(now.date, -1));
  const yr = yearAgo ? (now.value / yearAgo.value - 1) * 100 : undefined;
  return (
    <>
      {/* ---------------------------------------------- hero */}
      <section className="mx-auto flex max-w-[1200px] flex-col items-start justify-center px-4 pt-16 pb-10 sm:min-h-[min(80vh,760px)] sm:px-8 sm:py-20">
        <Reveal>
          <div className="flex items-center gap-3">
            <IndicatorIcon k="gold" color={GOLD} size={44} />
            <p className="leading-tight">
              <span className="block text-[13px] text-[#9294ae]">The world price, in Australian dollars</span>
              <span className="block text-[17px] font-medium">Gold</span>
            </p>
          </div>
          <h1 className="mt-8 max-w-[18ch] text-[44px] leading-[1.05] font-medium tracking-[-0.04em] sm:text-[84px]">
            Gold is{" "}
            <span style={{ color: GOLD }}>
              <CountUp text={aud(now.value)} />
            </span>{" "}
            a gram.
          </h1>
        </Reveal>
        {yr !== undefined && (
          <Reveal delay={120}>
            <p className="mt-8 max-w-[34ch] text-[24px] leading-[1.3] tracking-[-0.02em] text-[#9294ae] sm:text-[36px]">
              {Math.abs(yr) < 0.05 ? "Unchanged" : `${yr > 0 ? "Up" : "Down"} ${pct1(Math.abs(yr))}`} on a year ago.
            </p>
          </Reveal>
        )}
        <Reveal delay={200}>
          <dl className="mt-10 grid grid-cols-2 gap-x-4 gap-y-5 sm:flex sm:flex-wrap sm:gap-y-4">
            <HeroFact label="Latest price" value={fmtDayShort(now.date)} />
            <HeroFact label="An ounce in A$" value={aud0(now.value * GRAMS_PER_TROY_OUNCE)} divider />
            {usdOz && <HeroFact label="An ounce in US$" value={`US$${Math.round(usdOz.value).toLocaleString("en-AU")}`} divider />}
          </dl>
        </Reveal>
      </section>

      <PastYear g={g} />
      <GoldOrDollar g={g} />
      <Thousand g={g} cpiLevel={cpiLevel} />
      <Savings g={g} cpiLevel={cpiLevel} savings={savings} />
      <Rates g={g} cashRate={cashRate} inflation={inflation} />
      <Years g={g} />
      <FromPeak g={g} />

      <Closing current="gold" />
    </>
  );
}

/** The biggest gap between points in the last `years` years, if longer than ~6 weeks. */
function gapIn(pts: Point[], from: string): { a: string; b: string } | undefined {
  const inRange = pts.filter((p) => p.date >= from);
  let gap: { a: string; b: string; days: number } | undefined;
  for (let i = 1; i < inRange.length; i++) {
    const days = (Date.parse(inRange[i].date) - Date.parse(inRange[i - 1].date)) / 864e5;
    if (days > 45 && (!gap || days > gap.days)) gap = { a: inRange[i - 1].date, b: inRange[i].date, days };
  }
  return gap;
}

/* ------------------------------------------------------------------ 1 · the past year */

function PastYear({ g }: { g: GoldData }) {
  const s = g.series;
  const now = last(s);
  const from = addYears(now.date, -1);
  const yearPts = s.filter((p) => p.date >= from);
  if (yearPts.length < 2) return null;
  const back = (days: number) => new Date(Date.parse(now.date) - days * 864e5).toISOString().slice(0, 10);
  const steps = [
    { key: "30d", label: "30 days ago", iso: back(30) },
    { key: "3m", label: "3 months ago", iso: back(91) },
    { key: "1y", label: "1 year ago", iso: addYears(now.date, -1) },
    { key: "5y", label: "5 years ago", iso: addYears(now.date, -5) },
    { key: "10y", label: "10 years ago", iso: addYears(now.date, -10) },
    { key: "20y", label: "20 years ago", iso: addYears(now.date, -20) },
  ]
    .map((st) => ({ ...st, p: at(s, st.iso) }))
    .filter((st): st is typeof st & { p: Point } => st.p !== undefined);
  const changes = steps.map((st) => ({ key: st.key, name: st.label, sub: `was ${aud(st.p.value)}`, value: (now.value / st.p.value - 1) * 100 }));
  const win = (years: number) => {
    const vals = s.filter((p) => p.date >= addYears(now.date, -years)).map((p) => p.value);
    return { lo: Math.min(...vals), hi: Math.max(...vals), avg: vals.reduce((a, b) => a + b, 0) / vals.length };
  };
  const y1 = win(1);
  const y10 = win(10);
  const ago = at(s, addYears(now.date, -1))?.value;
  const gap = gapIn(s, from);
  const thirty = changes.find((c) => c.key === "30d");
  return (
    <Chapter
      k="gold"
      color={GOLD}
      id="past-year"
      n={1}
      name="The past year"
      title={
        thirty ? (
          <>
            Gold is {thirty.value >= 0 ? "up" : "down"} <span style={{ color: GOLD }}>{pct1(Math.abs(thirty.value))}</span> in the past 30 days.
          </>
        ) : (
          <>The past year.</>
        )
      }
      facts={[
        { label: "Off the year’s high", value: `${signed((now.value / y1.hi - 1) * 100)}%` },
        { label: "Above the year’s low", value: `${signed((now.value / y1.lo - 1) * 100)}%` },
      ]}
      note={`A$ per gram: the US$ price per troy ounce, converted at the RBA’s A$/US$ rate. Changes compare today’s price with the price on each earlier date.${gap ? ` Prices between ${fmtDayShort(gap.a)} and ${fmtDayShort(gap.b)} ${gap.b.slice(0, 4)} aren’t available, so the line jumps across that period.` : ""}`}
    >
      <p className="mb-6 text-[16px] font-medium">A$ per gram, the past year</p>
      <LineChart label="Gold in Australian dollars per gram over the past year" digits={2} unit="" series={[{ key: "gold", label: "A$ per gram", color: DRAGS, points: yearPts }]} />

      <div className="mt-10 border-t border-white/[0.06] pt-8">
        <p className="mb-4 text-[16px] font-medium">How it has moved, change to today</p>
        <Diverging rows={changes} sort={false} labels={["Lower now", "Higher now"]} up={GAIN} down={LOSS} />
      </div>

      <div className="mt-10 border-t border-white/[0.06] pt-8">
        <p className="mb-5 text-[16px] font-medium">Where today sits</p>
        <RangeStrips
          now={now.value}
          accent={GOLD}
          fmt={aud}
          rows={[
            { key: "1y", title: "Within the 1-year range", ...y1, ago },
            { key: "10y", title: "Within the 10-year range", ...y10, ago },
          ]}
        />
      </div>
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 2 · gold or the dollar */

function GoldOrDollar({ g }: { g: GoldData }) {
  const now = last(g.series);
  const then = at(g.series, addYears(now.date, -1));
  const usdNow = at(g.usdPerOz, now.date);
  const usdThen = then ? at(g.usdPerOz, then.date) : undefined;
  if (!then || !usdNow || !usdThen) return null;
  const total = (now.value / then.value - 1) * 100;
  const goldPart = (usdNow.value / usdThen.value - 1) * 100;
  const fxPart = total - goldPart; // the currency's effect, including the small interaction between the two
  const fxNow = valueAt(g.audUsd, now.date);
  const fxThen = valueAt(g.audUsd, then.date);
  const bigger = Math.abs(goldPart) >= Math.abs(fxPart) ? "gold" : "dollar";
  return (
    <Chapter
      k="gold"
      color={GOLD}
      id="gold-or-dollar"
      n={2}
      name="Gold or the dollar?"
      title={
        bigger === "gold" ? (
          <>
            Most of the move came from <span style={{ color: GOLD }}>gold itself</span>, not the dollar.
          </>
        ) : (
          <>
            Most of the move came from <span style={{ color: GOLD }}>the dollar</span>, not gold itself.
          </>
        )
      }
      facts={[
        { label: "Gold in US$, a year", value: `${signed(goldPart)}%` },
        ...(fxNow && fxThen ? [{ label: "A$1 in US cents", value: `${(fxThen * 100).toFixed(1)} → ${(fxNow * 100).toFixed(1)}` }] : []),
      ]}
      note="Gold is priced in US dollars. Its price in Australian dollars moves with that world price and with the exchange rate: a weaker Australian dollar makes gold dearer here, a stronger one makes it cheaper. The dollar’s part includes a small effect from the two moving together."
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[16px] font-medium">Gold’s {signed(total)}% in A$ over the year, split in two</p>
        <Legend
          items={[
            { label: "↑ Pushed the price up", color: GAIN, kind: "box" },
            { label: "↓ Pulled it down", color: LOSS, kind: "box" },
          ]}
        />
      </div>
      <div className="mt-6">
        <Waterfall
          parts={[
            { key: "gold", name: "Gold’s world price (US$)", pts: goldPart },
            { key: "fx", name: "The Australian dollar", pts: fxPart },
          ]}
          total={total}
          totalLabel="Gold in A$"
          up={GAIN}
          down={LOSS}
        />
      </div>
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 3 · A$1,000 of gold */

function Thousand({ g, cpiLevel }: { g: GoldData; cpiLevel: Point[] }) {
  const now = last(g.series);
  const cpiNow = last(cpiLevel);
  const rows = [1, 5, 10, 20]
    .map((y) => {
      const p = at(g.series, addYears(now.date, -y));
      if (!p) return undefined;
      const worth = (1000 * now.value) / p.value;
      const c0 = cpiNow ? at(cpiLevel, addYears(cpiNow.date, -y))?.value : undefined;
      const kept = c0 && cpiNow ? (1000 * cpiNow.value) / c0 : undefined;
      return { y, worth, kept };
    })
    .filter((r): r is { y: number; worth: number; kept: number | undefined } => r !== undefined);
  if (!rows.length) return null;
  const ten = rows.find((r) => r.y === 10) ?? rows[rows.length - 1];
  return (
    <Chapter
      k="gold"
      color={GOLD}
      id="thousand"
      n={3}
      name="A$1,000 of gold"
      title={
        <>
          A$1,000 of gold bought {ten.y} years ago is worth <span style={{ color: GOLD }}>{aud0(ten.worth)}</span> today.
        </>
      }
      facts={[
        { label: `Gold over ${ten.y} years`, value: `×${(ten.worth / 1000).toFixed(1)}` },
        ...(ten.kept !== undefined ? [{ label: `Everyday prices over ${ten.y} years`, value: `×${(ten.kept / 1000).toFixed(2)}` }] : []),
      ]}
      note={`What the gold would be worth at today’s A$ price, before any buying or selling costs. “Beat prices” means the gold grew by more than everyday prices (the Consumer Price Index) over the same time. Source: gold price in A$; ABS CPI${cpiNow ? `, ${fmtMonthLong(cpiNow.date)}` : ""}.`}
    >
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[16px] font-medium">What A$1,000 of gold is worth now</p>
        <Legend
          items={[
            { label: "Money you still have", color: "#6c6e88", kind: "box" },
            { label: "↑ Gain", color: GAIN, kind: "box" },
            { label: "↓ Lost", color: LOSS, kind: "box" },
          ]}
        />
      </div>
      <GainBars
        paid={1000}
        paidLabel="A$1,000 paid"
        max={Math.max(...rows.map((r) => r.worth), 1000) * 1.05}
        colors={{ gain: GAIN, loss: LOSS, kept: "#6c6e88", line: GOLD }}
        rows={rows.map((r) => ({
          key: String(r.y),
          label: `Bought ${r.y} ${r.y === 1 ? "year" : "years"} ago`,
          worth: r.worth,
          value: aud0(r.worth),
          sub: `${r.worth >= 1000 ? "↑" : "↓"} ${aud0(Math.abs(r.worth - 1000))} ${r.worth >= 1000 ? "gain" : "loss"}${r.kept !== undefined ? ` · ${r.worth >= r.kept ? "beat" : "trailed"} prices` : ""}`,
        }))}
      />
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 4 · gold vs a savings account */

const SAVINGS = "#338ced";
/* Periods when cash paid less (orange) or more (blue) than inflation. */
const NEG = "#e76624";
const NEG_SHADE_KEY = "color-mix(in srgb, #e76624 45%, #262735)";

/** Shaded spans for runs of readings below and above zero. */
function bandsOf(pts: Point[]) {
  const out: { from: string; to: string; color: string }[] = [];
  for (let i = 0; i < pts.length; i++) {
    const neg = pts[i].value < 0;
    const to = pts[i + 1]?.date ?? pts[i].date;
    const color = neg ? `color-mix(in srgb, ${NEG} 16%, transparent)` : "transparent";
    const prev = out[out.length - 1];
    if (prev && prev.color === color) prev.to = to;
    else out.push({ from: pts[i].date, to, color });
  }
  return out.filter((b) => b.color !== "transparent");
}
const PRICES = "#6c6e88";

/** A$1,000 left in a savings account from `from` to `to`, earning each month's published rate, compounded monthly. */
function grow(rates: Point[], from: string, to: string): number | undefined {
  if (!rates.length || rates[0].date > from) return undefined;
  let v = 1000;
  const d = new Date(from);
  while (d.toISOString().slice(0, 10) < to) {
    const r = valueAt(rates, d.toISOString().slice(0, 10));
    if (r === undefined) return undefined;
    v *= 1 + r / 100 / 12;
    d.setUTCMonth(d.getUTCMonth() + 1);
  }
  return v;
}

function Savings({ g, cpiLevel, savings }: { g: GoldData; cpiLevel: Point[]; savings: Point[] }) {
  const now = last(g.series);
  const cpiNow = last(cpiLevel);
  const horizons = [1, 5, 10]
    .map((y) => {
      const startIso = addYears(now.date, -y);
      const p = at(g.series, startIso);
      const sav = grow(savings, startIso, now.date);
      const c0 = cpiNow ? at(cpiLevel, addYears(cpiNow.date, -y))?.value : undefined;
      if (!p || sav === undefined) return undefined;
      return { y, gold: (1000 * now.value) / p.value, sav, kept: c0 && cpiNow ? (1000 * cpiNow.value) / c0 : undefined };
    })
    .filter((h): h is { y: number; gold: number; sav: number; kept: number | undefined } => h !== undefined);
  if (!horizons.length) return null;
  const ten = horizons[horizons.length - 1];
  const goldWins = horizons.filter((h) => h.gold > h.sav).length;
  const max = Math.max(...horizons.flatMap((h) => [h.gold, h.sav, h.kept ?? 0])) * 1.05;
  const rateNow = last(savings);
  return (
    <Chapter
      k="gold"
      color={GOLD}
      id="savings"
      n={4}
      name="Gold or the bank?"
      title={
        <>
          Over {ten.y} years, gold turned A$1,000 into <span style={{ color: GOLD }}>{aud0(ten.gold)}</span>; a savings account, {aud0(ten.sav)}.
        </>
      }
      facts={[
        { label: "Gold came out ahead", value: `${goldWins} of ${horizons.length} periods` },
        ...(rateNow ? [{ label: `Savings rate now (${monYY(rateNow.date)})`, value: `${rateNow.value.toFixed(2)}% a year` }] : []),
      ]}
      note={`The savings account earns the banks’ average bonus-savings rate for a A$10,000 balance each month (RBA table F4), compounded monthly, before tax and assuming the bonus conditions are met every month. Gold is valued at today’s A$ price, before buying or selling costs. “Keeping up with prices” follows the Consumer Price Index. Past results don’t predict future ones.`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[16px] font-medium">What A$1,000 became</p>
        <Legend
          items={[
            { label: "Gold", color: GOLD, kind: "box" },
            { label: "Savings account", color: SAVINGS, kind: "box" },
            { label: "Keeping up with prices", color: PRICES, kind: "box" },
          ]}
        />
      </div>
      <MarkerBars
        sort={false}
        label={`What A$1,000 became: ${horizons.map((h) => `over ${h.y} ${h.y === 1 ? "year" : "years"}, gold ${aud0(h.gold)}, savings account ${aud0(h.sav)}${h.kept ? `, keeping up with prices ${aud0(h.kept)}` : ""}`).join("; ")}.`}
        max={max}
        marker={{ v: 1000, label: "A$1,000 put in", color: GOLD }}
        groups={horizons
          .slice()
          .reverse()
          .map((h) => ({
            title: `Over ${h.y} ${h.y === 1 ? "year" : "years"}`,
            color: GOLD,
            rows: [
              { label: "Gold", v: h.gold, value: aud0(h.gold), color: GOLD, current: h.gold >= h.sav },
              { label: "Savings account", v: h.sav, value: aud0(h.sav), color: SAVINGS, current: h.sav > h.gold },
              ...(h.kept !== undefined ? [{ label: "Keeping up with prices", v: h.kept, value: aud0(h.kept), color: PRICES }] : []),
            ],
          }))}
      />
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 5 · gold and interest rates */

function Rates({ g, cashRate, inflation }: { g: GoldData; cashRate: Point[]; inflation: Point[] }) {
  if (!cashRate.length || !inflation.length) return null;
  const start = g.series[0].date;
  // Real cash rate at each inflation reading since gold in A$ begins.
  const real = inflation
    .filter((p) => p.date >= start)
    .map((p) => {
      const c = valueAt(cashRate, p.date);
      return c === undefined ? undefined : { date: p.date, value: c - p.value };
    })
    .filter((p): p is Point => p !== undefined);
  if (real.length < 8) return null;
  // Gold's change over the following year from each reading, where a year has passed.
  const nowDate = last(g.series).date;
  const pairs = real
    .map((r) => {
      const a = at(g.series, r.date);
      const b = at(g.series, addYears(r.date, 1));
      return a && b && addYears(r.date, 1) <= nowDate ? { real: r.value, gold: (b.value / a.value - 1) * 100 } : undefined;
    })
    .filter((x): x is { real: number; gold: number } => x !== undefined);
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
  const below = pairs.filter((x) => x.real < 0);
  const above = pairs.filter((x) => x.real >= 0);
  if (!below.length || !above.length) return null;
  const gBelow = avg(below.map((x) => x.gold));
  const gAbove = avg(above.map((x) => x.gold));
  const nowReal = last(real);
  return (
    <Chapter
      k="gold"
      color={GOLD}
      id="rates"
      n={5}
      name="Gold and interest rates"
      title={
        <>
          Gold did <span style={{ color: GOLD }}>{gBelow > gAbove ? "better" : "worse"}</span> when cash paid less than inflation than when it paid more.
        </>
      }
      facts={[
        { label: "Real cash rate now", value: `${signed(nowReal.value, 2)}%` },
        { label: "Readings below zero", value: `${below.length} of ${pairs.length}` },
      ]}
      note={`The real cash rate is the RBA cash rate minus annual inflation (ABS CPI). For each inflation reading since ${start.slice(0, 4)}, gold’s change is its A$ price over the following year. Gold earns no interest, so it is often expected to do better when cash pays less than inflation. ${gBelow > gAbove ? `In Australian dollars since ${start.slice(0, 4)}, it has.` : `In Australian dollars since ${start.slice(0, 4)}, it hasn’t: other forces, such as the exchange rate and world demand, mattered more.`} These are averages, not rules. Source: RBA cash rate, ABS CPI, gold in A$.`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[16px] font-medium">Cash rate minus inflation, since {start.slice(0, 4)}</p>
        <Legend
          items={[
            { label: "Shaded: cash paid less than inflation", color: NEG_SHADE_KEY, kind: "box" },
          ]}
        />
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-[13px] text-[#a3a5bb]">
        <li>
          <span className="font-semibold text-[#f4f5fa]">Above 0</span>: savings in cash beat rising prices
        </li>
        <li>
          <span className="font-semibold text-[#f4f5fa]">Below 0</span>: rising prices beat cash
        </li>
      </ul>
      <div className="mt-6">
        <LineChart
          label={`The cash rate minus inflation since ${start.slice(0, 4)}, with periods below zero shaded`}
          digits={2}
          bands={bandsOf(real)}
          series={[{ key: "real", label: "Cash rate minus inflation", color: "#f4f5fa", points: real }]}
        />
      </div>

      <div className="mt-10 border-t border-white/[0.06] pt-8">
        <p className="text-[16px] font-medium">What gold did over the next 12 months, on average</p>
        <p className="mt-1 text-[13px] text-[#a3a5bb]">Starting from each reading in the shaded periods above, and in the rest</p>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {[
            { key: "neg", title: "When cash paid less than inflation", g: gBelow, n: below.length, color: NEG },
            { key: "pos", title: "When cash paid more than inflation", g: gAbove, n: above.length, color: "#4b4d66" },
          ].map((x) => {
            const best = x.g === Math.max(gBelow, gAbove);
            return (
              <li key={x.key} className={`rounded-2xl bg-[#2e2f3e] p-5 ${best ? "ring-1 ring-white/25" : ""}`}>
                <p className="flex items-center gap-2 text-[14px] text-[#d3d5e3]">
                  <span className="size-3 rounded-[3px]" style={{ background: x.color }} aria-hidden="true" />
                  {x.title}
                </p>
                <p className="mt-3 text-[40px] leading-none font-medium tracking-[-0.03em] tabular-nums">
                  {x.g >= 0 ? "↑" : "↓"} {signed(x.g)}%
                </p>
                <p className="mt-2 text-[13px] text-[#a3a5bb]">
                  gold’s average change the following year · {x.n} starting points{best ? " · the better of the two" : ""}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 6 · year by year */

function Years({ g }: { g: GoldData }) {
  const now = last(g.series);
  const lastYear = Number(now.date.slice(0, 4));
  const ys = Array.from({ length: 11 }, (_, i) => String(lastYear - i));
  const rows = ys
    .map((y) => {
      const vals = g.series.filter((p) => p.date.startsWith(y)).map((p) => p.value);
      if (!vals.length) return undefined;
      return { y, lo: Math.min(...vals), hi: Math.max(...vals), avg: vals.reduce((a, b) => a + b, 0) / vals.length, partial: y === String(lastYear) };
    })
    .filter((r): r is NonNullable<typeof r> => r !== undefined);
  const withChange = rows.map((r, i) => ({ ...r, change: rows[i + 1] ? (r.avg / rows[i + 1].avg - 1) * 100 : undefined })).slice(0, 10);
  if (withChange.length < 3) return null;
  const rises = withChange.filter((r) => (r.change ?? 0) > 0).length;
  const best = withChange.filter((r) => r.change !== undefined).reduce((a, r) => ((r.change ?? -1e9) > (a.change ?? -1e9) ? r : a), withChange[0]);
  return (
    <Chapter
      k="gold"
      color={GOLD}
      id="years"
      n={6}
      name="Year by year"
      title={
        <>
          Gold’s average price rose in <span style={{ color: GOLD }}>{rises} of the last {withChange.filter((r) => r.change !== undefined).length} years</span>.
        </>
      }
      facts={[{ label: "Biggest yearly rise", value: `${best.y} · ${signed(best.change ?? 0)}%` }]}
      note="Each bar runs from the year’s lowest to its highest price; the dot is the year’s average. Earlier years use monthly prices, so their ranges are a little narrower than daily ones would be."
    >
      <p className="mb-4 text-[16px] font-medium">A$ per gram, the last 10 years</p>
      <YearRanges rows={withChange} now={now.value} step={25} fmt={aud} tickFmt={(v) => `A$${Math.round(v)}`} unit="Australian dollars per gram" up={GAIN} down={LOSS} />
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 7 · distance from the record */

function FromPeak({ g }: { g: GoldData }) {
  const below = belowPeak(g.series);
  const now = last(below);
  const record = g.series.reduce((a, p) => (p.value > a.value ? p : a), g.series[0]);
  const deepest = below.reduce((a, p) => (p.value < a.value ? p : a), below[0]);
  const atRecord = now.value > -0.5;
  return (
    <Chapter
      k="gold"
      color={GOLD}
      id="record"
      n={7}
      name="Against the record"
      title={
        atRecord ? (
          <>
            Gold is at a <span style={{ color: GOLD }}>record high</span> in Australian dollars.
          </>
        ) : (
          <>
            Gold is <span style={{ color: GOLD }}>{pct1(Math.abs(now.value))}</span> below its record of {aud(record.value)}.
          </>
        )
      }
      facts={[
        { label: "Record high", value: `${aud(record.value)} · ${monYY(record.date)}` },
        { label: `Deepest fall since ${g.series[0].date.slice(0, 4)}`, value: `${signed(deepest.value)}% · ${monYY(deepest.date)}` },
      ]}
      note={`How far gold’s A$ price sat below its highest price up to that point. At zero, it was setting a new record. Since ${g.series[0].date.slice(0, 4)}; earlier years use monthly prices.`}
    >
      <p className="mb-6 text-[16px] font-medium">Below the record so far, %</p>
      <LineChart label="How far gold's Australian dollar price was below its record high at each point" digits={1} series={[{ key: "dd", label: "Below record", color: DRAGS, points: below }]} />
    </Chapter>
  );
}

/** Each point's distance below the highest value up to then, in %. */
function belowPeak(pts: Point[]): Point[] {
  const out: Point[] = [];
  let peak = -Infinity;
  for (const p of pts) {
    peak = Math.max(peak, p.value);
    out.push({ date: p.date, value: (p.value / peak - 1) * 100 });
  }
  return out;
}

function Unavailable() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-24 sm:px-8">
      <h1 className="text-[40px] font-medium tracking-[-0.03em]">Gold prices are unavailable right now.</h1>
      <p className="mt-4 text-[18px] text-[#a3a5bb]">The price couldn’t be loaded. Please try again shortly.</p>
    </div>
  );
}
