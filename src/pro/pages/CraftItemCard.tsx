// Craft current-item panel: GameTip frame (items page) with T# | mod | level rows like craft UIs.
import { Scroll, Text, View } from "nsh";
import {
  CRAFT_MOD_HEX,
  modHex,
  modTierRank,
  prefixes,
  suffixes,
  type CraftItem,
  type CraftMod,
  type CraftPool,
  type Rarity,
} from "../../craft";
import { craftStrings } from "../../craft/ui-strings";
import { ColoredText, colorRuns } from "../../editor/ColoredText";
import { Button, GameTip, type GameTipHeader, Separator } from "../../ui";
import { BODY, C } from "../../ui/launcher";

const RARITY_HEX: Record<Rarity, string> = {
  normal: "C8C8C8",
  magic: "8888FF",
  rare: "FFFF77",
  unique: "AF6025",
};

const tint = (hex: string, text: string) => `^x${hex}${text}`;
const TIER = `#${CRAFT_MOD_HEX.tier}`;

export function CraftItemCard(props: {
  item: CraftItem;
  pool: CraftPool | null;
  header?: GameTipHeader;
  say: (en: string) => string;
  properties: string[];
  corruptedLabel: string;
  destroyedLabel: string;
  canEdit: boolean;
  onRemove: (m: CraftMod) => void;
  onReset: () => void;
  class?: string;
  maxBody?: number;
}) {
  const s = craftStrings;
  const it = () => props.item;
  const nameColor = () => RARITY_HEX[it().rarity] ?? RARITY_HEX.normal;
  const titleLines = () => {
    const name = props.say(it().name || it().base);
    const base = props.say(it().base);
    const lines = [tint(nameColor(), name)];
    if (base && base !== name) lines.push(tint(nameColor(), base));
    return lines;
  };
  const edge = () => {
    const c = colorRuns(titleLines()[0] ?? "").find((r) => r.color && r.text.trim())?.color;
    return c ? `${c}b3` : undefined;
  };
  const mods = () => it().mods.filter((m) => m.kind === "prefix" || m.kind === "suffix");

  return (
    <GameTip
      class={props.class}
      edge={edge()}
      header={props.header}
      tall={titleLines().length > 1}
      maxBody={props.maxBody}
      title={
        <View class="items-center">
          <Each of={titleLines()}>
            {(line) => <ColoredText text={line()} trim class="text-center font-display text-sm leading-tight font-semibold" />}
          </Each>
        </View>
      }
    >
      <View class="gap-1">
        <View class="items-center gap-0.5">
          <Each of={props.properties}>
            {(p) => (
              <Text class="text-center text-xs" style={{ fontFamily: BODY, color: C.text }}>
                {p()}
              </Text>
            )}
          </Each>
        </View>

        <If when={it().implicits.length}>
          <Separator class="my-0.5 self-stretch" />
          <View class="items-center gap-0.5">
            <Each of={it().implicits}>
              {(line) => <ColoredText text={tint(CRAFT_MOD_HEX.implicit, props.say(line()))} trim class="text-center text-xs leading-tight" />}
            </Each>
          </View>
        </If>

        <If when={mods().length}>
          <Separator class="my-0.5 self-stretch" />
          <View class="gap-0.5">
            <Each of={mods()}>
              {(m) => {
                const rank = () => modTierRank(props.pool, m());
                const lvl = () => m().level;
                return (
                  <View class="flex-row items-center gap-1.5 py-px">
                    <Text style={{ width: 28, fontFamily: BODY, fontSize: 11, fontWeight: "700", color: TIER }}>
                      {rank() != null ? `T${rank()}` : "—"}
                    </Text>
                    <View class="min-w-0 flex-1 items-center">
                      <ColoredText
                        text={tint(modHex(m()), m().unrevealed ? "????" : props.say(m().text))}
                        trim
                        class="text-center text-xs leading-tight"
                      />
                    </View>
                    <Text style={{ width: 28, fontFamily: BODY, fontSize: 11, fontWeight: "700", color: TIER, textAlign: "right" }}>
                      {lvl() != null ? String(lvl()) : ""}
                    </Text>
                    <If when={props.canEdit && !m().unrevealed}>
                      <Button size="sm" variant="ghost" label="×" tooltip={`${s().unseedAffix}: ${props.say(m().text)}`} onPress={() => props.onRemove(m())} />
                    </If>
                  </View>
                );
              }}
            </Each>
          </View>
        </If>

        <If when={it().corrupted || it().destroyed}>
          <Separator class="my-0.5 self-stretch" />
          <View class="items-center">
            <If when={it().corrupted}>
              <ColoredText text={tint(CRAFT_MOD_HEX.corrupt, props.corruptedLabel)} trim class="text-center text-xs font-semibold" />
            </If>
            <If when={it().destroyed}>
              <ColoredText text={tint(CRAFT_MOD_HEX.corrupt, props.destroyedLabel)} trim class="text-center text-xs font-semibold" />
            </If>
          </View>
        </If>

        <Separator class="my-0.5 self-stretch" />
        <View class="flex-row items-center justify-between">
          <Text style={{ fontFamily: BODY, fontSize: 11, color: C.muted }}>
            {s().prefixes}: {prefixes(it()).length}/{it().prefixMax}
          </Text>
          <Text style={{ fontFamily: BODY, fontSize: 11, color: C.muted }}>
            {s().suffixes}: {suffixes(it()).length}/{it().suffixMax}
          </Text>
        </View>
        <If when={props.canEdit}>
          <Button size="sm" variant="ghost" label={s().reset} onPress={props.onReset} />
        </If>
      </View>
    </GameTip>
  );
}
