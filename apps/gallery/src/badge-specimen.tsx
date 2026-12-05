import { Badge, type BadgeProps } from "@ole/ui";
import { CircleAlert, Clock3, ListTodo, OctagonAlert, ShieldCheck, Sparkles, TriangleAlert, UserCheck } from "lucide-react";
import { useId } from "react";

const statusLabels = {
  warning: { label: "12 份待复核", icon: Clock3 },
  error: { label: "校验失败", icon: CircleAlert },
  "ai-suggested": { label: "AI 建议通过", icon: Sparkles },
  "rule-verified": { label: "规则校验通过", icon: ShieldCheck },
  "human-verified": { label: "人工已核验", icon: UserCheck },
  "review-recommended": { label: "建议复核", icon: TriangleAlert },
  "action-required": { label: "必须处理", icon: ListTodo },
  "blocking-error": { label: "阻断错误", icon: OctagonAlert },
};

type Status = keyof typeof statusLabels;

export function GradingStatusLabel({ variant, size }: { variant: Status; size?: BadgeProps["size"] }) {
  const { label, icon: Icon } = statusLabels[variant];

  return (
    <Badge variant={variant} size={size} className={variant === "warning" ? "rounded-(--ole-radius-pill)" : undefined}>
      <Icon aria-hidden="true" />
      {label}
    </Badge>
  );
}

type ReviewRecord = { title: string; detail: string; status: Status };

const presets = {
  queue: {
    title: "批阅队列",
    context: "八年级数学 · 一次函数单元",
    records: [
      { title: "八年级 2 班全卷复核", detail: "本批收卷 36 份，含「一次函数图像」", status: "warning" },
      { title: "求一次函数的表达式", detail: "八年级 3 班 · 已核对评分记录", status: "human-verified" },
      { title: "比较两种计费方案", detail: "八年级 2 班 · 答卷页码不连续", status: "error" },
    ],
  },
  evidence: {
    title: "核验依据",
    context: "第 4 题 · 一次函数图像",
    records: [
      { title: "图像趋势判读", detail: "评分草稿 · AI 标注了两处得分点", status: "ai-suggested" },
      { title: "评分规则回执", detail: "评分规则 v2 · 各评分点合计 8 分", status: "rule-verified" },
      { title: "原卷评分核验", detail: "王老师 · 10:42 核对原卷 v2 和给分依据", status: "human-verified" },
    ],
  },
  issues: {
    title: "异常等级",
    context: "八年级数学 · 一次函数单元",
    records: [
      { title: "第 4 题字迹较浅", detail: "对照原卷可确认学生填写的函数值", status: "review-recommended" },
      { title: "答卷缺少第 2 页", detail: "补齐缺页后可继续批阅该份答卷", status: "action-required" },
      { title: "答卷未关联考生", detail: "当前答卷的成绩暂不能提交", status: "blocking-error" },
    ],
  },
} satisfies Record<string, { title: string; context: string; records: ReviewRecord[] }>;

export default function BadgeSpecimen({ state }: { state: string }) {
  const titleId = useId();
  const preset = state === "evidence" || state === "issues" ? state : "queue";
  const { title, context, records } = presets[preset];

  return (
    <section aria-labelledby={titleId} data-stage-specimen="" data-visual-scope="component" data-badge-specimen={preset}
      className="mx-auto w-full min-w-0 max-w-xl rounded-(--ole-radius-floating) border border-border bg-card px-4 pt-4 text-card-foreground sm:px-5 sm:pt-5">
      <header className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-border pb-3">
        <h3 id={titleId} className="text-ui-action font-semibold">{title}</h3>
        <p className="text-ui-meta text-muted-foreground">{context}</p>
      </header>
      <ul role="list" className="divide-y divide-border">
        {records.map(({ title: recordTitle, detail, status }) => (
          <li key={recordTitle} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-3">
            <div className="min-w-0 basis-44 grow">
              <p className="wrap-anywhere text-ui-body font-medium">{recordTitle}</p>
              <p className="mt-1 wrap-anywhere text-ui-meta text-muted-foreground tabular-nums">{detail}</p>
            </div>
            <GradingStatusLabel variant={status} size="default" />
          </li>
        ))}
      </ul>
    </section>
  );
}
