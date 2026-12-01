import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { main } from "./vendor/m4-color/check-color-tokens.mjs";

const repo = fileURLToPath(new URL("../", import.meta.url));
const tokenCss = fileURLToPath(new URL("../packages/ui/styles/tokens.css", import.meta.url));
// The generated M2 stylesheet is also pinned in packages/ui/test/debt1-ole-tokens.test.ts.
const expectedTokenCss = "71643d51da61b404af7fdde9ac788e34d15a9e58abedf3c32475d8383d6dc003";

try {
  const css = readFileSync(tokenCss, "utf8").replaceAll("\r\n", "\n");
  const actual = createHash("sha256").update(css).digest("hex");
  if (actual !== expectedTokenCss) {
    throw new Error("packages/ui/styles/tokens.css differs from the approved M2 generated stylesheet.");
  }

  process.exitCode = main({
    repo,
    role: "ui-system",
    tokenCss,
  });
} catch (error) {
  console.error(`[M4_COLOR_CONFIG] ${error.message}`);
  process.exitCode = 2;
}
