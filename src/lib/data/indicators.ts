import { cacheLife } from "next/cache";
import audUsdHistory from "@/data/history/audusd.json";
import type { ValueFormat } from "../format";
import {
  addDays,
  addYears,
  indexAt,
  periodChange,
  sortPoints,
  valueAt,
  yoy,
  type Frequency,
  type Point,
} from "../series";
import { fetchAbs, pick, type AbsObservation } from "./abs";
import { fetchAbsReleaseDates, fetchRbaSchedule } from "./calendar";
import { fetchGoldUsd, GRAMS_PER_TROY_OUNCE } from "./gold";
import { fetchCashRateTable, fetchCommodityPrices, fetchDepositRates, fetchExchangeRates, fetchLendingRates, fetchRateDecisions, type RateDecision } from "./rba";

export type IndicatorKey = "audusd" | "gold" | "cash-rate" | "cpi" | "unemployment" | "gdp";

export type Polarity = "up-good" | "up-bad" | "neutral";

export type SourceId = "rba" | "abs" | "goldapi" | "freegold";

export type IndicatorMeta = {
  key: IndicatorKey;
  title: string;
  /** Full, plain-English name, e.g. "Australian dollar". */
  name: string;
  /** Group label shown above the name, e.g. "Market · daily". */
  group: string;
  href: string;
  format: ValueFormat;
  frequency: Frequency;
  polarity: Polarity;
  /** How period-to-period change is expressed. */
  changeUnit: "%" | "pp";
  /** Rough days from a period's date until it's published (for past views). */
  publishLagDays: number;
  /** Where the figures come from (see components/Sources). */
  sources: SourceId[];
  /** One or two plain-English sentences for the "?" tip. */
  explainer: string;
};

export const META: Record<IndicatorKey, IndicatorMeta> = {
  audusd: {
    key: "audusd",
    title: "AUD/USD",
    name: "Australian dollar",
    group: "Market · daily",
    href: "/aud-usd",
    format: "fx",
    frequency: "daily",
    polarity: "neutral",
    changeUnit: "%",
    publishLagDays: 0,
    sources: ["rba"],
    explainer:
      "How many US dollars one Australian dollar buys. A higher number makes overseas holidays, online shopping from abroad and imported goods cheaper for Australians.",
  },
  gold: {
    key: "gold",
    title: "Gold",
    name: "Gold price",
    group: "Market · daily",
    href: "/gold",
    format: "aud-gram",
    frequency: "daily",
    polarity: "neutral",
    changeUnit: "%",
    publishLagDays: 0,
    sources: ["goldapi", "freegold", "rba"],
    explainer:
      "The world price of gold, converted to Australian dollars per gram. People often buy gold as a safe store of value when they are worried about the economy.",
  },
  "cash-rate": {
    key: "cash-rate",
    title: "Cash rate target",
    name: "Cash rate target",
    group: "Policy · set by the RBA",
    href: "/cash-rate",
    format: "pct2",
    frequency: "decisions",
    polarity: "up-bad", // colour only: a rise reads rose, a cut emerald, as on the rest of the page
    changeUnit: "pp",
    publishLagDays: 0,
    sources: ["rba"],
    explainer:
      "The interest rate the Reserve Bank of Australia sets. Banks use it as the base for mortgage, loan and savings rates, so changes flow through to household budgets.",
  },
  cpi: {
    key: "cpi",
    title: "Inflation (CPI, annual)",
    name: "Inflation (CPI, annual)",
    group: "Monthly statistics",
    href: "/inflation",
    format: "pct1",
    frequency: "monthly",
    polarity: "up-bad",
    changeUnit: "pp",
    publishLagDays: 57,
    sources: ["abs"],
    explainer:
      "How much the prices of everyday goods and services rose compared with a year earlier. The Reserve Bank tries to keep it between 2% and 3%.",
  },
  unemployment: {
    key: "unemployment",
    title: "Unemployment",
    name: "Unemployment rate",
    group: "Monthly statistics",
    href: "/unemployment",
    format: "pct1",
    frequency: "monthly",
    polarity: "up-bad",
    changeUnit: "pp",
    publishLagDays: 48,
    sources: ["abs"],
    explainer:
      "The share of people who want a job and are actively looking, but don't have one. Lower generally means a stronger jobs market.",
  },
  gdp: {
    key: "gdp",
    title: "GDP growth (annual)",
    name: "GDP growth (annual)",
    group: "Quarterly statistics",
    href: "/gdp",
    format: "pct1",
    frequency: "quarterly",
    polarity: "up-good",
    changeUnit: "pp",
    publishLagDays: 95,
    sources: ["abs"],
    explainer:
      "How much bigger the economy was than a year earlier, after removing the effect of rising prices. Positive means the economy is growing.",
  },
};

