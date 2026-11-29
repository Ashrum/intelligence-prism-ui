import { Input } from "@ole/ui";
import { ArrowUpRight, Search } from "lucide-react";
import { useState } from "react";
import geistLicense from "./typefaces/OFL.txt?url";

type Reference = { label: string; href: string };
type Example = { id: string; label: string; components: string; states: string; references?: Reference[] };

function coss(...names: string[]): Reference[] {
  return names.map((name) => ({ label: `COSS ${name}`, href: `https://coss.com/ui/docs/components/${name}` }));
}

const shadcnResizable = { label: "shadcn/ui Resizable", href: "https://ui.shadcn.com/docs/components/base/resizable" };

const sections: { label: string; examples: Example[] }[] = [
  { label: "视觉基础", examples: [
    { id: "foundations", label: "色彩、材质与纸面", components: "PrismRulerShell · PaperStage · Meter · Switch", states: "明暗表面、嵌套浅色纸面、默认／紧凑密度、常规／近完成／细轨、斜纹开关", references: [...coss("meter", "switch"), { label: "Geist 字体许可", href: geistLicense }] },
    { id: "controls", label: "按钮与字段", components: "Button · Input · Select · Combobox · Textarea · Toggle · Checkbox · Radio Group · Switch · Accordion", states: "按钮九种样式、文字／图标尺寸、加载与焦点。常规字段浅边，禁用有底色，错误有独立边和说明。", references: coss("button", "input", "select", "combobox", "textarea", "toggle", "checkbox", "radio-group", "switch", "accordion") },
    { id: "status-labels", label: "状态标签", components: "Badge", states: "常规、强调、轮廓、危险、提示、成功、警告；审核事实、异常和数字计数", references: coss("badge") },
  ] },
  { label: "导航与选择", examples: [
    { id: "teacher-topbar", label: "教师工作台顶栏", components: "TopBar · Button · Toggle Group · Sheet · Popover · Command · Kbd", states: "当前入口、批阅提醒、通知未读、快捷搜索、窄屏导航", references: coss("button", "toggle-group", "sheet", "popover", "command", "kbd") },
    { id: "navigation-buttons", label: "导航按钮", components: "Button", states: "链接语义、主次导航、路由选中和提醒图标", references: coss("button") },
    { id: "workbench-search", label: "工作台搜索", components: "Command · Kbd", states: "键盘打开、搜索、空结果、关闭与回焦", references: coss("command", "kbd") },
    { id: "breadcrumbs", label: "面包屑", components: "Breadcrumb", states: "祖先可导航、当前页、长标题换行", references: coss("breadcrumb") },
    { id: "tabs", label: "标签页", components: "Tabs", states: "下划线、分段、选中、禁用及方向键切换", references: coss("tabs") },
    { id: "pagination", label: "分页", components: "Pagination · Select · Alert", states: "首尾边界、当前页、省略、页容量、加载与失败重试", references: coss("pagination", "select", "alert") },
    { id: "toolbar", label: "文档工具栏", components: "Toolbar · Toggle Group · Menu", states: "翻页、互斥缩放、单个焦点路径与更多操作", references: coss("toolbar", "toggle-group", "menu") },
    { id: "searchable-picker", label: "可搜索选择器", components: "Combobox", states: "浅底搜索、单选、多选标签、键盘筛选、空结果与清除", references: coss("combobox") },
    { id: "sliders", label: "滑块与数值", components: "Slider · Number Field", states: "单值、区间、禁用、步进边界及同步输入", references: coss("slider", "number-field") },
    { id: "date-picker", label: "日期选择器", components: "Date Picker · Popover", states: "单日、范围、跨月与取消", references: [...coss("popover"), { label: "COSS Calendar 参考", href: "https://coss.com/ui/docs/components/calendar" }] },
    { id: "tags-input", label: "标签输入", components: "TagsInput", states: "添加、去重、删除、上限与键盘焦点", references: [{ label: "COSS 多选标签参考", href: "https://coss.com/ui/docs/components/combobox" }] },
    { id: "editable", label: "行内编辑", components: "Editable", states: "展示、进入编辑、确认、取消与回焦" },
    { id: "file-upload", label: "文件选择", components: "FileUpload · Alert", states: "选择、校验、移除、失败保留和重试成功", references: coss("input", "alert") },
  ] },
  { label: "提示与浮层", examples: [
    { id: "reminders", label: "提醒与通知", components: "Tooltip · Popover · Toast · Toggle", states: "未读／已读、悬停提示、弹出通知、保存反馈", references: coss("tooltip", "popover", "toast", "toggle") },
    { id: "inline-alerts", label: "页内提示", components: "Alert", states: "说明、警告、错误、成功与带动作提示", references: coss("alert") },
    { id: "overlays", label: "对话框与菜单", components: "Dialog · AlertDialog · Sheet · Popover · Preview Card · Context Menu", states: "确认框分隔／同色底栏、侧边层、预览、键盘菜单及子菜单", references: coss("dialog", "alert-dialog", "sheet", "popover", "preview-card", "context-menu") },
    { id: "scoped-overlays", label: "嵌套浮层", components: "Dialog · Popover · Menu · Sheet · Drawer · Toast", states: "主题和密度继承、嵌套菜单、禁用项、关闭顺序和焦点恢复", references: coss("dialog", "popover", "menu", "sheet", "drawer", "toast") },
    { id: "page-states", label: "页面反馈", components: "PageStatePanel · Empty · Button · Spinner", states: "加载、空、错误、部分成功、无结果、无权限与恢复入口", references: coss("empty", "spinner", "button") },
  ] },
  { label: "数据与布局", examples: [
    { id: "indicators", label: "进度与仪表", components: "Badge · Progress · Meter · Toggle", states: "确定／不定进度、容量读数及选中状态", references: coss("progress", "meter", "badge") },
    { id: "data", label: "表格与筛选", components: "DataTable · FilterBar · FilterChip · Toggle Group · Pagination", states: "筛选、改值、清除、空结果、横向滚动和当前页", references: [ ...coss("table", "toggle-group", "pagination"), { label: "shadcn/ui Data Table", href: "https://ui.shadcn.com/docs/components/base/data-table" } ] },
    { id: "virtual-list", label: "虚拟列表", components: "VirtualList · Input · Button", states: "可变行高、查找、追加、底部锚定和滚动恢复", references: coss("input", "button") },
    { id: "resizable-panels", label: "可调整分栏", components: "ResizablePanelGroup · ResizableHandle · Number Field", states: "拖动、键盘、输入、折叠和预设布局", references: [shadcnResizable, ...coss("number-field")] },
  ] },
];

