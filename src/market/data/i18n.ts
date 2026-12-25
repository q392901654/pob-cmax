// The market's words and how it names items. Words are `t()` keys in locales/ (en, zh), in POBT's language (the
// launcher's, set with `setLocale` by src/editor/i18n.ts); item names come from poe.ninja in English and show in
// Chinese as Tencent names them. Tencent's market (poecurrency.top) already sends Chinese beside each price
// (`Price.local`); the official realm looks them up in names.zh-CN.json (made by scripts/tencent-names.ts).
import { effect, locale, signal } from "nsh";
import { t } from "nsh/i18n";
import namesUrl from "./names.zh-CN.json?url";

export { t };

/** `t` of a key made at run time (a poe.ninja category's, a tier's, a phrase's), which the type check cannot know;
 * one locales/ lacks shows as `<locale>.<key>`. */
export const tx = t as (key: string, options?: Record<string, unknown>) => string;

/** `key`'s words, or `fallback` when it has none (a missing key comes back as itself, the locale in front). */
const wordsOr = (key: string, fallback: string) => {
  const label = tx(key);
  return label.endsWith(key) ? fallback : label;
};

/** A market page's name (poe.ninja's category, such as `DivinationCard`) in the app's language; a category already in
<<<<<<< Updated upstream
 * words (Tencent's `通货仓库`) as it is, never looked up (locales/ has no words for them). */
export const categoryLabel = (category: string): string => (/^[A-Za-z]+$/.test(category) ? wordsOr(`category.${category}`, category) : category);
=======
 * words (Tencent's `通货仓库`) as it is — skip `t()` so missing-key warns do not fire. */
export const categoryLabel = (category: string): string =>
  /\p{Script=Han}/u.test(category) ? category : wordsOr(`category.${category}`, category);
>>>>>>> Stashed changes

/** An influence (`Shaper`…) in the app's language. */
export const influenceLabel = (influence: string): string => wordsOr(`influence.${influence}`, influence);

/** Whether the app shows simplified Chinese now: Tencent's names are the China realm's. */
export const isChinese = () => /^zh(-cn|-hans|$)/.test(locale().toLowerCase());

const zhNames = signal<Record<string, string> | null>(null);
let loading = false;

/** Loads the Chinese names whenever Chinese shows (call once). */
export function followLanguage() {
  effect(() => {
    if (!isChinese() || loading) return;
    loading = true;
    fetch(namesUrl)
      .then((r) => r.json())
      .then((names: Record<string, string>) => zhNames.set(names))
      .catch(() => (loading = false));
  });
}

/**
 * An item's name in the app's language. English from poe.ninja; in Chinese, prefer the source's own Chinese
 * (`local`, poecurrency.top's `item_name` on Tencent's market), else names.zh-CN.json. Reactive.
 */
export function itemName(english: string, local?: string): string {
  if (!isChinese()) return english;
  if (local) return local;
  const names = zhNames();
  if (!names) return english;
  const own = names[english];
  if (own) return own;
  if (english.startsWith("Foulborn ")) {
    const base = names[english.slice(9)];
    if (base) return t("names.foulborn", { name: base });
  }
  return english;
}

/** What a search matches an item by: its English name and, in Chinese, its Chinese one (including `local`). */
export function searchText(english: string, local?: string): string {
  const zh = isChinese() ? itemName(english, local) : "";
  return zh === english ? english : `${english} ${zh}`;
}

/** A wording key for the market shown: Tencent's (`…Tencent`) or the official realm's. */
export const sourceKey = (base: string, tencent: boolean) => (tencent ? `${base}Tencent` : base);
