import { Badge, Button, PaperStage } from "@ole/ui";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { scanImage, seat, type ScanStudent } from "./teacher-scan-media";
import type { ScanSheet } from "./teacher-scan-model";
import "./scan-task-review.css";

type ReviewIssue = "missing-back" | "parse-issue";
type EvidenceState = "loading" | "ready" | "failed";
const originalWidth = 1240;
const originalHeight = 1754;

type ScanTaskReviewProps = {
  student: ScanStudent;
  sheet: ScanSheet;
  issue: ReviewIssue;
  onVerify: (issue: ReviewIssue) => void;
  onClose: () => void;
};

export function ScanTaskReview(props: ScanTaskReviewProps) {
  return <ReviewPanel key={`${props.student.id}:${props.sheet.batch}:${props.issue}`} {...props} />;
}

function ReviewPanel({ student, sheet, issue, onVerify, onClose }: ScanTaskReviewProps) {
  const [stagedBack, setStagedBack] = useState(false);
  const [reading, setReading] = useState<EvidenceState>("loading");
  const [attempt, setAttempt] = useState(0);
  const titleId = useId();
  const title = useRef<HTMLHeadingElement>(null);
  const caption = useRef<HTMLElement>(null);
  const original = useRef<HTMLImageElement>(null);
  const confirmedHere = useRef(false);
  const missingBack = issue === "missing-back";
  const complete = missingBack ? sheet.receipt === "complete" : sheet.parse === "ready";
  const side = stagedBack ? "back" : "front";
  const evidence = missingBack ? side : "question";
  const source = scanImage(student, side);
  const evidenceState = source ? reading : "failed";
  const name = `${seat(student.id)} ${student.name}`;
  const issueName = missingBack ? "缺背面" : "第 8 题待核对";
  const questionCaption = evidenceState === "ready" ? "P1 · 第 8 题 · 原卷圈选 B" : "P1 · 第 8 题";
  const evidenceCaption = missingBack ? (stagedBack ? "P2 · 补扫背面" : "P1 · 已收正面") : questionCaption;
  const confirmLabel = missingBack ? "确认背面并补齐" : "确认原卷圈选 B";

  useLayoutEffect(() => { title.current?.focus(); }, []);

  useLayoutEffect(() => {
    if (stagedBack && !complete) caption.current?.focus();
    if (complete && confirmedHere.current) title.current?.focus();
  }, [complete, stagedBack]);

  async function readOriginal(image: HTMLImageElement) {
    let next: EvidenceState = "failed";
    try {
      await image.decode();
      if (image.complete && image.naturalWidth === originalWidth && image.naturalHeight === originalHeight) next = "ready";
    } catch {
      // The image can load successfully but still fail to decode.
    }
    if (original.current === image) {
      setReading(current => current === "loading" ? next : current);
    }
  }

  function beginBackScan() {
    original.current = null;
    setReading("loading");
    setStagedBack(true);
  }

  function retryOriginal() {
    original.current = null;
    setReading("loading");
    setAttempt(previous => previous + 1);
    caption.current?.focus();
  }

  function confirm() {
    if (evidenceState !== "ready" || (missingBack && !stagedBack) || complete) return;
    confirmedHere.current = true;
    onVerify(issue);
  }

  return <section className="scan-task-review" aria-labelledby={titleId} data-scan-task-review
    data-review-issue={issue} data-review-complete={complete || undefined}
    onKeyDown={event => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }}>
    <div className="scan-task-review-body">
      <header className="scan-task-review-header">
        <h3 ref={title} tabIndex={-1} id={titleId}>{complete ? name : `${name} · ${issueName}`}</h3>
        <Button size="sm" variant="ghost" onClick={onClose}>{complete ? "关闭" : "收起"}</Button>
      </header>
      {complete ? <div className="scan-task-review-result" role="status">
        <Badge variant="human-verified">已处理</Badge>
        <p>{missingBack ? "背面已补齐，进入解析。" : "第 8 题已按原卷更正为 B，答卷可批。"}</p>
      </div> : <>
        <div className="scan-task-review-evidence">
          <PaperStage edgeToEdge>
            <figure className="scan-task-review-paper" data-ole-context="paperForcedLight"
              data-review-evidence={evidence} data-evidence-ready={evidenceState === "ready" || undefined}
              aria-busy={evidenceState === "loading"}>
              <div className="scan-task-review-crop">
                {evidenceState !== "failed" && <img key={`${side}:${attempt}`} ref={original} src={source}
                  width={originalWidth} height={originalHeight} decoding="async"
                  alt={missingBack ? `${name}的答卷${stagedBack ? "背面" : "正面"}卷首` : "第 8 题原卷，学生圈选 B（第二象限）。"}
                  onLoad={event => void readOriginal(event.currentTarget)}
                  onError={event => {
                    if (original.current === event.currentTarget) setReading("failed");
                  }} />}
                {evidenceState === "loading" && <p>正在读取原卷…</p>}
                {evidenceState === "failed" && <p role="status">原卷图像读取失败</p>}
              </div>
              <figcaption ref={caption} tabIndex={-1}>{evidenceCaption}</figcaption>
            </figure>
          </PaperStage>
        </div>
        <div className="scan-task-review-decision">
          {missingBack
            ? <p>{stagedBack ? "核对背面的姓名与座号，确认后进入解析。" : `第 ${sheet.batch} 批只收到了正面。补扫后请核对背面的姓名与座号。`}</p>
            : <p>识别候选为 <strong>C</strong>。请核对原卷圈选的选项。</p>}
          <div className="scan-task-review-actions">
            {missingBack && !stagedBack
              ? <Button size="sm" variant="outline" onClick={beginBackScan}>模拟补扫背面</Button>
              : <Button size="sm" onClick={confirm} disabled={evidenceState !== "ready"}>{confirmLabel}</Button>}
            {evidenceState === "failed" && source && <Button size="sm" variant="outline" onClick={retryOriginal}>重新读取原卷</Button>}
          </div>
        </div>
      </>}
    </div>
  </section>;
}
