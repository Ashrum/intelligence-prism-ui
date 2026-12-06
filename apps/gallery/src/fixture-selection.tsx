import { Button, Popover, PopoverPopup, PopoverTitle, PopoverTrigger } from "@ole/ui";
import source from "./layout-fixtures.tsx?scene-source";
import { specimenHref } from "./gallery-routes";

const choices = {
  list: [
    ["只提供上一页、下一页的底栏快捷操作", 'Button variant="outline" size="sm"'],
    ["清空已选试卷", 'Button variant="ghost" size="sm"'],
  ],
  split: [
    ["打开对象详情，窄屏返回同一清单", 'LayoutSplit singleView="selection" / "detail"'],
    ["同时只选一个宽度预设或对象", 'ToggleGroup multiple={false} + ToggleGroupItem'],
  ],
  form: [
    ["保存、提交或进入下一步，共用规则校验", "ProcessHost actions.save / submit / next"],
    ["切换场景前保护未保存的表单", "LeaveGuardProvider + useLeaveGuard().request + LeaveConfirmDialog"],
    ["将必填说明及错误与字段关联", "Field + FieldLabel + FieldDescription + FieldError"],
  ],
  focus: [["在检查器和 Agent 间切换，仅保留一个选中项", 'ToggleGroup variant="outline" size="sm" + ToggleGroupItem']],
  grading: [
    ["标识模型建议、规则通过和人工核验", 'Badge variant="ai-suggested" / "rule-verified" / "human-verified"'],
    ["教师接管并改判", 'Button variant="magenta"'],
  ],
  overlays: [["打开复核设置，按内容选择弹窗宽度", 'WorkbenchDialog size="sm" / "md" / "lg"']],
  states: [
    ["区分尚无资源和筛选无结果", 'PageStatePanel state="empty" / "no-results"'],
    ["部分处理成功，为失败项提供重试入口", 'PageStatePanel state="partial-success" + onRetryFailed（演示回调）'],
  ],
} as const;

const governance = "https://gitlab.wj985.cc/ole/open-learning-engine/-/blob/main/docs/governance";

export function FixtureSelection({ fixture, label }: { fixture: keyof typeof choices; label: string }) {
  const line = source.lines[fixture];
  const sourcePath = source.paths["apps/gallery/src/layout-fixtures.tsx"];
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="ghost" size="sm" aria-label={`${label}组件选型`} />}>选型</PopoverTrigger>
      <PopoverPopup align="start" className="w-80 max-w-[var(--available-width)]">
        <div className="grid gap-3 text-ui-body">
          <PopoverTitle>{label}组件选型</PopoverTitle>
          <dl className="grid gap-2">
            {choices[fixture].map(([action, api]) => <div key={action}>
              <dt>{action}</dt><dd className="break-words text-muted-foreground"><code>{api}</code></dd>
            </div>)}
          </dl>
          {fixture === "list" && <p>
            需要跳转到指定页并标明当前页时，使用 <a className="underline" href={specimenHref("pagination", "")}>Pagination 页码导航示例</a>
            中的 <code>PaginationPrevious</code>、<code>PaginationLink</code> 和 <code>PaginationNext</code>。
          </p>}
          {fixture === "grading" && <p>
            异常按建议复核、必须处理、阻断错误分级。查看 <a className="underline" href={specimenHref("status-labels", "")}>Badge 状态标签示例</a>，
            核对目标制品支持对应变体后使用。
          </p>}
          <p className="text-ui-hint text-muted-foreground">
            Gallery 解析的包清单为 <code>@ole/ui@{source.uiVersion}</code>。接入前核对目标宿主的锁定版本、制品完整性和公开变体。
          </p>
          {sourcePath ? <a className="w-fit underline" href={sourcePath}>场景源码{line && ` · 第 ${line} 行`}{source.revision && ` · ${source.revision.slice(0, 8)}`}</a> :
            <p className="text-ui-hint text-muted-foreground">{source.unbound ?? "此场景尚无源码定位"}。示例见 <code>apps/gallery/src/layout-fixtures.tsx</code>{line && ` 第 ${line} 行`}。</p>}
          <nav aria-label="选型依据" className="flex flex-wrap gap-x-4 gap-y-1">
            <a className="underline" href={`${governance}/ole-design-spec/02-components/selection-guide.md`}>组件选型索引</a>
            <a className="underline" href={`${governance}/OLE_FRONTEND_COMPONENT_ADMISSION_REVIEW_2026-11.md`}>候选组件准入</a>
          </nav>
        </div>
      </PopoverPopup>
    </Popover>
  );
}
