import { LLM_MODEL } from "@majico-xyz/llm";
import { recordUsage, logOpenAIError } from "@majico-xyz/llm";
import { loadPrompt } from "@majico-xyz/llm";
import { runLoggedChatCompletion } from "@majico-xyz/llm";
import { getClient } from "./utils.js";

const LOG_PREFIX = "[GtmRoleResearch]";

export async function buildEvidenceContext(
  brandBrief: string,
  productName: string,
  audience?: string
): Promise<string> {
  const client = getClient();
  const template = loadPrompt("gtm-role-evidence-context");
  if (!client || !template) {
    console.warn(
      `${LOG_PREFIX} buildEvidenceContext: missing client or template, falling back to brief slice`
    );
    return brandBrief.slice(0, 200);
  }
  const briefSlice = brandBrief.slice(0, 4000);
  const audienceSlice = (audience ?? "").slice(0, 200);
  const prompt = template
    .replace(/\{\{productName\}\}/g, productName.slice(0, 200))
    .replace(/\{\{audience\}\}/g, audienceSlice || "No specific audience.")
    .replace(/\{\{brandBrief\}\}/g, briefSlice || "—");

  try {
    const completion = await runLoggedChatCompletion({
      client,
      operation: "gtm_role_evidence_context",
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
      "gtm_role_evidence_context",
      LLM_MODEL
    );
    const raw = completion.content?.trim() ?? "";
    if (!raw) {
      console.warn(
        `${LOG_PREFIX} buildEvidenceContext: empty response, falling back to brief slice`
      );
      return brandBrief.slice(0, 200);
    }
    const ctx = raw.slice(0, 220);
    console.log(`${LOG_PREFIX} buildEvidenceContext: context="${ctx}"`);
    return ctx;
  } catch (err) {
    logOpenAIError(err, `${LOG_PREFIX} buildEvidenceContext`);
    return brandBrief.slice(0, 200);
  }
}
