// Free-app Pro features: pages registered into the build editor (registry.ts). The paid package still replaces this
// file in its private build; here every page opens on the user's own builds with no account gate.
import { Pob } from "pobt/native";
import { t } from "../editor/i18n";
import "./strings";
import { AffixesPage } from "./pages/Affixes";
import { GapPage, MatchPage, MultiComparePage } from "./pages/Compare";
import { CraftPage } from "./pages/Craft";
import { DefencePage } from "./pages/Defence";
import { ExtendedAiPage } from "./pages/ExtendedAi";
import { AlternativesPage, GearUpPage, UniquesPage, UpgradePage } from "./pages/Gear";
import { MultipliersPage } from "./pages/Multipliers";
import { SkillBreakPage } from "./pages/SkillBreak";
import { ItemSearchDialog, TradeSearchPage } from "./pages/TradeSearch";
import { onServiceReady, registerGroupPage, registerItemSearch, registerTool } from "./registry";

/** Whether this is POBT Pro's signed package. Free rebuild keeps the flag false; features still register below. */
export const IS_PRO = false;

/** Registers Analysis / Trade / Compare pages, Tools entries, and starts the browser trade-link bridge. */
export function registerPro(): void {
  registerGroupPage("analysis", { key: "multipliers", label: () => t("proMultipliers"), order: 10, render: () => <MultipliersPage />, ownSelection: true });
  registerGroupPage("analysis", { key: "affixes", label: () => t("proAffixes"), order: 20, render: () => <AffixesPage /> });
  registerGroupPage("analysis", { key: "skillbreak", label: () => t("proSkillBreak"), order: 30, render: () => <SkillBreakPage /> });
  registerGroupPage("analysis", { key: "defence", label: () => t("proDefence"), order: 40, render: () => <DefencePage />, ownSelection: true });
  registerGroupPage("analysis", { key: "ai-ext", label: () => t("proAi"), order: 45, render: () => <ExtendedAiPage /> });

  // Crafting lives under the title-bar Tools menu (not Analysis): paste/base work without a build.
  registerTool({
    id: "craft",
    group: "plan",
    label: () => t("proCraft"),
    order: 20,
    render: () => <CraftPage />,
  });

  registerGroupPage("trade", { key: "link", label: () => t("proTradeLink"), order: 10, render: () => <TradeSearchPage /> });
  registerGroupPage("trade", { key: "gear", label: () => t("proGearUp"), order: 20, render: () => <GearUpPage /> });
  registerGroupPage("trade", { key: "upgrade", label: () => t("proUpgrade"), order: 30, render: () => <UpgradePage /> });
  registerGroupPage("trade", { key: "uniques", label: () => t("proUniques"), order: 40, render: () => <UniquesPage /> });
  registerGroupPage("trade", { key: "alts", label: () => t("proAlts"), order: 50, render: () => <AlternativesPage /> });

  registerGroupPage("compare", { key: "match", label: () => t("proMatch"), order: 10, render: () => <MatchPage /> });
  registerGroupPage("compare", { key: "gap", label: () => t("proGap"), order: 20, render: () => <GapPage /> });
  registerGroupPage("compare", { key: "compare", label: () => t("proCompare"), order: 30, render: () => <MultiComparePage /> });

  registerItemSearch((props) => <ItemSearchDialog slot={props.slot} onClose={props.onClose} />);

  onServiceReady(() => {
    try {
      Pob.bridgeStart();
    } catch (e) {
      console.error("POBT trade bridge:", e);
    }
  });
}
