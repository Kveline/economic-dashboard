import type { RateDecision } from "./data/rba";
import { daysBetween } from "./series";

/*
 * Analysis of the RBA's own cash rate record (every change since January 1990).
 * Everything here is derived from that table; nothing is estimated.
 */

/** Only real moves: the record also lists some meetings where the rate held. */
export const movesOf = (decisions: RateDecision[]) => decisions.filter((d) => Math.abs(d.change) > 1e-9);

export type Cycle = {
  dir: 1 | -1;
  start: string; // date of the first move
  end: string; // date of the last move
  from: number; // rate before the first move
  to: number; // rate after the last move
  moves: number;
  total: number; // to - from, in points
};

/** Runs of moves in the same direction; a cycle ends when the direction flips. */
export function cyclesOf(decisions: RateDecision[]): Cycle[] {
  const cycles: Cycle[] = [];
  for (const m of movesOf(decisions)) {
    const dir = m.change > 0 ? 1 : -1;
    const cur = cycles[cycles.length - 1];
    if (cur && cur.dir === dir) {
      cur.end = m.date;
      cur.to = m.rate;
      cur.moves += 1;
      cur.total = cur.to - cur.from;
    } else {
      cycles.push({ dir, start: m.date, end: m.date, from: m.rate - m.change, to: m.rate, moves: 1, total: m.change });
    }
  }
  return cycles;
}

/** Days between one move and the next, for every pair of moves. */
export function gapsOf(decisions: RateDecision[]): { from: string; to: string; days: number }[] {
  const moves = movesOf(decisions);
  return moves.slice(1).map((m, i) => ({ from: moves[i].date, to: m.date, days: daysBetween(moves[i].date, m.date) }));
}

export const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/** Move sizes in points, counted separately for rises and cuts. */
export function sizesOf(decisions: RateDecision[]): { size: number; up: number; down: number }[] {
  const map = new Map<number, { up: number; down: number }>();
  for (const m of movesOf(decisions)) {
    const size = Math.round(Math.abs(m.change) * 100) / 100;
    const row = map.get(size) ?? { up: 0, down: 0 };
    if (m.change > 0) row.up += 1;
    else row.down += 1;
    map.set(size, row);
  }
  return [...map.entries()].map(([size, v]) => ({ size, ...v })).sort((a, b) => a.size - b.size);
}

/**
 * Days spent at each rate level from the first record to `today`, in bins of
 * `step` points, plus the share of days the rate was above and below `now`.
 */
export function timeAtLevels(decisions: RateDecision[], today: string, now: number, step = 1) {
  const bins = new Map<number, number>();
  let above = 0;
  let below = 0;
  let total = 0;
  decisions.forEach((d, i) => {
    const end = decisions[i + 1]?.date ?? today;
    const days = Math.max(0, daysBetween(d.date, end));
    const bin = Math.floor(d.rate / step) * step;
    bins.set(bin, (bins.get(bin) ?? 0) + days);
    if (d.rate > now + 1e-9) above += days;
    else if (d.rate < now - 1e-9) below += days;
    total += days;
  });
  const rows = [...bins.entries()].map(([from, days]) => ({ from, to: from + step, days })).sort((a, b) => a.from - b.from);
  return { rows, above: above / total, below: below / total, total };
}

/**
 * The lowest rate of the last `years` years, dated from when that level began
 * (not from the first record inside the window).
 */
export function recentLow(decisions: RateDecision[], today: string, years = 6): RateDecision {
  const from = `${Number(today.slice(0, 4)) - years}${today.slice(4)}`;
  const inWindow = decisions.filter((d) => d.date >= from);
  const low = inWindow.reduce((a, b) => (b.rate < a.rate ? b : a), inWindow[0]);
  let i = decisions.indexOf(low);
  while (i > 0 && Math.abs(decisions[i - 1].rate - low.rate) < 1e-9) i--;
  return decisions[i];
}
