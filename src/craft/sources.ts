import type { AffixKind, CraftFamily, PoolEntry } from "./types";

/**
 * Where a family comes from in craft UIs (poe2ggg-style):
 * normal / abyss (desecrate) / essence grades / bloodbound / corrupted.
 */
export type AffixSource =
  | "normal"
  | "abyss"
  | "essence"
  | "perfect"
  | "bloodbound"
  /** Exclusive Bloodmark (鲜血印记) mods from poe2db Bloodmarks. */
  | "bloodmark"
  | "corrupted";

/** Display order; empty groups are omitted. */
export const AFFIX_SOURCES: AffixSource[] = [
  "normal",
  "abyss",
  "essence",
  "perfect",
  "bloodbound",
  "bloodmark",
  "corrupted",
];

function tagBlob(fam: CraftFamily): string {
  const parts: string[] = [];
  if (fam.exclusive) parts.push("desecrated", "abyss");
  if (fam.lord) parts.push(fam.lord);
  for (const t of fam.tiers) for (const tag of t.tags ?? []) parts.push(tag.toLowerCase());
  return parts.join(" ");
}

/** Classify a pool family; exclusive → abyss; tag heuristics for essence lines when POB tags them. */
export function familySource(fam: CraftFamily): AffixSource {
  if (fam.exclusive) return "abyss";
  const blob = tagBlob(fam);
  if (/\bbloodmark\b|bloodforged/.test(blob)) return "bloodmark";
  if (/bloodbound|blood_bound|bloodbound_mod/.test(blob)) return "bloodbound";
  if (/corrupt.*essence|essence.*corrupt|hysteria|horror|insanity|delirium|abyss_essence/.test(blob)) return "corrupted";
  if (/perfect.?essence|essence_perfect|alloy/.test(blob)) return "perfect";
  if (/\bessence\b|essence_only|essence_mod/.test(blob)) return "essence";
  return "normal";
}

/** One row per family: highest-level tier still in `entries` (T1 when ilvl allows). */
export function bestTierByFamily(entries: PoolEntry[]): PoolEntry[] {
  const byFam = new Map<string, PoolEntry>();
  for (const e of entries) {
    const prev = byFam.get(e.family.id);
    if (!prev || e.tier.level > prev.tier.level) byFam.set(e.family.id, e);
  }
  return [...byFam.values()];
}

export type SourceGroup = { source: AffixSource; entries: PoolEntry[] };

/** Entries of one affix side, grouped by source (empty sources dropped). */
export function groupBySource(entries: PoolEntry[], kind: AffixKind): SourceGroup[] {
  const best = bestTierByFamily(entries.filter((e) => e.family.kind === kind));
  const buckets = new Map<AffixSource, PoolEntry[]>();
  for (const e of best) {
    const src = familySource(e.family);
    const list = buckets.get(src) ?? [];
    list.push(e);
    buckets.set(src, list);
  }
  for (const list of buckets.values()) {
    list.sort((a, b) => a.family.group.localeCompare(b.family.group) || a.family.id.localeCompare(b.family.id));
  }
  return AFFIX_SOURCES.filter((s) => (buckets.get(s)?.length ?? 0) > 0).map((source) => ({
    source,
    entries: buckets.get(source)!,
  }));
}
