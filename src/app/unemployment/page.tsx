import type { Metadata } from "next";
import type React from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import { CountUp } from "@/components/fun/CountUp";
import { IndicatorIcon } from "@/components/fun/icons";
import { DotHistogram, JobsChange, LOOKING, MORE_HOURS, OUT, PeopleGrid, WORKING, YearDots } from "@/components/fun/jobviz";
import { LineChart } from "@/components/fun/LineChart";
import { CityTiles, MonthlyChanges } from "@/components/fun/priceviz";
import { MarkerBars } from "@/components/fun/rateviz";
import { Reveal } from "@/components/fun/Reveal";
import { Chapter, Closing, HeroFact, Legend, StoryFooter, StoryHeader } from "@/components/fun/story";
import { getJobsDetail, getToday, getUnemployment, type JobsDetailData } from "@/lib/data/indicators";
import { fmtDayShort, fmtMonthLong, inDays } from "@/lib/format";
import { addYears, daysBetween, valueAt, type Point } from "@/lib/series";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "Australia’s jobs · Simple Metrics",
  description: "Australia’s unemployment rate from the ABS Labour Force survey: who is working, by age and state, jobs added, hours worked and the rate since 1978.",
};

const VIOLET = "#8f7bff";
const STATE_CAPITAL: Record<string, string> = { NSW: "Sydney", Vic: "Melbourne", Qld: "Brisbane", SA: "Adelaide", WA: "Perth", Tas: "Hobart", NT: "Darwin", ACT: "Canberra" };

