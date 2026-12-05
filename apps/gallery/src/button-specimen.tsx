import {
  Button, Card, CardDescription, CardHeader, CardPanel, CardTitle, Field, FieldLabel, Group,
  Input, Progress, ProgressIndicator, ProgressLabel, ProgressTrack, Spinner, type ButtonProps,
} from "@ole/ui";
import { Check, Copy, DownloadIcon, FileSpreadsheet, Plus, RotateCcw } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { specimenHref } from "./gallery-routes";
import ButtonStates from "./button-states";
import { assignmentDraftExample, AssignmentDraftForm, useTitleSubmission } from "./inline-submission-demo";

const actions: readonly {
  variant: NonNullable<ButtonProps["variant"]>;
  label: string;
  receipt?: string;
  href?: () => string;
  particle?: string;
}[] = [
  { variant: "default", label: "保存草稿", receipt: "草稿已保存。", particle: "p-button-1" },
  { variant: "outline", label: "预览讲评单", receipt: "已选择讲评单预览。", particle: "p-button-2" },
  { variant: "secondary", label: "复制草稿", receipt: "已创建草稿副本。", particle: "p-button-3" },
  { variant: "ghost", label: "取消", receipt: "已取消本次编辑。", particle: "p-button-6" },
  { variant: "link", label: "教师工作台标签页", href: () => specimenHref("tabs", "?state=workspace"), particle: "p-button-7" },
  { variant: "destructive", label: "移除草稿", receipt: "示例草稿已移除。", particle: "p-button-4" },
  { variant: "destructive-outline", label: "清空选择", receipt: "已清空所选作业。", particle: "p-button-5" },
  { variant: "ai", label: "生成复核摘要", receipt: "已选择生成复核摘要。" },
  { variant: "magenta", label: "接管复核", receipt: "示例已转为教师复核。" },
];

const textSizes = [
  { size: "xs", particle: "p-button-8" },
  { size: "sm", particle: "p-button-9" },
  { size: "default", particle: "p-button-1" },
  { size: "lg", particle: "p-button-10" },
  { size: "xl", particle: "p-button-11" },
] as const;
const iconSizes: readonly { size: NonNullable<ButtonProps["size"]>; particle?: string }[] = [
  { size: "icon-xs" },
  { size: "icon-sm", particle: "p-button-14" },
  { size: "icon", particle: "p-button-13" },
  { size: "icon-lg", particle: "p-button-15" },
  { size: "icon-xl" },
];
const scene = "mx-auto w-full min-w-0";
const actionRow = "flex flex-wrap items-center gap-2";
const receiptText = "min-h-[1lh] text-ui-meta text-muted-foreground";
const specLabel = "break-words font-mono text-ui-meta text-muted-foreground";
const specSection = "text-ui-meta font-medium";
const sizeGrid = "grid grid-cols-[repeat(auto-fit,minmax(min(100%,4.25rem),1fr))] gap-3";

const sampleGradesFilename = "sample-grades.csv";
const sampleGradeRows = [
  "学生甲,一次函数单元练习,94",
  "学生乙,一次函数单元练习,87",
  "学生丙,一次函数单元练习,91",
];
const sampleGradesCsv = ["\uFEFF学生,作业,得分", ...sampleGradeRows].join("\r\n");

function saveSampleGrades(href: string) {
  const link = document.createElement("a");
  link.href = href;
  link.download = sampleGradesFilename;
  document.body.append(link);
  link.click();
  link.remove();
}

function downloadSampleGrades() {
  saveSampleGrades(`data:text/csv;charset=utf-8,${encodeURIComponent(sampleGradesCsv)}`);
}

