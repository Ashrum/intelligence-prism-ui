import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";

const { chromium } = createRequire(import.meta.url)("playwright-core");
const base = process.env.GALLERY_URL ?? "http://127.0.0.1:5190";
const specimenId = "classroom-question";
let browser;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.GALLERY_CHROME_BIN });
});
after(async () => { await browser?.close(); });

async function selectOption(page, scope, label, value) {
  await scope.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: value, exact: true }).click();
}

test("the gallery, education category and index open the same numbered classroom question", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  try {
    await page.goto(base);
    const card = page.locator(`[data-library-card="${specimenId}"]`);
    const rail = page.getByRole("complementary", { name: "组件目录" });
    await card.waitFor();
    assert.equal(await card.locator("kbd").innerText(), "61");
    assert.equal(await card.locator("button,input,iframe").count(), 0);
    await card.click();
    await page.locator("[data-question-bank-specimen]").waitFor();
    assert.equal(new URL(page.url()).hash, "#" + specimenId);
    await page.goBack();
    await rail.getByRole("link", { name: /教育场景/ }).click();
    await card.waitFor();
    assert.equal(await card.locator("kbd").innerText(), "61");
    await card.click();
    await page.getByRole("heading", { name: "题目卡片", exact: true }).waitFor();
    assert.equal(new URL(page.url()).hash, "#" + specimenId);
    await rail.getByRole("link", { name: /样例索引/ }).click();
    await rail.getByRole("link", { name: /题目与工作面/ }).click();
    const row = page.locator(`[data-specimen-index] tr[data-specimen-id="${specimenId}"]`);
    assert.equal(await row.getByRole("cell").first().innerText(), "61");
    await row.getByRole("link", { name: /题目卡片/ }).click();
    await page.getByRole("group", { name: "预览画布工具栏" }).waitFor();
    await page.locator("[data-question-bank-specimen]").waitFor();
    assert.equal(new URL(page.url()).hash, "#" + specimenId);
  } finally {
    await page.close();
  }
});

test("the default question bank shows seven subjects and preserves question actions across filters", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  try {
    await page.goto(new URL(`?view=specimen#${specimenId}`, base).href);
    const bank = page.locator("[data-question-bank-specimen]");
    const subjectPicker = bank.getByRole("combobox", { name: "学科", exact: true });
    const toolbar = page.getByRole("group", { name: "预览画布工具栏" });
    const cards = bank.locator("[data-question-id]");
    const card = (id) => bank.locator(`[data-question-id="${id}"]`);
    const first = card("q-nine-001");
    const second = card("q-nine-002");
    const details = (question) => question.getByRole("button", { name: /详情$/ });
    const favorite = (question) => question.getByRole("button", { name: /^收藏：/, pressed: false });
    const unfavorite = (question) => question.getByRole("button", { name: /^取消收藏：/, pressed: true });
    const panel = first.getByRole("tabpanel");
    const math = first.locator('math[aria-label="3x²−5x+2=0"]');
    const superscript = math.locator("msup");

    await first.waitFor();
    assert.match(await subjectPicker.innerText(), /数学/);
    const promptType = await first.locator(".question-prompt").evaluate((node) => {
      const style = getComputedStyle(node);
      return [style.fontSize, style.lineHeight, style.fontWeight];
    });
    assert.deepEqual(promptType, ["14px", "22px", "500"]);
    assert.equal(await cards.count(), 3);
    assert.equal(await toolbar.locator('[data-preset="bank"]').getAttribute("aria-pressed"), "true");
    await superscript.waitFor();
    assert.equal(await superscript.evaluate((element) => element.namespaceURI), "http://www.w3.org/1998/Math/MathML");
    assert.equal(await details(first).getAttribute("aria-expanded"), "false");
    assert.equal(await first.locator("[data-correct-option]").count(), 0);

    await details(first).press("Enter");
    await first.getByRole("tab", { name: "答案与解析", selected: true }).waitFor();
    await panel.getByText("参考答案", { exact: true }).waitFor();
    assert.equal(await panel.locator(".question-answer-value").evaluate((node) => getComputedStyle(node).fontWeight), "400");
    await panel.getByText("A", { exact: true }).waitFor();
    await panel.getByText("参考答案", { exact: true }).locator("+ dd").getByText("3", { exact: true }).waitFor();
    await first.locator("[data-correct-option]").getByText("3", { exact: true }).waitFor();
    await panel.getByText(/一般形式/).waitFor();

    await first.getByRole("tab", { name: "教学定位" }).click();
    assert.equal(await first.locator("[data-correct-option]").count(), 0);
    await panel.getByText("一元二次方程的概念", { exact: true }).waitFor();
    await panel.getByText("21.1 一元二次方程", { exact: true }).waitFor();

    await first.getByRole("tab", { name: "题目档案" }).click();
    await panel.getByText("q-nine-001", { exact: true }).waitFor();
    await panel.getByText("v1", { exact: true }).waitFor();
    await panel.getByText("本校教研组", { exact: true }).waitFor();

    await details(second).click();
    await second.getByRole("tabpanel").locator('math[aria-label="m≠2"]').waitFor();
    await panel.waitFor({ state: "hidden" });
    assert.equal(await details(first).getAttribute("aria-expanded"), "false");
    assert.equal(await details(second).getAttribute("aria-expanded"), "true");

    await first.getByRole("button", { name: /^加入试题篮/ }).click();
    const inBasket = first.getByRole("button", { name: /^移出试题篮/, pressed: true });
    await inBasket.waitFor();

    await favorite(first).press("Space");
    await unfavorite(first).waitFor();

    const otherSubjects = [
      ["语文", ["hs-chinese-11-q6"]],
      ["英语", ["hs-english-10-q4", "hs-english-10-q2"]],
      ["物理", ["hs-physics-10-q4"]],
      ["化学", ["gallery-chemistry-structure-pair", "hs-chemistry-12-q2", "hs-chemistry-10-q6", "hs-chemistry-10-q3"]],
      ["历史", ["hs-history-11-q1"]],
      ["地理", ["hs-geography-12-q1"]],
    ];
    for (const [subject, ids] of otherSubjects) {
      await selectOption(page, bank, "学科", subject);
      await card(ids[0]).waitFor();
      assert.deepEqual(await cards.evaluateAll((items) => items.map((item) => item.dataset.questionId)), ids);
      if (subject === "英语") {
        await card(ids[0]).getByText("Why did Mia join the club?", { exact: true }).waitFor();
        assert.match(await card(ids[0]).locator("[data-question-material]").innerText(), /^Read: Mia joined/);
      }
      assert.equal(await bank.getByRole("button", { name: /^移出试题篮/, pressed: true }).count(), 0);
    }
    await favorite(card("hs-geography-12-q1")).waitFor();

    await selectOption(page, bank, "学科", "数学");
    await inBasket.waitFor();
    assert.equal(await details(first).getAttribute("aria-expanded"), "false");
    assert.equal(await details(second).getAttribute("aria-expanded"), "false");
    await second.getByRole("button", { name: /^加入试题篮/, pressed: false }).waitFor();
    await favorite(second).waitFor();

    await unfavorite(first).click();
    await favorite(first).waitFor();
    await inBasket.click();
    await first.getByRole("button", { name: /^加入试题篮/, pressed: false }).waitFor();
  } finally {
    await page.close();
  }
});

