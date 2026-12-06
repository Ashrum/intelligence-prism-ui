import {
  Badge, Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
  Button, PrismRulerShell, TopBar,
} from "@ole/ui";
import { ArrowLeft, BookOpen, ChevronRight, ClipboardCheck, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useId, useState, useSyncExternalStore } from "react";
import { stageOptions, stageOptionsUrl } from "./b-stage-routes";
import { galleryLocationChange, galleryLocationHref, specimenHref, subscribeToGalleryLocation } from "./gallery-routes";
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
    <div data-workbench-ruler-body="" className="grid min-w-0 gap-3 p-3 sm:p-4">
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

export default function RulerSpecimen({ state }: { state: string }) {
  const href = useSyncExternalStore(subscribeToGalleryLocation, galleryLocationHref);
  const current = new URL(href);
  const preset = state === "list" || state === "detail" ? state : "compare";
  const task = gradingTasks.find(({ id }) => id === current.searchParams.get("ruler-task")) ?? gradingTasks[0];
  const detail = preset === "detail";
  const l2Expanded = current.searchParams.get("ruler-nav") !== "collapsed";
  const navigationId = useId();

  function sceneHref(next: RulerPreset, nextTask = task.id) {
    const target = next === preset ? new URL(current) : stageOptionsUrl(current, "ruler", {
      ...stageOptions("ruler", current),
      state: next,
    });
    target.searchParams.set("ruler-task", nextTask);
    return target.href;
  }

  function toggleNavigation() {
    const next = new URL(window.location.href);
    if (l2Expanded) next.searchParams.set("ruler-nav", "collapsed");
    else next.searchParams.delete("ruler-nav");
    window.history.replaceState(window.history.state, "", next);
    window.dispatchEvent(new CustomEvent(galleryLocationChange, { detail: { focusOwner: "control" } }));
  }

  const sidebarAction = l2Expanded ? "收起二级导航" : "展开二级导航";

  return (
    <section aria-label="批阅工作台内容区标尺" data-stage-specimen="" data-ruler-specimen={preset}
      className="ruler-specimen mx-auto w-full min-w-0">
      <div className="ruler-workbench" data-ruler-workbench="" data-l2-expanded={l2Expanded}>
        <nav aria-label="一级导航" data-ruler-l1="">
          <Button size="icon-sm" variant="ghost" aria-label="教学资源" title="教学资源"
            render={<a href={specimenHref("navigation", "?state=workbench")} />}>
            <BookOpen aria-hidden="true" />
          </Button>
          <Button size="icon-sm" variant="secondary" aria-current="location" aria-label="智能批阅" title="智能批阅"
            render={<a href={sceneHref("compare")} />}>
            <ClipboardCheck aria-hidden="true" />
          </Button>
        </nav>
        <nav id={navigationId} aria-label="二级导航" data-ruler-l2="" hidden={!l2Expanded}>
          <p className="ruler-navigation-heading text-ui-meta font-semibold text-muted-foreground">智能批阅</p>
          <Button size="sm" variant={detail ? "ghost" : "secondary"} aria-current={!detail ? "page" : undefined}
            className="justify-start" render={<a href={sceneHref("list")} />}>批阅任务</Button>
          <Button size="sm" variant={detail ? "secondary" : "ghost"} aria-current={detail ? "page" : undefined}
            className="justify-start" render={<a href={sceneHref("detail")} />}>任务详情</Button>
        </nav>
        <TopBar context={
          <Breadcrumb aria-label="批阅任务路径">
            <BreadcrumbList>
              <BreadcrumbItem><BreadcrumbLink href={sceneHref("compare")}>智能批阅</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>{detail ? "任务详情" : "批阅任务"}</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        } actions={
          <Button variant="ghost" size="icon-sm" aria-expanded={l2Expanded} aria-controls={navigationId}
            aria-label={sidebarAction} title={sidebarAction} onClick={toggleNavigation}>
            {l2Expanded ? <PanelLeftClose aria-hidden="true" /> : <PanelLeftOpen aria-hidden="true" />}
          </Button>
        } />
        <div className="ruler-workbench-viewport">
          <section aria-label={detail ? "二级批阅任务详情" : "一级批阅任务列表"}
            data-ruler-level={detail ? "detail" : "list"} data-selected-task={detail ? task.id : undefined}
            className="ruler-workbench-content">
            <header className="flex min-w-0 items-center gap-2">
              {detail && (
                <Button size="icon-sm" variant="ghost" aria-label="返回批阅任务"
                  render={<a href={sceneHref("list")} />}><ArrowLeft aria-hidden="true" /></Button>
              )}
              <h3 className="min-w-0 wrap-anywhere text-ui-title font-semibold">{detail ? task.name : "批阅任务"}</h3>
            </header>
            <PrismRulerShell appearance="paper" maxWidth="none" className="w-full" data-workbench-content-ruler="">
              {detail ? <ReviewSummary key={task.id} task={task} /> : (
                <ul aria-label="试卷任务" data-workbench-ruler-body="" className="grid min-w-0 divide-y divide-border p-3 sm:p-4">
                  {gradingTasks.map((entry) => (
                    <li key={entry.id} className="min-w-0 py-1">
                      <Button
                        size="sm"
                        variant={entry.id === task.id ? "secondary" : "ghost"}
                        aria-current={entry.id === task.id || undefined}
                        className="h-auto w-full min-w-0 flex-wrap justify-start gap-x-2 gap-y-1 whitespace-normal py-2 text-start"
                        render={<a href={sceneHref("detail", entry.id)} />}
                        data-ruler-task={entry.id}
                        data-selected-task={entry.id === task.id || undefined}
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
                  ))}
                </ul>
              )}
            </PrismRulerShell>
          </section>
        </div>
      </div>
    </section>
  );
}
