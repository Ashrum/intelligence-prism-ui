"use client";

import { readable, type ProjectionAccess } from "./access.js";
import type { PlanStep } from "./plan.js";
import { StepRow } from "./step-row.js";
import { TraceSection } from "./trace-section.js";

export interface TodoQueueProps extends ProjectionAccess {
  items: readonly PlanStep[];
}

/** Read-only work projection, never a send queue. */
export function TodoQueue({ items, ...access }: TodoQueueProps) {
  if (!readable(access)) return null;
  return <div key={access.scopeKey} data-slot="ai-todo-queue" className="grid min-w-0 gap-2">
    {[false, true].map(done => {
      const group = items.filter(item => (item.status === "done") === done);
      return <TraceSection key={String(done)} title={done ? "已完成" : "待办"} summary={group.length}>
        {group.length > 0 && <ul className="grid list-none gap-2">
          {group.map(item => <StepRow key={item.id} status={item.status} current={item.status === "running"}>
            {item.title}
            {item.description != null && <div className="text-ui-hint text-muted-foreground">{item.description}</div>}
          </StepRow>)}
        </ul>}
      </TraceSection>;
    })}
  </div>;
}
