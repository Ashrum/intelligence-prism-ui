import { useEffect, useState } from "react";
import { Button, Sortable, Toggle, type SortableMove } from "@ole/ui";
import { Check } from "lucide-react";
import { DemoSection } from "./demo-section";
import { SandboxControls } from "./gallery-sandbox";

const questions = [
  { id: "axis", title: "判断函数图像的对称轴", points: 4 },
  { id: "rate", title: "比较两条直线的变化率", points: 6 },
  { id: "proof", title: "证明三角形相似", points: 8 },
  { id: "range", title: "解释参数范围", points: 6 },
];
type Question = typeof questions[number];

export function PaperSortableDemo() {
  return <DemoSection id="paper-sortable" title="试卷题序调整" lang="zh-CN"><PaperSortableStage /></DemoSection>;
}

function PaperSortableStage() {
  const [order, setOrder] = useState(questions);
  const [revision, setRevision] = useState(0);
  const [locked, setLocked] = useState(false);
  const [readOnly, setReadOnly] = useState(false);
  const [grid, setGrid] = useState(false);
  const [receipt, setReceipt] = useState("");
  const [syncing, setSyncing] = useState(false);
  useEffect(() => {
    if (!syncing) return;
    const timer = window.setTimeout(() => {
      setRevision((current) => current + 1);
      setReceipt("已收到新的草稿修订。");
      setSyncing(false);
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [syncing]);

  function updateOrder(next: Question[], move: SortableMove) {
    setOrder(next);
    setRevision((current) => current + 1);
    setReceipt(`已将「${next[move.toIndex]!.title}」从第 ${move.fromIndex + 1} 题移至第 ${move.toIndex + 1} 题。`);
  }
  return <>
    <div className="grid min-w-0 max-w-3xl gap-3">
      <p className="text-ui-hint text-muted-foreground">拖动题目手柄，或使用每题的移动按钮。键盘可按空格拿起、方向键移动、空格放下，Esc 取消。</p>
      <div className="flex flex-wrap gap-2">
        <Toggle size="sm" variant="outline" pressed={grid} onPressedChange={setGrid}>
          {grid && <Check aria-hidden="true" />}网格视图
        </Toggle>
        <Button size="sm" variant="ghost" onClick={() => { setOrder(questions); setRevision((current) => current + 1); setReceipt(""); }}>恢复初始题序</Button>
      </div>
      <SandboxControls>
        <Toggle size="sm" variant="outline" pressed={readOnly} onPressedChange={setReadOnly}>
          {readOnly && <Check aria-hidden="true" />}只读试卷
        </Toggle>
        <Toggle size="sm" variant="outline" pressed={locked} onPressedChange={setLocked}>
          {locked && <Check aria-hidden="true" />}锁定相似证明题
        </Toggle>
        <Button size="sm" variant="outline" disabled={syncing} onClick={() => setSyncing(true)}>{syncing ? "等待同步" : "2 秒后模拟草稿同步"}</Button>
      </SandboxControls>
      <Sortable label="试卷题序" layout={grid ? "grid" : "list"} value={order} getItemId={(item) => item.id} getItemLabel={(item) => item.title} disabled={readOnly}
        revision={revision} isItemDisabled={(item) => locked && item.id === "proof"} onValueChange={updateOrder}
        renderItem={(item, index) => <span><b className="tabular-nums">{index + 1}.</b> {item.title} <span className="text-ui-hint text-muted-foreground tabular-nums">{item.points} 分{locked && item.id === "proof" && " · 已锁定"}</span></span>} />
      {receipt && <p role="status" className="text-ui-hint">{receipt}</p>}
    </div>
  </>;
}
