import { groupTransferOrderLines, validateUniqueTransferMaterials, validateSingleTransferSourceBin } from "./transfer-selection";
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
  TRANSFER_ORDER_TYPES,
  TRANSFER_ORDER_TYPE_TONES,
  OrderMaterialCell,
  OrderMaterialsDialog,
  TransferOrderDetailView,
  TransferOrderErrorBanner,
  TransferOrderLineRow,
  TransferOrderBinGroups,
  blankTransferOrderLine,
  createNextTransferOrderLine,
  formatPlantLabel,
  formatTransferOrderDateTime,
  useTransferOrderSourceStock,
} from "@/features/transfer/transfer-order-shared";

const PAGE_TYPES = {
  "bin-transfer": "BIN",
  "storage-location-transfer": "STORAGE_LOCATION",
  "warehouse-transfer": "WAREHOUSE",
  "plant-transfer": "PLANT",
};

const PAGE_TITLES = {
  BIN: {
    list: "Bin-to-Bin Transfer Orders",
    create: "Create Bin-to-Bin Transfer Order",
    edit: "Edit Bin-to-Bin Transfer Order",
    description:
      "Select a warehouse and storage location to transfer stock between bins.",
    breadcrumb: "Bin Transfer Order",
  },
  STORAGE_LOCATION: {
    list: "SL-to-SL Transfer Orders",
    create: "Create SL-to-SL Transfer Order",
    edit: "Edit SL-to-SL Transfer Order",
    description:
      "Move stock between storage locations within the same warehouse.",
    breadcrumb: "SLoc Transfer Order",
  },
  WAREHOUSE: {
    list: "WH-to-WH Transfer Orders",
    create: "Create WH-to-WH Transfer Order",
    edit: "Edit WH-to-WH Transfer Order",
    description:
      "Plan stock transfers between warehouses within the same plant.",
    breadcrumb: "WH Transfer Order",
  },
  ALL: {
    list: "Transfer Orders",
    create: "Create Transfer Order",
    edit: "Edit Transfer Order",
    description:
      "Create transfer orders across bins, storage locations, warehouses, and plants.",
    breadcrumb: "Transfer Order",
  },
};

