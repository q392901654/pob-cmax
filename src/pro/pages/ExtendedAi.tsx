// Extended AI analysis: skill, depth, focuses, engine facts (multipliers / affixes / tree), history and translate.
import { Clipboard, effect, signal, untracked, View } from "nsh";
import { Pob } from "pobt/native";
import { type Agent, AGENT_SITES, type AiProgress, analysisStrings, reportText, whenText } from "../../analysis";
import { AnalysisFailed, AnalysisReport, AnalysisRunning, PANEL, watchAnalysis } from "../../AnalysisView";
import { Button, Checkbox, Segmented, Text, Input } from "../../ui";
import { BODY, C } from "../../ui/launcher";
import { insightShown } from "../../editor/BuildEditor";
import { language, t } from "../../editor/i18n";
import { build, exportCode, pob } from "../../editor/session";
import { FOCUSES } from "../strings";

type Skill = { group: number; label: string; main?: boolean };

export function ExtendedAiPage() {
  const s = () => analysisStrings(language());
  const agents = signal<Agent[]>(JSON.parse(Pob.aiAgents() || "[]"));
  const agent = signal(agents()[0]?.id ?? "");
  const question = signal("");
  const skill = signal("");
  const depth = signal("fast");
  const focus = signal<string[]>(["multipliers", "survival", "gear-efficiency"]);
  const skills = signal<Skill[]>([]);
  const seconds = signal(0);
  const live = signal<AiProgress | null>(null);
  const ended = signal<AiProgress | null>(null);
  const kept = signal<AiProgress | null>(null);
  const history = signal<AiProgress[]>([]);
  const copied = signal(false);
  const gathering = signal(false);
  let mine = false;
  const running = () => live()?.state === "running";
  const path = () => build.sidebar()?.summary.path ?? null;

  effect(() => {
    const p = path();
    const pending = build.aiReport();
    untracked(() => {
      const json = p ? Pob.aiSaved(p) : "";
      kept.set(json ? JSON.parse(json) : pending);
      ended.set(null);
      history.set(JSON.parse(Pob.aiHistory(JSON.stringify({ op: "list", build: p ?? "", id: "" })) || "[]"));
    });
  });

  effect(() => {
    if (!build.open() || !insightShown("ai-ext")) return;
    void (async () => {
      try {
        const code = await exportCode();
        const list = JSON.parse(Pob.aiSkills(JSON.stringify({ code }))) as Skill[];
        skills.set(list);
        if (!skill() && list.find((x) => x.main)) skill.set(list.find((x) => x.main)!.label);
      } catch {
        skills.set([]);
      }
    })();
  });

  const watch = () =>
    watchAnalysis((p, secs) => {
      live.set(p);
      seconds.set(secs);
      if (!p || p.state === "running") return;
      if (p.state === "done" && p.save_to && p.save_to === path()) kept.set(p);
      if (!mine) return;
      mine = false;
      if (p.state !== "done") ended.set(p);
      else if (!p.save_to) build.aiReport.set(p);
      history.set(JSON.parse(Pob.aiHistory(JSON.stringify({ op: "list", build: path() ?? "", id: "" })) || "[]"));
    });

  if (Pob.aiProgress() && JSON.parse(Pob.aiProgress()).state === "running") watch();

  const facts = async () => {
    const out: Record<string, unknown> = {};
    const missing: Record<string, string> = {};
    try {
      out.multipliers = await pob("multipliers.analyze");
    } catch (e) {
      missing.multipliers = String((e as Error)?.message ?? e);
    }
    try {
      const tree = await pob<{ keystones?: { name: string }[] }>("overview.read");
      out.tree = {
        keystones: (tree as { keystones?: { name: string }[] }).keystones ?? [],
        notables: [],
        ascendancy: build.sidebar()?.summary.ascendClassName ?? "",
      };
    } catch (e) {
      missing.tree = String((e as Error)?.message ?? e);
    }
    // affixes: sample first 4 slots only so the AI start stays responsive
    try {
      const list = await pob<{ slots: { slot: string; name: string }[] }>("affixes.list");
      const rows = [];
      for (const slot of (list.slots ?? []).slice(0, 4)) {
        rows.push(await pob("affixes.analyze", { slot: slot.slot }));
      }
      out.affixes = { dps: rows, ehp: rows };
    } catch (e) {
      missing.affixes = String((e as Error)?.message ?? e);
    }
    if (Object.keys(missing).length) out.missing = missing;
    return out;
  };

  const analyse = async () => {
    if (running() || !agent()) return;
    ended.set(null);
    gathering.set(true);
    let engineFacts: Record<string, unknown> = {};
    try {
      engineFacts = await facts();
    } finally {
      gathering.set(false);
    }
    const code = await exportCode();
    const sent = Pob.aiStart(
      JSON.stringify({
        agent: agent(),
        code,
        name: build.sidebar()?.summary.name ?? "",
        language: s().answerIn,
        question: question().trim(),
        save_to: path() ?? "",
        skill: skill(),
        focus: focus(),
        depth: depth(),
        facts: engineFacts,
      }),
    );
    if (sent) {
      mine = true;
      watch();
    }
  };

  const translate = () => {
    const k = kept();
    if (!k?.report || !agent()) return;
    const sent = Pob.aiStart(
      JSON.stringify({
        agent: agent(),
        language: s().answerIn,
        translate: k.report,
        id: (k as AiProgress & { id?: string }).id ?? "",
        finished: k.finished,
        save_to: path() ?? "",
      }),
    );
    if (sent) {
      mine = true;
      watch();
    }
  };

  const toggle = (key: string) => {
    const cur = focus();
    focus.set(cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key].slice(0, 6));
  };

  const agentName = (id: string) => agents().find((a) => a.id === id)?.name ?? id;
  const copy = async () => {
    const k = kept();
    if (!k) return;
    await Clipboard.writeText(k.report ? reportText(s(), k.report) : k.raw);
    copied.set(true);
    setTimeout(() => copied.set(false), 1500);
  };

  return (
    <View class="flex-1">
      <View class="flex-row flex-wrap items-center gap-2 border-b border-border px-4 py-2">
        <If
          when={agents().length > 0}
          else={
            <View class="flex-1 flex-row items-center gap-2">
              <Text tone="warning">{s().noAgent.title}</Text>
              <Button size="sm" label={s().noAgent.claude} onPress={() => Pob.openUrl(AGENT_SITES.claude)} />
              <Button size="sm" label={s().noAgent.codex} onPress={() => Pob.openUrl(AGENT_SITES.codex)} />
            </View>
          }
        >
          <Segmented items={agents().map((a) => ({ value: a.id, label: a.name }))} value={agent()} onChange={(k) => agent.set(k)} label={s().agent} />
          <Segmented
            items={[
              { value: "fast", label: t("proDepthFast") },
              { value: "deep", label: t("proDepthDeep") },
            ]}
            value={depth()}
            onChange={(k) => depth.set(k)}
            label={t("proDepth")}
          />
          <Input value={question()} onChange={(v) => question.set(v)} placeholder={s().questionHint} class="flex-1 min-w-[160px]" />
          <Button variant="primary" label={gathering() ? t("proFacts") : kept() ? s().again : s().analyse} disabled={running() || gathering()} onPress={() => void analyse()} />
          <Button size="sm" variant="ghost" label={t("proTranslate")} disabled={running() || !kept()?.report} onPress={translate} />
        </If>
      </View>
      <View class="flex-row flex-wrap gap-2 border-b border-border px-4 py-2">
        <Text tone="muted">{t("proSkill")}</Text>
        <Segmented
          items={[{ value: "", label: "Main" }, ...skills().map((sk) => ({ value: sk.label, label: sk.label }))].slice(0, 8)}
          value={skill()}
          onChange={(k) => skill.set(k)}
          label={t("proSkill")}
        />
      </View>
      <View class="flex-row flex-wrap gap-3 border-b border-border px-4 py-2">
        <Text tone="muted">{t("proFocus")}</Text>
        <Each of={FOCUSES}>
          {(f) => (
            <View class="flex-row items-center gap-1">
              <Checkbox hideLabel checked={focus().includes(f().key)} label={f().label} onChange={() => toggle(f().key)} />
              <Text style={{ fontFamily: BODY, fontSize: 11, color: C.text }}>{f().label}</Text>
            </View>
          )}
        </Each>
      </View>
      <View class="flex-1 p-4">
        <If when={running() ? live() : null}>{(j) => <AnalysisRunning s={s()} job={j()} seconds={seconds()} agentName={agentName(j().agent)} onStop={() => Pob.aiCancel()} />}</If>
        <If when={running() ? null : ended()}>{(j) => <AnalysisFailed s={s()} job={j()} />}</If>
        <If when={running() || ended() ? null : kept()}>
          {(k) => (
            <AnalysisReport
              s={s()}
              job={k()}
              meta={s().madeBy(agentName(k().agent), whenText(k().finished))}
              onCopy={() => void copy()}
              actions={copied() ? <Text style={{ fontFamily: BODY, fontSize: 11, color: C.gold }}>{s().copied}</Text> : undefined}
            />
          )}
        </If>
        <If when={!running() && !ended() && !kept()}>
          <View style={{ ...PANEL, flex: 1, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: BODY, fontSize: 13, color: C.dim, maxWidth: 420, textAlign: "center", lineHeight: 20 }}>{s().emptyEditor}</Text>
          </View>
        </If>
      </View>
      <If when={history().length}>
        <View class="border-t border-border px-4 py-2 gap-1">
          <Text tone="muted">{t("proHistory")}</Text>
          <Each of={history().slice(0, 5)}>
            {(h) => (
              <Button
                size="sm"
                variant="ghost"
                label={`${agentName(h().agent)} · ${whenText(h().finished)}`}
                onPress={() => {
                  kept.set(h());
                  ended.set(null);
                }}
              />
            )}
          </Each>
        </View>
      </If>
    </View>
  );
}
