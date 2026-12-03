import {
  Badge, Button, Popover, PopoverClose, PopoverPopup, PopoverTitle, PopoverTrigger,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@ole/ui";
import { ArrowUpRight, ChevronDown, X } from "lucide-react";
import { useGalleryNavigation } from "./gallery-filters";
import { EmptyGalleryResults } from "./gallery-index";
import { galleryEntries, specimenHref } from "./gallery-routes";
import { specimenProfiles } from "./specimen-profiles";

function OverviewComponents({ title, components }: { title: string; components: readonly string[] }) {
  return <div className="gallery-overview-components">
    <ul aria-label="部分关联组件" className="gallery-overview-desktop gallery-overview-component-preview">
      {components.slice(0, 3).map((component) => <li key={component}><code>{component}</code></li>)}
    </ul>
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

function OverviewGate() {
  return <Badge variant="secondary" size="sm" data-gate-status="pending">待审</Badge>;
}

export function GalleryOverview() {
  const { matchedCanonicalIds } = useGalleryNavigation();
  const entries = galleryEntries.filter(({ canonicalId }) => matchedCanonicalIds.has(canonicalId));

  return <div className="gallery-overview">
    <p className="directory-count" role="status">{entries.length} 个样例</p>
    {entries.length === 0 ? <EmptyGalleryResults /> : (
      <Table data-specimen-index="" aria-label="样例索引" className="gallery-overview-table tabular-nums"
        render={<div className="gallery-overview-region" role="region" aria-label="样例索引表格区域" tabIndex={0} />}>
        <colgroup>
          <col />
          <col className="gallery-overview-desktop gallery-overview-category-col" />
          <col className="gallery-overview-components-col" />
          <col className="gallery-overview-desktop gallery-overview-debug-col" />
          <col className="gallery-overview-desktop gallery-overview-gate-col" />
        </colgroup>
        <TableHeader className="bg-muted">
          <TableRow>
            <TableHead scope="col">样例 / ID</TableHead>
            <TableHead scope="col" className="gallery-overview-desktop">类别</TableHead>
            <TableHead scope="col" className="gallery-overview-components-cell">关联组件</TableHead>
            <TableHead scope="col" className="gallery-overview-desktop">内联调试</TableHead>
            <TableHead scope="col" className="gallery-overview-desktop">Gate</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {entries.map(({ canonicalId, example, group }) => {
            const profile = specimenProfiles[canonicalId];
            if (!profile) throw new Error(`Missing Overview profile for ${canonicalId}`);
            const debugging = profile.inlineDebug ? "有" : "无";
            return <TableRow key={canonicalId} data-specimen-id={canonicalId}>
              <TableCell>
                <a className="gallery-overview-link" href={specimenHref(canonicalId)}>
                  <span>{example.label}<ArrowUpRight size={14} aria-hidden="true" /></span>
                  <code>{canonicalId}</code>
                </a>
                <dl className="gallery-overview-compact gallery-overview-row-metadata">
                  <div><dt className="sr-only">类别</dt><dd>{group}</dd></div>
                  <div><dt>调试</dt><dd>{debugging}</dd></div>
                  <div><dt>Gate</dt><dd><OverviewGate /></dd></div>
                </dl>
              </TableCell>
              <TableCell className="gallery-overview-desktop gallery-overview-secondary">{group}</TableCell>
              <TableCell className="gallery-overview-components-cell">
                <OverviewComponents title={example.label} components={profile.components} />
              </TableCell>
              <TableCell className="gallery-overview-desktop gallery-overview-secondary">{debugging}</TableCell>
              <TableCell className="gallery-overview-desktop"><OverviewGate /></TableCell>
            </TableRow>;
          })}
        </TableBody>
      </Table>
    )}
  </div>;
}
