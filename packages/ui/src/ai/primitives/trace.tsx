"use client";

import { isValidElement } from "react";
import { AiMotionMatrix } from "./ai-motion-matrix.js";
import { TraceScrollport } from "./trace-scrollport.js";
import { hasDetails, TraceFrame, type TraceProps } from "./trace-frame.js";

export function Trace(props: TraceProps) {
  const { children, icon, containDetails, streaming } = props;
  return <TraceFrame {...props} passiveIcon={isValidElement(icon) && icon.type === AiMotionMatrix}>
    {containDetails && hasDetails(children) ? <TraceScrollport streaming={!!streaming}>{children}</TraceScrollport> : children}
  </TraceFrame>;
}
