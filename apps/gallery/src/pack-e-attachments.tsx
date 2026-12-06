import { Button, PageStatePanel, SplitReviewPane } from "@ole/ui";
import { AiStateChip, Attachment, Message, type AttachmentIdentity } from "@ole/ui/ai";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { GallerySelect } from "./gallery-select";
import { SandboxControls } from "./gallery-sandbox";
import coordinateImage from "./fixtures/coordinate-example.png";
import coordinateVideo from "./fixtures/coordinate-example.webm";
import { PreviewToolbar, PreviewToolbarPager } from "./preview-toolbar";
import { PreviewZoomControls, usePreviewZoom } from "./preview-zoom";

const scenarios = { normal: "可读取附件", index: "附件列表首次失败", preview: "预览首次失败", empty: "无附件" };
type Scenario = keyof typeof scenarios;
type Load = "ready" | "loading" | "error" | "empty";
type Format = "pdf" | "txt" | "docx" | "image" | "video" | "doc";
interface ExampleFile {
  fileId: string;
  version: string;
  title: string;
  format: Format;
  text?: string;
  previewUnavailable?: boolean;
}
const messages: { id: string; label: string; body: string; files: ExampleFile[] }[] = [
  { id: "before-class", label: "课前材料", body: "这次课堂讨论用到讲义、坐标图和各组的观察记录。", files: [
    { fileId: "handout", version: "V1", format: "pdf", title: "课堂练习讲义.pdf" },
    { fileId: "observation", version: "V1", format: "txt", title: "课堂观察记录.txt",
      text: "课堂观察记录\n学生用三组坐标验证图像经过同一个交点。\n下一轮让学生尝试解释图像平移。" },
    { fileId: "outline", version: "V1", format: "docx", title: "复习提纲.docx" },
    { fileId: "graph", version: "V1", format: "image", title: "坐标图像.png" },
    { fileId: "animation", version: "V1", format: "video", title: "点沿函数图像移动.webm" },
    { fileId: "worksheet", version: "V1", format: "doc", title: "旧版导学案.doc" },
    { fileId: "group-notes", version: "V1", format: "txt", title: "分组观察.txt", text: "课前观察：先猜想斜率变化时直线会怎样转动。" },
  ] },
  { id: "after-class", label: "课后订正", body: "小组补充了验证结果，这条消息保存第二版记录及复盘材料。", files: [
    { fileId: "group-notes", version: "V2", format: "txt", title: "分组观察.txt", text: "课后验证：截距相同时，两条直线在纵轴相交。" },
    { fileId: "discussion", version: "V1", format: "txt", title: "一次函数课堂讨论与各小组课后复盘补充记录.txt", text: "小组复盘：用第二组数据复查了交点的位置。" },
    { fileId: "transcript", version: "V1", format: "txt", title: "课堂访谈整理.txt", previewUnavailable: true },
  ] },
];
const conversationId = "function-discussion";
function identityFor(messageId: string, file: ExampleFile): AttachmentIdentity {
  return { conversationId, messageId, fileId: file.fileId, version: file.version };
}
function attachmentKey({ conversationId, messageId, fileId, version }: AttachmentIdentity) {
  return JSON.stringify([conversationId, messageId, fileId, version]);
}
function resolveAttachment(identity: AttachmentIdentity) {
  const owner = messages.find((item) => identity.conversationId === conversationId && item.id === identity.messageId);
  const file = owner?.files.find((item) => item.fileId === identity.fileId && item.version === identity.version);
  if (owner && file) return { owner, file };
}
interface PreviewRequest { identity: AttachmentIdentity; result: "ready" | "error" }

