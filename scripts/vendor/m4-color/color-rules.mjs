export function cssEscapes(text) {
  return text.replace(/\\([0-9a-f]{1,6})(?:\r\n|[ \t\r\n\f])?|\\([^\r\n\f])/gi,
    (_, hex, escaped) => {
      const cp = Number.parseInt(hex, 16);
      return escaped ?? (cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : "\ufffd");
    });
}

// Recognize declarations without interpreting a hash in a selector as a color.
export function cssParts(text) {
  const blocks = [{ header: "", fields: [] }];
  const stack = [blocks[0]];
  const comments = [];
  const statements = [], statementOffsets = [];
  let part = "", offsets = [], quote = "", parentheses = 0, brackets = 0;
  function append(value, start) {
    part += value;
    for (let i = 0; i < value.length; i++) offsets.push(start + i);
  }
  function clear() {
    part = "";
    offsets = [];
  }
  function finish() {
    const statement = part.trim();
    const start = part.length - part.trimStart().length;
    const positions = offsets;
    const position = (index) => positions[start + index];
    if (statement.startsWith("@")) {
      statements.push(statement);
      statementOffsets.push(position);
    } else {
      const colon = statement.indexOf(":");
      if (colon > 0 && /^[-\w\\ ]+$/.test(statement.slice(0, colon))) {
        const remainder = statement.slice(colon + 1);
        const valueStart = statement.length - remainder.trimStart().length;
        stack.at(-1).fields.push([
          cssEscapes(statement.slice(0, colon).trim()),
          remainder.trim(),
          { propertyAt: position(0), valueAt: (index) => position(valueStart + index) },
        ]);
      }
    }
    clear();
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i], next = text[i + 1];
    if (!quote && c === "/" && next === "*") {
      const end = text.indexOf("*/", i + 2);
      const consumed = end === -1 ? text.length : end + 2;
      comments.push(text.slice(i + 2, end === -1 ? consumed : end));
      append(" ", i);
      i = consumed - 1;
      continue;
    }
    if (c === "\\") {
      append(c + (next ?? ""), i);
      i++;
      continue;
    }
    if (quote) {
      append(c, i);
      if (c === quote) quote = "";
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    if (c === "(") parentheses++;
    if (c === ")") parentheses--;
    if (c === "[") brackets++;
    if (c === "]") brackets--;
    if (parentheses === 0 && brackets === 0) {
      if (c === ";") { finish(); continue; }
      if (c === "{") {
        const start = part.length - part.trimStart().length;
        const headerOffsets = offsets;
        const block = { header: part.trim(), headerAt: (index) => headerOffsets[start + index],
          topLevel: stack.length === 1, fields: [] };
        blocks.push(block);
        stack.push(block);
        clear();
        continue;
      }
      if (c === "}") {
        finish();
        if (stack.length > 1) stack.pop();
        continue;
      }
    }
    append(c, i);
  }
  finish();
  return { blocks, comments, statements, statementOffsets };
}

export function collectBindings(ts, source) {
  const bindings = new Map();
  function record(name, initializer) {
    if (!name) return;
    if (ts.isIdentifier(name)) {
      bindings.set(name.text, bindings.has(name.text) ? null : initializer);
    } else if (ts.isArrayBindingPattern(name) || ts.isObjectBindingPattern(name)) {
      for (const element of name.elements) {
        if (ts.isBindingElement(element)) record(element.name, null);
      }
    }
  }
  function visit(node) {
    if (ts.isVariableDeclaration(node)) record(node.name, node.parent.flags & ts.NodeFlags.Const ? node.initializer : null);
    if (ts.isParameter(node) || ts.isImportSpecifier(node) || ts.isImportClause(node) || ts.isNamespaceImport(node) ||
        ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isClassDeclaration(node)) record(node.name, null);
    ts.forEachChild(node, visit);
  }
  visit(source);
  return bindings;
}

