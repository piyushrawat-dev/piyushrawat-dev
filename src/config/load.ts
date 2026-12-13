import { readFileSync } from "node:fs";
import { z } from "zod";
import { EMAIL_RE, ProfileConfig } from "./schema";

/** One validation problem: the offending field path and a human-readable reason. */
export interface ConfigIssue {
  path: string;
  message: string;
}

/** Thrown once, carrying every collected issue (Req 13.3 collect-then-report). */
export class ConfigError extends Error {
  readonly issues: ConfigIssue[];
  constructor(issues: ConfigIssue[]) {
    super(
      "Profile_Config failed validation:\n" +
        issues.map((i) => `  - ${i.path}: ${i.message}`).join("\n"),
    );
    this.name = "ConfigError";
    this.issues = issues;
  }
}

function asRecord(v: unknown): Record<string, unknown> | undefined {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined;
}

function requireHttps(value: unknown, path: string, out: ConfigIssue[]): void {
  if (typeof value === "string" && !value.startsWith("https://")) {
    out.push({ path, message: `link must use the https scheme (${path})` });
  }
}

/**
 * Semantic checks run on the raw input so they fire with precise, spec-worded
 * messages even when the zod pass also rejects the same value. Each check is
 * defensive about the shape it reads, so a missing or mistyped field is simply
 * left to the zod pass to report.
 */
function semanticChecks(raw: unknown, out: ConfigIssue[]): void {
  const root = asRecord(raw);
  if (!root) return;

  const links = asRecord(root.links);
  if (links) {
    if (typeof links.email === "string" && !EMAIL_RE.test(links.email)) {
      out.push({
        path: "links.email",
        message: "email must have the form local-part@domain with a dot in the domain",
      });
    }
    requireHttps(links.linkedin, "links.linkedin", out);
    if (links.portfolio !== undefined) requireHttps(links.portfolio, "links.portfolio", out);
  }

  if (Array.isArray(root.status) && (root.status.length < 1 || root.status.length > 6)) {
    out.push({ path: "status", message: "status must have 1 to 6 lines (allowed range is 1 to 6)" });
  }

  if (Array.isArray(root.projects)) {
    if (root.projects.length < 2 || root.projects.length > 6) {
      out.push({ path: "projects", message: "projects must have 2 to 6 entries (allowed range is 2 to 6)" });
    }
    root.projects.forEach((p, i) => {
      const proj = asRecord(p);
      if (!proj) return;
      requireHttps(proj.repoUrl, `projects.${i}.repoUrl`, out);
      if (proj.liveUrl !== undefined) requireHttps(proj.liveUrl, `projects.${i}.liveUrl`, out);
    });
  }

  const honors = asRecord(root.honors);
  if (honors) {
    for (const kind of ["achievements", "certifications"] as const) {
      const arr = honors[kind];
      if (!Array.isArray(arr)) continue;
      if (arr.length > 8) {
        out.push({ path: `honors.${kind}`, message: `a kind may have at most 8 Honor_Entries (limit of 8)` });
      }
      arr.forEach((h, j) => {
        const honor = asRecord(h);
        if (!honor) return;
        if (honor.credentialUrl !== undefined && typeof honor.credentialUrl === "string" && !honor.credentialUrl.startsWith("https://")) {
          const label = typeof honor.title === "string" ? ` "${honor.title}"` : "";
          out.push({
            path: `honors.${kind}.${j}.credentialUrl`,
            message: `credential URL for Honor_Entry${label} must use the https scheme`,
          });
        }
      });
    }
  }
}

/**
 * Validate a raw (parsed JSON) object against the Profile_Config schema and the
 * semantic rules, collecting every problem before throwing once.
 */
export function parseConfig(raw: unknown): ProfileConfig {
  const issues: ConfigIssue[] = [];

  const result = ProfileConfig.safeParse(raw);
  if (!result.success) {
    for (const iss of result.error.issues) {
      issues.push({ path: iss.path.length ? iss.path.join(".") : "(root)", message: iss.message });
    }
  }

  semanticChecks(raw, issues);

  // De-duplicate identical path+message pairs so the report stays readable.
  const seen = new Set<string>();
  const unique = issues.filter((i) => {
    const key = `${i.path}\u0000${i.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  if (!result.success || unique.length > 0) {
    throw new ConfigError(unique);
  }
  return result.data;
}

/** Read, parse and validate the Profile_Config at the given path. */
export function loadConfig(path: string): ProfileConfig {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (err) {
    throw new ConfigError([{ path, message: `could not read Profile_Config: ${(err as Error).message}` }]);
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (err) {
    throw new ConfigError([{ path, message: `Profile_Config is not valid JSON: ${(err as Error).message}` }]);
  }
  return parseConfig(raw);
}
