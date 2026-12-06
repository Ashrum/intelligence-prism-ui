import {
  Button, Card, CardDescription, CardFooter, CardHeader, CardPanel, CardTitle,
  Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogPanel,
  DialogPopup, DialogTitle, DialogTrigger, Field, FieldDescription, FieldLabel,
  Menu, MenuItem, MenuPopup, MenuTrigger, Textarea,
} from "@ole/ui";
import { ChevronDown, Eye } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { DiscardChangesConfirmation } from "./draft-confirmation";

const questionTitle = "第 4 题 · 一次函数图像";
const questionPrompt = "写出直线 y = 2x − 3 与两坐标轴的交点，并说明图像从左到右的变化趋势。";
const answerScore = "6 / 8 分";
const closeButton = { "aria-label": "关闭对话框" };

function QuestionCard({ children, description = questionPrompt, actions }: {
  children?: ReactNode;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <Card className="mx-auto w-full min-w-0 max-w-lg" data-stage-specimen="" data-visual-scope="component">
      <CardHeader>
        <CardTitle render={<h3 />}>{questionTitle}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      {children && <CardPanel>{children}</CardPanel>}
      {actions && <CardFooter className="justify-end">{actions}</CardFooter>}
    </Card>
  );
}

function StudentAnswer() {
  const [open, setOpen] = useState(false);
  const answerRequested = useRef(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);

  return (
    <QuestionCard>
      <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
        <div className="grid min-w-0 gap-1">
          <p className="text-ui-body font-medium">林安琪</p>
          <p className="text-ui-meta text-muted-foreground">八年级（2）班 · <span className="tabular-nums">{answerScore}</span></p>
        </div>
        <Menu onOpenChangeComplete={(menuOpen) => {
          if (!menuOpen && answerRequested.current) {
            answerRequested.current = false;
            setOpen(true);
          }
        }}>
          <MenuTrigger ref={menuTrigger} aria-label="林安琪的作答操作" render={<Button size="sm" variant="outline" />}>
            作答操作 <ChevronDown aria-hidden="true" />
          </MenuTrigger>
          <MenuPopup align="end" aria-label="作答操作" data-visual-scope="component">
            <MenuItem closeOnClick onClick={() => { answerRequested.current = true; }}>
              <Eye aria-hidden="true" />查看学生作答
            </MenuItem>
          </MenuPopup>
        </Menu>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogPopup data-visual-scope="component" closeProps={{ ...closeButton, ref: close }}
          initialFocus={close} finalFocus={menuTrigger}>
          <DialogHeader className="shrink-0 pe-14">
            <DialogTitle>学生作答</DialogTitle>
            <DialogDescription>{questionTitle} · 林安琪</DialogDescription>
          </DialogHeader>
          <DialogPanel className="grid gap-4">
            <div className="grid gap-1">
              <h3 className="text-ui-body font-medium">题目</h3>
              <p className="text-ui-body">{questionPrompt}</p>
            </div>
            <div className="grid gap-1">
              <h3 className="text-ui-body font-medium">原始答案</h3>
              <p className="text-ui-body">令 x = 0，得 y = −3，所以与 y 轴的交点是 (0, −3)。斜率是 2，图像从左到右上升。</p>
            </div>
            <div className="grid gap-1 border-t border-border pt-3">
              <h3 className="text-ui-body font-medium">批阅结果 <span className="ms-2 tabular-nums text-muted-foreground">{answerScore}</span></h3>
              <p className="text-ui-body text-muted-foreground">纵轴交点和变化趋势正确，漏写了与 x 轴的交点。</p>
            </div>
          </DialogPanel>
          <DialogFooter className="shrink-0">
            <DialogClose render={<Button variant="outline" />}>关闭</DialogClose>
          </DialogFooter>
        </DialogPopup>
      </Dialog>
    </QuestionCard>
  );
}

