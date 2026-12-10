import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Filter,
  Package,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Warehouse,
} from "lucide-react";
import { toast } from "sonner";
import { PageLoader } from "@/components/ui/page-loader";
import { AdminTablePagination } from "@/components/layout/list-page-ui";
import { useAuth } from "@/context/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { renderError } from "@/pages/workspace/workspace-helpers";
import { formatDate } from "@/pages/workspace/workspace-shared";

const STATUS_FILTERS = [
  { key: "ALL", label: "All" },
  { key: "DRAFT", label: "Draft" },
  { key: "COUNTING", label: "Counting" },
  { key: "RECOUNT_REQUIRED", label: "Recount" },
  { key: "PENDING_APPROVAL", label: "Pending Approval" },
  { key: "APPROVED", label: "Approved" },
  { key: "COMPLETED", label: "Completed" },
  { key: "CANCELLED", label: "Cancelled" },
];

function getStatusBadgeClass(status) {
  switch (status) {
    case "DRAFT":
      return "bg-slate-100 text-slate-700 border-slate-300";
    case "COUNTING":
      return "bg-blue-100 text-blue-800 border-blue-300";
    case "RECOUNT_REQUIRED":
      return "bg-amber-100 text-amber-800 border-amber-300 animate-pulse";
    case "PENDING_APPROVAL":
      return "bg-purple-100 text-purple-800 border-purple-300";
    case "APPROVED":
      return "bg-teal-100 text-teal-800 border-teal-300";
    case "POSTED":
    case "COMPLETED":
      return "bg-emerald-100 text-emerald-800 border-emerald-300";
    case "CANCELLED":
      return "bg-rose-100 text-rose-800 border-rose-300";
    default:
      return "bg-slate-100 text-slate-700 border-slate-300";
  }
}

