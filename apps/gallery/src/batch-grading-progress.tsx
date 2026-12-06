import {
  Button, Drawer, DrawerClose, DrawerDescription, DrawerHeader, DrawerPanel, DrawerPopup, DrawerTitle, DrawerTrigger,
  Progress, ProgressIndicator, ProgressTrack,
} from "@ole/ui";
import { X } from "lucide-react";
import { useRef } from "react";
import { scanBatchClass, scanBatchTaskTitle, type ScanBatchSnapshot } from "./scan-batch-monitor-model";
import "./teacher-scan-specimen.css";

export function BatchGradingProgress({ snapshot, onOpenChange }: {
  snapshot: ScanBatchSnapshot;
  onOpenChange?: (open: boolean) => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const { parse, grading } = snapshot.stages;
  const finished = snapshot.state === "complete";
  const gradingReadout = `已批 ${grading.complete}/${parse.complete} 份`;

  return <Drawer position="right" onOpenChange={onOpenChange}>
    <DrawerTrigger ref={trigger} render={<Button size="sm" variant={finished ? "default" : "link"} />}>
      {finished ? "查看批阅汇总" : "查看进度"}
    </DrawerTrigger>
    <DrawerPopup initialFocus={close} finalFocus={trigger}
      className="teacher-scan-drawer motion-reduce:transition-none" data-visual-scope="component">
      <DrawerHeader className="shrink-0 pr-16" allowSelection>
        <DrawerTitle>{finished ? "批阅汇总" : "AI 批阅进度"}</DrawerTitle>
        <DrawerDescription>{scanBatchTaskTitle} · {scanBatchClass}</DrawerDescription>
        <DrawerClose ref={close} render={<Button size="icon-sm" variant="ghost" className="absolute top-4 right-4" />}
          aria-label="关闭批阅进度"><X aria-hidden="true" /></DrawerClose>
      </DrawerHeader>
      <DrawerPanel scrollFade={false} className="teacher-scan-drawer-panel">
        <div className="teacher-scan-grading-detail w-full">
          <p className="teacher-scan-monitor-readout"><strong>{gradingReadout}</strong> · 全批 {grading.total} 份</p>
          {parse.complete > 0 && <Progress value={grading.complete} max={parse.complete} aria-label="可批答卷的批阅进度" aria-valuetext={gradingReadout}>
            <ProgressTrack className="rounded-full border-0 bg-muted"><ProgressIndicator className="motion-reduce:transition-none" /></ProgressTrack>
          </Progress>}
          <dl className="teacher-scan-meta grid grid-cols-[1fr_auto] gap-x-4 gap-y-2">
            <dt>{snapshot.flowPaused ? "批阅已暂停" : "正在批阅"}</dt><dd>{grading.active} 份</dd>
            <dt>待批阅</dt><dd>{grading.queued} 份</dd>
            <dt>等待上游</dt><dd>{grading.waiting} 份</dd>
            <dt>待上游核对</dt><dd>{grading.blocked} 份</dd>
          </dl>
        </div>
      </DrawerPanel>
    </DrawerPopup>
  </Drawer>;
}
