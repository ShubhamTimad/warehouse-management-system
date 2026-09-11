import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Download, Plus, Search } from "lucide-react";
import {
  AdminDataTable,
  AdminTableBodyRow,
  ListPageHeader,
} from "@/components/layout/list-page-ui";
import {
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
} from "@/components/layout/admin-ui";
import { MaterialMasterCreateView } from "@/features/materials/material-master-create-view";
import { MaterialMasterDetailView } from "@/features/materials/material-master-detail-view";
import { materialToFormState } from "@/features/materials/material-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableHeader } from "@/components/ui/table";
import { ImageLightboxModal } from "@/components/ui/image-lightbox-modal";
import { cn } from "@/lib/utils";
import { formatUomDisplay } from "@/pages/workspace/workspace-shared";

const compactCellClass = "!h-auto !min-h-0 !py-2.5 !align-middle";
const compactHeadClass = "!h-auto !py-2.5 !align-middle !text-[13px] !tracking-[0.04em]";
const materialColClass = "min-w-[170px] w-[18%]";
const descriptionColClass = "min-w-[220px] w-[26%]";
const groupColClass = "min-w-[110px] w-[12%]";
const uomColClass = "min-w-[65px] w-[7%]";
const reorderColClass = "min-w-[110px] w-[11%] !px-2";
const statusColClass = "min-w-[130px] w-[13%] !px-2";
const availableQtyColClass = "min-w-[110px] w-[11%] !px-2";
const openColClass = "w-12 !px-2 text-right";

function CenteredColHead({ children }) {
  return (
    <span className="flex w-full items-center justify-center text-center">
      {children}
    </span>
  );
}

function CenteredColValue({ children, className }) {
  return (
    <div
      className={cn(
        "flex w-full items-center justify-center text-center",
        className,
      )}
    >
      {children}
    </div>
  );
}

function formatQty(value) {
  if (Number.isInteger(value)) return value.toLocaleString();
  return value.toLocaleString(undefined, { maximumFractionDigits: 3 });
}

function materialStockStatus(inventoryQty, reorderLevel) {
  const qty = Number(inventoryQty) || 0;
  const hasReorder = reorderLevel != null && reorderLevel !== "";
  const reorder = hasReorder ? Number(reorderLevel) : null;

  if (qty <= 0) return "Out of Stock";
  if (hasReorder && qty <= reorder) return "Low Stock";
  return "Sufficient Stock";
}

function matchesMaterialSearch(material, query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return true;
  return (
    material.material_code.toLowerCase().includes(normalized) ||
    material.material_name.toLowerCase().includes(normalized) ||
    (material.material_description ?? "").toLowerCase().includes(normalized) ||
    (material.material_group ?? "").toLowerCase().includes(normalized) ||
    material.base_uom.toLowerCase().includes(normalized)
  );
}

