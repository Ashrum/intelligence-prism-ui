import {
  Badge, Button, ContextMenu, ContextMenuGroup, ContextMenuGroupLabel, ContextMenuItem,
  ContextMenuPopup, ContextMenuSeparator, ContextMenuSub, ContextMenuSubPopup,
  ContextMenuSubTrigger, ContextMenuTrigger, Kbd,
} from "@ole/ui";
import { Copy, Ellipsis, FileText, FolderInput, Pin, PinOff } from "lucide-react";
import { useId, useRef, useState } from "react";

type Preset = "actions" | "move" | "pinned";
type AssignmentAction = "duplicate" | "move" | "pin";
type Assignment = {
  id: string;
  name: string;
  status: "assigned" | "draft";
  pinned?: boolean;
  copy?: number;
};

const originalAssignments: readonly Assignment[] = [
  { id: "linear", name: "一次函数单元练习", status: "assigned" },
  { id: "pythagoras", name: "勾股定理随堂练习", status: "assigned" },
  { id: "parallelogram", name: "平行四边形课后练习", status: "assigned" },
];

function assignmentTitle({ name, copy }: Assignment) {
  if (!copy) return name;
  return copy === 1 ? `${name}（副本）` : `${name}（副本 ${copy}）`;
}

function AssignmentRow({ assignment, onAction }: {
  assignment: Assignment;
  onAction: (assignment: Assignment, action: AssignmentAction) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [invocation, setInvocation] = useState<"pointer" | "row" | null>(null);
  const title = assignmentTitle(assignment);
  const isDraft = assignment.status === "draft";
  const statusLabel = isDraft ? "草稿" : "已布置";
  const pinLabel = assignment.pinned ? "取消置顶" : "置顶作业";

  return (
    <li className="min-w-0">
      <ContextMenu open={invocation !== null} onOpenChange={(open) => setInvocation(open ? "pointer" : null)}>
        <ContextMenuTrigger
          render={<Button ref={trigger} focusMode="inset" variant="ghost" />}
          aria-label={`${title}，${statusLabel}${assignment.pinned ? "，已置顶" : ""}，作业操作`}
          aria-haspopup="menu"
          aria-expanded={invocation !== null}
          aria-keyshortcuts="Shift+F10 ContextMenu"
          className="min-h-12 w-full min-w-0 justify-start gap-3 whitespace-normal px-2.5 py-2 text-start data-popup-open:bg-accent data-popup-open:text-accent-foreground"
          onClick={() => { if (!invocation) setInvocation("row"); }}
          onKeyDown={(event) => {
            if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
            event.preventDefault();
            setInvocation("row");
          }}
        >
          <FileText className="text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0 flex-1 text-ui-body font-medium [overflow-wrap:anywhere]">{title}</span>
          <span className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            {assignment.pinned && (
              <span className="inline-flex items-center gap-1 text-ui-meta text-muted-foreground">
                <Pin className="size-3" aria-hidden="true" />已置顶
              </span>
            )}
            <Badge variant={isDraft ? "secondary" : "outline"}>{statusLabel}</Badge>
          </span>
          <Ellipsis className="text-muted-foreground" aria-hidden="true" />
        </ContextMenuTrigger>
        <ContextMenuPopup anchor={invocation === "row" ? trigger : undefined}
          align={invocation === "row" ? "end" : "start"} finalFocus={trigger}
          aria-label={`${title}的作业操作`} className="w-48">
          <ContextMenuGroup>
            <ContextMenuGroupLabel className="[overflow-wrap:anywhere]">{title}</ContextMenuGroupLabel>
            <ContextMenuItem onClick={() => onAction(assignment, "duplicate")}>
              <Copy aria-hidden="true" />复制作业
            </ContextMenuItem>
            <ContextMenuSub>
              <ContextMenuSubTrigger>
                <FolderInput aria-hidden="true" />移动到
              </ContextMenuSubTrigger>
              <ContextMenuSubPopup aria-label="移动到" className="w-28">
                <ContextMenuItem disabled={isDraft} onClick={() => onAction(assignment, "move")}>
                  草稿
                </ContextMenuItem>
              </ContextMenuSubPopup>
            </ContextMenuSub>
          </ContextMenuGroup>
          <ContextMenuSeparator />
          <ContextMenuItem onClick={() => onAction(assignment, "pin")}>
            {assignment.pinned ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}{pinLabel}
          </ContextMenuItem>
        </ContextMenuPopup>
      </ContextMenu>
    </li>
  );
}

function AssignmentList({ preset }: { preset: Preset }) {
  const titleId = useId();
  const [assignments, setAssignments] = useState(() => originalAssignments.map((assignment, index) => {
    if (preset === "move" && index === 2) return { ...assignment, status: "draft" } satisfies Assignment;
    if (preset === "pinned" && index === 0) return { ...assignment, pinned: true };
    return assignment;
  }));
  const [announcement, setAnnouncement] = useState("");
  const orderedAssignments = [...assignments].sort((first, second) => (
    Number(Boolean(second.pinned)) - Number(Boolean(first.pinned)) ||
    Number(first.status === "draft") - Number(second.status === "draft")
  ));

  function applyAction(assignment: Assignment, action: AssignmentAction) {
    if (action === "duplicate") {
      const originalId = assignment.id.split(":")[0];
      setAssignments((current) => {
        const copy = current.filter((row) => row.id.startsWith(`${originalId}:`)).length + 1;
        return [...current, { id: `${originalId}:${copy}`, name: assignment.name, status: "draft", copy }];
      });
      setAnnouncement(`已将「${assignmentTitle(assignment)}」复制到草稿。`);
      return;
    }
    if (action === "move") {
      setAssignments((current) => current.map((row) => row.id === assignment.id ? { ...row, status: "draft" } : row));
      setAnnouncement(`已将「${assignmentTitle(assignment)}」移至草稿。`);
      return;
    }
    setAssignments((current) => current.map((row) => row.id === assignment.id ? { ...row, pinned: !row.pinned } : row));
    setAnnouncement(`已${assignment.pinned ? "取消置顶" : "置顶"}「${assignmentTitle(assignment)}」。`);
  }

  return (
    <section aria-labelledby={titleId} data-stage-specimen="" data-context-menu-specimen={preset}
      className="mx-auto w-full min-w-0 max-w-lg rounded-(--ole-radius-floating) border border-border bg-card p-4 text-card-foreground sm:p-5">
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 id={titleId} className="text-ui-action font-semibold">作业列表</h3>
        <span className="text-ui-meta text-muted-foreground">八年级（2）班 · 数学</span>
      </header>
      <ul className="mt-3 grid min-w-0 divide-y divide-border border-y border-border" aria-labelledby={titleId}>
        {orderedAssignments.map((assignment) => (
          <AssignmentRow key={assignment.id} assignment={assignment} onAction={applyAction} />
        ))}
      </ul>
      <p className="mt-3 flex flex-wrap items-center gap-1 text-ui-meta text-muted-foreground">
        点击、右键点击作业行，或聚焦后按 <Kbd>Shift+F10</Kbd> 打开操作。
      </p>
      <p className="sr-only" role="status">{announcement}</p>
    </section>
  );
}

export default function ContextMenuSpecimen({ state }: { state: string }) {
  const preset = state === "move" || state === "pinned" ? state : "actions";
  return <AssignmentList key={preset} preset={preset} />;
}
