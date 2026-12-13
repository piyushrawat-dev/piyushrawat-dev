import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { readmeConfigArb, vmFrom } from "./arbitraries";
import { composeReadme } from "../src/readme";
import { escapeHtmlAttr } from "../src/escape";

describe("Property 21: alt text is present and complete", () => {
  it("gives every <img> a non-empty alt and the ticker alt contains every status line", () => {
    fc.assert(
      fc.property(readmeConfigArb, fc.boolean(), (cfg, sample) => {
        const vm = vmFrom(cfg, sample);
        const html = composeReadme(vm);

        const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
        expect(imgs.length).toBeGreaterThan(0);
        for (const tag of imgs) {
          const alt = /alt="([^"]*)"/.exec(tag);
          expect(alt).not.toBeNull();
          expect((alt as RegExpExecArray)[1].length).toBeGreaterThan(0);
        }

        const statusTag = imgs.find((t) => t.includes("assets/status.svg")) as string;
        const statusAlt = (/alt="([^"]*)"/.exec(statusTag) as RegExpExecArray)[1];
        for (const line of vm.status) {
          expect(statusAlt.includes(escapeHtmlAttr(line))).toBe(true);
        }
      }),
      { numRuns: 200 },
    );
  });
});
