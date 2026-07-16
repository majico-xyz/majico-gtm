/**
 * Generate GTM (Go-to-Market) blueprint and JTBD canvas from brand brief and product.
 * Uses three sub-prompts: (1) blueprint, (2) JTBD stories, (3) JTBD outcomes.
 */
import type { GtmBlueprint, GtmJtbdCanvas } from "./types.js";
import { type StudioOperatingMode } from "@majico-xyz/studio";
/**
 * Parse blueprint section from LLM response. Requires targetMarket and positioning.
 * @param parsed - Raw blueprint object from first GTM prompt
 * @returns Blueprint fields or null if required fields missing
 */
export declare function parseBlueprint(parsed: Record<string, unknown>): {
    targetMarket: string;
    positioning: string;
    primaryChannel: "LinkedIn" | "X";
    supportingChannels: string[];
    onePageStyle?: GtmBlueprint["onePageStyle"];
    contentEngineFocus: string[];
    microSaaSChecklist?: GtmBlueprint["microSaaSChecklist"];
} | null;
/**
 * Parse JTBD stories section (job performer, focus job, job stories). Requires jobPerformer and focusJob.
 * @param parsed - Raw object from JTBD-stories prompt
 * @returns Stories object or null if required fields missing
 */
export declare function parseJtbdStories(parsed: Record<string, unknown>): {
    jobPerformer: string;
    focusJob: string;
    jobStories: Array<{
        when: string;
        wantTo: string;
        soICan: string;
    }>;
} | null;
/**
 * Parse JTBD outcomes (success criteria, circumstances, aspirations). Always returns an object; uses defaults when missing.
 * @param parsed - Raw object from JTBD-outcomes prompt
 * @returns Outcomes object with successCriteria and optional circumstances/aspirations
 */
export declare function parseJtbdOutcomes(parsed: Record<string, unknown>): {
    successCriteria: string[];
    circumstances?: string[];
    aspirations?: string[];
};
/**
 * Generate a GTM blueprint (including JTBD canvas) from brand brief and product name.
 * Uses three sub-prompts: blueprint, JTBD stories, JTBD outcomes. Returns null if API key missing, a required prompt missing, or LLM fails.
 * @param brandBrief - Brand brief text (truncated to 5000 chars)
 * @param productName - Product name (truncated to 200 chars)
 * @param audience - Optional audience hint (e.g. "B2B SaaS buyers")
 * @returns GtmBlueprint or null
 */
export interface GenerateGtmOptions {
    onPhase?: (phase: number) => Promise<void> | void;
    /** Optional override for focus job; used when regenerating JTBD canvas. */
    focusJobOverride?: string;
    /** Optional override for job performer. */
    jobPerformerOverride?: string;
    /** When true, reuse an existing JTBD canvas and only regenerate the GTM blueprint. */
    existingJtbd?: GtmJtbdCanvas;
    /** Largest competitors and common user complaints from web search. */
    competitorGapInsights?: string | null;
    operatingMode?: StudioOperatingMode;
}
export declare function generateGtmStrategy(brandBrief: string, productName: string, audience?: string, opts?: GenerateGtmOptions): Promise<GtmBlueprint | null>;
