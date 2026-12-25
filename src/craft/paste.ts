/** Translate a Chinese (or mixed) item paste into English POB text via name lookups. */

export type NameLookup = (names: string[]) => Promise<(string | null)[]>;

/** Try lookups in order; an earlier non-null wins, a later one only fills gaps. */
export async function firstKnown(names: string[], lookups: NameLookup[]): Promise<(string | null)[]> {
  const out: (string | null)[] = names.map(() => null);
  for (const lookup of lookups) {
    const needIdx = out.map((v, i) => (v == null ? i : -1)).filter((i) => i >= 0);
    if (!needIdx.length) break;
    const found = await lookup(needIdx.map((i) => names[i]!));
    needIdx.forEach((i, j) => {
      if (found[j]) out[i] = found[j];
    });
  }
  return out;
}

/** Drop `(10-20)` / `（10—20）` roll ranges so dictionary keys match. */
export function stripRollRange(s: string): string {
  return s
    .replace(/\s*[（(]\s*-?\d+(?:\.\d+)?\s*[-–—]\s*-?\d+(?:\.\d+)?\s*[）)]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Affix words around a magic item's base (`Alchemist's X of Y` → prefix/suffix names). */
export function affixNames(magicName: string, base: string): { prefix?: string; suffix?: string } {
  const name = magicName.trim();
  const b = base.trim();
  if (!name || !b) return {};
  const idx = name.indexOf(b);
  if (idx < 0) return {};
  const before = name.slice(0, idx).trim();
  const after = name.slice(idx + b.length).trim();
  const out: { prefix?: string; suffix?: string } = {};
  if (before) out.prefix = before.replace(/['']s$/i, "").trim() || before;
  if (after) out.suffix = after.replace(/^of\s+/i, "").trim() || after;
  return out;
}

/** Base left after stripping known affix marks from a magic name. */
export function baseAfterAffixes(magicName: string, prefix?: string | null, suffix?: string | null): string {
  let s = magicName.trim();
  if (prefix) {
    const re = new RegExp(`^${escapeRe(prefix)}(?:['']s)?\\s+`, "i");
    s = s.replace(re, "");
  }
  if (suffix) {
    const re = new RegExp(`\\s+of\\s+${escapeRe(suffix)}$`, "i");
    s = s.replace(re, "");
  }
  return s.trim();
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Turn a game-client paste into English lines Path of Building can parse.
 * Collects non-ASCII / labelled name lines, resolves them via `resolve`, substitutes.
 */
export async function toPobText(text: string, resolve: NameLookup): Promise<string> {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const candidates: { i: number; raw: string; key: string }[] = [];
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i] ?? "";
    const trimmed = raw.trim();
    if (!trimmed) continue;
    // Keep English rarity / item level / implicits headers as-is when already English.
    if (/^(Rarity|Item Level|Implicits|Quality|Sockets|Requirements)\s*:/i.test(trimmed)) continue;
    if (/^\{/.test(trimmed)) continue;
    const needs = /[^\x00-\x7F]/.test(trimmed) || /^(稀有度|物品等级|需求|品质)/.test(trimmed);
    if (!needs) continue;
    candidates.push({ i, raw, key: stripRollRange(trimmed) });
  }
  if (!candidates.length) return text;

  const keys = candidates.map((c) => c.key);
  const found = await resolve(keys);
  const out = [...lines];
  candidates.forEach((c, j) => {
    const en = found[j];
    if (!en) return;
    // Preserve leading/trailing whitespace of the original line.
    const lead = c.raw.match(/^\s*/)?.[0] ?? "";
    const trail = c.raw.match(/\s*$/)?.[0] ?? "";
    out[c.i] = `${lead}${en}${trail}`;
  });
  return out.join("\n");
}
