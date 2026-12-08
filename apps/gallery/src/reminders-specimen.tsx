import {
  Badge, Button, Card, Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, NumericText,
  Popover, PopoverClose, PopoverPopup, PopoverTitle, PopoverTrigger,
} from "@ole/ui";
import { ArrowLeft, Bell, BellDot, Inbox, X } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { ReminderExamples } from "./feedback-demos";

const notices = [
  {
    id: "materials",
    title: "2 份答卷材料待核对",
    summary: "补扫批次中有缺页与条码异常。",
    status: "待核对",
    tone: "action-required",
    time: "12 月 5 日 09:20",
    dateTime: "2026-12-05T09:20:00+08:00",
    facts: [["答卷 08", "第 2 页缺失，待补扫"], ["答卷 21", "条码无法识别，待核对座号"]],
  },
  {
    id: "review",
    title: "第 19 题有 3 份答卷待复核",
    summary: "核对图像与交点的分步给分。",
    status: "待复核",
    tone: "review-recommended",
    time: "12 月 5 日 08:45",
    dateTime: "2026-12-05T08:45:00+08:00",
    facts: [["答卷 04、12", "交点坐标正确，待核对列式过程的给分"], ["答卷 27", "待核对是否已从图像读出解的范围"]],
  },
  {
    id: "published",
    title: "选择题批阅结果已发布",
    summary: "32 份答卷的选择题评分已发布至班级。",
    status: "已发布",
    tone: "success",
    time: "12 月 4 日 16:30",
    dateTime: "2026-12-04T16:30:00+08:00",
    facts: [["发布范围", "九年级 2 班 · 32 份答卷"], ["批阅范围", "第 1–10 题，每题 3 分"]],
  },
] as const;

type Notice = (typeof notices)[number];
type NoticeId = Notice["id"];
const popupGap = 6;

function NoticeTime({ notice }: { notice: Notice }) {
  return <time dateTime={notice.dateTime} className="text-ui-meta font-normal text-muted-foreground">
    <NumericText tone="muted">{notice.time}</NumericText>
  </time>;
}

