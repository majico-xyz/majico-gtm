import { webSearchWithCache } from "@majico-xyz/search";
import { runGtmRoleMarketResearch } from "../role-market.js";
import { buildEvidenceContext } from "./build-evidence-context.js";
import { suggestGtmRoleArchetypes } from "./suggest-archetypes.js";
import { generateGtmRoleQueries } from "./generate-queries.js";
import { extractJobTitlesFromSearchResults } from "./extract-titles.js";
import { dedupeTitles, normalizeTitle } from "./utils.js";
import type {
  GtmRoleArchetype,
  GtmRoleCandidate,
  GtmRoleEvidenceLink,
  GtmRoleResearchSnapshot,
} from "./types.js";
import {
  appendOperatingModePromptBlock,
  type StudioOperatingMode,
} from "@majico-xyz/studio";

const LOG_PREFIX = "[GtmRoleResearch]";
const MAX_MARKET_ROLES = 7;

const BANNED_TITLE_FRAGMENTS = [
  "job description",
  "job descriptions",
  "job description template",
  "job template",
  "jobs |",
  "jobs -",
  "profiles - linkedin",
  "profiles | linkedin",
  "profiles for",
  "hiring",
  "we're hiring",
];

function isAcceptableLinkedInProfile(
  url: string,
  title: string,
  roleTitle: string
): boolean {
  const lowerUrl = url.toLowerCase();
  const lowerTitle = title.toLowerCase();
  const isLinkedInProfile =
    lowerUrl.includes("linkedin.com/in/") ||
    lowerUrl.includes("linkedin.com/pub/");
  if (!isLinkedInProfile) return false;
  if (BANNED_TITLE_FRAGMENTS.some((frag) => lowerTitle.includes(frag))) {
    return false;
  }
  const roleTokens = roleTitle
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 3);
  return roleTokens.some((t) => lowerTitle.includes(t));
}

async function gatherLinkedInEvidence(
  candidates: GtmRoleCandidate[]
): Promise<GtmRoleCandidate[]> {
  const usedEvidenceUrls = new Set<string>();
  const updatedCandidates: GtmRoleCandidate[] = [];
  for (const c of candidates) {
    const evidenceQuery = `"${c.title}" site:linkedin.com/in`;
    const results = await webSearchWithCache(evidenceQuery);
    const links: GtmRoleEvidenceLink[] = [];
    for (const r of results) {
      const url = (r.url ?? "").trim();
      if (!url || usedEvidenceUrls.has(url)) continue;
      const title = (r.title ?? "").trim();
      if (!isAcceptableLinkedInProfile(url, title, c.title)) continue;
      links.push({
        title: title.slice(0, 200),
        url,
      });
      usedEvidenceUrls.add(url);
      if (links.length >= 3) break;
    }
    const primary = links[0];
    const evidenceSnippet =
      primary && primary.title ? primary.title : c.evidenceSnippet;
    if (links.length > 0) {
      console.log(`${LOG_PREFIX} evidence for role="${c.title}"`, {
        query: evidenceQuery,
        links: links.map((l) => l.url),
      });
      updatedCandidates.push({
        ...c,
        evidenceSnippet,
        evidenceLinks: links,
      });
    } else {
      console.log(
        `${LOG_PREFIX} evidence for role="${c.title}": no acceptable LinkedIn profiles found`
      );
    }
    updatedCandidates.push(c);
  }
  return updatedCandidates;
}

function prioritizeCandidates(
  candidates: GtmRoleCandidate[]
): GtmRoleCandidate[] {
  const nonKnowledge = candidates.filter((c) => !/knowledge/i.test(c.title));
  const knowledgeHeavy = candidates.filter((c) => /knowledge/i.test(c.title));
  const limitedKnowledge = knowledgeHeavy.slice(
    0,
    Math.max(0, MAX_MARKET_ROLES - nonKnowledge.length)
  );
  return [...nonKnowledge, ...limitedKnowledge].slice(0, MAX_MARKET_ROLES);
}

async function enrichWithMarketData(
  candidates: GtmRoleCandidate[],
  prioritized: GtmRoleCandidate[],
  nicheContext: string
): Promise<GtmRoleCandidate[]> {
  const enrichedMap = new Map<string, GtmRoleCandidate>();
  for (const c of prioritized) {
    const market = await runGtmRoleMarketResearch(c.title, nicheContext);
    if (market) {
      enrichedMap.set(c.title.toLowerCase(), {
        ...c,
        easeOfEntryForSales: market.easeOfEntryForSales,
        marketSize: market.marketSize,
      });
    } else {
      enrichedMap.set(c.title.toLowerCase(), c);
    }
  }
  return candidates.map((c) => {
    const key = c.title.toLowerCase();
    return enrichedMap.get(key) ?? c;
  });
}

