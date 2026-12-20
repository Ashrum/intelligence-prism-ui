import { Button, TooltipProvider } from "@ole/ui";
import { AgentMessage, AgentThread, MessageMetadata, ThreadOutline, type MessageScrollerHandle, type ThreadOutlineItem } from "@ole/ui/ai";
import { Bookmark } from "@ole/ui/icons";
import { useLayoutEffect, useRef, useState } from "react";
import { GallerySelect } from "./gallery-select";

const turns = [
  ["用生活里的例子引出一次函数。", "可以从水箱注水开始。水箱里原有 10 升水，每分钟注入 3 升。请学生先猜一分钟、五分钟后分别有多少水，再把两组数写进表格。"],
  ["怎样让学生区分初始量与变化率？", "先遮住第一行，只比较相邻两次读数。每分钟都多 3 升，这个固定的差是变化率。再揭开起点，找出还没开始注水时的 10 升。"],
  ["把这个过程写成函数表达式。", "设注水时间为 x 分钟，水量为 y 升。两者满足 y = 3x + 10。在水箱装满之前，图像是从点 (0, 10) 出发的一段直线。"],
  ["若换成两个水箱，怎样设计对比？", "保持注水速度不变，第二个水箱起初有 4 升水。让两组学生在同一坐标系里画线，比较直线的方向和纵轴交点。"],
  ["给我一个常见误解和追问。", "学生可能说上面的水箱注水更快。可以追问：从第 2 分钟到第 3 分钟，两只水箱各增加了多少水？"],
  ["设计一道出口题，检查今天的理解。", "某水箱原有 8 升水，6 分钟后有 20 升水。假设速度不变，请写出函数表达式，并用一句话说明每个数的含义。"],
  ["怎样快速讲评这道题？", "先算每分钟的注水量，再写出 y = 2x + 8。"],
  ["怎么把两种解法联系起来？", "先让学生用表格计算每分钟的增量，再请同桌在图上标出同一段变化。把每分钟增加的 2 升和图上向右一格、向上两格对应起来。"],
  ["留一道可以带回家观察的问题。", "观察家里水杯接水的过程。记录开始时的水量和三次等间隔读数，解释什么时候可以用一次函数近似描述。写出停止接水后模型不再适用的原因。"],
] as const;

const examples = {
  normal: "常规预览", loading: "加载预览", readonly: "只读预览", failure: "收藏失败",
  formatting: "公式与长文本", paired: "回复受限", checking: "重验历史",
};
type Example = keyof typeof examples;
const sampleTitle = "\\# **求变化率** · [两份记录](https://example.invalid/records) " + "水量变化与坐标图像".repeat(5);
const sampleReply = "用 `C:\\work\\_temp\\a.txt` 验证 $$a * b = c$$，比较 a<b 且 c>d。**要点** [回看](https://example.invalid/notes) " +
  "\\\\\\ 测量结果与预测值的差异 mixedLongToken".repeat(9);

