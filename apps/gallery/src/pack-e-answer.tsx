import { Button } from "@ole/ui";
import { AiStateChip, CodeBlock, Message, MessageScroller } from "@ole/ui/ai";
import { useRef, useState } from "react";

const longLine = "用图像、函数值和变化率分别说明课堂观察。".repeat(12);
const exampleCode = `const chapters = ["函数", "概率"];
const learningNote = "${longLine}";
return chapters.map((chapter) => ({ chapter, questions: 3 }));`;

export function CodeOutput({ canExport, highlighted = false, language = "JavaScript" }: {
  canExport: boolean; highlighted?: boolean; language?: string | null;
}) {
  const [receipt, setReceipt] = useState("");
  const copyIdentity = useRef(0);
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
    <CodeBlock code={exampleCode} language={language ?? undefined}
      highlighted={highlighted ? <><span className="agent-code-keyword">const</span>{exampleCode.slice(5)}</> : undefined}
      onCopy={canExport ? copy : undefined} />
    {canExport && receipt && <p role="status" className="text-sm text-muted-foreground">{receipt}</p>}
  </>;
}

export function CodeBlockExample() {
  const [highlights, setHighlights] = useState(false);
  const [language, setLanguage] = useState(true);
  const [exportAccess, setExportAccess] = useState(false);
  return <div className="agent-fixture-stack">
    <div className="agent-controls">
      <Button size="sm" variant="outline" onClick={() => setHighlights(!highlights)}>{highlights ? "显示原始代码" : "显示高亮节点"}</Button>
      <Button size="sm" variant="outline" onClick={() => setLanguage(!language)}>{language ? "隐藏语言标签" : "显示语言标签"}</Button>
      <Button size="sm" variant="outline" onClick={() => setExportAccess(!exportAccess)}>{exportAccess ? "撤销导出许可" : "授予导出许可"}</Button>
      <AiStateChip>{exportAccess ? "可导出合成内容" : "仅可读"}</AiStateChip>
    </div>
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
      {phase === "paragraph" && <Button size="sm" onClick={() => { setHasFence(true); setPhase("fence"); }}>接收代码围栏</Button>}
      {phase === "fence" && <Button size="sm" onClick={() => setPhase("complete")}>接收完成</Button>}
      {(phase === "paragraph" || phase === "fence") && <Button size="sm" variant="outline" onClick={() => setPhase("failed")}>模拟接收失败</Button>}
      {phase === "failed" && <Button size="sm" variant="outline" onClick={() => setPhase(hasFence ? "fence" : "paragraph")}>继续接收</Button>}
      {phase === "complete" && <Button size="sm" variant="outline" onClick={() => setHighlighted(!highlighted)}>{highlighted ? "查看原始代码" : "按需高亮"}</Button>}
      {readable && <Button size="sm" variant="outline" onClick={() => setExportAccess(!exportAccess)}>{exportAccess ? "切换仅可读" : "授予合成导出许可"}</Button>}
      {readable && <Button size="sm" variant="ghost" onClick={revoke}>撤销读取权限</Button>}
    </div>
    <div role="status" className="agent-controls"><AiStateChip tone={phase === "failed" ? "error" : phase === "complete" ? "success" : "neutral"}>
      {phaseLabels[phase]}
    </AiStateChip>{readable && <span className="text-sm text-muted-foreground">{exportAccess ? "可复制合成内容" : "仅可读"}</span>}</div>
    {readable && <div className="agent-scroll-stage">
      <MessageScroller conversationKey="answer-demo" rows={[{ id: "received" }]} renderRow={() => <Message author="Agent">
        <div className="agent-reading grid gap-3">
          <p>先请学生比较一次函数的图像和表格，把相同的变化规律说清楚。</p>
          <ul className="list-disc ps-5"><li>用坐标说明每一步。</li><li>把发现写成可检查的课堂记录。</li></ul>
          {hasFence && <CodeOutput key={String(exportAccess)} canExport={exportAccess && phase === "complete"} highlighted={highlighted} />}
          {phase === "complete" && <p>请学生先用自己的语言归纳，再用不同的图像验证这个结论。</p>}
        </div>
      </Message>} />
    </div>}
  </div>;
}
