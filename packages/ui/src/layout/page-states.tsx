"use client";

import { CircleAlert, Inbox, ListFilter, LockKeyhole, TriangleAlert } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Button } from "../coss/button.js";
import { Spinner } from "../coss/spinner.js";

type StateContent = { title?: string; description?: ReactNode };
export type PageStatePanelProps = StateContent & (
  | { state: "loading" | "forbidden" | "empty" }
  | { state: "error"; onRetry: () => void }
  | { state: "no-results"; onReset: () => void }
  | { state: "partial-success"; onRetryFailed: () => void }
);

const titles = {
  loading: "正在加载",
  error: "加载失败",
  forbidden: "无权限",
  empty: "无数据",
  "no-results": "筛选无结果",
  "partial-success": "部分成功",
} as const;

const icons = {
  error: CircleAlert,
  forbidden: LockKeyhole,
  empty: Inbox,
  "no-results": ListFilter,
  "partial-success": TriangleAlert,
} as const;

export function PageStatePanel(props: PageStatePanelProps) {
  const { state, title = titles[state], description } = props;
  const Icon = state === "loading" ? Spinner : icons[state];
  const id = useId();
  const action = state === "error" ? { label: "重试", run: props.onRetry }
    : state === "no-results" ? { label: "重置筛选", run: props.onReset }
    : state === "partial-success" ? { label: "重试失败项", run: props.onRetryFailed } : undefined;

  return (
    <section data-slot="workbench-page-state" data-state={state} aria-labelledby={id}>
      <div role={state === "error" ? "alert" : "status"}>
        <h2 id={id} data-slot="workbench-page-state-title">
          <Icon aria-hidden="true" />
          {title}
        </h2>
        {description != null && <div data-slot="workbench-page-state-description">{description}</div>}
      </div>
      {action && <Button variant="outline" data-slot="workbench-action" onClick={action.run}>{action.label}</Button>}
    </section>
  );
}
