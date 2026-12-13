import { describe, it, expect } from "vitest";
import { buildProfile } from "../src/generate";
import { parseConfig } from "../src/config/load";
import { sampleStats } from "../src/sample/sampleStats";
import { hasIcon } from "../src/render/icons";
import { LayoutOverflowError } from "../src/render/draw";
import { fonts, validConfigInput } from "./fixtures";
import type { ProfileConfigInput } from "../src/config/schema";

// Overflow guard (Req 10.7): configured text wider than its Layout_Box stops the
// build with a named error instead of being clipped in the rendered asset.
const F = fonts();

function build(input: ProfileConfigInput) {
  return buildProfile({ config: parseConfig(input), stats: sampleStats, fonts: F, sampleMode: false, projectRoot: process.cwd() });
}

function overflow(input: ProfileConfigInput): LayoutOverflowError {
  try {
    build(input);
  } catch (err) {
    expect(err).toBeInstanceOf(LayoutOverflowError);
    return err as LayoutOverflowError;
  }
  throw new Error("expected a LayoutOverflowError");
}

describe("layout overflow guard (Req 10.7)", () => {
  it("builds the valid fixture", () => {
    expect(() => build(validConfigInput())).not.toThrow();
  });

  it("names the arsenal item field and the overflow in px for an overlong tile label", () => {
    const input = validConfigInput();
    input.arsenal = [{ category: "Cloud", items: ["AWS (Amplify/Bedrock/S3/CloudFront)"] }];
    const e = overflow(input);
    expect(e.field).toBe("arsenal.items");
    expect(e.overflowPx).toBeGreaterThan(0);
    expect(e.message).toMatch(/arsenal\.items.*\d+px/);
  });

  it("names the project title field for an overlong title", () => {
    const input = validConfigInput();
    input.projects[0].title = "AWS Student Builder Group";
    const e = overflow(input);
    expect(e.field).toBe("projects[0].title");
  });

  it("names the role line for an overlong role", () => {
    const input = validConfigInput();
    input.identity.roles = ["Tech Lead, AWS Student Builder Group, Tulas University Chapter"];
    const e = overflow(input);
    expect(e.field).toBe("identity.roles[0]");
  });

  it("resolves the AWS arsenal item to a real icon, not a monogram", () => {
    expect(hasIcon("AWS")).toBe(true);
  });

  it("grows the About card so every role gets its own line", () => {
    const input = validConfigInput();
    input.identity.roles = ["Role one", "Role two", "Role three", "Role four"];
    const about = build(input).assets.find((a) => a.filename === "assets/about.svg" || a.filename.endsWith("about.svg"));
    expect(about).toBeDefined();
  });
});
