import { expect, test } from "bun:test";
import {
  borrow,
  dbPriceUrl,
  mergeTencentCatalog,
  parseCurrencies,
  poe2Divine,
  poe2Prices,
  ratesFromPrices,
  tencentPriceHistory,
  tencentPrices,
} from "../sources";
import type { Price } from "../types";
import { worth } from "../value";

test("an exalted market supplies the divine rate for stash pages without rates", () => {
  const page = { core: { primary: "exalted", rates: { exalted: 1 } }, lines: [{ id: "divine", primaryValue: 320 }] };
  const stash = [{ type: "UniqueJewels", page: { lines: [{ name: "Jewel", primaryValue: 0.5 }] } }];
  expect(poe2Divine([page])).toBe(320);
  expect(poe2Prices([{ type: "Currency", page }], stash).map((p) => p.chaos)).toEqual([320, 160]);
  expect(poe2Prices([], stash)).toEqual([]);
});

test("POE2 Tencent prices with Chinese names and a divine quoted in chaos", () => {
  const { prices } = tencentPrices("poe2", [{ items: [
    { item_name: "崇高石", currency_unit: "e", latest_buy1: 0 },
    { item_name: "混沌石", currency_unit: "e", latest_buy1: 20 },
    { item_name: "神圣石", currency_unit: "c", latest_buy1: 15 },
    { item_name: "测试", currency_unit: "d", latest_buy1: 2 },
  ] }]);
  expect(prices.map((p) => [p.name, p.chaos])).toEqual([["Exalted Orb", 1], ["Chaos Orb", 20], ["Divine Orb", 300], ["测试", 600]]);
  expect(worth(prices[0], 10)).toBe(10);
  expect(worth(prices[1])).toBeLessThan(20);
});

test("Path of Exile 2 on poe.ninja: prices in exalted orbs, from each page's primary currency", () => {
  const exchange = [
    {
      type: "Currency",
      page: {
        core: { primary: "divine", rates: { exalted: 400, chaos: 13 } },
        items: [
          { id: "divine", name: "Divine Orb" },
          { id: "annul", name: "Orb of Annulment" },
        ],
        lines: [
          { id: "divine", primaryValue: 1, volumePrimaryValue: 200 },
          { id: "annul", primaryValue: 0.2, volumePrimaryValue: 10 },
        ],
      },
    },
  ];
  const stash = [{ type: "UniqueAccessories", page: { core: { primary: "divine" }, lines: [{ id: 7, name: "Andvarius", baseType: "Gold Ring", primaryValue: 0.05, listingCount: 2000 }, { name: "Gone", primaryValue: 9, corrupted: true }] } }];
  expect(poe2Divine(exchange.map((e) => e.page))).toBe(400);
  const prices = poe2Prices(exchange, stash);
  expect(prices.map((p) => [p.id, p.name, p.kind, p.chaos, p.listings])).toEqual([
    ["Currency:divine", "Divine Orb", "currency", 400, 200],
    ["Currency:annul", "Orb of Annulment", "currency", 80, 50],
    ["UniqueAccessories:7", "Andvarius", "unique", 20, 2000],
  ]);
});

test("Tencent's on poecurrency.top: each in its unit, named in English with the Chinese beside it, misread left out", () => {
  const { prices, at } = tencentPrices("poe1", [
    {
      category_label: "通货仓库",
      items: [
        { item_name: "混沌石", engname: "Chaos Orb", currency_unit: "c", latest_buy1: 0, latest_sell1: 0 },
        { item_name: "神圣石", engname: "Divine Orb", currency_unit: "c", latest_buy1: 447, latest_sell1: 445, latest_datetime: "2026-12-03 21:00:00" },
        { item_name: "冲突石", engname: "Orb of Conflict", currency_unit: "d", latest_buy1: 1.2, latest_sell1: 0, buy_avg_ratio: -8.88 },
        { item_name: "坏数据", currency_unit: "c", latest_buy1: 9999, error: true, error_info: "价格出现剧烈波动, 可能为OCR识别故障" },
      ],
    },
    { category_label: "命运卡", items: [{ item_name: "疯医", engname: "The Doctor", currency_unit: "d", latest_buy1: 3 }] },
  ]);
  expect(prices.map((p) => [p.name, p.local, p.kind, Math.round(p.chaos * 100) / 100])).toEqual([
    ["Chaos Orb", "混沌石", "currency", 1],
    ["Divine Orb", "神圣石", "currency", 446],
    ["Orb of Conflict", "冲突石", "currency", 535.2],
    ["The Doctor", "疯医", "card", 1338],
  ]);
  expect(prices[2].spark).toEqual([0, -8.88]);
  expect(at).toBe("2026-12-03T13:00:00.000Z");
});

test("what Tencent's market lacks is borrowed from the official realm's, by the divine", () => {
  const p = (name: string, chaos: number): Price => ({ id: `x:${name}`, name, baseType: name, kind: "currency", chaos, listings: 10 });
  const own = [p("Divine Orb", 446), p("Orb of Conflict", 535)];
  const other = [p("Divine Orb", 172), p("Orb of Conflict", 100), { ...p("Headhunter", 172 * 200), kind: "unique" as const }];
  const all = borrow(own, 446, other, 172);
  expect(all.map((x) => [x.name, x.chaos, !!x.borrowed])).toEqual([
    ["Divine Orb", 446, false],
    ["Orb of Conflict", 535, false],
    ["Headhunter", 446 * 200, true],
  ]);
});