const fixtures: Example[] = [
  { id: "list", label: "清单", components: "LayoutList · Tabs · Input · Select · FilterChip · BasketTrigger", states: "筛选、清空、选择、题篮、分页与窄屏布局" },
  { id: "split", label: "分屏审阅", components: "LayoutSplit · Action · Input", states: "宽度调整、并排与堆叠、原文和审阅栏" },
  { id: "form", label: "表单", components: "LayoutForm · Input · Button · LeaveGuard", states: "参数编辑、错误与焦点、保存、离开保护" },
  { id: "focus", label: "纸面标尺", components: "PaperStage · PrismRulerShell · InspectorSlot · Toggle Group", states: "毫米／索引、展开检查器、窄屏通道、纸面与回焦" },
  { id: "grading", label: "AI 批阅", components: "ProcessHost · Badge · Button · Input · Checkbox", states: "接管、改判、失败保留草稿、复核结果" },
  { id: "overlays", label: "浮层组合", components: "WorkbenchDialog · Popover · DrawerChannel · LeaveConfirmDialog", states: "对话框尺寸、抽屉、切换保护与 Toast" },
  { id: "states", label: "页面状态", components: "LayoutList · PageStatePanel · Button", states: "载入、空结果、失败与部分成功" },
];

export function ComponentDirectory() {
  const [query, setQuery] = useState("");
  const search = query.trim().toLowerCase();
  const visible = sections.map(({ label, examples }) => ({
    label, examples: examples.filter(({ label, components }) => `${label} ${components}`.toLowerCase().includes(search)),
  })).filter(({ examples }) => examples.length > 0);

  return (
    <aside className="sheet-directory" aria-label="组件目录">
      <div className="directory-search">
        <Search size={14} aria-hidden="true" />
        <Input type="search" variant="subtle" size="sm" aria-label="查找组件" placeholder="查找组件" value={query}
          onChange={(event) => setQuery(event.target.value)} />
      </div>
      <nav aria-label="按类浏览组件">
        {visible.map(({ label, examples }) => <div className="directory-group" key={label}>
          <h2>{label}</h2>
          {examples.map((example) => <a key={example.id} href={`#${example.id}`}>{example.label}</a>)}
        </div>)}
        {visible.length === 0 && <p className="text-ui-meta text-muted-foreground" role="status">没有匹配的组件。</p>}
      </nav>
    </aside>
  );
}

export function GalleryReview() {
  const groups = [...sections, { label: "工作台场景", examples: fixtures }];
  return (
    <div className="review-index">
      {groups.map(({ label, examples }, index) => <section key={label} aria-labelledby={`review-category-${index}`}>
        <h2 id={`review-category-${index}`} className="text-block-title">{label}</h2>
        <ul className="review-grid">
          {examples.map(({ id, label: name, components, states, references }) => <li key={id}>
            <a className="review-example" href={examples === fixtures ? `?fixture=${id}` : `./#${id}`}>
              {name}<ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <p className="text-ui-meta text-muted-foreground">{components}</p>
            <p className="text-ui-body">{states}</p>
            {references && <ul className="review-references" aria-label="组件配方">
              {references.map(({ label, href }) => <li key={href}><a href={href}>{label}</a></li>)}
            </ul>}
          </li>)}
        </ul>
      </section>)}
    </div>
  );
}
