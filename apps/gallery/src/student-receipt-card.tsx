import { Button, Card } from "@ole/ui";
import { ArrowUpRight } from "lucide-react";
import { type MouseEvent, useId, useState } from "react";
import { ScanOpticalMatrix } from "./scan-optical-matrix";
import { scanImage, seat, type ScanStudent } from "./teacher-scan-media";
import { scanRoster, type ScanSheet } from "./teacher-scan-model";
import "./teacher-media-motion.css";
import "./student-receipt-card.css";

type ReceiptPhase = "waiting" | "scanning" | "parsing" | "ready" | "missing" | "question";
type PreviewStatus = "loading" | "paper" | "unavailable";
type OpenReceipt = (event: MouseEvent<HTMLButtonElement>, student: ScanStudent) => void;
type ReceiptCardProps = {
  student: ScanStudent;
  sheet?: ScanSheet;
  scanning?: boolean;
  paused?: boolean;
  getScanElapsed?: () => number;
  onOpen?: OpenReceipt;
};

const receiptLabels: Record<ReceiptPhase, string> = {
  waiting: "待收",
  scanning: "扫描进纸",
  parsing: "待解析",
  ready: "已收齐",
  missing: "缺背面",
  question: "第 8 题待核对",
};

function receiptPhase(sheet: ScanSheet | undefined, scanning: boolean): ReceiptPhase {
  if (!sheet) return scanning ? "scanning" : "waiting";
  if (sheet.receipt === "missing-back") return "missing";
  if (sheet.parse === "question") return "question";
  return sheet.parse === "pending" ? "parsing" : "ready";
}

export function StudentReceiptCard({ student, sheet, scanning = false, paused = false, getScanElapsed, onOpen }: ReceiptCardProps) {
  const copyId = useId();
  const phase = receiptPhase(sheet, scanning);
  const isFeeding = phase === "scanning";
  const isPaused = isFeeding && paused;
  const actionable = Boolean(sheet && onOpen);
  const action = phase === "missing" || phase === "question" ? "核对卷面" : "查看答卷";
  const pages = !sheet ? "0/2 页" : sheet.receipt === "missing-back" ? "1/2 页" : "2 页";
  const src = sheet || isFeeding ? (scanImage(student, "front") ?? "") : "";
  const paperSrc = sheet ? src : "";
  const [preview, setPreview] = useState<{ src: string; status: PreviewStatus }>({ src: paperSrc, status: "loading" });
  // Reset the decode result when the sheet changes, including a return to an empty seat.
  if (preview.src !== paperSrc) setPreview({ src: paperSrc, status: "loading" });
  const paperStatus = !paperSrc ? "unavailable" : preview.src === paperSrc ? preview.status : "loading";
  const windowState = sheet ? paperStatus : isFeeding ? "scanning" : "waiting";
  const paperReady = windowState === "paper";
  const paperFailed = windowState === "unavailable";
  const receivedDuringRun = sheet?.arrivedAt !== undefined;

  async function showDecodedImage(image: HTMLImageElement) {
    const status = await image.decode().then<PreviewStatus, PreviewStatus>(
      () => image.naturalWidth > 0 ? "paper" : "unavailable",
      () => "unavailable",
    );
    if (!image.isConnected || image.getAttribute("src") !== paperSrc) return;
    setPreview({ src: paperSrc, status });
  }

  return <Card render={<li />} className="student-receipt-card" data-scan-student={seat(student.id)}
    data-receipt={sheet?.receipt ?? "waiting"} data-parse={sheet?.parse} data-scan-phase={phase}
    data-scan-paused={isPaused || undefined}>
    <span className="student-receipt-card__window" data-receipt-window="" data-window-state={windowState}>
      {!paperReady && <ScanOpticalMatrix src={isFeeding ? src : ""} phase={isFeeding ? "scanning" : "waiting"}
        side="front" compact paused={isPaused} getScanElapsed={getScanElapsed} />}
      {paperSrc && <img key={paperSrc} src={paperSrc} alt="" width="1240" height="1754" decoding="async"
        className={receivedDuringRun ? "teacher-media-reveal" : undefined} data-image-ready={paperReady || undefined}
        onLoad={event => void showDecodedImage(event.currentTarget)}
        onError={() => setPreview({ src: paperSrc, status: "unavailable" })} />}
      {paperFailed && <span id={`${copyId}-preview`} className="student-receipt-card__preview-error">预览失败</span>}
    </span>
    <span className="student-receipt-card__copy">
      <span className="student-receipt-card__heading">
        <strong title={student.name}>{student.name}</strong>
        <span className="student-receipt-card__seat" id={`${copyId}-seat`}>
          <span className="sr-only">座号 </span>{seat(student.id)}
        </span>
      </span>
      <span id={copyId} className="student-receipt-card__readout">
        <span className="student-receipt-card__status">{isPaused ? "收卷已暂停" : receiptLabels[phase]}</span>
        <span className="student-receipt-card__pages">
          {pages}
          {actionable && <ArrowUpRight className="student-receipt-card__open-icon" aria-hidden="true" />}
        </span>
      </span>
    </span>
    {sheet && onOpen && <Button size="sm" variant="ghost" focusMode="inset" className="student-receipt-card__open"
      aria-haspopup="dialog" aria-label={`${action} · ${student.name}`} title={action}
      aria-describedby={`${copyId}-seat ${copyId}${paperFailed ? ` ${copyId}-preview` : ""}`}
      onClick={event => onOpen(event, student)} />}
  </Card>;
}

const miniatureReceipt: ScanSheet = { receipt: "complete", parse: "ready", batch: 1, graded: false };

export function StudentReceiptMiniature() {
  return <ul className="student-receipt-miniature" data-receipt-miniature="" aria-hidden="true">
    {scanRoster.slice(0, 2).map((student, index) => <StudentReceiptCard key={student.id}
      student={student} sheet={index === 0 ? miniatureReceipt : undefined} />)}
  </ul>;
}
