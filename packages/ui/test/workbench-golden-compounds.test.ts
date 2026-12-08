import assert from "node:assert/strict";
import { basename } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createElement as h, createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import {
  CommandDialog, Menu, MenuItem, Popover, PopoverPopup, PopoverTrigger, ScoreRateMeter, StatusDotBadge,
  WorkbenchCommandPalette, WorkbenchNavRail, WorkbenchNavRailItem, WorkbenchNavTabs,
  WorkbenchNotificationMenu, WorkbenchSearchDialog, WorkbenchSearchTrigger, WorkbenchUserMenu,
  type WorkbenchNavTabsProps,
} from "@ole/ui";

test("workbench route tabs render native links without tab-button keyboard handlers", () => {
  const items = [
    { value: "papers", label: "Papers", href: "/papers", reminder: h("span", null, "Unread") },
    { value: "results", label: "Results", render: h("a", { href: "/results" }) },
    {
      value: "classes", label: "Classes",
      render(props, state) {
        assert.equal(props.onKeyDown, undefined, "Space must retain the anchor's default scroll behavior");
        assert.equal(props.onKeyUp, undefined);
        assert.equal(state.active, false);
        return h("a", { ...props, href: "/classes" });
      },
    },
  ] satisfies WorkbenchNavTabsProps["items"];

  for (const variant of ["underline", "default"] as const) {
    const html = renderToStaticMarkup(h(WorkbenchNavTabs, { "aria-label": "Modules", value: "papers", items, variant }));
    assert.match(html, /<nav [^>]*aria-label="Modules"[^>]*data-slot="workbench-nav-tabs"/);
    assert.ok(html.includes(`data-variant="${variant}"`));
    assert.match(html, /<a [^>]*href="\/papers"[^>]*aria-current="page"[^>]*>Papers<span>Unread<\/span>/);
    assert.match(html, /<a [^>]*href="\/results"[^>]*>Results<\/a>/);
    assert.match(html, /<a [^>]*href="\/classes"[^>]*>Classes<\/a>/);
    assert.equal(html.match(/aria-current="page"/g)?.length, 1);
    assert.match(html, /aria-hidden="true" data-slot="tab-indicator"/);
    assert.match(html, /forced-colors:focus-visible:outline-\[Highlight\]/);
    assert.doesNotMatch(html, /aria-selected=|role="(?:tab|tablist|link)"|tabindex=/i);
  }
});

test("custom route link children retain the active tab indicator", () => {
  const items = [
    { value: "one", label: "Fallback", render: h("a", { href: "/one" }, h("strong", null, "One")) },
    { value: "two", label: "Two", render: h("a", { href: "/two" }, "Two") },
  ];
  for (const variant of ["underline", "default"] as const) {
    const html = renderToStaticMarkup(h(WorkbenchNavTabs, { "aria-label": "Modules", value: "one", items, variant }));
    assert.match(html, /<a (?=[^>]*aria-current="page")[^>]*href="\/one"[^>]*><strong>One<\/strong><span aria-hidden="true" data-slot="tab-indicator"[^>]*><\/span><\/a>/);
    assert.match(html, /<a [^>]*href="\/two"[^>]*>Two<\/a>/);
    assert.doesNotMatch(html, /Fallback/);
  }
});

test("workbench button tabs name the tablist and associate tabs with panels", () => {
  const html = renderToStaticMarkup(h(WorkbenchNavTabs, {
    "aria-label": "Sections", value: "all", variant: "default", orientation: "vertical",
    items: [{ value: "all", label: "All", controlsId: "all-panel" }],
  }));
  assert.match(html, /data-variant="default"/);
  assert.match(html, /<div (?=[^>]*role="tablist")(?=[^>]*aria-orientation="vertical")[^>]*aria-label="Sections"/);
  assert.match(html, /<button (?=[^>]*role="tab")(?=[^>]*aria-selected="true")[^>]*aria-controls="all-panel"/);
  assert.match(html, /forced-colors:focus-visible:outline-\[Highlight\]/);
});

test("workbench controls expose compact search and named notification and user triggers", () => {
  const html = renderToStaticMarkup(h("div", null,
    h(WorkbenchSearchDialog, { title: "Search modules", content: null }, h(WorkbenchSearchTrigger, { compact: true })),
    h(WorkbenchNotificationMenu, { state: "active" }),
    h(WorkbenchUserMenu, { name: "Lee", fallback: "L", online: true }),
  ));
  assert.match(html, /data-slot="workbench-search-trigger"/);
  assert.match(html, /aria-keyshortcuts="Control\+K Meta\+K"/);
  assert.doesNotMatch(html, />Ctrl K</);
  assert.match(html, /data-slot="workbench-notification-menu"/);
  assert.match(html, /aria-label="Notifications, active"/);
  assert.match(html, /data-slot="workbench-user-menu"/);
  assert.match(html, /aria-label="Lee, Online"/);
  assert.match(html, /data-slot="workbench-user-online"/);
});

