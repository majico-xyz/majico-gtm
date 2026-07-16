export type GtmBrandBriefExtras = {
    oneLiner?: string | null;
    brandMdExcerpt?: string | null;
    researchSynthesis?: string | null;
};
/**
 * Truncate brand markdown for prompt injection while preferring positioning sections.
 */
export declare function excerptBrandMarkdownForGtm(markdown: string, max?: number): string;
/**
 * Build a short brand brief string from project and product name for GTM workers.
 */
export declare function buildGtmBrandBrief(project: {
    brand_story?: string | null;
    competitive_positioning?: string | null;
    brand_tones?: unknown;
    competitor_dimensions?: unknown;
}, productName: string, extras?: GtmBrandBriefExtras): string;
