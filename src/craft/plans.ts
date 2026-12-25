import { currencyUnitCost, expectedAttempts, hitChanceForAdd, monteCarloChaos, type PriceBook } from "./cost";
import { canUse } from "./engine";
import { familyLabel, hasDesecrated, openSlots } from "./pool";
import { defaultFailChain, runScript } from "./script";
import type { CraftItem, CraftPlan, CraftPool, TargetAffix } from "./types";

/** Build candidate crafting routes from targets. Numbers come only from the simulator. */
export function suggestPlans(
  pool: CraftPool,
  item: CraftItem,
  targets: TargetAffix[],
  book: PriceBook,
  opts: { baseCost?: number } = {},
): CraftPlan[] {
  if (!targets.length) return [];
  const baseCost = opts.baseCost ?? 0;
  const plans: CraftPlan[] = [];
  const fams = targets.map((t) => pool.families.find((f) => f.id === t.familyId)).filter(Boolean);
  const titleOf = () => fams.map((f) => familyLabel(f!)).join(" + ") || "targets";

  // Plan A: exalt (optionally with sinistral/dextral) until one target hits
  if (item.rarity === "rare" && openSlots(item, "prefix") + openSlots(item, "suffix") > 0) {
    const targetKinds = new Set(fams.map((f) => f!.kind));
    const forceKind = targetKinds.size === 1 ? [...targetKinds][0] : undefined;
    const omens = forceKind === "prefix" ? (["sinistral"] as const) : forceKind === "suffix" ? (["dextral"] as const) : [];
    const kind = forceKind;
    const p = hitChanceForAdd(pool, item, targets, { kind });
    const unit = currencyUnitCost("exalt", 1, omens.map((id) => ({ id })), book, item);
    const attempts = expectedAttempts(p);
    if (p > 0 && Number.isFinite(attempts)) {
      plans.push({
        id: "exalt-steer",
        title: omens.length ? `Force ${kind} then Exalt` : "Exalt until hit",
        steps: [{ currency: "exalt", omens: [...omens], label: omens.length ? `Omen + Exalted Orb` : "Exalted Orb", untilHit: true }],
        hitChance: p,
        expectedCost: attempts * unit + baseCost,
        estimated: false,
        note: `About ${formatAttempts(attempts)} exalt(s) at ${(p * 100).toFixed(2)}% per try`,
      });
    }
  }

  // Plan B: chaos spam on a rare
  if (item.rarity === "rare" && canUse("chaos", item) === null) {
    const mc = monteCarloChaos(pool, item, targets, book, { baseCost, trials: 120, maxSteps: 60 });
    plans.push({
      id: "chaos-spam",
      title: "Chaos until targets",
      steps: [{ currency: "chaos", label: "Chaos Orb (repeat)", untilHit: true, maxAttempts: 60 }],
      hitChance: mc.hitRate,
      expectedCost: mc.median,
      medianCost: mc.median,
      p90Cost: mc.p90,
      estimated: true,
      note: `Estimate from ${120} trials; median ${fmt(mc.median)}, p90 ${fmt(mc.p90)}`,
    });
  }

  // Plan C: from white — alchemy then exalt
  if (item.rarity === "normal") {
    const alchemy = currencyUnitCost("alchemy", 1, [], book, item);
    const pseudo = { ...item, rarity: "rare" as const };
    const p = hitChanceForAdd(pool, pseudo, targets);
    const exalt = currencyUnitCost("exalt", 1, [], book, item);
    const attempts = expectedAttempts(Math.max(p, 0.001));
    plans.push({
      id: "alch-exalt",
      title: "Alchemy, then Exalt",
      steps: [
        { currency: "alchemy", label: "Orb of Alchemy" },
        { currency: "exalt", label: "Exalted Orb (repeat)", untilHit: true },
      ],
      hitChance: p,
      expectedCost: alchemy + attempts * exalt + baseCost,
      estimated: true,
      note: `Alchemy then ~${formatAttempts(attempts)} exalt(s); chance per exalt ≈ ${(p * 100).toFixed(2)}%`,
    });
  }

  // Plan D: desecrate + reveal (when rare has room / no desecrated yet)
  if (item.rarity === "rare" && !hasDesecrated(item) && canUse("desecrate", item) === null) {
    const targetKinds = new Set(fams.map((f) => f!.kind));
    const forceKind = targetKinds.size === 1 ? [...targetKinds][0] : undefined;
    const necro =
      forceKind === "prefix" ? (["necromancy_sinistral"] as const) : forceKind === "suffix" ? (["necromancy_dextral"] as const) : [];
    const bone = currencyUnitCost("desecrate", 2, necro.map((id) => ({ id })), book, item);
    const echo = currencyUnitCost("reveal", 1, [{ id: "abyssal_echoes" }], book, item);
    const steps = [
      { currency: "desecrate" as const, grade: 2 as const, omens: [...necro], label: necro.length ? "Ancient bone + Necromancy" : "Ancient bone" },
      { currency: "reveal" as const, omens: ["abyssal_echoes" as const], label: "Reveal (+ Abyssal Echoes)" },
    ];
    const mc = runScript(pool, item, steps, targets, book, { trials: 80, baseCost });
    plans.push({
      id: "desecrate-reveal",
      title: "Desecrate then Reveal",
      steps,
      hitChance: mc.hitRate,
      expectedCost: mc.median,
      medianCost: mc.median,
      p90Cost: mc.p90,
      estimated: true,
      note: `Bone+reveal MC×80; median ${fmt(mc.median)} (bone≈${fmt(bone)}, echoes≈${fmt(echo)})`,
    });
  }

  // Plan E: failure-chain batch (default script from rarity)
  {
    const steps = defaultFailChain(item);
    if (steps.length) {
      const mc = runScript(pool, item, steps, targets, book, { trials: 100, baseCost });
      plans.push({
        id: "fail-chain",
        title: "Failure chain (batch)",
        steps,
        hitChance: mc.hitRate,
        expectedCost: mc.median,
        medianCost: mc.median,
        p90Cost: mc.p90,
        estimated: true,
        note: `${mc.trials} trials · hit ${(mc.hitRate * 100).toFixed(0)}% · median ${fmt(mc.median)} · p90 ${fmt(mc.p90)}`,
      });
    }
  }

  // Plan F: buy finished
  plans.push({
    id: "buy-finished",
    title: "Buy finished from market",
    steps: [],
    hitChance: 1,
    expectedCost: 0,
    estimated: true,
    note: "Stop crafting when self-craft expected cost exceeds market finished price",
  });

  return plans.slice(0, 5).map((p) => ({ ...p, title: `${p.title}: ${titleOf()}` }));
}

function formatAttempts(n: number): string {
  if (!Number.isFinite(n)) return "∞";
  if (n < 10) return n.toFixed(1);
  return String(Math.round(n));
}

function fmt(n: number): string {
  if (!Number.isFinite(n)) return "—";
  return n >= 100 ? n.toFixed(0) : n.toFixed(1);
}
