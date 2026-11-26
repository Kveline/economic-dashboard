import type { Metadata } from "next";
import type React from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import { CountUp } from "@/components/fun/CountUp";
import { ADDS, DRAGS, Diverging, PER_PERSON, PairedColumns, SplitBar, Treemap, Waterfall } from "@/components/fun/growthviz";
import { IndicatorIcon } from "@/components/fun/icons";
import { YearDots } from "@/components/fun/jobviz";
import { LineChart } from "@/components/fun/LineChart";
import { CityTiles, MonthlyChanges, TargetGrid, stateOf, type Cell } from "@/components/fun/priceviz";
import { Reveal } from "@/components/fun/Reveal";
import { Chapter, Closing, HeroFact, Legend, StoryFooter, StoryHeader } from "@/components/fun/story";
import { getGdp, getGdpDetail, getToday, type GdpData, type GdpDetailData } from "@/lib/data/indicators";
import { fmtDayShort, fmtMonthLong, inDays } from "@/lib/format";
import { addYears, daysBetween, valueAt, type Point } from "@/lib/series";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "Australia’s economic growth · Simple Metrics",
  description: "Australia’s GDP from the ABS National Accounts: what drove the latest quarter, growth per person, industries, states, household saving and productivity.",
};

const CYAN = "#4fd8f5";
const STATE_CAPITAL: Record<string, string> = { NSW: "Sydney", Vic: "Melbourne", Qld: "Brisbane", SA: "Adelaide", WA: "Perth", Tas: "Hobart", NT: "Darwin", ACT: "Canberra" };

