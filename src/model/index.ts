import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ProfileConfig, SectionId } from "../config/schema";
import type { StatsSnapshot } from "../types";
import type { FontSet } from "../text/fonts";
import { wrapWords } from "../text/wrap";
import { PALETTE } from "../render/svg";
import { resolveTech } from "../render/icons";
import { assignSectionNumerals, daiji } from "./numerals";
import { groupThousands } from "./format";
import { computeStreaks } from "./streaks";
import { languageBreakdown, type LanguageSlice } from "./languages";
import { buildSkyline, type SkylineWeek } from "./skyline";

// Layout boxes that decide where configured text wraps. The renderers draw within
// the same boxes, so the model owns the line breaks (Req 5.4, 15.8).
const PROJECT_DESC_FONT = "montserrat-light" as const;
const PROJECT_DESC_SIZE = 15;
const PROJECT_DESC_WIDTH = 360;
const PROJECT_DESC_LINES = 3;

const HONOR_TITLE_FONT = "montserrat-black" as const;
const HONOR_TITLE_SIZE = 18;
const HONOR_TITLE_WIDTH = 300;
const HONOR_TITLE_LINES = 2;

/** Monochrome tint for Arsenal technology icons (Theme_Palette). */
const ARSENAL_ICON_COLOR = PALETTE.cyan;

export interface Identity {
  displayName: string;
  firstName: string;
  surname: string;
  katakana: string;
  tagline: string;
  roles: string[];
  education: string;
  location: string;
  timezone: string;
}

export interface ResolvedLinks {
  email: string;
  mailto: string;
  linkedin: string;
  portfolio?: string;
}

export interface SectionNumeral {
  id: SectionId;
  numeral: string;
  index: number;
}

export type PortraitMode =
  | { kind: "image"; path: string; format: "png" | "jpeg" | "webp"; bytes: number }
  | { kind: "placeholder" };

export interface AboutData {
  displayName: string;
  roles: string[];
  education: string;
  location: string;
  portrait: PortraitMode;
}

export interface ProjectCardData {
  index: number;
  numeral: string;
  title: string;
  subtitle: string;
  description: string;
  descriptionLines: string[];
  tech: string[];
  repoUrl: string;
  liveUrl?: string;
}

export interface ArsenalItem {
  name: string;
  icon?: { path: string; color: string };
  monogram?: string;
}

export interface ArsenalGroupVM {
  category: string;
  items: ArsenalItem[];
}

export interface HonorItemVM {
  title: string;
  titleLines: string[];
  issuer: string;
  date?: string;
  url?: string;
  placeholder: boolean;
}

export interface HonorGroupVM {
  kind: "achievement" | "certification";
  heading: string;
  items: HonorItemVM[];
}

export interface StatsData {
  commitsThisYear: number;
  pullRequests: number;
  stars: number;
  currentStreak: number;
  longestStreak: number;
  formatted: {
    commitsThisYear: string;
    pullRequests: string;
    stars: string;
    currentStreak: string;
    longestStreak: string;
  };
}

export interface ViewModel {
  identity: Identity;
  /** GitHub account login (from the Stats_Snapshot); used for the view counter. */
  login: string;
  links: ResolvedLinks;
  status: string[];
  sections: SectionNumeral[];
  about: { card: AboutData; paragraphs: string[] };
  projects: ProjectCardData[];
  arsenal: ArsenalGroupVM[];
  honors: HonorGroupVM[];
  stats: StatsData;
  languages: LanguageSlice[];
  skyline: SkylineWeek[];
  closing: { japanese: string; english: string };
  options: { visitorCounter: boolean };
  sampleMode: boolean;
  snapshotLabel: string;
}

export interface BuildViewModelOptions {
  fonts: FontSet;
  sampleMode: boolean;
  /** Root the portrait path is resolved against. */
  projectRoot: string;
}

/** Thrown for portrait problems (Req 4.4, 4.5, 4.6). */
export class PortraitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PortraitError";
  }
}

const PORTRAIT_LIMIT_BYTES = 200 * 1024;

