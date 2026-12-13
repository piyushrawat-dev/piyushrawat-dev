// Shared SVG primitives for every Theme_Asset: the Theme_Palette, the root
// document wrapper, the outline-text emitter (never a <text> element), animation
// and reduced-motion style builders, contrast/effective-size utilities, and the
// RenderedAsset builder that records text nodes and backgrounds for validation.

import { sakuraDefs } from "./sakura";

/** Theme_Palette (Req glossary). */
export const PALETTE = {
  ink: "#07070B",
  paper: "#F2EDE4",
  red: "#E63946",
  pink: "#FF2E88",
  cyan: "#00E5FF",
  dim: "#8E857C",
} as const;

export type PaletteName = keyof typeof PALETTE;
export type PaletteColor = (typeof PALETTE)[PaletteName];

/** Reference_Width: width of the README content area on a desktop profile page. */
export const REFERENCE_WIDTH = 840;
export const LIGHT_BACKGROUND = "#FFFFFF";
export const DARK_BACKGROUND = "#0D1117";
/** Minimum effective size for Informational_Text (Req 11.1). */
export const MIN_INFO_PX = 12;

/** Reduced-motion rule that disables all animation in an asset (Req 12.3). */
export const REDUCED_MOTION = "@media (prefers-reduced-motion:reduce){*{animation:none!important}}";

const SVG_NS = "http://www.w3.org/2000/svg";

/** Emit the root <svg> element with the SVG namespace and a viewBox (Req 13.7). */
export function svgDoc(opts: { w: number; h: number; body: string; style?: string }): string {
  const { w, h, body, style } = opts;
  const styleBlock = style ? `<style>${style}</style>` : "";
  return (
    `<svg xmlns="${SVG_NS}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">` +
    styleBlock +
    body +
    `</svg>`
  );
}

/** Emit a glyph-outline <path>. Text is always vectors, never a <text> element (Req 10.1). */
export function pathNode(d: string, fill: string, extra = ""): string {
  return `<path d="${d}" fill="${fill}"${extra ? " " + extra : ""}/>`;
}

/** Wrap CSS keyframe/animation rules and always append the reduced-motion rule (Req 12.3). */
export function animatedStyle(rules: string): string {
  return `${rules}${REDUCED_MOTION}`;
}

export function keyframes(name: string, frames: string): string {
  return `@keyframes ${name}{${frames}}`;
}

// ----- Contrast and effective-size utilities (Req 11.1-11.4) -----

function parseHex(hex: string): [number, number, number] {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/** WCAG relative luminance of an sRGB hex colour. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG contrast ratio between two hex colours (1..21). */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Effective CSS pixel size of text: its SVG font size scaled by the asset's
 * displayed width at the Reference_Width over its viewBox width (Req 11.1).
 */
export function effectivePx(fontPx: number, viewBoxWidth: number, displayedWidth: number): number {
  return (fontPx * displayedWidth) / viewBoxWidth;
}

// ----- RenderedAsset builder -----

/** An axis-aligned rectangle in viewBox coordinates. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}


export interface TextNode {
  content: string;
  /** Layout box of the outline run, for decoration-overlap checks. */
  box?: Box;
  effectivePx: number;
  fg: string;
  bg: string;
  informational: boolean;
}

export interface RenderedAsset {
  id: string;
  filename: string;
  svg: string;
  viewBox: { w: number; h: number };
  animated: boolean;
  isSectionHeader: boolean;
  texts: TextNode[];
  images: { alt: string }[];
  bytes: number;
  /** Recorded background colour ("transparent" when none was painted). */
  background: string;
  /** Own fill and border of a transparent-background Project_Link_Button pill (Req 11.2 exemption). */
  pill?: { fill: string; border: string };
}

export interface AssetBuilderOptions {
  id: string;
  filename: string;
  w: number;
  h: number;
  /** Width this asset is displayed at within the README (CSS px at Reference_Width). */
  displayedWidth: number;
  animated?: boolean;
  isSectionHeader?: boolean;
  style?: string;
}

export interface TextInput {
  content: string;
  d: string;
  fill: string;
  fontPx: number;
  informational?: boolean;
  box?: Box;
  /** Optional transform (e.g. a translate) applied to the outline path. */
  transform?: string;
  /** Optional class, wrapping the outline in a <g> so CSS can animate it. */
  className?: string;
}

/**
 * Accumulates SVG body fragments while recording the current background and every
 * text node, so that legibility and contrast (Req 11) can be checked structurally
 * rather than by re-parsing the SVG.
 */
export class AssetBuilder {
  private parts: string[] = [];
  private texts: TextNode[] = [];
  private images: { alt: string }[] = [];
  private bg = "transparent";
  private pillInfo: { fill: string; border: string } | undefined;
  private sakuraDefsAdded = false;

  constructor(private readonly opts: AssetBuilderOptions) {}

  /** Paint an opaque background rectangle over the whole viewBox. */
  background(color: string): this {
    this.bg = color;
    this.parts.push(`<rect x="0" y="0" width="${this.opts.w}" height="${this.opts.h}" fill="${color}"/>`);
    return this;
  }

  /** Declare the pill that carries this asset's text on an otherwise transparent canvas; text is judged against its fill. */
  pill(fill: string, border: string): this {
    this.pillInfo = { fill, border };
    this.bg = fill;
    return this;
  }
  /** Append raw SVG markup (shapes, groups). */
  raw(svg: string): this {
    this.parts.push(svg);
    return this;
  }

  /** Emit an outline-text path and record it as a text node for validation. */
  text(input: TextInput): this {
    const node = pathNode(input.d, input.fill, input.transform ? `transform="${input.transform}"` : "");
    this.parts.push(input.className ? `<g class="${input.className}">${node}</g>` : node);
    this.texts.push({
      content: input.content,
      effectivePx: effectivePx(input.fontPx, this.opts.w, this.opts.displayedWidth),
      fg: input.fill,
      bg: this.bg,
      informational: input.informational ?? true,
      ...(input.box ? { box: input.box } : {}),
    });
    return this;
  }

  /** Emit the shared sakura <defs> once (hero, footer and section headers only). */
  useSakura(): this {
    if (!this.sakuraDefsAdded) {
      this.sakuraDefsAdded = true;
      this.parts.push(sakuraDefs());
    }
    return this;
  }
  /** Record that this asset is referenced by an <img> whose alt is given. */
  image(alt: string): this {
    this.images.push({ alt });
    return this;
  }

  build(): RenderedAsset {
    const svg = svgDoc({ w: this.opts.w, h: this.opts.h, body: this.parts.join(""), style: this.opts.style });
    return {
      id: this.opts.id,
      filename: this.opts.filename,
      svg,
      viewBox: { w: this.opts.w, h: this.opts.h },
      animated: this.opts.animated ?? false,
      isSectionHeader: this.opts.isSectionHeader ?? false,
      texts: this.texts,
      images: this.images,
      bytes: Buffer.byteLength(svg, "utf8"),
      background: this.pillInfo ? "transparent" : this.bg,
      ...(this.pillInfo ? { pill: this.pillInfo } : {}),
    };
  }
}


