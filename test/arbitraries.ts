// Shared fast-check arbitraries for the FEAT-002 property tests. The render/
// validate properties (P16-P20) need configs whose text is drawable by the pinned
// fonts, so their strings come from safe pools. The README properties (P8, P12,
// P21) never rasterise text, so they may include markup-significant characters to
// stress escaping.

import fc from "fast-check";
import { parseConfig } from "../src/config/load";
import type { ProfileConfigInput } from "../src/config/schema";
import { buildViewModel, type ViewModel } from "../src/model/index";
import { renderAllAssets } from "../src/render/index";
import type { RenderedAsset } from "../src/render/svg";
import { SECTION_IDS } from "../src/config/schema";
import { sampleStats } from "../src/sample/sampleStats";
import { fonts } from "./fixtures";

const F = fonts();

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789".split("");
// Characters the pinned Shippori Mincho face covers (Latin-safe too).
const JP_POOL = [...new Set("ピユシュラワット賢者環境見てくれてありがとう近日公開".split(""))];
const TECH_WITH_ICON = ["TypeScript", "Python", "Go", "React", "Rust", "Docker", "Kubernetes", "GraphQL"];
const TECH_NO_ICON = ["Zphinx", "Qwoven", "Flintlock", "Mythral"];

const token = fc.array(fc.constantFrom(...LETTERS), { minLength: 1, maxLength: 10 }).map((a) => a.join(""));
// Short tokens keep generated text inside every Layout_Box (the overflow guard, Req 10.7, rejects wider text).
const shortToken = fc.array(fc.constantFrom(...LETTERS), { minLength: 1, maxLength: 6 }).map((a) => a.join(""));
const nameToken = fc.array(fc.constantFrom(...LETTERS), { minLength: 1, maxLength: 4 }).map((a) => a.join(""));
const shortPhrase = fc.array(shortToken, { minLength: 1, maxLength: 2 }).map((a) => a.join(" "));
const phrase = (min: number, max: number) => fc.array(token, { minLength: min, maxLength: max }).map((a) => a.join(" "));
const jp = fc.array(fc.constantFrom(...JP_POOL), { minLength: 1, maxLength: 6 }).map((a) => a.join(""));
const httpsUrl = fc.nat({ max: 1_000_000 }).map((n) => `https://example.com/${n}`);
const techArb = fc.oneof(fc.constantFrom(...TECH_WITH_ICON), fc.constantFrom(...TECH_NO_ICON), token);

// Markup-significant characters, for the README escaping stress tests only.
const INJECT = "<>&\"'`{}[]()#\\/".split("");
const injecty = fc
  .array(fc.oneof(fc.constantFrom(...LETTERS), fc.constantFrom(...INJECT), fc.constant(" ")), { minLength: 1, maxLength: 16 })
  .map((a) => a.join(""))
  .map((s) => (s.trim().length === 0 ? `x${s}` : s));

const projectArb = (titleArb: fc.Arbitrary<string>, descArb: fc.Arbitrary<string>) =>
  fc.record({
    title: titleArb,
    subtitle: jp,
    description: descArb,
    tech: fc.array(techArb, { minLength: 1, maxLength: 4 }),
    repoUrl: httpsUrl,
    liveUrl: fc.option(httpsUrl, { nil: undefined }),
  });

const honorArb = (titleArb: fc.Arbitrary<string>) =>
  fc.record({
    title: titleArb,
    issuer: titleArb,
    date: fc.option(fc.constantFrom("2023", "2024", "May 2024"), { nil: undefined }),
    credentialUrl: fc.option(httpsUrl, { nil: undefined }),
  });

function makeConfigArb(opts: {
  text: fc.Arbitrary<string>;
  desc: fc.Arbitrary<string>;
}): fc.Arbitrary<ProfileConfigInput> {
  const { text, desc } = opts;
  return fc.record({
    identity: fc.record({
      displayName: phrase(1, 2),
      firstName: nameToken,
      surname: nameToken,
      katakana: jp,
      tagline: text,
      roles: fc.array(text, { minLength: 1, maxLength: 4 }),
      education: text,
      location: text,
      timezone: fc.constantFrom("Asia/Kolkata", "UTC", "America/New_York"),
    }),
    links: fc.record({
      email: token.map((t) => `${t.toLowerCase()}@mail.com`),
      linkedin: httpsUrl,
      portfolio: fc.option(httpsUrl, { nil: undefined }),
    }),
    status: fc.array(text, { minLength: 1, maxLength: 6 }),
    about: fc.array(desc, { minLength: 1, maxLength: 3 }),
    projects: fc.array(projectArb(text, desc), { minLength: 2, maxLength: 6 }),
    arsenal: fc.array(
      fc.record({ category: text, items: fc.array(techArb, { minLength: 1, maxLength: 7 }) }),
      { minLength: 1, maxLength: 4 },
    ),
    honors: fc.record({
      achievements: fc.array(honorArb(text), { maxLength: 8 }),
      certifications: fc.array(honorArb(text), { maxLength: 8 }),
    }),
    sectionOrder: fc.shuffledSubarray([...SECTION_IDS], { minLength: 1 }),
    closing: fc.record({ japanese: jp, english: text }),
    options: fc.record({ visitorCounter: fc.boolean() }),
  }) as fc.Arbitrary<ProfileConfigInput>;
}

/** Valid configs whose text is drawable by the pinned fonts (render/validate props). */
export const drawableConfigArb = makeConfigArb({ text: shortPhrase, desc: fc.array(shortToken, { minLength: 3, maxLength: 10 }).map((a) => a.join(" ")) });

/** Valid configs whose text may contain markup characters (README props). */
export const readmeConfigArb = makeConfigArb({ text: injecty, desc: injecty });

export function vmFrom(input: ProfileConfigInput, sampleMode = false): ViewModel {
  return buildViewModel(parseConfig(input), sampleStats, { fonts: F, sampleMode, projectRoot: process.cwd() });
}

export function assetsFrom(input: ProfileConfigInput, sampleMode = false): RenderedAsset[] {
  return renderAllAssets(vmFrom(input, sampleMode), F);
}
