import { createContext, useContext, useEffect, useRef, useState, type RefObject } from "react";
import { BulkActionBar, Button, Checkbox, DataTable, useDataTable, type BulkActionResult, type ColumnDef } from "@ole/ui";

type Assignment = { id: string; title: string; subject: string; collected: number; due: string };
type Selection = { scope: number; ids: string[]; page: number };
const pageSize = 3;

type SelectionControls = {
  selectPage: RefObject<HTMLButtonElement | null>;
  pending: boolean;
  visible: Assignment[];
  selected: string[];
  select: (ids: string[], add: boolean) => void;
};
const SelectionContext = createContext<SelectionControls | null>(null);

function PageCheckbox() {
  const { selectPage, pending, visible, selected, select } = useContext(SelectionContext)!;
  const checked = visible.filter(({ id }) => selected.includes(id)).length;
  return <Checkbox ref={selectPage} aria-label="选择本页作业" disabled={!visible.length || pending}
    checked={!!visible.length && checked === visible.length} indeterminate={checked > 0 && checked < visible.length}
    onCheckedChange={(next) => select(visible.map(({ id }) => id), next)} />;
}

function RowCheckbox({ item }: { item: Assignment }) {
  const { pending, selected, select } = useContext(SelectionContext)!;
  return <Checkbox aria-label={`选择 ${item.title}`} checked={selected.includes(item.id)} disabled={pending}
    onCheckedChange={(next) => select([item.id], next)} />;
}

const columns: ColumnDef<Assignment>[] = [
  { id: "select", size: 70, header: PageCheckbox, cell: ({ row }) => <RowCheckbox item={row.original} /> },
  { accessorKey: "title", header: "作业名称", size: 160 },
  { accessorKey: "subject", header: "学科", size: 75, cell: ({ row }) => row.original.subject === "math" ? "数学" : "科学" },
  { accessorKey: "collected", header: "已交份数", size: 85 },
  { accessorKey: "due", header: "截止日期", size: 115 },
];

export function BatchAssignmentList({ rows, scope }: { rows: Assignment[]; scope: number }) {
  const [selection, setSelection] = useState<Selection>({ scope, page: 0, ids: [] });
  const [results, setResults] = useState<BulkActionResult[]>([]);
  const [pending, setPending] = useState(false);
  const [lastRequest, setLastRequest] = useState("");
  const timer = useRef<number | undefined>(undefined);
  const selectPage = useRef<HTMLButtonElement>(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const view = selection.scope === scope ? selection : { scope, page: 0, ids: [] };
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const visible = rows.slice(view.page * pageSize, (view.page + 1) * pageSize);

  function select(ids: string[], add: boolean) {
    const selected = new Set(view.ids);
    for (const id of ids) {
      if (add) selected.add(id);
      else selected.delete(id);
    }
    setSelection({ ...view, ids: [...selected] });
  }

  function run(operation: "submit" | "retry" | "query", ids: string[]) {
    if (timer.current !== undefined || !ids.length) return;
    setPending(true);
    if (operation === "submit") setResults([]);
    const labels = { submit: "批量复核", retry: "重试失败项", query: "查询原回执" };
    setLastRequest(`${labels[operation]} · ${ids.join("、")}`);
    const snapshot = rows.filter(({ id }) => ids.includes(id));
    timer.current = window.setTimeout(() => {
      if (operation === "submit") {
        setResults(snapshot.map(({ id, title }) => {
          if (id === "A02") return { id, label: title, status: "failed", reason: "服务繁忙，可重试" };
          if (id === "A03") return { id, label: title, status: "unconfirmed", reason: "等待原批次回执" };
          return { id, label: title, status: "succeeded" };
        }));
        setSelection((current) => current.scope === scope
          ? { ...current, ids: current.ids.filter((id) => !ids.includes(id)) } : current);
      } else {
        setResults((current) => current.map((item) => ids.includes(item.id)
          ? { id: item.id, label: item.label, status: "succeeded" } : item));
      }
      timer.current = undefined;
      setPending(false);
    }, 450);
  }

  const table = useDataTable({ data: visible, columns, getRowId: ({ id }) => id,
    initialState: { columnPinning: { left: ["select"] } } });

  return <div className="grid min-w-0 gap-2">
    <SelectionContext.Provider value={{ selectPage, pending, visible, selected: view.ids, select }}>
      <DataTable table={table} columnLayout="fixed" aria-label="筛选后的作业" />
    </SelectionContext.Provider>
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" variant="outline" disabled={!view.page} onClick={() => setSelection({ ...view, page: view.page - 1 })}>上一页</Button>
      <span className="text-ui-meta">第 {view.page + 1} / {pageCount} 页</span>
      <Button size="sm" variant="outline" disabled={view.page + 1 >= pageCount} onClick={() => setSelection({ ...view, page: view.page + 1 })}>下一页</Button>
    </div>
    <BulkActionBar selectedCount={view.ids.length} scopeLabel="当前筛选内的已选作业" pending={pending} results={results}
      actions={[{ id: "review", label: "批量复核", onClick: () => run("submit", view.ids) }]}
      onClearSelection={() => { setSelection({ ...view, ids: [] }); selectPage.current?.focus(); }}
      onRetryFailed={(ids) => run("retry", ids)} onCheckUnconfirmed={(ids) => run("query", ids)} />
    {lastRequest && <p className="text-ui-meta text-muted-foreground">本次样例请求：{lastRequest}</p>}
  </div>;
}
