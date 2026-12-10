import { Button, Popover, PopoverPopup, PopoverTitle, PopoverTrigger } from "@ole/ui";
import source from "./layout-fixtures.tsx?scene-source";
import { specimenHref } from "./gallery-routes";

const choices = {
  list: [
    ["只提供上一页、下一页的底栏快捷操作", 'Button variant="outline" size="sm"'],
    ["清空已选试卷", 'Button variant="ghost" size="sm"'],
  ],
  form: [
    ["保存、提交或进入下一步，共用规则校验", "ProcessHost actions.save / submit / next"],
    ["切换场景前保护未保存的表单", "LeaveGuardProvider + useLeaveGuard().request + LeaveConfirmDialog"],
    ["将必填说明及错误与字段关联", "Field + FieldLabel + FieldDescription + FieldError"],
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
