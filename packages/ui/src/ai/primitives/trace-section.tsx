"use client";

import { TraceFrame, type TraceProps } from "./trace-frame.js";

/** Compact rail shared by Queue, Plan and Task. */
export function TraceSection(props: TraceProps) {
  return <TraceFrame compact defaultOpen {...props} />;
}