test("the two-part probability question keeps its answers paired and counts once in the basket", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  try {
    await page.goto(new URL(`?view=specimen#${specimenId}`, base).href);
    const bank = page.locator("[data-question-bank-specimen]");
    const card = bank.locator('[data-question-id="q-nine-351"]');
    const parts = (scope) => scope.getByRole("list", { name: "题目小问", exact: true }).getByRole("listitem");
    const answers = (scope) => scope.getByRole("list", { name: "分问答案与解析" }).getByRole("listitem");
    await parts(card).nth(1).getByText("不放回。", { exact: true }).waitFor();
    assert.equal(await answers(card).count(), 0);
    await card.getByRole("button", { name: /详情$/ }).click();
    await answers(card).nth(0).locator('.question-answer-value math[data-renderer="temml"][aria-label="4/9"]').waitFor();
    await answers(card).nth(1).locator('.question-answer-value math[data-renderer="temml"][aria-label="1/3"]').waitFor();
    await card.getByRole("tab", { name: "题目档案" }).click();
    await card.getByText("解答题，共 2 小问，整题计分").waitFor();
    await card.getByRole("button", { name: /^加入试题篮：/ }).click();
    await bank.getByRole("button", { name: /^试题篮/ }).click();
    const basket = page.getByRole("dialog", { name: "试题篮", exact: true });
    await basket.getByRole("status").filter({ hasText: "共 1 题 · 8 分" }).waitFor();
    assert.equal(await parts(basket).count(), 2);
    assert.equal(await answers(basket).count(), 0);
    await basket.getByRole("button", { name: "关闭试题篮" }).click();
    await card.getByRole("button", { name: /^变式题：/ }).click();
    const dialog = page.getByRole("region", { name: "变式题", exact: true });
    const candidate = dialog.locator("[data-related-question-id]").first();
    await parts(candidate).nth(1).waitFor();
    await candidate.getByRole("button", { name: "候选 1答案与解析" }).click();
    await answers(candidate).nth(0).locator('.question-answer-value math[data-renderer="temml"][aria-label="9/16"]').waitFor();
    await answers(candidate).nth(1).locator('.question-answer-value math[data-renderer="temml"][aria-label="1/2"]').waitFor();
  } finally {
    await page.close();
  }
});

test("question feedback retains invalid drafts and keeps local history attached to the question version", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  try {
    await page.goto(new URL(`?view=specimen#${specimenId}`, base).href);
    const bank = page.locator("[data-question-bank-specimen]");
    const first = bank.locator('[data-question-id="q-nine-001"]');
    const second = bank.locator('[data-question-id="q-nine-002"]');
    const feedback = (question) => question.getByRole("button", { name: /^反馈：/ });
    const historyTrigger = (question) => question.getByRole("button", { name: /^查看反馈记录/ });
    const report = page.getByRole("dialog", { name: "题目反馈", exact: true });
    const history = page.getByRole("dialog", { name: "反馈记录", exact: true });
    const category = report.getByRole("combobox", { name: "问题类型", exact: true });
    const description = report.getByRole("textbox", { name: "反馈说明", exact: true });
    const save = report.getByRole("button", { name: "保存记录", exact: true });
    const focused = page.locator(":focus");
    const note = "建议对齐题干中各项的标注位置。";

    async function openHistory(question, count) {
      await question.getByRole("button", { name: /详情$/ }).click();
      await question.getByRole("tab", { name: "题目档案", exact: true }).click();
      assert.match(await historyTrigger(question).innerText(), new RegExp(`（${count}）`));
      await historyTrigger(question).press("Enter");
      await history.waitFor();
    }

    await feedback(first).press("Enter");
    await category.and(focused).waitFor();
    await report.getByText("q-nine-001", { exact: true }).waitFor();
    await report.getByText("版本 v1", { exact: true }).waitFor();
    await report.getByText("反馈仅保存在本次画廊预览中。", { exact: true }).waitFor();
    await description.fill(note);
    await save.click();
    await report.getByRole("alert").filter({ hasText: "请选择问题类型。" }).waitFor();
    assert.equal(await description.inputValue(), note);
    await category.and(focused).waitFor();

    await selectOption(page, report, "问题类型", "题干");
    await description.fill("  　 ");
    await save.click();
    await report.getByRole("alert").filter({ hasText: "请填写反馈说明。" }).waitFor();
    assert.match(await category.innerText(), /题干/);
    await description.and(focused).waitFor();
    await description.fill(` ${note} `);
    await save.click();
    await report.waitFor({ state: "hidden" });
    await feedback(first).and(focused).waitFor();
    await bank.getByRole("status").filter({ hasText: "反馈已保存，可在题目档案中查看。" }).waitFor();

    await feedback(first).press("Enter");
    await category.waitFor();
    assert.equal(await description.inputValue(), "");
    await selectOption(page, report, "问题类型", "图片");
    await description.fill("取消后不应留下这条草稿。");
    await report.getByRole("button", { name: "取消", exact: true }).click();
    await report.waitFor({ state: "hidden" });
    await feedback(first).and(focused).waitFor();

    await openHistory(first, 1);
    await history.getByText("q-nine-001", { exact: true }).waitFor();
    await history.getByText("版本 v1", { exact: true }).waitFor();
    const records = history.getByRole("list", { name: "本地反馈记录", exact: true }).getByRole("listitem");
    await records.getByText(note, { exact: true }).waitFor();
    await records.getByText("题干", { exact: true }).waitFor();
    assert.equal(await records.count(), 1);
    await history.getByRole("button", { name: "关闭", exact: true }).press("Escape");
    await history.waitFor({ state: "hidden" });
    await historyTrigger(first).and(focused).waitFor();

    await openHistory(second, 0);
    await history.getByText("q-nine-002", { exact: true }).waitFor();
    await history.getByText("此版本暂无本地反馈记录。", { exact: true }).waitFor();
    assert.equal(await history.getByText(note, { exact: true }).count(), 0);
    await history.getByRole("button", { name: "关闭反馈记录", exact: true }).click();
    await history.waitFor({ state: "hidden" });

    await selectOption(page, bank, "学科", "物理");
    await bank.locator('[data-question-id="hs-physics-10-q4"]').waitFor();
    await selectOption(page, bank, "学科", "数学");
    await openHistory(first, 1);
    await records.getByText(note, { exact: true }).waitFor();
    assert.equal(await records.count(), 1);
  } finally {
    await page.close();
  }
});