export function OriginalAttachmentExample() {
  const [scenario, setScenario] = useState<Scenario>("normal");
  const [index, setIndex] = useState<Load>("ready");
  const [request, setRequest] = useState<PreviewRequest>();
  const [settled, setSettled] = useState<PreviewRequest>();
  const [access, setAccess] = useState(true);
  const [exportAccess, setExportAccess] = useState(false);
  const [revoked, setRevoked] = useState<ReadonlySet<string>>(new Set());
  const [receipt, setReceipt] = useState("");
  const indexTimer = useRef<number>(undefined);
  const source = useRef<{ button: HTMLButtonElement; message: HTMLElement | null }>(undefined);
  const returning = useRef(false);
  const permission = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const failedPreviews = useRef(new Set<string>());
  const active = access && request && !revoked.has(attachmentKey(request.identity)) ? resolveAttachment(request.identity) : undefined;
  const preview = request && settled === request ? request.result : "loading";
  const neighbors = active?.owner.files.filter((file) => !file.previewUnavailable &&
    !revoked.has(attachmentKey(identityFor(active.owner.id, file)))) ?? [];
  const position = active ? neighbors.indexOf(active.file) : -1;

  useEffect(() => () => window.clearTimeout(indexTimer.current), []);
  useEffect(() => {
    if (!request) return;
    const timer = window.setTimeout(() => setSettled(request), 320);
    return () => window.clearTimeout(timer);
  }, [request]);
  useLayoutEffect(() => {
    if (request) heading.current?.focus({ preventScroll: true });
    else if (returning.current) {
      const origin = source.current;
      const target = origin?.button.isConnected ? origin.button : origin?.message;
      (target?.isConnected ? target : permission.current)?.focus();
    }
    returning.current = false;
  }, [request]);

  function loadIndex(result: Load) {
    window.clearTimeout(indexTimer.current);
    setIndex("loading");
    indexTimer.current = window.setTimeout(() => setIndex(result), 320);
  }
  function openFile(identity: AttachmentIdentity, trigger?: HTMLButtonElement) {
    const key = attachmentKey(identity);
    const selected = resolveAttachment(identity);
    if (!access || index !== "ready" || revoked.has(key) || !selected || selected.file.previewUnavailable) return;
    returning.current = false;
    if (trigger) source.current = { button: trigger, message: trigger.closest("article") };
    const firstFailure = scenario === "preview" && !failedPreviews.current.has(key);
    if (firstFailure) failedPreviews.current.add(key);
    setReceipt("");
    setRequest({ identity, result: firstFailure ? "error" : "ready" });
  }
  function closeFile() {
    returning.current = true;
    setRequest(undefined);
    setReceipt("");
  }
  function changeAccess() {
    returning.current = false;
    window.clearTimeout(indexTimer.current);
    setAccess(!access);
    setRequest(undefined);
    setExportAccess(false);
    setReceipt("");
    if (!access) loadIndex(scenario === "empty" ? "empty" : "ready");
    permission.current?.focus();
  }
  function revokeActive() {
    if (!request) return;
    const key = attachmentKey(request.identity);
    setRevoked((current) => new Set([...current, key]));
    closeFile();
  }
  function changeFile(offset: number) {
    const next = neighbors[position + offset];
    if (active && next) openFile(identityFor(active.owner.id, next));
  }

  return <div className="agent-fixture-stack">
    <SandboxControls>
      <GallerySelect label="附件读取条件" options={scenarios} value={scenario} onValueChange={(next) => {
        returning.current = false;
        failedPreviews.current.clear();
        setScenario(next);
        setRequest(undefined);
        setReceipt("");
        loadIndex(next === "index" ? "error" : next === "empty" ? "empty" : "ready");
      }} />
      <Button ref={permission} size="sm" variant="outline" onClick={changeAccess}>
        {access ? "撤销读取权限" : "恢复读取权限"}
      </Button>
      <Button size="sm" variant="ghost" disabled={!access} onClick={() => { setExportAccess(!exportAccess); setReceipt(""); }}>
        {exportAccess ? "撤销导出许可" : "授予导出许可"}
      </Button>
      {access && revoked.size > 0 && <Button size="sm" variant="ghost" onClick={() => setRevoked(new Set())}>恢复单项读取</Button>}
      {active && <Button size="sm" variant="ghost" onClick={revokeActive}>撤销此附件读取权限</Button>}
    </SandboxControls>
    <div><AiStateChip>{!access ? "不可读取" : exportAccess ? "可读取和导出" : "仅可读取"}</AiStateChip></div>
    <div className="agent-scroll-stage agent-attachment-stage" data-preview-open={active ? "" : undefined}>
      <SplitReviewPane mode={active ? "secondary" : "primary"}
        primary={<div className="agent-pane">
          {!access && <PageStatePanel state="forbidden" title="无权读取原消息附件" />}
          {access && index === "empty" && <PageStatePanel state="empty" title="这条消息没有附件" />}
          {access && index === "loading" && <PageStatePanel state="loading" title="正在读取附件目录" />}
          {access && index === "error" && <PageStatePanel state="error" title="原消息附件读取失败" onRetry={() => loadIndex("ready")} />}
          {messages.map((message) => <Message key={message.id} tabIndex={-1} aria-label={message.label}
            author={`教师 · ${message.label}`} align="end">
            <p className="agent-reading">{message.body}</p>
            {access && index === "ready" && <ul aria-label={`${message.label}的附件`} className="mt-2 grid gap-1">
              {message.files.map((file) => {
                const identity = identityFor(message.id, file);
                const key = attachmentKey(identity);
                return <li key={key}>{revoked.has(key) ? <Attachment state="unavailable" />
                  : file.previewUnavailable ? <Attachment state="preview-unavailable" identity={identity} name={file.title} />
                  : <Attachment state="available" identity={identity} name={file.title} onPreview={openFile} />}</li>;
              })}
            </ul>}
          </Message>)}
        </div>}
        secondary={active && request && <section className="agent-pane" aria-label="原消息附件预览">
          <header className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <h2 ref={heading} tabIndex={-1} className="text-block-title wrap-anywhere">{active.file.title}</h2>
            <Button size="sm" variant="outline" onClick={closeFile}>回到原消息</Button>
          </header>
          <div className="agent-controls">
            <span className="text-sm text-muted-foreground">{active.owner.label} · {active.file.version}</span>
            <Button size="sm" variant="outline" disabled={position <= 0} onClick={() => changeFile(-1)}>上一份附件</Button>
            <Button size="sm" variant="outline" disabled={position === neighbors.length - 1} onClick={() => changeFile(1)}>下一份附件</Button>
          </div>
          {preview === "error" && <PageStatePanel state="error" title="预览加载失败"
            onRetry={() => setRequest({ identity: request.identity, result: "ready" })} />}
          {preview === "loading" && <PageStatePanel state="loading" title="正在加载预览" />}
          {preview === "ready" && <>
            <AttachmentPreview key={attachmentKey(request.identity)} file={active.file} exportAccess={exportAccess} />
            {exportAccess && <Button className="w-fit" size="sm" variant="outline"
              onClick={() => setReceipt(`合成导出端口已接收 ${active.file.title}（${active.file.version}）。`)}>导出原件</Button>}
          </>}
          {receipt && <p role="status" className="text-sm text-muted-foreground">{receipt}</p>}
        </section>} />
    </div>
  </div>;
}

