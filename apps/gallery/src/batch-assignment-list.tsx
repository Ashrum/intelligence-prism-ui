import { createContext, useContext, useEffect, useRef, useState, type RefObject } from "react";
import { BulkActionBar, Button, Checkbox, DataTable, useDataTable, type BulkActionResult, type ColumnDef } from "@ole/ui";
import { GallerySelect } from "./gallery-select";

type Assignment = { id: string; title: string; subject: string; collected: number; due: string };
type Selection = { scope: number; ids: string[]; page: number };
const pageSize = 3;

type BatchTarget = Pick<Assignment, "id" | "title"> & { version: string };
type Batch = { id: string; targets: BatchTarget[]; results: BulkActionResult[] };
type BatchOperation = "submit" | "retry" | "query";
type BatchRequest = { batchId: string; operation: BatchOperation; ids: string[]; key: string };
const requestLabels = { submit: "批量复核", retry: "重试失败项", query: "查询原回执" };
const fixtureAssignmentVersion = "v1";

function resultFor({ id, title, version }: BatchTarget, operation: BatchOperation): BulkActionResult {
  const label = `${id} · ${title} · ${version}`;
  if (operation === "submit" && id === "A02") return { id, label, status: "failed", reason: "服务繁忙，可重试" };
  if (operation === "submit" && id === "A03") return { id, label, status: "unconfirmed", reason: "等待原批次回执" };
  return { id, label, status: "succeeded" };
}

type SelectionControls = {
  selectPage: RefObject<HTMLButtonElement | null>;
  pending: boolean;
  selectable: Assignment[];
  selected: string[];
  submitted: ReadonlyMap<string, string>;
  select: (ids: string[], add: boolean) => void;
};
const SelectionContext = createContext<SelectionControls | null>(null);

function PageCheckbox() {
  const { selectPage, pending, selectable, selected, select } = useContext(SelectionContext)!;
  const checked = selectable.filter(({ id }) => selected.includes(id)).length;
  return <Checkbox ref={selectPage} className="gallery-checkbox-hit" aria-label="选择本页作业" disabled={!selectable.length || pending}
    checked={!!selectable.length && checked === selectable.length} indeterminate={checked > 0 && checked < selectable.length}
    onCheckedChange={(next) => select(selectable.map(({ id }) => id), next)} />;
}

function RowCheckbox({ item }: { item: Assignment }) {
  const { pending, selected, submitted, select } = useContext(SelectionContext)!;
  const batch = submitted.get(item.id);
  return <Checkbox className="gallery-checkbox-hit" aria-label={`选择 ${item.title}`} checked={selected.includes(item.id)} disabled={pending || !!batch}
    onCheckedChange={(next) => select([item.id], next)} />;
}

function AssignmentTitle({ item }: { item: Assignment }) {
  const { submitted } = useContext(SelectionContext)!;
  const batch = submitted.get(item.id);
  return <>
    <span>{item.title}</span>
    {batch && <span className="block text-ui-meta text-muted-foreground tabular-nums">已在批次 {batch} 受理</span>}
  </>;
}

const columns: ColumnDef<Assignment>[] = [
  { id: "select", size: 70, header: PageCheckbox, cell: ({ row }) => <RowCheckbox item={row.original} /> },
  { accessorKey: "title", header: "作业名称", size: 160, cell: ({ row }) => <AssignmentTitle item={row.original} /> },
  { accessorKey: "subject", header: "学科", size: 75, cell: ({ row }) => row.original.subject === "math" ? "数学" : "科学" },
  { accessorKey: "collected", header: "已交份数", size: 85 },
  { accessorKey: "due", header: "截止日期", size: 115 },
];