test("variant and derived candidates use the original question basket across subject filters", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  try {
    await page.goto(new URL(`?view=specimen#${specimenId}`, base).href);
    const bank = page.locator("[data-question-bank-specimen]");
    const original = bank.locator('[data-question-id="q-nine-001"]');
    const english = bank.locator('[data-question-id="hs-english-10-q4"]');
    const originalStem = 'math[aria-label="3x²−5x+2=0"]';
    const add = (question) => question.getByRole("button", { name: /^加入试题篮：/, pressed: false });
    const remove = (question) => question.getByRole("button", { name: /^移出试题篮：/, pressed: true });
    const variantTrigger = original.getByRole("button", { name: /^变式题：/ });
    const variant = page.getByRole("region", { name: "变式题", exact: true });
    const derivedTrigger = original.getByRole("button", { name: /^衍生题：/ });
    const derived = page.getByRole("region", { name: "衍生题", exact: true });
    const addRelated = (dialog) => dialog.getByRole("button", { name: "加入试题篮：候选 1", exact: true });
    const removeRelated = (dialog) => dialog.getByRole("button", { name: "移出试题篮：候选 1", exact: true });
    const basketTrigger = bank.getByRole("button", { name: /^试题篮/ });
    const basket = page.getByRole("dialog", { name: "试题篮", exact: true });
    const basketItems = basket.getByRole("list", { name: "已选试题", exact: true }).getByRole("listitem");
    const focused = page.locator(":focus");

    await add(original).click();
    await remove(original).waitFor();
    await variantTrigger.press("Enter");
    const variantItem = variant.locator('[data-related-question-id="q-nine-001-w142-5"]');
    await variantItem.locator('math[aria-label="5x²−7x+4=0"]').waitFor();
    assert.equal(await variant.locator("li[data-related-question-id]").count(), 3);
    assert.equal(await variant.locator(originalStem).count(), 0);
    assert.equal(await variant.getByRole("region", { name: "原题", exact: true }).count(), 0);
    assert.equal(await variant.getByText("参考答案", { exact: true }).count(), 0);
    await variantItem.getByRole("button", { name: "候选 1答案与解析", exact: true }).click();
    await variantItem.getByText("参考答案", { exact: true }).waitFor();
    await variantItem.getByText("q-nine-001-w142-5 · v1", { exact: true }).waitFor();
    await variantItem.getByText(/本校教研组 · OLE 原创题目/).waitFor();
    await addRelated(variant).click();
    await removeRelated(variant).waitFor();
    await variant.getByRole("button", { name: "关闭变式题", exact: true }).press("Escape");
    await variant.waitFor({ state: "hidden" });
    await variantTrigger.and(focused).waitFor();

    await derivedTrigger.press("Enter");
    const derivedItem = derived.locator('[data-related-question-id="gallery-q-nine-001-v1-derived"]');
    await derivedItem.getByText(/方程属于哪一类/).waitFor();
    assert.equal(await derivedItem.locator(".question-prompt").evaluate(el => getComputedStyle(el).fontWeight), "400");
    assert.equal(await derived.locator("li[data-related-question-id]").count(), 3);
    assert.equal(await derived.locator(originalStem).count(), 0);
    await derivedItem.getByRole("button", { name: "候选 1答案与解析", exact: true }).click();
    await derivedItem.getByText(/画廊自编 · 本地练习样例/).waitFor();
    await derivedItem.getByText("gallery-q-nine-001-v1-derived · v1", { exact: true }).waitFor();
    assert.equal(await derived.getByText("参考答案", { exact: true }).count(), 1);
    await addRelated(derived).click();
    await removeRelated(derived).waitFor();
    await derived.getByRole("button", { name: "关闭衍生题", exact: true }).click();
    await derived.waitFor({ state: "hidden" });
    await derivedTrigger.and(focused).waitFor();

    await selectOption(page, bank, "学科", "英语");
    await add(english).click();
    await remove(english).waitFor();
    assert.equal(await basketTrigger.count(), 1);
    await basketTrigger.press("Enter");
    await basket.getByRole("status").filter({ hasText: "共 4 题" }).waitFor();
    assert.equal(await basketItems.count(), 4);
    for (const id of ["q-nine-001", "q-nine-001-w142-5", "gallery-q-nine-001-v1-derived", "hs-english-10-q4"]) {
      await basketItems.getByText(`${id} · v1`, { exact: true }).waitFor();
    }
    const variantRow = basketItems.filter({ hasText: "q-nine-001-w142-5 · v1" });
    await variantRow.getByRole("button", { name: /^移出试题篮：/ }).click();
    await variantRow.waitFor({ state: "detached" });
    await basket.getByRole("status").filter({ hasText: "共 3 题" }).and(focused).waitFor();
    await basket.getByRole("button", { name: "关闭试题篮", exact: true }).click();
    await basket.waitFor({ state: "hidden" });
    await basketTrigger.and(focused).waitFor();

    await selectOption(page, bank, "学科", "数学");
    await remove(original).waitFor();
    await variantTrigger.click();
    await addRelated(variant).waitFor();
    await variant.getByRole("button", { name: "关闭变式题", exact: true }).click();
    await variant.waitFor({ state: "hidden" });
    await derivedTrigger.click();
    await removeRelated(derived).click();
    await addRelated(derived).waitFor();
    await derived.getByRole("button", { name: "关闭衍生题", exact: true }).click();
    await derived.waitFor({ state: "hidden" });
    await remove(original).click();
    await add(original).waitFor();

    await selectOption(page, bank, "学科", "英语");
    await remove(english).click();
    await add(english).waitFor();
    await basketTrigger.click();
    await basket.getByText("试题篮为空", { exact: true }).waitFor();
    assert.equal(await basketItems.count(), 0);
  } finally {
    await page.close();
  }
});

test("a failed next practice group keeps the old three items, retries once and restores focus on close", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  try {
    await page.goto(new URL(`?view=specimen#${specimenId}`, base).href);
    const bank = page.locator("[data-question-bank-specimen]");
    const original = bank.locator('[data-question-id="q-nine-001"]');
    const variantTrigger = original.getByRole("button", { name: /^变式题：/ });
    const derivedTrigger = original.getByRole("button", { name: /^衍生题：/ });
    const variant = page.getByRole("region", { name: "变式题", exact: true });
    const derived = page.getByRole("region", { name: "衍生题", exact: true });
    const statuses = (dialog, label) => dialog.getByRole("status").filter({ hasText: label });
    const candidates = variant.locator("li[data-related-question-id]");
    const readCandidates = () => candidates.evaluateAll((items) => items.map((item) => ({
      id: item.dataset.relatedQuestionId,
      stem: item.querySelector("p")?.textContent,
    })));
    const next = variant.getByRole("button", { name: "换下一组", exact: true });
    const previous = variant.getByRole("button", { name: "上一组", exact: true });
    const focused = page.locator(":focus");

    await derivedTrigger.press("Enter");
    await statuses(derived, "正在生成第 1 组…").waitFor();
    await derived.getByRole("button", { name: "关闭衍生题", exact: true }).click();
    await derived.waitFor({ state: "hidden" });
    await derivedTrigger.and(focused).waitFor();

    let initialGroupUrl;
    await page.route("**/assets/question-practice-*.json", (route) => {
      initialGroupUrl = route.request().url();
      return route.abort();
    }, { times: 1 });
    await variantTrigger.press("Enter");
    await statuses(variant, "第 1 组生成失败，请重试。").waitFor();
    assert.equal(await candidates.count(), 0);
    assert.match(initialGroupUrl, /\/assets\/question-practice-[\da-f]+\.json$/);
    const initialGroupRetry = page.waitForResponse((response) => response.url() === initialGroupUrl && response.ok());
    await variant.getByRole("button", { name: "重新生成", exact: true }).click();
    await initialGroupRetry;
    await variant.getByRole("list", { name: "第 1 组候选练习", exact: true }).waitFor();
    const groupOne = await readCandidates();
    assert.equal(new Set(groupOne.map(({ id }) => id)).size, 3);
    const addFirst = variant.getByRole("button", { name: "加入试题篮：候选 1", exact: true });
    const removeFirst = variant.getByRole("button", { name: "移出试题篮：候选 1", exact: true });
    await addFirst.click();
    await removeFirst.waitFor();
    const requestedUrls = [];
    await page.route("**/assets/question-practice-*.json", async (route) => {
      requestedUrls.push(route.request().url());
      if (requestedUrls.length === 1) await route.abort();
      else await route.continue();
    });

    await next.click({ clickCount: 2 });
    await statuses(variant, "正在生成第 2 组…").waitFor();
    assert.equal(await next.isDisabled(), true);
    assert.equal(await variant.locator(".question-bank-specimen__placeholder").count(), 3);
    assert.equal(await candidates.count(), 0);
    await statuses(variant, "第 2 组生成失败，请重试。").waitFor();
    assert.equal(requestedUrls.length, 1);
    assert.deepEqual(await readCandidates(), groupOne);
    await removeFirst.waitFor();
    await variant.getByRole("button", { name: "重新生成", exact: true }).click();
    await variant.getByRole("list", { name: "第 2 组候选练习", exact: true }).waitFor();
    assert.deepEqual(requestedUrls, [requestedUrls[0], requestedUrls[0]]);
    const groupTwo = await readCandidates();
    assert.equal(new Set(groupTwo.map(({ id }) => id)).size, 3);
    assert.equal(new Set([...groupOne, ...groupTwo].map(({ stem }) => stem)).size, 6);
    assert.equal(new Set([...groupOne, ...groupTwo].map(({ id }) => id)).size, 6);
    await addFirst.waitFor();
    assert.equal(await next.isDisabled(), true);
    await previous.click();
    await variant.getByRole("list", { name: "第 1 组候选练习", exact: true }).waitFor();
    assert.deepEqual(await readCandidates(), groupOne);
    await removeFirst.waitFor();
    await variant.getByRole("button", { name: "关闭变式题", exact: true }).click();
    await variant.waitFor({ state: "hidden" });
    await variantTrigger.and(focused).waitFor();
  } finally {
    await page.close();
  }
});

