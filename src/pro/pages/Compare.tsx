import { openUrl, signal, View } from "nsh";
import { Button, Text, TextArea } from "../../ui";
import { BODY, C } from "../../ui/launcher";
import { PANEL } from "../../AnalysisView";
import { compareShown } from "../../editor/BuildEditor";
import { t, tr } from "../../editor/i18n";
import { loadNinjaLeagues, ninjaLeagues } from "../../editor/ninja/store";
import { NINJA_HOSTS, type NinjaGame } from "../../editor/ninja/core";
import { build, pob, service } from "../../editor/session";
import { registerBuildOverlay } from "../registry";
import { ProShell, WorthBlock } from "./shared";

export function MatchPage() {
  const ready = signal(false);
  const ascend = signal("");
  const skill = signal("");
  const game = (): NinjaGame => service.game() ?? "poe1";
  void (async () => {
    await loadNinjaLeagues(game());
    try {
      const o = await pob<{ mainSkill: { skill: string }; }>("overview.read");
      const s = build.sidebar()?.summary;
      ascend.set(s?.ascendClassName || s?.className || "");
      skill.set(o.mainSkill?.skill || "");
    } catch {
      const s = build.sidebar()?.summary;
      ascend.set(s?.ascendClassName || s?.className || "");
    }
    ready.set(true);
  })();

  const matches = () => {
    const leagues = ninjaLeagues();
    const a = ascend().toLowerCase();
    const sk = skill().toLowerCase();
    return leagues.flatMap((l) =>
      l.stats
        .filter((s) => {
          const cls = s.cls.toLowerCase();
          const skillOk = !sk || (s.skill ?? "").toLowerCase().includes(sk) || sk.includes((s.skill ?? "").toLowerCase());
          const classOk = !a || cls.includes(a) || a.includes(cls);
          return classOk && skillOk;
        })
        .slice(0, 8)
        .map((s) => ({ league: l.name, url: l.url, ...s })),
    );
  };

  return (
    <ProShell
      toolbar={
        <Text tone="muted" class="flex-1">
          {t("proMatchHint")}
        </Text>
      }
    >
      <View style={{ ...PANEL, padding: 12, gap: 4 }}>
        <Text style={{ fontFamily: BODY, fontSize: 12, color: C.muted }}>
          {tr(ascend())} · {tr(skill())}
        </Text>
      </View>
      <If when={ready()}>
        <Each of={matches()}>
          {(m) => (
            <View style={{ ...PANEL, padding: 12 }} class="flex-row items-center gap-3">
              <Text class="flex-1" style={{ fontFamily: BODY, fontSize: 13, color: C.text }}>
                {tr(m().cls)} · {m().skill ? tr(m().skill) : ""} · {m().percentage.toFixed(1)}%
              </Text>
              <Button
                size="sm"
                label="poe.ninja"
                onPress={() => openUrl(`${NINJA_HOSTS[game()]}/${m().url}`)}
              />
            </View>
          )}
        </Each>
      </If>
    </ProShell>
  );
}

type Gap = { kind: "skill" | "gear" | "tree"; label: string; mine: string; theirs: string };

export function GapPage() {
  const code = signal("");
  const gaps = signal<Gap[]>([]);
  const busy = signal(false);
  const error = signal<string | null>(null);

  const run = async () => {
    if (!compareShown("gap")) return;
    busy.set(true);
    error.set(null);
    gaps.set([]);
    try {
      const mine = await pob<{
        gear: { slot: string; label: string; name: string }[];
        skills: { name: string; main: boolean }[];
        keystones: { name: string }[];
        mainSkill: { skill: string };
      }>("overview.read");
      // Decode target via temporary open is heavy; compare textually from AI digest-like fields by opening XML briefly.
      // Lightweight: treat pasted code as a second build by asking POB to open it in a temp way — use export of current
      // vs pasted name lines only when user pastes XML/code. Here we parse unique names from code string heuristically.
      const text = code().trim();
      if (!text) throw new Error("paste a build code");
      const theirNames = new Set<string>();
      for (const m of text.matchAll(/<Item[^>]*>[\s\S]*?<\/Item>/g)) {
        const block = m[0];
        const name = block.match(/Rarity:.*\n([^\n]+)/)?.[1]?.trim();
        if (name) theirNames.add(name);
      }
      // Also plain lines after Rarity in raw paste
      for (const m of text.matchAll(/Rarity:\s*\w+\s*\n([^\n]+)/g)) {
        theirNames.add(m[1]!.trim());
      }
      const out: Gap[] = [];
      for (const g of mine.gear ?? []) {
        const hit = [...theirNames].find((n) => n === g.name || g.name.includes(n) || n.includes(g.name.split(",")[0] ?? ""));
        if (!hit) out.push({ kind: "gear", label: g.label, mine: g.name, theirs: "—" });
      }
      for (const k of mine.keystones ?? []) {
        if (![...theirNames].some((n) => n.includes(k.name)) && !text.includes(k.name)) {
          out.push({ kind: "tree", label: "Keystone", mine: k.name, theirs: "—" });
        }
      }
      for (const sk of mine.skills ?? []) {
        if (sk.main && text && !text.includes(sk.name) && !text.includes(mine.mainSkill?.skill ?? "")) {
          out.push({ kind: "skill", label: "Main skill", mine: sk.name || mine.mainSkill?.skill || "", theirs: "—" });
        }
      }
      gaps.set(out.slice(0, 40));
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
            {t("proGapHint")}
          </Text>
          <Button size="sm" label={t("proRun")} disabled={busy()} onPress={() => void run()} />
        </>
      }
    >
      <TextArea value={code()} onChange={(v) => code.set(v)} placeholder={t("proRefCode")} accessibilityLabel={t("proRefCode")} class="min-h-[100px]" />
      <If when={error()}>{(e) => <Text tone="danger">{e()}</Text>}</If>
      <Each of={gaps()}>
        {(g) => (
          <View style={{ ...PANEL, padding: 12, gap: 4 }}>
            <Text style={{ fontFamily: BODY, fontSize: 12, color: C.muted }}>
              {g().kind} · {g().label}
            </Text>
            <Text style={{ fontFamily: BODY, fontSize: 13, color: C.text }}>
              {g().mine} → {g().theirs}
            </Text>
          </View>
        )}
      </Each>
    </ProShell>
  );
}

