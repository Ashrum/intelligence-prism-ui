import { Alert, AlertAction, AlertDescription, AlertTitle, Button } from "@ole/ui";
import { CircleAlert, CircleCheck, FileText, Info, TriangleAlert } from "lucide-react";
import { useState } from "react";

const reviewContext = {
  resource: "一次函数单元测验",
  context: "八年级（1）班 · 答卷 17",
};

const notices = {
  warning: {
    ...reviewContext,
    variant: "warning",
    Icon: TriangleAlert,
    title: "缺少第 2 页扫描件",
    description: "请补传第 2 页，再提交这份答卷。",
  },
  info: {
    resource: "期中试卷评分细则",
    context: "八年级数学 · 解答题",
    variant: "info",
    Icon: Info,
    title: "按步骤给分",
    description: "每个评分点独立计分，同一评分点只计一次。",
  },
  neutral: {
    resource: "一次函数课后反馈",
    context: "八年级（2）班 · 课堂记录",
    variant: "default",
    Icon: FileText,
    title: "草稿仅自己可见",
    description: "发布后，学生才能在课堂记录中看到反馈。",
  },
} as const;

function ReviewTransferAlert() {
  const [transferred, setTransferred] = useState(false);
  const Icon = transferred ? CircleCheck : CircleAlert;

  return (
    <>
      <Alert variant={transferred ? "success" : "error"} role={transferred ? "note" : "alert"}
        data-coss-particle="p-alert-3">
        <Icon aria-hidden="true" />
        <AlertTitle>{transferred ? "已转交人工复核" : "第 3 题识别失败"}</AlertTitle>
        <AlertDescription>
          {transferred ? "复核队列已保留原答卷和评分草稿。" : "手写解题过程无法识别，可核对原答卷后评分。"}
        </AlertDescription>
        <AlertAction>
          <Button size="sm" variant={transferred ? "ghost" : "outline"}
            onClick={() => setTransferred((current) => !current)}>
            {transferred ? "撤回转交" : "转人工复核"}
          </Button>
        </AlertAction>
      </Alert>
      <dl className="border-t border-border pt-3 text-ui-meta">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <dt className="text-muted-foreground">答卷状态</dt>
          <dd><span role="status">{transferred ? "待人工复核" : "待处理识别异常"}</span></dd>
        </div>
      </dl>
    </>
  );
}

export default function AlertSpecimen({ state }: { state: string }) {
  const notice = state === "warning" || state === "info" || state === "neutral" ? notices[state] : null;
  const { resource, context } = notice ?? reviewContext;

  return (
    <section data-stage-specimen=""
      className="mx-auto grid w-full min-w-0 max-w-lg gap-4 rounded-(--ole-radius-floating) border border-border bg-card p-4 text-card-foreground sm:p-5">
      <header className="grid gap-1">
        <h3 className="text-ui-action font-semibold">{resource}</h3>
        <p className="text-ui-meta text-muted-foreground">{context}</p>
      </header>
      {notice ? (
        <Alert variant={notice.variant} role="note">
          <notice.Icon aria-hidden="true" />
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.description}</AlertDescription>
        </Alert>
      ) : <ReviewTransferAlert />}
    </section>
  );
}