test("new practice groups paint three aligned timeline skeletons; cached groups never flash them", async () => {
  for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 811 : 900 }, colorScheme: theme,
      reducedMotion: width === 390 ? "reduce" : "no-preference" });
    try {
      await page.goto(new URL("preview/classroom-question", base).href);
      const card = page.locator('[data-question-id="q-nine-001"]');
      await card.waitFor();
      await page.evaluate(() => document.fonts.ready);
      for (const label of ["衍生题", "变式题"]) {
        const open = card.getByRole("button", { name: new RegExp("^" + label + "：") });
        const region = card.getByRole("region", { name: label, exact: true });
        const first = region.getByRole("button", { name: "上一组" });
        const next = region.getByRole("button", { name: "换下一组" });
        const close = region.getByRole("button", { name: "关闭" + label });
        async function switchAndMeasure(button, group, cached = false) {
          // Start at actual click (after browser auto-scroll) and sample every paint, including replacement.
          await button.evaluate((el, group) => {
            const card = el.closest("[data-question-id]"), bank = card.closest("[data-question-bank-specimen]");
            const y = node => node.getBoundingClientRect().top;
            const anchors = () => [y(card.querySelector(".question-bank-specimen__stem")), y(bank.querySelector("[role=combobox]"))];
            document.addEventListener("click", () => {
              const start = performance.now(), origin = anchors();
              window.__practiceSamples = new Promise((resolve, reject) => {
                const log = { group, frames: 0, pending: 0, drift: 0 };
                const tick = () => {
                  if (performance.now() - start > 3500) return reject(Error("No replacement: " + JSON.stringify(log)));
                  const panel = card.querySelector("[data-question-related-practice]");
                  const timeline = panel?.querySelector("ol.question-bank-specimen__timeline");
                  const rows = [...(timeline?.children || [])];
                  log.frames++;
                  log.drift = Math.max(log.drift, ...anchors().map((v, i) => Math.abs(v - origin[i])));
                  if (rows.some(row => row.querySelector('[data-slot="skeleton"]'))) {
                    if (!log.pending++) {
                      const skeleton = rows[0].querySelector('[data-slot="skeleton"]');
                      const buttons = [...panel.querySelectorAll("header button")];
                      log.controls = buttons.map(b => [b.textContent, b.disabled]);
                      log.status = panel.querySelector('[role="status"]')?.textContent;
                      log.hidden = timeline.getAttribute("aria-hidden");
                      log.counts = rows.map(r => [...r.querySelectorAll('[data-slot="skeleton"]')].filter(s => !!s.getBoundingClientRect().height).length);
                      log.rail = rows.map(row => getComputedStyle(row, "::before").borderInlineStartWidth);
                      log.visibleFill = getComputedStyle(skeleton).backgroundColor !== getComputedStyle(panel).backgroundColor;
                      log.motion = getComputedStyle(skeleton).animationName;
                      log.height = panel.getBoundingClientRect().height;
                    }
                  } else if (timeline?.getAttribute("aria-label") === `第 ${group} 组候选练习` && rows.length === 3 && rows.every(r => r.hasAttribute("data-related-question-id"))) {
                    log.delta = panel.getBoundingClientRect().height - (log.height ?? panel.getBoundingClientRect().height);
                    log.resultText = panel.querySelector("header")?.textContent;
                    return resolve(log);
                  }
                  requestAnimationFrame(tick);
                };
                requestAnimationFrame(tick);
              });
            }, { capture: true, once: true });
          }, group);
          await button.click();
          const log = await page.evaluate(() => window.__practiceSamples);
          assert.equal(log.drift, 0, JSON.stringify(log));
          assert.doesNotMatch(log.resultText, /正在生成|已就绪/);
          if (cached) { assert.equal(log.frames, 1); assert.equal(log.pending, 0); return; }
          assert.ok(log.pending >= 2, JSON.stringify(log));
          assert.deepEqual(log.counts, [4, 4, 4]); // Meta, action capsule and two stem lines per row.
          assert.deepEqual(log.controls, [["上一组", true], ["换下一组", true], ["收起", false]]);
          assert.equal(log.status, `正在生成第 ${group} 组…`);
          assert.equal(log.hidden, "true");
          assert.equal(log.visibleFill, true);
          assert.deepEqual(log.rail, ["1px", "1px", "0px"]);
          assert.equal(log.motion === "none", width === 390);
          console.log("practice loading", width, theme, label, group, "painted frames", log.pending, "height change", log.delta, "anchor drift", log.drift);
          assert.ok(Math.abs(log.delta) <= 32, JSON.stringify(log));
        }
        await switchAndMeasure(open, 1);
        await switchAndMeasure(next, 2);
        await switchAndMeasure(first, 1, true);
        await switchAndMeasure(next, 2, true);
        await close.click();
        await switchAndMeasure(open, 2, true);
        await close.click();
      }
    } finally { await page.close(); }
  }
});

