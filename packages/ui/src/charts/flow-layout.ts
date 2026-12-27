export interface FlowNode {
  id: string;
  label: string;
}

type Endpoints = {
  sources: readonly FlowNode[];
  /** Omit for a single outcome, named by center or the default total. */
  targets?: readonly FlowNode[];
  center?: string;
};

export type FlowInput = Endpoints & (
  | { mode: "quantity"; links: readonly { from: string; to?: string; value: number }[] }
  | { mode: "relation"; links: readonly { from: string; to?: string; value?: never }[] }
);

function positions(nodes: readonly FlowNode[]) {
  const ids = new Map<string, number>();
  for (const [index, { id, label }] of nodes.entries()) {
    if (!id.trim() || !label.trim() || ids.has(id)) return;
    ids.set(id, index);
  }
  return ids;
}

function band(start: number, end: number, size: number) {
  return `M0 ${start} C46 ${start} 54 ${end} 100 ${end} V${end + size} C54 ${end + size} 46 ${start + size} 0 ${start + size}Z`;
}

function curve(start: number, end: number, mid?: number) {
  return mid === undefined
    ? `M0 ${start} C46 ${start} 54 ${end} 100 ${end}`
    : `M0 ${start} C22 ${start} 30 ${mid} 50 ${mid} C70 ${mid} 78 ${end} 100 ${end}`;
}

/** Every positive quantity contributes once at both ends. Never infer a
 * weight from a relation, or silently drop an edge with an unknown endpoint. */
export function flowLayout(input: FlowInput) {
  const { sources, mode, links } = input;
  const single = !input.targets?.length;
  const center = input.center?.trim();
  const targets = single
    ? [{ id: "total", label: center || (mode === "quantity" ? "合计" : "关联") }]
    : input.targets!;
  const fromIndex = positions(sources);
  const toIndex = positions(targets);
  if (!fromIndex || !toIndex) return;

  const edges = sources.map(() => new Map<number, number>());
  const fromTotals = sources.map(() => 0);
  const toTotals = targets.map(() => 0);
  let total = 0;
  for (const link of links) {
    const from = fromIndex.get(link.from);
    const to = link.to === undefined && single ? 0 : toIndex.get(link.to ?? "");
    if (from === undefined || to === undefined) return;
    const row = edges[from]!;
    if (mode === "relation") {
      if (link.value !== undefined) return;
      row.set(to, 0);
      fromTotals[from] = toTotals[to] = 1;
    } else {
      const weight = link.value;
      if (weight === undefined || !Number.isFinite(weight) || weight < 0) return;
      if (!weight) continue;
      total += weight;
      if (!Number.isFinite(total) || total > Number.MAX_SAFE_INTEGER) return;
      row.set(to, (row.get(to) ?? 0) + weight);
      fromTotals[from]! += weight;
      toTotals[to]! += weight;
    }
  }

  const size = (totals: number[]) => totals.filter(value => value > 0).length;
  const slots = Math.max(size(fromTotals), size(toTotals));
  const gap = 28;
  const height = mode === "quantity" ? 56 + gap * Math.max(0, slots - 1) : Math.max(2, slots) * 34;
  // One common scale for all ribbons, even when the columns differ in length.
  const thickness = (value: number) => total ? (value / total) * 56 : 0;
  function column(nodes: readonly FlowNode[], totals: number[]) {
    const count = size(totals);
    let cursor = gap * (slots - count) / 2;
    let ordinal = 0;
    return nodes.flatMap((node, index) => {
      const value = totals[index]!;
      if (!value) return [];
      const extent = thickness(value);
      const y = mode === "quantity" ? cursor : height * (ordinal + 0.5) / count;
      cursor += extent + gap;
      ordinal++;
      return [{ index, label: node.label, y, middle: y + extent / 2, extent, value }];
    });
  }

  const left = column(sources, fromTotals);
  const right = column(targets, toTotals);
  const ends = new Map(right.map(node => [node.index, node.y]));
  const hub = !single && mode === "relation" ? center : undefined;
  const paths = left.flatMap(source => {
    let start = source.y;
    return [...edges[source.index]!].sort(([a], [b]) => a - b).map(([to, value]) => {
      const end = ends.get(to)!;
      const width = thickness(value);
      const d = mode === "quantity" ? band(start, end, width) : curve(start, end, hub ? height / 2 : undefined);
      start += width;
      ends.set(to, end + width);
      return { from: source.index, to, source: source.label, target: targets[to]!.label, value, d };
    });
  });
  return { height, left, right, hub, paths };
}
