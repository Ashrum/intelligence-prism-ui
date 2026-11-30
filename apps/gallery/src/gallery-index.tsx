import { Input } from "@ole/ui";
import { ArrowUpRight, Search } from "lucide-react";
import { useState } from "react";
import { findGalleryExamples, type GalleryExample } from "./gallery-catalog";
import source from "./layout-fixtures.tsx?scene-source";
import geistLicense from "./typefaces/OFL.txt?url";

const exampleHref = (id: string, fixture?: boolean) => fixture ? `?fixture=${id}` : `./#${id}`;

function DirectorySearch({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <div className="directory-search max-w-md">
      <Search size={14} aria-hidden="true" />
      <Input type="search" variant="subtle" size="sm" aria-label="查找组件、动作或场景"
        placeholder="查找组件、动作或场景" value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

export function ComponentDirectory() {
  const [query, setQuery] = useState("");
  const visible = findGalleryExamples(query);
  return (
    <aside className="sheet-directory" aria-label="组件目录">
      <DirectorySearch value={query} onChange={setQuery} />
      <nav aria-label="按类浏览组件">
        {visible.map(({ label, examples, fixture }) => <div className="directory-group" key={label}>
          <h2>{label}</h2>
          {examples.map(({ id, label: name }) => <a key={id} href={exampleHref(id, fixture)}>{name}</a>)}
        </div>)}
        {visible.length === 0 && <p className="text-ui-meta text-muted-foreground" role="status">没有匹配的样例。</p>}
      </nav>
    </aside>
  );
}

function References({ label, references }: { label: string; references?: GalleryExample["recipes"] }) {
  if (!references?.length) return null;
  return <div>
    <dt>{label}</dt>
    <dd><ul className="review-references">
      {references.map(({ label: name, href }) => <li key={href}><a href={href}>{name}</a></li>)}
    </ul></dd>
  </div>;
}

function SourceLinks({ paths }: { paths: readonly string[] }) {
  return <ul className="review-references">
    {paths.map((path) => <li key={path}>
      {source.paths[path] ? <a href={source.paths[path]} title={path}>{path.split("/").at(-1)}</a> : <code>{path}</code>}
    </li>)}
  </ul>;
}

export function GalleryReview() {
  const [query, setQuery] = useState("");
  const groups = findGalleryExamples(query);
  return (
    <div className="review-index">
      <div className="grid gap-2">
        <DirectorySearch value={query} onChange={setQuery} />
        <p className="text-ui-meta text-muted-foreground">
          公开 API 取自 Gallery 当前候选 <code>@ole/ui@{source.uiVersion}</code>。接入时核对目标宿主锁定的版本与变体。
        </p>
        <ul className="review-references" aria-label="全局视觉参考">
          <li><a href="https://vercel.com/geist/">Geist 视觉与状态</a></li>
          <li><a href={geistLicense}>Geist 字体许可</a></li>
        </ul>
      </div>
      {groups.length === 0 && <p role="status">没有匹配的样例。</p>}
      {groups.map(({ label, examples, fixture }, index) => <section key={label} aria-labelledby={`review-category-${index}`}>
        <h2 id={`review-category-${index}`} className="text-block-title">{label}</h2>
        <ul className="review-grid">
          {examples.map(({ id, label: name, exports, aiExports, action, states, sample, implementation, recipes, drivers, history, extension }) => <li key={id}>
            <a className="review-example" href={exampleHref(id, fixture)}>
              {name}<ArrowUpRight size={14} aria-hidden="true" />
            </a>
            <p className="text-ui-body">{action}</p>
            <dl className="review-details">
              <div><dt>状态</dt><dd>{states}</dd></div>
              {!!exports.length && <div><dt>公开 API · @ole/ui</dt><dd className="flex flex-wrap gap-x-2 gap-y-1">{exports.map((name) => <code key={name}>{name}</code>)}</dd></div>}
              {!!aiExports?.length && <div><dt>公开 API · @ole/ui/ai</dt><dd className="flex flex-wrap gap-x-2 gap-y-1">{aiExports.map((name) => <code key={name}>{name}</code>)}</dd></div>}
              <div><dt>{fixture ? "工作台场景源码" : "示例源码"}</dt><dd><SourceLinks paths={[sample]} /></dd></div>
              {implementation?.length && <div><dt>实现与来源记录</dt><dd><SourceLinks paths={implementation} /></dd></div>}
              <References label="上游配方" references={recipes} />
              <References label="底层依赖" references={drivers} />
              <References label="历史与对照" references={history} />
              {extension && <div><dt>OLE 扩展</dt><dd>{extension}</dd></div>}
            </dl>
          </li>)}
        </ul>
      </section>)}
    </div>
  );
}
