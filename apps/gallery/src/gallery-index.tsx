import { Input } from "@ole/ui";
import { ArrowUpRight, Search } from "lucide-react";
import { useState } from "react";
import { exampleHref, findGalleryExamples, type GalleryExample } from "./gallery-catalog";
import { releaseReferences } from "./gallery-pack-e-catalog";
import source from "./layout-fixtures.tsx?scene-source";
import geistLicense from "./typefaces/OFL.txt?url";

export const componentDirectorySearchId = "component-directory-search";

function DirectorySearch({ id, value, onChange }: { id?: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="directory-search max-w-md">
      <Search size={14} aria-hidden="true" />
      <Input id={id} type="search" variant="subtle" size="sm" aria-label="查找组件、动作或场景"
        placeholder="查找组件、动作或场景" value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

export function ComponentDirectory() {
  const [query, setQuery] = useState("");
  const visible = findGalleryExamples(query);
  return (
    <aside className="sheet-directory" aria-label="组件目录">
      <DirectorySearch id={componentDirectorySearchId} value={query} onChange={setQuery} />
      <nav aria-label="按类浏览组件">
        {visible.map(({ label, examples, fixture }) => <div className="directory-group" key={label}>
          <h2>{label}</h2>
          {examples.map((example) => <a key={example.id} href={exampleHref(example, fixture, query)}>{example.label}</a>)}
        </div>)}
        {visible.length === 0 && <p className="text-ui-meta text-muted-foreground" role="status">没有匹配的样例。</p>}
      </nav>
    </aside>
  );
}

export function ReferenceLinks({ label, references }: { label?: string; references: NonNullable<GalleryExample["recipes"]> }) {
  return <ul className="review-references" aria-label={label}>
    {references.map(({ label: name, href }) => <li key={href}><a href={href}>{name}</a></li>)}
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
  const groups = findGalleryExamples(query).filter((group) => !teacherOnly || group.collection === "教师动作");
  return (
    <div className="review-index">
      <div className="grid gap-2">
        <DirectorySearch value={query} onChange={setQuery} />
        {!teacherOnly && <>
          <ul className="review-references" aria-label="全局视觉参考">
            <li><a href="https://vercel.com/geist/">Geist 视觉与状态</a></li>
            <li><a href={geistLicense}>Geist 字体许可</a></li>
          </ul>
        </>}
      </div>
      {groups.length === 0 && <p role="status">没有匹配的样例。</p>}
      {groups.map(({ label, examples, fixture }, index) => <section key={label} aria-labelledby={`review-category-${index}`}>
        <h2 id={`review-category-${index}`} className="text-block-title">{label}</h2>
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
