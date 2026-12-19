import { Button, Textarea } from "@ole/ui";
import { Artifact } from "@ole/ui/ai";
import { useEffect, useRef, useState } from "react";

const title = "异分母分数加法 · 讲评稿";
const sections = [
  ["先估算", "三分之一比四分之一大，所以两数之和大于两个四分之一，也就是大于二分之一。"],
  ["用纸带验证", "把两条等长的纸带各分成 12 格。一条涂 4 格，另一条涂 3 格。每格都是整条的十二分之一，所以涂色部分合起来是十二分之七。"],
  ["留给学生的追问", "如果改用 24 格的纸带，答案会变吗？请用图解释。"],
] as const;
const content = [title, ...sections.map(([heading, body]) => heading + "\n" + body)].join("\n\n");

export default function ArtifactSpecimen({ state }: { state: string }) {
  const [open, setOpen] = useState(true);
  const [saved, setSaved] = useState(state === "saved");
  const [manual, setManual] = useState(false);
  const [notice, setNotice] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const show = useRef<HTMLButtonElement>(null);
  const documentPane = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (manual) field.current?.select();
    else if (restoreFocus.current) (open ? documentPane.current : show.current)?.focus();
    restoreFocus.current = false;
  }, [open, manual]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(content);
      setNotice("已复制讲评稿。");
    } catch {
      setManual(true);
      setNotice("请复制下方已选中的正文。");
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "分数加法讲评稿.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("已请求导出文本文件。");
  }

  return <section data-stage-specimen="" className="mx-auto flex w-full max-w-4xl min-w-0 flex-wrap items-start gap-6 px-2 py-6 text-foreground">
    <div className="grid min-w-0 flex-1 basis-52 gap-3 text-sm leading-relaxed">
      <h3 className="font-medium">讲评准备</h3>
      <p>已整理好一份三步讲评稿。先请学生估算，再用纸带验证，最后留一道追问。</p>
      {!open && <Button ref={show} type="button" size="sm" variant="outline" className="justify-self-start"
        onClick={() => { restoreFocus.current = true; setOpen(true); }}>打开讲评稿</Button>}
      {notice && <p role="status" className="text-muted-foreground">{notice}</p>}
      {manual && <Textarea ref={field} aria-label="手动复制正文" readOnly value={content} rows={5} />}
    </div>
    {open && <div ref={documentPane} tabIndex={-1} className="min-w-0 flex-[2_1_26rem] rounded-lg focus-visible:outline-2 focus-visible:outline-ring">
      <Artifact title={title} version="第 2 版" status={saved ? "已保存" : "草稿"} className="max-h-96"
        onSave={() => { setSaved(true); setNotice("已保存在当前示例中。"); }}
        onExport={download} onCopy={copy} onClose={() => {
          restoreFocus.current = true;
          setOpen(false);
          setManual(false);
          setNotice("");
        }}>
        <article className="grid gap-4 text-sm leading-relaxed">
          {sections.map(([heading, body]) => <section key={heading} className="grid gap-1">
            <h3 className="font-medium">{heading}</h3><p className="text-muted-foreground">{body}</p>
          </section>)}
        </article>
      </Artifact>
    </div>}
  </section>;
}
