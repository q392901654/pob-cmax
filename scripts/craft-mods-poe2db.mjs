// Pulls PoE2 craft affix lines from 流亡2编年史 (https://poe2db.tw) into local dictionary + JSON.
// Covers essences, alloys, desecrated, Forgemarks (熔炉印记 currencies), Bloodmarks (鲜血印记 exclusive mods).
//
//   bun scripts/craft-mods-poe2db.mjs [--cache <dir>] [--limit <n>] [--only forgemarks]
//
// Writes:
//   trs/zh-rCN/POBT-craft.csv     — English → 编年史简体 (only rows other CSVs lack)
//   src/craft/data/poe2db-craft.json — essence / alloy / forgemark / bloodmark tables
//
// Rate-limits ~1.2s between page fetches; reuses --cache HTML. `--only forgemarks` keeps existing
// essence tables and only refreshes Forgemarks + Bloodmarks.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { fileURLToPath } from "url";

const POE2DB = "https://poe2db.tw";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 POBT-craft-mods";
const TRS = fileURLToPath(new URL("../trs/", import.meta.url));
const OUT_CSV = "POBT-craft.csv";
const OUT_JSON = fileURLToPath(new URL("../src/craft/data/poe2db-craft.json", import.meta.url));

const args = process.argv.slice(2);
const cacheIdx = args.indexOf("--cache");
const limitIdx = args.indexOf("--limit");
const onlyIdx = args.indexOf("--only");
const cache = cacheIdx >= 0 ? args[cacheIdx + 1] : join(tmpdir(), "pobt-poe2db-craft");
const limit = limitIdx >= 0 ? Number(args[limitIdx + 1]) : Infinity;
const only = onlyIdx >= 0 ? String(args[onlyIdx + 1] || "") : "";
mkdirSync(cache, { recursive: true });
mkdirSync(join(OUT_JSON, ".."), { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastFetch = 0;

async function page(lang, slug, attempt = 1) {
  const safe = slug.replace(/[^\w.-]+/g, "_");
  const file = join(cache, `${lang}-${safe}.html`);
  if (existsSync(file) && readFileSync(file, "utf8").length > 1000) return readFileSync(file, "utf8");
  const wait = 1200 - (Date.now() - lastFetch);
  if (wait > 0) await sleep(wait);
  lastFetch = Date.now();
  const url = `${POE2DB}/${lang}/${slug}`;
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 45000);
  try {
    const res = await fetch(url, { headers: { "user-agent": UA, accept: "text/html" }, signal: ac.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();
    if (html.length < 500) throw new Error(`short body ${html.length}`);
    writeFileSync(file, html);
    return html;
  } catch (e) {
    if (attempt < 3) {
      console.warn(`\nretry ${lang}/${slug}: ${e.message}`);
      await sleep(2000 * attempt);
      return page(lang, slug, attempt + 1);
    }
    throw new Error(`${url}: ${e.message}`);
  } finally {
    clearTimeout(timer);
  }
}

const entity = (s) =>
  s
    .replace(/&#0*39;|&apos;/g, "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

const strip = (html) =>
  entity(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim(),
  );

/** PoB / tip English often uses ASCII hyphen; poe2db uses em/en dash. */
const normalizeEn = (s) => s.replace(/\u2013|\u2014|—|–/g, "-").replace(/\s+/g, " ").trim();

/** Essence (and similar) currency page slugs from the Essence index. */
function essenceSlugs(html) {
  const out = [];
  const seen = new Set();
  for (const m of html.matchAll(/href="([^"#?]+)"/g)) {
    let slug = m[1].replace(/^\//, "");
    // "/us/Foo" or "Foo"
    slug = slug.replace(/^(us|cn|tw|kr|ru|jp|fr|de|th|pt|sp|tr)\//, "");
    if (slug.includes("/")) continue;
    if (!/^(Lesser_|Greater_|Perfect_)?Essence_|Bloodbound_Essence/.test(slug)) continue;
    if (/EssenceRef|EssenceStash|Essence_Markdown|Essence_Transference|Essence_Dowsing/.test(slug)) continue;
    if (seen.has(slug)) continue;
    seen.add(slug);
    out.push(slug);
  }
  return out;
}

function alloySlugs(html) {
  const out = [];
  const seen = new Set();
  for (const m of html.matchAll(/href="([^"#?]*Alloy[^"#?]*)"/gi)) {
    let slug = m[1].replace(/^\//, "").replace(/^(us|cn|tw|kr|ru|jp|fr|de|th|pt|sp|tr)\//, "");
    if (slug.includes("/")) continue;
    if (slug === "Alloy" || /patreon|Markdown/i.test(slug)) continue;
    if (!/Alloy/i.test(slug)) continue;
    if (seen.has(slug)) continue;
    seen.add(slug);
    out.push(slug);
  }
  return out;
}

/** Title of the page (og:title or <h1>). */
function pageTitle(html) {
  const og = html.match(/property="og:title"\s+content="([^"]+)"/i);
  if (og) return entity(og[1]).trim();
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (h1) return strip(h1[1]);
  return "";
}

/**
 * Rows of Class | Modifier | Pre/Suf | Required Level tables on essence / alloy pages.
 * Returns { itemClass, mod, kind, level }[].
 */
function modTable(html) {
  const rows = [];
  for (const tr of html.matchAll(/<tr>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...tr[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => strip(c[1]));
    if (cells.length < 4) continue;
    if (/^(Class|类别|名稱|名称)$/i.test(cells[0])) continue;
    if (!/^(Prefix|Suffix|前缀|後綴|后缀)$/i.test(cells[2])) continue;
    const kind = /prefix|前缀/i.test(cells[2]) ? "prefix" : "suffix";
    const level = Number(cells[3]) || 0;
    rows.push({ itemClass: cells[0], mod: cells[1], kind, level });
  }
  return rows;
}

/** Bloodmarks page: Level | Pre/Suf | Description. */
function bloodmarkTable(html) {
  const rows = [];
  for (const tr of html.matchAll(/<tr>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...tr[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => strip(c[1]));
    if (cells.length < 3) continue;
    if (/^(等级|Level|等級)$/i.test(cells[0])) continue;
    const level = Number(cells[0]);
    if (!Number.isFinite(level)) continue;
    if (!/^(Prefix|Suffix|前缀|後綴|后缀)$/i.test(cells[1])) continue;
    const kind = /prefix|前缀/i.test(cells[1]) ? "prefix" : "suffix";
    let mod = cells[2];
    if (!mod || mod.length < 2) continue;
    rows.push({ level, kind, mod });
  }
  return rows;
}

/** Currency / section links from Forgemarks or Bloodmarks index pages. */
function indexCurrencySlugs(html, ...extraAllow) {
  const out = [];
  const seen = new Set();
  const allow = new RegExp(
    `^(Crimson_|Sanguine_|Sovereign_|Scarlet_|Incurable_|Undying_|Vermilion_|Auric_|Eternal_|Raw_|Bloodvial_|Bloodstone_|Sanguar_|${extraAllow.join("|")})`,
    "i",
  );
  for (const m of html.matchAll(/href="([^"#?]+)"/g)) {
    let slug = m[1].replace(/^\//, "").replace(/^(us|cn|tw|kr|ru|jp|fr|de|th|pt|sp|tr)\//, "");
    if (slug.includes("/")) continue;
    if (!allow.test(slug) && !/Hide|Iron|Gold|Bloodstone|Bloodvial/i.test(slug)) continue;
    if (/Forgemarks|Bloodmarks|Upgrading|Markdown|patreon/i.test(slug)) continue;
    if (seen.has(slug)) continue;
    seen.add(slug);
    out.push(slug);
  }
  return out;
}

/**
 * Desecrated_Modifiers: rows from mod tables only (Class/Modifier/…), not loose <td> scrapes
 * that glue lord tags onto the line.
 */
function desecratedTable(html) {
  const rows = [];
  for (const tr of html.matchAll(/<tr>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...tr[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => strip(c[1]));
    if (cells.length < 2) continue;
    // Heuristic: a mod cell is the longest cell that looks like an affix line.
    let mod = "";
    for (const c of cells) {
      if (c.length < 8 || c.length > 220) continue;
      if (!/[+%0-9]/.test(c)) continue;
      if (/^(Prefix|Suffix|前缀|后缀|後綴|Ulaman|Amanamu|Kurgal)$/i.test(c)) continue;
      if (/\b(ulaman|amanamu|kurgal)\b/i.test(c) && c.split(/\s+/).length <= 3) continue;
      if (c.length > mod.length) mod = c;
    }
    if (!mod) continue;
    // Drop trailing lone lord / tag tokens accidentally kept.
    mod = mod.replace(/\s+(ulaman|amanamu|kurgal|Life|Mana|Damage|Attack|Caster|Critical|Elemental|Fire|Cold|Lightning|Ailment|Speed|Evasion|Physical|Charm)\s*$/i, "").trim();
    rows.push(mod);
  }
  return [...new Set(rows)];
}

function csvRows(text) {
  const out = [];
  let row = [],
    field = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (field += '"'), i++;
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") row.push(field), (field = "");
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field), out.push(row), (row = []), (field = "");
    } else field += c;
  }
  if (field || row.length) row.push(field), out.push(row);
  return out.filter((r) => r.length > 1).map(([en, zh]) => [en.replace(/^﻿/, "").trim(), zh.trim()]);
}

function quote(s) {
  return `"${s.replaceAll('"', '""')}"`;
}

/** English already present in other zh-rCN CSVs (first wins in the dictionary). */
function knownEnglish() {
  const dir = join(TRS, "zh-rCN");
  const out = new Map();
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".csv") || name === OUT_CSV) continue;
    const path = join(dir, name);
    try {
      for (const [en, zh] of csvRows(readFileSync(path, "utf8"))) {
        if (en && zh && !out.has(en)) out.set(en, zh);
        const n = normalizeEn(en);
        if (n && zh && !out.has(n)) out.set(n, zh);
      }
    } catch {
      /* skip binary / bad */
    }
  }
  // tencent trees
  for (const sub of ["tencent", "tencent-poe2"]) {
    const d = join(dir, sub);
    if (!existsSync(d)) continue;
    for (const name of readdirSync(d).filter((n) => n.endsWith(".csv"))) {
      for (const [en, zh] of csvRows(readFileSync(join(d, name), "utf8"))) {
        if (en && zh && !out.has(en)) out.set(en, zh);
        const n = normalizeEn(en);
        if (n && zh && !out.has(n)) out.set(n, zh);
      }
    }
  }
  return out;
}

function sourceOf(slug) {
  if (/Bloodbound/i.test(slug)) return "bloodbound";
  if (/^Perfect_|Alloy/i.test(slug)) return "perfect";
  if (/Hysteria|Delirium|Horror|Insanity|Abyss|Breach|Sanguar/i.test(slug) && !/Lesser_|Greater_|Perfect_/.test(slug)) {
    // corrupted essences are bare "Essence_of_Hysteria" etc.
    if (/Hysteria|Delirium|Horror|Insanity|Essence_of_the_Abyss|Essence_of_the_Breach|Essence_of_the_Sanguar/.test(slug)) {
      return "corrupted";
    }
  }
  return "essence";
}

const known = knownEnglish();
const pairs = new Map(); // en → cn (new only)
/** Seed pairs from an existing POBT-craft.csv so `--only` merges instead of wiping. */
if (existsSync(join(TRS, "zh-rCN", OUT_CSV))) {
  for (const [en, zh] of csvRows(readFileSync(join(TRS, "zh-rCN", OUT_CSV), "utf8"))) {
    if (en && zh) pairs.set(normalizeEn(en), zh);
  }
}

const prior = existsSync(OUT_JSON) ? JSON.parse(readFileSync(OUT_JSON, "utf8")) : null;
const craft = {
  essences: only === "forgemarks" && prior?.essences ? prior.essences : [],
  desecrated: only === "forgemarks" && prior?.desecrated ? prior.desecrated : { us: [], cn: [] },
  forgemarks: [],
  bloodmarks: { name: "Bloodmarks", nameZh: "鲜血印记", mods: [] },
  generatedAt: new Date().toISOString(),
  source: POE2DB,
};

function addPair(en, cn) {
  if (!en || !cn || en === cn) return;
  const key = normalizeEn(en);
  if (!key) return;
  if (known.has(key) || known.has(en)) return;
  if (pairs.has(key)) return;
  pairs.set(key, cn);
}

if (only !== "forgemarks") {
  console.log("Fetching Essence index…");
  const usIndex = await page("us", "Essence");
  let slugs = essenceSlugs(usIndex);
  console.log(`Essence pages: ${slugs.length}`);

  try {
    const alloyIndex = await page("us", "Alloy");
    const alloys = alloySlugs(alloyIndex);
    console.log(`Alloy pages: ${alloys.length}`);
    slugs = [...slugs, ...alloys.filter((s) => !slugs.includes(s))];
  } catch (e) {
    console.warn(`Alloy index: ${e.message}`);
  }

  slugs = slugs.slice(0, limit);
  let i = 0;
  for (const slug of slugs) {
    i++;
    process.stdout.write(`\r[${i}/${slugs.length}] ${slug}          `);
    try {
      const us = await page("us", slug);
      const cn = await page("cn", slug);
      const nameEn = pageTitle(us) || slug.replaceAll("_", " ");
      const nameCn = pageTitle(cn) || nameEn;
      addPair(nameEn, nameCn);

      const usRows = modTable(us);
      const cnRows = modTable(cn);
      const n = Math.min(usRows.length, cnRows.length);
      const mods = [];
      for (let r = 0; r < n; r++) {
        const u = usRows[r];
        const c = cnRows[r];
        addPair(u.mod, c.mod);
        addPair(u.itemClass, c.itemClass);
        mods.push({
          itemClass: u.itemClass,
          itemClassZh: c.itemClass,
          mod: normalizeEn(u.mod),
          modZh: c.mod,
          kind: u.kind,
          level: u.level,
        });
      }
      craft.essences.push({
        slug,
        name: nameEn,
        nameZh: nameCn,
        source: /Alloy/i.test(slug) ? "perfect" : sourceOf(slug),
        mods,
      });
    } catch (e) {
      console.warn(`\n${slug}: ${e.message}`);
    }
  }
  console.log("");

  console.log("Fetching Desecrated_Modifiers…");
  try {
    const usD = await page("us", "Desecrated_Modifiers");
    const cnD = await page("cn", "Desecrated_Modifiers");
    const usLines = desecratedTable(usD);
    const cnLines = desecratedTable(cnD);
    craft.desecrated = { us: usLines, cn: cnLines };
    if (usLines.length && usLines.length === cnLines.length) {
      for (let r = 0; r < usLines.length; r++) addPair(usLines[r], cnLines[r]);
      console.log(`Desecrated paired: ${usLines.length}`);
    } else {
      console.warn(`Desecrated counts us=${usLines.length} cn=${cnLines.length}; JSON only, no CSV pairs`);
    }
  } catch (e) {
    console.warn(`Desecrated_Modifiers: ${e.message}`);
  }
} else {
  console.log("`--only forgemarks`: keeping existing essence/desecrated tables");
}

console.log("Fetching Forgemarks…");
addPair("Forgemarks", "熔炉印记");
addPair("Bloodmarks", "鲜血印记");
addPair("Upgrading Forgemarks", "升阶熔炉印记");
try {
  const forgeUs = await page("us", "Forgemarks");
  const forgeCn = await page("cn", "Forgemarks");
  const forgeSlugs = indexCurrencySlugs(forgeUs);
  // Upgrading forgemark currencies live on their own index.
  try {
    const upUs = await page("us", "Upgrading_Forgemarks");
    for (const s of indexCurrencySlugs(upUs, "Sanguar_")) if (!forgeSlugs.includes(s)) forgeSlugs.push(s);
  } catch (e) {
    console.warn(`Upgrading_Forgemarks: ${e.message}`);
  }
  console.log(`Forgemark currencies: ${forgeSlugs.length}`);
  let fi = 0;
  for (const slug of forgeSlugs) {
    fi++;
    process.stdout.write(`\r  forgemark [${fi}/${forgeSlugs.length}] ${slug}          `);
    try {
      const us = await page("us", slug);
      const cn = await page("cn", slug);
      const nameEn = pageTitle(us) || slug.replaceAll("_", " ");
      const nameCn = pageTitle(cn) || nameEn;
      addPair(nameEn, nameCn);
      craft.forgemarks.push({ slug, name: nameEn, nameZh: nameCn, source: "forgemark" });
    } catch (e) {
      console.warn(`\n${slug}: ${e.message}`);
    }
  }
  console.log("");
} catch (e) {
  console.warn(`Forgemarks: ${e.message}`);
}

console.log("Fetching Bloodmarks…");
try {
  const bloodUs = await page("us", "Bloodmarks");
  const bloodCn = await page("cn", "Bloodmarks");
  craft.bloodmarks.name = pageTitle(bloodUs) || "Bloodmarks";
  craft.bloodmarks.nameZh = pageTitle(bloodCn) || "鲜血印记";
  const usRows = bloodmarkTable(bloodUs);
  const cnRows = bloodmarkTable(bloodCn);
  const n = Math.min(usRows.length, cnRows.length);
  if (!n) console.warn("Bloodmarks: no Level|Pre/Suf|Description rows parsed");
  for (let r = 0; r < n; r++) {
    const u = usRows[r];
    const c = cnRows[r];
    addPair(u.mod, c.mod);
    craft.bloodmarks.mods.push({
      mod: normalizeEn(u.mod),
      modZh: c.mod,
      kind: u.kind,
      level: u.level,
    });
  }
  // Bloodvial currency names
  const vials = indexCurrencySlugs(bloodUs, "Bloodvial_", "Bloodstone_");
  for (const slug of vials) {
    try {
      const us = await page("us", slug);
      const cn = await page("cn", slug);
      const nameEn = pageTitle(us) || slug.replaceAll("_", " ");
      const nameCn = pageTitle(cn) || nameEn;
      addPair(nameEn, nameCn);
      craft.forgemarks.push({ slug, name: nameEn, nameZh: nameCn, source: "bloodmark" });
    } catch (e) {
      console.warn(`${slug}: ${e.message}`);
    }
  }
  console.log(`Bloodmark mods: ${craft.bloodmarks.mods.length}; vials: ${vials.length}`);
} catch (e) {
  console.warn(`Bloodmarks: ${e.message}`);
}

const csvPath = join(TRS, "zh-rCN", OUT_CSV);
const sorted = [...pairs.entries()].sort((a, b) => a[0].localeCompare(b[0]));
writeFileSync(csvPath, sorted.map(([en, zh]) => `${quote(en)},${quote(zh)}`).join("\n") + (sorted.length ? "\n" : ""));
writeFileSync(OUT_JSON, JSON.stringify(craft, null, 2) + "\n");

console.log(`Wrote ${sorted.length} rows → trs/zh-rCN/${OUT_CSV}`);
console.log(
  `Wrote essences=${craft.essences.length} forgemarks=${craft.forgemarks.length} bloodmarks=${craft.bloodmarks.mods.length} → src/craft/data/poe2db-craft.json`,
);
