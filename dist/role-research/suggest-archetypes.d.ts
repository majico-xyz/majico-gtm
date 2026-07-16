import type { GtmRoleArchetype } from "./types.js";
/**
 * Suggest 3–5 core buyer archetypes (high-level roles / segments) that are
 * good fits for this product, given the brand brief and optional audience.
 * Returns [] on error.
 */
export declare function suggestGtmRoleArchetypes(brandBrief: string, productName: string, audience?: string): Promise<GtmRoleArchetype[]>;
