import { signal, View } from "nsh";
import { Pob } from "pobt/native";
import { Button, Segmented, Text, TextArea } from "../../ui";
import { BODY, C } from "../../ui/launcher";
import { PANEL } from "../../AnalysisView";
import { tradeShown } from "../../editor/BuildEditor";
import { t } from "../../editor/i18n";
import { loadMarket } from "../../editor/market-realm";
import { build, pob, service } from "../../editor/session";
import { ProShell, WorthBlock } from "./shared";

type ShopRow = { slot: string; label: string; name: string; worth?: { dps?: { diff?: number }; ehp?: { diff?: number } }; search?: string };
type UniqueRow = { name: string; base: string; result?: { best?: { dps?: { diff?: number }; ehp?: { diff?: number }; slot?: string } } };
type RouteStep = { what: string; cost: string; dps?: number; ehp?: number };

export function GearUpPage() {
  const code = signal("");
  const rows = signal<ShopRow[]>([]);
  const busy = signal(false);
  const error = signal<string | null>(null);

  const run = async () => {
    busy.set(true);
    error.set(null);
    rows.set([]);
    try {
      const mine = await pob<{ gear: { slot: string; label: string; name: string; id: number }[] }>("overview.read");
      // Open reference briefly via evaluate of its gear names as trade searches (no second build process).
      const out: ShopRow[] = [];
      for (const g of (mine.gear ?? []).slice(0, 10)) {
        if (!g.name) continue;
        let worth;
        try {
          const r = await pob<{ worth: ShopRow["worth"] }>("affixes.analyze", { slot: g.slot });
          worth = r.worth;
        } catch {
          /* skip */
        }
        out.push({ slot: g.slot, label: g.label, name: g.name, worth, search: g.name });
        rows.set([...out]);
      }
      if (code().trim()) {
        // Keep code for the user to open as another build; shopping list above is "upgrade current slots".
        void code();
      }
    } catch (e) {
      error.set(String((e as Error)?.message ?? e));
    } finally {
      busy.set(false);
    }
  };

  return (
    <ProShell
      toolbar={
        <>
          <Text tone="muted" class="flex-1">
            {t("proShopping")}
          </Text>
          <Button size="sm" label={t("proRun")} disabled={busy() || !tradeShown("gear")} onPress={() => void run()} />
        </>
      }
    >
      <TextArea value={code()} onChange={(v) => code.set(v)} placeholder={t("proRefCode")} accessibilityLabel={t("proRefCode")} class="min-h-[72px]" />
      <If when={error()}>{(e) => <Text tone="danger">{e()}</Text>}</If>
      <Each of={rows()}>
        {(r) => (
          <View style={{ ...PANEL, padding: 12, gap: 6 }}>
            <Text style={{ fontFamily: BODY, fontSize: 13, fontWeight: "700", color: C.goldHi }}>
              {r().label}: {r().name}
            </Text>
            <WorthBlock worth={r().worth as never} />
          </View>
        )}
      </Each>
    </ProShell>
  );
}

export function UniquesPage() {
  const rows = signal<UniqueRow[]>([]);
  const busy = signal(false);
  const progress = signal<{ done: number; total: number } | null>(null);
  let stop = false;

  const run = async () => {
    stop = false;
    busy.set(true);
    rows.set([]);
    try {
      const items = await pob<{ slots: { name: string; label: string; itemId: number }[]; items: { id: number; base?: string; rarity?: string }[] }>("items.read");
      const worn = items.slots.map((s) => items.items.find((i) => i.id === s.itemId)).find((i) => i?.base);
      const base = worn?.base ?? "";
      const list = await pob<{ uniques: { name: string; base: string }[] }>("gear.uniques", { base, limit: 8 });
      const out: UniqueRow[] = list.uniques.map((u) => ({ ...u }));
      rows.set(out);
      progress.set({ done: 0, total: out.length });
      for (let i = 0; i < out.length; i++) {
        if (stop) break;
        const u = out[i]!;
        try {
          const ev = await pob<{ results: { best?: UniqueRow["result"] extends { best?: infer B } ? B : never }[] }>("bridge.evaluate", {
            items: [{ id: String(i), item: { name: u.name, typeLine: u.base || base, frameType: 3 } }],
          });
          out[i]!.result = { best: ev.results?.[0]?.best as never };
        } catch {
          /* skip */
        }
        rows.set([...out]);
        progress.set({ done: i + 1, total: out.length });
      }
    } finally {
      busy.set(false);
      progress.set(null);
    }
  };

  return (
    <ProShell
      toolbar={
        <>
          <Text tone="muted" class="flex-1">
            {progress() ? t("proProgress").replace("{done}", String(progress()!.done)).replace("{total}", String(progress()!.total)) : t("proUniques")}
          </Text>
          <If when={busy()}>
            <Button size="sm" variant="ghost" label={t("proStop")} onPress={() => (stop = true)} />
          </If>
          <Button size="sm" label={t("proTryUnique")} disabled={busy()} onPress={() => void run()} />
        </>
      }
    >
      <Each of={rows()}>
        {(r) => (
          <View style={{ ...PANEL, padding: 12, gap: 6 }}>
            <Text style={{ fontFamily: BODY, fontSize: 13, fontWeight: "700", color: C.goldHi }}>
              {r().name} <Text style={{ color: C.dim, fontWeight: "400" }}>{r().base}</Text>
            </Text>
            <WorthBlock worth={r().result?.best as never} />
          </View>
        )}
      </Each>
    </ProShell>
  );
}