function ButtonOverview() {
  const [receipt, setReceipt] = useState("");
  const titleId = useId();

  return <Card aria-labelledby={titleId} render={<section />} className={`${scene} max-w-2xl`} data-stage-specimen="">
    <CardHeader className="p-5">
      <CardTitle id={titleId} render={<h3 />} className="text-ui-body">按钮规格</CardTitle>
    </CardHeader>
    <CardPanel className="grid min-w-0 gap-4 p-5">
      <ButtonStates overview />
      <dl className="flex min-w-0 flex-wrap items-start gap-x-5 gap-y-2">
        <div className="grid gap-1" data-button-composition="with-icon">
          <dt className={specSection}>带图标</dt>
          <dd>
            <Button onClick={downloadSampleGrades}>
              <DownloadIcon aria-hidden="true" />
              下载示例成绩
            </Button>
          </dd>
        </div>
        <div className="grid gap-1" data-button-composition="loading-custom-composition">
          <dt className={specSection}>自定义加载</dt>
          <dd aria-busy="true">
            <Button disabled>
              <Spinner aria-hidden="true" />
              正在生成讲评单
            </Button>
          </dd>
        </div>
      </dl>
      <div className="grid min-w-0 gap-2">
        <h4 className={specSection}>按钮变体</h4>
        <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8rem),1fr))] gap-2">
          {actions.map(({ variant, label, receipt, href, particle }) =>
            <div key={label} className="grid min-w-0 content-start gap-1.5 rounded-md border border-border p-2">
              <dt className={specLabel}>{variant}</dt>
              <dd><Button variant={variant} data-coss-particle={particle}
                render={href ? <a href={href()} /> : undefined}
                onClick={receipt ? () => setReceipt(receipt) : undefined}>{label}</Button></dd>
            </div>)}
        </dl>
      </div>
      <div className="grid min-w-0 gap-4 border-t border-border pt-4">
        <div className="grid min-w-0 gap-2">
          <h4 className={specSection}>文字尺寸</h4>
          <dl className={sizeGrid}>
            {textSizes.map(({ size, particle }) => <div key={size} className="grid min-w-0 gap-1">
              <dt className={specLabel}>{size}</dt>
              <dd className="flex min-h-12 items-end"><Button size={size} data-coss-particle={particle}
                aria-label={`新建作业 · ${size}`} onClick={() => setReceipt(`已选择 ${size} 文字按钮。`)}>新建</Button></dd>
            </div>)}
          </dl>
        </div>
        <div className="grid min-w-0 gap-2">
          <h4 className={specSection}>图标尺寸</h4>
          <dl className={sizeGrid}>
            {iconSizes.map(({ size, particle }) => <div key={size} className="grid min-w-0 gap-1">
              <dt className={specLabel}>{size}</dt>
              <dd className="flex min-h-12 items-end"><Button size={size} data-coss-particle={particle}
                aria-label={`添加作业 · ${size}`} onClick={() => setReceipt(`已选择 ${size} 图标按钮。`)}>
                <Plus aria-hidden="true" />
              </Button></dd>
            </div>)}
          </dl>
        </div>
      </div>
      <p role="status" className={receiptText}>{receipt}</p>
    </CardPanel>
  </Card>;
}

function AssignmentLinkButton() {
  const titleId = useId();
  const fieldId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [copyState, setCopyState] = useState<"idle" | "copying" | "copied" | "failed">("idle");
  const assignmentUrl = new URL(specimenHref("button", ""), window.location.href);
  assignmentUrl.searchParams.set("state", "draft");
  const assignmentHref = assignmentUrl.href;
  const copied = copyState === "copied";
  const CopyIcon = copied ? Check : Copy;

  async function copyLink() {
    setCopyState("copying");
    try {
      await navigator.clipboard.writeText(assignmentHref);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
      input.current?.focus();
      input.current?.select();
    }
  }

  return <Card aria-labelledby={titleId} render={<section />} className={`${scene} max-w-md`} data-stage-specimen="" data-coss-particle="p-button-36">
    <CardHeader className="p-5">
      <CardTitle id={titleId} render={<h3 />} className="text-ui-body">分享作业草稿</CardTitle>
      <CardDescription>{assignmentDraftExample.title}</CardDescription>
    </CardHeader>
    <CardPanel className="grid min-w-0 gap-3 p-5">
      <Field className="min-w-0">
        <FieldLabel htmlFor={fieldId}>作业链接</FieldLabel>
        <Input id={fieldId} ref={input} value={assignmentHref} readOnly />
      </Field>
      <div className={actionRow}>
        <Button variant="outline" onClick={copyLink} loading={copyState === "copying"}>
          <CopyIcon aria-hidden="true" />{copied ? "已复制" : "复制链接"}
        </Button>
        <Button variant="ghost" render={<a href={assignmentHref} target="_blank" rel="noreferrer" />}>打开作业草稿</Button>
      </div>
      <p role="status" aria-atomic="true" className={receiptText}>
        {copied && "链接已复制到剪贴板。"}
        {copyState === "failed" && <span className="text-error-foreground">复制失败，已选中链接，可手动复制或重试。</span>}
      </p>
    </CardPanel>
  </Card>;
}

