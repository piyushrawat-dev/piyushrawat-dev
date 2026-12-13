// Asset-invariant validation. Each Theme_Asset must be well-formed namespaced XML
// with a viewBox, carry no <text> element and no external references, restrict
// animation to transform/opacity/stroke-dashoffset with a reduced-motion rule,
// paint an opaque background unless it is a Section_Header, keep informational
// text legible, and stay within the size limits (Req 13.7, 10.1, 12.2, 12.3,
// 12.7, 12.8, 12.9, 12.10, 11.1, 11.2, 11.3, 11.4).

import {
  contrastRatio,
  DARK_BACKGROUND,
  LIGHT_BACKGROUND,
  MIN_INFO_PX,
  type RenderedAsset,
} from "./render/svg";

const SVG_NS = "http://www.w3.org/2000/svg";
const MAX_ASSET_BYTES = 409_600; // 400 KB (Req 12.8)
const MAX_BUNDLE_BYTES = 2 * 1024 * 1024; // 2 MB (Req 12.9)
const ALLOWED_ANIMATED = new Set(["transform", "opacity", "stroke-dashoffset"]);
const EPS = 1e-6;

/** Thrown when a Theme_Asset (or the bundle) fails an invariant. */
export class AssetError extends Error {
  constructor(
    readonly asset: string,
    readonly rule: string,
    detail: string,
  ) {
    super(`Asset "${asset}" failed ${rule}: ${detail}`);
    this.name = "AssetError";
  }
}

interface XmlRoot {
  name: string;
  attrs: Record<string, string>;
}

function parseAttrs(s: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-zA-Z_:][\w:.-]*)\s*=\s*("([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s)) !== null) {
    attrs[m[1]] = m[3] !== undefined ? m[3] : m[4];
  }
  return attrs;
}

/**
 * Scan an SVG string, verifying balanced, correctly nested, quote-safe tags, and
 * return the root element. Throws on any malformedness (a well-formedness proxy
 * strong enough for the generated assets, with no XML-parser dependency).
 */
export function parseSvgDocument(svg: string): XmlRoot {
  const n = svg.length;
  const stack: string[] = [];
  let root: XmlRoot | null = null;
  let i = 0;

  while (i < n) {
    const lt = svg.indexOf("<", i);
    if (lt === -1) break;
    i = lt;

    if (svg.startsWith("<!--", i)) {
      const end = svg.indexOf("-->", i + 4);
      if (end === -1) throw new Error("unterminated comment");
      i = end + 3;
      continue;
    }
    if (svg.startsWith("<![CDATA[", i)) {
      const end = svg.indexOf("]]>", i + 9);
      if (end === -1) throw new Error("unterminated CDATA");
      i = end + 3;
      continue;
    }
    if (svg.startsWith("<?", i)) {
      const end = svg.indexOf("?>", i + 2);
      if (end === -1) throw new Error("unterminated processing instruction");
      i = end + 2;
      continue;
    }
    if (svg.startsWith("<!", i)) {
      const end = svg.indexOf(">", i + 2);
      if (end === -1) throw new Error("unterminated declaration");
      i = end + 1;
      continue;
    }

    // Find the end of this tag, honouring quotes that may contain '>'.
    let j = i + 1;
    let quote: string | null = null;
    for (; j < n; j += 1) {
      const c = svg[j];
      if (quote) {
        if (c === quote) quote = null;
      } else if (c === '"' || c === "'") {
        quote = c;
      } else if (c === ">") {
        break;
      }
    }
    if (j >= n) throw new Error("unterminated tag");
    const inner = svg.slice(i + 1, j);
    i = j + 1;

    if (inner.startsWith("/")) {
      const name = inner.slice(1).trim().split(/\s/)[0];
      const top = stack.pop();
      if (top !== name) throw new Error(`mismatched closing tag </${name}> (expected </${top ?? ""}>)`);
      continue;
    }

    const selfClose = inner.endsWith("/");
    const body = selfClose ? inner.slice(0, -1) : inner;
    const nameMatch = /^([a-zA-Z_][\w:.-]*)/.exec(body);
    if (!nameMatch) throw new Error("malformed start tag");
    const name = nameMatch[1];
    const attrs = parseAttrs(body.slice(name.length));
    if (!root) root = { name, attrs };

    if (name === "style" && !selfClose) {
      // Raw text element: skip its content to its matching close tag.
      const close = svg.indexOf("</style>", i);
      if (close === -1) throw new Error("unterminated <style>");
      i = close + "</style>".length;
      continue;
    }
    if (!selfClose) stack.push(name);
  }

  if (stack.length) throw new Error(`unclosed elements: ${stack.join(", ")}`);
  if (!root) throw new Error("no root element");
  return root;
}

