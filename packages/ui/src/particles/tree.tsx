// Navigation follows OLE's COSS Origin Tree adaptation (MIT, coss.com and Origin UI, e937becd).
// The source notice and attribution accompany the OLE particle in SOURCE.md and LICENSE.

import { hotkeysCoreFeature, syncDataLoaderFeature } from "@headless-tree/core";
import { useTree } from "@headless-tree/react";
import { ChevronRight } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "../coss/button.js";

export interface TreeNode {
  id: string;
  label: string;
  /** A known list, or true to request it when this branch opens. */
  children?: readonly TreeNode[] | true;
}
export interface TreeProps {
  label: string;
  dataKey: string;
  nodes: readonly TreeNode[];
  value: string | null;
  onValueChange: (id: string) => void;
  expandedIds: readonly string[];
  onExpandedChange: (ids: string[]) => void;
  loadChildren?: (id: string, signal: AbortSignal) => Promise<readonly TreeNode[]>;
}

type BranchResult = { status: "loading" | "failed" } | { status: "loaded"; nodes: readonly TreeNode[] };
// The engine uses object keys and an invisible root. Namespace arbitrary host IDs at this boundary.
const engineKey = (id: string) => `node:${id}`;
const rootKey = "root";
const hiddenRoot: TreeNode = { id: rootKey, label: "" };
const features = [syncDataLoaderFeature, hotkeysCoreFeature];

/** Changes in data identity discard requests and cached children together. */
export function Tree(props: TreeProps) {
  return <TreeDirectory key={props.dataKey} {...props} />;
}

