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
    assert.equal(await card.locator("kbd").innerText(), "93");
    assert.equal(await card.locator("button,input,iframe").count(), 0);
    await card.click();
    await page.locator("[data-question-bank-specimen]").waitFor();
    assert.equal(new URL(page.url()).hash, "#" + specimenId);
    await page.goBack();
    await rail.getByRole("link", { name: /教育场景/ }).click();
    await card.waitFor();
    assert.equal(await card.locator("kbd").innerText(), "93");
    await card.click();
    await page.getByRole("heading", { name: "题目卡片", exact: true }).waitFor();
    assert.equal(new URL(page.url()).hash, "#" + specimenId);
    await rail.getByRole("link", { name: /样例索引/ }).click();
    await rail.getByRole("link", { name: /题目与工作面/ }).click();
    const row = page.locator(`[data-specimen-index] tr[data-specimen-id="${specimenId}"]`);
    assert.equal(await row.getByRole("cell").first().innerText(), "93");
    await row.getByRole("link", { name: /题目卡片/ }).click();
    await page.getByRole("group", { name: "预览画布工具栏" }).waitFor();
    await page.locator("[data-question-bank-specimen]").waitFor();
    assert.equal(new URL(page.url()).hash, "#" + specimenId);
  } finally {
    await page.close();
  }
});

test("the default question bank shows six subjects and preserves question actions across filters", async () => {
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
    const more = (question) => question.getByRole("button", { name: /更多操作$/ });
    const panel = first.getByRole("tabpanel");
    const math = first.locator('math[aria-label="3x²−5x+2=0"]');
    const superscript = math.locator("msup");

    await first.waitFor();
    assert.match(await subjectPicker.innerText(), /数学/);
    assert.equal(await cards.count(), 2);
    assert.equal(await toolbar.locator('[data-preset="bank"]').getAttribute("aria-pressed"), "true");
    await superscript.waitFor();
    assert.equal(await superscript.evaluate((element) => element.namespaceURI), "http://www.w3.org/1998/Math/MathML");
    assert.equal(await details(first).getAttribute("aria-expanded"), "false");
    assert.equal(await first.locator("[data-correct-option]").count(), 0);

    await details(first).press("Enter");
    await first.getByRole("tab", { name: "答案与解析", selected: true }).waitFor();
    await panel.getByText("参考答案", { exact: true }).waitFor();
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

    await more(first).click();
    await page.getByRole("menuitem", { name: "收藏", exact: true }).click();

    const otherSubjects = [
      ["语文", ["hs-chinese-11-q6"]],
      ["英语", ["hs-english-10-q4", "hs-english-10-q2"]],
      ["物理", ["hs-physics-10-q4"]],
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
    await more(card("hs-geography-12-q1")).click();
    await page.getByRole("menuitem", { name: "收藏", exact: true }).press("Escape");

    await selectOption(page, bank, "学科", "数学");
    await inBasket.waitFor();
    assert.equal(await details(first).getAttribute("aria-expanded"), "false");
    assert.equal(await details(second).getAttribute("aria-expanded"), "false");
    await second.getByRole("button", { name: /^加入试题篮/, pressed: false }).waitFor();
    await more(second).click();
    await page.getByRole("menuitem", { name: "收藏", exact: true }).press("Escape");

    await more(first).click();
    await page.getByRole("menuitem", { name: "取消收藏", exact: true }).click();
    await more(first).click();
    await page.getByRole("menuitem", { name: "收藏", exact: true }).press("Escape");
    await inBasket.click();
    await first.getByRole("button", { name: /^加入试题篮/, pressed: false }).waitFor();
  } finally {
    await page.close();
  }
});

test("new question preview keeps all three student views free of teacher answers", async () => {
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
    await stage.getByText(/二次项系数是多少/).waitFor();
    assert.equal(await solution.count(), 0);
    assert.ok(await button("上一题").isDisabled());
    await button("揭示答案").press("Enter");
    await button("收起答案").waitFor();
    assert.equal(await solution.count(), 0);
    await button("展开解析").press("Space");
    await solution.waitFor();
    await button("收起解析").click();
    await solution.waitFor({ state: "detached" });
    await button("收起答案").click();
    await button("展开解析").click();
    await solution.waitFor();
    await button("收起答案").click();
    await solution.waitFor({ state: "detached" });
    await button("展开解析").click();
    await button("下一题").press("Enter");
    await stage.getByText(/两根之和是多少/).waitFor();
    await button("揭示答案").waitFor();
    assert.equal(await solution.count(), 0);
    assert.equal(await button("下一题").isDisabled(), false);
    await button("下一题").press("Enter");
    await stage.getByText(/应满足什么条件/).waitFor();
    await button("揭示答案").waitFor();
    assert.equal(await stage.getByText("标准答案", { exact: true }).count(), 0);
    assert.ok(await button("下一题").isDisabled());
    await button("上一题").press("Space");
    await stage.getByText(/两根之和是多少/).waitFor();
    await button("上一题").press("Space");
    await stage.getByText(/二次项系数是多少/).waitFor();
    await button("揭示答案").waitFor();
    await button("展开解析").click();
    await selectOption(page, stage, "学科", "语文");
    await stage.getByText(/写一条有边界的建议/).waitFor();
    assert.equal(await stage.getByRole("list", { name: "选项", exact: true }).count(), 0);
    const longAnswer = stage.getByText(/现有晚间平均人数未超过座位数/);
    assert.equal(await longAnswer.count(), 0);
    await button("揭示答案").click();
    await longAnswer.waitFor();
    await selectOption(page, stage, "学科", "数学");
    await stage.getByText(/二次项系数是多少/).waitFor();
    await button("揭示答案").waitFor();
    assert.equal(await longAnswer.count(), 0);
    assert.equal(await solution.count(), 0);
    await button("展开解析").click();
    await toolbar.getByRole("button", { name: "重置", exact: true }).click();
    await page.locator("[data-question-bank-specimen]").waitFor();
    await toolbar.locator('[data-preset="review"]').click();
    await button("揭示答案").waitFor();
    assert.equal(await solution.count(), 0);
  } finally {
    await page.close();
  }
});
