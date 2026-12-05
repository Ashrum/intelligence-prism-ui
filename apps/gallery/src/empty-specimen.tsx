import {
  Button, Card, Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle,
} from "@ole/ui";
import { FileText, FolderOpen, Inbox, Plus, Search, type LucideIcon } from "lucide-react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { GallerySelect } from "./gallery-select";

const materialTypes = {
  all: "全部类型",
  handout: "讲义",
  practice: "随堂练习",
  report: "实验报告",
};
type MaterialType = keyof typeof materialTypes;

const sampleMaterials = [
  { name: "一次函数 · 课堂例题.pdf", type: "handout", detail: "讲义 · 2 页" },
  { name: "一次函数 · 斜率与截距练习.pdf", type: "practice", detail: "随堂练习 · 6 道题" },
] as const;
type Material = (typeof sampleMaterials)[number];

const materialsTitle = "还没有教学资料";

function EmptyMessage({ icon: Icon, title, description, plain, children }: {
  icon: LucideIcon;
  title: string;
  description: string;
  plain?: boolean;
  children?: ReactNode;
}) {
  return (
    <Empty className="min-h-52 gap-4 px-4 py-7 sm:px-6 md:py-8">
      <EmptyHeader>
        <EmptyMedia variant={plain ? "default" : "icon"} className="mb-3 text-muted-foreground">
          <Icon aria-hidden="true" className="size-5" />
        </EmptyMedia>
        <EmptyTitle className="text-ui-title"><h3>{title}</h3></EmptyTitle>
        <EmptyDescription className="text-ui-body">{description}</EmptyDescription>
      </EmptyHeader>
      {children && <EmptyContent>{children}</EmptyContent>}
    </Empty>
  );
}

function MaterialsList({ items }: { items: readonly Material[] }) {
  return (
    <ul aria-label="教学资料清单" className="divide-y divide-border">
      {items.map(({ name, detail }) => (
        <li key={name} className="flex min-w-0 items-start gap-3 px-4 py-3 sm:px-5">
          <FileText aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0">
            <p className="text-ui-body font-medium wrap-anywhere">{name}</p>
            <p className="text-ui-meta text-muted-foreground tabular-nums">{detail}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function NewMaterials() {
  const [added, setAdded] = useState(false);
  const listTitle = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    if (added) listTitle.current?.focus();
  }, [added]);

  if (added) {
    return (
      <div className="min-h-52">
        <header className="border-b border-border px-4 py-3 sm:px-5">
          <h3 ref={listTitle} tabIndex={-1} className="text-ui-title font-semibold">教学资料</h3>
          <p className="text-ui-meta text-muted-foreground">已加入 1 项示例资料</p>
        </header>
        <MaterialsList items={[sampleMaterials[0]]} />
      </div>
    );
  }

  return (
    <EmptyMessage icon={FolderOpen} title={materialsTitle} description="加入示例资料，查看一次函数课堂清单。">
      <Button size="sm" onClick={() => setAdded(true)}><Plus aria-hidden="true" />加入示例资料</Button>
    </EmptyMessage>
  );
}

function FilteredMaterials() {
  const [type, setType] = useState<MaterialType>("report");
  const filterTrigger = useRef<HTMLButtonElement>(null);
  const matches = sampleMaterials.filter((material) => type === "all" || material.type === type);

  function clearFilter() {
    setType("all");
    filterTrigger.current?.focus();
  }

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border px-4 py-3 sm:px-5">
        <p className="text-ui-action font-medium">教学资料</p>
        <GallerySelect label="资料类型" showLabel size="sm" options={materialTypes} value={type}
          onValueChange={setType} triggerRef={filterTrigger} />
      </header>
      <p role="status" className="sr-only">{matches.length ? `找到 ${matches.length} 项资料` : "没有符合筛选条件的资料"}</p>
      {matches.length ? (
        <div className="min-h-52"><MaterialsList items={matches} /></div>
      ) : (
        <EmptyMessage icon={Search} title="没有符合条件的资料" description="更换资料类型，或清除筛选查看全部资料。">
          <Button size="sm" variant="outline" onClick={clearFilter}>清除筛选</Button>
        </EmptyMessage>
      )}
    </>
  );
}

export default function EmptySpecimen({ state }: { state: string }) {
  return (
    <Card render={<section />} aria-label="空状态示例" data-stage-specimen="" data-visual-scope="component"
      className="mx-auto w-full min-w-0 max-w-xl rounded-(--ole-radius-floating) border-border">
      {state === "filtered" ? <FilteredMaterials /> : state === "notifications" ? (
        <EmptyMessage icon={Inbox} title="暂无通知" description="新的作业提交和复核消息会显示在这里。" plain />
      ) : <NewMaterials />}
    </Card>
  );
}

export function EmptyMiniature() {
  return (
    <Card className="w-full max-w-56 rounded-(--ole-radius-floating) border-border">
      <Empty className="gap-0 px-3 py-3 md:py-3">
        <EmptyHeader>
          <EmptyMedia variant="icon" className="mb-2"><FolderOpen aria-hidden="true" /></EmptyMedia>
          <EmptyTitle className="text-ui-body">{materialsTitle}</EmptyTitle>
        </EmptyHeader>
      </Empty>
    </Card>
  );
}
