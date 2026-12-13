// Fetcher CLI. Prefers the STATS_TOKEN secret over the workflow token (Req 9.13),
// calls the GitHub client, and writes data/stats.json on success. On any failure
// it writes nothing, leaving the previous Stats_Snapshot in place, and exits
// non-zero so the Refresh_Workflow reports a failed run (Req 9.4, 9.8, 9.9).

import { mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fetchStats } from "./github/client";

export interface FetchMainOptions {
  /** Environment to read the token and login from (defaults to process.env). */
  env?: NodeJS.ProcessEnv;
  /** Where to write the Stats_Snapshot (defaults to data/stats.json under the cwd). */
  snapshotPath?: string;
  stdout?: (msg: string) => void;
  stderr?: (msg: string) => void;
}

/** Run the fetcher. Returns a process exit code. */
export async function main(opts: FetchMainOptions = {}): Promise<number> {
  const env = opts.env ?? process.env;
  const out = opts.stdout ?? ((m) => void process.stdout.write(m));
  const err = opts.stderr ?? ((m) => void process.stderr.write(m));
  const snapshotPath = opts.snapshotPath ?? resolve(process.cwd(), "data", "stats.json");

  // Prefer the STATS_TOKEN personal access token over the workflow token (Req 9.13).
  const token = env.STATS_TOKEN || env.GITHUB_TOKEN;
  if (!token) {
    err("No GitHub token found. Set STATS_TOKEN or GITHUB_TOKEN.\n");
    return 1;
  }
  const login = env.STATS_LOGIN || env.GITHUB_REPOSITORY_OWNER;
  if (!login) {
    err("No account login found. Set STATS_LOGIN or GITHUB_REPOSITORY_OWNER.\n");
    return 1;
  }

  try {
    const snapshot = await fetchStats(token, login);
    mkdirSync(dirname(resolve(snapshotPath)), { recursive: true });
    writeFileSync(snapshotPath, `${JSON.stringify(snapshot, null, 2)}\n`);
    out(`Wrote Stats_Snapshot for ${login} to ${snapshotPath}\n`);
    return 0;
  } catch (e) {
    // Keep the existing snapshot and Data_Cards unchanged, and fail the run (Req 9.8, 9.9).
    err(`Stats fetch failed, keeping the existing snapshot: ${(e as Error).message}\n`);
    return 1;
  }
}

const isMain = (() => {
  try {
    return !!process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();

if (isMain) {
  void main().then((code) => process.exit(code));
}
