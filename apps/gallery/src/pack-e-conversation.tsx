import { useEffect, useId, useRef, useState } from "react";
import {
  Button, Dialog, DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogPopup, DialogTitle, DialogTrigger,
  DrawerChannelHost, Field, FieldLabel, Input, PageStatePanel, useDrawerChannel, useLeaveGuard,
} from "@ole/ui";
import { AiStateChip, Message } from "@ole/ui/ai";
import { GallerySelect } from "./gallery-select";
import { SandboxControls } from "./gallery-sandbox";

const scenarios = { ready: "目录可用", failed: "首次失败", empty: "空目录", forbidden: "无权限" };
type DirectoryScenario = keyof typeof scenarios;
type Session = { id: string; title: string; archived?: boolean };
const sessions: Session[] = [
  { id: "a", title: "单元复习" },
  { id: "b", title: "课堂导入" },
  { id: "c", title: "上周课堂记录", archived: true },
];

export function ConversationDirectoryExample({ embedded }: { embedded: boolean }) {
  const drawer = useDrawerChannel();
  const [scenario, setScenario] = useState<DirectoryScenario>("ready");
  const [status, setStatus] = useState<DirectoryScenario | "loading">("ready");
  const [session, setSession] = useState<Session | undefined>(sessions[0]);
  const [created, setCreated] = useState<Session[]>([]);
  const timeout = useRef<number>(undefined);
  const openTrigger = useRef<HTMLButtonElement>(null);
  const sequence = useRef(0);
  const failedFirstRead = useRef(false);
  useEffect(() => () => window.clearTimeout(timeout.current), []);

  function load(result: DirectoryScenario) {
    window.clearTimeout(timeout.current);
    setStatus("loading");
    timeout.current = window.setTimeout(() => setStatus(result), 350);
  }

  function openDirectory() {
    openTrigger.current?.focus({ preventScroll: true });
    drawer.openRoot({ id: "conversation-list", host: "conversation-list", kind: "navigation", size: "md", title: "会话目录", mode: "readonly" });
    const initialFailure = scenario === "failed" && !failedFirstRead.current;
    if (initialFailure) failedFirstRead.current = true;
    load(initialFailure ? "failed" : scenario === "empty" && !created.length ? "empty" : scenario === "forbidden" ? "forbidden" : "ready");
  }

  function createConversation() {
    const next = { id: `created-${++sequence.current}`, title: `新会话 ${sequence.current}` };
    setCreated((previous) => [...previous, next]);
    setSession(next);
    setStatus("ready");
  }

  const directorySessions = scenario === "empty" ? created : [...sessions, ...created];
  return <div className="agent-fixture-stack" data-conversation-directory-open={embedded && drawer.state.views.length ? "" : undefined}>
    <header className="agent-controls">
      <Button ref={openTrigger} size="sm" variant="outline" aria-haspopup="dialog" onClick={openDirectory}>打开会话目录</Button>
    </header>
    <SandboxControls>
      <GallerySelect label="目录条件" options={scenarios} value={scenario} onValueChange={(next) => {
        window.clearTimeout(timeout.current);
        failedFirstRead.current = false;
        setScenario(next);
        setStatus(next);
        setCreated([]);
        setSession(next === "empty" || next === "forbidden" ? undefined : sessions[0]);
      }} />
    </SandboxControls>
    <section className={embedded ? "grid min-w-0 gap-(--ole-spacing-8)" : "agent-fixture-surface grid gap-3"} aria-label="当前会话">
      <div className="agent-controls">
        <h2 className="text-block-title">{session?.title ?? "尚未打开会话"}</h2>
        {session && <AiStateChip>{session.archived ? "已归档 · 只读" : "当前会话"}</AiStateChip>}
      </div>
      {session && <Message author={session.archived ? "教师" : "Agent"}>
        {session.archived ? "上周用两组不同的图像对照了相同的变化规律。" : "先梳理本节课的已知条件和核心问题。"}
      </Message>}
    </section>
    <DrawerChannelHost closeLabel="关闭会话目录" renderView={() => <div className="grid gap-3 p-3">
      {(status === "ready" || status === "empty") && <Button size="sm" variant="outline" className="w-fit" onClick={createConversation}>新建会话</Button>}
      {status === "loading" && <PageStatePanel state="loading" title="正在加载会话目录" />}
      {status === "empty" && <PageStatePanel state="empty" title="暂无会话" />}
      {status === "failed" && <PageStatePanel state="error" title="会话目录加载失败" description="本次目录读取未完成。" onRetry={() => load("ready")} />}
      {status === "forbidden" && <PageStatePanel state="forbidden" title="无权读取会话目录" />}
      {status === "ready" && <ul className="grid gap-1">
        {directorySessions.map((item) => <li key={item.id}>
          <Button size="sm" variant={item.id === session?.id ? "secondary" : "ghost"}
            aria-current={item.id === session?.id ? "true" : undefined} className="w-full justify-start"
            onClick={() => { setSession(item); drawer.requestExit("system"); }}>
            {item.title}{item.archived && <AiStateChip>已归档</AiStateChip>}
          </Button>
        </li>)}
      </ul>}
    </div>} />
  </div>;
}

