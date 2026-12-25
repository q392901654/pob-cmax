import { expect, test } from "bun:test";
import { blankItem, canSeedAffix, removeMod, seedAffix } from "./pool";
import type { CraftPool } from "./types";

const pool: CraftPool = {
  base: "Utility Belt",
  type: "Belt",
  itemClass: "Belt",
  prefixMax: 3,
  suffixMax: 3,
  implicits: [],
  families: [
    {
      id: "prefix:armour:1",
      kind: "prefix",
      group: "armour",
      sort: 1,
      tiers: [{ id: "t1", affix: "a", level: 1, lines: ["+(10-20) to Armour"], weight: 100 }],
    },
    {
      id: "suffix:res:1",
      kind: "suffix",
      group: "res",
      sort: 2,
      tiers: [{ id: "t2", affix: "b", level: 1, lines: ["+(10-20)% to Fire Resistance"], weight: 100 }],
    },
    {
      id: "prefix:life:1",
      kind: "prefix",
      group: "life",
      sort: 3,
      tiers: [{ id: "t3", affix: "c", level: 1, lines: ["+(10-20) to maximum Life"], weight: 100 }],
    },
  ],
};

test("seedAffix builds magic then rare from a blank base", () => {
  let item = blankItem(pool, 82);
  const [armour, res, life] = pool.families;
  item = seedAffix(item, armour, armour.tiers[0])!;
  expect(item.rarity).toBe("magic");
  expect(item.mods).toHaveLength(1);
  item = seedAffix(item, res, res.tiers[0])!;
  expect(item.rarity).toBe("magic");
  item = seedAffix(item, life, life.tiers[0])!;
  expect(item.rarity).toBe("rare");
  expect(canSeedAffix(item, armour, armour.tiers[0])).toBe("group");
  item = removeMod(item, item.mods[0]!);
  expect(item.mods).toHaveLength(2);
  expect(item.rarity).toBe("magic");
});
