"use client";

import { XIcon } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { AlertDialog, AlertDialogClose, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogPopup, AlertDialogTitle } from "../coss/alert-dialog.js";
import { Button } from "../coss/button.js";
import { Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogPopup, DialogTitle } from "../coss/dialog.js";
import { PortalScope, type PortalContainer } from "../portal-scope.js";
import { useMediaQuery } from "../use-media-query.js";
import { dialogWidths, workbenchLayout, type DialogSize } from "./contracts.js";
import { useLeaveGuard, useLeaveGuardState } from "./leave-guard-context.js";

export interface WorkbenchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  size?: DialogSize;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  closeLabel?: string;
  dismissible?: boolean;
  allowBackdropExit?: boolean;
  initialFocus?: ComponentProps<typeof DialogPopup>["initialFocus"];
  finalFocus?: ComponentProps<typeof DialogPopup>["finalFocus"];
  container?: PortalContainer;
}

function WorkbenchModal({
  open, onOpenChange, size = "md", title, description, children, footer, closeLabel = "关闭",
  dismissible = true, allowBackdropExit = true, initialFocus, finalFocus, container, confirmation = false,
}: WorkbenchDialogProps & { confirmation?: boolean }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [visual, setVisual] = useState<{ height: number; top: number }>();
  const desktop = useMediaQuery(`(min-width: ${workbenchLayout.fullScreenWidth}px)`);
  const viewport = desktop ? "desktop" : "mobile";
  const depth = confirmation ? "confirmation" : "first";
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!open || !viewport) return;
    const measure = () => setVisual({ height: viewport.height, top: viewport.offsetTop });
    measure();
    viewport.addEventListener("resize", measure);
    viewport.addEventListener("scroll", measure);
    return () => {
      viewport.removeEventListener("resize", measure);
      viewport.removeEventListener("scroll", measure);
    };
  }, [open]);

  const handleOpenChange: NonNullable<ComponentProps<typeof Dialog>["onOpenChange"]> = (next, details) => {
    if (!next && (!dismissible || (details.reason === "escape-key" && details.event.repeat))) {
      details.cancel();
      return;
    }
    onOpenChange(next);
  };
  const Popup = confirmation ? AlertDialogPopup : DialogPopup;
  const Header = confirmation ? AlertDialogHeader : DialogHeader;
  const Title = confirmation ? AlertDialogTitle : DialogTitle;
  const Close = confirmation ? AlertDialogClose : DialogClose;
  const Description = confirmation ? AlertDialogDescription : DialogDescription;
  const Footer = confirmation ? AlertDialogFooter : DialogFooter;
  const portalProps = { container, "data-slot": "workbench-dialog-portal" };
  const backdropProps = { forceRender: confirmation, "data-slot": "workbench-dialog-backdrop", "data-depth": depth };
  const viewportProps = {
    "data-slot": "workbench-dialog-viewport", "data-depth": depth, "data-viewport": viewport,
    style: visual && {
      "--wb-dialog-viewport-height": `${visual.height}px`,
      "--wb-dialog-viewport-top": `${visual.top}px`,
    } as CSSProperties,
  };
  const popup = (
    <Popup bottomStickOnMobile={false} {...(confirmation ? {} : { showCloseButton: false })}
      portalProps={portalProps} backdropProps={backdropProps} viewportProps={viewportProps}
      data-slot="workbench-dialog" data-size={size} data-viewport={viewport}
      initialFocus={initialFocus ?? (() => closeRef.current ?? true)} finalFocus={finalFocus}
      style={{ "--wb-dialog-size": `${dialogWidths[size]}px` } as CSSProperties}>
      <Header data-slot="workbench-dialog-header">
        <Title title={title}>{title}</Title>
        {dismissible && (
          <Close ref={closeRef} aria-label={closeLabel} title={closeLabel}
            render={<Button variant="ghost" size="icon" />}>
            <XIcon aria-hidden="true" />
          </Close>
        )}
      </Header>
      <PortalScope container={host}>
        <div data-slot="workbench-dialog-body">
          {description != null && <Description>{description}</Description>}
          {children}
        </div>
        {footer != null && <Footer data-slot="workbench-dialog-footer">{footer}</Footer>}
      </PortalScope>
      <div ref={setHost} data-slot="workbench-dialog-light-host" data-depth={depth} />
    </Popup>
  );
  return confirmation
    ? <AlertDialog open={open} onOpenChange={handleOpenChange}>{popup}</AlertDialog>
    : <Dialog open={open} onOpenChange={handleOpenChange} disablePointerDismissal={!dismissible || !allowBackdropExit}>{popup}</Dialog>;
}

