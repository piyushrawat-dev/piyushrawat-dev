import { describe, it, expect } from "vitest";
import { parseConfig, ConfigError, type ConfigIssue } from "../src/config/load";
import { validConfigInput } from "./fixtures";

function clone(): any {
  return JSON.parse(JSON.stringify(validConfigInput()));
}

function issuesOf(raw: unknown): ConfigIssue[] {
  try {
    parseConfig(raw);
    return [];
  } catch (err) {
    if (err instanceof ConfigError) return err.issues;
    throw err;
  }
}

function has(issues: ConfigIssue[], path: string, re: RegExp): boolean {
  return issues.some((i) => i.path === path && re.test(i.message));
}

const validHonor = { title: "Certified Thing", issuer: "Some Issuer" };

describe("Profile_Config validation (example and edge cases)", () => {
  it("rejects a non-https web link, naming the field (Req 3.9)", () => {
    const c = clone();
    c.links.linkedin = "http://www.linkedin.com/in/rawatpiyush/";
    expect(has(issuesOf(c), "links.linkedin", /https/i)).toBe(true);
  });

  it("rejects a malformed email, naming the email field (Req 3.10)", () => {
    const c = clone();
    c.links.email = "not-an-email";
    expect(has(issuesOf(c), "links.email", /email/i)).toBe(true);
  });

  it("accepts status counts 1 and 6, rejects 0 and 7 with the range 1 to 6 (Req 3.4)", () => {
    const withStatus = (n: number) => {
      const c = clone();
      c.status = Array.from({ length: n }, (_, i) => `status ${i}`);
      return c;
    };
    expect(() => parseConfig(withStatus(1))).not.toThrow();
    expect(() => parseConfig(withStatus(6))).not.toThrow();
    expect(has(issuesOf(withStatus(0)), "status", /1 to 6/)).toBe(true);
    expect(has(issuesOf(withStatus(7)), "status", /1 to 6/)).toBe(true);
  });

  it("accepts project counts 2 and 6, rejects 1 and 7 with the range 2 to 6 (Req 5.2)", () => {
    const withProjects = (n: number) => {
      const c = clone();
      const proto = c.projects[0];
      c.projects = Array.from({ length: n }, () => JSON.parse(JSON.stringify(proto)));
      return c;
    };
    expect(() => parseConfig(withProjects(2))).not.toThrow();
    expect(() => parseConfig(withProjects(6))).not.toThrow();
    expect(has(issuesOf(withProjects(1)), "projects", /2 to 6/)).toBe(true);
    expect(has(issuesOf(withProjects(7)), "projects", /2 to 6/)).toBe(true);
  });

  it("accepts 8 honors in a kind but rejects 9 with the limit of 8 (Req 15.9)", () => {
    const withHonors = (n: number) => {
      const c = clone();
      c.honors = { achievements: Array.from({ length: n }, () => ({ ...validHonor })), certifications: [] };
      return c;
    };
    expect(() => parseConfig(withHonors(8))).not.toThrow();
    expect(has(issuesOf(withHonors(9)), "honors.achievements", /8/)).toBe(true);
  });

  it("rejects a non-https credential URL, naming the entry and field (Req 15.10)", () => {
    const c = clone();
    c.honors = { achievements: [{ ...validHonor, credentialUrl: "http://creds.example.com/abc" }], certifications: [] };
    expect(has(issuesOf(c), "honors.achievements.0.credentialUrl", /https/i)).toBe(true);
  });

  it("reports every invalid field path in a multi-error config (Req 13.3)", () => {
    const c = clone();
    c.links.linkedin = "http://x.example.com";
    c.links.email = "bad";
    c.status = [];
    c.projects = [JSON.parse(JSON.stringify(c.projects[0]))]; // only 1
    const issues = issuesOf(c);
    const paths = new Set(issues.map((i) => i.path));
    expect(paths.has("links.linkedin")).toBe(true);
    expect(paths.has("links.email")).toBe(true);
    expect(paths.has("status")).toBe(true);
    expect(paths.has("projects")).toBe(true);
  });

  it("accepts the valid baseline config", () => {
    expect(() => parseConfig(validConfigInput())).not.toThrow();
  });
});
