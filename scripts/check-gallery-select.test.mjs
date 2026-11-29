import assert from "node:assert/strict";
import { test } from "node:test";
import { findGallerySelectIssues } from "./check-gallery-select.mjs";

const file = "apps/gallery/src/app.tsx";

test("Gallery Select accepts the shared control, code examples, and a statically hidden form bridge", () => {
  const source = `
    import { Select } from "@ole/ui";
    const example = "<select />";
    const field = <><Select /><code>{example}</code><input /><select {...props} hidden /><select hidden={true} /></>;
  `;
  assert.deepEqual(findGallerySelectIssues(file, source), []);
});

test("Gallery Select reports the visible primitive, including attributes that do not guarantee hiding", () => {
  const source = [
    "<select aria-label='Theme'><option>Dark</option></select>",
    "<select aria-hidden='true' />",
    "<select hidden={false} />",
    "<select hidden={collapsed} />",
    "<select hidden {...props} />",
  ].join(",\n");
  const issues = findGallerySelectIssues(file, `const fields = [\n${source}\n]`);
  assert.equal(issues.length, 5);
  assert.ok(issues.every((issue, index) => issue.startsWith(`${file}:${index + 2} `)));
});

test("a native exception is specific to the file and use and carries a reason and verification", () => {
  const field = `<select data-ole-native-select="platform-picker" />`;
  const entry = { file, id: "platform-picker", reason: "Exercises the OS picker", verification: "Picker browser fixture" };
  assert.deepEqual(findGallerySelectIssues(file, field, [entry]), []);
  assert.equal(findGallerySelectIssues(file, '<select data-ole-native-select="" />', [{ ...entry, id: "" }]).length, 1);
  assert.deepEqual(findGallerySelectIssues(file, `items.map(() => (${field}))`, [entry]), []);
  assert.match(findGallerySelectIssues(file, `<>${field}${field}</>`, [entry])[0], /already identifies another JSX site/);
  for (const changed of [{ file: "" }, { file: "apps/gallery/src/other.tsx" }, { id: "different" }, { reason: "" }, { verification: "" }]) {
    assert.equal(findGallerySelectIssues(file, field, [{ ...entry, ...changed }]).length, 1);
  }
});
