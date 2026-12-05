"use client";

import type { ComponentProps } from "react";
import { cn } from "../../cn.js";
import { Empty } from "../../coss/empty.js";
import {
  MessageScrollerEndButton, MessageScrollerWithSlots,
  type MessageScrollerEndButtonProps, type MessageScrollerProps, type MessageScrollerRow,
  type MessageScrollerSlots,
} from "../message-scroller.js";

export type AgentThreadProps = ComponentProps<"div">;
export type AgentThreadEmptyProps = ComponentProps<typeof Empty>;
export type AgentThreadScrollButtonProps = MessageScrollerEndButtonProps;
export type AgentThreadViewportProps<Row extends MessageScrollerRow> =
  MessageScrollerProps<Row> & MessageScrollerSlots;

function Thread({ className, ...props }: AgentThreadProps) {
  return <div data-slot="ai-thread" className={cn("flex size-full min-h-0 min-w-0 flex-col", className)} {...props} />;
}

function ThreadViewport<Row extends MessageScrollerRow>(props: AgentThreadViewportProps<Row>) {
  return <MessageScrollerWithSlots {...props} />;
}

function ThreadEmpty(props: AgentThreadEmptyProps) {
  return <Empty data-slot="ai-thread-empty" {...props} />;
}

export const AgentThread = Object.assign(Thread, {
  Viewport: ThreadViewport,
  Empty: ThreadEmpty,
  ScrollButton: MessageScrollerEndButton,
});
