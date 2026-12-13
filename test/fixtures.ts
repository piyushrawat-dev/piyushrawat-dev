import { fileURLToPath } from "node:url";
import { loadFonts, type FontSet } from "../src/text/fonts";
import { parseConfig } from "../src/config/load";
import type { ProfileConfig, ProfileConfigInput } from "../src/config/schema";

/** Absolute path to the committed font pin file, independent of the cwd. */
export const LOCK_PATH = fileURLToPath(new URL("../fonts.lock.json", import.meta.url));

let cachedFonts: FontSet | null = null;
/** Load the real pinned Theme_Fonts once and reuse them across property iterations. */
export function fonts(): FontSet {
  if (!cachedFonts) cachedFonts = loadFonts(LOCK_PATH);
  return cachedFonts;
}

/** A complete, valid Profile_Config input (fresh object each call). */
export function validConfigInput(): ProfileConfigInput {
  return {
    identity: {
      displayName: "Piyush Rawat",
      firstName: "Piyush",
      surname: "Rawat",
      katakana: "ピユシュ・ラワット",
      tagline: "Builder of neon things",
      roles: ["Tech Lead, AWS Student Builder Group", "Google Student Ambassador"],
      education: "B.Tech CSE · 4th Year",
      location: "Dehradun, Uttarakhand, India",
      timezone: "Asia/Kolkata",
    },
    links: {
      email: "piyushcode.z1@gmail.com",
      linkedin: "https://www.linkedin.com/in/rawatpiyush/",
    },
    status: ["Building Chanakya AI", "Leading the AWS Student Builder Group"],
    about: ["Fourth-year CSE student who likes shipping polished tools."],
    projects: [
      {
        title: "Chanakya AI",
        subtitle: "賢者",
        description: "A focused assistant that answers study questions and plans revision.",
        tech: ["TypeScript", "Node.js"],
        repoUrl: "https://github.com/piyushrawat-dev/chanakya-ai",
        liveUrl: "https://chanakya.example.com",
      },
      {
        title: "EcoTrack AI",
        subtitle: "環境",
        description: "Tracks personal carbon footprint from everyday activity logs.",
        tech: ["Python"],
        repoUrl: "https://github.com/piyushrawat-dev/ecotrack-ai",
      },
    ],
    arsenal: [
      { category: "Languages", items: ["TypeScript", "Python", "Go"] },
      { category: "Cloud & Tools", items: ["Amazon AWS", "Docker", "Git"] },
    ],
    closing: { japanese: "見てくれてありがとう", english: "Thanks for visiting" },
  };
}

let cachedBase: ProfileConfig | null = null;
/** A parsed, defaulted, valid Profile_Config for view-model tests. */
export function baseConfig(): ProfileConfig {
  if (!cachedBase) cachedBase = parseConfig(validConfigInput());
  return cachedBase;
}
