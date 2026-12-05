import { Button, Collapsible, CollapsiblePanel, CollapsibleTrigger, Textarea } from "@ole/ui";
import { ChevronDown, FileText, Plus } from "@ole/ui/icons";
import {
  AgentMessage, AgentThread, PromptSuggestions,
  type AgentActionView, type AgentMessageAction, type AgentMessagePart,
} from "@ole/ui/ai";
import { useId, useRef, useState } from "react";
import { GallerySelect } from "./gallery-select";
import { SandboxControls } from "./gallery-sandbox";
import "./agent-experience-demos.css";

interface ResearchRow {
  id: string;
  author: "林岚" | "研究助手";
  dateTime: string;
  time: string;
  paragraphs: readonly string[];
}

const decision = {
  summary: "入口只展示展名。把河岸平面图移到木凳旁，把口述史照片从窗边移到短墙。",
  entrance: "周四三组访客在门内停下读图，后面的人要绕行。进门先看见展名，走到木凳旁再停下来读图。",
  wall: "周六下午，西窗反光刚好盖住照片说明。短墙避开直射反光，移动后用原来的观展距离复查字号。",
} as const;

const fieldNotes = [
  {
    id: "first-observation", author: "林岚", dateTime: "2026-11-26T14:20:00+08:00", time: "11 月 26 日 14:20",
    paragraphs: ["周四现场笔记。四组访客中有三组刚进门就停下读平面图，后面的人只能从木凳旁绕过。"],
  },
  {
    id: "second-observation", author: "林岚", dateTime: "2026-11-28T15:10:00+08:00", time: "11 月 28 日 15:10",
    paragraphs: ["周六现场笔记。从木凳旁能读到照片标题，但西窗的反光会盖住下面两行说明。靠内的短墙读得清楚。"],
  },
] as const satisfies readonly ResearchRow[];

const history: readonly ResearchRow[] = [
  {
    id: "research-brief", author: "林岚", dateTime: "2026-11-26T10:05:00+08:00", time: "11 月 26 日 10:05",
    paragraphs: ["「沿河生活」只有一间小展厅。展名、河岸平面图和口述史照片都得留，先帮我找哪一处最影响进门。"],
  },
  fieldNotes[0],
  {
    id: "next-observation", author: "研究助手", dateTime: "2026-11-26T14:24:00+08:00", time: "11 月 26 日 14:24",
    paragraphs: ["把停下来读图的位置移到木凳旁，入口只留展名。周六再从门口和木凳两处看照片说明，记录哪一处会反光。"],
  },
  {
    id: "bench-constraint", author: "林岚", dateTime: "2026-11-28T13:50:00+08:00", time: "11 月 28 日 13:50",
    paragraphs: ["木凳本身不能挪。平面图的纸样先贴在它背后的墙上，看看坐下等候的人会不会挡住读图。"],
  },
  fieldNotes[1],
  {
    id: "placement-summary", author: "研究助手", dateTime: "2026-11-28T15:18:00+08:00", time: "11 月 28 日 15:18",
    paragraphs: [decision.summary, "先用纸样标出平面图的新位置，周一下午按原来的观展距离复测，再决定照片是否上墙。"],
  },
];

const followUp: readonly ResearchRow[] = [
  {
    id: "entrance-recheck", author: "林岚", dateTime: "2026-11-30T14:35:00+08:00", time: "11 月 30 日 14:35",
    paragraphs: ["入口复测完成。平面图纸样移到木凳旁后，两组访客都先走进展厅再停下读图，门口没有积人。"],
  },
  {
    id: "wall-recheck", author: "林岚", dateTime: "2026-11-30T15:20:00+08:00", time: "11 月 30 日 15:20",
    paragraphs: ["短墙复测完成。照片说明从木凳旁可以连续读完。周二先装一组照片，按这次的位置再检查一遍。"],
  },
];

function ResearchTimestamp({ dateTime, time }: Pick<ResearchRow, "dateTime" | "time">) {
  return <time dateTime={dateTime} className="text-xs font-normal text-muted-foreground tabular-nums">{time}</time>;
}

