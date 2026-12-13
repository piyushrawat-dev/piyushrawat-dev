import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Static assertions over the committed workflow YAML (Req 9.1, 9.2, 9.3, 9.7,
// 9.10, 9.11, 9.12). Parsed as text to avoid adding a YAML dependency.

const refresh = readFileSync(fileURLToPath(new URL("../.github/workflows/refresh.yml", import.meta.url)), "utf8");
const ci = readFileSync(fileURLToPath(new URL("../.github/workflows/ci.yml", import.meta.url)), "utf8");

describe("Refresh_Workflow (refresh.yml)", () => {
  it("runs daily at 19:00 UTC (Req 9.1)", () => {
    expect(refresh).toMatch(/cron:\s*['"]0 19 \* \* \*['"]/);
  });

  it("can be started manually (Req 9.2)", () => {
    expect(refresh).toMatch(/^\s*workflow_dispatch:/m);
  });

  it("runs on pushes that change the config, source or font pin (Req 9.3)", () => {
    expect(refresh).toMatch(/^\s*push:/m);
    expect(refresh).toContain("'profile.config.json'");
    expect(refresh).toContain("'src/**'");
    expect(refresh).toContain("'fonts.lock.json'");
  });

  it("requests only the contents: write permission (Req 9.10)", () => {
    expect(refresh).toMatch(/permissions:\s*\n\s+contents:\s*write/);
    const writeScopes = [...refresh.matchAll(/^\s+([\w-]+):\s*write\s*$/gm)].map((m) => m[1]);
    expect(writeScopes).toEqual(["contents"]);
  });

  it("limits itself to one run at a time (Req 9.12)", () => {
    expect(refresh).toMatch(/concurrency:\s*\n\s+group:/);
  });

  it("prefers STATS_TOKEN for GitHub_API requests (Req 9.13)", () => {
    expect(refresh).toContain("STATS_TOKEN");
    expect(refresh.indexOf("STATS_TOKEN")).toBeLessThan(refresh.indexOf("npm run fetch"));
  });

  it("runs fetch, then generate, then a conditional commit (Req 9.5, 9.6)", () => {
    const fetchAt = refresh.indexOf("npm run fetch");
    const generateAt = refresh.indexOf("npm run generate");
    const commitAt = refresh.indexOf("git commit");
    expect(fetchAt).toBeGreaterThan(-1);
    expect(generateAt).toBeGreaterThan(fetchAt);
    expect(commitAt).toBeGreaterThan(generateAt);
  });

  it("commits under the github-actions bot identity (Req 9.6)", () => {
    expect(refresh).toContain('git config user.name "github-actions[bot]"');
    expect(refresh).toContain("41898282+github-actions[bot]@users.noreply.github.com");
  });

  it("creates no commit when the generated output is unchanged (Req 9.7)", () => {
    expect(refresh).toContain("git status --porcelain");
    expect(refresh).toMatch(/if \[ -n "\$\(git status --porcelain\)" \]/);
  });
});

describe("Pinned actions (Req 9.11)", () => {
  it("pins every third-party action to a full 40-hex commit SHA", () => {
    for (const yaml of [refresh, ci]) {
      const uses = [...yaml.matchAll(/uses:\s*(\S+)/g)].map((m) => m[1]);
      expect(uses.length).toBeGreaterThan(0);
      for (const ref of uses) {
        expect(ref).toMatch(/@[0-9a-f]{40}$/);
      }
    }
  });
});

describe("CI workflow (ci.yml)", () => {
  it("runs on push and pull_request (Req 13.2)", () => {
    expect(ci).toMatch(/^\s*push:/m);
    expect(ci).toMatch(/^\s*pull_request:/m);
  });

  it("installs, tests and validates generation", () => {
    expect(ci).toContain("npm ci");
    expect(ci).toContain("npm test");
    expect(ci).toContain("npm run generate -- --check");
  });
});
