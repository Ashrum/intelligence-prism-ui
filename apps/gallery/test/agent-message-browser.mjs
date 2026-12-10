import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = new URL(process.env.GALLERY_URL ?? "http://127.0.0.1:62265");
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(base.hostname));
const sha = process.env.GALLERY_EXPECTED_COMMIT ?? execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const out = process.env.GALLERY_EVIDENCE_DIR;
const rows = [];
let browser;
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
  if (out) await mkdir(out, { recursive: true });
});
after(async () => {
  await browser?.close();
  if (out) await writeFile(join(out, "message-matrix.json"), JSON.stringify(rows, null, 2) + "\n");
});
const css = (target, ...keys) => target.evaluate((el, keys) => Object.fromEntries(keys.map(k => [k, getComputedStyle(el)[k]])), keys);
const slot = (loc, id) => loc.locator('[data-slot="' + id + '"]');
const transparent = v => ["rgba(0, 0, 0, 0)", "transparent"].includes(v);
const focused = el => el.evaluate(n => n.matches(":focus"));
const visible = l => l.waitFor({ state: "visible" });
const gone = l => l.waitFor({ state: "detached" });

for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
  test("ai-message " + width + " / " + theme + ": all three presets", async () => {
    const ctx = await browser.newContext({ viewport: { width, height: width === 390 ? 811 : 900 },
      colorScheme: theme, permissions: ["clipboard-read", "clipboard-write"], reducedMotion: "reduce" });
    try {
      for (const state of ["conversation", "streaming", "actions"]) {
        const page = await ctx.newPage(); page.setDefaultTimeout(7000);
        const errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
        assert.equal((await page.goto(new URL("/preview/ai-message?state=" + state + "&canvas-theme=" + theme, base).href)).status(), 200);
        const stage = page.locator("[data-stage-specimen]").first(), reply = stage.getByRole("article", { name: "Agent 回复" }).first();
        await visible(reply);
        const bind = page.locator("[data-gallery-ui-version]").first();
        assert.equal(await bind.getAttribute("data-gallery-revision"), sha);
        assert.equal(await bind.getAttribute("data-gallery-revision-kind"), "source");
        assert.equal(await stage.evaluate(n => n.closest("[data-ole-context]").dataset.oleContext), theme);
        const result = { width, theme, state, sha };
        const shot = async (element, label) => {
          if (out) await element.screenshot({ path: join(out, width + "-" + theme + "-" + label + ".png"), animations: "disabled" });
        };
        const list = stage.getByRole("list", { name: "后续提问建议" });
        if (state === "streaming") {
          assert.equal(await reply.getAttribute("aria-busy"), "true"); assert.equal(await list.count(), 0);
          await visible(slot(reply, "ai-motion-matrix")); await shot(stage, state); await visible(list);
          assert.equal(await reply.getAttribute("aria-busy"), "false"); result.stream = "hidden until completion";
        }
        await visible(list); const pills = slot(reply, "ai-confidence-badge"); assert.deepEqual(await pills.allTextContents(), ["事实", "建议", "需核对"]);
        const attach = stage.getByRole("button", { name: "八年级 2 班 · 随堂记录.txt" });
        const cite = stage.getByRole("button", { name: "随堂记录 · v1" });
        const metrics = [];
        for (const pill of [pills.first(), cite, attach]) metrics.push(await css(pill, "height", "fontSize", "borderRadius", "fontVariantNumeric"));
        assert.deepEqual(metrics[0],metrics[1]); assert.deepEqual(metrics[0],metrics[2]); result.pills = metrics[0];
        const bubble = slot(stage.getByRole("article", { name: "教师消息" }).first(), "ai-message-body");
        result.bubble = await css(bubble, "backgroundColor", "color", "borderTopWidth", "borderRadius", "fontSize", "lineHeight", "padding");
        assert.equal(result.bubble.borderTopWidth, "0px");
        if (state !== "streaming") await shot(stage, state);
        const editBtn = stage.getByRole("button", { name: "编辑原消息" });
        const regen = stage.getByRole("button", { name: "重新生成" });
        if (state === "conversation") {
          await attach.click();
          const popup = slot(page, "ai-message-attachment-preview"), pos = slot(page, "popover-positioner").filter({ has: popup });
          await visible(popup.getByRole("link", { name: "下载原文件" }));
          assert.match(await popup.innerText(), /一次函数随堂练习/); await shot(popup, "attachment");
          const a = await attach.boundingBox(), b = await popup.boundingBox(); result.popover = { anchor:a, popup:b, side:await pos.getAttribute("data-side") };
          assert.ok(b.x >= 0 && b.x+b.width <= width+1); assert.equal(result.popover.side, "bottom"); assert.ok(Math.abs(b.y - a.y - a.height) < 10);
          const d = await Promise.all([page.waitForEvent("download"), popup.getByRole("link", { name: "下载原文件" }).click()]); assert.match(d[0].suggestedFilename(), /txt$/);
          await page.keyboard.press("Escape"); await gone(popup); assert.ok(await focused(attach));
          await attach.click(); await popup.getByRole("button", { name:"关闭预览" }).click(); await gone(popup); assert.ok(await focused(attach));
          await attach.click(); await visible(popup);
          const outside = await popup.evaluate(n => {
            for (const y of [innerHeight - 8, 8]) for (const x of [8, innerWidth - 8]) {
              const hit = document.elementFromPoint(x, y);
              if (hit && !n.contains(hit) && !hit.closest('[data-slot="ai-attachment"], [data-slot="popover-positioner"]')) return {x, y};
            }
            throw Error("No genuine outside point found");
          });
          await page.mouse.click(outside.x, outside.y); await gone(popup);
          await editBtn.focus(); await editBtn.press("Enter");
          const editor = slot(stage, "ai-message-editor"), field = editor.getByRole("textbox", { name:"原消息" });
          const initial = await field.inputValue(), h = (await field.boundingBox()).height;
          assert.equal(await bubble.count(), 0); assert.ok(await focused(field)); assert.equal((await css(field, "resize")).resize, "none");
          await shot(editor, "editor"); const eStyle = await css(editor, "backgroundColor", "borderWidth", "boxShadow"); assert.notEqual(eStyle.backgroundColor, result.bubble.backgroundColor); assert.equal(eStyle.borderWidth,"1px");
          await field.fill("五分钟讲评\n".repeat(10)); const newH = (await field.boundingBox()).height; assert.ok(newH > h); result.editor={before:h,after:newH,...eStyle};
          await editor.getByRole("button", {name:"取消"}).click(); assert.equal(await bubble.innerText(),initial); assert.ok(await focused(editBtn));
          await editBtn.press("Enter"); await field.fill("改为对照例题"); await editor.getByRole("button",{name:"保存并重发"}).click(); assert.equal(await bubble.innerText(),"改为对照例题");
          assert.equal(await list.count(),0); await visible(list);
          const suggestion=list.getByRole("button").first();
          await editBtn.focus(); await page.keyboard.press("Tab"); assert.ok(await focused(suggestion)); assert.ok(await suggestion.evaluate(n=>n.matches(":focus-visible")));
          await suggestion.press("Enter"); assert.equal(await list.count(),0); await visible(list);
          assert.equal(await list.count(),1); assert.equal(await stage.getByRole("region",{name:"追问回合"}).last().getByRole("list").count(),1);
          assert.equal(await list.getByRole("button").count(),2); await list.getByRole("button").first().click(); assert.equal(await list.count(),0);
          await visible(list); assert.equal(await list.getByRole("button").count(),1); assert.equal(await stage.getByRole("region",{name:"追问回合"}).first().getByRole("list").count(),0);
          result.followUp="both keyboard and mouse: 3 → 0 → 2 → 0 → 1, tail only";
        }
        if (state === "actions") {
          for (const [btn,reason] of [[regen,"当前为共享会话，你没有重新生成权限。"], [editBtn,"当前为共享会话，你没有编辑权限。"]]) {
            assert.equal(await btn.getAttribute("aria-disabled"),"true"); await btn.hover();
            const tooltip=page.getByRole("tooltip").filter({hasText:reason}); await visible(tooltip);
            const disabledStyle = await css(btn, "backgroundColor", "color");
            assert.ok(transparent(disabledStyle.backgroundColor));
            assert.notEqual(disabledStyle.color, (await css(stage.getByRole("button",{name:"复制回复"}),"color")).color);
            await btn.press("Enter");
            await btn.press("Escape"); assert.equal(await stage.getByRole("textbox",{name:"原消息"}).count(),0); assert.equal(await reply.getAttribute("aria-busy"),"false");
          }
          const copy=stage.getByRole("button",{name:"复制回复"}); await copy.click(); await visible(stage.getByRole("button",{name:"已复制"}));
          result.permissions="both blocked with reason; permitted copy succeeds";
        }
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth),0);
        assert.deepEqual(errors,[]); result.errors=errors; rows.push(result); await page.close();
      }
    } finally { await ctx.close(); }
  });
}
