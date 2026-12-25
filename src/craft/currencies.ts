import { language } from "../editor/i18n";
import type { CurrencyDef, CurrencyId, OmenId, OrbGrade } from "./types";

/** English market names → 流放编年史 / tencent-poe2 简体（UI 显示；计价仍用英文 marketName）. */
const MARKET_ZH: Record<string, string> = {
  "Orb of Transmutation": "蜕变石",
  "Greater Orb of Transmutation": "高级蜕变石",
  "Perfect Orb of Transmutation": "完美蜕变石",
  "Orb of Augmentation": "增幅石",
  "Greater Orb of Augmentation": "高级增幅石",
  "Perfect Orb of Augmentation": "完美增幅石",
  "Regal Orb": "富豪石",
  "Greater Regal Orb": "高级富豪石",
  "Perfect Regal Orb": "完美富豪石",
  "Exalted Orb": "崇高石",
  "Greater Exalted Orb": "高级崇高石",
  "Perfect Exalted Orb": "完美崇高石",
  "Chaos Orb": "混沌石",
  "Greater Chaos Orb": "高级混沌石",
  "Perfect Chaos Orb": "完美混沌石",
  "Orb of Annulment": "剥离石",
  "Orb of Alchemy": "点金石",
  "Divine Orb": "神圣石",
  "Vaal Orb": "瓦尔宝珠",
  "Orb of Chance": "机会石",
  "Preserved Rib": "遗存肋骨",
  "Ancient Rib": "远古肋骨",
  "Preserved Jawbone": "遗存颚骨",
  "Ancient Jawbone": "远古颚骨",
  "Preserved Collarbone": "遗存锁骨",
  "Ancient Collarbone": "远古锁骨",
  "Preserved Cranium": "遗存头骨",
  "Ancient Cranium": "远古头骨",
  "Well of Souls": "灵魂深井",
  "Lesser Essence": "次级精华",
  "Greater Essence": "强效精华",
  "Perfect Essence": "完美精华",
  Essence: "精华",
  Catalyst: "催化剂",
  "Flesh Catalyst": "血肉催化剂",
  "Neural Catalyst": "神经催化剂",
  "Xoph's Catalyst": "索伏催化剂",
  "Tul's Catalyst": "托沃催化剂",
  "Esh's Catalyst": "艾许催化剂",
  "Uul-Netol's Catalyst": "乌尔尼多催化剂",
  "Chayula's Catalyst": "夏乌拉催化剂",
  "Reaver Catalyst": "袭击催化剂",
  "Carapace Catalyst": "甲壳催化剂",
  "Skittering Catalyst": "飞掠催化剂",
  "Adaptive Catalyst": "应变催化剂",
  "Sibilant Catalyst": "嘶语催化剂",
  "Omen of Sinistral Exaltation": "左旋崇高预兆",
  "Omen of Dextral Exaltation": "右旋崇高预兆",
  "Omen of Greater Exaltation": "强效崇高预兆",
  "Omen of Whittling": "消减预兆",
  "Omen of Sinistral Necromancy": "左旋死灵预兆",
  "Omen of Dextral Necromancy": "右旋死灵预兆",
  "Omen of Abyssal Echoes": "深渊回响预兆",
  "Omen of Light": "光明预兆",
  "Omen of Catalysing Exaltation": "催化崇高预兆",
  "Omen of Sinistral Crystallisation": "左旋结晶预兆",
  "Omen of Dextral Crystallisation": "右旋结晶预兆",
  "Omen of the Sovereign": "至高预兆",
  "Omen of the Liege": "领主预兆",
  "Omen of the Blackblooded": "黑血预兆",
  "Omen of Corruption": "腐化预兆",
  "Omen of Chance": "机遇预兆",
  "Omen of the Ancients": "远古预兆",
};

/** Market English name in the UI language (zh → 编年史简体). */
export function marketLabel(english: string): string {
  if (!language()?.startsWith("zh")) return english;
  return MARKET_ZH[english] ?? english;
}

