import OpenAI from "openai";
import type { GtmRoleArchetype } from "./types.js";
export declare function getClient(): OpenAI | null;
export declare function normalizeTitle(raw: string): string;
export declare function dedupeTitles(titles: string[]): {
    uniqueTitles: string[];
    seenMap: Map<string, string>;
};
export declare function expandGtmRoleArchetypes(archetypes: GtmRoleArchetype[]): GtmRoleArchetype[];