test("workbench notification menus forward the bell ref and trigger props", () => {
  const triggerRef = createRef<HTMLButtonElement>();
  const props = {
    triggerRef,
    triggerProps: { "aria-label": "Unread notices", "data-testid": "bell", className: "test-bell", isActive: true },
  };
  const [trigger] = WorkbenchNotificationMenu(props).props.children;
  assert.equal(trigger.type, PopoverTrigger);
  assert.equal(trigger.props.ref, triggerRef);

  const html = renderToStaticMarkup(h(WorkbenchNotificationMenu, props));
  assert.match(html, /<button (?=[^>]*aria-label="Unread notices")(?=[^>]*data-testid="bell")(?=[^>]*data-active="true")[^>]*class="[^"]*test-bell/);
});

test("popover positioners snap while the popup retains its entrance transition", () => {
  function Probe() {
    const positioner = PopoverPopup({}).props.children;
    const popup = positioner.props.children;
    assert.equal(positioner.props["data-slot"], "popover-positioner");
    assert.doesNotMatch(positioner.props.className, /(?:^|\s)transition-(?:all|transform|\[[^\]]*(?:top|left|right|bottom|transform))/);
    assert.match(popup.props.className, /transition-\[width,height,scale,opacity\]/);
    assert.match(popup.props.className, /data-starting-style:scale-98 data-starting-style:opacity-0/);
    return null;
  }
  renderToStaticMarkup(h(Probe));
});

// Server rendering omits the portal, so render each popup's actual children within its root.
test("workbench user menus include the profile header and separator above menu items", () => {
  const options = { name: "林老师", subtitle: "数学教师", fallback: "林", children: h(MenuItem, null, "个人信息") };
  const [, popup] = WorkbenchUserMenu(options).props.children;
  assert.match(popup.props.className, /w-72 max-w-\[calc\(100vw-2rem\)\]/);
  const html = renderToStaticMarkup(h(Menu, null, popup.props.children));
  assert.match(html, /data-slot="workbench-user-profile"/);
  assert.match(html, /class="[^"]*size-10[^"]*"[^>]*>.*>林<\/span>/);
  assert.match(html, /font-semibold[^>]*>林老师<\/p>/);
  assert.match(html, /text-muted-foreground[^>]*>数学教师<\/p>.*data-slot="menu-separator".*>个人信息/);

  const [, hidden] = WorkbenchUserMenu({ ...options, showProfileHeader: false }).props.children;
  assert.doesNotMatch(renderToStaticMarkup(h(Menu, null, hidden.props.children)), /workbench-user-profile|menu-separator/);
  const [, optedIn] = WorkbenchUserMenu({ ...options, subtitle: undefined, showProfileHeader: true }).props.children;
  assert.match(renderToStaticMarkup(h(Menu, null, optedIn.props.children)), /workbench-user-profile/);
});

test("workbench notification menus render counts, uniform rows, and header actions", () => {
  const [, popup] = WorkbenchNotificationMenu({
    unreadCount: 1,
    readCount: 0,
    onMarkAllRead: () => {},
    items: [
      { id: "review", title: "试卷待复核", description: "有答卷缺页", unread: true, href: "/review",
        badge: { label: "待复核", variant: "review-recommended" }, timestamp: { label: "09:20", dateTime: "09:20" },
        action: h("button", null, "标为已读") },
      { id: "results", title: "成绩已发布", unread: false, onSelect: () => {} },
    ],
    footer: h("a", { href: "/notifications" }, "查看全部通知"),
  }).props.children;
  const html = renderToStaticMarkup(h(Popover, null, popup.props.children));
  assert.match(html, /data-slot="popover-title"[^>]*>最近通知/);
  assert.match(html, /data-slashed-zero="true"[^>]*><span>1<\/span><\/span> 条未读 · <span[^>]*data-slashed-zero="true"[^>]*><span>0<\/span><\/span> 条已读/);
  assert.match(html, /<button[^>]*>全部标为已读<\/button>/);
  assert.match(html, /<button(?=[^>]*data-slot="popover-close")(?=[^>]*aria-label="关闭通知")[^>]*>.*<svg/);
  assert.match(html, /<ul[^>]*divide-y divide-border/);
  const rows = html.match(/<li[^>]*data-slot="workbench-notification-row"[^>]*>.*?<\/li>/g);
  assert.equal(rows?.length, 2);
  assert.match(rows![0], /<a[^>]*href="\/review"[^>]*>.*试卷待复核.*有答卷缺页.*data-slot="badge"[^>]*>待复核/);
  assert.match(rows![0], /<time dateTime="09:20"[^>]*><span[^>]*data-slashed-zero="true"[^>]*><span>09:20<\/span>/i);
  assert.match(rows![0], /<\/a>.*<button>标为已读<\/button>/);
  assert.match(rows![1], /<button[^>]*>.*成绩已发布/);
  assert.match(html, /<footer[^>]*><a href="\/notifications">查看全部通知<\/a>/);

  const legacy = h("p", null, "自定义通知");
  assert.equal(WorkbenchNotificationMenu({ children: legacy }).props.children[1].props.children, legacy);
});

