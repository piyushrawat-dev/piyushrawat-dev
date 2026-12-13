import type { ContributionDay, StatsSnapshot } from "../types";

// Sample_Data: a deterministic StatsSnapshot used by `--sample` and by tests.
// It exercises every Data_Card path: multi-week streaks, fully zero weeks, a
// clear single maximum week, nine distinct languages across non-fork repos (so a
// top-6 + "Other" split occurs), and a fork repo whose language must be excluded.
// Everything is computed from fixed constants so the snapshot never changes.

const DAY_MS = 86_400_000;
/** Last day of the sample calendar (fixed). */
const END = Date.UTC(2024, 11, 31); // 2024-12-31
const DAYS = 371; // 53 weeks of history

function isoDate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Deterministic daily count with recognisable streaks, zero weeks and a peak. */
function countFor(i: number): number {
  if (i >= 0 && i <= 13) return 0; // two fully empty opening weeks
  if (i >= 140 && i <= 153) return 0; // two more empty weeks mid-history
  if (i >= 280 && i <= 286) return 20; // the single clear maximum week
  if (i >= 200 && i <= 230) return 2; // a long multi-week streak
  if (i >= DAYS - 10) return 3; // a current streak ending on the last day
  return i % 5 === 0 ? 0 : (i % 4) + 1;
}

function buildCalendar(): ContributionDay[] {
  const startMs = END - (DAYS - 1) * DAY_MS;
  const days: ContributionDay[] = [];
  for (let i = 0; i < DAYS; i += 1) {
    days.push({ date: isoDate(startMs + i * DAY_MS), count: countFor(i) });
  }
  return days;
}

export const sampleStats: StatsSnapshot = {
  fetchedAt: "2024-12-31T19:30:00.000Z",
  login: "piyushrawat-dev",
  contributionCalendar: buildCalendar(),
  commitContributionsThisYear: 1248,
  totalPullRequests: 73,
  repos: [
    {
      name: "chanakya-ai",
      isFork: false,
      stars: 42,
      languages: [
        { name: "TypeScript", bytes: 412_000, color: "#3178c6" },
        { name: "JavaScript", bytes: 98_000, color: "#f1e05a" },
        { name: "CSS", bytes: 54_000, color: "#563d7c" },
      ],
    },
    {
      name: "sportify",
      isFork: false,
      stars: 18,
      languages: [
        { name: "Python", bytes: 210_000, color: "#3572A5" },
        { name: "HTML", bytes: 76_000, color: "#e34c26" },
      ],
    },
    {
      name: "ecotrack-ai",
      isFork: false,
      stars: 7,
      languages: [
        { name: "Go", bytes: 164_000, color: "#00ADD8" },
        { name: "Rust", bytes: 51_000, color: "#dea584" },
      ],
    },
    {
      name: "neon-dotfiles",
      isFork: false,
      stars: 3,
      languages: [
        { name: "Shell", bytes: 32_000, color: "#89e051" },
        { name: "Dockerfile", bytes: 9_000, color: "#384d54" },
      ],
    },
    {
      name: "upstream-fork",
      isFork: true,
      stars: 999,
      languages: [{ name: "ForkOnlyLang", bytes: 5_000_000, color: "#ff0000" }],
    },
  ],
};
