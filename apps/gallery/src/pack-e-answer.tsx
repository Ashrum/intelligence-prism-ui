import { Button } from "@ole/ui";
import { AiStateChip, CodeBlock, Message, MessageScroller } from "@ole/ui/ai";
import { useLayoutEffect, useRef, useState } from "react";
import { SandboxControls } from "./gallery-sandbox";

const longLine = "用图像、函数值和变化率分别说明课堂观察。".repeat(12);
const exampleCode = `const chapters = ["函数", "概率"];
const learningNote = "${longLine}";
return chapters.map((chapter) => ({ chapter, questions: 3 }));`;

const chapterSample = {
  code: exampleCode,
  highlight: () => <><span className="agent-code-keyword">const</span>{exampleCode.slice(5)}</>,
};

const points = Array.from({ length: 25 }, (_, index) => {
  const x = index - 12;
  return `[${x}, ${2 * x + 1}]`;
});
const partialCode = `const points = [${points.slice(0, 3).join(", ")},`;
const pointsLine = ` points = [${points.join(", ")}];\n`;
const tableArguments = "(points.map(([x, y]) => ({ x, y, intercept: y - 2 * x })));";
const graphSample = {
  code: `const${pointsLine}console.table${tableArguments}`,
  highlight: () => <><span className="agent-code-keyword">const</span>{pointsLine}<strong>console.table</strong>{tableArguments}</>,
};

export function CodeOutput({ canExport, highlighted = false, language = "JavaScript", sample = chapterSample }: {
  canExport: boolean; highlighted?: boolean; language?: string | null; sample?: typeof chapterSample;
}) {
  const [receipt, setReceipt] = useState("");
  const copyIdentity = useRef(0);
  useLayoutEffect(() => () => { copyIdentity.current++; }, []);
  function copy(text: string) {
    const request = ++copyIdentity.current;
    const result = navigator.clipboard?.writeText(text);
    if (!result) {
      setReceipt("当前浏览器未提供可用剪贴板。");
      return;
    }
    void result.then(
      () => { if (request === copyIdentity.current) setReceipt("已复制示例代码。"); },
      () => { if (request === copyIdentity.current) setReceipt("复制失败，可再次复制。"); },
    );
  }
  return <>
    <CodeBlock code={sample.code} language={language ?? undefined}
      highlighted={highlighted ? sample.highlight() : undefined}
      onCopy={canExport ? copy : undefined} />
    {canExport && receipt && <p role="status" className="text-sm text-muted-foreground">{receipt}</p>}
  </>;
}

export function CodeBlockExample() {
  const [highlights, setHighlights] = useState(false);
  const [language, setLanguage] = useState(true);
  const [exportAccess, setExportAccess] = useState(false);
  return <div className="agent-fixture-stack">
    <SandboxControls>
      <Button size="sm" variant="outline" onClick={() => setHighlights(!highlights)}>{highlights ? "显示原始代码" : "显示高亮节点"}</Button>
      <Button size="sm" variant="outline" onClick={() => setLanguage(!language)}>{language ? "隐藏语言标签" : "显示语言标签"}</Button>
      <Button size="sm" variant="outline" onClick={() => setExportAccess(!exportAccess)}>{exportAccess ? "撤销导出许可" : "授予导出许可"}</Button>
    </SandboxControls>
    <div><AiStateChip>{exportAccess ? "可导出合成内容" : "仅可读"}</AiStateChip></div>
    <CodeOutput key={String(exportAccess)} canExport={exportAccess} highlighted={highlights} language={language ? "JavaScript" : null} />
  </div>;
}

type AnswerPhase = "idle" | "paragraph" | "fence" | "complete" | "failed" | "revoked";
const phaseLabels: Record<AnswerPhase, string> = {
  idle: "等待开始", paragraph: "已收到首段", fence: "代码围栏未闭合", complete: "回答接收完成", failed: "接收失败，已收到内容可继续阅读", revoked: "读取权限已撤销",
};

