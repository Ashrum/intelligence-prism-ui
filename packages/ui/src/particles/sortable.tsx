// OLE composition based on the workbench paper sorter. Interaction reference: ReUI Base Sortable
// (MIT, Copyright (c) 2025 Keenthemes Inc): https://reui.io/docs/components/base/sortable
import {
  closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type CollisionDetection,
} from "@dnd-kit/core";
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";
import { cn } from "../cn.js";
import { Button } from "../coss/button.js";

export interface SortableMove {
  id: string;
  overId: string;
  fromIndex: number;
  toIndex: number;
}

export type SortableLayout = "list" | "grid";

export interface SortableProps<T> {
  layout?: SortableLayout;
  label: string;
  value: readonly T[];
  getItemId: (item: T) => string;
  getItemLabel: (item: T) => string;
  renderItem: (item: T, index: number) => ReactNode;
  onValueChange: (next: T[], move: SortableMove) => void;
  /** Locked rows retain their original positions, including when another row moves. */
  isItemDisabled?: (item: T) => boolean;
  disabled?: boolean;
  /** Supply a revision when the host can change a draft without changing its row IDs. */
  revision?: string | number;
  className?: string;
}

function SortableRow({ id, label, layout, before, after, onMove, children }: {
  id: string; label: string; layout: SortableLayout; before: boolean; after: boolean;
  onMove: (direction: -1 | 1) => void; children: ReactNode;
}) {
  const disabled = !before && !after;
  const previous = layout === "grid" ? "前移" : "上移";
  const next = layout === "grid" ? "后移" : "下移";
  const handle = useRef<HTMLButtonElement>(null);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id, disabled, attributes: { roleDescription: "排序拖柄" },
  });
  function step(direction: -1 | 1) {
    onMove(direction);
    requestAnimationFrame(() => handle.current?.focus());
  }
  return <li ref={setNodeRef} data-slot="sortable-item" data-item-id={id} data-dragging={isDragging || undefined}
    className="relative flex min-w-0 flex-wrap items-center gap-2 rounded-md border border-border bg-card p-2 text-card-foreground data-dragging:z-(--ole-z-index-sticky) motion-reduce:transition-none!"
    style={{ transform: CSS.Translate.toString(transform), transition }}>
    <Button {...attributes} {...listeners} ref={(node) => { handle.current = node; setActivatorNodeRef(node); }}
      type="button" variant="ghost" size="icon-sm" disabled={disabled} aria-label={`拖动排序：${label}`}
      className="touch-none cursor-grab active:cursor-grabbing pointer-coarse:size-11">
      <GripVertical aria-hidden="true" />
    </Button>
    <div className="min-w-0 flex-1 break-words">{children}</div>
    <div className="flex shrink-0 gap-1">
      <Button type="button" variant="ghost" size="xs" className="pointer-coarse:min-h-11" disabled={!before} aria-label={`${previous}：${label}`} onClick={() => step(-1)}>{previous}</Button>
      <Button type="button" variant="ghost" size="xs" className="pointer-coarse:min-h-11" disabled={!after} aria-label={`${next}：${label}`} onClick={() => step(1)}>{next}</Button>
    </div>
  </li>;
}

export function Sortable<T>({ label, layout = "list", value, getItemId, getItemLabel, renderItem, onValueChange,
  isItemDisabled, disabled = false, revision, className }: SortableProps<T>) {
  const dndId = useId();
  const list = useRef<HTMLOListElement>(null);
  const [announcement, announce] = useState("");
  const drag = useRef<{ ids: string[]; revision?: string | number; layout: SortableLayout } | undefined>(undefined);
  const ids = value.map(getItemId);
  const locked = new Set(value.filter((item) => isItemDisabled?.(item)).map(getItemId));
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const detect: CollisionDetection = (args) => {
    const pointer = args.pointerCoordinates;
    const bounds = list.current?.getBoundingClientRect();
    if (pointer && bounds && (pointer.x < bounds.left || pointer.x > bounds.right || pointer.y < bounds.top || pointer.y > bounds.bottom)) return [];
    return closestCenter(args);
  };

  function canMove(from: number, to: number) {
    if (disabled || from < 0 || to < 0 || from >= ids.length || to >= ids.length || from === to) return false;
    return !ids.slice(Math.min(from, to), Math.max(from, to) + 1).some((id) => locked.has(id));
  }
  function move(from: number, to: number) {
    if (!canMove(from, to)) { announce("顺序保持原样。"); return; }
    const id = ids[from]!;
    onValueChange(arrayMove([...value], from, to), { id, overId: ids[to]!, fromIndex: from, toIndex: to });
    announce(`已请求将${getItemLabel(value[from]!)}移至第 ${to + 1} 位。`);
  }
  if (new Set(ids).size !== ids.length || ids.some((id) => !id)) {
    return <p role="alert">{label}存在重复或空标识，请修正后再排序。</p>;
  }
  return <DndContext id={dndId} sensors={sensors} collisionDetection={detect}
    accessibility={{ screenReaderInstructions: { draggable: layout === "grid"
      ? "按空格或回车拿起，左右方向键切换列，上下方向键切换行，再按空格或回车放下。按 Esc 取消。"
      : "按空格或回车拿起，按上下方向键移动，再按空格或回车放下。按 Esc 取消。" },
      announcements: {
        onDragStart: ({ active }) => { const index = ids.indexOf(String(active.id)); return index < 0 ? undefined : `已拿起${getItemLabel(value[index]!)}，第 ${index + 1} 位。`; },
        onDragOver: ({ over }) => over ? `当前目标为第 ${ids.indexOf(String(over.id)) + 1} 位。` : "已离开排序区域。",
        onDragCancel: () => "已取消排序。", onDragEnd: () => undefined,
      } }}
    onDragStart={() => { drag.current = { ids, revision, layout }; announce(""); }}
    onDragCancel={() => { drag.current = undefined; }}
    onDragEnd={({ active, over }) => {
      const snapshot = drag.current;
      drag.current = undefined;
      if (!snapshot || snapshot.layout !== layout || snapshot.revision !== revision || ids.length !== snapshot.ids.length || ids.some((id, index) => id !== snapshot.ids[index])) {
        announce("列表已更新，请重新排序。"); return;
      }
      move(ids.indexOf(String(active.id)), over ? ids.indexOf(String(over.id)) : -1);
    }}>
    <SortableContext items={ids} strategy={layout === "grid" ? rectSortingStrategy : verticalListSortingStrategy}>
      <ol ref={list} aria-label={label} data-layout={layout} className={cn("relative isolate grid min-w-0 gap-2",
        layout === "grid" && "grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))]", className)}>
        {value.map((item, index) => <SortableRow key={ids[index]} id={ids[index]!} label={getItemLabel(item)} layout={layout}
          before={canMove(index, index - 1)} after={canMove(index, index + 1)} onMove={(direction) => move(index, index + direction)}>
          {renderItem(item, index)}
        </SortableRow>)}
      </ol>
    </SortableContext>
    <span className="sr-only" role="status" aria-atomic="true">{announcement}</span>
  </DndContext>;
}
