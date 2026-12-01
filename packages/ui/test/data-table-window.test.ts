import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DataTable, useDataTable, type ColumnDef } from "@ole/ui";

const data = Array.from({ length: 160 }, (_, i) => ({ id: `r${i}`, note: `Record ${i}` }));
const columns: ColumnDef<typeof data[number]>[] = [
  { accessorKey: "note", header: "Note", size: 300 },
  { accessorKey: "id", header: "ID", size: 90 },
];

test("the opt-in window reports the full row count and reorders colgroup, headers and cells together", () => {
  function Example() {
    const table = useDataTable({ data, columns, getRowId: (row) => row.id,
      initialState: { columnPinning: { left: ["id"] } } });
    return h(DataTable<typeof data[number]>, { table, columnLayout: "fixed", virtualRows: { height: 120, estimateSize: 40, overscan: 2 },
      getRowProps: (row) => ({ "data-key": row.id }) });
  }
  const html = renderToStaticMarkup(h(Example));
  assert.match(html, /aria-rowcount="161"/);
  assert.match(html, /<colgroup><col style="width:90px"\/><col style="width:300px"\/><\/colgroup>/);
  assert.match(html, /position:sticky;left:0.*?>ID<\/th>.*?>Note<\/th>/);
  assert.match(html, /data-key="r0"[^>]*aria-rowindex="2"[^>]*><td[^>]*position:sticky;left:0[^>]*>r0<\/td><td[^>]*>Record 0<\/td>/);
  assert.doesNotMatch(html, /data-key="r159"/);
});