// Constant substitution is confined to an acyclic chain of unique local names.
export function staticValue(ts, node, bindings, level = 0) {
  if (!node || level > 16) return "";
  const resolve = (child) => staticValue(ts, child, bindings, level + 1);
  if (ts.isStringLiteralLike(node) || ts.isNumericLiteral(node)) return node.text;
  if (ts.isJsxExpression(node) || ts.isParenthesizedExpression(node) || ts.isAsExpression(node) ||
      ts.isSatisfiesExpression(node) || ts.isNonNullExpression(node)) return resolve(node.expression);
  if (ts.isIdentifier(node)) return resolve(bindings.get(node.text));
  if (ts.isTemplateExpression(node)) {
    return node.head.text + node.templateSpans.map((span) => (resolve(span.expression) || "<dynamic>") + span.literal.text).join("");
  }
  if (ts.isPropertyAccessExpression(node) ||
      (ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression))) {
    const name = (node.name ?? node.argumentExpression).text;
    const owner = resolveContainer(ts, node.expression, bindings, level + 1);
    if (owner && ts.isObjectLiteralExpression(owner) && !owner.properties.some(ts.isSpreadAssignment)) {
      const field = owner.properties.findLast((item) => nameOf(ts, item.name) === name);
      if (field && ts.isPropertyAssignment(field)) return resolve(field.initializer);
    }
    return (resolve(node.expression) || node.expression.getText()) + "." + name;
  }
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken) return "-" + resolve(node.operand);
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    return (resolve(node.left) || "<dynamic>") + (resolve(node.right) || "<dynamic>");
  }
  if (ts.isArrayLiteralExpression(node)) return node.elements.map(resolve).join(" ");
  return "";
}

export function nameOf(ts, node) {
  if (!node) return "";
  if (ts.isIdentifier(node) || ts.isStringLiteralLike(node) || ts.isNumericLiteral(node)) return node.text;
  if (ts.isComputedPropertyName(node) && ts.isStringLiteralLike(node.expression)) return node.expression.text;
  return "";
}

export function resolveContainer(ts, node, bindings, level = 0) {
  if (!node || level > 16) return undefined;
  if (ts.isIdentifier(node)) return resolveContainer(ts, bindings.get(node.text), bindings, level + 1);
  if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node)) {
    return resolveContainer(ts, node.expression, bindings, level + 1);
  }
  return node;
}

