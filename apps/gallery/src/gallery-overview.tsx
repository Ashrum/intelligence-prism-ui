import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@ole/ui";
import { ArrowUpRight } from "lucide-react";
import { useGalleryNavigation } from "./gallery-filters";
import { EmptyGalleryResults } from "./gallery-index";
import { galleryEntries, specimenHref } from "./gallery-routes";
import { specimenProfiles } from "./specimen-profiles";

const overviewCell = "whitespace-normal py-(--ole-spacing-8) align-top leading-normal";

export function GalleryOverview() {
  const { matchedCanonicalIds } = useGalleryNavigation();
  const entries = galleryEntries.filter(({ canonicalId }) => matchedCanonicalIds.has(canonicalId));

  return <div className="gallery-overview">
    <p className="directory-count" role="status">{entries.length} 个样例</p>
    {entries.length === 0 ? <EmptyGalleryResults /> : (
      <Table data-specimen-index="" aria-label="样例索引" className="min-w-[31rem] tabular-nums"
        render={<div className="gallery-overview-region" role="region" aria-label="样例索引表格区域" tabIndex={0} />}>
        <TableHeader className="bg-muted">
          <TableRow>
            <TableHead scope="col">样例 / ID</TableHead>
            <TableHead scope="col">类别</TableHead>
            <TableHead scope="col">关联组件</TableHead>
            <TableHead scope="col">内联调试</TableHead>
            <TableHead scope="col">Gate</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {entries.map(({ canonicalId, example, group }) => {
            const profile = specimenProfiles[canonicalId];
            if (!profile) throw new Error(`Missing Overview profile for ${canonicalId}`);
            return <TableRow key={canonicalId} data-specimen-id={canonicalId}>
              <TableCell className={overviewCell}>
                <a className="gallery-overview-link" href={specimenHref(canonicalId)}>
                  <span>{example.label}</span><ArrowUpRight size={14} aria-hidden="true" />
                  <code>{canonicalId}</code>
                </a>
              </TableCell>
              <TableCell className={`${overviewCell} w-32`}>{group}</TableCell>
              <TableCell className={overviewCell}>
                <ul aria-label="关联组件" className="flex flex-wrap gap-x-2">
                  {profile.components.map((component) => <li key={component} className="gallery-overview-component"><code>{component}</code></li>)}
                </ul>
              </TableCell>
              <TableCell className={`${overviewCell} whitespace-nowrap`}>{profile.inlineDebug ? "有" : "无"}</TableCell>
              <TableCell className={`${overviewCell} whitespace-nowrap text-muted-foreground`} data-gate-status="pending">待审</TableCell>
            </TableRow>;
          })}
        </TableBody>
      </Table>
    )}
  </div>;
}
