import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ExamWizardPreset, type ExamWizardPresetProps, type ExamWizardValues } from "@ole/subject-tools";

const values: ExamWizardValues = {
  name: "九年级数学测验", subjectId: "math", date: new Date(2026, 11, 10), classIds: ["g9"], durationMinutes: 90,
};
const room = { id: "g9", label: "九年级（1）班", studentCount: 42 };
const props: ExamWizardPresetProps = {
  subjects: [{ id: "math", label: "数学" }],
  classes: [room, { id: "foreign", label: "仅物理班", studentCount: 32, subjectIds: ["physics"] }],
  defaultValues: values,
  operationId: "create-01",
  onCreate: () => assert.fail("rendering must not create an exam"),
  onLookup: () => assert.fail("rendering must not query an operation"),
  onSaveDraft: () => assert.fail("rendering must not save a draft"),
};

test("subject preset renders authorized scope and unselected values safely", () => {
  const html = renderToStaticMarkup(createElement(ExamWizardPreset, { ...props, defaultStep: "scope" }));
  assert.match(html, /九年级（1）班/);
  assert.doesNotMatch(html, /仅物理班/);
  assert.match(html, /保存草稿/);
});

test("rehydration shows lookup only and freezes the original request values", () => {
  const html = renderToStaticMarkup(createElement(ExamWizardPreset, {
    ...props, defaultValues: { name: "后续草稿" },
    initialOperation: { operationId: "original", values },
  }));
  assert.match(html, /核对原单/);
  assert.match(html, /九年级数学测验/);
  assert.doesNotMatch(html, /后续草稿|保存草稿|上一步/);
});

test("accepted receipt mounts directly with its original ID and no write action", () => {
  const html = renderToStaticMarkup(createElement(ExamWizardPreset, { ...props, initialReceipt: { id: "EX-006" } }));
  assert.match(html, /EX-006/);
  assert.match(html, /复制单号/);
  assert.doesNotMatch(html, /保存草稿|<form/);
});
