// Writes src/market/data/names.zh-CN.json: the English name of every item the market prices, with the name Tencent's
// servers (腾讯服) give it, which the market shows in Chinese. Run again when a league adds items:
//
//   bun scripts/tencent-names.ts [--league <poe1-league>]
//
// Path of Exile 1:
// - Currency, fragments, cards and the rest of the exchange: by trade id. poe.ninja's exchange names its items by the
//   official trade site's ids, and Tencent's trade site lists the same ids with its words.
// - Uniques and bases: Tencent's lists have only Chinese, so the dictionary (English → Chinese) leads there; its word
//   is taken when Tencent has the same. A unique it words differently is the one unique Tencent has on that base that
//   nothing else took; a replica, its unique with 【仿品】. What still has no Tencent name keeps the dictionary's, and
//   the app words a Foulborn unique from the unique's name.
//
// Path of Exile 2 (same JSON; the market of either game uses it):
// - Exchange: by trade id against Tencent's trade2 static (fragments, currency…).
// - Uniques and lineage gems: Tencent's client words (`trs/zh-rCN/tencent-poe2/game.csv`), else the local dictionary
//   (`Uniques.txt.csv`, `Items_*.csv`). Lineage support gems are often absent from trade2 static.
//
// Tencent's live market (poecurrency.top `/api/summary`, both games) already pairs `engname` with `item_name`; those
// rows fill gaps and match what the app shows as `Price.local` on the Tencent realm.
import { fileURLToPath } from "node:url";
import { currentLeague, sources } from "../src/market/core/ninja";
import { POE2_EXCHANGE, POE2_UNIQUES } from "../src/market/core/sources";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";
const TENCENT = "https://poe.game.qq.com/api/trade/data";
const TENCENT2 = "https://poe.game.qq.com/api/trade2/data";
const NINJA2 = "https://poe.ninja/poe2/api";
const POECHARM = "https://raw.githubusercontent.com/Chuanhsing/PoeCharm2/2e6bdc4879e89518ae92c40c95e7896cac141d55/Data/Translate/zh-rCN";
const LOCAL_TRS = new URL("../trs/zh-rCN/", import.meta.url);
const LOCAL_DICT = [
  "Uniques.txt.csv",
  "Items_Accessories.txt.csv",
  "Items_Armour.txt.csv",
  "Items_Flasks.txt.csv",
  "Items_Jewels.txt.csv",
  "Items_Weapons.txt.csv",
  "Items_Gems.txt.csv",
  "POBT-items.csv",
];
const POECHARM_FILES = [
  "Uniques.txt.csv",
  "Items_Accessories.txt.csv",
  "Items_Armour.txt.csv",
  "Items_Flasks.txt.csv",
  "Items_Jewels.txt.csv",
  "Items_Weapons.txt.csv",
];
const OUT = fileURLToPath(new URL("../src/market/data/names.zh-CN.json", import.meta.url));

const args = process.argv.slice(2);
const league = args[0] === "--league" ? args[1] : await currentLeague();

