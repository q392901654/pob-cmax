import { resource, signal, View } from "nsh";
import { Button, Text } from "../../ui";
import { BODY, C } from "../../ui/launcher";
import { PANEL } from "../../AnalysisView";
import { insightShown } from "../../editor/BuildEditor";
import { t } from "../../editor/i18n";
import { build, pob } from "../../editor/session";
import { ProShell } from "./shared";

type Zone = { key: string; label: string; strength: number; sources: { name: string; value: string }[] };
type Analysis = { zones: Zone[]; missing?: string };

export function MultipliersPage() {
  const bump = signal(0);
  const data = resource(
    () => build.open() && insightShown("multipliers") && `${build.revision()}:${bump()}`,
    () => pob<Analysis>("multipliers.analyze"),
  );

  return (
    <ProShell
      toolbar={
        <>
          <Text tone="muted" class="flex-1">
            {t("proMultipliers")}
          </Text>
          <Button size="sm" label={t("proRun")} disabled={build.busy()} onPress={() => bump.update((n) => n + 1)} />
        </>
      }
    >
      <If when={data.error}>{(e) => <Text tone="danger">{String(e())}</Text>}</If>
      <If when={data()?.missing}>
        <View style={{ ...PANEL, padding: 16 }}>
          <Text style={{ fontFamily: BODY, fontSize: 13, color: C.dim }}>{t("proNoZones")}</Text>
        </View>
      </If>
      <Each of={data()?.zones ?? []}>
        {(z) => (
          <View style={{ ...PANEL, padding: 14, gap: 8 }}>
            <View class="flex-row items-center gap-2">
              <Text style={{ fontFamily: BODY, fontSize: 13, fontWeight: "700", color: C.goldHi }}>{z().label || z().key}</Text>
              <Text style={{ fontFamily: BODY, fontSize: 11, color: C.dim }}>
                {t("proZone")} · {z().strength}
              </Text>
            </View>
            <Text style={{ fontFamily: BODY, fontSize: 11, color: C.muted }}>{t("proSources")}</Text>
            <Each of={z().sources.slice(0, 24)}>
              {(s) => (
                <View class="flex-row gap-2">
                  <Text class="flex-1" style={{ fontFamily: BODY, fontSize: 12, color: C.text }}>
                    {s().name}
                  </Text>
                  <Text style={{ fontFamily: BODY, fontSize: 12, color: C.muted }}>{s().value}</Text>
                </View>
              )}
            </Each>
          </View>
        )}
      </Each>
    </ProShell>
  );
}