export type Loaded<T> = { ok: true; data: T } | { ok: false; error: string };

async function load<T>(fn: () => Promise<T>): Promise<Loaded<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    console.error(e);
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Today's date in Sydney (yyyy-mm-dd). Cached hourly so pages can prerender. */
export async function getToday(): Promise<string> {
  "use cache";
  cacheLife("hours");
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney" }).format(new Date());
}

/* ------------------------------------------------------------------ FX ---- */

export const CROSS_RATES = [
  { id: "FXRUSD", name: "US dollar", code: "USD", symbol: "US$" },
  { id: "FXREUR", name: "Euro", code: "EUR", symbol: "€" },
  { id: "FXRUKPS", name: "UK pound", code: "GBP", symbol: "£" },
  { id: "FXRJY", name: "Japanese yen", code: "JPY", symbol: "¥" },
  { id: "FXRCR", name: "Chinese renminbi", code: "CNY", symbol: "¥" },
  { id: "FXRNZD", name: "New Zealand dollar", code: "NZD", symbol: "NZ$" },
] as const;

async function getRbaFx() {
  "use cache";
  cacheLife("sources");
  return fetchExchangeRates();
}

/** AUD/USD: seeded monthly history (2010–2022) + live daily CSV (2023–). */
async function getAudUsdSeries(): Promise<Point[]> {
  const live = (await getRbaFx()).FXRUSD ?? [];
  if (live.length === 0) throw new Error("RBA F11.1: no FXRUSD data");
  const history = (audUsdHistory as [string, number][])
    .map(([date, value]) => ({ date, value }))
    .filter((p) => p.date < live[0].date);
  return [...history, ...live];
}

export type AudUsdData = {
  series: Point[];
  crosses: { name: string; code: string; symbol: string; rate: number; change12m?: number; date: string }[];
};

export const getAudUsd = () => load(loadAudUsdData);

async function loadAudUsdData(): Promise<AudUsdData> {
  "use cache";
  cacheLife("sources");
  const [series, fx] = await Promise.all([getAudUsdSeries(), getRbaFx()]);
  const crosses = CROSS_RATES.flatMap(({ id, name, code, symbol }) => {
    const s = fx[id];
    if (!s?.length) return [];
    const last = s[s.length - 1];
    const yearAgo = valueAt(s, addYears(last.date, -1));
    return [
      {
        name,
        code,
        symbol,
        rate: last.value,
        date: last.date,
        change12m: yearAgo ? ((last.value - yearAgo) / yearAgo) * 100 : undefined,
      },
    ];
  });
  return { series, crosses };
}

/* ---------------------------------------------------------------- Gold ---- */

export type GoldData = {
  /** A$ per gram. */
  series: Point[];
  /** US$ per troy ounce. */
  usdPerOz: Point[];
  audUsd: Point[];
};

export const getGold = () => load(loadGoldData);

async function loadGoldData(): Promise<GoldData> {
  "use cache";
  cacheLife("sources");
  const [usdPerOz, audUsd] = await Promise.all([fetchGoldUsd(), getAudUsdSeries()]);
  const series: Point[] = [];
  for (const p of usdPerOz) {
    const fx = valueAt(audUsd, p.date);
    if (fx) series.push({ date: p.date, value: p.value / fx / GRAMS_PER_TROY_OUNCE });
  }
  if (series.length === 0) throw new Error("Gold: no data");
  return { series, usdPerOz, audUsd };
}

/* ----------------------------------------------------------- Cash rate ---- */

export type CashRateData = {
  /** One point per decision (effective date), including holds. */
  series: Point[];
  decisions: RateDecision[];
};

export const getCashRate = () => load(loadCashRateData);

/** RBA Monetary Policy Board decision dates, from the RBA's published schedule. */
export const getRbaSchedule = () => load(loadRbaSchedule);

async function loadRbaSchedule(): Promise<string[]> {
  "use cache";
  cacheLife("sources");
  return fetchRbaSchedule();
}

/** Banks' home-loan rates from RBA table F5 (monthly). */
export type MortgageRatesData = { standard: Point[]; discounted: Point[]; fixed3: Point[] };

export const getMortgageRates = () => load(loadMortgageRates);

/** Banks' savings and term-deposit rates from RBA table F4 (monthly). */
export type DepositRatesData = { bonus: Point[]; online: Point[]; td1y: Point[]; transaction: Point[] };

export const getDepositRates = () => load(loadDepositRates);

async function loadDepositRates(): Promise<DepositRatesData> {
  "use cache";
  cacheLife("sources");
  return fetchDepositRates();
}

async function loadMortgageRates(): Promise<MortgageRatesData> {
  "use cache";
  cacheLife("sources");
  return fetchLendingRates();
}

