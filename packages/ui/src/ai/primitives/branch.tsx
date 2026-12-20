"use client";

// Based on Vercel AI Elements MessageBranch (Apache-2.0). OLE selects by stable ID and mounts only the current version.
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject, type SyntheticEvent } from "react";
import { readable, type ProjectionAccess } from "./access.js";
import { clearRanges, ranges, VersionPortals } from "./selection.js";
import { cn } from "../../cn.js";
import { Button } from "../../coss/button.js";
import { messageControl, messageSecondary } from "../message-chrome.js";
import { Group } from "../../coss/group.js";

export interface BranchVersion extends ProjectionAccess {
  /** These slots always belong to this exact projection, including its permission revision. */
  attachments?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  status?: ReactNode;
  suggestions?: ReactNode;
  /** Only newly verified public text may opt in to native export. */
  allowTextExport?: boolean;
  id: string;
  label: string;
  metadata?: ReactNode;
  content?: ReactNode;
}

export interface BranchProps {
  /** When supplied, only an equally stamped version can provide content. */
  scopeKey?: string;
  versions: readonly BranchVersion[];
  value: string;
  onValueChange: (id: string) => void;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
}

// OLE modification to the Apache-2.0 MessageBranch adaptation: separate authorized
// projection from selector so the standalone and message paths cannot disagree.
export function resolveVersion({ value, versions, scopeKey }: BranchProps) {
  const index = versions.findIndex(item => item.id === value);
  const selected = versions[index];
  if (!selected || versions.some((item, i) => i !== index && item.id === value)) return;
  const version = readable(selected) && (scopeKey === undefined || selected.scopeKey === scopeKey)
    ? selected : undefined;
  const key = JSON.stringify([scopeKey, value, version?.scopeKey, version?.access, !!version, version?.allowTextExport]);
  return { index, version, key };
}

type Snapshot = NonNullable<ReturnType<typeof resolveVersion>>;

/** Clean up selection before removal, including ranges starting outside this message. */
export function VersionBoundary({ version, children, focus }: {
  version?: BranchVersion;
  children: ReactNode;
  focus?: RefObject<string | undefined>;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [portals] = useState(() => new Set<HTMLElement>());
  const allowed = version?.access === "public" && version.allowTextExport === true;
  useLayoutEffect(() => {
    const node = root.current!;
    const doc = node.ownerDocument;
    if (focus?.current) {
      const next = node.querySelector<HTMLButtonElement>('[data-branch-move="' + focus.current + '"]:enabled')
        ?? node.querySelector<HTMLElement>('[data-slot="ai-message"]') ?? node.parentElement;
      if (doc.activeElement === doc.body && next) {
        if (!next.hasAttribute("tabindex") && next.tabIndex < 0) next.tabIndex = -1;
        next.focus({ preventScroll: true });
      }
      focus.current = undefined;
    }
    const owns = (target: Node | null) => node.contains(target) || [...portals].some(p => p.contains(target));
    const protect = (event: Event) => {
      const target = event.target as Node;
      const selected = ranges(doc);
      const inside = owns(target);
      if (!inside && !selected.some(r => r.intersectsNode(node) || [...portals].some(p => r.intersectsNode(p)))) return;
      const body = node.querySelector(':scope > [data-slot="ai-branch-content"], :scope > article > div > [data-slot="ai-message-body"]');
      if (allowed && body && selected.length && (body.contains(target) || !inside && event.type !== "dragstart") &&
        selected.every(range => body.contains(range.commonAncestorContainer))) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const events = ["copy", "cut", "dragstart"];
    for (const type of events) doc.addEventListener(type, protect, true);
    return () => {
      if (focus && owns(doc.activeElement)) {
        focus.current = doc.activeElement?.getAttribute("data-branch-move") ?? "next";
      }
      for (const type of events) doc.removeEventListener(type, protect, true);
      clearRanges(node);
      portals.forEach(clearRanges);
    };
  }, [allowed, focus, portals]);
  // React capture also covers arbitrary host-supplied portals outside our DOM subtree.
  function protectPortal(event: SyntheticEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.target as Node)) {
      event.preventDefault();
      event.stopPropagation();
    }
  }
  return <VersionPortals value={portals}><div ref={root} data-slot="ai-version-boundary" className="contents"
    onCopyCapture={protectPortal} onCutCapture={protectPortal} onDragStartCapture={protectPortal}>{children}</div></VersionPortals>;
}

export function Branch(props: BranchProps) {
  const focus = useRef<string>(undefined);
  const snapshot = resolveVersion(props);
  if (!snapshot) return null;
  const { version } = snapshot;
  return <div data-slot="ai-branch" className={cn("grid min-w-0 gap-2 text-foreground", props.compact ? "w-fit shrink-0 text-xs" : "w-full", props.className)}>
    <VersionBoundary key={snapshot.key} version={version} focus={focus}>
      {!version ? <span>版本内容不可用</span> : version.content != null &&
        <div data-slot="ai-branch-content" className="min-w-0 wrap-anywhere">{version.content}</div>}
      <BranchSelector {...props} snapshot={snapshot} />
    </VersionBoundary>
  </div>;
}

export function BranchSelector({ versions, onValueChange, disabled, compact, snapshot, controlsOnly }:
  BranchProps & { snapshot: Snapshot; controlsOnly?: boolean }) {
  const { version, index: current } = snapshot;
  function move(delta: number) {
    const next = versions[(current + delta + versions.length) % versions.length];
    if (next && !disabled) onValueChange(next.id);
  }
  if (controlsOnly && versions.length < 2) return null;
  return <div className={cn("flex min-w-0 flex-wrap items-center gap-2 text-sm", compact ? messageSecondary : "text-muted-foreground")}>
      {versions.length > 1 && <Group aria-label="切换版本" className="items-center">
        <Button type="button" variant="ghost" size="icon-sm" className={compact ? messageControl : undefined} data-branch-move="previous" aria-label="上一版本" disabled={disabled} onClick={() => move(-1)}>
          <ChevronLeft className="size-3.5" aria-hidden="true" />
        </Button>
        <span data-slot="ai-branch-page" className={compact ? "text-xs tabular-nums" : "px-1 tabular-nums"}>{current + 1} / {versions.length}</span>
        <Button type="button" variant="ghost" size="icon-sm" className={compact ? messageControl : undefined} data-branch-move="next" aria-label="下一版本" disabled={disabled} onClick={() => move(1)}>
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </Button>
      </Group>}
      {version && <span key={snapshot.key} role="status" aria-atomic="true" className={compact ? "sr-only" : "flex min-w-0 flex-wrap gap-x-2 wrap-anywhere"}>
        <span className="font-medium text-foreground">{version.label}</span>{!controlsOnly && version.metadata}
      </span>}
    </div>;
}
