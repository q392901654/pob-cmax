import { boneMarketName, gradeInfo, omenDef } from "./currencies";
import {
  addMod,
  affixMods,
  blankItem,
  catalystWeightMult,
  cloneItem,
  hasDesecrated,
  openSlots,
  pickWeighted,
  prefixes,
  remainingPool,
  removeMod,
  suffixes,
  unrevealedMod,
} from "./pool";
import type {
  ActiveOmen,
  AffixKind,
  ApplyResult,
  CraftItem,
  CraftPool,
  CurrencyId,
  OmenId,
  OrbGrade,
  RevealChoice,
} from "./types";

export type Rng = () => number;

const defaultRng: Rng = Math.random;

export type ApplyOpts = {
  grade?: OrbGrade;
  omens?: ActiveOmen[];
  rng?: Rng;
  /** Family guaranteed by an essence. */
  essenceFamilyId?: string;
  /** Catalyst tag to apply (or already on item for catalysing exalt). */
  catalystTag?: string;
  /** Quality points added by one catalyst use (default 20 = fill). */
  catalystAmount?: number;
  /** Chosen Well of Souls option. */
  revealPick?: RevealChoice;
  /** Request a fresh set of three reveal options (Abyssal Echoes). */
  rerollReveal?: boolean;
};

function steeredKind(omens: ActiveOmen[], forCurrency?: CurrencyId): AffixKind | undefined {
  const ids = new Set(omens.map((o) => o.id));
  if (forCurrency === "desecrate") {
    if (ids.has("necromancy_sinistral") && ids.has("necromancy_dextral")) return undefined;
    if (ids.has("necromancy_sinistral")) return "prefix";
    if (ids.has("necromancy_dextral")) return "suffix";
    return undefined;
  }
  if (ids.has("sinistral") && ids.has("dextral")) return undefined;
  if (ids.has("sinistral")) return "prefix";
  if (ids.has("dextral")) return "suffix";
  return undefined;
}

function consumeSteering(omens: ActiveOmen[], currency: CurrencyId): { kept: ActiveOmen[]; used: OmenId[] } {
  const used: OmenId[] = [];
  const kept: ActiveOmen[] = [];
  for (const o of omens) {
    const def = omenDef(o.id);
    if (def.steers.includes(currency)) used.push(o.id);
    else kept.push(o);
  }
  return { kept, used };
}

function canAdd(item: CraftItem, kind?: AffixKind): string | null {
  if (kind) {
    if (openSlots(item, kind) <= 0) return kind === "prefix" ? "No free prefix slots" : "No free suffix slots";
    return null;
  }
  if (openSlots(item, "prefix") <= 0 && openSlots(item, "suffix") <= 0) return "No free affix slots";
  return null;
}

function rollAdd(
  pool: CraftPool,
  item: CraftItem,
  opts: { kind?: AffixKind; minLevel: number; boostTag?: string; boostMult?: number },
  rng: Rng,
): CraftItem | null {
  const entries = remainingPool(pool, item, opts);
  const pick = pickWeighted(entries, rng);
  if (!pick) return null;
  return addMod(item, pick.family, pick.tier);
}

function essenceTier(pool: CraftPool, familyId: string, item: CraftItem) {
  const fam = pool.families.find((f) => f.id === familyId);
  if (!fam) return null;
  const tiers = fam.tiers.filter((t) => t.level <= item.itemLevel && t.weight > 0);
  if (!tiers.length) return null;
  return { fam, tier: tiers[0]! }; // tiers sorted high→low from Lua
}