function AssignmentDraftButton() {
  const titleId = useId();
  const submission = useTitleSubmission(assignmentDraftExample);

  return <Card aria-labelledby={titleId} render={<section />} className={`${scene} max-w-md`} data-stage-specimen="">
    <CardHeader className="p-5">
      <CardTitle id={titleId} render={<h3 />} className="text-ui-body">作业草稿</CardTitle>
    </CardHeader>
    <CardPanel className="p-5">
      <AssignmentDraftForm submission={submission} />
    </CardPanel>
  </Card>;
}

type ExportJob = {
  status: "idle" | "running" | "cancelled" | "complete";
  processed: number;
};

const submissionCount = 24;
const exportLabels = {
  idle: "模拟导出",
  running: "取消",
  cancelled: "重新导出",
  complete: "再次导出",
};

function ClassExportButton() {
  const titleId = useId();
  const [job, setJob] = useState<ExportJob>({ status: "idle", processed: 0 });
  const running = job.status === "running";
  const progressText = `${job.processed} / ${submissionCount} 份`;

  useEffect(() => {
    if (job.status !== "running") return;
    const timer = window.setTimeout(() => {
      setJob((current) => {
        if (current !== job) return current;
        const processed = Math.min(job.processed + 2, submissionCount);
        return { status: processed === submissionCount ? "complete" : "running", processed };
      });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [job]);

  function changeExport() {
    setJob((current) => {
      if (current.status !== job.status) return current;
      return running ? { ...current, status: "cancelled" } : { status: "running", processed: 0 };
    });
  }

  return <Card aria-labelledby={titleId} render={<section />} className={`${scene} max-w-md`} data-stage-specimen="" data-coss-particle="p-button-40">
    <CardHeader className="p-5">
      <CardTitle id={titleId} render={<h3 />} className="text-ui-body">导出班级复核结果</CardTitle>
      <CardDescription>八年级（1）班 · 一次函数单元练习</CardDescription>
    </CardHeader>
    <CardPanel className="grid min-w-0 gap-3 p-5">
      {running && (
        <Progress value={job.processed} max={submissionCount} aria-valuetext={progressText}>
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <ProgressLabel>正在导出</ProgressLabel>
            <span className="text-ui-meta tabular-nums text-muted-foreground" aria-hidden="true">{progressText}</span>
          </div>
          <ProgressTrack><ProgressIndicator className="motion-reduce:transition-none" /></ProgressTrack>
        </Progress>
      )}
      <Group aria-label="导出操作">
        {/* Keep the action mounted so completion preserves focus when it still has it. */}
        <Button variant={running ? "ghost" : "outline"} size="sm" onClick={changeExport}>
          {!running && <DownloadIcon aria-hidden="true" />}{exportLabels[job.status]}
        </Button>
      </Group>
      <p role="status" aria-atomic="true" className="text-ui-meta text-muted-foreground empty:sr-only">
        {job.status === "cancelled" && `已取消，已汇总 ${progressText}。`}
        {job.status === "complete" && `${submissionCount} 份模拟复核结果已汇总。`}
      </p>
    </CardPanel>
  </Card>;
}

type DownloadJob =
  | { phase: "idle" | "cancelled" | "failed" }
  | { phase: "generating"; hasSampleGrades: boolean }
  | { phase: "ready" | "started"; href: string };

const downloadLabels = {
  idle: "生成成绩文件",
  generating: "正在生成…",
  ready: "下载成绩文件",
  started: "再次下载",
  cancelled: "重新生成",
  failed: "重试生成",
};

const downloadReceipts = {
  idle: "将生成包含学生、作业和得分的 CSV 文件。",
  generating: "正在准备本班示例成绩文件。",
  ready: "文件已生成，可以下载。",
  started: "已开始下载，可在浏览器下载列表中查看。",
  cancelled: "已取消生成。",
  failed: "生成失败，示例成绩文件暂不可用。",
};

function SampleGradesDownload({ failFirst }: { failFirst: boolean }) {
  const titleId = useId();
  const action = useRef<HTMLButtonElement>(null);
  const [job, setJob] = useState<DownloadJob>(() => failFirst
    ? { phase: "generating", hasSampleGrades: false }
    : { phase: "idle" });
  const generating = job.phase === "generating";
  const DownloadStateIcon = job.phase === "started" ? Check : job.phase === "failed" ? RotateCcw : DownloadIcon;

  useEffect(() => {
    if (job.phase !== "generating") return;

    const file = new File([job.hasSampleGrades ? sampleGradesCsv : ""], sampleGradesFilename, {
      type: "text/csv;charset=utf-8",
    });
    const reader = new FileReader();
    function settle(result: string | ArrayBuffer | null) {
      setJob((current) => {
        if (current !== job) return current;
        return file.size > 0 && typeof result === "string"
          ? { phase: "ready", href: result }
          : { phase: "failed" };
      });
    }

    reader.onload = () => settle(reader.result);
    reader.onerror = () => settle(null);
    reader.readAsDataURL(file);
    return () => {
      reader.onload = null;
      reader.onerror = null;
      if (reader.readyState === FileReader.LOADING) reader.abort();
    };
  }, [job]);

  function activate() {
    if (job.phase === "ready" || job.phase === "started") {
      saveSampleGrades(job.href);
      setJob({ phase: "started", href: job.href });
    } else if (!generating) {
      setJob({ phase: "generating", hasSampleGrades: true });
    }
  }

  function cancel() {
    setJob({ phase: "cancelled" });
    action.current?.focus();
  }

  return <Card aria-labelledby={titleId} render={<section />} className={`${scene} max-w-md`}
    data-stage-specimen="" data-download-phase={job.phase}>
    <CardHeader className="p-5">
      <CardTitle id={titleId} render={<h3 />} className="text-ui-title">下载班级示例成绩</CardTitle>
      <CardDescription>八年级（1）班 · 一次函数单元练习</CardDescription>
    </CardHeader>
    <CardPanel className="grid min-w-0 gap-3 p-5">
      <div className="flex min-w-0 items-center gap-3 border-y border-border py-3">
        <FileSpreadsheet className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0">
          <p className="wrap-anywhere text-ui-body font-medium">{sampleGradesFilename}</p>
          <p className="text-ui-meta text-muted-foreground">CSV · {sampleGradeRows.length} 条成绩记录</p>
        </div>
      </div>
      <div className={actionRow}>
        <Button ref={action} variant="outline" size="sm" className="w-36 max-w-full justify-start"
          loading={generating} onClick={activate}>
          {!generating && <DownloadStateIcon aria-hidden="true" />}
          <span className="order-1">{downloadLabels[job.phase]}</span>
        </Button>
        {generating && <Button variant="ghost" size="sm" onClick={cancel}>取消生成</Button>}
      </div>
      <p role="status" aria-atomic="true" className={receiptText}>
        <span className={job.phase === "failed" ? "text-error-foreground" : undefined}>
          {downloadReceipts[job.phase]}
        </span>
      </p>
    </CardPanel>
  </Card>;
}

export default function ButtonSpecimen({ state }: { state: string }) {
  if (state === "states") return <ButtonStates />;
  if (state === "share") return <AssignmentLinkButton />;
  if (state === "draft") return <AssignmentDraftButton />;
  if (state === "export") return <ClassExportButton />;
  if (state === "download" || state === "download-failed") {
    return <SampleGradesDownload key={state} failFirst={state === "download-failed"} />;
  }
  return <ButtonOverview />;
}