async function loadCashRateData(): Promise<CashRateData> {
  "use cache";
  cacheLife("sources");
  let decisions: RateDecision[];
  try {
    decisions = await fetchRateDecisions();
  } catch (e) {
    // Fallback: derive decisions from the month-end F1.1 table.
    console.error(e);
    const table = await fetchCashRateTable();
    decisions = table.flatMap((p, i) => {
      const prev = table[i - 1];
      if (prev && prev.value === p.value) return [];
      return [{ date: p.date, rate: p.value, change: prev ? p.value - prev.value : 0 }];
    });
  }
  return {
    series: decisions.map((d) => ({ date: d.date, value: d.rate })),
    decisions,
  };
}

/* ----------------------------------------------------------------- CPI ---- */

/** The 11 CPI expenditure groups (monthly CPI dataflow INDEX codes). */
const CPI_GROUPS: Record<string, string> = {
  "20001": "Food, beverages",
  "20006": "Alcohol, tobacco",
  "20002": "Clothing, footwear",
  "20003": "Housing",
  "20004": "Furnishings, household",
  "115486": "Health",
  "20005": "Transport",
  "115488": "Communication",
  "115489": "Recreation, culture",
  "115493": "Education",
  "126670": "Insurance, finance",
};

export type CpiData = {
  series: Point[];
  /** First month of the monthly CPI; earlier points are quarterly. */
  monthlyFrom: string;
  categories: { name: string; value: number }[];
  categoriesDate?: string;
  nextRelease?: string;
};

export const getCpi = () => load(loadCpiData);

async function loadCpiData(): Promise<CpiData> {
  "use cache";
  cacheLife("sources");
  const [monthlyObs, quarterly, releases] = await Promise.all([
    // Annual % change, all CPI indexes, Australia, monthly (complete monthly CPI, Apr 2025–).
    fetchAbs("ABS,CPI,2.0.0/3..10.50.M", "2024-01"),
    // Annual % change, all groups, quarterly (discontinued after Sep qtr 2025).
    fetchAbs("ABS,CPI,1.1.0/3.10001.10.50.Q", "1990-Q1").then((o) => pick(o, {})),
    fetchAbsReleaseDates(),
  ]);
  const monthly = pick(monthlyObs, { INDEX: "10001" });
  if (monthly.length === 0) throw new Error("ABS CPI: no monthly data");
  const monthlyFrom = monthly[0].date;
  const series = [...quarterly.filter((p) => p.date < monthlyFrom), ...monthly];

  const latest = monthly[monthly.length - 1].date;
  const categories = Object.entries(CPI_GROUPS)
    .map(([code, name]) => ({ name, value: valueAt(pick(monthlyObs, { INDEX: code }), latest) }))
    .filter((c): c is { name: string; value: number } => c.value !== undefined)
    .sort((a, b) => b.value - a.value);

  return { series, monthlyFrom, categories, categoriesDate: latest, nextRelease: releases.cpi };
}

/**
 * Detail for the inflation page, all from the ABS monthly CPI (and the
 * quarterly CPI for history before it):
 *  - each group's contribution to the annual rate, in points (ABS measure 7);
 *  - other measures of the annual rate (trimmed mean, weighted median,
 *    excluding volatile items, goods, services);
 *  - the annual rate in each capital city;
 *  - the CPI level, quarterly to Sep qtr 2025 then monthly, for "what your
 *    money buys" (the two are linked at Sep 2025, where the monthly index = 100).
 */
export type CpiDetailData = {
  month: string;
  contributions: { name: string; pts: number; annual?: number }[];
  total: number;
  measures: { key: string; name: string; value: number }[];
  cities: { key: string; name: string; value: number }[];
  /** CPI level on one scale (monthly index, Sep 2025 = 100). */
  level: Point[];
  /** Trimmed mean, annual % change, monthly. */
  trimmedSeries: Point[];
};

const CPI_MEASURES: { key: string; code: string; name: string }[] = [
  { key: "headline", code: "10001", name: "Headline CPI" },
  { key: "trimmed", code: "999902", name: "Trimmed mean" },
  { key: "median", code: "999903", name: "Weighted median" },
  { key: "exvol", code: "104122", name: "Excluding volatile items" },
  { key: "goods", code: "104101", name: "Goods" },
  { key: "services", code: "104104", name: "Services" },
];

const CPI_CITIES: Record<string, string> = { "1": "Sydney", "2": "Melbourne", "3": "Brisbane", "4": "Adelaide", "5": "Perth", "6": "Hobart", "7": "Darwin", "8": "Canberra" };

export const getCpiDetail = () => load(loadCpiDetail);

