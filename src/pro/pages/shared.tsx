import { Scroll, View } from "nsh";
import { Text } from "../../ui";
import { BODY, C } from "../../ui/launcher";
import { PANEL } from "../../AnalysisView";
import { build } from "../../editor/session";
import { t } from "../../editor/i18n";

export function ProShell(props: { children: unknown; toolbar?: unknown }) {
  return (
    <View class="flex-1">
      <If when={!build.open()}>
        <View style={{ ...PANEL, flex: 1, margin: 16, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: BODY, fontSize: 13, color: C.dim }}>{t("proEmpty")}</Text>
        </View>
      </If>
      <If when={build.open()}>
        <View class="flex-1">
          <If when={props.toolbar}>
            <View class="h-12 flex-row items-center gap-3 border-b border-border px-4">{props.toolbar as never}</View>
          </If>
          <Scroll class="flex-1" contentClass="gap-3 p-4">
            {props.children as never}
          </Scroll>
        </View>
      </If>
    </View>
  );
}

export function StatDiff(props: { label: string; diff?: number | null; percent?: number | null }) {
  const d = props.diff ?? 0;
  const color = d > 0 ? C.gold : d < 0 ? "#c45c5c" : C.dim;
  const text = `${d > 0 ? "+" : ""}${Math.round(d).toLocaleString()}${props.percent != null ? ` (${props.percent > 0 ? "+" : ""}${props.percent.toFixed(1)}%)` : ""}`;
  return (
    <View class="flex-row gap-2">
      <Text style={{ fontFamily: BODY, fontSize: 12, color: C.muted, width: 48 }}>{props.label}</Text>
      <Text style={{ fontFamily: BODY, fontSize: 12, color, fontWeight: "700" }}>{text}</Text>
    </View>
  );
}

export type Worth = {
  dps?: { diff?: number; percent?: number | null };
  ehp?: { diff?: number; percent?: number | null };
  life?: { diff?: number; percent?: number | null };
  es?: { diff?: number; percent?: number | null };
};

export function WorthBlock(props: { worth?: Worth | null }) {
  const w = props.worth;
  if (!w) return null;
  return (
    <View class="gap-1">
      <StatDiff label={t("proDps")} diff={w.dps?.diff} percent={w.dps?.percent} />
      <StatDiff label={t("proEhp")} diff={w.ehp?.diff} percent={w.ehp?.percent} />
    </View>
  );
}
