import Link from "next/link";
import type React from "react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Bars, Money, Pill } from "@/components/fun/dash";
import { Reveal } from "@/components/fun/Reveal";
import { IndicatorIcon } from "@/components/fun/icons";
import { Callout, DecisionTimeline, NextMeeting, NowPill, RateStepChart } from "@/components/fun/charts";
import { CountUp } from "@/components/fun/CountUp";
import { NavLinks } from "@/components/fun/NavLinks";
import { NavShell } from "@/components/fun/NavShell";
import { Switcher, type SwitchOption } from "@/components/fun/Switcher";
import { PendingArea, PendingProvider } from "@/components/Pending";
import {
  getAudUsd,
  getCashRate,
  getRbaSchedule,
  getCpi,
  getGdp,
  getGold,
  getToday,
  getUnemployment,
  META,
  snapshot,
  type CashRateData,
  type IndicatorKey,
  type IndicatorMeta,
  type Loaded,
} from "@/lib/data/indicators";
import { fmtDay, fmtDayLong, fmtDayShort, fmtMonth, fmtMonthLong, fmtPeriod, inDays } from "@/lib/format";
import { addDays, addMonths, addYears, between, daysBetween, indexAt, toDate, valueAt, type Point } from "@/lib/series";
import { cashRateStatus, statusFor, type BadgeTone, type Status } from "@/lib/status";
import { rateStatus } from "@/lib/view";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600"] });

const VIEWS = [
  { key: "now", years: 0, label: "Today", short: "Today" },
  { key: "1y", years: 1, label: "1 year ago", short: "1 yr" },
  { key: "5y", years: 5, label: "5 years ago", short: "5 yrs" },
  { key: "10y", years: 10, label: "10 years ago", short: "10 yrs" },
] as const;

const MOODS = ["Struggling", "Under pressure", "Mixed", "Steady", "Strong"];
const WEEKDAY_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Official sources, what each provides, and which indicators it feeds. */
const SOURCES: { name: string; mark: string; color: string; what: string; href: string; feeds: IndicatorKey[] }[] = [
  { name: "Reserve Bank of Australia", mark: "RBA", color: "#1ea7fd", what: "Cash rate decisions and exchange rates", href: "https://www.rba.gov.au/statistics/", feeds: ["cash-rate", "audusd"] },
  { name: "Australian Bureau of Statistics", mark: "ABS", color: "#8f7bff", what: "Inflation, jobs and GDP figures", href: "https://www.abs.gov.au/statistics", feeds: ["cpi", "unemployment", "gdp"] },
  { name: "gold-api.com", mark: "Au", color: "#e8d39b", what: "Today’s gold price", href: "https://gold-api.com", feeds: ["gold"] },
  { name: "freegoldapi.com", mark: "Au", color: "#e8d39b", what: "Gold price history", href: "https://freegoldapi.com", feeds: ["gold"] },
];

/** Each indicator's chapter colour, for its icon. */
const KEY_HUE: Record<IndicatorKey, string> = {
  "cash-rate": "#1ea7fd",
  cpi: "#f96b75",
  unemployment: "#8f7bff",
  gdp: "#4fd8f5",
  audusd: "#5be3c1",
  gold: "#e8d39b",
};
const SLIDE_KEY: Record<string, IndicatorKey> = { rates: "cash-rate", prices: "cpi", jobs: "unemployment", growth: "gdp", dollar: "audusd", gold: "gold" };

/** One indicator's part in the overall read. */
type Verdict = { k: IndicatorKey; name: string; href: string; value: string; why: string; tone: BadgeTone };
/** How far a verdict pulls the overall read: up, down, or a little down for "watch". */
const pull = (tone: BadgeTone) => (tone === "good" ? 1 : tone === "bad" ? -1 : tone === "warn" ? -0.5 : 0);
/** Red to green, one colour per step of the overall read. */
const MOOD_COLORS = ["#f96b75", "#ffa26b", "#e8d39b", "#4fd8f5", "#5be3c1"];

/** One colour per chapter, so each part of the page has its own look. */
const HUE = {
  rates: "#1ea7fd", // orange
  prices: "#f96b75", // pink
  jobs: "#8f7bff", // violet
  growth: "#4fd8f5", // green
  aud: "#5be3c1", // blue
  gold: "#e8d39b", // yellow
};

type Series = Loaded<{ series: Point[]; nextRelease?: string }>;
type Stat = { snap: NonNullable<ReturnType<typeof snapshot>>; series: Point[]; status?: Status; next?: string } | undefined;

export const metadata: Metadata = {
  title: "Australia’s economy today · Simple Metrics",
  description: "Australia’s cash rate, inflation, unemployment, GDP growth, the Australian dollar and gold, explained in plain English from official RBA and ABS data.",
};