async function loadCpiDetail(): Promise<CpiDetailData> {
  "use cache";
  cacheLife("sources");
  const groups = Object.keys(CPI_GROUPS).join("+");
  const [contribObs, annualObs, measureObs, cityObs, monthlyLevel, quarterlyLevel] = await Promise.all([
    fetchAbs(`ABS,CPI,2.0.0/7.${groups}+10001.10.50.M`, "2025-01"),
    fetchAbs(`ABS,CPI,2.0.0/3.${groups}.10.50.M`, "2025-01"),
    fetchAbs(`ABS,CPI,2.0.0/3.${CPI_MEASURES.map((m) => m.code).join("+")}..50.M`, "2025-01"),
    fetchAbs("ABS,CPI,2.0.0/3.10001.10.1+2+3+4+5+6+7+8.M", "2025-01"),
    fetchAbs("ABS,CPI,2.0.0/1.10001.10.50.M", "2025-09").then((o) => pick(o, {})),
    fetchAbs("ABS,CPI,1.1.0/1.10001.10.50.Q", "1990-Q1").then((o) => pick(o, {})),
  ]);
  const totalSeries = pick(contribObs, { INDEX: "10001" });
  if (!totalSeries.length) throw new Error("ABS CPI: no contribution data");
  const month = totalSeries[totalSeries.length - 1].date;

  const contributions = Object.entries(CPI_GROUPS)
    .map(([code, name]) => ({ name, pts: valueAt(pick(contribObs, { INDEX: code }), month), annual: valueAt(pick(annualObs, { INDEX: code }), month) }))
    .filter((c): c is { name: string; pts: number; annual: number | undefined } => c.pts !== undefined)
    .sort((a, b) => b.pts - a.pts);

  const measures = CPI_MEASURES.map((m) => ({ key: m.key, name: m.name, value: valueAt(pick(measureObs, { INDEX: m.code }), month) })).filter(
    (m): m is { key: string; name: string; value: number } => m.value !== undefined,
  );

  const cities = Object.entries(CPI_CITIES)
    .map(([code, name]) => ({ key: code, name, value: valueAt(pick(cityObs, { REGION: code }), month) }))
    .filter((c): c is { key: string; name: string; value: number } => c.value !== undefined);

  // Link the quarterly index (2011-12 = 100) to the monthly one (Sep 2025 = 100) at Sep 2025.
  const qLink = quarterlyLevel.find((p) => p.date === "2025-09-01")?.value;
  const mLink = monthlyLevel.find((p) => p.date === "2025-09-01")?.value;
  const level =
    qLink && mLink
      ? [...quarterlyLevel.filter((p) => p.date < "2025-09-01").map((p) => ({ date: p.date, value: (p.value / qLink) * mLink })), ...monthlyLevel]
      : monthlyLevel;

  const trimmedSeries = pick(measureObs, { INDEX: "999902" });
  return { month, contributions, total: totalSeries[totalSeries.length - 1].value, measures, cities, level, trimmedSeries };
}

/* -------------------------------------------------------- Unemployment ---- */

export type UnemploymentData = { series: Point[]; nextRelease?: string };

export const getUnemployment = () => load(loadUnemploymentData);

async function loadUnemploymentData(): Promise<UnemploymentData> {
  "use cache";
  cacheLife("sources");
  const [obs, releases] = await Promise.all([
    // Unemployment rate, persons, 15+, seasonally adjusted, Australia, monthly.
    fetchAbs("ABS,LF,1.0.0/M13.3.1599.20.AUS.M", "1990-01"),
    fetchAbsReleaseDates(),
  ]);
  // The ABS publishes the rate to one decimal; round so changes match what's shown.
  const series = sortPoints(obs.map((o) => ({ date: o.date, value: Math.round(o.value * 10) / 10 })));
  if (series.length === 0) throw new Error("ABS LF: no data");
  return { series, nextRelease: releases["labour-force"] };
}

/**
 * Detail for the jobs page, all from the ABS Labour Force survey:
 *  - the national picture, seasonally adjusted (rate, employed full- and
 *    part-time, labour force, participation, employment-to-population);
 *  - underemployment and underutilisation (LF_UNDER);
 *  - the rate by age group, original only, so averaged over 12 months (LF_AGES);
 *  - the rate for men and women (seasonally adjusted) and each state (trend);
 *  - monthly hours worked (LF_HOURS).
 */
export type JobsDetailData = {
  month: string;
  rate: Point[]; // unemployment rate, SA, since 1978
  employed: Point[]; // thousands, SA
  fullTime: Point[];
  partTime: Point[];
  unemployed: number; // thousands, latest
  labourForce: number; // thousands, latest
  participation: Point[]; // %, SA
  empPop: number; // employment-to-population, %, latest
  under: Point[]; // underemployment rate, % of labour force, SA
  util: Point[]; // underutilisation rate, SA
  ages: { key: string; name: string; value: number }[]; // 12-month average, original
  agesAll: number; // all ages, same basis
  agesFrom: string;
  sexes: { key: string; name: string; value: number }[];
  states: { key: string; name: string; value: number }[]; // trend
  statesNational: number; // Australia, trend
  hours: Point[]; // monthly hours worked in all jobs, thousands, SA
};

