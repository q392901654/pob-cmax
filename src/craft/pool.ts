import type { AffixKind, CraftFamily, CraftItem, CraftMod, CraftPool, CraftTier, PoolEntry } from "./types";

export function prefixes(item: CraftItem): CraftMod[] {
  return item.mods.filter((m) => m.kind === "prefix" && !isImplicit(m));
}

export function suffixes(item: CraftItem): CraftMod[] {
  return item.mods.filter((m) => m.kind === "suffix" && !isImplicit(m));
}

function isImplicit(m: CraftMod): boolean {
  return (m as { kind: string }).kind === "implicit";
}

export function affixMods(item: CraftItem): CraftMod[] {
  return item.mods.filter((m) => m.kind === "prefix" || m.kind === "suffix");
}

export function openSlots(item: CraftItem, kind: AffixKind): number {
  const max = kind === "prefix" ? item.prefixMax : item.suffixMax;
  const used = kind === "prefix" ? prefixes(item).length : suffixes(item).length;
  return Math.max(0, max - used);
}

export function groupsOnItem(item: CraftItem): Set<string> {
  const out = new Set<string>();
  for (const m of affixMods(item)) {
    if (m.group) out.add(m.group);
    if (m.familyId) {
      const g = m.familyId.split(":")[1];
      if (g) out.add(g);
    }
  }
  return out;
}

/** Catalyst favour: weight *= (1 + 0.2 × quality%), matching planner convention at 20% → 5×. */
export function catalystWeightMult(quality: number): number {
  if (quality <= 0) return 1;
  return 1 + 0.2 * quality;
}

function tierHasTag(tier: CraftTier, tag: string): boolean {
  if (!tier.tags?.length) return false;
  const want = tag.toLowerCase();
  return tier.tags.some((t) => t.toLowerCase() === want || t.toLowerCase().includes(want));
}

export type PoolOpts = {
  kind?: AffixKind;
  minLevel?: number;
  boostTag?: string;
  boostMult?: number;
  /** Exclude exclusive desecrated families (normal orbs). */
  excludeExclusive?: boolean;
  /** Only exclusive desecrated families. */
  exclusiveOnly?: boolean;
  /** Filter exclusive families to one abyss lord. */
  lord?: import("./types").AbyssLord;
};

/** Tiers that can still roll onto `item` for one add (exalt / augment / …). */
export function remainingPool(pool: CraftPool, item: CraftItem, opts: PoolOpts = {}): PoolEntry[] {
  const taken = groupsOnItem(item);
  const minLevel = opts.minLevel ?? 1;
  const boost = opts.boostMult && opts.boostMult > 1 && opts.boostTag ? opts.boostMult : 1;
  const entries: PoolEntry[] = [];
  for (const fam of pool.families) {
    if (opts.kind && fam.kind !== opts.kind) continue;
    if (opts.excludeExclusive && fam.exclusive) continue;
    if (opts.exclusiveOnly && !fam.exclusive) continue;
    if (opts.lord && fam.lord && fam.lord !== opts.lord) continue;
    if (opts.lord && fam.exclusive && !fam.lord) continue;
    if (openSlots(item, fam.kind) <= 0) continue;
    if (taken.has(fam.group)) continue;
    for (const tier of fam.tiers) {
      if (tier.level > item.itemLevel) continue;
      if (tier.level < minLevel) continue;
      if (tier.weight <= 0) continue;
      let weight = tier.weight;
      if (boost > 1 && opts.boostTag && tierHasTag(tier, opts.boostTag)) weight *= boost;
      entries.push({ family: fam, tier, weight, chance: 0 });
    }
  }
  const total = entries.reduce((s, e) => s + e.weight, 0);
  for (const e of entries) e.chance = total > 0 ? e.weight / total : 0;
  return entries;
}

export function hasDesecrated(item: CraftItem): boolean {
  return affixMods(item).some((m) => m.desecrated);
}

export function unrevealedMod(item: CraftItem): CraftMod | undefined {
  return affixMods(item).find((m) => m.desecrated && m.unrevealed);
}