test("chemistry structures and notation work across cards, the basket and the classroom projection", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  try {
    await page.goto(new URL(`?view=specimen#${specimenId}`, base).href);
    const toolbar = page.getByRole("group", { name: "预览画布工具栏" });
    const bank = page.locator("[data-question-bank-specimen]");
    const organic = bank.locator('[data-question-id="gallery-chemistry-structure-pair"]');
    const ethene = bank.locator('[data-question-id="hs-chemistry-12-q2"]');
    const carbonate = bank.locator('[data-question-id="hs-chemistry-10-q6"]');
    const oxidation = bank.locator('[data-question-id="hs-chemistry-10-q3"]');
    const formulas = (scope, name) => scope.getByRole("math", { name, exact: true });
    const structures = (scope) => scope.getByRole("img", { name: /^二维结构简式/ });
    const molecularFormula = "C 下标 4 H 下标 8 O 下标 2";
    const ethaneFormula = "C 下标 2 H 下标 6";

    await selectOption(page, bank, "学科", "化学");
    await structures(organic).first().waitFor();
    assert.equal(await structures(organic).count(), 2);
    assert.equal(await structures(organic).first().evaluate((image) => image.namespaceURI), "http://www.w3.org/2000/svg");
    await structures(organic).first().locator('tspan[baseline-shift="sub"]').first().waitFor();
    await ethene.getByRole("img", { name: /^二维展开结构式/ }).waitFor();
    await ethene.locator(".question-prompt sub").first().waitFor();
    await formulas(carbonate, "CO 下标 3 电荷负 2").locator("sup").first().waitFor();
    await formulas(oxidation.getByRole("list", { name: "题目选项（只读）" }), "Cu 电荷正 2").locator("sup").waitFor();
    assert.equal(await formulas(organic, molecularFormula).count(), 0);
    assert.equal(await formulas(ethene, ethaneFormula).count(), 0);
    assert.equal(await oxidation.locator("[data-correct-option]").count(), 0);
    assert.equal(await organic.getByText("参考答案", { exact: true }).count(), 0);

    await organic.getByRole("button", { name: /详情$/ }).click();
    const organicSolution = organic.getByRole("tabpanel");
    await formulas(organicSolution, molecularFormula).first().waitFor();
    await organicSolution.getByText(/甲含羧基，乙含酯基/).waitFor();
    await organic.getByRole("button", { name: /^加入试题篮：/, pressed: false }).click();
    await ethene.getByRole("button", { name: /^变式题：/ }).click();
    const variant = page.getByRole("region", { name: "变式题", exact: true });
    const first = variant.locator('[data-related-question-id="hs-chemistry-12-q2-w142-5"]');
    await first.getByText(/链状单烯烃/).waitFor();
    assert.equal(await variant.locator("li[data-related-question-id]").count(), 3);
    assert.equal(await variant.getByText("参考答案", { exact: true }).count(), 0);
    await first.getByRole("button", { name: "候选 1答案与解析", exact: true }).click();
    await formulas(first, "C 下标 3 H 下标 8").first().waitFor();
    await first.getByRole("button", { name: "加入试题篮：候选 1", exact: true }).click();
    await variant.getByRole("button", { name: "关闭变式题", exact: true }).click();
    await variant.waitFor({ state: "hidden" });
    await bank.getByRole("button", { name: /^试题篮/ }).click();
    const basket = page.getByRole("dialog", { name: "试题篮", exact: true });
    const items = basket.getByRole("list", { name: "已选试题", exact: true }).getByRole("listitem");
    const organicInBasket = items.filter({ hasText: "gallery-chemistry-structure-pair · v1" });
    await structures(organicInBasket).first().waitFor();
    assert.equal(await structures(organicInBasket).count(), 2);
    assert.equal(await formulas(organicInBasket, molecularFormula).count(), 0);
    await items.getByText("hs-chemistry-12-q2-w142-5 · v1", { exact: true }).waitFor();
    assert.equal(await items.count(), 2);
    await basket.getByRole("button", { name: "关闭试题篮", exact: true }).click();
    await basket.waitFor({ state: "hidden" });

    await toolbar.locator('[data-preset="review"]').click();
    const stage = page.locator("[data-classroom-question-specimen]");
    await selectOption(page, stage, "学科", "化学");
    await structures(stage).first().waitFor();
    assert.equal(await structures(stage).count(), 2);
    assert.equal(await stage.getAttribute("data-question-id"), "gallery-chemistry-structure-pair");
    assert.equal(await formulas(stage, molecularFormula).count(), 0);
    await stage.getByRole("button", { name: "揭示答案", exact: true }).click();
    await formulas(stage, molecularFormula).first().waitFor();
    await stage.getByRole("button", { name: "下一题", exact: true }).click();
    await stage.getByRole("img", { name: /^二维展开结构式/ }).waitFor();
    assert.equal(await stage.getAttribute("data-question-id"), "hs-chemistry-12-q2");
    assert.equal(await stage.getAttribute("data-reveal"), "prompt");
    assert.equal(await formulas(stage, ethaneFormula).count(), 0);
    await stage.getByRole("button", { name: "揭示答案", exact: true }).click();
    await formulas(stage, ethaneFormula).waitFor();
  } finally {
    await page.close();
  }
});

test("answer figures stay legible and can be enlarged in both Gallery themes", async () => {
  for (const theme of ["light", "dark"]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, colorScheme: theme });
    try {
      await page.goto(new URL(`?view=specimen#${specimenId}`, base).href);
      await page.locator(`html[data-ole-context="${theme}"]`).waitFor();
      const bank = page.locator("[data-question-bank-specimen]");
      await selectOption(page, bank, "学科", "物理");
      const physics = bank.locator('[data-question-id="hs-physics-10-q4"]');
      const details = physics.getByRole("button", { name: /详情$/ });
      const trigger = physics.getByRole("button", { name: "放大水平受力示意图", exact: true });
      await details.waitFor();
      assert.equal(await trigger.count(), 0);
      await details.press("Enter");
      await trigger.waitFor();

      const thumbnail = trigger.locator("img");
      assert.match(await thumbnail.getAttribute("alt"), /8 N 拉力向右，2 N 摩擦力向左/);
      const imageInfo = (image) => image.evaluate(async (element) => {
        await element.decode();
        return {
          src: element.currentSrc,
          width: element.getBoundingClientRect().width,
          intrinsic: element.naturalWidth,
          context: element.closest("[data-ole-context]")?.getAttribute("data-ole-context"),
          colorScheme: getComputedStyle(element).colorScheme,
        };
      });
      const small = await imageInfo(thumbnail);
      assert.equal(small.context, "paperForcedLight");
      assert.equal(small.colorScheme, "light");
      assert.ok(small.intrinsic > 0);

      await trigger.press("Enter");
      const zoom = page.getByRole("dialog", { name: "水平受力示意图", exact: true });
      const fullSize = zoom.getByRole("img", { name: /8 N 拉力向右/ });
      await fullSize.waitFor();
      const large = await imageInfo(fullSize);
      assert.equal(large.context, "paperForcedLight");
      assert.equal(large.colorScheme, "light");
      assert.equal(large.src, small.src);
      assert.ok(large.width > small.width, `The ${theme} answer figure should enlarge`);
      await zoom.getByRole("button", { name: "关闭答案图", exact: true }).press("Escape");
      await zoom.waitFor({ state: "hidden" });
      await trigger.and(page.locator(":focus")).waitFor();

      await physics.getByRole("tab", { name: "教学定位", exact: true }).click();
      await trigger.waitFor({ state: "hidden" });
    } finally {
      await page.close();
    }
  }
});

