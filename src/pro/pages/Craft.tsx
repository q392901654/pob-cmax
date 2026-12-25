// PoE2 crafting simulator: load item → goals/seeds → grouped currencies + omens → batch/routes.
import { effect, Scroll, signal, View } from "nsh";
import { Pob } from "pobt/native";
import { appGame } from "../../app-settings";
import { type AiProgress, analysisStrings } from "../../analysis";
import { PANEL, watchAnalysis } from "../../AnalysisView";
import {
  applyCurrency,
  blankItem,
  boneMarketName,
  canSeedAffix,
  canUse,
  CATALYST_TAGS,
  CURRENCY_GROUPS,
  currencyDef,
  currencyUnitCost,
  defaultFailChain,
  familyLabel,
  formatPrice,
  gradeInfo,
  lookupPrice,
  meetsTargets,
  mergePoe2dbCraftPool,
  omensForCurrencies,
  openSlots,
  partialTargets,
  prefixes,
  remainingPool,
  allPool,
  removeMod,
  runScript,
  seedAffix,
  suggestPlans,
  suffixes,
  toggleOmen,
  UNIMPLEMENTED_LABELS,
  type ActiveOmen,
  type CraftFamily,
  type CraftItem,
  type CraftMod,
  type CraftPlan,
  type CraftPool,
  type CraftTier,
  type CurrencyId,
  type HistoryEntry,
  type OrbGrade,
  type PriceBook,
  type CraftPlanStep,
  type RevealChoice,
  type RunStats,
  type ScriptResult,
  type TargetAffix,
} from "../../craft";
import { firstKnown, toPobText } from "../../craft/paste";
import { itemRaw } from "../../craft/raw";
import { craftStrings, groupLabel, marketLabel, rarityLabel } from "../../craft/ui-strings";
import { fetchRows } from "../../market/data/market";
import { Button, NumberField, Segmented, Select, Text, TextArea } from "../../ui";
import { BODY, C } from "../../ui/launcher";
import { language, tr } from "../../editor/i18n";
import { build, pob } from "../../editor/session";
import { CraftPoolPanel } from "./CraftPoolPanel";
import { WorthBlock, type Worth } from "./shared";

type SlotRow = { slot: string; label: string; name: string; base?: string };
type BaseType = { type: string; bases: string[] };
type BenchMode = "manual" | "batch";

const emptyStats = (): RunStats => ({ totalCost: 0, basesConsumed: 0, good: 0, semi: 0, failed: 0 });

function classify(item: CraftItem, targets: TargetAffix[], stats: RunStats): RunStats {
  if (!targets.length) return stats;
  const n = partialTargets(item, targets);
  if (meetsTargets(item, targets)) return { ...stats, good: stats.good + 1 };
  if (n > 0) return { ...stats, semi: stats.semi + 1 };
  return { ...stats, failed: stats.failed + 1 };
}

function withPrice(label: string, book: PriceBook, marketName: string | null): string {
  if (!marketName) return label;
  const p = lookupPrice(book, marketName);
  return p == null ? label : `${label} · ${formatPrice(p)}`;
}

export function CraftPage() {
  const s = craftStrings;
  if (appGame() !== "poe2") {
    return (
      <View class="flex-1 items-center justify-center p-8">
        <Text style={{ fontFamily: BODY, fontSize: 14, color: C.text }}>{s().poe1}</Text>
      </View>
    );
  }
  return <CraftBody />;
}

