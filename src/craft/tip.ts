import type { TipLine } from "../editor/PobTip";
import type { CraftItem, CraftMod, Rarity } from "./types";

const RARITY_HEX: Record<Rarity, string> = {
  normal: "C8C8C8",
  magic: "8888FF",
  rare: "FFFF77",
  unique: "AF6025",
};

const EXPLICIT = "8888FF";
const IMPLICIT = "60A0FF";
const FRACTURED = "F0A070";
const DESECRATED = "A080FF";
const CRAFTED = "B060FF";
const UNREVEALED = "E060E0";
const WHITE = "FFFFFF";
const CORRUPT = "D04040";

const tint = (hex: string, text: string) => `^x${hex}${text}`;

function modHex(m: CraftMod): string {
  if (m.unrevealed) return UNREVEALED;
  if (m.fractured) return FRACTURED;
  if (m.crafted) return CRAFTED;
  if (m.desecrated) return DESECRATED;
  return EXPLICIT;
}

function modText(m: CraftMod, label: (en: string) => string): string {
  if (m.unrevealed) return "????";
  return label(m.text);
}

export type CraftTipLabels = {
  /** Full property lines already localised (item level, quality, …). */
  properties?: string[];
  corrupted?: string;
  destroyed?: string;
};

/** Craft item as ItemCard / TipLines: rarity-coloured title, implicits, explicits, corrupted. */
export function craftTipLines(
  item: CraftItem,
  label: (en: string) => string = (s) => s,
  status: CraftTipLabels = {},
): TipLine[] {
  const lines: TipLine[] = [];
  const nameColor = RARITY_HEX[item.rarity] ?? RARITY_HEX.normal;
  const name = label(item.name || item.base);
  const base = label(item.base);
  lines.push({ text: tint(nameColor, name), size: 20 });
  if (base && base !== name) lines.push({ text: tint(nameColor, base), size: 16 });

  const props = status.properties?.length
    ? status.properties
    : [
        ...(item.type ? [label(item.type)] : []),
        `Item Level: ${item.itemLevel}`,
        ...((item.catalystQuality ?? 0) > 0 ? [`Quality: +${item.catalystQuality}%`] : []),
      ];
  if (props.length) {
    lines.push({ sep: true });
    for (const p of props) lines.push({ text: tint(WHITE, p) });
  }

  if (item.implicits.length) {
    lines.push({ sep: true });
    for (const line of item.implicits) lines.push({ text: tint(IMPLICIT, label(line)) });
  }

  const mods = item.mods.filter((m) => m.kind === "prefix" || m.kind === "suffix");
  if (mods.length) {
    lines.push({ sep: true });
    for (const m of mods) lines.push({ text: tint(modHex(m), modText(m, label)) });
  }

  if (item.corrupted) {
    lines.push({ sep: true });
    lines.push({ text: tint(CORRUPT, status.corrupted ?? "Corrupted") });
  }
  if (item.destroyed) {
    lines.push({ sep: true });
    lines.push({ text: tint(CORRUPT, status.destroyed ?? "Destroyed") });
  }
  return lines;
}