async function json<T>(url: string, ua = "POBT"): Promise<T> {
  const res = await fetch(url, { headers: { "user-agent": ua } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** A CSV line's two fields (English, Chinese); quotes only where a field needs them. */
function csvPair(line: string): [string, string] | undefined {
  const fields: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') (field += '"'), i++;
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") fields.push(field), (field = "");
    else field += c;
  }
  fields.push(field);
  return fields.length >= 2 && fields[0].trim() && fields[1].trim() ? [fields[0].trim(), fields[1].trim()] : undefined;
}

/** Loads English → Chinese pairs into `into` without overwriting an existing key. */
function loadPairs(text: string, into: Map<string, string>) {
  for (const line of text.split(/\r?\n/)) {
    const pair = csvPair(line);
    if (pair && !into.has(pair[0])) into.set(pair[0], pair[1]);
  }
}

type TencentStatic = { result: { id: string; entries: { id: string; text: string }[] }[] };
type TencentItems = { result: { id: string; entries: { name?: string; type: string; flags?: { unique?: boolean } }[] }[] };

const [tencentStatic, tencentItems, tencent2Static] = await Promise.all([
  json<TencentStatic>(`${TENCENT}/static`, UA),
  json<TencentItems>(`${TENCENT}/items`, UA),
  json<TencentStatic>(`${TENCENT2}/static`, UA),
]);
const byTradeId = new Map(tencentStatic.result.flatMap((g) => g.entries.map((e) => [e.id, e.text] as const)));
const byTrade2Id = new Map(tencent2Static.result.flatMap((g) => g.entries.map((e) => [e.id, e.text] as const)));
const tencentTypes = new Set<string>();
const tencentUniques = new Map<string, string[]>(); // base (Chinese) → uniques on it
for (const group of tencentItems.result) {
  for (const e of group.entries) {
    if (e.name) tencentUniques.set(e.type, [...(tencentUniques.get(e.type) ?? []), e.name]);
    else tencentTypes.add(e.type);
  }
}
const tencentUniqueNames = new Set([...tencentUniques.values()].flat());

// Dictionary: Tencent's Path of Exile 2 client first, then local POBT/PoeCharm rows, then PoeCharm2 remote.
const dict = new Map<string, string>();
loadPairs(await Bun.file(new URL("tencent-poe2/game.csv", LOCAL_TRS)).text(), dict);
for (const file of LOCAL_DICT) {
  loadPairs(await Bun.file(new URL(file, LOCAL_TRS)).text(), dict);
}
for (const file of POECHARM_FILES) {
  const res = await fetch(`${POECHARM}/${file}`);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  loadPairs(await res.text(), dict);
}

const names = new Map<string, string>();
const uniques: { name: string; base: string }[] = [];
let exchange = 0;
for (const source of sources(league)) {
  if (source.market === "exchange") {
    const page = await json<{ items: { id: string; name: string }[] }>(source.url);
    for (const item of page.items) {
      const zh = byTradeId.get(item.id);
      if (zh && !names.has(item.name)) names.set(item.name, zh), exchange++;
    }
  } else {
    const page = await json<{ lines: { name: string; baseType?: string }[] }>(source.url);
    for (const line of page.lines) {
      if (source.kind === "unique" && line.baseType) uniques.push({ name: line.name, base: line.baseType });
      const base = line.baseType ?? line.name;
      const zh = dict.get(base);
      if (zh && tencentTypes.has(zh)) names.set(base, zh);
    }
  }
}

// Uniques: dictionary word when Tencent has it, then the one unique on the same base Tencent has left.
const taken = new Set<string>();
const pending: { name: string; base: string }[] = [];
for (const u of new Map(uniques.map((u) => [u.name, u])).values()) {
  const zh = dict.get(u.name);
  if (zh && tencentUniqueNames.has(zh)) names.set(u.name, zh), taken.add(zh);
  else pending.push(u);
}
// A replica is its unique with Tencent's 【仿品】.
for (const u of [...pending]) {
  const original = u.name.startsWith("Replica ") && names.get(u.name.slice(8));
  if (original && tencentUniqueNames.has(`${original}【仿品】`)) {
    names.set(u.name, `${original}【仿品】`);
    pending.splice(pending.indexOf(u), 1);
  }
}
let byBase = 0;
for (const u of pending) {
  const base = names.get(u.base) ?? dict.get(u.base);
  const left = (base && tencentUniques.get(base)?.filter((n) => !taken.has(n))) || [];
  const others = pending.filter((p) => p.base === u.base).length;
  if (left.length === 1 && others === 1) names.set(u.name, left[0]), taken.add(left[0]), byBase++;
  else if (dict.has(u.name)) names.set(u.name, dict.get(u.name)!);
}

// ---- Path of Exile 2
const poe2Index = await json<{ economyLeagues: { name: string; hardcore?: boolean; event?: boolean }[] }>(
  `${NINJA2}/data/index-state`,
);
const poe2League =
  poe2Index.economyLeagues.find((l) => !l.hardcore && !l.event)?.name ?? poe2Index.economyLeagues[0]?.name;
if (!poe2League) throw new Error("poe.ninja Path of Exile 2 has no league");

let poe2Exchange = 0;
let poe2Dict = 0;
const q = (type: string) => `league=${encodeURIComponent(poe2League)}&type=${type}`;
for (const type of POE2_EXCHANGE) {
  const page = await json<{ items?: { id: string; name: string }[] }>(
    `${NINJA2}/economy/exchange/current/overview?${q(type)}`,
  ).catch((e) => {
    if (String(e).includes("HTTP 404")) return { items: [] };
    throw e;
  });
  for (const item of page.items ?? []) {
    if (names.has(item.name)) continue;
    const zh = byTrade2Id.get(item.id) ?? dict.get(item.name);
    if (!zh) continue;
    names.set(item.name, zh);
    if (byTrade2Id.has(item.id)) poe2Exchange++;
    else poe2Dict++;
  }
}
for (const type of POE2_UNIQUES) {
  const page = await json<{ lines?: { name: string; baseType?: string }[] }>(
    `${NINJA2}/economy/stash/current/item/overview?${q(type)}`,
  ).catch((e) => {
    if (String(e).includes("HTTP 404")) return { lines: [] };
    throw e;
  });
  for (const line of page.lines ?? []) {
    if (!names.has(line.name)) {
      const zh = dict.get(line.name);
      if (zh) names.set(line.name, zh), poe2Dict++;
    }
    if (line.baseType && !names.has(line.baseType)) {
      const zh = dict.get(line.baseType);
      if (zh) names.set(line.baseType, zh);
    }
  }
}

// Tencent's market on poecurrency.top: engname → item_name for both games (what the app stores as Price.local).
const POECURRENCY = "https://poecurrency.top/api/summary";
type PcSummary = { items?: { item_name?: string; engname?: string }[] }[];
let fromPc = 0;
for (const version of [1, 2] as const) {
  const body = await json<PcSummary>(`${POECURRENCY}?version=${version}`);
  for (const group of body) {
    for (const i of group.items ?? []) {
      const en = i.engname?.trim();
      const zh = i.item_name?.trim();
      if (!en || !zh || names.has(en)) continue;
      names.set(en, zh);
      fromPc++;
    }
  }
}

const sorted = Object.fromEntries([...names].sort(([a], [b]) => a.localeCompare(b)));
await Bun.write(OUT, `${JSON.stringify(sorted, null, 0).replaceAll('","', '",\n"')}\n`);
console.log(
  `${league} + ${poe2League}: ${names.size} names (${exchange} poe1 trade id, ${byBase} uniques by base, ${poe2Exchange} poe2 trade id, ${poe2Dict} poe2 dict, ${fromPc} poecurrency.top) → ${OUT}`,
);