test("workbench command palettes render the borderless search, grouped descriptions, and shortcut footer", () => {
  const content = h(WorkbenchCommandPalette, {
    query: "paper",
    groups: [{ label: "工作台模块", items: [
      { id: "grading", label: "智能批阅", description: "试卷与批阅任务", keywords: ["Paper"], onSelect: () => {} },
      { id: "other", label: "教学资源", onSelect: () => {} },
    ] }],
  });
  const [, popup] = WorkbenchSearchDialog({ title: "工作台搜索", content }).props.children;
  assert.equal(popup.props.className, "max-w-xl");
  const html = renderToStaticMarkup(h(CommandDialog, null, popup.props.children));
  assert.match(html, /data-slot="workbench-command-header"[^>]*border-b[^>]*focus-visible/);
  assert.match(html, /class="[^"]*rounded-none border-0! shadow-none!/);
  assert.match(html, /data-slot="autocomplete-start-addon"[^>]*><svg/);
  assert.match(html, /<button(?=[^>]*aria-label="关闭")(?=[^>]*data-slot="workbench-command-close")[^>]*>.*<svg/);
  assert.match(html, /data-slot="command-group-label"[^>]*>工作台模块/);
  assert.match(html, /role="option"[^>]*>.*智能批阅.*text-muted-foreground[^>]*>试卷与批阅任务.*group-data-highlighted\/command:visible[^>]*>↵<\/kbd>/);
  assert.doesNotMatch(html, /教学资源/);
  assert.match(html, /data-slot="command-footer"[^>]*>.*>Esc<\/kbd> 关闭/);
  assert.match(html, /<output[^>]*><span[^>]*data-slashed-zero="true"[^>]*><span>1<\/span><\/span> 项结果<\/output>/);

  const legacy = h("p", null, "自定义搜索");
  assert.equal(WorkbenchSearchDialog({ title: "工作台搜索", content: legacy }).props.children[1].props.children[2], legacy);
});

test("workbench notification trigger className accepts strings only", () => {
  const fixtureName = "notification-trigger-contract.ts";
  const fileName = fileURLToPath(new URL(fixtureName, import.meta.url));
  const source = `
    import type { WorkbenchNotificationMenuProps } from "@ole/ui";
    type ClassName = NonNullable<WorkbenchNotificationMenuProps["triggerProps"]>["className"];
    const className: ClassName = "test-bell";
    const omitted: ClassName = undefined;
    // @ts-expect-error Callback class names are unsupported.
    const callback: ClassName = () => "test-bell";
  `;
  const options: ts.CompilerOptions = {
    module: ts.ModuleKind.NodeNext,
    target: ts.ScriptTarget.ES2022,
    strict: true,
    skipLibCheck: true,
    noEmit: true,
    types: [],
  };
  const host = ts.createCompilerHost(options);
  const { getSourceFile } = host;
  host.getSourceFile = (path, languageVersion, ...args) => basename(path) === fixtureName
    ? ts.createSourceFile(path, source, languageVersion)
    : getSourceFile(path, languageVersion, ...args);
  const program = ts.createProgram([fileName], options, host);
  assert.deepEqual(ts.getPreEmitDiagnostics(program).map(({ messageText }) =>
    ts.flattenDiagnosticMessageText(messageText, "\n")), []);
});

test("workbench filter rails style the ToggleGroup's pressed state", () => {
  for (const selected of ["all", "mine"]) {
    const html = renderToStaticMarkup(h(WorkbenchNavRail, { value: selected },
      h(WorkbenchNavRailItem, { label: "All", value: "all" }),
      h(WorkbenchNavRailItem, { label: "Mine", value: "mine" }),
    ));
    const pressed = /<button (?=[^>]*aria-pressed="true")(?=[^>]*data-pressed="")[^>]*>(.*?)<\/button>/.exec(html);
    assert.ok(pressed);
    assert.match(pressed[0], /\[aria-pressed=true\].*before:bg-foreground/);
    assert.match(pressed[0], /forced-colors:.*before:bg-\[Highlight\]/);
    assert.match(pressed[1], new RegExp(selected, "i"));
    assert.equal(html.match(/aria-pressed="false"/g)?.length, 1);
  }
});

