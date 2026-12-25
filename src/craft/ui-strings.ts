import { language } from "../editor/i18n";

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
  "Well of Souls": "灵魂深井",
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

export type CraftStrings = {
  poe1: string;
  hint: string;
  paste: string;
  load: string;
  base: string;
  ilvl: string;
  baseCost: string;
  clear: string;
  reset: string;
  pool: string;
  remaining: string;
  all: string;
  targets: string;
  history: string;
  none: string;
  cost: string;
  bases: string;
  good: string;
  semi: string;
  fail: string;
  plans: string;
  ai: string;
  ask: string;
  noAgent: string;
  unsim: string;
  noItem: string;
  omens: string;
  grade: string;
  blocked: string;
  unmatched: string;
  worth: string;
  estimate: string;
  desecrate: string;
  reveal: string;
  revealPick: string;
  rerollReveal: string;
  essence: string;
  catalyst: string;
  catalystTag: string;
  batch: string;
  batchRun: string;
  batchResult: string;
  scriptSteps: string;
  scriptAdd: string;
  scriptClear: string;
  scriptUntilHit: string;
  scriptFromPlan: string;
  exclusive: string;
  vaal: string;
  chance: string;
  corrupted: string;
  destroyed: string;
  rarityNormal: string;
  rarityMagic: string;
  rarityRare: string;
  rarityUnique: string;
  /** Mark pool row as craft goal. */
  markTarget: string;
  /** Put pool row on the item as a starting affix. */
  seedAffix: string;
  /** Remove a seeded / rolled affix from the item. */
  unseedAffix: string;
  modeManual: string;
  modeBatch: string;
  groupBasic: string;
  groupRare: string;
  groupAbyss: string;
  groupSpecial: string;
  groupEndgame: string;
  gradeHint: string;
  baseType: string;
  baseName: string;
  applyBase: string;
  setup: string;
  itemCard: string;
  poolLegend: string;
  targetsSelected: string;
  essenceNeedsTarget: string;
  historyShow: string;
  historyHide: string;
  loadPlanToBatch: string;
  /** Affix slot footer: "Prefixes" / "前缀". */
  prefixes: string;
  /** Affix slot footer: "Suffixes" / "后缀". */
  suffixes: string;
  /** Pool accordion: normal exalt pool. */
  sourceNormal: string;
  /** Pool accordion: desecrated / abyss exclusive. */
  sourceAbyss: string;
  /** Pool accordion: lesser / greater essence. */
  sourceEssence: string;
  /** Pool accordion: perfect essence / alloy (编年史：完美精髓). */
  sourcePerfect: string;
  /** Pool accordion: Bloodbound essence (编年史：血缚). */
  sourceBloodbound: string;
  /** Pool accordion: Bloodmarks exclusive mods (编年史：鲜血印记). */
  sourceBloodmark: string;
  /** Pool accordion: corrupted essences. */
  sourceCorrupted: string;
};

const EN: CraftStrings = {
  poe1: "Crafting simulation is for Path of Exile 2. Switch the game in the title bar.",
  hint: "Paste an item, load a worn slot, or pick a base. + adds a starting affix; ○ marks a craft goal. Then currency / desecrate / batch.",
  paste: "Paste",
  load: "Load worn",
  base: "Base",
  ilvl: "Item level",
  baseCost: "Base price",
  clear: "Clear history",
  reset: "Reset to base",
  pool: "Affix pool",
  remaining: "Remaining",
  all: "All",
  targets: "Targets",
  history: "History",
  none: "No history",
  cost: "Total cost",
  bases: "Bases used",
  good: "Finished",
  semi: "Partial",
  fail: "Missed",
  plans: "Routes",
  ai: "AI suggestion",
  ask: "Ask AI",
  noAgent: "Install Claude Code or Codex to ask for a suggestion.",
  unsim: "Not simulated yet",
  noItem: "No item yet.",
  omens: "Omens",
  grade: "Grade",
  blocked: "Cannot use",
  unmatched: "Unmatched lines",
  worth: "On this build",
  estimate: "estimate",
  desecrate: "Desecrate",
  reveal: "Reveal",
  revealPick: "Pick revealed modifier",
  rerollReveal: "Reroll (Abyssal Echoes)",
  essence: "Essence",
  catalyst: "Catalyst",
  catalystTag: "Catalyst type",
  batch: "Failure chain",
  batchRun: "Run batch",
  batchResult: "Batch result",
  scriptSteps: "Script steps",
  scriptAdd: "Add step",
  scriptClear: "Clear steps",
  scriptUntilHit: "Until hit",
  scriptFromPlan: "Load from route",
  exclusive: "desecrated",
  vaal: "Vaal",
  chance: "Chance",
  corrupted: "Corrupted",
  destroyed: "Destroyed",
  rarityNormal: "Normal",
  rarityMagic: "Magic",
  rarityRare: "Rare",
  rarityUnique: "Unique",
  markTarget: "Goal",
  seedAffix: "Add",
  unseedAffix: "Remove",
  modeManual: "Manual",
  modeBatch: "Failure chain",
  groupBasic: "Basics",
  groupRare: "Rare crafting",
  groupAbyss: "Abyss",
  groupSpecial: "Essence / Catalyst",
  groupEndgame: "Vaal / Chance",
  gradeHint: "Orb grade · Ancient bone · Perfect essence",
  baseType: "Base type",
  baseName: "Base name",
  applyBase: "Use base",
  setup: "Load item",
  itemCard: "Current item",
  poolLegend: "○ goal · + starting affix",
  targetsSelected: "Goals",
  essenceNeedsTarget: "Essence uses the first goal",
  historyShow: "Show history",
  historyHide: "Hide history",
  loadPlanToBatch: "Load into failure chain",
  prefixes: "Prefixes",
  suffixes: "Suffixes",
  sourceNormal: "Normal",
  sourceAbyss: "Abyss",
  sourceEssence: "Essence",
  sourcePerfect: "Perfect / Alloy",
  sourceBloodbound: "Bloodbound",
  sourceBloodmark: "Bloodmarks",
  sourceCorrupted: "Corrupted",
};