function ResearchMessage({ row }: { row: ResearchRow }) {
  return <AgentMessage align={row.author === "林岚" ? "end" : "start"}
    author={<AgentMessage.Header>
      <span className="agent-experience-author">{row.author}</span>
      <ResearchTimestamp dateTime={row.dateTime} time={row.time} />
    </AgentMessage.Header>}>
    <AgentMessage.Body>
      {row.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
    </AgentMessage.Body>
  </AgentMessage>;
}

const threadScenes = { history: "有现场笔记", empty: "空线程" } as const;

export function AgentThreadExperience() {
  const [scene, setScene] = useState<keyof typeof threadScenes>("history");
  const [received, setReceived] = useState(0);
  const title = useId();
  const rows = scene === "empty" ? [] : [...history, ...followUp.slice(0, received)];
  const latest = followUp[received - 1];

  return <section data-agent-experience="thread" aria-labelledby={title} className="agent-experience agent-experience-thread bg-card">
    <SandboxControls><GallerySelect label="会话记录" options={threadScenes} value={scene}
      onValueChange={(next) => { setScene(next); setReceived(0); }} /></SandboxControls>
    <header className="agent-experience-thread-heading">
      <h2 id={title} className="text-base font-semibold">沿河生活 · 展陈研究</h2>
      <p className="text-sm text-muted-foreground">入口动线与照片展墙</p>
    </header>
    <div className="agent-experience-history">
      <AgentThread>
        <AgentThread.Viewport conversationKey={scene} ariaLabel="展陈研究对话" rows={rows} announcement="off"
          empty={<AgentThread.Empty className="agent-experience-empty text-muted-foreground">还没有展陈研究记录</AgentThread.Empty>}
          renderRow={(row) => <ResearchMessage row={row} />} renderScrollButton={(props) => <AgentThread.ScrollButton {...props} />} />
      </AgentThread>
    </div>
    <footer className="agent-experience-thread-footer">
      <p role="status" className="text-sm text-muted-foreground tabular-nums">
        {scene === "empty" ? "尚未载入现场笔记" : latest ? "已载入 " + latest.time + " 的复测记录" : "11 月 26–28 日 · 两份现场笔记"}
      </p>
      {scene === "empty"
        ? <Button size="sm" variant="outline" onClick={() => setScene("history")}>载入现场笔记</Button>
        : <Button size="sm" variant="outline" disabled={received === followUp.length}
            onClick={() => setReceived((count) => count + 1)}><Plus />载入复测记录</Button>}
    </footer>
  </section>;
}

const messageSource = {
  conversationId: "riverside-exhibition",
  branchId: "site-research",
  messageId: "placement-recommendation",
};

const decisionParts: readonly AgentMessagePart[] = Object.entries(decision).map(([key, text]) => ({
  key, type: "text", format: "plain", visibility: "readable", text,
}));

const copyAction = { label: "复制建议", intent: { kind: "copy", source: messageSource } } as const;
const actionScenes = { ready: "可用动作", reading: "无动作", copying: "动作处理中", unavailable: "动作不可用" } as const;

const decisionTitles: Readonly<Record<string, string>> = { entrance: "入口", wall: "短墙" };

function FieldNoteReferences() {
  return <Collapsible className="agent-experience-references">
    <CollapsibleTrigger className="group" render={<Button size="sm" variant="ghost" />}>
      <FileText />现场笔记<span className="text-muted-foreground tabular-nums">2 份</span>
      <ChevronDown className="transition-transform ease-(--ole-motion-easing-standard) group-aria-expanded:rotate-180 motion-reduce:transition-none" />
    </CollapsibleTrigger>
    <CollapsiblePanel className="ease-(--ole-motion-easing-standard) motion-reduce:transition-none">
      <dl className="agent-experience-note-list text-ui-body">
        {fieldNotes.map((note) => <div key={note.id}>
          <dt><ResearchTimestamp dateTime={note.dateTime} time={note.time} /></dt>
          <dd>{note.paragraphs[0]}</dd>
        </div>)}
      </dl>
    </CollapsiblePanel>
  </Collapsible>;
}

export function AgentMessageExperience() {
  const [scene, setScene] = useState<keyof typeof actionScenes>("ready");
  const [status, setStatus] = useState("");
  const [adopted, setAdopted] = useState(false);
  const [copying, setCopying] = useState(false);
  const copyView: AgentActionView<AgentMessageAction> = scene === "unavailable"
    ? { ...copyAction, availability: "disabled", reason: "此会话未授予复制权限" }
    : scene === "copying" || copying
      ? { ...copyAction, availability: "in-progress", busyLabel: "正在复制" }
      : { ...copyAction, availability: "enabled" };

  async function handleAction(intent: AgentMessageAction) {
    if (intent.kind !== "copy") return;
    setCopying(true);
    try {
      await navigator.clipboard.writeText(Object.values(decision).join("\n\n"));
      setStatus("已复制布局建议");
    } catch {
      setStatus("剪贴板不可用，可选中正文复制");
    } finally {
      setCopying(false);
    }
  }

  return <section data-agent-experience="message" aria-label="展陈布局建议" className="agent-experience agent-experience-message">
    <SandboxControls><GallerySelect label="消息操作状态" options={actionScenes} value={scene}
      onValueChange={(next) => { setScene(next); setStatus(""); }} /></SandboxControls>
    <AgentMessage author={<AgentMessage.Header>
      <span className="agent-experience-author">研究助手</span>
      <ResearchTimestamp dateTime="2026-11-28T15:18:00+08:00" time="11 月 28 日 15:18" />
    </AgentMessage.Header>} messageActions={scene === "reading" ? undefined
      : <AgentMessage.Actions actions={[copyView]} onAction={handleAction}
          domainActions={scene !== "unavailable" && <Button size="sm" variant="ghost" aria-pressed={adopted}
            onClick={() => {
              setAdopted(!adopted);
              setStatus(adopted ? "已撤回布展决定" : "已记入布展决定");
            }}>{adopted ? "撤回采纳" : "采纳建议"}</Button>} />}>
      <AgentMessage.Body>
        <h2 className="agent-experience-message-title text-base font-semibold">入口留白，阅读移入展厅</h2>
        <AgentMessage.Parts parts={decisionParts} isStreaming={false} renderPart={({ part }) => {
          if (part.type !== "text") return null;
          const partTitle = decisionTitles[part.key];
          return partTitle
            ? <p className="agent-experience-decision"><strong>{partTitle}</strong><span>{part.text}</span></p>
            : <p>{part.text}</p>;
        }} />
        <FieldNoteReferences />
      </AgentMessage.Body>
    </AgentMessage>
    <p role="status" className="agent-experience-feedback text-sm text-muted-foreground">{status}</p>
  </section>;
}

const prompts = [
  { id: "brief", label: "整理给布展团队的变更清单", draft: "请根据两份现场笔记列一张布展变更清单，按入口、木凳旁和短墙分组，并标出需要复测的事项。" },
  { id: "checklist", label: "把入口动线做成现场复测表", draft: "请做一张入口动线复测表，记录访客停留位置、门口是否积人，以及平面图移位前后的区别。" },
  { id: "rewrite", label: "改写反光处的照片说明", draft: "请把口述史照片说明改成两行易读文字，保留受访者和拍摄地点，供短墙纸样试排。" },
];

export function PromptSuggestionsExperience() {
  const [draft, setDraft] = useState("");
  const [selected, setSelected] = useState("");
  const [sent, setSent] = useState("");
  const draftField = useRef<HTMLTextAreaElement>(null);
  const draftId = useId();

  return <section data-agent-experience="suggestions" aria-label="展陈研究建议" className="agent-experience agent-experience-suggestions">
    <p className="text-ui-body text-muted-foreground">沿河生活 · 布展前的下一步</p>
    <PromptSuggestions ariaLabel="研究建议" items={prompts} onSelect={(item) => {
      const prompt = prompts.find(({ id }) => id === item.id);
      if (!prompt) return;
      setDraft(prompt.draft);
      setSelected(prompt.label);
      draftField.current?.focus({ preventScroll: true });
    }} />
    <form className="agent-experience-draft" onSubmit={(event) => {
      event.preventDefault();
      const next = draft.trim();
      if (!next) return;
      setSent(next);
      setDraft("");
      setSelected("");
      draftField.current?.focus({ preventScroll: true });
    }}>
      <label htmlFor={draftId} className="text-sm font-medium">问题草稿</label>
      <Textarea id={draftId} ref={draftField} rows={3} value={draft} onChange={(event) => {
        setDraft(event.target.value);
        setSelected("");
      }} />
      <div className="agent-experience-draft-footer">
        <p role="status" className="text-sm text-muted-foreground">
          {selected ? "已填入「" + selected + "」" : sent && !draft ? "问题已发送" : ""}
        </p>
        <Button type="submit" size="sm" disabled={!draft.trim()}>发送问题</Button>
      </div>
    </form>
    {sent && <article className="agent-experience-sent" aria-label="已发送的问题">
      <p className="text-xs text-muted-foreground">林岚</p>
      <p className="text-ui-body">{sent}</p>
    </article>}
  </section>;
}
