import { Button, FilterBar, Input, Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "@ole/ui";
import { ArrowUpRight, ChevronDown, Search } from "lucide-react";
import { useId, type MouseEventHandler, type Ref } from "react";
import { exampleHref, type GalleryExample } from "./gallery-catalog";
import { directoryShortLabels } from "./gallery-directory-labels";
import { componentDirectorySearchId, galleryLinkHref, useGalleryNavigation } from "./gallery-filters";
import { releaseReferences } from "./gallery-pack-e-catalog";
import { GalleryTooltip } from "./gallery-tooltip";
import { galleryReferenceHref, specimenHref, type GalleryEntry } from "./gallery-routes";
import source from "./layout-fixtures.tsx?scene-source";
import "./gallery-filters.css";

export { componentDirectorySearchId } from "./gallery-filters";

function DirectorySearch({ id, inputRef, compact }: {
  id?: string;
  inputRef?: Ref<HTMLInputElement>;
  compact?: boolean;
}) {
  const { query, changeQuery, finishQuery } = useGalleryNavigation();
  return (
    <form className="directory-search" onSubmit={(event) => { event.preventDefault(); finishQuery(); }}>
      <Search size={14} aria-hidden="true" />
      <Input id={id} ref={inputRef} type="search" variant="subtle" size="sm" aria-label="查找组件、动作或场景"
        placeholder={compact ? "查找组件" : "查找组件、动作或场景"} value={query}
        onBlur={finishQuery} onChange={(event) => changeQuery(event.target.value)} />
    </form>
  );
}

function directoryResultHref(url: URL, entry: GalleryEntry, query: string, selectSpecimen: boolean) {
  const next = selectSpecimen ? new URL(specimenHref(entry.canonicalId, url.search), url) : new URL(url);
  if (!selectSpecimen) next.hash = entry.flowAnchor;
  if (entry.kind === "sample") {
    const result = new URL(exampleHref(entry.example, false, query), url);
    for (const [key, value] of result.searchParams) next.searchParams.set(key, value);
  }
  if (selectSpecimen) {
    for (const key of ["query", "scenario"]) {
      const value = url.searchParams.get(key);
      if (value) next.searchParams.set(key, value);
    }
  }
  return galleryLinkHref(next);
}

export function EmptyGalleryResults() {
  return <p className="gallery-filter-empty">没有匹配的样例。</p>;
}

function ClearGalleryFilters({ onClear }: { onClear: () => void }) {
  const { clearFilters } = useGalleryNavigation();
  return <Button type="button" size="xs" variant="outline" onClick={() => { clearFilters(); onClear(); }}>清除筛选</Button>;
}

export function ComponentDirectory({ searchRef, onNavigate, shortLabels, onClear, isGroupExpanded, onToggleGroup, selectSpecimen = false }: {
  searchRef?: Ref<HTMLInputElement>;
  onNavigate: MouseEventHandler<HTMLAnchorElement>;
  shortLabels: boolean;
  onClear: () => void;
  isGroupExpanded: (id: string) => boolean;
  onToggleGroup: (id: string) => void;
  selectSpecimen?: boolean;
}) {
  const { url, query, scenario, groups, matchedCanonicalIds, activeCanonicalId } = useGalleryNavigation();
  const directoryId = useId();
  const filtered = Boolean(query || scenario);
  const showDirectoryFeedback = selectSpecimen || !shortLabels;
  return (
    <div className="component-directory">
      <div className={searchRef ? "directory-toolbar" : "directory-toolbar gallery-directory-count"}>
        {searchRef && <DirectorySearch id={componentDirectorySearchId} inputRef={searchRef} compact />}
        <p className="directory-count" role="status">{matchedCanonicalIds.size} 个样例</p>
      </div>
      <div className="directory-groups">
        {groups.map(({ id, label, entries, total }) => {
          const groupId = `${directoryId}-${id}`;
          const open = entries.length > 0 && (filtered || isGroupExpanded(id));
          const count = filtered ? `${entries.length} / ${total}` : String(entries.length);
          return <div className="directory-group" key={id} data-gallery-directory-group={id} data-empty={!entries.length || undefined}>
            <h2>{filtered && open ? <span className="directory-group-caption">
              <span>{label}</span><span className="gallery-capsule-count" data-gallery-group-count="">{count}</span>
            </span> : <Button variant="ghost" size="sm" aria-expanded={open} aria-controls={groupId}
              aria-description={`${count} 个样例`} disabled={!entries.length}
              aria-label={label} className="directory-group-toggle" onClick={() => onToggleGroup(id)}>
              <ChevronDown aria-hidden="true" /><span>{label}</span><span aria-hidden="true" data-gallery-group-count="">{count}</span>
            </Button>}</h2>
            <ul id={groupId} hidden={!open}>{entries.map((entry) => {
              const { example, canonicalId } = entry;
              const shortLabel = shortLabels ? directoryShortLabels[example.id] : undefined;
              const current = activeCanonicalId === canonicalId ? "location" : undefined;
              const link = <a href={directoryResultHref(url, entry, query, selectSpecimen)} aria-current={current}
                data-gallery-directory-result={canonicalId} onClick={onNavigate}>{shortLabel ?? example.label}</a>;
              return <li key={canonicalId}>{shortLabel ? (
                <GalleryTooltip trigger={link} description={example.label}>{shortLabel}</GalleryTooltip>
              ) : link}</li>;
            })}</ul>
          </div>;
        })}
        {showDirectoryFeedback && matchedCanonicalIds.size === 0 && <EmptyGalleryResults />}
      </div>
      {showDirectoryFeedback && filtered && <div className="gallery-drawer-clear"><ClearGalleryFilters onClear={onClear} /></div>}
    </div>
  );
}

const commonScenarioValues = new Set(["list", "split", "form", "focus", "grading"]);
type ScenarioChoice = ReturnType<typeof useGalleryNavigation>["scenarios"][number];

function ScenarioSelect({ options, more = false }: { options: ScenarioChoice[]; more?: boolean }) {
  const { scenario, queryCount, changeScenario } = useGalleryNavigation();
  const placeholder = more ? "更多场景" : "全部场景";
  const count = more ? options.filter((option) => option.count > 0).length : queryCount;
  const items = Object.fromEntries([["", `${placeholder} · ${count}`], ...options.map(({ value, labels, count }) => (
    [value, `${labels[0]} · ${count}`]
  ))]);
  const value = Object.hasOwn(items, scenario) ? scenario : "";
  return <Select<string> items={items} value={value} onValueChange={(next) => {
    if (next !== null) changeScenario(next);
  }}>
    <SelectTrigger size="sm" aria-label={more ? "更多场景" : "场景"} className="w-fit min-w-0 max-w-full">
      <SelectValue />
    </SelectTrigger>
    <SelectPopup alignItemWithTrigger={false} className="gallery-scenario-options">
      <SelectItem value="">{more ? "全部场景" : items[""]}</SelectItem>
      {options.map(({ value, labels }) => <SelectItem key={value} value={value} label={items[value]} data-gallery-scenario-option={value}>
        <span>{items[value]}</span>
        {labels.length > 1 && <span className="gallery-scenario-aliases">{labels.slice(1).join("、")}</span>}
      </SelectItem>)}
    </SelectPopup>
  </Select>;
}

export function GalleryScenarioFilters({ announceCount = false, onClear }: { announceCount?: boolean; onClear: () => void }) {
  const { query, scenario, scenarios, queryCount, matchedCanonicalIds, changeScenario } = useGalleryNavigation();
  const common = scenarios.filter(({ value }) => commonScenarioValues.has(value));
  return <div className="gallery-scenario-filters">
    <div className="gallery-scenario-capsules" role="group" aria-label="场景筛选">
      {[{ value: "", labels: ["全部"], count: queryCount }, ...common].map(({ value, labels, count }) => (
        <Button key={value} size="xs" variant={scenario === value ? "secondary" : "outline"}
          className="rounded-(--ole-radius-pill)" aria-pressed={scenario === value} aria-label={labels[0]}
          aria-description={`${count} 个样例`} data-gallery-scenario={value} onClick={() => changeScenario(value)}>
          <span>{labels[0]}</span><span className="gallery-capsule-count" aria-hidden="true">{count}</span>
        </Button>
      ))}
      <ScenarioSelect options={scenarios.filter(({ value }) => !commonScenarioValues.has(value))} more />
    </div>
    <div className="gallery-scenario-compact"><ScenarioSelect options={scenarios} /></div>
    {announceCount && <p className="directory-count" role="status">{matchedCanonicalIds.size} 个样例</p>}
    {(query || scenario) && <ClearGalleryFilters onClear={onClear} />}
  </div>;
}

export function ReferenceLinks({ label, references }: { label?: string; references: NonNullable<GalleryExample["recipes"]> }) {
  return <ul className="review-references" aria-label={label}>
    {references.map(({ label: name, href }) => <li key={href}><a href={galleryReferenceHref(href)}>{name}</a></li>)}
  </ul>;
}

function References({ label, references }: { label: string; references?: GalleryExample["recipes"] }) {
  if (!references?.length) return null;
  return <div>
    <dt>{label}</dt>
    <dd><ReferenceLinks references={references} /></dd>
  </div>;
}

function SourceLinks({ paths: sourcePaths, qualifyNames }: { paths: readonly string[]; qualifyNames?: boolean }) {
  const paths = [...new Set(sourcePaths)];
  const filenames = paths.map((path) => path.split("/").at(-1));
  return <ul className="review-references">
    {paths.map((path, index) => {
      const filename = filenames[index];
      const label = qualifyNames && filenames.some((name, other) => name === filename && other !== index)
        ? path.replace(/^(?:packages\/ui|apps\/gallery)\/src\//, "")
        : filename;
      return <li key={path}>
        {source.paths[path] ? <a href={source.paths[path]} title={path}>{label}</a> : <code>{path}</code>}
      </li>;
    })}
  </ul>;
}

export function ExampleDetails({ example, fixture, specimen }: { example: GalleryExample; fixture?: boolean; specimen?: boolean }) {
  const { exports, aiExports, states, sample, implementation, recipes, drivers, hosts, history, extension, fidelity, related } = example;
  return <dl className={specimen ? "specimen-metadata" : "review-details"}>
    <div><dt>状态</dt><dd>{states}</dd></div>
    {!!exports.length && <div><dt>公开 API · {example.exportModule ?? "@ole/ui"}</dt><dd className="flex flex-wrap gap-x-2 gap-y-1">{exports.map((name) => <code key={name}>{name}</code>)}</dd></div>}
    {!!aiExports?.length && <div><dt>公开 API · @ole/ui/ai</dt><dd className="flex flex-wrap gap-x-2 gap-y-1">{aiExports.map((name) => <code key={name}>{name}</code>)}</dd></div>}
    {!!example.subjectExports?.length && <div><dt>公开 API · @ole/subject-tools</dt><dd>{example.subjectExports.join(", ")}</dd></div>}
    <div><dt>{fixture ? "Gallery 场景源码" : "示例源码"}</dt><dd><SourceLinks paths={[sample]} /></dd></div>
    {!!implementation?.length && <div><dt>实现与来源记录</dt><dd><SourceLinks paths={implementation} qualifyNames={specimen} /></dd></div>}
    <References label="上游配方" references={recipes} />
    <References label="底层与宿主驱动" references={drivers} />
    <References label="工作台接线" references={hosts} />
    <References label="历史与对照" references={history} />
    {fidelity && <div><dt>制品与能力范围</dt><dd>{fidelity}</dd></div>}
    {fidelity && <References label="发布与业务准入依据" references={releaseReferences} />}
    {extension && <div><dt>OLE 组合与端口</dt><dd>{extension}</dd></div>}
    <References label="可操作的相关样例" references={related} />
  </dl>;
}

export function GalleryReview({ teacherOnly = false }: { teacherOnly?: boolean }) {
  const { query, scenario, groups, matchedCanonicalIds, activeCanonicalId } = useGalleryNavigation();
  const search = useId();
  return (
    <div className="review-index">
      <FilterBar aria-label="样例筛选" className="review-filter">
        <div className="review-filter-search">
          <DirectorySearch id={search} />
          <p className="directory-count" role="status">{matchedCanonicalIds.size} 个样例</p>
          {!teacherOnly && <p className="review-filter-help">支持按变体或尺寸查找，如 <code>Button ghost</code>、<code>Button icon-xs</code>。</p>}
        </div>
        <GalleryScenarioFilters onClear={() => document.getElementById(search)?.focus()} />
        <nav className="review-category-links" aria-label="跳转到类别">
          {groups.map(({ label, anchor, entries, total }) => {
            const count = query || scenario ? `${entries.length} / ${total}` : String(entries.length);
            return <Button key={anchor} variant="ghost" size="xs"
              data-gallery-group-capsule={anchor} aria-label={label} aria-description={`${count} 个样例`}
              disabled={!entries.length} render={entries.length ? <a href={`#${anchor}`} /> : undefined}>
              <span>{label}</span><span className="gallery-capsule-count" aria-hidden="true">{count}</span>
            </Button>;
          })}
        </nav>
      </FilterBar>
      {matchedCanonicalIds.size === 0 && <EmptyGalleryResults />}
      {groups.filter(({ entries }) => entries.length > 0).map(({ label, entries, anchor }) => <section key={anchor} aria-labelledby={anchor}>
        <h2 id={anchor} className="text-block-title" tabIndex={-1}>{label}</h2>
        <ul className="review-grid">
          {entries.map(({ canonicalId, flowAnchor, example, kind }) => <li key={canonicalId}>
            <a id={flowAnchor} className="review-example" aria-current={activeCanonicalId === canonicalId ? "location" : undefined}
              href={exampleHref(example, kind === "fixture", query)}>
              {example.label}<ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <p className="text-ui-body">{example.action}</p>
            {example.practice && <a className="review-practice text-sm" href={example.practice.href}>{example.practice.label}</a>}
            {teacherOnly ? (
              <details className="guide-sources">
                <summary>组件与来源</summary>
                <ExampleDetails example={example} fixture={kind === "fixture"} />
              </details>
            ) : <ExampleDetails example={example} fixture={kind === "fixture"} />}
          </li>)}
        </ul>
      </section>)}
    </div>
  );
}
