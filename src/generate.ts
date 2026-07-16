/**
 * Generate GTM (Go-to-Market) blueprint and JTBD canvas from brand brief and product.
 * Uses three sub-prompts: (1) blueprint, (2) JTBD stories, (3) JTBD outcomes.
 */

import { loadPrompt } from "@majico-xyz/llm";
import type { GtmBlueprint, GtmJtbdCanvas } from "./types.js";
import {
  appendOperatingModePromptBlock,
  type StudioOperatingMode,
} from "@majico-xyz/studio";
import OpenAI from "openai";
import { extractJsonFromModelText } from "@majico-xyz/llm";
import { recordUsage, logOpenAIError } from "@majico-xyz/llm";
import { LLM_MODEL, createOpenAIClient } from "@majico-xyz/llm";
import { runLoggedChatCompletion } from "@majico-xyz/llm";

const LOG_PREFIX = "[GTM]";

/**
 * Some models occasionally wrap JSON responses in markdown fences even when
 * response_format: json_object is requested. This helper strips optional
 * ```json fences before parsing so we don't fail hard on that format.
 */
function parseJsonFromLLM(raw: string): Record<string, unknown> | null {
  const extracted = extractJsonFromModelText(raw);
  if (!extracted) return null;
  try {
    return JSON.parse(extracted) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Call OpenAI chat completion with JSON response format and record usage.
 * @param client - OpenAI client
 * @param content - User message content
 * @param maxTokens - Max completion tokens
 * @returns Parsed JSON object or null
 */
async function runJsonPrompt(
  client: OpenAI,
  content: string,
  maxTokens: number
): Promise<Record<string, unknown> | null> {
  const systemJson =
    "You respond with valid JSON only. No markdown, no code fences, no explanation. Use the exact keys requested.";
  for (let attempt = 0; attempt < 2; attempt++) {
    const completion = await runLoggedChatCompletion({
      client,
      operation: "gtm_strategy",
      request: {
        model: LLM_MODEL,
        messages: [
          { role: "system", content: systemJson },
          { role: "user", content },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: maxTokens,
      },
    });

    recordUsage(
      completion.usage as
        | {
            prompt_tokens: number;
            completion_tokens: number;
            total_tokens?: number;
          }
        | undefined,
      "gtm_strategy",
      LLM_MODEL
    );

    const raw = completion.content?.trim() ?? "";
    if (!raw) {
      console.warn(
        `${LOG_PREFIX} Empty LLM response for GTM step (attempt=${attempt + 1}). Full response:`,
        JSON.stringify(completion.response, null, 2)
      );
      continue;
    }
    const parsed = parseJsonFromLLM(raw);
    if (parsed) return parsed;
    console.warn(
      `${LOG_PREFIX} Failed to parse JSON for GTM step (attempt=${attempt + 1}); raw response: ${raw.slice(0, 800)}`
    );
  }
  return null;
}

/**
 * Parse blueprint section from LLM response. Requires targetMarket and positioning.
 * @param parsed - Raw blueprint object from first GTM prompt
 * @returns Blueprint fields or null if required fields missing
 */
export function parseBlueprint(parsed: Record<string, unknown>): {
  targetMarket: string;
  positioning: string;
  primaryChannel: "LinkedIn" | "X";
  supportingChannels: string[];
  onePageStyle?: GtmBlueprint["onePageStyle"];
  contentEngineFocus: string[];
  microSaaSChecklist?: GtmBlueprint["microSaaSChecklist"];
} | null {
  const targetMarket =
    typeof parsed.targetMarket === "string" ? parsed.targetMarket.trim() : "";
  const positioning =
    typeof parsed.positioning === "string" ? parsed.positioning.trim() : "";
  if (!targetMarket || !positioning) return null;

  const primaryChannel = parsed.primaryChannel === "X" ? "X" : "LinkedIn";
  const onePageStyle =
    parsed.onePageStyle && typeof parsed.onePageStyle === "object"
      ? {
          prospects:
            typeof (parsed.onePageStyle as Record<string, unknown>)
              .prospects === "string"
              ? (parsed.onePageStyle as { prospects: string }).prospects
              : undefined,
          leads:
            typeof (parsed.onePageStyle as Record<string, unknown>).leads ===
            "string"
              ? (parsed.onePageStyle as { leads: string }).leads
              : undefined,
          customers:
            typeof (parsed.onePageStyle as Record<string, unknown>)
              .customers === "string"
              ? (parsed.onePageStyle as { customers: string }).customers
              : undefined,
        }
      : undefined;
  const contentEngineFocus = Array.isArray(parsed.contentEngineFocus)
    ? (parsed.contentEngineFocus as unknown[])
        .filter((c): c is string => typeof c === "string")
        .map((c) => c.trim())
        .slice(0, 3)
    : [];
  const microSaaSChecklist =
    parsed.microSaaSChecklist &&
    typeof parsed.microSaaSChecklist === "object" &&
    Object.keys(parsed.microSaaSChecklist as object).length > 0
      ? (parsed.microSaaSChecklist as GtmBlueprint["microSaaSChecklist"])
      : undefined;

  const allChannels = [
    "LinkedIn",
    "X",
    "TikTok",
    "Instagram",
    "YouTube",
    "Facebook",
  ];
  const supportingChannels = Array.isArray(
    (parsed as { supportingChannels?: unknown }).supportingChannels
  )
    ? (
        (parsed as { supportingChannels?: unknown })
          .supportingChannels as unknown[]
      )
        .filter((c): c is string => typeof c === "string")
        .map((c) => c.trim())
        .filter((c) => c && allChannels.includes(c) && c !== primaryChannel)
        .slice(0, 2)
    : [];

  return {
    targetMarket,
    positioning,
    primaryChannel,
    supportingChannels,
    onePageStyle,
    contentEngineFocus,
    microSaaSChecklist,
  };
}

/**
 * Parse JTBD stories section (job performer, focus job, job stories). Requires jobPerformer and focusJob.
 * @param parsed - Raw object from JTBD-stories prompt
 * @returns Stories object or null if required fields missing
 */
export function parseJtbdStories(parsed: Record<string, unknown>): {
  jobPerformer: string;
  focusJob: string;
  jobStories: Array<{ when: string; wantTo: string; soICan: string }>;
} | null {
  const jobPerformer =
    typeof parsed.jobPerformer === "string" ? parsed.jobPerformer.trim() : "";
  const focusJob =
    typeof parsed.focusJob === "string" ? parsed.focusJob.trim() : "";
  if (!jobPerformer || !focusJob) return null;

  const jobStories = Array.isArray(parsed.jobStories)
    ? (
        parsed.jobStories as Array<{
          when?: string;
          wantTo?: string;
          soICan?: string;
        }>
      )
        .filter(
          (s) =>
            s &&
            typeof s.when === "string" &&
            typeof s.wantTo === "string" &&
            typeof s.soICan === "string"
        )
        .map((s) => ({
          when: String(s.when).trim(),
          wantTo: String(s.wantTo).trim(),
          soICan: String(s.soICan).trim(),
        }))
        .slice(0, 4)
    : [];

  return {
    jobPerformer,
    focusJob,
    jobStories:
      jobStories.length >= 2
        ? jobStories
        : [
            {
              when: "When I need to make progress on this job.",
              wantTo: "I want to get it done.",
              soICan: "So I can move on.",
            },
          ],
  };
}

/**
 * Parse JTBD outcomes (success criteria, circumstances, aspirations). Always returns an object; uses defaults when missing.
 * @param parsed - Raw object from JTBD-outcomes prompt
 * @returns Outcomes object with successCriteria and optional circumstances/aspirations
 */
export function parseJtbdOutcomes(parsed: Record<string, unknown>): {
  successCriteria: string[];
  circumstances?: string[];
  aspirations?: string[];
} {
  const successCriteria = Array.isArray(parsed.successCriteria)
    ? (parsed.successCriteria as unknown[])
        .filter((c): c is string => typeof c === "string")
        .map((c) => c.trim())
        .slice(0, 6)
    : [];
  const circumstances = Array.isArray(parsed.circumstances)
    ? (parsed.circumstances as unknown[])
        .filter((c): c is string => typeof c === "string")
        .map((c) => c.trim())
        .slice(0, 4)
    : undefined;
  const aspirations = Array.isArray(parsed.aspirations)
    ? (parsed.aspirations as unknown[])
        .filter((a): a is string => typeof a === "string")
        .map((a) => a.trim())
        .slice(0, 2)
    : undefined;

  return {
    successCriteria:
      successCriteria.length >= 3
        ? successCriteria
        : [
            "Minimize the time to complete the job.",
            "Reduce the likelihood of errors.",
            "Increase clarity of outcomes.",
          ],
    circumstances: circumstances?.length ? circumstances : undefined,
    aspirations: aspirations?.length ? aspirations : undefined,
  };
}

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

export async function generateGtmStrategy(
  brandBrief: string,
  productName: string,
  audience?: string,
  opts?: GenerateGtmOptions
): Promise<GtmBlueprint | null> {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) {
    console.warn(`${LOG_PREFIX} OPENAI_API_KEY not set`);
    return null;
  }

  const client = createOpenAIClient(key);
  const audienceStr =
    (audience ?? "").trim().slice(0, 500) || "No specific audience.";
  const briefSlice = brandBrief.slice(0, 5000);
  const productSlice = productName.slice(0, 200);
  const withMode = (content: string) =>
    appendOperatingModePromptBlock(content, opts?.operatingMode ?? "saas");

  try {
    // Step 1: JTBD stories (job performer, focus job, job stories)
    let jtbd: GtmJtbdCanvas | null = null;
    if (opts?.existingJtbd) {
      // When an existing JTBD canvas is provided, reuse it as-is.
      jtbd = opts.existingJtbd;
    } else {
      if (opts?.onPhase) await opts.onPhase(0);
      const storiesTemplate = loadPrompt("gtm-strategy-jtbd-stories");
      if (!storiesTemplate) {
        console.warn(`${LOG_PREFIX} gtm-strategy-jtbd-stories prompt missing`);
        return null;
      }
      const overrideBlockParts: string[] = [];
      if (opts?.jobPerformerOverride?.trim()) {
        overrideBlockParts.push(
          `User-provided job performer (use this wording exactly): ${opts.jobPerformerOverride
            .trim()
            .slice(0, 400)}`
        );
      }
      if (opts?.focusJobOverride?.trim()) {
        overrideBlockParts.push(
          `User-provided focus job (use this wording exactly): ${opts.focusJobOverride
            .trim()
            .slice(0, 400)}`
        );
      }
      const overrideBlock =
        overrideBlockParts.length > 0
          ? `\n\n${overrideBlockParts.join("\n")}\n`
          : "";
      const competitorGapBlock = opts?.competitorGapInsights?.trim()
        ? `\n\nCompetitor gap signal from web search:\n${opts.competitorGapInsights.trim().slice(0, 2500)}\n`
        : "";

      const storiesContent = withMode(
        storiesTemplate
          .replace(/\{\{brandBrief\}\}/g, briefSlice)
          .replace(/\{\{productName\}\}/g, productSlice)
          .replace(/\{\{audience\}\}/g, audienceStr) +
          overrideBlock +
          competitorGapBlock
      );
      const storiesParsed = await runJsonPrompt(client, storiesContent, 4000);
      if (!storiesParsed) return null;

      const stories = parseJtbdStories(storiesParsed);
      if (!stories) return null;

      // Step 2: JTBD outcomes (success criteria, circumstances, aspirations)
      if (opts?.onPhase) await opts.onPhase(1);
      const outcomesTemplate = loadPrompt("gtm-strategy-jtbd-outcomes");
      if (!outcomesTemplate) {
        console.warn(`${LOG_PREFIX} gtm-strategy-jtbd-outcomes prompt missing`);
        return null;
      }
      const jobStoriesSummary = stories.jobStories
        .map(
          (s) =>
            `When: ${s.when.slice(0, 120)}... Want to: ${s.wantTo}. So I can: ${s.soICan}.`
        )
        .join(" ");
      const outcomesContent = withMode(
        outcomesTemplate
          .replace(/\{\{jobPerformer\}\}/g, stories.jobPerformer)
          .replace(/\{\{focusJob\}\}/g, stories.focusJob)
          .replace(
            /\{\{jobStoriesSummary\}\}/g,
            jobStoriesSummary.slice(0, 600)
          )
          .replace(/\{\{brandBrief\}\}/g, briefSlice.slice(0, 1500))
      );
      const outcomesParsed = await runJsonPrompt(client, outcomesContent, 4000);
      const outcomes = outcomesParsed
        ? parseJtbdOutcomes(outcomesParsed)
        : parseJtbdOutcomes({});

      jtbd = {
        jobPerformer: stories.jobPerformer,
        focusJob: stories.focusJob,
        jobStories: stories.jobStories,
        successCriteria: outcomes.successCriteria,
        circumstances: outcomes.circumstances,
        aspirations: outcomes.aspirations,
      };
    }

    if (!jtbd) return null;

    // Step 3: GTM blueprint, conditioned on the JTBD canvas
    if (opts?.onPhase) await opts.onPhase(2);
    const blueprintTemplate = loadPrompt("gtm-strategy-blueprint");
    if (!blueprintTemplate) {
      console.warn(`${LOG_PREFIX} gtm-strategy-blueprint prompt missing`);
      return null;
    }
    const jtbdContext =
      jtbd.jobPerformer && jtbd.focusJob
        ? [
            "JTBD context (fixed; do not change JTBD itself):",
            `Job performer: ${jtbd.jobPerformer}`,
            `Focus job: ${jtbd.focusJob}`,
            jtbd.successCriteria?.length
              ? `Top success criteria: ${jtbd.successCriteria
                  .slice(0, 3)
                  .join("; ")}`
              : null,
          ]
            .filter(Boolean)
            .join("\n")
        : "";

    const blueprintContent = withMode(
      blueprintTemplate
        .replace(/\{\{brandBrief\}\}/g, briefSlice)
        .replace(/\{\{productName\}\}/g, productSlice)
        .replace(/\{\{audience\}\}/g, audienceStr) +
        (jtbdContext ? `\n\n${jtbdContext}\n` : "") +
        (opts?.competitorGapInsights?.trim()
          ? `\nCompetitor gap signal from web search:\n${opts.competitorGapInsights
              .trim()
              .slice(0, 2500)}\n`
          : "")
    );
    const blueprintParsed = await runJsonPrompt(client, blueprintContent, 6000);
    let blueprint = blueprintParsed ? parseBlueprint(blueprintParsed) : null;
    if (!blueprint && opts?.existingJtbd) {
      console.warn(
        `${LOG_PREFIX} Blueprint LLM parse failed; using JTBD-conditioned fallback for regen`
      );
      blueprint = {
        targetMarket: audienceStr.slice(0, 300),
        positioning: `${productSlice} for ${audienceStr}`.slice(0, 400),
        primaryChannel: "LinkedIn",
        supportingChannels: [],
        contentEngineFocus: ["Evergreen Recycling", "Quote-Mining"],
      };
    }
    if (!blueprint) return null;

    return {
      targetMarket: blueprint.targetMarket,
      positioning: blueprint.positioning,
      primaryChannel: blueprint.primaryChannel,
      supportingChannels: blueprint.supportingChannels,
      onePageStyle: blueprint.onePageStyle,
      contentEngineFocus: blueprint.contentEngineFocus.length
        ? blueprint.contentEngineFocus
        : ["Evergreen Recycling", "Quote-Mining"],
      microSaaSChecklist: blueprint.microSaaSChecklist,
      jtbd,
    };
  } catch (err) {
    logOpenAIError(err, LOG_PREFIX);
    return null;
  }
}