function pickRevealChoices(
  pool: CraftPool,
  item: CraftItem,
  kind: AffixKind,
  minLevel: number,
  rng: Rng,
  count = 3,
): RevealChoice[] {
  // Reveal ignores the unrevealed placeholder's group occupancy: strip it for pool calc.
  const ghost = cloneItem(item);
  const u = unrevealedMod(ghost);
  if (u) ghost.mods = ghost.mods.filter((m) => !(m.desecrated && m.unrevealed));
  // Temporarily free the slot so remainingPool can see that side.
  if (u && openSlots(ghost, kind) <= 0) {
    // slot was held by unrevealed — after strip, openSlots should be > 0
  }
  const entries = remainingPool(pool, ghost, { kind, minLevel });
  const choices: RevealChoice[] = [];
  const usedFamilies = new Set<string>();
  const bag = [...entries];
  while (choices.length < count && bag.length) {
    const pick = pickWeighted(bag, rng);
    if (!pick) break;
    if (usedFamilies.has(pick.family.id)) {
      const i = bag.indexOf(pick);
      if (i >= 0) bag.splice(i, 1);
      continue;
    }
    usedFamilies.add(pick.family.id);
    choices.push({
      familyId: pick.family.id,
      tierId: pick.tier.id,
      kind: pick.family.kind,
      text: pick.tier.lines[0] ?? pick.tier.affix,
      level: pick.tier.level,
      weight: pick.weight,
    });
    const i = bag.indexOf(pick);
    if (i >= 0) bag.splice(i, 1);
  }
  return choices;
}

export function canUse(
  currency: CurrencyId,
  item: CraftItem,
  opts: { grade?: OrbGrade; omens?: ActiveOmen[]; essenceFamilyId?: string; catalystTag?: string } = {},
): string | null {
  const grade = opts.grade ?? 1;
  const omens = opts.omens ?? [];
  const kind = steeredKind(omens, currency === "desecrate" ? "desecrate" : undefined);
  const affixes = affixMods(item);

  switch (currency) {
    case "transmute":
      if (item.rarity !== "normal") return "Needs a normal item";
      if (kind && canAdd(item, kind)) return canAdd(item, kind);
      return null;
    case "augment":
      if (item.rarity !== "magic") return "Needs a magic item";
      if (affixes.length !== 1) return "Magic item must have exactly one affix";
      if (kind && canAdd(item, kind)) return canAdd(item, kind);
      if (!kind && canAdd(item)) return canAdd(item);
      return null;
    case "regal":
      if (item.rarity !== "magic") return "Needs a magic item";
      if (affixes.length !== 2) return "Magic item must have two affixes";
      if (kind && canAdd(item, kind)) return canAdd(item, kind);
      if (!kind && canAdd(item)) return canAdd(item);
      return null;
    case "exalt": {
      if (item.rarity !== "rare") return "Needs a rare item";
      if (unrevealedMod(item)) return "Reveal desecrated modifier first";
      const dual = omens.some((o) => o.id === "greater_exaltation");
      if (kind) {
        if (openSlots(item, kind) < (dual ? 2 : 1)) return canAdd(item, kind) ?? "Not enough slots for omen";
      } else if (openSlots(item, "prefix") + openSlots(item, "suffix") < (dual ? 2 : 1)) {
        return "No free affix slots";
      }
      if (omens.some((o) => o.id === "catalysing") && !(item.catalystQuality && item.catalystTag)) {
        return "Catalysing exalt needs catalyst quality on the item";
      }
      return null;
    }
    case "chaos":
      if (item.rarity !== "rare") return "Needs a rare item";
      if (affixes.length === 0) return "No affixes to reroll";
      if (unrevealedMod(item)) return "Reveal desecrated modifier first";
      return null;
    case "annul":
      if (affixes.length === 0) return "No affixes to remove";
      if (item.rarity !== "magic" && item.rarity !== "rare") return "Needs a magic or rare item";
      if (omens.some((o) => o.id === "light") && !hasDesecrated(item)) return "Omen of Light needs a desecrated modifier";
      return null;
    case "alchemy":
      if (item.rarity !== "normal") return "Needs a normal item";
      return null;
    case "divine":
      if (affixes.length === 0) return "No affixes to reroll values";
      return null;
    case "desecrate": {
      if (item.rarity !== "rare") return "Needs a rare item";
      if (hasDesecrated(item)) return "Item already has a desecrated modifier";
      if (/jewel/i.test(item.itemClass) === false && openSlots(item, "prefix") + openSlots(item, "suffix") <= 0) {
        // Full rare: bone can replace a non-fractured line on the steered (or random) side.
        const side = kind;
        const sideMods = (side === "prefix" ? prefixes(item) : side === "suffix" ? suffixes(item) : affixes).filter((m) => !m.fractured);
        if (!sideMods.length) return "No removable affix for desecration";
      }
      return null;
    }
    case "reveal":
      if (!unrevealedMod(item)) return "No unrevealed desecrated modifier";
      return null;
    case "essence": {
      if (!opts.essenceFamilyId) return "Pick an essence modifier (target family)";
      // grade ≥ 3 = Perfect essence (rare: remove + add); else Lesser/Greater on magic.
      if (grade >= 3) {
        if (item.rarity !== "rare") return "Perfect essence needs a rare item";
        if (affixes.length === 0) return "No affixes to replace";
        if (unrevealedMod(item)) return "Reveal desecrated modifier first";
        return null;
      }
      if (item.rarity !== "magic") return "Lesser/Greater essence needs a magic item";
      return null;
    }
    case "catalyst": {
      if (!opts.catalystTag && !item.catalystTag) return "Pick a catalyst tag";
      const cls = item.itemClass.toLowerCase();
      if (!/ring|amulet|grasping/.test(cls) && !/ring|amulet/i.test(item.type)) {
        return "Catalysts apply to rings, amulets, or Grasping Mail";
      }
      return null;
    }
    default:
      return "Unknown currency";
  }
}

