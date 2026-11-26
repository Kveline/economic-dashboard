import type { Metadata } from "next";
import type React from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import { CountUp } from "@/components/fun/CountUp";
import { DailyMoves, RangeStrips, TravelCards, YearRanges } from "@/components/fun/fxviz";
import { ADDS, DRAGS, Diverging } from "@/components/fun/growthviz";
import { IndicatorIcon } from "@/components/fun/icons";
import { DotHistogram } from "@/components/fun/jobviz";
import { LineChart } from "@/components/fun/LineChart";
import { MonthlyChanges } from "@/components/fun/priceviz";
import { Reveal } from "@/components/fun/Reveal";
import { Chapter, Closing, HeroFact, Legend, StoryFooter, StoryHeader } from "@/components/fun/story";
import { getAudDetail, getToday, type AudDetailData } from "@/lib/data/indicators";
import { fmtDayShort, fmtMonthLong } from "@/lib/format";
import { addYears, valueAt, type Point } from "@/lib/series";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "The Australian dollar · Simple Metrics",
  description: "The Australian dollar from the Reserve Bank’s exchange rates: against every currency, trading partners, travel money, commodity prices, daily moves and the long run.",
};

const MINT = "#5be3c1";
const TRAVEL = ["USD", "EUR", "GBP", "JPY", "NZD", "IDR", "THB", "SGD"];