const LF_AGES_SHOWN: { key: string; name: string }[] = [
  { key: "1524", name: "15–24" },
  { key: "2534", name: "25–34" },
  { key: "3544", name: "35–44" },
  { key: "4554", name: "45–54" },
  { key: "5564", name: "55–64" },
  { key: "6599", name: "65 and over" },
];
const LF_STATES: Record<string, string> = { "1": "NSW", "2": "Vic", "3": "Qld", "4": "SA", "5": "WA", "6": "Tas", "7": "NT", "8": "ACT" };

export const getJobsDetail = () => load(loadJobsDetail);

async function loadJobsDetail(): Promise<JobsDetailData> {
  "use cache";
  cacheLife("sources");
  const [core, rate, under, ages, sexes, states, hours] = await Promise.all([
    fetchAbs("ABS,LF,1.0.0/M1+M2+M3+M6+M9+M12+M16.3.1599.20.AUS.M", "2000-01"),
    fetchAbs("ABS,LF,1.0.0/M13.3.1599.20.AUS.M", "1978-01").then((o) => pick(o, {})),
    fetchAbs("ABS,LF_UNDER,1.0.1/M23+M24.3.1599.20.AUS.M", "2000-01"),
    fetchAbs(`ABS,LF_AGES,1.0.0/M13.3.${LF_AGES_SHOWN.map((a) => a.key).join("+")}+1599.10.AUS.M`, "2024-01"),
    fetchAbs("ABS,LF,1.0.0/M13.1+2.1599.20.AUS.M", "2025-01"),
    fetchAbs("ABS,LF,1.0.0/M13.3.1599.30.1+2+3+4+5+6+7+8+AUS.M", "2025-01"),
    fetchAbs("ABS,LF_HOURS,1.0.0/M18.3.1599.TOT.20.AUS.M", "2000-01").then((o) => pick(o, {})),
  ]);
  if (!rate.length) throw new Error("ABS LF: no data");
  const month = rate[rate.length - 1].date;
  const series = (m: string) => pick(core, { MEASURE: m });
  const latest = (pts: Point[]) => pts[pts.length - 1]?.value ?? NaN;

  // Ages are published in original terms only; average the latest 12 months.
  const ageMonths = [...new Set(ages.map((o) => o.date))].sort().slice(-12);
  const avgAge = (key: string) => {
    const v = pick(ages, { AGE: key }).filter((p) => ageMonths.includes(p.date));
    return v.reduce((s, p) => s + p.value, 0) / (v.length || 1);
  };
  const ageRows = LF_AGES_SHOWN.map((a) => ({ key: a.key, name: a.name, value: avgAge(a.key) }));

  return {
    month,
    rate,
    employed: series("M3"),
    fullTime: series("M1"),
    partTime: series("M2"),
    unemployed: latest(series("M6")),
    labourForce: latest(series("M9")),
    participation: series("M12"),
    empPop: latest(series("M16")),
    under: pick(under, { PARM_ITEM: "M23" }),
    util: pick(under, { PARM_ITEM: "M24" }),
    ages: ageRows,
    agesAll: avgAge("1599"),
    agesFrom: ageMonths[0] ?? month,
    sexes: [
      { key: "1", name: "Men", value: latest(pick(sexes, { SEX: "1" })) },
      { key: "2", name: "Women", value: latest(pick(sexes, { SEX: "2" })) },
    ],
    states: Object.entries(LF_STATES).map(([code, name]) => ({ key: code, name, value: latest(pick(states, { REGION: code })) })),
    statesNational: latest(pick(states, { REGION: "AUS" })),
    hours,
  };
}

/* ----------------------------------------------------------------- GDP ---- */

const GDP_RELEASE_ITEMS: Record<string, string> = {
  GPM: "Gross domestic product",
  GPM_PCA: "GDP per person",
  DFD: "Domestic final demand",
  GVA_MKT: "Market sector GVA",
  NNDI_PCA: "Real income per person",
};

export type GdpData = {
  /** Annual growth, % (through-the-year, from chain volume levels). */
  series: Point[];
  quarterly: Point[];
  /** Chain volume GDP, A$ million. */
  level: Point[];
  /** Real net national disposable income per capita, annual % change. */
  livingStandards: Point[];
  alsoInRelease: { name: string; value: number }[];
  nextRelease?: string;
};

export const getGdp = () => load(loadGdpData);

