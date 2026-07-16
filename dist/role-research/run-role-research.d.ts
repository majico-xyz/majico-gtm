import type { GtmRoleResearchSnapshot } from "./types.js";
import { type StudioOperatingMode } from "@majico-xyz/studio";
/**
 * Full GTM role research: generate queries, run cached web search, extract role titles,
 * and build a snapshot suitable for storing on the project row.
 */
export declare function runGtmRoleResearch(brandBrief: string, productName: string, audience?: string, operatingMode?: StudioOperatingMode): Promise<GtmRoleResearchSnapshot | null>;
