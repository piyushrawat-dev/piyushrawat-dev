import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { parseConfig, ConfigError, type ConfigIssue } from "../src/config/load";
import { validConfigInput } from "./fixtures";

function withStatus(n: number): any {
  const c: any = JSON.parse(JSON.stringify(validConfigInput()));
  c.status = Array.from({ length: n }, (_, i) => `status line ${i}`);
  return c;
}

function rangeIssues(raw: unknown): ConfigIssue[] {
  try {
    parseConfig(raw);
    return [];
  } catch (err) {
    if (err instanceof ConfigError) return err.issues;
    throw err;
  }
}

describe("Property 15: status-line count outside range always errors", () => {
  it("throws naming range 1 to 6 for length 0 or > 6, and raises no range error for 1..6", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 12 }), (n) => {
        const config = withStatus(n);
        if (n >= 1 && n <= 6) {
          expect(() => parseConfig(config)).not.toThrow();
        } else {
          const issues = rangeIssues(config);
          expect(issues.some((i) => i.path === "status" && /1 to 6/.test(i.message))).toBe(true);
        }
      }),
      { numRuns: 200 },
    );
  });
});
