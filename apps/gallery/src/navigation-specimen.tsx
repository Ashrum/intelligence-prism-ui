import { Button, ScrollArea } from "@ole/ui";
import { useSyncExternalStore, type MouseEvent } from "react";
import { galleryLocationChange, galleryLocationHref, specimenHref, subscribeToGalleryLocation } from "./gallery-routes";
import { WorkbenchNavigationLinks, workbenchNavigationDestination } from "./navigation-demos";
import "./navigation-specimen.css";

const archiveSections = [
  {
    id: "overview", label: "概览",
    rows: [
      { title: "本周已批阅", detail: "48 份答卷" },
      { title: "需要复盘", detail: "平行线的判定与证明" },
    ],
  },
  {
    id: "grading", label: "批阅记录",
    rows: [
      { title: "平行线单元检测", detail: "3 份待复核" },
      { title: "三角形证明周练", detail: "36 份已完成" },
    ],
  },
  {
    id: "resources", label: "教学资料",
    rows: [
      { title: "平行线单元复习提纲", detail: "课堂讲义" },
      { title: "几何证明易错题集", detail: "课后练习" },
    ],
  },
] as const;

const workbenchPages = {
  "question-bank": { title: "题库", summary: "浏览本校数学试题，按单元补充练习。" },
  papers: { title: "试卷库", summary: "查阅已归档试卷和组卷草稿。" },
  review: { title: "待复核", summary: "本周还有 3 份答卷等待教师确认。" },
};

const sizes = { regular: "default", small: "sm", large: "lg" } as const;
const panel = "mx-auto grid w-full min-w-0 max-w-md justify-items-start gap-3 rounded-(--ole-radius-floating) border border-border bg-card p-4 text-card-foreground";

function followLink(event: MouseEvent<HTMLAnchorElement>) {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  event.preventDefault();
  const href = event.currentTarget.href;
  if (href === window.location.href) return;
  history.pushState(history.state, "", href);
  window.dispatchEvent(new CustomEvent(galleryLocationChange, { detail: { focusOwner: "stage" } }));
}

export default function NavigationSpecimen({ state }: { state: string }) {
  const href = useSyncExternalStore(subscribeToGalleryLocation, galleryLocationHref);
  const requested = new URL(href).searchParams.get("nav-section");
  const current = archiveSections.find(({ id }) => id === requested) ?? archiveSections[0];
  const preset = state === "small" || state === "large" || state === "workbench" ? state : "regular";

  function linkProps(destination: string) {
    const next = new URL(href);
    next.searchParams.set("nav-section", destination);
    return { href: next.href, onClick: followLink };
  }

  if (preset === "workbench") {
    const destination = workbenchNavigationDestination(requested);
    const { title, summary } = workbenchPages[destination];
    const reviewing = destination === "review";
    return (
      <section aria-label="教师工作台导航" data-stage-specimen="" data-navigation-specimen={preset} className={panel}>
        <ScrollArea className="workbench-navigation-scroll h-auto min-w-0" clampContentMinWidth={false} scrollbarGutter
          onFocus={({ target }) => {
            if (target instanceof HTMLAnchorElement) target.scrollIntoView({ block: "nearest", inline: "nearest" });
          }}>
          <div className="workbench-navigation-strip">
            <WorkbenchNavigationLinks current={destination} linkProps={linkProps} />
          </div>
        </ScrollArea>
        <div className="grid w-full min-w-0 justify-items-start gap-2 border-t border-border pt-3">
          <h3 className="text-ui-body font-semibold">{title}</h3>
          <p className="text-ui-meta text-muted-foreground">{summary}</p>
          <Button size="sm" variant="outline" render={<a href={reviewing ? specimenHref("grading", "") : specimenHref("list", "?state=resources")} />}>
            {reviewing ? "打开批阅样例" : "打开清单样例"}
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section aria-label="班级学情档案" data-stage-specimen="" data-navigation-specimen={preset} className={panel}>
      <h3 className="text-ui-body font-semibold">八年级（2）班学情档案</h3>
      <nav aria-label="学情档案栏目" className="flex max-w-full flex-wrap gap-1 rounded-lg border border-border p-1">
        {archiveSections.map(({ id, label }) => (
          <Button key={id} size={sizes[preset]} variant={current.id === id ? "secondary" : "ghost"}
            aria-current={current.id === id ? "page" : undefined} render={<a {...linkProps(id)} />}>
            {label}
          </Button>
        ))}
      </nav>
      <ul aria-label={current.label} className="w-full min-w-0 divide-y divide-border border-y border-border text-ui-body">
        {current.rows.map(({ title, detail }) => (
          <li key={title} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2">
            <span className="min-w-0 wrap-anywhere">{title}</span>
            <span className="text-ui-meta text-muted-foreground tabular-nums">{detail}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