function CraftBody() {
  const s = craftStrings;
  const paste = signal("");
  const error = signal<string | null>(null);
  const item = signal<CraftItem | null>(null);
  const pool = signal<CraftPool | null>(null);
  const slot = signal<string | null>(null);
  const slots = signal<SlotRow[]>([]);
  const bases = signal<BaseType[]>([]);
  const baseType = signal<string | null>(null);
  const baseName = signal<string | null>(null);
  const ilvl = signal(82);
  const baseCost = signal(0);
  const grade = signal<OrbGrade>(1);
  const omens = signal<ActiveOmen[]>([]);
  const history = signal<HistoryEntry[]>([]);
  const stats = signal<RunStats>(emptyStats());
  const showAll = signal(false);
  const targets = signal<TargetAffix[]>([]);
  const plans = signal<CraftPlan[]>([]);
  const prices = signal<PriceBook>(new Map());
  const worth = signal<Worth | null>(null);
  const agents = signal<{ id: string; name: string }[]>(JSON.parse(Pob.aiAgents() || "[]"));
  const agent = signal(agents()[0]?.id ?? "");
  const ai = signal<AiProgress | null>(null);
  const busy = signal(false);
  const revealChoices = signal<RevealChoice[] | null>(null);
  const canRerollReveal = signal(false);
  const catalystTag = signal("life");
  const batch = signal<ScriptResult | null>(null);
  const scriptSteps = signal<CraftPlanStep[]>([]);
  const modZh = signal<Record<string, string>>({});
  const benchMode = signal<BenchMode>("manual");
  const setupOpen = signal(true);
  const historyOpen = signal(false);
  const focusCurrency = signal<CurrencyId | null>(null);

  const sayMod = (en: string | undefined | null) => {
    if (!en) return "";
    if (!language()?.startsWith("zh")) return en;
    return modZh()[en] ?? tr(en);
  };

  const scriptCurrencies = (): { value: CurrencyId; title: string }[] => [
    { value: "alchemy", title: marketLabel("Orb of Alchemy") },
    { value: "exalt", title: marketLabel("Exalted Orb") },
    { value: "chaos", title: marketLabel("Chaos Orb") },
    { value: "annul", title: marketLabel("Orb of Annulment") },
    { value: "desecrate", title: s().desecrate },
    { value: "reveal", title: s().reveal },
    { value: "essence", title: s().essence },
    { value: "catalyst", title: s().catalyst },
    { value: "regal", title: marketLabel("Regal Orb") },
    { value: "augment", title: marketLabel("Orb of Augmentation") },
    { value: "transmute", title: marketLabel("Orb of Transmutation") },
    { value: "divine", title: marketLabel("Divine Orb") },
    { value: "vaal", title: s().vaal },
    { value: "chance", title: s().chance },
  ];

  const loadSlots = async () => {
    try {
      const r = await pob<{ slots: SlotRow[] }>("craft.slots");
      slots.set(r.slots ?? []);
    } catch (e) {
      error.set(String((e as Error)?.message ?? e));
    }
  };

  const loadBases = async () => {
    if (bases().length) return;
    try {
      const r = await pob<{ types: BaseType[] }>("craft.bases");
      bases.set(r.types ?? []);
      if (!baseType() && r.types?.[0]) baseType.set(r.types[0].type);
    } catch (e) {
      error.set(String((e as Error)?.message ?? e));
    }
  };

  const loadPrices = async () => {
    const file = await fetchRows("currency").catch(() => null);
    const book: PriceBook = new Map();
    for (const row of file?.rows ?? []) {
      book.set(row.name.toLowerCase(), row.chaos);
      if (row.local) book.set(row.local.toLowerCase(), row.chaos);
    }
    prices.set(book);
  };

  effect(() => {
    void loadPrices();
    if (build.open()) void loadSlots();
  });

  const loadModZh = async (nextPool: CraftPool, nextItem?: CraftItem | null, extra: string[] = []) => {
    if (!language()?.startsWith("zh")) {
      modZh.set({});
      return;
    }
    const lines = new Set<string>(extra);
    for (const f of nextPool.families) {
      for (const t of f.tiers) for (const l of t.lines) if (l) lines.add(l);
    }
    for (const m of nextItem?.mods ?? []) if (m.text) lines.add(m.text);
    if (nextPool.base) lines.add(nextPool.base);
    if (nextItem?.name) lines.add(nextItem.name);
    if (nextItem?.base) lines.add(nextItem.base);
    const unique = [...lines];
    if (!unique.length) {
      modZh.set({});
      return;
    }
    try {
      const out = JSON.parse(await Pob.clientTexts("poe2", "zh-rCN", JSON.stringify(unique))) as (string | null)[];
      const map: Record<string, string> = { ...modZh() };
      unique.forEach((en, i) => {
        if (out[i]) map[en] = out[i]!;
      });
      modZh.set(map);
    } catch {
      /* keep prior / fall back to tr() */
    }
  };

  const applyState = (next: CraftItem, nextPool: CraftPool, worn?: string | null) => {
    item.set(next);
    pool.set(mergePoe2dbCraftPool(nextPool));
    ilvl.set(next.itemLevel);
    slot.set(worn ?? null);
    error.set(null);
    plans.set([]);
    worth.set(null);
    setupOpen.set(false);
    void loadModZh(nextPool, next);
  };

  const fromSlot = async (name: string) => {
    busy.set(true);
    try {
      const r = await pob<{ item: CraftItem; pool: CraftPool; error?: string }>("craft.fromBuild", { slot: name });
      if (r.error) {
        error.set(r.error);
        return;
      }
      applyState(r.item, r.pool, name);
    } catch (e) {
      error.set(String((e as Error)?.message ?? e));
    } finally {
      busy.set(false);
    }
  };

  const fromPaste = async () => {
    busy.set(true);
    try {
      const ask = async (language: string, names: string[]) =>
        JSON.parse(await Pob.tradeEnglishNames(language, JSON.stringify(names))) as (string | null)[];
      const text = await toPobText(paste(), (names) => firstKnown(names, [(n) => ask("zh-rCN/tencent-poe2", n), (n) => ask("zh-rCN", n)]));
      const r = await pob<{ item?: CraftItem; pool?: CraftPool; error?: string }>("craft.parse", { text });
      if (r.error || !r.item || !r.pool) {
        error.set(r.error ?? "unrecognised");
        return;
      }
      applyState(r.item, r.pool, null);
    } catch (e) {
      error.set(String((e as Error)?.message ?? e));
    } finally {
      busy.set(false);
    }
  };

  const fromBase = async () => {
    const name = baseName();
    if (!name) return;
    busy.set(true);
    try {
      const nextPool = await pob<CraftPool>("craft.pool", { base: name, type: baseType() });
      applyState(blankItem(nextPool, ilvl()), nextPool, null);
    } catch (e) {
      error.set(String((e as Error)?.message ?? e));
    } finally {
      busy.set(false);
    }
  };

  const commitApply = (
    id: CurrencyId,
    before: CraftItem,
    result: Extract<ReturnType<typeof applyCurrency>, { ok: true }>,
    held: ActiveOmen[],
    extras?: { catalystTag?: string; essenceFamilyId?: string },
  ) => {
    const cost = currencyUnitCost(id, grade(), held, prices(), before, { catalystTag: extras?.catalystTag });
    const used = new Set(result.omensUsed);
    omens.set(held.filter((o) => !used.has(o.id)));
    item.set({ ...result.item, itemLevel: ilvl() });
    history.set(
      [
        {
          at: Date.now(),
          currency: id,
          grade: grade(),
          omens: result.omensUsed,
          before,
          after: result.item,
          cost,
          note: result.note,
        },
        ...history(),
      ].slice(0, 40),
    );
    stats.set(classify(result.item, targets(), { ...stats(), totalCost: stats().totalCost + cost }));
    error.set(null);
    plans.set([]);
    batch.set(null);
  };

  const useCurrency = (id: CurrencyId) => {
    const it = item();
    const p = pool();
    if (!it || !p) return;
    focusCurrency.set(id);
    const held = omens();
    const essenceFamilyId = id === "essence" ? targets()[0]?.familyId : undefined;
    const tag = id === "catalyst" ? catalystTag() : undefined;
    const reason = canUse(id, it, { grade: grade(), omens: held, essenceFamilyId, catalystTag: tag });
    if (reason) {
      error.set(reason);
      return;
    }
    const result = applyCurrency(p, it, id, {
      grade: grade(),
      omens: held,
      essenceFamilyId,
      catalystTag: tag,
    });
    if (!result.ok) {
      error.set(result.reason);
      return;
    }
    if (id === "reveal" && result.revealChoices?.length && !result.spent.length) {
      revealChoices.set(result.revealChoices);
      canRerollReveal.set(!!result.canRerollReveal);
      error.set(null);
      if (p) void loadModZh(p, it, result.revealChoices.map((c) => c.text));
      return;
    }
    revealChoices.set(null);
    canRerollReveal.set(false);
    commitApply(id, it, result, held, { catalystTag: tag, essenceFamilyId });
  };

  const pickReveal = (choice: RevealChoice) => {
    const it = item();
    const p = pool();
    if (!it || !p) return;
    const held = omens();
    const result = applyCurrency(p, it, "reveal", { revealPick: choice, omens: held });
    if (!result.ok) {
      error.set(result.reason);
      return;
    }
    revealChoices.set(null);
    canRerollReveal.set(false);
    commitApply("reveal", it, result, held);
  };

  const rerollReveal = () => {
    const it = item();
    const p = pool();
    if (!it || !p || !canRerollReveal()) return;
    const held = omens();
    if (!held.some((o) => o.id === "abyssal_echoes")) {
      error.set("Activate Omen of Abyssal Echoes first");
      return;
    }
    const result = applyCurrency(p, it, "reveal", { rerollReveal: true, omens: held });
    if (!result.ok) {
      error.set(result.reason);
      return;
    }
    if (result.revealChoices?.length) {
      revealChoices.set(result.revealChoices);
      canRerollReveal.set(false);
      const used = new Set(result.omensUsed);
      omens.set(held.filter((o) => !used.has(o.id)));
      const cost = currencyUnitCost("reveal", 1, held, prices(), it);
      stats.set({ ...stats(), totalCost: stats().totalCost + cost });
    }
  };

  const ensureScript = () => {
    if (scriptSteps().length) return scriptSteps();
    const fromPlan = plans().find((p) => p.steps.length)?.steps;
    const it = item();
    const steps = fromPlan?.length ? fromPlan : it ? defaultFailChain(it) : [];
    scriptSteps.set(steps.map((x) => ({ ...x, omens: x.omens ? [...x.omens] : undefined })));
    return scriptSteps();
  };

  const runBatch = () => {
    const it = item();
    const p = pool();
    const chosen = targets();
    if (!it || !p || !chosen.length) {
      error.set(`${s().batch}: ${s().targets}`);
      return;
    }
    const steps = ensureScript();
    if (!steps.length) {
      error.set(s().scriptSteps);
      return;
    }
    const result = runScript(p, { ...it, itemLevel: ilvl() }, steps, chosen, prices(), {
      trials: 200,
      baseCost: baseCost(),
    });
    batch.set(result);
    error.set(null);
  };

  const loadScriptFromPlan = (planId?: string) => {
    const plan = (planId && plans().find((p) => p.id === planId)) || plans().find((p) => p.steps.length);
    if (!plan?.steps.length) {
      const it = item();
      if (it) scriptSteps.set(defaultFailChain(it));
      benchMode.set("batch");
      return;
    }
    scriptSteps.set(plan.steps.map((x) => ({ ...x, omens: x.omens ? [...x.omens] : undefined })));
    benchMode.set("batch");
  };

  const addScriptStep = () => {
    scriptSteps.set([...scriptSteps(), { currency: "exalt", label: "Exalted Orb", untilHit: true, maxAttempts: 40 }]);
  };

  const patchScriptStep = (index: number, patch: Partial<CraftPlanStep>) => {
    scriptSteps.set(scriptSteps().map((step, i) => (i === index ? { ...step, ...patch } : step)));
  };

  const removeScriptStep = (index: number) => {
    scriptSteps.set(scriptSteps().filter((_, i) => i !== index));
  };

  const makePlans = async (picked?: TargetAffix[]) => {
    const it = item();
    const p = pool();
    const chosen = picked ?? targets();
    if (!it || !p || !chosen.length) {
      plans.set([]);
      return;
    }
    const current = { ...it, itemLevel: ilvl() };
    const list = suggestPlans(p, current, chosen, prices(), { baseCost: baseCost() });
    plans.set(list);
    const worn = slot();
    if (!worn) return;
    try {
      const target = withTargets(current, p, chosen);
      const scored = await pob<{ worth?: Worth }>("craft.score", { raw: itemRaw(target), slot: worn });
      worth.set(scored.worth ?? null);
      plans.set(list.map((plan) => (plan.id === "buy-finished" ? plan : { ...plan, worth: worthOf(scored.worth) })));
    } catch {
      worth.set(null);
    }
  };

  const ask = () => {
    if (!agent() || ai()?.state === "running") return;
    const it = item();
    const sent = Pob.aiStart(
      JSON.stringify({
        agent: agent(),
        kind: "craft",
        language: analysisStrings(language()).answerIn,
        depth: "fast",
        question: "",
        facts: {
          base: it?.base,
          itemLevel: ilvl(),
          rarity: it?.rarity,
          mods: it?.mods.map((m) => m.text) ?? [],
          targets: targets(),
          plans: plans().map((p) => ({
            id: p.id,
            title: p.title,
            hitChance: p.hitChance,
            expectedCost: p.expectedCost,
            estimated: p.estimated,
            note: p.note,
            worth: p.worth,
          })),
          baseCost: baseCost(),
        },
      }),
    );
    if (sent) {
      watchAnalysis((job) => ai.set(job));
    }
  };

  const entries = () => {
    const it = item();
    const p = pool();
    if (!it || !p) return [];
    const opts = { minLevel: 1 };
    return showAll() ? allPool(p, ilvl(), opts) : remainingPool(p, { ...it, itemLevel: ilvl() }, opts);
  };

  const toggleTarget = (familyId: string) => {
    const cur = targets();
    const next = cur.some((t) => t.familyId === familyId) ? cur.filter((t) => t.familyId !== familyId) : [...cur, { familyId }];
    targets.set(next);
    void makePlans(next);
  };

  const seedFromPool = (fam: CraftFamily, tier: CraftTier) => {
    const cur = item();
    if (!cur) return;
    const why = canSeedAffix(cur, fam, tier);
    if (why) {
      error.set(why === "no slot" || why === "group" ? s().blocked : why);
      return;
    }
    const next = seedAffix(cur, fam, tier);
    if (!next) return;
    item.set(next);
    error.set(null);
    plans.set([]);
    batch.set(null);
    if (pool()) void loadModZh(pool()!, next);
  };

  const dropMod = (mod: CraftMod) => {
    const cur = item();
    if (!cur || cur.corrupted || cur.destroyed) return;
    const next = removeMod(cur, mod);
    item.set(next);
    plans.set([]);
    batch.set(null);
  };

  const currencyMarketName = (id: CurrencyId): string | null => {
    if (id === "reveal") return null;
    if (id === "desecrate") {
      const it = item();
      return boneMarketName(it?.itemClass || it?.type || "Body Armour", grade() >= 2);
    }
    if (id === "catalyst") return CATALYST_TAGS.find((t) => t.id === catalystTag())?.marketName ?? "Catalyst";
    if (id === "essence") return gradeInfo("essence", grade()).marketName;
    return gradeInfo(id, grade()).marketName;
  };

  const currencyLabel = (id: CurrencyId): string => {
    const base =
      id === "desecrate"
        ? s().desecrate
        : id === "reveal"
          ? s().reveal
          : id === "essence"
            ? s().essence
            : id === "catalyst"
              ? s().catalyst
              : id === "vaal"
                ? s().vaal
                : id === "chance"
                  ? s().chance
                  : marketLabel(gradeInfo(id, grade()).marketName);
    return withPrice(base, prices(), currencyMarketName(id));
  };

  const omenLabel = (marketName: string, short: string): string => {
    const name = language()?.startsWith("zh") ? marketLabel(marketName) : short;
    return withPrice(name, prices(), marketName);
  };

  const typeBases = () => bases().find((t) => t.type === baseType())?.bases ?? [];
  const it = () => item();
  const report = () => ai()?.report as { choice?: string; why?: string; stop?: string; limits?: string[] } | null;

  const targetChips = () =>
    targets()
      .map((t) => {
        const fam = pool()?.families.find((f) => f.id === t.familyId);
        return fam ? { id: t.familyId, text: sayMod(familyLabel(fam)) } : null;
      })
      .filter(Boolean) as { id: string; text: string }[];

  return (
    <View class="flex-1">
      <View class="h-12 flex-row items-center gap-3 border-b border-border px-4">
        <Text tone="muted" class="flex-1" style={{ fontSize: 12 }}>
          {s().hint}
        </Text>
        <Text style={{ fontFamily: BODY, fontSize: 12, fontWeight: "700", color: C.gold }}>
          {s().cost} {formatPrice(stats().totalCost)}
        </Text>
        <Text style={{ fontFamily: BODY, fontSize: 11, color: C.muted }}>
          {s().bases} {stats().basesConsumed} · {s().good} {stats().good} · {s().semi} {stats().semi} · {s().fail}{" "}
          {stats().failed}
        </Text>
        <Button size="sm" label={s().load} disabled={busy() || !build.open() || build.busy()} onPress={() => void loadSlots().then(() => loadPrices())} />
        <Button
          size="sm"
          variant="ghost"
          label={s().clear}
          onPress={() => {
            history.set([]);
            stats.set(emptyStats());
          }}
        />
      </View>
      <Scroll class="flex-1" contentClass="gap-3 p-4">
        <If when={error()}>{(e) => <Text tone="destructive">{e()}</Text>}</If>
        <View class="flex-row gap-3 items-start">
          {/* Left: current item */}
          <View style={{ ...PANEL, flex: 1, padding: 12, gap: 8, minWidth: 240 }}>
            <View class="flex-row items-center gap-2">
              <Text style={{ fontFamily: BODY, fontSize: 12, fontWeight: "700", color: C.gold }}>{s().itemCard}</Text>
              <Button size="sm" variant="ghost" label={setupOpen() ? "▾" : "▸"} onPress={() => setupOpen.set(!setupOpen())} tooltip={s().setup} />
            </View>
            <If when={setupOpen()}>
              <Text style={{ fontFamily: BODY, fontSize: 11, color: C.muted }}>{s().setup}</Text>
              <TextArea value={paste()} onChange={(v) => paste.set(v)} accessibilityLabel={s().paste} placeholder={s().paste} class="h-20 font-mono" />
              <Button size="sm" label={s().paste} disabled={busy() || !paste().trim()} onPress={() => void fromPaste()} />
              <If when={slots().length}>
                <Select
                  label={s().load}
                  value={slot()}
                  onChange={(v) => void fromSlot(v)}
                  options={slots().map((row) => ({ value: row.slot, title: `${row.label}: ${row.name}` }))}
                />
              </If>
              <Button size="sm" variant="ghost" label={s().baseType} onPress={() => void loadBases()} />
              <If when={bases().length}>
                <Select
                  label={s().baseType}
                  value={baseType()}
                  onChange={(v) => {
                    baseType.set(v);
                    baseName.set(null);
                  }}
                  options={bases().map((t) => ({ value: t.type, title: tr(t.type) }))}
                />
                <Select
                  label={s().baseName}
                  searchable
                  value={baseName()}
                  onChange={(v) => baseName.set(v)}
                  options={typeBases().map((n) => ({ value: n, title: tr(n) }))}
                />
                <Button size="sm" label={s().applyBase} disabled={!baseName()} onPress={() => void fromBase()} />
              </If>
              <NumberField label={s().ilvl} value={ilvl()} min={1} max={100} onChange={(v) => ilvl.set(v ?? 1)} />
              <NumberField label={s().baseCost} value={baseCost()} min={0} onChange={(v) => baseCost.set(v ?? 0)} />
            </If>
            <If when={it()} else={<Text tone="muted">{s().noItem}</Text>}>
              {(cur) => (
                <View class="gap-1">
                  <Text style={{ fontFamily: BODY, fontSize: 13, fontWeight: "700", color: C.goldHi }}>{sayMod(cur().name)}</Text>
                  <Text style={{ fontFamily: BODY, fontSize: 12, color: C.muted }}>
                    {rarityLabel(cur().rarity)} · {s().ilvl} {ilvl()} · P {prefixes(cur()).length}/{cur().prefixMax} · S{" "}
                    {suffixes(cur()).length}/{cur().suffixMax}
                    {cur().corrupted ? ` · ${s().corrupted}` : ""}
                    {cur().destroyed ? ` · ${s().destroyed}` : ""}
                  </Text>
                  <Each of={cur().mods}>
                    {(m) => (
                      <View class="flex-row items-center gap-1">
                        <Text class="flex-1" style={{ fontFamily: BODY, fontSize: 12, color: m().desecrated ? C.gold : C.text }}>
                          {m().kind === "prefix" ? "P" : "S"} {m().unrevealed ? "????" : sayMod(m().text)}
                          {m().desecrated && !m().unrevealed ? " †" : ""}
                          {m().crafted ? " ‡" : ""}
                          {m().unmatched ? " *" : ""}
                        </Text>
                        <If when={!cur().corrupted && !cur().destroyed && !m().unrevealed}>
                          <Button size="sm" variant="ghost" label="×" tooltip={s().unseedAffix} onPress={() => dropMod(m())} />
                        </If>
                      </View>
                    )}
                  </Each>
                  <If when={(cur().catalystQuality ?? 0) > 0}>
                    <Text style={{ fontFamily: BODY, fontSize: 11, color: C.muted }}>
                      {s().catalyst}: {marketLabel(CATALYST_TAGS.find((t) => t.id === cur().catalystTag)?.marketName ?? "Catalyst")}{" "}
                      {cur().catalystQuality}%
                    </Text>
                  </If>
                  <If when={cur().unmatched.length}>
                    <Text style={{ fontFamily: BODY, fontSize: 11, color: C.dim }}>
                      {s().unmatched}: {cur().unmatched.join("; ")}
                    </Text>
                  </If>
                  <Text style={{ fontFamily: BODY, fontSize: 11, color: C.dim }}>
                    open P {openSlots(cur(), "prefix")} S {openSlots(cur(), "suffix")}
                  </Text>
                  <Button
                    size="sm"
                    variant="ghost"
                    label={s().reset}
                    onPress={() => {
                      if (!pool()) return;
                      item.set(blankItem(pool()!, ilvl()));
                      stats.set({ ...stats(), basesConsumed: stats().basesConsumed + 1, totalCost: stats().totalCost + baseCost() });
                    }}
                  />
                </View>
              )}
            </If>
          </View>

          {/* Center: craft bench */}
          <View style={{ ...PANEL, width: 300, padding: 12, gap: 8, minWidth: 280 }}>
            <Segmented
              label={s().modeManual}
              value={benchMode()}
              onChange={(v) => benchMode.set(v as BenchMode)}
              items={[
                { value: "manual", label: s().modeManual },
                { value: "batch", label: s().modeBatch },
              ]}
            />
            <If when={benchMode() === "manual"}>
              <Text style={{ fontFamily: BODY, fontSize: 11, color: C.dim }}>{s().gradeHint}</Text>
              <Segmented
                label={s().grade}
                value={String(grade())}
                onChange={(v) => grade.set(Number(v) as OrbGrade)}
                items={[
                  { value: "1", label: "I" },
                  { value: "2", label: "II" },
                  { value: "3", label: "III" },
                ]}
              />
              <Each of={CURRENCY_GROUPS}>
                {(g) => {
                  const groupOmens = () => omensForCurrencies(g().currencyIds);
                  return (
                    <View class="gap-1">
                      <Text style={{ fontFamily: BODY, fontSize: 12, fontWeight: "700", color: C.muted }}>{groupLabel(g().id)}</Text>
                      <Each of={g().currencyIds.map((id) => currencyDef(id))}>
                        {(c) => {
                          const why = () =>
                            it()
                              ? canUse(c().id, { ...it()!, itemLevel: ilvl() }, {
                                  grade: grade(),
                                  omens: omens(),
                                  essenceFamilyId: c().id === "essence" ? targets()[0]?.familyId : undefined,
                                  catalystTag: c().id === "catalyst" ? catalystTag() : undefined,
                                })
                              : s().noItem;
                          return (
                            <View class="gap-1">
                              <If when={c().id === "catalyst"}>
                                <Select
                                  label={s().catalystTag}
                                  value={catalystTag()}
                                  onChange={(v) => catalystTag.set(v)}
                                  options={CATALYST_TAGS.map((t) => ({ value: t.id, title: marketLabel(t.marketName) }))}
                                />
                              </If>
                              <Button
                                size="sm"
                                variant={focusCurrency() === c().id ? "primary" : "ghost"}
                                label={currencyLabel(c().id)}
                                disabled={!it() || !!why()}
                                tooltip={
                                  c().id === "essence" && !targets()[0]
                                    ? s().essenceNeedsTarget
                                    : (why() ?? undefined)
                                }
                                onPress={() => useCurrency(c().id)}
                              />
                            </View>
                          );
                        }}
                      </Each>
                      <If when={groupOmens().length}>
                        <Each of={groupOmens()}>
                          {(o) => (
                            <Button
                              size="sm"
                              variant={
                                omens().some((x) => x.id === o().id)
                                  ? "primary"
                                  : focusCurrency() && o().steers.includes(focusCurrency()!)
                                    ? "default"
                                    : "ghost"
                              }
                              label={omenLabel(o().marketName, o().label)}
                              tooltip={language()?.startsWith("zh") ? o().label : o().marketName}
                              onPress={() => omens.set(toggleOmen(omens(), o().id))}
                            />
                          )}
                        </Each>
                      </If>
                      <If when={g().id === "abyss" && revealChoices()}>
                        {(choices) => (
                          <View class="gap-1">
                            <Text style={{ fontFamily: BODY, fontSize: 12, color: C.gold }}>{s().revealPick}</Text>
                            <Each of={choices()}>
                              {(ch) => (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  label={`${ch().kind === "prefix" ? "P" : "S"} ${sayMod(ch().text)} (L${ch().level})${ch().exclusive ? ` [${s().exclusive}]` : ""}`}
                                  onPress={() => pickReveal(ch())}
                                />
                              )}
                            </Each>
                            <If when={canRerollReveal()}>
                              <Button size="sm" label={s().rerollReveal} onPress={rerollReveal} />
                            </If>
                          </View>
                        )}
                      </If>
                    </View>
                  );
                }}
              </Each>
              <Text style={{ fontFamily: BODY, fontSize: 11, color: C.dim }}>{s().unsim}</Text>
              <Each of={UNIMPLEMENTED_LABELS}>
                {(u) => (
                  <Text style={{ fontFamily: BODY, fontSize: 11, color: C.dim }}>
                    {u().label}: {u().reason}
                  </Text>
                )}
              </Each>
            </If>
            <If when={benchMode() === "batch"}>
              <Text style={{ fontFamily: BODY, fontSize: 12, color: C.muted }}>{s().scriptSteps}</Text>
              <View class="flex-row gap-2 flex-wrap">
                <Button size="sm" variant="ghost" label={s().scriptFromPlan} disabled={!plans().length && !it()} onPress={() => loadScriptFromPlan()} />
                <Button size="sm" variant="ghost" label={s().scriptAdd} onPress={addScriptStep} />
                <Button size="sm" variant="ghost" label={s().scriptClear} disabled={!scriptSteps().length} onPress={() => scriptSteps.set([])} />
              </View>
              <Each of={scriptSteps()} key="index">
                {(step, index) => (
                  <View class="gap-1">
                    <Select
                      label={`${index() + 1}`}
                      value={step().currency}
                      onChange={(v) =>
                        patchScriptStep(index(), {
                          currency: v as CurrencyId,
                          label: scriptCurrencies().find((c) => c.value === v)?.title ?? v,
                        })
                      }
                      options={scriptCurrencies()}
                    />
                    <View class="flex-row gap-2">
                      <Button
                        size="sm"
                        variant={step().untilHit ? "primary" : "ghost"}
                        label={s().scriptUntilHit}
                        onPress={() =>
                          patchScriptStep(index(), {
                            untilHit: !step().untilHit,
                            maxAttempts: step().untilHit ? undefined : 40,
                          })
                        }
                      />
                      <Button size="sm" variant="ghost" label="×" onPress={() => removeScriptStep(index())} />
                    </View>
                  </View>
                )}
              </Each>
              <Button size="sm" label={s().batchRun} disabled={!it() || !targets().length} onPress={runBatch} />
            </If>
          </View>

          {/* Right: goals + analysis */}
          <View style={{ ...PANEL, flex: 1.4, padding: 12, gap: 8, minWidth: 280 }}>
            <If when={benchMode() === "batch" && batch()}>
              {(b) => (
                <View class="gap-1">
                  <Text style={{ fontFamily: BODY, fontSize: 12, fontWeight: "700", color: C.gold }}>{s().batchResult}</Text>
                  <Text style={{ fontFamily: BODY, fontSize: 11, color: C.text }}>
                    {b().trials} · hit {(b().hitRate * 100).toFixed(0)}% · median {formatPrice(b().median)} · p90 {formatPrice(b().p90)} · mean{" "}
                    {formatPrice(b().mean)}
                  </Text>
                  <Text style={{ fontFamily: BODY, fontSize: 11, color: C.muted }}>
                    {s().good} {b().good} · {s().semi} {b().semi} · {s().fail} {b().failed}
                  </Text>
                </View>
              )}
            </If>
            <Text style={{ fontFamily: BODY, fontSize: 12, fontWeight: "700", color: C.gold }}>{s().targetsSelected}</Text>
            <If when={targetChips().length} else={<Text tone="muted">{s().none}</Text>}>
              <View class="flex-row gap-2 flex-wrap">
                <Each of={targetChips()}>
                  {(chip) => (
                    <Button size="sm" variant="primary" label={`× ${chip().text}`} onPress={() => toggleTarget(chip().id)} />
                  )}
                </Each>
              </View>
            </If>
            <Text style={{ fontFamily: BODY, fontSize: 11, color: C.dim }}>{s().poolLegend}</Text>
            <View class="flex-row gap-2">
              <Button size="sm" variant={showAll() ? "ghost" : "primary"} label={s().remaining} onPress={() => showAll.set(false)} />
              <Button size="sm" variant={showAll() ? "primary" : "ghost"} label={s().all} onPress={() => showAll.set(true)} />
              <Button size="sm" label={s().plans} disabled={!it() || !targets().length} onPress={() => void makePlans()} />
            </View>
            <CraftPoolPanel
              item={it()}
              pool={pool()}
              entries={entries()}
              targets={targets()}
              say={sayMod}
              onToggleTarget={toggleTarget}
              onSeed={seedFromPool}
            />
            <If when={benchMode() === "manual" && batch()}>
              {(b) => (
                <View class="gap-1">
                  <Text style={{ fontFamily: BODY, fontSize: 12, fontWeight: "700", color: C.gold }}>{s().batchResult}</Text>
                  <Text style={{ fontFamily: BODY, fontSize: 11, color: C.text }}>
                    {b().trials} · hit {(b().hitRate * 100).toFixed(0)}% · median {formatPrice(b().median)} · p90 {formatPrice(b().p90)}
                  </Text>
                </View>
              )}
            </If>
            <Text style={{ fontFamily: BODY, fontSize: 12, color: C.muted }}>{s().plans}</Text>
            <Each of={plans()}>
              {(p) => (
                <View class="gap-1">
                  <Text style={{ fontFamily: BODY, fontSize: 12, fontWeight: "700", color: report()?.choice === p().id ? C.gold : C.goldHi }}>
                    {report()?.choice === p().id ? "▸ " : ""}
                    {p().title}
                    {p().estimated ? ` (${s().estimate})` : ""}
                  </Text>
                  <Text style={{ fontFamily: BODY, fontSize: 11, color: C.text }}>
                    {(p().hitChance * 100).toFixed(2)}% · {formatPrice(p().expectedCost)}
                    {p().medianCost != null ? ` · med ${formatPrice(p().medianCost)}` : ""}
                    {p().p90Cost != null ? ` · p90 ${formatPrice(p().p90Cost)}` : ""}
                    {p().note ? ` · ${p().note}` : ""}
                  </Text>
                  <If when={p().steps.length}>
                    <Button size="sm" variant="ghost" label={s().loadPlanToBatch} onPress={() => loadScriptFromPlan(p().id)} />
                  </If>
                </View>
              )}
            </Each>
            <If when={worth()}>
              <Text style={{ fontFamily: BODY, fontSize: 11, color: C.muted }}>{s().worth}</Text>
              <WorthBlock worth={worth()} />
            </If>
            <Text style={{ fontFamily: BODY, fontSize: 12, color: C.muted }}>{s().ai}</Text>
            <If when={agents().length} else={<Text tone="muted">{s().noAgent}</Text>}>
              <View class="flex-row gap-2">
                <Select label={s().ai} value={agent()} onChange={(v) => agent.set(v)} options={agents().map((a) => ({ value: a.id, title: a.name }))} />
                <Button size="sm" label={s().ask} disabled={!plans().length || ai()?.state === "running"} onPress={ask} />
              </View>
            </If>
            <If when={report()?.why}>
              <Text style={{ fontFamily: BODY, fontSize: 12, color: C.text }}>{report()!.why}</Text>
              <Text style={{ fontFamily: BODY, fontSize: 12, color: C.muted }}>{report()!.stop}</Text>
            </If>
            <If when={ai()?.state === "done" && !report()?.why && ai()?.raw}>
              <Text style={{ fontFamily: BODY, fontSize: 12, color: C.text }}>{ai()!.raw}</Text>
            </If>
            <Button size="sm" variant="ghost" label={historyOpen() ? s().historyHide : s().historyShow} onPress={() => historyOpen.set(!historyOpen())} />
            <If when={historyOpen()}>
              <If when={!history().length}>
                <Text tone="muted">{s().none}</Text>
              </If>
              <Each of={history().slice(0, 12)}>
                {(h) => (
                  <Text style={{ fontFamily: BODY, fontSize: 11, color: C.dim }}>
                    {h().currency}
                    {(h().grade ?? 0) > 1 ? ` ${h().grade}` : ""} · {formatPrice(h().cost)}
                  </Text>
                )}
              </Each>
            </If>
          </View>
        </View>
      </Scroll>
    </View>
  );
}

