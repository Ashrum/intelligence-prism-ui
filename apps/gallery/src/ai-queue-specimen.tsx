import { Button, Input } from "@ole/ui";
import { Queue, type QueueItem } from "@ole/ui/ai";
import { useState } from "react";

const messages: QueueItem[] = [
  { id: "outline", status: "sending", text: "整理这节课的板书提纲。" },
  { id: "example", status: "queued", text: "加一道用纸带解释通分的例题。", scopeLabel: "七年级二班" },
  { id: "practice", status: "paused", text: "出两道课后练习。", statusReason: "上一轮已停止，请核对内容后继续发送。" },
  { id: "summary", status: "locked", text: "汇总课堂提问。", statusReason: "另一窗口正在处理" },
];
const unavailable: QueueItem = { id: "expired", status: "paused", scopeUnavailable: true, text: "" };

export default function QueueSpecimen({ state }: { state: string }) {
  const [items, setItems] = useState(state === "empty" ? [] : state === "unavailable" ? [unavailable] : messages);
  const [editing, setEditing] = useState<{ id: string; text: string }>();
  const [notice, setNotice] = useState("");
  function remove(id: string, label: string) {
    setItems(rows => rows.filter(row => row.id !== id));
    setNotice(label);
  }
  function update(id: string, patch: Partial<QueueItem>, label: string) {
    setItems(rows => rows.map(row => row.id === id ? { ...row, ...patch } : row));
    setNotice(label);
  }
  return <section data-stage-specimen="" aria-label="待发消息示例" className="mx-auto grid w-full max-w-xl min-w-0 gap-4 px-2 py-6 text-foreground">
    <Queue disabled={!!editing} items={items.map(item => ({
      ...item,
      onSteer: id => remove(id, "已将这条要求加入本轮。"),
      onResume: id => update(id, { status: "queued", statusReason: undefined }, "消息已回到发送队列。"),
      onEdit: id => { setNotice(""); setEditing({ id, text: item.text }); },
      onWithdraw: id => remove(id, "已撤回这条消息。"),
    }))} />
    {editing && <div className="grid gap-2">
      <Input aria-label="待发内容" autoFocus value={editing.text} onChange={event => setEditing({ ...editing, text: event.target.value })} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(undefined)}>取消</Button>
        <Button type="button" size="sm" disabled={!editing.text.trim()} onClick={() => {
          update(editing.id, { text: editing.text.trim() }, "已更新待发消息。");
          setEditing(undefined);
        }}>保存修改</Button>
      </div>
    </div>}
    {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
  </section>;
}
