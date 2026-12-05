import {
  Button, Card, Command, CommandCollection, CommandDialog, CommandDialogPopup, CommandDialogTrigger, CommandEmpty,
  CommandFooter, CommandGroup, CommandGroupLabel, CommandInput, CommandItem, CommandList, CommandPanel,
  DialogClose, DialogDescription, DialogTitle, Kbd,
} from "@ole/ui";
import { BookOpen, ChartColumn, ClipboardCheck, ClipboardList, Search, X, type LucideIcon } from "lucide-react";
import { useId, useRef, useState } from "react";

type CommandEntry = {
  value: string;
  label: string;
  result: string;
  icon: LucideIcon;
};

type CommandGroupData = { value: string; items: readonly CommandEntry[] };

const groups: readonly CommandGroupData[] = [
  {
    value: "教学模块",
    items: [
      { value: "grading", label: "查看待批阅试卷", result: "批阅任务 · 12 份试卷待处理", icon: ClipboardList },
      { value: "analytics", label: "查看班级学情", result: "班级学情 · 九年级（1）班", icon: ChartColumn },
      { value: "materials", label: "查阅本周教学资料", result: "教学资料 · 一次函数单元", icon: BookOpen },
    ],
  },
  {
    value: "工作台操作",
    items: [
      { value: "review", label: "筛选需复核的试卷", result: "复核清单 · 3 份试卷待复核", icon: ClipboardCheck },
      { value: "progress", label: "查看本周批阅进度", result: "批阅进度 · 已完成 18 / 30 份", icon: ChartColumn },
    ],
  },
];

function matchesCommand(item: CommandEntry, query: string) {
  const text = `${item.value} ${item.label} ${item.result}`.normalize("NFKC").toLowerCase();
  return query.normalize("NFKC").trim().toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

function CommandChoices({ modal = false, onSelect }: { modal?: boolean; onSelect: (item: CommandEntry) => void }) {
  const instructions = useId();
  return (
    <Command items={groups} filter={(item, query) => matchesCommand(item as CommandEntry, query)}>
      <div className={modal ? "relative grid grid-cols-[minmax(0,1fr)_auto] items-center pe-2.5" : undefined}>
        <CommandInput aria-label="搜索工作台命令" aria-describedby={instructions} placeholder="搜索批阅、学情或教学资料…" autoFocus={modal}
          showClear clearProps={{ "aria-label": "清空命令搜索" }} />
        {modal && <DialogClose aria-label="关闭命令面板" render={<Button size="icon-sm" variant="ghost" />}>
          <X aria-hidden="true" />
        </DialogClose>}
      </div>
      <CommandPanel className="flex min-h-0 flex-col">
        <CommandEmpty>没有匹配的命令。试试「批阅」或「学情」。</CommandEmpty>
        <CommandList aria-label="工作台命令">
          {({ value, items }: CommandGroupData) => <CommandGroup key={value} items={items}>
            <CommandGroupLabel>{value}</CommandGroupLabel>
            <CommandCollection>
              {(item: CommandEntry) => {
                const Icon = item.icon;
                return <CommandItem key={item.value} value={item} onClick={() => onSelect(item)} className="gap-2">
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  <span>{item.label}</span>
                </CommandItem>;
              }}
            </CommandCollection>
          </CommandGroup>}
        </CommandList>
      </CommandPanel>
      <CommandFooter className="relative shrink-0 flex-wrap px-3 py-2">
        <span id={instructions} className="sr-only">方向键切换，回车执行。</span>
        <span className="flex flex-wrap items-center gap-3" aria-hidden="true">
          <span><Kbd>↑</Kbd> <Kbd>↓</Kbd> 切换</span>
          <span><Kbd>↵</Kbd> 执行</span>
        </span>
        {modal && <span><Kbd>Esc</Kbd> 关闭</span>}
      </CommandFooter>
    </Command>
  );
}

export function CommandSpecimen() {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<CommandEntry>();

  return (
    <section aria-label="教师工作台命令示例" data-command-specimen="" className="mx-auto grid w-full min-w-0 max-w-md gap-3">
      <CommandDialog open={open} onOpenChange={setOpen}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <output aria-label="命令执行结果" className="text-sm text-muted-foreground">
            {selected?.result ?? "尚未执行命令"}
          </output>
          <CommandDialogTrigger ref={trigger} render={<Button size="sm" variant="outline" />}>
            <Search aria-hidden="true" />打开命令面板
          </CommandDialogTrigger>
        </div>
        <CommandDialogPopup className="max-w-md" finalFocus={trigger}>
          <DialogTitle className="sr-only">教师工作台命令</DialogTitle>
          <DialogDescription className="sr-only">搜索或选择一条命令，执行后在样例中查看结果。</DialogDescription>
          <CommandChoices modal onSelect={(item) => { setSelected(item); setOpen(false); }} />
        </CommandDialogPopup>
      </CommandDialog>
      <Card className="min-w-0 rounded-(--ole-radius-floating) bg-muted">
        <CommandChoices onSelect={setSelected} />
      </Card>
    </section>
  );
}
