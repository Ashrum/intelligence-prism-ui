import { Badge, Button, PaperStage } from "@ole/ui";
import { FileCheck2 } from "lucide-react";
import { useId, useRef, useState } from "react";
import { scanImage, type ScanSide, type ScanStudent } from "./teacher-scan-media";
import type { ScanSheet } from "./teacher-scan-model";

type ReviewIssue = "missing-back" | "parse-issue";
type EvidenceState = "loading" | "ready" | "failed";
type PaperView = { side: ScanSide; located: boolean; stagedBack: boolean };
type StudentPaperReviewProps = {
  student: ScanStudent;
  sheet: ScanSheet;
  locate?: boolean;
  onVerify: (issue: ReviewIssue) => void;
};

const originalWidth = 1240;
const originalHeight = 1754;

export function StudentPaperReview(props: StudentPaperReviewProps) {
  return <PaperReviewPanel key={`${props.student.id}:${props.sheet.batch}`} {...props} />;
}

function PaperReviewPanel({ student, sheet, locate = false, onVerify }: StudentPaperReviewProps) {
  const [view, setView] = useState<PaperView & { attempt: number; reading: EvidenceState }>({
    side: "front", located: locate, stagedBack: false, attempt: 0, reading: "loading",
  });
  const [confirmation, setConfirmation] = useState("");
  const original = useRef<HTMLImageElement>(null);
  const activeSide = useRef<HTMLButtonElement>(null);
  const previewId = useId();
  const { side, located, stagedBack, attempt } = view;
  const missingBack = sheet.receipt === "missing-back";
  const parseIssue = sheet.parse === "question";
  const showingQuestion = parseIssue && located && side === "front";
  const hasBack = !missingBack || stagedBack;
  const source = scanImage(student, side);
  const evidenceState = source ? view.reading : "failed";
  const backCanBeConfirmed = missingBack && stagedBack && side === "back" && evidenceState === "ready";
  const questionCanBeConfirmed = showingQuestion && evidenceState === "ready";
  const sideName = (side === "front" ? "正面" : "背面") + (missingBack && side === "back" ? " · 待确认" : "");
  const caption = showingQuestion
    ? evidenceState === "ready" ? "正面 · 第 8 题 · 原卷圈选 B" : "正面 · 第 8 题"
    : sideName;

  function readPage(changes: Partial<PaperView>) {
    setView(current => ({ ...current, ...changes, attempt: current.attempt + 1, reading: "loading" }));
  }

  function finishReading(image: HTMLImageElement, reading: EvidenceState) {
    if (image !== original.current) return;
    setView(current => current.attempt === attempt && current.reading === "loading"
      ? { ...current, reading }
      : current);
  }

  async function readOriginal(image: HTMLImageElement) {
    try {
      await image.decode();
      const decoded = image.complete && image.naturalWidth === originalWidth && image.naturalHeight === originalHeight;
      finishReading(image, decoded ? "ready" : "failed");
    } catch {
      finishReading(image, "failed");
    }
  }

  function confirm(issue: ReviewIssue) {
    if (issue === "missing-back" ? !backCanBeConfirmed : !questionCanBeConfirmed) return;
    setConfirmation(issue === "missing-back" ? "已补齐背面 · 2/2 页已收齐" : "已按原卷更正为 B · 可以进入批阅");
    onVerify(issue);
  }

  return <>
    <div className="teacher-scan-review-controls" aria-label="卷面页码" role="group">
      <Button ref={side === "front" ? activeSide : undefined} size="sm" variant={side === "front" ? "secondary" : "ghost"}
        aria-pressed={side === "front"} aria-controls={previewId} onClick={() => side !== "front" && readPage({ side: "front" })}>正面</Button>
      <Button ref={side === "back" ? activeSide : undefined} size="sm" variant={side === "back" ? "secondary" : "ghost"}
        aria-pressed={side === "back"} aria-controls={previewId} disabled={!hasBack}
        onClick={() => side !== "back" && readPage({ side: "back" })}>背面</Button>
    </div>
    {missingBack && <div className="teacher-scan-review-notice">
      <Badge variant="action-required">缺背面</Badge>
      <p>第 {sheet.batch} 批只收到了正面。补扫时核对背面的姓名和座号。</p>
      {stagedBack
        ? <Button size="sm" disabled={!backCanBeConfirmed} onClick={() => confirm("missing-back")}>确认背面并补齐</Button>
        : <Button size="sm" variant="outline" onClick={() => readPage({ side: "back", stagedBack: true })}>模拟补扫背面</Button>}
    </div>}
    {parseIssue && <div className="teacher-scan-review-notice">
      <Badge variant="review-recommended">第 8 题待核对</Badge>
      <p>正面第 8 题候选识别为 C。请按原卷圈选核对。</p>
      <div className="teacher-scan-review-controls">
        <Button size="sm" variant="outline" aria-controls={previewId} aria-pressed={showingQuestion}
          onClick={() => readPage({ side: "front", located: !showingQuestion })}>
          {showingQuestion ? "显示整页" : "定位第 8 题"}
        </Button>
        {showingQuestion && <Button size="sm" disabled={!questionCanBeConfirmed}
          onClick={() => confirm("parse-issue")}>确认原卷圈选 B</Button>}
      </div>
    </div>}
    {confirmation && <p className="teacher-scan-review-result" role="status"><FileCheck2 aria-hidden="true" />{confirmation}</p>}
    {evidenceState === "failed" && <div className="teacher-scan-review-notice">
      <p role="status">{side === "front" ? "正面" : "背面"}原卷图像读取失败</p>
      {source && <Button size="sm" variant="outline" onClick={() => {
        activeSide.current?.focus();
        readPage({});
      }}>重新读取原卷</Button>}
    </div>}
    <PaperStage edgeToEdge>
      <figure id={previewId} className="teacher-scan-paper" data-ole-context="paperForcedLight" data-question={showingQuestion || undefined}
        data-evidence-ready={evidenceState === "ready" || undefined} aria-busy={evidenceState === "loading"}>
        {evidenceState !== "failed" && <div className="teacher-scan-original">
          <img key={attempt} ref={original} src={source} width={originalWidth} height={originalHeight} decoding="async"
            alt={showingQuestion ? "第 8 题，点 P 在第二象限，原卷手写圈选 B。" : `${student.name}的答卷${sideName}`}
            onLoad={event => void readOriginal(event.currentTarget)} onError={event => finishReading(event.currentTarget, "failed")} />
        </div>}
        <figcaption>{caption}</figcaption>
      </figure>
    </PaperStage>
  </>;
}
