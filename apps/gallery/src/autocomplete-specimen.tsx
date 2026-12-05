import {
  Autocomplete, AutocompleteCollection, AutocompleteEmpty, AutocompleteGroup, AutocompleteGroupLabel,
  AutocompleteInput, AutocompleteItem, AutocompleteList, AutocompletePopup, AutocompleteStatus,
  Button, Field, FieldDescription, FieldLabel, Spinner,
} from "@ole/ui";
import { Search } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type RefCallback } from "react";

type Resource = { id: string; title: string; source: string };
type ResourceGroup = { label: string; items: Resource[] };

const resourceGroups: ResourceGroup[] = [
  {
    label: "教材章节",
    items: [
      { id: "function", title: "一次函数", source: "八年级下册 · 第 19 章" },
      { id: "function-graph", title: "一次函数的图像与性质", source: "八年级下册 · 第 19 章" },
      { id: "pythagorean", title: "勾股定理", source: "八年级下册 · 第 17 章" },
    ],
  },
  {
    label: "教学资料",
    items: [
      { id: "function-practice", title: "一次函数分层练习", source: "课堂练习" },
      { id: "function-slides", title: "一次函数图像探究", source: "教学课件" },
      { id: "pythagorean-guide", title: "勾股定理探究活动", source: "活动单" },
    ],
  },
];

const asyncResourceGroups: ResourceGroup[] = [
  {
    label: "课件",
    items: [
      { id: "function-slides", title: "一次函数图像探究", source: "教学课件" },
      { id: "pythagorean-slides", title: "勾股定理课堂课件", source: "教学课件" },
    ],
  },
  {
    label: "图片",
    items: [
      { id: "function-image", title: "一次函数图像示意图", source: "教学图片" },
      { id: "pythagorean-image", title: "勾股定理拼图示意", source: "教学图片" },
    ],
  },
  {
    label: "文档",
    items: [
      { id: "function-practice", title: "一次函数分层练习", source: "练习文档" },
      { id: "pythagorean-worksheet", title: "勾股定理课堂任务单", source: "活动文档" },
    ],
  },
];

const initialQueries = { grouped: "", free: "函数 练习", empty: "立体几何", disabled: "一次函数", async: "" };
type Preset = keyof typeof initialQueries;

function matchesResource(resource: Resource, query: string) {
  const text = `${resource.title} ${resource.source}`.normalize("NFKC").toLowerCase();
  const words = query.normalize("NFKC").toLowerCase().trim().split(/\s+/);
  return words.every((word) => text.includes(word));
}

