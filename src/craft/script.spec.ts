import { test, expect } from "bun:test";
import { blankItem } from "./pool";
import { defaultFailChain, runScript } from "./script";
import type { CraftFamily, CraftPool } from "./types";

function pool(): CraftPool {
  const life: CraftFamily = {
    id: "prefix:life:1",
    kind: "prefix",
    group: "life",
    tiers: [
      { id: "life_t1", affix: "Life", level: 1, lines: ["+(40-49) to maximum Life"], weight: 1000, tags: ["life"] },
    ],
  };
  const res: CraftFamily = {
    id: "suffix:fireres:2",
    kind: "suffix",
    group: "fireres",
    tiers: [{ id: "fire_t1", affix: "Fire", level: 1, lines: ["+10% to Fire Resistance"], weight: 1000 }],
  };
  return {
    base: "Rusted Cuirass",
    type: "Body Armour",
    itemClass: "Body Armour",
    implicits: [],
    prefixMax: 3,
    suffixMax: 3,
    families: [life, res],
  };
}

test("runScript reports hit rate and cost percentiles for exalt until hit", () => {
  const p = pool();
  const item = {
    ...blankItem(p, 82),
    rarity: "rare" as const,
    mods: [{ kind: "suffix" as const, text: "fire", familyId: "suffix:fireres:2", group: "fireres", level: 1 }],
  };
  const book = new Map([["exalted orb", 1]]);
  const steps = defaultFailChain(item);
  const r = runScript(p, item, steps, [{ familyId: "prefix:life:1" }], book, { trials: 40, baseCost: 2, rng: () => 0.01 });
  expect(r.trials).toBe(40);
  expect(r.hitRate).toBeGreaterThan(0);
  expect(r.median).toBeGreaterThanOrEqual(2);
  expect(r.p90).toBeGreaterThanOrEqual(r.median);
  expect(r.good + r.semi + r.failed).toBe(40);
});

test("desecrate+reveal script can complete a trial", () => {
  const p = pool();
  const item = {
    ...blankItem(p, 82),
    rarity: "rare" as const,
    mods: [{ kind: "suffix" as const, text: "fire", familyId: "suffix:fireres:2", group: "fireres", level: 1 }],
  };
  const book = new Map([
    ["ancient rib", 5],
    ["omen of sinistral necromancy", 2],
    ["omen of abyssal echoes", 3],
  ]);
  const steps = [
    { currency: "desecrate" as const, grade: 2 as const, omens: ["necromancy_sinistral" as const], label: "bone" },
    { currency: "reveal" as const, omens: ["abyssal_echoes" as const], label: "reveal" },
  ];
  const r = runScript(p, item, steps, [{ familyId: "prefix:life:1" }], book, { trials: 20, rng: () => 0.2 });
  expect(r.trials).toBe(20);
  expect(r.samples.every((s) => s.steps >= 1)).toBe(true);
});

