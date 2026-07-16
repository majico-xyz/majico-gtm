import type { EaseOfEntryBucket, MarketSizeBucket } from "../role-market.js";
export interface GtmRoleEvidenceLink {
    title: string;
    url: string;
}
export interface GtmRoleCandidate {
    title: string;
    /** Legacy single-line summary; kept for backwards compatibility. */
    evidenceSnippet?: string;
    /** One to three concrete profile/examples the user can click into. */
    evidenceLinks?: GtmRoleEvidenceLink[];
    easeOfEntryForSales?: EaseOfEntryBucket;
    marketSize?: MarketSizeBucket;
}
export interface GtmRoleResearchSnapshot {
    queriesUsed: string[];
    candidates: GtmRoleCandidate[];
}
export interface GtmRoleArchetype {
    id: string;
    label: string;
    description: string;
    whyGoodFit: string;
}