function ResourceSearch({ preset, popupRef }: { preset: Preset; popupRef: RefCallback<HTMLDivElement> }) {
  const inputId = useId();
  const [query, setQuery] = useState(initialQueries[preset]);
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [asyncOpen, setAsyncOpen] = useState(false);
  const [asyncReply, setAsyncReply] = useState<{ query: string; groups: ResourceGroup[] }>();
  const disabled = preset === "disabled";
  const isAsync = preset === "async";
  const asyncQuery = isAsync ? query.trim() : "";
  const searchGroups = isAsync ? asyncResourceGroups : resourceGroups;
  const asyncGroups = asyncReply?.query === asyncQuery ? asyncReply.groups : undefined;
  const suggestionGroups = isAsync ? asyncGroups ?? [] : searchGroups;
  const isLoading = Boolean(asyncQuery) && !asyncGroups;
  const suggestionCount = asyncGroups?.reduce((count, group) => count + group.items.length, 0) ?? 0;
  const asyncStatus = isLoading ? "正在查找资源…" : suggestionCount
    ? `找到 ${suggestionCount} 条建议` : "暂无匹配建议，仍可按回车搜索。";
  const results = submittedQuery ? searchGroups.flatMap((group) => group.items
    .filter((resource) => matchesResource(resource, submittedQuery))
    .map((resource) => ({ ...resource, category: group.label }))) : [];

  useEffect(() => {
    if (!asyncQuery) return;
    const timer = window.setTimeout(() => {
      const groups = asyncResourceGroups
        .map(({ label, items }) => ({ label, items: items.filter((item) => matchesResource(item, asyncQuery)) }))
        .filter((group) => group.items.length > 0);
      setAsyncReply({ query: asyncQuery, groups });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [asyncQuery]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!disabled) setSubmittedQuery(query.trim());
    if (isAsync) setAsyncOpen(false);
  }

  return (
    <form className="grid min-w-0 gap-4" role="search" aria-label="教学资源搜索" onSubmit={search}>
      <Field disabled={disabled} className="grid min-w-0 gap-1.5">
        <FieldLabel htmlFor={inputId}>关键词</FieldLabel>
        <Autocomplete items={suggestionGroups} value={query} disabled={disabled}
          filter={isAsync ? null : matchesResource} itemToStringValue={(resource) => resource.title}
          openOnInputClick defaultOpen={preset === "empty"} submitOnItemClick
          open={isAsync ? asyncOpen && Boolean(asyncQuery) : undefined}
          onOpenChange={isAsync ? setAsyncOpen : undefined}
          onValueChange={(value, event) => {
            const hasValue = Boolean(value.trim());
            setQuery(value);
            if (!hasValue) setSubmittedQuery("");
            if (isAsync && (!hasValue || event.reason === "input-change")) setAsyncOpen(hasValue);
          }}>
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <AutocompleteInput id={inputId} className="w-full"
              placeholder={isAsync ? "搜索课件、图片或文档" : "按章节或资料名称搜索"}
              startAddon={<Search aria-hidden="true" />} showClear={!disabled}
              clearProps={{ "aria-label": "清空关键词", tabIndex: 0, className: "focus-visible:ring-2 focus-visible:ring-ring" }} />
            <Button type="submit" disabled={disabled || !query.trim()}>搜索</Button>
          </div>
          <AutocompletePopup ref={popupRef} aria-busy={isLoading || undefined}>
            {isAsync ? (
              <AutocompleteStatus className="flex items-center justify-between gap-2">
                {asyncStatus}
                {isLoading && <Spinner aria-hidden="true" />}
              </AutocompleteStatus>
            ) : <AutocompleteEmpty>暂无匹配建议，仍可按回车搜索。</AutocompleteEmpty>}
            <AutocompleteList>
              {(group: ResourceGroup) => (
                <AutocompleteGroup key={group.label} items={group.items}>
                  <AutocompleteGroupLabel>{group.label}</AutocompleteGroupLabel>
                  <AutocompleteCollection>
                    {(resource: Resource) => <AutocompleteItem key={resource.id} value={resource}>{resource.title}</AutocompleteItem>}
                  </AutocompleteCollection>
                </AutocompleteGroup>
              )}
            </AutocompleteList>
          </AutocompletePopup>
        </Autocomplete>
        <FieldDescription>{disabled ? "当前资源库已锁定。" : "可直接搜索关键词，也可用方向键选择建议。"}</FieldDescription>
      </Field>
      {submittedQuery && (
        <div className="min-w-0 border-t border-border pt-3" data-autocomplete-results="">
          <p className="wrap-anywhere text-ui-meta text-muted-foreground" role="status">
            {results.length ? `“${submittedQuery}”找到 ${results.length} 项资源` : `没有找到与“${submittedQuery}”匹配的资源。`}
          </p>
          {results.length > 0 && (
            <ul className="mt-1 divide-y divide-border" aria-label="搜索结果">
              {results.map(({ id, title, source, category }) => (
                <li key={id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2 last:pb-0">
                  <span className="text-ui-action font-medium">{title}</span>
                  <span className="text-ui-meta text-muted-foreground">{category} · {source}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </form>
  );
}

export default function AutocompleteSpecimen({ state }: { state: string }) {
  const titleId = useId();
  const surface = useRef<HTMLDivElement>(null);
  const [popupExtent, setPopupExtent] = useState<number>();
  const preset = state === "free" || state === "empty" || state === "disabled" || state === "async" ? state : "grouped";

  const observePopup = useCallback<RefCallback<HTMLDivElement>>((popup) => {
    if (!popup) return;
    const resize = new ResizeObserver(() => {
      const canvasContent = surface.current;
      if (!canvasContent?.closest('[data-stage-scene="autocomplete"]')) return;
      const extent = popup.getBoundingClientRect().bottom - canvasContent.getBoundingClientRect().top;
      setPopupExtent(Math.max(0, Math.ceil(extent)));
    });
    resize.observe(popup);
    return () => {
      resize.disconnect();
      setPopupExtent(undefined);
    };
  }, []);

  // The viewport already contributes a 48px bottom margin to the 64px clearance.
  const minHeight = popupExtent === undefined ? undefined : `calc(${popupExtent}px + var(--ole-spacing-16))`;
  return (
    <div ref={surface} style={{ minHeight }}>
      <section aria-labelledby={titleId} data-stage-specimen="" data-autocomplete-specimen={preset} data-visual-scope="component"
        className="mx-auto grid w-full min-w-0 max-w-xl gap-4 rounded-(--ole-radius-floating) border border-border bg-card p-4 text-card-foreground sm:p-5">
        <header className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-border pb-3">
          <h3 id={titleId} className="text-ui-action font-semibold">搜索教学资源</h3>
          <span className="text-ui-meta text-muted-foreground">八年级数学 · 下册</span>
        </header>
        <ResourceSearch key={preset} preset={preset} popupRef={observePopup} />
      </section>
    </div>
  );
}