/** Currencies. Greater/Perfect raise min mod level (PoE2 orb grades). */
export const CURRENCIES: CurrencyDef[] = [
  {
    id: "transmute",
    marketName: "Orb of Transmutation",
    grades: [
      { grade: 1, marketName: "Orb of Transmutation", minLevel: 1 },
      { grade: 2, marketName: "Greater Orb of Transmutation", minLevel: 44 },
      { grade: 3, marketName: "Perfect Orb of Transmutation", minLevel: 70 },
    ],
  },
  {
    id: "augment",
    marketName: "Orb of Augmentation",
    grades: [
      { grade: 1, marketName: "Orb of Augmentation", minLevel: 1 },
      { grade: 2, marketName: "Greater Orb of Augmentation", minLevel: 44 },
      { grade: 3, marketName: "Perfect Orb of Augmentation", minLevel: 70 },
    ],
  },
  {
    id: "regal",
    marketName: "Regal Orb",
    grades: [
      { grade: 1, marketName: "Regal Orb", minLevel: 1 },
      { grade: 2, marketName: "Greater Regal Orb", minLevel: 35 },
      { grade: 3, marketName: "Perfect Regal Orb", minLevel: 50 },
    ],
  },
  {
    id: "exalt",
    marketName: "Exalted Orb",
    grades: [
      { grade: 1, marketName: "Exalted Orb", minLevel: 1 },
      { grade: 2, marketName: "Greater Exalted Orb", minLevel: 35 },
      { grade: 3, marketName: "Perfect Exalted Orb", minLevel: 50 },
    ],
  },
  {
    id: "chaos",
    marketName: "Chaos Orb",
    grades: [
      { grade: 1, marketName: "Chaos Orb", minLevel: 1 },
      { grade: 2, marketName: "Greater Chaos Orb", minLevel: 35 },
      { grade: 3, marketName: "Perfect Chaos Orb", minLevel: 50 },
    ],
  },
  {
    id: "annul",
    marketName: "Orb of Annulment",
    grades: [{ grade: 1, marketName: "Orb of Annulment", minLevel: 1 }],
  },
  {
    id: "alchemy",
    marketName: "Orb of Alchemy",
    grades: [{ grade: 1, marketName: "Orb of Alchemy", minLevel: 1 }],
  },
  {
    id: "divine",
    marketName: "Divine Orb",
    grades: [{ grade: 1, marketName: "Divine Orb", minLevel: 1 }],
  },
  {
    id: "desecrate",
    marketName: "Preserved Rib",
    grades: [
      { grade: 1, marketName: "Preserved Rib", minLevel: 1 },
      { grade: 2, marketName: "Ancient Rib", minLevel: 40 },
    ],
  },
  {
    id: "reveal",
    marketName: "Well of Souls",
    grades: [{ grade: 1, marketName: "Well of Souls", minLevel: 1 }],
  },
  {
    id: "essence",
    marketName: "Essence",
    grades: [
      { grade: 1, marketName: "Lesser Essence", minLevel: 1 },
      { grade: 2, marketName: "Greater Essence", minLevel: 1 },
      { grade: 3, marketName: "Perfect Essence", minLevel: 1 },
    ],
  },
  {
    id: "catalyst",
    marketName: "Catalyst",
    grades: [{ grade: 1, marketName: "Catalyst", minLevel: 1 }],
  },
  {
    id: "vaal",
    marketName: "Vaal Orb",
    grades: [{ grade: 1, marketName: "Vaal Orb", minLevel: 1 }],
  },
  {
    id: "chance",
    marketName: "Orb of Chance",
    grades: [{ grade: 1, marketName: "Orb of Chance", minLevel: 1 }],
  },
];

/** Still out of scope. */
export const UNIMPLEMENTED_LABELS: { id: string; label: string; reason: string }[] = [
  { id: "poster", label: "Share poster", reason: "Not simulated yet" },
];

/** Catalyst quality tags (Breach jewellery / Grasping Mail). */
export const CATALYST_TAGS: { id: string; label: string; marketName: string }[] = [
  { id: "life", label: "Life", marketName: "Flesh Catalyst" },
  { id: "mana", label: "Mana", marketName: "Neural Catalyst" },
  { id: "fire", label: "Fire", marketName: "Xoph's Catalyst" },
  { id: "cold", label: "Cold", marketName: "Tul's Catalyst" },
  { id: "lightning", label: "Lightning", marketName: "Esh's Catalyst" },
  { id: "physical", label: "Physical", marketName: "Uul-Netol's Catalyst" },
  { id: "chaos", label: "Chaos", marketName: "Chayula's Catalyst" },
  { id: "attack", label: "Attack", marketName: "Reaver Catalyst" },
  { id: "caster", label: "Caster", marketName: "Carapace Catalyst" },
  { id: "speed", label: "Speed", marketName: "Skittering Catalyst" },
  { id: "attribute", label: "Attributes", marketName: "Adaptive Catalyst" },
  { id: "defence", label: "Defences", marketName: "Sibilant Catalyst" },
];

