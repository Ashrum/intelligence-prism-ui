import {
  AlertDialog, AlertDialogClose, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogPopup, AlertDialogTitle, AlertDialogTrigger, Button,
} from "@ole/ui";
import { useRef, type RefObject } from "react";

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