async function loadGdpData(): Promise<GdpData> {
  "use cache";
  cacheLife("sources");
  const [obs, releases] = await Promise.all([
    fetchAbs(
      `ABS,ANA_AGG,1.0.0/M1+M2.${Object.keys(GDP_RELEASE_ITEMS).join("+")}.20.AUS.Q`,
      "1989-Q1",
    ),
    fetchAbsReleaseDates(),
  ]);
  const level = pick(obs, { MEASURE: "M1", DATA_ITEM: "GPM" });
  if (level.length < 5) throw new Error("ABS ANA_AGG: no GDP data");
  const latest = level[level.length - 1].date;
  const alsoInRelease = Object.entries(GDP_RELEASE_ITEMS)
    .map(([item, name]) => ({
      name,
      value: valueAt(pick(obs, { MEASURE: "M2", DATA_ITEM: item }), latest),
    }))
    .filter((r): r is { name: string; value: number } => r.value !== undefined);

  return {
    series: yoy(level, 4),
    quarterly: periodChange(level),
    level,
    livingStandards: yoy(pick(obs, { MEASURE: "M1", DATA_ITEM: "NNDI_PCA" }), 4),
    alsoInRelease,
    nextRelease: releases["national-accounts"],
  };
}

/* ------------------------------------------------------------ Snapshot ---- */

export type Tone = "good" | "bad" | "neutral";

export type Snapshot = {
  current: Point;
  previous?: Point;
  /** In the indicator's change unit (pp or %). */
  change?: number;
  tone: Tone;
};

export function toneFor(polarity: Polarity, change: number | undefined): Tone {
  if (change === undefined || polarity === "neutral" || Math.abs(change) < 1e-9) return "neutral";
  const up = change > 0;
  return (polarity === "up-good") === up ? "good" : "bad";
}

/**
 * The latest observation that was public on `asOf`, and the one before it.
 * For the current view pass `asOf` undefined to use the latest observation.
 */
export function snapshot(meta: IndicatorMeta, series: Point[], asOf?: string): Snapshot | undefined {
  const i = asOf === undefined ? series.length - 1 : indexAt(series, addDays(asOf, -meta.publishLagDays));
  if (i < 0) return undefined;
  const current = series[i];
  const previous = i > 0 ? series[i - 1] : undefined;
  let change: number | undefined;
  if (previous) {
    change =
      meta.changeUnit === "%"
        ? ((current.value - previous.value) / previous.value) * 100
        : current.value - previous.value;
  }
  return { current, previous, change, tone: toneFor(meta.polarity, change) };
}


/**
 * Detail for the growth page, from the ABS National Accounts (seasonally adjusted):
 *  - contributions to the latest quarter's growth by expenditure (ANA_EXP, TCH);
 *  - GDP, GDP per person and real income per person, chain volume levels (ANA_AGG);
 *  - each industry's output (ANA_IND_GVA) and each state's final demand (ANA_SFD);
 *  - the household saving ratio, GDP per hour worked and hours worked (ANA_AGG).
 */
export type GdpDetailData = {
  quarter: string;
  contributions: { key: string; name: string; pts: number }[];
  growthQ: number; // GDP, % change on the quarter
  gdp: Point[]; // chain volume, A$m
  gdpPerPerson: Point[];
  incomePerPerson: Point[];
  nominalYear: number; // current prices, last four quarters, A$m
  industries: { key: string; name: string; value: number }[]; // % change on a year
  states: { key: string; name: string; value: number }[]; // % change on a year
  saving: Point[]; // household saving ratio, %
  perHour: Point[]; // GDP per hour worked, index
  hours: Point[]; // hours worked, index
  /** Each industry's output over the last four quarters, chain volume, A$m. */
  industrySize: { key: string; name: string; value: number }[];
  /** Shares of total factor income, %: wages, company profits, everything else. */
  incomeShares: { date: string; wages: number; profits: number; other: number }[];
  /** Terms of trade, index. */
  termsOfTrade: Point[];
};

const GDP_PARTS: { key: string; name: string; items: [string, string][] }[] = [
  { key: "hh", name: "Households", items: [["FCE", "PHS"]] },
  { key: "gov", name: "Government", items: [["FCE", "GGS"], ["GFC", "GSS"]] },
  { key: "home", name: "Housing", items: [["GFC_DWL", "PSS"], ["GFC_RET", "PSS"]] },
  { key: "biz", name: "Business investment", items: [["GFC_PBI", "PSS"]] },
  { key: "inv", name: "Inventories", items: [["IST", "SSS"]] },
  { key: "x", name: "Exports", items: [["XGS", "SSS"]] },
  { key: "m", name: "Imports", items: [["MGS", "SSS"]] },
  { key: "sde", name: "Statistical discrepancy", items: [["SDE", "SSS"]] },
];