export const OMENS: { id: OmenId; marketName: string; label: string; steers: CurrencyId[] }[] = [
  { id: "sinistral", marketName: "Omen of Sinistral Exaltation", label: "Force prefix", steers: ["exalt", "regal", "augment", "transmute", "alchemy"] },
  { id: "dextral", marketName: "Omen of Dextral Exaltation", label: "Force suffix", steers: ["exalt", "regal", "augment", "transmute", "alchemy"] },
  { id: "greater_exaltation", marketName: "Omen of Greater Exaltation", label: "Exalt adds two", steers: ["exalt"] },
  { id: "whittling", marketName: "Omen of Whittling", label: "Annul lowest level", steers: ["annul"] },
  { id: "necromancy_sinistral", marketName: "Omen of Sinistral Necromancy", label: "Desecrate prefix", steers: ["desecrate"] },
  { id: "necromancy_dextral", marketName: "Omen of Dextral Necromancy", label: "Desecrate suffix", steers: ["desecrate"] },
  { id: "abyssal_echoes", marketName: "Omen of Abyssal Echoes", label: "Reroll reveal once", steers: ["reveal"] },
  { id: "light", marketName: "Omen of Light", label: "Annul desecrated only", steers: ["annul"] },
  { id: "catalysing", marketName: "Omen of Catalysing Exaltation", label: "Catalyst exalt", steers: ["exalt"] },
  { id: "crystallisation_sinistral", marketName: "Omen of Sinistral Crystallisation", label: "Essence remove prefix", steers: ["essence"] },
  { id: "crystallisation_dextral", marketName: "Omen of Dextral Crystallisation", label: "Essence remove suffix", steers: ["essence"] },
  { id: "sovereign", marketName: "Omen of the Sovereign", label: "Ulaman only", steers: ["desecrate"] },
  { id: "liege", marketName: "Omen of the Liege", label: "Amanamu only", steers: ["desecrate"] },
  { id: "blackblooded", marketName: "Omen of the Blackblooded", label: "Kurgal only", steers: ["desecrate"] },
  { id: "corruption", marketName: "Omen of Corruption", label: "Vaal always changes", steers: ["vaal"] },
  { id: "chance_safe", marketName: "Omen of Chance", label: "Chance never destroys", steers: ["chance"] },
  { id: "ancients", marketName: "Omen of the Ancients", label: "Chance → class unique", steers: ["chance"] },
];

export function lordFromOmens(omens: { id: OmenId }[]): import("./types").AbyssLord | undefined {
  const ids = new Set(omens.map((o) => o.id));
  if (ids.has("sovereign")) return "ulaman";
  if (ids.has("liege")) return "amanamu";
  if (ids.has("blackblooded")) return "kurgal";
  return undefined;
}

/** Market English name for the abyssal bone matching this item class. */
export function boneMarketName(itemClass: string, ancient: boolean): string {
  const c = itemClass.toLowerCase();
  let bone = "Rib";
  if (/jewel/.test(c)) bone = "Cranium";
  else if (/amulet|ring|belt/.test(c)) bone = "Collarbone";
  else if (/weapon|sword|axe|mace|bow|wand|staff|claw|dagger|spear|flail|crossbow|quiver|sceptre/.test(c)) bone = "Jawbone";
  else if (/armour|helmet|glove|boot|body|shield|buckler|focus|targe/.test(c)) bone = "Rib";
  return `${ancient ? "Ancient" : "Preserved"} ${bone}`;
}

export function currencyDef(id: CurrencyId): CurrencyDef {
  return CURRENCIES.find((c) => c.id === id)!;
}

export function gradeInfo(id: CurrencyId, grade: OrbGrade = 1) {
  const def = currencyDef(id);
  return def.grades?.find((g) => g.grade === grade) ?? def.grades?.[0] ?? { grade: 1 as OrbGrade, marketName: def.marketName, minLevel: 1 };
}

export function omenDef(id: OmenId) {
  return OMENS.find((o) => o.id === id)!;
}

export function catalystDef(tag: string) {
  return CATALYST_TAGS.find((c) => c.id === tag);
}
