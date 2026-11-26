import { cacheLife } from "next/cache";
import goldUsdHistory from "@/data/history/gold-usd.json";
import { sortPoints, type Point } from "../series";
import { fetchJson } from "./fetch";

export const GRAMS_PER_TROY_OUNCE = 31.1034768;

type GoldApiPrice = { price: number; updatedAt: string };

/** Live spot gold in USD per troy ounce, from gold-api.com (no key needed). */
async function fetchLiveGoldUsd(): Promise<Point | undefined> {
  "use cache";
  // Spot moves intraday, so refresh hourly rather than with the sources profile.
  cacheLife("hours");
  try {
    const j = await fetchJson<GoldApiPrice>("https://api.gold-api.com/price/XAU");
    if (!Number.isFinite(j.price)) return undefined;
    return { date: j.updatedAt.slice(0, 10), value: j.price };
  } catch {
    return undefined;
  }
}

/**
 * One day's gold price (USD/oz) from metalpriceapi.com. A past day's price
 * never changes, so each date is fetched once and cached for good. Throws on
 * failure so a failed call isn't cached.
 */
async function fetchGoldOnDate(day: string, key: string): Promise<number> {
  "use cache";
  cacheLife("max");
  const j = await fetchJson<{ success?: boolean; rates?: Record<string, number> }>(
    `https://api.metalpriceapi.com/v1/${day}?api_key=${encodeURIComponent(key)}&base=USD&currencies=XAU`,
  );
  const usdPerOz = j?.rates?.USDXAU ?? (j?.rates?.XAU ? 1 / j.rates.XAU : undefined);
  if (!j?.success || !usdPerOz || !Number.isFinite(usdPerOz)) throw new Error(`metalpriceapi: no price for ${day}`);
  return Math.round(usdPerOz * 100) / 100;
}

type GoldApiDay = { day: string; avg_price?: string; max_price?: string };

/** Daily average gold prices (USD/oz) from gold-api.com for one date range. */
async function goldApiRange(from: string, to: string, key: string): Promise<Point[]> {
  const ts = (iso: string) => Math.floor(Date.parse(iso) / 1000);
  const rows = await fetchJson<GoldApiDay[]>(
    `https://api.gold-api.com/history?symbol=XAU&startTimestamp=${ts(from)}&endTimestamp=${ts(to)}&groupBy=day&aggregation=avg`,
    { headers: { "x-api-key": key } },
  );
  if (!Array.isArray(rows)) throw new Error("gold-api: unexpected history response");
  return rows
    .map((r) => ({ date: r.day.slice(0, 10), value: Number(r.avg_price ?? r.max_price) }))
    .filter((p) => Number.isFinite(p.value) && p.value > 0);
}

/**
 * Everything up to the start of the current month never changes, so it is one
 * request cached for good (its key, and so the request, changes once a month).
 */
async function goldApiSettled(from: string, to: string, key: string): Promise<Point[]> {
  "use cache";
  cacheLife("max");
  return goldApiRange(from, to, key);
}

/** The current month so far, refreshed with the other sources. */
async function goldApiRecent(from: string, to: string, key: string): Promise<Point[]> {
  "use cache";
  cacheLife("sources");
  return goldApiRange(from, to, key);
}

/**
 * Prices from the day after the stored history ends up to today.
 * gold-api.com (GOLD_PRICE_API_KEY) allows 10 requests an hour on the free
 * plan, so this makes at most two: the settled months in one request, cached
 * for good, and the current month. Without that key, weekly prices come from
 * metalpriceapi.com (METALPRICE_API_KEY).
 */
async function fillGoldGap(after: string): Promise<Point[]> {
  const today = new Date().toISOString().slice(0, 10);
  const from = new Date(Date.parse(after) + 864e5).toISOString().slice(0, 10);
  const goldKey = process.env.GOLD_PRICE_API_KEY;
  if (goldKey) {
    const monthStart = `${today.slice(0, 8)}01`;
    const out: Point[] = [];
    try {
      if (from < monthStart) out.push(...(await goldApiSettled(from, monthStart, goldKey)));
      out.push(...(await goldApiRecent(from > monthStart ? from : monthStart, today, goldKey)));
    } catch {
      // rate limit or outage: keep what we have
    }
    const byDate = new Map(out.filter((p) => p.date > after && p.date < today).map((p) => [p.date, p]));
    return [...byDate.values()].sort((x, y) => (x.date < y.date ? -1 : 1));
  }
  const key = process.env.METALPRICE_API_KEY;
  if (!key) return [];
  const out: Point[] = [];
  for (let d = new Date(Date.parse(after) + 7 * 864e5); d.toISOString().slice(0, 10) < today; d = new Date(d.getTime() + 7 * 864e5)) {
    const day = d.toISOString().slice(0, 10);
    try {
      out.push({ date: day, value: await fetchGoldOnDate(day, key) });
    } catch {
      break;
    }
  }
  return out;
}

/**
 * Gold in USD/oz: the seeded history (see scripts/seed-history.mjs), weekly
 * prices since it ended (with a metalpriceapi key), and today's live price.
 */
export async function fetchGoldUsd(): Promise<Point[]> {
  const seeded: Point[] = (goldUsdHistory as [string, number][]).map(([date, value]) => ({ date, value }));
  const history = [...seeded, ...(await fillGoldGap(seeded[seeded.length - 1].date))];
  const live = await fetchLiveGoldUsd();
  if (live) {
    const filtered = history.filter((p) => p.date !== live.date);
    filtered.push(live);
    return sortPoints(filtered);
  }
  return history;
}