const ANZSIC: Record<string, string> = {
  A: "Agriculture",
  B: "Mining",
  C: "Manufacturing",
  D: "Utilities",
  E: "Construction",
  F: "Wholesale trade",
  G: "Retail trade",
  H: "Hospitality",
  I: "Transport",
  J: "Media and telecoms",
  K: "Finance and insurance",
  L: "Real estate services",
  M: "Professional services",
  N: "Administrative services",
  O: "Public administration",
  P: "Education",
  Q: "Health care",
  R: "Arts and recreation",
  S: "Other services",
};

export const getGdpDetail = () => load(loadGdpDetail);

async function loadGdpDetail(): Promise<GdpDetailData> {
  "use cache";
  cacheLife("sources");
  const items = [...new Set(GDP_PARTS.flatMap((p) => p.items.map((x) => x[0])))].join("+");
  const sectors = [...new Set(GDP_PARTS.flatMap((p) => p.items.map((x) => x[1])))].join("+");
  const [contrib, agg, nominal, saving, prod, ind, sfd, income, tot] = await Promise.all([
    fetchAbs(`ABS,ANA_EXP,1.0.0/TCH.${items}+GPM.${sectors}.20.AUS.Q`, "2024-Q1"),
    fetchAbs("ABS,ANA_AGG,1.0.0/M1.GPM+GPM_PCA+NNDI_PCA.20.AUS.Q", "1990-Q1"),
    fetchAbs("ABS,ANA_AGG,1.0.0/M3.GPM.20.AUS.Q", "2024-Q1").then((o) => pick(o, {})),
    fetchAbs("ABS,ANA_AGG,1.0.0/M7.HSR.20.AUS.Q", "1990-Q1").then((o) => pick(o, {})),
    fetchAbs("ABS,ANA_AGG,1.0.0/M5.GPM_PHW+GPM_HRW.20.AUS.Q", "2000-Q1"),
    fetchAbs(`ABS,ANA_IND_GVA,1.0.0/VCH.GPM.SSS.20.${Object.keys(ANZSIC).join("+")}.AUS.Q`, "2024-Q1"),
    fetchAbs("ABS,ANA_SFD,1.0.0/VCH.SFD.SSS.20.1+2+3+4+5+6+7+8.Q", "2024-Q1"),
    fetchAbs("ABS,ANA_INC,1.0.0/C.COE+GOS+GMI.SSS+TCS+GGS+PHD.20.AUS.Q", "1990-Q1"),
    fetchAbs("ABS,ANA_AGG,1.0.0/M5.TTR.20.AUS.Q", "1960-Q1").then((o) => pick(o, {})),
  ]);
  const total = pick(contrib, { DATA_ITEM: "GPM" });
  if (!total.length) throw new Error("ABS ANA_EXP: no contributions");
  const quarter = total[total.length - 1].date;
  const at = (pts: Point[], d: string) => pts.find((p) => p.date === d)?.value;
  const contributions = GDP_PARTS.map((p) => ({
    key: p.key,
    name: p.name,
    pts: p.items.reduce((sum, [item, sector]) => sum + (at(pick(contrib, { DATA_ITEM: item, SECTOR: sector }), quarter) ?? 0), 0),
  }));
  const yoy = (pts: Point[]) => {
    const last = pts[pts.length - 1];
    const prev = last ? at(pts, addYears(last.date, -1)) : undefined;
    return last && prev ? (last.value / prev - 1) * 100 : undefined;
  };
  const growthBy = <K extends string>(obs: AbsObservation[], dim: string, names: Record<K, string>) =>
    (Object.entries(names) as [K, string][])
      .map(([code, name]) => ({ key: code as string, name, value: yoy(pick(obs, { [dim]: code })) }))
      .filter((r): r is { key: string; name: string; value: number } => r.value !== undefined);

  return {
    quarter,
    contributions,
    growthQ: at(total, quarter) ?? 0,
    gdp: pick(agg, { DATA_ITEM: "GPM" }),
    gdpPerPerson: pick(agg, { DATA_ITEM: "GPM_PCA" }),
    incomePerPerson: pick(agg, { DATA_ITEM: "NNDI_PCA" }),
    nominalYear: nominal.slice(-4).reduce((a, p) => a + p.value, 0),
    industries: growthBy(ind, "INDUSTRY", ANZSIC),
    states: growthBy(sfd, "REGION", { "1": "NSW", "2": "Vic", "3": "Qld", "4": "SA", "5": "WA", "6": "Tas", "7": "NT", "8": "ACT" }),
    saving,
    perHour: pick(prod, { DATA_ITEM: "GPM_PHW" }),
    hours: pick(prod, { DATA_ITEM: "GPM_HRW" }),
    industrySize: Object.entries(ANZSIC)
      .map(([code, name]) => ({ key: code, name, value: pick(ind, { INDUSTRY: code }).slice(-4).reduce((a, p) => a + p.value, 0) }))
      .filter((r) => r.value > 0),
    incomeShares: (() => {
      // Total factor income = wages (COE) + gross operating surplus (all sectors) + mixed income.
      const coe = pick(income, { DATA_ITEM: "COE", SECTOR: "SSS" });
      const gos = pick(income, { DATA_ITEM: "GOS", SECTOR: "SSS" });
      const corp = pick(income, { DATA_ITEM: "GOS", SECTOR: "TCS" });
      const gmi = pick(income, { DATA_ITEM: "GMI", SECTOR: "SSS" });
      return coe
        .map((c) => {
          const g = at(gos, c.date);
          const p = at(corp, c.date);
          const m = at(gmi, c.date);
          if (g === undefined || p === undefined || m === undefined) return undefined;
          const total = c.value + g + m;
          return { date: c.date, wages: (c.value / total) * 100, profits: (p / total) * 100, other: ((g - p + m) / total) * 100 };
        })
        .filter((x): x is { date: string; wages: number; profits: number; other: number } => x !== undefined);
    })(),
    termsOfTrade: tot,
  };
}


