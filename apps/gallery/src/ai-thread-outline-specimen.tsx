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

// The long lesson keeps the original nine turns, then moves from modelling to review.
const denseTurns = [
  ...turns.map(([ask, answer], i) => [ask, answer, [
    "从水箱的起始水量讲起", "先看增量，再找起点", "用一个式子描述水量", "两条直线，两个起点",
    "水位更高，注水就更快吗？", "用两次读数反推关系式", "先算每分钟的变化", "表格和图像说的是同件事", "一只水杯的家庭实验",
  ][i]] as const),
  ["水箱容量是 40 升，图像画到哪里？", "当 3x + 10 = 40 时，x = 10。只画从第 0 分钟到第 10 分钟的线段，两个端点都保留。", "让图像停在装满的时刻"],
  ["装满后还开着水龙头呢？", "假设多余的水会溢出，水箱内的水量保持 40 升。让学生用一段水平线接在原图后面。", "水量不变，时间继续"],
  ["如何在同一张图上表示暂停？", "先注水 4 分钟，再暂停 2 分钟。第 4 分钟和第 6 分钟水量都是 22 升，中间画水平线段。", "用水平线表示暂停"],
  ["反过来放水怎么讲？", "水箱里有 30 升水，每分钟放出 2 升。先写出 30、28、26 三个数，再请学生画出下降的线段。", "从增加过渡到减少"],
  ["负号表示水量是负数吗？", "负号说明每过一分钟，水量就少 2 升。第 5 分钟还有 20 升，实际水量不会低于零。", "分清变化方向和剩余量"],
  ["为什么不能一直画下去？", "让学生计算第 16 分钟的理论值，再回到水箱判断它是否可能。第 15 分钟水就放完了。", "用实际情境检验定义域"],
  ["如何让学生自己选坐标轴？", "请学生说明哪个量可以由自己控制，哪个量需要观察。约定横轴记录时间，纵轴记录水量，别漏写单位。", "先认变量，再定坐标"],
  ["纵轴每格表示多少升合适？", "如果有 10 格、最大水量是 40 升，可以每格表示 5 升。图像会占 8 格，留出写标注的空间。", "给读数留出空间"],
  ["想检查学生有没有读反坐标。", "指出点 (4, 22)，请学生先说时间，再说水量。最后让他用完整的一句话解释这个点。", "一个点，两种读数"],
  ["不从零开始记录怎么办？", "只给出第 2 分钟 16 升、第 6 分钟 28 升。先求四分钟的总增量，再平均到每一分钟。", "由两次读数求变化率"],
  ["两次测量间隔不同，能直接比吗？", "甲两分钟增加 8 升，乙三分钟增加 9 升。按每分钟比较，甲增加 4 升，乙增加 3 升。", "把时间间隔统一到一分钟"],
  ["怎样反推最初的水量？", "第 2 分钟有 16 升，每分钟增加 3 升。沿时间轴退回两分钟，减去 6 升，就得到起始的 10 升。", "沿着时间轴往回走"],
  ["若两组用不同单位测量呢？", "一组用秒，一组用分钟。先把每分钟 3 升换成每秒 0.05 升，再决定两张表如何对齐。", "单位变了，速度没变"],
  ["安排一个全班都能参与的中段活动。", "两人一组，一人只看图像描述起点和每分钟的变化，另一人根据口述画图。交换原图，标出两幅图第一次出现差异的位置。", "背对背画一张水量图"],
  ["给描述者一条限制。", "只能说起始水量、每分钟增加的水量和停止时间。不要报出每个点的坐标，让同伴自己推算。", "用三个条件还原图像"],
  ["怎么评价两张图是否相同？", "先核查横纵轴的量和单位，再比较起点、变化率及结束时间。纸上的角度相同并不足以说明变化率相同。", "比较数量关系而非外观"],
  ["怎样演示坐标缩放的影响？", "把同一组数据画两次，第二张图的纵轴每格表示原来的两倍。让学生比较两条线的倾斜程度和实际速度。", "同一组数据，两种比例尺"],
  ["有没有适合小组的挑战题？", "甲从 10 升开始，每分钟加 3 升。乙从 4 升开始，每分钟加 5 升。请预测两箱何时水量相同。", "两只水箱什么时候一样满？"],
  ["先用表格解这道题。", "依次列出第 0 到第 3 分钟的读数。甲为 10、13、16、19，乙为 4、9、14、19。", "第 3 分钟都到达 19 升"],
  ["再用方程验证。", "设经过 x 分钟两箱水量相同，列式 10 + 3x = 4 + 5x。解得 x = 3，代入两边都得到 19。", "把相等条件写成方程"],
  ["交点的两个坐标各是什么意思？", "交点是 (3, 19)。横坐标表示经过 3 分钟，纵坐标表示此刻两只水箱里各有 19 升水。", "用一句话解释交点"],
  ["如果乙的容量只有 15 升呢？", "乙在第 2.2 分钟已装满。此时甲有 16.6 升，此后继续增加。原先求出的交点已经超出有效范围。", "先核对容量再接受解"],
  ["平行的两条线会相遇吗？", "若两箱每分钟都增加 3 升，起始水量相差 6 升，在任一水箱装满前，这个差值始终不变。", "保持不变的水量差"],
  ["换一题训练读图。", "图像经过 (1, 12) 和 (4, 24)。请读出这段时间内多了多少水，再写出每分钟增加的水量。", "从两点读出单位增量"],
  ["学生直接用 24 除以 4，怎么追问？", "问他第 0 分钟是否一定没有水。让他用每分钟 6 升的假设算第 1 分钟，看看能否得到图上的 12 升。", "检查是否默认从零开始"],
  ["给需要帮助的同学一张提示卡。", "先圈出两次读数，再写出相隔几分钟。用水量之差除以时间之差，最后带上每分钟多少升的单位。", "读数、求差、写单位"],
  ["给学有余力的同学一道变式。", "给出变化率为 4 升每分钟，要求设计三组不同的起始水量，再解释三张图为什么互相平行。", "固定斜率，改变截距"],
  ["怎样收集课堂反馈？", "请每人交一张便签，正面写出今天最有用的一个图像信息，背面写一个仍然拿不准的问题。", "一张双面便签"],
  ["讲评先看哪一类答案？", "先展示两份计算相同但单位不同的解答。让学生判断哪一份能回答注水速度的问题，再核对计算。", "从单位入手讲评"],
  ["帮我设计一题判断题。", "某水箱每分钟注入 3 升，10 分钟后一定有 30 升水。请判断并说明还缺少什么条件。", "总量是否等于增量？"],
  ["给出一个反例。", "取容量为 60 升、起初有 8 升水的水箱。连续注水 10 分钟后会有 38 升，已经足以推翻原说法。", "用具体读数检验判断"],
  ["能把情境换成骑行吗？", "小林离家 2 千米后开始计时，每小时继续骑行 12 千米。假设沿直路匀速远离家，写出离家距离和时间的关系。", "把水量模型迁移到路程"],
  ["这道题里的初始量是什么？", "计时开始时，小林已经离家 2 千米。请学生在纵轴上先标出这个点，再画出骑行后的变化。", "计时起点决定初始量"],
  ["用一分钟做课堂总结。", "请学生用自己的话解释图像从哪里开始、每个单位时间如何变化、到哪里结束。每一项都要能在题目里找到依据。", "用三个问题回顾一条线"],
  ["明天课前用什么问题复习？", "展示两条起点不同却互相平行的线，请学生为它们编一个生活故事，并指出其中哪个量始终相同。", "从两条平行线讲起"],
  ["最后给我一份板书提纲。", "左侧保留两次测量的表格，中间画出对应线段，右侧写出关系式。用相同的符号标记起始量、每分钟的变化量和有效时间。", "把表格、图像和关系式连起来"],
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

  const visible = state === "dense" ? denseTurns : state === "short" ? turns.slice(0, 2) : turns;
  const dialogue = visible.map(([summary, reply, heading], index) => branch % 2
    ? ["复习第 " + (index + 1) + " 轮的变化率。", "比较相同时间内的增量，找出表格中变化最快的一段。", undefined] as const
    : [summary, reply, heading] as const);
  const items: ThreadOutlineItem[] = dialogue.map(([summary, reply, replyTitle], index) => {
    const id = "ask-" + index;
    const restricted = revoked || example === "checking" || (state === "restricted" || example === "paired") && index === 2;
    if (restricted) return { id, scopeKey, state: "redacted" };
    if (!loaded) return { id, scopeKey, state: "readable", loading: true };
    return {
      id, scopeKey, state: "readable", bookmarked: saved.includes(id), bookmarkPending: !!pending,
      summary: example === "formatting" && !(branch % 2) ? sampleTitle : summary,
      replyTitle: example === "formatting" ? undefined : replyTitle,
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
        className="[&_[data-slot=message-scroller-content]]:ms-auto [&_[data-slot=message-scroller-content]]:max-w-[34rem]"
        outline={example !== "checking" && <ThreadOutline scopeKey={scopeKey} items={items}
          onBookmarkChange={example === "readonly" || revoked ? undefined : bookmark}
          onNavigate={id => {
            navigate(value => value + 1);
            scroller.current?.scrollToRow(id, { behavior: "smooth" });
          }} />}
        renderRow={(row, index) => <AgentMessage align={index % 2 === 0 ? "end" : "start"} userBubbleTone="neutral"
          metadata={<MessageMetadata>{visible.length - Math.floor(index / 2)} 分钟前</MessageMetadata>}>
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
      <h3 className="px-3 py-2 text-ui-title">一次函数 · 从水量变化到图像{state === "dense" && " · 45 轮"}</h3>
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
