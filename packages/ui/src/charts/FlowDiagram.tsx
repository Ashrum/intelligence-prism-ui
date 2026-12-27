"use client";

import { cn } from "../cn.js";
import { NumericText } from "../typography.js";
import { flowLayout, type FlowInput } from "./flow-layout.js";

export type FlowDiagramProps = FlowInput & {
  ariaLabel: string;
  /** Applied only to quantities, never to unweighted relationships. */
  unit?: string;
  className?: string;
  emptyText?: string;
};

const colors = [
  "var(--ole-chart-categorical-series-5)",
  "var(--ole-chart-categorical-series-2)",
  "var(--ole-chart-categorical-series-3)",
  "var(--ole-chart-categorical-series-4)",
  "var(--ole-chart-categorical-series-8)",
];
const format = new Intl.NumberFormat("zh-CN", { maximumSignificantDigits: 15 });

/** Weighted ribbons or equal-width associations. The spoken equivalent
 * lists the individual edges, not only their column totals. */
export function FlowDiagram(props: FlowDiagramProps) {
  const { ariaLabel, className, mode, unit = "", emptyText = "暂无数据" } = props;
  const layout = flowLayout(props);
  const weighted = mode === "quantity";
  const name = ariaLabel.trim() || (weighted ? "数量流向" : "关联关系");
  if (!layout?.paths.length) {
    return <div data-slot="flow-diagram" role="status" aria-label={name}
      className={cn("py-4 text-center text-ui-body text-(--ole-text-muted)", className)}>
      {layout ? emptyText : "无法核对流向数据"}
    </div>;
  }
  const { height, left, right, paths, hub } = layout;
  const color = (index: number) => colors[index % colors.length]!;
  function labels(nodes: typeof left, source: boolean) {
    return <div className="relative min-w-0">
      {nodes.map(node => (
        <div key={node.index} title={node.label} style={{ top: node.middle }}
          className={cn("absolute inset-x-0 flex -translate-y-1/2 items-center gap-1 text-ui-meta @sm:gap-1.5 @sm:text-ui-body",
            !source && "flex-row-reverse")}>
          <span className={cn("min-w-0 flex-1 truncate", source && "text-end")}>{node.label}</span>
          {weighted ? <NumericText mono={false} slashedZero={false} unit={unit}
            className="shrink-0 rounded-md bg-(--ole-surface-layer-2) px-0.5 py-0.5 font-semibold @sm:px-1.5">
            {format.format(node.value)}
          </NumericText> : <span className="size-2 shrink-0 rounded-full" style={{
            background: source ? "var(--ole-accent-blue-ui)" : color(node.index),
          }} />}
        </div>
      ))}
    </div>;
  }
  function describe(path: (typeof paths)[number]) {
    const chain = hub ? [path.source, hub, path.target] : [path.source, path.target];
    return chain.join(" → ") + (weighted ? " · " + format.format(path.value) + unit : "");
  }
  return (
    <figure data-slot="flow-diagram" data-mode={mode} aria-label={name}
      className={cn("@container m-0 w-full min-w-0 text-(--ole-text-primary)", className)}>
      <div aria-hidden="true" className="grid grid-cols-[minmax(0,1fr)_minmax(0,.8fr)_minmax(0,1fr)] gap-1 py-3 @sm:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)_minmax(0,1fr)] @sm:gap-2">
        {labels(left, true)}
        <div className="relative min-w-0" style={{ height }}>
          <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" focusable="false" className="block size-full">
            {paths.map(path => {
              const ink = color(path.to);
              return <path key={path.from + "-" + path.to} d={path.d}
                fill={weighted ? `color-mix(in srgb, ${ink} 66%, var(--ole-surface-layer-1))` : "none"}
                stroke={weighted ? "none" : ink} vectorEffect="non-scaling-stroke" strokeWidth={2}>
                <title>{describe(path)}</title>
              </path>;
            })}
          </svg>
          {hub && <span title={hub}
            className="absolute start-1/2 top-1/2 max-w-full -translate-x-1/2 -translate-y-1/2 truncate rounded-md border border-(--ole-border-subtle) bg-(--ole-surface-layer-1) px-1 py-1 text-ui-meta font-semibold @sm:px-2 @sm:text-ui-body">
            {hub}
          </span>}
        </div>
        {labels(right, false)}
      </div>
      <figcaption className="mt-1 text-ui-meta text-(--ole-text-secondary) @sm:sr-only">
        {weighted ? "带宽表示数量" : "等宽连线仅表示关联"}
        <ul>{paths.map(path => <li key={path.from + "-" + path.to}>{describe(path)}</li>)}</ul>
      </figcaption>
    </figure>
  );
}