function ReviewNotes({ note, onSave }: { note: string; onSave: (note: string) => void }) {
  const [open, setOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [draft, setDraft] = useState(note);
  const trigger = useRef<HTMLButtonElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const dirty = draft !== note;

  return (
    <Dialog open={open} onOpenChange={(nextOpen, event) => {
      if (!nextOpen && dirty) {
        event.cancel();
        setConfirmOpen(true);
        return;
      }
      if (nextOpen) setDraft(note);
      setOpen(nextOpen);
    }}>
      <QuestionCard actions={(
        <DialogTrigger ref={trigger} render={<Button variant="outline" />}>编辑讲评备注</DialogTrigger>
      )}>
        <div className="grid gap-1 border-t border-border pt-3">
          <h4 className="text-ui-body font-medium">讲评备注</h4>
          <p className="wrap-anywhere whitespace-pre-wrap text-ui-body text-muted-foreground" role="status">
            {note || "还没有讲评备注。"}
          </p>
        </div>
      </QuestionCard>
      <DialogPopup data-visual-scope="component" closeProps={closeButton} initialFocus={editor} finalFocus={trigger}>
        <DialogHeader className="shrink-0 pe-14">
          <DialogTitle>编辑讲评备注</DialogTitle>
          <DialogDescription>{questionTitle}</DialogDescription>
        </DialogHeader>
        <form className="contents" onSubmit={(event) => {
          event.preventDefault();
          onSave(draft.trim());
          setOpen(false);
        }}>
          <DialogPanel>
            <Field name="review-note">
              <FieldLabel>备注内容</FieldLabel>
              <Textarea ref={editor} value={draft} onChange={(event) => setDraft(event.target.value)} />
              <FieldDescription>记下讲评时要提醒学生的解题步骤。</FieldDescription>
            </Field>
          </DialogPanel>
          <DialogFooter className="shrink-0">
            <DialogClose render={<Button variant="ghost" />}>取消</DialogClose>
            <Button type="submit" disabled={draft.trim() === note}>保存备注</Button>
          </DialogFooter>
        </form>
      </DialogPopup>
      <DiscardChangesConfirmation open={confirmOpen} onOpenChange={setConfirmOpen}
        returnFocus={open ? editor : false} onDiscard={() => {
          setConfirmOpen(false);
          setOpen(false);
        }} />
    </Dialog>
  );
}

const reviewSections = [
  {
    title: "先区分两个坐标轴",
    text: "与 y 轴相交时横坐标为 0，与 x 轴相交时纵坐标为 0。先让学生在坐标系上指出这两个交点的位置，再分别写出代入的条件。",
  },
  {
    title: "计算与纵轴的交点",
    text: "令 x = 0，得到 y = −3。交点写成 (0, −3)。请学生在纵轴上标出这个点，检查它在原点下方三个单位的位置。",
  },
  {
    title: "补全与横轴的交点",
    text: "令 y = 0，得到 2x − 3 = 0，解出 x = 3/2。所以交点为 (3/2, 0)。在图上读数时，应把点放在 1 与 2 的正中间。",
  },
  {
    title: "用斜率说明变化趋势",
    text: "x 每增加 1，y 增加 2，因此图像从左到右上升。纵截距为负说明直线与纵轴交在原点下方。用斜率的符号判断图像的升降。",
  },
  {
    title: "对照原始作答",
    text: "林安琪正确求出纵轴交点，也正确写出上升趋势。请她回到题干圈出“两坐标轴”，再在原答案下补上求横轴交点的条件、过程和坐标。",
  },
  {
    title: "检查图像与算式是否一致",
    text: "连接两个交点后，检验 x = 2 时图像是否经过 (2, 1)。如果标出的直线向右下降，回看两个坐标是否写反，或是否把斜率误读成了 −3。",
  },
  {
    title: "用相邻题巩固",
    text: "换成 y = −2x + 3，先预测升降，再独立求两个交点。两条直线的纵轴交点对称，横轴交点相同。把两式分别令 y = 0 可以验证横轴交点。",
  },
  {
    title: "离堂检查",
    text: "写下“求横轴交点令 y = 0，求纵轴交点令 x = 0”。对照题干确认两个交点都用有序数对表示，并用斜率的符号解释图像的变化趋势。",
  },
];

function ReviewGuide() {
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);

  return (
    <Dialog>
      <QuestionCard description="讲评提纲 · 交点、斜率与作答订正" actions={(
        <DialogTrigger ref={trigger} render={<Button variant="outline" />}>查看完整讲评提纲</DialogTrigger>
      )} />
      <DialogPopup className="max-h-[min(32rem,calc(100dvh-3rem))] sm:max-w-xl" data-visual-scope="component"
        closeProps={{ ...closeButton, ref: close }} initialFocus={close} finalFocus={trigger}>
        <DialogHeader className="shrink-0 pe-14">
          <DialogTitle>完整讲评提纲</DialogTitle>
          <DialogDescription>{questionTitle}</DialogDescription>
        </DialogHeader>
        <DialogPanel className="grid gap-4">
          {reviewSections.map(({ title, text }) => (
            <section key={title} className="grid gap-1">
              <h3 className="text-ui-body font-medium">{title}</h3>
              <p className="text-ui-body text-muted-foreground">{text}</p>
            </section>
          ))}
        </DialogPanel>
        <DialogFooter className="shrink-0">
          <DialogClose render={<Button variant="outline" />}>关闭</DialogClose>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

export default function DialogSpecimen({ state }: { state: string }) {
  const [note, setNote] = useState("");
  if (state === "notes") return <ReviewNotes note={note} onSave={setNote} />;
  if (state === "long") return <ReviewGuide />;
  return <StudentAnswer />;
}