export default async function Home({ searchParams }: PageProps<"/">) {
  const { view: viewParam } = await searchParams;
  const view = VIEWS.find((v) => v.key === viewParam) ?? VIEWS[0];
  const now = await getToday();
  const asOf = addYears(now, -view.years);
  const isNow = view.years === 0;
  const pastAsOf = isNow ? undefined : asOf;

  const [audusd, gold, cash, schedule, cpi, unemployment, gdp] = await Promise.all([
    getAudUsd(),
    getGold(),
    getCashRate(),
    getRbaSchedule(),
    getCpi(),
    getUnemployment(),
    getGdp(),
  ]);

  const options: SwitchOption[] = VIEWS.map((v) => ({ key: v.key, label: v.label, short: v.short }));

  const stat = (meta: IndicatorMeta, r: Series): Stat => {
    if (!r.ok) return undefined;
    const snap = snapshot(meta, r.data.series, pastAsOf);
    if (!snap) return undefined;
    return {
      snap,
      series: r.data.series,
      status: statusFor(meta.key, snap.current.value, r.data.series, snap.current.date),
      next: isNow ? r.data.nextRelease : undefined,
    };
  };
  const cpiS = stat(META.cpi, cpi);
  const jobS = stat(META.unemployment, unemployment);
  const gdpS = stat(META.gdp, gdp);

  // The overall read: all six indicators, each pulling the verdict up, down or neither.
  const cashS = cash.ok ? snapshot(META["cash-rate"], cash.data.series, asOf) : undefined;
  const cashTone = cash.ok ? cashRateStatus(cash.data.decisions, asOf) : undefined;
  const audS = audusd.ok ? snapshot(META.audusd, audusd.data.series, pastAsOf) : undefined;
  const audAgo = audS && audusd.ok ? valueAt(audusd.data.series, addYears(audS.current.date, -1)) : undefined;
  const audChange = audS && audAgo ? ((audS.current.value - audAgo) / audAgo) * 100 : undefined;
  const goldS = gold.ok ? snapshot(META.gold, gold.data.series, pastAsOf) : undefined;
  const verdicts = [
    cashS && cashTone && { k: "cash-rate" as IndicatorKey, name: "Cash rate", href: "#rates", value: `${cashS.current.value.toFixed(2)}%`, why: cashTone.text, tone: cashTone.tone },
    cpiS?.status && { k: "cpi" as IndicatorKey, name: "Inflation", href: "#prices", value: `${cpiS.snap.current.value.toFixed(1)}%`, why: cpiS.status.text, tone: cpiS.status.tone },
    jobS?.status && { k: "unemployment" as IndicatorKey, name: "Unemployment", href: "#jobs", value: `${jobS.snap.current.value.toFixed(1)}%`, why: jobS.status.text, tone: jobS.status.tone },
    gdpS?.status && { k: "gdp" as IndicatorKey, name: "GDP growth", href: "#growth", value: `${gdpS.snap.current.value.toFixed(1)}%`, why: gdpS.status.text, tone: gdpS.status.tone },
    audS &&
      audChange !== undefined && {
        k: "audusd" as IndicatorKey,
        name: "Australian dollar",
        href: "#dollar",
        value: `US$${audS.current.value.toFixed(4)}`,
        why: `${audChange >= 0 ? "Up" : "Down"} ${Math.abs(audChange).toFixed(1)}% on a year ago`,
        tone: (audChange > 2 ? "good" : audChange < -2 ? "warn" : "neutral") as BadgeTone,
      },
    goldS && { k: "gold" as IndicatorKey, name: "Gold", href: "#gold", value: `A$${goldS.current.value.toFixed(2)}`, why: "Context only", tone: "neutral" as BadgeTone },
  ].filter(Boolean) as Verdict[];
  const score = verdicts.reduce((sum, v) => sum + pull(v.tone), 0);
  const mood = verdicts.length ? Math.round(((score + verdicts.length) / (2 * verdicts.length)) * 4) : 2;

  // Front page: the lead story is picked from the data.
  const cashSnap = cash.ok ? snapshot(META["cash-rate"], cash.data.series, asOf) : undefined;
  const lastMove = cash.ok ? rateStatus(cash.data.decisions, asOf).lastChange : undefined;
  const front =
    cashSnap && lastMove && daysBetween(lastMove.date, asOf) <= 92
      ? { href: "#rates", first: `The RBA ${lastMove.change > 0 ? "lifted" : "cut"} Australia’s cash rate.`, now: `${cashSnap.current.value.toFixed(2)}%` }
      : cpiS?.status?.tone === "bad"
        ? { href: "#prices", first: "Australian inflation is above target.", now: `${cpiS.snap.current.value.toFixed(1)}%` }
        : { href: "#all", first: `Australia’s economy looks ${MOODS[mood].toLowerCase()}.`, now: undefined };
  const numbers = [
    cpiS && `Across Australia, inflation is ${cpiS.snap.current.value.toFixed(1)}%`,
    jobS && `unemployment ${jobS.snap.current.value.toFixed(1)}%`,
    gdpS && `growth ${gdpS.snap.current.value.toFixed(1)}%`,
  ].filter(Boolean) as string[];

  return (
    <PendingProvider>
      <div className={`fun ${jakarta.className} min-h-screen overflow-x-clip bg-[#1c1d27] text-[#f4f5fa] antialiased`}>
        {/* ------------------------------------------------------------ nav */}
        <a
          href="#main"
          className="sr-only z-50 rounded-full bg-[#1ea7fd] px-4 py-2 text-[14px] font-semibold text-[#08213a] focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
        >
          Skip to content
        </a>
        <NavShell>
          <div className="mx-auto flex h-20 max-w-[1200px] items-center justify-between gap-3 border-b border-white/[0.08] px-1 sm:px-2 transition-[height,max-width,border-radius,background-color,box-shadow,padding,border-color] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-data-[scrolled=true]:h-14 group-data-[scrolled=true]:max-w-[1100px] group-data-[scrolled=true]:rounded-full group-data-[scrolled=true]:border-transparent group-data-[scrolled=true]:bg-[#232430]/[0.88] group-data-[scrolled=true]:pr-2 group-data-[scrolled=true]:pl-2.5 group-data-[scrolled=true]:sm:pl-3 group-data-[scrolled=true]:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_12px_32px_-12px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.14)] group-data-[scrolled=true]:backdrop-blur-2xl group-data-[scrolled=true]:backdrop-saturate-150">
            <Link
              href="/"
              aria-label={`Simple Metrics, ${WEEKDAY_LONG[toDate(asOf).getUTCDay()]} ${fmtDayLong(asOf)}${isNow ? ", live" : ""}`}
              className="flex shrink-0 items-center gap-3 rounded-full pr-2"
            >
              <span
                className="grid size-12 place-items-center rounded-full bg-white/[0.04] text-[20px] font-medium tracking-[-0.02em] text-[#4ea8ff] tabular-nums ring-1 ring-white/[0.1] transition-[width,height,font-size] duration-500 group-data-[scrolled=true]:size-10 group-data-[scrolled=true]:text-[17px]"
                aria-hidden="true"
              >
                {toDate(asOf).getUTCDate()}
              </span>
              <span className="hidden text-[14px] leading-[1.25] text-[#f4f5fa] sm:block" aria-hidden="true">
                {WEEKDAY_LONG[toDate(asOf).getUTCDay()].slice(0, 3)},
                <br />
                {fmtMonthLong(asOf).split(" ")[0]} <span className="text-[#a8aac0]">{asOf.slice(0, 4)}</span>
              </span>
            </Link>

            <NavLinks />

            <Switcher options={options} current={view.key} />
          </div>
        </NavShell>

        <PendingArea>
          <main id="main" tabIndex={-1} className="outline-none">
          {/* ---------------------------------------------- slide 1: hero */}
          <section className="mx-auto flex max-w-[1200px] flex-col items-start justify-center px-4 pt-16 pb-10 text-left sm:min-h-[min(88vh,820px)] sm:px-8 sm:py-20">
            <Reveal delay={80}>
              <h1 className="max-w-[22ch] text-[40px] leading-[1.08] font-medium tracking-[-0.035em] sm:text-[68px]">
                {front.first}
                {front.now && (
                  <>
                    <br />
                    It’s now <span className="text-[var(--c,#1ea7fd)]"><CountUp text={front.now} /></span>.
                  </>
                )}
              </h1>
            </Reveal>
            {numbers.length > 0 && (
              <Reveal delay={160}>
                <p className="mt-8 max-w-[28ch] text-[28px] leading-[1.25] tracking-[-0.02em] text-[#9294ae] sm:text-[44px]">
                  {numbers.length > 1 ? `${numbers.slice(0, -1).join(", ")} and ${numbers[numbers.length - 1]}` : numbers[0]}.
                </p>
              </Reveal>
            )}
            <Reveal delay={240}>
              <div className="mt-12 flex flex-wrap gap-3">
                <a href={front.href} className="rounded-full bg-[var(--c,#1ea7fd)] px-6 py-3 text-[15px] font-semibold text-[#08213a] transition hover:bg-[#4cbafd]">
                  Read the story ↓
                </a>
                <a href="#all" className="rounded-full px-6 py-3 text-[15px] font-medium ring-1 ring-white/15 transition hover:bg-white/5 max-sm:hidden">
                  See all six
                </a>
              </div>
            </Reveal>
          </section>

          {/* ---------------------------------------------- the verdict, straight after the headline */}
          <section className="bg-[#222330]">
            <Slide>
              <Reveal>
                <p className="text-[64px] leading-none font-medium text-[var(--c,#1ea7fd)]" aria-hidden="true">
                  “
                </p>
                <h2 className="mt-2 max-w-[20ch] text-[40px] leading-[1.1] font-medium tracking-[-0.035em] sm:text-[64px]">
                  Overall, Australia’s economy looks <span style={{ color: MOOD_COLORS[mood] }}>{MOODS[mood].toLowerCase()}</span>.
                </h2>
              </Reveal>
              <Reveal delay={120}>
                <MoodScale selected={mood} items={verdicts} />
              </Reveal>
            </Slide>
          </section>

          {/* ---------------------------------------------- indicator slides */}
          <RatesSlide result={cash} asOf={asOf} isNow={isNow} schedule={schedule.ok ? schedule.data : []} />
          <PricesSlide s={cpiS} />
          <JobsSlide s={jobS} />
          <GrowthSlide s={gdpS} />
          <MarketSlide
            id="dollar"
            eyebrow="5 · Australian dollar"
            color={HUE.aud}
            result={audusd}
            meta={META.audusd}
            asOf={pastAsOf}
            fmt={(v) => `US$${v.toFixed(4)}`}
            title={(v) => (
              <>
                A$1 buys <span className="text-[var(--c)]"><CountUp text={`US$${v.toFixed(4)}`} /></span>.
              </>
            )}
            meaning="A higher number makes overseas trips, imports and online shopping from abroad cheaper."
          />
          <MarketSlide
            id="gold"
            eyebrow="6 · Gold"
            color={HUE.gold}
            result={gold}
            meta={META.gold}
            asOf={pastAsOf}
            fmt={(v) => `A$${v.toFixed(2)}`}
            title={(v) => (
              <>
                Gold costs <span className="text-[var(--c)]"><CountUp text={`A$${v.toFixed(2)}`} /></span> a gram.
              </>
            )}
            meaning="People often buy gold as a safe store of value when they are worried about the economy."
          />

          {/* ---------------------------------------------- all six */}
          <Slide id="all" center className="max-sm:hidden">
            <Reveal>
              <h2 className="text-[40px] leading-[1.08] font-medium tracking-[-0.035em] sm:text-[64px]">
                One page
                <br />
                for all six numbers.
              </h2>
            </Reveal>
            <div className="mt-14 grid w-full grid-flow-dense grid-cols-1 gap-4 text-left md:grid-cols-2 lg:grid-cols-12">
              <Tile delay={0} meta={META["cash-rate"]} result={cash} asOf={asOf} name="Cash rate" color={HUE.rates} big place="md:col-span-2 lg:col-span-7 lg:row-span-2" />
              <Tile delay={60} meta={META.cpi} result={cpi} asOf={pastAsOf} name="Inflation" color={HUE.prices} place="lg:col-span-5" />
              <Tile delay={120} meta={META.unemployment} result={unemployment} asOf={pastAsOf} name="Unemployment" color={HUE.jobs} place="lg:col-span-5" />
              <Tile delay={0} meta={META.gdp} result={gdp} asOf={pastAsOf} name="GDP growth" color={HUE.growth} place="lg:col-span-5" />
              <Tile delay={60} meta={META.audusd} result={audusd} asOf={pastAsOf} name="Australian dollar" color={HUE.aud} big place="md:col-span-2 lg:col-span-7 lg:row-span-2" />
              <Tile delay={120} meta={META.gold} result={gold} asOf={pastAsOf} name="Gold, per gram" color={HUE.gold} place="lg:col-span-5" />
            </div>
          </Slide>

          {/* ---------------------------------------------- closing */}
          <Slide center>
            <Reveal>
              <h2 className="text-[44px] leading-[1.05] font-medium tracking-[-0.04em] sm:text-[80px]">
                See what moved.
                <br />
                <span className="text-[#9294ae]">Know what’s next.</span>
              </h2>
            </Reveal>
            <Reveal delay={120}>
              <div className="mx-auto mt-12 flex max-w-[760px] flex-wrap justify-center gap-2.5">
                {[META["cash-rate"], META.cpi, META.unemployment, META.gdp, META.audusd, META.gold].map((m) => (
                  <Link
                    key={m.key}
                    href={m.href}
                    style={{ "--k": KEY_HUE[m.key] } as React.CSSProperties}
                    className="group/link inline-flex items-center gap-2.5 rounded-full px-5 py-3 text-[15px] font-medium text-[#d7d9e6] ring-1 ring-white/15 transition-[background-color,color,box-shadow] duration-300 hover:bg-[color-mix(in_srgb,var(--k)_14%,transparent)] hover:text-white hover:ring-[color-mix(in_srgb,var(--k)_60%,transparent)] focus-visible:bg-[color-mix(in_srgb,var(--k)_14%,transparent)] focus-visible:text-white"
                  >
                    <IndicatorIcon k={m.key} color={KEY_HUE[m.key]} size={24} tile={false} />
                    {m.name}
                    <span className="text-[var(--k)] transition-transform duration-300 group-hover/link:translate-x-1 group-focus-visible/link:translate-x-1" aria-hidden="true">
                      →
                    </span>
                  </Link>
                ))}
              </div>
            </Reveal>
          </Slide>
          </main>
        </PendingArea>

        {/* ------------------------------------------------------------ footer */}
        <footer className="mt-10 overflow-hidden rounded-t-[40px] bg-[#222330]">
          <div className="mx-auto max-w-[1200px] px-5 pt-14 sm:px-8">
            {/* brand row */}
            <div className="flex flex-wrap items-start justify-between gap-6 border-b border-white/10 pb-10">
              <div className="max-w-[44ch]">
                <Link href="/" className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-full bg-[#f4f5fa] text-[14px] font-semibold text-[#1c1d27]">Au</span>
                  <span className="text-[18px] font-medium">Simple Metrics</span>
                </Link>
                <p className="mt-4 text-[15px] leading-relaxed text-[#a3a5bb]">Australia’s economy in six numbers, explained in plain English from official data.</p>
              </div>
              <a href="#top" className="rounded-full px-5 py-2.5 text-[14px] font-medium ring-1 ring-white/15 transition hover:bg-white/5">
                Back to top ↑
              </a>
            </div>

            {/* where the numbers come from */}
            <section aria-labelledby="sources-title" className="border-b border-white/10 py-10">
              <h2 id="sources-title" className="text-[13px] font-medium text-[#9294ae]">
                Data extracted from
              </h2>
              <ul className="mt-5 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4">
                {SOURCES.map((src) => (
                  <li key={src.name}>
                    <a
                      href={src.href}
                      target="_blank"
                      rel="noreferrer"
                      className="group flex h-full flex-col rounded-2xl bg-[#2a2b3a] p-4 ring-1 ring-white/[0.06] transition-[background-color,translate] duration-300 hover:-translate-y-0.5 hover:bg-[#30313f]"
                    >
                      <span className="flex items-center justify-between">
                        <span
                          className="grid h-8 min-w-8 place-items-center rounded-full px-2 text-[11px] font-bold tracking-wide"
                          style={{ background: `color-mix(in srgb, ${src.color} 18%, transparent)`, color: src.color }}
                          aria-hidden="true"
                        >
                          {src.mark}
                        </span>
                        <span className="text-[#9294ae] transition-[color,translate] duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" aria-hidden="true">
                          ↗
                        </span>
                      </span>
                      <span className="mt-3 text-[15px] font-medium text-[#f4f5fa]">
                        {src.name}
                        <span className="sr-only"> (opens in a new tab)</span>
                      </span>
                      <span className="mt-1 text-[13px] leading-snug text-[#a3a5bb]">{src.what}</span>
                      <span className="mt-auto flex items-center gap-1.5 pt-4" aria-label={`Feeds: ${src.feeds.map((k) => META[k].name).join(", ")}`}>
                        {src.feeds.map((k) => (
                          <IndicatorIcon key={k} k={k} color={KEY_HUE[k]} size={22} />
                        ))}
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>

            {/* columns */}
            <div className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr]">
              <nav aria-label="Indicators">
                <p className="text-[13px] font-medium text-[#9294ae]">Indicators</p>
                <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3">
                  {[META["cash-rate"], META.cpi, META.unemployment, META.gdp, META.audusd, META.gold].map((m) => (
                    <li key={m.key}>
                      <Link href={m.href} className="flex items-center gap-2.5 text-[14px] text-[#d3d5e3] transition-colors hover:text-white">
                        <IndicatorIcon k={m.key} color={KEY_HUE[m.key]} size={26} />
                        {{ "cash-rate": "Cash rate", cpi: "Inflation", unemployment: "Unemployment", gdp: "GDP growth", audusd: "Australian dollar", gold: "Gold" }[m.key]}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>


              <div>
                <p className="text-[13px] font-medium text-[#9294ae]">About the figures</p>
                <p className="mt-4 flex items-center gap-2 text-[14px] text-[#d3d5e3]">
                  <span className={`size-2 rounded-full bg-[#1ea7fd] ${isNow ? "fun-pulse" : ""}`} aria-hidden="true" />
                  {isNow ? "Live, refreshed every few hours" : `As published by ${fmtDay(asOf)}`}
                </p>
                <p className="mt-3 text-[14px] leading-relaxed text-[#a3a5bb]">
                  Each number is shown as its source publishes it. Use the time switcher at the top to see the economy as it was 1, 5 or 10 years ago.
                </p>
              </div>
            </div>

            {/* bottom bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 py-6 text-[13px] text-[#9294ae]">
              <span>Public data from the RBA and ABS · Not financial advice</span>
              <span>Simple Metrics · {asOf.slice(0, 4)}</span>
            </div>
          </div>
        </footer>
      </div>
    </PendingProvider>
  );
}

/* ------------------------------------------------------------------ pieces */





type Point_ = {
  kind: "up" | "down" | "time" | "target" | "good" | "bad" | "info";
  /** Small grey label above the value, e.g. "1-year change". */
  label: string;
  text: string;
  /** What the move means: colours the icon teal (good) or red (bad) regardless of direction. */
  tone?: "good" | "bad";
};

/** Small round icon at the start of a key-point chip. */
function PointIcon({ kind, tone }: { kind: Point_["kind"]; tone?: Point_["tone"] }) {
  const meaning = tone ?? (kind === "good" ? "good" : kind === "bad" ? "bad" : undefined);
  const color = meaning === "bad" ? "#f96b75" : meaning === "good" ? "#5be3c1" : "var(--c, #1ea7fd)";
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${color} 18%, transparent)`, color }} aria-hidden="true">
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        {kind === "up" && <path d="M12 19V5M6 11l6-6 6 6" />}
        {kind === "down" && <path d="M12 5v14M6 13l6 6 6-6" />}
        {kind === "time" && (
          <>
            <circle cx="12" cy="12" r="8" />
            <path d="M12 8v4l3 2" />
          </>
        )}
        {kind === "target" && (
          <>
            <circle cx="12" cy="12" r="8" />
            <circle cx="12" cy="12" r="3" />
          </>
        )}
        {kind === "good" && <path d="M5 12l5 5 9-10" />}
        {kind === "bad" && <path d="M12 7v6M12 17h.01" />}
        {kind === "info" && <path d="M12 11v6M12 7h.01" />}
      </svg>
    </span>
  );
}


/** A full-height "slide". */
function Slide({ id, center = false, color, className = "", children }: { id?: string; center?: boolean; color?: string; className?: string; children: ReactNode }) {
  return (
    <section
      id={id}
      style={color ? ({ "--c": color } as React.CSSProperties) : undefined}
      className={`mx-auto flex max-w-[1200px] scroll-mt-16 flex-col justify-center px-4 py-14 sm:min-h-[min(90vh,860px)] sm:px-8 sm:py-24 ${center ? "items-center text-center" : ""} ${className}`}
    >
      {children}
    </section>
  );
}


/** Indicator slide: label, huge sentence, grey follow-up, then one big visual. */
function IndicatorSlide({
  id,
  eyebrow,
  title,
  points = [],
  note,
  href,
  visual,
  color,
}: {
  color?: string;
  id: string;
  eyebrow: string;
  title: ReactNode;
  /** Key facts shown as a row under the headline. */
  points?: Point_[];
  /** One plain sentence on why this number matters. */
  note?: string;
  href: string;
  visual: ReactNode;
}) {
  return (
    <Slide id={id} color={color}>
      <Reveal>
        <div className="flex items-center gap-3">
          {SLIDE_KEY[id] && <IndicatorIcon k={SLIDE_KEY[id]} color="var(--c, #1ea7fd)" size={44} />}
          <p className="leading-tight">
            <span className="block text-[13px] text-[#9294ae]">Chapter {eyebrow.split(" · ")[0]}</span>
            <span className="block text-[17px] font-medium text-[#f4f5fa]">{eyebrow.split(" · ")[1] ?? eyebrow}</span>
          </p>
        </div>
        <h2 className="mt-6 max-w-[16ch] text-[44px] leading-[1.05] font-medium tracking-[-0.04em] sm:text-[84px]">{title}</h2>
      </Reveal>
      {points.length > 0 && (
        <Reveal delay={100}>
          <dl className="mt-8 grid gap-5 sm:flex sm:flex-wrap sm:gap-y-4">
            {points.map((pt, i) => (
              <div key={pt.label} className={`flex items-center gap-3 sm:pr-8 ${i > 0 ? "sm:border-l sm:border-white/10 sm:pl-8" : ""}`}>
                {pt.kind !== "info" && <PointIcon kind={pt.kind} tone={pt.tone} />}
                <div>
                  <dt className="text-[13px] text-[#9294ae]">{pt.label}</dt>
                  <dd className="mt-0.5 text-[18px] font-medium text-[#f4f5fa] sm:text-[20px]">{pt.text}</dd>
                </div>
              </div>
            ))}
          </dl>
          {note && <p className="mt-5 max-w-[56ch] text-[17px] leading-relaxed text-[#a3a5bb] sm:text-[18px]">{note}</p>}
        </Reveal>
      )}
      <Reveal delay={200} className="mt-12">
        <div className="rounded-[28px] bg-[#262735] p-5 sm:rounded-[36px] sm:p-10">
          {visual}
        </div>
      </Reveal>
      <Reveal delay={260}>
        <Link href={href} className="group mt-8 inline-flex items-center gap-2 text-[17px] font-medium text-[var(--c,#1ea7fd)]">
          Read the full story
          <span className="transition-transform group-hover:translate-x-1" aria-hidden="true">
            →
          </span>
        </Link>
      </Reveal>
    </Slide>
  );
}

function Ends({ from, to }: { from?: string; to?: string }) {
  if (!from || !to) return null;
  return (
    <p className="mt-3 flex justify-between text-[14px] text-[#9294ae]" aria-hidden="true">
      <span>{from}</span>
      <span>{to}</span>
    </p>
  );
}

function Unavailable({ id, eyebrow, href }: { id: string; eyebrow: string; href: string }) {
  return <IndicatorSlide id={id} eyebrow={eyebrow} title="No data right now." note="Please check back soon." href={href} visual={null} />;
}

/* ---------------------------------------------------------------- slides */

function RatesSlide({ result, asOf, isNow, schedule }: { result: Loaded<CashRateData>; asOf: string; isNow: boolean; schedule: string[] }) {
  const snap = result.ok ? snapshot(META["cash-rate"], result.data.series, asOf) : undefined;
  if (!result.ok || !snap) return <Unavailable id="rates" eyebrow="Interest rates" href="/cash-rate" />;
  const { series, decisions } = result.data;
  const last = rateStatus(decisions, asOf).lastChange;
  const steps = decisions.filter((x) => x.date <= asOf).slice(-24);
  const next = isNow ? schedule.find((x) => x >= asOf) : undefined;
  const prev = next ? [...schedule].reverse().find((x) => x < next) : undefined;
  const daysLeft = next ? daysBetween(asOf, next) : undefined;
  const from = addYears(asOf, -3);
  const before = [...series].reverse().find((p) => p.date < from);
  const line = [...(before ? [{ date: from, value: before.value }] : []), ...series.filter((p) => p.date >= from && p.date <= asOf), { date: asOf, value: snap.current.value }];

  return (
    <IndicatorSlide
      id="rates"
      color={HUE.rates}
      eyebrow="1 · Interest rates"
      title={
        <>
          The cash rate is <span className="text-[var(--c,#1ea7fd)]"><CountUp text={`${snap.current.value.toFixed(2)}%`} /></span>.
        </>
      }
      points={[
        ...(last
          ? [
              {
                kind: (last.change > 0 ? "up" : "down") as Point_["kind"],
                tone: (last.change > 0 ? "bad" : "good") as Point_["tone"],
                label: "Last move",
                text: `${last.change > 0 ? "+" : "−"}${Math.abs(last.change).toFixed(2)} pts · ${fmtMonth(last.date)}`,
              },
            ]
          : []),
        ...(next && daysLeft !== undefined ? [{ kind: "time" as const, label: "Next decision", text: `${fmtDayShort(next)} · ${inDays(daysLeft)}` }] : []),
      ]}
      note="Banks base their mortgage, loan and savings rates on this rate."
      href="/cash-rate"
      visual={
        <div>
          <div className="flex items-center justify-between">
            <p className="text-[16px] font-medium">Past 3 years</p>
            <Pill>RBA</Pill>
          </div>
          <div className="mt-6">
            <RateStepChart points={line} now={snap.current.value} />
          </div>

          <div className="mt-12 grid gap-12 border-t border-white/5 pt-10 max-sm:[&>*:nth-child(n+2)]:hidden lg:mt-10 lg:grid-cols-[1.6fr_1fr] lg:gap-12 lg:pt-8">
            <DecisionTimeline steps={steps} />
            {next && prev && daysLeft !== undefined ? (
              <NextMeeting prev={prev} next={next} today={asOf} />
            ) : (
              <div>
                <p className="text-[16px] font-medium">Last move</p>
                <p className="mt-3 text-[28px] font-medium tracking-tight">{last ? fmtMonth(last.date) : "None recently"}</p>
              </div>
            )}
          </div>
        </div>
      }
    />
  );
}




/**
 * Each reading compared with the one before, oldest on the left: an arrow
 * up or down, a dash when it barely moved, with years marked underneath.
 */
function MoveTimeline({
  points,
  heading,
  words,
  unit,
  quarterly = false,
  percent = false,
  level = (v: number) => `${v.toFixed(1)}%`,
}: {
  points: Point[];
  heading: string;
  words: { up: string; down: string; flat: string };
  unit: string;
  quarterly?: boolean;
  /** Changes as % of the previous reading (prices) instead of points (rates). */
  percent?: boolean;
  /** How to show a reading's level in tooltips. */
  level?: (v: number) => string;
}) {
  // The change from one reading to the next, for the last 12 readings.
  // A step much longer than the usual spacing crosses a gap where nothing was published.
  const normal = quarterly ? 100 : 45;
  const all = points.slice(1).map((p, i) => ({
    date: p.date,
    from: points[i].date,
    value: p.value,
    diff: percent ? ((p.value - points[i].value) / points[i].value) * 100 : p.value - points[i].value,
    gap: daysBetween(points[i].date, p.date) > normal * 1.6,
  }));
  const moves = all.slice(-12);
  if (!moves.length) return null;
  const startValue = points[points.length - 1 - moves.length]?.value;
  const net = percent && startValue ? ((moves[moves.length - 1].value - startValue) / startValue) * 100 : moves.reduce((sum, m) => sum + m.diff, 0);
  const max = Math.max(0.1, ...moves.map((m) => Math.abs(m.diff)));
  const H = 150; // chart height; zero line in the middle
  const when = (iso: string) => (quarterly ? `${fmtMonth(iso).slice(0, 3)} ’${iso.slice(2, 4)}` : fmtMonth(iso).slice(0, 3));
  const sign = (d: number) => (Math.abs(d) < 0.05 ? "0.0" : `${d > 0 ? "+" : "−"}${Math.abs(d).toFixed(1)}`);
  const flat = (d: number) => Math.abs(d) < 0.05;

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-[16px] font-medium">
          {heading} <span className="text-[#9294ae]">· change in {unit === "%" ? "%" : unit}</span>
        </p>
        <p className="text-[14px] text-[#a3a5bb]">
          Net over {Math.max(1, Math.round(daysBetween(points[points.length - 1 - moves.length]?.date ?? moves[0].from, moves[moves.length - 1].date) / (quarterly ? 91.3 : 30.44)))}{" "}
          {quarterly ? "quarters" : "months"}:{" "}
          <span className="font-semibold tabular-nums" style={{ color: flat(net) ? "#f4f5fa" : net > 0 ? "var(--c)" : "#f4f5fa" }}>
            {sign(net)} {unit}
          </span>
        </p>
      </div>
      <p className="sr-only">
        Change from the reading before, oldest to newest: {moves.map((m) => `${m.gap ? `${when(m.from)} to ${when(m.date)} (across a data gap)` : when(m.date)} ${sign(m.diff)} ${unit}`).join(", ")}. Net {sign(net)} {unit}.
      </p>

      <div className="relative mt-5" style={{ height: H }} aria-hidden="true">
        {/* zero line */}
        <span className="absolute inset-x-0 top-1/2 border-t border-white/20" />
        <span className="absolute top-1/2 -left-1 -translate-x-full -translate-y-1/2 text-[11px] text-[#9294ae]">0</span>
        <div className="absolute inset-0 flex gap-1.5">
          {moves.map((m) => {
            const h = (Math.abs(m.diff) / max) * (H / 2 - 22);
            const up = m.diff > 0;
            return (
              <div key={m.date} className="relative flex-1" title={`${when(m.date)}: ${level(m.value)} (${sign(m.diff)} ${unit})`}>
                {flat(m.diff) ? (
                  <span className="absolute top-1/2 left-1/2 h-1 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#6c6e88]" />
                ) : (
                  <span
                    className={`fun-grow absolute inset-x-0 ${up ? "rounded-t-md" : "rounded-b-md"}`}
                    style={{
                      transformOrigin: up ? "bottom" : "top",
                      transitionDelay: `${300 + moves.indexOf(m) * 45}ms`,
                      height: Math.max(3, h),
                      [up ? "bottom" : "top"]: "50%",
                      background: m.gap ? "transparent" : up ? "var(--c)" : "#f4f5fa",
                      border: m.gap ? "1.5px dashed #6c6e88" : undefined,
                    }}
                  />
                )}
                <span
                  className="absolute left-1/2 -translate-x-1/2 text-[11px] font-medium whitespace-nowrap tabular-nums sm:text-[12px]"
                  style={
                    flat(m.diff)
                      ? { top: "50%", marginTop: 6, color: "#9294ae" }
                      : up
                        ? { bottom: `calc(50% + ${Math.max(3, h) + 3}px)`, color: m.gap ? "#9294ae" : "var(--c)" }
                        : { top: `calc(50% + ${Math.max(3, h) + 3}px)`, color: m.gap ? "#9294ae" : "#f4f5fa" }
                  }
                >
                  {sign(m.diff)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-4 flex gap-1.5" aria-hidden="true">
        {moves.map((m, i) => (
          <span key={m.date} className={`flex-1 text-center text-[11px] sm:text-[12px] ${i === moves.length - 1 ? "font-medium text-[#f4f5fa]" : "text-[#9294ae]"}`}>
            {m.gap ? `${when(m.from)}–${when(m.date)}` : when(m.date)}
          </span>
        ))}
      </div>
      <p className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-[#a3a5bb]" aria-hidden="true">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-[var(--c)]" />
          {words.up[0].toUpperCase() + words.up.slice(1)}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-sm bg-[#f4f5fa]" />
          {words.down[0].toUpperCase() + words.down.slice(1)}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1 w-3 rounded-full bg-[#6c6e88]" />
          {words.flat[0].toUpperCase() + words.flat.slice(1)}
        </span>
        {moves.some((m) => m.gap) && (
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm border-[1.5px] border-dashed border-[#6c6e88]" />
            Across a gap in the data
          </span>
        )}
      </p>
    </div>
  );
}

type Zone = { from: number; to: number; label: string; tone: "good" | "warn" | "bad" | "neutral" };
/** How good a zone is, as a colour: teal good, sand watch, coral bad. */
const ZONE_COLOR = { good: "#5be3c1", warn: "#e8d39b", bad: "#f96b75", neutral: "#a5b4fc" };
type Marker = { value: number; label: string; primary?: boolean; tick?: boolean };

/**
 * A labelled scale. "Now" is a coloured pin above the track; other markers
 * are plain dots on the track (filled for a past value, a ring for the
 * average) explained in one key row underneath. No stems, no floating pills.
 */
function ScaleStrip({
  heading,
  min,
  max,
  format,
  zones,
  markers,
  endLabels,
  trail,
}: {
  /** Draw an arrow from this marker's label (e.g. "A year ago") to "Now". */
  trail?: { from: string; unit: string };
  heading: string;
  min: number;
  max: number;
  format: (v: number) => string;
  zones?: Zone[];
  markers: Marker[];
  endLabels?: [string, string];
}) {
  const pct = (v: number) => Math.min(100, Math.max(0, ((v - min) / (max - min || 1)) * 100));
  const now = markers.find((m) => m.primary);
  const current = now && zones ? (zones.find((z) => now.value >= z.from && now.value < z.to) ?? zones[zones.length - 1]) : undefined;
  const others = markers.filter((m) => !m.primary);
  const trailFrom = trail ? others.find((m) => m.label === trail.from) : undefined;
  const plainZones: Zone[] | undefined = undefined as Zone[] | undefined;
  const zoneRange = (z: Zone) => {
    const k = zones!.indexOf(z);
    if (k === 0) return `< ${format(z.to)}`;
    if (k === zones!.length - 1) return `> ${format(z.from)}`;
    return `${format(z.from)}–${format(z.to)}`;
  };
  const dot = (m: Marker) => (m.tick ? "h-3.5 w-[3px] rounded-full bg-[#d3d5e3]" : "size-3 rounded-full border-2 border-[#d3d5e3] bg-[#262735]");

  return (
    <div role="img" aria-label={`${heading}: ${markers.map((m) => `${m.label} ${format(m.value)}`).join(", ")}${current ? `, in the ${current.label.toLowerCase()} zone` : ""}`}>
      <p className="text-[16px] font-medium">{heading}</p>
      {now && zones && (
        <p className="mt-3 flex flex-wrap items-baseline gap-x-3">
          <span className="text-[36px] leading-none font-medium tracking-[-0.03em] tabular-nums">{format(now.value)}</span>
          {current && (
            <span className="text-[16px] font-medium" style={{ color: ZONE_COLOR[current.tone] }}>
              {current.label}
            </span>
          )}
          {trailFrom && now && (
            <span className="text-[15px] text-[#a3a5bb] tabular-nums">
              {now.value >= trailFrom.value ? "↑" : "↓"} {now.value >= trailFrom.value ? "+" : "−"}
              {Math.abs(now.value - trailFrom.value).toFixed(1)} {trail!.unit} in a year
            </span>
          )}
        </p>
      )}
      {/* A plain range says where today sits instead of repeating the price. */}
      {now && !zones && (
        <p className="mt-3 flex flex-wrap items-baseline gap-x-3">
          <span className="text-[30px] leading-none font-medium tracking-[-0.03em]">
            {pct(now.value) <= 1 ? "At its lowest" : pct(now.value) >= 99 ? "At its highest" : pct(now.value) < 25 ? "Near the low" : pct(now.value) > 75 ? "Near the high" : "In the middle"}
          </span>
          {pct(now.value) > 1 && pct(now.value) < 99 && (
            <span className="text-[15px] text-[#a3a5bb] tabular-nums">{Math.round(pct(now.value))}% of the way from low to high</span>
          )}
        </p>
      )}

      {zones ? (
        <>
          {/* zone bar: equal-width segments so every zone has room for its name */}
          {(() => {
            const n = zones.length;
            const zoneOf = (v: number) => zones.findIndex((z) => v >= z.from && v < z.to) === -1 ? (v < zones[0].from ? 0 : n - 1) : zones.findIndex((z) => v >= z.from && v < z.to);
            const at = (v: number) => {
              const k = zoneOf(v);
              const z = zones[k];
              const t = Math.min(0.94, Math.max(0.06, (v - z.from) / (z.to - z.from || 1)));
              return ((k + t) / n) * 100;
            };
            return (
              <div className="mt-14" aria-hidden="true">
                <div className="relative">
                  {now && (
                    <Callout at={at(now.value)} color="#f4f5fa">
                      Now {format(now.value)}
                    </Callout>
                  )}
                  <div className="flex h-4 gap-1">
                    {zones.map((z) => {
                      const on = z === current;
                      const c = ZONE_COLOR[z.tone];
                      return (
                        <span
                          key={z.label}
                          className="flex-1 first:rounded-l-full last:rounded-r-full"
                          style={{ background: on ? c : `color-mix(in srgb, ${c} 30%, #2e2f3e)` }}
                        />
                      );
                    })}
                  </div>
                  {others.map((m) => (
                    <span
                      key={m.label}
                      className="absolute -top-1.5 -bottom-1.5 w-0 -translate-x-1/2 border-l-2 border-dashed border-[#f4f5fa]/80"
                      style={{ left: `${at(m.value)}%` }}
                    />
                  ))}
                  {now && (
                    <span
                      className="absolute -top-2 -bottom-2 w-1.5 -translate-x-1/2 rounded-full bg-[#f4f5fa] shadow-[0_0_0_3px_#262735]"
                      style={{ left: `${at(now.value)}%` }}
                    />
                  )}
                </div>
                {/* each zone named under its segment */}
                <div className="mt-3 flex gap-1 text-center">
                  {zones.map((z) => {
                    const on = z === current;
                    return (
                      <div key={z.label} className="min-w-0 flex-1">
                        <p className={`truncate text-[14px] ${on ? "font-semibold" : "text-[#c4c6d6]"}`} style={{ color: on ? ZONE_COLOR[z.tone] : undefined }}>
                          {z.label}
                        </p>
                        <p className="text-[12px] text-[#9294ae] tabular-nums">{zoneRange(z)}</p>
                      </div>
                    );
                  })}
                </div>
                {others.length > 0 && (
                  <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/5 pt-3 text-[13px] text-[#a3a5bb]">
                    <span className="flex items-center gap-2">
                      <span className="h-4 w-1.5 rounded-full bg-[#f4f5fa]" />
                      Now <span className="font-medium text-[#f4f5fa] tabular-nums">{now && format(now.value)}</span>
                    </span>
                    {others.map((m) => (
                      <span key={m.label} className="flex items-center gap-2">
                        <span className="h-4 w-0 border-l-2 border-dashed border-[#f4f5fa]/80" />
                        {m.label} <span className="font-medium text-[#f4f5fa] tabular-nums">{format(m.value)}</span>
                      </span>
                    ))}
                  </p>
                )}
              </div>
            );
          })()}
          {endLabels && (
            <p className="mt-3 flex justify-between text-[12px] text-[#9294ae]">
              <span>
                {endLabels[0]} <span className="text-[#d3d5e3] tabular-nums">{format(min)}</span>
              </span>
              <span>
                {endLabels[1]} <span className="text-[#d3d5e3] tabular-nums">{format(max)}</span>
              </span>
            </p>
          )}
        </>
      ) : (
      <div className="relative mt-14" aria-hidden="true">
        {/* "now" callout above */}
        {now && (
          <Callout at={pct(now.value)} color="#f4f5fa">
            Now {format(now.value)}
          </Callout>
        )}

        {/* track: one slim bar; plainZones are coloured segments, the current one in full colour */}
        <div className="relative py-2">
          <div className="flex h-2.5 gap-[3px]">
            {plainZones ? (
              plainZones.map((z) => {
                const on = z === current;
                const c = ZONE_COLOR[z.tone];
                return (
                  <span
                    key={z.label}
                    className="h-full first:rounded-l-full last:rounded-r-full"
                    style={{ width: `${pct(z.to) - pct(z.from)}%`, background: `color-mix(in srgb, ${c} ${on ? 60 : 22}%, #2e2f3e)` }}
                  />
                );
              })
            ) : (
              <span className="h-full flex-1 rounded-full bg-[#343546]" />
            )}
          </div>
          {/* the move from a year ago to now, as an arrow along the track */}
          {trailFrom && now && Math.abs(pct(now.value) - pct(trailFrom.value)) > 3 && (() => {
            const a = pct(trailFrom.value);
            const b = pct(now.value);
            const right = b > a;
            return (
              <>
                <span
                  className="fun-growx absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-[#d3d5e3]"
                  style={{ left: `${Math.min(a, b)}%`, width: `${Math.abs(b - a)}%`, transformOrigin: right ? "left" : "right", transitionDelay: "500ms" }}
                />
                <span
                  className="fun-pop-in absolute top-1/2 h-0 w-0 -translate-y-1/2 border-y-[5px] border-y-transparent"
                  style={
                    right
                      ? { left: `calc(${b}% - 17px)`, borderLeft: "7px solid #d3d5e3", transitionDelay: "1100ms" }
                      : { left: `calc(${b}% + 9px)`, borderRight: "7px solid #d3d5e3", transitionDelay: "1100ms" }
                  }
                />
              </>
            );
          })()}
          {/* past values and the average sit on the track */}
          {others.map((m) => (
            <span
              key={m.label}
              className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 shadow-[0_0_0_3px_#262735] ${dot(m)}`}
              style={{ left: `${pct(m.value)}%` }}
            />
          ))}
          {now && (
            <span
              className="absolute top-1/2 size-[18px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[4px] border-[#262735] bg-[#f4f5fa]"
              style={{ left: `${pct(now.value)}%` }}
            />
          )}
        </div>

        {/* legend: each zone with its colour and range; the current one stands out */}
        {plainZones && (
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-[#a3a5bb]">
            {plainZones.map((z) => {
              const on = z === current;
              const c = ZONE_COLOR[z.tone];
              return (
                <li key={z.label} className="flex items-center gap-2 whitespace-nowrap">
                  <span className="size-2.5 rounded-full" style={{ background: on ? c : `color-mix(in srgb, ${c} 45%, #2e2f3e)` }} aria-hidden="true" />
                  <span className={on ? "font-semibold" : ""} style={{ color: on ? c : undefined }}>
                    {z.label}
                  </span>
                  {!endLabels && <span className="text-[#8a8ca6] tabular-nums">{zoneRange(z)}</span>}
                </li>
              );
            })}
          </ul>
        )}

        {/* boundary values under the joins, or the range's ends */}
        <div className={`relative mt-1 text-[12px] text-[#9294ae] tabular-nums ${plainZones && !endLabels ? "hidden" : "h-4"}`}>
          {plainZones && !endLabels
            ? null
            : endLabels && (
                <>
                  <span className="absolute left-0">
                    {endLabels[0]} <span className="text-[#d3d5e3]">{format(min)}</span>
                  </span>
                  <span className="absolute right-0">
                    {endLabels[1]} <span className="text-[#d3d5e3]">{format(max)}</span>
                  </span>
                </>
              )}
        </div>

        {/* key for the dots */}
        {others.length > 0 && (
          <p className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-[#a3a5bb]">
            {others.map((m) => (
              <span key={m.label} className="flex items-center gap-2">
                <span className={dot(m)} />
                {m.label} <span className="font-medium text-[#f4f5fa] tabular-nums">{format(m.value)}</span>
              </span>
            ))}
          </p>
        )}
      </div>
      )}
    </div>
  );
}

function PricesSlide({ s }: { s: Stat }) {
  if (!s) return <Unavailable id="prices" eyebrow="2 · Prices" href="/inflation" />;
  const v = s.snap.current.value;
  const date = s.snap.current.date;
  const end = indexAt(s.series, date);
  const pts = s.series.slice(Math.max(0, end - 11), end + 1);
  return (
    <IndicatorSlide
      id="prices"
      color={HUE.prices}
      eyebrow="2 · Prices"
      title={
        <>
          Prices are up <span className="text-[var(--c,#1ea7fd)]"><CountUp text={`${v.toFixed(1)}%`} /></span> in a year.
        </>
      }
      points={[
        { kind: "target", label: "RBA target", text: "2–3%" },
        ...(s.status ? [{ kind: (s.status.tone === "good" ? "good" : s.status.tone === "bad" ? "bad" : "info") as Point_["kind"], label: "Right now", text: s.status.text }] : []),
      ]}
      note="Inflation compares what everyday goods and services cost now with a year earlier."
      href="/inflation"
      visual={
        <>
          <div className="flex items-center justify-between">
            <p className="text-[16px] font-medium">Past 12 months</p>
            <Pill>{fmtPeriod(date, "monthly")}</Pill>
          </div>
          <InflationBars points={pts} />
          <div className="mt-12 grid gap-12 border-t border-white/5 pt-10 max-sm:[&>*:nth-child(n+2)]:hidden lg:mt-10 lg:grid-cols-[1.6fr_1fr] lg:gap-12 lg:pt-8">
            <MoveTimeline
              points={s.series.slice(Math.max(0, end - 24), end + 1)}
              heading="Reading by reading"
              words={{ up: "rose", down: "fell", flat: "steady" }}
              unit="pts"
            />
            <ScaleStrip
              heading="Against the target"
              trail={{ from: "A year ago", unit: "pts" }}
              min={0}
              max={Math.max(6, Math.ceil(v + 0.5))}
              format={(x) => `${x.toFixed(1)}%`}
              zones={[
                { from: 0, to: 2, label: "Below", tone: "warn" },
                { from: 2, to: 3, label: "Target", tone: "good" },
                { from: 3, to: Math.max(6, Math.ceil(v + 0.5)), label: "Above", tone: "bad" },
              ]}
              markers={[
                ...(valueAt(s.series, addYears(date, -1)) !== undefined ? [{ value: valueAt(s.series, addYears(date, -1))!, label: "A year ago" }] : []),
                { value: v, label: "Now", primary: true },
              ]}
            />
          </div>
        </>
      }
    />
  );
}

/**
 * Twelve months of inflation as labelled bars on a real scale, with the
 * RBA's 2–3% target drawn as a band so "above target" is visible at a glance.
 */
function InflationBars({ points }: { points: Point[] }) {
  if (!points.length) return null;
  const H = 240;
  const top = Math.max(4, Math.ceil(Math.max(...points.map((p) => p.value)) + 0.5));
  const y = (v: number) => (v / top) * 100; // % from the bottom
  const ticks = [0, 2, 3, ...(top > 4 ? [Math.floor(top)] : [])];
  const last = points.length - 1;
  const above = points.filter((p) => p.value > 3).length;

  return (
    <figure
      className="mt-8"
      role="img"
      aria-label={`Inflation for the past ${points.length} months, from ${points[0].value.toFixed(1)}% in ${fmtMonth(points[0].date)} to ${points[last].value.toFixed(1)}% in ${fmtMonth(points[last].date)}. ${above} of ${points.length} months were above the 2–3% target.`}
    >
      <div className="flex gap-3" aria-hidden="true">
        {/* scale */}
        <div className="relative w-8 shrink-0" style={{ height: H }}>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 translate-y-1/2 text-[12px] text-[#9294ae] tabular-nums" style={{ bottom: `${y(t)}%` }}>
              {t}%
            </span>
          ))}
        </div>

        <div className="relative flex-1" style={{ height: H }}>
          <span className="absolute inset-x-0 bottom-0 border-t border-white/10" />

          {/* target band, drawn over the bars so it stays visible */}
          <div
            className="pointer-events-none absolute inset-x-0 z-10 border-y-2 border-dashed border-white/50 bg-white/[0.12]"
            style={{ bottom: `${y(2)}%`, height: `${y(3) - y(2)}%` }}
          />

          {/* bars */}
          <div className="absolute inset-0 flex items-end gap-1.5 sm:gap-2.5">
            {points.map((p, i) => (
              <div key={p.date} className="relative flex h-full min-w-0 flex-1 flex-col justify-end">
                {i === last ? (
                  <span className="relative mb-1.5 h-[22px]">
                    <span className="absolute right-0 bottom-0 rounded-full bg-[var(--c,#1ea7fd)] px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap text-[#08213a] tabular-nums sm:text-[13px]">
                      <span className="hidden sm:inline">Now </span>
                      {p.value.toFixed(1)}%
                    </span>
                  </span>
                ) : (
                  <span className={`mb-1.5 text-center text-[11px] font-medium text-[#a3a5bb] tabular-nums sm:text-[13px] ${i % 2 ? "max-sm:invisible" : ""}`}>
                    {p.value.toFixed(1)}
                  </span>
                )}
                <div className="fun-grow rounded-t-[6px]" style={{ transitionDelay: `${300 + i * 45}ms`, height: `${y(Math.max(0, p.value))}%`, background: i === last ? "var(--c,#1ea7fd)" : "color-mix(in srgb, var(--c,#1ea7fd) 38%, #2e2f3e)" }} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* months */}
      <div className="mt-3 flex gap-1.5 pl-11 sm:gap-2.5" aria-hidden="true">
        {points.map((p, i) => (
          <span key={p.date} className={`min-w-0 flex-1 text-center text-[10px] sm:text-[12px] ${i === last ? "font-medium text-[#f4f5fa]" : "text-[#9294ae]"} ${i !== last && i % 2 ? "max-sm:invisible" : ""}`}>
            {fmtMonth(p.date).slice(0, 3)}
          </span>
        ))}
      </div>
      <p className="mt-5 flex items-center gap-2 pl-11 text-[13px] text-[#a3a5bb]" aria-hidden="true">
        <span className="inline-block h-3 w-6 border-y-2 border-dashed border-white/50 bg-white/[0.12]" />
        RBA target band, 2–3% · {above} of {points.length} months above it
      </p>
    </figure>
  );
}

function JobsSlide({ s }: { s: Stat }) {
  if (!s) return <Unavailable id="jobs" eyebrow="3 · Jobs" href="/unemployment" />;
  const date = s.snap.current.date;
  const window = between(s.series, addYears(date, -10), date);
  const avg = window.length ? window.reduce((sum, p) => sum + p.value, 0) / window.length : undefined;
  return (
    <IndicatorSlide
      id="jobs"
      color={HUE.jobs}
      eyebrow="3 · Jobs"
      title={
        <>
          <span className="text-[var(--c,#1ea7fd)]"><CountUp text={`${s.snap.current.value.toFixed(1)}%`} /></span> of job seekers can’t find work.
        </>
      }
      points={[
        ...(s.status ? [{ kind: (s.status.tone === "good" ? "good" : s.status.tone === "bad" ? "bad" : "info") as Point_["kind"], label: "Right now", text: s.status.text }] : []),
        ...(avg !== undefined ? [{ kind: "info" as const, label: "10-year average", text: `${avg.toFixed(1)}%` }] : []),
      ]}
      note="The share of people who want a job and are looking, but don’t have one. Lower means a stronger jobs market."
      href="/unemployment"
      visual={
        <>
          <div className="flex items-center justify-between">
            <p className="text-[16px] font-medium">Past 10 years</p>
            <Pill>{fmtPeriod(date, "monthly")}</Pill>
          </div>
          <JobsLine points={window} date={date} avg={avg} />
          <div className="mt-12 grid gap-12 border-t border-white/5 pt-10 max-sm:[&>*:nth-child(n+2)]:hidden lg:mt-10 lg:grid-cols-[1.6fr_1fr] lg:gap-12 lg:pt-8">
            <MoveTimeline
              points={s.series.slice(Math.max(0, indexAt(s.series, date) - 24), indexAt(s.series, date) + 1)}
              heading="Month by month"
              words={{ up: "rose", down: "fell", flat: "steady" }}
              unit="pts"
            />
            {window.length > 1 && (
              <ScaleStrip
                heading="Within the 10-year range"
                min={Math.min(...window.map((p) => p.value))}
                max={Math.max(...window.map((p) => p.value))}
                format={(x) => `${x.toFixed(1)}%`}
                endLabels={["10-year low", "10-year high"]}
                zones={
                  avg !== undefined
                    ? [
                        { from: Math.min(...window.map((p) => p.value)), to: avg - 0.15, label: "Below average", tone: "good" },
                        { from: avg - 0.15, to: avg + 0.15, label: "Near average", tone: "neutral" },
                        { from: avg + 0.15, to: Math.max(...window.map((p) => p.value)), label: "Above average", tone: "bad" },
                      ]
                    : undefined
                }
                markers={[
                  ...(avg !== undefined ? [{ value: avg, label: "Average", tick: true }] : []),
                  ...(valueAt(s.series, addYears(date, -1)) !== undefined ? [{ value: valueAt(s.series, addYears(date, -1))!, label: "A year ago" }] : []),
                  { value: s.snap.current.value, label: "Now", primary: true },
                ]}
              />
            )}
          </div>
        </>
      }
    />
  );
}

/**
 * Ten years of the unemployment rate as one line, with the four moments
 * (10, 5 and 1 year ago, and now) marked and labelled, and the 10-year
 * average as a dashed reference line.
 */
function JobsLine({ points, date, avg }: { points: Point[]; date: string; avg?: number }) {
  if (points.length < 2) return null;
  const H = 280;
  const vals = points.map((p) => p.value);
  const lo = Math.floor((Math.min(...vals) - 0.3) * 2) / 2;
  const hi = Math.ceil((Math.max(...vals) + 0.3) * 2) / 2;
  const t0 = Date.parse(points[0].date);
  const t1 = Date.parse(points[points.length - 1].date);
  const xPct = (iso: string) => ((Date.parse(iso) - t0) / (t1 - t0 || 1)) * 100;
  const yPct = (v: number) => (1 - (v - lo) / (hi - lo || 1)) * 100;
  const d = points.map((p, i) => `${i ? "L" : "M"}${(xPct(p.date) * 10).toFixed(1)},${((yPct(p.value) / 100) * H).toFixed(1)}`).join(" ");

  const marks = [
    { label: "10 years ago", at: addYears(date, -10) },
    { label: "5 years ago", at: addYears(date, -5) },
    { label: "A year ago", at: addYears(date, -1) },
    { label: "Now", at: date },
  ]
    .map((m) => {
      // The window starts on this date, so a lookup a day early falls back to the first point.
      const i = Math.max(0, indexAt(points, m.at));
      return { ...m, p: points[i] };
    })
    .filter((m): m is { label: string; at: string; p: Point } => !!m);

  const align = (x: number) => (x < 6 ? "translate-x-0" : x > 94 ? "-translate-x-full" : "-translate-x-1/2");
  const summary = marks.map((m) => `${m.label.toLowerCase()} ${m.p.value.toFixed(1)}%`).join(", ");

  return (
    <figure className="mt-10" role="img" aria-label={`Unemployment over the past 10 years: ${summary}.${avg !== undefined ? ` The 10-year average is ${avg.toFixed(1)}%.` : ""}`}>
      <div className="relative" style={{ height: H }} aria-hidden="true">
        {/* scale */}
        <span className="absolute top-0 left-0 -translate-y-1/2 text-[12px] text-[#9294ae]">{hi.toFixed(1)}%</span>
        <span className="absolute bottom-0 left-0 translate-y-1/2 text-[12px] text-[#9294ae]">{lo.toFixed(1)}%</span>
        <span className="absolute inset-x-10 top-0 border-t border-white/5" />
        <span className="absolute inset-x-10 bottom-0 border-t border-white/5" />

        {/* average */}
        {avg !== undefined && (
          <>
            <span className="absolute inset-x-0 border-t-2 border-dashed border-white/25" style={{ top: `${yPct(avg)}%` }} />
            <span className="absolute left-12 translate-y-1 text-[13px] text-[#a3a5bb]" style={{ top: `${yPct(avg)}%` }}>
              10-year average {avg.toFixed(1)}%
            </span>
          </>
        )}

        {/* the line */}
        <svg viewBox={`0 0 1000 ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
          <path d={d} fill="none" style={{ stroke: "color-mix(in srgb, var(--c,#1ea7fd) 70%, #2e2f3e)" }} strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="fun-draw" pathLength={1} />
        </svg>

        {/* marked moments */}
        {marks.map((m) => {
          const x = xPct(m.p.date);
          const y = yPct(m.p.value);
          const isNow = m.label === "Now";
          return (
            <div key={m.label} className="absolute" style={{ left: `${x}%`, top: `${y}%` }}>
              <span
                className={`absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[#262735] ${isNow ? "bg-[var(--c,#1ea7fd)]" : "bg-[#f4f5fa]"}`}
              />
              <span
                className={`absolute bottom-3 rounded-full px-2.5 py-1 text-[14px] font-semibold whitespace-nowrap tabular-nums ${align(x)} ${
                  isNow ? "bg-[var(--c,#1ea7fd)] text-[#08213a]" : "bg-[#343546] text-[#f4f5fa]"
                }`}
              >
                {m.p.value.toFixed(1)}%
              </span>
            </div>
          );
        })}
      </div>

      {/* labels for the marked moments */}
      <div className="relative mt-4 h-10" aria-hidden="true">
        {marks.map((m) => {
          const x = xPct(m.p.date);
          return (
            <span key={m.label} className={`absolute top-0 text-center text-[13px] leading-tight whitespace-nowrap ${align(x)}`} style={{ left: `${x}%` }}>
              <span className={m.label === "Now" ? "font-medium text-[#f4f5fa]" : "text-[#a3a5bb]"}>{m.label}</span>
              <br />
              <span className="text-[#9294ae]">{fmtMonth(m.p.date)}</span>
            </span>
          );
        })}
      </div>
    </figure>
  );
}


