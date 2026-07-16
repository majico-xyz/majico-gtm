import { describe, expect, it } from "vitest";
import { buildGtmBrandBrief, excerptBrandMarkdownForGtm } from "./brand-brief.js";

describe("excerptBrandMarkdownForGtm", () => {
  it("returns short markdown unchanged", () => {
    expect(excerptBrandMarkdownForGtm("Short brand copy")).toBe(
      "Short brand copy"
    );
  });

  it("prefers positioning section when markdown is long", () => {
    const md = [
      "# Brand",
      "## Overview",
      "Long filler ".repeat(200),
      "## Positioning",
      "We help indie founders ship credible brands in one session.",
      "## Tone",
      "Direct and builder-first.",
    ].join("\n");
    const excerpt = excerptBrandMarkdownForGtm(md, 500);
    expect(excerpt).toContain("indie founders");
    expect(excerpt).not.toContain("Long filler");
  });
});

describe("buildGtmBrandBrief", () => {
  it("includes brand markdown excerpt and research synthesis when provided", () => {
    const brief = buildGtmBrandBrief(
      {
        brand_story: "Evidence-led branding OS.",
        competitive_positioning: "Brand OS in one session.",
        brand_tones: ["direct", "technical"],
      },
      "HarnessCo",
      {
        oneLiner: "Ship a credible brand fast.",
        brandMdExcerpt: "## Positioning\nRepo-ready brand artifacts.",
        researchSynthesis: "Founders complain about agency retainers.",
      }
    );
    expect(brief).toContain("Product: HarnessCo");
    expect(brief).toContain("One-liner: Ship a credible brand fast.");
    expect(brief).toContain("Brand guidelines excerpt:");
    expect(brief).toContain("Market research synthesis:");
    expect(brief).toContain("Tone: direct, technical");
  });
});
