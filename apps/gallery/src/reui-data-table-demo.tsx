import { createContext, useContext, useRef, useState } from "react";
import {
  Button, DataTable, Input, Separator, useDataTable, type ColumnDef, type HeaderContext,
} from "@ole/ui";
import { GripVertical } from "lucide-react";
import { DemoSection } from "./demo-section";
import { useNextFrame } from "./gallery-sandbox";

type RecordRow = { id: string; title: string; subject: string; teacher: string; note: string };
type Draft = { id: string; text: string };
const records: RecordRow[] = Array.from({ length: 1000 }, (_, i) => ({
  id: `R${String(i + 1).padStart(4, "0")}`, title: `单元复习记录 ${i + 1}`, subject: ["数学", "语文", "英语"][i % 3]!,
  teacher: ["陈老师", "吴老师", "林老师"][i % 3]!, note: "待核对教学目标",
}));

const EditContext = createContext<{
  draft?: Draft; change: (next?: Draft) => void; save: (id: string, note: string) => void;
} | null>(null);

function NoteCell({ row }: { row: RecordRow }) {
  const nextFrame = useNextFrame();
  const { draft, change, save } = useContext(EditContext)!;
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  function finish(commit: boolean) {
    if (!draft || (commit && !draft.text.trim())) return;
    if (commit) save(row.id, draft.text.trim());
    change(undefined);
    nextFrame(() => trigger.current?.focus({ preventScroll: true }));
  }
  if (draft?.id === row.id) return <div className="flex items-center gap-1">
    <Input ref={input} aria-label={`${row.id} 备注`} className="min-w-0" value={draft.text}
      onChange={(event) => change({ id: row.id, text: event.target.value })}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Escape" || event.key === "Enter") { event.preventDefault(); finish(event.key === "Enter"); }
      }} />
    <Button size="xs" disabled={!draft.text.trim()} onClick={() => finish(true)}>保存</Button>
    <Button size="xs" variant="ghost" onClick={() => finish(false)}>取消</Button>
  </div>;
  return <div className="flex items-center justify-between gap-1">
    <span className="truncate" title={row.note}>{row.note}</span>
    <Button ref={trigger} size="xs" variant="outline" aria-label={`编辑 ${row.id} 备注`} disabled={!!draft} onClick={() => {
      change({ id: row.id, text: row.note });
      nextFrame(() => input.current?.focus({ preventScroll: true }));
    }}>编辑</Button>
  </div>;
}

function TitleHeader({ column, header, table }: HeaderContext<RecordRow, unknown>) {
  const size = column.getSize();
  const min = column.columnDef.minSize!;
  const max = column.columnDef.maxSize!;
  return <div className="flex items-center justify-between gap-1">
    <span>记录标题</span>
    <Separator orientation="vertical" tabIndex={0} aria-label="调整记录标题列宽" aria-valuemin={min} aria-valuemax={max}
      aria-valuenow={size} aria-valuetext={`${size} 像素`} onMouseDown={header.getResizeHandler()} onTouchStart={header.getResizeHandler()}
      className="inline-flex size-7 cursor-col-resize touch-none items-center justify-center rounded-sm bg-transparent focus-visible:outline-2 focus-visible:outline-ring data-[orientation=vertical]:w-7"
      onKeyDown={(event) => {
        const widths: Record<string, number> = { ArrowLeft: size - 16, ArrowRight: size + 16, Home: min, End: max };
        const next = widths[event.key];
        if (next === undefined) return;
        event.preventDefault();
        table.setColumnSizing((previous) => ({ ...previous, [column.id]: Math.max(min, Math.min(max, next)) }));
      }}><GripVertical aria-hidden="true" size={16} /></Separator>
  </div>;
}
const columns: ColumnDef<RecordRow>[] = [
  { accessorKey: "id", header: "记录号", size: 104 },
  { accessorKey: "title", header: TitleHeader, size: 320, minSize: 160, maxSize: 600 },
  { accessorKey: "subject", header: "学科", size: 112 },
  { accessorKey: "teacher", header: "任课教师", size: 152 },
  { accessorKey: "note", header: "审阅备注", size: 264, cell: ({ row }) => <NoteCell row={row.original} /> },
];

export function DataTableCandidateDemo() {
  return <DemoSection id="reui-data-table" title="长表格、固定列与行内编辑" lang="zh-CN"><DataTableCandidateStage /></DemoSection>;
}

function DataTableCandidateStage() {
  const [data, setData] = useState(records);
  const [draft, change] = useState<Draft>();
  const [receipt, setReceipt] = useState("");
  const table = useDataTable({ data, columns, getRowId: (row) => row.id, columnResizeMode: "onChange",
    initialState: { columnPinning: { left: ["id"] } } });
  const identity = table.getColumn("id")!;
  function save(id: string, note: string) {
    setData((current) => current.map((row) => row.id === id ? { ...row, note } : row));
    setReceipt(`已保存 ${id} 的备注。`);
  }
  return <>
    <div className="grid min-w-0 max-w-3xl gap-3">
      <p className="text-ui-hint text-muted-foreground">共 {data.length} 条教学记录。拖动「记录标题」旁的手柄或按左右方向键调宽。备注可按 Enter 保存、Esc 取消。</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" aria-pressed={!!identity.getIsPinned()} onClick={() => identity.pin(identity.getIsPinned() ? false : "left")}>固定记录号</Button>
        <Button size="sm" variant="ghost" onClick={() => table.resetColumnSizing()}>恢复列宽</Button>
      </div>
      <EditContext.Provider value={{ draft, change, save }}>
        <DataTable table={table} aria-label="教学记录" columnLayout="fixed" virtualRows={{ height: 280, estimateSize: 40 }} />
      </EditContext.Provider>
      {receipt && <p role="status" className="text-ui-hint">{receipt}</p>}
    </div>
  </>;
}