/* ---------------------------------------------------- Australian dollar detail */

/** Every currency the RBA publishes against the Australian dollar (table F11.1). */
export const FX_ALL: { id: string; code: string; name: string; place: string; symbol: string }[] = [
  { id: "FXRUSD", code: "USD", name: "US dollar", place: "USA", symbol: "US$" },
  { id: "FXRCR", code: "CNY", name: "Chinese renminbi", place: "China", symbol: "¥" },
  { id: "FXRJY", code: "JPY", name: "Japanese yen", place: "Japan", symbol: "¥" },
  { id: "FXREUR", code: "EUR", name: "Euro", place: "Europe", symbol: "€" },
  { id: "FXRSKW", code: "KRW", name: "South Korean won", place: "South Korea", symbol: "₩" },
  { id: "FXRUKPS", code: "GBP", name: "UK pound", place: "UK", symbol: "£" },
  { id: "FXRSD", code: "SGD", name: "Singapore dollar", place: "Singapore", symbol: "S$" },
  { id: "FXRIRE", code: "INR", name: "Indian rupee", place: "India", symbol: "₹" },
  { id: "FXRTB", code: "THB", name: "Thai baht", place: "Thailand", symbol: "฿" },
  { id: "FXRNZD", code: "NZD", name: "New Zealand dollar", place: "New Zealand", symbol: "NZ$" },
  { id: "FXRNTD", code: "TWD", name: "Taiwan dollar", place: "Taiwan", symbol: "NT$" },
  { id: "FXRMR", code: "MYR", name: "Malaysian ringgit", place: "Malaysia", symbol: "RM" },
  { id: "FXRIR", code: "IDR", name: "Indonesian rupiah", place: "Indonesia", symbol: "Rp" },
  { id: "FXRVD", code: "VND", name: "Vietnamese dong", place: "Vietnam", symbol: "₫" },
  { id: "FXRUAED", code: "AED", name: "UAE dirham", place: "UAE", symbol: "AED" },
  { id: "FXRPNGK", code: "PGK", name: "Papua New Guinea kina", place: "Papua New Guinea", symbol: "K" },
  { id: "FXRHKD", code: "HKD", name: "Hong Kong dollar", place: "Hong Kong", symbol: "HK$" },
  { id: "FXRCD", code: "CAD", name: "Canadian dollar", place: "Canada", symbol: "C$" },
  { id: "FXRSARD", code: "ZAR", name: "South African rand", place: "South Africa", symbol: "R" },
  { id: "FXRSF", code: "CHF", name: "Swiss franc", place: "Switzerland", symbol: "CHF" },
  { id: "FXRPHP", code: "PHP", name: "Philippine peso", place: "Philippines", symbol: "₱" },
];

export type AudDetailData = {
  date: string;
  /** AUD/USD, monthly history to 2022 then daily. */
  usd: Point[];
  twi: Point[];
  currencies: { id: string; code: string; name: string; place: string; symbol: string; series: Point[] }[];
  commodityUsd: Point[];
  commodityAud: Point[];
};

export const getAudDetail = () => load(loadAudDetail);

async function loadAudDetail(): Promise<AudDetailData> {
  "use cache";
  cacheLife("sources");
  const [usd, fx, commodity] = await Promise.all([getAudUsdSeries(), getRbaFx(), fetchCommodityPrices().catch(() => ({ usd: [], aud: [] }))]);
  const date = usd[usd.length - 1].date;
  return {
    date,
    usd,
    twi: fx.FXRTWI ?? [],
    currencies: FX_ALL.map((c) => ({ ...c, series: fx[c.id] ?? [] })).filter((c) => c.series.length > 0),
    commodityUsd: commodity.usd,
    commodityAud: commodity.aud,
  };
}
