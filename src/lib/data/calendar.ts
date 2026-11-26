import { cacheLife } from "next/cache";
import { fetchText } from "./fetch";

const MONTH_NUM: Record<string, string> = {
  january: "01",
  february: "02",
  march: "03",
  april: "04",
  may: "05",
  june: "06",
  july: "07",
  august: "08",
  september: "09",
  october: "10",
  november: "11",
  december: "12",
};

/**
 * RBA Monetary Policy Board meeting dates, read live from the RBA's published
 * schedule (rba.gov.au/schedules-events/board-meeting-schedules.html). Each
 * meeting runs two days ("16-17 March"); the decision is announced on the
 * second day, which is the date returned. Payments System Board meetings are
 * single days in the same table and are skipped.
 */
export async function fetchRbaSchedule(): Promise<string[]> {
  const html = await fetchText("https://www.rba.gov.au/schedules-events/board-meeting-schedules.html");
  const text = html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&ndash;|–|—/g, "-")
    .replace(/\s+/g, " ");
  const dates: string[] = [];
  // Each year's table starts with "Board meeting schedules YYYY".
  const parts = text.split(/Board meeting schedules (\d{4})/);
  for (let i = 1; i < parts.length; i += 2) {
    const year = parts[i];
    const ranges = parts[i + 1].matchAll(
      /(\d{1,2})\s*-\s*(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\b/g,
    );
    for (const m of ranges) dates.push(`${year}-${MONTH_NUM[m[3].toLowerCase()]}-${m[2].padStart(2, "0")}`);
  }
  if (dates.length === 0) throw new Error("RBA schedule: no meeting dates found");
  return [...new Set(dates)].sort();
}

/** The next `count` decision dates on or after `today`. */
export function upcomingDecisions(dates: string[], today: string, count = 3): string[] {
  return dates.filter((d) => d >= today).slice(0, count);
}

export type ReleaseKey = "labour-force" | "cpi" | "national-accounts";

const RELEASE_TITLES: Record<ReleaseKey, (title: string) => boolean> = {
  "labour-force": (t) => t === "Labour Force, Australia",
  cpi: (t) => t === "Consumer Price Index, Australia",
  "national-accounts": (t) =>
    t.startsWith("Australian National Accounts: National Income, Expenditure and Product"),
};

/**
 * Next ABS release dates, scraped from the ABS future releases calendar.
 * The calendar only covers the next few weeks, so a key may be missing.
 */
export async function fetchAbsReleaseDates(): Promise<Partial<Record<ReleaseKey, string>>> {
  "use cache";
  cacheLife("sources");
  try {
    const html = await fetchText("https://www.abs.gov.au/release-calendar/future-releases");
    const out: Partial<Record<ReleaseKey, string>> = {};
    const re = /<time datetime="([^"]+)"[^>]*>[\s\S]*?event-name">\s*([^<]+?)\s*<\/h3>/g;
    for (const m of html.matchAll(re)) {
      // Releases are 11:30am Canberra time; convert the UTC stamp to a local date.
      const local = new Date(new Date(m[1]).getTime() + 11 * 3_600_000).toISOString().slice(0, 10);
      for (const [key, matches] of Object.entries(RELEASE_TITLES) as [ReleaseKey, (t: string) => boolean][]) {
        if (matches(m[2]) && !out[key]) out[key] = local;
      }
    }
    return out;
  } catch {
    return {};
  }
}
