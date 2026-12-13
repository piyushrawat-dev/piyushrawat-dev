// Shared data models for the Stats_Snapshot and derived contribution data.
// These describe the shape the fetcher writes to data/stats.json and that the
// Generator reads. Derived values (streaks, language %, skyline) are computed by
// the Generator and never stored, so the snapshot stays a faithful API record.

/** One day in the GitHub contribution calendar with its contribution count. */
export interface ContributionDay {
  /** ISO calendar date, YYYY-MM-DD. */
  date: string;
  count: number;
}

/** Bytes of code written in one language within a repository. */
export interface RepoLang {
  name: string;
  bytes: number;
  /** Representative colour (hex) for the language, as reported by the API. */
  color: string;
}

/** One owned repository with the fields the Data_Cards need. */
export interface Repo {
  name: string;
  isFork: boolean;
  stars: number;
  languages: RepoLang[];
}

/** The persisted GitHub activity snapshot. */
export interface StatsSnapshot {
  /** ISO 8601 UTC time the data was fetched; shown converted to the config timezone. */
  fetchedAt: string;
  login: string;
  /** Daily contribution calendar since the account was created. */
  contributionCalendar: ContributionDay[];
  /** Commit contributions in the current calendar year. */
  commitContributionsThisYear: number;
  totalPullRequests: number;
  repos: Repo[];
}

/** A calendar week (Sunday start) used while bucketing the calendar into a skyline. */
export interface WeekContrib {
  /** ISO date of the week's Sunday. */
  weekStart: string;
  days: ContributionDay[];
  /** Sum of the week's contribution counts. */
  total: number;
  /** Number of days in the week with at least one contribution (0..7). */
  activeDays: number;
}
