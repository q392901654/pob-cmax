import { describe, expect, test } from "bun:test";
import { defaultFilters, searchOf, startMods } from "../price";
import { parsePobItem, pobToGameText } from "../pob";

const rare = `
Rarity: RARE
Wrath Band
Paua Ring
Item Level: 78
LevelReq: 57
Implicits: 1
+30 to maximum Mana
+55 to maximum Life
+38 to maximum Mana
+5% to all Elemental Resistances
+40% to Fire Resistance
+45% to Cold Resistance
{crafted}Adds 13 to 27 Chaos Damage to Attacks
`.trim();

const unique = `
Rarity: UNIQUE
Dying Sun
Ruby Flask
Item Level: 87
Quality: 0
LevelReq: 68
Implicits: 0
131% increased Charges per use
58% less Duration
18% increased Area of Effect during Flask Effect
Skills fire 2 additional Projectiles during Flask Effect
`.trim();

const ranged = `
Rarity: RARE
Doom Visor
Hubris Circlet
Item Level: 84
Quality: 20
Implicits: 1
+12% to Chaos Resistance
{range:0.5}+80 to maximum Life
{crafted}+30% to Fire Resistance
`.trim();

test("turns POB raw into game copy text with Item Class and separators", () => {
  const text = pobToGameText(rare, "Ring");
  expect(text).toContain("Item Class: Rings");
  expect(text).toContain("Rarity: Rare");
  expect(text).toContain("--------");
  expect(text).not.toContain("LevelReq:");
  expect(text).not.toContain("Implicits:");
  expect(text).toContain("Adds 13 to 27 Chaos Damage to Attacks (crafted)");
});

test("parses a POB rare for a trade search", () => {
  const item = parsePobItem(rare, "Ring")!;
  expect(item).toMatchObject({
    rarity: "rare",
    name: "Wrath Band",
    base: "Paua Ring",
    itemLevel: 78,
    category: "accessory.ring",
    language: "en",
  });
  expect(item.body).toContain("+30 to maximum Mana");
  expect(item.body).toContain("+55 to maximum Life");
  expect(item.body.some((l) => l.includes("(crafted)"))).toBe(true);
  const f = defaultFilters(item, startMods(item, [], [], { spread: 0 }));
  expect(searchOf(item, f).query).toMatchObject({ type: "Paua Ring" });
  expect(searchOf(item, f).query).not.toHaveProperty("name");
});

test("parses a POB unique by name and base", () => {
  const item = parsePobItem(unique, "Flask")!;
  expect(item).toMatchObject({ rarity: "unique", name: "Dying Sun", base: "Ruby Flask" });
  const f = defaultFilters(item, startMods(item, [], []));
  expect(searchOf(item, f).query).toMatchObject({ name: "Dying Sun", type: "Ruby Flask" });
});

test("strips range tags and keeps crafted marks", () => {
  const item = parsePobItem(ranged, "Helmet")!;
  expect(item.body).toContain("+12% to Chaos Resistance");
  expect(item.body).toContain("+80 to maximum Life");
  expect(item.body).toContain("+30% to Fire Resistance (crafted)");
  expect(item.body.some((l) => l.includes("{range"))).toBe(false);
});

describe("pobToGameText", () => {
  test("uses the type as Item Class when already plural", () => {
    expect(pobToGameText("Rarity: UNIQUE\nTabula Rasa\nSimple Robe", "Body Armours")).toContain("Item Class: Body Armours");
  });
});