test("all six new-question student previews keep teacher answers and rubrics hidden", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  try {
    await page.goto(new URL(`?view=specimen#${specimenId}`, base).href);
    const toolbar = page.getByRole("group", { name: "预览画布工具栏" });
    await toolbar.locator('[data-preset="create"]').click();

    const preview = page.locator("[data-question-create-preview]");
    const student = preview.getByRole("tab", { name: "学生预览", exact: true });
    const teacher = preview.getByRole("tab", { name: "教师预览", exact: true });
    const source = preview.locator("[data-question-create-source]");
    const answers = preview.locator("[data-question-create-answer]");
    const correctOptions = preview.locator("[data-question-create-correct-option]");
    const showStudent = async (kind) => {
      await preview.and(page.locator(`[data-preview-kind="${kind}"][data-preview-viewer="student"]`)).waitFor();
      assert.equal(await student.getAttribute("aria-selected"), "true");
      assert.equal(await answers.count(), 0);
      assert.equal(await correctOptions.count(), 0);
      assert.equal(await preview.getByText("参考答案", { exact: true }).count(), 0);
      assert.equal(await preview.getByText("评分量规", { exact: true }).count(), 0);
    };

    await showStudent("multiple");
    assert.match(await source.innerText(), /画廊原创演示草稿/);
    assert.equal(await preview.getByRole("list", { name: "选项", exact: true }).getByRole("listitem").count(), 4);
    await teacher.click();
    await answers.waitFor();
    assert.equal(await teacher.getAttribute("aria-selected"), "true");
    assert.deepEqual(await correctOptions.evaluateAll((options) => options.map((option) => option.dataset.questionCreateCorrectOption)), ["A", "C"]);
    await student.click();
    await showStudent("multiple");
    await teacher.click();
    await answers.waitFor();

    await selectOption(page, preview, "题型", "判断题");
    await showStudent("boolean");
    assert.match(await source.innerText(), /画廊原创演示草稿/);
    await preview.getByText(/Lena was late for class/).waitFor();
    await teacher.click();
    await answers.getByText("错误（×）", { exact: true }).waitFor();
    await student.click();
    await showStudent("boolean");
    assert.equal(await preview.getByText("错误（×）", { exact: true }).count(), 0);

    await teacher.click();
    await answers.waitFor();
    await selectOption(page, preview, "题型", "材料·复合题");
    await showStudent("composite");
    assert.match(await source.innerText(), /工作台 Word 导入样例.*第 13、14 题/);
    const material = preview.locator("[data-question-create-material]");
    const parts = preview.getByRole("list", { name: "材料小问", exact: true });
    assert.equal(await material.count(), 1);
    const table = material.getByRole("table", { name: "售价提高与每天销售量" });
    await table.getByRole("cell", { name: "100", exact: true }).waitFor();
    await table.getByRole("cell", { name: "90", exact: true }).waitFor();
    assert.deepEqual(await parts.getByRole("listitem").evaluateAll((items) => items.map((item) => item.dataset.questionCreatePart)), ["13", "14"]);

    await teacher.click();
    const part13 = parts.locator('[data-question-create-part="13"]');
    const part14 = parts.locator('[data-question-create-part="14"]');
    await part13.locator("[data-question-create-answer]").getByText(/每件利润/).waitFor();
    await part14.locator("[data-question-create-answer]").getByText("14 元；360 元。", { exact: true }).waitFor();
    assert.equal(await answers.count(), 2);
    await student.click();
    await showStudent("composite");
    assert.equal(await preview.getByText("14 元；360 元。", { exact: true }).count(), 0);
    assert.equal(await material.count(), 1);
    assert.equal(await parts.getByRole("listitem").count(), 2);

    await teacher.click();
    await selectOption(page, preview, "题型", "连线题");
    await showStudent("matching");
    assert.match(await source.innerText(), /画廊原创演示草稿/);
    for (const label of ["阅读任务", "地图"]) {
      assert.equal(await preview.getByRole("list", { name: label, exact: true }).getByRole("listitem").count(), 3);
    }
    const correctPairs = preview.getByText(/1—B、2—C、3—A/);
    assert.equal(await correctPairs.count(), 0);
    await teacher.click();
    await answers.getByText(/1—B、2—C、3—A/).waitFor();
    await student.click();
    await showStudent("matching");
    assert.equal(await correctPairs.count(), 0);

    await teacher.click();
    await selectOption(page, preview, "题型", "作图题");
    await showStudent("drawing");
    const blankAxis = preview.getByRole("img", { name: /^答题数轴/ });
    const answerAxis = preview.getByRole("img", { name: /^参考数轴图/ });
    await blankAxis.waitFor();
    assert.equal(await blankAxis.locator("circle").count(), 0);
    assert.equal(await answerAxis.count(), 0);
    await teacher.click();
    await answerAxis.waitFor();
    assert.equal(await answerAxis.locator("circle").count(), 3);
    assert.match(await answerAxis.getAttribute("aria-label"), /M 在 −1/);
    await student.click();
    await showStudent("drawing");
    assert.equal(await answerAxis.count(), 0);

    await teacher.click();
    await selectOption(page, preview, "题型", "写作题");
    await showStudent("writing");
    await preview.getByText("字数 200–300 字", { exact: true }).waitFor();
    await preview.getByRole("img", { name: "作文格（答题区节选）", exact: true }).waitFor();
    await teacher.click();
    await answers.getByText("评分量规", { exact: true }).waitFor();
    assert.equal(await answers.locator("dt").count(), 4);
    await student.click();
    await showStudent("writing");
  } finally {
    await page.close();
  }
});

test("revealing, concealing and changing a question keep the projected layers in sync", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  try {
    await page.goto(new URL(`?view=specimen&state=review#${specimenId}`, base).href);
    const stage = page.locator("[data-classroom-question-specimen]");
    const toolbar = page.getByRole("group", { name: "预览画布工具栏" });
    const button = (name) => stage.getByRole("button", { name, exact: true });
    const solution = stage.getByText(/一般形式/);
    const coefficientImage = stage.getByRole("img", { name: /二次项系数/ });

    async function assertPromptOnly() {
      await button("揭示答案").waitFor();
      assert.equal(await stage.getAttribute("data-reveal"), "prompt");
      assert.equal(await stage.getByText("标准答案", { exact: true }).count(), 0);
      assert.equal(await stage.getByText("答案解析", { exact: true }).count(), 0);
      assert.equal(await stage.locator('[data-answer], img, [role="img"]').count(), 0);
    }

    await stage.getByText(/二次项系数是多少/).waitFor();
    await assertPromptOnly();
    assert.equal(await solution.count(), 0);
    assert.ok(await button("上一题").isDisabled());
    await button("揭示答案").press("Enter");
    await button("收起答案").waitFor();
    await button("放大方程系数标注").waitFor();
    await coefficientImage.waitFor();
    await stage.locator("[data-answer]").getByText("3", { exact: true }).waitFor();
    assert.equal(await solution.count(), 0);
    await button("展开解析").press("Space");
    await solution.waitFor();
    await button("收起解析").click();
    await solution.waitFor({ state: "detached" });
    await button("收起答案").click();
    await coefficientImage.waitFor({ state: "detached" });
    await assertPromptOnly();
    await button("展开解析").click();
    await solution.waitFor();
    await coefficientImage.waitFor();
    await button("收起答案").click();
    await solution.waitFor({ state: "detached" });
    await assertPromptOnly();
    await button("展开解析").click();
    await button("下一题").press("Enter");
    await stage.getByText(/两根之和是多少/).waitFor();
    await assertPromptOnly();
    assert.equal(await solution.count(), 0);
    assert.equal(await button("下一题").isDisabled(), false);
    await button("下一题").press("Enter");
    await stage.getByText(/应满足什么条件/).waitFor();
    await assertPromptOnly();
    await button("下一题").click();
    const subquestions = stage.getByRole("list", { name: "题目小问" });
    await subquestions.getByText("不放回。", { exact: true }).waitFor();
    assert.ok(await button("下一题").isDisabled());
    await assertPromptOnly();
    await button("揭示答案").click();
    await stage.getByRole("list", { name: "分问答案" }).getByText("4/9", { exact: true }).waitFor();
    assert.equal(await stage.getByRole("list", { name: "分问解析" }).count(), 0);
    await button("展开解析").click();
    await stage.getByRole("list", { name: "分问解析" }).getByText(/共 6 种等可能的有序结果/).waitFor();
    await button("上一题").click();
    await assertPromptOnly();
    await button("上一题").press("Space");
    await stage.getByText(/两根之和是多少/).waitFor();
    await button("上一题").press("Space");
    await stage.getByText(/二次项系数是多少/).waitFor();
    await assertPromptOnly();
    await button("展开解析").click();
    await selectOption(page, stage, "学科", "语文");
    await stage.getByText(/写一条有边界的建议/).waitFor();
    await assertPromptOnly();
    assert.equal(await stage.getByRole("list", { name: "选项", exact: true }).count(), 0);
    const longAnswer = stage.getByText(/现有晚间平均人数未超过座位数/);
    assert.equal(await longAnswer.count(), 0);
    await button("揭示答案").click();
    await longAnswer.waitFor();
    await selectOption(page, stage, "学科", "数学");
    await stage.getByText(/二次项系数是多少/).waitFor();
    await assertPromptOnly();
    assert.equal(await longAnswer.count(), 0);
    assert.equal(await solution.count(), 0);
    await button("展开解析").click();
    await toolbar.getByRole("button", { name: "重置", exact: true }).click();
    await page.locator("[data-question-bank-specimen]").waitFor();
    await toolbar.locator('[data-preset="review"]').click();
    await assertPromptOnly();
    assert.equal(await solution.count(), 0);
  } finally {
    await page.close();
  }
});