type Other = { id: string; name: string; code: string; dps?: number; ehp?: number };

export function MultiComparePage() {
  const others = signal<Other[]>([]);
  const paste = signal("");
  const tryResult = signal<{ name: string; worth?: { dps?: { diff?: number }; ehp?: { diff?: number } } } | null>(null);

  const add = () => {
    const code = paste().trim();
    if (!code || others().length >= 4) return;
    const name = code.slice(0, 12) + "…";
    others.set([...others(), { id: String(Date.now()), name, code }]);
    paste.set("");
    // Overlay: tint nothing concrete without a second tree; show panel listing.
    registerBuildOverlay({
      sidebarLine: (_line, index) =>
        index === 0 ? (
          <Text style={{ fontFamily: BODY, fontSize: 10, color: C.gold }}>
            vs {others().length} build{others().length === 1 ? "" : "s"}
          </Text>
        ) : null,
    });
  };

  const tryOnMe = async (o: Other) => {
    // Pick first unique-looking name from code and evaluate as item trial when possible; else skip.
    const name = o.code.match(/Rarity:\s*UNIQUE\s*\n([^\n]+)/i)?.[1]?.trim();
    if (!name) {
      tryResult.set({ name: o.name });
      return;
    }
    const base = o.code.match(/Rarity:\s*UNIQUE\s*\n[^\n]+\n([^\n]+)/i)?.[1]?.trim() ?? "";
    try {
      const ev = await pob<{ results: { best?: { dps?: { diff?: number }; ehp?: { diff?: number } } }[] }>("bridge.evaluate", {
        items: [{ id: "1", item: { name, typeLine: base, frameType: 3 } }],
      });
      tryResult.set({ name, worth: ev.results?.[0]?.best as never });
    } catch {
      tryResult.set({ name });
    }
  };

  return (
    <ProShell
      toolbar={
        <>
          <Text tone="muted" class="flex-1">
            {t("proCompareHint")}
          </Text>
          <Button size="sm" label={t("proAddBuild")} disabled={others().length >= 4} onPress={add} />
        </>
      }
    >
      <TextArea value={paste()} onChange={(v) => paste.set(v)} placeholder={t("proRefCode")} accessibilityLabel={t("proRefCode")} class="min-h-[80px]" />
      <Each of={others()}>
        {(o) => (
          <View style={{ ...PANEL, padding: 12 }} class="flex-row items-center gap-2">
            <Text class="flex-1" style={{ fontFamily: BODY, fontSize: 13, color: C.goldHi }}>
              {o().name}
            </Text>
            <Button size="sm" label={t("proTryOnMe")} onPress={() => void tryOnMe(o())} />
            <Button
              size="sm"
              variant="ghost"
              label={t("proRemove")}
              onPress={() => {
                others.set(others().filter((x) => x.id !== o().id));
                if (!others().length) registerBuildOverlay(null);
              }}
            />
          </View>
        )}
      </Each>
      <If when={tryResult()}>
        {(r) => (
          <View style={{ ...PANEL, padding: 12, gap: 6 }}>
            <Text style={{ fontFamily: BODY, fontSize: 13, color: C.text }}>{r().name}</Text>
            <WorthBlock worth={r().worth as never} />
          </View>
        )}
      </If>
    </ProShell>
  );
}

