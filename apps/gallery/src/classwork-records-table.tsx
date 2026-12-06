import {
  Badge, Button, CardFrame, CardFrameFooter, Checkbox, Pagination, PaginationContent, PaginationItem,
  Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow, useDataTable, type ColumnDef,
} from "@ole/ui";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { useState } from "react";
import { GallerySelect } from "./gallery-select";

const tableLayouts = { "p-table-7": "普通清单", "p-table-6": "可选清单", "p-table-8": "排序与分页" };
type RecordsLayout = keyof typeof tableLayouts;
const records = [
  { id: "01", name: "八年级数学随堂练习", submitted: 43, state: "待复核" },
  { id: "02", name: "七年级科学探究记录", submitted: 39, state: "已归档" },
  { id: "03", name: "九年级英语阅读测验", submitted: 46, state: "待复核" },
  { id: "04", name: "八年级语文练笔", submitted: 41, state: "已归档" },
  { id: "05", name: "七年级数学课后作业", submitted: 37, state: "待复核" },
  { id: "06", name: "九年级科学实验报告", submitted: 44, state: "已归档" },
];
const totalSubmissions = records.reduce((total, row) => total + row.submitted, 0);
const columns: ColumnDef<(typeof records)[number]>[] = [
  { accessorKey: "name" }, { accessorKey: "state" }, { accessorKey: "submitted" },
];
const pageSizes = { "2": "每页 2 项", "4": "每页 4 项" };

export function ClassworkRecordsTable({ layout, onLayoutChange }: {
  layout: RecordsLayout;
  onLayoutChange?: (layout: RecordsLayout) => void;
}) {
  const [sort, setSort] = useState<"none" | "ascending" | "descending">("none");
  const [pageSize, setPageSize] = useState<keyof typeof pageSizes>("2");
  const [page, setPage] = useState(0);
  const interactive = layout !== "p-table-7";
  const paged = layout === "p-table-8";
  const data = paged && sort !== "none" ? [...records].sort((a, b) =>
    sort === "ascending" ? a.submitted - b.submitted : b.submitted - a.submitted) : records;
  const table = useDataTable({ data, columns, getRowId: (row) => row.id });
  const allRows = table.getRowModel().rows;
  const size = Number(pageSize);
  const rows = paged ? allRows.slice(page * size, (page + 1) * size) : allRows;
  const pageCount = Math.ceil(allRows.length / size);
  const pageSelection = rows.filter((row) => row.getIsSelected()).length;
  const selection = table.getSelectedRowModel().rows.length;
  const SortIcon = sort === "ascending" ? ArrowUp : sort === "descending" ? ArrowDown : ArrowUpDown;

  return <>
    {onLayoutChange && <GallerySelect label="清单模式" showLabel options={tableLayouts} value={layout} onValueChange={(next) => {
      onLayoutChange(next);
      setPage(0);
    }} />}
    <CardFrame data-coss-particle={layout} data-stage-specimen="">
      <Table variant="card" aria-label="课堂作业归档清单">
        <TableHeader><TableRow>
          {interactive && <TableHead scope="col" className="w-10">
            <Checkbox className="after:absolute after:-inset-1.5" aria-label="选择当前页全部记录"
              checked={pageSelection === rows.length}
              indeterminate={pageSelection > 0 && pageSelection < rows.length}
              onCheckedChange={(checked) => rows.forEach((row) => row.toggleSelected(checked))} />
          </TableHead>}
          <TableHead scope="col">课堂作业</TableHead>
          <TableHead scope="col">状态</TableHead>
          <TableHead scope="col" aria-sort={paged ? sort : undefined} className="text-end">
            {paged ? <Button size="xs" variant="ghost" onClick={() => {
              setSort(sort === "ascending" ? "descending" : "ascending");
              setPage(0);
            }}>提交人数<SortIcon aria-hidden="true" /></Button> : "提交人数"}
          </TableHead>
        </TableRow></TableHeader>
        <TableBody>{rows.map((row) => <TableRow key={row.id} data-state={interactive && row.getIsSelected() ? "selected" : undefined}>
          {interactive && <TableCell>
            <Checkbox className="after:absolute after:-inset-1.5" aria-label={`选择${row.original.name}`}
              checked={row.getIsSelected()} onCheckedChange={(checked) => row.toggleSelected(checked)} />
          </TableCell>}
          <TableCell className="whitespace-normal">{row.original.name}</TableCell>
          <TableCell><Badge variant={row.original.state === "已归档" ? "success" : "secondary"}>{row.original.state}</Badge></TableCell>
          <TableCell className="text-end tabular-nums">{row.original.submitted}</TableCell>
        </TableRow>)}</TableBody>
        {!paged && <TableFooter><TableRow>
          <TableCell colSpan={interactive ? 3 : 2}>{interactive ? <span role="status">已选 {selection} 项</span> : "提交总人数"}</TableCell>
          <TableCell className="whitespace-normal text-end tabular-nums">
            {interactive ? `全表合计 ${totalSubmissions} 人次` : totalSubmissions}
          </TableCell>
        </TableRow></TableFooter>}
      </Table>
      {paged && <CardFrameFooter className="relative flex flex-wrap items-center justify-between gap-2">
        <span role="status" className="text-ui-meta text-muted-foreground">第 {page + 1} / {pageCount} 页 · 已选 {selection} 项</span>
        <div className="flex flex-wrap items-center gap-2">
          <GallerySelect label="每页记录数" size="sm" options={pageSizes} value={pageSize} onValueChange={(value) => {
            setPageSize(value);
            setPage(0);
          }} />
          <Pagination aria-label="课堂作业清单分页" className="mx-0 w-auto"><PaginationContent>
            <PaginationItem><Button variant="outline" size="xs" disabled={page === 0} onClick={() => setPage(page - 1)}>上一页</Button></PaginationItem>
            <PaginationItem><Button variant="outline" size="xs" disabled={page + 1 >= pageCount} onClick={() => setPage(page + 1)}>下一页</Button></PaginationItem>
          </PaginationContent></Pagination>
        </div>
      </CardFrameFooter>}
    </CardFrame>
  </>;
}
