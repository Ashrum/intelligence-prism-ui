import {
  Button, Popover, PopoverClose, PopoverPopup, PopoverTitle, PopoverTrigger,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@ole/ui";
import { ArrowUpRight, ChevronDown, X } from "lucide-react";
import { featuredSpecimen } from "./gallery-featured";
import { useGalleryNavigation } from "./gallery-filters";
import { EmptyGalleryResults } from "./gallery-index";
import { galleryEntries, galleryRouteGroups, specimenHref } from "./gallery-routes";
import { GallerySelect } from "./gallery-select";
import { specimenProfiles } from "./specimen-profiles";
import "./gallery-overview.css";

const categoryOptions = Object.fromEntries([
  ["all", "全部类别"],
  ...galleryRouteGroups.map(({ id, label }) => [id, label]),
]);

function OverviewComponents({ title, components, api }: {
  title: string;
  components: readonly string[];
  api?: string;
}) {
  const preview = api ?? components.slice(0, 2).join(" · ");
  return <div className="gallery-overview-components">
    <code className="gallery-overview-desktop gallery-overview-component-preview" title={preview}>{preview}</code>
    <Popover>
      <PopoverTrigger aria-label={`${title}，${components.length} 个关联组件`}
        render={<Button variant="ghost" size="xs" className="gallery-overview-component-count" />}>
        {components.length} 个 <ChevronDown aria-hidden="true" />
      </PopoverTrigger>
      <PopoverPopup align="end" className="gallery-overview-component-popup" data-gallery-overview-component-popup="">
        <div className="flex items-center justify-between gap-2">
          <PopoverTitle className="text-ui-body">关联组件</PopoverTitle>
          <PopoverClose aria-label="关闭组件名单" render={<Button variant="ghost" size="icon-xs" />}><X aria-hidden="true" /></PopoverClose>
        </div>
        <ul className="gallery-overview-component-list" aria-label="关联组件名单" tabIndex={0}>
          {components.map((component) => <li key={component}><code>{component}</code></li>)}
        </ul>
      </PopoverPopup>
    </Popover>
  </div>;
}

export function GalleryOverview() {
  const { matchedCanonicalIds, navigate, url } = useGalleryNavigation();
  const requireInlineDebug = url.searchParams.get("overview-debug") === "inline";
  const requestedCategory = url.searchParams.get("overview-category");
  const category = requestedCategory && Object.hasOwn(categoryOptions, requestedCategory) ? requestedCategory : "all";
  const entries = galleryEntries.filter(({ asset, canonicalId }) => matchedCanonicalIds.has(canonicalId) &&
    (category === "all" || asset.group === category) &&
    (!requireInlineDebug || specimenProfiles[canonicalId]?.inlineDebug));

  function changeCategory(value: string) {
    const next = new URL(url);
    if (value === "all") next.searchParams.delete("overview-category");
    else next.searchParams.set("overview-category", value);
    navigate(next);
  }

  return <div className="gallery-overview" data-gallery-overview="">
    <header className="gallery-index-heading">
      <div>
        <h1 className="gallery-overview-heading">样例索引</h1>
        <p className="gallery-overview-description">按类别查找样例、公开组件与稳定 ID。</p>
      </div>
      <div className="gallery-overview-toolbar">
        <GallerySelect label="样例类别" size="sm" options={categoryOptions} value={category} onValueChange={changeCategory} />
        <p className="directory-count" role="status">{entries.length} 个样例</p>
      </div>
    </header>
    {entries.length === 0 ? <EmptyGalleryResults /> : (
      <Table data-specimen-index="" aria-label="样例索引" className="gallery-overview-table tabular-nums"
        render={<div className="gallery-overview-region rounded-xl border border-border bg-background overflow-hidden"
          role="region" aria-label="样例索引表格区域" tabIndex={0} />}>
        <colgroup>
          <col />
          <col className="gallery-overview-desktop gallery-overview-category-col" />
          <col className="gallery-overview-components-col" />
        </colgroup>
        <TableHeader className="bg-muted">
          <TableRow>
            <TableHead scope="col">样例 / ID</TableHead>
            <TableHead scope="col" className="gallery-overview-desktop">类别</TableHead>
            <TableHead scope="col" className="gallery-overview-components-cell">公开 API</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {entries.map(({ canonicalId, example, group }) => {
            const profile = specimenProfiles[canonicalId];
            if (!profile) throw new Error(`Missing Overview profile for ${canonicalId}`);
            const featured = featuredSpecimen(canonicalId);
            const title = featured?.title ?? example.label;
            const categoryLabel = featured?.label ?? group;
            const components = featured
              ? [...new Set([...profile.components, ...example.exports, ...(example.aiExports ?? []), ...(example.subjectExports ?? [])])]
              : profile.components;
            return <TableRow key={canonicalId} data-specimen-id={canonicalId}>
              <th scope="row">
                <a className="gallery-overview-link" href={specimenHref(canonicalId)}>
                  <span>{title}<ArrowUpRight size={14} aria-hidden="true" /></span>
                  <code>{canonicalId}</code>
                </a>
                <dl className="gallery-overview-compact gallery-overview-row-metadata">
                  <dt className="sr-only">类别</dt><dd>{categoryLabel}</dd>
                </dl>
              </th>
              <TableCell className="gallery-overview-desktop gallery-overview-secondary">{categoryLabel}</TableCell>
              <TableCell className="gallery-overview-components-cell">
                <OverviewComponents title={title} components={components} api={featured?.api} />
              </TableCell>
            </TableRow>;
          })}
        </TableBody>
      </Table>
    )}
  </div>;
}
