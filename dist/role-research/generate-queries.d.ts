/**
 * Use an LLM to generate exactly 7 web search queries for GTM role discovery,
 * including 2–3 LinkedIn-focused dorks. Returns [] if client missing or call fails.
 */
export declare function generateGtmRoleQueries(brandBrief: string, productName: string, audience?: string, archetypeHint?: string): Promise<string[]>;
