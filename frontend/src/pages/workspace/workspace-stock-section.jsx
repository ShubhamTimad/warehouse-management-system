import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronRight, Download, Search } from "lucide-react";
import { toast } from "sonner";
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
import { inventoryService, labelService } from "@/services";
import { api } from "@/lib/api";
import { renderError } from "./workspace-helpers";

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
  embedded = true,
  onViewChange,
  navResetKey,
}) {
  const [searchParams] = useSearchParams();
  const binParam = searchParams.get("bin");
  const [search, setSearch] = useState("");
  const [selectedBin, setSelectedBin] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSelectedBin(null);
    onViewChange?.("list", null);
  }, [activePage, navResetKey]);

  // Internal API state
  const [inventoryQuants, setInventoryQuants] = useState([]);
  const [emptyBins, setEmptyBins] = useState([]);
  const [labels, setLabels] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [goodsReceipts, setGoodsReceipts] = useState([]);

  async function loadStockData() {
    try {
      const [quants, empty, labelRows, taskRows, grRows] = await Promise.all([
        inventoryService.getInventoryQuants(200),
        inventoryService.getEmptyBins(200),
        labelService.getLabelHistory(500),
        api.get("/warehouse/tasks?limit=500", { auth: true }),
        api.get("/warehouse/goods-receipts?limit=500", { auth: true }).catch(() => []),
      ]);
      setInventoryQuants(quants);
      setEmptyBins(empty);
      setLabels(labelRows);
      setTasks(taskRows);
      setGoodsReceipts(Array.isArray(grRows) ? grRows : grRows?.items ?? []);
    } catch (err) {
      toast.error(renderError(err, "Failed to load stock data"));
    }
  }

  useEffect(() => {
    setLoading(true);
    loadStockData().finally(() => {
      setLoading(false);
    });
  }, [activePage]);

  const enrichedLines = useMemo(
    () => enrichBinStockLines(inventoryQuants, labels, tasks, goodsReceipts),
    [inventoryQuants, labels, tasks, goodsReceipts],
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
    () => {
      const safeEmpty = Array.isArray(emptyBins) ? emptyBins : [];
      return [...safeEmpty]
        .filter((bin) => matchesEmptyBinSearch(bin, search))
        .sort((left, right) => left.bin_code.localeCompare(right.bin_code));
    },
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
    if (binParam) {
      const cleanBin = binParam.trim().toUpperCase();
      setSearch(cleanBin);
      const matched = binSummaries.find(
        (b) => b.binCode.toUpperCase() === cleanBin,
      );
      if (matched) {
        setSelectedBin(matched);
      }
    } else {
      setSearch("");
      setSelectedBin(null);
    }
  }, [activePage, binParam, binSummaries]);

  function exportBinStock() {
    downloadCsv(
      "bin-stock.csv",
      [
        "Bin",
        "Warehouse",
        "Plant",
        "Material",
        "Material Count",
        "Positions",
        "Total qty",
      ],
      filteredBinSummaries.map((summary) => [
        summary.binCode,
        summary.warehouseCode,
        summary.plantCode,
        summary.materialCodeDisplay ?? "",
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
        "Storage location",
      ],
      filteredEmptyBins.map((bin) => [
        bin.bin_code,
        bin.bin_name,
        bin.warehouse_code,
        bin.plant_code,
        bin.storage_location_code,
      ]),
    );
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="text-muted-copy animate-pulse">Loading stock data...</div>
      </div>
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
          placeholder="Search bin, warehouse, plant, or material"
          onExport={exportBinStock}
        />

        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell>Bin</AdminTableHeadCell>
              <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
              <AdminTableHeadCell>Plant</AdminTableHeadCell>
              <AdminTableHeadCell></AdminTableHeadCell>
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
                      "font-mono text-sm font-normal text-foreground",
                    )}
                  >
                    {summary.binCode}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, "font-normal")}
                  >
                    {summary.warehouseCode}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, "font-normal text-foreground")}
                  >
                    {summary.plantCode}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, "font-mono text-xs font-normal text-foreground/80")}
                  >
                    {summary.materialCodeDisplay ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, "text-right tabular-nums")}
                  >
                    {summary.materialCount}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      "text-right tabular-nums font-normal text-foreground",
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
          totalCount={Array.isArray(emptyBins) ? emptyBins.length : 0}
          placeholder="Search bin, warehouse, plant, or storage location"
          onExport={exportEmptyBins}
        />

        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell className="w-[32%]">Bin</AdminTableHeadCell>
              <AdminTableHeadCell className="w-[22%]">Warehouse</AdminTableHeadCell>
              <AdminTableHeadCell className="w-[22%]">Plant</AdminTableHeadCell>
              <AdminTableHeadCell className="w-[24%]">Storage location</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {filteredEmptyBins.length ? (
              filteredEmptyBins.map((bin) => (
                <AdminTableBodyRow key={bin.bin_id} interactive={false}>
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      "font-mono text-sm font-normal text-foreground",
                    )}
                  >
                    {bin.bin_code}
                    <div className="truncate text-xs font-medium text-slate-500">
                      {bin.bin_name}
                    </div>
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, "font-medium text-slate-800")}
                  >
                    {bin.warehouse_code}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, "font-medium text-slate-800")}
                  >
                    {bin.plant_code}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, "font-medium text-slate-800")}
                  >
                    {bin.storage_location_code}
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={4}>
                {Array.isArray(emptyBins) && emptyBins.length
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