export function applyCurrency(
  pool: CraftPool,
  item: CraftItem,
  currency: CurrencyId,
  opts: ApplyOpts = {},
): ApplyResult {
  const grade = opts.grade ?? 1;
  const rng = opts.rng ?? defaultRng;
  const omens = opts.omens ?? [];
  const reason = canUse(currency, item, {
    grade,
    omens,
    essenceFamilyId: opts.essenceFamilyId,
    catalystTag: opts.catalystTag,
  });
  if (reason) return { ok: false, reason };
  if (currency === "essence" && opts.essenceFamilyId && !pool.families.some((f) => f.id === opts.essenceFamilyId)) {
    return { ok: false, reason: "Essence family not in this base's pool" };
  }

  const info = gradeInfo(currency, grade);
  let minLevel = info.minLevel;
  const kind = steeredKind(omens, currency === "desecrate" ? "desecrate" : undefined);
  const { used: omensUsed } = consumeSteering(omens, currency);
  const spent = [{ id: currency, name: info.marketName, grade }];

  let next = cloneItem(item);

  switch (currency) {
    case "transmute": {
      next.rarity = "magic";
      const rolled = rollAdd(pool, next, { kind, minLevel }, rng);
      if (!rolled) return { ok: false, reason: "Affix pool is empty" };
      next = rolled;
      break;
    }
    case "augment": {
      const rolled = rollAdd(pool, next, { kind, minLevel }, rng);
      if (!rolled) return { ok: false, reason: "Affix pool is empty" };
      next = rolled;
      break;
    }
    case "regal": {
      next.rarity = "rare";
      const rolled = rollAdd(pool, next, { kind, minLevel }, rng);
      if (!rolled) return { ok: false, reason: "Affix pool is empty" };
      next = rolled;
      break;
    }
    case "exalt": {
      const dual = omens.some((o) => o.id === "greater_exaltation");
      const catalyse = omens.some((o) => o.id === "catalysing");
      const boostTag = catalyse ? next.catalystTag : undefined;
      const boostMult = catalyse ? catalystWeightMult(next.catalystQuality ?? 0) : 1;
      const times = dual ? 2 : 1;
      for (let i = 0; i < times; i++) {
        const rolled = rollAdd(pool, next, { kind, minLevel, boostTag, boostMult }, rng);
        if (!rolled) {
          if (i === 0) return { ok: false, reason: "Affix pool is empty" };
          break;
        }
        next = rolled;
      }
      if (catalyse) {
        next.catalystQuality = 0;
        next.catalystTag = undefined;
      }
      break;
    }
    case "chaos": {
      const fractured = affixMods(next).filter((m) => m.fractured);
      const count = Math.max(affixMods(next).length, fractured.length);
      next.mods = next.mods.filter((m) => m.kind !== "prefix" && m.kind !== "suffix");
      for (const f of fractured) next.mods.push({ ...f });
      let guard = 0;
      while (affixMods(next).length < count && guard++ < 20) {
        const rolled = rollAdd(pool, next, { minLevel }, rng);
        if (!rolled) break;
        next = rolled;
      }
      break;
    }
    case "annul": {
      let removable = affixMods(next).filter((m) => !m.fractured);
      if (omens.some((o) => o.id === "light")) {
        removable = removable.filter((m) => m.desecrated);
      }
      if (!removable.length) return { ok: false, reason: "No removable affixes" };
      let target = removable[Math.floor(rng() * removable.length)]!;
      if (omens.some((o) => o.id === "whittling") && !omens.some((o) => o.id === "light")) {
        target = removable.reduce((a, b) => ((a.level ?? 99) <= (b.level ?? 99) ? a : b));
      }
      next = removeMod(next, target);
      if (affixMods(next).length === 0) next.rarity = "normal";
      break;
    }
    case "alchemy": {
      next.rarity = "rare";
      for (let i = 0; i < 4; i++) {
        const rolled = rollAdd(pool, next, { kind: i === 0 ? kind : undefined, minLevel }, rng);
        if (!rolled) break;
        next = rolled;
      }
      break;
    }
    case "divine": {
      next.mods = next.mods.map((m) => {
        if (m.kind !== "prefix" && m.kind !== "suffix") return m;
        if (m.fractured) return m;
        const fam = pool.families.find((f) => f.id === m.familyId);
        const tier = fam?.tiers.find((t) => t.id === m.modId) ?? fam?.tiers.find((t) => t.level === m.level);
        if (!tier) return m;
        return { ...m, text: rollValues(tier.lines[0] ?? m.text, rng) };
      });
      break;
    }
    case "desecrate": {
      const ancient = grade >= 2;
      spent[0] = { id: "desecrate", name: boneMarketName(item.itemClass || item.type, ancient), grade };
      minLevel = ancient ? 40 : 1;
      let side = kind;
      if (!side) {
        const openP = openSlots(next, "prefix");
        const openS = openSlots(next, "suffix");
        if (openP > 0 && openS > 0) side = rng() < 0.5 ? "prefix" : "suffix";
        else if (openP > 0) side = "prefix";
        else if (openS > 0) side = "suffix";
        else {
          // Replace a random non-fractured affix.
          const rem = affixMods(next).filter((m) => !m.fractured);
          if (!rem.length) return { ok: false, reason: "No removable affix for desecration" };
          const victim = rem[Math.floor(rng() * rem.length)]!;
          side = victim.kind;
          next = removeMod(next, victim);
        }
      } else if (openSlots(next, side) <= 0) {
        const rem = (side === "prefix" ? prefixes(next) : suffixes(next)).filter((m) => !m.fractured);
        if (!rem.length) return { ok: false, reason: `No removable ${side} for desecration` };
        next = removeMod(next, rem[Math.floor(rng() * rem.length)]!);
      }
      next.mods.push({
        kind: side,
        text: "Desecrated Modifier",
        desecrated: true,
        unrevealed: true,
        group: "__desecrated__",
        familyId: "__desecrated__",
        level: minLevel,
      });
      // Stash bone min level on the placeholder via level field for reveal.
      break;
    }
    case "reveal": {
      const hidden = unrevealedMod(next);
      if (!hidden) return { ok: false, reason: "No unrevealed desecrated modifier" };
      const side = hidden.kind;
      const boneMin = hidden.level ?? 1;
      spent[0] = { id: "reveal", name: "Well of Souls", grade: 1 };

      if (opts.revealPick) {
        const pick = opts.revealPick;
        const fam = pool.families.find((f) => f.id === pick.familyId);
        const tier = fam?.tiers.find((t) => t.id === pick.tierId);
        if (!fam || !tier) return { ok: false, reason: "Invalid reveal choice" };
        next = removeMod(next, hidden);
        const added = addMod(next, fam, tier);
        const last = added.mods[added.mods.length - 1]!;
        last.desecrated = true;
        last.unrevealed = false;
        next = added;
        break;
      }

      const choices = pickRevealChoices(pool, next, side, boneMin, rng, 3);
      if (!choices.length) return { ok: false, reason: "No reveal options available" };
      const canReroll = omens.some((o) => o.id === "abyssal_echoes");
      if (opts.rerollReveal && canReroll) {
        const again = pickRevealChoices(pool, next, side, boneMin, rng, 3);
        return {
          ok: true,
          item: next,
          spent,
          omensUsed: [...omensUsed, "abyssal_echoes"],
          revealChoices: again.length ? again : choices,
          canRerollReveal: false,
          note: "Rerolled reveal options",
        };
      }
      return {
        ok: true,
        item: next,
        spent: [], // no spend until pick is confirmed
        omensUsed: [],
        revealChoices: choices,
        canRerollReveal: canReroll,
        note: "Pick a revealed modifier",
      };
    }
    case "essence": {
      const familyId = opts.essenceFamilyId!;
      const hit = essenceTier(pool, familyId, next);
      if (!hit) return { ok: false, reason: "Essence modifier cannot roll on this item" };
      // Same-family block
      if (affixMods(next).some((m) => m.familyId === familyId || m.group === hit.fam.group)) {
        return { ok: false, reason: "Item already has that modifier family" };
      }
      const perfect = grade >= 3;
      if (perfect) {
        let removable = affixMods(next).filter((m) => !m.fractured && !m.unrevealed);
        const cryS = omens.some((o) => o.id === "crystallisation_sinistral");
        const cryD = omens.some((o) => o.id === "crystallisation_dextral");
        if (cryS && !cryD) removable = removable.filter((m) => m.kind === "prefix");
        if (cryD && !cryS) removable = removable.filter((m) => m.kind === "suffix");
        // When the essence side is full, removal must free that side.
        if (openSlots(next, hit.fam.kind) <= 0) {
          removable = removable.filter((m) => m.kind === hit.fam.kind);
        }
        if (!removable.length) return { ok: false, reason: "No affix to remove for Perfect essence" };
        next = removeMod(next, removable[Math.floor(rng() * removable.length)]!);
      } else {
        next.rarity = "rare";
      }
      if (openSlots(next, hit.fam.kind) <= 0) return { ok: false, reason: "No free slot for essence modifier" };
      next = addMod(next, hit.fam, hit.tier);
      const last = next.mods[next.mods.length - 1]!;
      last.crafted = true;
      spent[0] = { id: "essence", name: info.marketName, grade };
      break;
    }
    case "catalyst": {
      const tag = opts.catalystTag ?? next.catalystTag;
      if (!tag) return { ok: false, reason: "Pick a catalyst tag" };
      const amount = opts.catalystAmount ?? 20;
      next.catalystTag = tag;
      next.catalystQuality = Math.min(100, (next.catalystQuality ?? 0) + amount);
      spent[0] = {
        id: "catalyst",
        name: `${tag} catalyst`,
        grade: 1,
      };
      break;
    }
  }

  return { ok: true, item: next, spent, omensUsed };
}

