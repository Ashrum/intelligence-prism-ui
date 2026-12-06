import {
  Breadcrumb, BreadcrumbEllipsis, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage,
  BreadcrumbSeparator, Button, Menu, MenuLinkItem, MenuPopup, MenuTrigger, Select, SelectItem,
  SelectPopup, SelectTrigger, SelectValue,
} from "@ole/ui";
import { ChevronRight, FileText, Folder } from "lucide-react";
import { Fragment, useId, useLayoutEffect, useRef, useSyncExternalStore, type MouseEvent, type RefObject } from "react";
import { galleryLocationChange, galleryLocationHref, subscribeToGalleryLocation } from "./gallery-routes";

type Resource = { parent: string | null; title: string } & (
  | { kind: "folder" }
  | { kind: "document"; format: "试卷" | "教案"; meta: string; excerpt: string }
);

const resources = {
  teaching: { parent: null, title: "教学资源", kind: "folder" },
  papers: { parent: "teaching", title: "试卷库", kind: "folder" },
  lessons: { parent: "teaching", title: "备课资料", kind: "folder" },
  "grade-7": { parent: "papers", title: "七年级", kind: "folder" },
  "grade-8": { parent: "papers", title: "八年级", kind: "folder" },
  "grade-9": { parent: "papers", title: "九年级", kind: "folder" },
  "grade-8-review": {
    parent: "papers", title: "八年级数学上册阶段复习试卷", kind: "document", format: "试卷",
    meta: "八年级上册 · 数学 · 90 分钟 · 满分 100 分",
    excerpt: "已知一个等腰三角形的顶角为 40°，求它的两个底角的度数，并说明理由。",
  },
  math: { parent: "grade-8", title: "数学", kind: "folder" },
  quizzes: { parent: "math", title: "单元测验", kind: "folder" },
  "linear-test": {
    parent: "quizzes", title: "一次函数单元测验", kind: "document", format: "试卷",
    meta: "八年级下册 · 数学 · 45 分钟 · 满分 50 分",
    excerpt: "一次函数的图像经过点（0，3）和（2，7）。写出函数的解析式，并求它与 x 轴的交点坐标。",
  },
  "triangle-test": {
    parent: "grade-8", title: "全等三角形课堂练习", kind: "document", format: "试卷",
    meta: "八年级上册 · 数学 · 25 分钟 · 满分 30 分",
    excerpt: "线段 AB 与 CD 交于各自的中点 O。判断三角形 AOC 与 BOD 是否全等，并说明理由。",
  },
  "numbers-test": {
    parent: "grade-7", title: "有理数单元测验", kind: "document", format: "试卷",
    meta: "七年级上册 · 数学 · 40 分钟 · 满分 50 分",
    excerpt: "上午的气温为 −2 °C，中午比上午升高 7 °C，傍晚又下降 4 °C。求傍晚的气温。",
  },
  "functions-test": {
    parent: "grade-9", title: "二次函数专题练习", kind: "document", format: "试卷",
    meta: "九年级上册 · 数学 · 45 分钟 · 满分 50 分",
    excerpt: "给定二次函数 y = x² − 4x + 3，求图像的顶点坐标并写出对称轴。",
  },
  "linear-lesson": {
    parent: "lessons", title: "一次函数备课提纲", kind: "document", format: "教案",
    meta: "八年级下册 · 数学 · 1 课时",
    excerpt: "请学生比较两种共享单车计费方案，分别用表格、图像和解析式表示费用随骑行时间的变化。",
  },
} as const satisfies Record<string, Resource>;

type ResourceId = keyof typeof resources;
const resourceIds = Object.keys(resources) as ResourceId[];
const startingPlaces = { path: "grade-8-review", collapsed: "linear-test", siblings: "grade-8" } satisfies Record<string, ResourceId>;
const particleByPreset = { path: "p-breadcrumb-2", collapsed: "p-breadcrumb-1", siblings: "p-breadcrumb-7" };
const resourceParameter = "breadcrumb-resource";

function childIds(parent: ResourceId) {
  return resourceIds.filter((id) => resources[id].parent === parent);
}

function ancestorIds(id: ResourceId): ResourceId[] {
  const parent = resources[id].parent;
  return parent ? [...ancestorIds(parent), parent] : [];
}

type Navigate = (id: ResourceId, focusHeading?: boolean) => void;
type ResourceLink = { href: string; onClick: (event: MouseEvent<HTMLAnchorElement>) => void };

