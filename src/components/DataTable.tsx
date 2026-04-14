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
import { ChevronLeft, ChevronRight, Search, ArrowUpDown } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export type Column<T> = {
  key: string;
  label: string;
  sortable?: boolean;
  render?: (row: T) => React.ReactNode;
};

type DataTableProps<T> = {
  columns: Column<T>[];
  data: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  onSort?: (column: string) => void;
  sortColumn?: string;
  sortAscending?: boolean;
  isLoading?: boolean;
  onRowClick?: (row: T) => void;
  ariaLabel?: string;
};

export function DataTable<T extends Record<string, unknown>>({
  columns,
  data,
  totalCount,
  page,
  pageSize,
  onPageChange,
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search...",
  onSort,
  sortColumn,
  sortAscending,
  isLoading,
  onRowClick,
  ariaLabel = "Data table",
}: DataTableProps<T>) {
  const totalPages = Math.ceil(totalCount / pageSize);

  return (
    <div className="space-y-4 animate-fade-in">
      {onSearchChange && (
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={`Search ${searchPlaceholder.toLowerCase()}`}
            className="pl-9"
          />
        </div>
      )}

      <div className="rounded-lg border bg-card">
        <Table role="grid" aria-label={ariaLabel}>
          <TableHeader>
            <TableRow
              role="row"
              className="hover:bg-transparent"
              aria-label="Table column headers"
            >
              {columns.map((col) => (
                <TableHead
                  key={col.key}
                  role="columnheader"
                  aria-sort={
                    sortColumn === col.key
                      ? sortAscending
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                >
                  {col.sortable && onSort ? (
                    <button
                      onClick={() => onSort(col.key)}
                      className="flex items-center gap-1 hover:text-foreground transition-colors"
                      aria-label={`Sort by ${col.label}, currently ${
                        sortColumn === col.key
                          ? sortAscending
                            ? "ascending"
                            : "descending"
                          : "unsorted"
                      }`}
                    >
                      {col.label}
                      <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : (
                    col.label
                  )}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: pageSize }).map((_, i) => (
                <TableRow key={i} role="row" aria-busy="true">
                  {columns.map((col) => (
                    <TableCell key={col.key} role="cell">
                      <Skeleton className="h-5 w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : data.length === 0 ? (
              <TableRow role="row">
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center text-muted-foreground"
                  role="cell"
                  aria-live="polite"
                >
                  No records found.
                </TableCell>
              </TableRow>
            ) : (
              data.map((row, i) => (
                <TableRow
                  key={(row.id as string) ?? i}
                  role="row"
                  className={onRowClick ? "cursor-pointer" : ""}
                  onClick={() => onRowClick?.(row)}
                  onKeyPress={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      onRowClick?.(row);
                    }
                  }}
                  tabIndex={onRowClick ? 0 : -1}
                  aria-label={onRowClick ? `Click to view details` : undefined}
                >
                  {columns.map((col) => (
                    <TableCell key={col.key} role="cell">
                      {col.render
                        ? col.render(row)
                        : (row[col.key] as React.ReactNode) ?? "—"}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {totalPages > 1 && (
        <div
          className="flex items-center justify-between"
          role="region"
          aria-label="Table pagination"
        >
          <p className="text-sm text-muted-foreground">
            Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, totalCount)} of{" "}
            {totalCount}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1}
              aria-label="Go to previous page"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
            <span className="text-sm font-medium" aria-live="polite">
              Page {page} of {totalPages}
            </span>
            <Button
              aria-label="Go to next page"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
