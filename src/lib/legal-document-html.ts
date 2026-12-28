const allowedTags = new Set([
  "a",
  "b",
  "blockquote",
  "br",
  "div",
  "em",
  "font",
  "h3",
  "h4",
  "hr",
  "i",
  "li",
  "ol",
  "p",
  "s",
  "span",
  "strike",
  "strong",
  "sub",
  "sup",
  "u",
  "ul",
]);
const colorPattern =
  /^(?:#[\da-f]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\))$/i;

function safeStyle(value: string) {
  const styles: string[] = [];
  for (const declaration of value.split(";")) {
    const separator = declaration.indexOf(":");
    if (separator < 0) continue;
    const property = declaration.slice(0, separator).trim().toLowerCase();
    const setting = declaration.slice(separator + 1).trim();
    if (
      (property === "color" || property === "background-color") &&
      colorPattern.test(setting)
    ) {
      styles.push(`${property}: ${setting.toLowerCase()}`);
    } else if (
      property === "font-size" &&
      /^(?:[6-9]|[1-3]\d|4[0-8])px$|^(?:[6-9]|[12]\d|3[0-6])pt$/i.test(setting)
    ) {
      styles.push(`font-size: ${setting.toLowerCase()}`);
    } else if (
      property === "text-align" &&
      ["left", "center", "right", "justify"].includes(setting.toLowerCase())
    ) {
      styles.push(`text-align: ${setting.toLowerCase()}`);
    }
  }
  return styles.join("; ");
}

function safeHref(tag: string) {
  const match = tag.match(/\bhref\s*=\s*(["'])(.*?)\1/i);
  if (!match) return "";
  const href = match[2].trim();
  if (!/^(https?:\/\/|mailto:|tel:)[^\s<>]*$/i.test(href)) return "";
  return ` href="${href.replaceAll("&", "&amp;").replaceAll('"', "&quot;")}"`;
}

function safeAttributes(tag: string, name: string) {
  if (name === "a") {
    const href = safeHref(tag);
    return href ? `${href} rel="noopener noreferrer" target="_blank"` : "";
  }
  const styleMatch = tag.match(/\bstyle\s*=\s*(["'])(.*?)\1/i);
  const style = styleMatch ? safeStyle(styleMatch[2]) : "";
  const colorMatch =
    name === "font" ? tag.match(/\bcolor\s*=\s*(["'])(.*?)\1/i) : null;
  const fontColor =
    colorMatch && colorPattern.test(colorMatch[2])
      ? `color: ${colorMatch[2].toLowerCase()}`
      : "";
  const normalizedStyle = [style, fontColor].filter(Boolean).join("; ");
  return normalizedStyle ? ` style="${normalizedStyle}"` : "";
}

/** Keep the small formatting subset supported by the legal document editor. */
export function sanitizeLegalHtml(value: string) {
  const parsed = DOMPurify.sanitize(value, {
    ALLOWED_TAGS: [...allowedTags],
    ALLOWED_ATTR: ["href", "style", "color"],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
  return parsed.replace(/<[^>]*>/g, (tag) => {
    const match = tag.match(/^<\s*(\/?)\s*([a-z][a-z\d-]*)\b/i);
    if (!match) return "";
    const closing = match[1] === "/";
    const name = match[2].toLowerCase();
    if (!allowedTags.has(name)) return "";
    if (closing || name === "br" || name === "hr")
      return `<${closing ? "/" : ""}${name === "font" ? "span" : name}>`;
    const outputName = name === "font" ? "span" : name;
    return `<${outputName}${safeAttributes(tag, name)}>`;
  });
}

export function legalHtmlText(value: string) {
  return sanitizeLegalHtml(value)
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&(?:amp|lt|gt|quot|#39);/gi, " ")
    .trim();
}
import DOMPurify from "isomorphic-dompurify";