// All colours are taken from the rendered page; resolve transparent inline labels
// against the first painted ancestor, not a fictitious black canvas background.
function renderedPaint(element) {
  const ctx = document.createElement("canvas").getContext("2d");
  const rgba = color => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    return [...ctx.getImageData(0, 0, 1, 1).data];
  };
  const style = getComputedStyle(element);
  const text = rgba(style.color);
  let surface;
  for (let node = element; node && !surface; node = node.parentElement) {
    const color = rgba(getComputedStyle(node).backgroundColor);
    if (color[3] === 255) surface = color;
  }
  if (!surface) throw new Error("No opaque surface for reading text contrast");
  const luminance = color => color.slice(0, 3).map(v => v / 255)
    .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
    .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  const [low, high] = [luminance(text), luminance(surface)].sort((a, b) => a - b);
  return { contrast: (high + .05) / (low + .05), text, surface, edge: rgba(style.borderTopColor),
    accentText: rgba(style.getPropertyValue("--ole-accent-blue-subtle-fg")), tint: rgba(style.getPropertyValue("--ole-accent-blue-subtle-bg")),
    paper: rgba(style.getPropertyValue("--ole-surface-layer-1")), secondary: rgba(style.getPropertyValue("--ole-text-secondary")),
    radius: parseFloat(style.borderRadius), padding: parseFloat(style.paddingLeft), weight: style.fontWeight,
    outline: parseFloat(style.outlineWidth) };
}

