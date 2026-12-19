import { TooltipProvider } from "@ole/ui";
import { AgentMessage, AgentThread, MessageMetadata, ThreadOutline, type MessageScrollerHandle, type ThreadOutlineItem } from "@ole/ui/ai";
import { useRef } from "react";

const turns = [
  ["用生活里的例子引出一次函数。", "可以从水箱注水开始。水箱里原有 10 升水，每分钟注入 3 升。请学生先猜一分钟、五分钟后分别有多少水，再把两组数写进表格。"],
  ["怎样让学生区分初始量与变化率？", "先遮住第一行，只比较相邻两次读数。每分钟都多 3 升，这个固定的差是变化率。再揭开起点，找出还没开始注水时的 10 升。"],
  ["把这个过程写成函数表达式。", "设注水时间为 x 分钟，水量为 y 升。两者满足 y = 3x + 10。在水箱装满之前，图像是从点 (0, 10) 出发的一段直线。"],
  ["若换成两个水箱，怎样设计对比？", "保持注水速度不变，第二个水箱起初有 4 升水。让两组学生在同一坐标系里画线，比较直线的方向和纵轴交点。"],
  ["给我一个常见误解和追问。", "学生可能说上面的水箱注水更快。可以追问：从第 2 分钟到第 3 分钟，两只水箱各增加了多少水？"],
  ["设计一道出口题，检查今天的理解。", "某水箱原有 8 升水，6 分钟后有 20 升水。假设速度不变，请写出函数表达式，并用一句话说明每个数的含义。"],
  ["怎样快速讲评这道题？", "先请同学说明 20 − 8 表示什么，再解释为什么要除以 6。板书 y = 2x + 8，最后代入 6 分钟核验结果。"],
] as const;

export default function ThreadOutlineSpecimen({ state }: { state: string }) {
  const scroller = useRef<MessageScrollerHandle>(null);
  const items: ThreadOutlineItem[] = turns.slice(0, state === "short" ? 2 : turns.length).map(([text], index) => ({
    id: "ask-" + index, state: state === "restricted" && index === 2 ? "redacted" : "readable", summary: text,
  }));
  const rows = items.flatMap((item, index) => [item, { id: "reply-" + index, state: item.state, summary: turns[index]![1] }]);
  return <TooltipProvider>
    <section data-stage-specimen="" className="mx-auto flex h-[min(72dvh,42rem)] w-full min-w-0 max-w-6xl flex-col text-foreground">
      <h3 className="mx-auto w-full max-w-xl px-3 pt-3 pb-2 text-ui-title">一次函数 · 从水量变化到图像</h3>
      <AgentThread.Viewport ref={scroller} conversationKey={state} initialPosition="start" rows={rows}
        className="[&_[data-slot=message-scroller-content]]:mx-auto [&_[data-slot=message-scroller-content]]:max-w-xl"
        outline={<ThreadOutline items={items} onNavigate={id => scroller.current?.scrollToRow(id, { behavior: "smooth" })} />}
        renderRow={(row, index) => <AgentMessage align={index % 2 === 0 ? "end" : "start"} userBubbleTone="neutral"
          metadata={<MessageMetadata>{8 - Math.floor(index / 2)} 分钟前</MessageMetadata>}>
          {row.state === "readable" ? row.summary : "本轮内容受限"}
        </AgentMessage>} />
    </section>
  </TooltipProvider>;
}
