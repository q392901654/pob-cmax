// Merge 流亡2编年史 craft tables (`poe2db-craft.json`) into a POB craft pool for UI categories
// POB does not yet expose (Bloodmarks exclusive mods, …).
import data from "./data/poe2db-craft.json";
import type { AffixKind, CraftFamily, CraftPool, CraftTier } from "./types";

type BloodMod = { mod: string; modZh?: string; kind: AffixKind | string; level: number };

/** Append Bloodmark exclusive families from the local poe2db dump (idempotent). */
export function mergePoe2dbCraftPool(pool: CraftPool): CraftPool {
  const blood = (data as { bloodmarks?: { mods?: BloodMod[] } }).bloodmarks?.mods ?? [];
  if (!blood.length) return pool;
  const families = [...pool.families];
  const have = new Set(families.map((f) => f.id));
  for (const m of blood) {
    const kind = (m.kind === "prefix" || m.kind === "suffix" ? m.kind : "suffix") as AffixKind;
    const id = `bloodmark:${kind}:${m.mod}`;
    if (have.has(id)) continue;
    have.add(id);
    const tier: CraftTier = {
      id: id,
      affix: m.mod,
      level: m.level || 1,
      lines: [m.mod],
      weight: 1,
      tags: ["bloodmark"],
    };
    const fam: CraftFamily = {
      id,
      kind,
      group: `bloodmark:${m.mod}`,
      tiers: [tier],
    };
    families.push(fam);
  }
  return { ...pool, families };
}
