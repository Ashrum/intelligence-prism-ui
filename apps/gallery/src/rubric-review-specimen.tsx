import {
  Accordion, AccordionItem, AccordionPanel, AccordionTrigger, Badge, Button, Collapsible, CollapsiblePanel,
  CollapsibleTrigger, Field, FieldError, FieldLabel, Textarea,
} from "@ole/ui";
import { Check } from "@ole/ui/icons";
import { useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { answerReviewSamples, type AnswerReviewSubject } from "./answer-review-samples";
import {
  appendGradingChange, checkScore, gradingTime, gradingWithdrawal, newGradingDraft, ReviewScoreField,
  type GradingDraft, type GradingEvent, type GradingObject,
} from "./grading-review-shared";
import { renderChemistryText } from "./question-chemistry-text";
import "./rubric-review-specimen.css";

type RubricPoint = { id: string; label: string; maximum: number; suggested: number; basis: string };
type PointScores = Readonly<Record<string, number>>;
type RubricDraft = GradingDraft<Readonly<Record<string, string>>>;
type ReviewEvent = GradingEvent<PointScores>;
type ReviewState = { selected?: string; draft?: RubricDraft; history: ReviewEvent[] };

const rubricPoints: Readonly<Record<AnswerReviewSubject, readonly RubricPoint[]>> = {
  math: [
    { id: "base", label: "求底边长度", maximum: 2, suggested: 2, basis: "由 A、B 的横坐标得 AB = 6，给 2 分。" },
    { id: "height", label: "确定对应的高", maximum: 4, suggested: 4, basis: "说明 AB 平行于 x 轴，给 2 分。由 C 与 AB 的纵坐标差求得高为 4，再给 2 分。" },
    { id: "area", label: "面积计算与结论", maximum: 2, suggested: 2, basis: "将底和高代入三角形面积公式，并正确算出 S = ½ × 6 × 4 = 12，给 2 分。末步数值结论有误，此项给 0 分。" },
  ],
  chemistry: [
    { id: "observation", label: "记录实验现象", maximum: 2, suggested: 2, basis: "写出有白色沉淀产生，给 2 分。" },
    { id: "equation", label: "写出化学方程式", maximum: 3, suggested: 3, basis: "反应物和生成物正确给 1 分，配平给 1 分，标出沉淀给 1 分。Na₂CO₃ + CaCl₂ = CaCO₃↓ + 2NaCl。" },
    { id: "control", label: "设计对照并论证", maximum: 3, suggested: 3, basis: "两组碳酸钠溶液等量且同浓度，给 1 分。对照组改加等体积蒸馏水，给 1 分。说明对照组仍澄清而实验组产生白色沉淀，给 1 分。" },
  ],
};

export function createRubricReviewSession() {
  const snapshots: Record<AnswerReviewSubject, ReviewState> = {
    math: { selected: rubricPoints.math.at(-1)?.id, history: [] },
    chemistry: { selected: rubricPoints.chemistry.at(-1)?.id, history: [] },
  };
  const listeners = new Set<() => void>();

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    read(subject: AnswerReviewSubject) {
      return snapshots[subject];
    },
    update(subject: AnswerReviewSubject, workspace: ReviewState) {
      snapshots[subject] = workspace;
      listeners.forEach((listener) => listener());
    },
  };
}

export type RubricReviewSession = ReturnType<typeof createRubricReviewSession>;

export default function RubricReviewSpecimen({ state, session }: { state: string; session: RubricReviewSession }) {
  const subject = state === "chemistry" ? "chemistry" : "math";
  return <ReviewWorkspace key={subject} subject={subject} session={session} />;
}

const pointStep = 0.5;