/** Full pool ignoring current mods (All tab). */
export function allPool(pool: CraftPool, itemLevel: number, opts: { kind?: AffixKind; minLevel?: number } = {}): PoolEntry[] {
  const minLevel = opts.minLevel ?? 1;
  const entries: PoolEntry[] = [];
  for (const fam of pool.families) {
    if (opts.kind && fam.kind !== opts.kind) continue;
    for (const tier of fam.tiers) {
      if (tier.level > itemLevel) continue;
      if (tier.level < minLevel) continue;
      if (tier.weight <= 0) continue;
      entries.push({ family: fam, tier, weight: tier.weight, chance: 0 });
    }
  }
  const total = entries.reduce((s, e) => s + e.weight, 0);
  for (const e of entries) e.chance = total > 0 ? e.weight / total : 0;
  return entries;
}

export function chanceForFamily(entries: PoolEntry[], familyId: string, minLevel?: number): number {
  return entries
    .filter((e) => e.family.id === familyId && (minLevel == null || e.tier.level >= minLevel))
    .reduce((s, e) => s + e.chance, 0);
}

export function pickWeighted<T extends { weight: number }>(entries: T[], rng: () => number): T | null {
  const total = entries.reduce((s, e) => s + e.weight, 0);
  if (total <= 0) return null;
  let r = rng() * total;
  for (const e of entries) {
    r -= e.weight;
    if (r <= 0) return e;
  }
  return entries[entries.length - 1] ?? null;
}

export function cloneItem(item: CraftItem): CraftItem {
  return {
    ...item,
    implicits: [...item.implicits],
    mods: item.mods.map((m) => ({ ...m })),
    unmatched: [...item.unmatched],
  };
}

/** Placeholder corruption implicit when the Vaal outcome adds one (full corruption pool not in sim). */
export const CORRUPTION_IMPLICIT = "Corrupted";

export function addMod(item: CraftItem, fam: CraftFamily, tier: CraftTier): CraftItem {
  const next = cloneItem(item);
  next.mods.push({
    kind: fam.kind,
    text: tier.lines[0] ?? tier.affix,
    modId: tier.id,
    familyId: fam.id,
    group: fam.group,
    level: tier.level,
  });
  return next;
}

/** Sync rarity from explicit affix counts (normal / magic ≤1P+1S / rare). Keeps unique. */
export function syncRarity(item: CraftItem): CraftItem {
  if (item.rarity === "unique") return item;
  const p = prefixes(item).length;
  const s = suffixes(item).length;
  const n = p + s;
  let rarity: CraftItem["rarity"] = "normal";
  if (n === 0) rarity = "normal";
  else if (p <= 1 && s <= 1) rarity = "magic";
  else rarity = "rare";
  return rarity === item.rarity ? item : { ...item, rarity };
}

/** Why `fam`/`tier` cannot be seeded onto `item`, or null if ok. */
export function canSeedAffix(item: CraftItem, fam: CraftFamily, tier: CraftTier): string | null {
  if (item.corrupted) return "corrupted";
  if (item.destroyed) return "destroyed";
  if (item.rarity === "unique") return "unique";
  if (openSlots(item, fam.kind) <= 0) return "no slot";
  if (groupsOnItem(item).has(fam.group)) return "group";
  if (tier.level > item.itemLevel) return "ilvl";
  return null;
}

/** Put a pool tier on the item as a starting affix (manual seed, not an orb). */
export function seedAffix(item: CraftItem, fam: CraftFamily, tier: CraftTier): CraftItem | null {
  if (canSeedAffix(item, fam, tier)) return null;
  return syncRarity(addMod(item, fam, tier));
}

export function removeMod(item: CraftItem, mod: CraftMod): CraftItem {
  const next = cloneItem(item);
  const i = next.mods.findIndex(
    (m) => m.kind === mod.kind && m.text === mod.text && (m.modId ?? "") === (mod.modId ?? ""),
  );
  if (i >= 0) next.mods.splice(i, 1);
  return syncRarity(next);
}

export function blankItem(pool: CraftPool, itemLevel: number): CraftItem {
  return {
    base: pool.base,
    type: pool.type,
    itemClass: pool.itemClass,
    itemLevel,
    rarity: "normal",
    prefixMax: pool.prefixMax,
    suffixMax: pool.suffixMax,
    implicits: [...pool.implicits],
    mods: [],
    unmatched: [],
    name: pool.base,
  };
}

export function familyLabel(fam: CraftFamily): string {
  const best = fam.tiers[0];
  return best?.lines[0] ?? best?.affix ?? fam.group;
}
