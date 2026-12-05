import { Alert, AlertDescription, AlertTitle, Button, PageStatePanel } from "@ole/ui";
import { CircleCheck } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

type ExportRecord = {
  id: string;
  status: "ready" | "failed" | "succeeded";
  attempts: number;
  failureReason?: string;
};

type ExportBatch = {
  phase: "idle" | "exporting" | "partial" | "retrying" | "complete";
  records: ExportRecord[];
  submittedIds: ReadonlySet<string>;
};

const firstFailureById: Partial<Record<string, string>> = {
  "EX-09": "导出服务繁忙",
  "EX-10": "文件生成超时",
  "EX-11": "答卷读取超时",
  "EX-12": "临时存储不可用",
};

const initialBatch: ExportBatch = {
  phase: "idle",
  records: Array.from({ length: 12 }, (_, index) => ({
    id: `EX-${String(index + 1).padStart(2, "0")}`,
    status: "ready",
    attempts: 0,
  })),
  submittedIds: new Set(),
};

function ExportRetryDemo() {
  const titleId = useId();
  const feedback = useRef<HTMLDivElement>(null);
  const [batch, setBatch] = useState(initialBatch);
  const { phase, records, submittedIds } = batch;
  const loading = phase === "exporting" || phase === "retrying";
  const failed = records.filter(({ status }) => status === "failed");
  const completed = records.filter(({ status }) => status === "succeeded").length;
  const completion = `已完成 ${completed}/${records.length} 份`;

  useEffect(() => {
    if (!loading) return;

    const timer = window.setTimeout(() => {
      setBatch((current) => {
        if (current !== batch) return current;

        const returned = current.records.map<ExportRecord>((record) => {
          if (!current.submittedIds.has(record.id)) return record;

          const failureReason = record.attempts === 1 ? firstFailureById[record.id] : undefined;
          return { ...record, status: failureReason ? "failed" : "succeeded", failureReason };
        });

        return {
          ...current,
          phase: returned.some(({ status }) => status === "failed") ? "partial" : "complete",
          records: returned,
        };
      });
    }, 700);

    return () => window.clearTimeout(timer);
  }, [batch, loading]);

  function submit(fromPhase: "idle" | "partial") {
    feedback.current?.focus({ preventScroll: true });
    setBatch((current) => {
      if (current.phase !== fromPhase) return current;

      const retrying = fromPhase === "partial";
      const eligible = retrying ? "failed" : "ready";
      const targets = new Set(current.records.filter(({ status }) => status === eligible).map(({ id }) => id));

      return {
        phase: retrying ? "retrying" : "exporting",
        submittedIds: targets,
        records: current.records.map((record) => targets.has(record.id)
          ? { ...record, attempts: record.attempts + 1 }
          : record),
      };
    });
  }

  return (
    <section aria-labelledby={titleId} data-stage-specimen="" data-visual-scope="component" data-export-retry-specimen=""
      data-export-phase={phase} data-export-request-ids={[...submittedIds].join(",")}
      data-export-attempts={JSON.stringify(Object.fromEntries(records.map(({ id, attempts }) => [id, attempts])))}
      className="mx-auto grid w-full min-w-0 max-w-xl gap-3">
      <header>
        <h3 id={titleId} className="text-ui-title font-semibold">答卷导出</h3>
        <p className="text-ui-meta text-muted-foreground">八年级数学 · 一次函数单元练习</p>
      </header>
      <div ref={feedback} tabIndex={-1} role="group" aria-label="答卷导出结果" className="grid min-w-0 gap-3">
        {phase === "idle" && <Button className="justify-self-start" type="button" onClick={() => submit("idle")}>
          批量导出 {records.length} 份
        </Button>}
        {loading && <PageStatePanel state="loading"
          title={phase === "exporting" ? "正在导出答卷" : `正在重试 ${failed.length} 份答卷`}
          description={<p className="tabular-nums">
            {phase === "exporting" ? `本批共 ${records.length} 份答卷。` : `${completion}。`}
          </p>} />}
        {phase === "partial" && <PageStatePanel state="partial-success" title="部分导出成功"
          description={
            <div className="grid min-w-0 gap-2">
              <p className="tabular-nums">{completion}，{failed.length} 份导出失败。</p>
              <ul aria-label="导出失败明细" className="divide-y divide-border border-y border-border">
                {failed.map(({ id, failureReason }) => (
                  <li key={id} data-export-failed-id={id}
                    className="flex min-h-9 flex-wrap items-center justify-between gap-x-4 py-1.5">
                    <span className="text-ui-body font-medium text-card-foreground tabular-nums">答卷 {id}</span>
                    <span className="text-ui-meta text-muted-foreground">{failureReason}</span>
                  </li>
                ))}
              </ul>
            </div>
          }
          onRetryFailed={() => submit("partial")} />}
        {phase === "complete" && (
          <Alert role="status" variant="success">
            <CircleCheck aria-hidden="true" />
            <AlertTitle>全部导出成功</AlertTitle>
            <AlertDescription className="tabular-nums">{completion}。</AlertDescription>
          </Alert>
        )}
      </div>
    </section>
  );
}

export default function ExportRetrySpecimen({ state }: { state: string }) {
  return state === "retry" ? <ExportRetryDemo /> : null;
}