function extractStyle(svg: string): string {
  const open = svg.indexOf("<style>");
  if (open === -1) return "";
  const close = svg.indexOf("</style>", open);
  return close === -1 ? "" : svg.slice(open + "<style>".length, close);
}

function keyframeBlocks(style: string): string[] {
  const blocks: string[] = [];
  let idx = 0;
  while (true) {
    const kf = style.indexOf("@keyframes", idx);
    if (kf === -1) break;
    const open = style.indexOf("{", kf);
    if (open === -1) break;
    let depth = 0;
    let j = open;
    for (; j < style.length; j += 1) {
      if (style[j] === "{") depth += 1;
      else if (style[j] === "}") {
        depth -= 1;
        if (depth === 0) {
          j += 1;
          break;
        }
      }
    }
    blocks.push(style.slice(open + 1, j - 1));
    idx = j;
  }
  return blocks;
}

/** Property 16: well-formed XML, SVG namespace, viewBox present. */
export function assertWellFormed(a: RenderedAsset): void {
  let root: XmlRoot;
  try {
    root = parseSvgDocument(a.svg);
  } catch (err) {
    throw new AssetError(a.id, "well-formedness (Req 13.7)", (err as Error).message);
  }
  if (root.name !== "svg") throw new AssetError(a.id, "well-formedness (Req 13.7)", `root element is <${root.name}>, not <svg>`);
  if (root.attrs.xmlns !== SVG_NS) throw new AssetError(a.id, "SVG namespace (Req 13.7)", `root xmlns is "${root.attrs.xmlns ?? ""}"`);
  if (!("viewBox" in root.attrs)) throw new AssetError(a.id, "viewBox (Req 13.7)", "root has no viewBox");
}

