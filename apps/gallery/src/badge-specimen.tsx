import { Badge, Button, type BadgeProps } from "@ole/ui";
import { ArrowLeft, CircleAlert, Clock3, ListTodo, OctagonAlert, ShieldCheck, Sparkles, TriangleAlert, UserCheck } from "lucide-react";
import { useId, useLayoutEffect, useRef, useSyncExternalStore, type MouseEvent } from "react";
import { badgeEvidenceBackSteps, badgeEvidenceHistoryKey, badgeEvidenceParameter, readBadgeEvidence, type BadgeEvidenceId } from "./b-stage-routes";
import { galleryLocationChange, galleryLocationHref, subscribeToGalleryLocation } from "./gallery-routes";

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

export function GradingStatusLabel({ variant, size, render }: { variant: Status; size?: BadgeProps["size"]; render?: BadgeProps["render"] }) {
  const { label, icon: Icon } = statusLabels[variant];

  return (
    <Badge variant={variant} size={size} render={render} className={variant === "warning" ? "rounded-(--ole-radius-pill)" : undefined}>
      <Icon aria-hidden="true" />
      {label}
    </Badge>
  );
}

type ReviewRecord = { title: string; detail: string; status: Status; evidenceId?: BadgeEvidenceId };

const presets: Record<"queue" | "evidence" | "issues", { title: string; context: string; records: ReviewRecord[] }> = {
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
      { title: "图像趋势判读", detail: "评分草稿 · AI 标注了两处得分点", status: "ai-suggested", evidenceId: "grading-draft" },
      { title: "评分规则回执", detail: "评分规则 v2 · 各评分点合计 8 分", status: "rule-verified", evidenceId: "rule-receipt" },
      { title: "原卷评分核验", detail: "王老师 · 10:42 核对原卷 v2 和给分依据", status: "human-verified", evidenceId: "paper-review" },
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
};

const evidenceRecords = {
  "grading-draft": {
    title: "评分草稿",
    source: "AI 标注 · 拟给 6 / 8 分",
    facts: ["学生写出「图像从左到右上升」，趋势判读拟给 3 分。", "学生求出纵轴交点（0，−3），拟给 3 分。作答缺少横轴交点，拟给 0 分。"],
  },
  "rule-receipt": {
    title: "评分规则回执",
    source: "评分规则 v2",
    facts: ["变化趋势 3 分、纵轴交点 3 分、横轴交点 2 分。", "规则核对通过，各评分点合计 8 分，与本题满分一致。"],
  },
  "paper-review": {
    title: "原卷核验记录",
    source: "原卷 v2 · 第 2 页 · 王老师 10:42",
    facts: ["原卷写有上升趋势和纵轴交点（0，−3），横轴交点漏答。", "人工核验确认变化趋势和纵轴交点各得 3 分，横轴交点得 0 分，本题得 6 / 8 分。"],
  },
} satisfies Record<BadgeEvidenceId, { title: string; source: string; facts: string[] }>;

export default function BadgeSpecimen({ state }: { state: string }) {
  const href = useSyncExternalStore(subscribeToGalleryLocation, galleryLocationHref);
  const url = new URL(href);
  const titleId = useId();
  const preset = state === "evidence" || state === "issues" ? state : "queue";
  const { title, context, records } = presets[preset];
  const evidenceId = preset === "evidence" ? readBadgeEvidence(url) : undefined;
  const evidence = evidenceId ? evidenceRecords[evidenceId] : undefined;
  const priorEvidence = useRef<BadgeEvidenceId>(undefined);
  const section = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  function evidenceLink(id?: BadgeEvidenceId) {
    const next = new URL(url);
    if (id) next.searchParams.set(badgeEvidenceParameter, id);
    else next.searchParams.delete(badgeEvidenceParameter);
    return {
      href: next.href,
      onClick(event: MouseEvent<HTMLAnchorElement>) {
        if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        if (id) {
          history.pushState({ ...history.state, [badgeEvidenceHistoryKey]: { href: next.href, steps: 1 } }, "", next);
        } else {
          const backSteps = badgeEvidenceBackSteps(history.state, url);
          if (backSteps) {
            history.go(-backSteps);
            return;
          }
          history.replaceState({ ...history.state, [badgeEvidenceHistoryKey]: undefined }, "", next);
        }
        window.dispatchEvent(new CustomEvent(galleryLocationChange, { detail: { focusOwner: "stage" } }));
      },
    };
  }

  useLayoutEffect(() => {
    const previous = priorEvidence.current;
    priorEvidence.current = evidenceId;
    if (!evidenceId && !previous) return;

    // Browser history traversal can restore the fragment's focus after React commits.
    const returning = evidenceId ? null : section.current;
    returning?.setAttribute("data-badge-restoring-focus", "");
    const frame = requestAnimationFrame(() => {
      const target = evidenceId ? heading.current : returning?.querySelector<HTMLAnchorElement>(`[data-badge-evidence-link="${previous}"]`);
      target?.focus({ focusVisible: true });
      returning?.removeAttribute("data-badge-restoring-focus");
    });
    return () => {
      cancelAnimationFrame(frame);
      returning?.removeAttribute("data-badge-restoring-focus");
    };
  }, [evidenceId]);

  return (
    <section ref={section} aria-labelledby={titleId} data-stage-specimen="" data-visual-scope="component" data-badge-specimen={preset}
      data-badge-evidence={evidenceId}
      className="mx-auto w-full min-w-0 max-w-xl rounded-(--ole-radius-floating) border border-border bg-card px-4 pt-4 text-card-foreground sm:px-5 sm:pt-5">
      <header className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-border pb-3">
        {evidence ? <h3 id={titleId} ref={heading} tabIndex={-1}
          className="rounded-sm text-ui-action font-semibold focus-visible:outline-solid focus-visible:outline-[length:var(--ole-border-focus-ring-width)] focus-visible:outline-offset-(--ole-border-focus-ring-offset) focus-visible:outline-ring">
          {evidence.title}
        </h3> : <h3 id={titleId} className="text-ui-action font-semibold">{title}</h3>}
        <p className="text-ui-meta text-muted-foreground">{context}</p>
      </header>
      {evidence ? <div className="grid min-w-0 gap-2.5 py-3">
        <p className="text-ui-meta text-muted-foreground tabular-nums">{evidence.source}</p>
        {evidence.facts.map((fact) => <p key={fact} className="wrap-anywhere text-ui-body">{fact}</p>)}
        <Button size="sm" variant="ghost" className="justify-self-start" render={<a {...evidenceLink()} data-badge-evidence-return="" />}>
          <ArrowLeft aria-hidden="true" />返回核验依据
        </Button>
      </div> : <ul role="list" className="divide-y divide-border">
        {records.map(({ title: recordTitle, detail, status, evidenceId: recordEvidenceId }) => (
          <li key={recordTitle} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-3">
            <div className="min-w-0 basis-44 grow">
              <p className="wrap-anywhere text-ui-body font-medium">{recordTitle}</p>
              <p className="mt-1 wrap-anywhere text-ui-meta text-muted-foreground tabular-nums">{detail}</p>
            </div>
            <GradingStatusLabel variant={status} size="default" render={recordEvidenceId ?
              <a {...evidenceLink(recordEvidenceId)} data-badge-evidence-link={recordEvidenceId}
                aria-label={`${statusLabels[status].label}，查看${evidenceRecords[recordEvidenceId].title}`}
                className="min-h-6 underline decoration-current/60 underline-offset-2 hover:decoration-current" /> : undefined} />
          </li>
        ))}
      </ul>}
    </section>
  );
}
