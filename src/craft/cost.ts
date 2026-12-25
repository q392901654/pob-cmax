import { boneMarketName, catalystDef, gradeInfo, omenDef } from "./currencies";
import { applyCurrency } from "./engine";
import { chanceForFamily, remainingPool } from "./pool";
import type { ActiveOmen, CraftItem, CraftPlanStep, CraftPool, CurrencyId, OrbGrade, TargetAffix } from "./types";

/** Prices in the market base unit (exalted for PoE2). */
export type PriceBook = Map<string, number>;

export function priceOf(book: PriceBook, marketName: string): number {
  return book.get(marketName.toLowerCase()) ?? 0;
}

/** Price when the book has this name; `null` if unlisted (do not show a fake 0). */
export function lookupPrice(book: PriceBook, marketName: string): number | null {
  const key = marketName.toLowerCase();
  if (!book.has(key)) return null;
  return book.get(key)!;
}

/** Short display for market base-unit prices on craft buttons. */
export function formatPrice(n: number): string {
  if (!Number.isFinite(n)) return "";
  if (n >= 100) return n.toFixed(0);
  if (n >= 10) return n.toFixed(1);
  if (n >= 1) return n.toFixed(2);
  const s = n.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
  return s || "0";
}

export function stepCost(step: CraftPlanStep, book: PriceBook, item?: CraftItem): number {
  let cost = 0;
  if (step.currency === "desecrate" && item) {
    cost = priceOf(book, boneMarketName(item.itemClass || item.type, (step.grade ?? 1) >= 2));
  } else if (step.currency === "catalyst") {
    const tag = step.catalystTag ?? "life";
    cost = priceOf(book, catalystDef(tag)?.marketName ?? "Catalyst");
  } else if (step.currency !== "reveal") {
    cost = priceOf(book, gradeInfo(step.currency, step.grade ?? 1).marketName);
  }
  for (const id of step.omens ?? []) {
    cost += priceOf(book, omenDef(id).marketName);
  }
  return cost;
}

export function currencyUnitCost(
  currency: CurrencyId,
  grade: OrbGrade,
  omens: ActiveOmen[],
  book: PriceBook,
  item?: CraftItem,
  extras?: { catalystTag?: string },
): number {
  let cost = 0;
  if (currency === "desecrate" && item) {
    cost = priceOf(book, boneMarketName(item.itemClass || item.type, grade >= 2));
  } else if (currency === "catalyst") {
    const tag = extras?.catalystTag ?? item?.catalystTag ?? "life";
    cost = priceOf(book, catalystDef(tag)?.marketName ?? "Catalyst");
  } else if (currency !== "reveal") {
    cost = priceOf(book, gradeInfo(currency, grade).marketName);
  }
  for (const o of omens) {
    if (omenDef(o.id).steers.includes(currency)) cost += priceOf(book, omenDef(o.id).marketName);
  }
  return cost;
}

/** Expected attempts until one add hits any of the targets: 1/p. */
export function expectedAttempts(p: number): number {
  if (p <= 0) return Infinity;
  if (p >= 1) return 1;
  return 1 / p;
}

export function hitChanceForAdd(
  pool: CraftPool,
  item: CraftItem,
  targets: TargetAffix[],
  opts: { kind?: "prefix" | "suffix"; minLevel?: number } = {},
): number {
  if (!targets.length) return 0;
  const entries = remainingPool(pool, item, { ...opts, excludeExclusive: true });
  let p = 0;
  for (const t of targets) {
    p += chanceForFamily(entries, t.familyId, t.minLevel);
  }
  return Math.min(1, p);
}

/**
 * Monte-Carlo cost for "chaos until all targets appear".
 * Returns median and p90; figures are estimates.
 */
export function monteCarloChaos(
  pool: CraftPool,
  start: CraftItem,
  targets: TargetAffix[],
  book: PriceBook,
  opts: { grade?: OrbGrade; baseCost?: number; trials?: number; maxSteps?: number; rng?: () => number } = {},
): { median: number; p90: number; hitRate: number } {
  const trials = opts.trials ?? 200;
  const maxSteps = opts.maxSteps ?? 80;
  const grade = opts.grade ?? 1;
  const unit = currencyUnitCost("chaos", grade, [], book);
  const baseCost = opts.baseCost ?? 0;
  const rng = opts.rng ?? Math.random;
  const costs: number[] = [];
  let hits = 0;

  for (let t = 0; t < trials; t++) {
    let item = { ...start, mods: start.mods.map((m) => ({ ...m })), implicits: [...start.implicits], unmatched: [...start.unmatched] };
    let spent = 0;
    let hit = false;
    for (let s = 0; s < maxSteps; s++) {
      const r = applyCurrency(pool, item, "chaos", { grade, rng });
      if (!r.ok) break;
      item = r.item;
      spent += unit;
      if (meetsTargets(item, targets)) {
        hit = true;
        hits++;
        break;
      }
    }
    costs.push(spent + baseCost + (hit ? 0 : baseCost));
  }

  costs.sort((a, b) => a - b);
  const at = (q: number) => costs[Math.min(costs.length - 1, Math.floor(q * costs.length))] ?? 0;
  return { median: at(0.5), p90: at(0.9), hitRate: hits / trials };
}

export function meetsTargets(item: CraftItem, targets: TargetAffix[]): boolean {
  if (!targets.length) return false;
  return targets.every((t) =>
    item.mods.some((m) => {
      if (m.familyId !== t.familyId) return false;
      if (t.tierId && m.modId !== t.tierId) return false;
      if (t.minLevel != null && (m.level ?? 0) < t.minLevel) return false;
      return true;
    }),
  );
}

export function partialTargets(item: CraftItem, targets: TargetAffix[]): number {
  return targets.filter((t) =>
    item.mods.some((m) => m.familyId === t.familyId && (t.minLevel == null || (m.level ?? 0) >= t.minLevel)),
  ).length;
}