/** Replace `(min-max)` or bare numbers with a fresh roll inside the range. */
export function rollValues(line: string, rng: Rng = defaultRng): string {
  return line.replace(/\((\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)\)/g, (_, a, b) => {
    const lo = Number(a);
    const hi = Number(b);
    const v = lo + rng() * (hi - lo);
    return Number.isInteger(lo) && Number.isInteger(hi) ? String(Math.round(v)) : v.toFixed(1);
  });
}

export function resetToBase(pool: CraftPool, itemLevel: number): CraftItem {
  return blankItem(pool, itemLevel);
}

export function toggleOmen(omens: ActiveOmen[], id: OmenId): ActiveOmen[] {
  if (omens.some((o) => o.id === id)) return omens.filter((o) => o.id !== id);
  let next = [...omens, { id }];
  const drop: [OmenId, OmenId][] = [
    ["sinistral", "dextral"],
    ["necromancy_sinistral", "necromancy_dextral"],
    ["crystallisation_sinistral", "crystallisation_dextral"],
  ];
  for (const [a, b] of drop) {
    if (id === a) next = next.filter((o) => o.id !== b);
    if (id === b) next = next.filter((o) => o.id !== a);
  }
  const seen = new Set<OmenId>();
  return next.filter((o) => {
    if (seen.has(o.id)) return false;
    seen.add(o.id);
    return true;
  });
}

/** Auto-pick the reveal choice that best matches targets (for batch scripts). */
export function autoPickReveal(choices: RevealChoice[], targets: { familyId: string; minLevel?: number }[]): RevealChoice {
  for (const t of targets) {
    const hit = choices.find((c) => c.familyId === t.familyId && (t.minLevel == null || c.level >= t.minLevel));
    if (hit) return hit;
  }
  return choices.reduce((a, b) => (a.level >= b.level ? a : b));
}

export { prefixes, suffixes, affixMods, openSlots, remainingPool, hasDesecrated, unrevealedMod };
