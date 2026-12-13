import * as simpleIcons from "simple-icons";
import { PALETTE } from "./svg";

interface SimpleIcon {
  title: string;
  slug: string;
  path: string;
}

/** Default monochrome tint for icon artwork, from the Theme_Palette. */
export const ICON_TINT = PALETTE.paper;

const BY_SLUG: Map<string, SimpleIcon> = (() => {
  const map = new Map<string, SimpleIcon>();
  for (const value of Object.values(simpleIcons)) {
    if (value && typeof value === "object" && typeof (value as SimpleIcon).slug === "string" && typeof (value as SimpleIcon).path === "string") {
      const icon = value as SimpleIcon;
      if (!map.has(icon.slug)) map.set(icon.slug, icon);
    }
  }
  return map;
})();

/** Convert a technology name to a Simple Icons slug (their published algorithm). */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/\+/g, "plus")
    .replace(/\./g, "dot")
    .replace(/&/g, "and")
    .replace(/đ/g, "d")
    .replace(/ħ/g, "h")
    .replace(/ı/g, "i")
    .replace(/ĸ/g, "k")
    .replace(/ŀ/g, "l")
    .replace(/ł/g, "l")
    .replace(/ß/g, "ss")
    .replace(/ø/g, "o")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

/** Friendly names whose Simple Icons slug differs from the slugified name. */
const SLUG_ALIASES: Record<string, string> = { aws: "amazonwebservices" };

function iconSlug(name: string): string {
  const slug = slugify(name);
  return SLUG_ALIASES[slug] ?? slug;
}

/** Whether the icon set has an icon for the technology (Req 6.1/6.4). */
export function hasIcon(name: string): boolean {
  return BY_SLUG.has(iconSlug(name));
}

/** The 24x24 Simple Icons path data for a technology, or null if none (Req 6.4). */
export function getIconPath(name: string): string | null {
  return BY_SLUG.get(iconSlug(name))?.path ?? null;
}

/** Up to two letters of a technology name for a Monogram_Tile (Req 6.4). */
export function monogram(name: string): string {
  const letters = (name.match(/[a-z0-9]/gi) ?? []).slice(0, 2).join("").toUpperCase();
  return letters || "?";
}

export type ResolvedTech =
  | { name: string; kind: "icon"; path: string }
  | { name: string; kind: "monogram"; letters: string };

/** Resolve a technology to an icon tile or, when the icon set has none, a Monogram_Tile. */
export function resolveTech(name: string): ResolvedTech {
  const path = getIconPath(name);
  if (path !== null) return { name, kind: "icon", path };
  return { name, kind: "monogram", letters: monogram(name) };
}

/** Recolour a Simple Icons path to a single monochrome Theme_Palette colour (Req 6.3). */
export function recolorIconPath(path: string, color: string = ICON_TINT): string {
  return `<path d="${path}" fill="${color}"/>`;
}

/** Emit a recoloured icon scaled into a size x size box at (x, y). Simple Icons use a 24-unit viewBox. */
export function iconArtwork(path: string, color: string, size: number, x = 0, y = 0): string {
  const scale = size / 24;
  return `<g transform="translate(${x} ${y}) scale(${scale})">${recolorIconPath(path, color)}</g>`;
}
