import { Badge, Button, PageHeader, PrismRulerShell } from "@ole/ui";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { useId, useState, useSyncExternalStore, type MouseEvent } from "react";
import { stageOptions, stageOptionsUrl } from "./b-stage-routes";
import { galleryLocationChange, galleryLocationHref, subscribeToGalleryLocation } from "./gallery-routes";
import "./ruler-specimen.css";

const gradingTasks = [
  {
    id: "linear-functions",
    name: "一次函数单元练习",
    group: "八年级（2）班",
    submissions: 36,
    graded: 30,
    issue: "第 6 题有 4 份答卷的图像标注需确认。第 8 题有 2 份答卷的给分需复核。",
  },
  {
    id: "triangle-proofs",
    name: "三角形证明周练",
    group: "八年级（1）班",
    submissions: 40,
    graded: 40,
    issue: "第 5 题的证明步骤已核对，40 份批阅结果已保存。",
  },
  {
    id: "midterm-review",
    name: "期中综合训练",
    group: "八年级（3）班",
    submissions: 42,
    graded: 39,
    issue: "第 12 题有 3 份答卷的辅助线画法需人工确认。",
  },
] as const;

type GradingTask = (typeof gradingTasks)[number];
type RulerPreset = "compare" | "list" | "detail";

function GradingStatus({ task }: { task: GradingTask }) {
  const remaining = task.submissions - task.graded;
  return <Badge variant={remaining ? "warning" : "success"}>{remaining ? `${remaining} 份待复核` : "已完成"}</Badge>;
}

function ReviewSummary({ task }: { task: GradingTask }) {
  const [showNotes, setShowNotes] = useState(false);
  const noteId = useId();
  const remaining = task.submissions - task.graded;

  return (
    <div className="grid min-w-0 gap-3 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-ui-body text-muted-foreground">{task.group}</p>
        <GradingStatus task={task} />
      </div>
      <dl className="grid grid-cols-3 gap-2 border-y border-border py-3">
        {[
          { label: "已交卷", count: task.submissions },
          { label: "已批阅", count: task.graded },
          { label: "待复核", count: remaining },
        ].map(({ label, count }) => (
          <div key={label} className="grid min-w-0 gap-1">
            <dt className="text-ui-meta text-muted-foreground">{label}</dt>
            <dd className="text-item-title font-semibold tabular-nums">{count}</dd>
          </div>
        ))}
      </dl>
      <Button size="sm" variant="outline" className="justify-self-start"
        aria-expanded={showNotes} aria-controls={noteId} onClick={() => setShowNotes((open) => !open)}>
        {showNotes ? "收起复核记录" : "查看复核记录"}
      </Button>
      <p id={noteId} hidden={!showNotes} className="wrap-anywhere text-ui-body">{task.issue}</p>
    </div>
  );
}

function selectInPlace(event: MouseEvent<HTMLAnchorElement>) {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  event.preventDefault();
  const href = event.currentTarget.href;
  if (href === window.location.href) return;
  window.history.pushState(window.history.state, "", href);
  window.dispatchEvent(new CustomEvent(galleryLocationChange, { detail: { focusOwner: "stage" } }));
}

export default function RulerSpecimen({ state }: { state: string }) {
  const href = useSyncExternalStore(subscribeToGalleryLocation, galleryLocationHref);
  const current = new URL(href);
  const preset = state === "list" || state === "detail" ? state : "compare";
  const task = gradingTasks.find(({ id }) => id === current.searchParams.get("ruler-task")) ?? gradingTasks[0];
  const comparing = preset === "compare";

  function sceneHref(next: RulerPreset, nextTask = task.id) {
    const target = next === preset ? new URL(current) : stageOptionsUrl(current, "ruler", {
      ...stageOptions("ruler", current),
      state: next,
    });
    target.searchParams.set("ruler-task", nextTask);
    return target.href;
  }

  return (
    <section aria-label="批阅工作台内容区标尺" data-stage-specimen="" data-ruler-specimen={preset}
      className="ruler-specimen mx-auto w-full min-w-0">
      <div className="ruler-specimen-pages grid min-w-0 items-start gap-4" data-compare={comparing || undefined}>
        {preset !== "detail" && (
          <article aria-label="一级批阅任务列表" data-ruler-level="list" className="ruler-specimen-page">
            <PageHeader title="批阅任务" controls={comparing && (
              <Button size="sm" variant="outline" render={<a href={sceneHref("list")} />}>放大列表</Button>
            )} />
            <PrismRulerShell appearance="paper" maxWidth="none" aria-label="批阅任务标尺" data-ruler-paper="list">
              <ul aria-label="试卷任务" className="grid min-w-0 divide-y divide-border px-1 py-1">
                {gradingTasks.map((entry) => {
                  const selected = entry.id === task.id;
                  return (
                    <li key={entry.id} className="min-w-0 p-1">
                      <Button
                        size="sm"
                        variant={selected ? "secondary" : "ghost"}
                        aria-current={selected ? "true" : undefined}
                        className="h-auto w-full min-w-0 flex-wrap justify-start gap-x-2 gap-y-1 whitespace-normal py-2 text-start"
                        render={<a href={sceneHref(comparing ? "compare" : "detail", entry.id)}
                          onClick={comparing ? selectInPlace : undefined} />}
                        data-ruler-task={entry.id}
                      >
                        <span className="grid min-w-0 flex-1 basis-28">
                          <span className="wrap-anywhere font-semibold">{entry.name}</span>
                          <span className="text-ui-meta text-muted-foreground">{entry.group} · {entry.submissions} 份</span>
                        </span>
                        <span className="ms-auto flex shrink-0 items-center gap-2">
                          <GradingStatus task={entry} />
                          <ChevronRight aria-hidden="true" />
                        </span>
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </PrismRulerShell>
          </article>
        )}
        {preset !== "list" && (
          <article aria-label="二级批阅任务详情" data-ruler-level="detail" data-selected-task={task.id} className="ruler-specimen-page">
            <PageHeader
              title={task.name}
              back={comparing ? undefined : (
                <Button size="icon-sm" variant="ghost" aria-label="返回批阅任务"
                  render={<a href={sceneHref("list")} />}><ArrowLeft aria-hidden="true" /></Button>
              )}
              controls={comparing && (
                <Button size="sm" variant="outline" render={<a href={sceneHref("detail")} />}>放大详情</Button>
              )}
            />
            <PrismRulerShell appearance="paper" maxWidth="none" aria-label="批阅详情标尺" data-ruler-paper="detail">
              <ReviewSummary key={task.id} task={task} />
            </PrismRulerShell>
          </article>
        )}
      </div>
      {comparing && <p role="status" className="sr-only">当前详情 · {task.name}</p>}
    </section>
  );
}
