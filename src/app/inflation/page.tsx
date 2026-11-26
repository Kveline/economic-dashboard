import type { Metadata } from "next";
import type React from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import { CountUp } from "@/components/fun/CountUp";
import { IndicatorIcon } from "@/components/fun/icons";
import { MoneyNote, type MoneyPoint } from "@/components/fun/MoneyNote";
import { ABOVE, BELOW, INSIDE, CityTiles, ContributionBar, MeasureDots, MonthlyBars, MonthlyChanges, TargetGrid, groupColors, stateOf, type Cell } from "@/components/fun/priceviz";
import { MarkerBars } from "@/components/fun/rateviz";
import { Reveal } from "@/components/fun/Reveal";
import { Chapter, Closing, HeroFact, Legend, StoryFooter, StoryHeader } from "@/components/fun/story";
import { getCpi, getCpiDetail, getToday, type CpiData, type CpiDetailData } from "@/lib/data/indicators";
import { fmtDayShort, fmtMonthLong, inDays } from "@/lib/format";
import { addYears, daysBetween, valueAt, type Point } from "@/lib/series";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "Australia’s inflation · Simple Metrics",
  description: "Australian inflation from the ABS Consumer Price Index: what is driving it, what your money buys, underlying measures, each capital city and every quarter since 1990 against the Reserve Bank’s target.",
};

const PINK = "#f96b75";
const BAND: [number, number] = [2, 3];
const TARGET_FROM = 1993; // the Reserve Bank's 2–3% target dates from 1993

