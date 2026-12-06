import { ResizableHandle, ResizablePanel, ResizablePanelGroup, ToggleGroup, ToggleGroupItem } from "@ole/ui";
import { FileText } from "lucide-react";
import { useId, useState } from "react";
import "./resizable-specimen.css";

const handouts = [
  {
    id: "graph",
    title: "用两点画直线",
    kind: "课前讲义",
    introduction: "一次函数的图像是一条直线。先找两组对应的量，在坐标系中标出两点，就能画出这条直线。",
    example: "水箱原有 10 升水，每分钟注入 2 升。用横轴表示时间、纵轴表示水量，标出开始时的 10 升和第 5 分钟的 20 升。连接两点，就能读出前 5 分钟的注水过程。",
    question: "第 3 分钟水箱里有多少水？先从图上读数，再用起始水量和每分钟的注水量核对。",
  },
  {
    id: "rate",
    title: "从图像看变化率",
    kind: "课堂例题",
    introduction: "比较两条图线的倾斜程度前，先核对两幅图的横轴和纵轴刻度。变化率要根据两个点之间实际增加的量计算。",
    example: "甲水箱 5 分钟增加 10 升，乙水箱 5 分钟增加 15 升。在同一坐标系中，从两条图线上分别读出这段变化，可得甲每分钟增加 2 升，乙每分钟增加 3 升。",
    question: "如果甲水箱开始时的水更多，它对应的图线会更陡吗？分别比较两条图线的起点和每分钟增加的水量。",
  },
  {
    id: "intercept",
    title: "读懂纵轴截距",
    kind: "练习讲评",
    introduction: "在注水图中，纵轴上的点对应时间为零。图线和纵轴交于哪一格，水箱开始时就有多少水。",
    example: "水箱开始时有 6 升水，4 分钟后有 14 升。图线从纵轴上的 6 升开始。水量增加了 8 升，说明平均每分钟增加 2 升。本题假设注水速度恒定，所以画成直线。",
    question: "保持每分钟的注水量不变，只把起始水量改为 10 升。两条图线有什么关系？在同一坐标系中画出来核对。",
  },
] as const;

export default function HandoutSplitSpecimen({ state }: { state: string }) {
  const id = useId();
  const directoryHeading = `${id}-directory-title`;
  const readingHeading = `${id}-reading-title`;
  const resizeHint = `${id}-resize-hint`;
  const [handout, setHandout] = useState<(typeof handouts)[number]>(handouts[0]);

  return (
    <section aria-label="讲义对照阅读" data-stage-specimen="" data-visual-scope="component"
      data-handout-split-specimen={state} className="mx-auto w-full min-w-0 max-w-3xl">
      <ResizablePanelGroup orientation="horizontal"
        className="h-[26rem] rounded-(--ole-radius-floating) border border-border bg-card text-card-foreground">
        <ResizablePanel id={`${id}-directory`} defaultSize="35%" minSize="25%">
          <div className="@container h-full overflow-auto px-2 py-4 sm:px-3">
            <h2 id={directoryHeading} className="px-1 pb-3 text-ui-meta font-semibold">讲义目录</h2>
            <ToggleGroup className="w-full gap-1" orientation="vertical" size="sm" aria-labelledby={directoryHeading}
              value={[handout.id]} onValueChange={([nextId]) => {
                const nextHandout = handouts.find((item) => item.id === nextId);
                if (nextHandout) setHandout(nextHandout);
              }}>
              {handouts.map((item) => (
                <ToggleGroupItem key={item.id} value={item.id} aria-controls={`${id}-reading`}
                  className="w-full justify-start gap-2 px-2 py-2 text-start whitespace-normal">
                  <FileText aria-hidden="true" className="hidden size-4 @min-[8rem]:block" />
                  <span className="min-w-0 wrap-anywhere">{item.title}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
        </ResizablePanel>
        <ResizableHandle withHandle className="resizable-specimen-handle"
          aria-label="调整目录和正文宽度" aria-describedby={resizeHint} />
        <ResizablePanel id={`${id}-body`} defaultSize="65%" minSize="45%">
          <article key={handout.id} id={`${id}-reading`} tabIndex={0} aria-labelledby={readingHeading}
            data-handout-reading={handout.id} className="@container h-full overflow-auto rounded-e-(--ole-radius-floating)
              outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2">
            <div className="max-w-[58ch] px-3 py-4 @min-[16rem]:px-5 @min-[24rem]:px-6">
              <header className="border-b border-border pb-3">
                <p className="text-ui-meta text-muted-foreground">八年级数学 · {handout.kind}</p>
                <h2 id={readingHeading} className="mt-1 text-ui-title">{handout.title}</h2>
              </header>
              <div className="grid gap-3 pt-3 text-read-body font-normal">
                <p>{handout.introduction}</p>
                <div>
                  <h3 className="mb-1 font-semibold">注水问题</h3>
                  <p>{handout.example}</p>
                </div>
                <div>
                  <h3 className="mb-1 font-semibold">对照思考</h3>
                  <p>{handout.question}</p>
                </div>
              </div>
            </div>
          </article>
        </ResizablePanel>
      </ResizablePanelGroup>
      <p id={resizeHint} className="mt-2 text-ui-meta text-muted-foreground">
        拖动分隔条或聚焦后按左右方向键调整宽度，双击恢复默认比例。
      </p>
    </section>
  );
}
