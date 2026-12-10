// Only the notation used by the closed Gallery fixtures, not a general-purpose TeX parser.
export function questionFormulaParts(text: string) {
  const parts: { text: string; formula?: true; blank?: true }[] = [];
  const re = /[a-zA-ZαβγθλμπΔω0-9(=+−±-](?:[a-zA-ZαβγθλμπΔω0-9 ()+\-−±×÷=≠<>≤≥²³/^]|(?<=\d)\.(?=\d))*/gu;
  let cursor = 0;
  function plain(value: string) {
    for (const part of value.split(/([\u3400-\u9fff]{0,4}_{3,}[。；，,.]?)/u)) {
      if (part) parts.push({ text: part, blank: /_{3,}/u.test(part) || undefined });
    }
  }
  for (const match of text.matchAll(re)) {
    const value = match[0].trim();
    if (!/[a-zαβγθλμπΔω²³=<>≤≥≠+−±×÷/^\-]/u.test(value) || /[a-zA-Z]{3}/u.test(value)) continue;
    const start = match.index!;
    plain(text.slice(cursor, start));
    parts.push({ text: value, formula: true });
    cursor = start + value.length;
  }
  plain(text.slice(cursor));
  return parts;
}
