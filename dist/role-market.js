import { webSearchWithCache } from "@majico-xyz/search";
import OpenAI from "openai";
import { LLM_MODEL } from "@majico-xyz/llm";
import { recordUsage, logOpenAIError } from "@majico-xyz/llm";
import { loadPrompt } from "@majico-xyz/llm";
import { runLoggedChatCompletion } from "@majico-xyz/llm";
const LOG_PREFIX = "[GtmRoleMarket]";
function getClient() {
    const key = process.env.OPENAI_API_KEY?.trim();
    if (!key)
        return null;
    return new OpenAI({ apiKey: key });
}
async function collectRoleMarketSnippets(role, nicheContext) {
    const queries = [];
    const base = `${role} ${nicheContext}`.trim();
    queries.push(`"${role}" tools software`, `"${role}" SaaS tools`, `"${role}" buying software`, `"${role}" number of professionals`, `"${role}" job outlook`, `"${role}" demand`);
    const uniqueQueries = Array.from(new Set(queries));
    const snippets = [];
    for (const q of uniqueQueries) {
        const results = await webSearchWithCache(q);
        for (const r of results.slice(0, 5)) {
            snippets.push(`${r.title}\n${r.snippet}`);
        }
    }
    const combined = snippets.join("\n\n").trim();
    return combined.slice(0, 8000);
}
async function extractSignalsFromSnippets(role, nicheContext, snippets) {
    const client = getClient();
    if (!client || !snippets.trim())
        return null;
    const template = loadPrompt("gtm-role-market-signals");
    if (!template)
        return null;
    const prompt = template
        .replace(/\{\{role\}\}/g, role)
        .replace(/\{\{nicheContext\}\}/g, nicheContext || "—")
        .replace(/\{\{snippets\}\}/g, snippets.slice(0, 6000));
    try {
        const completion = await runLoggedChatCompletion({
            client,
            operation: "gtm_role_market_signals",
            request: {
                model: LLM_MODEL,
                messages: [{ role: "user", content: prompt }],
                response_format: { type: "json_object" },
                max_completion_tokens: 4000,
            },
        });
        recordUsage(completion.usage, "gtm_role_market_signals", LLM_MODEL);
        const raw = completion.content?.trim() ?? "";
        if (!raw) {
            console.warn(`${LOG_PREFIX} extractSignalsFromSnippets: empty response for role="${role}", ctx="${nicheContext}"`);
            return null;
        }
        let parsed = null;
        try {
            parsed = JSON.parse(raw);
        }
        catch {
            console.warn(`${LOG_PREFIX} extractSignalsFromSnippets: JSON parse failed for role="${role}", raw=${raw.slice(0, 200)}`);
            return null;
        }
        return parsed;
    }
    catch (err) {
        logOpenAIError(err, `${LOG_PREFIX} extractSignalsFromSnippets`);
        return null;
    }
}
async function scoreBucketsFromSignals(role, nicheContext, signals) {
    const client = getClient();
    if (!client)
        return null;
    const template = loadPrompt("gtm-role-market-buckets");
    if (!template)
        return null;
    const prompt = template
        .replace(/\{\{role\}\}/g, role)
        .replace(/\{\{nicheContext\}\}/g, nicheContext || "—")
        .replace(/\{\{signalsJson\}\}/g, JSON.stringify(signals).slice(0, 6000));
    try {
        const completion = await runLoggedChatCompletion({
            client,
            operation: "gtm_role_market_buckets",
            request: {
                model: LLM_MODEL,
                messages: [{ role: "user", content: prompt }],
                response_format: { type: "json_object" },
                max_completion_tokens: 4000,
            },
        });
        recordUsage(completion.usage, "gtm_role_market_buckets", LLM_MODEL);
        const raw = completion.content?.trim() ?? "";
        if (!raw) {
            console.warn(`${LOG_PREFIX} scoreBucketsFromSignals: empty response for role="${role}", ctx="${nicheContext}"`);
            return null;
        }
        let parsed = null;
        try {
            parsed = JSON.parse(raw);
        }
        catch {
            console.warn(`${LOG_PREFIX} scoreBucketsFromSignals: JSON parse failed for role="${role}", raw=${raw.slice(0, 200)}`);
            return null;
        }
        return {
            role,
            nicheContext,
            easeOfEntryForSales: parsed.easeOfEntryForSales,
            easeOfEntryExplanation: parsed.easeOfEntryExplanation,
            marketSize: parsed.marketSize,
            marketSizeExplanation: parsed.marketSizeExplanation,
        };
    }
    catch (err) {
        logOpenAIError(err, `${LOG_PREFIX} scoreBucketsFromSignals`);
        return null;
    }
}
/**
 * High-level helper: estimate ease of entry and market size for a chosen GTM role.
 * Uses cached web search + two small JSON-only LLM calls.
 */
export async function runGtmRoleMarketResearch(role, nicheContext) {
    const trimmedRole = role.trim();
    if (!trimmedRole)
        return null;
    const ctx = nicheContext.trim();
    const snippets = await collectRoleMarketSnippets(trimmedRole, ctx);
    if (!snippets) {
        console.warn(`${LOG_PREFIX} runGtmRoleMarketResearch: no snippets for role="${trimmedRole}"`);
        return null;
    }
    const signals = await extractSignalsFromSnippets(trimmedRole, ctx, snippets);
    if (!signals) {
        console.warn(`${LOG_PREFIX} runGtmRoleMarketResearch: no signals for role="${trimmedRole}"`);
        return null;
    }
    const snapshot = await scoreBucketsFromSignals(trimmedRole, ctx, signals);
    if (!snapshot) {
        console.warn(`${LOG_PREFIX} runGtmRoleMarketResearch: no buckets for role="${trimmedRole}"`);
        return null;
    }
    console.log(`${LOG_PREFIX} runGtmRoleMarketResearch: role="${trimmedRole}" ease=${snapshot.easeOfEntryForSales} size=${snapshot.marketSize}`);
    return snapshot;
}