const ZH: CraftStrings = {
  poe1: "做装模拟只支持流放之路 2。请在标题栏切换游戏。",
  hint: "粘贴装备、读入已穿部位，或选择底材。词缀旁 + 可设初始词缀，○ 标目标；再点通货 / 亵渎 / 失败链。",
  paste: "粘贴",
  load: "读入已穿",
  base: "底材",
  ilvl: "物品等级",
  baseCost: "底材单价",
  clear: "清空历史",
  reset: "回到白装",
  pool: "词缀池",
  remaining: "剩余",
  all: "全部",
  targets: "目标",
  history: "历史",
  none: "没有记录",
  cost: "总花费",
  bases: "底材消耗",
  good: "成品",
  semi: "半成品",
  fail: "失败",
  plans: "路线",
  ai: "AI 建议",
  ask: "让 AI 选一条",
  noAgent: "安装 Claude Code 或 Codex 后才能请求建议。",
  unsim: "尚未模拟",
  noItem: "还没有装备。",
  omens: "预兆",
  grade: "品级",
  blocked: "不能使用",
  unmatched: "对不上的词缀",
  worth: "对当前构筑",
  estimate: "估计",
  desecrate: "亵渎",
  reveal: "揭露",
  revealPick: "选择揭露词缀",
  rerollReveal: "重掷（深渊回响）",
  essence: "精华",
  catalyst: "催化剂",
  catalystTag: "催化剂类型",
  batch: "失败链",
  batchRun: "批量模拟",
  batchResult: "批量结果",
  scriptSteps: "脚本步骤",
  scriptAdd: "加一步",
  scriptClear: "清空步骤",
  scriptUntilHit: "直到命中",
  scriptFromPlan: "从路线载入",
  exclusive: "亵渎专属",
  vaal: "瓦尔",
  chance: "机会石",
  corrupted: "已腐化",
  destroyed: "已摧毁",
  rarityNormal: "普通",
  rarityMagic: "魔法",
  rarityRare: "稀有",
  rarityUnique: "传奇",
  markTarget: "目标",
  seedAffix: "初始",
  unseedAffix: "去掉",
  modeManual: "手工",
  modeBatch: "失败链",
  groupBasic: "基础",
  groupRare: "稀有做装",
  groupAbyss: "深渊",
  groupSpecial: "精华 / 催化剂",
  groupEndgame: "瓦尔 / 机会石",
  gradeHint: "通货品级 · 远古骨 · 完美精华",
  baseType: "底材类型",
  baseName: "底材名称",
  applyBase: "应用底材",
  setup: "装载",
  itemCard: "当前装备",
  poolLegend: "○ 目标 · + 初始词缀",
  targetsSelected: "已选目标",
  essenceNeedsTarget: "精华将使用第一个目标",
  historyShow: "展开历史",
  historyHide: "收起历史",
  loadPlanToBatch: "载入失败链",
  prefixes: "前缀",
  suffixes: "后缀",
  sourceNormal: "普通",
  sourceAbyss: "深渊",
  sourceEssence: "精髓",
  sourcePerfect: "完美精髓/合金",
  sourceBloodbound: "血缚",
  sourceBloodmark: "鲜血印记",
  sourceCorrupted: "腐化",
};

export function groupLabel(id: string): string {
  const s = craftStrings();
  switch (id) {
    case "basic":
      return s.groupBasic;
    case "rare":
      return s.groupRare;
    case "abyss":
      return s.groupAbyss;
    case "special":
      return s.groupSpecial;
    case "endgame":
      return s.groupEndgame;
    default:
      return id;
  }
}

/** Rarity key (`normal`…) in the UI language. */
export function rarityLabel(rarity: string): string {
  const s = craftStrings();
  switch (rarity.toLowerCase()) {
    case "normal":
      return s.rarityNormal;
    case "magic":
      return s.rarityMagic;
    case "rare":
      return s.rarityRare;
    case "unique":
      return s.rarityUnique;
    default:
      return rarity;
  }
}

/** Affix-source accordion title in the UI language. */
export function sourceLabel(source: string): string {
  const s = craftStrings();
  switch (source) {
    case "normal":
      return s.sourceNormal;
    case "abyss":
      return s.sourceAbyss;
    case "essence":
      return s.sourceEssence;
    case "perfect":
      return s.sourcePerfect;
    case "bloodbound":
      return s.sourceBloodbound;
    case "bloodmark":
      return s.sourceBloodmark;
    case "corrupted":
      return s.sourceCorrupted;
    default:
      return source;
  }
}

export const craftStrings = (): CraftStrings => (language()?.startsWith("zh") ? ZH : EN);
