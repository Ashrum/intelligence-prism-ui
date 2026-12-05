import { useId, useRef, useState } from "react";
import {
  ExamWizardPreset, type ExamWizardCreateResult, type ExamWizardOperation,
} from "@ole/subject-tools";
import { Badge } from "@ole/ui";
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
const draft = {
  name: "九年级数学单元测验",
  subjectId: "math",
  date: new Date(2026, 11, 10),
  classIds: ["g9-1", "g9-2"],
  durationMinutes: 90,
};
const receipt = { id: "EX-202612-084" };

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

export default function ExamStage({ state }: { state: string }) {
  const id = useId();
  const accepted = useRef(new Map<string, ExamWizardCreateResult>());
  const unreceived = useRef<ExamWizardOperation | null>(null);
  const [createCount, setCreateCount] = useState(0);
  const [saveCount, setSaveCount] = useState(0);
  async function create(operation: ExamWizardOperation, signal: AbortSignal): Promise<ExamWizardCreateResult> {
    setCreateCount((count) => count + 1);
    const original = accepted.current.get(operation.operationId);
    if (original) return original;
    await wait(260, signal);
    if (state === "confirm" && !unreceived.current) {
      unreceived.current = operation;
      return { status: "unknown" };
    }
    if (unreceived.current && JSON.stringify(unreceived.current) !== JSON.stringify(operation)) {
      return { status: "rejected", message: "重试必须保留原单号与原考试草稿" };
    }
    const result = { status: "accepted", receipt } as const;
    accepted.current.set(operation.operationId, result);
    return result;
  }

  return (
    <section className="b-stage-exam" data-stage-specimen=""
      aria-label="创建考试示例" data-exam-create-count={createCount} data-exam-save-count={saveCount}>
      <header className="b-stage-exam-head">
        <h3 className="b-stage-exam-title">创建考试</h3>
        <h3 className="b-stage-exam-receipt-title">考试创建回执</h3>
        <Badge variant="secondary" className="b-stage-exam-badge">模拟业务流程</Badge>
      </header>
      <ExamWizardPreset
        subjects={subjects}
        classes={classes}
        defaultValues={draft}
        defaultStep={state === "confirm" ? "confirm" : "info"}
        initialReceipt={state === "created" ? receipt : undefined}
        operationId={id}
        validateStep={async (_step, _values, { signal }) => { await wait(220, signal); return true as const; }}
        onSaveDraft={async (_values, { signal }) => {
          setSaveCount((count) => count + 1);
          await wait(300, signal);
        }}
        onCreate={(operation, { signal }) => create(operation, signal)}
        onLookup={(operation) => accepted.current.get(operation.operationId) ?? { status: "unreceived" }}
      />
    </section>
  );
}
