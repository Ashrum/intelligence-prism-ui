import assert from "node:assert/strict";
import { test } from "node:test";
import { flowLayout } from "../src/charts/flow-layout.ts";

const sources = [{ id: "s", label: "学生名单" }, { id: "t", label: "教师名单" }];
const targets = [{ id: "a", label: "班级不存在" }, { id: "b", label: "编号重复" }];
const example = {
  mode: "quantity",
  sources,
  targets,
  links: [
    { from: "s", to: "a", value: 2 },
    { from: "s", to: "b", value: 1 },
    { from: "t", to: "a", value: 3 },
  ],
} as const;

test("each file and cause has the same units per pixel, including asymmetric columns", () => {
  const plot = flowLayout(example)!;
  assert.deepEqual(plot.paths.map(path => path.value), [2, 1, 3]);
  assert.deepEqual(plot.left.map(node => node.value), [3, 3]);
  assert.deepEqual(plot.right.map(node => node.value), [5, 1]);
  assert.ok(Math.abs(plot.right[0]!.extent / plot.right[1]!.extent - 5) < 1e-9);
  for (const nodes of [plot.left, plot.right]) {
    assert.equal(nodes.reduce((sum, node) => sum + node.extent, 0), 56);
  }
  const one = flowLayout({ ...example, links: example.links.filter(link => link.to === "a") })!;
  assert.equal(one.right[0]!.middle, one.height / 2);
  assert.equal(one.right[0]!.extent, one.left[0]!.extent + one.left[1]!.extent);
});

test("single destination, duplicate links, fractions and zero counts preserve values", () => {
  const plot = flowLayout({
    mode: "quantity", sources, center: "待复核",
    links: [{ from: "s", value: 0.5 }, { from: "s", value: 1 }, { from: "t", value: 0 }],
  })!;
  assert.equal(plot.paths.length, 1);
  assert.equal(plot.paths[0]!.value, 1.5);
  assert.equal(plot.right[0]!.label, "待复核");
  assert.equal(plot.right[0]!.value, 1.5);
  assert.equal(flowLayout({ ...example, links: [] })!.paths.length, 0);
});

test("relations have equal-width open paths and no numeric inference, with or without a hub", () => {
  const links = example.links.map(({ from, to }) => ({ from, to }));
  for (const center of ["函数", undefined]) {
    const plot = flowLayout({ mode: "relation", sources, targets, links: [...links, links[0]!], center })!;
    assert.equal(plot.paths.length, 3);
    assert.equal(plot.hub, center);
    for (const { d } of plot.paths) {
      assert.doesNotMatch(d, /NaN|Infinity|Z/);
      assert.equal(d.match(/C/g)?.length, center ? 2 : 1);
    }
  }
});

test("reject orphan edges, ambiguous nodes, partial paths and invalid quantities", () => {
  for (const value of [NaN, Infinity, -1, Number.MAX_SAFE_INTEGER]) {
    assert.equal(flowLayout({ ...example, links: [...example.links, { from: "s", to: "a", value }] }), undefined);
  }
  assert.equal(flowLayout({ ...example, sources: [...sources, sources[0]!] }), undefined);
  assert.equal(flowLayout({ ...example, targets: targets.slice(0, 1) }), undefined);
  assert.equal(flowLayout({ ...example, links: [{ from: "s", value: 8 }] }), undefined);
  assert.equal(flowLayout({ mode: "relation", sources, targets, links: [{ from: "absent", to: "a" }] }), undefined);
});
