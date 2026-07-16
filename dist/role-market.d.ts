export type EaseOfEntryBucket = "easy" | "medium" | "hard";
export type MarketSizeBucket = "tiny_niche" | "small" | "medium" | "large" | "massive";
export interface RoleMarketSnapshot {
    role: string;
    nicheContext: string;
    easeOfEntryForSales: EaseOfEntryBucket;
    easeOfEntryExplanation: string;
    marketSize: MarketSizeBucket;
    marketSizeExplanation: string;
}
/**
 * High-level helper: estimate ease of entry and market size for a chosen GTM role.
 * Uses cached web search + two small JSON-only LLM calls.
 */
export declare function runGtmRoleMarketResearch(role: string, nicheContext: string): Promise<RoleMarketSnapshot | null>;
