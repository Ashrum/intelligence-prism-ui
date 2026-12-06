import {
  AlertDialog, AlertDialogClose, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogPopup, AlertDialogTitle, AlertDialogTrigger, Button,
} from "@ole/ui";
import { useRef, type RefObject } from "react";

export function DiscardChangesConfirmation({ open, onOpenChange, returnFocus, onDiscard }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocus: RefObject<HTMLElement | null> | false;
  onDiscard: () => void;
}) {
  const keepEditing = useRef<HTMLButtonElement>(null);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogPopup initialFocus={keepEditing} finalFocus={returnFocus} data-visual-scope="component">
        <AlertDialogHeader>
          <AlertDialogTitle>放弃修改？</AlertDialogTitle>
          <AlertDialogDescription>关闭后，本次未保存的更改将丢失。</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose ref={keepEditing} render={<Button variant="ghost" />}>继续编辑</AlertDialogClose>
          <Button variant="destructive" onClick={onDiscard}>放弃修改</Button>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}

export function DraftConfirmation({ action, variant = "default", disabled, confirmFocus, onConfirm }: {
  action: "Delete" | "Discard";
  variant?: "default" | "bare";
  disabled?: boolean;
  confirmFocus?: RefObject<HTMLElement | null>;
  onConfirm: () => void;
}) {
  const keep = useRef<HTMLButtonElement>(null);
  const confirmed = useRef(false);
  return (
    <AlertDialog onOpenChange={(open) => { if (open) confirmed.current = false; }}>
      <AlertDialogTrigger disabled={disabled} render={<Button variant="destructive-outline" />}>{action} draft</AlertDialogTrigger>
      <AlertDialogPopup initialFocus={keep} finalFocus={() => (confirmed.current && confirmFocus?.current) || true}>
        <AlertDialogHeader>
          <AlertDialogTitle>{action} this draft?</AlertDialogTitle>
          <AlertDialogDescription>Unsaved assignment changes will be lost.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter variant={variant}>
          <AlertDialogClose ref={keep} render={<Button variant={variant === "bare" ? "ghost" : "outline"} />}>Keep draft</AlertDialogClose>
          <AlertDialogClose render={<Button variant="destructive" />} onClick={() => {
            confirmed.current = true;
            onConfirm();
          }}>{action}</AlertDialogClose>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  );
}