/**
 * "How it has moved": today's value against 30 days, 3 months, 1 year and
 * 3 years ago, as bars going left (down) or right (up) from a centre line.
 */
function ChangeToToday({ series, date, value, format }: { series: Point[]; date: string; value: number; format: (v: number) => string }) {
  const rows = [
    { label: "30 days", at: addDays(date, -30) },
    { label: "3 months", at: addMonths(date, -3) },
    { label: "1 year", at: addYears(date, -1) },
    { label: "3 years", at: addYears(date, -3) },
  ].map((row) => {
    const i = indexAt(series, row.at);
    const p = i >= 0 ? series[i] : undefined;
    // A reading more than ten days older than the look-back date sits in a gap in the data.
    const ok = p && daysBetween(p.date, row.at) <= 10;
    return { ...row, was: ok ? p.value : undefined, change: ok ? ((value - p.value) / p.value) * 100 : undefined };
  });
  const max = Math.max(1, ...rows.map((x) => Math.abs(x.change ?? 0)));
  const sign = (d: number) => `${d > 0 ? "+" : d < 0 ? "−" : ""}${Math.abs(d).toFixed(1)}%`;

  return (
    <div>
      <p className="text-[16px] font-medium">
        How it has moved <span className="text-[#9294ae]">· change to today</span>
      </p>
      <ul className="mt-5 space-y-4">
        {rows.map((x) => (
          <li key={x.label} className="grid grid-cols-[96px_1fr] items-center gap-4 sm:grid-cols-[120px_1fr]">
            <div>
              <p className="text-[15px] font-medium">{x.label}</p>
              <p className="text-[12px] text-[#9294ae] tabular-nums">{x.was !== undefined ? `was ${format(x.was)}` : "no reading"}</p>
            </div>
            <div className="relative h-9" aria-hidden="true">
              <span className="absolute inset-y-0 left-1/2 border-l border-white/20" />
              {x.change !== undefined ? (
                <>
                  <span
                    className={`fun-growx absolute top-1/2 h-6 -translate-y-1/2 ${x.change >= 0 ? "left-1/2 rounded-r-md" : "right-1/2 rounded-l-md"}`}
                    style={{
                      transformOrigin: x.change >= 0 ? "left" : "right",
                      transitionDelay: `${300 + rows.indexOf(x) * 90}ms`, width: `${Math.max(1, (Math.abs(x.change) / max) * 46)}%`, background: x.change >= 0 ? "var(--c)" : "#f4f5fa" }}
                  />
                  <span
                    className="absolute top-1/2 -translate-y-1/2 text-[13px] font-semibold whitespace-nowrap tabular-nums"
                    style={
                      x.change >= 0
                        ? { left: `calc(50% + ${Math.max(1, (Math.abs(x.change) / max) * 46)}% + 8px)`, color: "var(--c)" }
                        : { right: `calc(50% + ${Math.max(1, (Math.abs(x.change) / max) * 46)}% + 8px)`, color: "#f4f5fa" }
                    }
                  >
                    {sign(x.change)}
                  </span>
                </>
              ) : (
                <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-[#6c6e88] px-2.5 py-0.5 text-[12px] text-[#9294ae]">
                  gap in the data
                </span>
              )}
            </div>
            <span className="sr-only">
              {x.change !== undefined ? `${x.label} ago it was ${format(x.was!)}; ${x.change >= 0 ? "up" : "down"} ${Math.abs(x.change).toFixed(1)}% since.` : `${x.label} ago: no reading.`}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-3 grid grid-cols-[96px_1fr] gap-4 text-[12px] text-[#9294ae] sm:grid-cols-[120px_1fr]" aria-hidden="true">
        <span />
        <span className="flex justify-between">
          <span>← lower now</span>
          <span>higher now →</span>
        </span>
      </div>
    </div>
  );
}

/** A daily market price as a slide: one-year line, monthly % moves, and the one-year range. */
function MarketSlide({
  id,
  eyebrow,
  color,
  result,
  meta,
  asOf,
  fmt,
  title,
  meaning,
}: {
  id: string;
  eyebrow: string;
  color: string;
  result: Loaded<{ series: Point[] }>;
  meta: IndicatorMeta;
  asOf?: string;
  fmt: (v: number) => string;
  title: (v: number) => ReactNode;
  meaning: string;
}) {
  const snap = result.ok ? snapshot(meta, result.data.series, asOf) : undefined;
  if (!result.ok || !snap) return <Unavailable id={id} eyebrow={eyebrow} href={meta.href} />;
  const series = result.data.series;
  const date = snap.current.date;
  const v = snap.current.value;
  const end = indexAt(series, date);
  const year = series.slice(0, end + 1).filter((p) => p.date >= addYears(date, -1));
  const vals = year.map((p) => p.value);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  const ago = valueAt(series, addYears(date, -1));
  const change = ago ? ((v - ago) / ago) * 100 : undefined;
  const pos = hi === lo ? 0.5 : (v - lo) / (hi - lo);
  const where = v <= lo ? "the lowest in a year" : v >= hi ? "the highest in a year" : pos < 0.25 ? "near its 1-year low" : pos > 0.75 ? "near its 1-year high" : "mid-range for the year";

  return (
    <IndicatorSlide
      id={id}
      color={color}
      eyebrow={eyebrow}
      title={title(v)}
      points={[
        ...(change !== undefined
          ? [
              {
                kind: (change >= 0 ? "up" : "down") as Point_["kind"],
                tone: (meta.key === "audusd" ? (change > 2 ? "good" : change < -2 ? "bad" : undefined) : undefined) as Point_["tone"],
                label: "1-year change",
                text: `${change >= 0 ? "+" : "−"}${Math.abs(change).toFixed(1)}%`,
              },
            ]
          : []),
        { kind: "info", label: "Where it sits", text: where[0].toUpperCase() + where.slice(1) },
      ]}
      note={meaning}
      href={meta.href}
      visual={
        <>
          <div className="flex items-center justify-between">
            <p className="text-[16px] font-medium">Past year</p>
            <Pill>Daily</Pill>
          </div>
          <TileLine points={year} format={fmt} step={false} gapDays={10} height={220} callout={`Now ${fmt(v)}`} />
          <div className="mt-12 grid gap-12 border-t border-white/5 pt-10 max-sm:[&>*:nth-child(n+2)]:hidden lg:mt-10 lg:grid-cols-[1.6fr_1fr] lg:gap-12 lg:pt-8">
            <ChangeToToday series={series} date={date} value={v} format={fmt} />
            <ScaleStrip
              heading="Within the 1-year range"
              min={lo}
              max={hi}
              format={fmt}
              endLabels={["1-year low", "1-year high"]}
              markers={[
                { value: avg, label: "Average", tick: true },
                ...(ago !== undefined ? [{ value: ago, label: "A year ago" }] : []),
                { value: v, label: "Now", primary: true },
              ]}
            />
          </div>
        </>
      }
    />
  );
}

function GrowthSlide({ s }: { s: Stat }) {
  if (!s) return <Unavailable id="growth" eyebrow="4 · Growth" href="/gdp" />;
  const v = s.snap.current.value;
  const date = s.snap.current.date;
  const end = indexAt(s.series, date);
  const pts = s.series.slice(Math.max(0, end - 11), end + 1);
  return (
    <IndicatorSlide
      id="growth"
      color={HUE.growth}
      eyebrow="4 · Growth"
      title={
        <>
          The economy {v >= 0 ? "grew" : "shrank"} <span className="text-[var(--c,#1ea7fd)]"><CountUp text={`${Math.abs(v).toFixed(1)}%`} /></span>.
        </>
      }
      points={[
        ...(s.status ? [{ kind: (s.status.tone === "good" ? "good" : s.status.tone === "bad" ? "bad" : "info") as Point_["kind"], label: "Right now", text: s.status.text }] : []),
        ...(valueAt(s.series, addYears(date, -1)) !== undefined ? [{ kind: "info" as const, label: "A year ago", text: `${valueAt(s.series, addYears(date, -1))!.toFixed(1)}%` }] : []),
      ]}
      note="GDP measures everything the economy produces. Growth compares it with a year earlier, after taking out rising prices."
      href="/gdp"
      visual={
        <>
          <div className="flex items-center justify-between">
            <p className="text-[16px] font-medium">Past 3 years</p>
            <Pill>{fmtPeriod(date, "quarterly")}</Pill>
          </div>
          <div className="mt-6">
            <div className="relative">
              <Bars values={pts.map((p) => p.value)} height={220} label={`GDP growth over the past ${pts.length} quarters, from ${pts[0]?.value.toFixed(1)}% to ${v.toFixed(1)}%`} />
              <NowPill
                text={`Now ${v.toFixed(1)}%`}
                style={{ bottom: `calc(${(Math.max(0, v) / Math.max(...pts.map((p) => p.value), 0.1)) * 100}% + 10px)` }}
              />
            </div>
            <Ends from={pts[0] && fmtPeriod(pts[0].date, "quarterly")} to={fmtPeriod(date, "quarterly")} />
          </div>
          <div className="mt-12 grid gap-12 border-t border-white/5 pt-10 max-sm:[&>*:nth-child(n+2)]:hidden lg:mt-10 lg:grid-cols-[1.6fr_1fr] lg:gap-12 lg:pt-8">
            <MoveTimeline points={pts} heading="Quarter by quarter" words={{ up: "faster", down: "slower", flat: "same" }} unit="pts" quarterly />
            <ScaleStrip
              heading="Shrinking, slow or growing"
              min={Math.min(-1, Math.floor(Math.min(...pts.map((p) => p.value))))}
              max={Math.max(4, Math.ceil(Math.max(...pts.map((p) => p.value))))}
              format={(x) => `${x.toFixed(1)}%`}
              zones={[
                { from: Math.min(-1, Math.floor(Math.min(...pts.map((p) => p.value)))), to: 0, label: "Shrinking", tone: "bad" },
                { from: 0, to: 1.5, label: "Slow", tone: "warn" },
                { from: 1.5, to: Math.max(4, Math.ceil(Math.max(...pts.map((p) => p.value)))), label: "Growing", tone: "good" },
              ]}
              markers={[
                ...(valueAt(s.series, addYears(date, -1)) !== undefined ? [{ value: valueAt(s.series, addYears(date, -1))!, label: "A year ago" }] : []),
                { value: v, label: "Now", primary: true },
              ]}
            />
          </div>
        </>
      }
    />
  );
}

/**
 * The overall read: a joined five-step track with a pin at the exact score,
 * then every indicator sorted into "pulling down", "neutral" and "pulling up".
 */
function MoodScale({ selected, items }: { selected: number; items: Verdict[] }) {
  const score = items.reduce((a, v) => a + pull(v.tone), 0);
  const pos = items.length ? ((score + items.length) / (2 * items.length)) * 100 : 50;
  const c = MOOD_COLORS[selected];
  const groups = [
    { key: "down", title: "Pulling it down", color: "#f96b75", list: items.filter((v) => pull(v.tone) < 0) },
    { key: "flat", title: "Neutral", color: "#9294ae", list: items.filter((v) => pull(v.tone) === 0) },
    { key: "up", title: "Pulling it up", color: "#5be3c1", list: items.filter((v) => pull(v.tone) > 0) },
  ];

  return (
    <div className="mt-20 sm:mt-16">
      <div className="relative" role="img" aria-label={`${MOODS[selected]}, on a scale from ${MOODS[0]} to ${MOODS[4]}`}>
        <Callout at={pos} color={c}>
          Today<span className="sm:hidden"> · {MOODS[selected]}</span>
        </Callout>
        <div className="flex h-3 overflow-hidden rounded-full sm:h-11" aria-hidden="true">
          {MOODS.map((m, i) => {
            const on = i === selected;
            const col = MOOD_COLORS[i];
            return (
              <span
                key={m}
                className="grid flex-1 place-items-center px-1 text-center text-[12px] leading-tight whitespace-nowrap not-last:border-r not-last:border-[#222330]/70 sm:text-[14px]"
                style={{
                  background: `color-mix(in srgb, ${col} ${on ? 60 : 16}%, #2e2f3e)`,
                  color: on ? "#14151d" : col,
                  fontWeight: on ? 600 : 500,
                  boxShadow: on ? `inset 0 0 0 2px ${col}` : undefined,
                }}
              >
                <span className="hidden sm:inline">{m}</span>
              </span>
            );
          })}
        </div>
      </div>
      <div className="mt-3 flex justify-between text-[12px] text-[#9294ae]" aria-hidden="true">
        <span>
          <span className="sm:hidden" style={{ color: MOOD_COLORS[0] }}>
            {MOODS[0]}
          </span>
          <span className="hidden sm:inline">← Worse</span>
        </span>
        <span>
          <span className="sm:hidden" style={{ color: MOOD_COLORS[4] }}>
            {MOODS[4]}
          </span>
          <span className="hidden sm:inline">Better →</span>
        </span>
      </div>

      {/* every indicator, sorted by which way it pulls */}
      <p className="mt-12 text-[15px] text-[#a3a5bb]">How all six numbers add up</p>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {groups.map((g) => (
          <div
            key={g.key}
            className="rounded-[24px] p-4"
            style={{ background: `color-mix(in srgb, ${g.color} 12%, #262735)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${g.color} 35%, transparent)` }}
          >
            <p className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 rounded-full px-3 py-1 text-[13px] font-semibold text-[#14151d]" style={{ background: g.color }}>
                <span aria-hidden="true">{g.key === "down" ? "↓" : g.key === "up" ? "↑" : "→"}</span>
                {g.title}
              </span>
              <span className="text-[22px] leading-none font-medium tabular-nums" style={{ color: g.color }}>
                {g.list.length}
              </span>
            </p>
            <ul className="mt-3 space-y-2">
              {g.list.length === 0 && <li className="rounded-2xl px-4 py-3 text-[13px] text-[#9294ae]">None right now</li>}
              {g.list.map((v) => (
                <li key={v.name}>
                  <a href={v.href} className="flex items-center gap-3 rounded-2xl bg-[#2a2b3a] px-4 py-3 transition-[background-color,translate] duration-300 hover:-translate-y-0.5 hover:bg-[#30313f]">
                    <IndicatorIcon k={v.k} color={KEY_HUE[v.k]} size={34} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-medium">{v.name}</span>
                      <span className="block truncate text-[12px] text-[#a3a5bb]">{v.why}</span>
                    </span>
                    <span className="shrink-0 text-[16px] font-semibold tabular-nums" style={{ color: g.key === "flat" ? "#f4f5fa" : g.color }}>
                      {v.value}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}


/* ---------------------------------------------------------------- tiles */

const MEANING: Record<string, string> = {
  "cash-rate": "The base for mortgage, loan and savings rates.",
  cpi: "How fast everyday prices are rising.",
  unemployment: "The share of job seekers without work.",
  gdp: "How fast the economy is growing.",
  audusd: "What A$1 buys when you spend in US dollars.",
  gold: "The price of one gram, in Australian dollars.",
};

/** Days between readings beyond which the line is drawn as a gap. */
// Monthly CPI was quarterly before Apr 2025, so a three-month step is normal there.
const GAP_DAYS: Record<string, number> = { daily: 10, monthly: 130, quarterly: 200, decisions: Infinity };

function Tile({
  meta,
  result,
  asOf,
  name,
  delay,
  color,
  big = false,
  place = "",
}: {
  meta: IndicatorMeta;
  result: Loaded<{ series: Point[] }>;
  asOf?: string;
  name: string;
  delay: number;
  color: string;
  /** Feature tile: two rows tall, bigger type and chart. */
  big?: boolean;
  /** Grid placement classes. */
  place?: string;
}) {
  const snap = result.ok ? snapshot(meta, result.data.series, asOf) : undefined;
  const series = result.ok ? result.data.series : [];
  const fmt = (v: number) =>
    meta.format === "fx" ? `US$${v.toFixed(4)}` : meta.format === "aud-gram" ? `A$${v.toFixed(2)}` : `${v.toFixed(meta.format === "pct2" ? 2 : 1)}%`;
  const years = meta.frequency === "daily" ? 1 : 3;
  const span = years === 1 ? "a year" : `${years} years`;
  const adj = `${years}-year`;

  let line: Point[] = [];
  let change: { text: string; up: boolean; flat: boolean } | undefined;
  let takeaway = "";
  let range: { lo: number; hi: number; pos: number } | undefined;
  if (snap) {
    const date = snap.current.date;
    const end = indexAt(series, date);
    const from = addYears(date, -years);
    const before = [...series.slice(0, end + 1)].reverse().find((p) => p.date < from);
    line = series.slice(0, end + 1).filter((p) => p.date >= from);
    // Rates move in steps: start the line at the rate that applied on the first day.
    if (meta.frequency === "decisions" && before) line = [{ date: from, value: before.value }, ...line, { date: asOf ?? date, value: snap.current.value }];

    const ago = valueAt(series, addYears(date, -1));
    if (ago !== undefined) {
      const diff = meta.changeUnit === "%" ? ((snap.current.value - ago) / ago) * 100 : snap.current.value - ago;
      const digits = meta.changeUnit === "%" ? 1 : meta.format === "pct2" ? 2 : 1;
      const flat = Number(diff.toFixed(digits)) === 0;
      change = { up: diff > 0, flat, text: flat ? "same as a year ago" : `${Math.abs(diff).toFixed(digits)}${meta.changeUnit === "%" ? "%" : " pts"} on a year ago` };
    }

    // Where today sits in the window, and the one-line takeaway built from it.
    const vals = line.map((p) => p.value);
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    const v = snap.current.value;
    const pos = hi === lo ? 0.5 : (v - lo) / (hi - lo);
    range = { lo, hi, pos };
    const status = statusFor(meta.key, v, series, date);
    if (v >= hi) takeaway = `Highest in ${span}`;
    else if (v <= lo) takeaway = `Lowest in ${span}`;
    else if (status) takeaway = status.text;
    else if (pos > 0.75) takeaway = `Near its ${adj} high`;
    else if (pos < 0.25) takeaway = `Near its ${adj} low`;
    else takeaway = `Mid-range for the past ${span}`;
  }

  return (
    <Reveal delay={delay} className={`min-w-0 ${place}`}>
      <Link
        href={meta.href}
        style={{ "--c": color } as React.CSSProperties}
        className={`group flex h-full flex-col rounded-[28px] bg-[#262735] transition-[background-color,translate] duration-300 hover:-translate-y-1 hover:bg-[#2c2d3d] ${big ? "p-5 sm:p-9" : "p-5 sm:p-7"}`}
      >
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-2 text-[15px] text-[#a3a5bb]">
            <IndicatorIcon k={meta.key} color="var(--c)" size={28} />
            {name}
          </p>
          <span className="text-[var(--c)] transition-transform group-hover:translate-x-1" aria-hidden="true">
            →
          </span>
        </div>

        {/* the takeaway first */}
        {takeaway && (
          <p className={`mt-5 leading-tight font-medium tracking-[-0.02em] text-[var(--c)] ${big ? "text-[30px] sm:text-[40px]" : "text-[22px]"}`}>{takeaway}.</p>
        )}

        <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <Money value={snap ? fmt(snap.current.value) : "—"} size={big ? 64 : 40} />
          {change && (
            <span className="text-[14px] text-[#a3a5bb]">
              <span className="font-medium text-[#f4f5fa]" aria-hidden="true">
                {change.flat ? "→" : change.up ? "↑" : "↓"}
              </span>
              <span className="sr-only">{change.flat ? "" : change.up ? "Up" : "Down"}</span> {change.text}
            </span>
          )}
        </div>

        {line.length > 1 && (
          <TileLine points={line} format={fmt} step={meta.frequency === "decisions"} gapDays={GAP_DAYS[meta.frequency] ?? Infinity} height={big ? 190 : 56} grow={big} range={range} />
        )}


        <p className="mt-auto border-t border-white/5 pt-4 text-[14px] leading-snug text-[#a3a5bb]">{MEANING[meta.key]}</p>
      </Link>
    </Reveal>
  );
}

/**
 * A small line spaced by date: a grey dot where it starts, a coloured dot at
 * today, and any stretch with no readings drawn dashed and labelled.
 */
function TileLine({
  points,
  format,
  step,
  gapDays,
  height = 64,
  grow = false,
  callout,
  range,
}: {
  points: Point[];
  format: (v: number) => string;
  step: boolean;
  gapDays: number;
  height?: number;
  /** Stretch to fill the rest of a tall tile. */
  grow?: boolean;
  /** Text for a "Now" pill by the latest point. */
  callout?: string;
  /** Low and high of the period, shown with the dates. */
  range?: { lo: number; hi: number };
}) {
  const H = height;
  const vals = points.map((p) => p.value);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const t0 = Date.parse(points[0].date);
  const t1 = Date.parse(points[points.length - 1].date);
  const x = (p: Point) => ((Date.parse(p.date) - t0) / (t1 - t0 || 1)) * 100;
  const y = (v: number) => 8 + (1 - (v - lo) / (hi - lo || 1)) * (H - 16);
  const X = (p: Point) => (x(p) * 10).toFixed(1);
  const Y = (p: Point) => y(p.value).toFixed(1);

  let solid = `M${X(points[0])},${Y(points[0])}`;
  let dashed = "";
  const gaps: { mid: number }[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (daysBetween(a.date, b.date) > gapDays) {
      dashed += ` M${X(a)},${Y(a)} L${X(b)},${Y(b)}`;
      solid += ` M${X(b)},${Y(b)}`;
      gaps.push({ mid: (x(a) + x(b)) / 2 });
    } else {
      solid += step ? ` H${X(b)} V${Y(b)}` : ` L${X(b)},${Y(b)}`;
    }
  }
  const first = points[0];
  const last = points[points.length - 1];

  return (
    <div className={`mt-6 ${grow ? "flex flex-1 flex-col" : ""}`}>
      <div
        className={`relative ${grow ? "flex-1" : ""}`}
        style={grow ? { minHeight: H } : { height: H }}
        role="img"
        aria-label={`From ${format(first.value)} in ${fmtMonth(first.date)} to ${format(last.value)} in ${fmtMonth(last.date)}${gaps.length ? ", with a gap where no readings were published" : ""}`}
      >
        <svg viewBox={`0 0 1000 ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
          {dashed && <path d={dashed} fill="none" stroke="#6c6e88" strokeWidth="2" strokeDasharray="4 5" vectorEffect="non-scaling-stroke" />}
          <path d={solid} fill="none" style={{ stroke: "var(--c)" }} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="fun-draw" />
        </svg>
        {gaps.slice(0, 1).map((g) => (
          <span key={g.mid} className="absolute top-0 -translate-x-1/2 rounded-full bg-[#303142] px-2 py-0.5 text-[11px] text-[#a3a5bb]" style={{ left: `${g.mid}%` }} aria-hidden="true">
            no data
          </span>
        ))}
        <span className="absolute left-0 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#9294ae]" style={{ top: `${(y(first.value) / H) * 100}%` }} aria-hidden="true" />
        <span className="absolute right-0 size-3.5 translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[#262735] bg-[var(--c)]" style={{ top: `${(y(last.value) / H) * 100}%` }} aria-hidden="true" />
        {callout && (
          // Above the point when it is high on the chart, below it when it is low, so the line stays visible.
          <NowPill
            text={callout}
            style={{ top: y(last.value) > H / 2 ? `calc(${(y(last.value) / H) * 100}% + 14px)` : `max(0px, calc(${(y(last.value) / H) * 100}% - 40px))` }}
          />
        )}
      </div>
      <p className={`mt-2 flex flex-wrap justify-between gap-x-4 gap-y-1 text-[12px] text-[#9294ae] ${range ? "mb-6" : ""}`}>
        <span>
          {fmtMonth(first.date)}
          {range && (
            <>
              {" · "}Low <span className="text-[#d3d5e3] tabular-nums">{format(range.lo)}</span>
            </>
          )}
        </span>
        <span>
          {range && (
            <>
              High <span className="text-[#d3d5e3] tabular-nums">{format(range.hi)}</span>
              {" · "}
            </>
          )}
          {fmtMonth(last.date)}
        </span>
      </p>
    </div>
  );
}
