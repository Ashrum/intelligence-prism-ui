import {
  Alert, AlertAction, AlertDescription, AlertTitle, Badge, Button, Popover, PopoverClose,
  PopoverDescription, PopoverPopup, PopoverTitle, PopoverTrigger, ToastPrimitive, ToastProvider, Toggle,
} from "@ole/ui";
import {
  Bookmark, BookmarkCheck, CircleAlert, CircleCheck, Info, ListTodo, OctagonAlert, ShieldCheck, Sparkles,
  TriangleAlert, UserCheck,
} from "lucide-react";
import { useState } from "react";
import { DemoSection } from "./demo-section";
import { SandboxControls } from "./gallery-sandbox";
import { GallerySelect } from "./gallery-select";
import { GalleryTooltip } from "./gallery-tooltip";
import { TeacherBellIcon } from "./teacher-topbar-demo";

export function StatusLabelsDemo() {
  return (
    <DemoSection id="status-labels" title="状态标签 · Badge" lang="zh">
      <dl className="grid gap-(--ole-section-gap)">
        <div className="grid gap-(--ole-inline-gap)">
          <dt className="text-ui-meta text-muted-foreground">工作进度</dt>
          <dd className="flex flex-wrap gap-(--ole-inline-gap)">
            <Badge variant="outline">待处理</Badge>
            <Badge variant="info">处理中</Badge>
            <Badge variant="success">已完成</Badge>
            <Badge variant="secondary">12 份答卷</Badge>
          </dd>
        </div>
        <div className="grid gap-(--ole-inline-gap)">
          <dt className="text-ui-meta text-muted-foreground">发布与校验</dt>
          <dd className="flex flex-wrap items-center gap-(--ole-inline-gap)">
            <Badge size="lg">已发布</Badge>
            <Badge variant="warning">待补交</Badge>
            <Badge variant="error">校验失败</Badge>
            <Badge variant="destructive" size="sm">已撤销</Badge>
          </dd>
        </div>
        <div className="grid gap-(--ole-inline-gap)">
          <dt className="text-ui-meta text-muted-foreground">批阅计数</dt>
          <dd className="flex w-44 max-w-full items-center gap-2 text-ui-action">
            <span>待我处理</span>
            <Badge size="sm" variant="secondary" className="ms-auto teacher-topbar-reminder-count">3</Badge>
          </dd>
        </div>
        <div className="grid gap-(--ole-inline-gap)">
          <dt className="text-ui-meta text-muted-foreground">审核事实</dt>
          <dd className="flex flex-wrap gap-(--ole-inline-gap)">
            <Badge variant="ai-suggested"><Sparkles aria-hidden="true" />AI 建议通过</Badge>
            <Badge variant="rule-verified"><ShieldCheck aria-hidden="true" />规则校验通过</Badge>
            <Badge variant="human-verified"><UserCheck aria-hidden="true" />人工已核验</Badge>
          </dd>
        </div>
        <div className="grid gap-(--ole-inline-gap)">
          <dt className="text-ui-meta text-muted-foreground">审核异常</dt>
          <dd className="flex flex-wrap gap-(--ole-inline-gap)">
            <Badge variant="review-recommended"><TriangleAlert aria-hidden="true" />建议复核</Badge>
            <Badge variant="action-required"><ListTodo aria-hidden="true" />必须处理</Badge>
            <Badge variant="blocking-error"><OctagonAlert aria-hidden="true" />阻断错误</Badge>
          </dd>
        </div>
      </dl>
    </DemoSection>
  );
}

const noticeStates = { unread: "有未读", read: "全部已读" };
type NoticeState = keyof typeof noticeStates;

export function ReminderDemo() {
  return <DemoSection id="reminders" title="提醒气泡 · Tooltip、Popover、Toast" lang="zh">
    <ToastProvider toastManager={undefined}><ReminderStage /></ToastProvider>
  </DemoSection>;
}

function ReminderStage() {
  const [noticeState, setNoticeState] = useState<NoticeState>("unread");
  const [saved, setSaved] = useState(false);
  const unread = noticeState === "unread";
  const toast = ToastPrimitive.useToastManager();

  function toggleReminder(pressed: boolean) {
    setSaved(pressed);
    toast.add({ title: pressed ? "已保存个人提醒" : "已移除提醒", type: "success" });
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-(--ole-section-gap)">
        <SandboxControls>
          <GallerySelect label="通知状态" showLabel options={noticeStates}
            value={noticeState} onValueChange={setNoticeState} />
        </SandboxControls>
        <Popover>
          <PopoverTrigger render={<Button variant="ghost" size="icon-sm" />}
            aria-label={unread ? "通知，有未读" : "通知"}>
            <TeacherBellIcon unread={unread} />
          </PopoverTrigger>
          <PopoverPopup className="w-64 max-w-[var(--available-width)]" align="start">
            <PopoverTitle>批阅通知</PopoverTitle>
            <PopoverDescription>
              {unread ? "试卷复核有新通知。" : "所有通知均已读。"}
            </PopoverDescription>
            {unread && (
              <PopoverClose render={<Button variant="outline" size="sm" className="mt-3" />}
                onClick={() => setNoticeState("read")}>全部标为已读</PopoverClose>
            )}
          </PopoverPopup>
        </Popover>
        <GalleryTooltip
          trigger={<Toggle pressed={saved} onPressedChange={toggleReminder} />}
          description="保存为教师自己的提醒。">
          {saved ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}保存个人提醒
        </GalleryTooltip>
      </div>
    </>
  );
}

export function InlineAlertDemo() {
  return <DemoSection id="inline-alerts" title="页内提示条 · Alert" lang="zh"><InlineAlertStage /></DemoSection>;
}

function InlineAlertStage() {
  const [manual, setManual] = useState(false);

  return (
    <>
      <div className="grid gap-(--ole-inline-gap)">
        <Alert role="note">
          <AlertTitle>草稿自动保存</AlertTitle>
          <AlertDescription>保留当前表单内容，提交后才会进入批阅队列。</AlertDescription>
        </Alert>
        <Alert variant="info" role="note">
          <Info aria-hidden="true" />
          <AlertTitle>评分规则已同步</AlertTitle>
          <AlertDescription>本次批阅采用当前班级的评分规则。</AlertDescription>
        </Alert>
        <Alert variant={manual ? "success" : "error"} role={manual ? "status" : "alert"}>
          {manual ? <CircleCheck aria-hidden="true" /> : <CircleAlert aria-hidden="true" />}
          <AlertTitle>{manual ? "已移入人工复核队列" : "AI 未能批阅这份答卷"}</AlertTitle>
          <AlertDescription>
            {manual ? "评分草稿与原答卷已为复核保留。" : "原答卷和评分草稿已保留，可以按评分点继续给分。"}
          </AlertDescription>
          <AlertAction>
            <Button size="sm" variant="outline" onClick={() => setManual(!manual)}>
              {manual ? "恢复示例" : "转人工复核"}
            </Button>
          </AlertAction>
        </Alert>
        <Alert variant="warning" role="note">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>缺少第 2 页扫描件</AlertTitle>
          <AlertDescription>补齐该页后再提交这一份答卷。</AlertDescription>
        </Alert>
      </div>
    </>
  );
}
