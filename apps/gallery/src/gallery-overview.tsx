import {
  Button, Popover, PopoverClose, PopoverPopup, PopoverTitle, PopoverTrigger,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@ole/ui";
import { ArrowUpRight, ChevronDown, X } from "lucide-react";
import { useGalleryNavigation } from "./gallery-filters";
import { EmptyGalleryResults } from "./gallery-index";
import { galleryEntries, specimenHref } from "./gallery-routes";
import { specimenProfiles } from "./specimen-profiles";

const overviewCell = "whitespace-normal py-(--ole-spacing-8) align-top leading-normal";
const pendingGate = "待审";

function OverviewComponents({ title, components }: { title: string; components: readonly string[] }) {
  const names = components.map((component) => (
    <li key={component} className="gallery-overview-component"><code>{component}</code></li>
  ));

  return <>
    <ul aria-label="关联组件" className="gallery-overview-desktop flex flex-wrap gap-x-2">{names}</ul>
    <div className="gallery-overview-compact">
      <Popover>
        <PopoverTrigger aria-label={`${title}，${components.length} 个关联组件`} render={<Button variant="outline" size="xs" />}>
          {components.length} 个 <ChevronDown aria-hidden="true" />
        </PopoverTrigger>
        <PopoverPopup align="end">
          <div className="flex items-center justify-between gap-2">
            <PopoverTitle className="text-ui-body">关联组件</PopoverTitle>
            <PopoverClose aria-label="关闭组件名单" render={<Button variant="ghost" size="icon-xs" />}><X aria-hidden="true" /></PopoverClose>
          </div>
          <ul className="gallery-overview-component-list" aria-label="关联组件名单" tabIndex={0}>{names}</ul>
        </PopoverPopup>
      </Popover>
    </div>
  </>;
}

export function GalleryOverview() {
  const { matchedCanonicalIds } = useGalleryNavigation();
  const entries = galleryEntries.filter(({ canonicalId }) => matchedCanonicalIds.has(canonicalId));

  return <div className="gallery-overview">
    <p className="directory-count" role="status">{entries.length} 个样例</p>
    {entries.length === 0 ? <EmptyGalleryResults /> : (
      <Table data-specimen-index="" aria-label="样例索引" className="gallery-overview-table tabular-nums"
        render={<div className="gallery-overview-region" role="region" aria-label="样例索引表格区域" tabIndex={0} />}>
        <TableHeader className="bg-muted">
          <TableRow>
            <TableHead scope="col">样例 / ID</TableHead>
            <TableHead scope="col" className="gallery-overview-desktop">类别</TableHead>
            <TableHead scope="col">关联组件</TableHead>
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
              <TableCell className={overviewCell}>
                <a className="gallery-overview-link" href={specimenHref(canonicalId)}>
                  <span>{example.label}</span><ArrowUpRight size={14} aria-hidden="true" />
                  <code>{canonicalId}</code>
                </a>
                <dl className="gallery-overview-compact gallery-overview-row-metadata">
                  <div><dt className="sr-only">类别</dt><dd>{group}</dd></div>
                  <div><dt>调试</dt><dd>{debugging}</dd></div>
                  <div><dt>Gate</dt><dd data-gate-status="pending">{pendingGate}</dd></div>
                </dl>
              </TableCell>
              <TableCell className={`${overviewCell} gallery-overview-desktop w-32`}>{group}</TableCell>
              <TableCell className={`${overviewCell} gallery-overview-components-cell`}>
                <OverviewComponents title={example.label} components={profile.components} />
              </TableCell>
              <TableCell className={`${overviewCell} gallery-overview-desktop whitespace-nowrap`}>{debugging}</TableCell>
              <TableCell className={`${overviewCell} gallery-overview-desktop whitespace-nowrap text-muted-foreground`} data-gate-status="pending">{pendingGate}</TableCell>
            </TableRow>;
          })}
        </TableBody>
      </Table>
    )}
  </div>;
}
