import { useMemo, useState } from "react";
import { Button, Tree, type TreeNode } from "@ole/ui";
import { DemoSection } from "./demo-section";
import { GallerySelect } from "./gallery-select";

const books = { functions: "函数单元", geometry: "几何单元" };
const conditions = { normal: "正常读取", retry: "首次读取失败", late: "延迟返回" };
type Book = keyof typeof books;
type Condition = keyof typeof conditions;
const chapters: Record<Book, readonly TreeNode[]> = {
  functions: [
    { id: "intro", label: "单元导读" },
    { id: "lesson", label: "一次函数", children: true },
    { id: "extension", label: "拓展阅读", children: [] },
  ],
  geometry: [
    { id: "intro", label: "单元导读" },
    { id: "lesson", label: "三角形", children: true },
    { id: "extension", label: "拓展阅读", children: [] },
  ],
};
const sections: Record<Book, readonly TreeNode[]> = {
  functions: [
    { id: "first", label: "认识函数图像" },
    { id: "second", label: "从图像到解析式", children: [{ id: "example", label: "根据两点坐标确定一次函数的解析式" }] },
  ],
  geometry: [
    { id: "first", label: "三边关系" },
    { id: "second", label: "内角与外角", children: [{ id: "example", label: "通过辅助线解释三角形的内角和" }] },
  ],
};

export function ChapterTreeDemo() {
  const [book, setBook] = useState<Book>("functions");
  const [condition, setCondition] = useState<Condition>("normal");
  const [expanded, setExpanded] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);
  const lessons = useMemo(() => updated ? sections[book].map((node) => node.id === "first"
    ? { ...node, label: `${node.label}（修订）` }
    : { ...node, children: [{ id: "practice", label: "课后验证" }] }) : sections[book], [book, updated]);
  const roots = useMemo(() => updated ? chapters[book].map((node) => node.id === "lesson"
    ? { ...node, children: lessons } : node) : chapters[book], [book, lessons, updated]);
  const entries = [...roots, ...lessons, ...lessons.flatMap((node) => node.children && node.children !== true ? node.children : [])];
  const currentLabel = entries.find((node) => node.id === selected)?.label;
  const loadChildren = useMemo(() => {
    let attempts = 0;
    return (_id: string, signal: AbortSignal): Promise<readonly TreeNode[]> => {
      const attempt = ++attempts;
      return new Promise((resolve, reject) => {
        const timer = window.setTimeout(() => {
          if (condition === "retry" && attempt === 1) reject(new Error("本次读取失败"));
          else resolve(sections[book]);
        }, condition === "late" ? 1200 : 280);
        // The late port can complete even after a teacher changes books.
        if (condition !== "late") signal.addEventListener("abort", () => {
          window.clearTimeout(timer);
          reject(new DOMException("请求已取消", "AbortError"));
        }, { once: true });
      });
    };
  }, [book, condition]);
  function resetDirectory() { setExpanded([]); setSelected(null); setUpdated(false); }
  return <DemoSection id="chapter-tree" title="章节树导航" lang="zh">
    <div className="flex flex-wrap gap-2">
      <GallerySelect label="教材单元" showLabel options={books} value={book} onValueChange={(next) => { setBook(next); resetDirectory(); }} />
      <GallerySelect label="章节读取" showLabel options={conditions} value={condition} onValueChange={(next) => { setCondition(next); resetDirectory(); }} />
    </div>
    <Tree label="教材章节" dataKey={`${book}-${condition}`} nodes={roots} value={selected} onValueChange={setSelected}
      expandedIds={expanded} onExpandedChange={setExpanded} loadChildren={loadChildren} />
    <div className="flex flex-wrap gap-2">
      <Button type="button" size="sm" variant="outline" onClick={() => setExpanded([])}>收起所有章节</Button>
      <Button type="button" size="sm" variant="outline" onClick={() => {
        if (selected === (updated ? "practice" : "example")) setSelected(null);
        setUpdated(!updated);
      }}>{updated ? "还原目录" : "同步目录更新"}</Button>
    </div>
    <p role="status" className="text-ui-hint text-muted-foreground">{currentLabel ? `当前章节：${currentLabel}` : "尚未选择章节"}</p>
  </DemoSection>;
}
