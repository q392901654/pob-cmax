// A trade site search URL for an item as the price check would open it: the realm's host, the league, and the query
// (`?q=`) of its default filters. No live search. Used by the Items page's "Copy link" and the price check's web button.
import { siteQuery, type Realm } from "../editor/market-realm";
import type { Game } from "../editor/session";
import type { CopiedItem } from "./core/item";
import { type PriceFilters, searchOf } from "./core/price";

/** The search (or exchange) page on `realm`'s trade site for `league`: with `filters` a search; without, the bulk
 * exchange. */
export function tradeSiteUrl(realm: Realm, league: string, item: CopiedItem, filters: PriceFilters | null, game: Game): string {
  const api = realm.realm === "poe2" ? "trade2" : "trade";
  if (!filters) return `${realm.host}${api}/exchange/${encodeURIComponent(league)}`;
  const q = siteQuery(realm, JSON.stringify({ query: searchOf(item, filters, game).query }));
  return `${realm.host}${api}/search/${encodeURIComponent(league)}?q=${encodeURIComponent(q)}`;
}
