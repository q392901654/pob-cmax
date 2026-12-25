import type { CraftItem } from "./types";

/** Item text Path of Building can parse back for a trial score. */
export function itemRaw(item: CraftItem): string {
  const lines = [`Rarity: ${item.rarity.toUpperCase()}`, item.name || item.base, item.base, `Item Level: ${item.itemLevel}`];
  if (item.implicits.length) {
    lines.push(`Implicits: ${item.implicits.length}`);
    lines.push(...item.implicits);
  }
  for (const m of item.mods) {
    if (m.kind !== "prefix" && m.kind !== "suffix") continue;
    const tag = m.crafted ? "{crafted}" : m.fractured ? "{fractured}" : "";
    lines.push(`${tag}${m.text}`);
  }
  return lines.join("\n");
}