const COLOR_FUNCTION = /\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color)\s*\(/gi;
const UTILITY_COLOR_FUNCTION = new RegExp(COLOR_FUNCTION.source.replace(/^\\b/, "(?<![a-z\\d-])"), "gi");
const HEX = /(?<![\w/#])#(?:[a-f\d]{8}|[a-f\d]{6}|[a-f\d]{4}|[a-f\d]{3})(?![\w-])/gi;
const CLASS_HEX = /(?<![a-z\d/#])#(?:[a-f\d]{8}|[a-f\d]{6}|[a-f\d]{4}|[a-f\d]{3})(?![a-z\d-])/gi;
const PRIMITIVE = /\bprimitive(?:\.[a-z][\w-]*)+/gi;
const OLE_VARIABLE = /(?<![\w-])--ole-[\w-]*/gi;
const CUSTOM_VARIABLE = /(?<![\w-])--[a-z_][\w-]*/gi;
const BRAND_PATH = /\b(?:semantic\.color\.)?accent\.(?:blue|magenta|lime)\.brandRaw\b/gi;
const SHADES = "(?:50|[1-9]00|950)";
const PALETTE = "(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|mauve|olive|mist|taupe)";
const PALETTE_VAR = new RegExp("^(?:--color-)(?:black|white|" + PALETTE + "-" + SHADES + ")$", "i");
const COLOR_UTILITY = /^(?:(?:bg|text|border(?:-[trblsexy])?|(?:inset-)?ring(?:-offset)?|outline|decoration|(?:inset-|drop-)?shadow|divide|accent|caret|placeholder|fill|stroke|from|via|to)-)(.+)$/i;
const PALETTE_VALUE = new RegExp("^(?:black|white|" + PALETTE + "-" + SHADES + ")$", "i");
const CSS_IDENTIFIER = /(?<![\w-])[a-z_][\w-]*/gi;
const CSS_NAMED_COLORS = new Set((
  "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood " +
  "cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen " +
  "darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray " +
  "darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia " +
  "gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender " +
  "lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink " +
  "lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta " +
  "maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise " +
  "mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid " +
  "palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red " +
  "rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow " +
  "springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen"
).split(" "));
const BRAND_ROLES = [
  ["blue", "sky", ".wordmark-mark > span"],
  ["magenta", "pink", ".wordmark-mark > span:nth-child(2)"],
  ["lime", "lime", ".wordmark-mark > span:nth-child(3)"],
].map(([role, palette, selector]) => ({
  role, selector, utility: "bg-prism-" + palette, label: "accent." + role + ".brandRaw",
  token: "--ole-accent-" + role + "-brand-raw", alias: "--color-prism-" + palette,
}));
const BRAND_VARIABLES = new Set(BRAND_ROLES.flatMap(({ token, alias }) => [token, alias]));
const GALLERY_ACCENTS = "apps/gallery/src/pack-a-demos.tsx";
const GALLERY_STYLES = "apps/gallery/src/styles.css";
const UI_THEME = "packages/ui/styles/theme-workbench.css";
const FRAGMENT_ATTRIBUTE = /^(?:href|xlink:?href|src|srcSet|id|htmlFor|to|value|key|target|title|placeholder|(?:aria|data)[-:].+|aria[A-Z].*)$/i;
const FRAGMENT_BINDING = /(?:href|url|uri|hash|anchor|fragment|path|route|selector|label|description|message|caption|heading|title|text|^id$|Id$)$/i;
const FRAGMENT_CALL = /(?:^|\.)(?:querySelector(?:All)?|getElementById|matches|closest|fetch|navigate|URL|URLSearchParams|decodeURI(?:Component)?|encodeURI(?:Component)?)$/;
const PAINT_NAME = /(?:^--|color|colou?r|palette|swatch|(?:^|[-_])(?:background|border|outline(?:-color)?|fill|stroke|(?:box-|text-)?shadow)$|^(?:fill|stroke)Style$|^paint$)/i;
const STYLE_VALUE = /^\s*(?:[+-]?[\d.]+(?:px|rem|em|%)\s+)*(?:#|(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color|linear-gradient|radial-gradient|conic-gradient|color-mix|var|token)\s*\(|--ole-|(?:semantic\.color\.)?accent\.|primitive\.)/i;
const CSS_FRAGMENT = /(?:^|[{};])\s*(?:@(?:media|container|layer|import|supports|apply|theme)\b|[-\w.:[\]# >]+\{)|^\s*[-\w]+\s*:\s*[^;]+\s*;/m;
const LEGACY_CSS_FRAGMENT = /(?:^|[{};])\s*(?:@(?:media|container|layer|import|supports)\b|[-\w.:[\] >]+\{)|^\s*[-\w]+\s*:\s*[^;]+\s*;/m;
const QUOTED = /"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'/g;
const CSS_URL = /\burl\(\s*(?:"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'|[^)]*)\)/gi;

function mappedEscapes(value, location) {
  const offsets = [];
  let cooked = "";
  let start = 0;
  for (const match of value.matchAll(/\\(?:[\da-f]{1,6}(?:\r\n|[ \t\r\n\f])?|[^\r\n\f])/gi)) {
    const preceding = value.slice(start, match.index);
    const decoded = cssEscapes(match[0]);
    cooked += preceding + decoded;
    for (let i = start; i < match.index; i++) offsets.push(i);
    for (let i = 0; i < decoded.length; i++) offsets.push(match.index);
    start = match.index + match[0].length;
  }
  if (start === 0) return { value, at: location };
  cooked += value.slice(start);
  for (let i = start; i < value.length; i++) offsets.push(i);
  return { value: cooked, at: (index) => location(offsets[index] ?? index) };
}

function mask(value, pattern) {
  return value.replace(pattern, (matched) => matched.replace(/[^\r\n]/g, " "));
}

function constructorMatches(value, inUtility) {
  const matches = [];
  for (const match of value.matchAll(inUtility ? UTILITY_COLOR_FUNCTION : COLOR_FUNCTION)) {
    const index = match.index;
    let depth = 1;
    let end = index + match[0].length;
    while (end < value.length && depth > 0) {
      const c = value[end++];
      if (c === "(") depth++;
      if (c === ")") depth--;
    }
    if (depth === 0) {
      const raw = value.slice(index, end);
      const literal = raw.replace(/\s+/g, " ").toLowerCase();
      matches.push({ index, literal });
    }
  }
  return matches;
}

function cssUnit(value, percent = 1) {
  return value?.endsWith("%") ? Number(value.slice(0, -1)) * percent / 100 : Number(value);
}

function hueDegrees(hue) {
  if (/turn$/i.test(hue)) return Number.parseFloat(hue) * 360;
  if (/grad$/i.test(hue)) return Number.parseFloat(hue) * 0.9;
  if (/rad$/i.test(hue)) return Number.parseFloat(hue) * 180 / Math.PI;
  return Number.parseFloat(hue);
}

function hueRgb(hue, chroma, match) {
  const normalized = (hue / 60 % 6 + 6) % 6;
  const half = chroma * (1 - Math.abs(normalized % 2 - 1));
  const channels = [[chroma, half, 0], [half, chroma, 0], [0, chroma, half],
    [0, half, chroma], [half, 0, chroma], [chroma, 0, half]];
  return channels[Math.floor(normalized)]?.map((channel) => (channel + match) * 255) ?? [];
}

function isOldBlue(value, historical) {
  if (/^#4eb1d9(?:[\da-f]{2})?$/i.test(value)) return true;
  const match = /^(?<model>[a-z]+)\s*\(\s*(?<components>[^()]*)\)/i.exec(value);
  if (!match) return false;
  const { model, components } = match.groups;
  const parts = components.split("/")[0].split(/[,\s]+/).filter(Boolean);
  let channels;
  if (/^rgba?$/.test(model)) {
    channels = parts.slice(0, 3).map((part) => cssUnit(part, 255));
  } else if (model === "color" && parts[0] === "srgb") {
    channels = parts.slice(1, 4).map((part) => cssUnit(part) * 255);
  } else if (!historical && /^(?:hsla?|hwb)$/.test(model)) {
    const hue = hueDegrees(parts[0]);
    const first = cssUnit(parts[1]), second = cssUnit(parts[2]);
    if (model === "hwb") {
      channels = hueRgb(hue, 1 - first - second, first);
    } else {
      const chroma = (1 - Math.abs(2 * second - 1)) * first;
      channels = hueRgb(hue, chroma, second - chroma / 2);
    }
  }
  return channels?.length === 3 && channels.every((channel, i) => Math.abs(channel - [78, 177, 217][i]) < (historical ? 0.005 : 0.5));
}

// Colons and spaces inside arbitrary variants/values do not split a Tailwind candidate.
function* utilities(value) {
  let start = 0, utilityStart = 0, depth = 0, quote = "";
  for (let i = 0; i <= value.length; i++) {
    const c = value[i];
    if (c === "\\") { i++; continue; }
    if (quote) {
      if (c === quote) quote = "";
      continue;
    }
    if (depth && (c === '"' || c === "'")) quote = c;
    if (c === "[" || c === "(") depth++;
    if (c === "]" || c === ")") depth = Math.max(0, depth - 1);
    if (depth === 0 && c === ":") utilityStart = i + 1;
    if (depth === 0 && (c === undefined || /\s/.test(c))) {
      if (i > start) yield { index: utilityStart, text: value.slice(utilityStart, i), candidate: value.slice(start, i) };
      start = utilityStart = i + 1;
    }
  }
}

function knownRawVariables(blocks) {
  const raw = new Set(BRAND_VARIABLES);
  const links = blocks.flatMap(({ fields }) => fields.filter(([name]) => name.startsWith("--"))
    .map(([name, value]) => [name, [...cssEscapes(value).matchAll(CUSTOM_VARIABLE)].map(([variable]) => variable)]));
  for (let changed = true; changed;) {
    changed = false;
    for (const [name, uses] of links) {
      if (raw.has(name) || !uses.some((variable) => raw.has(variable))) continue;
      raw.add(name);
      changed = true;
    }
  }
  return raw;
}

function approvedBrandField(file, block, property, value) {
  if (!block.topLevel) return false;
  const selector = block.header.replace(/\s*>\s*/g, " > ").replace(/\s+/g, " ");
  return BRAND_ROLES.some(({ token, alias, selector: wordmark }) => value === "var(" + token + ")" &&
    ((file === GALLERY_STYLES && selector === wordmark && property === "background") ||
      (file === UI_THEME && selector === "@theme inline" && property === alias)));
}

function jsxAttribute(ts, element, name) {
  const node = element.attributes.properties.find((property) => ts.isJsxAttribute(property) && nameOf(ts, property.name) === name);
  return node?.initializer;
}

function jsxStringAttribute(ts, element, name) {
  const value = jsxAttribute(ts, element, name);
  return value && ts.isStringLiteral(value) ? value.text : undefined;
}

function gallerySampleFields(ts, file, source) {
  const allowed = new Set();
  if (file !== GALLERY_ACCENTS) return allowed;
  const references = [];
  function visit(node) {
    if (ts.isIdentifier(node) && node.text === "accents") references.push(node);
    ts.forEachChild(node, visit);
  }
  visit(source);
  const name = references.find((node) => ts.isVariableDeclaration(node.parent) && node.parent.name === node);
  const declaration = name?.parent;
  const usage = references.find((node) => node !== name);
  if (references.length !== 2 || !declaration || !usage || !ts.isPropertyAccessExpression(usage.parent) ||
      usage.parent.expression !== usage || usage.parent.name.text !== "map") return allowed;
  const call = usage.parent.parent;
  if (!ts.isCallExpression(call) || call.expression !== usage.parent || call.arguments.length !== 1) return allowed;
  const callback = call.arguments[0];
  if (!ts.isArrowFunction(callback)) return allowed;
  const swatchSites = [];
  const labelSites = [];
  function findFields(node) {
    if (ts.isIdentifier(node) && node.text === "swatch") swatchSites.push(node);
    if (ts.isIdentifier(node) && node.text === "token") labelSites.push(node);
    ts.forEachChild(node, findFields);
  }
  findFields(callback);
  const label = labelSites.find((node) => ts.isJsxExpression(node.parent));
  const labelTag = label?.parent.parent;
  if (labelSites.length !== 2 || !labelTag || !ts.isJsxElement(labelTag) ||
      labelTag.openingElement.tagName.getText() !== "code") return allowed;
  const swatch = swatchSites.find((node) => ts.isTemplateSpan(node.parent));
  const attribute = swatch?.parent.parent.parent.parent;
  if (swatchSites.length !== 2 || !attribute || !ts.isJsxAttribute(attribute) || nameOf(ts, attribute.name) !== "className") return allowed;
  const tag = attribute.parent.parent;
  if (!ts.isJsxSelfClosingElement(tag) || tag.tagName.getText() !== "i" ||
      jsxStringAttribute(ts, tag, "aria-hidden") !== "true") return allowed;
  let item = tag.parent;
  while (item && (!ts.isJsxElement(item) || item.openingElement.tagName.getText() !== "li")) item = item.parent;
  const roleAttribute = item && jsxAttribute(ts, item.openingElement, "data-accent");
  if (!roleAttribute || !ts.isJsxExpression(roleAttribute) || roleAttribute.expression?.getText() !== "role" ||
      jsxStringAttribute(ts, item.openingElement, "className") !== "foundation-accent") return allowed;
  const list = call.parent.parent;
  if (!ts.isJsxElement(list) || list.openingElement.tagName.getText() !== "ul" ||
      jsxStringAttribute(ts, list.openingElement, "className") !== "foundation-accents" ||
      jsxStringAttribute(ts, list.openingElement, "aria-labelledby") !== "prism-colors") return allowed;
  let enclosing = call.parent;
  while (enclosing && !ts.isFunctionDeclaration(enclosing)) enclosing = enclosing.parent;
  if (enclosing?.name?.text !== "Foundations" || declaration.parent.parent.parent !== source ||
      !(declaration.parent.flags & ts.NodeFlags.Const)) return allowed;
  const variants = resolveContainer(ts, declaration.initializer, new Map());
  if (!variants || !ts.isArrayLiteralExpression(variants) || variants.elements.length !== BRAND_ROLES.length) return allowed;
  const roles = new Set();
  for (const variant of variants.elements) {
    if (!ts.isObjectLiteralExpression(variant) || !variant.properties.every(ts.isPropertyAssignment)) return new Set();
    const fields = new Map(variant.properties.map((field) => [nameOf(ts, field.name), field.initializer]));
    if (fields.size !== variant.properties.length) return new Set();
    const [role, swatchClass, token] = ["role", "swatch", "token"].map((key) => fields.get(key));
    if (![role, swatchClass, token].every((value) => value && ts.isStringLiteral(value))) return new Set();
    const brand = BRAND_ROLES.find((entry) => entry.role === role.text);
    if (!brand || roles.has(brand.role) || swatchClass.text !== brand.utility || token.text !== brand.label) return new Set();
    roles.add(brand.role);
    allowed.add(swatchClass);
    allowed.add(token);
  }
  return allowed;
}

function contextFor(ts, node) {
  let paint = false;
  let propertyKey = false;
  for (let owner = node; owner.parent; owner = owner.parent) {
    const parent = owner.parent;
    if (ts.isJsxAttribute(parent) || ts.isPropertyAssignment(parent) || ts.isVariableDeclaration(parent)) {
      const name = nameOf(ts, parent.name);
      if (parent.name === owner && !name.startsWith("--")) {
        if (!ts.isPropertyAssignment(parent)) return "reference";
        propertyKey = true;
        continue;
      }
      if (/^(?:className|class|classes)$/i.test(name)) return "class";
      if (PAINT_NAME.test(name) || /^style$/.test(name)) paint = true;
      if (FRAGMENT_ATTRIBUTE.test(name) || (!ts.isJsxAttribute(parent) && FRAGMENT_BINDING.test(name))) return paint ? "paint" : "reference";
    }
    if (ts.isJsxElement(parent) || ts.isJsxFragment(parent)) return paint ? "paint" : "reference";
    if ((ts.isCallExpression(parent) || ts.isNewExpression(parent)) && parent.expression !== owner) {
      const name = parent.expression.getText();
      if (FRAGMENT_CALL.test(name)) return paint ? "paint" : "reference";
      if (/(?:^|\.)(?:classNames|classnames|classList\.(?:add|toggle|replace)|cva|cn|clsx|cx|twMerge)$/.test(name)) return "class";
      if (/\.style\.(?:setProperty|getPropertyValue)$/.test(name)) return "paint";
      if (/\.setAttribute(?:NS)?$/.test(name)) {
        const attribute = parent.arguments?.[name.endsWith("NS") ? 1 : 0];
        if (attribute && ts.isStringLiteral(attribute)) {
          if (FRAGMENT_ATTRIBUTE.test(attribute.text)) return "reference";
          if (COMPONENT_STYLE_ATTRIBUTE.test(attribute.text)) return "paint";
        }
      }
    }
    if (ts.isBinaryExpression(parent) && parent.operatorToken.kind === ts.SyntaxKind.EqualsToken && parent.right === owner) {
      const target = parent.left.getText();
      if (/(?:^|\.)(?:href|src|id|hash)$/.test(target)) return "reference";
      if (/\.className$/.test(target)) return "class";
      if (/\.style(?:\.|\[)|\.(?:fillStyle|strokeStyle)$/.test(target)) return "paint";
    }
    if (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent)) return "reference";
    if (ts.isStatement(parent) || ts.isFunctionLike(parent)) break;
  }
  return propertyKey ? "reference" : paint ? "paint" : "generic";
}
const COMPONENT_STYLE_ATTRIBUTE = /^(?:style|color|fill|stroke|stop-color|flood-color|lighting-color)$/i;
const INLINE_STYLE_FIELDS = /^(?:--[\w-]+|[a-z-]*color|background(?:-image)?|fill|stroke|[a-z-]*shadow)\s*:/i;
const JS_ESCAPE = /\\(?:u\{[\da-f]+\}|u[\da-f]{4}|x[\da-f]{2}|\r\n|[\s\S])/gi;
const JS_LINE_CONTINUATION = /^\\[\r\n]/;

function tsStringLocation(ts, node, source) {
  const start = node.getStart(source) + 1;
  const interpolation = ts.isTemplateHead(node) || ts.isTemplateMiddle(node);
  const raw = source.text.slice(start, node.end - (interpolation ? 2 : 1));
  if (raw === node.text) return (index) => start + index;
  const rawOffsets = [];
  let cursor = 0;
  for (const match of raw.matchAll(JS_ESCAPE)) {
    for (; cursor < match.index; cursor++) rawOffsets.push(cursor);
    if (!JS_LINE_CONTINUATION.test(match[0])) {
      rawOffsets.push(cursor);
      const codePoint = /^\\u\{([\da-f]+)\}$/i.exec(match[0])?.[1];
      if (codePoint && Number.parseInt(codePoint, 16) > 0xffff) rawOffsets.push(cursor);
    }
    cursor += match[0].length;
  }
  for (; cursor < raw.length; cursor++) rawOffsets.push(cursor);
  return (index) => start + (rawOffsets[index] ?? raw.length);
}

function tsValueLocation(ts, node, source, resolve) {
  if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node)) return tsStringLocation(ts, node, source);
  const parts = ts.isTemplateExpression(node) ?
    [node.head, ...node.templateSpans.flatMap((span) => [span.expression, span.literal])] :
    ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken ? [node.left, node.right] : [];
  if (!parts.length) return () => node.getStart(source);
  let offset = 0;
  const segments = parts.map((part) => {
    const start = offset;
    const value = ts.isTemplateLiteralToken(part) ? part.text : resolve(part) || "<dynamic>";
    offset += value.length;
    return { start, end: offset, at: tsValueLocation(ts, part, source, resolve) };
  });
  return (index) => {
    const segment = segments.find(({ end }) => index < end);
    return segment ? segment.at(index - segment.start) : node.getStart(source);
  };
}

export function colorTokenNames(css) {
  return new Set(cssParts(css).blocks.flatMap(({ fields }) => fields.map(([name]) => name).filter((name) => name.startsWith("--"))));
}

/** Check authored CSS, JSX, and JS/TS against the generated CSS Token names. */
export function scanColorSource({ file, text, tokenNames, ts, historical = false, source, bindings, cssSyntax }) {
  const css = /\.css$/i.test(file);
  if (!css && !/\.[cm]?[jt]sx?$/i.test(file)) return [];
  const lines = [0];
  for (const match of text.matchAll(/\r\n|\r|\n/g)) lines.push(match.index + match[0].length);
  const findings = [];
  const seen = new Set();
  function add(rule, offset, detail) {
    const key = JSON.stringify([rule, offset, detail]);
    if (!historical && seen.has(key)) return;
    seen.add(key);
    let low = 0, high = lines.length;
    while (low + 1 < high) {
      const middle = (low + high) >> 1;
      if (lines[middle] > offset) high = middle;
      else low = middle;
    }
    findings.push({ rule, line: low + 1, column: offset - lines[low] + 1, detail });
  }

  function assess(raw, at, { context = "paint", brandAllowed = false, brandVariables = BRAND_VARIABLES, fromCss = false } = {}) {
    if (context === "reference") return;
    const mapped = mappedEscapes(raw, at);
    const decoded = mapped.value;
    const position = mapped.at;
    const withoutUrls = historical ? decoded.replace(CSS_URL, "") : mask(decoded, CSS_URL);
    const value = !historical && fromCss ? mask(withoutUrls, QUOTED) : withoutUrls;

    function inspectValue(input, start, inUtility = false, inspectNamed = false) {
      for (const match of input.matchAll(inUtility ? CLASS_HEX : HEX)) {
        const literal = match[0].toLowerCase();
        add(isOldBlue(literal, historical) ? "M4_OLD_BLUE" : "M4_COLOR_LITERAL", position(start + match.index), literal);
      }
      for (const { literal, index } of constructorMatches(input, inUtility)) {
        const decodedLiteral = inUtility ? literal.replaceAll("_", " ") : literal;
        if (!historical && /\(\s*from\b/.test(decodedLiteral)) continue;
        add(isOldBlue(decodedLiteral, historical) ? "M4_OLD_BLUE" : "M4_COLOR_LITERAL", position(start + index), literal);
      }
      for (const match of input.matchAll(PRIMITIVE)) add("M4_PRIMITIVE_TOKEN", position(start + match.index), match[0]);
      for (const match of input.matchAll(OLE_VARIABLE)) {
        if (!tokenNames.has(match[0])) add("M4_UNKNOWN_TOKEN", position(start + match.index), match[0]);
      }
      if (historical) return;
      if (!brandAllowed) {
        for (const match of input.matchAll(BRAND_PATH)) add("M4_PRIMITIVE_TOKEN", position(start + match.index), match[0]);
      }
      for (const match of input.matchAll(CUSTOM_VARIABLE)) {
        if (!brandAllowed && brandVariables.has(match[0])) add("M4_PRIMITIVE_TOKEN", position(start + match.index), match[0]);
        if (PALETTE_VAR.test(match[0])) add("M4_COLOR_LITERAL", position(start + match.index), match[0]);
      }
      if (inspectNamed) {
        for (const match of input.matchAll(CSS_IDENTIFIER)) {
          if (CSS_NAMED_COLORS.has(match[0].toLowerCase())) add("M4_COLOR_LITERAL", position(start + match.index), match[0].toLowerCase());
        }
      }
    }

    const looksLikeUtility = !historical && !fromCss && context === "class";
    if (!looksLikeUtility && (historical || context === "paint" || context === "token" || STYLE_VALUE.test(value))) {
      inspectValue(value, 0, false, !historical && context === "paint");
    }
    if (historical || fromCss) return;

    for (const utility of utilities(decoded)) {
      const clean = utility.text.replace(/^!|!$/g, "");
      const match = COLOR_UTILITY.exec(clean);
      const name = match?.[1].replace(/\/(?:\[.*\]|\(.*\)|[^/]+)$/, "");
      const index = utility.index + Number(utility.text.startsWith("!"));
      if (name && PALETTE_VALUE.test(name)) add("M4_COLOR_LITERAL", position(index), utility.candidate);
      if (!brandAllowed && name && brandVariables.has("--color-" + name)) {
        add("M4_PRIMITIVE_TOKEN", position(index), "--color-" + name);
      }
      if (clean.includes("[") || clean.includes("(")) {
        const candidate = mask(mask(clean, CSS_URL), QUOTED);
        const named = /^(?:\[(?:[\w-]*color|background|fill|stroke):|[\w-]+-\[(?:color:)?)([a-z]+)\](?:\/.*)?$/i.exec(candidate);
        inspectValue(candidate, index, true);
        if (named && CSS_NAMED_COLORS.has(named[1].toLowerCase())) {
          add("M4_COLOR_LITERAL", position(index + named.index + named[0].indexOf(named[1])), named[1].toLowerCase());
        }
      }
    }
  }

  function inspectCss(value, at, syntax) {
    const { blocks, statements, statementOffsets } = syntax ?? cssParts(value);
    const brandVariables = historical ? BRAND_VARIABLES : knownRawVariables(blocks);
    for (const block of blocks) {
      const { header, headerAt, fields } = block;
      if (/^@supports\b/i.test(header) || !historical && /^@property\b/i.test(header)) {
        assess(header, (index) => at(headerAt(index)), { fromCss: true, brandVariables });
      }
      for (const [property, field, source] of fields) {
        const brandAllowed = approvedBrandField(file, block, property, field);
        if (property.startsWith("--")) {
          assess(property, (index) => at(source.propertyAt + index), { brandAllowed, brandVariables });
        }
        const context = historical || PAINT_NAME.test(property) ? "paint" : "generic";
        assess(field, (index) => at(source.valueAt(index)), { context, brandAllowed, brandVariables, fromCss: true });
      }
    }
    if (historical) return;
    for (const [i, statement] of statements.entries()) {
      const prefix = /^@apply\s+/i.exec(statement)?.[0];
      const safelist = /^@source\s+inline\(\s*("|')([^]*?)\1\s*\)$/i.exec(statement);
      const classes = prefix ? statement.slice(prefix.length) : safelist?.[2];
      if (classes) {
        const start = prefix?.length ?? safelist[0].indexOf(safelist[1]) + 1;
        assess(classes, (index) => at(statementOffsets[i](index + start)), { context: "class", brandVariables });
      }
    }
  }

  if (css) {
    inspectCss(text, (index) => index, cssSyntax);
  } else {
    source ??= ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    bindings ??= collectBindings(ts, source);
    const allowed = historical ? new Set() : gallerySampleFields(ts, file, source);
    const resolve = (node) => staticValue(ts, node, bindings) || (node && ts.isIdentifier(node) ? node.text : "");
    function visit(node) {
      const composed = ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken &&
        !resolve(node).includes("<dynamic>");
      if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node) || composed) {
        const value = resolve(node);
        const context = historical ? "paint" : contextFor(ts, node);
        if (context !== "reference") {
          const at = tsValueLocation(ts, node, source, resolve);
          const cssValue = historical ? LEGACY_CSS_FRAGMENT.test(value) :
            context !== "class" && (CSS_FRAGMENT.test(value) || INLINE_STYLE_FIELDS.test(value.trimStart()) ||
              value.includes("{") && value.includes(":"));
          const syntax = cssValue ? cssParts(value) : undefined;
          if (historical ? syntax : syntax?.blocks.some(({ fields }) => fields.length) || syntax?.statements.length) {
            inspectCss(value, at, syntax);
          } else {
            assess(value, at, { context, brandAllowed: allowed.has(node) });
          }
        }
      }
      if (ts.isCallExpression(node)) {
        const callee = node.expression.getText(source);
        const pattern = historical ? /(?:^|\.)(?:rgba?|hsla?|oklch)$/ : /(?:^|\.)(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color)$/;
        if (pattern.test(callee) && node.arguments.some((arg) => /^(?:[\d.]+%?)$/.test(resolve(arg)))) {
          const name = callee.split(".").at(-1);
          const offset = node.expression.end - name.length;
          assess(name + "(" + node.arguments.map(resolve).join(", ") + ")", (index) => offset + index);
        }
      }
      if ((ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) &&
          !(ts.isPropertyAccessExpression(node.parent) || ts.isElementAccessExpression(node.parent))) {
        const value = resolve(node);
        if ([...value.matchAll(PRIMITIVE)].length || !historical && [...value.matchAll(BRAND_PATH)].length) {
          const authored = node.getText(source);
          const reference = /\b(?:primitive|brandRaw)\b/i.exec(authored);
          assess(value, () => node.getStart(source) + (reference?.index ?? 0), { context: "token" });
        }
      }
      if (ts.isTemplateExpression(node)) {
        for (const span of node.templateSpans) visit(span.expression);
      } else if (!composed) {
        ts.forEachChild(node, visit);
      }
    }
    visit(source);
  }
  return findings.sort((a, b) => a.line - b.line || a.column - b.column);
}