/** Property 17: no <text> element and no reference that resolves outside the file. */
export function assertSelfContained(a: RenderedAsset): void {
  if (/<text[\s/>]/i.test(a.svg)) {
    throw new AssetError(a.id, "self-contained (Req 10.1)", "contains a <text> element");
  }
  const refRe = /(?:xlink:href|href|src)\s*=\s*("([^"]*)"|'([^']*)')/gi;
  let m: RegExpExecArray | null;
  while ((m = refRe.exec(a.svg)) !== null) {
    const value = (m[2] !== undefined ? m[2] : m[3]).trim();
    if (!value.startsWith("#") && !value.startsWith("data:")) {
      throw new AssetError(a.id, "self-contained (Req 12.7)", `external reference "${value}"`);
    }
  }
  const urlRe = /url\(\s*(['"]?)([^'")]*)\1\s*\)/gi;
  while ((m = urlRe.exec(a.svg)) !== null) {
    const value = m[2].trim();
    if (!value.startsWith("#")) {
      throw new AssetError(a.id, "self-contained (Req 12.7)", `external url() "${value}"`);
    }
  }
}

/** The distinct CSS property names declared inside an asset's @keyframes blocks. */
export function animatedCssProps(svg: string): string[] {
  const props = new Set<string>();
  for (const block of keyframeBlocks(extractStyle(svg))) {
    let m: RegExpExecArray | null;
    const propRe = /([a-zA-Z-]+)\s*:/g;
    while ((m = propRe.exec(block)) !== null) props.add(m[1].toLowerCase());
  }
  return [...props];
}

/** Property 18: animated properties limited to the allowed set, reduced-motion rule present. */
export function assertAnimationSafe(a: RenderedAsset): void {
  if (!a.animated) return;
  const style = extractStyle(a.svg);
  if (!/prefers-reduced-motion/.test(style)) {
    throw new AssetError(a.id, "reduced motion (Req 12.3)", "no prefers-reduced-motion rule");
  }
  for (const prop of animatedCssProps(a.svg)) {
    if (!ALLOWED_ANIMATED.has(prop)) {
      throw new AssetError(a.id, "animation safety (Req 12.2)", `animates "${prop}"`);
    }
  }
}

/** Property 19: asset stays within the 400 KB size limit. */
export function assertSize(a: RenderedAsset): void {
  if (a.bytes > MAX_ASSET_BYTES) {
    throw new AssetError(a.id, "size (Req 12.8/12.10)", `${a.bytes} bytes exceeds ${MAX_ASSET_BYTES}`);
  }
}

/** True for the project Code/Live button assets, the only non-header assets allowed a transparent canvas. */
export function isProjectButtonAsset(a: RenderedAsset): boolean {
  return /^project-\d+-(code|live)\.svg$/.test(a.filename);
}
/** Property 20: informational text is legible; non-header assets are opaque. */
export function assertLegible(a: RenderedAsset): void {
  if (!a.isSectionHeader && a.background === "transparent") {
    // Only Project_Link_Buttons may be transparent, and only when text sits on the
    // button's own pill whose fill or border stays visible on both GitHub themes.
    if (!isProjectButtonAsset(a) || !a.pill) {
      throw new AssetError(a.id, "opaque background (Req 11.2)", "no opaque background");
    }
    for (const theme of [LIGHT_BACKGROUND, DARK_BACKGROUND]) {
      const seen = Math.max(contrastRatio(a.pill.fill, theme), contrastRatio(a.pill.border, theme));
      if (seen < 3 - EPS) {
        throw new AssetError(a.id, "pill visibility (Req 11.2)", `pill is ${seen.toFixed(2)}:1 against ${theme}`);
      }
    }
  }
  for (const t of a.texts) {
    if (!t.informational) continue;
    if (t.effectivePx < MIN_INFO_PX - EPS) {
      throw new AssetError(a.id, "minimum text size (Req 11.1)", `"${t.content}" is ${t.effectivePx.toFixed(2)}px effective`);
    }
    if (a.isSectionHeader) {
      const light = contrastRatio(t.fg, LIGHT_BACKGROUND);
      const dark = contrastRatio(t.fg, DARK_BACKGROUND);
      if (light < 3 - EPS || dark < 3 - EPS) {
        throw new AssetError(a.id, "header contrast (Req 11.3)", `"${t.content}" is ${light.toFixed(2)}:1 / ${dark.toFixed(2)}:1`);
      }
    } else {
      const ratio = contrastRatio(t.fg, t.bg);
      const largeOk = ratio >= 3 - EPS && t.effectivePx >= 24 - EPS;
      if (ratio < 4.5 - EPS && !largeOk) {
        throw new AssetError(a.id, "text contrast (Req 11.4)", `"${t.content}" is ${ratio.toFixed(2)}:1 at ${t.effectivePx.toFixed(1)}px`);
      }
    }
  }
}

/** Run every per-asset invariant, throwing the first violation (Req 13.7, 10.1, 11, 12). */
export function validateAsset(a: RenderedAsset): void {
  assertWellFormed(a);
  assertSelfContained(a);
  assertAnimationSafe(a);
  assertSize(a);
  assertLegible(a);
}

/** Combined size of all referenced assets stays within 2 MB (Req 12.9). */
export function validateBundle(assets: RenderedAsset[]): void {
  const total = assets.reduce((sum, a) => sum + a.bytes, 0);
  if (total > MAX_BUNDLE_BYTES) {
    throw new AssetError("bundle", "bundle size (Req 12.9)", `${total} bytes exceeds ${MAX_BUNDLE_BYTES}`);
  }
}
