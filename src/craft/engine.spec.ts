import { test, expect } from "bun:test";
import { applyCurrency, autoPickReveal, canUse, toggleOmen } from "./engine";
import { blankItem, chanceForFamily, remainingPool, unrevealedMod } from "./pool";
import type { CraftFamily, CraftPool } from "./types";

function pool(): CraftPool {
  const life: CraftFamily = {
    id: "prefix:life:1",
    kind: "prefix",
    group: "life",
    tiers: [
      { id: "life_t1", affix: "Athena's", level: 80, lines: ["+(90-99) to maximum Life"], weight: 100, tags: ["life"] },
      { id: "life_t2", affix: "Lioneye's", level: 50, lines: ["+(70-79) to maximum Life"], weight: 400, tags: ["life"] },
      { id: "life_t3", affix: "Healthy", level: 1, lines: ["+(40-49) to maximum Life"], weight: 1000, tags: ["life"] },
    ],
  };
  const res: CraftFamily = {
    id: "suffix:fireres:2",
    kind: "suffix",
    group: "fireres",
    tiers: [
      { id: "fire_t1", affix: "of the Dragon", level: 60, lines: ["+(40-45)% to Fire Resistance"], weight: 200, tags: ["fire"] },
      { id: "fire_t2", affix: "of the Whelpling", level: 1, lines: ["+(10-15)% to Fire Resistance"], weight: 800, tags: ["fire"] },
    ],
  };
  const speed: CraftFamily = {
    id: "suffix:speed:3",
    kind: "suffix",
    group: "speed",
    tiers: [{ id: "speed_t1", affix: "of Speed", level: 1, lines: ["(10-15)% increased Attack Speed"], weight: 500, tags: ["speed"] }],
  };
  return {
    base: "Rusted Cuirass",
    type: "Body Armour",
    itemClass: "Body Armour",
    implicits: [],
    prefixMax: 3,
    suffixMax: 3,
    families: [life, res, speed],
  };
}

function rareOpen(p: CraftPool) {
  return {
    ...blankItem(p, 82),
    rarity: "rare" as const,
    mods: [{ kind: "suffix" as const, text: "speed", familyId: "suffix:speed:3", group: "speed", level: 1 }],
  };
}

test("transmute turns normal into magic with one affix", () => {
  const p = pool();
  const item = blankItem(p, 82);
  expect(canUse("transmute", item)).toBeNull();
  const r = applyCurrency(p, item, "transmute", { rng: () => 0 });
  expect(r.ok).toBe(true);
  if (!r.ok) return;
  expect(r.item.rarity).toBe("magic");
  expect(r.item.mods.filter((m) => m.kind === "prefix" || m.kind === "suffix")).toHaveLength(1);
});

test("augment is blocked when magic already has two affixes", () => {
  const p = pool();
  const item = {
    ...blankItem(p, 82),
    rarity: "magic" as const,
    mods: [
      { kind: "prefix" as const, text: "+45 to maximum Life", familyId: "prefix:life:1", group: "life", level: 1 },
      { kind: "suffix" as const, text: "+12% to Fire Resistance", familyId: "suffix:fireres:2", group: "fireres", level: 1 },
    ],
  };
  expect(canUse("augment", item)).toBe("Magic item must have exactly one affix");
});

test("item level and same group shrink the remaining pool", () => {
  const p = pool();
  const item = blankItem(p, 40);
  const all = remainingPool(p, item);
  expect(all.some((e) => e.tier.id === "life_t1")).toBe(false);
  expect(all.some((e) => e.tier.id === "life_t3")).toBe(true);

  const withLife = {
    ...item,
    rarity: "rare" as const,
    mods: [{ kind: "prefix" as const, text: "+45 Life", familyId: "prefix:life:1", group: "life", level: 1 }],
  };
  const rest = remainingPool(p, withLife);
  expect(rest.some((e) => e.family.group === "life")).toBe(false);
});

test("sinistral omen forces prefix pool for exalt odds", () => {
  const p = pool();
  const item = rareOpen(p);
  const both = remainingPool(p, item);
  const prefixOnly = remainingPool(p, item, { kind: "prefix" });
  const lifeBoth = chanceForFamily(both, "prefix:life:1");
  const lifePref = chanceForFamily(prefixOnly, "prefix:life:1");
  expect(lifePref).toBeGreaterThan(lifeBoth);
});

test("toggle omen drops the opposite steering omen", () => {
  let omens = toggleOmen([], "sinistral");
  expect(omens.map((o) => o.id)).toEqual(["sinistral"]);
  omens = toggleOmen(omens, "dextral");
  expect(omens.map((o) => o.id)).toEqual(["dextral"]);
  omens = toggleOmen([], "necromancy_sinistral");
  omens = toggleOmen(omens, "necromancy_dextral");
  expect(omens.map((o) => o.id)).toEqual(["necromancy_dextral"]);
});

