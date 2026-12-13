// GitHub stats fetcher (used only by the fetch CLI; never by the Generator). One
// GraphQL request collects the account creation date, commit and PR totals, and
// the owned non-fork public repositories' stars and language bytes. The daily
// contribution calendar since account creation is then fetched in consecutive
// windows of at most one year (the API's limit) and concatenated. Any non-2xx
// response, GraphQL errors array, missing field, or short/incomplete window is
// treated as a failure and throws, so the caller keeps the previous snapshot
// (Req 9.4, 9.8).

import type { StatsSnapshot } from "../types";

const GITHUB_GRAPHQL_URL = "https://api.github.com/graphql";
const DAY_MS = 86_400_000;
/** Longest span per calendar request; the API rejects spans over one year. */
const WINDOW_DAYS = 364;
/** Days a window may fall short of its span (UTC/local day boundary) before it counts as incomplete (Req 9.8). */
const WINDOW_SLACK_DAYS = 1;

/** Thrown for any failed or incomplete GitHub_API response (Req 9.8). */
export class FetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FetchError";
  }
}

const QUERY = `query ($login: String!, $yearFrom: DateTime!) {
  user(login: $login) {
    login
    createdAt
    pullRequests { totalCount }
    thisYear: contributionsCollection(from: $yearFrom) { totalCommitContributions }
    repositories(ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false, first: 100, orderBy: { field: STARGAZERS, direction: DESC }) {
      nodes {
        name
        isFork
        stargazerCount
        languages(first: 20, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name color } }
        }
      }
    }
  }
}`;

const CALENDAR_QUERY = `query ($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    calendar: contributionsCollection(from: $from, to: $to) {
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    }
  }
}`;
interface GraphQLResponse {
  data?: {
    user?: {
      login: string;
      createdAt?: string;
      pullRequests?: { totalCount: number };
      thisYear?: { totalCommitContributions: number };
      calendar?: { contributionCalendar?: { weeks?: Array<{ contributionDays: Array<{ date: string; contributionCount: number }> }> } };
      repositories?: {
        nodes?: Array<{
          name: string;
          isFork: boolean;
          stargazerCount: number;
          languages?: { edges?: Array<{ size: number; node: { name: string; color: string | null } }> };
        }>;
      };
    } | null;
  };
  errors?: Array<{ message: string }>;
}

type Variables = Record<string, string>;

async function post(token: string, login: string, query: string, variables: Variables): Promise<NonNullable<GraphQLResponse["data"]>["user"] & object> {
  let res: Awaited<ReturnType<typeof fetch>>;
  try {
    res = await fetch(GITHUB_GRAPHQL_URL, {
      method: "POST",
      headers: {
        Authorization: `bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": `${login}-profile-generator`,
      },
      body: JSON.stringify({ query, variables }),
    });
  } catch (err) {
    throw new FetchError(`GitHub API request failed: ${(err as Error).message}`);
  }
  if (!res.ok) {
    throw new FetchError(`GitHub API returned HTTP ${res.status}`);
  }
  const json = (await res.json()) as GraphQLResponse;
  if (json.errors && json.errors.length > 0) {
    throw new FetchError(`GitHub API returned errors: ${json.errors.map((e) => e.message).join("; ")}`);
  }
  const user = json.data?.user;
  if (!user) {
    throw new FetchError(`GitHub API returned no data for user "${login}"`);
  }
  return user;
}

const isoDay = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/** Fetch one calendar window [fromMs, toMs] and return exactly its days, failing closed if any are missing. */
async function fetchWindow(token: string, login: string, fromMs: number, toMs: number): Promise<Array<{ date: string; count: number }>> {
  const user = await post(token, login, CALENDAR_QUERY, {
    login,
    from: new Date(fromMs).toISOString(),
    to: new Date(toMs).toISOString(),
  });
  const weeks = user.calendar?.contributionCalendar?.weeks;
  if (!Array.isArray(weeks)) {
    throw new FetchError("GitHub API returned no contribution calendar");
  }
  const first = isoDay(fromMs);
  const last = isoDay(toMs);
  const days = weeks
    .flatMap((w) => w.contributionDays)
    .filter((d) => d.date >= first && d.date <= last)
    .map((d) => ({ date: d.date, count: d.contributionCount }));
  const expected = Math.round((Date.parse(last) - Date.parse(first)) / DAY_MS) + 1;
  if (days.length < expected - WINDOW_SLACK_DAYS) {
    throw new FetchError(
      `contribution calendar is incomplete for ${first}..${last}: ${days.length} days (expected ${expected})`,
    );
  }
  return days;
}

/**
 * Fetch the Stats_Snapshot for `login` using `token`. Throws FetchError on any
 * transport error, non-2xx status, GraphQL errors array, missing user, or an
 * incomplete contribution calendar window.
 */
export async function fetchStats(token: string, login: string): Promise<StatsSnapshot> {
  const now = new Date();
  const user = await post(token, login, QUERY, {
    login,
    yearFrom: new Date(Date.UTC(now.getUTCFullYear(), 0, 1)).toISOString(),
  });

  const createdMs = Date.parse(user.createdAt ?? "");
  if (!Number.isFinite(createdMs) || createdMs > now.getTime()) {
    throw new FetchError("GitHub API returned no valid account creation date");
  }

  // Consecutive, non-overlapping windows from account creation to now.
  const contributionCalendar: Array<{ date: string; count: number }> = [];
  let startMs = Date.parse(isoDay(createdMs));
  const endMs = now.getTime();
  while (startMs <= endMs) {
    const windowEnd = Math.min(startMs + (WINDOW_DAYS - 1) * DAY_MS + (DAY_MS - 1), endMs);
    contributionCalendar.push(...(await fetchWindow(token, login, startMs, windowEnd)));
    startMs = Date.parse(isoDay(windowEnd)) + DAY_MS;
  }
  if (contributionCalendar.length === 0) {
    throw new FetchError("GitHub API returned an empty contribution calendar");
  }

  const repos = (user.repositories?.nodes ?? []).map((n) => ({
    name: n.name,
    isFork: n.isFork,
    stars: n.stargazerCount,
    languages: (n.languages?.edges ?? []).map((e) => ({
      name: e.node.name,
      bytes: e.size,
      color: e.node.color ?? "#8E857C",
    })),
  }));

  return {
    fetchedAt: now.toISOString(),
    login: user.login,
    contributionCalendar,
    commitContributionsThisYear: user.thisYear?.totalCommitContributions ?? 0,
    totalPullRequests: user.pullRequests?.totalCount ?? 0,
    repos,
  };
}