function AncestorMenu({ items, resourceLink, heading }: {
  items: ResourceId[];
  resourceLink: (id: ResourceId, onFollow?: () => void) => ResourceLink;
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const isNavigating = useRef(false);

  return <Menu onOpenChange={(open) => { if (open) isNavigating.current = false; }}>
    <MenuTrigger aria-label="展开上级目录" render={<Button variant="ghost" size="icon-sm" className="text-muted-foreground" />}>
      <BreadcrumbEllipsis />
    </MenuTrigger>
    <MenuPopup align="start" finalFocus={() => isNavigating.current ? heading.current : true}>
      {items.map((id) => (
        <MenuLinkItem key={id} {...resourceLink(id, () => { isNavigating.current = true; })}>
          <Folder aria-hidden="true" />{resources[id].title}
        </MenuLinkItem>
      ))}
    </MenuPopup>
  </Menu>;
}

function SiblingSelect({ items, current, navigate }: { items: ResourceId[]; current: ResourceId; navigate: Navigate }) {
  return <Select<ResourceId> items={items.map((id) => ({ value: id, label: resources[id].title }))} value={current}
    onValueChange={(id) => { if (id) navigate(id, false); }}>
    <SelectTrigger size="sm" aria-label="切换同级目录" aria-current="page" className="w-fit min-w-0 max-w-full">
      <Folder aria-hidden="true" /><SelectValue />
    </SelectTrigger>
    <SelectPopup alignItemWithTrigger={false}>
      {items.map((id) => <SelectItem key={id} value={id}>{resources[id].title}</SelectItem>)}
    </SelectPopup>
  </Select>;
}

export default function BreadcrumbSpecimen({ state }: { state: string }) {
  const preset = state === "collapsed" || state === "siblings" ? state : "path";
  const href = useSyncExternalStore(subscribeToGalleryLocation, galleryLocationHref);
  const requested = new URL(href).searchParams.get(resourceParameter);
  const current = requested && Object.hasOwn(resources, requested) ? requested as ResourceId : startingPlaces[preset];
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const shouldFocusHeading = useRef(false);
  const resource = resources[current];
  const children = childIds(current);
  const ancestors = ancestorIds(current);
  const omitted = preset === "collapsed" ? ancestors.slice(1, -1) : [];
  const visibleAncestors = omitted.length ? [ancestors[0]!, "more" as const, ancestors.at(-1)!] : ancestors;
  const siblings = preset === "siblings" && resource.kind === "folder" && resource.parent
    ? childIds(resource.parent).filter((id) => resources[id].kind === "folder")
    : [];

  function resourceUrl(id: ResourceId) {
    const next = new URL(href);
    if (id === startingPlaces[preset]) next.searchParams.delete(resourceParameter);
    else next.searchParams.set(resourceParameter, id);
    return next.href;
  }

  function navigate(id: ResourceId, focusHeading = true) {
    if (id === current) return;
    shouldFocusHeading.current = focusHeading;
    history.pushState(history.state, "", resourceUrl(id));
    window.dispatchEvent(new CustomEvent(galleryLocationChange, { detail: { focusOwner: "control" } }));
  }

  function resourceLink(id: ResourceId, onFollow?: () => void): ResourceLink {
    return {
      href: resourceUrl(id),
      onClick(event) {
        if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        onFollow?.();
        navigate(id);
      },
    };
  }

  useLayoutEffect(() => {
    if (!shouldFocusHeading.current) return;
    shouldFocusHeading.current = false;
    heading.current?.focus();
  }, [current]);

  return <section aria-labelledby={titleId} data-stage-specimen="" data-breadcrumb-specimen={preset} data-coss-particle={particleByPreset[preset]}
    className="mx-auto grid w-full min-w-0 max-w-xl rounded-(--ole-radius-floating) border border-border bg-card text-card-foreground">
    <Breadcrumb aria-label="教学资源路径" className="min-w-0 border-b border-border px-4 py-2.5 sm:px-5">
      <BreadcrumbList className="gap-x-2 gap-y-1">
        {visibleAncestors.map((id) => <Fragment key={id}>
          <BreadcrumbItem>
            {id === "more" ? <AncestorMenu items={omitted} resourceLink={resourceLink} heading={heading} /> :
              <BreadcrumbLink {...resourceLink(id)}
                className="rounded-sm text-left hover:underline hover:underline-offset-4">
                {resources[id].title}
              </BreadcrumbLink>}
          </BreadcrumbItem>
          <BreadcrumbSeparator>/</BreadcrumbSeparator>
        </Fragment>)}
        <BreadcrumbItem>
          {siblings.length > 1 ? <SiblingSelect items={siblings} current={current} navigate={navigate} /> :
            <BreadcrumbPage className="wrap-anywhere font-medium">{resource.title}</BreadcrumbPage>}
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>

    <div className="grid min-w-0 gap-3 p-4 sm:px-5">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <h3 id={titleId} ref={heading} tabIndex={-1}
          className="min-w-0 rounded-sm text-ui-title wrap-anywhere focus-visible:outline-solid focus-visible:outline-[length:var(--ole-border-focus-ring-width)] focus-visible:outline-offset-(--ole-border-focus-ring-offset) focus-visible:outline-ring">
          {resource.title}
        </h3>
        <p className="self-center text-ui-meta text-muted-foreground tabular-nums">
          {resource.kind === "folder" ? `${children.length} 项` : resource.format}
        </p>
      </div>
      {resource.kind === "folder" ? (
        <ul aria-label={`${resource.title}中的资源`} className="min-w-0 divide-y divide-border border-y border-border">
          {children.map((id) => {
            const child = resources[id];
            const Icon = child.kind === "folder" ? Folder : FileText;
            return <li key={id}>
              <Button variant="ghost" render={<a {...resourceLink(id)} />}
                className="h-auto w-full justify-start gap-2 px-2 py-2 text-left whitespace-normal">
                <Icon aria-hidden="true" className="shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 wrap-anywhere">{child.title}</span>
                <ChevronRight aria-hidden="true" className="shrink-0 text-muted-foreground" />
              </Button>
            </li>;
          })}
        </ul>
      ) : (
        <>
          <p className="text-ui-meta text-muted-foreground tabular-nums">{resource.meta}</p>
          <div className="grid min-w-0 gap-1.5 border-t border-border pt-3">
            <h4 className="text-ui-body font-medium">{resource.format === "试卷" ? "题目预览" : "活动安排"}</h4>
            <p className="text-ui-body wrap-anywhere">{resource.excerpt}</p>
          </div>
        </>
      )}
      {siblings.length > 1 &&
        <span role="status" className="sr-only">{resource.title}，{children.length} 项</span>}
    </div>
  </section>;
}
