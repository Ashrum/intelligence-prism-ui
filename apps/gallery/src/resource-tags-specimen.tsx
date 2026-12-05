import {
  Button, Card, CardHeader, CardPanel, CardTitle, Empty, EmptyDescription,
  EmptyHeader, EmptyMedia, EmptyTitle, Label, TagsInput,
} from "@ole/ui";
import { FileText, Image, Presentation, Search } from "lucide-react";
import { useId, useLayoutEffect, useState } from "react";

const delimiters = [",", "，"];
const maxKeywords = 5;

const teachingResources = [
  { title: "一次函数的图像与性质", detail: "课件 · 12 页", Icon: Presentation, topics: ["斜率", "截距"] },
  { title: "从图像读取一次函数的斜率", detail: "练习 · 6 题", Icon: FileText, topics: ["读图", "斜率"] },
  { title: "出租车计费与一次函数", detail: "讲义 · 3 页", Icon: FileText, topics: ["建模", "实际应用"] },
  { title: "一次函数与坐标轴交点示意图", detail: "图片", Icon: Image, topics: ["读图", "截距"] },
  { title: "二次函数顶点与对称轴示意图", detail: "图片", Icon: Image, topics: ["读图", "抛物线"] },
  { title: "三角形全等判定例题", detail: "讲义 · 4 页", Icon: FileText, topics: ["几何", "证明"] },
];

function ResourceTagsFilter() {
  const titleId = useId();
  const inputId = useId();
  const [keywords, setKeywords] = useState<string[]>([]);
  const [inputVersion, setInputVersion] = useState(0);
  const matchingResources = teachingResources.filter(({ title, detail, topics }) => {
    const text = [title, detail, ...topics].join(" ");
    return keywords.every((keyword) => text.includes(keyword));
  });

  useLayoutEffect(() => {
    if (inputVersion > 0) document.getElementById(inputId)?.focus();
  }, [inputId, inputVersion]);

  function clearFilters() {
    setKeywords([]);
    // TagsInput owns the draft, so mount a fresh input before returning focus.
    setInputVersion((version) => version + 1);
  }

  return (
    <Card render={<section />} aria-labelledby={titleId} data-stage-specimen="" data-visual-scope="component"
      data-resource-tags-specimen="filter" className="mx-auto w-full min-w-0 max-w-xl">
      <CardHeader>
        <CardTitle id={titleId} render={<h3 />}>教学资料</CardTitle>
      </CardHeader>
      <CardPanel className="grid gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor={inputId} className="text-ui-action">关键词</Label>
          <TagsInput key={inputVersion} id={inputId} label="关键词" value={keywords} onValueChange={setKeywords}
            maxTags={maxKeywords} delimiters={delimiters} removeLabel={(keyword) => `移除 ${keyword}`}
            placeholder="输入关键词，按回车或逗号添加" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p role="status" className="text-ui-meta text-muted-foreground tabular-nums">
            {keywords.length === 0 ? `共 ${teachingResources.length} 项资料` : `同时匹配所有关键词，共 ${matchingResources.length} 项资料`}
          </p>
          <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
            清空筛选
          </Button>
        </div>
        {matchingResources.length > 0 ? (
          <ul aria-label="教学资料清单" className="divide-y divide-border border-t border-border">
            {matchingResources.map(({ title, detail, Icon, topics }) => (
              <li key={title} className="flex min-w-0 items-center gap-3 py-2">
                <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="wrap-anywhere text-ui-body font-medium">{title}</p>
                  <p className="flex flex-wrap items-baseline gap-x-3 text-ui-meta text-muted-foreground">
                    <span className="tabular-nums">{detail}</span>
                    <span className="wrap-anywhere">{topics.join(" · ")}</span>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty className="gap-0 border-t border-border px-4 py-6 md:py-6">
            <EmptyHeader>
              <EmptyMedia className="mb-2 text-muted-foreground"><Search aria-hidden="true" className="size-5" /></EmptyMedia>
              <EmptyTitle className="text-ui-title">没有匹配的教学资料</EmptyTitle>
              <EmptyDescription className="text-ui-body">移除部分关键词，或清空筛选查看全部资料。</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </CardPanel>
    </Card>
  );
}

export default function ResourceTagsSpecimen({ state }: { state: string }) {
  return state === "filter" ? <ResourceTagsFilter /> : null;
}