const target = "https://www.w3.org/WAI/WCAG22/Understanding/reflow.html";

export function ExternalLinkExample({ portalReady }: { portalReady: boolean }) {
  const guard = useLeaveGuard();
  const trigger = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const accessButton = useRef<HTMLButtonElement>(null);
  const id = useId();
  const access = useRef({ allowed: true, revision: 0 });
  const [authorised, setAuthorised] = useState(true);
  const [open, setOpen] = useState(false);
  const [intent, setIntent] = useState<number>();
  const [draft, setDraft] = useState("先检查课堂资料在窄屏上的可读性。");
  const [opens, setOpens] = useState(0);
  const [receipt, setReceipt] = useState("");

  function changeAccess(allowed: boolean) {
    access.current = { allowed, revision: access.current.revision + 1 };
    setAuthorised(allowed);
    setOpen(false);
    if (!allowed) setReceipt("已撤销链接权限，待确认动作已经取消。");
  }

  function confirm() {
    if (intent === undefined) return;
    const intentId = `${id}:${intent}`;
    const valid = () => access.current.allowed && access.current.revision === intent && portalReady;
    guard.request({
      id: intentId, target,
      read: () => ({ intentId, target, valid: valid(), hosts: [] }),
      navigate: () => {
        if (!valid()) return;
        setOpens((count) => count + 1);
        setReceipt("已将此地址交给 Gallery 的合成打开端口。");
        setOpen(false);
      },
    });
  }

  return <div className="agent-fixture-stack">
    <section className="agent-fixture-surface grid gap-4" aria-label="包含站外资料的消息">
      <Message author="Agent">
        <p className="agent-reading">这份资料介绍窄屏下如何让普通内容顺序重排。</p>
        <Dialog open={open} onOpenChange={(next) => {
          if (next && (!access.current.allowed || !portalReady)) return;
          if (next) setIntent(access.current.revision);
          setOpen(next);
        }}>
          <DialogTrigger render={<Button ref={trigger} size="xs" variant="link" disabled={!authorised || !portalReady} />}>
            查看站外资料
          </DialogTrigger>
          <DialogPopup showCloseButton={false} initialFocus={cancel}
            finalFocus={() => access.current.allowed ? trigger.current : accessButton.current}>
            <DialogHeader>
              <DialogTitle>打开站外链接？</DialogTitle>
              <DialogDescription className="wrap-anywhere"><bdi>{target}</bdi></DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <div role="group" aria-label="演示设置" data-slot="sandbox-controls">
                <Button variant="ghost" size="sm" data-role="sandbox-control" onClick={() => changeAccess(false)}>模拟权限变更</Button>
              </div>
              <DialogClose render={<Button ref={cancel} variant="outline">取消</Button>} />
              <Button onClick={confirm}>打开链接</Button>
            </DialogFooter>
          </DialogPopup>
        </Dialog>
      </Message>
      <Field><FieldLabel>对话草稿</FieldLabel><Input value={draft} onChange={(event) => setDraft(event.target.value)} /></Field>
      <SandboxControls>
        <Button ref={accessButton} size="sm" variant="outline" onClick={() => changeAccess(!authorised)}>
          {authorised ? "撤销站外链接权限" : "恢复站外链接权限"}
        </Button>
      </SandboxControls>
      <p role="status" className="text-sm text-muted-foreground">已打开 {opens} 次。{receipt}</p>
    </section>
  </div>;
}
