import { useEffect, useMemo, useState } from "react";
import {
  Boxes,
  Factory,
  Layers,
  MapPin,
  Pencil,
  Trash2,
  Warehouse,
  Truck,
} from "lucide-react";
import { KpiCard, KpiGrid } from "@/components/dashboard/dashboard-kpi";
import {
  AdminDataTable,
  AdminTableBodyRow,
  AdminTablePagination,
  WorkspaceTabs,
  WorkspaceTabsContent,
  WorkspaceTabsList,
  WorkspaceTabsTrigger,
} from "@/components/layout/list-page-ui";
import {
  AdminStatusBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from"@/components/layout/admin-ui";
import { Table, TableBody, TableHeader } from"@/components/ui/table";
import { Button } from"@/components/ui/button";
import { PageLoader } from "@/components/ui/page-loader";
import { SearchableSelect } from"@/components/ui/searchable-select";

import { useAuth } from"@/context/auth-context";
import { MasterEntityToolbar } from"../components/master-entity-ui";
import { MasterEntityQrAction } from"../components/master-entity-qr-action";
import { MasterEntityQrDialog } from"../components/master-entity-qr-dialog";
import { MasterSetupCreateDialog } from"../components/master-setup-create-dialog";
import { isScanModeRfid } from "../utils";

const compactCellClass ="py-2.5";

function formatDate(value) {
  if (!value) return"—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const day = String(date.getDate()).padStart(2,"0");
  const month = String(date.getMonth() + 1).padStart(2,"0");
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

function resolveBinHierarchy(
  bin,
  storageLocationsById,
  warehousesById,
  plantsById,
  racksById,
) {
  const storageLocation = bin.storage_location_id
    ? storageLocationsById.get(bin.storage_location_id)
    : undefined;
  const rack = bin.rack_id && racksById ? racksById.get(bin.rack_id) : undefined;
  const warehouse = storageLocation
    ? warehousesById.get(storageLocation.warehouse_id)
    : undefined;
  const plant = warehouse ? plantsById.get(warehouse.plant_id) : undefined;
  return { storageLocation, rack, warehouse, plant };
}

export function MasterSetupSection({
  working,
  plants,
  warehouses,
  storageLocations,
  racks = [],
  bins,
  sortedPlants,
  sortedWarehouses,
  sortedStorageLocations,
  sortedRacks = [],
  sortedBins,
  suppliers = [],
  plantsById,
  warehousesById,
  storageLocationsById,
  racksById,
  storageLocationWarehouses,
  binWarehouses,
  storageLocationsForRack,
  storageLocationsForBin,
  racksForBin,
  plantForm,
  warehouseForm,
  storageLocationForm,
  rackForm,
  binForm,
  supplierForm,
  emptyPlantForm,
  emptyWarehouseForm,
  emptyStorageLocationForm,
  emptyRackForm,
  emptyBinForm,
  emptySupplierForm,
  setPlantForm,
  setWarehouseForm,
  setStorageLocationForm,
  setRackForm,
  setBinForm,
  setSupplierForm,
  onCreatePlant,
  onCreateWarehouse,
  onCreateStorageLocation,
  onCreateRack,
  onCreateBin,
  onCreateSupplier,
  onDeletePlant,
  onDeleteWarehouse,
  onDeleteStorageLocation,
  onDeleteRack,
  onDeleteBin,
  onDeleteSupplier,
  masterFormMode,
  setMasterFormMode,
  setEditingEntityId,
  flash,
  binWarehouseFilter ="",
  onBinWarehouseFilterChange,
  binFilterLoading = false,
}) {
  const auth = useAuth();
  const isSuperAdmin = Boolean(
    auth.user?.is_superuser ||
    auth.user?.is_superadmin ||
    auth.user?.role?.toUpperCase() ==="SUPERADMIN" ||
    auth.user?.role_code?.toUpperCase() ==="SUPERADMIN" ||
    auth.user?.roles?.some((r) =>
      (typeof r ==="string" ? r : r.code || r.name ||"").toUpperCase().includes("SUPER")
    )
  );

  const [activeTab, setActiveTab] = useState("plants");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [createDialog, setCreateDialog] = useState(null);
  const [qrTarget, setQrTarget] = useState(null);

  useEffect(() => {
    setPage(1);
  }, [activeTab, search, binWarehouseFilter]);

  const normalizedSearch = search.trim().toLowerCase();

  const warehouseFilterOptions = useMemo(
    () => [
      {
        value:"",
        label:"All Warehouses (First 200)",
        searchText:"all warehouses",
      },
      ...sortedWarehouses.map((warehouse) => {
        const plant = plantsById.get(warehouse.plant_id);
        return {
          value: String(warehouse.id),
          label: `${warehouse.warehouse_code}${plant?.code ? ` · ${plant.code}` :""}`,
          searchText: `${warehouse.warehouse_code} ${warehouse.warehouse_name} ${plant?.code ||""} ${plant?.name ||""}`,
        };
      }),
    ],
    [plantsById, sortedWarehouses],
  );

  const filteredPlants = useMemo(
    () =>
      sortedPlants.filter((plant) => {
        if (!normalizedSearch) return true;
        return (
          plant.code.toLowerCase().includes(normalizedSearch) ||
          plant.name.toLowerCase().includes(normalizedSearch)
        );
      }),
    [normalizedSearch, sortedPlants],
  );

  const filteredWarehouses = useMemo(
    () =>
      sortedWarehouses.filter((warehouse) => {
        if (!normalizedSearch) return true;
        const plant = plantsById.get(warehouse.plant_id);
        return (
          warehouse.warehouse_code.toLowerCase().includes(normalizedSearch) ||
          warehouse.warehouse_name.toLowerCase().includes(normalizedSearch) ||
          (warehouse.description ??"")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (plant?.code ??"").toLowerCase().includes(normalizedSearch) ||
          (plant?.name ??"").toLowerCase().includes(normalizedSearch)
        );
      }),
    [normalizedSearch, plantsById, sortedWarehouses],
  );

  const filteredStorageLocations = useMemo(
    () =>
      sortedStorageLocations.filter((location) => {
        if (!normalizedSearch) return true;
        const warehouse = warehousesById.get(location.warehouse_id);
        const plant = warehouse
          ? plantsById.get(warehouse.plant_id)
          : undefined;
        return (
          location.storage_location_code
            .toLowerCase()
            .includes(normalizedSearch) ||
          location.storage_location_name
            .toLowerCase()
            .includes(normalizedSearch) ||
          (location.description ??"")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (warehouse?.warehouse_code ??"")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (plant?.code ??"").toLowerCase().includes(normalizedSearch)
        );
      }),
    [normalizedSearch, plantsById, sortedStorageLocations, warehousesById],
  );

  const filteredRacks = useMemo(
    () =>
      (sortedRacks || []).filter((rack) => {
        if (!normalizedSearch) return true;
        const storageLocation = storageLocationsById.get(rack.storage_location_id);
        const warehouse = storageLocation
          ? warehousesById.get(storageLocation.warehouse_id)
          : undefined;
        const plant = warehouse ? plantsById.get(warehouse.plant_id) : undefined;
        return (
          rack.rack_code.toLowerCase().includes(normalizedSearch) ||
          rack.rack_name.toLowerCase().includes(normalizedSearch) ||
          (rack.description ??"").toLowerCase().includes(normalizedSearch) ||
          (storageLocation?.storage_location_code ??"")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (warehouse?.warehouse_code ??"")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (plant?.code ??"").toLowerCase().includes(normalizedSearch)
        );
      }),
    [normalizedSearch, plantsById, sortedRacks, storageLocationsById, warehousesById],
  );

  const filteredBins = useMemo(
    () =>
      sortedBins.filter((bin) => {
        if (!normalizedSearch) return true;
        const { storageLocation, rack, warehouse, plant } = resolveBinHierarchy(
          bin,
          storageLocationsById,
          warehousesById,
          plantsById,
          racksById,
        );
        return (
          bin.bin_code.toLowerCase().includes(normalizedSearch) ||
          bin.bin_name.toLowerCase().includes(normalizedSearch) ||
          (bin.description ??"").toLowerCase().includes(normalizedSearch) ||
          (rack?.rack_code ??"").toLowerCase().includes(normalizedSearch) ||
          (storageLocation?.storage_location_code ??"")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (storageLocation?.storage_location_name ??"")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (warehouse?.warehouse_code ??"")
            .toLowerCase()
            .includes(normalizedSearch) ||
          (plant?.code ??"").toLowerCase().includes(normalizedSearch)
        );
      }),
    [
      normalizedSearch,
      plantsById,
      racksById,
      sortedBins,
      storageLocationsById,
      warehousesById,
    ],
  );

  const sortedSuppliers = useMemo(
    () =>
      [...(suppliers || [])].sort((left, right) =>
        (left.supplier_code ||"").localeCompare(right.supplier_code ||"")
      ),
    [suppliers],
  );

  const filteredSuppliers = useMemo(
    () =>
      sortedSuppliers.filter((s) => {
        if (!normalizedSearch) return true;
        return (
          (s.supplier_code ||"").toLowerCase().includes(normalizedSearch) ||
          (s.supplier_name ||"").toLowerCase().includes(normalizedSearch) ||
          (s.supplier_display ||"").toLowerCase().includes(normalizedSearch)
        );
      }),
    [normalizedSearch, sortedSuppliers],
  );

  const paginatedPlants = useMemo(() => filteredPlants.slice((page - 1) * pageSize, page * pageSize), [filteredPlants, page, pageSize]);
  const paginatedWarehouses = useMemo(() => filteredWarehouses.slice((page - 1) * pageSize, page * pageSize), [filteredWarehouses, page, pageSize]);
  const paginatedStorageLocations = useMemo(() => filteredStorageLocations.slice((page - 1) * pageSize, page * pageSize), [filteredStorageLocations, page, pageSize]);
  const paginatedRacks = useMemo(() => filteredRacks.slice((page - 1) * pageSize, page * pageSize), [filteredRacks, page, pageSize]);
  const paginatedBins = useMemo(() => filteredBins.slice((page - 1) * pageSize, page * pageSize), [filteredBins, page, pageSize]);
  const paginatedSuppliers = useMemo(() => filteredSuppliers.slice((page - 1) * pageSize, page * pageSize), [filteredSuppliers, page, pageSize]);

  function openCreateDialog(entity) {
    setMasterFormMode("create");
    setEditingEntityId(null);
    clearCreateForm(entity);
    setCreateDialog(entity);
  }

  function openEditDialog(entity, value) {
    setMasterFormMode("edit");
    setEditingEntityId(value.id);
    if (entity ==="plants") {
      setPlantForm({
        name: value.name,
        code: value.code,
      });
    } else if (entity ==="warehouses") {
      setWarehouseForm({
        plant_id: String(value.plant_id),
        warehouse_code: value.warehouse_code,
        warehouse_name: value.warehouse_name,
        description: value.description ??"",
        is_quality_inspection_enabled: Boolean(value.is_quality_inspection_enabled),
        material_scan_mode: isScanModeRfid(
          value.material_scan_mode,
          value.is_rfid_enabled,
        )
          ? "RFID"
          : "SCANNER_CODE",
        bin_scan_mode: isScanModeRfid(value.bin_scan_mode, value.is_rfid_enabled)
          ? "RFID"
          : "SCANNER_CODE",
      });
    } else if (entity ==="storage-locations") {
      const warehouse = warehousesById.get(value.warehouse_id);
      setStorageLocationForm({
        plant_id: warehouse ? String(warehouse.plant_id) :"",
        warehouse_id: value.warehouse_id,
        storage_location_code: value.storage_location_code,
        storage_location_name: value.storage_location_name,
        description: value.description ??"",
      });
    } else if (entity ==="racks") {
      const storageLocation = storageLocationsById.get(value.storage_location_id);
      const warehouse = storageLocation ? warehousesById.get(storageLocation.warehouse_id) : null;
      setRackForm({
        plant_id: warehouse ? String(warehouse.plant_id) :"",
        warehouse_id: storageLocation ? storageLocation.warehouse_id :"",
        storage_location_id: value.storage_location_id,
        rack_code: value.rack_code,
        rack_name: value.rack_name,
        description: value.description ??"",
      });
    } else if (entity ==="destination-bins") {
      const storageLocation = storageLocationsById.get(value.storage_location_id);
      const warehouse = storageLocation ? warehousesById.get(storageLocation.warehouse_id) : null;
      setBinForm({
        plant_id: warehouse ? String(warehouse.plant_id) :"",
        warehouse_id: storageLocation ? storageLocation.warehouse_id :"",
        storage_location_id: value.storage_location_id,
        rack_id: value.rack_id ??"",
        bin_code: value.bin_code,
        bin_name: value.bin_name,
        description: value.description ??"",
      });
    } else if (entity ==="suppliers") {
      setSupplierForm({
        id: value.id,
        supplier_code: value.supplier_code,
        supplier_name: value.supplier_name,
        supplier_display: value.supplier_display ??"",
        is_active: value.is_active ?? true,
      });
    }
    setCreateDialog(entity);
  }

  function closeCreateDialog() {
    setCreateDialog(null);
  }

  async function submitCreate(entity) {
    let success = false;

    switch (entity) {
      case"plants":
        success = await onCreatePlant();
        break;
      case"warehouses":
        success = await onCreateWarehouse();
        break;
      case"storage-locations":
        success = await onCreateStorageLocation();
        break;
      case"racks":
        success = await onCreateRack();
        break;
      case"destination-bins": {
        success = await onCreateBin();
        break;
      }
      case"suppliers":
        success = await onCreateSupplier();
        break;
    }

    if (success) {
      closeCreateDialog();
    }
  }

  function clearCreateForm(entity) {
    switch (entity) {
      case"plants":
        setPlantForm(emptyPlantForm);
        break;
      case"warehouses":
        setWarehouseForm(emptyWarehouseForm);
        break;
      case"storage-locations":
        setStorageLocationForm(emptyStorageLocationForm);
        break;
      case"racks":
        setRackForm(emptyRackForm);
        break;
      case"destination-bins":
        setBinForm(emptyBinForm);
        break;
      case"suppliers":
        setSupplierForm(emptySupplierForm);
        break;
    }
  }

  const entityMeta = {
    plants: {
      title: "Plant",
      description: "",
      searchPlaceholder: "Search by Code, Name...",
      createLabel: "Create Plant",
      total: sortedPlants.length,
      filtered: filteredPlants.length,
    },
    warehouses: {
      title: "Warehouse",
      description: "",
      searchPlaceholder: "Search by Code, Name, Plant, Description...",
      createLabel: "Create Warehouse",
      total: sortedWarehouses.length,
      filtered: filteredWarehouses.length,
    },
    "storage-locations": {
      title: "Storage Location",
      description: "",
      searchPlaceholder: "Search by Code, Name, Warehouse, Plant...",
      createLabel: "Create Storage Location",
      total: sortedStorageLocations.length,
      filtered: filteredStorageLocations.length,
    },
    racks: {
      title: "Rack",
      description: "",
      searchPlaceholder: "Search by Rack Code, Rack Name, Storage location, Warehouse, Plant...",
      createLabel: "Create Rack",
      total: sortedRacks.length,
      filtered: filteredRacks.length,
    },
    "destination-bins": {
      title: "Bin",
      description: "",
      searchPlaceholder: "Search by Bin, Name, Rack, Storage location, Warehouse, Plant...",
      createLabel: "Create Bin",
      total: sortedBins.length,
      filtered: filteredBins.length,
    },
    suppliers: {
      title: "Supplier",
      description: "",
      searchPlaceholder: "Search by Code, Name, Contact...",
      createLabel: "Create Supplier",
      total: sortedSuppliers.length,
      filtered: filteredSuppliers.length,
    },
  };

  return (
    <>
      <KpiGrid className="grid-cols-2 lg:grid-cols-6">
        <KpiCard
          label="Plant"
          value={plants.length.toLocaleString()}
          icon={Factory}
          accent={activeTab ==="plants"}
          onClick={() => setActiveTab("plants")}
        />

        <KpiCard
          label="Warehouse"
          value={warehouses.length.toLocaleString()}
          icon={Warehouse}
          accent={activeTab ==="warehouses"}
          onClick={() => setActiveTab("warehouses")}
        />

        <KpiCard
          label="Storage Location"
          value={storageLocations.length.toLocaleString()}
          icon={MapPin}
          accent={activeTab ==="storage-locations"}
          onClick={() => setActiveTab("storage-locations")}
        />

        <KpiCard
          label="Rack"
          value={racks.length.toLocaleString()}
          icon={Layers}
          accent={activeTab ==="racks"}
          onClick={() => setActiveTab("racks")}
        />

        <KpiCard
          label="Bin"
          value={bins.length.toLocaleString()}
          icon={Boxes}
          accent={activeTab ==="destination-bins"}
          onClick={() => setActiveTab("destination-bins")}
        />

        <KpiCard
          label="Supplier"
          value={(suppliers || []).length.toLocaleString()}
          icon={Truck}
          accent={activeTab ==="suppliers"}
          onClick={() => setActiveTab("suppliers")}
        />
      </KpiGrid>

      <WorkspaceTabs
        value={activeTab}
        onValueChange={(value) => {
          setActiveTab(value);
          setSearch("");
        }}
        className="min-h-0 flex-1"
      >
        <WorkspaceTabsList>
          <WorkspaceTabsTrigger value="plants">Plant</WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="warehouses">
            Warehouse
          </WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="storage-locations">
            Storage Location
          </WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="racks">
            Rack
          </WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="destination-bins">
            Bin
          </WorkspaceTabsTrigger>
          <WorkspaceTabsTrigger value="suppliers">
            Supplier
          </WorkspaceTabsTrigger>
        </WorkspaceTabsList>

        <WorkspaceTabsContent value="plants" className="pt-4">
          <AdminDataTable
            title={entityMeta.plants.title}
            description={entityMeta.plants.description}
          >
            <MasterEntityToolbar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder={entityMeta.plants.searchPlaceholder}
              filteredCount={entityMeta.plants.filtered}
              totalCount={entityMeta.plants.total}
              createLabel={entityMeta.plants.createLabel}
              onCreate={() => openCreateDialog("plants")}
            />

            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
                  <AdminTableHeadCell>Code</AdminTableHeadCell>
                  <AdminTableHeadCell>Name</AdminTableHeadCell>
                  <AdminTableHeadCell>Created</AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-left w-24">Action</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredPlants.length ? (
                  paginatedPlants.map((plant, idx) => (
                    <AdminTableBodyRow
                      key={plant.id}
                      interactive={false}
                    >
                      <AdminTableCell className={`${compactCellClass} w-14 font-mono text-xs text-muted-foreground`}>
                        {(page - 1) * pageSize + idx + 1}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        {plant.code}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        {plant.name}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        {formatDate(plant.created_at)}
                      </AdminTableCell>
                      <AdminTableCell className={`${compactCellClass} text-left`}>
                        <div className="flex justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditDialog("plants", plant);
                            }}
                            disabled={!!working}
                          >
                            <Pencil className="size-4" />
                            <span className="sr-only">Edit</span>
                          </Button>
                          {isSuperAdmin && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeletePlant(plant.id);
                              }}
                              disabled={!!working}
                            >
                              <Trash2 className="size-4" />
                              <span className="sr-only">Delete</span>
                            </Button>
                          )}
                        </div>
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={5}>
                    {sortedPlants.length
                      ?"No plants match your search."
                      :"No plants created yet."}
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
            <AdminTablePagination
              page={page}
              total={filteredPlants.length}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </AdminDataTable>
        </WorkspaceTabsContent>

        <WorkspaceTabsContent value="warehouses" className="pt-4">
          <AdminDataTable
            title={entityMeta.warehouses.title}
            description={entityMeta.warehouses.description}
          >
            <MasterEntityToolbar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder={entityMeta.warehouses.searchPlaceholder}
              filteredCount={entityMeta.warehouses.filtered}
              totalCount={entityMeta.warehouses.total}
              createLabel={entityMeta.warehouses.createLabel}
              onCreate={() => openCreateDialog("warehouses")}
            />

            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
                  <AdminTableHeadCell>Code</AdminTableHeadCell>
                  <AdminTableHeadCell>Name</AdminTableHeadCell>
                  <AdminTableHeadCell>Plant</AdminTableHeadCell>
                  <AdminTableHeadCell>Description</AdminTableHeadCell>
                  <AdminTableHeadCell>Quality Inspection</AdminTableHeadCell>
                  <AdminTableHeadCell>Material RFID</AdminTableHeadCell>
                  <AdminTableHeadCell>Bin RFID</AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-left w-24">Action</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredWarehouses.length ? (
                  paginatedWarehouses.map((warehouse, idx) => (
                    <AdminTableBodyRow
                      key={warehouse.id}
                      interactive={false}
                    >
                      <AdminTableCell className={`${compactCellClass} w-14 font-mono text-xs text-muted-foreground`}>
                        {(page - 1) * pageSize + idx + 1}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        {warehouse.warehouse_code}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        {warehouse.warehouse_name}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        {plantsById.get(warehouse.plant_id)?.code ??"-"}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        {warehouse.description ??"—"}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                            warehouse.is_quality_inspection_enabled
                              ?"bg-emerald-500/10 text-emerald-600 border border-emerald-500/20"
                              :"bg-muted text-muted-foreground border border-border"
                          }`}
                        >
                          {warehouse.is_quality_inspection_enabled ?"QI: ON" :"QI: OFF"}
                        </span>
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                            isScanModeRfid(
                              warehouse.material_scan_mode,
                              warehouse.is_rfid_enabled,
                            )
                              ?"bg-blue-500/10 text-blue-600 border border-blue-500/20 dark:text-blue-400"
                              :"bg-muted text-muted-foreground border border-border"
                          }`}
                        >
                          {isScanModeRfid(
                            warehouse.material_scan_mode,
                            warehouse.is_rfid_enabled,
                          )
                            ?"ON"
                            :"OFF"}
                        </span>
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                            isScanModeRfid(
                              warehouse.bin_scan_mode,
                              warehouse.is_rfid_enabled,
                            )
                              ?"bg-blue-500/10 text-blue-600 border border-blue-500/20 dark:text-blue-400"
                              :"bg-muted text-muted-foreground border border-border"
                          }`}
                        >
                          {isScanModeRfid(
                            warehouse.bin_scan_mode,
                            warehouse.is_rfid_enabled,
                          )
                            ?"ON"
                            :"OFF"}
                        </span>
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        <AdminStatusBadge active={warehouse.is_active} />
                      </AdminTableCell>
                      <AdminTableCell className={`${compactCellClass} text-left`}>
                        <div className="flex justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditDialog("warehouses", warehouse);
                            }}
                            disabled={!!working}
                          >
                            <Pencil className="size-4" />
                            <span className="sr-only">Edit</span>
                          </Button>
                          {isSuperAdmin && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteWarehouse(warehouse.id);
                              }}
                              disabled={!!working}
                            >
                              <Trash2 className="size-4" />
                              <span className="sr-only">Delete</span>
                            </Button>
                          )}
                        </div>
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={10}>
                    {sortedWarehouses.length
                      ?"No warehouses match your search."
                      :"No warehouses created yet."}
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
            <AdminTablePagination
              page={page}
              total={filteredWarehouses.length}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </AdminDataTable>
        </WorkspaceTabsContent>

        <WorkspaceTabsContent value="storage-locations" className="pt-4">
          <AdminDataTable
            title={entityMeta["storage-locations"].title}
            description={entityMeta["storage-locations"].description}
          >
            <MasterEntityToolbar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder={
                entityMeta["storage-locations"].searchPlaceholder
              }
              filteredCount={entityMeta["storage-locations"].filtered}
              totalCount={entityMeta["storage-locations"].total}
              createLabel={entityMeta["storage-locations"].createLabel}
              onCreate={() => openCreateDialog("storage-locations")}
            />

            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
                  <AdminTableHeadCell>Code</AdminTableHeadCell>
                  <AdminTableHeadCell>Name</AdminTableHeadCell>
                  <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                  <AdminTableHeadCell>Plant</AdminTableHeadCell>
                  <AdminTableHeadCell>Description</AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                  <AdminTableHeadCell className="w-20 !text-left">
                    QR
                  </AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-left w-24">Action</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredStorageLocations.length ? (
                  paginatedStorageLocations.map((location, idx) => {
                    const warehouse = warehousesById.get(location.warehouse_id);
                    const plant = warehouse
                      ? plantsById.get(warehouse.plant_id)
                      : undefined;
                    return (
                      <AdminTableBodyRow
                        key={location.id}
                        interactive={false}
                      >
                        <AdminTableCell className={`${compactCellClass} w-14 font-mono text-xs text-muted-foreground`}>
                          {(page - 1) * pageSize + idx + 1}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                           {location.storage_location_code}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                           {location.storage_location_name}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                           {warehouse?.warehouse_code ??"-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                           {plant?.code ??"-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                           {location.description ??"—"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                           <AdminStatusBadge active={location.is_active} />
                        </AdminTableCell>
                        <AdminTableCell
                          className={`${compactCellClass} text-left`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <MasterEntityQrAction
                            target={{
                              targetType:"STORAGE_LOCATION",
                              code: location.storage_location_code,
                              title: location.storage_location_name,
                              subtitle: warehouse?.warehouse_code,
                            }}
                            onOpen={setQrTarget}
                          />
                        </AdminTableCell>
                        <AdminTableCell className={`${compactCellClass} text-left`}>
                          <div className="flex justify-end gap-1.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditDialog("storage-locations", location);
                              }}
                              disabled={!!working}
                            >
                              <Pencil className="size-4" />
                              <span className="sr-only">Edit</span>
                            </Button>
                            {isSuperAdmin && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteStorageLocation(location.id);
                                }}
                                disabled={!!working}
                              >
                                <Trash2 className="size-4" />
                                <span className="sr-only">Delete</span>
                              </Button>
                            )}
                          </div>
                        </AdminTableCell>
                      </AdminTableBodyRow>
                    );
                  })
                ) : (
                  <AdminTableEmptyRow colSpan={9}>
                    {sortedStorageLocations.length
                      ?"No storage locations match your search."
                      :"No storage locations created yet."}
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
            <AdminTablePagination
              page={page}
              total={filteredStorageLocations.length}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </AdminDataTable>
        </WorkspaceTabsContent>

        <WorkspaceTabsContent value="racks" className="pt-4">
          <AdminDataTable
            title={entityMeta.racks.title}
            description={entityMeta.racks.description}
          >
            <MasterEntityToolbar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder={
                entityMeta.racks.searchPlaceholder
              }
              filteredCount={entityMeta.racks.filtered}
              totalCount={entityMeta.racks.total}
              createLabel={entityMeta.racks.createLabel}
              onCreate={() => openCreateDialog("racks")}
            />

            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
                  <AdminTableHeadCell>Rack Code</AdminTableHeadCell>
                  <AdminTableHeadCell>Rack Name</AdminTableHeadCell>
                  <AdminTableHeadCell>Storage Location</AdminTableHeadCell>
                  <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                  <AdminTableHeadCell>Plant</AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                  <AdminTableHeadCell className="w-20 !text-left">
                    QR
                  </AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-left w-24">Action</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredRacks.length ? (
                  paginatedRacks.map((rack, idx) => {
                    const storageLocation = storageLocationsById.get(rack.storage_location_id);
                    const warehouse = storageLocation
                      ? warehousesById.get(storageLocation.warehouse_id)
                      : undefined;
                    const plant = warehouse
                      ? plantsById.get(warehouse.plant_id)
                      : undefined;
                    return (
                      <AdminTableBodyRow
                        key={rack.id}
                        interactive={false}
                      >
                        <AdminTableCell className={`${compactCellClass} w-14 font-mono text-xs text-muted-foreground`}>
                          {(page - 1) * pageSize + idx + 1}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                           {rack.rack_code}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                           {rack.rack_name}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                           {storageLocation?.storage_location_code ??"-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                           {warehouse?.warehouse_code ??"-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                           {plant?.code ??"-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                           <AdminStatusBadge active={rack.is_active} />
                        </AdminTableCell>
                        <AdminTableCell
                          className={`${compactCellClass} text-left`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <MasterEntityQrAction
                            target={{
                              targetType:"RACK",
                              code: rack.rack_code,
                              title: rack.rack_name,
                              subtitle: `SLoc: ${storageLocation?.storage_location_code ??"-"} · WH: ${warehouse?.warehouse_code ??"-"} · Plant: ${plant?.code ??"-"}`,
                              rackCode: rack.rack_code,
                              rackName: rack.rack_name,
                              storageLocationCode: storageLocation?.storage_location_code,
                              storageLocationName: storageLocation?.storage_location_name,
                              warehouseCode: warehouse?.warehouse_code,
                              warehouseName: warehouse?.warehouse_name,
                              plantCode: plant?.code,
                              plantName: plant?.name,
                            }}
                            onOpen={setQrTarget}
                          />
                        </AdminTableCell>
                        <AdminTableCell className={`${compactCellClass} text-left`}>
                          <div className="flex justify-end gap-1.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditDialog("racks", rack);
                              }}
                              disabled={!!working}
                            >
                              <Pencil className="size-4" />
                              <span className="sr-only">Edit</span>
                            </Button>
                            {isSuperAdmin && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteRack(rack.id);
                                }}
                                disabled={!!working}
                              >
                                <Trash2 className="size-4" />
                                <span className="sr-only">Delete</span>
                              </Button>
                            )}
                          </div>
                        </AdminTableCell>
                      </AdminTableBodyRow>
                    );
                  })
                ) : (
                  <AdminTableEmptyRow colSpan={9}>
                    {sortedRacks.length
                      ?"No racks match your search."
                      :"No racks created yet."}
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
            <AdminTablePagination
              page={page}
              total={filteredRacks.length}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </AdminDataTable>
        </WorkspaceTabsContent>

        <WorkspaceTabsContent value="destination-bins" className="pt-4">
          <AdminDataTable
            title={entityMeta["destination-bins"].title}
            description={entityMeta["destination-bins"].description}
          >
            <MasterEntityToolbar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder={
                entityMeta["destination-bins"].searchPlaceholder
              }
              filteredCount={entityMeta["destination-bins"].filtered}
              totalCount={entityMeta["destination-bins"].total}
              createLabel={entityMeta["destination-bins"].createLabel}
              onCreate={() => openCreateDialog("destination-bins")}
              filters={
                <div className="w-full min-w-[14rem] sm:w-56 sm:flex-none">
                  <SearchableSelect
                    value={binWarehouseFilter}
                    onChange={(value) => {
                      if (typeof onBinWarehouseFilterChange ==="function") {
                        onBinWarehouseFilterChange(value ||"");
                      }
                    }}
                    options={warehouseFilterOptions}
                    placeholder="Filter by Warehouse"
                    searchPlaceholder="Search warehouse…"
                    disabled={binFilterLoading}
                  />
                </div>
              }
            />

            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
                  <AdminTableHeadCell>Bin</AdminTableHeadCell>
                  <AdminTableHeadCell>Name</AdminTableHeadCell>
                  <AdminTableHeadCell>Rack</AdminTableHeadCell>
                  <AdminTableHeadCell>Storage Location</AdminTableHeadCell>
                  <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
                  <AdminTableHeadCell>Plant</AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                  <AdminTableHeadCell className="w-20 !text-left">
                    QR
                  </AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-left w-24">Action</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {binFilterLoading ? (
                  <AdminTableEmptyRow colSpan={10}>
                    <PageLoader className="min-h-32" />
                  </AdminTableEmptyRow>
                ) : filteredBins.length ? (
                  paginatedBins.map((bin, idx) => {
                    const { storageLocation, rack, warehouse, plant } =
                      resolveBinHierarchy(
                        bin,
                        storageLocationsById,
                        warehousesById,
                        plantsById,
                        racksById,
                      );
                    return (
                      <AdminTableBodyRow
                        key={bin.id}
                        interactive={false}
                      >
                        <AdminTableCell className={`${compactCellClass} w-14 font-mono text-xs text-muted-foreground`}>
                          {(page - 1) * pageSize + idx + 1}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {bin.bin_code}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {bin.bin_name}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {rack?.rack_code ??"—"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {storageLocation?.storage_location_code ??"-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {warehouse?.warehouse_code ??"-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          {plant?.code ??"-"}
                        </AdminTableCell>
                        <AdminTableCell className={compactCellClass}>
                          <AdminStatusBadge active={bin.is_active} />
                        </AdminTableCell>
                        <AdminTableCell
                          className={`${compactCellClass} text-left`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <MasterEntityQrAction
                            target={{
                              targetType:"BIN",
                              code: bin.bin_code,
                              title: bin.bin_name,
                              subtitle: `Rack: ${rack?.rack_code ??"—"} · SLoc: ${storageLocation?.storage_location_code ??"-"} · WH: ${warehouse?.warehouse_code ??"-"} · Plant: ${plant?.code ??"-"}`,
                              binCode: bin.bin_code,
                              binName: bin.bin_name,
                              rackCode: rack?.rack_code,
                              rackName: rack?.rack_name,
                              storageLocationCode: storageLocation?.storage_location_code,
                              storageLocationName: storageLocation?.storage_location_name,
                              warehouseCode: warehouse?.warehouse_code,
                              warehouseName: warehouse?.warehouse_name,
                              plantCode: plant?.code,
                              plantName: plant?.name,
                            }}
                            onOpen={setQrTarget}
                          />
                        </AdminTableCell>
                        <AdminTableCell className={`${compactCellClass} text-left`}>
                          <div className="flex justify-end gap-1.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditDialog("destination-bins", bin);
                              }}
                              disabled={!!working}
                            >
                              <Pencil className="size-4" />
                              <span className="sr-only">Edit</span>
                            </Button>
                            {isSuperAdmin && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteBin(bin.id);
                                }}
                                disabled={!!working}
                              >
                                <Trash2 className="size-4" />
                                <span className="sr-only">Delete</span>
                              </Button>
                            )}
                          </div>
                        </AdminTableCell>
                      </AdminTableBodyRow>
                    );
                  })
                ) : (
                  <AdminTableEmptyRow colSpan={10}>
                    {binFilterLoading
                      ?"Loading bins for selected warehouse…"
                      : sortedBins.length
                      ?"No bins match your search."
                      : binWarehouseFilter
                        ?"No bins found for this warehouse."
                        :"No bins created yet."}
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
            <AdminTablePagination
              page={page}
              total={filteredBins.length}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </AdminDataTable>
        </WorkspaceTabsContent>

        <WorkspaceTabsContent value="suppliers" className="pt-4">
          <AdminDataTable
            title={entityMeta.suppliers.title}
            description={entityMeta.suppliers.description}
          >
            <MasterEntityToolbar
              search={search}
              onSearchChange={setSearch}
              searchPlaceholder={entityMeta.suppliers.searchPlaceholder}
              filteredCount={entityMeta.suppliers.filtered}
              totalCount={entityMeta.suppliers.total}
              createLabel={entityMeta.suppliers.createLabel}
              onCreate={() => openCreateDialog("suppliers")}
            />

            <Table>
              <TableHeader>
                <AdminTableHeaderRow>
                  <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
                  <AdminTableHeadCell>Supplier Code</AdminTableHeadCell>
                  <AdminTableHeadCell>Supplier Name</AdminTableHeadCell>
                  <AdminTableHeadCell>Display Name</AdminTableHeadCell>
                  <AdminTableHeadCell>Status</AdminTableHeadCell>
                  <AdminTableHeadCell className="!text-left w-24">Action</AdminTableHeadCell>
                </AdminTableHeaderRow>
              </TableHeader>
              <TableBody>
                {filteredSuppliers.length ? (
                  paginatedSuppliers.map((supplier, idx) => (
                    <AdminTableBodyRow
                      key={supplier.id}
                      interactive={false}
                    >
                      <AdminTableCell className={`${compactCellClass} w-14 font-mono text-xs text-muted-foreground`}>
                        {(page - 1) * pageSize + idx + 1}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        <span className="font-medium text-foreground">
                          {supplier.supplier_code}
                        </span>
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        {supplier.supplier_name}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        {supplier.supplier_display || `${supplier.supplier_code} - ${supplier.supplier_name}`}
                      </AdminTableCell>
                      <AdminTableCell className={compactCellClass}>
                        <AdminStatusBadge active={supplier.is_active} />
                      </AdminTableCell>
                      <AdminTableCell className={`${compactCellClass} text-left`}>
                        <div className="flex justify-end gap-1.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditDialog("suppliers", supplier);
                            }}
                            disabled={!!working}
                          >
                            <Pencil className="size-4" />
                            <span className="sr-only">Edit</span>
                          </Button>
                          {isSuperAdmin && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteSupplier(supplier.id);
                              }}
                              disabled={!!working}
                            >
                              <Trash2 className="size-4" />
                              <span className="sr-only">Delete</span>
                            </Button>
                          )}
                        </div>
                      </AdminTableCell>
                    </AdminTableBodyRow>
                  ))
                ) : (
                  <AdminTableEmptyRow colSpan={6}>
                    {sortedSuppliers.length
                      ? "No suppliers match your search."
                      : "No suppliers registered yet."}
                  </AdminTableEmptyRow>
                )}
              </TableBody>
            </Table>
            <AdminTablePagination
              page={page}
              total={filteredSuppliers.length}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </AdminDataTable>
        </WorkspaceTabsContent>
      </WorkspaceTabs>

      <MasterSetupCreateDialog
        activeDialog={createDialog}
        working={working}
        sortedPlants={sortedPlants}
        storageLocationWarehouses={storageLocationWarehouses}
        binWarehouses={binWarehouses}
        storageLocationsForRack={storageLocationsForRack}
        storageLocationsForBin={storageLocationsForBin}
        racksForBin={racksForBin}
        plantForm={plantForm}
        warehouseForm={warehouseForm}
        storageLocationForm={storageLocationForm}
        rackForm={rackForm}
        binForm={binForm}
        supplierForm={supplierForm}
        setPlantForm={setPlantForm}
        setWarehouseForm={setWarehouseForm}
        setStorageLocationForm={setStorageLocationForm}
        setRackForm={setRackForm}
        setBinForm={setBinForm}
        setSupplierForm={setSupplierForm}
        onOpenChange={(open) => {
          if (!open) {
            closeCreateDialog();
          }
        }}
        onSubmit={(entity) => void submitCreate(entity)}
        onCancel={(entity) => {
          clearCreateForm(entity);
          closeCreateDialog();
        }}
        mode={masterFormMode}
        flash={flash}
      />

      <MasterEntityQrDialog
        target={qrTarget}
        onOpenChange={(open) => {
          if (!open) {
            setQrTarget(null);
          }
        }}
      />
    </>
  );
}
