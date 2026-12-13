import type { ContributionDay, WeekContrib } from "../types";

/** Minimum and maximum building heights (SVG user units). */
export const MIN_H = 8;
export const MAX_H = 120;
/** The skyline always shows exactly 52 weeks. */
export const WEEKS = 52;

export interface SkylineWeek {
  weekStart: string;
  total: number;
  activeDays: number;
  height: number;
  /** Number of windows to light = days in the week with count > 0 (0..7). */
  litWindows: number;
  isLatest: boolean;
}

function parseUTC(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
}

function toISO(dt: Date): string {
  return dt.toISOString().slice(0, 10);
}

/** The Sunday on or before the given date (GitHub buckets weeks Sunday-first). */
function sundayOf(dt: Date): Date {
  const d = new Date(dt);
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return d;
}

/** Group a daily calendar into Sunday-start weeks, ordered oldest to newest. */
export function bucketWeeks(days: ContributionDay[]): WeekContrib[] {
  const byWeek = new Map<string, WeekContrib>();
  for (const day of days) {
    const dt = parseUTC(day.date);
    if (Number.isNaN(dt.getTime())) continue;
    const weekStart = toISO(sundayOf(dt));
    let wk = byWeek.get(weekStart);
    if (!wk) {
      wk = { weekStart, days: [], total: 0, activeDays: 0 };
      byWeek.set(weekStart, wk);
    }
    wk.days.push(day);
    wk.total += day.count;
    if (day.count > 0) wk.activeDays += 1;
  }
  return [...byWeek.values()].sort((a, b) =>
    a.weekStart < b.weekStart ? -1 : a.weekStart > b.weekStart ? 1 : 0,
  );
}

function heightFor(total: number, maxTotal: number): number {
  if (maxTotal <= 0) return MIN_H;
  return MIN_H + (MAX_H - MIN_H) * (total / maxTotal);
}

/**
 * Build the Commit_Skyline: exactly 52 weeks oldest-to-newest, each week's height
 * a non-decreasing function of its contribution total (zero weeks at MIN_H, the
 * maximum week at MAX_H), lit windows equal to the week's active days, and
 * isLatest set only on the final week (Req 7.6-7.10).
 */
export function buildSkyline(days: ContributionDay[]): SkylineWeek[] {
  let weeks = bucketWeeks(days);

  if (weeks.length > WEEKS) {
    weeks = weeks.slice(weeks.length - WEEKS);
  }
  if (weeks.length < WEEKS) {
    // 2000-01-02 is a Sunday; used only when there is no data at all.
    const firstStart = weeks.length ? parseUTC(weeks[0].weekStart) : new Date(Date.UTC(2000, 0, 2));
    const pad: WeekContrib[] = [];
    for (let i = WEEKS - weeks.length; i > 0; i -= 1) {
      const d = new Date(firstStart);
      d.setUTCDate(d.getUTCDate() - 7 * i);
      pad.push({ weekStart: toISO(d), days: [], total: 0, activeDays: 0 });
    }
    weeks = [...pad, ...weeks];
  }

  const maxTotal = weeks.reduce((m, w) => Math.max(m, w.total), 0);

  return weeks.map((w, i) => ({
    weekStart: w.weekStart,
    total: w.total,
    activeDays: w.activeDays,
    litWindows: w.activeDays,
    height: heightFor(w.total, maxTotal),
    isLatest: i === weeks.length - 1,
  }));
}
