import type { ContributionDay } from "../types";

export interface Streaks {
  current: number;
  longest: number;
}

/**
 * Compute the Current_Streak and Longest_Streak from the contribution calendar.
 *
 * - longest: the largest run of consecutive days with count > 0.
 * - current: the run of consecutive days with count > 0 ending on the final day;
 *   when the final day has count 0, the run ending on the day before it (Req 7.3).
 *
 * The calendar is treated as an ordered daily sequence. Always
 * `0 <= current <= longest <= days.length`.
 */
export function computeStreaks(days: ContributionDay[]): Streaks {
  if (days.length === 0) return { current: 0, longest: 0 };

  let longest = 0;
  let run = 0;
  for (const day of days) {
    if (day.count > 0) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 0;
    }
  }

  // Current streak trails the final day; if that day is empty, trail the day before it.
  let end = days.length - 1;
  if (days[end].count === 0) end -= 1;

  let current = 0;
  for (let i = end; i >= 0; i -= 1) {
    if (days[i].count > 0) current += 1;
    else break;
  }

  return { current, longest };
}
