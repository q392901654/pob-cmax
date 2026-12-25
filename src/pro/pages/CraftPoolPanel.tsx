// Affix pool: prefix | suffix columns, accordion by source (普通 / 深渊 / 精髓…), T# on each row.
import { signal, Text, View } from "nsh";
import {
  canSeedAffix,
  craftStrings,
  groupBySource,
  modTierRank,
  sourceLabel,
  type AffixKind,
  type AffixSource,
  type CraftFamily,
  type CraftItem,
  type CraftPool,
  type CraftTier,
  type PoolEntry,
  type SourceGroup,
  type TargetAffix,
} from "../../craft";
import { Button } from "../../ui";
import { BODY, C } from "../../ui/launcher";

const TIER = "#C4A070";
const ACCENT = "#6B9BD1";

function openKey(kind: AffixKind, source: AffixSource): string {
  return `${kind}:${source}`;
}

export function CraftPoolPanel(props: {
  item: CraftItem | null;
  pool: CraftPool | null;
  entries: PoolEntry[];
  targets: TargetAffix[];
  say: (en: string) => string;
  onToggleTarget: (familyId: string) => void;
  onSeed: (fam: CraftFamily, tier: CraftTier) => void;
}) {
  const s = craftStrings;
  // Default: open 普通 on both sides.
  const open = signal<Set<string>>(new Set(["prefix:normal", "suffix:normal"]));

  const toggle = (kind: AffixKind, source: AffixSource) => {
    const key = openKey(kind, source);
    const next = new Set(open());
    if (next.has(key)) next.delete(key);
    else next.add(key);
    open.set(next);
  };

  const column = (kind: AffixKind) => groupBySource(props.entries, kind);

  return (
    <View class="flex-row gap-2 items-start">
      <PoolColumn
        kind="prefix"
        title={s().prefixes}
        groups={column("prefix")}
        open={open()}
        onToggle={toggle}
        item={props.item}
        pool={props.pool}
        targets={props.targets}
        say={props.say}
        onToggleTarget={props.onToggleTarget}
        onSeed={props.onSeed}
      />
      <PoolColumn
        kind="suffix"
        title={s().suffixes}
        groups={column("suffix")}
        open={open()}
        onToggle={toggle}
        item={props.item}
        pool={props.pool}
        targets={props.targets}
        say={props.say}
        onToggleTarget={props.onToggleTarget}
        onSeed={props.onSeed}
      />
    </View>
  );
}

function PoolColumn(props: {
  kind: AffixKind;
  title: string;
  groups: SourceGroup[];
  open: Set<string>;
  onToggle: (kind: AffixKind, source: AffixSource) => void;
  item: CraftItem | null;
  pool: CraftPool | null;
  targets: TargetAffix[];
  say: (en: string) => string;
  onToggleTarget: (familyId: string) => void;
  onSeed: (fam: CraftFamily, tier: CraftTier) => void;
}) {
  const s = craftStrings;
  return (
    <View class="flex-1 gap-1 min-w-0">
      <Text style={{ fontFamily: BODY, fontSize: 11, fontWeight: "700", color: C.muted }}>{props.title}</Text>
      <If when={props.groups.length} else={<Text tone="muted">{s().none}</Text>}>
        <Each of={props.groups}>
          {(g) => {
            const key = () => openKey(props.kind, g().source);
            const expanded = () => props.open.has(key());
            return (
              <View class="gap-0.5">
                <View
                  role="button"
                  class="flex-row items-center gap-2 px-2 py-1 rounded-(--radius)"
                  style={expanded() ? { backgroundColor: "rgba(107,155,209,0.12)" } : undefined}
                  onPress={() => props.onToggle(props.kind, g().source)}
                >
                  <Text class="flex-1" style={{ fontFamily: BODY, fontSize: 12, fontWeight: "700", color: expanded() ? ACCENT : C.gold }}>
                    {sourceLabel(g().source)}
                  </Text>
                  <Text style={{ fontFamily: BODY, fontSize: 11, color: C.dim }}>{g().entries.length}</Text>
                  <Text style={{ fontFamily: BODY, fontSize: 11, color: expanded() ? ACCENT : C.dim }}>{expanded() ? "▾" : "▸"}</Text>
                </View>
                <If when={expanded()}>
                  <View class="gap-0.5 pl-0.5">
                    <Each of={g().entries}>
                      {(e) => (
                        <PoolRow
                          entry={e()}
                          item={props.item}
                          pool={props.pool}
                          targets={props.targets}
                          say={props.say}
                          onToggleTarget={props.onToggleTarget}
                          onSeed={props.onSeed}
                        />
                      )}
                    </Each>
                  </View>
                </If>
              </View>
            );
          }}
        </Each>
      </If>
    </View>
  );
}

function PoolRow(props: {
  entry: PoolEntry;
  item: CraftItem | null;
  pool: CraftPool | null;
  targets: TargetAffix[];
  say: (en: string) => string;
  onToggleTarget: (familyId: string) => void;
  onSeed: (fam: CraftFamily, tier: CraftTier) => void;
}) {
  const s = craftStrings;
  const e = () => props.entry;
  const targeted = () => props.targets.some((t) => t.familyId === e().family.id);
  const seeded = () => !!props.item?.mods.some((m) => m.familyId === e().family.id);
  const seedWhy = () => (props.item ? canSeedAffix(props.item, e().family, e().tier) : s().noItem);
  const rank = () => {
    const mod = {
      kind: e().family.kind,
      text: e().tier.lines[0] ?? e().tier.affix,
      modId: e().tier.id,
      familyId: e().family.id,
      level: e().tier.level,
    };
    return modTierRank(props.pool, mod);
  };
  const dim = () => !!seedWhy() && !seeded();

  return (
    <View class="flex-row items-center gap-1 py-px border-b border-border/40">
      <Button
        size="sm"
        variant={targeted() ? "primary" : "ghost"}
        label={targeted() ? "●" : "○"}
        tooltip={s().markTarget}
        onPress={() => props.onToggleTarget(e().family.id)}
      />
      <Button
        size="sm"
        variant={seeded() ? "primary" : "ghost"}
        label="+"
        tooltip={s().seedAffix}
        disabled={!props.item || !!seedWhy()}
        onPress={() => props.onSeed(e().family, e().tier)}
      />
      <Text
        class="flex-1 min-w-0"
        style={{
          fontFamily: BODY,
          fontSize: 11,
          color: dim() ? C.dim : e().family.exclusive ? C.gold : C.text,
        }}
      >
        {props.say(e().tier.lines[0] ?? e().family.group)}
      </Text>
      <Text style={{ width: 28, fontFamily: BODY, fontSize: 11, fontWeight: "700", color: TIER, textAlign: "right" }}>
        {rank() != null ? `T${rank()}` : ""}
      </Text>
      <Text style={{ width: 44, fontFamily: BODY, fontSize: 10, color: C.muted, textAlign: "right" }}>
        {(e().chance * 100).toFixed(1)}%
      </Text>
    </View>
  );
}
