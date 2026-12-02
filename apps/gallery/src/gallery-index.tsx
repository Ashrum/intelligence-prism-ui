import { Button, FilterBar, Input } from "@ole/ui";
import { ArrowUpRight, ChevronDown, Search } from "lucide-react";
import { useId, useState, type MouseEventHandler, type Ref } from "react";
import { exampleHref, findGalleryExamples, galleryGroups, type GalleryExample } from "./gallery-catalog";
import { directoryShortLabels } from "./gallery-directory-labels";
import { releaseReferences } from "./gallery-pack-e-catalog";
import { GalleryTooltip } from "./gallery-tooltip";
import { galleryReferenceHref } from "./gallery-routes";
import source from "./layout-fixtures.tsx?scene-source";

export const componentDirectorySearchId = "component-directory-search";

function DirectorySearch({ id, inputRef, compact, value, onChange }: {
  id?: string;
  inputRef?: Ref<HTMLInputElement>;
  compact?: boolean;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="directory-search">
      <Search size={14} aria-hidden="true" />
      <Input id={id} ref={inputRef} type="search" variant="subtle" size="sm" aria-label="查找组件、动作或场景"
        placeholder={compact ? "查找组件" : "查找组件、动作或场景"} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

export function ComponentDirectory({ query, onQueryChange, searchRef, onNavigate, shortLabels, currentAnchor }: {
  query: string;
  onQueryChange: (query: string) => void;
  searchRef: Ref<HTMLInputElement>;
  onNavigate?: MouseEventHandler<HTMLAnchorElement>;
  shortLabels: boolean;
  currentAnchor: string;
}) {
  const visible = findGalleryExamples(query);
  const matches = visible.reduce((total, group) => total + group.examples.length, 0);
  const [closed, setClosed] = useState<ReadonlySet<string>>(() => new Set());
  const directoryId = useId();
  const filtered = !!query.trim();
  return (
    <div className="component-directory">
      <div className="directory-toolbar">
        <DirectorySearch id={componentDirectorySearchId} inputRef={searchRef} compact value={query} onChange={onQueryChange} />
        <p className="directory-count" role="status">{matches} 个样例</p>
      </div>
      <div className="directory-groups">
        {visible.map(({ label, examples, fixture }) => {
          const groupId = `${directoryId}-${galleryGroups.findIndex((group) => group.label === label)}`;
          const open = filtered || !closed.has(label);
          return <div className="directory-group" key={label}>
            <h2>{filtered ? <span className="directory-group-caption">{label}</span> : <Button variant="ghost" size="sm" aria-expanded={open} aria-controls={groupId}
              aria-label={label} className="directory-group-toggle" onClick={() => setClosed((before) => {
                const next = new Set(before);
                if (next.has(label)) next.delete(label);
                else next.add(label);
                return next;
              })}>
              <ChevronDown aria-hidden="true" /><span>{label}</span><span aria-hidden="true">{examples.length}</span>
            </Button>}</h2>
            <ul id={groupId} hidden={!open}>{examples.map((example) => {
              const shortLabel = shortLabels ? directoryShortLabels[example.id] : undefined;
              const legacyHref = exampleHref(example, fixture, query);
              const href = legacyHref.startsWith("./#") ? legacyHref.slice(2) : legacyHref;
              const current = !fixture && !example.standalone && currentAnchor === example.id ? "location" : undefined;
              const link = <a href={href} aria-current={current} onClick={onNavigate}>{shortLabel ?? example.label}</a>;
              return <li key={example.id}>{shortLabel ? (
                <GalleryTooltip trigger={link} description={example.label}>{shortLabel}</GalleryTooltip>
              ) : link}</li>;
            })}</ul>
          </div>;
        })}
        {visible.length === 0 && <p className="text-ui-meta text-muted-foreground">没有匹配的样例。</p>}
      </div>
    </div>
  );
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

function SourceLinks({ paths }: { paths: readonly string[] }) {
  return <ul className="review-references">
    {paths.map((path) => <li key={path}>
      {source.paths[path] ? <a href={source.paths[path]} title={path}>{path.split("/").at(-1)}</a> : <code>{path}</code>}
    </li>)}
  </ul>;
}

export function ExampleDetails({ example, fixture }: { example: GalleryExample; fixture?: boolean }) {
  const { exports, aiExports, states, sample, implementation, recipes, drivers, hosts, history, extension, fidelity, related } = example;
  return <dl className="review-details">
    <div><dt>状态</dt><dd>{states}</dd></div>
    {!!exports.length && <div><dt>公开 API · @ole/ui</dt><dd className="flex flex-wrap gap-x-2 gap-y-1">{exports.map((name) => <code key={name}>{name}</code>)}</dd></div>}
    {!!aiExports?.length && <div><dt>公开 API · @ole/ui/ai</dt><dd className="flex flex-wrap gap-x-2 gap-y-1">{aiExports.map((name) => <code key={name}>{name}</code>)}</dd></div>}
    <div><dt>{fixture ? "Gallery 场景源码" : "示例源码"}</dt><dd><SourceLinks paths={[sample]} /></dd></div>
    {implementation?.length && <div><dt>实现与来源记录</dt><dd><SourceLinks paths={implementation} /></dd></div>}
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
  const [query, setQuery] = useState(() => new URLSearchParams(window.location.search).get("query") ?? "");
  const groups = findGalleryExamples(query).filter((group) => !teacherOnly || group.collection === "教师动作")
    .map((group) => ({ ...group, headingId: `review-category-${galleryGroups.findIndex(({ label }) => label === group.label)}` }));
  const matches = groups.reduce((total, group) => total + group.examples.length, 0);
  return (
    <div className="review-index">
      <FilterBar aria-label="样例筛选" className="review-filter">
        <div className="review-filter-search">
          <DirectorySearch value={query} onChange={setQuery} />
          <p className="directory-count" role="status">{matches} 个样例</p>
          {!teacherOnly && <p className="review-filter-help">支持按变体或尺寸查找，如 <code>Button ghost</code>、<code>Button icon-xs</code>。</p>}
        </div>
        {groups.length > 0 && <nav className="review-category-links" aria-label="跳转到类别">
          {groups.map(({ label, headingId }) => <Button key={headingId} variant="ghost" size="xs" render={<a href={`#${headingId}`} />}>
            {label}
          </Button>)}
        </nav>}
      </FilterBar>
      {groups.length === 0 && <p>没有匹配的样例。</p>}
      {groups.map(({ label, examples, fixture, headingId }) => <section key={label} aria-labelledby={headingId}>
        <h2 id={headingId} className="text-block-title" tabIndex={-1}>{label}</h2>
        <ul className="review-grid">
          {examples.map((example) => <li key={example.id}>
            <a className="review-example" href={exampleHref(example, fixture, query)}>
              {example.label}<ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <p className="text-ui-body">{example.action}</p>
            {example.practice && <a className="review-practice text-sm" href={example.practice.href}>{example.practice.label}</a>}
            {teacherOnly ? (
              <details className="guide-sources">
                <summary>组件与来源</summary>
                <ExampleDetails example={example} fixture={fixture} />
              </details>
            ) : <ExampleDetails example={example} fixture={fixture} />}
          </li>)}
        </ul>
      </section>)}
    </div>
  );
}
