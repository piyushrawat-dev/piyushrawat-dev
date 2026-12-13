import { describe, it, expect, vi, afterEach } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { main } from "../src/fetch";

// Integration tests for the fetch CLI against a mocked GitHub GraphQL API
// (Req 9.4, 9.8, 9.9, 9.13). The real client runs; only global fetch is stubbed.

const DAY_MS = 86_400_000;

/** Sunday-start weeks covering every day of [from, to], like the real calendar (partial edge weeks included). */
function buildWindow(from: string, to: string, countFor: (date: string) => number = () => 3) {
  const startMs = Date.parse(from.slice(0, 10));
  const endMs = Date.parse(to.slice(0, 10));
  const weekStart = startMs - new Date(startMs).getUTCDay() * DAY_MS;
  const weeks: Array<{ contributionDays: Array<{ date: string; contributionCount: number }> }> = [];
  for (let ws = weekStart; ws <= endMs; ws += 7 * DAY_MS) {
    const contributionDays: Array<{ date: string; contributionCount: number }> = [];
    for (let k = 0; k < 7 && ws + k * DAY_MS <= endMs; k += 1) {
      const date = new Date(ws + k * DAY_MS).toISOString().slice(0, 10);
      contributionDays.push({ date, contributionCount: countFor(date) });
    }
    weeks.push({ contributionDays });
  }
  return { weeks };
}

function daysAgoIso(n: number): string {
  return new Date(Date.now() - n * DAY_MS).toISOString();
}

function mainData(createdAt: string) {
  return {
    user: {
      login: "piyushrawat-dev",
      createdAt,
      pullRequests: { totalCount: 73 },
      thisYear: { totalCommitContributions: 1248 },
      repositories: {
        nodes: [
          {
            name: "chanakya-ai",
            isFork: false,
            stargazerCount: 42,
            languages: { edges: [{ size: 412000, node: { name: "TypeScript", color: "#3178c6" } }] },
          },
        ],
      },
    },
  };
}

function okResponse(data: unknown) {
  return { ok: true, status: 200, json: async () => ({ data }) };
}

type Handler = (variables: Record<string, string>) => unknown;

/** Routes the main query and the per-window calendar queries; records each calendar window requested. */
function mockApi(createdAt: string, calendar: Handler = (v) => ({ user: { calendar: { contributionCalendar: buildWindow(v.from, v.to) } } })) {
  const windows: Array<{ from: string; to: string }> = [];
  const fn = vi.fn(async (_url: unknown, init?: { body: string }) => {
    const { query, variables } = JSON.parse(init!.body) as { query: string; variables: Record<string, string> };
    if (query.includes("calendar:")) {
      windows.push({ from: variables.from, to: variables.to });
      return okResponse(calendar(variables));
    }
    return okResponse(mainData(createdAt));
  });
  return { fn, windows };
}