for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
  test("inline question panels, colour and projection: " + width + " " + theme, async () => {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 811 : 900 }, colorScheme: theme });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    try {
      for (const path of ["?view=specimen#classroom-question", "preview/classroom-question"]) {
        await page.goto(new URL(path, base).href);
        const bank = page.locator("[data-question-bank-specimen]");
        const card = bank.locator('[data-question-id="q-nine-001"]');
        const select = bank.getByRole("combobox", { name: "学科" });
        const details = card.getByRole("button", { name: /详情$/ });
        const derived = card.getByRole("button", { name: /^衍生题：/ });
        const variant = card.getByRole("button", { name: /^变式题：/ });
        const region = card.getByRole("region", { name: "变式题" });
        const drawerButton = bank.getByRole("button", { name: /^试题篮/ });
        await card.waitFor();
        await page.locator(`html[data-ole-context="${theme}"]`).waitFor();
        await page.evaluate(() => document.fonts.ready);
        const addMother = card.getByRole("button", { name: /^加入试题篮：/ });
        const beforePaint = await addMother.evaluate(renderedPaint);
        const paper = await card.evaluate(renderedPaint);
        const ruling = await card.getByRole("toolbar").evaluate(el => [getComputedStyle(el).borderTopWidth, getComputedStyle(el).boxShadow]);
        assert.deepEqual(ruling, ["0px", "none"]);
        const subjects = await card.evaluate(el => {
          const toolbar = el.querySelector("[role=toolbar]"), group = toolbar.querySelector("[data-slot=toolbar-group]");
          const index = getComputedStyle(el.querySelector(".question-bank-specimen__index"));
          return { frame: getComputedStyle(el).borderTopWidth, gap: toolbar.getBoundingClientRect().top - el.querySelector(".question-bank-specimen__copy").getBoundingClientRect().bottom,
            leftChildren: [...group.children].map(node => node.tagName), indexWeight: index.fontWeight, indexColor: index.color,
            scoreColor: getComputedStyle(el.querySelector(".question-bank-specimen__metadata")).color };
        });
        assert.deepEqual(subjects.leftChildren, ["BUTTON", "BUTTON", "BUTTON"]);
        assert.equal(subjects.frame, "1px");
        assert.ok(subjects.gap >= 20);
        assert.equal(subjects.indexWeight, "400");
        assert.equal(subjects.indexColor, subjects.scoreColor);
        assert.deepEqual(beforePaint.surface, beforePaint.paper);
        assert.deepEqual(beforePaint.text, beforePaint.secondary);
        assert.ok(paper.padding >= 20 && paper.padding <= 24 && paper.radius >= 16 && paper.radius <= 20);
        assert.equal(await card.locator(".question-prompt").evaluate(e => getComputedStyle(e).fontWeight), "500");
        assert.equal(await card.locator(".question-bank-specimen__option").first().evaluate(e => getComputedStyle(e).fontWeight), "400");
        await addMother.press("Enter");
        const joined = card.getByRole("button", { name: /^移出试题篮：/, pressed: true });
        const motherPaint = await joined.evaluate(renderedPaint);
        assert.deepEqual(motherPaint.text, motherPaint.accentText);
        assert.deepEqual(motherPaint.surface, motherPaint.tint);
        assert.ok(motherPaint.contrast >= 4.5 && beforePaint.contrast >= 4.5 && motherPaint.outline >= 2);
        assert.notDeepEqual((await card.evaluate(renderedPaint)).edge, paper.edge);
        await joined.press("Enter");
        await variant.scrollIntoViewIfNeeded();
        const headerTop = await select.evaluate(el => el.getBoundingClientRect().top);
        const stemTop = await card.locator(".question-prompt").evaluate(el => el.getBoundingClientRect().top);
        await variant.click();
        await region.waitFor();
        const frames = await card.evaluate(async (owner) => {
          const box = el => el.getBoundingClientRect();
          const out = [];
          for (let i = 0; i < 10; i++) {
            await new Promise(requestAnimationFrame);
            const panel = owner.querySelector("[data-question-related-practice]");
            out.push({
              stem: box(owner.querySelector(".question-prompt")).top,
              filter: box(owner.closest("[data-question-bank-specimen]").querySelector("[role=combobox]")).top,
              gap: box(panel).top - box(owner.querySelector("[role=toolbar]")).bottom,
              position: getComputedStyle(panel).position,
            });
          }
          return out;
        });
        assert.ok(frames.every(f => f.gap >= 0 && f.position === "static"), JSON.stringify(frames));
        assert.ok(frames.every(f => f.stem === stemTop && f.filter === headerTop), JSON.stringify({ stemTop, headerTop, frames }));
        await region.locator("[data-slot=skeleton]").first().waitFor();
        const before = await region.evaluate(el => el.getBoundingClientRect().height);
        await region.getByRole("list", { name: "第 1 组候选练习" }).waitFor();
        const after = await region.evaluate(el => el.getBoundingClientRect().height);
        console.log("question panel", path, width, theme, "placeholder/ready", before, after, "toolbar/stem drift", Math.max(...frames.map(f=>Math.abs(f.filter-headerTop))), Math.max(...frames.map(f=>Math.abs(f.stem-stemTop))));
        assert.ok(Math.abs(after-before) <= 32, "loading/ready discontinuity: " + before + " -> " + after);
        assert.equal(await region.locator("[data-related-question-id]").count(), 3);
        assert.equal(await region.locator(".question-prompt math[data-renderer=temml]").count(), 3);
        assert.equal(await card.getByRole("tabpanel").count(), 0);
        await region.getByRole("button", { name: "加入试题篮：候选 2" }).click();
        await drawerButton.and(bank.locator("[data-has-items]")).waitFor();
        const selected = region.getByRole("button", { name: "移出试题篮：候选 2", pressed: true });
        await selected.waitFor();
        const candidatePaint = await selected.evaluate(renderedPaint);
        const countPaint = await drawerButton.locator("[data-slot=workbench-basket-count]").evaluate(renderedPaint);
        assert.deepEqual(candidatePaint.text, motherPaint.text);
        assert.deepEqual(candidatePaint.surface, motherPaint.surface);
        assert.ok(countPaint.contrast >= 4.5 && candidatePaint.contrast >= 4.5);
        assert.equal(await region.getByText(/已就绪/).count(), 0);
        assert.equal(await region.locator(".question-bank-specimen__node").count(), 3);
        const timeline = await region.locator("[data-related-question-id]").evaluateAll(items => items.map(item => ({
          weight: getComputedStyle(item.querySelector(".question-prompt")).fontWeight,
          rail: getComputedStyle(item, "::before").borderInlineStartWidth,
          paint: getComputedStyle(item, "::before").content,
        })));
        assert.ok(timeline.every(item => item.weight === "400"));
        assert.ok(timeline.slice(0, 2).every(item => item.rail === "1px" && item.paint !== "none"));
        assert.equal(timeline[2].paint, "none");
        console.log("selected contrast", theme, width, path, "main / variant / count", motherPaint.contrast.toFixed(2), candidatePaint.contrast.toFixed(2), countPaint.contrast.toFixed(2));
        await drawerButton.click();
        const drawer = page.getByRole("dialog", { name: "试题篮" });
        assert.equal(await drawer.getByRole("listitem").count(), 1);
        await drawer.getByRole("button", { name: "关闭试题篮" }).click();
        await derived.click();
        await details.click(); // A pending exercise must not reopen after being superseded.
        await card.getByRole("tab", { name: "答案与解析", selected: true }).waitFor();
        assert.equal(await card.locator("[data-question-related-practice]").count(), 0);
        const checks = await card.evaluate(el => {
          const list = el.querySelector("[role=tablist]"), indicator = el.querySelector("[data-slot=tab-indicator]");
          const labels = Array.from(el.querySelectorAll(".question-answer-figure__label"));
          const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
          const rgb = c => {ctx.fillStyle=c;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data].slice(0,3)};
          const color = getComputedStyle(indicator);
          return { thickness: parseFloat(color.height), marker:rgb(color.backgroundColor), token:rgb(color.getPropertyValue("--ole-accent-blue-ui")), line:getComputedStyle(list).borderBottomWidth,
            wide:list.clientWidth >= el.querySelector("[data-slot=tabs]").clientWidth-2,
            label: Math.min(...labels.map(l => parseFloat(getComputedStyle(l).fontSize))),
            labelGap: Math.min(...labels.slice(1).map((l,i) => l.getBoundingClientRect().left-labels[i].getBoundingClientRect().right)),
            overflow:el.scrollWidth-el.clientWidth };
        });
        assert.ok((await card.locator(".question-bank-specimen__answer-line dt").evaluate(renderedPaint)).contrast >= 4.5);
        assert.ok(checks.wide && checks.thickness === 2 && checks.line === "0px" && checks.label >= 12 && checks.labelGap >= 20 && checks.overflow <= 0, JSON.stringify(checks));
        const diagram = card.getByRole("button", { name: "放大方程系数标注" });
        const diagramStyle = await diagram.evaluate(button => {
          const frame = getComputedStyle(button), caption = getComputedStyle(button.querySelector(".question-answer-figure__caption"));
          const math = button.querySelector(".question-answer-figure__coefficients"), mathHolder = getComputedStyle(math.parentElement);
          const bounds = button.getBoundingClientRect();
          const contentFits = [...math.querySelectorAll(".question-answer-figure__label, math")].every(node => {
            const box = node.getBoundingClientRect();
            return bounds.left <= box.left && box.right <= bounds.right;
          });
          return { contentFits, borders: [frame.borderTopWidth, frame.borderLeftWidth, frame.borderRightWidth, frame.borderBottomWidth, caption.borderTopWidth],
            captionSize: caption.fontSize, captionWeight: caption.fontWeight, captionColor: caption.color, surface: frame.backgroundColor,
            mathSurface: mathHolder.backgroundColor, tray: getComputedStyle(button.closest(".question-bank-specimen__inset")).backgroundColor,
            ink: getComputedStyle(button.closest("[data-question-id]").querySelector(".question-bank-specimen__metadata")).color };
        });
        assert.equal(diagramStyle.contentFits, true);
        assert.deepEqual(diagramStyle.borders, Array(5).fill("0px"));
        assert.equal(diagramStyle.captionSize, "12px");
        assert.equal(diagramStyle.captionWeight, "400");
        assert.equal(diagramStyle.captionColor, diagramStyle.ink);
        assert.equal(diagramStyle.mathSurface, diagramStyle.surface);
        assert.notEqual(diagramStyle.surface, diagramStyle.tray);
        console.log("question figure", path, width, theme, "label gap", checks.labelGap, "caption", diagramStyle.captionSize, diagramStyle.captionWeight);
        assert.deepEqual(checks.marker,checks.token);
        const tab = card.getByRole("tab", { name: "答案与解析" });
        await tab.press("ArrowRight");
        await card.getByRole("tab", { name: "教学定位", selected: true }).waitFor();
        await details.click();
        assert.equal(await details.getAttribute("aria-expanded"), "false");
        await variant.click();
        await variant.click();
        assert.equal(await region.count(), 0);
        assert.equal(await card.getByRole("button", { expanded: true }).count(), 0);
      }
      await page.goto(new URL("?view=specimen#classroom-question",base).href);
      const bankMother = page.locator('[data-question-bank-specimen] [data-question-id="q-nine-001"]');
      await bankMother.getByRole("button", { name: /详情$/ }).click();
      await bankMother.locator("[data-correct-option]").waitFor();
      await bankMother.locator(".question-explanation").waitFor();
      await page.getByRole("group", { name: "预览画布工具栏" }).locator('[data-preset="review"]').click();
      const projection = page.locator("[data-classroom-question-specimen]");
      await projection.waitFor();
      assert.equal(await projection.locator("[data-answer],.question-explanation,.question-answer-figure__coefficients").count(), 0);
      await projection.getByRole("button",{name:"揭示答案"}).click();
      assert.equal(await projection.locator("[data-answer]").count(),1);
      await projection.getByRole("button",{name:"展开解析"}).click();
      await projection.locator(".question-explanation").waitFor();
      await projection.getByRole("button",{name:"收起答案"}).click();
      assert.equal(await projection.locator("[data-answer],.question-explanation,.question-answer-figure__coefficients").count(),0);
      assert.deepEqual(errors,[]);
    } finally { await page.close(); }
  });
}
