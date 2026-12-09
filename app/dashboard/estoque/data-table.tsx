"use client";

import { useEffect, useMemo, useState } from "react";
import type { DateRange } from "@/components/ui/date-range-picker";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  X,
} from "lucide-react";
import {
  ColumnDef,
  ColumnFiltersState,
  FilterFn,
  Row,
  RowSelectionState,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { ExportMenu } from "@/components/export-menu";
import type { TableExportConfig } from "@/lib/export/table-export";

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterConfig {
  columnId: string;
  label: string;
  placeholder?: string;
  options: FilterOption[];
}

export interface TextFilterConfig {
  columnId: string;
  label: string;
  placeholder?: string;
  /** Limpa o texto digitado (ex.: OIC só aceita números e "/"). */
  sanitize?: (value: string) => string;
  inputMode?: "text" | "numeric";
}

export interface DateFilterConfig {
  columnId: string;
  placeholder?: string;
}

export const dateRangeFilterFn: FilterFn<unknown> = (
  row: Row<unknown>,
  columnId: string,
  filterValue: unknown,
) => {
  if (!filterValue || typeof filterValue !== "object") return true;
  const { from, to } = filterValue as DateRange;
  if (!from && !to) return true;

  const raw = row.getValue<string | null | undefined>(columnId);
  if (!raw) return false;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return false;

  const ts = date.getTime();
  // Quando apenas `from` ou `to` existe, tratamos como "somente esse dia",
  // não como "a partir de" ou "até". Range sempre fechado.
  const startSource = from ?? to;
  const endSource = to ?? from;

  if (startSource) {
    const startTs = new Date(startSource);
    startTs.setHours(0, 0, 0, 0);
    if (ts < startTs.getTime()) return false;
  }
  if (endSource) {
    const endTs = new Date(endSource);
    endTs.setHours(23, 59, 59, 999);
    if (ts > endTs.getTime()) return false;
  }
  return true;
};

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  filters?: FilterConfig[];
  textFilters?: TextFilterConfig[];
  dateFilter?: DateFilterConfig;
  enableRowSelection?: boolean;
  getRowId?: (row: TData, index: number) => string;
  onSelectionChange?: (selectedRows: TData[]) => void;
  /** Mostra o botão "Exportar" (TXT, CSV, PDF) com todas as linhas filtradas. */
  exportConfig?: TableExportConfig<TData>;
}

const ALL_VALUE = "__all__";