test("workbench rail styles current links and describes their reminder count", () => {
  const html = renderToStaticMarkup(h(WorkbenchNavRail, null,
    h(WorkbenchNavRailItem, { label: "Mine", count: 0, href: "/mine", tone: "reminder", "aria-current": "page" }),
    h(WorkbenchNavRailItem, { label: "All", href: "/all", isActive: true }),
  ));
  assert.match(html, /data-slot="workbench-nav-rail"/);
  assert.match(html, /<a (?=[^>]*aria-current="page")(?=[^>]*data-active="false")[^>]*href="\/mine"/);
  assert.match(html, /<a (?=[^>]*aria-current="page")(?=[^>]*data-active="true")[^>]*href="\/all"/);
  const countId = /aria-describedby="([^"]+)"/.exec(html)?.[1];
  assert.ok(countId && html.includes(`id="${countId}"`));
  assert.match(html, /--ole-status-issue-review-recommended-bg/);
  assert.match(html, /--ole-status-issue-review-recommended-fg/);
  assert.match(html, /data-slot="numeric-text"[^>]*><span>0<\/span>/);
});

test("workbench rail cues follow boolean and token aria-current values", () => {
  const selector = "[aria-current]:not([aria-current=false])";
  for (const current of [true, "location", false] as const) {
    const html = renderToStaticMarkup(h(WorkbenchNavRailItem, {
      label: "Section", href: "/section", "aria-current": current,
    }));
    const link = /<a [^>]*>/.exec(html)?.[0];
    assert.ok(link);
    assert.ok(link.includes(`aria-current="${current}"`));
    assert.match(link, /data-active="false"/);
    const classes = /class="([^"]+)"/.exec(link)?.[1].split(" ");
    assert.ok(classes?.some((className) => className.includes(selector) && className.endsWith(":before:bg-foreground")));
    assert.ok(classes?.some((className) => className.includes(selector) && className.endsWith(":before:bg-[Highlight]")));
  }
});

test("grading data primitives expose status text and share the meter's clamped accessible value", () => {
  const badge = renderToStaticMarkup(h(StatusDotBadge, { tone: "danger" }, "Needs review"));
  assert.match(badge, /data-slot="status-dot-badge" data-tone="danger"/);
  assert.match(badge, /aria-hidden="true"[^>]*--ole-feedback-danger-ui/);
  assert.match(badge, />Needs review<\/span>/);

  const meter = renderToStaticMarkup(h(ScoreRateMeter, { label: "Pass rate", value: 112, target: 80, locale: "en" }));
  assert.match(meter, /role="meter"/);
  assert.match(meter, /aria-label="Pass rate"/);
  assert.match(meter, /aria-valuenow="100"/);
  assert.match(meter, /aria-valuetext="100\.0% \(target 80\.0%\)"/);
  assert.match(meter, /data-slot="score-rate-meter-target"/);
  assert.match(meter, /data-slot="numeric-text" data-mono="true" data-slashed-zero="true"[^>]*><span>100\.0%<\/span>/);

  const untargeted = renderToStaticMarkup(h(ScoreRateMeter, { label: "Pass rate", value: 0, "aria-valuetext": "No passes" }));
  assert.match(untargeted, /aria-valuetext="No passes"/);
  assert.doesNotMatch(untargeted, /score-rate-meter-target/);
});

test("score rate meters keep sub-target decimals and localize the target announcement", () => {
  const meter = renderToStaticMarkup(h(ScoreRateMeter, { label: "Pass rate", value: 59.9, target: 60, locale: "en" }));
  assert.match(meter, /aria-valuenow="59\.9"/);
  assert.match(meter, /aria-valuetext="59\.9% \(target 60\.0%\)"/);
  assert.match(meter, /data-slot="numeric-text"[^>]*><span>59\.9%<\/span>/);

  const chinese = renderToStaticMarkup(h(ScoreRateMeter, { label: "及格率", value: 59.9, target: 60, locale: "zh-CN" }));
  assert.match(chinese, /aria-valuetext="59\.9% \(目标 60\.0%\)"/);

  const custom = renderToStaticMarkup(h(ScoreRateMeter, {
    label: "Erfolgsquote", value: 59.99, target: 60, locale: "de-DE", fractionDigits: 2,
    formatTargetText: (targetText) => `Ziel ${targetText}`,
  }));
  assert.match(custom, /aria-valuetext="59,99\s*% \(Ziel 60,00\s*%\)"/);
  assert.match(custom, /data-slot="numeric-text"[^>]*><span>59,99\s*%<\/span>/);
});
