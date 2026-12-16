// An item as Path of Building stores it (`Item:BuildRaw`: Rarity uppercase, no Item Class, no `--------`, Unique ID /
// Implicits / {crafted} tags) turned into the game's copy text so `parseItem` and the price check's search can read it.
// No NSH in it (`bun test src/pricecheck/core`).
import { type CopiedItem, parseItem } from "./item";

/** POB's `item.type` (often singular: "Ring") as the game's Item Class ("Rings"), when they differ. */
const ITEM_CLASS: Record<string, string> = {
  Ring: "Rings",
  Amulet: "Amulets",
  Belt: "Belts",
  "Body Armour": "Body Armours",
  Helmet: "Helmets",
  Boots: "Boots",
  Boot: "Boots",
  Gloves: "Gloves",
  Shield: "Shields",
  Quiver: "Quivers",
  Claw: "Claws",
  Dagger: "Daggers",
  "Rune Dagger": "Rune Daggers",
  "One Hand Sword": "One Hand Swords",
  "Thrusting One Hand Sword": "Thrusting One Hand Swords",
  "One Hand Axe": "One Hand Axes",
  "One Hand Mace": "One Hand Maces",
  Sceptre: "Sceptres",
  Wand: "Wands",
  Bow: "Bows",
  Staff: "Staves",
  Warstaff: "Warstaves",
  "Two Hand Sword": "Two Hand Swords",
  "Two Hand Axe": "Two Hand Axes",
  "Two Hand Mace": "Two Hand Maces",
  Jewel: "Jewels",
  "Abyss Jewel": "Abyss Jewels",
  "Skill Gem": "Skill Gems",
  "Support Gem": "Support Gems",
  Flask: "Life Flasks",
};

const SKIP = /^(Unique ID:|LevelReq:|Prefix:|Suffix:|Catalyst|Variant:|Selected Variant:|Has Alt Variant|Armour:|Evasion:|Energy Shield:|Ward:)/;

/** Title-cases POB's rarity ("UNIQUE" → "Unique"). */
const titleRarity = (r: string) => r.replace(/\w+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());

/** A mod line with POB's `{tag}` prefixes dropped: crafted / fractured / enchant kept as the game's trailing mark. */
function modLine(line: string): string {
  const tags: string[] = [];
  let rest = line;
  while (rest.startsWith("{")) {
    const end = rest.indexOf("}");
    if (end < 0) break;
    tags.push(rest.slice(1, end));
    rest = rest.slice(end + 1);
  }
  const marks = ["crafted", "fractured", "enchant"].filter((m) => tags.some((t) => t === m || t.startsWith(`${m}:`)));
  return marks.length ? `${rest} (${marks.join(", ")})` : rest;
}

/** POB's raw text of an item as the game would copy it (Item Class, Title-case rarity, separators, mods only). */
export function pobToGameText(raw: string, type?: string): string {
  const lines = raw
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !SKIP.test(l));
  const rarityAt = lines.findIndex((l) => /^Rarity\s*[:：]/i.test(l));
  if (rarityAt < 0) return raw;
  const rarityLine = lines[rarityAt].replace(/^(Rarity\s*[:：]\s*)(.*)$/i, (_, p, r) => `${p}${titleRarity(r)}`);
  const itemClass = (type && (ITEM_CLASS[type] || type)) || "Miscellaneous";
  const head: string[] = [`Item Class: ${itemClass}`, rarityLine];
  // name / base (and a magic's single name): until a property or Implicits / Corrupted
  let i = rarityAt + 1;
  for (; i < lines.length; i++) {
    const l = lines[i];
    if (/^(Item Level|Quality|Sockets|Implicits|Corrupted|Mirrored|Unidentified|Fractured Item|Split|Synthesised Item)\b/i.test(l)) break;
    if (/^(Shaper|Elder|Crusader|Redeemer|Hunter|Warlord) Item$/i.test(l)) break;
    if (/^[\{\+]/.test(l) || /^(Adds |Regenerate |Reflects |Triggers |Grants |Socketed )/i.test(l)) break;
    // a rolled mod without a leading + (e.g. "20% increased…") after the name block
    if (i > rarityAt + 2 && /^\d/.test(l)) break;
    head.push(l);
  }
  const props: string[] = [];
  let implicitsLeft = 0;
  const implicits: string[] = [];
  const explicits: string[] = [];
  const flags: string[] = [];
  for (; i < lines.length; i++) {
    const l = lines[i];
    const imp = /^Implicits:\s*(\d+)/i.exec(l);
    if (imp) {
      implicitsLeft = Number(imp[1]);
      continue;
    }
    if (/^(Item Level|Quality|Sockets)\b/i.test(l)) {
      props.push(l);
      continue;
    }
    if (/^(Corrupted|Mirrored|Unidentified|Fractured Item|Split|Synthesised Item)$/i.test(l) || /^(Shaper|Elder|Crusader|Redeemer|Hunter|Warlord) Item$/i.test(l)) {
      flags.push(l);
      continue;
    }
    const mod = modLine(l);
    if (implicitsLeft > 0) {
      implicits.push(mod);
      implicitsLeft--;
    } else {
      explicits.push(mod);
    }
  }
  const parts = [head.join("\n")];
  if (props.length) parts.push(props.join("\n"));
  if (implicits.length) parts.push(implicits.join("\n"));
  if (explicits.length) parts.push(explicits.join("\n"));
  if (flags.length) parts.push(flags.join("\n"));
  return parts.join("\n--------\n");
}

/** The item POB's raw text is, for the price check; null when it is not one. `type`: POB's `item.type`. */
export function parsePobItem(raw: string, type?: string): CopiedItem | null {
  return parseItem(pobToGameText(raw, type));
}