export default async function DollarPage() {
  const [detail, today] = await Promise.all([getAudDetail(), getToday()]);
  return (
    <div className={`fun ${jakarta.className} min-h-screen overflow-x-clip bg-[#1c1d27] text-[#f4f5fa] antialiased`} style={{ "--c": MINT } as React.CSSProperties}>
      <a href="#main" className="sr-only z-50 rounded-full bg-[#1ea7fd] px-4 py-2 text-[14px] font-semibold text-[#08213a] focus:not-sr-only focus:fixed focus:top-4 focus:left-4">
        Skip to content
      </a>
      <StoryHeader today={today} current="dollar" />
      <main id="main" tabIndex={-1} className="outline-none">
        {detail.ok ? <Story d={detail.data} /> : <Unavailable />}
      </main>
      <StoryFooter
        today={today}
        source={{
          badge: "RBA",
          name: "Reserve Bank of Australia",
          detail: "Exchange rates (F11.1) and the index of commodity prices (I2)",
          href: "https://www.rba.gov.au/statistics/",
          publisher: "RBA",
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
const cents = (v: number) => `${(v * 100).toFixed(1)}`;
const monYY = (iso: string) => `${fmtMonthLong(iso).slice(0, 3)} ${iso.slice(0, 4)}`;
const last = (pts: Point[]) => pts[pts.length - 1];
const yoy = (pts: Point[]) => {
  const now = last(pts);
  const then = now ? valueAt(pts, addYears(now.date, -1)) : undefined;
  return now && then ? (now.value / then - 1) * 100 : undefined;
};
/** Last value of each calendar month. */
const monthEnds = (pts: Point[]) => {
  const out = new Map<string, Point>();
  for (const p of pts) out.set(p.date.slice(0, 7), p);
  return [...out.values()];
};
/** Rebase a series to 100 at its first point on or after `from`. */
const rebase = (pts: Point[], from: string) => {
  const base = pts.find((p) => p.date >= from)?.value;
  return base ? pts.filter((p) => p.date >= from).map((p) => ({ date: p.date, value: (p.value / base) * 100 })) : [];
};

function Story({ d }: { d: AudDetailData }) {
  const now = last(d.usd);
  const twiYr = yoy(d.twi);
  return (
    <>
      {/* ---------------------------------------------- hero */}
      <section className="mx-auto flex max-w-[1200px] flex-col items-start justify-center px-4 pt-16 pb-10 sm:min-h-[min(80vh,760px)] sm:px-8 sm:py-20">
        <Reveal>
          <div className="flex items-center gap-3">
            <IndicatorIcon k="audusd" color={MINT} size={44} />
            <p className="leading-tight">
              <span className="block text-[13px] text-[#9294ae]">Published daily by the Reserve Bank of Australia</span>
              <span className="block text-[17px] font-medium">The Australian dollar</span>
            </p>
          </div>
          <h1 className="mt-8 max-w-[18ch] text-[44px] leading-[1.05] font-medium tracking-[-0.04em] sm:text-[84px]">
            A$1 buys{" "}
            <span style={{ color: MINT }}>
              <CountUp text={`${cents(now.value)}`} />
            </span>{" "}
            US cents.
          </h1>
        </Reveal>
        {twiYr !== undefined && (
          <Reveal delay={120}>
            <p className="mt-8 max-w-[34ch] text-[24px] leading-[1.3] tracking-[-0.02em] text-[#9294ae] sm:text-[36px]">
              Against all our trading partners together, it is {Math.abs(twiYr) < 0.05 ? "unchanged" : `${twiYr > 0 ? "up" : "down"} ${pct1(Math.abs(twiYr))}`} on a year ago.
            </p>
          </Reveal>
        )}
        <Reveal delay={200}>
          <dl className="mt-10 grid grid-cols-2 gap-x-4 gap-y-5 sm:flex sm:flex-wrap sm:gap-y-4">
            <HeroFact label="Latest rate" value={fmtDayShort(now.date)} />
            {last(d.twi) && <HeroFact label="Trade-weighted index" value={last(d.twi).value.toFixed(1)} divider />}
          </dl>
        </Reveal>
      </section>

      <PastYear d={d} />
      <World d={d} />
      <Partners d={d} />
      <Travel d={d} />
      <Monthly d={d} />
      <Years d={d} />
      <Commodities d={d} />
      <Daily d={d} />
      <LongRun d={d} />

      <Closing current="audusd" />
    </>
  );
}

/* ------------------------------------------------------------------ 1 · the past year */

function PastYear({ d }: { d: AudDetailData }) {
  const now = last(d.usd);
  const yearPts = d.usd.filter((p) => p.date >= addYears(now.date, -1));
  if (yearPts.length < 20) return null;
  const at = (iso: string) => [...d.usd].reverse().find((p) => p.date <= iso);
  const back = (days: number) => {
    const t = new Date(now.date);
    t.setUTCDate(t.getUTCDate() - days);
    return t.toISOString().slice(0, 10);
  };
  const steps = [
    { key: "30d", label: "30 days ago", iso: back(30) },
    { key: "3m", label: "3 months ago", iso: back(91) },
    { key: "1y", label: "1 year ago", iso: addYears(now.date, -1) },
    { key: "3y", label: "3 years ago", iso: addYears(now.date, -3) },
    { key: "5y", label: "5 years ago", iso: addYears(now.date, -5) },
    { key: "10y", label: "10 years ago", iso: addYears(now.date, -10) },
  ]
    .map((s) => ({ ...s, p: at(s.iso) }))
    .filter((s): s is typeof s & { p: Point } => s.p !== undefined && s.p.date >= d.usd[0].date);
  const changes = steps.map((s) => ({ key: s.key, name: s.label, sub: `was ${cents(s.p.value)}¢`, value: (now.value / s.p.value - 1) * 100 }));
  const window = (years: number) => {
    const pts = d.usd.filter((p) => p.date >= addYears(now.date, -years));
    const vals = pts.map((p) => p.value);
    return { lo: Math.min(...vals), hi: Math.max(...vals), avg: vals.reduce((a, b) => a + b, 0) / vals.length };
  };
  const y1 = window(1);
  const y10 = window(10);
  const ago = at(addYears(now.date, -1))?.value;
  const thirty = changes.find((c) => c.key === "30d");
  return (
    <Chapter
      k="audusd"
      color={MINT}
      id="past-year"
      n={1}
      name="The past year"
      title={
        thirty ? (
          <>
            The dollar is {thirty.value >= 0 ? "up" : "down"} <span style={{ color: MINT }}>{pct1(Math.abs(thirty.value))}</span> in the past 30 days.
          </>
        ) : (
          <>The past year.</>
        )
      }
      facts={[
        { label: "Off the year’s high", value: `${signed((now.value / y1.hi - 1) * 100)}%` },
        { label: "Above the year’s low", value: `${signed((now.value / y1.lo - 1) * 100)}%` },
      ]}
      note={`A$1 in US cents. Changes compare today’s rate with the rate on each earlier date. Source: RBA exchange rates, ${fmtDayShort(now.date)}.`}
    >
      <p className="mb-6 text-[16px] font-medium">A$1 in US dollars, daily, the past year</p>
      <LineChart label="A$1 in US dollars over the past year" digits={4} unit="" series={[{ key: "usd", label: "A$1 in US$", color: ADDS, points: yearPts }]} />

      <div className="mt-10 border-t border-white/[0.06] pt-8">
        <p className="mb-4 text-[16px] font-medium">How it has moved, change to today</p>
        <Diverging rows={changes} sort={false} labels={["Lower now", "Higher now"]} />
      </div>

      <div className="mt-10 border-t border-white/[0.06] pt-8">
        <p className="mb-5 text-[16px] font-medium">Where today sits</p>
        <RangeStrips
          now={now.value}
          accent={MINT}
          fmt={(v) => `${cents(v)}¢`}
          rows={[
            { key: "1y", title: "Within the 1-year range", ...y1, ago },
            { key: "10y", title: "Within the 10-year range", ...y10, ago },
          ]}
        />
      </div>
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 2 · against the world */

function World({ d }: { d: AudDetailData }) {
  const rows = d.currencies
    .map((c) => ({ key: c.code, name: c.name, badge: c.code, value: yoy(c.series) }))
    .filter((r): r is { key: string; name: string; badge: string; value: number } => r.value !== undefined);
  if (!rows.length) return null;
  const up = rows.filter((r) => r.value > 0);
  const sorted = [...rows].sort((a, b) => b.value - a.value);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  return (
    <Chapter
      k="audusd"
      color={MINT}
      id="world"
      n={2}
      name="Against the world"
      title={
        <>
          The dollar is up against <span style={{ color: MINT }}>{up.length} of {rows.length}</span> currencies on a year ago.
        </>
      }
      facts={[
        { label: `Biggest gain: ${best.name}`, value: `${signed(best.value)}%` },
        { label: `Biggest fall: ${worst.name}`, value: `${signed(worst.value)}%` },
      ]}
      note={`How much more (or less) of each currency A$1 buys than a year earlier. Source: RBA exchange rates (F11.1), ${fmtDayShort(d.date)}.`}
    >
      <p className="mb-4 text-[16px] font-medium">Change in what A$1 buys, on a year ago</p>
      <Diverging rows={rows} />
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 2 · trading partners */

function Partners({ d }: { d: AudDetailData }) {
  const twi = d.twi;
  const now = last(twi);
  if (!now || twi.length < 30) return null;
  const from = twi[0].date;
  const twiIdx = rebase(twi, from);
  const usdIdx = rebase(d.usd, from);
  const sinceStart = (now.value / twi[0].value - 1) * 100;
  const usdStart = d.usd.find((p) => p.date >= from)?.value;
  const usdSince = usdStart ? (last(d.usd).value / usdStart - 1) * 100 : undefined;
  const better = usdSince === undefined || sinceStart >= usdSince;
  const hi = twi.reduce((a, p) => (p.value > a.value ? p : a), twi[0]);
  return (
    <Chapter
      k="audusd"
      color={MINT}
      id="partners"
      n={3}
      name="Our trading partners"
      title={
        <>
          The dollar has done <span style={{ color: MINT }}>{better ? "better" : "worse"}</span> against our trading partners than against the US dollar.
        </>
      }
      facts={[
        { label: `All partners, since ${monYY(from)}`, value: `${signed(sinceStart)}%` },
        ...(usdSince !== undefined ? [{ label: `US dollar, since ${monYY(from)}`, value: `${signed(usdSince)}%` }] : []),
        { label: `High since ${from.slice(0, 4)}`, value: `${now.value === hi.value ? "Now" : `${hi.value.toFixed(1)} · ${monYY(hi.date)}`}` },
      ]}
      note={`The trade-weighted index measures the dollar against a basket of our trading partners’ currencies, weighted by how much we trade with each. It can tell a different story from the US dollar alone. Source: RBA exchange rates (F11.1), daily since ${monYY(from)}.`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[16px] font-medium">Daily, {monYY(from)} = 100</p>
        <Legend
          items={[
            { label: "All trading partners", color: ADDS, kind: "line" },
            { label: "US dollar", color: DRAGS, kind: "line" },
          ]}
        />
      </div>
      <div className="mt-6">
        <LineChart
          label={`The trade-weighted index and the US dollar rate, both set to 100 in ${monYY(from)}`}
          digits={1}
          unit=""
          series={[
            { key: "twi", label: "All trading partners", color: ADDS, points: twiIdx },
            { key: "usd", label: "US dollar", color: DRAGS, points: usdIdx },
          ]}
        />
      </div>
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 3 · travel money */

function Travel({ d }: { d: AudDetailData }) {
  const rows = TRAVEL.map((code) => d.currencies.find((c) => c.code === code))
    .filter((c): c is AudDetailData["currencies"][number] => c !== undefined)
    .map((c) => {
      const now = last(c.series);
      const then = valueAt(c.series, addYears(now.date, -1));
      return then ? { code: c.code, place: c.place, name: c.name, symbol: c.symbol, now: now.value, then } : undefined;
    })
    .filter((r): r is NonNullable<typeof r> => r !== undefined);
  if (!rows.length) return null;
  const more = rows.filter((r) => r.now > r.then);
  const best = [...rows].sort((a, b) => b.now / b.then - a.now / a.then)[0];
  const gain = (best.now / best.then - 1) * 100;
  return (
    <Chapter
      k="audusd"
      color={MINT}
      id="travel"
      n={4}
      name="Your money overseas"
      title={
        <>
          A$100 buys more than a year ago in <span style={{ color: MINT }}>{more.length} of {rows.length}</span> places Australians often visit.
        </>
      }
      facts={[{ label: `Best value now: ${best.place}`, value: `${signed(gain)}% more` }]}
      note={`What A$100 converts to at the RBA’s published rate, before bank or exchange fees, which will reduce what you get. Source: RBA exchange rates (F11.1), ${fmtDayShort(d.date)}.`}
    >
      <p className="mb-5 text-[16px] font-medium">What your Australian dollars get you today</p>
      <TravelCards rows={rows} />
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 4 · month by month */

function Monthly({ d }: { d: AudDetailData }) {
  const months = monthEnds(d.usd);
  const start = Math.max(1, months.length - 24);
  const changes = months.slice(start).map((p, i) => ({ date: p.date, change: (p.value / months[start + i - 1].value - 1) * 100 }));
  if (changes.length < 6) return null;
  const lastYear = changes.slice(-12);
  const up = lastYear.filter((c) => c.change > 0.05).length;
  const down = lastYear.filter((c) => c.change < -0.05).length;
  const best = changes.reduce((a, c) => (c.change > a.change ? c : a), changes[0]);
  const worst = changes.reduce((a, c) => (c.change < a.change ? c : a), changes[0]);
  const latest = changes[changes.length - 1];
  return (
    <Chapter
      k="audusd"
      color={MINT}
      id="monthly"
      n={5}
      name="Month by month"
      title={
        <>
          The dollar rose in <span style={{ color: MINT }}>{up} of the last 12 months</span>.
        </>
      }
      facts={[
        { label: "Fell", value: `${down} months` },
        { label: `${fmtMonthLong(latest.date).split(" ")[0]} so far`, value: `${signed(latest.change)}%` },
      ]}
      note={`Change in A$1 in US dollars from the end of one month to the end of the next; the latest month runs to ${fmtDayShort(d.date)}. Source: RBA exchange rates.`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[16px] font-medium">Change each month, the last 24 months, %</p>
        <Legend
          items={[
            { label: "Rose", color: ADDS, kind: "box" },
            { label: "Fell", color: "#c4c6d6", kind: "box" },
          ]}
        />
      </div>
      <div className="mt-6">
        <MonthlyChanges months={changes} accent={ADDS} />
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-3">
        {[
          { label: "Best month", c: best },
          { label: "Worst month", c: worst },
        ].map((x) => (
          <div key={x.label} className="rounded-2xl bg-[#2e2f3e] px-4 py-3">
            <dt className="text-[13px] text-[#a3a5bb]">{x.label}</dt>
            <dd className="mt-0.5 text-[17px] font-medium tabular-nums">
              {signed(x.c.change)}% <span className="text-[13px] font-normal text-[#a3a5bb]">· {monYY(x.c.date)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 5 · year by year */

function Years({ d }: { d: AudDetailData }) {
  const ys = [...new Set(d.usd.map((p) => p.date.slice(0, 4)))].sort().reverse().slice(0, 11);
  const lastYear = Number(last(d.usd).date.slice(0, 4));
  const rows = ys.map((y, i) => {
    const pts = d.usd.filter((p) => p.date.startsWith(y)).map((p) => p.value);
    const avg = pts.reduce((a, b) => a + b, 0) / pts.length;
    return { y, lo: Math.min(...pts), hi: Math.max(...pts), avg, partial: Number(y) === lastYear && !last(d.usd).date.startsWith(`${y}-12`), i };
  });
  const withChange = rows.map((r, i) => ({ ...r, change: rows[i + 1] ? (r.avg / rows[i + 1].avg - 1) * 100 : undefined })).slice(0, 10);
  if (withChange.length < 3) return null;
  const best = withChange.reduce((a, r) => (r.avg > a.avg ? r : a), withChange[0]);
  const worst = withChange.reduce((a, r) => (r.avg < a.avg ? r : a), withChange[0]);
  const now = withChange[0];
  return (
    <Chapter
      k="audusd"
      color={MINT}
      id="years"
      n={6}
      name="Year by year"
      title={
        <>
          This year the dollar has averaged <span style={{ color: MINT }}>{cents(now.avg)} US cents</span>.
        </>
      }
      facts={[
        { label: "Years above today’s rate", value: `${withChange.filter((r) => r.avg > last(d.usd).value).length} of ${withChange.length}` },
        { label: "Strongest in 10 years", value: `${best.y} · ${cents(best.avg)}¢` },
        { label: "Weakest in 10 years", value: `${worst.y} · ${cents(worst.avg)}¢` },
      ]}
      note={`Each bar runs from the year’s lowest to its highest rate; the dot is the year’s average. Years before 2023 use month-end rates, so their ranges are a little narrower than daily ones would be. Source: RBA exchange rates.`}
    >
      <p className="mb-4 text-[16px] font-medium">US cents per A$1, the last 10 years</p>
      <YearRanges
        rows={withChange}
        now={last(d.usd).value}
        fmt={(v) => `${(v * 100).toFixed(1)}¢`}
        tickFmt={(v) => `${Math.round(v * 100)}¢`}
        unit="US cents per Australian dollar"
      />
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 6 · commodities */

function Commodities({ d }: { d: AudDetailData }) {
  if (d.commodityUsd.length < 24) return null;
  const usdMonthly = monthEnds(d.usd);
  const from = "2010-01-01";
  const comIdx = rebase(d.commodityUsd, from);
  const audIdx = rebase(usdMonthly, from);
  const comYr = yoy(d.commodityUsd);
  const comAudYr = yoy(d.commodityAud);
  const audYr = yoy(d.usd);
  return (
    <Chapter
      k="audusd"
      color={MINT}
      id="commodities"
      n={7}
      name="Commodity prices"
      title={
        comYr !== undefined ? (
          <>
            The prices of our commodity exports are {comYr >= 0 ? "up" : "down"} <span style={{ color: MINT }}>{pct1(Math.abs(comYr))}</span> on a year ago.
          </>
        ) : (
          <>Commodity prices and the dollar.</>
        )
      }
      facts={[
        ...(audYr !== undefined ? [{ label: "The dollar, a year", value: `${signed(audYr)}%` }] : []),
        ...(comAudYr !== undefined ? [{ label: "Commodity prices in A$, a year", value: `${signed(comAudYr)}%` }] : []),
      ]}
      note={`Australia’s exports are mostly commodities such as iron ore, coal and gas, so their prices are one of the big influences on the dollar, though since 2016 the two have often gone separate ways. Both lines are monthly and set to 100 in January 2010. Source: RBA index of commodity prices (I2, in US dollars) and exchange rates (F11.1), ${fmtMonthLong(last(d.commodityUsd).date)}.`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[16px] font-medium">Since 2010, January 2010 = 100</p>
        <Legend
          items={[
            { label: "Commodity prices (US$)", color: ADDS, kind: "line" },
            { label: "A$ in US$", color: DRAGS, kind: "line" },
          ]}
        />
      </div>
      <div className="mt-6">
        <LineChart
          label="Commodity prices in US dollars and the Australian dollar in US dollars, both set to 100 in January 2010"
          digits={1}
          unit=""
          series={[
            { key: "com", label: "Commodity prices", color: ADDS, points: comIdx },
            { key: "aud", label: "A$ in US$", color: DRAGS, points: audIdx },
          ]}
        />
      </div>
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 5 · daily moves */

function Daily({ d }: { d: AudDetailData }) {
  const now = last(d.usd);
  const from = addYears(now.date, -1);
  const daily = d.usd.filter((p) => p.date >= "2023-01-01");
  const changes = daily
    .slice(1)
    .map((p, i) => ({ date: p.date, pct: (p.value / daily[i].value - 1) * 100 }))
    .filter((c) => c.date > from);
  if (changes.length < 20) return null;
  const abs = changes.map((c) => Math.abs(c.pct)).sort((a, b) => a - b);
  const typical = abs[Math.floor(abs.length / 2)];
  const up = changes.reduce((a, c) => (c.pct > a.pct ? c : a), changes[0]);
  const down = changes.reduce((a, c) => (c.pct < a.pct ? c : a), changes[0]);
  const big = changes.filter((c) => Math.abs(c.pct) >= 1).length;
  return (
    <Chapter
      k="audusd"
      color={MINT}
      id="daily"
      n={8}
      name="Day to day"
      title={
        <>
          On a typical day the dollar moves just <span style={{ color: MINT }}>{typical.toFixed(2)}%</span>.
        </>
      }
      facts={[
        { label: "Biggest daily rise", value: `${signed(up.pct, 2)}% · ${fmtDayShort(up.date)}` },
        { label: "Biggest daily fall", value: `${signed(down.pct, 2)}% · ${fmtDayShort(down.date)}` },
        { label: "Days moving 1% or more", value: `${big} of ${changes.length}` },
      ]}
      note={`Each trading day’s change in A$1 in US dollars over the past year; the typical move is the middle one by size. The outlined bar holds the latest day. Source: RBA exchange rates (F11.1), ${fmtDayShort(now.date)}.`}
    >
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[16px] font-medium">Trading days in the past year, by size of move</p>
        <Legend
          items={[
            { label: "Rose", color: ADDS, kind: "box" },
            { label: "Fell", color: DRAGS, kind: "box" },
          ]}
        />
      </div>
      <DailyMoves changes={changes} />
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 6 · since 2010 */

function LongRun({ d }: { d: AudDetailData }) {
  const months = monthEnds(d.usd);
  const now = last(months);
  if (months.length < 24) return null;
  const values = months.map((p) => p.value);
  const lower = values.filter((v) => v < now.value - 1e-9).length;
  const hi = months.reduce((a, p) => (p.value > a.value ? p : a), months[0]);
  const lo = months.reduce((a, p) => (p.value < a.value ? p : a), months[0]);
  const start = months[0].date.slice(0, 4);
  return (
    <Chapter
      k="audusd"
      color={MINT}
      id="history"
      n={9}
      name={`Since ${start}`}
      title={
        <>
          The dollar has been lower than today in <span style={{ color: MINT }}>{Math.round((lower / values.length) * 100)}%</span> of months since {start}.
        </>
      }
      facts={[
        { label: "Highest", value: `${cents(hi.value)}¢ · ${monYY(hi.date)}` },
        { label: "Lowest", value: `${cents(lo.value)}¢ · ${monYY(lo.date)}` },
      ]}
      note={`The rate at the end of each month, ${monYY(months[0].date)} – ${monYY(now.date)}. Source: RBA exchange rates.`}
    >
      <p className="mb-10 text-[16px] font-medium">How often A$1 has been worth each amount in US cents</p>
      <DotHistogram
        values={values}
        now={now.value}
        accent={MINT}
        per={3}
        step={0.02}
        what="value of A$1 in US cents"
        fmt={(v) => `${Math.round(v * 100)}¢`}
        tick={(v) => (Math.round(v * 100) % 10 === 0 ? `${Math.round(v * 100)}¢` : null)}
      />
    </Chapter>
  );
}

function Unavailable() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-24 sm:px-8">
      <h1 className="text-[40px] font-medium tracking-[-0.03em]">Exchange rates are unavailable right now.</h1>
      <p className="mt-4 text-[18px] text-[#a3a5bb]">The Reserve Bank’s data couldn’t be loaded. Please try again shortly.</p>
    </div>
  );
}
