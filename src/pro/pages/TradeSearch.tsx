import { signal, View } from "nsh";
import { Pob } from "pobt/native";
import { Button, Select, Text } from "../../ui";
import { BODY, C } from "../../ui/launcher";
import { PANEL } from "../../AnalysisView";
import { listingModLines, type Listing } from "../../pricecheck/core/listing";
import { tradeShown } from "../../editor/BuildEditor";
import { t } from "../../editor/i18n";
import { loadMarket } from "../../editor/market-realm";
import { build, pob, service } from "../../editor/session";
import { ProShell, WorthBlock } from "./shared";

type EvalResult = {
  id: string;
  ok: boolean;
  error?: string;
  best?: { slot?: string; label?: string; dps?: { diff?: number; percent?: number }; ehp?: { diff?: number; percent?: number } };
  mods?: { text: string; affix?: string; tier?: number; pending?: boolean }[];
  name?: string;
};

type Row = {
  listing: Listing;
  rank: number;
  vsAvg: "above" | "below" | "avg";
  amount: number;
  currency: string;
  result?: EvalResult;
};

const LIMIT = 8;

function chaosOf(amount: number, currency: string, divine: number) {
  if (currency === "chaos" || currency === "c") return amount;
  if (currency === "divine" || currency === "d") return amount * divine;
  return amount;
}