function ReviewWorkspace({ subject, session }: { subject: AnswerReviewSubject; session: RubricReviewSession }) {
  const sample = answerReviewSamples[subject];
  const points = rubricPoints[subject];
  const read = () => session.read(subject);
  const { draft, selected, history } = useSyncExternalStore(session.subscribe, read);
  const [validate, setValidate] = useState(false);
  const [imageState, setImageState] = useState<"loading" | "ready" | "failed">("loading");
  const [imageAttempt, setImageAttempt] = useState(0);
  const questionHeading = useId();
  const inspectorHeading = useId();
  const scoreRef = useRef<HTMLInputElement>(null);
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const inspectorRef = useRef<HTMLHeadingElement>(null);
  const receiptRef = useRef<HTMLDivElement>(null);
  const invalidPointFocus = useRef(false);
  const lastEvent = history.at(-1);
  const previousEvent = useRef(lastEvent);
  const activeReceipt = lastEvent?.kind === "saved" ? lastEvent : undefined;
  const object: GradingObject = { id: `rubric-${subject}-${sample.number}`, version: "v1", label: `第 ${sample.number} 题 · 匿名作答` };
  const renderText = (value: string) => subject === "chemistry" ? renderChemistryText(value) : value;

  const maximumScore = points.reduce((sum, point) => sum + point.maximum, 0);
  const suggestedScore = points.reduce((sum, point) => sum + point.suggested, 0);
  const scores = points.map((point) => {
    const raw = draft?.score[point.id] ?? String(point.suggested);
    const result = checkScore(raw, point.maximum, pointStep);
    return { ...point, raw, value: "score" in result ? result.score : null, error: "error" in result ? result.error : undefined };
  });
  const invalidPoint = scores.find((point) => point.value === null);
  const hypotheticalScore = invalidPoint ? undefined : scores.reduce((sum, point) => sum + (point.value ?? 0), 0);
  const changedPoints = scores.flatMap((point) => {
    const value = activeReceipt?.points?.[point.id] ?? point.value;
    return value !== null && value !== point.suggested ? [{ id: point.id, label: point.label, before: point.suggested, after: value }] : [];
  });
  const reason = draft?.reason.trim() ?? "";

  useLayoutEffect(() => {
    if (invalidPointFocus.current && scoreRef.current) {
      scoreRef.current.focus();
      invalidPointFocus.current = false;
    }
  }, [selected]);

  useLayoutEffect(() => {
    if (lastEvent && lastEvent !== previousEvent.current) receiptRef.current?.focus();
    previousEvent.current = lastEvent;
  }, [lastEvent]);

  function changeScore(id: string, raw: string) {
    const current = read();
    const currentDraft = current.draft ?? newGradingDraft(current.history.length + 1, suggestedScore,
      Object.fromEntries(points.map(({ id, suggested }) => [id, String(suggested)])));
    session.update(subject, { ...current, draft: { ...currentDraft, score: { ...currentDraft.score, [id]: raw } } });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    setValidate(true);
    if (invalidPoint) {
      if (selected === invalidPoint.id) scoreRef.current?.focus();
      else {
        invalidPointFocus.current = true;
        session.update(subject, { ...read(), selected: invalidPoint.id });
      }
      return;
    }
    if (!reason) {
      reasonRef.current?.focus();
      return;
    }
    const current = read();
    if (!changedPoints.length || hypotheticalScore === undefined || current.draft !== draft) return;
    const pointScores = Object.fromEntries(scores.flatMap(({ id, value }) => value === null ? [] : [[id, value] as const]));
    session.update(subject, { selected, history: appendGradingChange(current.history, object, {
      kind: "saved", score: hypotheticalScore, originalScore: draft.originalScore, reason, points: pointScores,
    }) });
    setValidate(false);
  }

  function withdraw(receiptId: number) {
    const current = read();
    const change = gradingWithdrawal(current.history, object, receiptId);
    if (change) session.update(subject, { selected, history: appendGradingChange(current.history, object, change) });
  }

  return (
    <article lang="zh" className="rubric-review" data-stage-specimen="" data-rubric-review={subject} aria-labelledby={questionHeading}>
      <div className="rubric-review__layout">
        <section className="rubric-review__evidence">
          <p className="rubric-review__label">{sample.subject} · 第 {sample.number} 题</p>
          <h2 id={questionHeading} className="text-ui-title">{sample.title}</h2>
          <p className="text-read-body">{renderText(sample.prompt)}</p>
          <figure className="rubric-review__paper" data-ole-context="paperForcedLight" aria-busy={imageState === "loading"}>
            <figcaption>本题作答 <span>匿名合成裁片</span></figcaption>
            {imageState !== "failed" && <img key={imageAttempt} src={sample.wrong.image} alt={sample.wrong.lines.join("\n")}
              onLoad={() => setImageState("ready")} onError={() => setImageState("failed")} />}
          </figure>
          {imageState === "failed" && <div className="rubric-review__fallback">
            <p role="alert">作答裁片暂时无法显示，可展开下方的作答文字。</p>
            <Button type="button" size="sm" variant="outline" onClick={() => {
              setImageAttempt((value) => value + 1);
              setImageState("loading");
            }}>重新读取裁片</Button>
          </div>}
          <Collapsible>
            <CollapsibleTrigger render={<Button type="button" size="sm" variant="link" className="px-0" />}>作答文字</CollapsibleTrigger>
            <CollapsiblePanel>
              <div className="rubric-review__transcript text-read-body">
                {sample.wrong.lines.map((line) => <p key={line}>{renderText(line)}</p>)}
              </div>
            </CollapsiblePanel>
          </Collapsible>
        </section>

        <form noValidate onSubmit={save} className="rubric-review__inspector" aria-labelledby={inspectorHeading}>
          <h2 id={inspectorHeading} className="text-ui-title" ref={inspectorRef} tabIndex={-1}>评分点</h2>
          <div className="rubric-review__summary tabular-nums" aria-live="polite" aria-atomic="true">
            <dl>
              <div><dt>原总分 · AI 建议</dt><dd>{suggestedScore} <span>/ {maximumScore} 分</span></dd></div>
              <div><dt>{activeReceipt ? "已保存总分" : "拟给总分"}</dt>
                <dd>{activeReceipt?.score ?? hypotheticalScore ?? "—"} <span>/ {maximumScore} 分</span></dd></div>
            </dl>
            {invalidPoint ? <p>请核对「{invalidPoint.label}」的分值。</p>
              : changedPoints.length > 0 && <ul aria-label="影响总分的评分点">
                {changedPoints.map(({ id, label, before, after }) => (
                  <li key={id}>{label} <span>{before} → {after} 分</span></li>
                ))}
              </ul>}
          </div>

          <Accordion value={selected ? [selected] : []} onValueChange={([id]) => session.update(subject, { ...read(), selected: id })}>
            {scores.map((point) => (
              <AccordionItem key={point.id} value={point.id} className="border-border">
                <AccordionTrigger type="button" className="min-w-0 py-2.5">
                  <span className="rubric-review__point-row">
                    <span>{point.label}</span>
                    <span className="tabular-nums">{activeReceipt?.points?.[point.id] ?? point.value ?? "—"} / {point.maximum} 分</span>
                  </span>
                </AccordionTrigger>
                <AccordionPanel className="rubric-review__point-detail">
                  <p><strong>评分依据</strong> {renderText(point.basis)}</p>
                  <p className="tabular-nums">AI 建议 {point.suggested} / {point.maximum} 分</p>
                  {!activeReceipt && <ReviewScoreField label={`${point.label} · 拟给分`} inputRef={selected === point.id ? scoreRef : undefined}
                    value={point.raw} maximumScore={point.maximum} step={pointStep}
                    error={validate ? point.error : undefined} onChange={(raw) => changeScore(point.id, raw)} />}
                </AccordionPanel>
              </AccordionItem>
            ))}
          </Accordion>

          {draft && <div className="rubric-review__draft">
            <Field invalid={validate && !reason}>
              <FieldLabel>改判理由</FieldLabel>
              <Textarea ref={reasonRef} required size="sm" value={draft.reason} onChange={(event) => {
                const current = read();
                if (current.draft) session.update(subject, { ...current, draft: { ...current.draft, reason: event.target.value } });
              }} />
              {validate && !reason && <FieldError match role="alert">请输入改判理由。</FieldError>}
            </Field>
            <div className="rubric-review__actions">
              <Button type="submit" size="sm" disabled={!invalidPoint && changedPoints.length === 0}>保存改判</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => {
                session.update(subject, { selected, history: read().history });
                setValidate(false);
                (scoreRef.current ?? inspectorRef.current)?.focus();
              }}>取消草稿</Button>
            </div>
          </div>}

          {lastEvent && <div className="rubric-review__receipt" ref={receiptRef} tabIndex={-1} role="group" aria-label="改判回执">
            <p role="status">{lastEvent.kind === "saved"
              ? <Badge variant="human-verified"><Check />人工已核验 · 已保存改判</Badge>
              : "已撤回改判，原记录仍可查阅。"}</p>
            {activeReceipt && <>
              <p className="wrap-anywhere">改判理由：{activeReceipt.reason}</p>
              <Button type="button" size="sm" variant="destructive-outline" onClick={() => withdraw(activeReceipt.id)}>撤回改判</Button>
            </>}
            <Collapsible>
              <CollapsibleTrigger render={<Button type="button" size="sm" variant="link" className="px-0" />}>改判历史</CollapsibleTrigger>
              <CollapsiblePanel>
                <ol reversed className="rubric-review__history">
                  {[...history].reverse().map((entry) => (
                    <li key={entry.id} className="wrap-anywhere">
                      <p className="tabular-nums font-medium">{entry.kind === "saved" ? "改判记录" : "撤回记录"} {entry.id} · {entry.object.label} · {entry.object.version}</p>
                      <p>{entry.actor} · <time dateTime={entry.recordedAt}>{gradingTime.format(new Date(entry.recordedAt))}</time></p>
                      {entry.kind === "saved"
                        ? <>
                          <p className="tabular-nums">{entry.originalScore} → {entry.score} 分</p>
                          {points.map(({ id, label, suggested }) => {
                            const awarded = entry.points?.[id];
                            return awarded !== undefined && awarded !== suggested
                              ? <p key={id} className="tabular-nums">{label} {suggested} → {awarded} 分</p> : null;
                          })}
                          <p>{entry.reason}</p>
                        </>
                        : <p className="tabular-nums">恢复至 {entry.score} 分 · 原改判记录 {entry.previousId}</p>}
                    </li>
                  ))}
                </ol>
              </CollapsiblePanel>
            </Collapsible>
          </div>}
        </form>
      </div>
    </article>
  );
}
