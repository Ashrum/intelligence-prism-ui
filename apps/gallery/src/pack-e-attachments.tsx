import { Button, PageStatePanel, SplitReviewPane } from "@ole/ui";
import { AiStateChip, Message } from "@ole/ui/ai";
import { useEffect, useRef, useState } from "react";
import { GallerySelect } from "./gallery-select";
import coordinateImage from "./fixtures/coordinate-example.png";
import coordinateVideo from "./fixtures/coordinate-example.webm";

const scenarios = { normal: "可读取附件", index: "附件列表首次失败", preview: "预览首次失败", empty: "无附件" };
type Scenario = keyof typeof scenarios;
type Load = "ready" | "loading" | "error" | "empty";
const files = [
  { id: "pdf", title: "课堂练习讲义.pdf" },
  { id: "txt", title: "课堂观察记录.txt" },
  { id: "docx", title: "复习提纲.docx" },
  { id: "image", title: "坐标图像.png" },
  { id: "video", title: "点沿函数图像移动.webm" },
  { id: "doc", title: "旧版导学案.doc" },
] as const;
type ExampleFile = typeof files[number];

export function OriginalAttachmentExample() {
  const [scenario, setScenario] = useState<Scenario>("normal");
  const [index, setIndex] = useState<Load>("ready");
  const [preview, setPreview] = useState<Load>("ready");
  const [file, setFile] = useState<ExampleFile>();
  const [access, setAccess] = useState(true);
  const [exportAccess, setExportAccess] = useState(false);
  const [receipt, setReceipt] = useState("");
  const timer = useRef<number>(undefined);
  const source = useRef<HTMLButtonElement>(null);
  const permission = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const failedPreviews = useRef(new Set<ExampleFile["id"]>());
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function loadIndex(result: Load) {
    window.clearTimeout(timer.current);
    setIndex("loading");
    timer.current = window.setTimeout(() => setIndex(result), 320);
  }

  function loadPreview(result: Load) {
    window.clearTimeout(timer.current);
    setPreview("loading");
    timer.current = window.setTimeout(() => setPreview(result), 320);
  }

  function openFile(selected: ExampleFile, trigger: HTMLButtonElement) {
    source.current = trigger;
    setReceipt("");
    setFile(selected);
    const firstFailure = scenario === "preview" && !failedPreviews.current.has(selected.id);
    if (firstFailure) failedPreviews.current.add(selected.id);
    loadPreview(firstFailure ? "error" : "ready");
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  }

  function closeFile() {
    window.clearTimeout(timer.current);
    setFile(undefined);
    setReceipt("");
    requestAnimationFrame(() => source.current?.focus({ preventScroll: true }));
  }

  function changeAccess() {
    window.clearTimeout(timer.current);
    setAccess(!access);
    setFile(undefined);
    setExportAccess(false);
    setReceipt("");
    if (!access) loadIndex(scenario === "empty" ? "empty" : "ready");
    permission.current?.focus();
  }

  return <div className="agent-fixture-stack">
    <header className="agent-controls">
      <GallerySelect label="附件读取条件" options={scenarios} value={scenario} onValueChange={(next) => {
        failedPreviews.current.clear();
        setScenario(next);
        setFile(undefined);
        setReceipt("");
        loadIndex(next === "index" ? "error" : next === "empty" ? "empty" : "ready");
      }} />
      <Button ref={permission} size="sm" variant="outline" onClick={changeAccess}>
        {access ? "撤销读取权限" : "恢复读取权限"}
      </Button>
      <Button size="sm" variant="ghost" disabled={!access} onClick={() => { setExportAccess(!exportAccess); setReceipt(""); }}>
        {exportAccess ? "撤销导出许可" : "授予导出许可"}
      </Button>
      <AiStateChip>{!access ? "不可读取" : exportAccess ? "可读取和导出" : "仅可读取"}</AiStateChip>
    </header>
    <div className="agent-scroll-stage">
      <SplitReviewPane mode={access && file ? "secondary" : "primary"}
        primary={<div className="agent-pane">
          <Message author="Agent"><p className="agent-reading">这条课堂讨论保存了讲义和观察素材，可以从原消息打开。</p></Message>
          {!access && <PageStatePanel state="forbidden" title="无权读取原消息附件" />}
          {access && index === "empty" && <PageStatePanel state="empty" title="这条消息没有附件" />}
          {access && index === "loading" && <PageStatePanel state="loading" title="正在读取附件目录" />}
          {access && index === "error" && <PageStatePanel state="error" title="原消息附件读取失败" onRetry={() => loadIndex("ready")} />}
          {access && index === "ready" && <ul className="grid gap-1">
            {files.map((item) => <li key={item.id}>
              <Button variant="link" size="sm" className="whitespace-normal text-start" onClick={(event) => openFile(item, event.currentTarget)}>{item.title}</Button>
            </li>)}
          </ul>}
        </div>}
        secondary={access && file && <section className="agent-pane" aria-label="原消息附件预览">
          <header className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <h2 ref={heading} tabIndex={-1} className="text-block-title wrap-anywhere">{file.title}</h2>
            <Button size="sm" variant="outline" onClick={closeFile}>回到原消息</Button>
          </header>
          {preview === "error" && <PageStatePanel state="error" title="预览加载失败" onRetry={() => loadPreview("ready")} />}
          {preview === "loading" && <PageStatePanel state="loading" title="正在加载预览" />}
          {preview === "ready" && <>
            <AttachmentPreview key={file.id} file={file} exportAccess={exportAccess} />
            {exportAccess && <Button className="w-fit" size="sm" variant="outline"
              onClick={() => setReceipt(`合成导出端口已接收 ${file.title}。`)}>导出原件</Button>}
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
  const [page, setPage] = useState(0);
  const [zoom, setZoom] = useState(100);
  if (file.id === "doc") return <p role="status" className="agent-reading">
    旧版 DOC 当前不支持内嵌预览。{exportAccess ? "本场景已获导出许可，可交给导出端口。" : "当前仅有读取许可，请向材料所有者申请可预览格式。"}
  </p>;
  if (file.id === "txt") return <pre className="agent-reading whitespace-pre-wrap wrap-anywhere">课堂观察记录{"\n"}学生用三组坐标验证图像经过同一个交点。{"\n"}下一轮让学生尝试解释图像平移。</pre>;
  if (file.id === "image") return <img src={coordinateImage} alt="坐标平面上的上升直线经过 A、B、C 三点" className="w-full max-w-md rounded-lg" />;
  if (file.id === "video") return <figure className="grid gap-2">
    <video src={coordinateVideo} poster={coordinateImage} controls playsInline preload="metadata" aria-label="点沿函数图像移动" className="w-full max-w-md rounded-lg" />
    <figcaption className="text-sm text-muted-foreground">无声演示。标记点沿上升直线从左下向右上移动。</figcaption>
  </figure>;
  if (file.id === "docx") return <article data-ole-context="paperForcedLight" className="agent-paper">
    <p className="text-xs text-muted-foreground">DOCX 合成页投影</p>
    <h3 className="text-block-title">单元复习提纲</h3>
    <ol className="agent-reading list-decimal ps-5"><li>读图和表示已知条件</li><li>根据不同坐标解释差别</li><li>记录小组讨论结果</li></ol>
  </article>;
  const [pageTitle, pageText] = pdfPages[page] ?? pdfPages[0];
  return <div className="grid min-w-0 gap-2">
    <div className="agent-controls">
      <Button size="sm" variant="outline" onClick={() => setPage(page - 1)} disabled={page === 0}>上一页</Button>
      <Button size="sm" variant="outline" onClick={() => setPage(page + 1)} disabled={page === pdfPages.length - 1}>下一页</Button>
      <Button size="sm" variant="outline" onClick={() => setZoom(zoom - 25)} disabled={zoom <= 100}>缩小</Button>
      <Button size="sm" variant="outline" onClick={() => setZoom(zoom + 25)} disabled={zoom >= 175}>放大</Button>
      <span className="text-sm tabular-nums" role="status">第 {page + 1} / {pdfPages.length} 页 · {zoom}%</span>
    </div>
    <div className="min-w-0 overflow-auto" tabIndex={0} role="region" aria-label="PDF 纸面滚动区域">
      <article data-ole-context="paperForcedLight" className="agent-paper" style={{ inlineSize: `${zoom}%` }}>
        <p className="text-xs text-muted-foreground">PDF 合成页投影</p>
        <h3 className="text-block-title">{pageTitle}</h3>
        <p className="agent-reading">{pageText}</p>
        {page === 0 && <img src={coordinateImage} alt="一次函数示意图" className="w-full max-w-md" />}
      </article>
    </div>
  </div>;
}
