import { useLayoutEffect, useRef, type ReactNode, type Ref } from "react";
import { TaskStateRenderer, type ChipSize, type TaskState } from "./task-state-renderer.js";
import { chipStates, taskRenderSide } from "./task-state-visual.js";

export type AiTaskStateChipState = TaskState;

export interface AiTaskStateChipProps {
  state: AiTaskStateChipState;
  label: string;
  size?: "sm" | "md";
  tone?: "default" | "subtle";
  presentation?: "chip" | "activity";
  detail?: ReactNode;
  motion?: "auto" | "static";
  announcement?: "off" | "polite";
  className?: string;
  ref?: Ref<HTMLSpanElement>;
}

const diagnosed = new Set<string>();
declare const process: { env: { NODE_ENV?: string } } | undefined;

export function AiTaskStateChip(props: AiTaskStateChipProps) {
  const state = chipStates.includes(props.state) ? props.state : undefined;
  const label = typeof props.label === "string" && props.label.trim() ? props.label : undefined;
  const size: ChipSize = props.size === "md" ? "md" : "sm";
  const activity = props.presentation === "activity";
  const renderSize = activity ? "activity" : size;
  const tone = props.tone === "subtle" ? "subtle" : "default";
  const motion = props.motion === "static" ? "static" : "auto";
  const announcement = props.announcement === "polite" ? "polite" : "off";
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<TaskStateRenderer>(undefined);
  const attempt = useRef({ completed: false });
  const initialSide = useRef(taskRenderSide(renderSize));

  useLayoutEffect(() => {
    const instance = TaskStateRenderer.mount(canvas.current!, attempt.current);
    renderer.current = instance;
    return () => {
      renderer.current = undefined;
      instance?.dispose();
    };
  }, []);
  useLayoutEffect(() => {
    renderer.current?.update(label ? state : undefined, renderSize, motion === "auto");
  }, [!!label, state, renderSize, motion]);
  useLayoutEffect(() => {
    const browserDev = (import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV;
    if (!(browserDev || (typeof process !== "undefined" && process.env.NODE_ENV === "development"))) return;
    for (const [field, valid] of [
      ["state", !!state], ["label", !!label], ["size", props.size === undefined || props.size === size],
      ["tone", props.tone === undefined || props.tone === tone],
      ["presentation", props.presentation === undefined || props.presentation === "chip" || activity],
      ["motion", props.motion === undefined || props.motion === motion],
      ["announcement", props.announcement === undefined || props.announcement === announcement],
    ] as const) {
      if (valid || diagnosed.has(field)) continue;
      diagnosed.add(field);
      console.warn(`AiTaskStateChip: invalid ${field}.`);
    }
  });

  const polite = announcement === "polite";
  return (
    <span ref={props.ref} className={["ole-ai-task-state-chip", props.className].filter(Boolean).join(" ")}
      data-state={label && state ? state : "invalid"} data-size={size} data-tone={tone}
      data-presentation={activity ? "activity" : undefined}
      role={polite ? "status" : undefined} aria-live={polite ? "polite" : undefined}
      aria-atomic={polite ? true : undefined}>
      <canvas ref={canvas} width={initialSide.current} height={initialSide.current} aria-hidden="true" />
      {activity ? <span className="ole-ai-task-activity-copy">
        <span className="ole-ai-task-activity-label">{label ?? "AI 状态不可用"}</span>
        {props.detail != null && <span className="ole-ai-task-activity-detail">{props.detail}</span>}
      </span> : <span>{label ?? "AI 状态不可用"}</span>}
    </span>
  );
}