function detectImageFormat(buf: Buffer): "png" | "jpeg" | "webp" | null {
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "png";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

function resolvePortrait(portraitPath: string | undefined, projectRoot: string): PortraitMode {
  if (!portraitPath) return { kind: "placeholder" };

  const abs = resolve(projectRoot, portraitPath);
  if (!existsSync(abs)) {
    throw new PortraitError(`Portrait file does not exist: ${portraitPath}`);
  }
  const buf = readFileSync(abs);
  const format = detectImageFormat(buf);
  if (!format) {
    throw new PortraitError(`Portrait ${portraitPath} must be a PNG, JPEG or WebP image`);
  }
  if (buf.length > PORTRAIT_LIMIT_BYTES) {
    throw new PortraitError(
      `Portrait ${portraitPath} is ${buf.length} bytes, over the 200 KB limit (${PORTRAIT_LIMIT_BYTES} bytes)`,
    );
  }
  return { kind: "image", path: portraitPath, format, bytes: buf.length };
}

function formatDateInTimezone(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function buildHonorGroup(
  kind: "achievement" | "certification",
  heading: string,
  entries: ProfileConfig["honors"]["achievements"],
  comingSoonText: string,
  fonts: FontSet,
): HonorGroupVM {
  const wrap = (title: string) =>
    wrapWords(title, fonts[HONOR_TITLE_FONT], HONOR_TITLE_SIZE, HONOR_TITLE_WIDTH, HONOR_TITLE_LINES);

  if (entries.length === 0) {
    return {
      kind,
      heading,
      items: [{ title: comingSoonText, titleLines: wrap(comingSoonText), issuer: "", placeholder: true }],
    };
  }
  return {
    kind,
    heading,
    items: entries.map((h) => ({
      title: h.title,
      titleLines: wrap(h.title),
      issuer: h.issuer,
      date: h.date,
      url: h.credentialUrl,
      placeholder: false,
    })),
  };
}

/**
 * Resolve the fully validated Profile_Config and Stats_Snapshot into a ViewModel:
 * identity/links/status, section order with Daiji numerals, About with portrait
 * resolution, projects with wrapped descriptions, arsenal with icon-or-monogram
 * resolution, honors with empty-kind placeholders, and the Battle Log metrics,
 * languages and skyline. Pure apart from the portrait existence/format/size check.
 */
export function buildViewModel(
  config: ProfileConfig,
  stats: StatsSnapshot,
  opts: BuildViewModelOptions,
): ViewModel {
  const { fonts, sampleMode, projectRoot } = opts;

  const identity: Identity = {
    displayName: config.identity.displayName,
    firstName: config.identity.firstName,
    surname: config.identity.surname,
    katakana: config.identity.katakana,
    tagline: config.identity.tagline,
    roles: config.identity.roles,
    education: config.identity.education,
    location: config.identity.location,
    timezone: config.identity.timezone,
  };

  const links: ResolvedLinks = {
    email: config.links.email,
    mailto: `mailto:${config.links.email}`,
    linkedin: config.links.linkedin,
    portfolio: config.links.portfolio,
  };

  const sections: SectionNumeral[] = assignSectionNumerals(config.sectionOrder).map((s) => ({
    id: s.section,
    numeral: s.numeral,
    index: s.index,
  }));

  const portrait = resolvePortrait(config.identity.portraitPath ?? config.portraitPath, projectRoot);
  const about = {
    card: {
      displayName: identity.displayName,
      roles: identity.roles,
      education: identity.education,
      location: identity.location,
      portrait,
    },
    paragraphs: config.about,
  };

  const projects: ProjectCardData[] = config.projects.map((p, i) => ({
    index: i,
    numeral: daiji(i),
    title: p.title,
    subtitle: p.subtitle,
    description: p.description,
    descriptionLines: wrapWords(p.description, fonts[PROJECT_DESC_FONT], PROJECT_DESC_SIZE, PROJECT_DESC_WIDTH, PROJECT_DESC_LINES),
    tech: p.tech,
    repoUrl: p.repoUrl,
    liveUrl: p.liveUrl,
  }));

  const arsenal: ArsenalGroupVM[] = config.arsenal.map((group) => ({
    category: group.category,
    items: group.items.map((name) => {
      const resolved = resolveTech(name);
      if (resolved.kind === "icon") {
        return { name, icon: { path: resolved.path, color: ARSENAL_ICON_COLOR } };
      }
      return { name, monogram: resolved.letters };
    }),
  }));

  const honors: HonorGroupVM[] = [
    buildHonorGroup("achievement", "Achievements", config.honors.achievements, config.honors.comingSoonText, fonts),
    buildHonorGroup("certification", "Certifications", config.honors.certifications, config.honors.comingSoonText, fonts),
  ];

  const { current, longest } = computeStreaks(stats.contributionCalendar);
  const stars = stats.repos.filter((r) => !r.isFork).reduce((sum, r) => sum + r.stars, 0);
  const statsData: StatsData = {
    commitsThisYear: stats.commitContributionsThisYear,
    pullRequests: stats.totalPullRequests,
    stars,
    currentStreak: current,
    longestStreak: longest,
    formatted: {
      commitsThisYear: groupThousands(stats.commitContributionsThisYear),
      pullRequests: groupThousands(stats.totalPullRequests),
      stars: groupThousands(stars),
      currentStreak: groupThousands(current),
      longestStreak: groupThousands(longest),
    },
  };

  const languages = languageBreakdown(stats.repos, config.languageExclusions);
  const skyline = buildSkyline(stats.contributionCalendar);

  return {
    identity,
    login: stats.login,
    links,
    status: config.status,
    sections,
    about,
    projects,
    arsenal,
    honors,
    stats: statsData,
    languages,
    skyline,
    closing: { japanese: config.closing.japanese, english: config.closing.english },
    options: { visitorCounter: config.options.visitorCounter },
    sampleMode,
    snapshotLabel: sampleMode ? "SAMPLE DATA" : formatDateInTimezone(stats.fetchedAt, identity.timezone),
  };
}