export default async function InflationPage() {
  const [cpi, detail, today] = await Promise.all([getCpi(), getCpiDetail(), getToday()]);

  return (
    <div className={`fun ${jakarta.className} min-h-screen overflow-x-clip bg-[#1c1d27] text-[#f4f5fa] antialiased`} style={{ "--c": PINK } as React.CSSProperties}>
      <a href="#main" className="sr-only z-50 rounded-full bg-[#1ea7fd] px-4 py-2 text-[14px] font-semibold text-[#08213a] focus:not-sr-only focus:fixed focus:top-4 focus:left-4">
        Skip to content
      </a>
      <StoryHeader today={today} current="prices" />
      <main id="main" tabIndex={-1} className="outline-none">
        {cpi.ok ? <Story cpi={cpi.data} detail={detail.ok ? detail.data : undefined} today={today} /> : <Unavailable />}
      </main>
      <StoryFooter
        today={today}
        source={{
          badge: "ABS",
          name: "Australian Bureau of Statistics",
          detail: "Consumer Price Index: monthly and quarterly, by group, measure and capital city",
          href: "https://www.abs.gov.au/statistics/economy/price-indexes-and-inflation",
          publisher: "ABS",
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ helpers */

const pct1 = (v: number) => `${v.toFixed(1)}%`;
const signed = (v: number, d = 1) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(d)}`;
const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
/** "Mar qtr 1990" for quarterly points, "October 2026" for monthly ones. */
const whenOf = (iso: string, monthlyFrom: string) => (iso < monthlyFrom ? `${["Mar", "Jun", "Sep", "Dec"][Math.floor((Number(iso.slice(5, 7)) - 1) / 3)]} qtr ${iso.slice(0, 4)}` : fmtMonthLong(iso));
const firstIn = (pts: Point[], year: number) => pts.find((p) => p.date.startsWith(String(year)));

function Story({ cpi, detail, today }: { cpi: CpiData; detail?: CpiDetailData; today: string }) {
  const { series, monthlyFrom, nextRelease } = cpi;
  const latest = series[series.length - 1];
  const month = detail?.month ?? latest.date;
  const trimmed = detail?.measures.find((m) => m.key === "trimmed");

  return (
    <>
      {/* ---------------------------------------------- hero */}
      <section className="mx-auto flex max-w-[1200px] flex-col items-start justify-center px-4 pt-16 pb-10 sm:min-h-[min(80vh,760px)] sm:px-8 sm:py-20">
        <Reveal>
          <div className="flex items-center gap-3">
            <IndicatorIcon k="cpi" color={PINK} size={44} />
            <p className="leading-tight">
              <span className="block text-[13px] text-[#9294ae]">Measured by the Australian Bureau of Statistics</span>
              <span className="block text-[17px] font-medium">Inflation</span>
            </p>
          </div>
          <h1 className="mt-8 max-w-[18ch] text-[44px] leading-[1.05] font-medium tracking-[-0.04em] sm:text-[84px]">
            Prices are up{" "}
            <span style={{ color: PINK }}>
              <CountUp text={pct1(latest.value)} />
            </span>{" "}
            on a year ago.
          </h1>
        </Reveal>
        {trimmed && (
          <Reveal delay={120}>
            <p className="mt-8 max-w-[32ch] text-[24px] leading-[1.3] tracking-[-0.02em] text-[#9294ae] sm:text-[36px]">
              Leave out the biggest swings and it’s {pct1(trimmed.value)}, {trimmed.value > BAND[1] ? "still above" : trimmed.value < BAND[0] ? "below" : "inside"} the Reserve Bank’s {BAND[0]}–{BAND[1]}% target.
            </p>
          </Reveal>
        )}
        <Reveal delay={200}>
          <dl className="mt-10 grid grid-cols-2 gap-x-4 gap-y-5 sm:flex sm:flex-wrap sm:gap-y-4">
            <HeroFact label="Latest figures" value={fmtMonthLong(latest.date)} />
            <HeroFact label="Reserve Bank target" value={`${BAND[0]}–${BAND[1]}%`} divider />
            {nextRelease && <HeroFact label="Next figures" value={`${fmtDayShort(nextRelease)} · ${inDays(daysBetween(today, nextRelease))}`} divider />}
          </dl>
        </Reveal>
      </section>

      {detail && detail.contributions.length > 1 && <Drivers detail={detail} />}
      {detail && detail.contributions.some((c) => c.annual !== undefined) && <Fastest detail={detail} />}
      <Monthly series={series} monthlyFrom={monthlyFrom} trimmed={detail?.trimmedSeries ?? []} />
      {detail && detail.level.length > 8 && <YourMoney level={detail.level} monthlyFrom={monthlyFrom} />}
      {detail && detail.measures.length > 1 && <Measures detail={detail} />}
      {detail && detail.cities.length > 1 && <Cities detail={detail} />}
      <SinceNinety series={series} monthlyFrom={monthlyFrom} month={month} />

      <Closing current="cpi" />
    </>
  );
}

/* ------------------------------------------------------------------ 1 · drivers */

function Drivers({ detail }: { detail: CpiDetailData }) {
  const { contributions: items, total, month } = detail;
  const [a, b] = items;
  const topShare = Math.round(((a.pts + b.pts) / total) * 100);
  return (
    <Chapter
      k="cpi"
      color={PINK}
      id="drivers"
      n={1}
      name="What’s pushing prices up"
      title={
        <>
          {a.name} and {lc(b.name)} make up <span style={{ color: PINK }}>{topShare}%</span> of it.
        </>
      }
      facts={[
        { label: "Groups pushing prices up", value: `${items.filter((x) => x.pts > 0).length} of ${items.length}` },
        { label: `${a.name} and ${lc(b.name)}`, value: `${(a.pts + b.pts).toFixed(2)} of ${total.toFixed(2)} pts` },
      ]}
      note={`Each group’s share of the annual rate, in percentage points; they add up to ${pct1(total)}. Source: ABS Monthly CPI, contributions to annual change, ${fmtMonthLong(month)}.`}
    >
      <p className="mb-6 text-[16px] font-medium">The {pct1(total)}, split by what people spend on</p>
      <ContributionBar items={items} total={total} accent={PINK} />
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 2 · fastest prices */

function Fastest({ detail }: { detail: CpiDetailData }) {
  const colors = groupColors(detail.contributions);
  const rows = detail.contributions.filter((c): c is { name: string; pts: number; annual: number } => c.annual !== undefined);
  const sorted = [...rows].sort((a, b) => b.annual - a.annual);
  const top = sorted[0];
  const slow = sorted[sorted.length - 1];
  const total = detail.measures.find((m) => m.key === "headline")?.value ?? detail.total;
  const faster = rows.filter((x) => x.annual > total).length;
  return (
    <Chapter
      k="cpi"
      color={PINK}
      id="fastest"
      n={2}
      name="Which prices rose fastest"
      title={
        <>
          {top.name} prices are up <span style={{ color: PINK }}>{pct1(top.annual)}</span>, the fastest of {rows.length} groups.
        </>
      }
      facts={[
        { label: "Faster than overall", value: `${faster} of ${rows.length}` },
        { label: "Fastest vs slowest", value: `${(top.annual - slow.annual).toFixed(1)} pts apart` },
      ]}
      note={`Each group’s own prices against a year earlier. A group can rise fast but count for little if people spend little on it. Source: ABS Monthly CPI, ${fmtMonthLong(detail.month)}.`}
    >
      <p className="mb-2 text-[16px] font-medium">Each group’s prices, against a year earlier</p>
      <MarkerBars
        sort
        label={`Annual price change by group, ${fmtMonthLong(detail.month)}, against all items at ${pct1(total)}: ${sorted.map((x) => `${x.name} ${pct1(x.annual)}`).join(", ")}.`}
        max={Math.ceil(Math.max(...rows.map((x) => x.annual)) + 1)}
        marker={{ v: total, label: `All items ${pct1(total)}`, color: PINK }}
        groups={[{ color: PINK, rows: rows.map((x) => ({ label: x.name, v: x.annual, value: `${signed(x.annual)}%`, color: colors[x.name] })) }]}
      />
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 3 · month by month */

function Monthly({ series, monthlyFrom, trimmed }: { series: Point[]; monthlyFrom: string; trimmed: Point[] }) {
  const monthly = series.filter((p) => p.date >= monthlyFrom);
  if (monthly.length < 3) return null;
  const last = monthly[monthly.length - 1];
  const bars = monthly.map((p) => ({ date: p.date, value: p.value, trimmed: trimmed.find((t) => t.date === p.date)?.value }));
  const changes = monthly.slice(1).map((p, i) => ({ date: p.date, change: Math.round((p.value - monthly[i].value) * 10) / 10 }));
  const lastYear = changes.slice(-12);
  const rose = lastYear.filter((c) => c.change > 0.05).length;
  const fell = lastYear.filter((c) => c.change < -0.05).length;
  const bigUp = changes.reduce((a, c) => (c.change > a.change ? c : a), changes[0]);
  const bigDown = changes.reduce((a, c) => (c.change < a.change ? c : a), changes[0]);
  const yearAgo = valueAt(series, addYears(last.date, -1));
  // Months in a row on the same side of the target, counting back from the latest.
  const side = (v: number) => (v > BAND[1] ? "above" : v < BAND[0] ? "below" : "inside");
  let streak = 0;
  for (let i = monthly.length - 1; i >= 0 && side(monthly[i].value) === side(last.value); i--) streak++;
  const allOfThem = streak === monthly.length;
  // Ten-year average on one reading per quarter, so monthly figures don't count three times.
  const from = addYears(last.date, -10);
  const q = series.filter((p) => p.date > from && (p.date < monthlyFrom || Number(p.date.slice(5, 7)) % 3 === 0 || p === last));
  const avg = q.reduce((acc, p) => acc + p.value, 0) / (q.length || 1);
  const where = side(last.value);
  return (
    <Chapter
      k="cpi"
      color={PINK}
      id="monthly"
      n={3}
      name="Month by month"
      title={
        where === "inside" ? (
          <>
            Inflation has been inside the target for <span style={{ color: PINK }}>{streak} {streak === 1 ? "month" : "months"}</span>.
          </>
        ) : (
          <>
            Inflation has been {where} the target <span style={{ color: PINK }}>{allOfThem ? "every month" : `${streak} months in a row`}</span>
            {allOfThem ? ` since ${fmtMonthLong(monthly[0].date)}` : ""}.
          </>
        )
      }
      facts={[
        ...(yearAgo !== undefined ? [{ label: "Change over 12 months", value: `${signed(last.value - yearAgo)} pts` }] : []),
        { label: `Up / down, last ${lastYear.length} months`, value: `${rose} up · ${fell} down` },
        { label: "Against its 10-year average", value: `${signed(last.value - avg)} pts` },
      ]}
      note={`Monthly figures began in ${fmtMonthLong(monthlyFrom)}; before that the ABS published quarterly. The 10-year average uses one reading a quarter. Source: ABS Monthly CPI, latest ${fmtMonthLong(last.date)}.`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[16px] font-medium">Annual inflation, each month</p>
        <Legend
          items={[
            { label: "Headline", color: "color-mix(in srgb, #f96b75 50%, #2e2f3e)", kind: "box" },
            { label: "Underlying (trimmed mean)", color: "#f4f5fa", kind: "box" },
            { label: `${BAND[0]}–${BAND[1]}% target`, color: "rgba(255,255,255,0.45)", kind: "dash" },
          ]}
        />
      </div>
      <div className="mt-6">
        <MonthlyBars months={bars} band={BAND} accent={PINK} />
      </div>

      <div className="mt-10 border-t border-white/[0.06] pt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <p className="text-[16px] font-medium">Change from the month before, in points</p>
          <Legend
            items={[
              { label: "Rose", color: PINK, kind: "box" },
              { label: "Fell", color: "#c4c6d6", kind: "box" },
            ]}
          />
        </div>
        <div className="mt-6">
          <MonthlyChanges months={changes} accent={PINK} />
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-[#2e2f3e] px-4 py-3">
            <dt className="text-[13px] text-[#a3a5bb]">Biggest rise</dt>
            <dd className="mt-0.5 text-[17px] font-medium tabular-nums">
              {signed(bigUp.change)} pts <span className="text-[13px] font-normal text-[#a3a5bb]">· {fmtMonthLong(bigUp.date)}</span>
            </dd>
          </div>
          <div className="rounded-2xl bg-[#2e2f3e] px-4 py-3">
            <dt className="text-[13px] text-[#a3a5bb]">Biggest fall</dt>
            <dd className="mt-0.5 text-[17px] font-medium tabular-nums">
              {signed(bigDown.change)} pts <span className="text-[13px] font-normal text-[#a3a5bb]">· {fmtMonthLong(bigDown.date)}</span>
            </dd>
          </div>
          <div className="col-span-2 rounded-2xl bg-[#2e2f3e] px-4 py-3 sm:col-span-1">
            <dt className="text-[13px] text-[#a3a5bb]">Latest month</dt>
            <dd className="mt-0.5 text-[17px] font-medium tabular-nums">
              {signed(changes[changes.length - 1].change)} pts <span className="text-[13px] font-normal text-[#a3a5bb]">· {fmtMonthLong(last.date)}</span>
            </dd>
          </div>
        </dl>
      </div>
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 4 · your money */

function YourMoney({ level, monthlyFrom }: { level: Point[]; monthlyFrom: string }) {
  const last = level[level.length - 1];
  const lastYear = Number(last.date.slice(0, 4));
  const tenAgo = valueAt(level, addYears(last.date, -10));
  const rise = (from?: number) => (from ? (last.value / from - 1) * 100 : undefined);
  const picks: MoneyPoint[] = [
    ...[1990, 2000, 2010, 2020]
      .filter((y) => y < lastYear)
      .map((y) => firstIn(level, y))
      .filter((p): p is Point => p !== undefined)
      .map((p) => ({ key: p.date, label: p.date.slice(0, 4), when: whenOf(p.date, monthlyFrom), level: p.value })),
    ...(() => {
      const d = addYears(last.date, -1);
      const v = valueAt(level, d);
      const p = [...level].reverse().find((x) => x.date <= d);
      return v && p ? [{ key: "year", label: "A year ago", when: whenOf(p.date, monthlyFrom), level: v }] : [];
    })(),
  ];
  // The latest point at which prices were half today's level.
  const halfAt = [...level].reverse().find((p) => p.value <= last.value / 2);
  const years0 = (Date.parse(last.date) - Date.parse(level[0].date)) / (365.25 * 86_400_000);
  const yearly = years0 > 1 ? (Math.pow(last.value / level[0].value, 1 / years0) - 1) * 100 : undefined;
  const yearAgoLevel = valueAt(level, addYears(last.date, -1));
  const annualNow = yearAgoLevel ? (last.value / yearAgoLevel - 1) * 100 : 0;
  const doubleIn = annualNow > 0.1 ? Math.log(2) / Math.log(1 + annualNow / 100) : undefined;
  const tenRise = rise(tenAgo);
  return (
    <Chapter
      k="cpi"
      color={PINK}
      id="money"
      n={4}
      name="Your money"
      title={
        tenRise !== undefined ? (
          <>
            Prices are <span style={{ color: PINK }}>{Math.round(tenRise)}%</span> higher than ten years ago.
          </>
        ) : (
          <>What your money buys.</>
        )
      }
      facts={[
        ...(halfAt ? [{ label: "Prices have doubled since", value: whenOf(halfAt.date, monthlyFrom) }] : []),
        ...(yearly !== undefined ? [{ label: `Yearly average since ${level[0].date.slice(0, 4)}`, value: pct1(yearly) }] : []),
        ...(doubleIn ? [{ label: `Doubling time at ${pct1(annualNow)}`, value: `${Math.round(doubleIn)} years` }] : []),
      ]}
      note={`Source: ABS Consumer Price Index, quarterly to September quarter 2025 and monthly since, linked at September 2025; latest ${fmtMonthLong(last.date)}.`}
    >
      <MoneyNote points={picks} now={last.value} nowWhen={fmtMonthLong(last.date)} accent={PINK} />
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 5 · measures */

const MEASURE_NOTES: Record<string, string> = {
  headline: "Everything in the basket",
  trimmed: "Leaves out the biggest rises and falls",
  median: "The price change in the middle",
  exvol: "Leaves out fruit, vegetables and fuel",
  goods: "Things you buy",
  services: "Rent, insurance, repairs and the like",
};

function Measures({ detail }: { detail: CpiDetailData }) {
  const m = Object.fromEntries(detail.measures.map((x) => [x.key, x]));
  const under = m.trimmed ?? m.headline;
  return (
    <Chapter
      k="cpi"
      color={PINK}
      id="measures"
      n={5}
      name="Ways to measure it"
      title={
        <>
          Underlying inflation is <span style={{ color: PINK }}>{pct1(under.value)}</span>.
        </>
      }
      facts={[
        { label: "Measures above the target", value: `${detail.measures.filter((x) => x.value > BAND[1]).length} of ${detail.measures.length}` },
        { label: "Underlying vs target top", value: `${signed(under.value - BAND[1])} pts` },
        ...(m.goods && m.services ? [{ label: "Goods vs services", value: `${signed(m.goods.value - m.services.value)} pts` }] : []),
      ]}
      note={`“Underlying” is the trimmed mean, the Reserve Bank’s main gauge: it leaves out the biggest price rises and falls. Source: ABS Monthly CPI, ${fmtMonthLong(detail.month)}.`}
    >
      <p className="mb-4 text-[16px] font-medium">Annual inflation, measured six ways</p>
      <MeasureDots
        accent={PINK}
        band={BAND}
        rows={detail.measures.map((x) => ({ key: x.key, name: x.name, value: x.value, note: MEASURE_NOTES[x.key], main: x.key === "trimmed" }))}
      />
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 6 · cities */

function Cities({ detail }: { detail: CpiDetailData }) {
  const sorted = [...detail.cities].sort((a, b) => b.value - a.value);
  const hi = sorted[0];
  const lo = sorted[sorted.length - 1];
  const national = detail.measures.find((x) => x.key === "headline")?.value;
  return (
    <Chapter
      k="cpi"
      color={PINK}
      id="cities"
      n={6}
      name="Around the country"
      title={
        <>
          Prices are rising fastest in {hi.name}, <span style={{ color: PINK }}>{pct1(hi.value)}</span>.
        </>
      }
      facts={[
        ...(national !== undefined ? [{ label: `Above Australia’s ${pct1(national)}`, value: `${detail.cities.filter((c) => c.value > national).length} of ${detail.cities.length} cities` }] : []),
        { label: "Fastest vs slowest", value: `${(hi.value - lo.value).toFixed(1)} pts apart` },
      ]}
      note={`Annual change in each capital city’s prices. Source: ABS Monthly CPI by capital city, ${fmtMonthLong(detail.month)}.`}
    >
      <p className="mb-6 text-[16px] font-medium">The eight capitals, roughly where they sit</p>
      <CityTiles cities={detail.cities} national={national} accent={PINK} />
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 7 · since 1990 */

function SinceNinety({ series, monthlyFrom, month }: { series: Point[]; monthlyFrom: string; month: string }) {
  const start = Number(series[0].date.slice(0, 4));
  const firstDecade = Math.floor(start / 10) * 10;
  const lastYear = Number(series[series.length - 1].date.slice(0, 4));
  // One value per quarter: the quarterly figure, or the quarter's latest monthly one.
  const quarterValue = (y: number, q: number) => {
    const end = `${y}-${String(q * 3).padStart(2, "0")}-01`;
    const startM = `${y}-${String(q * 3 - 2).padStart(2, "0")}-01`;
    const inQ = series.filter((p) => p.date >= startM && p.date <= end);
    return inQ.length ? inQ[inQ.length - 1] : undefined;
  };
  const decades: { label: string; cells: Cell[] }[] = [];
  const all: { y: number; q: number; v?: number }[] = [];
  for (let d = firstDecade; d <= lastYear; d += 10) {
    const cells: Cell[] = [];
    for (let y = d; y < d + 10; y++)
      for (let q = 1; q <= 4; q++) {
        const p = y >= start ? quarterValue(y, q) : undefined;
        cells.push({ key: `${y}-${q}`, label: p ? `${p.date < monthlyFrom ? `Q${q}` : fmtMonthLong(p.date).slice(0, 3)} ${y}` : `Q${q} ${y}`, value: p?.value });
        all.push({ y, q, v: p?.value });
      }
    decades.push({ label: `${d}s`, cells });
  }
  const counted = all.filter((x) => x.y >= TARGET_FROM && x.v !== undefined);
  const n = (s: string) => counted.filter((x) => stateOf(x.v, BAND) === s).length;
  const inside = n("inside");
  const nowState = stateOf(counted[counted.length - 1]?.v, BAND);
  let streak = 0;
  for (let i = counted.length - 1; i >= 0 && stateOf(counted[i].v, BAND) === nowState; i--) streak++;
  const word = { above: "above", below: "below", inside: "inside", none: "" }[nowState];

  return (
    <Chapter
      k="cpi"
      color={PINK}
      id="history"
      n={7}
      name={`Since ${start}`}
      title={
        <>
          Inflation was inside the target in <span style={{ color: PINK }}>{Math.round((inside / counted.length) * 100)}%</span> of quarters since {TARGET_FROM}.
        </>
      }
      facts={[
        { label: "Above it", value: `${n("above")} quarters` },
        { label: "Below it", value: `${n("below")} quarters` },
        ...(word ? [{ label: `In a row, ${word} now`, value: `${streak} ${streak === 1 ? "quarter" : "quarters"}` }] : []),
      ]}
      note={`The Reserve Bank has aimed for ${BAND[0]}–${BAND[1]}% since ${TARGET_FROM}. Source: ABS Consumer Price Index, quarterly from ${start}, monthly since ${fmtMonthLong(monthlyFrom)}; latest ${fmtMonthLong(month)}.`}
    >
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[16px] font-medium">Every quarter, one square</p>
        <Legend
          items={[
            { label: `Below ${BAND[0]}%`, color: BELOW, kind: "box" },
            { label: `Inside ${BAND[0]}–${BAND[1]}%`, color: INSIDE, kind: "box" },
            { label: `Above ${BAND[1]}%`, color: ABOVE, kind: "box" },
          ]}
        />
      </div>
      <TargetGrid decades={decades} band={BAND} />
    </Chapter>
  );
}

function Unavailable() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-24 sm:px-8">
      <h1 className="text-[40px] font-medium tracking-[-0.03em]">Inflation figures are unavailable right now.</h1>
      <p className="mt-4 text-[18px] text-[#a3a5bb]">The ABS data couldn’t be loaded. Please try again shortly.</p>
    </div>
  );
}