export function TransferOrdersView({
  activePage,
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
    bins: [],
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

  const selectedType = PAGE_TYPES[activePage];
  const pageMeta = PAGE_TITLES[selectedType || "ALL"];

  async function reload() {
    setLoadingList(true);
    try {
      const query = selectedType
        ? `?transfer_type=${selectedType}&limit=500`
        : "?limit=500";
      const rows = await api.get(TRANSFER_ORDERS_BASE_PATH + query, {
        auth: true,
      });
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
      api.get(
        TRANSFER_ORDERS_BASE_PATH +
        (selectedType
          ? `?transfer_type=${selectedType}&limit=500`
          : "?limit=500"),
        { auth: true },
      ),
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
          bins: Array.isArray(opts?.bins) ? opts.bins : [],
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
  }, [selectedType]);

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

  const formType = form?.transfer_type || selectedType || "BIN";
  const isRouteReady = useMemo(() => {
    if (!form) return false;
    if (formType === "BIN") {
      return Boolean(
        form.source_warehouse_code && form.source_storage_location_code,
      );
    }
    if (formType === "STORAGE_LOCATION") {
      return Boolean(
        form.source_warehouse_code &&
        form.source_storage_location_code &&
        form.destination_storage_location_code,
      );
    }
    if (formType === "WAREHOUSE") {
      return Boolean(
        form.source_warehouse_code && form.destination_warehouse_code,
      );
    }
    if (formType === "PLANT") {
      return Boolean(
        form.source_plant_id &&
        form.source_warehouse_code &&
        form.destination_plant_id,
      );
    }
    return Boolean(form.source_warehouse_code);
  }, [form, formType]);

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
    const transferType = existing?.transfer_type || selectedType || "BIN";
    const source = existing?.source_warehouse_code || activeWarehouseCode || "";
    const srcWhObj = warehousesByCode.get(source);
    const dstPlantObj = existing ? resolveOrderDestPlant(existing) : null;
    setForm({
      id: existing?.id,
      transfer_type: transferType,
      source_plant_id: srcWhObj?.plant_id ? String(srcWhObj.plant_id) : "",
      source_warehouse_code:
        existing?.source_warehouse_code ||
        (srcWhObj?.can_source ? srcWhObj.warehouse_code : ""),
      destination_plant_id: dstPlantObj?.id ? String(dstPlantObj.id) : "",
      destination_warehouse_code:
        existing?.destination_warehouse_code ||
        (["BIN", "STORAGE_LOCATION"].includes(transferType) ? source : ""),
      source_storage_location_code:
        existing?.source_storage_location_codes?.join(",") || existing?.source_storage_location_code || "",
      destination_storage_location_code:
        existing?.destination_storage_location_code || "",
      remarks: existing?.remarks || "",
      items:
        existing?.items?.map((i) => ({
          material_code: i.material_code,
          quantity: i.quantity,
          uom: i.uom,
          source_bin_code: i.source_bin_code || "",
          destination_bin_code: i.destination_bin_code || "",
        })) || [blankTransferOrderLine()],
    });
    setDetail(null);
    onViewChange?.("create", pageMeta.breadcrumb);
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
    validateUniqueTransferMaterials(form.items);
    const activeType = form.transfer_type;
    if (activeType === "BIN") validateSingleTransferSourceBin(form.items);
    let destPlantCode = null;
    let destWhCode = form.destination_warehouse_code || null;
    let destSlocCode = form.destination_storage_location_code || null;

    if (activeType === "BIN") {
      destWhCode = form.source_warehouse_code;
      destSlocCode = form.source_storage_location_code.includes(",") ? null : form.source_storage_location_code || null;
    } else if (activeType === "STORAGE_LOCATION") {
      destWhCode = form.source_warehouse_code;
    } else if (activeType === "WAREHOUSE") {
      destSlocCode = null;
    } else if (activeType === "PLANT") {
      if (!form.source_plant_id || !form.destination_plant_id) {
        throw new Error("Select Both a Source Plant and a Destination Plant.");
      }
      if (String(form.source_plant_id) === String(form.destination_plant_id)) {
        throw new Error("Source and Destination Plant Must Be Different.");
      }
      const destPlantObj = plantsById.get(String(form.destination_plant_id));
      if (!destPlantObj?.code) {
        throw new Error("Select a Valid Destination Plant.");
      }
      destPlantCode = destPlantObj.code;
      destWhCode = null;
      destSlocCode = null;
    }

    const requiresDestBin = ["BIN", "STORAGE_LOCATION"].includes(activeType);
    if (form.items.some((item) => !item.source_bin_code || !item.material_code)) {
      throw new Error(
        "Select a source bin, then a material from that bin for each line.",
      );
    }
    if (requiresDestBin && form.items.some((item) => !item.destination_bin_code)) {
      throw new Error("Select a Destination Bin for Each Line.");
    }
    if (
      requiresDestBin &&
      form.items.some((item) => item.source_bin_code === item.destination_bin_code)
    ) {
      throw new Error("Source and Destination Bins Must Be Different.");
    }

    const payload = {
      transfer_type: activeType,
      source_warehouse_code: form.source_warehouse_code,
      destination_plant_code: destPlantCode,
      destination_warehouse_code: destWhCode,
      source_storage_location_codes: ["WAREHOUSE", "PLANT"].includes(activeType) ? form.source_storage_location_code.split(",").filter(Boolean) : [],
      source_storage_location_code: form.source_storage_location_code.includes(",") ? null : form.source_storage_location_code || null,
      destination_storage_location_code: destSlocCode,
      remarks: form.remarks,
      items: form.items.map((item) => ({
        material_code: item.material_code,
        quantity: item.quantity,
        uom: item.uom,
        source_bin_code: item.source_bin_code || null,
        destination_bin_code: requiresDestBin
          ? item.destination_bin_code || null
          : null,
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

  const isPlantType = formType === "PLANT";
  const sourceWarehousesAll = useMemo(
    () => (options.warehouses || []).filter((w) => w.can_source),
    [options.warehouses],
  );
  const sourceOptions = useMemo(() => {
    if (!isPlantType) return sourceWarehousesAll;
    if (!form?.source_plant_id) return [];
    return sourceWarehousesAll.filter(
      (w) => String(w.plant_id) === String(form.source_plant_id),
    );
  }, [isPlantType, sourceWarehousesAll, form?.source_plant_id]);

  const sourceWH = warehousesByCode.get(form?.source_warehouse_code || "");
  const destOptions = (options.warehouses || []).filter((w) => {
    if (isPlantType) {
      if (!form?.destination_plant_id) return false;
      return String(w.plant_id) === String(form.destination_plant_id);
    }
    if (!sourceWH) return false;
    if (["BIN", "STORAGE_LOCATION"].includes(formType)) {
      return w.id === sourceWH.id;
    }
    if (formType === "WAREHOUSE") {
      return w.id !== sourceWH.id && w.plant_id === sourceWH.plant_id;
    }
    return w.plant_id !== sourceWH.plant_id;
  });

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

  const showDestinationBinOnLine = ["BIN", "STORAGE_LOCATION"].includes(formType);
  const destBinLocationSelected =
    formType === "BIN"
      ? Boolean(form?.source_warehouse_code && form?.source_storage_location_code)
      : formType === "STORAGE_LOCATION"
        ? Boolean(form?.source_warehouse_code && form?.destination_storage_location_code)
        : false;
  const destBinOptions = useMemo(() => {
    if (!["BIN", "STORAGE_LOCATION"].includes(formType)) return [];
    const wh = warehousesByCode.get(form?.source_warehouse_code || "");
    const targetSloc =
      formType === "BIN"
        ? form?.source_storage_location_code
        : form?.destination_storage_location_code;
    if (!wh || !targetSloc) return [];
    return (options.bins || []).filter(
      (b) => b.warehouse_id === wh.id && targetSloc.split(",").includes(b.storage_location_code),
    );
  }, [
    formType,
    form?.source_warehouse_code,
    form?.source_storage_location_code,
    form?.destination_storage_location_code,
    options.bins,
    warehousesByCode,
  ]);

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
      const itemText = (o.items || [])
        .map(
          (i) =>
            `${i.material_code || ""} ${i.source_bin_code || ""} ${i.destination_bin_code || ""}`,
        )
        .join(" ");
      const haystack = [
        o.order_no,
        TRANSFER_ORDER_TYPES[o.transfer_type],
        o.transfer_type,
        o.source_warehouse_code,
        o.destination_warehouse_code,
        o.source_storage_location_code,
        o.destination_storage_location_code,
        o.status,
        o.remarks,
        itemText,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [orders, searchQuery, statusFilter]);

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

  function renderWarehouseField(label = "Source Warehouse") {
    return (
      <MasterField label={label} required>
        <SearchableSelect
          value={form.source_warehouse_code}
          disabled={isPlantType && !form.source_plant_id}
          triggerClassName="text-black dark:text-white"
          placeholder={
            isPlantType && !form.source_plant_id
              ? "Select source plant first"
              : `Select ${label.toLowerCase()}`
          }
          options={whChoices(sourceOptions)}
          onChange={(value) => {
            const wh = warehousesByCode.get(value);
            setForm((f) => ({
              ...f,
              source_plant_id: wh?.plant_id
                ? String(wh.plant_id)
                : f.source_plant_id,
              source_warehouse_code: value,
              destination_warehouse_code: [
                "BIN",
                "STORAGE_LOCATION",
              ].includes(f.transfer_type)
                ? value
                : isPlantType
                  ? f.destination_warehouse_code
                  : "",
              source_storage_location_code: "",
              destination_storage_location_code: isPlantType
                ? f.destination_storage_location_code
                : "",
              items: f.items.map((i) => ({
                ...i,
                source_bin_code: "",
                destination_bin_code: "",
                material_code: "",
                quantity: "",
                uom: "",
              })),
            }));
          }}
        />
      </MasterField>
    );
  }

  function renderSourceSlocField(label = "Source Storage Location", required = false) {
    if (!["WAREHOUSE", "PLANT"].includes(formType)) {
    return (
      <MasterField label={label} required={required}>
        <SearchableSelect
          value={form.source_storage_location_code}
          disabled={!form.source_warehouse_code}
          triggerClassName="text-black dark:text-white"
          placeholder={
            form.source_warehouse_code
              ? `Select ${label.toLowerCase()}`
              : "Select warehouse first"
          }
          options={slChoices(form.source_warehouse_code)}
          onChange={(value) =>
            setForm((f) => ({
              ...f,
              source_storage_location_code: value,
              items: f.items.map((i) => ({
                ...i,
                source_bin_code: "",
                ...(f.transfer_type === "BIN" ? { destination_bin_code: "" } : {}),
                material_code: "",
                quantity: "",
                uom: "",
              })),
              ...(f.transfer_type === "BIN"
                ? { destination_storage_location_code: value }
                : f.destination_storage_location_code === value
                  ? { destination_storage_location_code: "" }
                  : {}),
            }))
          }
        />
      </MasterField>
    );
    }
    return (
      <MasterField label={label} required={required}>
        <SearchableMultiSelect
          values={form.source_storage_location_code.split(",").filter(Boolean)}
          disabled={!form.source_warehouse_code}
          placeholder={
            form.source_warehouse_code
              ? `Select ${label.toLowerCase()}`
              : "Select warehouse first"
          }
          options={slChoices(form.source_warehouse_code)}
          onChange={(values) =>
            setForm((f) => ({
              ...f,
              source_storage_location_code: values.join(","),
              items: f.items.map((i) => ({
                ...i,
                source_bin_code: "",
                ...(f.transfer_type === "BIN" ? { destination_bin_code: "" } : {}),
                material_code: "",
                quantity: "",
                uom: "",
              })),
              ...(f.transfer_type === "BIN"
                ? { destination_storage_location_code: values.length === 1 ? values[0] : "" }
                : values.includes(f.destination_storage_location_code)
                  ? { destination_storage_location_code: "" }
                  : {}),
            }))
          }
        />
      </MasterField>
    );
  }

  function renderRouteFields() {
    // Dedicated Bin-to-Bin layout: single warehouse + single storage location + remarks
    if (selectedType === "BIN") {
      return (
        <MasterFormGrid className="lg:grid-cols-3">
          {renderWarehouseField("Warehouse")}
          {renderSourceSlocField("Storage Location", true)}
          <MasterField label="Remarks">
            <Input
              value={form.remarks}
              placeholder="Optional Instruction or Reference"
              className="h-9 bg-background text-black dark:text-white"
              onChange={(e) => change("remarks", e.target.value)}
            />
          </MasterField>
        </MasterFormGrid>
      );
    }

    // Dedicated SL-to-SL layout: single warehouse + source SLoc + destination SLoc + remarks
    if (selectedType === "STORAGE_LOCATION") {
      return (
        <MasterFormGrid className="md:grid-cols-2">
          {renderWarehouseField("Warehouse")}
          {renderSourceSlocField("Source Storage Location", true)}
          <MasterField label="Destination Storage Location" required>
            <SearchableSelect
              value={form.destination_storage_location_code}
              disabled={!form.source_warehouse_code}
              triggerClassName="text-black dark:text-white"
              placeholder={
                form.source_warehouse_code
                  ? "Select destination storage location"
                  : "Select warehouse first"
              }
              options={slChoices(form.source_warehouse_code).filter(
                (s) => !form.source_storage_location_code.split(",").includes(s.value),
              )}
              onChange={(value) =>
                setForm((f) => ({
                  ...f,
                  destination_storage_location_code: value,
                  items: f.items.map((i) => ({
                    ...i,
                    destination_bin_code: "",
                  })),
                }))
              }
            />
          </MasterField>
          <MasterField label="Remarks">
            <Input
              value={form.remarks}
              placeholder="Optional Instruction or Reference"
              className="h-9 bg-background text-black dark:text-white"
              onChange={(e) => change("remarks", e.target.value)}
            />
          </MasterField>
        </MasterFormGrid>
      );
    }

    // Dedicated WH-to-WH layout: source WH + source SLoc + dest WH + remarks (no destination SLoc)
    if (selectedType === "WAREHOUSE") {
      return (
        <MasterFormGrid className="md:grid-cols-2">
          {renderWarehouseField("Source Warehouse")}
          {renderSourceSlocField("Source Storage Location", false)}
          <MasterField label="Destination Warehouse" required>
            <SearchableSelect
              value={form.destination_warehouse_code}
              disabled={!form.source_warehouse_code}
              triggerClassName="text-black dark:text-white"
              options={whChoices(destOptions)}
              placeholder={
                form.source_warehouse_code
                  ? "Select destination warehouse"
                  : "Select source warehouse first"
              }
              onChange={(value) =>
                setForm((f) => ({
                  ...f,
                  destination_warehouse_code: value,
                  destination_storage_location_code: "",
                }))
              }
            />
          </MasterField>
          <MasterField label="Remarks">
            <Input
              value={form.remarks}
              placeholder="Optional Instruction or Reference"
              className="h-9 bg-background text-black dark:text-white"
              onChange={(e) => change("remarks", e.target.value)}
            />
          </MasterField>
        </MasterFormGrid>
      );
    }

    // Unified Transfer Order page ("transfer-order"): includes Transfer Type selector
    return (
      <MasterFormGrid className="lg:grid-cols-3">
        <MasterField label="Transfer Type" required>
          <SearchableSelect
            value={form.transfer_type}
            allowClear={false}
            triggerClassName="text-black dark:text-white"
            options={Object.entries(TRANSFER_ORDER_TYPES).map(
              ([value, label]) => ({
                value,
                label,
              }),
            )}
            onChange={(value) =>
              setForm((f) => {
                const wh = warehousesByCode.get(f.source_warehouse_code);
                return {
                  ...f,
                  transfer_type: value,
                  source_plant_id: wh?.plant_id
                    ? String(wh.plant_id)
                    : f.source_plant_id,
                  destination_plant_id: "",
                  destination_warehouse_code: [
                    "BIN",
                    "STORAGE_LOCATION",
                  ].includes(value)
                    ? f.source_warehouse_code
                    : "",
                  source_storage_location_code: "",
                  destination_storage_location_code: "",
                  items: f.items.map((i) => ({
                    ...i,
                    source_bin_code: "",
                    destination_bin_code: "",
                    material_code: "",
                    quantity: "",
                    uom: "",
                  })),
                };
              })
            }
          />
        </MasterField>

        {isPlantType ? (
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
                  ...(sameDestPlant
                    ? {
                      destination_plant_id: "",
                      destination_warehouse_code: "",
                      destination_storage_location_code: "",
                    }
                    : {}),
                  items: f.items.map((i) => ({
                    ...i,
                    source_bin_code: "",
                    destination_bin_code: "",
                    material_code: "",
                    quantity: "",
                    uom: "",
                  })),
                }));
              }}
            />
          </MasterField>
        ) : null}

        {renderWarehouseField("Source Warehouse")}

        {!isPlantType ? (
          <MasterField label="Destination Warehouse" required>
            <SearchableSelect
              value={form.destination_warehouse_code}
              triggerClassName="text-black dark:text-white"
              options={whChoices(destOptions)}
              disabled={["BIN", "STORAGE_LOCATION"].includes(
                form.transfer_type,
              )}
              placeholder={
                form.source_warehouse_code
                  ? "Select destination warehouse"
                  : "Select source warehouse first"
              }
              onChange={(value) =>
                setForm((f) => ({
                  ...f,
                  destination_warehouse_code: value,
                  destination_storage_location_code: "",
                }))
              }
            />
          </MasterField>
        ) : null}

        {renderSourceSlocField(
          "Source Storage Location",
          ["BIN", "STORAGE_LOCATION"].includes(form.transfer_type),
        )}

        {isPlantType ? (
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
              onChange={(plantId) => change("destination_plant_id", plantId)}
            />
          </MasterField>
        ) : form.transfer_type !== "WAREHOUSE" ? (
          <MasterField
            label="Destination Storage Location"
            required={["BIN", "STORAGE_LOCATION"].includes(form.transfer_type)}
          >
            <SearchableSelect
              value={form.destination_storage_location_code}
              disabled={
                !form.destination_warehouse_code ||
                form.transfer_type === "BIN"
              }
              triggerClassName="text-black dark:text-white"
              placeholder={
                form.destination_warehouse_code
                  ? "Select destination storage location"
                  : "Select destination warehouse first"
              }
              options={slChoices(form.destination_warehouse_code).filter(
                (s) =>
                  form.transfer_type !== "STORAGE_LOCATION" ||
                  !form.source_storage_location_code.split(",").includes(s.value),
              )}
              onChange={(value) =>
                setForm((f) => ({
                  ...f,
                  destination_storage_location_code: value,
                  items: f.items.map((i) => ({
                    ...i,
                    destination_bin_code: "",
                  })),
                }))
              }
            />
          </MasterField>
        ) : null}

        <MasterField label="Remarks">
          <Input
            value={form.remarks}
            placeholder="Optional Instruction or Reference"
            className="h-9 bg-background text-black dark:text-white"
            onChange={(e) => change("remarks", e.target.value)}
          />
        </MasterField>
      </MasterFormGrid>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <TransferOrderErrorBanner error={error} onDismiss={() => setError("")} />

      {form ? (
        <AdminPanel
          title={form.id ? pageMeta.edit : pageMeta.create}
          description={pageMeta.description}
          onBack={back}
        >
          <form
            className="space-y-6 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              void action(save);
            }}
          >
            <section className="rounded-xl border border-border/80 bg-muted/20 p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex size-6 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                    1
                  </span>
                  <h4 className="text-sm font-semibold text-black dark:text-white">
                    Transfer Route & Details
                  </h4>
                </div>
                {selectedType ? (
                  <AdminPillBadge
                    tone={TRANSFER_ORDER_TYPE_TONES[selectedType] || "neutral"}
                  >
                    {TRANSFER_ORDER_TYPES[selectedType] || selectedType}
                  </AdminPillBadge>
                ) : null}
              </div>

              {renderRouteFields()}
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
                    {formType === "BIN" ? 1 : ["WAREHOUSE", "PLANT"].includes(formType) ? groupTransferOrderLines(form.items).length : form.items.length}{" "}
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

              {["BIN", "WAREHOUSE", "PLANT"].includes(formType) ? (
              <TransferOrderBinGroups singleBin={formType === "BIN"} showDestinationBin={showDestinationBinOnLine} destLocationSelected={destBinLocationSelected} destBinOptions={destBinOptions} items={form.items} stockState={activeStock} routeReady={isRouteReady} busy={busy} onChange={items => change("items", items)} />
              ) : (
              <div className={`space-y-3${!isRouteReady ? " opacity-60" : ""}`}>
                {form.items.map((line, index) => (
                  <TransferOrderLineRow
                    key={index}
                    index={index}
                    line={line}
                    allLines={form.items}
                    stockState={activeStock}
                    warehouseSelected={Boolean(form.source_warehouse_code)}
                    routeReady={isRouteReady}
                    multiSource={["WAREHOUSE", "PLANT"].includes(formType)}
                    showDestinationBin={showDestinationBinOnLine}
                    destLocationSelected={destBinLocationSelected}
                    destBinOptions={destBinOptions}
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
              )}
            </section>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
              {formType !== "BIN" ? (
              <Button
                type="button"
                variant="outline"
                disabled={busy || !isRouteReady}
                onClick={() =>
                  change("items", [
                    ...form.items,
                    ["WAREHOUSE", "PLANT"].includes(formType) ? blankTransferOrderLine() : createNextTransferOrderLine(form.items, activeStock.rows),
                  ])
                }
                className="gap-1.5"
              >
                <Plus className="size-4" />
                {["WAREHOUSE", "PLANT"].includes(formType) ? "Add Bin" : "Add Material"}
              </Button>
              ) : <span />}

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
          title={`${TRANSFER_ORDER_TYPES[detail.transfer_type] || detail.transfer_type} Transfer Details`}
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
                placeholder="Search Order No., Material, Bin…"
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
                {!selectedType ? (
                  <AdminTableHeadCell>Type</AdminTableHeadCell>
                ) : null}
                {selectedType === "BIN" ? (
                  <>
                    <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                    <AdminTableHeadCell>Storage Location</AdminTableHeadCell>
                  </>
                ) : null}
                {selectedType === "STORAGE_LOCATION" ? (
                  <>
                    <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                    <AdminTableHeadCell>Source SLoc</AdminTableHeadCell>
                    <AdminTableHeadCell>Destination SLoc</AdminTableHeadCell>
                  </>
                ) : null}
                {selectedType === "WAREHOUSE" ? (
                  <>
                    <AdminTableHeadCell>Source WH</AdminTableHeadCell>
                    <AdminTableHeadCell>Destination WH</AdminTableHeadCell>
                  </>
                ) : null}
                {/* <AdminTableHeadCell>Material</AdminTableHeadCell> */}
                <AdminTableHeadCell>Status</AdminTableHeadCell>
                <AdminTableHeadCell>Date / Time</AdminTableHeadCell>
                <AdminTableHeadCell className="text-right">
                  Action
                </AdminTableHeadCell>
              </AdminTableHeaderRow>
            </TableHeader>
            <TableBody>
              {loadingList ? (
                <AdminTableEmptyRow
                  colSpan={
                    selectedType === "STORAGE_LOCATION"
                      ? 8
                      : selectedType === "BIN" || selectedType === "WAREHOUSE"
                        ? 7
                        : 6
                  }
                >
                  <PageLoader className="min-h-32" />
                </AdminTableEmptyRow>
              ) : pagedOrders.length ? (
                pagedOrders.map((o, idx) => {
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
                      {!selectedType ? (
                        <AdminTableCell>
                          <AdminPillBadge
                            tone={
                              TRANSFER_ORDER_TYPE_TONES[o.transfer_type] ||
                              "neutral"
                            }
                          >
                            {TRANSFER_ORDER_TYPES[o.transfer_type] ||
                              o.transfer_type}
                          </AdminPillBadge>
                        </AdminTableCell>
                      ) : null}
                      {selectedType === "BIN" ? (
                        <>
                          <AdminTableCell className="text-black dark:text-white whitespace-nowrap">
                            {o.source_warehouse_code}
                          </AdminTableCell>
                          <AdminTableCell className="text-black dark:text-white whitespace-nowrap">
                            {o.source_storage_location_codes?.join(", ") || o.source_storage_location_code || "—"}
                          </AdminTableCell>
                        </>
                      ) : null}
                      {selectedType === "STORAGE_LOCATION" ? (
                        <>
                          <AdminTableCell className="text-black dark:text-white whitespace-nowrap">
                            {o.source_warehouse_code}
                          </AdminTableCell>
                          <AdminTableCell className="text-black dark:text-white whitespace-nowrap">
                            {o.source_storage_location_codes?.join(", ") || o.source_storage_location_code || "—"}
                          </AdminTableCell>
                          <AdminTableCell className="text-black dark:text-white whitespace-nowrap">
                            {o.destination_storage_location_code || "—"}
                          </AdminTableCell>
                        </>
                      ) : null}
                      {selectedType === "WAREHOUSE" ? (
                        <>
                          <AdminTableCell className="text-black dark:text-white whitespace-nowrap">
                            {o.source_warehouse_code}
                          </AdminTableCell>
                          <AdminTableCell className="text-black dark:text-white whitespace-nowrap">
                            {o.destination_warehouse_code || "—"}
                          </AdminTableCell>
                        </>
                      ) : null}
                      {/* Material column hidden.
<AdminTableCell className="text-black dark:text-white">
                        <OrderMaterialCell
                          items={o.items}
                          onShowMore={() => setMaterialsModalOrder(o)}
                        />
                      </AdminTableCell>
*/}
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
                <AdminTableEmptyRow
                  colSpan={
                    selectedType === "STORAGE_LOCATION"
                      ? 8
                      : selectedType === "BIN" || selectedType === "WAREHOUSE"
                        ? 7
                        : 6
                  }
                >
                  {orders.length === 0
                    ? "No transfer orders found."
                    : "No transfer orders match your filters."}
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