function worthOf(w?: Worth | null): { dps?: number; ehp?: number } | undefined {
  if (!w) return undefined;
  return { dps: w.dps?.diff, ehp: w.ehp?.diff };
}

/** Current item plus missing target families at their best reachable tier (for trial scoring). */
function withTargets(item: CraftItem, pool: CraftPool, targets: TargetAffix[]): CraftItem {
  const mods = [...item.mods];
  for (const t of targets) {
    if (mods.some((m) => m.familyId === t.familyId && (t.minLevel == null || (m.level ?? 0) >= t.minLevel))) continue;
    const fam = pool.families.find((f) => f.id === t.familyId);
    if (!fam) continue;
    const tier =
      (t.tierId && fam.tiers.find((x) => x.id === t.tierId)) ||
      fam.tiers.find((x) => x.level <= item.itemLevel && (t.minLevel == null || x.level >= t.minLevel)) ||
      fam.tiers.find((x) => x.level <= item.itemLevel);
    if (!tier) continue;
    if (openSlots({ ...item, mods }, fam.kind) <= 0) continue;
    mods.push({
      kind: fam.kind,
      text: tier.lines[0] ?? tier.affix,
      modId: tier.id,
      familyId: fam.id,
      group: fam.group,
      level: tier.level,
    });
  }
  return {
    ...item,
    rarity: mods.some((m) => m.kind === "prefix" || m.kind === "suffix") ? (item.rarity === "normal" ? "rare" : item.rarity) : item.rarity,
    mods,
  };
}