export function PhysicalInventoryList({
  onSelectDocument,
}) {
  const auth = useAuth();
  const permissions = auth.permissions || [];
  const isSuperuser = auth.user?.is_superuser;

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter]);

  // Create Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [plants, setPlants] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [selectedPlantId, setSelectedPlantId] = useState("");
  const [selectedWarehouseId, setSelectedWarehouseId] = useState("");
  const [countDueDate, setCountDueDate] = useState("");
  const [freezeBookQty, setFreezeBookQty] = useState(true);
  const [createRemarks, setCreateRemarks] = useState("");

  const canCreate =
    isSuperuser ||
    permissions.includes("warehouse_ops.physical_inventory.count") ||
    permissions.includes("warehouse_ops.physical_inventory.create");

  async function loadDocuments() {
    setLoading(true);
    try {
      const response = await api.get(
        `/warehouse/physical-inventory/documents?limit=200`,
        { auth: true }
      );
      setDocuments(Array.isArray(response) ? response : []);
    } catch (err) {
      toast.error(renderError(err, "Failed to load physical inventory documents"));
    } finally {
      setLoading(false);
    }
  }

  async function loadOptions() {
    try {
      const opts = await api.get("/warehouse/goods-receipts/form-options", { auth: true });
      if (opts?.plants && Array.isArray(opts.plants)) {
        setPlants(opts.plants);
        if (opts.plants.length > 0) {
          setSelectedPlantId((prev) => prev || String(opts.plants[0].id));
        }
      }
      if (opts?.warehouses && Array.isArray(opts.warehouses)) {
        setWarehouses(opts.warehouses);
      }
    } catch (err) {
      console.warn("Failed to load options:", err);
    }
  }

  useEffect(() => {
    void loadDocuments();
    void loadOptions();
  }, []);

  useEffect(() => {
    if (isCreateModalOpen) {
      void loadOptions();
    }
  }, [isCreateModalOpen]);

  const filteredWarehouses = useMemo(() => {
    if (!selectedPlantId) return warehouses;
    return warehouses.filter((w) => String(w.plant_id) === String(selectedPlantId));
  }, [warehouses, selectedPlantId]);

  useEffect(() => {
    if (filteredWarehouses.length > 0) {
      setSelectedWarehouseId(String(filteredWarehouses[0].id));
    } else {
      setSelectedWarehouseId("");
    }
  }, [filteredWarehouses]);

  async function handleCreateDocument(e) {
    e.preventDefault();
    if (!selectedPlantId || !selectedWarehouseId) {
      toast.error("Please select a Plant and Warehouse.");
      return;
    }
    setCreating(true);
    try {
      const newDoc = await api.post(
        "/warehouse/physical-inventory/documents",
        {
          plant_id: Number(selectedPlantId),
          warehouse_id: selectedWarehouseId,
          freeze_book_qty: freezeBookQty,
          count_due_date: countDueDate || undefined,
          remarks: createRemarks || undefined,
        },
        { auth: true }
      );
      toast.success(`Created Physical Inventory document ${newDoc.pi_no}`);
      setIsCreateModalOpen(false);
      await loadDocuments();
      onSelectDocument?.(newDoc);
    } catch (err) {
      toast.error(renderError(err, "Failed to create physical inventory"));
    } finally {
      setCreating(false);
    }
  }

  const filteredDocs = useMemo(() => {
    return documents.filter((doc) => {
      if (statusFilter !== "ALL" && doc.status !== statusFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchNo = doc.pi_no?.toLowerCase().includes(q);
        const matchWh = (doc.warehouse_name || doc.warehouse_code || "")
          .toLowerCase()
          .includes(q);
        return matchNo || matchWh;
      }
      return true;
    });
  }, [documents, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredDocs.length / pageSize));
  const paginatedDocs = useMemo(() => {
    return filteredDocs.slice((page - 1) * pageSize, page * pageSize);
  }, [filteredDocs, page, pageSize]);

  return (
    <div className="space-y-6">
      {/* Actions Bar */}
      <div className="flex items-center justify-end gap-2.5">
        <Button variant="outline" size="sm" onClick={loadDocuments} className="gap-1.5 text-xs">
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
        {canCreate ? (
          <Button
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-blue-600 hover:bg-blue-700 font-semibold gap-1.5 text-xs shadow-xs"
          >
            <Plus className="size-4" />
            Create 
          </Button>
        ) : null}
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-muted/20 px-4 py-2 rounded-xl">
        <div className="flex items-center gap-1 overflow-x-auto">
          {STATUS_FILTERS.map((tab) => {
            const isActive = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={cn(
                  "inline-flex items-center rounded-md px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  isActive
                    ? "bg-background text-foreground shadow-sm border border-border/80"
                    : "text-muted-foreground hover:bg-background/50 hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Inventory No, Warehouse, Date, Status..."
            className="pl-9 h-9 text-xs bg-background"
          />
        </div>
      </div>

      {/* Documents Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-black tracking-wider">
              <tr>
                <th className="px-4 py-3 text-black w-14">Sr. No.</th>
                <th className="px-5 py-3 text-black">Inventory No</th>
                <th className="px-4 py-3 text-black">Warehouse</th>
                <th className="px-4 py-3 text-black">Date</th>
                <th className="px-4 py-3 text-center text-black">Items</th>
                <th className="px-4 py-3 text-center text-black">Differences</th>
                <th className="px-4 py-3 text-center text-black">Status</th>
                <th className="px-4 py-3 text-right text-black">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-sans">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center">
                    <PageLoader className="min-h-32" />
                  </td>
                </tr>
              ) : filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-12 text-center text-slate-400">
                    <Package className="size-10 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-700">No physical inventory documents found</p>
                    <p className="text-xs text-slate-400 mt-1">Create a new inventory count session to begin physical counting.</p>
                  </td>
                </tr>
              ) : (
                paginatedDocs.map((doc, idx) => {
                  return (
                    <tr
                      key={doc.id}
                      className="hover:bg-slate-50/50 transition-colors group"
                    >
                      <td className="px-4 py-3.5 w-14 font-mono text-xs text-slate-500">
                        {(page - 1) * pageSize + idx + 1}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-mono font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                          {doc.pi_no}
                        </div>
                        {doc.created_by_name ? (
                          <div className="text-[11px] text-slate-400">By: {doc.created_by_name}</div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-800">{doc.warehouse_name || doc.warehouse_code}</div>
                        <div className="text-xs text-slate-400">Plant: {doc.plant_code}</div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 ">
                        {formatDate(doc.created_at)}
                      </td>
                      <td className="px-4 py-3.5 text-center font-semibold text-slate-800">
                        {doc.counted_item_count} / {doc.item_count}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {doc.difference_item_count > 0 ? (
                          <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-xs font-bold text-amber-700">
                            {doc.difference_item_count} Variances
                          </span>
                        ) : doc.counted_item_count > 0 ? (
                          <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                            0 Differences
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider ${getStatusBadgeClass(doc.status)}`}>
                          {doc.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          className="h-7 text-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectDocument?.(doc);
                          }}
                        >
                          Details
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          {!loading && filteredDocs.length > 0 ? (
            <AdminTablePagination
              page={page}
              totalPages={totalPages}
              total={filteredDocs.length}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          ) : null}
        </div>
      </div>

      {/* Create Physical Inventory Dialog */}
      {isCreateModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">Create Physical Inventory</h3>
            {/* <p className="text-xs text-slate-500 mt-0.5 mb-4">
              Initialize a physical inventory count session. The live system stock will be frozen into a permanent snapshot
              when counting starts.
            </p> */}

            <form onSubmit={handleCreateDocument} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Plant</label>
                <select
                  value={selectedPlantId}
                  onChange={(e) => setSelectedPlantId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 p-2 text-sm bg-white"
                  required
                >
                  <option value="">-- Select Plant --</option>
                  {plants.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Warehouse</label>
                <select
                  value={selectedWarehouseId}
                  onChange={(e) => setSelectedWarehouseId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 p-2 text-sm bg-white"
                  required
                  disabled={!selectedPlantId || filteredWarehouses.length === 0}
                >
                  <option value="">
                    {!selectedPlantId
                      ? "-- Select a Plant first --"
                      : filteredWarehouses.length === 0
                      ? "-- No warehouses for this plant --"
                      : "-- Select Warehouse --"}
                  </option>
                  {filteredWarehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.warehouse_code} — {w.warehouse_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Count Due Date (Optional)</label>
                <Input
                  type="date"
                  value={countDueDate}
                  onChange={(e) => setCountDueDate(e.target.value)}
                  className="h-10 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks (Optional)</label>
                <Input
                  value={createRemarks}
                  onChange={(e) => setCreateRemarks(e.target.value)}
                  placeholder="e.g. Annual physical count for Q3"
                  className="h-10 text-sm"
                />
              </div>

              <div className="flex items-center gap-2 rounded-lg bg-blue-50/60 p-3 border border-blue-100 text-xs text-blue-800">
                <input
                  type="checkbox"
                  id="freezeSnapshot"
                  checked={freezeBookQty}
                  onChange={(e) => setFreezeBookQty(e.target.checked)}
                  className="size-4 rounded text-blue-600"
                />
                <label htmlFor="freezeSnapshot" className="cursor-pointer font-medium">
                  Freeze live stock snapshot (never overwrite snapshot quantity with subsequent live movements)
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <Button variant="outline" type="button" onClick={() => setIsCreateModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={creating} className="bg-blue-600 hover:bg-blue-700 font-semibold">
                  {creating ? <RefreshCw className="size-4 animate-spin mr-1" /> : null}
                  Create PI
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
