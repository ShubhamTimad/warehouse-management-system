import { AppSelect } from "@/components/ui/select";
import { useEffect, useMemo, useState } from"react";
import { useSearchParams } from"react-router-dom";
import {
  Download,
  Search,
  Warehouse as WarehouseIcon,
} from"lucide-react";
import { toast } from"sonner";
import { PageLoader } from"@/components/ui/page-loader";
import { BinStockDetailView } from"@/features/inventory/bin-stock-detail-view";
import {
  buildBinStockSummaries,
  downloadXlsx,
  downloadCsv,
  enrichBinStockLines,
  matchesBinSummarySearch,
  matchesEmptyBinSearch,
} from "@/features/inventory/stock-utils";
import {
  AdminDataTable,
  AdminTableBodyRow,
  AdminTablePagination,
} from"@/components/layout/list-page-ui";
import {
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from"@/components/layout/admin-ui";
import { Button } from"@/components/ui/button";
import { Input } from"@/components/ui/input";
import { Table, TableBody, TableHeader } from"@/components/ui/table";
import { cn } from"@/lib/utils";
import { useDetailUrlParam } from "@/hooks/use-detail-url-param";
import { inventoryService } from"@/services";
import { renderError } from"./workspace-helpers";

const compactCellClass ="py-2.5";

function ListToolbar({
  search,
  onSearchChange,
  filteredCount,
  totalCount,
  placeholder,
  onExport,
  warehouseFilter,
  onWarehouseFilterChange,
  warehouseOptions = [],
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
      <div className="flex flex-1 flex-wrap items-center gap-2.5 min-w-[16rem]">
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

        {warehouseOptions.length > 0 && (
          <div data-list-toolbar-order="0" className="flex shrink-0 items-center gap-1.5 rounded-md border border-border/60 bg-muted/40 px-2 py-1">
            <WarehouseIcon className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="text-xs font-medium text-muted-foreground">WH:</span>
            <AppSelect
              value={warehouseOptions.length === 1 ? warehouseOptions[0].code : warehouseFilter}
              onChange={(e) => onWarehouseFilterChange(e.target.value)}
              className="h-7 w-auto border-none bg-transparent text-xs font-semibold text-foreground shadow-none focus:outline-none cursor-pointer"
            >
              {warehouseOptions.length > 1 && (
                <option value="ALL">All Warehouse ({totalCount})</option>
              )}
              {warehouseOptions.map((wh) => (
                <option key={wh.code} value={wh.code}>
                  {wh.code} {wh.name ? `— ${wh.name}` : ""}
                </option>
              ))}
            </AppSelect>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3">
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
    </div>
  );
}

export function WorkspaceStockSection({
  activePage,
  activeWarehouseCode = "",
  availableWarehouses = [],
  embedded = true,
  onViewChange,
  navResetKey,
}) {
  const [searchParams] = useSearchParams();
  const binParam = searchParams.get("bin");
  const { detailId, setDetailId, clearDetailId } = useDetailUrlParam("detail");
  const [search, setSearch] = useState("");
  const [selectedBin, setSelectedBin] = useState(null);
  const [loading, setLoading] = useState(true);

  // Filter & Pagination state: default to single warehouse if only 1 assigned, else activeWarehouseCode or "ALL"
  const [selectedWarehouseFilter, setSelectedWarehouseFilter] = useState(() => {
    if (activeWarehouseCode && activeWarehouseCode !== "WH-RAW") {
      return activeWarehouseCode;
    }
    if (availableWarehouses && availableWarehouses.length === 1) {
      return availableWarehouses[0].warehouse_code || availableWarehouses[0].code || "ALL";
    }
    return "ALL";
  });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Sync selected warehouse when activeWarehouseCode or availableWarehouses change
  useEffect(() => {
    if (activeWarehouseCode && activeWarehouseCode !== "WH-RAW") {
      setSelectedWarehouseFilter(activeWarehouseCode);
      setPage(1);
    } else if (availableWarehouses && availableWarehouses.length === 1) {
      setSelectedWarehouseFilter(
        availableWarehouses[0].warehouse_code || availableWarehouses[0].code || "ALL"
      );
      setPage(1);
    }
  }, [activeWarehouseCode, availableWarehouses]);

  useEffect(() => {
    setSelectedBin(null);
    onViewChange?.("list", null);
    setPage(1);
  }, [activePage, navResetKey]);

  // Internal API state
  const [inventoryQuants, setInventoryQuants] = useState([]);
  const [emptyBins, setEmptyBins] = useState([]);
  const [labels, setLabels] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [goodsReceipts, setGoodsReceipts] = useState([]);

  async function loadStockData() {
    try {
      // List view needs quants + empty bins across all accessible warehouses.
      // Filtering by warehouse is done smoothly on the client side.
      const [quantsRes, emptyRes] = await Promise.all([
        inventoryService.getInventoryQuants({
          limit: 1000,
          only_positive: true,
        }),
        inventoryService.getEmptyBins({
          limit: 1000,
        }),
      ]);
      const quants = Array.isArray(quantsRes)
        ? quantsRes
        : Array.isArray(quantsRes?.items)
        ? quantsRes.items
        : Array.isArray(quantsRes?.data)
        ? quantsRes.data
        : [];
      const empty = Array.isArray(emptyRes)
        ? emptyRes
        : Array.isArray(emptyRes?.items)
        ? emptyRes.items
        : Array.isArray(emptyRes?.data)
        ? emptyRes.data
        : [];
      setInventoryQuants(quants);
      setEmptyBins(empty);
      setLabels([]);
      setTasks([]);
      setGoodsReceipts([]);
    } catch (err) {
      toast.error(renderError(err, "Failed to load stock data"));
    }
  }

  useEffect(() => {
    setLoading(true);
    loadStockData().finally(() => {
      setLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePage]);

  const enrichedLines = useMemo(
    () => enrichBinStockLines(inventoryQuants, labels, tasks, goodsReceipts),
    [inventoryQuants, labels, tasks, goodsReceipts],
  );
  const binSummaries = useMemo(
    () => buildBinStockSummaries(enrichedLines),
    [enrichedLines],
  );

  // Derive unique warehouses available across bins
  const warehouseOptions = useMemo(() => {
    const map = new Map();
    if (availableWarehouses && availableWarehouses.length > 0) {
      availableWarehouses.forEach((w) => {
        const code = (w.warehouse_code || w.code || "").trim().toUpperCase();
        if (code) map.set(code, { code, name: w.warehouse_name || w.name || "" });
      });
      return Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code));
    }
    binSummaries.forEach((b) => {
      const code = (b.warehouseCode || "").trim().toUpperCase();
      if (code && !map.has(code)) map.set(code, { code, name: code });
    });
    (emptyBins || []).forEach((b) => {
      const code = (b.warehouse_code || "").trim().toUpperCase();
      if (code && !map.has(code)) map.set(code, { code, name: code });
    });
    return Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code));
  }, [availableWarehouses, binSummaries, emptyBins]);

  // When only 1 warehouse is available in options, lock selectedWarehouseFilter to it
  useEffect(() => {
    if (warehouseOptions.length === 1) {
      setSelectedWarehouseFilter(warehouseOptions[0].code);
    }
  }, [warehouseOptions]);

  // Filter bin stock summaries by search and warehouse filter
  const filteredBinSummaries = useMemo(() => {
    const targetWh = (selectedWarehouseFilter || "").trim().toUpperCase();
    return binSummaries.filter((summary) => {
      if (targetWh && targetWh !== "ALL") {
        const whCode = (summary.warehouseCode || "").trim().toUpperCase();
        if (whCode !== targetWh) {
          return false;
        }
      }
      return matchesBinSummarySearch(summary, search);
    });
  }, [binSummaries, search, selectedWarehouseFilter]);

  // Filter empty bins by search and warehouse filter
  const filteredEmptyBins = useMemo(() => {
    const safeEmpty = Array.isArray(emptyBins) ? emptyBins : [];
    const targetWh = (selectedWarehouseFilter || "").trim().toUpperCase();
    return [...safeEmpty]
      .filter((bin) => {
        if (targetWh && targetWh !== "ALL") {
          const whCode = (bin.warehouse_code || "").trim().toUpperCase();
          if (whCode !== targetWh) {
            return false;
          }
        }
        return matchesEmptyBinSearch(bin, search);
      })
      .sort((left, right) => left.bin_code.localeCompare(right.bin_code));
  }, [emptyBins, search, selectedWarehouseFilter]);

  // Paginated Slices
  const paginatedBinSummaries = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredBinSummaries.slice(start, start + pageSize);
  }, [filteredBinSummaries, page, pageSize]);

  const paginatedEmptyBins = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredEmptyBins.slice(start, start + pageSize);
  }, [filteredEmptyBins, page, pageSize]);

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

  const activeView = selectedBin ?"detail" :"list";

  useEffect(() => {
    onViewChange?.(activeView, selectedBin);
  }, [activeView, onViewChange, selectedBin]);

  useEffect(() => {
    const targetBin = (detailId || binParam || "").trim().toUpperCase();
    if (targetBin) {
      if (binParam) setSearch(targetBin);
      const matched = binSummaries.find(
        (b) =>
          b.binCode.toUpperCase() === targetBin ||
          String(b.binId) === detailId,
      );
      if (matched) {
        setSelectedBin(matched);
      }
    } else {
      setSearch("");
      setSelectedBin(null);
    }
  }, [activePage, binParam, detailId, binSummaries]);

  function exportBinStock() {
    downloadXlsx(
      "bin-stock.xlsx",
      ["Bin", "Rack", "SL", "Warehouse", "Plant", "Material Code", "Material Count", "Positions"],
      filteredBinSummaries.map((summary) => [
        summary.binCode,
        summary.rackCode ?? "",
        summary.storageLocationCode ?? "",
        summary.warehouseCode,
        summary.plantCode,
        summary.materialCodeDisplay ?? "",
        String(summary.materialCount),
        String(summary.positionCount),
      ]),
      "Bin Stock",
    );
  }

  function exportEmptyBins() {
    downloadXlsx(
      "empty-bins.xlsx",
      ["Bin", "Rack", "Storage location", "Warehouse", "Plant"],
      filteredEmptyBins.map((bin) => [
        bin.bin_code,
        bin.rack_code ?? "",
        bin.storage_location_code,
        bin.warehouse_code,
        bin.plant_code,
      ]),
      "Empty Bins",
    );
  }

  if (activePage ==="stock-view" && selectedBin) {
    return (
      <BinStockDetailView
        summary={selectedBin}
        lines={selectedBinLines}
        onBack={() => {
          setSelectedBin(null);
          clearDetailId();
        }}
      />
    );
  }

  const listPanel =
    activePage ==="stock-view" ? (
      <AdminDataTable
        className="min-h-[20rem] flex-1"
        contentClassName="flex min-h-0 flex-1 flex-col"
      >
        <ListToolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          filteredCount={filteredBinSummaries.length}
          totalCount={binSummaries.length}
          placeholder="Search by Bin, Rack, SL, Warehouse, Plant, Material Code..."
          onExport={exportBinStock}
          warehouseFilter={selectedWarehouseFilter}
          onWarehouseFilterChange={(wh) => {
            setSelectedWarehouseFilter(wh);
            setPage(1);
          }}
          warehouseOptions={warehouseOptions}
        />

        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
              <AdminTableHeadCell>Bin</AdminTableHeadCell>
              <AdminTableHeadCell>Rack</AdminTableHeadCell>
              <AdminTableHeadCell>SL</AdminTableHeadCell>
              <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
              <AdminTableHeadCell>Plant</AdminTableHeadCell>
              {/* <AdminTableHeadCell>Material Code</AdminTableHeadCell> */}
              <AdminTableHeadCell className="!text-left">Bin Item</AdminTableHeadCell>
              <AdminTableHeadCell>Action</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <AdminTableEmptyRow colSpan={8}>
                <PageLoader className="min-h-32" />
              </AdminTableEmptyRow>
            ) : paginatedBinSummaries.length ? (
              paginatedBinSummaries.map((summary, idx) => (
                <AdminTableBodyRow
                  key={summary.binId}
                  interactive={false}
                  className="bin-stock-list-row"
                >
                  <AdminTableCell className={cn(compactCellClass, "w-14 font-mono text-xs text-muted-foreground")}>
                    {(page - 1) * pageSize + idx + 1}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {summary.binCode}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {summary.rackCode ??"—"}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {summary.storageLocationCode ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {summary.warehouseCode}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {summary.plantCode}
                  </AdminTableCell>
                  {/* Material column hidden.
<AdminTableCell className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}>
                    {summary.materialsList?.length > 1 ? (
                      <details className="group/materials" onClick={(event) => event.stopPropagation()}>
                        <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
                          <span>{summary.materialsList[0]}</span>
                          <span className="text-xs font-normal text-primary hover:underline">
                            <span className="group-open/materials:hidden">+{summary.materialsList.length - 1} View</span>
                            <span className="hidden group-open/materials:inline">Hide</span>
                          </span>
                        </summary>
                        <ol aria-label="Material codes" className="mt-2 max-h-[calc(4.5rem+1px)] list-inside list-decimal overflow-y-auto overscroll-contain border-t border-dashed border-border text-xs [&>li]:h-6 [&>li]:leading-6">
                          {summary.materialsList.map((code) => <li key={code}>{code}</li>)}
                        </ol>
                      </details>
                    ) : summary.materialsList?.[0] || "—"}
                  </AdminTableCell>
*/}
                  <AdminTableCell className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums")}>
                    {summary.materialCount}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      compactCellClass,"w-16",
                    )}
                  >
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      className="h-7 text-xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedBin(summary);
                        setDetailId(summary.binCode || summary.binId);
                      }}
                    >
                      Details
                    </Button>
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={8}>
                {binSummaries.length
                  ? `No matching stock bins in ${selectedWarehouseFilter ==="ALL" ?"any warehouse" : selectedWarehouseFilter}.`
                  :"No stock in bins yet."}
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>

        <AdminTablePagination
          page={page}
          pageSize={pageSize}
          total={filteredBinSummaries.length}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </AdminDataTable>
    ) : (
      <AdminDataTable
        className="min-h-[20rem] flex-1"
        contentClassName="flex min-h-0 flex-1 flex-col"
      >
        <ListToolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          filteredCount={filteredEmptyBins.length}
          totalCount={Array.isArray(emptyBins) ? emptyBins.length : 0}
          placeholder="Search by Bin, Rack, Storage Location, Warehouse, Plant..."
          onExport={exportEmptyBins}
          warehouseFilter={selectedWarehouseFilter}
          onWarehouseFilterChange={(wh) => {
            setSelectedWarehouseFilter(wh);
            setPage(1);
          }}
          warehouseOptions={warehouseOptions}
        />

        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
              <AdminTableHeadCell>Bin</AdminTableHeadCell>
              <AdminTableHeadCell>Rack</AdminTableHeadCell>
              <AdminTableHeadCell>Storage Location</AdminTableHeadCell>
              <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
              <AdminTableHeadCell>Plant</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <AdminTableEmptyRow colSpan={6}>
                <PageLoader className="min-h-32" />
              </AdminTableEmptyRow>
            ) : paginatedEmptyBins.length ? (
              paginatedEmptyBins.map((bin, idx) => (
                <AdminTableBodyRow key={bin.bin_id} interactive={false}>
                  <AdminTableCell
                    className={cn(
                      compactCellClass, "w-14 font-mono text-xs text-muted-foreground",
                    )}
                  >
                    {(page - 1) * pageSize + idx + 1}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100",
                    )}
                  >
                    {bin.bin_code}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}
                  >
                    {bin.rack_code ??"—"}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}
                  >
                    {bin.storage_location_code}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}
                  >
                    {bin.warehouse_code}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass,"text-sm font-medium text-slate-900 dark:text-slate-100")}
                  >
                    {bin.plant_code}
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={6}>
                {Array.isArray(emptyBins) && emptyBins.length
                  ? `No matching empty bins in ${selectedWarehouseFilter ==="ALL" ?"any warehouse" : selectedWarehouseFilter}.`
                  :"No empty bins available."}
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>

        <AdminTablePagination
          page={page}
          pageSize={pageSize}
          total={filteredEmptyBins.length}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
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
