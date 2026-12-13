// Escaping of configured text for the Profile_README so it renders as the literal
// configured text and cannot inject markup (Req 13.6).

/** Markdown punctuation that is backslash-escaped so it renders literally.
 * `&`, `<` and `>` are handled separately as HTML entities. */
const MD_PUNCT = new Set("\\`*_{}[]()#+-.!|~".split(""));

/**
 * Escape a string for use inside an HTML double-quoted attribute value.
 * Neutralises &, <, >, " and ' so the value cannot break out of the attribute
 * or introduce elements.
 */
export function escapeHtmlAttr(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Escape a string for use as HTML text content (between tags). */
export function escapeHtmlText(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Escape a string so GitHub-Flavored Markdown renders it verbatim: HTML-sensitive
 * characters become entities and Markdown punctuation is backslash-escaped.
 */
export function escapeMarkdown(s: string): string {
  let out = "";
  for (const ch of s) {
    if (ch === "&") out += "&amp;";
    else if (ch === "<") out += "&lt;";
    else if (ch === ">") out += "&gt;";
    else if (MD_PUNCT.has(ch)) out += "\\" + ch;
    else out += ch;
  }
  return out;
}
