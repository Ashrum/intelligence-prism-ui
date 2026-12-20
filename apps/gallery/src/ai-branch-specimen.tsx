import { Button } from "@ole/ui";
import { AgentMessage, MessageMetadata, PromptSuggestions } from "@ole/ui/ai";
import { useState } from "react";

const versions = [
  { id: "first", label: "初稿", metadata: "09:10 · 先估算", content: "先不计算，三分之一加四分之一的和比二分之一大吗？为什么？" },
  { id: "strip", label: "图示版", metadata: "09:18 · 统一分数单位", content: "两条一样长的纸带，一条涂了三分之一，另一条涂了四分之一。怎样重新分格，才能直接数出一共涂了多少格？" },
  { id: "follow", label: "追问版", metadata: "09:26 · 比较两种方法", content: "有人把纸带分成 12 格，有人分成 24 格。两种方法都能把涂色的部分加起来吗？说说你的理由。" },
];

export function VersionExample({ single }: { single: boolean }) {
  const [value, setValue] = useState(single ? "first" : "strip");
  const [restricted, setRestricted] = useState(false);
  const [answer, setAnswer] = useState("");
  const scopeKey = restricted ? "fractions:limited" : "fractions:teacher";
  return <section aria-label="课堂追问" className="grid min-w-0 gap-4">
    <AgentMessage align="end">帮我设计一个课堂追问，让学生说清异分母分数为什么要先通分。</AgentMessage>
    <AgentMessage aria-label="课堂追问版本" branch={{ value, scopeKey, onValueChange: next => {
      setValue(next);
      setAnswer("");
    }, versions: (single ? versions.slice(0, 1) : versions).map(item =>
      restricted ? { id: item.id, scopeKey, access: "revoked", label: "受限" } : {
        ...item, access: "public", scopeKey, projectionKey: scopeKey, allowTextExport: true,
        content: <div className="grid gap-2"><h3 className="text-ui-title">{item.label}</h3><p>{item.content}</p></div>,
        metadata: <MessageMetadata>{item.metadata}</MessageMetadata>,
        suggestions: <div className="grid gap-2">
          <PromptSuggestions ariaLabel="追问建议" items={[{ id: "purpose", label: "查看设计意图" }]}
            onSelect={() => setAnswer(`${item.label}希望学生先关注“${item.metadata.split(" · ")[1]}”，再解释自己的做法。`)} />
          {answer && <p role="status" className="text-sm">{answer}</p>}
        </div>,
      }) }} />
    <footer aria-label="标本调试" className="flex items-center gap-2 border-t border-border pt-2 text-xs text-muted-foreground">
      标本调试
      <Button size="xs" variant="ghost" onClick={() => { setAnswer(""); setRestricted(!restricted); }}>
        {restricted ? "恢复阅读" : "撤回阅读权限"}
      </Button>
    </footer>
  </section>;
}
