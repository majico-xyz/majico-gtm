import OpenAI from "openai";
import type { GtmRoleArchetype } from "./types.js";

export function getClient(): OpenAI | null {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return null;
  return new OpenAI({ apiKey: key });
}

export function normalizeTitle(raw: string): string {
  let t = raw.trim();
  t = t.replace(/\s+at\s+.+$/i, "").replace(/\s+@.+$/i, "");
  return t;
}

export function dedupeTitles(titles: string[]): {
  uniqueTitles: string[];
  seenMap: Map<string, string>;
} {
  const sorted = [...titles].sort(
    (a, b) => normalizeTitle(a).length - normalizeTitle(b).length
  );
  const seen = new Map<string, string>();
  for (const raw of sorted) {
    const normalized = normalizeTitle(raw);
    if (!normalized) continue;
    const key = normalized.toLowerCase();
    if (!seen.has(key)) seen.set(key, normalized);
  }
  return { uniqueTitles: Array.from(seen.values()), seenMap: seen };
}

export function expandGtmRoleArchetypes(
  archetypes: GtmRoleArchetype[]
): GtmRoleArchetype[] {
  const expanded: GtmRoleArchetype[] = [];
  for (const a of archetypes) {
    const label = a.label.trim();
    const parts = label.split(/\s+(?:and|&)\s+/i).map((p) => p.trim());
    if (parts.length <= 1) {
      expanded.push(a);
      continue;
    }
    parts.forEach((part, idx) => {
      if (!part) return;
      expanded.push({
        ...a,
        id: `${a.id || "archetype"}_${idx + 1}`,
        label: part.slice(0, 200),
      });
    });
  }
  return expanded;
}