<<<<<<< Updated upstream
test("Path of Exile 2's pictures: poe.ninja's own copies on the exchange, the game's CDN on the uniques' pages", () => {
  const exchange = [
    {
      type: "Runes",
      page: {
        core: { primary: "exalted", rates: { exalted: 1 } },
        items: [{ id: "adept-rune", name: "Adept Rune", image: "https://assets.poe.ninja/poe2/items/soulcore/dexrune.webp" }],
        lines: [{ id: "adept-rune", primaryValue: 2 }],
      },
    },
  ];
  const stash = [
    { type: "UniqueArmours", page: { core: { primary: "exalted" }, lines: [{ name: "Northpaw", icon: "https://web.poecdn.com/gen/image/x/Northpaw.png", primaryValue: 3 }] } },
  ];
  const icons = poe2Prices(exchange, stash).map((p) => p.icon);
  expect(icons).toEqual(["https://assets.poe.ninja/poe2/items/soulcore/dexrune.webp", "gen/image/x/Northpaw.png"]);
});

test("Tencent's own prices take the official realm's pictures of the same items", () => {
  const p = (name: string, icon?: string): Price => ({ id: `x:${name}`, name, baseType: name, kind: "currency", chaos: 1, listings: 10, icon });
  const own = [p("Divine Orb"), p("Hinekoras Lock"), p("Mirror of Kalandra", "own.png"), p("测试")];
  const other = [p("Divine Orb", "divine.png"), p("Hinekora's Lock", "lock.png"), p("Mirror of Kalandra", "mirror.png")];
  expect(borrow(own, 1, other, 1).slice(0, 4).map((x) => x.icon)).toEqual(["divine.png", "lock.png", "own.png", undefined]);
=======
test("poecurrency.top /api/db/currencies: types in API order, prices merged onto the catalog", () => {
  const catalog = parseCurrencies([
    { item_name: "符文甲", engname: "Rune", category_label: "符文", item_icon: "https://x/rune.png" },
    { item_name: "神圣石", engname: "Divine Orb", category_label: "通货仓库" },
    { item_name: "", category_label: "通货仓库" },
    { item_name: "多余", category_label: "" },
  ]);
  expect(catalog.categories).toEqual(["符文", "通货仓库"]);
  expect(catalog.items.map((i) => i.item_name)).toEqual(["符文甲", "神圣石"]);
  const priced: Price[] = [
    { id: "通货仓库:神圣石", category: "通货仓库", name: "Divine Orb", local: "神圣石", baseType: "Divine Orb", kind: "currency", chaos: 400, listings: 10 },
    { id: "old:Rune", category: "Currency", name: "Rune", local: "符文甲", baseType: "Rune", kind: "currency", chaos: 2, listings: 5 },
    { id: "通货仓库:仅有价", category: "通货仓库", name: "Only Price", local: "仅有价", baseType: "Only Price", kind: "currency", chaos: 1, listings: 1 },
  ];
  const merged = mergeTencentCatalog(priced, catalog);
  expect(merged.map((p) => [p.id, p.category, p.local, p.chaos, p.icon])).toEqual([
    ["符文:符文甲", "符文", "符文甲", 2, "https://x/rune.png"],
    ["通货仓库:神圣石", "通货仓库", "神圣石", 400, undefined],
    ["通货仓库:仅有价", "通货仓库", "仅有价", 1, undefined],
  ]);
});

test("poecurrency.top /api/db/price: hourly mid prices in the base unit", () => {
  expect(dbPriceUrl("poe2", "神圣石", "通货仓库")).toContain("item_name=%E7%A5%9E%E5%9C%A3%E7%9F%B3");
  expect(dbPriceUrl("poe2", "神圣石", "通货仓库")).toContain("version=2");
  const rates = ratesFromPrices("poe2", [
    { name: "Exalted Orb", chaos: 1 },
    { name: "Divine Orb", chaos: 400 },
  ]);
  expect(rates).toEqual({ e: 1, d: 400 });
  const ticks = tencentPriceHistory(
    [
      { datetime: "2026-12-21 10:00:00", currency_unit: "e", buy1: 420, sell1: 418, buy1_vol: 10, sell1_vol: 20 },
      { datetime: "2026-12-21 11:00:00", currency_unit: "d", buy1: 2, sell1: 2, buy1_vol: 1, sell1_vol: 1 },
      { datetime: "2026-12-21 12:00:00", currency_unit: "e", buy1: 0, sell1: 0 },
    ],
    rates,
    "e",
  );
  expect(ticks.map((t) => [t.at, t.chaos, t.depth])).toEqual([
    ["2026-12-21T02:00:00.000Z", 419, 30],
    ["2026-12-21T03:00:00.000Z", 800, 2],
  ]);
>>>>>>> Stashed changes
});
