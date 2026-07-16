import { LLM_MODEL } from "@majico-xyz/llm";
import { recordUsage, logOpenAIError } from "@majico-xyz/llm";
import { loadPrompt } from "@majico-xyz/llm";
import { runLoggedChatCompletion } from "@majico-xyz/llm";
import { expandGtmRoleArchetypes, getClient } from "./utils.js";
import type { GtmRoleArchetype } from "./types.js";

const LOG_PREFIX = "[GtmRoleResearch]";

/**
 * Suggest 3–5 core buyer archetypes (high-level roles / segments) that are
 * good fits for this product, given the brand brief and optional audience.
 * Returns [] on error.
 */
export async function suggestGtmRoleArchetypes(
  brandBrief: string,
  productName: string,
  audience?: string
): Promise<GtmRoleArchetype[]> {
  const client = getClient();
  if (!client) return [];
  const briefSlice = brandBrief.slice(0, 4000);
  const audienceSlice = (audience ?? "").slice(0, 500);
  const template = loadPrompt("gtm-role-archetypes");
  if (!template) return [];
  const prompt = template
    .replace(/\{\{productName\}\}/g, productName.slice(0, 200))
    .replace(/\{\{audience\}\}/g, audienceSlice || "No specific audience.")
    .replace(/\{\{brandBrief\}\}/g, briefSlice || "—");

  try {
    const completion = await runLoggedChatCompletion({
      client,
      operation: "gtm_role_archetypes",
      request: {
        model: LLM_MODEL,
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
        max_completion_tokens: 4000,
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
      "gtm_role_archetypes",
      LLM_MODEL
    );
    const raw = completion.content?.trim() ?? "";
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { archetypes?: unknown };
    if (!Array.isArray((parsed as { archetypes?: unknown[] }).archetypes)) {
      return [];
    }
    const archetypes = (parsed as { archetypes: unknown[] }).archetypes
      .map((a) =>
        typeof a === "object" && a ? (a as Record<string, unknown>) : null
      )
      .filter((a): a is Record<string, unknown> => !!a)
      .map((a) => ({
        id: typeof a.id === "string" ? a.id.slice(0, 80) : "",
        label: typeof a.label === "string" ? a.label.slice(0, 200) : "",
        description:
          typeof a.description === "string" ? a.description.slice(0, 500) : "",
        whyGoodFit:
          typeof a.whyGoodFit === "string" ? a.whyGoodFit.slice(0, 500) : "",
      }))
      .filter((a) => a.id && a.label);
    return expandGtmRoleArchetypes(archetypes).slice(0, 5);
  } catch (err) {
    logOpenAIError(err, `${LOG_PREFIX} suggestGtmRoleArchetypes`);
    return [];
  }
}
