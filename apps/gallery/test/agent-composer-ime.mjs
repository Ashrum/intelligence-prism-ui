import { createHash } from "node:crypto";
import { createServer as createHttpServer } from "node:http";
import { createRequire } from "node:module";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { closeTeachingSettings, openTeachingSettings, selectTeachingOption } from "../scripts/check-agent-composer-scenario.mjs";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const production = process.env.GALLERY_IME_URL ? new URL(process.env.GALLERY_IME_URL) : null;
if (production && !["127.0.0.1", "localhost"].includes(production.hostname)) throw new Error("Use a loopback Gallery URL.");
const fixture = !production && await createServer({
  root: fileURLToPath(new URL("../", import.meta.url)),
  server: { middlewareMode: true, hmr: false, watch: null },
  resolve: { dedupe: ["react", "react-dom"] },
  optimizeDeps: { noDiscovery: true, include: ["react", "react-dom/client", "@ole/ui", "@ole/ui/ai"] },
});
const http = fixture ? createHttpServer(fixture.middlewares) : null;
let browser;
try {
  if (http) await new Promise((resolve, reject) => http.once("error", reject).listen(0, "127.0.0.1", resolve));
  const url = production?.href ?? `http://127.0.0.1:${http.address().port}/test/fixtures/agent-composer.html?scenario=ime`;
  browser = await chromium.launch({
    headless: false,
    executablePath: process.env.GALLERY_IME_CHROME_BIN,
    args: ["--disable-background-networking", "--no-first-run"],
  });
  const page = await browser.newPage({ viewport: { width: 880, height: 710 } });
  const assets = new Map();
  if (production) {
    page.on("response", (response) => {
      if (!response.ok() || !new URL(response.url()).pathname.endsWith(".js")) return;
      assets.set(response.url(), response.body().then((bytes) => createHash("sha256").update(bytes).digest("hex")).catch(() => null));
    });
    await page.addInitScript(() => {
      window.imeObserved = { events: [], notices: [] };
      for (const name of ["compositionstart", "compositionupdate", "compositionend", "keydown", "input"]) {
        document.addEventListener(name, (event) => {
          if (!(event.target instanceof HTMLElement) || !event.target.closest('[data-slot="composer-input"]')) return;
          window.imeObserved.events.push({
            type: event.type, isTrusted: event.isTrusted, data: event.data,
            key: event.key, code: event.code, keyCode: event.keyCode, isComposing: event.isComposing, inputType: event.inputType,
          });
        }, { capture: true, passive: true });
      }
      new MutationObserver(() => {
        const statuses = [...document.querySelectorAll("[data-teaching-session] [role=status]")];
        const notice = statuses.map((status) => status.textContent).find((text) =>
          /^(已交接原提交|正在发送|已加入待发|正在核对停止回执|收到提交回执)/.test(text));
        if (notice && window.imeObserved.notices.at(-1) !== notice) window.imeObserved.notices.push(notice);
      }).observe(document, { childList: true, subtree: true, characterData: true });
    });
  }
  const editor = page.locator('[data-slot="composer-input"]');
  async function visit(target) {
    await page.goto(target, { waitUntil: "domcontentloaded", timeout: 20_000 });
    await editor.waitFor();
    if (production) await page.evaluate(() => { document.title = "OLE Composer Windows IME"; });
  }
  async function readProduction() {
    return page.evaluate(() => ({
      ...window.imeObserved,
      text: document.querySelector('[data-slot="composer-input"]').textContent,
      stillGenerating: Boolean(document.querySelector('button[data-slot="composer-submit"][aria-label="停止生成"]:not([aria-busy="true"])')),
      counts: {
        submits: window.imeObserved.notices.filter((text) => /^(已交接原提交|正在发送|已加入待发)/.test(text)).length,
        commands: Number(/分步讲解斜率|围绕斜率比较|设计一道离堂题/.test(document.querySelector('[data-slot="composer-input"]').textContent)),
        stops: window.imeObserved.notices.filter((text) => text.startsWith("正在核对停止回执")).length,
      },
    }));
  }
  await visit(url);
  console.log(`Windows IME fixture (${browser.version()}): ${url}`);
  console.log('Enter "read" to print the observed input, "close" to end the fixture.');
  if (production) console.log('Enter "slash" to seed a slash query, "stream" to open the streaming scene.');
  const commands = createInterface({ input: process.stdin });
  const previous = [];
  for await (const command of commands) {
    if (command.trim() === "close") break;
    if (production && command.trim() === "slash") {
      const settings = await openTeachingSettings(page, page);
      await selectTeachingOption(page, page, "Agent 场景", "教学备课");
      await closeTeachingSettings(page, settings);
      await editor.fill("/");
      continue;
    }
    if (production && command.trim() === "stream") {
      previous.push(await readProduction());
      const target = new URL(production);
      target.searchParams.set("state", "streaming");
      await visit(target.href);
      continue;
    }
    if (command.trim() !== "read") continue;
    if (production) {
      const artifactJs = Object.fromEntries(await Promise.all([...assets].map(async ([url, result]) => [url, await result])));
      console.log(JSON.stringify({ chrome: browser.version(), url: page.url(),
        servedSha: process.env.GALLERY_IME_SHA ?? null,
        uiSha256: process.env.GALLERY_IME_PACKAGE_SHA ?? null,
        artifactJs, previous, current: await readProduction(),
      }, null, 2));
      continue;
    }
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
  if (fixture) await fixture.close();
  if (http?.listening) await new Promise((resolve) => http.close(resolve));
}
