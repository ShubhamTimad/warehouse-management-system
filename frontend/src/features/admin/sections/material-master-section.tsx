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
import { cn } from "@/lib/utils";
import { formatUomDisplay } from "@/pages/workspace/workspace-shared";
import type { InventoryQuantPublic, MaterialGoodsReceiptHistoryPublic, MaterialMovementHistoryPublic, MaterialPublic } from "../../../types/api";
import type { MaterialFormState } from "../types";

export type MaterialMasterView = "list" | "detail" | "create" | "edit";

interface MaterialMasterSectionProps {
  working: string | null;
  materials: MaterialPublic[];
  inventoryByMaterialCode: Map<string, number>;
  materialForm: MaterialFormState;
  emptyMaterialForm: MaterialFormState;
  selectedMaterial: MaterialPublic | null;
  selectedMaterialQuants: InventoryQuantPublic[];
  selectedMaterialGoodsReceipts: MaterialGoodsReceiptHistoryPublic[];
  selectedMaterialMovementHistory: MaterialMovementHistoryPublic | null;
  detailLoading: boolean;
  goodsReceiptsLoading: boolean;
  movementHistoryLoading: boolean;
  canCreate?: boolean;
  embedded?: boolean;
  setMaterialForm: React.Dispatch<React.SetStateAction<MaterialFormState>>;
  onOpenMaterial: (material: MaterialPublic) => void;
  onCloseMaterial: () => void;
  onCreateMaterial: () => void | Promise<void>;
  onUpdateMaterial: () => void | Promise<void>;
  onExportMaterials: () => void;
  onViewChange?: (view: MaterialMasterView) => void;
}

const compactCellClass = "py-2.5";

function formatQty(value: number): string {
  if (Number.isInteger(value)) return value.toLocaleString();
  return value.toLocaleString(undefined, { maximumFractionDigits: 3 });
}

function matchesMaterialSearch(material: MaterialPublic, query: string): boolean {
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
}: {
  search: string;
  onSearchChange: (value: string) => void;
  filteredCount: number;
  totalCount: number;
  canCreate: boolean;
  onExport: () => void;
  onCreate: () => void;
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
      <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
        {filteredCount === totalCount ? `${totalCount} records` : `${filteredCount} / ${totalCount}`}
      </span>
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" size="sm" className="h-9" onClick={onExport}>
          <Download className="size-4" aria-hidden />
          Export
        </Button>
        {canCreate ? (
          <Button type="button" size="sm" className="h-9" onClick={onCreate}>
            <Plus className="size-4" aria-hidden />
            Create
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function MaterialMasterSection({
  working,
  materials,
  inventoryByMaterialCode,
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
}: MaterialMasterSectionProps) {
  const [search, setSearch] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const activeView: MaterialMasterView = isCreating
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
        .sort((left, right) => left.material_code.localeCompare(right.material_code)),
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
    <AdminDataTable className="min-h-[20rem] flex-1" contentClassName="flex min-h-0 flex-1 flex-col">
      <MaterialToolbar
        search={search}
        onSearchChange={setSearch}
        filteredCount={filteredMaterials.length}
        totalCount={materials.length}
        canCreate={canCreate}
        onExport={onExportMaterials}
        onCreate={openCreatePage}
      />
      <Table>
        <TableHeader>
          <AdminTableHeaderRow>
            <AdminTableHeadCell>Material no.</AdminTableHeadCell>
            <AdminTableHeadCell>Description</AdminTableHeadCell>
            <AdminTableHeadCell>Group</AdminTableHeadCell>
            <AdminTableHeadCell>UOM</AdminTableHeadCell>
            <AdminTableHeadCell className="text-right">Inventory</AdminTableHeadCell>
            <AdminTableHeadCell className="w-10">
              <span className="sr-only">Open</span>
            </AdminTableHeadCell>
          </AdminTableHeaderRow>
        </TableHeader>
        <TableBody>
          {filteredMaterials.length ? (
            filteredMaterials.map((material) => {
              const inventoryQty = inventoryByMaterialCode.get(material.material_code) ?? 0;
              return (
                <AdminTableBodyRow key={material.id} onClick={() => onOpenMaterial(material)}>
                  <AdminTableCell className={cn(compactCellClass, "font-mono text-sm font-semibold")}>
                    {material.material_code}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "max-w-[16rem] truncate font-medium")}>
                    {material.material_name}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "text-muted-foreground")}>
                    {material.material_group ?? "—"}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "text-muted-foreground")}>
                    {formatUomDisplay(material.base_uom)}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "text-right tabular-nums")}>
                    {inventoryQty > 0 ? (
                      <span className="font-semibold text-foreground">{formatQty(inventoryQty)}</span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </AdminTableCell>
                  <AdminTableCell className={cn(compactCellClass, "w-10 text-muted-foreground/50")}>
                    <ChevronRight className="ml-auto size-4" aria-hidden />
                  </AdminTableCell>
                </AdminTableBodyRow>
              );
            })
          ) : (
            <AdminTableEmptyRow colSpan={6}>
              {materials.length ? "No matching materials." : "No materials yet."}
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
              <Button type="button" variant="outline" size="sm" onClick={onExportMaterials}>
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

      {embedded ? listPanel : <div className="flex min-h-0 flex-1 flex-col">{listPanel}</div>}
    </div>
  );
}