function MaterialToolbar({
  search,
  onSearchChange,
  filteredCount,
  totalCount,
  canCreate,
  onExport,
  onCreate,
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
          placeholder="Search material no., name, group, or UOM"
          className="h-9 border-border/60 bg-background pl-9 text-sm shadow-none"
        />
      </div>
      <span className="text-xs font-medium text-muted-foreground">
        {filteredCount === totalCount
          ? `${totalCount} records`
          : `${filteredCount} / ${totalCount}`}
      </span>
      {onExport || (canCreate && onCreate) ? (
        <div className="flex items-center gap-2">
          {onExport ? (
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
          ) : null}
          {canCreate && onCreate ? (
            <Button type="button" size="sm" className="h-9" onClick={onCreate}>
              <Plus className="size-4" aria-hidden />
              Create
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function MaterialMasterSection({
  working,
  materials = [],
  inventoryByMaterialCode = new Map(),
  materialForm,
  emptyMaterialForm,
  selectedMaterial,
  selectedMaterialQuants,
  selectedMaterialGoodsReceipts,
  selectedMaterialMovementHistory,
  detailLoading,
  goodsReceiptsLoading,
  movementHistoryLoading,
  canCreate = true,
  embedded = false,
  setMaterialForm,
  onOpenMaterial,
  onCloseMaterial,
  onCreateMaterial,
  onUpdateMaterial,
  onExportMaterials,
  onViewChange,
}) {
  const [search, setSearch] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);

  const activeView = isCreating
    ? "create"
    : isEditing && selectedMaterial
      ? "edit"
      : selectedMaterial
        ? "detail"
        : "list";

  useEffect(() => {
    onViewChange?.(activeView);
  }, [activeView, onViewChange]);

  const filteredMaterials = useMemo(
    () =>
      [...materials]
        .filter((material) => matchesMaterialSearch(material, search))
        .sort((left, right) =>
          left.material_code.localeCompare(right.material_code),
        ),
    [materials, search],
  );

  function openCreatePage() {
    setMaterialForm(emptyMaterialForm);
    setIsCreating(true);
  }

  function closeCreatePage() {
    setIsCreating(false);
    setMaterialForm(emptyMaterialForm);
  }

  function openEditPage() {
    if (!selectedMaterial) return;
    setMaterialForm(materialToFormState(selectedMaterial));
    setIsEditing(true);
  }

  function closeEditPage() {
    setIsEditing(false);
    setMaterialForm(emptyMaterialForm);
  }

  async function handleCreate() {
    try {
      await onCreateMaterial();
      setIsCreating(false);
    } catch {
      // Stay on create page when validation or API errors occur.
    }
  }

  async function handleUpdate() {
    try {
      await onUpdateMaterial();
      setIsEditing(false);
    } catch {
      // Stay on edit page when validation or API errors occur.
    }
  }

  if (isCreating) {
    return (
      <MaterialMasterCreateView
        working={working === "create-material"}
        materialForm={materialForm}
        setMaterialForm={setMaterialForm}
        onBack={closeCreatePage}
        onSubmit={handleCreate}
      />
    );
  }

  if (isEditing && selectedMaterial) {
    return (
      <MaterialMasterCreateView
        mode="edit"
        working={working === "update-material"}
        materialForm={materialForm}
        setMaterialForm={setMaterialForm}
        onBack={closeEditPage}
        onSubmit={handleUpdate}
      />
    );
  }

  if (selectedMaterial) {
    return (
      <MaterialMasterDetailView
        material={selectedMaterial}
        quants={selectedMaterialQuants}
        goodsReceipts={selectedMaterialGoodsReceipts}
        movementHistory={selectedMaterialMovementHistory}
        loading={detailLoading}
        goodsReceiptsLoading={goodsReceiptsLoading}
        movementHistoryLoading={movementHistoryLoading}
        canEdit={canCreate}
        onBack={onCloseMaterial}
        onEdit={openEditPage}
      />
    );
  }

  const listPanel = (
    <AdminDataTable
      className="min-h-[20rem] flex-1"
      contentClassName="flex min-h-0 flex-1 flex-col"
    >
      <MaterialToolbar
        search={search}
        onSearchChange={setSearch}
        filteredCount={filteredMaterials.length}
        totalCount={materials.length}
        canCreate={embedded ? canCreate : false}
        onExport={embedded ? onExportMaterials : undefined}
        onCreate={embedded ? openCreatePage : undefined}
      />

      <Table>
        <TableHeader>
          <AdminTableHeaderRow>
            <AdminTableHeadCell
              className={cn(compactHeadClass, materialColClass)}
            >
              Material no.
            </AdminTableHeadCell>

            <AdminTableHeadCell
              className={cn(compactHeadClass, descriptionColClass)}
            >
              Description
            </AdminTableHeadCell>

            <AdminTableHeadCell
              className={cn(compactHeadClass, groupColClass)}
            >
              Group
            </AdminTableHeadCell>

            <AdminTableHeadCell className={cn(compactHeadClass, uomColClass)}>
              UOM
            </AdminTableHeadCell>

            <AdminTableHeadCell
              className={cn(compactHeadClass, reorderColClass)}
            >
              <CenteredColHead>Reorder Value</CenteredColHead>
            </AdminTableHeadCell>

            <AdminTableHeadCell
              className={cn(compactHeadClass, statusColClass)}
            >
              <CenteredColHead>Status</CenteredColHead>
            </AdminTableHeadCell>

            <AdminTableHeadCell
              className={cn(compactHeadClass, availableQtyColClass, "!text-left")}
            >
              Available Qty
            </AdminTableHeadCell>

            <AdminTableHeadCell className={cn(compactHeadClass, openColClass)}>Action</AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {filteredMaterials.length ? (
            filteredMaterials.map((material) => {
              const inventoryQty =
                inventoryByMaterialCode?.get?.(material.material_code) ?? 0;
              const reorderValue = material.reorder_level;
              const status = materialStockStatus(inventoryQty, reorderValue);
              const isOutOfStock = status === "Out of Stock";
              const isLowStock = status === "Low Stock";

              return (
                <AdminTableBodyRow
                  key={material.id}
                  onClick={() => onOpenMaterial(material)}
                >
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      materialColClass,
                      "font-mono text-sm font-normal",
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      {material.image_url ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewImage({
                              src: material.image_url,
                              title: material.material_code,
                              subtitle: material.material_name,
                            });
                          }}
                          title="Click to enlarge image"
                          className="size-7 shrink-0 overflow-hidden rounded-md border border-border/80 transition-all hover:scale-110 hover:ring-2 hover:ring-primary/50 cursor-pointer"
                        >
                          <img
                            src={material.image_url}
                            alt=""
                            className="size-full object-cover"
                          />
                        </button>
                      ) : (
                        <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted/40 text-muted-foreground border border-border/50 text-[10px] font-semibold">
                          {material.material_code.slice(0, 2)}
                        </div>
                      )}
                      <span className="whitespace-nowrap font-medium text-foreground">{material.material_code}</span>
                    </div>
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      descriptionColClass,
                      "truncate font-medium",
                    )}
                  >
                    {material.material_name}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      groupColClass,
                      "truncate font-medium",
                    )}
                  >
                    {material.material_group ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, uomColClass, "font-medium")}
                  >
                    {formatUomDisplay(material.base_uom)}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, reorderColClass)}
                  >
                    <CenteredColValue className="tabular-nums">
                      {reorderValue != null && reorderValue !== "" ? (
                        <span className="font-medium text-foreground">
                          {formatQty(Number(reorderValue))}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </CenteredColValue>
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(compactCellClass, statusColClass)}
                  >
                    <CenteredColValue>
                      {isOutOfStock ? (
                        <AdminPillBadge tone="danger">Out of Stock</AdminPillBadge>
                      ) : isLowStock ? (
                        <AdminPillBadge tone="warning">Low Stock</AdminPillBadge>
                      ) : (
                        <AdminPillBadge tone="success">
                          Sufficient Stock
                        </AdminPillBadge>
                      )}
                    </CenteredColValue>
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      availableQtyColClass,
                      "!text-left tabular-nums",
                    )}
                  >
                    {inventoryQty > 0 ? (
                      <span className="font-semibold text-foreground">
                        {formatQty(inventoryQty)}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </AdminTableCell>
                  <AdminTableCell
                    className={cn(
                      compactCellClass,
                      openColClass,
                      "text-muted-foreground/50",
                    )}
                  >
                    <ChevronRight className="ml-auto size-4" aria-hidden />
                  </AdminTableCell>
                </AdminTableBodyRow>
              );
            })
          ) : (
            <AdminTableEmptyRow colSpan={8}>
              {materials.length
                ? "No matching materials."
                : "No materials yet."}
            </AdminTableEmptyRow>
          )}
        </TableBody>
      </Table>
    </AdminDataTable>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {!embedded ? (
        <ListPageHeader
          title="Materials"
          actions={
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onExportMaterials}
              >
                <Download className="size-4" aria-hidden />
                Export
              </Button>
              {canCreate ? (
                <Button type="button" size="sm" onClick={openCreatePage}>
                  <Plus className="size-4" aria-hidden />
                  Create
                </Button>
              ) : null}
            </>
          }
        />
      ) : null}

      {embedded ? (
        listPanel
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">{listPanel}</div>
      )}

      <ImageLightboxModal
        isOpen={Boolean(previewImage)}
        onClose={() => setPreviewImage(null)}
        src={previewImage?.src}
        title={previewImage?.title}
        subtitle={previewImage?.subtitle}
      />
    </div>
  );
}