export function DataTable<TData, TValue>({
  columns,
  data,
  filters,
  textFilters,
  dateFilter,
  enableRowSelection = false,
  getRowId,
  onSelectionChange,
  exportConfig,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

  const tableColumns = useMemo<ColumnDef<TData, TValue>[]>(() => {
    if (!dateFilter) return columns;
    return columns.map((col) => {
      const colId =
        (col as { id?: string }).id ??
        (col as { accessorKey?: string }).accessorKey;
      if (colId === dateFilter.columnId) {
        return { ...col, filterFn: dateRangeFilterFn as FilterFn<TData> };
      }
      return col;
    });
  }, [columns, dateFilter]);

  const table = useReactTable({
    data,
    columns: tableColumns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    enableRowSelection,
    getRowId,
    state: { sorting, columnFilters, columnVisibility, rowSelection },
    initialState: { pagination: { pageSize: 10 } },
  });

  useEffect(() => {
    if (!onSelectionChange) return;
    onSelectionChange(table.getSelectedRowModel().rows.map((r) => r.original));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowSelection, data]);

  const dateFilterValue = dateFilter
    ? (table
        .getColumn(dateFilter.columnId)
        ?.getFilterValue() as DateRange | undefined)
    : undefined;

  const dropdownFilterCount = columnFilters.filter(
    (f) => f.id !== dateFilter?.columnId,
  ).length;

  function getTextFilterValue(columnId: string): string {
    const current = table.getColumn(columnId)?.getFilterValue();
    return typeof current === "string" ? current : "";
  }

  function handleTextFilterChange(columnId: string, value: string) {
    table.getColumn(columnId)?.setFilterValue(value || undefined);
  }

  function handleFilterChange(columnId: string, value: string) {
    if (value === ALL_VALUE) {
      table.getColumn(columnId)?.setFilterValue(undefined);
    } else {
      table.getColumn(columnId)?.setFilterValue(value);
    }
  }

  function clearDropdownFilters() {
    setColumnFilters((prev) =>
      prev.filter((f) => f.id === dateFilter?.columnId),
    );
  }

  /** Descreve os filtros ativos para o cabeçalho da exportação. */
  function describeFilters(): string[] {
    const out: string[] = [];
    for (const f of columnFilters) {
      if (dateFilter && f.id === dateFilter.columnId) {
        const { from, to } = (f.value ?? {}) as DateRange;
        const a = from ?? to;
        const b = to ?? from;
        if (!a || !b) continue;
        const fa = new Date(a).toLocaleDateString("pt-BR");
        const fb = new Date(b).toLocaleDateString("pt-BR");
        out.push(`Data: ${fa === fb ? fa : `${fa} a ${fb}`}`);
        continue;
      }
      const text = textFilters?.find((t) => t.columnId === f.id);
      if (text) {
        if (f.value) out.push(`${text.label}: ${String(f.value)}`);
        continue;
      }
      const dropdown = filters?.find((d) => d.columnId === f.id);
      if (dropdown) {
        const label =
          dropdown.options.find((o) => o.value === f.value)?.label ??
          String(f.value);
        out.push(`${dropdown.label}: ${label}`);
      }
    }
    return out;
  }

  function getFilterValue(columnId: string): string {
    const current = table.getColumn(columnId)?.getFilterValue();
    return typeof current === "string" ? current : ALL_VALUE;
  }

  return (
    <div className="space-y-4 w-full">
      {(exportConfig || dateFilter || (filters && filters.length > 0) || (textFilters && textFilters.length > 0)) && (
        <div className="flex flex-wrap items-center gap-2">
          {dateFilter && (
            <DateRangePicker
              value={dateFilterValue}
              placeholder={dateFilter.placeholder ?? "Filtrar por data"}
              onChange={(range) =>
                table
                  .getColumn(dateFilter.columnId)
                  ?.setFilterValue(range ?? undefined)
              }
            />
          )}

          {textFilters?.map((filter) => (
            <div key={filter.columnId} className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {filter.label}:
              </span>
              <Input
                className="h-8 min-w-[120px] w-auto text-sm"
                placeholder={filter.placeholder ?? `Buscar ${filter.label}...`}
                inputMode={filter.inputMode}
                value={getTextFilterValue(filter.columnId)}
                onChange={(e) =>
                  handleTextFilterChange(
                    filter.columnId,
                    filter.sanitize ? filter.sanitize(e.target.value) : e.target.value,
                  )
                }
              />
            </div>
          ))}

          {filters?.map((filter) => (
            <div key={filter.columnId} className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {filter.label}:
              </span>
              <Select
                value={getFilterValue(filter.columnId)}
                onValueChange={(value) =>
                  handleFilterChange(filter.columnId, value)
                }
              >
                <SelectTrigger className="h-8 min-w-[160px] w-auto text-sm">
                  <SelectValue placeholder={filter.placeholder ?? "Todos"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_VALUE}>
                    {filter.placeholder ?? "Todos"}
                  </SelectItem>
                  {filter.options.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}

          {dropdownFilterCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearDropdownFilters}
              className="h-8 text-muted-foreground hover:text-foreground gap-1"
            >
              <X className="h-3.5 w-3.5" />
              Limpar ({dropdownFilterCount})
            </Button>
          )}

          {exportConfig && (
            <div className="ml-auto">
              <ExportMenu
                config={exportConfig}
                getRows={() =>
                  table.getPrePaginationRowModel().rows.map((r) => r.original)
                }
                getFilters={describeFilters}
              />
            </div>
          )}
        </div>
      )}

      <div className="rounded-md border bg-card overflow-x-auto">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() ? "selected" : undefined}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={tableColumns.length}
                  className="h-24 text-center"
                >
                  Nenhum resultado encontrado.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between px-2">
        <div className="flex items-center gap-3">
          <p className="text-xs md:text-sm font-medium text-muted-foreground">
            Linhas
          </p>
          <Select
            value={`${table.getState().pagination.pageSize}`}
            onValueChange={(value) => table.setPageSize(Number(value))}
          >
            <SelectTrigger className="h-8 w-[60px] md:w-[70px]">
              <SelectValue placeholder={table.getState().pagination.pageSize} />
            </SelectTrigger>
            <SelectContent side="top">
              {[10, 20, 30, 50].map((pageSize) => (
                <SelectItem key={pageSize} value={`${pageSize}`}>
                  {pageSize}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {enableRowSelection && (
            <span className="text-xs text-muted-foreground">
              {table.getSelectedRowModel().rows.length} selecionado(s)
            </span>
          )}
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:space-x-6 lg:space-x-8">
          <div className="flex items-center justify-center text-xs md:text-sm font-medium text-muted-foreground">
            Página {table.getState().pagination.pageIndex + 1} de{" "}
            {table.getPageCount() === 0 ? 1 : table.getPageCount()}
          </div>
          <div className="flex items-center justify-center space-x-1 md:space-x-2">
            <Button
              variant="outline"
              className="hidden h-8 w-8 p-0 md:flex"
              onClick={() => table.setPageIndex(0)}
              disabled={!table.getCanPreviousPage()}
            >
              <span className="sr-only">Primeira página</span>
              <ChevronsLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              className="h-8 w-8 p-0"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              <span className="sr-only">Página anterior</span>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              className="h-8 w-8 p-0"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              <span className="sr-only">Próxima página</span>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              className="hidden h-8 w-8 p-0 md:flex"
              onClick={() => table.setPageIndex(table.getPageCount() - 1)}
              disabled={!table.getCanNextPage()}
            >
              <span className="sr-only">Última página</span>
              <ChevronsRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