/** First-level modal. Use LeaveConfirmDialog for a nested leave confirmation. */
export function WorkbenchDialog(props: WorkbenchDialogProps) {
  return <WorkbenchModal {...props} />;
}

export interface LeaveConfirmDialogProps {
  /** In an active navigation Drawer, render the blocked/failed message in its body. */
  presentation?: "dialog" | "inline";
  /** Use the inline presentation for these states while a navigation Drawer is active. */
  inlineStatuses?: readonly ("blocked" | "failed")[];
  hostLabel?: (hostId: string, objectId: string | null) => string;
  /** Start a fresh retry for the current edit. The failed navigation intent has been cleared. */
  onRetry?: (hostId: string) => void;
  errorMessage?: (error: unknown) => string;
  finalFocus?: WorkbenchDialogProps["finalFocus"];
}

export function LeaveConfirmDialog({
  presentation = "dialog", inlineStatuses,
  hostLabel = (id) => id, onRetry, errorMessage = (error) => error instanceof Error ? error.message : "保存失败，请重试。",
  finalFocus,
}: LeaveConfirmDialogProps) {
  const guard = useLeaveGuard();
  const state = useLeaveGuardState();
  const continueRef = useRef<HTMLButtonElement>(null);
  const saving = state.status === "saving";
  const dismiss = () => guard.dismiss("continue");
  const continueButton = (
    <Button variant="outline" data-slot="workbench-action" ref={continueRef} onClick={dismiss} disabled={saving}>继续编辑</Button>
  );
  const inline = (state.status === "blocked" || state.status === "failed") && (inlineStatuses?.includes(state.status) ?? presentation === "inline");
  const open = state.status !== "idle" && (presentation === "inline" ? inline : !inline);
  const title = state.status === "blocked" ? "有多处未保存修改"
    : state.status === "failed" ? "保存未完成" : "离开编辑？";
  useLayoutEffect(() => {
    if (open && state.status === "failed") continueRef.current?.focus();
  }, [open, state.status]);
  let content: ReactNode;
  let description: ReactNode;
  let footer: ReactNode;

  switch (state.status) {
    case "blocked":
      content = (
        <>
          <p>请处理以下编辑位置，再重新发起离开。</p>
          <ul data-slot="workbench-leave-hosts">
            {state.hosts.map((host) => (
              <li key={host.id}>
                <span>{hostLabel(host.id, host.objectId)}</span>
                <Button variant="outline" data-slot="workbench-action" onClick={() => guard.returnToEdit(host.id)}>返回编辑</Button>
              </li>
            ))}
          </ul>
        </>
      );
      footer = continueButton;
      break;
    case "failed":
      content = <p role="alert" data-slot="workbench-dialog-error">{errorMessage(state.error)}</p>;
      footer = (
        <>
          <Button ref={continueRef} variant="outline" data-slot="workbench-action" onClick={() => guard.returnToEdit(state.host.id)}>返回编辑</Button>
          {onRetry && <Button data-slot="workbench-action" data-primary onClick={() => onRetry(state.host.id)}>重试</Button>}
        </>
      );
      break;
    case "saving":
    case "confirming":
      description = <span role="status">{saving ? "正在保存修改…" : `${hostLabel(state.host.id, state.host.objectId)}有未保存修改。`}</span>;
      footer = (
        <>
          {continueButton}
          <Button variant={saving || state.canSaveAndLeave ? "destructive-outline" : "destructive"}
            data-slot="workbench-action" disabled={saving} onClick={() => guard.discard(state.pending.token)}>放弃修改</Button>
          {(saving || state.canSaveAndLeave) && (
            <Button data-slot="workbench-action" data-primary loading={saving}
              onClick={() => guard.saveAndLeave(state.pending.token)}>
              {saving ? "保存中…" : "保存后离开"}
            </Button>
          )}
        </>
      );
      break;
  }

  if (presentation === "inline") {
    return open ? (
      <section data-slot="workbench-leave-inline" aria-label={title}>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
        {content}
        <div data-slot="workbench-leave-actions">{footer}</div>
      </section>
    ) : null;
  }

  return (
    <WorkbenchModal confirmation size="sm" open={open} title={title} description={description} footer={footer}
      onOpenChange={(next) => { if (!next) dismiss(); }} dismissible={!saving} allowBackdropExit={false}
      initialFocus={() => continueRef.current ?? true} finalFocus={finalFocus}>
      {content}
    </WorkbenchModal>
  );
}
