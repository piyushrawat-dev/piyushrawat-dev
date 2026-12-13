// Single source of truth for Theme_Asset filenames, shared by the renderers (which
// stamp them onto each RenderedAsset) and the README composer (which references
// them). Keeping the scheme here stops the two sides drifting apart.

import type { SectionId } from "../config/schema";

export const HERO_FILE = "hero.svg";
export const STATUS_FILE = "status.svg";
export const ABOUT_FILE = "about.svg";
export const ARSENAL_FILE = "arsenal.svg";
export const HONORS_FILE = "honors.svg";
export const STATS_FILE = "stats.svg";
export const LANGUAGES_FILE = "languages.svg";
export const SKYLINE_FILE = "skyline.svg";
export const FOOTER_FILE = "footer.svg";

export type LinkKind = "email" | "linkedin" | "portfolio";

/** `assets/` filename for one contact Link_Button. */
export function linkFile(kind: LinkKind): string {
  return `link-${kind}.svg`;
}

/** `assets/` filename for a section's Section_Header. */
export function sectionFile(id: SectionId): string {
  return `sec-${id}.svg`;
}

/** `assets/` filename for the n-th Project_Card (0-based index). */
export function projectFile(index0: number): string {
  return `project-${index0 + 1}.svg`;
}

/** The RenderedAsset id for a filename (its stem). */
export function idOf(file: string): string {
  return file.replace(/\.svg$/, "");
}

export type ProjectButtonKind = "code" | "live";
/** `assets/` filename for a Project_Link_Button under the n-th Project_Card (0-based index). */
export function projectButtonFile(index0: number, kind: ProjectButtonKind): string {
  return `project-${index0 + 1}-${kind}.svg`;
}
