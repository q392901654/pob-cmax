import { expect, test } from "bun:test";
import { bestTierByFamily, familySource, groupBySource } from "./sources";
import type { CraftFamily, PoolEntry } from "./types";

const fam = (partial: Partial<CraftFamily> & Pick<CraftFamily, "id" | "kind">): CraftFamily => ({
  group: partial.group ?? partial.id,
  tiers: partial.tiers ?? [{ id: "t1", affix: "a", level: 80, lines: ["Mod"], weight: 100 }],
  ...partial,
});

test("familySource: exclusive → abyss, else normal", () => {
  expect(familySource(fam({ id: "a", kind: "prefix" }))).toBe("normal");
  expect(familySource(fam({ id: "b", kind: "suffix", exclusive: true, lord: "ulaman" }))).toBe("abyss");
  expect(
    familySource(
      fam({
        id: "c",
        kind: "prefix",
        tiers: [{ id: "e1", affix: "e", level: 1, lines: ["E"], weight: 1, tags: ["essence_only"] }],
      }),
    ),
  ).toBe("essence");
});

test("groupBySource: prefix/suffix columns, empty sources omitted", () => {
  const entries: PoolEntry[] = [
    {
      family: fam({ id: "p1", kind: "prefix", tiers: [{ id: "a", affix: "", level: 80, lines: ["P high"], weight: 10 }] }),
      tier: { id: "a", affix: "", level: 80, lines: ["P high"], weight: 10 },
      weight: 10,
      chance: 0.5,
    },
    {
      family: fam({ id: "p1", kind: "prefix", tiers: [{ id: "a", affix: "", level: 80, lines: ["P high"], weight: 10 }] }),
      tier: { id: "b", affix: "", level: 40, lines: ["P low"], weight: 10 },
      weight: 10,
      chance: 0.5,
    },
    {
      family: fam({ id: "s1", kind: "suffix", exclusive: true }),
      tier: { id: "d", affix: "", level: 65, lines: ["Abyss"], weight: 5 },
      weight: 5,
      chance: 1,
    },
  ];
  const prefixes = groupBySource(entries, "prefix");
  expect(prefixes.map((g) => g.source)).toEqual(["normal"]);
  expect(prefixes[0]!.entries).toHaveLength(1);
  expect(prefixes[0]!.entries[0]!.tier.level).toBe(80);

  const suffixes = groupBySource(entries, "suffix");
  expect(suffixes.map((g) => g.source)).toEqual(["abyss"]);
});

test("bestTierByFamily keeps highest level", () => {
  const family = fam({
    id: "x",
    kind: "prefix",
    tiers: [
      { id: "hi", affix: "", level: 80, lines: ["hi"], weight: 1 },
      { id: "lo", affix: "", level: 20, lines: ["lo"], weight: 1 },
    ],
  });
  const best = bestTierByFamily([
    { family, tier: family.tiers[1]!, weight: 1, chance: 0.5 },
    { family, tier: family.tiers[0]!, weight: 1, chance: 0.5 },
  ]);
  expect(best).toHaveLength(1);
  expect(best[0]!.tier.id).toBe("hi");
});