async function mergeArchetypes(
  condensedBrief: string,
  productName: string,
  audience?: string
): Promise<GtmRoleArchetype[]> {
  const archetypeRuns: GtmRoleArchetype[] = [];
  for (let i = 0; i < 3; i++) {
    const batch = await suggestGtmRoleArchetypes(
      condensedBrief,
      productName,
      audience
    );
    if (batch.length > 0) archetypeRuns.push(...batch);
  }
  const archetypes: GtmRoleArchetype[] = [];
  const seenArchetypeLabels = new Set<string>();
  for (const a of archetypeRuns) {
    const key = a.label.trim().toLowerCase();
    if (!key || seenArchetypeLabels.has(key)) continue;
    seenArchetypeLabels.add(key);
    archetypes.push(a);
    if (archetypes.length >= 7) break;
  }
  return archetypes;
}

async function collectCandidatesFromQueries(
  queries: string[],
  productName: string,
  audience?: string
): Promise<GtmRoleCandidate[]> {
  const allCandidates: GtmRoleCandidate[] = [];
  for (const q of queries) {
    const results = await webSearchWithCache(q);
    if (!results.length) continue;
    const combinedSnippets = results
      .slice(0, 8)
      .map((r) => `${r.title}\n${r.snippet}`)
      .join("\n\n");
    const titles = await extractJobTitlesFromSearchResults(
      `${productName} – ${audience ?? ""}`.trim(),
      combinedSnippets
    );
    if (!titles.length) continue;
    const { uniqueTitles } = dedupeTitles(titles);
    for (const title of uniqueTitles) {
      allCandidates.push({ title: normalizeTitle(title) });
    }
  }
  return allCandidates;
}

function dedupeCandidates(
  allCandidates: GtmRoleCandidate[]
): GtmRoleCandidate[] {
  const seen = new Map<string, GtmRoleCandidate>();
  for (const c of allCandidates) {
    const normalizedTitle = normalizeTitle(c.title);
    const key = normalizedTitle.toLowerCase();
    if (!key) continue;
    const existing = seen.get(key);
    if (!existing || normalizedTitle.length < existing.title.length) {
      seen.set(key, { title: normalizedTitle });
    }
  }
  return Array.from(seen.values());
}

/**
 * Full GTM role research: generate queries, run cached web search, extract role titles,
 * and build a snapshot suitable for storing on the project row.
 */
export async function runGtmRoleResearch(
  brandBrief: string,
  productName: string,
  audience?: string,
  operatingMode: StudioOperatingMode = "saas"
): Promise<GtmRoleResearchSnapshot | null> {
  const condensedBrief =
    (await buildEvidenceContext(brandBrief, productName, audience)) ||
    brandBrief.slice(0, 4000);
  const briefWithMode = appendOperatingModePromptBlock(
    condensedBrief,
    operatingMode
  );

  const archetypes = await mergeArchetypes(
    briefWithMode,
    productName,
    audience
  );
  const archetypeHint =
    archetypes.length > 0
      ? archetypes.map((a) => `- ${a.label}: ${a.description}`).join("\n")
      : undefined;

  console.log(
    `${LOG_PREFIX} runGtmRoleResearch: archetypes=${archetypes.length}`,
    archetypes.map((a) => a.label)
  );

  const queries = await generateGtmRoleQueries(
    briefWithMode,
    productName,
    audience,
    archetypeHint
  );
  if (queries.length === 0) {
    console.warn(`${LOG_PREFIX} runGtmRoleResearch: no queries generated`);
    return null;
  }

  console.log(`${LOG_PREFIX} runGtmRoleResearch: queries generated`, queries);

  let candidates = dedupeCandidates(
    await collectCandidatesFromQueries(queries, productName, audience)
  );

  if (!candidates.length) {
    console.warn(`${LOG_PREFIX} runGtmRoleResearch: no candidates found`);
    if (archetypes.length > 0) {
      candidates = archetypes.slice(0, MAX_MARKET_ROLES).map((a) => ({
        title: normalizeTitle(a.label),
        evidenceSnippet: a.description?.slice(0, 280),
      }));
      console.warn(
        `${LOG_PREFIX} runGtmRoleResearch: using ${candidates.length} archetype fallback candidate(s)`
      );
    } else {
      return { queriesUsed: queries, candidates: [] };
    }
  }

  const nicheContext = `${productName} – ${audience ?? ""}`.trim();

  try {
    candidates = await gatherLinkedInEvidence(candidates);
  } catch (err) {
    console.warn(
      `${LOG_PREFIX} runGtmRoleResearch: role evidence search failed`,
      err instanceof Error ? err.message : err
    );
  }

  if (!candidates.length) {
    console.warn(
      `${LOG_PREFIX} runGtmRoleResearch: all candidates filtered out due to missing LinkedIn profiles`
    );
    return { queriesUsed: queries, candidates: [] };
  }

  const prioritized = prioritizeCandidates(candidates);

  try {
    candidates = await enrichWithMarketData(
      candidates,
      prioritized,
      nicheContext
    );
  } catch (err) {
    console.warn(
      `${LOG_PREFIX} runGtmRoleResearch: role market research failed, continuing without market buckets`,
      err instanceof Error ? err.message : err
    );
  }

  console.log(
    `${LOG_PREFIX} runGtmRoleResearch: queries=${queries.length} candidates=${candidates.length}`
  );

  return { queriesUsed: queries, candidates };
}
