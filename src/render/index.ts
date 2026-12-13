// Aggregator that renders the full set of Theme_Assets a profile references, in
// README order. The generate CLI and the asset-invariant property tests both use
// this so they validate exactly the assets the README points at.

import type { FontSet } from "../text/fonts";
import type { ViewModel } from "../model/index";
import type { RenderedAsset } from "./svg";
import { renderHeroBanner } from "./heroBanner";
import { renderStatusTicker } from "./statusTicker";
import { renderLinkButtons } from "./linkButton";
import { renderSectionHeader } from "./sectionHeader";
import { renderAboutCard, type AboutRenderOptions } from "./aboutCard";
import { renderProjectCard } from "./projectCard";
import { renderProjectButtons } from "./projectButtons";
import { renderArsenalCard } from "./arsenalCard";
import { renderHonorsCard } from "./honorsCard";
import { renderStatsCard } from "./statsCard";
import { renderLanguageCard } from "./languageCard";
import { renderSkylineCard } from "./skylineCard";
import { renderFooterBanner } from "./footerBanner";

export interface RenderAllOptions extends AboutRenderOptions {}

/** Render every Theme_Asset the README references, in order. */
export function renderAllAssets(vm: ViewModel, fonts: FontSet, opts: RenderAllOptions = {}): RenderedAsset[] {
  const assets: RenderedAsset[] = [];
  assets.push(renderHeroBanner(vm, fonts));
  assets.push(renderStatusTicker(vm, fonts));
  assets.push(...renderLinkButtons(vm, fonts));

  for (const section of vm.sections) {
    assets.push(renderSectionHeader(section, fonts));
    switch (section.id) {
      case "about":
        assets.push(renderAboutCard(vm, fonts, opts));
        break;
      case "works":
        for (const project of vm.projects) {
          assets.push(renderProjectCard(project, fonts));
          assets.push(...renderProjectButtons(project, fonts));
        }
        break;
      case "arsenal":
        assets.push(renderArsenalCard(vm.arsenal, fonts));
        break;
      case "honors":
        assets.push(renderHonorsCard(vm.honors, fonts));
        break;
      case "battle-log":
        assets.push(renderStatsCard(vm, fonts));
        assets.push(renderLanguageCard(vm, fonts));
        assets.push(renderSkylineCard(vm, fonts));
        break;
    }
  }

  assets.push(renderFooterBanner(vm, fonts));
  return assets;
}