function NotificationsPreview({ state }: { state: string }) {
  const triggerId = useId();
  const anchor = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const returnTo = useRef<NoticeId | null>(null);
  const [popup, setPopup] = useState<HTMLDivElement | null>(null);
  const [popupSpace, setPopupSpace] = useState<{ side: "top" | "bottom"; height: number }>();
  const [readIds, setReadIds] = useState(() => new Set<NoticeId>(state === "read" ? notices.map(({ id }) => id) : ["published"]));
  const [detail, setDetail] = useState<Notice | null>(null);
  const visibleNotices = state === "empty" ? [] : notices;
  const readCount = visibleNotices.filter(({ id }) => readIds.has(id)).length;
  const unreadCount = visibleNotices.length - readCount;
  const countLabel = `${unreadCount} 条未读 · ${readCount} 条已读`;
  const BellIcon = unreadCount ? BellDot : Bell;

  function focusNotice(id: NoticeId) {
    popup?.querySelector<HTMLButtonElement>(`[data-notice-open="${id}"]`)?.focus();
  }

  useLayoutEffect(() => {
    const panel = popup;
    if (!panel) return;

    // Reserve the portaled panel on the side where Base UI places it.
    const measure = () => {
      const side = panel.dataset.side === "top" ? "top" : "bottom";
      const height = panel.offsetHeight + popupGap;
      setPopupSpace((current) => current?.side === side && current.height === height ? current : { side, height });
    };

    const sizes = new ResizeObserver(measure);
    const placement = new MutationObserver(measure);
    sizes.observe(panel, { box: "border-box" });
    placement.observe(panel, { attributes: true, attributeFilter: ["data-side"] });
    measure();
    return () => { sizes.disconnect(); placement.disconnect(); };
  }, [popup]);

  useLayoutEffect(() => {
    if (detail) back.current?.focus();
    else if (returnTo.current) {
      focusNotice(returnTo.current);
      returnTo.current = null;
    }
  }, [detail]);

  function markRead(id: NoticeId) {
    setReadIds((current) => current.has(id) ? current : new Set(current).add(id));
  }

  return (
    <section aria-label="教师通知预览" data-stage-specimen="" data-reminders-specimen={state}
      className="mx-auto w-full min-w-0 max-w-lg" style={popup && popupSpace ? {
        paddingBlockStart: popupSpace.side === "top" ? popupSpace.height : undefined,
        paddingBlockEnd: popupSpace.side === "bottom" ? popupSpace.height : undefined,
      } : undefined}>
      <div ref={anchor}>
        <Card className="flex-row flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-(--ole-radius-lg) px-4 py-3">
          <div className="min-w-0">
            <p className="text-ui-action font-semibold">九年级 2 班</p>
            <p className="text-ui-meta text-muted-foreground">二次函数单元测验</p>
          </div>
          <Popover defaultOpen defaultTriggerId={triggerId} onOpenChange={(open) => {
            if (open) setDetail(null);
          }}>
            <PopoverTrigger id={triggerId} data-notice-trigger=""
              render={<Button variant="outline" size="sm" aria-label={`通知，${unreadCount} 条未读`} />}>
              <BellIcon aria-hidden="true" />通知
              <Badge variant={unreadCount ? "info" : "secondary"} aria-hidden="true" data-notice-bell-count="">
                <NumericText className="text-current">{unreadCount}</NumericText>
              </Badge>
            </PopoverTrigger>
            <PopoverPopup anchor={anchor} sideOffset={popupGap} align="start" collisionPadding={12}
              collisionAvoidance={{ side: "flip", align: "shift", fallbackAxisSide: "none" }}
              initialFocus={(method) => method ? close.current : false}
              ref={setPopup} data-visual-scope="component" data-notice-popup="" className="w-(--anchor-width) max-w-(--available-width)">
              <header className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1 border-b border-border pb-2">
                <div className="min-w-0">
                  <PopoverTitle className="text-ui-action">{detail ? "通知详情" : "最近通知"}</PopoverTitle>
                  {!detail && <p className="mt-1 text-ui-meta text-muted-foreground" data-notice-counts="">
                    <NumericText tone="muted">{unreadCount}</NumericText> 条未读 · <NumericText tone="muted">{readCount}</NumericText> 条已读
                  </p>}
                </div>
                <div className="ms-auto flex items-center gap-1">
                  {!detail && unreadCount > 0 && (
                    <Button variant="ghost" size="sm" data-notice-mark-all="" onClick={() => {
                      close.current?.focus({ preventScroll: true });
                      setReadIds(new Set(visibleNotices.map(({ id }) => id)));
                    }}>全部标为已读</Button>
                  )}
                  <PopoverClose ref={close} render={<Button variant="ghost" size="icon-sm" aria-label="收起通知" />}
                    data-notice-close=""><X aria-hidden="true" /></PopoverClose>
                </div>
              </header>

              {detail ? (
                <article aria-labelledby={`${triggerId}-detail-title`} data-notice-detail={detail.id} className="grid gap-3 pt-3">
                  <Button ref={back} variant="ghost" size="sm" className="w-fit" data-notice-back=""
                    aria-describedby={`${triggerId}-detail-title`} onClick={() => {
                    returnTo.current = detail.id;
                    setDetail(null);
                  }}><ArrowLeft aria-hidden="true" />返回最近通知</Button>
                  <div className="grid gap-1.5">
                    <h3 id={`${triggerId}-detail-title`} className="text-ui-action font-semibold">{detail.title}</h3>
                    <p className="text-ui-body text-muted-foreground">{detail.summary}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={detail.tone}>{detail.status}</Badge>
                      <NoticeTime notice={detail} />
                    </div>
                  </div>
                  <dl className="divide-y divide-border rounded-(--ole-radius-md) border border-border bg-muted">
                    {detail.facts.map(([label, value]) => (
                      <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-3 py-2">
                        <dt className="text-ui-meta text-muted-foreground">{label}</dt>
                        <dd className="text-ui-body">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </article>
              ) : visibleNotices.length > 0 ? (
                <ul aria-label="批阅通知列表" data-notice-list="" className="divide-y divide-border">
                  {visibleNotices.map((notice) => {
                    const read = readIds.has(notice.id);
                    const statusId = `${triggerId}-${notice.id}-status`;
                    return (
                      <li key={notice.id} data-notice-row={notice.id} data-notice-read={read}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1 py-1">
                        <Button variant="ghost" size={null} focusMode="inset" aria-label={`查看${notice.title}`} aria-describedby={statusId}
                          data-notice-open={notice.id}
                          className="group/notice w-full min-w-0 items-start justify-start gap-2 whitespace-normal px-2 py-2 text-start"
                          onClick={() => { markRead(notice.id); setDetail(notice); }}>
                          <span aria-hidden="true" className="grid w-2 shrink-0 place-items-center pt-1.5">
                            {!read && <span className="size-1.5 rounded-full bg-(--ole-feedback-info-ui)" />}
                          </span>
                          <span className="grid min-w-0 gap-1">
                            <span className={`text-ui-body underline-offset-2 group-hover/notice:underline ${read ? "font-medium" : "font-semibold"}`}>{notice.title}</span>
                            <span className="text-ui-meta font-normal text-muted-foreground">{notice.summary}</span>
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <Badge variant={notice.tone}>{notice.status}</Badge>
                              <NoticeTime notice={notice} />
                            </span>
                          </span>
                        </Button>
                        <span id={statusId} className="sr-only">{read ? "已读" : "未读"}</span>
                        {!read && <Button variant="ghost" size="xs" data-notice-mark-read={notice.id}
                            className="text-muted-foreground hover:text-foreground focus-visible:text-foreground"
                            aria-label={`将${notice.title}标为已读`} onClick={() => {
                              focusNotice(notice.id);
                              markRead(notice.id);
                            }}>标为已读</Button>}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <Empty className="gap-2 px-3 py-8 md:py-8" data-notice-empty="">
                  <EmptyHeader>
                    <EmptyMedia className="mb-2"><Inbox aria-hidden="true" className="size-5 text-muted-foreground" /></EmptyMedia>
                    <EmptyTitle className="text-ui-action">暂无通知</EmptyTitle>
                    <EmptyDescription className="text-ui-meta">新的材料核对、复核和发布消息会显示在这里。</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              )}
            </PopoverPopup>
          </Popover>
        </Card>
      </div>
      <span className="sr-only" role="status" aria-atomic="true">{countLabel}</span>
    </section>
  );
}

export default function RemindersSpecimen({ state }: { state: string }) {
  if (state === "legacy") {
    return <div data-stage-specimen="" className="mx-auto w-fit max-w-full"><ReminderExamples /></div>;
  }
  return <NotificationsPreview state={state} />;
}
