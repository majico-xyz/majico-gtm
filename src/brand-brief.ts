import {
  formatGtmCompetitorContextForPrompt,
  normalizeCompetitorDimensions,
} from "@majico-xyz/competitors";

export type GtmBrandBriefExtras = {
  oneLiner?: string | null;
  brandMdExcerpt?: string | null;
  researchSynthesis?: string | null;
};

/**
 * Truncate brand markdown for prompt injection while preferring positioning sections.
 */
export function excerptBrandMarkdownForGtm(
  markdown: string,
  max = 2000
): string {
  const trimmed = markdown.trim();
  if (!trimmed) return "";
  if (trimmed.length <= max) return trimmed;
  const sectionMatch = trimmed.match(
    /##\s*(?:Positioning|Brand story|Value proposition)[^\n]*\n([\s\S]*?)(?=\n##\s|\n# |\s*$)/i
  );
  if (sectionMatch?.[1]?.trim()) {
    const section = sectionMatch[1].trim();
    if (section.length <= max) return section;
    return section.slice(0, max);
  }
  return trimmed.slice(0, max);
}

/**
 * Build a short brand brief string from project and product name for GTM workers.
 */
export function buildGtmBrandBrief(
  project: {
    brand_story?: string | null;
    competitive_positioning?: string | null;
    brand_tones?: unknown;
    competitor_dimensions?: unknown;
  },
  productName: string,
  extras?: GtmBrandBriefExtras
): string {
  const parts: string[] = [`Product: ${productName}`];
  if (extras?.oneLiner?.trim()) {
    parts.push(`One-liner: ${extras.oneLiner.trim().slice(0, 400)}`);
  }
  if (project.brand_story)
    parts.push(`Brand story: ${String(project.brand_story).trim()}`);
  if (project.competitive_positioning)
    parts.push(
      `Positioning: ${String(project.competitive_positioning).trim()}`
    );
  if (extras?.brandMdExcerpt?.trim()) {
    parts.push(`Brand guidelines excerpt:\n${extras.brandMdExcerpt.trim()}`);
  }
  if (extras?.researchSynthesis?.trim()) {
    parts.push(
      `Market research synthesis:\n${extras.researchSynthesis.trim().slice(0, 2500)}`
    );
  }
  const gtmCompetitorContext = formatGtmCompetitorContextForPrompt(
    normalizeCompetitorDimensions(project.competitor_dimensions)
  );
  if (gtmCompetitorContext) parts.push(gtmCompetitorContext);
  if (Array.isArray(project.brand_tones) && project.brand_tones.length > 0)
    parts.push(`Tone: ${(project.brand_tones as string[]).join(", ")}`);
  return parts.join("\n\n");
}
