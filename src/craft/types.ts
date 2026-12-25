/** PoE2 crafting simulator types: item state, weighted pools, currencies and omens. */

export type AffixKind = "prefix" | "suffix";
export type Rarity = "normal" | "magic" | "rare" | "unique";

export type CraftTier = {
  id: string;
  affix: string;
  level: number;
  lines: string[];
  weight: number;
  tags?: string[];
};

export type AbyssLord = "ulaman" | "amanamu" | "kurgal";

export type CraftFamily = {
  id: string;
  kind: AffixKind;
  group: string;
  tiers: CraftTier[];
  /** Only available via desecration reveal (lich exclusive). */
  exclusive?: boolean;
  lord?: AbyssLord;
};

export type CraftPool = {
  base: string;
  type: string;
  itemClass: string;
  implicits: string[];
  prefixMax: number;
  suffixMax: number;
  families: CraftFamily[];
};

export type CraftMod = {
  kind: AffixKind;
  text: string;
  modId?: string;
  familyId?: string;
  group?: string;
  level?: number;
  fractured?: boolean;
  crafted?: boolean;
  /** Abyssal desecrated line (revealed or not). */
  desecrated?: boolean;
  /** Still hidden at the Well of Souls. */
  unrevealed?: boolean;
  /** Lord omen locked in at desecrate time. */
  lord?: AbyssLord;
  unmatched?: boolean;
};

export type CraftItem = {
  base: string;
  type: string;
  itemClass: string;
  itemLevel: number;
  rarity: Rarity;
  prefixMax: number;
  suffixMax: number;
  implicits: string[];
  mods: CraftMod[];
  unmatched: string[];
  raw?: string;
  name: string;
  /** Breach catalyst quality points (0–20+, jewellery / Grasping Mail). */
  catalystQuality?: number;
  /** Tag the catalyst enhances (life, fire, speed, …). */
  catalystTag?: string;
  /** Vaal Orb (and similar) end-state: most crafting blocked. */
  corrupted?: boolean;
  /** Orb of Chance destroy outcome. */
  destroyed?: boolean;
};

/** Orb grades: plain / greater / perfect raise the minimum modifier level rolled. */
export type OrbGrade = 1 | 2 | 3;

/** Preserved bone vs Ancient (min mod level 40). */
export type BoneGrade = 1 | 2;

export type CurrencyId =
  | "transmute"
  | "augment"
  | "regal"
  | "exalt"
  | "chaos"
  | "annul"
  | "alchemy"
  | "divine"
  | "desecrate"
  | "reveal"
  | "essence"
  | "catalyst"
  | "vaal"
  | "chance";

export type OmenId =
  | "sinistral" // force prefix (exalt / regal / …)
  | "dextral" // force suffix
  | "greater_exaltation" // exalt adds two
  | "whittling" // annul removes lowest-level mod
  | "necromancy_sinistral" // desecrate → prefix
  | "necromancy_dextral" // desecrate → suffix
  | "abyssal_echoes" // reveal: reroll the three once
  | "light" // annul removes only desecrated
  | "catalysing" // exalt spends catalyst quality to favour tag
  | "crystallisation_sinistral" // perfect essence removes prefix
  | "crystallisation_dextral" // perfect essence removes suffix
  | "sovereign" // Ulaman desecrated only
  | "liege" // Amanamu desecrated only
  | "blackblooded" // Kurgal desecrated only
  | "corruption" // Vaal always changes something
  | "chance_safe" // Chance does not destroy
  | "ancients"; // Chance → random unique of same class

export type ActiveOmen = { id: OmenId; price?: number };

export type CurrencyDef = {
  id: CurrencyId;
  /** Market English name for price lookup. */
  marketName: string;
  grades?: { grade: OrbGrade; marketName: string; minLevel: number }[];
  /** Shown but not simulated in v1. */
  unimplemented?: boolean;
};

export type RevealChoice = {
  familyId: string;
  tierId: string;
  kind: AffixKind;
  text: string;
  level: number;
  weight: number;
  exclusive?: boolean;
};

export type ApplyResult =
  | {
      ok: true;
      item: CraftItem;
      spent: { id: string; name: string; grade?: OrbGrade }[];
      omensUsed: OmenId[];
      note?: string;
      /** Well of Souls: pick one (or reroll once with Abyssal Echoes). */
      revealChoices?: RevealChoice[];
      canRerollReveal?: boolean;
      /** Orb of Chance destroyed the item. */
      destroyed?: boolean;
    }
  | { ok: false; reason: string };

export type PoolEntry = {
  family: CraftFamily;
  tier: CraftTier;
  weight: number;
  chance: number;
};

export type TargetAffix = {
  familyId: string;
  /** When set, require at least this tier level. */
  minLevel?: number;
  /** Prefer this exact tier id. */
  tierId?: string;
};

export type CraftPlanStep = {
  currency: CurrencyId;
  grade?: OrbGrade;
  omens?: OmenId[];
  label: string;
  /** Essence / catalyst extras. */
  essenceFamilyId?: string;
  catalystTag?: string;
  /** Repeat this step until targets hit or maxAttempts. */
  untilHit?: boolean;
  maxAttempts?: number;
};

export type CraftPlan = {
  id: string;
  title: string;
  steps: CraftPlanStep[];
  hitChance: number;
  expectedCost: number;
  /** Monte-Carlo median when applicable. */
  medianCost?: number;
  p90Cost?: number;
  estimated: boolean;
  worth?: { dps?: number; ehp?: number };
  note?: string;
};

export type HistoryEntry = {
  at: number;
  currency: CurrencyId;
  grade?: OrbGrade;
  omens: OmenId[];
  before: CraftItem;
  after: CraftItem;
  cost: number;
  note?: string;
};

export type RunStats = {
  totalCost: number;
  basesConsumed: number;
  good: number;
  semi: number;
  failed: number;
};

/** One trial of a failure-chain / batch script. */
export type ScriptTrial = {
  cost: number;
  hit: boolean;
  partial: number;
  steps: number;
  item: CraftItem;
};

export type ScriptResult = {
  trials: number;
  hitRate: number;
  median: number;
  p90: number;
  mean: number;
  good: number;
  semi: number;
  failed: number;
  samples: ScriptTrial[];
};