function TreeDirectory({ label, nodes, value, onValueChange, expandedIds, onExpandedChange, loadChildren }: TreeProps) {
  const [results, setResults] = useState<ReadonlyMap<string, BranchResult>>(() => new Map());
  const requests = useRef(new Map<string, AbortController>());
  const help = useId();
  const ownsFocus = useRef(false);
  const previousParents = useRef<ReadonlyMap<string, string>>(new Map());
  const pendingFocus = useRef<string | null>(null);
  useLayoutEffect(() => {
    const active = requests.current;
    return () => { active.forEach((controller) => controller.abort()); active.clear(); };
  }, []);

  const load = useCallback((id: string) => {
    const readChildren = loadChildren;
    if (!readChildren || requests.current.has(id)) return;
    const controller = new AbortController();
    requests.current.set(id, controller);
    setResults((current) => new Map(current).set(id, { status: "loading" }));
    async function read(readChildren: NonNullable<TreeProps["loadChildren"]>) {
      let result: BranchResult;
      try { result = { status: "loaded", nodes: await readChildren(id, controller.signal) }; }
      catch { result = { status: "failed" }; }
      if (controller.signal.aborted) return;
      requests.current.delete(id);
      setResults((current) => new Map(current).set(id, result));
    }
    void read(readChildren);
  }, [loadChildren]);

  const index = useMemo(() => {
    const records = new Map<string, TreeNode>();
    const children = new Map<string, string[]>();
    const parents = new Map<string, string>();
    function visit(parent: string, list: readonly TreeNode[]) {
      const keys: string[] = [];
      for (const node of list) {
        const key = engineKey(node.id);
        if (records.has(key)) continue;
        records.set(key, node);
        parents.set(key, parent);
        keys.push(key);
        const result = results.get(node.id);
        if (node.children === true && result?.status === "loaded") visit(key, result.nodes);
        else if (Array.isArray(node.children)) visit(key, node.children);
      }
      children.set(parent, keys);
    }
    visit(rootKey, nodes);
    return { records, children, parents };
  }, [nodes, results]);
  const expanded = useMemo(() => expandedIds.map(engineKey), [expandedIds]);
  const tree = useTree<TreeNode>({
    rootItemId: rootKey,
    state: { expandedItems: expanded },
    setExpandedItems: (update) => {
      const keys = typeof update === "function" ? update(expanded) : update;
      onExpandedChange(keys.map((key) => key.slice("node:".length)));
    },
    dataLoader: { getItem: (key) => key === rootKey ? hiddenRoot : index.records.get(key)!, getChildren: (key) => index.children.get(key) ?? [] },
    getItemName: (item) => item.getItemData().label,
    isItemFolder: (item) => item.getItemData().children !== undefined,
    onPrimaryAction: (item) => onValueChange(item.getItemData().id),
    features,
  });
  useLayoutEffect(() => {
    tree.rebuildTree();
    const focused = tree.getState().focusedItem;
    const visible = tree.getItems();
    const oldParents = previousParents.current;
    previousParents.current = index.parents;
    const visibleKeys = new Set(visible.map((item) => item.getId()));
    if (focused && !visibleKeys.has(focused)) {
      let ancestor: string | undefined = focused;
      while (ancestor && !visibleKeys.has(ancestor)) ancestor = index.parents.get(ancestor) ?? oldParents.get(ancestor);
      const target = ancestor ? tree.getItemInstance(ancestor) : visible[0];
      if (target) target.setFocused();
      else tree.applySubStateUpdate("focusedItem", null);
      if (ownsFocus.current) pendingFocus.current = target?.getId() ?? rootKey;
    }
  }, [index, expanded, tree]);
  // A new fallback row can mount in the render scheduled by rebuildTree.
  useLayoutEffect(() => {
    const key = pendingFocus.current;
    if (!key) return;
    const container = tree.getElement();
    const active = container?.ownerDocument.activeElement ?? null;
    if (!ownsFocus.current || !container || (active !== container.ownerDocument.body && !container.contains(active))) {
      pendingFocus.current = null;
      return;
    }
    const element = key === rootKey ? container : tree.getItemInstance(key).getElement();
    if (element) { pendingFocus.current = null; element.focus({ preventScroll: true }); }
  });

  const visible = tree.getItems().filter((item) => index.records.has(item.getId()));
  useEffect(() => {
    for (const [id, controller] of requests.current) {
      if (index.records.get(engineKey(id))?.children === true) continue;
      controller.abort();
      requests.current.delete(id);
    }
    const retired = [...results.keys()].filter((id) => index.records.get(engineKey(id))?.children !== true);
    if (retired.length) setResults((current) => {
      const remaining = new Map(current);
      for (const id of retired) remaining.delete(id);
      return remaining;
    });
    for (const item of tree.getItems()) {
      const node = index.records.get(item.getId());
      if (node?.children === true && item.isExpanded() && !results.has(node.id)) load(node.id);
    }
  }, [tree, index, expanded, results, load]);
  const branchStatus = (node: TreeNode) => {
    if (node.children === true) {
      const result = results.get(node.id);
      if (!loadChildren || result?.status === "failed") return "加载失败";
      if (!result || result.status === "loading") return "正在加载";
    }
    return (index.children.get(engineKey(node.id))?.length ?? 0) === 0 ? "暂无子项" : "";
  };
  const messages = visible.flatMap((item) => {
    if (!item.isExpanded() || !item.isFolder()) return [];
    const node = item.getItemData();
    const status = branchStatus(node);
    return status ? [{ node, status, item }] : [];
  });

  return <div className="grid min-w-0 gap-2">
    <p id={help} className="sr-only">上下方向键浏览，左右方向键展开或返回，Home 和 End 定位首尾。Enter 或空格选择当前项。</p>
    <div {...tree.getContainerProps(label)} aria-describedby={help} tabIndex={-1} data-slot="tree" className="grid min-w-0 gap-0.5"
      onFocusCapture={() => { ownsFocus.current = true; }} onBlurCapture={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) ownsFocus.current = false;
      }}>
      {visible.map((item) => {
        const node = item.getItemData();
        const open = item.isExpanded();
        const status = open && item.isFolder() ? branchStatus(node) : "";
        return <div {...item.getProps()} key={item.getKey()} data-slot="tree-item" aria-selected={value === node.id}
          aria-busy={status === "正在加载" || undefined}
          className="flex min-h-9 min-w-0 cursor-pointer items-center gap-1 rounded-md pe-2 text-ui-action hover:bg-accent aria-selected:bg-accent aria-selected:font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          style={{ paddingInlineStart: `min(${item.getItemMeta().level} * var(--ole-spacing-16), 40%)` }}
          onClick={() => { item.setFocused(); item.getElement()?.focus(); item.primaryAction(); if (item.isFolder() && !open) item.expand(); }}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
            event.preventDefault();
            if (event.repeat) return;
            item.primaryAction();
            if (item.isFolder() && !open) item.expand();
          }}>
          {item.isFolder() ? <Button type="button" size="icon-sm" variant="ghost" tabIndex={-1} aria-expanded={open}
            aria-label={`${open ? "收起" : "展开"}${node.label}`} onClick={(event) => {
              event.stopPropagation(); item.setFocused(); item.getElement()?.focus();
              if (open) item.collapse(); else item.expand();
            }}><ChevronRight aria-hidden="true" className={open ? "rotate-90" : undefined} /></Button>
            : <span aria-hidden="true" className="size-7 shrink-0" />}
          <span className="min-w-0 flex-1 wrap-anywhere">{node.label}</span>
        </div>;
      })}
    </div>
    {!nodes.length && <p className="text-ui-hint text-muted-foreground">暂无目录项</p>}
    <div role="status" aria-live="polite" className="grid min-w-0 gap-1 text-ui-hint text-muted-foreground">
      {messages.map(({ node, status, item }) => <div key={node.id} className="flex flex-wrap items-center gap-2">
        <span>{node.label} · {status}</span>
        {status === "加载失败" && loadChildren && <Button type="button" size="sm" variant="outline" aria-label={`重试读取${node.label}`}
          onClick={() => { item.setFocused(); item.getElement()?.focus(); load(node.id); }}>重试</Button>}
      </div>)}
    </div>
  </div>;
}
