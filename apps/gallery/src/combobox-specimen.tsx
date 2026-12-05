import {
  Button, Combobox, ComboboxChip, ComboboxChips, ComboboxChipsInput, ComboboxClear, ComboboxEmpty,
  ComboboxInput, ComboboxItem, ComboboxList, ComboboxPopup, Field, FieldDescription, FieldLabel,
} from "@ole/ui";
import { Search } from "lucide-react";
import { useId, useRef, useState } from "react";
import { SearchablePickerStage } from "./control-demos";

const chapters = [
  { number: "16", label: "二次根式" },
  { number: "17", label: "勾股定理" },
  { number: "18", label: "平行四边形" },
  { number: "19", label: "一次函数" },
  { number: "20", label: "数据的分析" },
];
type Chapter = typeof chapters[number];

const knowledgePoints = [
  "函数的概念", "一次函数的定义", "一次函数的图像", "一次函数的性质", "待定系数法", "一次函数的实际应用",
];

function matchesChapter(chapter: Chapter, query: string) {
  const keyword = query.normalize("NFKC").replace(/\s+/g, "");
  return `第${chapter.number}章${chapter.label}`.includes(keyword);
}

function ChapterPicker({ initiallyEmpty }: { initiallyEmpty: boolean }) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [query, setQuery] = useState(initiallyEmpty ? "立体几何" : "");
  const canClearQuery = !chapter && !chapters.some((item) => matchesChapter(item, query));

  function clearQuery() {
    setQuery("");
    input.current?.focus();
  }

  return (
    <Field className="grid min-w-0 content-start">
      <FieldLabel htmlFor={inputId}>教材章节</FieldLabel>
      <Combobox items={chapters} value={chapter} inputValue={query} defaultOpen={initiallyEmpty}
        autoHighlight itemToStringLabel={(item) => item.label} itemToStringValue={(item) => item.number}
        filter={matchesChapter}
        onInputValueChange={(value, event) => {
          if (event.reason === "escape-key") event.cancel();
          else setQuery(value);
        }}
        onValueChange={(value, event) => {
          if (event.reason === "escape-key") event.cancel();
          else setChapter(value);
        }}>
        <ComboboxInput id={inputId} ref={input} className="w-full" variant="subtle" showClear
          placeholder="按章节名称或章号搜索" startAddon={<Search aria-hidden="true" />}
          clearProps={{ "aria-label": "清除已选章节" }} triggerProps={{ "aria-label": "展开章节列表" }} />
        <ComboboxPopup>
          <ComboboxEmpty>未找到匹配的章节。</ComboboxEmpty>
          {canClearQuery && <Button className="mb-2 self-center" variant="ghost" size="sm" onClick={clearQuery}>清空搜索</Button>}
          <ComboboxList>
            {(item: Chapter) => (
              <ComboboxItem key={item.number} value={item}>
                <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3">
                  <span>{item.label}</span>
                  <span className="whitespace-nowrap text-ui-meta text-muted-foreground tabular-nums">第 {item.number} 章</span>
                </div>
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxPopup>
      </Combobox>
      <FieldDescription role="status">{chapter ? `已选第 ${chapter.number} 章` : "请选择一个章节。"}</FieldDescription>
    </Field>
  );
}

function KnowledgePointPicker() {
  const inputId = useId();
  const [selected, setSelected] = useState(["一次函数的图像", "一次函数的性质"]);

  return (
    <Field className="grid min-w-0 content-start">
      <FieldLabel htmlFor={inputId}>知识点</FieldLabel>
      <Combobox items={knowledgePoints} multiple value={selected} autoHighlight onValueChange={(value, event) => {
        if (event.reason === "escape-key") event.cancel();
        else setSelected(value);
      }}>
        <ComboboxChips className="min-w-0" startAddon={<Search aria-hidden="true" />}>
          {selected.map((point) => (
            <ComboboxChip key={point} aria-label={point} removeProps={{ "aria-label": `移除${point}` }}>
              {point}
            </ComboboxChip>
          ))}
          <ComboboxChipsInput id={inputId} className="min-w-[6em]" placeholder={selected.length ? "添加知识点" : "搜索知识点"} />
        </ComboboxChips>
        <div className="flex min-h-(--ole-interaction-min-hit-target) min-w-0 flex-wrap items-center justify-between gap-x-2">
          <FieldDescription role="status">{selected.length ? `已选 ${selected.length} 个知识点` : "尚未选择知识点"}</FieldDescription>
          <ComboboxClear tabIndex={0} render={<Button variant="ghost" size="xs" />}>清空知识点</ComboboxClear>
        </div>
        <ComboboxPopup>
          <ComboboxEmpty>未找到匹配的知识点。</ComboboxEmpty>
          <ComboboxList>{(point: string) => <ComboboxItem key={point} value={point}>{point}</ComboboxItem>}</ComboboxList>
        </ComboboxPopup>
      </Combobox>
    </Field>
  );
}

export default function ComboboxSpecimen({ state }: { state: string }) {
  const titleId = useId();
  const preset = state === "tags" || state === "empty" || state === "roster" ? state : "chapter";
  const isRoster = preset === "roster";
  const isTags = preset === "tags";

  return (
    <section aria-labelledby={titleId} data-stage-specimen="" data-combobox-specimen={preset}
      className="mx-auto grid w-full min-w-0 max-w-xl gap-4 rounded-(--ole-radius-floating) border border-border bg-card p-4 text-card-foreground sm:p-5">
      <header className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-border pb-3">
        <h3 id={titleId} className="text-ui-action font-semibold">{isRoster ? "答卷关联" : "命题范围"}</h3>
        {!isRoster && <span className="text-ui-meta text-muted-foreground">{isTags ? "八年级数学 · 一次函数" : "八年级数学 · 下册"}</span>}
      </header>
      {isRoster ? <SearchablePickerStage /> : isTags ? <KnowledgePointPicker /> : <ChapterPicker key={preset} initiallyEmpty={preset === "empty"} />}
    </section>
  );
}
