import { resource, signal, View } from "nsh";
import { Button, Input, Text } from "../../ui";
import { BODY, C } from "../../ui/launcher";
import { PANEL } from "../../AnalysisView";
import { insightShown } from "../../editor/BuildEditor";
import { t } from "../../editor/i18n";
import { build, pob } from "../../editor/session";
import { ProShell } from "./shared";

type DefenceData = { stats: { key: string; value: number }[]; enemyLevel?: number; enemyAccuracy?: number };

export function DefencePage() {
  const level = signal("84");
  const accuracy = signal("1000");
  const bump = signal(0);
  const probing = signal(false);
  const probed = signal<DefenceData | null>(null);
  const data = resource(
    () => build.open() && insightShown("defence") && `${build.revision()}:${bump()}`,
    () => pob<DefenceData>("defence.read"),
  );
  const shown = () => probed() ?? data();

  const probe = async () => {
    probing.set(true);
    try {
      probed.set(
        await pob<DefenceData>("defence.probe", {
          enemyLevel: Number(level()) || undefined,
          enemyAccuracy: Number(accuracy()) || undefined,
        }),
      );
    } finally {
      probing.set(false);
    }
  };

  return (
    <ProShell
      toolbar={
        <>
          <Text tone="muted">{t("proEnemyLevel")}</Text>
          <Input value={level()} onChange={(v) => level.set(v)} class="w-20" />
          <Text tone="muted">{t("proEnemyAcc")}</Text>
          <Input value={accuracy()} onChange={(v) => accuracy.set(v)} class="w-24" />
          <View class="flex-1" />
          <Button size="sm" label={t("proProbe")} disabled={probing() || build.busy()} onPress={() => void probe()} />
        </>
      }
    >
      <View style={{ ...PANEL, padding: 14, gap: 6 }}>
        <If when={probed()}>
          <Text style={{ fontFamily: BODY, fontSize: 11, color: C.muted }}>
            {t("proEnemyLevel")} {probed()!.enemyLevel ?? "—"} · {t("proEnemyAcc")} {probed()!.enemyAccuracy ?? "—"}
          </Text>
        </If>
        <Each of={shown()?.stats ?? []}>
          {(s) => (
            <View class="flex-row gap-3">
              <Text class="flex-1" style={{ fontFamily: BODY, fontSize: 12, color: C.text }}>
                {s().key}
              </Text>
              <Text style={{ fontFamily: BODY, fontSize: 12, color: C.gold, fontWeight: "700" }}>{s().value.toLocaleString()}</Text>
            </View>
          )}
        </Each>
      </View>
    </ProShell>
  );
}