export function AlternativesPage() {
  const hint = signal("");
  const url = signal("");
  const busy = signal(false);

  const run = async () => {
    busy.set(true);
    try {
      const game = service.game() ?? "poe1";
      const { realm, league } = await loadMarket(game);
      const overview = await pob<{ gear: { name: string; slot: string }[] }>("overview.read");
      const top = overview.gear?.[0];
      hint.set(top?.name ?? "");
      if (!top?.name || !league) return;
      const searchBody = {
        query: { status: { option: "online" }, name: top.name.split(",")[0]?.trim(), stats: [{ type: "and", filters: [] }] },
        sort: { price: "asc" },
      };
      const answered = JSON.parse(await Pob.tradeSearch(JSON.stringify({ realm: realm.id, league, search: searchBody, limit: 5 }))) as { url?: string };
      url.set(answered.url ?? "");
    } finally {
      busy.set(false);
    }
  };

  return (
    <ProShell
      toolbar={
        <>
          <Text tone="muted" class="flex-1">
            {t("proAlts")}
          </Text>
          <Button size="sm" label={t("proAltSearch")} disabled={busy()} onPress={() => void run()} />
        </>
      }
    >
      <View style={{ ...PANEL, padding: 14, gap: 8 }}>
        <Text style={{ fontFamily: BODY, fontSize: 13, color: C.text }}>{hint() || t("proEmpty")}</Text>
        <If when={url()}>
          <Button size="sm" label={t("proSearch")} onPress={() => Pob.openUrl(url())} />
        </If>
      </View>
    </ProShell>
  );
}

export function UpgradePage() {
  const budget = signal<"low" | "mid" | "high">("mid");
  const route = signal<RouteStep[]>([]);
  const busy = signal(false);

  const run = async () => {
    busy.set(true);
    route.set([]);
    try {
      const list = await pob<{ slots: { slot: string; label: string; name: string }[] }>("affixes.list");
      const scored: { slot: string; label: string; name: string; dps: number; ehp: number }[] = [];
      const cap = budget() === "low" ? 3 : budget() === "mid" ? 5 : 8;
      for (const s of list.slots.slice(0, cap)) {
        try {
          const r = await pob<{ worth: { dps?: { diff?: number }; ehp?: { diff?: number } } }>("affixes.analyze", { slot: s.slot });
          scored.push({ slot: s.slot, label: s.label, name: s.name, dps: r.worth?.dps?.diff ?? 0, ehp: r.worth?.ehp?.diff ?? 0 });
        } catch {
          /* skip */
        }
      }
      scored.sort((a, b) => b.dps - a.dps);
      const cost = budget() === "low" ? "≈ few chaos" : budget() === "mid" ? "≈ 1–5 divine" : "≈ 10+ divine";
      route.set(
        scored.slice(0, 3).map((s) => ({
          what: `Upgrade ${s.label} (${s.name})`,
          cost,
          dps: s.dps,
          ehp: s.ehp,
        })),
      );
    } finally {
      busy.set(false);
    }
  };

  return (
    <ProShell
      toolbar={
        <>
          <Text tone="muted">{t("proBudget")}</Text>
          <Segmented
            items={[
              { value: "low", label: t("proLow") },
              { value: "mid", label: t("proMid") },
              { value: "high", label: t("proHigh") },
            ]}
            value={budget()}
            onChange={(v) => budget.set(v as "low" | "mid" | "high")}
            label={t("proBudget")}
          />
          <View class="flex-1" />
          <Button size="sm" label={t("proRun")} disabled={busy()} onPress={() => void run()} />
        </>
      }
    >
      <Text style={{ fontFamily: BODY, fontSize: 12, color: C.muted }}>{t("proRoute")}</Text>
      <Each of={route()}>
        {(s) => (
          <View style={{ ...PANEL, padding: 12, gap: 4 }}>
            <Text style={{ fontFamily: BODY, fontSize: 13, fontWeight: "700", color: C.goldHi }}>{s().what}</Text>
            <Text style={{ fontFamily: BODY, fontSize: 12, color: C.text }}>{s().cost}</Text>
            <WorthBlock worth={{ dps: { diff: s().dps }, ehp: { diff: s().ehp } }} />
          </View>
        )}
      </Each>
    </ProShell>
  );
}

