import {
  Button, Card, CardDescription, CardFooter, CardHeader, CardPanel, CardTitle, Checkbox, CheckboxGroup,
  Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogPanel, DialogPopup, DialogTitle,
  DialogTrigger, Field, FieldLabel, Input, Label, Popover, PopoverClose, PopoverPopup, PopoverTitle, PopoverTrigger,
} from "@ole/ui";
import { ChevronDown } from "lucide-react";
import { useId, useRef, useState } from "react";

const classes = [
  { id: "class-1", label: "八年级 1 班" },
  { id: "class-2", label: "八年级 2 班" },
  { id: "class-3", label: "八年级 3 班" },
];
const assignment = "八年级数学 · 一次函数单元测验";
const initialReview = { topic: "一次函数图像与交点", classIds: ["class-1"] };

function classSummary(classIds: string[]) {
  return classes.filter(({ id }) => classIds.includes(id)).map(({ label }) => label).join("、") || "尚未选择班级";
}

function ReviewScope() {
  const [confirmed, setConfirmed] = useState(initialReview);
  const [draft, setDraft] = useState(confirmed);
  const [pendingClasses, setPendingClasses] = useState(draft.classIds);
  const [open, setOpen] = useState(false);
  const [classesOpen, setClassesOpen] = useState(false);
  const editTrigger = useRef<HTMLButtonElement>(null);
  const topicInput = useRef<HTMLInputElement>(null);
  const classTrigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const scopeSummaryId = `${id}-scope`;

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => {
      if (nextOpen) setDraft(confirmed);
      setClassesOpen(false);
      setOpen(nextOpen);
    }}>
      <Card className="mx-auto w-full min-w-0 max-w-lg" data-stage-specimen="" data-visual-scope="component"
        data-review-scope-specimen="classes">
        <CardHeader>
          <CardTitle render={<h3 />}>讲评安排</CardTitle>
          <CardDescription>{assignment}</CardDescription>
        </CardHeader>
        <CardPanel>
          <div role="status" data-review-scope-summary="" className="border-t border-border pt-3">
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-ui-body">
              <dt className="text-muted-foreground">讲评主题</dt>
              <dd className="wrap-anywhere">{confirmed.topic}</dd>
              <dt className="text-muted-foreground">班级范围</dt>
              <dd>{classSummary(confirmed.classIds)}</dd>
            </dl>
          </div>
        </CardPanel>
        <CardFooter className="justify-end">
          <DialogTrigger ref={editTrigger} render={<Button variant="outline" />}>安排讲评</DialogTrigger>
        </CardFooter>
      </Card>

      <DialogPopup initialFocus={topicInput} finalFocus={editTrigger} data-visual-scope="component"
        closeProps={{ "aria-label": "关闭讲评安排" }}>
        <DialogHeader className="shrink-0 pe-14">
          <DialogTitle>安排讲评</DialogTitle>
          <DialogDescription>{assignment}</DialogDescription>
        </DialogHeader>
        <form className="contents" onSubmit={(event) => {
          event.preventDefault();
          const topic = draft.topic.trim();
          if (!topic || !draft.classIds.length || classesOpen) return;
          setConfirmed({ ...draft, topic });
          setOpen(false);
        }}>
          <DialogPanel className="grid gap-4">
            <Field name="review-topic" className="items-stretch">
              <FieldLabel>讲评主题</FieldLabel>
              <Input ref={topicInput} value={draft.topic} onChange={(event) => {
                const topic = event.currentTarget.value;
                setDraft((current) => ({ ...current, topic }));
              }} />
            </Field>
            <div className="grid gap-2 border-t border-border pt-4">
              <p className="text-ui-body font-medium">班级范围</p>
              <p id={scopeSummaryId} className="text-ui-body text-muted-foreground">{classSummary(draft.classIds)}</p>
              <Popover open={classesOpen} onOpenChange={(nextOpen) => {
                if (nextOpen) setPendingClasses(draft.classIds);
                setClassesOpen(nextOpen);
              }}>
                <PopoverTrigger ref={classTrigger} aria-describedby={scopeSummaryId}
                  render={<Button variant="outline" className="justify-self-start" />}>
                  选择班级 <ChevronDown aria-hidden="true" />
                </PopoverTrigger>
                <PopoverPopup align="start" className="w-64" initialFocus
                  finalFocus={() => open ? classTrigger.current : false} data-visual-scope="component">
                  <PopoverTitle className="text-ui-action">选择讲评班级</PopoverTitle>
                  <CheckboxGroup aria-label="班级名单" className="mt-2 gap-0" value={pendingClasses} onValueChange={setPendingClasses}>
                    {classes.map(({ id, label }) => (
                      <Label key={id} className="min-h-9 cursor-pointer gap-2 text-ui-body font-normal sm:text-ui-body">
                        <Checkbox value={id} aria-labelledby={`${scopeSummaryId}-${id}`} />
                        <span id={`${scopeSummaryId}-${id}`}>{label}</span>
                      </Label>
                    ))}
                  </CheckboxGroup>
                  <div className="mt-2 flex justify-end gap-2 border-t border-border pt-3">
                    <PopoverClose render={<Button size="sm" variant="ghost" />}>取消</PopoverClose>
                    <PopoverClose render={<Button size="sm" />} onClick={() => {
                      setDraft((current) => ({ ...current, classIds: pendingClasses }));
                    }}>应用班级</PopoverClose>
                  </div>
                </PopoverPopup>
              </Popover>
            </div>
          </DialogPanel>
          <DialogFooter className="shrink-0">
            <DialogClose render={<Button variant="ghost" />}>取消</DialogClose>
            <Button type="submit" disabled={!draft.topic.trim() || !draft.classIds.length}>确认安排</Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}

export default function ReviewScopeSpecimen({ state }: { state: string }) {
  return state === "classes" ? <ReviewScope /> : null;
}
