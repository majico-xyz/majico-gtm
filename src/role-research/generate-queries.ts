import { LLM_MODEL } from "@majico-xyz/llm";
import { recordUsage, logOpenAIError } from "@majico-xyz/llm";
import { loadPrompt } from "@majico-xyz/llm";
import { runLoggedChatCompletion } from "@majico-xyz/llm";
import { getClient } from "./utils.js";

const LOG_PREFIX = "[GtmRoleResearch]";

/**
 * Use an LLM to generate exactly 7 web search queries for GTM role discovery,
 * including 2–3 LinkedIn-focused dorks. Returns [] if client missing or call fails.
 */
export async function generateGtmRoleQueries(
  brandBrief: string,
  productName: string,
  audience?: string,
  archetypeHint?: string
): Promise<string[]> {
  const client = getClient();
  if (!client) return [];
  const trimmedBrief = brandBrief.slice(0, 2000);
  const trimmedAudience = (audience ?? "").slice(0, 300);
  const template = loadPrompt("gtm-role-queries");
  if (!template) return [];
  const prompt = template
    .replace(/\{\{productName\}\}/g, productName.slice(0, 200))
    .replace(/\{\{audience\}\}/g, trimmedAudience || "No specific audience.")
    .replace(/\{\{brandBrief\}\}/g, trimmedBrief || "—")
    .replace(/\{\{archetypeHint\}\}/g, archetypeHint ?? "—");

  try {
    const completion = await runLoggedChatCompletion({
      client,
      operation: "gtm_role_queries",
      request: {
        model: LLM_MODEL,
        messages: [{ role: "user", content: prompt }],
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
      "gtm_role_queries",
      LLM_MODEL
    );
    const raw = completion.content ?? "";
    const lines = raw
      .split("\n")
      .map((l) => l.trim().replace(/^\d+[\).\-\]]\s*/, ""))
      .filter((l) => !!l);
    if (lines.length === 0) return [];
    const unique = Array.from(new Set(lines)).slice(0, 7);
    while (unique.length < 7) {
      unique.push(
        `${productName} buyers job titles${trimmedAudience ? ` ${trimmedAudience}` : ""}`
      );
    }
    console.log(
      `${LOG_PREFIX} generateGtmRoleQueries: produced=${unique.length} queries`
    );
    return unique.slice(0, 7);
  } catch (err) {
    logOpenAIError(err, `${LOG_PREFIX} generateGtmRoleQueries`);
    return [];
  }
}
