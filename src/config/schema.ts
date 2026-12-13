import { z } from "zod";

/** Section identifiers the Profile_README supports (Req 1.3). */
export const SECTION_IDS = ["about", "works", "arsenal", "honors", "battle-log"] as const;
export type SectionId = (typeof SECTION_IDS)[number];

/** Default section order when the Profile_Config omits it (Req 1.4). */
export const DEFAULT_ORDER: SectionId[] = ["about", "works", "arsenal", "honors", "battle-log"];

/**
 * Email shape: local-part@domain with a dot in the domain (Req 3.10).
 * Deliberately simple: no spaces, exactly one @, and a dotted domain.
 */
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const HttpsUrl = z.string().url().startsWith("https://");

export const Project = z.object({
  title: z.string().min(1),
  subtitle: z.string().min(1),
  description: z.string().min(1),
  tech: z.array(z.string().min(1)).min(1).max(4),
  repoUrl: HttpsUrl,
  liveUrl: HttpsUrl.optional(),
});
export type Project = z.infer<typeof Project>;

export const Honor = z.object({
  title: z.string().min(1),
  issuer: z.string().min(1),
  date: z.string().min(1).optional(),
  credentialUrl: HttpsUrl.optional(),
});
export type Honor = z.infer<typeof Honor>;

export const ArsenalGroup = z.object({
  category: z.string().min(1),
  items: z.array(z.string().min(1)).min(1),
});
export type ArsenalGroup = z.infer<typeof ArsenalGroup>;

export const ProfileConfig = z.object({
  identity: z.object({
    displayName: z.string().min(1),
    firstName: z.string().min(1),
    surname: z.string().min(1),
    katakana: z.string().min(1),
    tagline: z.string().min(1),
    roles: z.array(z.string().min(1)).min(1).max(4),
    education: z.string().min(1),
    location: z.string().min(1),
    timezone: z.string().min(1).default("Asia/Kolkata"),
    /** Portrait image path, the location documented in EDITING.md (Req 4.2). */
    portraitPath: z.string().min(1).optional(),
  }),
  links: z.object({
    email: z.string().regex(EMAIL_RE),
    linkedin: HttpsUrl,
    portfolio: HttpsUrl.optional(),
  }),
  status: z.array(z.string().min(1)).min(1).max(6),
  about: z.array(z.string().min(1)).min(1),
  portraitPath: z.string().min(1).optional(),
  projects: z.array(Project).min(2).max(6),
  arsenal: z.array(ArsenalGroup).min(1),
  honors: z
    .object({
      achievements: z.array(Honor).max(8).default([]),
      certifications: z.array(Honor).max(8).default([]),
      comingSoonText: z.string().min(1).default("COMING SOON · 近日公開"),
    })
    .default({}),
  sectionOrder: z.array(z.enum(SECTION_IDS)).default(DEFAULT_ORDER),
  closing: z.object({
    japanese: z.string().min(1),
    english: z.string().min(1),
  }),
  options: z
    .object({
      visitorCounter: z.boolean().default(false),
    })
    .default({}),
  languageExclusions: z
    .object({
      repos: z.array(z.string()).default([]),
      languages: z.array(z.string()).default([]),
    })
    .default({}),
});

export type ProfileConfig = z.infer<typeof ProfileConfig>;
export type ProfileConfigInput = z.input<typeof ProfileConfig>;
