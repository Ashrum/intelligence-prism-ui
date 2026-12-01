import {
  flexRender, getCoreRowModel, useReactTable,
  type CellContext, type Column, type Header, type HeaderContext, type Row,
  type Table as TanStackTable, type TableOptions,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useCallback, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { cn } from "./cn.js";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./coss/table.js";

export {
  createColumnHelper, flexRender, getCoreRowModel, useReactTable,
  type CellContext, type ColumnDef, type HeaderContext, type Row, type Table as TanStackTable,
} from "@tanstack/react-table";

export function useDataTable<TData>(options: Omit<TableOptions<TData>, "getCoreRowModel">): TanStackTable<TData> {
  // Host pagination and selection must survive replacement of the supplied data slice.
  return useReactTable({ autoResetPageIndex: false, ...options, getCoreRowModel: getCoreRowModel() });
}

type DataAttributes = { [name: `data-${string}`]: string | number | boolean | undefined };
type RowProps = Omit<ComponentProps<"tr">, "children" | "key"> & DataAttributes;

export type DataTableProps<TData> = {
  table: TanStackTable<TData>;
  colgroup?: ReactNode;
  tableClassName?: string;
  "aria-label"?: string;
  /** Render explicit TanStack widths and pinning offsets. The default keeps the host's table layout. */
  columnLayout?: "fixed";
  /** Measured row window; use a stable getRowId when filtering, editing or reordering. All sizes are CSS pixels. */
  virtualRows?: { height: number; estimateSize: number; overscan?: number };
  getHeaderClassName?: (context: HeaderContext<TData, unknown>) => string | undefined;
  getCellClassName?: (context: CellContext<TData, unknown>) => string | undefined;
  getCellProps?: (context: CellContext<TData, unknown>) => Omit<ComponentProps<"td">, "children" | "className" | "key"> & DataAttributes;
  getRowProps?: (row: Row<TData>) => RowProps;
};

function pinnedStyle<TData>(column: Column<TData>, side = column.getIsPinned()): CSSProperties | undefined {
  if (!side) return;
  return {
    position: "sticky", [side]: side === "left" ? column.getStart("left") : column.getAfter("right"),
    zIndex: "var(--ole-z-index-sticky)", backgroundColor: "var(--ole-surface-layer-1)",
  };
}

function pinnedHeaderStyle<TData>(header: Header<TData, unknown>) {
  const leaves = header.getLeafHeaders().filter((part) => !part.subHeaders.length);
  const side = leaves[0]?.column.getIsPinned();
  if (!side || !leaves.every((part) => part.column.getIsPinned() === side)) return;
  return pinnedStyle((side === "left" ? leaves[0]! : leaves.at(-1)!).column, side);
}

function VirtualSpacer({ height, columns }: { height: number; columns: number }) {
  if (height <= 0) return null;
  return <tr aria-hidden="true" style={{ border: 0 }}><td colSpan={columns} style={{ height, padding: 0, border: 0 }} /></tr>;
}

function MeasuredRow({ measure, ref, ...props }: ComponentProps<typeof TableRow> & { measure: (element: HTMLTableRowElement | null) => void }) {
  const attach = useCallback((element: HTMLTableRowElement | null) => {
    measure(element);
    if (typeof ref === "function") return ref(element);
    if (ref) ref.current = element;
  }, [measure, ref]);
  return <TableRow {...props} ref={attach} />;
}

export function DataTable<TData>({
  table, colgroup, tableClassName, "aria-label": ariaLabel, columnLayout, virtualRows,
  getHeaderClassName, getCellClassName, getCellProps, getRowProps,
}: DataTableProps<TData>) {
  const scroll = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLTableSectionElement>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const rows = table.getRowModel().rows;
  const groups = table.getHeaderGroups();
  const keyAt = useCallback((index: number) => rows[index]!.id, [rows]);
  const virtual = !!virtualRows;
  useLayoutEffect(() => {
    const element = head.current;
    if (!virtual || !element) return;
    const measure = () => setHeaderHeight(element.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [virtual]);
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLTableRowElement>({
    enabled: virtual, count: rows.length, getScrollElement: () => scroll.current, getItemKey: keyAt,
    estimateSize: () => virtualRows?.estimateSize ?? 40, overscan: virtualRows?.overscan ?? 4,
    scrollMargin: headerHeight, initialRect: { width: 0, height: virtualRows?.height ?? 0 },
  });
  const visible = virtual ? virtualizer.getVirtualItems() : [];
  // Each pinning group follows the pin order, which can differ from declaration order.
  const columns = columnLayout ? [...table.getLeftLeafColumns(), ...table.getCenterLeafColumns(), ...table.getRightLeafColumns()]
    .filter((column) => column.getIsVisible()) : [];

  function cells(row: Row<TData>) {
    return row.getVisibleCells().map((cell) => {
      const context = cell.getContext();
      const props = getCellProps?.(context);
      const sticky = columnLayout && pinnedStyle(cell.column);
      return <TableCell key={cell.id} className={cn("h-(--ole-table-row-height) py-1", getCellClassName?.(context))}
        {...props} style={sticky ? { ...props?.style, ...sticky } : props?.style}>
        {flexRender(cell.column.columnDef.cell, context)}
      </TableCell>;
    });
  }

  const columnCount = Math.max(1, table.getVisibleLeafColumns().length);
  return (
    <Table className={cn("tabular-nums", tableClassName)} aria-label={ariaLabel}
      aria-rowcount={virtual ? groups.length + rows.length : undefined}
      style={columnLayout ? { tableLayout: "fixed", width: table.getTotalSize() } : undefined}
      render={<div ref={scroll} style={virtualRows ? { maxHeight: virtualRows.height, overflow: "auto" } : undefined}
        className={cn("min-w-0 max-w-full focus-visible:outline-[length:var(--ole-border-focus-ring-width)] focus-visible:-outline-offset-2 focus-visible:outline-ring", columnLayout && "isolate")}
        role={ariaLabel ? "region" : undefined} aria-label={ariaLabel ? `${ariaLabel} scroll area` : undefined} tabIndex={0} />}>
      {colgroup ?? (columnLayout && <colgroup>{columns.map((column) => <col key={column.id} style={{ width: column.getSize() }} />)}</colgroup>)}
      <TableHeader ref={head}>
        {groups.map((group, groupIndex) => (
          <TableRow key={group.id} aria-rowindex={virtual ? groupIndex + 1 : undefined}>
            {group.headers.map((header) => {
              const context = header.getContext();
              return <TableHead key={header.id} colSpan={header.colSpan} style={columnLayout && pinnedHeaderStyle(header)}
                scope={header.isPlaceholder ? undefined : header.subHeaders.length ? "colgroup" : "col"}
                className={cn("h-(--ole-table-row-height)", getHeaderClassName?.(context))}>
                {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, context)}
              </TableHead>;
            })}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {virtual ? <>
          <VirtualSpacer height={(visible[0]?.start ?? headerHeight) - headerHeight} columns={columnCount} />
          {visible.map(({ index }) => {
            const row = rows[index]!;
            return <MeasuredRow key={row.id} {...getRowProps?.(row)} measure={virtualizer.measureElement}
              data-index={index} aria-rowindex={groups.length + index + 1}>{cells(row)}</MeasuredRow>;
          })}
          <VirtualSpacer height={virtualizer.getTotalSize() - ((visible.at(-1)?.end ?? headerHeight) - headerHeight)} columns={columnCount} />
        </> : rows.map((row) => <TableRow key={row.id} {...getRowProps?.(row)}>{cells(row)}</TableRow>)}
      </TableBody>
    </Table>
  );
}
