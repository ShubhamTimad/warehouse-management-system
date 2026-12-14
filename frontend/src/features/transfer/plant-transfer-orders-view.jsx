import { useEffect, useMemo, useState } from "react";
import { Plus, RefreshCw, Search } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/auth-context";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/page-loader";
import { SearchableMultiSelect } from "@/components/ui/searchable-multi-select";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import {
  AdminPanel,
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import {
  AdminDataTable,
  AdminTableBodyRow,
  AdminTablePagination,
  ListActionButton,
  StatusFilterTabs,
} from "@/components/layout/list-page-ui";
import {
  MasterField,
  MasterFormGrid,
} from "@/features/admin/components/master-setup-ui";
import {
  TRANSFER_ORDERS_BASE_PATH,
  TRANSFER_ORDER_STATUS_META,
  OrderMaterialCell,
  OrderMaterialsDialog,
  TransferOrderDetailView,
  TransferOrderErrorBanner,
  TransferOrderLineRow,
  TransferOrderBulkSelection,
  blankTransferOrderLine,
  createNextTransferOrderLine,
  formatPlantLabel,
  formatTransferOrderDateTime,
  useTransferOrderSourceStock,
} from "@/features/transfer/transfer-order-shared";

export function PlantTransferOrdersView({
  activeWarehouseCode = "",
  onViewChange,
}) {
  const auth = useAuth();
  const canWrite = auth.permissions.includes("warehouse_ops.tasks.confirm");
  const [orders, setOrders] = useState([]);
  const [options, setOptions] = useState({
    plants: [],
    warehouses: [],
    storage_locations: [],
  });
  const [detail, setDetail] = useState(null);
  const [materialsModalOrder, setMaterialsModalOrder] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  async function reload() {
    setLoadingList(true);
    try {
      const rows = await api.get(
        `${TRANSFER_ORDERS_BASE_PATH}?transfer_type=PLANT&limit=500`,
        { auth: true },
      );
      setOrders(Array.isArray(rows) ? rows : []);
    } finally {
      setLoadingList(false);
    }
  }

  useEffect(() => {
    let alive = true;
    setError("");
    setLoadingList(true);
    Promise.all([
      api.get(`${TRANSFER_ORDERS_BASE_PATH}?transfer_type=PLANT&limit=500`, {
        auth: true,
      }),
      api.get(`${TRANSFER_ORDERS_BASE_PATH}/options`, { auth: true }),
    ])
      .then(([rows, opts]) => {
        if (!alive) return;
        setOrders(Array.isArray(rows) ? rows : []);
        setOptions({
          plants: Array.isArray(opts?.plants) ? opts.plants : [],
          warehouses: Array.isArray(opts?.warehouses) ? opts.warehouses : [],
          storage_locations: Array.isArray(opts?.storage_locations)
            ? opts.storage_locations
            : [],
        });
      })
      .catch((e) => {
        if (alive) setError(e.message);
      })
      .finally(() => {
        if (alive) setLoadingList(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const plantsById = useMemo(() => {
    const map = new Map();
    (options.plants || []).forEach((p) => {
      map.set(String(p.id), p);
    });
    return map;
  }, [options.plants]);

  const plantsByCode = useMemo(() => {
    const map = new Map();
    (options.plants || []).forEach((p) => {
      if (p.code) map.set(String(p.code).toUpperCase(), p);
    });
    return map;
  }, [options.plants]);

  const warehousesByCode = useMemo(() => {
    const map = new Map();
    (options.warehouses || []).forEach((w) => {
      map.set(w.warehouse_code, w);
    });
    return map;
  }, [options.warehouses]);

  function resolveOrderDestPlant(order) {
    if (!order) return null;
    if (order.destination_plant_code) {
      const byCode = plantsByCode.get(
        String(order.destination_plant_code).toUpperCase(),
      );
      if (byCode) return byCode;
      return { code: order.destination_plant_code, name: "" };
    }
    const wh = order.destination_warehouse_code
      ? warehousesByCode.get(order.destination_warehouse_code)
      : null;
    if (!wh) return null;
    return plantsById.get(String(wh.plant_id)) || null;
  }

  function resolvePlantForWarehouse(warehouseCode) {
    const wh = warehousesByCode.get(warehouseCode);
    if (!wh) return null;
    return plantsById.get(String(wh.plant_id)) || null;
  }

  const isRouteReady = Boolean(
    form?.source_plant_id &&
    form?.source_warehouse_code &&
    form?.destination_plant_id,
  );

  const activeStock = useTransferOrderSourceStock(
    Boolean(form && isRouteReady),
    form?.source_warehouse_code || "",
    form?.source_storage_location_code || "",
  );

  async function action(callback) {
    setBusy(true);
    setError("");
    try {
      await callback();
      await reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function start(existing) {
    const defaultSourceWh =
      existing?.source_warehouse_code || activeWarehouseCode || "";
    const sourceWhObj = warehousesByCode.get(defaultSourceWh);
    const destPlantObj = existing ? resolveOrderDestPlant(existing) : null;

    setForm({
      id: existing?.id,
      source_plant_id: sourceWhObj?.plant_id ? String(sourceWhObj.plant_id) : "",
      source_warehouse_code:
        existing?.source_warehouse_code ||
        (sourceWhObj?.can_source ? sourceWhObj.warehouse_code : ""),
      destination_plant_id: destPlantObj?.id ? String(destPlantObj.id) : "",
      source_storage_location_code:
        existing?.source_storage_location_codes?.join(",") || existing?.source_storage_location_code || "",
      remarks: existing?.remarks || "",
      items:
        existing?.items?.map((i) => ({
          material_code: i.material_code,
          quantity: i.quantity,
          uom: i.uom,
          source_bin_code: i.source_bin_code || "",
        })) || [blankTransferOrderLine()],
    });
    setDetail(null);
    onViewChange?.("create", "Plant Transfer Order");
  }

  function change(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function back() {
    setForm(null);
    setDetail(null);
    onViewChange?.("list", null);
  }

  async function save() {
    if (!form.source_plant_id || !form.destination_plant_id) {
      throw new Error("Select Both a Source Plant and a Destination Plant.");
    }
    if (String(form.source_plant_id) === String(form.destination_plant_id)) {
      throw new Error("Source and Destination Plant Must Be Different.");
    }
    if (form.items.some((item) => !item.source_bin_code || !item.material_code)) {
      throw new Error(
        "Select a source bin, then a material from that bin for each line.",
      );
    }
    const destPlantObj = plantsById.get(String(form.destination_plant_id));
    if (!destPlantObj?.code) {
      throw new Error("Select a Valid Destination Plant.");
    }
    const payload = {
      transfer_type: "PLANT",
      source_warehouse_code: form.source_warehouse_code,
      destination_plant_code: destPlantObj.code,
      destination_warehouse_code: null,
      source_storage_location_codes: form.source_storage_location_code.split(",").filter(Boolean),
      source_storage_location_code: form.source_storage_location_code.includes(",") ? null : form.source_storage_location_code || null,
      destination_storage_location_code: null,
      remarks: form.remarks,
      items: form.items.map((item) => ({
        material_code: item.material_code,
        quantity: item.quantity,
        uom: item.uom,
        source_bin_code: item.source_bin_code || null,
      })),
    };
    const saved = form.id
      ? await api.patch(`${TRANSFER_ORDERS_BASE_PATH}/${form.id}`, payload, {
        auth: true,
      })
      : await api.post(TRANSFER_ORDERS_BASE_PATH, payload, { auth: true });
    setForm(null);
    setDetail(saved);
    onViewChange?.("detail", saved.order_no);
  }

  const sourceWarehousesAll = useMemo(
    () => (options.warehouses || []).filter((w) => w.can_source),
    [options.warehouses],
  );

  const sourcePlantOptions = useMemo(() => {
    const allowedPlantIds = new Set(
      sourceWarehousesAll.map((w) => String(w.plant_id)),
    );
    return (options.plants || [])
      .filter((p) => allowedPlantIds.has(String(p.id)))
      .map((p) => ({
        value: String(p.id),
        label: formatPlantLabel(p),
      }));
  }, [options.plants, sourceWarehousesAll]);

  const destPlantOptions = useMemo(() => {
    return (options.plants || [])
      .filter((p) => String(p.id) !== String(form?.source_plant_id || ""))
      .map((p) => ({
        value: String(p.id),
        label: formatPlantLabel(p),
      }));
  }, [options.plants, form?.source_plant_id]);

  const filteredSourceWarehouses = useMemo(() => {
    if (!form?.source_plant_id) return [];
    return sourceWarehousesAll.filter(
      (w) => String(w.plant_id) === String(form.source_plant_id),
    );
  }, [sourceWarehousesAll, form?.source_plant_id]);

  const whChoices = (rows) =>
    rows.map((w) => ({
      value: w.warehouse_code,
      label: `${w.warehouse_code} — ${w.warehouse_name}`,
    }));

  function slChoices(warehouseCode) {
    const wh = warehousesByCode.get(warehouseCode);
    return (options.storage_locations || [])
      .filter((s) => s.warehouse_id === wh?.id)
      .map((s) => ({
        value: s.storage_location_code,
        label: s.storage_location_code,
      }));
  }

  const statusCounts = useMemo(() => {
    const counts = { ALL: orders.length };
    orders.forEach((o) => {
      counts[o.status] = (counts[o.status] || 0) + 1;
    });
    return counts;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "ALL" && o.status !== statusFilter) return false;
      if (!q) return true;
      const srcPlant = resolvePlantForWarehouse(o.source_warehouse_code);
      const dstPlant = resolveOrderDestPlant(o);
      const itemText = (o.items || [])
        .map((i) => `${i.material_code || ""} ${i.source_bin_code || ""}`)
        .join(" ");
      const haystack = [
        o.order_no,
        srcPlant?.code,
        srcPlant?.name,
        dstPlant?.code,
        dstPlant?.name,
        o.source_warehouse_code,
        o.destination_warehouse_code,
        o.status,
        o.remarks,
        itemText,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [orders, searchQuery, statusFilter, warehousesByCode, plantsById, plantsByCode]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pagedOrders = useMemo(
    () => filteredOrders.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredOrders, safePage, pageSize],
  );

  const detailSourcePlant = detail
    ? resolvePlantForWarehouse(detail.source_warehouse_code)
    : null;
  const detailDestPlant = detail ? resolveOrderDestPlant(detail) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <TransferOrderErrorBanner error={error} onDismiss={() => setError("")} />

      {form ? (
        <AdminPanel
          title={
            form.id
              ? "Edit Plant-to-Plant Transfer Order"
              : "Create Plant-to-Plant Transfer Order"
          }
          description="Select Source and Destination Plant, Warehouses, and Materials to Transfer Across Plant."
          onBack={back}
        >
          <form
            className="space-y-6 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              void action(save);
            }}
          >
            <section className="rounded-xl border border-border/80 bg-muted/20 p-4 sm:p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                    1
                  </span>
                  <h4 className="text-sm font-semibold text-black dark:text-white">
                    Plant & Warehouse Selection
                  </h4>
                </div>
                <AdminPillBadge tone="success">Plant to Plant</AdminPillBadge>
              </div>

              <MasterFormGrid className="lg:grid-cols-3">
                <MasterField label="Source Plant" required>
                  <SearchableSelect
                    value={form.source_plant_id}
                    triggerClassName="text-black dark:text-white"
                    placeholder="Select Source Plant"
                    options={sourcePlantOptions}
                    onChange={(plantId) => {
                      const matchingWhs = sourceWarehousesAll.filter(
                        (w) => String(w.plant_id) === String(plantId),
                      );
                      const autoWh =
                        matchingWhs.length === 1
                          ? matchingWhs[0].warehouse_code
                          : "";
                      const sameDestPlant =
                        String(form.destination_plant_id) === String(plantId);
                      setForm((f) => ({
                        ...f,
                        source_plant_id: plantId,
                        source_warehouse_code: autoWh,
                        source_storage_location_code: "",
                        ...(sameDestPlant ? { destination_plant_id: "" } : {}),
                        items: f.items.map((i) => ({
                          ...i,
                          source_bin_code: "",
                          material_code: "",
                          quantity: "",
                          uom: "",
                        })),
                      }));
                    }}
                  />
                </MasterField>

                <MasterField label="Source Warehouse" required>
                  <SearchableSelect
                    value={form.source_warehouse_code}
                    disabled={!form.source_plant_id}
                    triggerClassName="text-black dark:text-white"
                    placeholder={
                      form.source_plant_id
                        ? "Select source warehouse"
                        : "Select source plant first"
                    }
                    options={whChoices(filteredSourceWarehouses)}
                    onChange={(value) =>
                      setForm((f) => ({
                        ...f,
                        source_warehouse_code: value,
                        source_storage_location_code: "",
                        items: f.items.map((i) => ({
                          ...i,
                          source_bin_code: "",
                          material_code: "",
                          quantity: "",
                          uom: "",
                        })),
                      }))
                    }
                  />
                </MasterField>

                <MasterField label="Source Storage Location">
                  <SearchableMultiSelect
                    values={form.source_storage_location_code.split(",").filter(Boolean)}
                    disabled={!form.source_warehouse_code}
                    placeholder={
                      form.source_warehouse_code
                        ? "All storage locations"
                        : "Select source warehouse first"
                    }
                    options={slChoices(form.source_warehouse_code)}
                    onChange={(values) =>
                      setForm((f) => ({
                        ...f,
                        source_storage_location_code: values.join(","),
                        items: f.items.map((i) => ({
                          ...i,
                          source_bin_code: "",
                          material_code: "",
                          quantity: "",
                          uom: "",
                        })),
                      }))
                    }
                  />
                </MasterField>

                <MasterField label="Destination Plant" required>
                  <SearchableSelect
                    value={form.destination_plant_id}
                    disabled={!form.source_plant_id}
                    triggerClassName="text-black dark:text-white"
                    placeholder={
                      form.source_plant_id
                        ? "Select destination plant"
                        : "Select source plant first"
                    }
                    options={destPlantOptions}
                    onChange={(plantId) =>
                      change("destination_plant_id", plantId)
                    }
                  />
                </MasterField>

                <MasterField label="Remarks" className="lg:col-span-2">
                  <Input
                    value={form.remarks}
                    placeholder="Optional Instruction or Reference"
                    className="h-9 bg-background text-black dark:text-white"
                    onChange={(e) => change("remarks", e.target.value)}
                  />
                </MasterField>
              </MasterFormGrid>
            </section>

            <section className="rounded-xl border border-border/80 bg-muted/20 p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                    2
                  </span>
                  <h4 className="text-sm font-semibold text-black dark:text-white">
                    Materials & Transfer Quantities
                  </h4>
                  <AdminPillBadge tone="neutral">
                    {form.items.length}{" "}
                    Line
                  </AdminPillBadge>
                </div>
                {!isRouteReady ? (
                  <p className="text-xs font-medium text-muted-foreground">
                    Fill mandatory Transfer Route &amp; Details fields above to unlock
                  </p>
                ) : activeStock.error ? (
                  <p role="alert" className="text-xs font-medium text-rose-600">
                    {activeStock.error}
                  </p>
                ) : null}
              </div>

              <TransferOrderBulkSelection
                stockState={activeStock}
                items={form.items}
                onChange={items => change("items", items)}
                disabled={busy || !isRouteReady || Boolean(activeStock.error)}
              />

              <div className={`space-y-3${!isRouteReady ? " opacity-60" : ""}`}>
                {form.items.map((line, index) => (
                  <TransferOrderLineRow
                    key={index}
                    index={index}
                    line={line}
                    allLines={form.items}
                    multiSource
                    stockState={activeStock}
                    warehouseSelected={Boolean(form.source_warehouse_code)}
                    routeReady={isRouteReady}
                    canRemove={form.items.length > 1}
                    busy={busy}
                    onChange={(patch) =>
                      change(
                        "items",
                        form.items.map((item, n) =>
                          n === index ? { ...item, ...patch } : item,
                        ),
                      )
                    }
                    onRemove={() =>
                      change(
                        "items",
                        form.items.filter((_, n) => n !== index),
                      )
                    }
                  />
                ))}
              </div>
            </section>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={busy || !isRouteReady}
                onClick={() =>
                  change("items", [
                    ...form.items,
                    createNextTransferOrderLine(form.items, activeStock.rows),
                  ])
                }
                className="gap-1.5"
              >
                <Plus className="size-4" />
                Add Material
              </Button>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={back}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={busy}>
                  {busy
                    ? "Saving…"
                    : form.id
                      ? "Update Order"
                      : "Create Order"}
                </Button>
              </div>
            </div>
          </form>
        </AdminPanel>
      ) : detail ? (
        <TransferOrderDetailView
          title="Plant Transfer Order Detail"
          detail={detail}
          sourcePlant={detailSourcePlant}
          destPlant={detailDestPlant}
          canWrite={canWrite}
          busy={busy}
          onBack={back}
          onAction={action}
          onSetDetail={setDetail}
          onEdit={start}
        />
      ) : (
        <AdminDataTable
          className="min-h-[20rem] flex-1"
          contentClassName="flex min-h-0 flex-1 flex-col"
          footer={
            <AdminTablePagination
              page={safePage}
              totalPages={totalPages}
              total={filteredOrders.length}
              pageSize={pageSize}
              pageSizeOptions={[10, 20, 50, 100]}
              itemLabel="orders"
              loading={loadingList}
              onPageChange={setPage}
              onPageSizeChange={(value) => {
                setPageSize(value);
                setPage(1);
              }}
            />
          }
        >
          <StatusFilterTabs
            value={statusFilter}
            onValueChange={(next) => {
              setStatusFilter(next);
              setPage(1);
            }}
            items={[
              "ALL",
              "DRAFT",
              "RELEASED",
              "IN_PROGRESS",
              "IN_TRANSIT",
              "COMPLETED",
              "CANCELLED",
            ]
              .filter((statusKey) => statusKey === "ALL" || (statusCounts[statusKey] || 0) > 0)
              .map((statusKey) => ({
                id: statusKey,
                label:
                  statusKey === "ALL"
                    ? "All"
                    : TRANSFER_ORDER_STATUS_META[statusKey]?.label || statusKey,
                count: statusCounts[statusKey] || 0,
              }))}
          />

          <div className="flex flex-wrap items-center gap-3 px-4 py-3">
            <div className="relative min-w-[14rem] flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search Order No., Plant, Material, Bin…"
                className="h-9 bg-background pl-9 text-sm shadow-none"
              />
            </div>
            {canWrite ? (
              <Button size="sm" className="h-9 gap-1.5" onClick={() => start()}>
                <Plus className="size-4" />
                Create Order
              </Button>
            ) : null}
          </div>

          <Table>
            <TableHeader>
              <AdminTableHeaderRow>
                <AdminTableHeadCell className="w-16">Sr. No.</AdminTableHeadCell>
                <AdminTableHeadCell>Order No.</AdminTableHeadCell>
                <AdminTableHeadCell>Source Plant</AdminTableHeadCell>
                <AdminTableHeadCell>Destination Plant</AdminTableHeadCell>
                <AdminTableHeadCell>Material</AdminTableHeadCell>
                <AdminTableHeadCell>Status</AdminTableHeadCell>
                <AdminTableHeadCell>Date / Time</AdminTableHeadCell>
                <AdminTableHeadCell className="text-right">
                  Action
                </AdminTableHeadCell>
              </AdminTableHeaderRow>
            </TableHeader>
            <TableBody>
              {loadingList ? (
                <AdminTableEmptyRow colSpan={8}>
                  <PageLoader className="min-h-32" />
                </AdminTableEmptyRow>
              ) : pagedOrders.length ? (
                pagedOrders.map((o, idx) => {
                  const srcPlant = resolvePlantForWarehouse(
                    o.source_warehouse_code,
                  );
                  const dstPlant = resolveOrderDestPlant(o);
                  return (
                    <AdminTableBodyRow
                      key={o.id}
                      onClick={() =>
                        void action(async () => {
                          const row = await api.get(
                            `${TRANSFER_ORDERS_BASE_PATH}/${o.id}`,
                            { auth: true },
                          );
                          setDetail(row);
                          onViewChange?.("detail", row.order_no);
                        })
                      }
                    >
                      <AdminTableCell className="text-black dark:text-white tabular-nums">
                        {(safePage - 1) * pageSize + idx + 1}
                      </AdminTableCell>
                      <AdminTableCell className="font-semibold text-black dark:text-white whitespace-nowrap">
                        {o.order_no}
                      </AdminTableCell>
                      <AdminTableCell className="text-black dark:text-white whitespace-nowrap">
                        {formatPlantLabel(srcPlant)}
                      </AdminTableCell>
                      <AdminTableCell className="text-black dark:text-white whitespace-nowrap">
                        {formatPlantLabel(dstPlant)}
                      </AdminTableCell>
                      <AdminTableCell className="text-black dark:text-white">
                        <OrderMaterialCell
                          items={o.items}
                          onShowMore={() => setMaterialsModalOrder(o)}
                        />
                      </AdminTableCell>
                      <AdminTableCell>
                        <AdminPillBadge
                          tone={
                            TRANSFER_ORDER_STATUS_META[o.status]?.tone ||
                            "neutral"
                          }
                        >
                          {TRANSFER_ORDER_STATUS_META[o.status]?.label ||
                            o.status}
                        </AdminPillBadge>
                      </AdminTableCell>
                      <AdminTableCell className="text-black dark:text-white whitespace-nowrap">
                        {formatTransferOrderDateTime(o.created_at)}
                      </AdminTableCell>
                      <AdminTableCell className="text-right">
                        <ListActionButton
                          disabled={busy}
                          onClick={() =>
                            void action(async () => {
                              const row = await api.get(
                                `${TRANSFER_ORDERS_BASE_PATH}/${o.id}`,
                                { auth: true },
                              );
                              setDetail(row);
                              onViewChange?.("detail", row.order_no);
                            })
                          }
                        />
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  );
                })
              ) : (
                <AdminTableEmptyRow colSpan={8}>
                  {orders.length === 0
                    ? "No plant transfer orders found."
                    : "No plant transfer orders match your filters."}
                </AdminTableEmptyRow>
              )}
            </TableBody>
          </Table>
        </AdminDataTable>
      )}
      <OrderMaterialsDialog
        order={materialsModalOrder}
        onClose={() => setMaterialsModalOrder(null)}
      />
    </div>
  );
}