function OutlineSession({ state, example, branch, revoked }: {
  state: string; example: Example; branch: number; revoked: boolean;
}) {
  const scroller = useRef<MessageScrollerHandle>(null);
  const scopeKey = [state, example, branch, revoked].join("/");
  const [saved, setSaved] = useState<readonly string[]>([]);
  const [pending, setPending] = useState<string>();
  const [loaded, setLoaded] = useState(example !== "loading");
  const [receipt, setReceipt] = useState("");
  const [navigations, navigate] = useState(0);
  const [requests, request] = useState(0);
  const saving = useRef(false);
  const timer = useRef<number>(undefined);
  const live = useRef(true);
  useLayoutEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      window.clearTimeout(timer.current);
    };
  }, []);
  useLayoutEffect(() => {
    if (loaded || revoked) return;
    const hydration = window.setTimeout(() => { if (live.current) setLoaded(true); }, 2600);
    return () => window.clearTimeout(hydration);
  }, [loaded, revoked]);

  const visible = turns.slice(0, state === "short" ? 2 : turns.length);
  const dialogue = visible.map(([summary, reply], index) => branch % 2
    ? ["复习第 " + (index + 1) + " 轮的变化率。", "比较相同时间内的增量，找出表格中变化最快的一段。"] as const
    : [summary, reply] as const);
  const items: ThreadOutlineItem[] = dialogue.map(([summary, reply], index) => {
    const id = "ask-" + index;
    const restricted = revoked || example === "checking" || (state === "restricted" || example === "paired") && index === 2;
    if (restricted) return { id, scopeKey, state: "redacted" };
    if (!loaded) return { id, scopeKey, state: "readable", loading: true };
    return {
      id, scopeKey, state: "readable", bookmarked: saved.includes(id), bookmarkPending: !!pending,
      summary: example === "formatting" && !(branch % 2) ? sampleTitle : summary,
      reply: example === "formatting" && !(branch % 2) ? sampleReply : reply,
    };
  });
  function bookmark(id: string, next: boolean) {
    if (!live.current || saving.current || !items.some(item => item.id === id && item.state === "readable" && !item.loading)) return;
    saving.current = true;
    request(value => value + 1);
    setPending(id);
    setReceipt("正在保存…");
    timer.current = window.setTimeout(() => {
      if (!live.current) return;
      if (example === "failure") setReceipt("收藏未保存，请重试。");
      else {
        setSaved(previous => next ? [...previous, id] : previous.filter(key => key !== id));
        setReceipt(next ? "已在本次示例中收藏。" : "已取消收藏。");
      }
      saving.current = false;
      setPending(undefined);
    }, 680);
  }
  const rows = items.flatMap((item, index) => {
    const readable = item.state === "readable";
    const [ask, answer] = dialogue[index]!;
    return [
      { id: item.id, text: readable ? ask : "本轮内容受限" },
      { id: "reply-" + index, text: readable ? answer : "本轮内容受限" },
    ];
  });
  return <>
    <div className="flex min-h-0 flex-1 flex-col" data-outline-session={scopeKey}
      data-navigations={navigations} data-bookmark-requests={requests} data-saved={saved.length}>
      <AgentThread.Viewport ref={scroller} conversationKey={scopeKey} initialPosition="start" rows={rows}
        className="[&_[data-slot=message-scroller-content]]:max-w-[34rem]"
        outline={example !== "checking" && <ThreadOutline scopeKey={scopeKey} items={items}
          onBookmarkChange={example === "readonly" || revoked ? undefined : bookmark}
          onNavigate={id => {
            navigate(value => value + 1);
            scroller.current?.scrollToRow(id, { behavior: "smooth" });
          }} />}
        renderRow={(row, index) => <AgentMessage align={index % 2 === 0 ? "end" : "start"} userBubbleTone="neutral"
          metadata={<MessageMetadata>{turns.length - Math.floor(index / 2)} 分钟前</MessageMetadata>}>
          {row.text}
        </AgentMessage>} />
    </div>
    <div className="flex min-h-7 items-center justify-between gap-2 px-3 text-xs text-muted-foreground">
      <span role="status">{revoked ? "当前会话内容受限" : example === "checking" ? "正在重新核验历史" : receipt}</span>
      {!revoked && example !== "checking" && example !== "readonly" && <span className="inline-flex items-center gap-1">
        <Bookmark className="size-3.5" />已收藏 {saved.length} 轮
      </span>}
    </div>
  </>;
}

export default function ThreadOutlineSpecimen({ state }: { state: string }) {
  const [example, setExample] = useState<Example>("normal");
  const [branch, setBranch] = useState(0);
  const [revoked, setRevoked] = useState(false);
  const host = useRef<HTMLElement>(null);
  const restore = useRef(false);
  function replaceSession(change: () => void) {
    const active = host.current?.ownerDocument.activeElement;
    restore.current = !!active?.closest('[data-slot="ai-thread-preview"],[data-slot="ai-thread-outline"]');
    change();
  }
  useLayoutEffect(() => {
    const doc = host.current?.ownerDocument;
    if (restore.current && doc && doc.activeElement === doc.body) {
      host.current?.querySelector<HTMLElement>('[data-slot="message-scroller-viewport"]')?.focus({ preventScroll: true });
    }
    restore.current = false;
  }, [example, branch, revoked]);
  return <TooltipProvider>
    <section ref={host} data-stage-specimen="" className="mx-auto flex h-[min(74dvh,44rem)] min-h-80 w-full min-w-0 max-w-[88rem] flex-col text-foreground">
      <h3 className="px-3 py-2 text-ui-title">一次函数 · 从水量变化到图像</h3>
      <OutlineSession key={[state, example, branch, revoked].join("/")} {...{ state, example, branch, revoked }} />
      <footer aria-label="标本调试" className="flex flex-wrap items-center gap-1.5 border-t border-border px-2 pt-2 text-xs text-muted-foreground">
        <span className="me-1">标本调试</span>
        <GallerySelect label="预览条件" size="sm" value={example} options={examples} onValueChange={value => replaceSession(() => setExample(value))} />
        <Button size="xs" variant="ghost" onClick={() => replaceSession(() => setRevoked(!revoked))}>{revoked ? "重新授权" : "撤回权限"}</Button>
        <Button size="xs" variant="ghost" onClick={() => replaceSession(() => setBranch(value => value + 1))}>切换分支</Button>
      </footer>
    </section>
  </TooltipProvider>;
}
