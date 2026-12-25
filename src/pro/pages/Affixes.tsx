import { signal, View } from "nsh";
import { Button, Text } from "../../ui";
import { BODY, C } from "../../ui/launcher";
import { PANEL } from "../../AnalysisView";
import { insightShown } from "../../editor/BuildEditor";
import { t } from "../../editor/i18n";
import { build, pob } from "../../editor/session";
import { ProShell, WorthBlock, type Worth } from "./shared";

type SlotInfo = { slot: string; label: string; id: number; name: string; mods: { index: number; text: string; kind: string }[] };
type Row = { slot: string; label: string; name: string; mod?: number; worth: Worth };

export function AffixesPage() {
  const rows = signal<Row[]>([]);
  const progress = signal<{ done: number; total: number } | null>(null);
  const error = signal<string | null>(null);
  let stop = false;

  const run = async () => {
    if (!build.open() || !insightShown("affixes")) return;
    stop = false;
    error.set(null);
    rows.set([]);
    try {
      const list = await pob<{ slots: SlotInfo[] }>("affixes.list");
      const targets = list.slots.flatMap((s) => [{ slot: s.slot, label: s.label, name: s.name }]);
      progress.set({ done: 0, total: Math.min(targets.length, 12) });
      const out: Row[] = [];
      for (let i = 0; i < targets.length && i < 12; i++) {
        if (stop) break;
        const target = targets[i]!;
        const r = await pob<Row>("affixes.analyze", { slot: target.slot });
        out.push(r);
        rows.set([...out]);
        progress.set({ done: i + 1, total: Math.min(targets.length, 12) });
      }
    } catch (e) {
      error.set(String((e as Error)?.message ?? e));
    } finally {
      progress.set(null);
    }
  };

  return (
    <ProShell
      toolbar={
        <>
          <Text tone="muted" class="flex-1">
            {progress() ? t("proProgress").replace("{done}", String(progress()!.done)).replace("{total}", String(progress()!.total)) : t("proAffixes")}
          </Text>
          <If when={progress()}>
            <Button size="sm" variant="ghost" label={t("proStop")} onPress={() => (stop = true)} />
          </If>
          <Button size="sm" label={t("proRun")} disabled={!!progress() || build.busy()} onPress={() => void run()} />
        </>
      }
    >
      <If when={error()}>{(e) => <Text tone="danger">{e()}</Text>}</If>
      <Each of={rows()}>
        {(r) => (
          <View style={{ ...PANEL, padding: 14, gap: 8 }}>
            <Text style={{ fontFamily: BODY, fontSize: 13, fontWeight: "700", color: C.goldHi }}>
              {r().label}: {r().name}
            </Text>
            <Text style={{ fontFamily: BODY, fontSize: 11, color: C.muted }}>{t("proWorth")}</Text>
            <WorthBlock worth={r().worth} />
          </View>
        )}
      </Each>
    </ProShell>
  );
}
