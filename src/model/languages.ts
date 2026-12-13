import type { Repo } from "../types";

export interface Exclusions {
  repos: string[];
  languages: string[];
}

export interface LanguageSlice {
  name: string;
  /** Merged byte total this slice represents (lets byte preservation be checked). */
  bytes: number;
  /** One-decimal share; across all slices these sum to exactly 100.0. */
  percent: number;
  color: string;
  isOther: boolean;
}

const MAX_NAMED = 6;
/** Theme_Palette "dim" (#8E857C); kept local so the model layer stays render-free. */
const OTHER_COLOR = "#8E857C";
const OTHER_NAME = "Other";

interface Merged {
  name: string;
  bytes: number;
  color: string;
}

/**
 * Merge language bytes across owned non-fork repos, drop any repo or language in
 * the Exclusion_Lists, keep the top 6 languages by bytes and fold the remainder
 * into a single "Other" slice, then apportion one-decimal percentages that sum to
 * exactly 100.0 (Req 7.12, 7.13, 7.14, 7.15).
 */
export function languageBreakdown(repos: Repo[], excl: Exclusions): LanguageSlice[] {
  const excludedRepos = new Set(excl.repos);
  const excludedLangs = new Set(excl.languages);

  const byName = new Map<string, Merged>();
  for (const repo of repos) {
    if (repo.isFork) continue;
    if (excludedRepos.has(repo.name)) continue;
    for (const lang of repo.languages) {
      if (excludedLangs.has(lang.name)) continue;
      const existing = byName.get(lang.name);
      if (existing) {
        existing.bytes += lang.bytes;
      } else {
        byName.set(lang.name, { name: lang.name, bytes: lang.bytes, color: lang.color });
      }
    }
  }

  const merged = [...byName.values()].filter((m) => m.bytes > 0);
  // Deterministic order: bytes descending, then name ascending for ties.
  merged.sort((a, b) => (b.bytes - a.bytes) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  if (merged.length === 0) return [];

  let slices: Merged[];
  let otherFlags: boolean[];
  if (merged.length > MAX_NAMED) {
    const named = merged.slice(0, MAX_NAMED);
    const rest = merged.slice(MAX_NAMED);
    const otherBytes = rest.reduce((sum, m) => sum + m.bytes, 0);
    slices = [...named, { name: OTHER_NAME, bytes: otherBytes, color: OTHER_COLOR }];
    otherFlags = [...named.map(() => false), true];
  } else {
    slices = merged;
    otherFlags = merged.map(() => false);
  }

  const percents = apportion(slices.map((s) => s.bytes));

  return slices.map((s, i) => ({
    name: s.name,
    bytes: s.bytes,
    percent: percents[i],
    color: s.color,
    isOther: otherFlags[i],
  }));
}

/**
 * Largest-remainder apportionment in tenths of a percent so the one-decimal
 * values are all >= 0 and sum to exactly 100.0.
 */
function apportion(values: number[]): number[] {
  const total = values.reduce((a, b) => a + b, 0);
  if (total <= 0) return values.map(() => 0);

  const UNITS = 1000; // tenths of a percent
  const exact = values.map((v) => (v / total) * UNITS);
  const floors = exact.map((e) => Math.floor(e));
  let remaining = UNITS - floors.reduce((a, b) => a + b, 0);

  const order = exact
    .map((e, i) => ({ i, frac: e - Math.floor(e) }))
    .sort((a, b) => (b.frac - a.frac) || (a.i - b.i));

  const tenths = floors.slice();
  for (let k = 0; k < order.length && remaining > 0; k += 1) {
    tenths[order[k].i] += 1;
    remaining -= 1;
  }

  return tenths.map((t) => t / 10);
}