export default async function GrowthPage() {
  const [detail, headline, today] = await Promise.all([getGdpDetail(), getGdp(), getToday()]);
  return (
    <div className={`fun ${jakarta.className} min-h-screen overflow-x-clip bg-[#1c1d27] text-[#f4f5fa] antialiased`} style={{ "--c": CYAN } as React.CSSProperties}>
      <a href="#main" className="sr-only z-50 rounded-full bg-[#1ea7fd] px-4 py-2 text-[14px] font-semibold text-[#08213a] focus:not-sr-only focus:fixed focus:top-4 focus:left-4">
        Skip to content
      </a>
      <StoryHeader today={today} current="growth" />
      <main id="main" tabIndex={-1} className="outline-none">
        {detail.ok && headline.ok ? <Story d={detail.data} h={headline.data} today={today} /> : <Unavailable />}
      </main>
      <StoryFooter
        today={today}
        source={{
          badge: "ABS",
          name: "Australian Bureau of Statistics",
          detail: "National Accounts: GDP, spending, industries, state demand, saving and productivity",
          href: "https://www.abs.gov.au/statistics/economy/national-accounts",
          publisher: "ABS",
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ helpers */

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pct1 = (v: number) => `${v.toFixed(1)}%`;
const signed = (v: number, d = 1) => {
  const r = Number(v.toFixed(d));
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(r).toFixed(d)}`;
};
/** "June quarter 2026". */
const qLong = (iso: string) => `${fmtMonthLong(iso).split(" ")[0]} quarter ${iso.slice(0, 4)}`;
/** "Jun ’26". */
const qShort = (iso: string) => `${MON[Number(iso.slice(5, 7)) - 1]} ’${iso.slice(2, 4)}`;
const last = (pts: Point[]) => pts[pts.length - 1];
const yoyAt = (pts: Point[], date: string) => {
  const a = valueAt(pts, date);
  const b = pts.find((p) => p.date === addYears(date, -1))?.value;
  return a !== undefined && b ? (a / b - 1) * 100 : undefined;
};
const list = (names: string[]) => (names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

function Story({ d, h, today }: { d: GdpDetailData; h: GdpData; today: string }) {
  const g = last(h.series);
  const nextRelease = h.nextRelease;
  return (
    <>
      {/* ---------------------------------------------- hero */}
      <section className="mx-auto flex max-w-[1200px] flex-col items-start justify-center px-4 pt-16 pb-10 sm:min-h-[min(80vh,760px)] sm:px-8 sm:py-20">
        <Reveal>
          <div className="flex items-center gap-3">
            <IndicatorIcon k="gdp" color={CYAN} size={44} />
            <p className="leading-tight">
              <span className="block text-[13px] text-[#9294ae]">Measured by the Australian Bureau of Statistics</span>
              <span className="block text-[17px] font-medium">Economic growth</span>
            </p>
          </div>
          <h1 className="mt-8 max-w-[18ch] text-[44px] leading-[1.05] font-medium tracking-[-0.04em] sm:text-[84px]">
            The economy {g.value >= 0 ? "grew" : "shrank"}{" "}
            <span style={{ color: CYAN }}>
              <CountUp text={pct1(Math.abs(g.value))} />
            </span>{" "}
            in a year.
          </h1>
        </Reveal>
        <Reveal delay={120}>
          <p className="mt-8 max-w-[34ch] text-[24px] leading-[1.3] tracking-[-0.02em] text-[#9294ae] sm:text-[36px]">
            In the {qLong(d.quarter)} alone it {d.growthQ >= 0 ? "grew" : "shrank"} {pct1(Math.abs(d.growthQ))}.
          </p>
        </Reveal>
        <Reveal delay={200}>
          <dl className="mt-10 grid grid-cols-2 gap-x-4 gap-y-5 sm:flex sm:flex-wrap sm:gap-y-4">
            <HeroFact label="Latest figures" value={qLong(d.quarter)} />
            <HeroFact label="Size of the economy" value={`A$${(d.nominalYear / 1e6).toFixed(2)} trillion a year`} divider />
            {nextRelease && <HeroFact label="Next figures" value={`${fmtDayShort(nextRelease)} · ${inDays(daysBetween(today, nextRelease))}`} divider />}
          </dl>
        </Reveal>
      </section>

      <Drivers d={d} />
      <Quarters h={h} />
      <PerPerson d={d} />
      <Living d={d} />
      <TermsOfTrade d={d} />
      <Income d={d} />
      <WhatWeMake d={d} />
      <Industries d={d} />
      <States d={d} />
      <Saving d={d} />
      <Productivity d={d} />

      <Closing current="gdp" />
    </>
  );
}

/* ------------------------------------------------------------------ 1 · what drove the quarter */

function Drivers({ d }: { d: GdpDetailData }) {
  const adding = d.contributions.filter((c) => c.pts > 0.0001).sort((a, b) => b.pts - a.pts);
  const dragging = d.contributions.filter((c) => c.pts < -0.0001).sort((a, b) => a.pts - b.pts);
  const lead = adding.filter((c) => c.key !== "sde");
  const top = lead.filter((c) => Math.abs(c.pts - lead[0]?.pts) < 0.0001 || c === lead[1]).slice(0, 2);
  return (
    <Chapter
      k="gdp"
      color={CYAN}
      id="drivers"
      n={1}
      name="What drove the last quarter"
      title={
        top.length ? (
          <>
            <span style={{ color: CYAN }}>{list(top.map((c, i) => (i ? lc(c.name) : c.name)))}</span> did the most lifting.
          </>
        ) : (
          <>Every part of spending held growth back.</>
        )
      }
      facts={[
        { label: "Parts adding to growth", value: `${adding.length} of ${d.contributions.length}` },
        ...(dragging[0] ? [{ label: `Biggest drag: ${dragging[0].name}`, value: `${signed(dragging[0].pts)} pts` }] : []),
      ]}
      note={`Each part’s contribution to growth in the ${qLong(d.quarter)}, in percentage points, as published by the ABS (rounded to 0.1). The statistical discrepancy is the gap the ABS leaves between its spending and production estimates. Source: ABS National Accounts, seasonally adjusted.`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[16px] font-medium">How the {pct1(d.growthQ)} quarter added up, in points</p>
        <Legend
          items={[
            { label: "Added", color: ADDS, kind: "box" },
            { label: "Took away", color: DRAGS, kind: "box" },
          ]}
        />
      </div>
      <div className="mt-6">
        <Waterfall parts={d.contributions} total={d.growthQ} totalLabel="GDP growth" />
      </div>
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 2 · quarter by quarter */

const GROWTH_BAND: [number, number] = [0, 1.5]; // shrinking below 0, slow to 1.5, growing above

function Quarters({ h }: { h: GdpData }) {
  const annual = h.series;
  const now = last(annual);
  if (!now) return null;
  const start = Number(annual[0].date.slice(0, 4));
  const firstDecade = Math.floor(start / 10) * 10;
  const lastYear = Number(now.date.slice(0, 4));
  const decades: { label: string; cells: Cell[] }[] = [];
  for (let dcd = firstDecade; dcd <= lastYear; dcd += 10) {
    const cells: Cell[] = [];
    for (let y = dcd; y < dcd + 10; y++)
      for (let q = 1; q <= 4; q++) {
        const date = `${y}-${String(q * 3).padStart(2, "0")}-01`;
        const v = annual.find((p) => p.date === date)?.value;
        cells.push({ key: date, label: `${MON[q * 3 - 1]} qtr ${y}`, value: v });
      }
    decades.push({ label: `${dcd}s`, cells });
  }
  const state = (v: number) => stateOf(v, GROWTH_BAND);
  let streak = 0;
  for (let i = annual.length - 1; i >= 0 && state(annual[i].value) === state(now.value); i--) streak++;
  const phrase = { below: "shrunk", inside: "grown slowly, under 1.5%,", above: "grown faster than 1.5%", none: "" }[state(now.value)];
  const shrinking = annual.filter((p) => p.value < 0).length;
  const yearAgo = annual.find((p) => p.date === addYears(now.date, -1))?.value;
  const q12 = h.quarterly.slice(-12).map((p) => ({ date: p.date, change: p.value }));
  return (
    <Chapter
      k="gdp"
      color={CYAN}
      id="quarters"
      n={2}
      name="Quarter by quarter"
      title={
        <>
          The economy has {phrase} for <span style={{ color: CYAN }}>{streak} {streak === 1 ? "quarter" : "quarters"}</span> in a row.
        </>
      }
      facts={[
        ...(yearAgo !== undefined ? [{ label: "A year earlier", value: pct1(yearAgo) }] : []),
        { label: `Shrinking since ${start}`, value: `${shrinking} of ${annual.length} quarters` },
      ]}
      note={`Each square is a quarter’s growth on a year earlier: shrinking below 0%, slow from 0% to 1.5%, growing above 1.5%. Source: ABS National Accounts, seasonally adjusted, ${qLong(now.date)}.`}
    >
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[16px] font-medium">Every quarter since {start}, one square</p>
        <Legend
          items={[
            { label: "Shrinking", color: DRAGS, kind: "box" },
            { label: "Slow, 0–1.5%", color: "#6c6e88", kind: "box" },
            { label: "Growing, over 1.5%", color: ADDS, kind: "box" },
          ]}
        />
      </div>
      <TargetGrid
        decades={decades}
        band={GROWTH_BAND}
        colors={{ below: DRAGS, inside: "#6c6e88", above: ADDS }}
        words={{ below: "shrinking", inside: "slow", above: "growing", none: "not yet" }}
        label={`Every quarter's growth on a year earlier since ${start}: shrinking, slow or growing.`}
      />

      <div className="mt-10 border-t border-white/[0.06] pt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <p className="text-[16px] font-medium">Growth on the quarter before, the last 12 quarters</p>
          <Legend
            items={[
              { label: "Grew", color: ADDS, kind: "box" },
              { label: "Shrank", color: "#c4c6d6", kind: "box" },
            ]}
          />
        </div>
        <div className="mt-6">
          <MonthlyChanges months={q12} accent={ADDS} />
        </div>
      </div>
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 3 · per person */

function PerPerson({ d }: { d: GdpDetailData }) {
  const dates = d.gdp.slice(-12).map((p) => p.date);
  const rows = dates
    .map((date) => ({ date, a: yoyAt(d.gdp, date), b: yoyAt(d.gdpPerPerson, date), label: qShort(date) }))
    .filter((r): r is { date: string; a: number; b: number; label: string } => r.a !== undefined && r.b !== undefined);
  const now = rows[rows.length - 1];
  if (!now) return null;
  const population = ((1 + now.a / 100) / (1 + now.b / 100) - 1) * 100;
  const negatives = rows.filter((r) => r.b < 0).length;
  return (
    <Chapter
      k="gdp"
      color={CYAN}
      id="per-person"
      n={3}
      name="Per person"
      title={
        <>
          The economy grew {pct1(now.a)}, but output per person {now.b >= 0 ? "grew only" : "fell"} <span style={{ color: CYAN }}>{pct1(Math.abs(now.b))}</span>.
        </>
      }
      facts={[
        { label: "Population growth (implied)", value: `${signed(population)}%` },
        { label: "Per-person falls", value: `${negatives} of ${rows.length} quarters` },
      ]}
      note={`Both are changes on a year earlier in real terms. The gap between them is population growth. Source: ABS National Accounts, seasonally adjusted, ${qLong(d.quarter)}.`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[16px] font-medium">Growth on a year earlier, each quarter</p>
        <Legend
          items={[
            { label: "Whole economy", color: ADDS, kind: "box" },
            { label: "Per person", color: PER_PERSON, kind: "box" },
          ]}
        />
      </div>
      <div className="mt-8">
        <PairedColumns rows={rows} labels={{ a: "Whole economy", b: "Per person" }} />
      </div>
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 4 · living standards */

function Living({ d }: { d: GdpDetailData }) {
  const inc = d.incomePerPerson;
  const now = last(inc);
  if (!now) return null;
  const change = (years: number) => {
    const then = inc.find((p) => p.date === addYears(now.date, -years))?.value;
    return then ? (now.value / then - 1) * 100 : undefined;
  };
  const peak = inc.reduce((a, p) => (p.value > a.value ? p : a), inc[0]);
  const fromPeak = (now.value / peak.value - 1) * 100;
  const y1 = change(1);
  // Both measures indexed to 100 ten years ago.
  const from = addYears(now.date, -10);
  const base = (pts: Point[]) => pts.find((p) => p.date === from)?.value;
  const index = (pts: Point[]) => {
    const b = base(pts);
    return b ? pts.filter((p) => p.date >= from).map((p) => ({ date: p.date, value: (p.value / b) * 100 })) : [];
  };
  const incIdx = index(inc);
  const gdpIdx = index(d.gdpPerPerson);
  const verdict = (v?: number) => (v === undefined ? "" : Math.abs(v) < 0.05 ? "Unchanged" : v > 0 ? "Improving" : "Slipping");
  return (
    <Chapter
      k="gdp"
      color={CYAN}
      id="living"
      n={4}
      name="Living standards"
      title={
        y1 !== undefined && Math.abs(y1) >= 0.05 ? (
          <>
            Real income per person is {y1 > 0 ? "up" : "down"} <span style={{ color: CYAN }}>{pct1(Math.abs(y1))}</span> on a year ago.
          </>
        ) : (
          <>
            Real income per person is <span style={{ color: CYAN }}>flat</span> on a year ago.
          </>
        )
      }
      facts={[
        fromPeak > -0.05
          ? { label: "Against its peak", value: "At a record high" }
          : { label: `Below its peak (${qShort(peak.date)})`, value: `${signed(fromPeak)}%` },
      ]}
      note={`Real income per person is real net national disposable income per person, the ABS’s broadest measure of what Australians can buy with what they earn. It can differ from GDP per person when export and import prices move. Source: ABS National Accounts, seasonally adjusted, ${qLong(now.date)}.`}
    >
      <dl className="grid grid-cols-3 gap-2 sm:gap-3">
        {[1, 5, 10].map((y) => {
          const v = change(y);
          const tone = v === undefined || Math.abs(v) < 0.05 ? "#c4c6d6" : v > 0 ? ADDS : DRAGS;
          return (
            <div key={y} className="rounded-2xl bg-[#2e2f3e] px-3 py-3 sm:px-5 sm:py-4">
              <dt className="text-[12px] text-[#a3a5bb] sm:text-[13px]">Over {y === 1 ? "1 year" : `${y} years`}</dt>
              <dd className="mt-1 text-[22px] leading-none font-medium tracking-[-0.02em] tabular-nums sm:text-[30px]">{v !== undefined ? `${signed(v)}%` : "—"}</dd>
              <dd className="mt-2 flex items-center gap-1.5 text-[12px] font-medium sm:text-[13px]">
                <span className="size-2 rounded-full" style={{ background: tone }} aria-hidden="true" />
                {verdict(v)}
              </dd>
            </div>
          );
        })}
      </dl>
      {incIdx.length > 4 && gdpIdx.length > 4 && (
        <div className="mt-10 border-t border-white/[0.06] pt-8">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <p className="text-[16px] font-medium">The last 10 years, {qShort(from)} = 100</p>
            <Legend
              items={[
                { label: "Real income per person", color: PER_PERSON, kind: "line" },
                { label: "GDP per person", color: ADDS, kind: "line" },
              ]}
            />
          </div>
          <div className="mt-6">
            <LineChart
              label={`Real income per person and GDP per person, indexed to 100 in ${qShort(from)}`}
              digits={1}
              unit=""
              series={[
                { key: "inc", label: "Real income per person", color: PER_PERSON, points: incIdx },
                { key: "gdp", label: "GDP per person", color: ADDS, points: gdpIdx },
              ]}
            />
          </div>
        </div>
      )}
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 5 · terms of trade */

function TermsOfTrade({ d }: { d: GdpDetailData }) {
  const t = d.termsOfTrade;
  const now = last(t);
  if (!now) return null;
  const twenty = t.find((p) => p.date === addYears(now.date, -20));
  const record = t.reduce((a, p) => (p.value > a.value ? p : a), t[0]);
  const yr = yoyAt(t, now.date);
  const vs20 = twenty ? (now.value / twenty.value - 1) * 100 : undefined;
  const fromRecord = (now.value / record.value - 1) * 100;
  return (
    <Chapter
      k="gdp"
      color={CYAN}
      id="terms-of-trade"
      n={5}
      name="Terms of trade"
      title={
        vs20 !== undefined ? (
          <>
            Our exports buy <span style={{ color: CYAN }}>{pct1(Math.abs(vs20)).replace(".0%", "%")}</span> {vs20 >= 0 ? "more" : "less"} in imports than 20 years ago.
          </>
        ) : (
          <>What our exports buy in imports.</>
        )
      }
      facts={[
        ...(yr !== undefined ? [{ label: "Change in a year", value: `${signed(yr)}%` }] : []),
        fromRecord > -0.05 ? { label: "Against its record", value: "At a record high" } : { label: `Below its record (${qShort(record.date)})`, value: `${signed(fromRecord)}%` },
      ]}
      note={`The terms of trade compare the prices of what Australia sells overseas with what it buys. When they rise, the same exports pay for more imports, so incomes can grow faster than output, which is the gap in the living standards chapter. Source: ABS National Accounts, index, seasonally adjusted, ${qLong(now.date)}.`}
    >
      <p className="mb-6 text-[16px] font-medium">Terms of trade since {t[0].date.slice(0, 4)}, index</p>
      <LineChart label={`Terms of trade index, ${qShort(t[0].date)} to ${qShort(now.date)}`} digits={1} unit="" series={[{ key: "tot", label: "Terms of trade", color: ADDS, points: t }]} />
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 6 · workers vs profits */

function Income({ d }: { d: GdpDetailData }) {
  const rows = d.incomeShares;
  const now = rows[rows.length - 1];
  if (!now) return null;
  const tenAgo = rows.find((r) => r.date === addYears(now.date, -10));
  const lowWages = rows.reduce((a, r) => (r.wages < a.wages ? r : a), rows[0]);
  return (
    <Chapter
      k="gdp"
      color={CYAN}
      id="income"
      n={6}
      name="Workers and profits"
      title={
        <>
          Workers get <span style={{ color: CYAN }}>{Math.round(now.wages)} cents</span> of every dollar of income the economy makes.
        </>
      }
      facts={[
        ...(tenAgo ? [{ label: "Workers, vs 10 years ago", value: `${signed(now.wages - tenAgo.wages)} pts` }] : []),
        ...(tenAgo ? [{ label: "Profits, vs 10 years ago", value: `${signed(now.profits - tenAgo.profits)} pts` }] : []),
        { label: "Workers’ lowest", value: `${pct1(lowWages.wages)} · ${qShort(lowWages.date)}` },
      ]}
      note={`Shares of total factor income: wages and salaries (compensation of employees), company profits (gross operating surplus of corporations), and everything else (small-business income, home ownership and government). Source: ABS National Accounts, current prices, seasonally adjusted, ${qLong(now.date)}.`}
    >
      <p className="mb-4 text-[16px] font-medium">Each dollar of income, {qLong(now.date)}</p>
      <SplitBar
        parts={[
          { key: "wages", name: "Workers’ wages", value: now.wages, color: ADDS },
          { key: "profits", name: "Company profits", value: now.profits, color: DRAGS },
          { key: "other", name: "Everything else", value: now.other, color: "#5a5c78", ink: "#f4f5fa" },
        ]}
      />

      <div className="mt-10 border-t border-white/[0.06] pt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <p className="text-[16px] font-medium">How the split has moved since {rows[0].date.slice(0, 4)}</p>
          <Legend
            items={[
              { label: "Workers’ share", color: ADDS, kind: "line" },
              { label: "Company profits’ share", color: DRAGS, kind: "line" },
            ]}
          />
        </div>
        <div className="mt-6">
          <LineChart
            label={`Workers' and company profits' shares of national income, ${qShort(rows[0].date)} to ${qShort(now.date)}`}
            digits={1}
            series={[
              { key: "wages", label: "Workers’ share", color: ADDS, points: rows.map((x) => ({ date: x.date, value: x.wages })) },
              { key: "profits", label: "Profits’ share", color: DRAGS, points: rows.map((x) => ({ date: x.date, value: x.profits })) },
            ]}
          />
        </div>
        <p className="mt-3 text-[13px] text-[#a3a5bb]">The scale does not start at zero, so the moves are easier to see.</p>
      </div>
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 7 · what Australia makes */

function WhatWeMake({ d }: { d: GdpDetailData }) {
  const items = d.industrySize;
  if (items.length < 3) return null;
  const total = items.reduce((a, b) => a + b.value, 0);
  const sorted = [...items].sort((a, b) => b.value - a.value);
  const share = (v: number) => (v / total) * 100;
  const top3 = sorted.slice(0, 3);
  return (
    <Chapter
      k="gdp"
      color={CYAN}
      id="what-we-make"
      n={7}
      name="What Australia makes"
      title={
        <>
          {sorted[0].name} is the biggest industry, <span style={{ color: CYAN }}>{share(sorted[0].value).toFixed(1)}%</span> of output.
        </>
      }
      facts={[
        { label: `${top3.map((x) => x.name).join(", ")}`, value: `${share(top3.reduce((a, b) => a + b.value, 0)).toFixed(0)}% together` },
        { label: "Industries", value: `${items.length}` },
      ]}
      note={`Each industry’s output (gross value added) over the last four quarters as a share of all industries. These use the ABS’s chain volume measures, which don’t add up exactly, so treat shares as a close guide. Source: ABS National Accounts, seasonally adjusted, to the ${qLong(d.quarter)}.`}
    >
      <p className="mb-6 text-[16px] font-medium">The economy’s output, by industry</p>
      <Treemap
        items={items.map((it) => ({ ...it, growth: d.industries.find((x) => x.key === it.key)?.value }))}
        groups={[
          { key: "goods", name: "Goods", color: "#e76624", members: ["A", "B", "C", "D", "E"] },
          { key: "trade", name: "Trade and transport", color: "#d28e05", members: ["F", "G", "H", "I"] },
          { key: "biz", name: "Finance and business", color: "#338ced", members: ["J", "K", "L", "M", "N"] },
          { key: "public", name: "Public and community", color: "#00a888", members: ["O", "P", "Q", "R", "S"] },
        ]}
      />
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 8 · industries */

function Industries({ d }: { d: GdpDetailData }) {
  const sorted = [...d.industries].sort((a, b) => b.value - a.value);
  const top = sorted[0];
  const bottom = sorted[sorted.length - 1];
  const growing = sorted.filter((r) => r.value > 0).length;
  return (
    <Chapter
      k="gdp"
      color={CYAN}
      id="industries"
      n={8}
      name="Industries"
      title={
        <>
          {top.name} grew fastest, <span style={{ color: CYAN }}>{signed(top.value)}%</span>.
        </>
      }
      facts={[
        { label: "Industries growing", value: `${growing} of ${sorted.length}` },
        { label: bottom.value < 0 ? `Biggest fall: ${bottom.name}` : `Slowest: ${bottom.name}`, value: `${signed(bottom.value)}%` },
      ]}
      note={`Each industry’s output (gross value added) against a year earlier, in real terms. Source: ABS National Accounts, seasonally adjusted, ${qLong(d.quarter)}.`}
    >
      <p className="mb-4 text-[16px] font-medium">Output by industry, change on a year earlier</p>
      <Diverging rows={d.industries} />
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 4 · states */

function States({ d }: { d: GdpDetailData }) {
  const sorted = [...d.states].sort((a, b) => b.value - a.value);
  const hi = sorted[0];
  const lo = sorted[sorted.length - 1];
  return (
    <Chapter
      k="gdp"
      color={CYAN}
      id="states"
      n={9}
      name="Around the country"
      title={
        <>
          Spending grew fastest in {hi.name}, <span style={{ color: CYAN }}>{signed(hi.value)}%</span>.
        </>
      }
      facts={[
        { label: "States and territories growing", value: `${sorted.filter((s) => s.value > 0).length} of ${sorted.length}` },
        { label: "Fastest vs slowest", value: `${(hi.value - lo.value).toFixed(1)} pts apart` },
      ]}
      note={`State final demand: what households, businesses and governments in each state spend, against a year earlier in real terms. It leaves out trade with other states and overseas. Source: ABS National Accounts, seasonally adjusted, ${qLong(d.quarter)}.`}
    >
      <p className="mb-6 text-[16px] font-medium">Each state and territory, roughly where it sits</p>
      <CityTiles cities={d.states.map((s) => ({ ...s, place: STATE_CAPITAL[s.name] }))} accent={ADDS} ink="#07203d" />
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 5 · saving */

function Saving({ d }: { d: GdpDetailData }) {
  const now = last(d.saving);
  if (!now) return null;
  const yearAgo = d.saving.find((p) => p.date === addYears(now.date, -1))?.value;
  const decade = d.saving.filter((p) => p.date > addYears(now.date, -10));
  const avg = decade.reduce((a, p) => a + p.value, 0) / (decade.length || 1);
  const since2019 = d.saving.filter((p) => p.date >= "2019-01-01");
  const peak = since2019.reduce((a, p) => (p.value > a.value ? p : a), since2019[0]);
  return (
    <Chapter
      k="gdp"
      color={CYAN}
      id="saving"
      n={10}
      name="Households"
      title={
        <>
          Households save <span style={{ color: CYAN }}>{now.value.toFixed(1)} cents</span> of every dollar they earn.
        </>
      }
      facts={[
        ...(yearAgo !== undefined ? [{ label: "A year ago", value: `${yearAgo.toFixed(1)} cents` }] : []),
        { label: "10-year average", value: `${avg.toFixed(1)} cents` },
        ...(peak ? [{ label: "High since 2019", value: `${peak.value.toFixed(1)} cents · ${qShort(peak.date)}` }] : []),
      ]}
      note={`The household saving ratio: the share of disposable income households don’t spend. Source: ABS National Accounts, seasonally adjusted, ${qLong(now.date)}.`}
    >
      <p className="mb-6 text-[16px] font-medium">Household saving ratio since {d.saving[0].date.slice(0, 4)}</p>
      <LineChart label={`Household saving ratio, ${qShort(d.saving[0].date)} to ${qShort(now.date)}`} digits={1} series={[{ key: "hsr", label: "Saving ratio", color: ADDS, points: d.saving }]} />
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 6 · productivity */

function Productivity({ d }: { d: GdpDetailData }) {
  const now = last(d.perHour);
  if (!now) return null;
  const tenAgo = d.perHour.find((p) => p.date === addYears(now.date, -10))?.value;
  const yr = yoyAt(d.perHour, now.date);
  const hoursYr = yoyAt(d.hours, now.date);
  const years = [...new Set(d.perHour.map((p) => p.date.slice(0, 4)))].map((y) => {
    const pts = d.perHour.filter((p) => p.date.startsWith(y));
    return { y, v: pts.reduce((a, p) => a + p.value, 0) / pts.length, partial: pts.length < 4 };
  });
  const ten = tenAgo ? (now.value / tenAgo - 1) * 100 : undefined;
  return (
    <Chapter
      k="gdp"
      color={CYAN}
      id="productivity"
      n={11}
      name="Productivity"
      title={
        ten !== undefined ? (
          <>
            Output per hour worked is {ten >= 0 ? "up" : "down"} <span style={{ color: CYAN }}>{pct1(Math.abs(ten))}</span> on ten years ago.
          </>
        ) : (
          <>Output per hour worked.</>
        )
      }
      facts={[
        ...(yr !== undefined ? [{ label: "Change in a year", value: `${signed(yr)}%` }] : []),
        ...(hoursYr !== undefined ? [{ label: "Hours worked, a year", value: `${signed(hoursYr)}%` }] : []),
      ]}
      note={`GDP per hour worked, an index published by the ABS; each dot is the average of a year’s quarters. Source: ABS National Accounts, seasonally adjusted, ${qLong(now.date)}.`}
    >
      <p className="mb-8 text-[16px] font-medium">GDP per hour worked, index, each year</p>
      <YearDots years={years} accent={ADDS} unit="index points" />
      {years[years.length - 1]?.partial && <p className="mt-4 text-[13px] text-[#a3a5bb]">* {years[years.length - 1].y} so far. The scale does not start at zero.</p>}
    </Chapter>
  );
}

function Unavailable() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-24 sm:px-8">
      <h1 className="text-[40px] font-medium tracking-[-0.03em]">Growth figures are unavailable right now.</h1>
      <p className="mt-4 text-[18px] text-[#a3a5bb]">The ABS data couldn’t be loaded. Please try again shortly.</p>
    </div>
  );
}