const pdfPages = [
  ["一次函数的图像", "请说明图像上两个点的位置，比较横坐标变化和函数值变化。"],
  ["课堂讨论", "用同样的题意画出另一组数据的图像，标出截距并解释变化率。"],
] as const;

function AttachmentPreview({ file, exportAccess }: { file: ExampleFile; exportAccess: boolean }) {
  if (file.format === "doc") return <p role="status" className="agent-reading">
    旧版 DOC 当前不支持内嵌预览。{exportAccess ? "本场景已获导出许可，可交给导出端口。" : "当前仅有读取许可，请向材料所有者申请可预览格式。"}
  </p>;
  if (file.format === "txt") return <pre className="agent-reading whitespace-pre-wrap wrap-anywhere">{file.text}</pre>;
  if (file.format === "image") return <img src={coordinateImage} alt="坐标平面上的上升直线经过 A、B、C 三点" className="w-full max-w-md rounded-lg" />;
  if (file.format === "video") return <figure className="grid gap-2">
    <video src={coordinateVideo} poster={coordinateImage} controls playsInline preload="metadata" aria-label="点沿函数图像移动" className="w-full max-w-md rounded-lg" />
    <figcaption className="text-sm text-muted-foreground">无声演示。标记点沿上升直线从左下向右上移动。</figcaption>
  </figure>;
  if (file.format === "docx") return <article data-ole-context="paperForcedLight" className="agent-paper">
    <p className="text-xs text-muted-foreground">DOCX 合成页投影</p>
    <h3 className="text-block-title">单元复习提纲</h3>
    <ol className="agent-reading list-decimal ps-5"><li>读图和表示已知条件</li><li>根据不同坐标解释差别</li><li>记录小组讨论结果</li></ol>
  </article>;
  return <PdfAttachmentPreview />;
}

function PdfAttachmentPreview() {
  const viewportId = useId();
  const [page, setPage] = useState(0);
  const zoom = usePreviewZoom({ width: 100, min: 100, max: 175 });
  const [pageTitle, pageText] = pdfPages[page] ?? pdfPages[0];
  return <div className="grid min-w-0 gap-2">
    <div className="agent-controls">
      <PreviewToolbar label="PDF 预览工具栏" orientation="horizontal">
        <PreviewToolbarPager groupLabel="PDF 翻页" previousLabel="上一页" nextLabel="下一页" current={page}
          count={pdfPages.length} status={`第 ${page + 1} / ${pdfPages.length} 页 · ${zoom.percent}%`}
          onChange={setPage} controls={viewportId} />
      </PreviewToolbar>
      <PreviewZoomControls zoom={zoom} controls={viewportId} label="PDF 缩放" />
    </div>
    <div key={page} id={viewportId} className="min-w-0 overflow-auto" tabIndex={0} role="region" aria-label="PDF 纸面滚动区域">
      <article data-ole-context="paperForcedLight" className="agent-paper" style={{ inlineSize: `${zoom.percent}%` }}>
        <p className="text-xs text-muted-foreground">PDF 合成页投影</p>
        <h3 className="text-block-title">{pageTitle}</h3>
        <p className="agent-reading">{pageText}</p>
        {page === 0 && <img src={coordinateImage} alt="一次函数示意图" className="w-full max-w-md" />}
      </article>
    </div>
  </div>;
}
