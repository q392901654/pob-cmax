import { resource, signal, View } from "nsh";
import { Button, Select, Text } from "../../ui";
import { BODY, C } from "../../ui/launcher";
import { PANEL } from "../../AnalysisView";
import { insightShown } from "../../editor/BuildEditor";
import { t } from "../../editor/i18n";
import { build, pob } from "../../editor/session";
import { ProShell } from "./shared";

type Skill = { index: number; label: string; main: boolean };
type Result = { group: number; label: string; analysis: { zones: { key: string; label: string; strength: number; sources: { name: string; value: string }[] }[] } };

export function SkillBreakPage() {
  const group = signal("");
  const result = signal<Result | null>(null);
  const busy = signal(false);
  const skills = resource(
    () => build.open() && insightShown("skillbreak") && build.revision(),
    async () => {
      const r = await pob<{ skills: Skill[]; main: number }>("skillbreak.skills");
      if (!group() && r.skills[0]) group.set(String(r.main || r.skills[0].index));
      return r;
    },
  );

  const run = async () => {
    busy.set(true);
    try {
      result.set(await pob<Result>("skillbreak.analyze", { group: Number(group()) }));
    } finally {
      busy.set(false);
    }
  };

  return (
    <ProShell
      toolbar={
        <>
          <Text tone="muted">{t("proSkill")}</Text>
          <Select
            label={t("proSkill")}
            value={group()}
            onChange={(v) => group.set(v)}
            options={(skills()?.skills ?? []).map((s) => ({ value: String(s.index), title: s.label }))}
          />
          <View class="flex-1" />
          <Button size="sm" label={t("proRun")} disabled={busy() || build.busy() || !group()} onPress={() => void run()} />
        </>
      }
    >
      <If when={result()}>
        {(r) => (
          <View class="gap-3">
            <Text style={{ fontFamily: BODY, fontSize: 14, fontWeight: "700", color: C.goldHi }}>{r().label}</Text>
            <Each of={r().analysis.zones}>
              {(z) => (
                <View style={{ ...PANEL, padding: 14, gap: 6 }}>
                  <Text style={{ fontFamily: BODY, fontSize: 13, fontWeight: "700", color: C.gold }}>{z().label || z().key}</Text>
                  <Each of={z().sources.slice(0, 16)}>
                    {(s) => (
                      <Text style={{ fontFamily: BODY, fontSize: 12, color: C.text }}>
                        {s().name} {s().value}
                      </Text>
                    )}
                  </Each>
                </View>
              )}
            </Each>
          </View>
        )}
      </If>
    </ProShell>
  );
}
