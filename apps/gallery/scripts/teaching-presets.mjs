import assert from "node:assert/strict";

// Deliberately independent of the live route registry and package version.
const expected = {
  draft: "草稿", "attachment-error": "附件失败", streaming: "生成中", sent: "已发送",
  queue: "暂停与锁定", clarify: "澄清", dock: "公共输入坞",
};

export function measurePresets(bar) {
  const bounds = bar.getBoundingClientRect();
  const buttons = [...bar.querySelectorAll("button")];
  const rects = buttons.map(button => button.getBoundingClientRect());
  const tops = [...new Set(rects.map(r => r.top))].sort((a, b) => a - b);
  const style = getComputedStyle(bar);
  const usable = bar.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const necessary = rects.reduce((sum, r) => sum + r.width, parseFloat(style.columnGap) * (buttons.length - 1));
  const clipped = bar.scrollWidth > bar.clientWidth || bar.scrollHeight > bar.clientHeight ||
    rects.some((r, i) => r.left < bounds.left || r.right > bounds.right ||
      r.top < bounds.top || r.bottom > bounds.bottom || r.width < 24 || r.height < 24 ||
      buttons[i].scrollWidth > buttons[i].clientWidth || buttons[i].scrollHeight > buttons[i].clientHeight ||
      !buttons[i].checkVisibility({ visibilityProperty: true, opacityProperty: true }));
  const overlaps = rects.some((a, i) => rects.slice(i + 1).some(b =>
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
  return {
    ids: buttons.map(b => b.dataset.preset), labels: buttons.map(b => b.textContent.trim()),
    icons: !!bar.querySelector("svg"), rows: tops.length,
    layout: { wrap: style.flexWrap, usable, necessary, split: rects.map(r => tops.indexOf(r.top) + 1), clipped, overlaps },
  };
}

export function assertPresets(scene, registry, width, legacyFive = false) {
  const ids = Object.keys(expected).filter(id => !legacyFive || !["queue", "clarify"].includes(id));
  if (!legacyFive) assert.deepEqual(Object.keys(registry), ids, "Unexpected teaching preset registry");
  assert.deepEqual(scene.ids, ids, "Wrong teaching presets or order");
  assert.deepEqual(scene.labels, ids.map(id => expected[id]), "Wrong teaching preset labels");
  assert.deepEqual(scene.labels, ids.map(id => registry[id]), "Teaching preset registry drift");
  assert.equal(scene.icons, false, "Text-only presets required");
  const mobile = width === 390 && !legacyFive;
  assert.equal(scene.rows, mobile ? 2 : 1, "Unexpected preset row count");
  const { wrap, split, clipped, overlaps, usable, necessary } = scene.layout;
  assert.deepEqual(split, ids.map((_, i) => mobile && i === 6 ? 2 : 1), "Wrong preset wrap position");
  assert.equal(clipped, false, "Clipped teaching preset");
  assert.equal(overlaps, false, "Overlapping teaching presets");
  if (!legacyFive) {
    assert.equal(wrap, mobile ? "wrap" : "nowrap");
    assert.ok(mobile ? necessary > usable : necessary <= usable + 1, "Unexpected available preset width");
  }
  return ids;
}

export function assertSelection(id, route, selected) {
  assert.equal(route, id, "Wrong teaching preset route");
  assert.deepEqual(selected, [id], "Wrong selected teaching preset");
}