export function BatchAssignmentList({ rows, scope }: { rows: Assignment[]; scope: number }) {
  const [selection, setSelection] = useState<Selection>({ scope, page: 0, ids: [] });
  const [batches, setBatches] = useState<Batch[]>([]);
  const [activeBatchId, setActiveBatchId] = useState<string>();
  const [pending, setPending] = useState(false);
  const [lastRequest, setLastRequest] = useState<BatchRequest>();
  const timer = useRef<number | undefined>(undefined);
  const batchSequence = useRef(0);
  const completed = useRef(new Set<string>());
  const selectPage = useRef<HTMLButtonElement>(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const view = selection.scope === scope ? selection : { scope, page: 0, ids: [] };
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const visible = rows.slice(view.page * pageSize, (view.page + 1) * pageSize);
  const submitted = new Map(batches.flatMap((batch) => batch.targets.map(({ id }) => [id, batch.id] as const)));
  const selectable = visible.filter(({ id }) => !submitted.has(id));
  const activeBatch = batches.find(({ id }) => id === activeBatchId);
  const batchOptions = Object.fromEntries(batches.map(({ id, targets }) =>
    [id, `批次 ${id} · ${targets.map((item) => item.id).join("、")}`]));

  function select(ids: string[], add: boolean) {
    const selected = new Set(view.ids);
    for (const id of ids) {
      if (add) selected.add(id);
      else selected.delete(id);
    }
    setSelection({ ...view, ids: [...selected] });
  }

  function run(batch: Batch, operation: BatchOperation, targets: BatchTarget[]) {
    if (timer.current !== undefined || !targets.length) return;
    const key = `${batch.id}:${operation}:${targets.map(({ id, version }) => `${id}@${version}`).join(",")}`;
    if (completed.current.has(key)) return;
    const ids = targets.map(({ id }) => id);
    setPending(true);
    setLastRequest({ batchId: batch.id, operation, ids, key });
    timer.current = window.setTimeout(() => {
      const receipts = targets.map((target) => resultFor(target, operation));
      const byId = new Map(receipts.map((receipt) => [receipt.id, receipt]));
      setBatches((current) => current.map((entry) => entry.id === batch.id ? {
        ...entry,
        results: operation === "submit" ? receipts : entry.results.map((result) => byId.get(result.id) ?? result),
      } : entry));
      if (operation === "submit") {
        setSelection((current) => current.scope === scope
          ? { ...current, ids: current.ids.filter((id) => !ids.includes(id)) } : current);
      }
      completed.current.add(key);
      timer.current = undefined;
      setPending(false);
    }, 450);
  }

  function submitBatch() {
    if (timer.current !== undefined) return;
    const available = new Map(rows.filter(({ id }) => !submitted.has(id)).map((row) => [row.id, row]));
    const targets = view.ids.flatMap((id) => {
      const row = available.get(id);
      return row ? [{ id, title: row.title, version: fixtureAssignmentVersion }] : [];
    });
    if (!targets.length) return;
    const id = `B${String(++batchSequence.current).padStart(2, "0")}`;
    const batch = { id, targets, results: [] };
    setBatches((current) => [...current, batch]);
    setActiveBatchId(id);
    run(batch, "submit", targets);
  }

  function recover(operation: "retry" | "query", ids: string[]) {
    if (!activeBatch) return;
    const status = operation === "retry" ? "failed" : "unconfirmed";
    const eligible = activeBatch.results.filter((result) => result.status === status && ids.includes(result.id));
    run(activeBatch, operation, activeBatch.targets.filter(({ id }) => eligible.some((result) => result.id === id)));
  }

  const table = useDataTable({ data: visible, columns, getRowId: ({ id }) => id,
    initialState: { columnPinning: { left: ["select"] } } });

  return <div className="grid min-w-0 gap-2">
    <SelectionContext.Provider value={{ selectPage, pending, selectable, selected: view.ids, submitted, select }}>
      <DataTable table={table} columnLayout="fixed" aria-label="筛选后的作业" />
    </SelectionContext.Provider>
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" variant="outline" disabled={!view.page} onClick={() => setSelection({ ...view, page: view.page - 1 })}>上一页</Button>
      <span className="text-ui-meta">第 {view.page + 1} / {pageCount} 页</span>
      <Button size="sm" variant="outline" disabled={view.page + 1 >= pageCount} onClick={() => setSelection({ ...view, page: view.page + 1 })}>下一页</Button>
    </div>
    {activeBatch && <GallerySelect label="批次回执" showLabel options={batchOptions} value={activeBatch.id} onValueChange={setActiveBatchId} />}
    <BulkActionBar selectedCount={view.ids.length} scopeLabel="当前筛选内的已选作业" pending={pending} results={activeBatch?.results}
      actions={[{ id: "review", label: "批量复核", onClick: submitBatch }]}
      onClearSelection={() => { setSelection({ ...view, ids: [] }); selectPage.current?.focus(); }}
      onRetryFailed={(ids) => recover("retry", ids)} onCheckUnconfirmed={(ids) => recover("query", ids)} />
    {lastRequest && <output className="text-ui-meta text-muted-foreground tabular-nums" data-batch-request={lastRequest.key}>
      <span>本次样例请求：{requestLabels[lastRequest.operation]} · {lastRequest.ids.join("、")}</span>
      <span> · 批次 {lastRequest.batchId}</span>
    </output>}
  </div>;
}
