import { LLM_MODEL } from "@majico-xyz/llm";
import { recordUsage, logOpenAIError } from "@majico-xyz/llm";
import { loadPrompt } from "@majico-xyz/llm";
import { runLoggedChatCompletion } from "@majico-xyz/llm";
import { dedupeTitles, getClient } from "./utils.js";

const LOG_PREFIX = "[GtmRoleResearch]";

/**
 * Extract distinct job titles from combined search result snippets for a single query.
 * Returns [] if client missing or call fails.
 */
export async function extractJobTitlesFromSearchResults(
  productContext: string,
  searchResultsText: string
): Promise<string[]> {
  const client = getClient();
  if (!client || !searchResultsText.trim()) return [];
  const contentLen = searchResultsText.length;
  const truncated = searchResultsText.slice(0, 4000);
  const template = loadPrompt("gtm-role-extract-titles");
  if (!template) return [];
  const prompt = template
    .replace(/\{\{productContext\}\}/g, productContext || "—")
    .replace(/\{\{searchResults\}\}/g, truncated);

  try {
    const completion = await runLoggedChatCompletion({
      client,
      operation: "gtm_extract_roles",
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
      "gtm_extract_roles",
      LLM_MODEL
    );
    const raw = completion.content?.trim() ?? "";
    if (!raw) {
      console.warn(
        `${LOG_PREFIX} extractJobTitlesFromSearchResults: empty response (contentLen=${contentLen})`
      );
      return [];
    }
    let parsed: { titles?: string[] } | null = null;
    try {
      parsed = JSON.parse(raw) as { titles?: string[] };
    } catch {
      console.warn(
        `${LOG_PREFIX} extractJobTitlesFromSearchResults: JSON parse failed, raw=${raw.slice(0, 200)}`
      );
      return [];
    }
    const titles = Array.isArray(parsed.titles)
      ? parsed.titles
          .map((t) => (typeof t === "string" ? t.trim() : ""))
          .filter(Boolean)
      : [];
    const { uniqueTitles } = dedupeTitles(titles);
    return uniqueTitles;
  } catch (err) {
    logOpenAIError(err, `${LOG_PREFIX} extractJobTitlesFromSearchResults`);
    return [];
  }
}