export function StreamedAnswer() {
  const [phase, setPhase] = useState<AnswerPhase>("idle");
  const [hasFence, setHasFence] = useState(false);
  const [highlighted, setHighlighted] = useState(false);
  const [exportAccess, setExportAccess] = useState(false);
  const readable = phase !== "idle" && phase !== "revoked";
  function restart() {
    setHighlighted(false);
    setHasFence(false);
    setPhase("paragraph");
  }
  function revoke() {
    setPhase("revoked");
    setExportAccess(false);
    setHasFence(false);
    setHighlighted(false);
  }
  return <div className="agent-fixture-stack">
    <div className="agent-controls">
      {(phase === "idle" || phase === "revoked") && <Button size="sm" variant="ai" onClick={restart}>{phase === "revoked" ? "恢复可读并重新开始" : "开始流式回答"}</Button>}
      {phase === "failed" && <Button size="sm" variant="outline" onClick={() => setPhase(hasFence ? "fence" : "paragraph")}>继续接收</Button>}
      {phase === "complete" && <Button size="sm" variant="outline" onClick={() => setHighlighted(!highlighted)}>{highlighted ? "查看原始代码" : "按需高亮"}</Button>}
    </div>
    {readable && <SandboxControls>
      {phase === "paragraph" && <Button size="sm" onClick={() => { setHasFence(true); setPhase("fence"); }}>接收代码围栏</Button>}
      {phase === "fence" && <Button size="sm" onClick={() => setPhase("complete")}>接收完成</Button>}
      {(phase === "paragraph" || phase === "fence") && <Button size="sm" variant="outline" onClick={() => setPhase("failed")}>模拟接收失败</Button>}
      <Button size="sm" variant="outline" onClick={() => setExportAccess(!exportAccess)}>{exportAccess ? "切换仅可读" : "授予合成导出许可"}</Button>
      <Button size="sm" variant="ghost" onClick={revoke}>撤销读取权限</Button>
    </SandboxControls>}
    <div role="status" className="agent-controls"><AiStateChip tone={phase === "failed" ? "error" : phase === "complete" ? "success" : "neutral"}>
      {phaseLabels[phase]}
    </AiStateChip>{readable && <span className="text-sm text-muted-foreground">{exportAccess ? "已获合成内容导出许可" : "仅可读"}</span>}</div>
    {readable && <div className="agent-scroll-stage">
      <MessageScroller conversationKey="answer-demo" rows={[{ id: "received" }]} renderRow={() => <Message author="Agent">
        <div className="grid w-full min-w-0 max-w-prose gap-3">
          <h2 className="text-block-title">怎样从一张表读出一次函数？</h2>
          <p>在黑板上写下三组坐标 <code>(0, 1)</code>、<code>(1, 3)</code>、<code>(2, 5)</code>。先让学生独立预测第四个点，再请同桌解释预测的依据。</p>
          {hasFence && <>
            <h3 className="font-semibold">从相邻两点看变化</h3>
            <ol className="list-decimal space-y-1 ps-5">
              <li>从第一个点移到第二个点，横坐标增加 1，纵坐标增加 2。再对照第二、三个点，这两个增量都相同。</li>
              <li>从第一个点直接移到第三个点，横坐标增加 2，纵坐标增加 4。请学生说明两次移动为什么得到相同的<strong>单位变化率</strong>。</li>
              <li>把三个点画在同一坐标系中，连成直线，标出它与纵轴的交点。用变化率和交点写出 <code>y = 2x + 1</code>。</li>
            </ol>
            <h3 className="font-semibold">用代码复核截距</h3>
            <p>下面记录了整数横坐标从 −12 到 12 的点。逐点计算 <code>y − 2x</code>，观察每一行的截距是否相同。</p>
            {phase === "complete"
              ? <CodeOutput key={String(exportAccess)} canExport={exportAccess} highlighted={highlighted} sample={graphSample} />
              : <CodeBlock code={partialCode} language="JavaScript" />}
          </>}
          {phase === "complete" && <>
            <h3 className="font-semibold">把数值带回图像</h3>
            <p>每一行的截距都是 1。任选一组负横坐标，让学生先用图像读出纵坐标，再用关系式验证，并解释直线为什么经过 <code>(0, 1)</code>。</p>
            <blockquote className="border-s-2 border-border ps-3">如果把图像整体向上平移 3 格，表中哪些数会变？哪一个变化规律会保留？</blockquote>
            <ul className="list-disc space-y-1 ps-5">
              <li>让学生用两种颜色描出平移前后的直线，分别标记它们与纵轴的交点。</li>
              <li>检查解释中是否同时出现“每向右 1 格就上升 2 格”和“纵轴交点从 1 变为 4”。最后请学生写出新关系式 <code>y = 2x + 4</code>。</li>
            </ul>
          </>}
        </div>
      </Message>} />
    </div>}
  </div>;
}
