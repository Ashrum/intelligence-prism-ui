import { useId, useRef, useState } from "react";
import {
  ExamWizardPreset, type ExamWizardCreateResult, type ExamWizardOperation, type ExamWizardValues,
} from "@ole/subject-tools";
import { Badge, Button } from "@ole/ui";
import "./b-stage-exam.css";

const subjects = [
  { id: "math", label: "数学" },
  { id: "chinese", label: "语文" },
  { id: "english", label: "英语" },
  { id: "physics", label: "物理" },
];
const classes = [
  { id: "g9-1", label: "九年级（1）班", studentCount: 44 },
  { id: "g9-2", label: "九年级（2）班", studentCount: 42 },
  { id: "g9-3", label: "九年级（3）班", studentCount: 45 },
];
const draft: ExamWizardValues = {
  name: "九年级数学单元测验",
  subjectId: "math",
  date: new Date(2026, 11, 10),
  classIds: ["g9-1", "g9-2"],
  durationMinutes: 90,
};
const receipt = { id: "EX-202612-084" };
const createdDraft = { ...draft, classIds: classes.map(({ id }) => id) };

function localDateKey(date: Date | undefined) {
  if (!date) return "";
  return [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function snapshotDraft(values: ExamWizardValues): ExamWizardValues {
  return { ...values, classIds: [...values.classIds], date: values.date && new Date(values.date.getTime()) };
}

function sameDraft(left: ExamWizardValues, right: ExamWizardValues) {
  return left.name === right.name
    && left.subjectId === right.subjectId
    && localDateKey(left.date) === localDateKey(right.date)
    && left.durationMinutes === right.durationMinutes
    && left.classIds.length === right.classIds.length
    && left.classIds.every((id) => right.classIds.includes(id));
}

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, ms);
    function abort() {
      window.clearTimeout(timer);
      reject(signal.reason);
    }
    signal.addEventListener("abort", abort, { once: true });
  });
}

export default function ExamStage({ state, onRestart }: { state: string; onRestart: () => void }) {
  const id = useId();
  const accepted = useRef(new Map<string, ExamWizardValues>());
  const unreceived = useRef<ExamWizardOperation | null>(null);
  const [createCount, setCreateCount] = useState(0);
  const [saveCount, setSaveCount] = useState(0);
  const [draftValues, setDraftValues] = useState(draft);
  const [savedDraft, setSavedDraft] = useState<ExamWizardValues>();
  const [receiptValues, setReceiptValues] = useState<ExamWizardValues | null>(state === "created" ? createdDraft : null);
  const receiptClasses = receiptValues ? classes.filter(({ id }) => receiptValues.classIds.includes(id)) : [];
  const matchesBaseline = sameDraft(draftValues, savedDraft ?? draft);
  const draftSaved = !receiptValues && !!savedDraft && matchesBaseline;
  const draftChanged = !receiptValues && !matchesBaseline;

  function showReceipt(values: ExamWizardValues): ExamWizardCreateResult {
    setReceiptValues(values);
    return { status: "accepted", receipt };
  }

  async function create(operation: ExamWizardOperation, signal: AbortSignal): Promise<ExamWizardCreateResult> {
    setCreateCount((count) => count + 1);
    const original = accepted.current.get(operation.operationId);
    if (original) return showReceipt(original);
    await wait(260, signal);
    if (signal.aborted) return { status: "unknown" };
    if (state === "confirm" && !unreceived.current) {
      unreceived.current = operation;
      return { status: "unknown" };
    }
    if (unreceived.current && JSON.stringify(unreceived.current) !== JSON.stringify(operation)) {
      return { status: "rejected", message: "重试必须保留原单号与原考试草稿" };
    }
    const snapshot = snapshotDraft(operation.values);
    accepted.current.set(operation.operationId, snapshot);
    return showReceipt(snapshot);
  }

  return (
    <section className="b-stage-exam" data-stage-specimen=""
      aria-label="创建考试示例" data-exam-create-count={createCount} data-exam-save-count={saveCount}>
      <header className="b-stage-exam-head">
        <h3 className="b-stage-exam-title">创建考试</h3>
        <h3 className="b-stage-exam-receipt-title">考试创建回执</h3>
        <Badge role="status" variant={draftSaved ? "success" : "secondary"} className="b-stage-exam-badge"
          data-draft-saved={draftSaved || undefined}>
          {draftSaved ? "草稿已保存" : draftChanged ? "有未保存更改" : "模拟业务流程"}
        </Badge>
      </header>
      <ExamWizardPreset
        subjects={subjects}
        classes={classes}
        defaultValues={draft}
        defaultStep={state === "confirm" ? "confirm" : "info"}
        initialReceipt={state === "created" ? receipt : undefined}
        operationId={id}
        validateStep={async (_step, _values, { signal }) => { await wait(220, signal); return true as const; }}
        onValuesChange={setDraftValues}
        onSaveDraft={async (values, { signal }) => {
          const snapshot = snapshotDraft(values);
          setSaveCount((count) => count + 1);
          await wait(300, signal);
          if (!signal.aborted) setSavedDraft(snapshot);
        }}
        onCreate={(operation, { signal }) => create(operation, signal)}
        onLookup={(operation) => {
          const original = accepted.current.get(operation.operationId);
          return original ? showReceipt(original) : { status: "unreceived" };
        }}
      />
      {receiptValues && <div className="b-stage-exam-receipt-details">
        <dl className="b-stage-exam-summary" aria-label="考试摘要">
          <dt>考试名称</dt><dd>{receiptValues.name}</dd>
          <dt>学科与日期</dt>
          <dd>{subjects.find(({ id }) => id === receiptValues.subjectId)?.label} · <span className="tabular-nums">{localDateKey(receiptValues.date)}</span></dd>
          <dt>参考班级</dt>
          <dd className="flex flex-wrap gap-1.5">
            {receiptClasses.map(({ id, label }) => <Badge key={id} variant="secondary">{label}</Badge>)}
            <Badge variant="info" className="tabular-nums">
              预计 {receiptClasses.reduce((total, { studentCount }) => total + studentCount, 0)} 人
            </Badge>
          </dd>
          <dt>考试时长</dt><dd className="tabular-nums">{receiptValues.durationMinutes} 分钟</dd>
        </dl>
        <div className="b-stage-exam-restart">
          <Button variant="outline" onClick={onRestart}>重新演示</Button>
        </div>
      </div>}
    </section>
  );
}