const ENV = { STATS_TOKEN: "t", GITHUB_REPOSITORY_OWNER: "piyushrawat-dev" };
function tmpSnapshotPath(): string {
  return join(mkdtempSync(join(tmpdir(), "fetch-")), "stats.json");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetch CLI (mocked GitHub API)", () => {
  it("writes the Stats_Snapshot on success (Req 9.4)", async () => {
    const api = mockApi(daysAgoIso(200));
    vi.stubGlobal("fetch", api.fn);
    const snapshotPath = tmpSnapshotPath();
    const code = await main({ env: ENV, snapshotPath, stdout: () => {}, stderr: () => {} });
    expect(code).toBe(0);
    const snap = JSON.parse(readFileSync(snapshotPath, "utf8"));
    expect(snap.login).toBe("piyushrawat-dev");
    expect(snap.commitContributionsThisYear).toBe(1248);
    expect(snap.totalPullRequests).toBe(73);
    expect(snap.contributionCalendar.length).toBeGreaterThanOrEqual(200);
    expect(api.windows).toHaveLength(1);
    expect(snap.repos[0]).toMatchObject({ name: "chanakya-ai", isFork: false, stars: 42 });
    expect(snap.repos[0].languages[0]).toMatchObject({ name: "TypeScript", bytes: 412000 });
  });

  it("fetches the calendar in one-year windows from account creation and concatenates them", async () => {
    const created = daysAgoIso(3 * 365 + 40);
    const api = mockApi(created);
    vi.stubGlobal("fetch", api.fn);
    const snapshotPath = tmpSnapshotPath();
    const code = await main({ env: ENV, snapshotPath, stdout: () => {}, stderr: () => {} });
    expect(code).toBe(0);
    expect(api.windows.length).toBe(4);
    for (const w of api.windows) {
      expect(Date.parse(w.to) - Date.parse(w.from)).toBeLessThanOrEqual(365 * DAY_MS);
    }
    expect(api.windows[0].from.slice(0, 10)).toBe(created.slice(0, 10));
    const snap = JSON.parse(readFileSync(snapshotPath, "utf8"));
    const dates: string[] = snap.contributionCalendar.map((d: { date: string }) => d.date);
    expect(dates[0]).toBe(created.slice(0, 10));
    expect(new Set(dates).size).toBe(dates.length);
    expect([...dates].sort()).toEqual(dates);
    // Consecutive days: nothing missing or duplicated at window seams.
    for (let i = 1; i < dates.length; i += 1) {
      expect(Date.parse(dates[i]) - Date.parse(dates[i - 1])).toBe(DAY_MS);
    }
  });

  it("computes a Longest_Streak that spans earlier windows", async () => {
    const created = daysAgoIso(2 * 365);
    const streakFrom = Date.parse(daysAgoIso(600).slice(0, 10));
    const streakTo = Date.parse(daysAgoIso(500).slice(0, 10));
    const api = mockApi(created, (v) => ({
      user: {
        calendar: {
          contributionCalendar: buildWindow(v.from, v.to, (d) => (Date.parse(d) >= streakFrom && Date.parse(d) <= streakTo ? 2 : 0)),
        },
      },
    }));
    vi.stubGlobal("fetch", api.fn);
    const snapshotPath = tmpSnapshotPath();
    expect(await main({ env: ENV, snapshotPath, stdout: () => {}, stderr: () => {} })).toBe(0);
    const snap = JSON.parse(readFileSync(snapshotPath, "utf8"));
    const { computeStreaks } = await import("../src/model/streaks");
    expect(computeStreaks(snap.contributionCalendar).longest).toBe(101);
  });

  it("prefers STATS_TOKEN over the workflow token (Req 9.13)", async () => {
    const api = mockApi(daysAgoIso(200));
    vi.stubGlobal("fetch", api.fn);
    await main({
      env: { STATS_TOKEN: "stats-secret", GITHUB_TOKEN: "workflow-token", GITHUB_REPOSITORY_OWNER: "piyushrawat-dev" },
      snapshotPath: tmpSnapshotPath(),
      stdout: () => {},
      stderr: () => {},
    });
    const init = api.fn.mock.calls[0]?.[1] as unknown as { headers: Record<string, string> };
    expect(init).toBeDefined();
    const auth = JSON.stringify(init.headers);
    expect(auth).toContain("stats-secret");
    expect(auth).not.toContain("workflow-token");
  });

  it("leaves the snapshot unchanged and exits non-zero on a non-2xx response (Req 9.8, 9.9)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 502, json: async () => ({}) })));
    const snapshotPath = tmpSnapshotPath();
    writeFileSync(snapshotPath, "PREVIOUS SNAPSHOT");
    const code = await main({ env: ENV, snapshotPath, stdout: () => {}, stderr: () => {} });
    expect(code).toBe(1);
    expect(readFileSync(snapshotPath, "utf8")).toBe("PREVIOUS SNAPSHOT");
  });

  it("leaves the snapshot unchanged and exits non-zero on a GraphQL errors response (Req 9.8, 9.9)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ errors: [{ message: "Bad credentials" }] }) })));
    const snapshotPath = tmpSnapshotPath();
    writeFileSync(snapshotPath, "PREVIOUS SNAPSHOT");
    const code = await main({ env: ENV, snapshotPath, stdout: () => {}, stderr: () => {} });
    expect(code).toBe(1);
    expect(readFileSync(snapshotPath, "utf8")).toBe("PREVIOUS SNAPSHOT");
  });

  it("treats a short/incomplete calendar window as a failure (Req 9.8)", async () => {
    const api = mockApi(daysAgoIso(200), (v) => ({
      user: { calendar: { contributionCalendar: buildWindow(v.from, new Date(Date.parse(v.from) + 13 * DAY_MS).toISOString()) } },
    }));
    vi.stubGlobal("fetch", api.fn);
    const snapshotPath = tmpSnapshotPath();
    writeFileSync(snapshotPath, "PREVIOUS SNAPSHOT");
    const code = await main({ env: ENV, snapshotPath, stdout: () => {}, stderr: () => {} });
    expect(code).toBe(1);
    expect(readFileSync(snapshotPath, "utf8")).toBe("PREVIOUS SNAPSHOT");
  });

  it("fails closed when a later window request fails, leaving the snapshot unchanged (Req 9.8)", async () => {
    let calls = 0;
    const api = mockApi(daysAgoIso(3 * 365), (v) => {
      calls += 1;
      if (calls === 2) throw new Error("boom");
      return { user: { calendar: { contributionCalendar: buildWindow(v.from, v.to) } } };
    });
    vi.stubGlobal("fetch", api.fn);
    const snapshotPath = tmpSnapshotPath();
    writeFileSync(snapshotPath, "PREVIOUS SNAPSHOT");
    const code = await main({ env: ENV, snapshotPath, stdout: () => {}, stderr: () => {} });
    expect(code).toBe(1);
    expect(readFileSync(snapshotPath, "utf8")).toBe("PREVIOUS SNAPSHOT");
  });

  it("fails closed when the account creation date is missing", async () => {
    const api = mockApi("not-a-date");
    vi.stubGlobal("fetch", api.fn);
    const snapshotPath = tmpSnapshotPath();
    writeFileSync(snapshotPath, "PREVIOUS SNAPSHOT");
    const code = await main({ env: ENV, snapshotPath, stdout: () => {}, stderr: () => {} });
    expect(code).toBe(1);
    expect(readFileSync(snapshotPath, "utf8")).toBe("PREVIOUS SNAPSHOT");
  });
});