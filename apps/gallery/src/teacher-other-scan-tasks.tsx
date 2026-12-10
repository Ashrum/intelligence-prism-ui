import {
  AlertDialog, AlertDialogClose, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogPopup, AlertDialogTitle, Badge, Button, Dialog, DialogClose, DialogDescription,
  DialogFooter, DialogHeader, DialogPanel, DialogPopup, DialogTitle, Popover, PopoverPopup,
  PopoverTitle, PopoverTrigger, Progress, ProgressIndicator, ProgressTrack,
} from "@ole/ui";
import { ChevronDown } from "lucide-react";
import { useRef, useState } from "react";
import "./teacher-scan-specimen.css";

const materialTask = {
  id: "materials",
  state: "attention",
  title: "整式乘法课堂练习",
  className: "八年级（1）班",
  device: "教师办公室扫描仪 02",
  received: 11,
  total: 16,
  receiptIssueCount: 0,
  issue: "参考答案缺少第 8 题的答案项。",
} as const;

const waitingTask = {
  id: "waiting",
  state: "waiting",
  title: "三角形内角和随堂练习",
  className: "七年级（3）班",
  device: "教务处扫描仪 01",
  received: 0,
  total: 12,
  canCancel: true,
} as const;

type Modal = "materials" | "cancel";
type ScanTask = typeof materialTask | typeof waitingTask;

const initialTasks: readonly ScanTask[] = [materialTask, waitingTask];

const scanCount = (task: ScanTask) => `已收 ${task.received}/${task.total} 份`;
const canCancel = (task: ScanTask) => task.state === "waiting" && task.canCancel && task.received === 0;

export function OtherScanTasks() {
  const [tasks, setTasks] = useState(initialTasks);
  const [moreOpen, setMoreOpen] = useState(false);
  const [modal, setModal] = useState<Modal | null>(null);
  const [notice, setNotice] = useState("");
  const nextModal = useRef<Modal | null>(null);
  const more = useRef<HTMLButtonElement>(null);
  const closeMaterials = useRef<HTMLButtonElement>(null);
  const keepWaiting = useRef<HTMLButtonElement>(null);
  const hasWaitingTask = tasks.some(canCancel);

  function showModal(next: Modal) {
    nextModal.current = next;
    setMoreOpen(false);
  }

  function cancelWaiting() {
    if (!hasWaitingTask) return;
    setTasks((current) => current.filter((task) => task.id !== waitingTask.id || !canCancel(task)));
    setNotice("已取消本次等待扫描");
    setModal(null);
  }

  return <>
    <Popover open={moreOpen} onOpenChange={(open) => {
      if (open) nextModal.current = null;
      setMoreOpen(open);
    }} onOpenChangeComplete={(open) => {
      if (open || !nextModal.current) return;
      setModal(nextModal.current);
      nextModal.current = null;
    }}>
      <PopoverTrigger ref={more} render={<Button variant="ghost" size="sm" />} data-scan-more>
        另有 {tasks.length} 项<ChevronDown aria-hidden="true" />
      </PopoverTrigger>
      <PopoverPopup align="end" finalFocus={more} data-visual-scope="component"
        className="w-[min(22rem,calc(100vw-2rem))] motion-reduce:transition-none">
        <PopoverTitle className="text-sm font-medium">其他扫描任务</PopoverTitle>
        <ul className="teacher-scan-other-list">
          {tasks.map((task) => (
            <li key={task.id} data-scan-other-task={task.id} data-scan-state={task.state}>
              <div className="teacher-scan-other-heading">
                <strong>{task.title}</strong>
                <Badge variant={task.state === "attention" ? "action-required" : "outline"} size="sm">
                  {task.state === "attention" ? "试卷材料待核对" : "等待扫描"}
                </Badge>
              </div>
              <p className="teacher-scan-meta tabular-nums">{task.className} · {scanCount(task)}</p>
              <Progress value={task.received} max={task.total} aria-label={`${task.title}收卷进度`} aria-valuetext={scanCount(task)}>
                <ProgressTrack><ProgressIndicator className="motion-reduce:transition-none" /></ProgressTrack>
              </Progress>
              <div className="flex justify-end">
                {task.state === "attention" && <Button className="text-xs text-muted-foreground" variant="ghost" size="sm" aria-haspopup="dialog"
                  onClick={() => showModal("materials")}>核对材料</Button>}
                {canCancel(task) && <Button className="text-xs text-muted-foreground" variant="ghost" size="sm" aria-haspopup="dialog"
                  onClick={() => showModal("cancel")}>取消</Button>}
              </div>
            </li>
          ))}
        </ul>
      </PopoverPopup>
    </Popover>

    <Dialog open={modal === "materials"} onOpenChange={(open) => { if (!open) setModal(null); }}>
      <DialogPopup showCloseButton={false} initialFocus={closeMaterials} finalFocus={more} data-visual-scope="component">
        <DialogHeader>
          <DialogTitle>核对试卷材料</DialogTitle>
          <DialogDescription>{materialTask.title}</DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-ui-body">
            <dt className="text-muted-foreground">材料异常</dt><dd>{materialTask.issue}</dd>
            <dt className="text-muted-foreground">班级</dt><dd>{materialTask.className}</dd>
            <dt className="text-muted-foreground">设备</dt><dd>{materialTask.device}</dd>
            <dt className="text-muted-foreground">答卷</dt>
            <dd className="tabular-nums">{scanCount(materialTask)}，{materialTask.receiptIssueCount} 份待核对</dd>
          </dl>
        </DialogPanel>
        <DialogFooter>
          <DialogClose ref={closeMaterials} render={<Button variant="outline" />}>返回</DialogClose>
        </DialogFooter>
      </DialogPopup>
    </Dialog>

    <AlertDialog open={modal === "cancel"} onOpenChange={(open) => { if (!open) setModal(null); }}>
      <AlertDialogPopup initialFocus={keepWaiting} finalFocus={more} data-visual-scope="component">
        <AlertDialogHeader>
          <AlertDialogTitle>取消本次等待扫描？</AlertDialogTitle>
          <AlertDialogDescription>
            {waitingTask.title}尚未收到答卷。取消后会移出待扫列表，练习仍会保留。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose ref={keepWaiting} render={<Button variant="outline" />}>继续等待</AlertDialogClose>
          <Button variant="destructive" disabled={!hasWaitingTask} onClick={cancelWaiting}>确认取消</Button>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
    <span role="status" aria-live="polite" className="sr-only">{notice}</span>
  </>;
}