test("desecrate adds unrevealed line; reveal offers three choices", () => {
  const p = pool();
  const item = rareOpen(p);
  const d = applyCurrency(p, item, "desecrate", {
    grade: 2,
    omens: [{ id: "necromancy_sinistral" }],
    rng: () => 0,
  });
  expect(d.ok).toBe(true);
  if (!d.ok) return;
  expect(unrevealedMod(d.item)).toBeTruthy();
  expect(d.item.mods.some((m) => m.kind === "prefix" && m.unrevealed)).toBe(true);

  const opened = applyCurrency(p, d.item, "reveal", { rng: () => 0.1 });
  expect(opened.ok).toBe(true);
  if (!opened.ok) return;
  expect(opened.revealChoices?.length).toBeGreaterThan(0);
  expect(opened.spent).toHaveLength(0);

  const pick = opened.revealChoices![0]!;
  const done = applyCurrency(p, d.item, "reveal", { revealPick: pick });
  expect(done.ok).toBe(true);
  if (!done.ok) return;
  expect(unrevealedMod(done.item)).toBeUndefined();
  expect(done.item.mods.some((m) => m.desecrated && m.familyId === pick.familyId)).toBe(true);
});

test("essence lesser upgrades magic; perfect replaces on rare", () => {
  const p = pool();
  const magic = {
    ...blankItem(p, 82),
    rarity: "magic" as const,
    mods: [{ kind: "suffix" as const, text: "speed", familyId: "suffix:speed:3", group: "speed", level: 1 }],
  };
  const up = applyCurrency(p, magic, "essence", { grade: 1, essenceFamilyId: "prefix:life:1", rng: () => 0 });
  expect(up.ok).toBe(true);
  if (!up.ok) return;
  expect(up.item.rarity).toBe("rare");
  expect(up.item.mods.some((m) => m.familyId === "prefix:life:1" && m.crafted)).toBe(true);

  const rare = rareOpen(p);
  rare.mods.push({ kind: "prefix" as const, text: "junk", familyId: "prefix:x", group: "junk", level: 1 });
  const perf = applyCurrency(p, rare, "essence", { grade: 3, essenceFamilyId: "prefix:life:1", rng: () => 0 });
  expect(perf.ok).toBe(true);
  if (!perf.ok) return;
  expect(perf.item.mods.some((m) => m.familyId === "prefix:life:1")).toBe(true);
});

test("catalyst + catalysing exalt boosts tagged weights", () => {
  const p = pool();
  const ring = {
    ...rareOpen(p),
    itemClass: "Ring",
    type: "Ring",
    base: "Iron Ring",
  };
  const c = applyCurrency(p, ring, "catalyst", { catalystTag: "life", catalystAmount: 20 });
  expect(c.ok).toBe(true);
  if (!c.ok) return;
  expect(c.item.catalystQuality).toBe(20);
  expect(c.item.catalystTag).toBe("life");

  const boosted = remainingPool(p, c.item, { boostTag: "life", boostMult: 5 });
  const plain = remainingPool(p, c.item);
  const lifeBoost = chanceForFamily(boosted, "prefix:life:1");
  const lifePlain = chanceForFamily(plain, "prefix:life:1");
  expect(lifeBoost).toBeGreaterThan(lifePlain);

  const ex = applyCurrency(p, c.item, "exalt", { omens: [{ id: "catalysing" }], rng: () => 0 });
  expect(ex.ok).toBe(true);
  if (!ex.ok) return;
  expect(ex.item.catalystQuality ?? 0).toBe(0);
});

test("autoPickReveal prefers a target family", () => {
  const choices = [
    { familyId: "a", tierId: "1", kind: "prefix" as const, text: "A", level: 10, weight: 1 },
    { familyId: "prefix:life:1", tierId: "2", kind: "prefix" as const, text: "Life", level: 50, weight: 1 },
  ];
  expect(autoPickReveal(choices, [{ familyId: "prefix:life:1" }]).familyId).toBe("prefix:life:1");
});

test("omen of light only annuls desecrated", () => {
  const p = pool();
  const item = {
    ...rareOpen(p),
    mods: [
      { kind: "prefix" as const, text: "life", familyId: "prefix:life:1", group: "life", level: 50 },
      { kind: "suffix" as const, text: "des", familyId: "suffix:x", group: "x", level: 1, desecrated: true },
    ],
  };
  const r = applyCurrency(p, item, "annul", { omens: [{ id: "light" }], rng: () => 0 });
  expect(r.ok).toBe(true);
  if (!r.ok) return;
  expect(r.item.mods.some((m) => m.desecrated)).toBe(false);
  expect(r.item.mods.some((m) => m.familyId === "prefix:life:1")).toBe(true);
});
