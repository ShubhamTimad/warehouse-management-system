import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Download, Search } from "lucide-react";
import { BinStockDetailView } from "@/features/inventory/bin-stock-detail-view";
import {
  buildBinStockSummaries,
  downloadCsv,
  enrichBinStockLines,
  matchesBinSummarySearch,
  matchesEmptyBinSearch,
} from "@/features/inventory/stock-utils";
import {
  AdminDataTable,
  AdminTableBodyRow,
} from "@/components/layout/list-page-ui";
import {
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const compactCellClass = "py-2.5";

function formatQty(value) {
  if (Number.isInteger(value)) return value.toLocaleString();
  return value.toLocaleString(undefined, { maximumFractionDigits: 3 });
}

function ListToolbar({
  search,
  onSearchChange,
  filteredCount,
  totalCount,
  placeholder,
  onExport,
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-border/60 px-4 py-3">
      <div className="relative min-w-[14rem] flex-1">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground/70"
          aria-hidden
        />

        <Input
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={placeholder}
          className="h-9 border-border/60 bg-background pl-9 text-sm shadow-none"
        />
      </div>
      <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
        {filteredCount === totalCount
          ? `${totalCount} records`
          : `${filteredCount} / ${totalCount}`}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-9"
        onClick={onExport}
      >
        <Download className="size-4" aria-hidden />
        Export
      </Button>
    </div>
  );
}

export function WorkspaceStockSection({
  activePage,
  emptyBins,
  inventoryQuants,
  labels,
  tasks,
  embedded = true,
  onViewChange,
}) {
  const [search, setSearch] = useState("");
  const [selectedBin, setSelectedBin] = useState(null);

  const enrichedLines = useMemo(
    () => enrichBinStockLines(inventoryQuants, labels, tasks),
    [inventoryQuants, labels, tasks],
  );
  const binSummaries = useMemo(
    () => buildBinStockSummaries(enrichedLines),
    [enrichedLines],
  );

  const filteredBinSummaries = useMemo(
    () =>
      binSummaries.filter((summary) =>
        matchesBinSummarySearch(summary, search),
      ),
    [binSummaries, search],
  );

  const filteredEmptyBins = useMemo(
    () =>
      [...emptyBins]
        .filter((bin) => matchesEmptyBinSearch(bin, search))
        .sort((left, right) => left.bin_code.localeCompare(right.bin_code)),
    [emptyBins, search],
  );

  const selectedBinLines = useMemo(() => {
    if (!selectedBin) {
      return [];
    }
    return enrichedLines
      .filter(
        (line) =>
          (line.bin_id ?? line.bin_code ?? line.id) === selectedBin.binId,
      )
      .sort((left, right) =>
        left.material_code.localeCompare(right.material_code),
      );
  }, [enrichedLines, selectedBin]);

  const activeView = selectedBin ? "detail" : "list";

  useEffect(() => {
    onViewChange?.(activeView, selectedBin);
  }, [activeView, onViewChange, selectedBin]);

  useEffect(() => {
    setSearch("");
    setSelectedBin(null);
  }, [activePage]);

  function exportBinStock() {
    downloadCsv(
      "bin-stock.csv",
      [
        "Bin",
        "Warehouse",
        "Plant",
        "Storage type",
        "Materials",
        "Positions",
        "Total qty",
      ],
      filteredBinSummaries.map((summary) => [
        summary.binCode,
        summary.warehouseCode,
        summary.plantCode,
        summary.storageTypeCode ?? "",
        String(summary.materialCount),
        String(summary.positionCount),
        String(summary.totalAvailableQty),
      ]),
    );
  }

  function exportEmptyBins() {
    downloadCsv(
      "empty-bins.csv",
      [
        "Bin",
        "Bin name",
        "Warehouse",
        "Plant",
        "Storage type",
        "Storage location",
      ],
      filteredEmptyBins.map((bin) => [
        bin.bin_code,
        bin.bin_name,
        bin.warehouse_code,
        bin.plant_code,
        bin.storage_type_code,
        bin.storage_location_code,
      ]),
    );
  }

  if (activePage === "stock-view" && selectedBin) {
    return (
      <BinStockDetailView
        summary={selectedBin}
        lines={selectedBinLines}
        onBack={() => setSelectedBin(null)}
      />
    );
  }

  const listPanel =
    activePage === "stock-view" ? (
      <AdminDataTable
        className="min-h-[20rem] flex-1"
        contentClassName="flex min-h-0 flex-1 flex-col"
      >
        <ListToolbar
          search={search}
          onSearchChange={setSearch}
          filteredCount={filteredBinSummaries.length}
          totalCount={binSummaries.length}
          placeholder="Search bin, warehouse, plant, or storage type"
          onExport={exportBinStock}
        />

        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell>Bin</AdminTableHeadCell>
              <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
              <AdminTableHeadCell>Plant</AdminTableHeadCell>
              <AdminTableHeadCell>Storage type</AdminTableHeadCell>
              <AdminTableHeadCell className="text-right">
                Materials
              </AdminTableHeadCell>
              <AdminTableHeadCell className="text-right">
                Total qty
              </AdminTableHeadCell>
              <AdminTableHeadCell className="w-10">
                <span className="sr-only">Open</span>
              </AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {filteredBinSummaries.length ? (
              filteredBinSummaries.map((summary) => (
                <AdminTableBodyRow
                  key={summary.binId}
                  onClick={() => setSelectedBin(summary)}
                >
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      "font-mono text-sm font-semibold",
                    )}
                  >
                    {summary.binCode}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, "font-medium")}
                  >
                    {summary.warehouseCode}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, "text-muted-foreground")}
                  >
                    {summary.plantCode}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, "text-muted-foreground")}
                  >
                    {summary.storageTypeCode ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, "text-right tabular-nums")}
                  >
                    {summary.materialCount}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      "text-right tabular-nums font-semibold",
                    )}
                  >
                    {formatQty(summary.totalAvailableQty)}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      "w-10 text-muted-foreground/50",
                    )}
                  >
                    <ChevronRight className="ml-auto size-4" aria-hidden />
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={7}>
                {binSummaries.length
                  ? "No matching bins."
                  : "No stock in bins yet."}
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminDataTable>
    ) : (
      <AdminDataTable
        className="min-h-[20rem] flex-1"
        contentClassName="flex min-h-0 flex-1 flex-col"
      >
        <ListToolbar
          search={search}
          onSearchChange={setSearch}
          filteredCount={filteredEmptyBins.length}
          totalCount={emptyBins.length}
          placeholder="Search bin, warehouse, plant, or storage location"
          onExport={exportEmptyBins}
        />

        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell>Bin</AdminTableHeadCell>
              <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
              <AdminTableHeadCell>Plant</AdminTableHeadCell>
              <AdminTableHeadCell>Storage type</AdminTableHeadCell>
              <AdminTableHeadCell>Storage location</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {filteredEmptyBins.length ? (
              filteredEmptyBins.map((bin) => (
                <AdminTableBodyRow key={bin.bin_id} interactive={false}>
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      "font-mono text-sm font-semibold",
                    )}
                  >
                    {bin.bin_code}
                    <div className="truncate text-xs font-normal text-muted-foreground">
                      {bin.bin_name}
                    </div>
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, "font-medium")}
                  >
                    {bin.warehouse_code}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, "text-muted-foreground")}
                  >
                    {bin.plant_code}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, "text-muted-foreground")}
                  >
                    {bin.storage_type_code}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, "text-muted-foreground")}
                  >
                    {bin.storage_location_code}
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={5}>
                {emptyBins.length
                  ? "No matching empty bins."
                  : "No empty bins available."}
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
      </AdminDataTable>
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {embedded ? (
        listPanel
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">{listPanel}</div>
      )}
    </div>
  );
}
