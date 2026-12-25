import { boneMarketName, catalystDef, gradeInfo, omenDef } from "./currencies";
import { meetsTargets, partialTargets, priceOf, type PriceBook } from "./cost";
import { applyCurrency, autoPickReveal, type Rng } from "./engine";
import { cloneItem } from "./pool";
import type {
  CraftItem,
  CraftPlanStep,
  CraftPool,
  ScriptResult,
  ScriptTrial,
  TargetAffix,
} from "./types";

function currencyPrice(step: CraftPlanStep, item: CraftItem, book: PriceBook): number {
  if (step.currency === "desecrate") {
    return priceOf(book, boneMarketName(item.itemClass || item.type, (step.grade ?? 1) >= 2));
  }
  if (step.currency === "catalyst") {
    const tag = step.catalystTag ?? item.catalystTag ?? "life";
    return priceOf(book, catalystDef(tag)?.marketName ?? "Catalyst");
  }
  if (step.currency === "reveal") return 0;
  return priceOf(book, gradeInfo(step.currency, step.grade ?? 1).marketName);
}

function omenPrice(step: CraftPlanStep, book: PriceBook): number {
  let n = 0;
  for (const id of step.omens ?? []) n += priceOf(book, omenDef(id).marketName);
  return n;
}

/** Apply one script step (including reveal auto-pick / optional Abyssal Echoes reroll). */
function runStep(
  pool: CraftPool,
  item: CraftItem,
  step: CraftPlanStep,
  targets: TargetAffix[],
  book: PriceBook,
  rng: Rng,
): { item: CraftItem; cost: number; ok: boolean } {
  const omens = (step.omens ?? []).map((id) => ({ id }));
  const baseOpts = {
    grade: step.grade ?? 1,
    omens,
    rng,
    essenceFamilyId: step.essenceFamilyId,
    catalystTag: step.catalystTag,
  };

  if (step.currency === "reveal") {
    const opened = applyCurrency(pool, item, "reveal", { rng, omens: [] });
    if (!opened.ok || !opened.revealChoices?.length) return { item, cost: 0, ok: false };
    let choices = opened.revealChoices;
    let cost = omenPrice(step, book);
    const wantEcho = omens.some((o) => o.id === "abyssal_echoes");
    const anyTarget = targets.some((t) => choices.some((c) => c.familyId === t.familyId));
    if (wantEcho && !anyTarget) {
      const again = applyCurrency(pool, item, "reveal", { rng, rerollReveal: true, omens: [{ id: "abyssal_echoes" }] });
      if (again.ok && again.revealChoices?.length) choices = again.revealChoices;
    }
    const pick = autoPickReveal(choices, targets);
    const done = applyCurrency(pool, item, "reveal", { rng, revealPick: pick });
    if (!done.ok) return { item, cost: 0, ok: false };
    return { item: done.item, cost, ok: true };
  }

  const max = step.untilHit ? (step.maxAttempts ?? 80) : 1;
  let cur = item;
  let cost = 0;
  for (let i = 0; i < max; i++) {
    const r = applyCurrency(pool, cur, step.currency, baseOpts);
    if (!r.ok) return { item: cur, cost, ok: i > 0 };
    cost += currencyPrice(step, cur, book);
    if (i === 0) cost += omenPrice(step, book);
    cur = r.item;
    if (!step.untilHit) break;
    if (meetsTargets(cur, targets)) break;
  }
  return { item: cur, cost, ok: true };
}

/**
 * Failure-chain / batch script: each trial clones `start`, runs `steps`, scores targets.
 * Median / p90 are Monte-Carlo estimates over trial costs (including baseCost).
 */
export function runScript(
  pool: CraftPool,
  start: CraftItem,
  steps: CraftPlanStep[],
  targets: TargetAffix[],
  book: PriceBook,
  opts: { trials?: number; baseCost?: number; rng?: Rng } = {},
): ScriptResult {
  const trials = opts.trials ?? 200;
  const baseCost = opts.baseCost ?? 0;
  const rng = opts.rng ?? Math.random;
  const samples: ScriptTrial[] = [];
  let good = 0;
  let semi = 0;
  let failed = 0;

  for (let t = 0; t < trials; t++) {
    let item = cloneItem(start);
    let cost = baseCost;
    let stepsRun = 0;
    for (const step of steps) {
      const r = runStep(pool, item, step, targets, book, rng);
      cost += r.cost;
      item = r.item;
      stepsRun++;
      if (!r.ok) break;
    }
    const hit = meetsTargets(item, targets);
    const partial = partialTargets(item, targets);
    if (hit) good++;
    else if (partial > 0) semi++;
    else failed++;
    samples.push({ cost, hit, partial, steps: stepsRun, item });
  }

  const costs = samples.map((s) => s.cost).sort((a, b) => a - b);
  const at = (q: number) => costs[Math.min(costs.length - 1, Math.floor(q * costs.length))] ?? 0;
  const mean = costs.length ? costs.reduce((a, b) => a + b, 0) / costs.length : 0;
  return {
    trials,
    hitRate: good / trials,
    median: at(0.5),
    p90: at(0.9),
    mean,
    good,
    semi,
    failed,
    samples,
  };
}

/** Default failure chain when the user has not authored steps yet. */
export function defaultFailChain(item: CraftItem): CraftPlanStep[] {
  if (item.rarity === "rare") {
    return [{ currency: "exalt", label: "Exalted Orb", untilHit: true, maxAttempts: 40 }];
  }
  if (item.rarity === "normal") {
    return [
      { currency: "alchemy", label: "Orb of Alchemy" },
      { currency: "exalt", label: "Exalted Orb", untilHit: true, maxAttempts: 40 },
    ];
  }
  return [{ currency: "chaos", label: "Chaos Orb", untilHit: true, maxAttempts: 60 }];
}
