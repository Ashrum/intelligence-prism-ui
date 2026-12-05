import {
  AlertDialog, AlertDialogClose, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogPopup, AlertDialogTitle, AlertDialogTrigger, Button, Card, CardDescription, CardFooter,
  CardHeader, CardPanel, CardTitle, Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader,
  DialogPanel, DialogPopup, DialogTitle, DialogTrigger, Field, FieldLabel, Textarea,
} from "@ole/ui";
import { useLayoutEffect, useRef, useState } from "react";

const specimenClassName = "mx-auto w-full min-w-0 max-w-lg";

function DeleteDraft({ variant }: { variant: "default" | "bare" }) {
  const [hasDraft, setHasDraft] = useState(true);
  const cancel = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const reset = useRef<HTMLButtonElement>(null);
  const resetting = useRef(false);

  useLayoutEffect(() => {
    if (hasDraft && resetting.current) {
      resetting.current = false;
      trigger.current?.focus({ preventScroll: true });
    }
  }, [hasDraft]);

  return (
    <Card className={specimenClassName} data-stage-specimen=""
      data-coss-particle={variant === "bare" ? "p-alert-dialog-2" : "p-alert-dialog-1"}>
      <CardHeader>
        <CardTitle render={<h3 />}>作业草稿</CardTitle>
        <CardDescription>八年级数学</CardDescription>
      </CardHeader>
      <CardPanel>
        <p role="status" className="text-ui-body">
          {hasDraft ? "一次函数随堂练习" : "草稿已删除。"}
        </p>
      </CardPanel>
      <CardFooter className="justify-end">
        <AlertDialog>
          {hasDraft ? (
            <AlertDialogTrigger ref={trigger} render={<Button variant="destructive-outline" />}>
              删除草稿
            </AlertDialogTrigger>
          ) : (
            <Button ref={reset} variant="outline" onClick={() => {
              resetting.current = true;
              setHasDraft(true);
            }}>重置示例</Button>
          )}
          <AlertDialogPopup initialFocus={cancel} finalFocus={() => reset.current ?? trigger.current ?? true}>
            <AlertDialogHeader>
              <AlertDialogTitle>删除草稿？</AlertDialogTitle>
              <AlertDialogDescription>「一次函数随堂练习」的草稿将被永久删除。</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter variant={variant}>
              <AlertDialogClose ref={cancel} render={<Button variant="ghost" />}>取消</AlertDialogClose>
              <AlertDialogClose render={<Button variant="destructive" />} onClick={() => setHasDraft(false)}>
                确认删除
              </AlertDialogClose>
            </AlertDialogFooter>
          </AlertDialogPopup>
        </AlertDialog>
      </CardFooter>
    </Card>
  );
}

function DiscardDraft() {
  const [editorOpen, setEditorOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [savedDraft, setSavedDraft] = useState("");
  const [draft, setDraft] = useState("");
  const [receipt, setReceipt] = useState("");
  const openEditor = useRef<HTMLButtonElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const keepEditing = useRef<HTMLButtonElement>(null);
  const discarding = useRef(false);
  const dirty = draft !== savedDraft;

  function discardChanges() {
    discarding.current = true;
    setConfirmOpen(false);
    setDraft(savedDraft);
    setEditorOpen(false);
    setReceipt("已放弃未保存的修改。");
  }

  return (
    <Card className={specimenClassName} data-stage-specimen="" data-coss-particle="p-dialog-4">
      <CardHeader>
        <CardTitle render={<h3 />}>课堂反馈草稿</CardTitle>
        <CardDescription>八年级数学 · 一次函数</CardDescription>
      </CardHeader>
      <CardPanel className="grid gap-2" role="status">
        <p className="line-clamp-3 wrap-anywhere whitespace-pre-wrap text-ui-body">{savedDraft || "还没有保存的内容。"}</p>
        {receipt && <p className="text-ui-meta text-muted-foreground">{receipt}</p>}
      </CardPanel>
      <CardFooter className="justify-end">
        <Dialog open={editorOpen} onOpenChange={(open, event) => {
          if (!open && dirty) {
            event.cancel();
            setConfirmOpen(true);
            return;
          }
          if (open) discarding.current = false;
          setEditorOpen(open);
        }}>
          <DialogTrigger ref={openEditor} render={<Button variant="outline" />}>编辑草稿</DialogTrigger>
          <DialogPopup showCloseButton={false} initialFocus={editor} finalFocus={openEditor}>
            <DialogHeader>
              <DialogTitle>编辑课堂反馈</DialogTitle>
              <DialogDescription>记录学生需要复习的内容。</DialogDescription>
            </DialogHeader>
            <form className="contents" onSubmit={(event) => {
              event.preventDefault();
              setSavedDraft(draft);
              setEditorOpen(false);
              setReceipt("草稿已保存。");
            }}>
              <DialogPanel>
                <Field name="feedback">
                  <FieldLabel>草稿内容</FieldLabel>
                  <Textarea ref={editor} value={draft} onChange={(event) => setDraft(event.target.value)} />
                </Field>
              </DialogPanel>
              <DialogFooter>
                <DialogClose render={<Button variant="ghost" />}>关闭编辑</DialogClose>
                <Button type="submit" disabled={!dirty}>保存草稿</Button>
              </DialogFooter>
            </form>
          </DialogPopup>
          <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
            <AlertDialogPopup initialFocus={keepEditing} finalFocus={() => discarding.current ? false : editor.current ?? true}>
              <AlertDialogHeader>
                <AlertDialogTitle>放弃修改？</AlertDialogTitle>
                <AlertDialogDescription>关闭后，本次未保存的更改将丢失。</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogClose ref={keepEditing} render={<Button variant="ghost" />}>继续编辑</AlertDialogClose>
                <Button variant="destructive" onClick={discardChanges}>放弃修改</Button>
              </AlertDialogFooter>
            </AlertDialogPopup>
          </AlertDialog>
        </Dialog>
      </CardFooter>
    </Card>
  );
}

export default function AlertDialogSpecimen({ state }: { state: string }) {
  if (state === "discard") return <DiscardDraft />;
  return <DeleteDraft key={state} variant={state === "bare" ? "bare" : "default"} />;
}
