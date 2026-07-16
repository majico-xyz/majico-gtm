import OpenAI from "openai";
export function getClient() {
    const key = process.env.OPENAI_API_KEY?.trim();
    if (!key)
        return null;
    return new OpenAI({ apiKey: key });
}
export function normalizeTitle(raw) {
    let t = raw.trim();
    t = t.replace(/\s+at\s+.+$/i, "").replace(/\s+@.+$/i, "");
    return t;
}
export function dedupeTitles(titles) {
    const sorted = [...titles].sort((a, b) => normalizeTitle(a).length - normalizeTitle(b).length);
    const seen = new Map();
    for (const raw of sorted) {
        const normalized = normalizeTitle(raw);
        if (!normalized)
            continue;
        const key = normalized.toLowerCase();
        if (!seen.has(key))
            seen.set(key, normalized);
    }
    return { uniqueTitles: Array.from(seen.values()), seenMap: seen };
}
export function expandGtmRoleArchetypes(archetypes) {
    const expanded = [];
    for (const a of archetypes) {
        const label = a.label.trim();
        const parts = label.split(/\s+(?:and|&)\s+/i).map((p) => p.trim());
        if (parts.length <= 1) {
            expanded.push(a);
            continue;
        }
        parts.forEach((part, idx) => {
            if (!part)
                return;
            expanded.push({
                ...a,
                id: `${a.id || "archetype"}_${idx + 1}`,
                label: part.slice(0, 200),
            });
        });
    }
    return expanded;
}