export default async function JobsPage() {
  const [detail, headline, today] = await Promise.all([getJobsDetail(), getUnemployment(), getToday()]);
  const nextRelease = headline.ok ? headline.data.nextRelease : undefined;

  return (
    <div className={`fun ${jakarta.className} min-h-screen overflow-x-clip bg-[#1c1d27] text-[#f4f5fa] antialiased`} style={{ "--c": VIOLET } as React.CSSProperties}>
      <a href="#main" className="sr-only z-50 rounded-full bg-[#1ea7fd] px-4 py-2 text-[14px] font-semibold text-[#08213a] focus:not-sr-only focus:fixed focus:top-4 focus:left-4">
        Skip to content
      </a>
      <StoryHeader today={today} current="jobs" />
      <main id="main" tabIndex={-1} className="outline-none">
        {detail.ok ? <Story d={detail.data} nextRelease={nextRelease} today={today} /> : <Unavailable />}
      </main>
      <StoryFooter
        today={today}
        source={{
          badge: "ABS",
          name: "Australian Bureau of Statistics",
          detail: "Labour Force survey: rates, hours, underemployment, age groups and states",
          href: "https://www.abs.gov.au/statistics/labour/employment-and-unemployment",
          publisher: "ABS",
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ helpers */

const pct1 = (v: number) => `${v.toFixed(1)}%`;
const signed = (v: number, d = 1) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(d)}`;
/** Thousands of people → "754,000" or "14.74 million". */
const people = (thousands: number) => (thousands >= 1000 ? `${(thousands / 1000).toFixed(2)} million` : `${(Math.round(thousands) * 1000).toLocaleString("en-AU")}`);
const kJobs = (thousands: number) => `${Math.abs(Math.round(thousands * 1000)).toLocaleString("en-AU")}`;
/** Thousands → nearest thousand people, e.g. "102,000". */
const kRound = (thousands: number) => `${(Math.abs(Math.round(thousands)) * 1000).toLocaleString("en-AU")}`;
const monYY = (iso: string) => `${fmtMonthLong(iso).slice(0, 3)} ${iso.slice(0, 4)}`;
const last = (pts: Point[]) => pts[pts.length - 1];

/** Largest-remainder rounding to whole people out of 100, matching the grid. */
function hundred(shares: number[]): number[] {
  const sum = shares.reduce((a, b) => a + b, 0) || 1;
  const exact = shares.map((s) => (s / sum) * 100);
  const out = exact.map(Math.floor);
  let left = 100 - out.reduce((a, b) => a + b, 0);
  exact
    .map((e, i) => ({ i, r: e - Math.floor(e) }))
    .sort((a, b) => b.r - a.r)
    .forEach(({ i }) => {
      if (left-- > 0) out[i]++;
    });
  return out;
}

function Story({ d, nextRelease, today }: { d: JobsDetailData; nextRelease?: string; today: string }) {
  const rate = last(d.rate);
  const under = last(d.under);
  return (
    <>
      {/* ---------------------------------------------- hero */}
      <section className="mx-auto flex max-w-[1200px] flex-col items-start justify-center px-4 pt-16 pb-10 sm:min-h-[min(80vh,760px)] sm:px-8 sm:py-20">
        <Reveal>
          <div className="flex items-center gap-3">
            <IndicatorIcon k="unemployment" color={VIOLET} size={44} />
            <p className="leading-tight">
              <span className="block text-[13px] text-[#9294ae]">Measured by the Australian Bureau of Statistics</span>
              <span className="block text-[17px] font-medium">Jobs</span>
            </p>
          </div>
          <h1 className="mt-8 max-w-[18ch] text-[44px] leading-[1.05] font-medium tracking-[-0.04em] sm:text-[84px]">
            Unemployment is{" "}
            <span style={{ color: VIOLET }}>
              <CountUp text={pct1(rate.value)} />
            </span>
            .
          </h1>
        </Reveal>
        <Reveal delay={120}>
          <p className="mt-8 max-w-[34ch] text-[24px] leading-[1.3] tracking-[-0.02em] text-[#9294ae] sm:text-[36px]">
            That’s {people(d.unemployed)} people looking for work{under ? `, and another ${pct1(under.value)} of workers want more hours` : ""}.
          </p>
        </Reveal>
        <Reveal delay={200}>
          <dl className="mt-10 grid grid-cols-2 gap-x-4 gap-y-5 sm:flex sm:flex-wrap sm:gap-y-4">
            <HeroFact label="Latest figures" value={fmtMonthLong(rate.date)} />
            <HeroFact label="People employed" value={people(last(d.employed).value)} divider />
            {nextRelease && <HeroFact label="Next figures" value={`${fmtDayShort(nextRelease)} · ${inDays(daysBetween(today, nextRelease))}`} divider />}
          </dl>
        </Reveal>
      </section>

      <Hundred d={d} />
      <Monthly d={d} />
      <WhoIsLooking d={d} />
      <States d={d} />
      <JobsAdded d={d} />
      <Hours d={d} />
      <LongRun d={d} />

      <Closing current="unemployment" />
    </>
  );
}

/* ------------------------------------------------------------------ 1 · every 100 adults */

function Hundred({ d }: { d: JobsDetailData }) {
  const part = last(d.participation);
  const under = last(d.under);
  const util = last(d.util);
  const rate = last(d.rate).value;
  if (!part || !under) return null;
  const P = part.value / 100; // share of adults in the labour force
  const unemployed = (rate / 100) * P * 100;
  const moreHours = (under.value / 100) * P * 100;
  const working = d.empPop - moreHours;
  const out = 100 - part.value;
  const adults = d.labourForce / P;
  const [cWork, cMore, cLook] = hundred([working, moreHours, unemployed, out]);
  const partYearAgo = valueAt(d.participation, addYears(part.date, -1));
  return (
    <Chapter
      k="unemployment"
      color={VIOLET}
      id="hundred"
      n={1}
      name="Every 100 adults"
      title={
        <>
          Of every 100 adults, <span style={{ color: VIOLET }}>{cLook}</span> are looking for work and {cMore} want more hours.
        </>
      }
      facts={[
        { label: "In work or looking (participation)", value: `${pct1(part.value)}${partYearAgo !== undefined ? ` · ${signed(part.value - partYearAgo)} pts in a year` : ""}` },
        ...(util ? [{ label: "Out of work or short of hours", value: `${pct1(util.value)} of the labour force` }] : []),
      ]}
      note={`Adults are people aged 15 and over. “Want more hours” are workers the ABS counts as underemployed. Source: ABS Labour Force, seasonally adjusted, ${fmtMonthLong(part.date)}.`}
    >
      <PeopleGrid
        title="100 adults, by what they do"
        subtitle="Each figure is one Australian aged 15 and over."
        inForce={3}
        millions={people}
        groups={[
          { key: "work", label: "Working enough", note: "Have a job and the hours they want", share: working, people: d.labourForce * (working / (P * 100)), color: WORKING },
          { key: "more", label: "Want more hours", note: "Working, but not as much as they’d like", share: moreHours, people: d.labourForce * (under.value / 100), color: MORE_HOURS },
          { key: "look", label: "Looking for work", note: "Unemployed, and searching", share: unemployed, people: d.unemployed, color: LOOKING },
          { key: "out", label: "Not working or looking", note: "Studying, retired, caring or not looking", share: out, people: adults - d.labourForce, color: OUT },
        ]}
      />
      <p className="sr-only">
        Rounded to whole people: {cWork} working enough, {cMore} want more hours, {cLook} looking.
      </p>
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 2 · month by month */

function Monthly({ d }: { d: JobsDetailData }) {
  const now = last(d.rate);
  const from10 = addYears(now.date, -10);
  const decade = d.rate.filter((p) => p.date > from10);
  const underDecade = d.under.filter((p) => p.date > from10);
  const avg = decade.reduce((a, p) => a + p.value, 0) / (decade.length || 1);
  // The recent low: the lowest reading in the last five years.
  const recent = d.rate.filter((p) => p.date > addYears(now.date, -5));
  const low = recent.reduce((a, p) => (p.value < a.value ? p : a), recent[0]);
  const yearAgo = valueAt(d.rate, addYears(now.date, -1));
  const start = Math.max(1, d.rate.length - 24);
  const changes = d.rate.slice(start).map((p, i) => ({ date: p.date, change: Math.round((p.value - d.rate[start + i - 1].value) * 10) / 10 }));
  const lastYear = changes.slice(-12);
  const rose = lastYear.filter((c) => c.change > 0.05).length;
  const fell = lastYear.filter((c) => c.change < -0.05).length;
  const bigUp = changes.reduce((a, c) => (c.change > a.change ? c : a), changes[0]);
  const bigDown = changes.reduce((a, c) => (c.change < a.change ? c : a), changes[0]);
  const up = now.value - low.value;
  return (
    <Chapter
      k="unemployment"
      color={VIOLET}
      id="monthly"
      n={2}
      name="Month by month"
      title={
        up > 0.05 ? (
          <>
            Unemployment is up <span style={{ color: VIOLET }}>{up.toFixed(1)} pts</span> from its low of {pct1(low.value)} in {monYY(low.date)}.
          </>
        ) : (
          <>
            Unemployment is at its lowest in <span style={{ color: VIOLET }}>five years</span>.
          </>
        )
      }
      facts={[
        ...(yearAgo !== undefined ? [{ label: "Change over 12 months", value: `${signed(now.value - yearAgo)} pts` }] : []),
        { label: `Up / down, last ${lastYear.length} months`, value: `${rose} up · ${fell} down` },
        { label: `Against its 10-year average of ${pct1(avg)}`, value: `${signed(now.value - avg)} pts` },
      ]}
      note={`Both rates are shares of the labour force. Underemployed workers have a job but want, and are available for, more hours. Source: ABS Labour Force, seasonally adjusted, ${fmtMonthLong(now.date)}.`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[16px] font-medium">The last 10 years</p>
        <Legend
          items={[
            { label: "Unemployment rate", color: VIOLET, kind: "line" },
            { label: "Underemployment rate", color: MORE_HOURS, kind: "line" },
          ]}
        />
      </div>
      <div className="mt-6">
        <LineChart
          label={`Unemployment and underemployment rates, ${monYY(decade[0].date)} to ${monYY(now.date)}`}
          digits={1}
          series={[
            { key: "rate", label: "Unemployment", color: VIOLET, points: decade },
            ...(underDecade.length ? [{ key: "under", label: "Underemployment", color: MORE_HOURS, points: underDecade }] : []),
          ]}
        />
      </div>

      <div className="mt-10 border-t border-white/[0.06] pt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <p className="text-[16px] font-medium">Change in the unemployment rate from the month before, in points</p>
          <Legend
            items={[
              { label: "Rose", color: VIOLET, kind: "box" },
              { label: "Fell", color: "#c4c6d6", kind: "box" },
            ]}
          />
        </div>
        <div className="mt-6">
          <MonthlyChanges months={changes} accent={VIOLET} />
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {[
            { label: "Biggest rise", c: bigUp },
            { label: "Biggest fall", c: bigDown },
            { label: "Latest month", c: changes[changes.length - 1] },
          ].map((x, i) => (
            <div key={x.label} className={`rounded-2xl bg-[#2e2f3e] px-4 py-3 ${i === 2 ? "col-span-2 sm:col-span-1" : ""}`}>
              <dt className="text-[13px] text-[#a3a5bb]">{x.label}</dt>
              <dd className="mt-0.5 text-[17px] font-medium tabular-nums">
                {signed(x.c.change)} pts <span className="text-[13px] font-normal text-[#a3a5bb]">· {fmtMonthLong(x.c.date)}</span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 3 · who is looking */

function WhoIsLooking({ d }: { d: JobsDetailData }) {
  const youth = d.ages.find((a) => a.key === "1524");
  const lowest = d.ages.reduce((a, b) => (b.value < a.value ? b : a), d.ages[0]);
  const [men, women] = d.sexes;
  if (!youth) return null;
  const ratio = youth.value / d.agesAll;
  return (
    <Chapter
      k="unemployment"
      color={VIOLET}
      id="who"
      n={3}
      name="Who’s looking for work"
      title={
        <>
          Young people are <span style={{ color: VIOLET }}>{ratio.toFixed(1)}×</span> as likely to be unemployed.
        </>
      }
      facts={[
        { label: "Men", value: pct1(men.value) },
        { label: "Women", value: pct1(women.value) },
        { label: `15–24 vs ${lowest.name}`, value: `${(youth.value / lowest.value).toFixed(1)}×` },
      ]}
      note={`Age groups are averages of the last 12 months (${monYY(d.agesFrom)} – ${monYY(d.month)}), because the ABS publishes them only before seasonal adjustment; men and women are seasonally adjusted, ${fmtMonthLong(d.month)}. Source: ABS Labour Force.`}
    >
      <p className="mb-2 text-[16px] font-medium">Unemployment rate by age, 12-month average</p>
      <MarkerBars
        sort={false}
        label={`Unemployment rate by age, averaged over the 12 months to ${fmtMonthLong(d.month)}, against all ages at ${pct1(d.agesAll)}: ${d.ages.map((a) => `${a.name} ${pct1(a.value)}`).join(", ")}.`}
        max={Math.ceil(Math.max(...d.ages.map((a) => a.value)) + 1)}
        marker={{ v: d.agesAll, label: `All ages ${pct1(d.agesAll)}`, color: VIOLET }}
        groups={[{ color: `color-mix(in srgb, ${VIOLET} 45%, #2e2f3e)`, rows: d.ages.map((a) => ({ label: a.name, v: a.value, value: pct1(a.value), color: a.key === "1524" ? LOOKING : undefined, current: a.key === "1524" })) }]}
      />
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 3 · states */

function States({ d }: { d: JobsDetailData }) {
  const sorted = [...d.states].sort((a, b) => b.value - a.value);
  const hi = sorted[0];
  const lo = sorted[sorted.length - 1];
  const above = d.states.filter((s) => s.value > d.statesNational).length;
  return (
    <Chapter
      k="unemployment"
      color={VIOLET}
      id="states"
      n={4}
      name="Around the country"
      title={
        <>
          Unemployment is highest in {hi.name}, <span style={{ color: VIOLET }}>{pct1(hi.value)}</span>.
        </>
      }
      facts={[
        { label: `Above Australia’s ${pct1(d.statesNational)}`, value: `${above} of ${d.states.length}` },
        { label: "Highest vs lowest", value: `${(hi.value - lo.value).toFixed(1)} pts apart` },
      ]}
      note={`State figures are the ABS trend estimates, which smooth out the bigger month-to-month swings in smaller samples. Source: ABS Labour Force, ${fmtMonthLong(d.month)}.`}
    >
      <p className="mb-6 text-[16px] font-medium">Each state and territory, roughly where it sits</p>
      <CityTiles cities={d.states.map((s) => ({ ...s, place: STATE_CAPITAL[s.name] }))} national={d.statesNational} accent={VIOLET} hiLabel="Highest" loLabel="Lowest" ink="#17123a" />
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 4 · jobs added */

function JobsAdded({ d }: { d: JobsDetailData }) {
  const now = last(d.employed);
  const yearAgo = valueAt(d.employed, addYears(now.date, -1));
  const change = (pts: Point[], i: number) => pts[i].value - pts[i - 1].value;
  const start = Math.max(1, d.employed.length - 24);
  const months = d.employed.slice(start).map((p, i) => {
    const at = start + i;
    const f = d.fullTime.findIndex((x) => x.date === p.date);
    const pt = d.partTime.findIndex((x) => x.date === p.date);
    return { date: p.date, full: f > 0 ? change(d.fullTime, f) : 0, part: pt > 0 ? change(d.partTime, pt) : 0, total: change(d.employed, at) };
  });
  const lastYear = months.slice(-12);
  const added = yearAgo !== undefined ? now.value - yearAgo : lastYear.reduce((a, m) => a + m.total, 0);
  const ftYear = lastYear.reduce((a, m) => a + m.full, 0);
  const grew = lastYear.filter((m) => m.total > 0).length;
  const best = months.reduce((a, m) => (m.total > a.total ? m : a), months[0]);
  return (
    <Chapter
      k="unemployment"
      color={VIOLET}
      id="added"
      n={5}
      name="Jobs added"
      title={
        <>
          Australia {added >= 0 ? "added" : "lost"} <span style={{ color: VIOLET }}>{kJobs(added)}</span> jobs in the past year.
        </>
      }
      facts={[
        { label: "Full-time · part-time", value: `${ftYear >= 0 ? "+" : "−"}${kRound(ftYear)} · ${added - ftYear >= 0 ? "+" : "−"}${kRound(added - ftYear)}` },
        { label: "Months with more jobs", value: `${grew} of ${lastYear.length}` },
        { label: "Best month", value: `${best.total >= 0 ? "+" : "−"}${kRound(best.total)} · ${monYY(best.date)}` },
      ]}
      note={`Change in the number of people employed from one month to the next, seasonally adjusted. Source: ABS Labour Force, ${fmtMonthLong(now.date)}.`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[16px] font-medium">Jobs gained or lost each month, in thousands</p>
        <Legend
          items={[
            { label: "Full-time", color: WORKING, kind: "box" },
            { label: "Part-time", color: MORE_HOURS, kind: "box" },
          ]}
        />
      </div>
      <div className="mt-6">
        <JobsChange months={months} colors={{ full: WORKING, part: MORE_HOURS }} />
      </div>
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 5 · hours */

function Hours({ d }: { d: JobsDetailData }) {
  // Average weekly hours per worker: monthly hours ÷ employed ÷ weeks in that month.
  const weekly: Point[] = d.hours
    .map((h) => {
      const e = d.employed.find((x) => x.date === h.date)?.value;
      const [y, m] = h.date.split("-").map(Number);
      const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
      return e ? { date: h.date, value: h.value / e / (days / 7) } : undefined;
    })
    .filter((p): p is Point => p !== undefined);
  if (weekly.length < 13) return null;
  const now = weekly[weekly.length - 1];
  const recent = weekly.slice(-12);
  const avg12 = recent.reduce((a, p) => a + p.value, 0) / recent.length;
  const years = [...new Set(weekly.map((p) => p.date.slice(0, 4)))];
  const byYear = years.map((y) => {
    const pts = weekly.filter((p) => p.date.startsWith(y));
    return { y, v: pts.reduce((a, p) => a + p.value, 0) / pts.length, partial: pts.length < 12 };
  });
  const first = byYear[0];
  const totalBn = last(d.hours).value / 1e6; // thousands of hours → billions
  return (
    <Chapter
      k="unemployment"
      color={VIOLET}
      id="hours"
      n={6}
      name="Hours worked"
      title={
        <>
          The average worker puts in <span style={{ color: VIOLET }}>{avg12.toFixed(1)} hours</span> a week.
        </>
      }
      facts={[
        { label: `In ${first.y}`, value: `${first.v.toFixed(1)} hours` },
        { label: `Hours worked in ${fmtMonthLong(now.date).split(" ")[0]}`, value: `${totalBn.toFixed(2)} billion` },
      ]}
      note={`Hours worked in all jobs each month, divided by the number employed and the weeks in that month; the headline is the average of the last 12 months. Source: ABS Labour Force, seasonally adjusted, ${fmtMonthLong(now.date)}.`}
    >
      <p className="mb-6 text-[16px] font-medium">Average weekly hours per worker, each year</p>
      <YearDots years={byYear} accent={VIOLET} unit="hours a week" />
      {byYear[byYear.length - 1].partial && <p className="mt-4 text-[13px] text-[#a3a5bb]">* {byYear[byYear.length - 1].y} so far. The scale starts at {Math.floor(Math.min(...byYear.map((b) => b.v)) - 0.5)} hours, not zero.</p>}
    </Chapter>
  );
}

/* ------------------------------------------------------------------ 6 · since 1978 */

function LongRun({ d }: { d: JobsDetailData }) {
  const now = last(d.rate);
  const values = d.rate.map((p) => p.value);
  const lower = values.filter((v) => v < now.value - 1e-9).length;
  const sortedV = [...values].sort((a, b) => a - b);
  const median = sortedV.length % 2 ? sortedV[(sortedV.length - 1) / 2] : (sortedV[sortedV.length / 2 - 1] + sortedV[sortedV.length / 2]) / 2;
  const highP = d.rate.reduce((a, b) => (b.value > a.value ? b : a));
  const start = d.rate[0].date.slice(0, 4);
  return (
    <Chapter
      k="unemployment"
      color={VIOLET}
      id="history"
      n={7}
      name={`Since ${start}`}
      title={
        <>
          Unemployment has been lower than today in only <span style={{ color: VIOLET }}>{Math.round((lower / values.length) * 100)}%</span> of months since {start}.
        </>
      }
      facts={[
        { label: "Highest", value: `${pct1(highP.value)} · ${monYY(highP.date)}` },
        { label: "The middle month", value: pct1(median) },
      ]}
      note={`Every month of the seasonally adjusted rate, ${monYY(d.rate[0].date)} – ${monYY(now.date)}. Source: ABS Labour Force.`}
    >
      <p className="mb-10 text-[16px] font-medium">How often the rate has been at each level</p>
      <DotHistogram values={values} now={now.value} accent={VIOLET} />
    </Chapter>
  );
}

function Unavailable() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-24 sm:px-8">
      <h1 className="text-[40px] font-medium tracking-[-0.03em]">Jobs figures are unavailable right now.</h1>
      <p className="mt-4 text-[18px] text-[#a3a5bb]">The ABS data couldn’t be loaded. Please try again shortly.</p>
    </div>
  );
}
