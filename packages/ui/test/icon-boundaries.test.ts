import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as icons from "@ole/ui/icons";
import type { IconComponent } from "@ole/ui/icons";
import { ToastPrimitive, ToastProvider, WorkbenchNavTabs } from "@ole/ui";
import * as upstream from "lucide-react";

test("all public icons are named decorative wrappers with the expected glyph", () => {
  const expected = `

    Archive ArrowDown ArrowLeft ArrowLeftRight ArrowRight ArrowUp ArrowUpDown ArrowUpRight
    Bell BookCopy BookOpen BookOpenText Bookmark BriefcaseBusiness Building2 CalendarDays Camera
    ChartNoAxesCombined Check ChevronDown ChevronLeft ChevronRight ChevronUp ChevronsDown ChevronsUpDown
    Circle CircleAlert CircleHelp CircleMinus CirclePause CircleSlash ClipboardCheck ClipboardList
    ClipboardPaste Clock3 Columns2 Copy CornerDownLeft Cpu Diamond Dot Download
    Ellipsis Eraser Eye EyeOff File FileCheck2 FileImage FileQuestion FileSearch
    FileText Filter Flag FlaskConical Focus Folder FolderInput FolderOpen
    FolderPlus FolderTree GraduationCap GripVertical Hexagon Highlighter History House ImagePlus
    Info Keyboard Landmark Layers LayoutDashboard ListChecks ListFilter Lock
    LockKeyhole LogOut MapPin Maximize Maximize2 Menu MessageCircle MessageCircleDashed
    MessageSquareText Mic Minimize Minimize2 Minus Monitor MonitorUp Moon
    MousePointer2 MoveHorizontal Network Palette PanelLeft PanelLeftClose PanelLeftOpen Paperclip Pause
    PenLine Pencil PencilLine PencilRuler Pin Play Plus Presentation Printer Proportions
    Quote RotateCcw RotateCw Rows3 Ruler Scan ScanLine School
    Search Send Settings Settings2 ShieldCheck ShoppingBasket Sigma SlidersHorizontal
    Sparkles Square SquarePaddingRight SquarePen Star StepForward Sun Table2
    TextCursorInput Trash2 TriangleAlert Underline Unplug Upload UserRound Users
    UsersRound Video Volume2 X ZoomIn ZoomOut
  `.trim().split(/\s+/);
  assert.deepEqual(Object.keys(icons).sort(), expected);
  for (const [name, Icon] of Object.entries(icons) as [keyof typeof icons, IconComponent][]) {
    const props = { size: 18, className: "test" };
    const markup = renderToStaticMarkup(h(Icon, props));
    assert.equal(markup, renderToStaticMarkup(h(upstream[name], { ...props, color: "currentColor",
      stroke: "currentColor", strokeWidth: 1.75, absoluteStrokeWidth: false, "aria-hidden": true, focusable: "false" })), name);
  }
});

test("a route link retains current page semantics when selection changes", () => {
  for (const value of ["one", "two", null]) {
    const html = renderToStaticMarkup(h(WorkbenchNavTabs, { value, "aria-label": "Pages", items: [
      { value: "one", href: "/one", label: "One" },
      { value: "two", render: h("a", { href: "/two" }), label: "Two" },
    ] }));
    const anchors = html.match(/<a [^>]*>/g) ?? [];
    assert.equal(anchors.length, 2);
    for (const [i, id] of ["one", "two"].entries()) {
      assert.ok(anchors[i].includes('href="/' + id + '"'));
      assert.equal(anchors[i].includes('aria-current="page"'), value === id);
    }
  }
});

test("scoped toast managers can be created without a Base UI import", () => {
  const first = ToastPrimitive.createToastManager();
  const second = ToastPrimitive.createToastManager();
  assert.notEqual(first, second);
  assert.match(renderToStaticMarkup(h(ToastProvider, { toastManager: first }, "content")), /content/);
});

test("lazy icon entries load only their own glyph, including shared chunks", async () => {
  const { build } = await import("vite");
  const entries = Object.keys(icons);
  const built = await build({
    configFile: false, logLevel: "error",
    plugins: [{
      name: "icon-fixture",
      resolveId(id) { if (id.endsWith(".fixture.js")) return id; },
      load(id) {
        if (id.endsWith(".fixture.js")) return 'export { ' + id.split("/").pop()!.split(".")[0] + ' } from "@ole/ui/icons";';
      },
    }],
    build: {
      write: false,
      lib: { entry: Object.fromEntries(entries.map(name => [name, name + ".fixture.js"])), formats: ["es"] },
      rolldownOptions: { external: ["react", "react/jsx-runtime"] },
    },
  });
  const chunks = (Array.isArray(built) ? built : [built]).flatMap(result =>
    "output" in result ? result.output.filter(part => part.type === "chunk") : []);
  const graph = new Map(chunks.map(chunk => [chunk.fileName, chunk]));
  const glyphs = new Set<string>();
  for (const name of entries) {
    const entry = chunks.find(c => c.isEntry && c.name === name);
    assert.ok(entry, name);
    const visited = new Set<string>();
    function visit(file: string) {
      if (visited.has(file) || !graph.has(file)) return;
      visited.add(file);
      graph.get(file)!.imports.forEach(visit);
    }
    visit(entry.fileName);
    const paths = [...visited].flatMap(file => Object.keys(graph.get(file)!.modules))
      .filter(path => path.replaceAll("\\", "/").includes("/lucide-react/dist/esm/icons/"));
    assert.equal(paths.length, 1, name);
    glyphs.add(paths[0]!);
  }
  assert.equal(glyphs.size, entries.length);
});