export function TradeSearchPage(props: { slotName?: string; slotLabel?: string; onClose?: () => void }) {
  const slot = signal(props.slotName ?? "Helmet");
  const slots = signal<{ name: string; label: string; base?: string }[]>([]);
  const rows = signal<Row[]>([]);
  const busy = signal(false);
  const error = signal<string | null>(null);
  const progress = signal<{ done: number; total: number } | null>(null);
  const bridge = signal<{ listening?: boolean; extensionDir?: string } | null>(null);
  let stop = false;
  void (async () => {
    try {
      bridge.set(JSON.parse(Pob.bridgeInfo() || "{}"));
    } catch {
      bridge.set(null);
    }
  })();

  const loadSlots = async () => {
    const data = await pob<{ slots: { name: string; label: string; itemId: number }[]; items: { id: number; base?: string }[] }>("items.read");
    const items = new Map(data.items.map((i) => [i.id, i]));
    slots.set(
      data.slots
        .filter((s) => !s.name.includes("Flask") && !s.name.includes("Socket"))
        .map((s) => ({ name: s.name, label: s.label, base: items.get(s.itemId)?.base })),
    );
    if (!props.slotName && data.slots[0]) slot.set(data.slots[0].name);
  };

  void loadSlots();

  const search = async () => {
    if (!build.open() || (!tradeShown("link") && !props.slotName)) return;
    stop = false;
    error.set(null);
    rows.set([]);
    busy.set(true);
    try {
      const game = service.game() ?? "poe1";
      const { realm, league } = await loadMarket(game);
      if (!league) throw new Error("no league");
      const chosen = slots().find((s) => s.name === slot()) ?? { name: slot(), label: slot(), base: slot() };
      const base = chosen.base || chosen.label || chosen.name;
      const searchBody = {
        query: { status: { option: "online" }, type: base, stats: [{ type: "and", filters: [] }] },
        sort: { price: "asc" },
      };
      const answered = JSON.parse(await Pob.tradeSearch(JSON.stringify({ realm: realm.id, league, search: searchBody, limit: LIMIT }))) as {
        listings?: Listing[];
        error?: string;
      };
      if (answered.error) throw new Error(answered.error);
      const listings = (answered.listings ?? []).slice(0, LIMIT);
      const divine = 150;
      const avg = listings.length ? listings.reduce((s, l) => s + chaosOf(l.amount, l.currency, divine), 0) / listings.length : 0;
      const prepared: Row[] = listings.map((l, i) => {
        const c = chaosOf(l.amount, l.currency, divine);
        return {
          listing: l,
          rank: i + 1,
          vsAvg: c > avg * 1.05 ? "above" : c < avg * 0.95 ? "below" : "avg",
          amount: l.amount,
          currency: l.currency,
        };
      });
      rows.set(prepared);
      progress.set({ done: 0, total: prepared.length });
      for (let i = 0; i < prepared.length; i++) {
        if (stop) break;
        const l = prepared[i]!.listing;
        const item = {
          name: l.name ?? "",
          typeLine: l.typeLine ?? base,
          frameType: l.name ? 2 : 0,
          explicitMods: l.explicitMods,
          implicitMods: l.implicitMods,
          fracturedMods: l.fracturedMods,
          craftedMods: l.craftedMods,
          enchantMods: l.enchantMods,
        };
        try {
          const ev = await pob<{ results: EvalResult[] }>("bridge.evaluate", { items: [{ id: String(i), item }] });
          prepared[i]!.result = ev.results?.[0];
        } catch (e) {
          prepared[i]!.result = { id: String(i), ok: false, error: String((e as Error)?.message ?? e) };
        }
        rows.set([...prepared]);
        progress.set({ done: i + 1, total: prepared.length });
      }
    } catch (e) {
      error.set(String((e as Error)?.message ?? e));
    } finally {
      busy.set(false);
      progress.set(null);
    }
  };

  const equip = async (row: Row) => {
    const l = row.listing;
    const item = {
      name: l.name ?? "",
      typeLine: l.typeLine ?? "",
      frameType: 2,
      explicitMods: l.explicitMods,
      implicitMods: l.implicitMods,
    };
    await pob("bridge.equip", { item, slot: row.result?.best?.slot ?? slot() });
    await pob("settle");
  };

  return (
    <ProShell
      toolbar={
        <>
          <Text tone="muted">{t("proSlot")}</Text>
          <Select
            label={t("proSlot")}
            value={slot()}
            onChange={(v) => slot.set(v)}
            options={(slots().length ? slots() : [{ name: slot(), label: props.slotLabel ?? slot() }]).map((s) => ({
              value: s.name,
              title: s.label,
            }))}
          />
          <Text tone="muted" class="flex-1">
            {progress()
              ? t("proProgress").replace("{done}", String(progress()!.done)).replace("{total}", String(progress()!.total))
              : t("proLimit").replace("{n}", String(LIMIT))}
          </Text>
          <If when={busy()}>
            <Button size="sm" variant="ghost" label={t("proStop")} onPress={() => (stop = true)} />
          </If>
          <Button size="sm" label={t("proSearch")} disabled={busy()} onPress={() => void search()} />
          <If when={props.onClose}>
            <Button size="sm" variant="ghost" label={t("proRemove")} onPress={props.onClose} />
          </If>
        </>
      }
    >
      <If when={error()}>{(e) => <Text tone="danger">{e()}</Text>}</If>
      <If when={bridge()}>
        <View style={{ ...PANEL, padding: 10, gap: 4 }}>
          <Text style={{ fontFamily: BODY, fontSize: 12, color: C.muted }}>
            {bridge()!.listening ? t("proBridgeOn") : t("proBridgeOff")}
          </Text>
          <If when={bridge()!.extensionDir}>
            <Text style={{ fontFamily: BODY, fontSize: 11, color: C.dim }}>
              {t("proExtDir")} {bridge()!.extensionDir}
            </Text>
          </If>
        </View>
      </If>
      <Each of={rows()}>
        {(r) => (
          <View style={{ ...PANEL, padding: 14, gap: 8 }}>
            <View class="flex-row items-center gap-2">
              <Text style={{ fontFamily: BODY, fontSize: 12, color: C.dim }}>#{r().rank}</Text>
              <Text class="flex-1" style={{ fontFamily: BODY, fontSize: 13, fontWeight: "700", color: C.goldHi }}>
                {r().listing.name || r().listing.typeLine || "Item"}
              </Text>
              <Text style={{ fontFamily: BODY, fontSize: 12, color: C.text }}>
                {r().amount} {r().currency}
              </Text>
              <Text style={{ fontFamily: BODY, fontSize: 11, color: C.muted }}>
                {r().vsAvg === "above" ? t("proAbove") : r().vsAvg === "below" ? t("proBelow") : t("proAvg")}
              </Text>
            </View>
            <If when={r().result?.ok && r().result?.best}>
              <View class="gap-1">
                <Text style={{ fontFamily: BODY, fontSize: 11, color: C.muted }}>
                  {t("proBest")}: {r().result!.best!.label || r().result!.best!.slot}
                </Text>
                <WorthBlock worth={r().result!.best as never} />
                <Button size="sm" label={t("proEquip")} onPress={() => void equip(r())} />
              </View>
            </If>
            <If when={r().result && !r().result!.ok}>
              <Text tone="danger">{r().result!.error}</Text>
            </If>
            <View class="gap-0.5">
              <Each of={r().result?.mods ?? listingModLines(r().listing).map((m) => ({ text: m.text, pending: true }))}>
                {(m) => (
                  <Text style={{ fontFamily: BODY, fontSize: 11, color: C.text }}>
                    {m().affix && m().tier != null
                      ? `${m().affix === "prefix" ? t("proPrefix") : t("proSuffix")}${m().tier} · `
                      : m().pending
                        ? `${t("proPending")} · `
                        : ""}
                    {m().text}
                  </Text>
                )}
              </Each>
            </View>
          </View>
        )}
      </Each>
    </ProShell>
  );
}

export function ItemSearchDialog(props: { slot: { name: string; label: string } | null; onClose: () => void }) {
  return (
    <If when={props.slot}>
      {(s) => (
        <View class="absolute inset-0" style={{ backgroundColor: "rgba(0,0,0,0.55)", zIndex: 40 }}>
          <View class="absolute inset-6" style={{ backgroundColor: C.bg, borderWidth: 1, borderColor: C.trim }}>
            <TradeSearchPage slotName={s().name} slotLabel={s().label} onClose={props.onClose} />
          </View>
        </View>
      )}
    </If>
  );
}
