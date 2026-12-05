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
  MessageScrollerProps<Row> & MessageScrollerSlots & { variant?: "conversation" | "fill" };

function Thread({ className, ...props }: AgentThreadProps) {
  return <div data-slot="ai-thread" className={cn("flex w-full min-h-0 min-w-0 flex-col", className)} {...props} />;
}

function ThreadViewport<Row extends MessageScrollerRow>({
  variant = "conversation", ...props
}: AgentThreadViewportProps<Row>) {
  return <MessageScrollerWithSlots {...props} layout={variant} thinScrollbar />;
}

function ThreadEmpty({ className, ...props }: AgentThreadEmptyProps) {
  return <Empty data-slot="ai-thread-empty" className={cn("py-4 md:py-4", className)} {...props} />;
}

export const AgentThread = Object.assign(Thread, {
  Viewport: ThreadViewport,
  Empty: ThreadEmpty,
  ScrollButton: MessageScrollerEndButton,
});
