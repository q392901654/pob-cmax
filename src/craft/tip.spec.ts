import { expect, test } from "bun:test";
import { craftTipLines } from "./tip";
import type { CraftItem } from "./types";

const base = (): CraftItem => ({
  base: "Leather Cap",
  type: "Helmet",
  itemClass: "Helmet",
  itemLevel: 80,
  rarity: "rare",
  prefixMax: 3,
  suffixMax: 3,
  implicits: ["15% increased Fragment Effect"],
  mods: [
    { kind: "prefix", text: "+60 to maximum Energy Shield" },
    { kind: "suffix", text: "+44% to Fire Resistance", fractured: true },
    { kind: "prefix", text: "Desecrated Mod", desecrated: true },
    { kind: "suffix", text: "Hidden", unrevealed: true, desecrated: true },
    { kind: "prefix", text: "Crafted Life", crafted: true },
  ],
  unmatched: [],
  name: "Ancestral Tiara",
});

test("craft tip lines: rarity title, implicits, coloured mods, corrupted", () => {
  const lines = craftTipLines(base(), (s) => s, {
    properties: ["Helmet", "Item Level: 80"],
    corrupted: "Corrupted",
  });
  expect(lines).toEqual([
    { text: "^xFFFF77Ancestral Tiara", size: 20 },
    { text: "^xFFFF77Leather Cap", size: 16 },
    { sep: true },
    { text: "^xFFFFFFHelmet" },
    { text: "^xFFFFFFItem Level: 80" },
    { sep: true },
    { text: "^x60A0FF15% increased Fragment Effect" },
    { sep: true },
    { text: "^x8888FF+60 to maximum Energy Shield" },
    { text: "^xF0A070+44% to Fire Resistance" },
    { text: "^xA080FFDesecrated Mod" },
    { text: "^xE060E0????" },
    { text: "^xB060FFCrafted Life" },
  ]);

  const corrupted = craftTipLines({ ...base(), corrupted: true }, (s) => s, { corrupted: "已腐化" });
  expect(corrupted.at(-1)).toEqual({ text: "^xD04040已腐化" });
});
