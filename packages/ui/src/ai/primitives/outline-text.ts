/** Distance is measured in slots, including the fraction between two centres. */
export function tickWidth(distance: number) {
  return 6 + 22 * Math.exp(-(distance ** 2) / (2 * 2.4 ** 2));
}

/** A bounded preview, never HTML. Parse literal spans before stripping display markup. */
export function outlineText(source = "", limit = 128) {
  const raw = source.slice(0, 2048);
  let text = "";
  let lineStart = true;
  for (let i = 0; i < raw.length;) {
    const start = i;
    const ch = raw[i++]!;
    if (ch === "\n") { text += " "; lineStart = true; continue; }
    if (/[a-z]/i.test(ch) && raw[i] === ":" && (raw[i + 1] === "\\" || raw[i + 1] === "/")) {
      const path = /^[^\s<>"|?*]+/.exec(raw.slice(start))![0];
      text += path;
      i = start + path.length;
      lineStart = false;
      continue;
    }
    if (ch === "<") {
      // Do not eat the middle of an inequality such as x<y 且 z>0.
      const tag = /^(?:!--[\s\S]*?--|\/?[a-z][\w:-]*(?:\s+[\w:-]+(?:=(?:"[^"]*"|'[^']*'|[^\s<>]+))?)*\s*\/?)>/i.exec(raw.slice(i));
      if (tag && (!/\w/.test(raw[start - 1] ?? "") || raw[i] === "/" ||
        raw.includes("</" + tag[0].split(/[\s>]/)[0] + ">", i))) {
        i += tag[0].length;
        continue;
      }
    }
    if (ch === "`" || ch === "$" || (ch === "~" && raw.startsWith("~~", i))) {
      while (raw[i] === ch) i++;
      const delimiter = raw.slice(start, i);
      const close = raw.indexOf(delimiter, i);
      const fence = delimiter.length >= 3 && ch !== "$";
      if (close >= i || fence) {
        const end = close < 0 ? raw.length : close;
        const literal = raw.slice(i, end);
        text += ch === "$" ? raw.slice(start, end + delimiter.length)
          : fence ? literal.replace(/^[\w.+-]*\s*\n/, "") : literal;
        i = end + delimiter.length;
        lineStart = false;
        continue;
      }
      if (ch === "$") text += delimiter;
      continue;
    }
    if (ch === "\\") {
      if (raw[i] === "(" || raw[i] === "[") {
        const close = raw.indexOf(raw[i] === "(" ? "\\)" : "\\]", i + 1);
        if (close > i) {
          text += raw.slice(start, close + 2);
          i = close + 2;
          lineStart = false;
          continue;
        }
      }
      while (raw[i] === "\\") i++;
      if (raw[i] && "#*_~`>[]".includes(raw[i]!)) continue;
      text += i - start >= 3 ? " " : raw.slice(start, i);
      continue;
    }
    if (ch === "[" || (ch === "!" && raw[i] === "[")) {
      const begin = ch === "!" ? i + 1 : i;
      const middle = raw.indexOf("]", begin);
      const opener = raw[middle + 1];
      if (middle >= begin && (opener === "(" || opener === "[") && !raw.slice(begin, middle).includes("[")) {
        let depth = 1, end = middle + 2;
        const closing = opener === "(" ? ")" : "]";
        while (end < raw.length && depth) {
          const c = raw[end++];
          if (c === "\\") end++;
          else if (c === opener) depth++;
          else if (c === closing) depth--;
        }
        // A streaming destination may be incomplete. Suppress the URL, retain subsequent prose.
        text += outlineText(raw.slice(begin, middle), limit);
        i = depth ? middle + 2 + /^\S*/.exec(raw.slice(middle + 2))![0].length : end;
        lineStart = false;
        continue;
      }
    }
    if (lineStart && (ch === "#" || ch === ">" || /\s/u.test(ch) ||
      ("-+*".includes(ch) && raw[i] === " "))) continue;
    if ("*_~".includes(ch) && raw[i] === ch) {
      while (raw[i] === ch) i++;
      continue;
    }
    if ((ch === "*" || ch === "_") && (!/\w/.test(raw[i - 2] ?? "") || !/\w/.test(raw[i] ?? ""))) continue;
    text += ch;
    lineStart = false;
  }
  return Array.from(text.replace(/\s+/gu, " ").trim()).slice(0, limit).join("");
}
