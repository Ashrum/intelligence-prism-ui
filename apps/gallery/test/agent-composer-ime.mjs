import { createServer as createHttpServer } from "node:http";
import { createRequire } from "node:module";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const fixture = await createServer({
  root: fileURLToPath(new URL("../", import.meta.url)),
  server: { middlewareMode: true, hmr: false, watch: null },
  resolve: { dedupe: ["react", "react-dom"] },
  optimizeDeps: { noDiscovery: true, include: ["react", "react-dom/client", "@ole/ui", "@ole/ui/ai"] },
});
const http = createHttpServer(fixture.middlewares);
let browser;
try {
  await new Promise((resolve, reject) => http.once("error", reject).listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${http.address().port}/test/fixtures/agent-composer.html?scenario=ime`;
  browser = await chromium.launch({
    headless: false,
    executablePath: process.env.GALLERY_IME_CHROME_BIN,
    args: ["--disable-background-networking", "--no-first-run"],
  });
  const page = await browser.newPage({ viewport: { width: 880, height: 710 } });
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20_000 });
  console.log(`Windows IME fixture (${browser.version()}): ${url}`);
  console.log('Enter "read" to print the observed input, "close" to end the fixture.');
  const commands = createInterface({ input: process.stdin });
  for await (const command of commands) {
    if (command.trim() === "close") break;
    if (command.trim() !== "read") continue;
    console.log(JSON.stringify(await page.evaluate(() => ({
      counts: JSON.parse(document.querySelector("[data-ime-counts]").getAttribute("data-ime-counts")),
      text: document.querySelector("[data-ime-text]").getAttribute("data-ime-text"),
      nativeText: document.querySelector("[data-ime-native]").value,
      events: document.querySelector("[data-ime-events]").textContent.trim().split("\n").filter(Boolean).map(JSON.parse),
    })), null, 2));
  }
  commands.close();
} finally {
  await browser?.close();
  await fixture.close();
  if (http.listening) await new Promise((resolve) => http.close(resolve));
}
