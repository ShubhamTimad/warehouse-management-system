import { AppSelect } from "@/components/ui/select";
import { useEffect, useMemo, useState } from "react";
import {
  AdminPanel,
  AdminPillBadge,
  AdminTableCell,
  AdminTableEmptyRow,
  AdminTableHeadCell,
  AdminTableHeaderRow,
  adminTextareaClass,
} from "@/components/layout/admin-ui";
import { AdminTableBodyRow, AdminTablePagination } from "@/components/layout/list-page-ui";
import { Button } from"@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from"@/components/ui/table";

import { createPurchaseOrderItemFormState } from"../types";
import {
  MasterField,
  MasterFormActions,
  MasterFormGrid,
  masterInputClass,
  masterSelectClass,
} from"../components/master-setup-ui";

function statusTone(status) {
  const normalized = status.trim().toLowerCase();
  if (normalized.includes("received") || normalized.includes("closed")) {
    return"success";
  }
  if (normalized.includes("partial")) {
    return"warning";
  }
  if (normalized.includes("open")) {
    return"primary";
  }
  if (normalized.includes("cancel") || normalized.includes("error")) {
    return"danger";
  }
  return"neutral";
}

function normalizeStatus(status) {
  return status
    .split("_")
    .map((part) =>
      part
        ? `${part[0]?.toUpperCase() ??""}${part.slice(1).toLowerCase()}`
        : part,
    )
    .join("");
}

export function PurchaseOrderMasterSection({
  working,
  purchaseOrders = [],
  purchaseOrderFormOptions,
  purchaseOrderForm,
  setPurchaseOrderForm,
  onCreatePurchaseOrder,
  onResetPurchaseOrderForm,
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const totalPages = Math.max(1, Math.ceil((purchaseOrders || []).length / pageSize));
  const paginatedPurchaseOrders = useMemo(() => {
    return (purchaseOrders || []).slice((page - 1) * pageSize, page * pageSize);
  }, [purchaseOrders, page, pageSize]);
  const supplierMap = useMemo(
    () =>
      new Map(
        (purchaseOrderFormOptions?.suppliers || []).map((supplier) => [
          supplier.supplier_code,
          supplier,
        ]),
      ),
    [purchaseOrderFormOptions?.suppliers],
  );
  const materialMap = useMemo(
    () =>
      new Map(
        purchaseOrderFormOptions.materials.map((material) => [
          material.material_code,
          material,
        ]),
      ),
    [purchaseOrderFormOptions.materials],
  );
  const warehouseOptions = useMemo(
    () =>
      purchaseOrderForm.plant_id
        ? purchaseOrderFormOptions.warehouses.filter(
          (warehouse) =>
            String(warehouse.plant_id) === purchaseOrderForm.plant_id,
        )
        : purchaseOrderFormOptions.warehouses,
    [purchaseOrderForm.plant_id, purchaseOrderFormOptions.warehouses],
  );

  useEffect(() => {
    const plants = purchaseOrderFormOptions?.plants || [];
    if (!purchaseOrderForm.plant_id && plants.length === 1) {
      setPurchaseOrderForm((current) => ({
        ...current,
        plant_id: String(plants[0].id),
        warehouse_id: "",
      }));
      return;
    }
    if (
      purchaseOrderForm.plant_id &&
      !purchaseOrderForm.warehouse_id &&
      warehouseOptions.length === 1
    ) {
      setPurchaseOrderForm((current) => ({
        ...current,
        warehouse_id: String(warehouseOptions[0].id),
      }));
    }
  }, [
    purchaseOrderForm.plant_id,
    purchaseOrderForm.warehouse_id,
    purchaseOrderFormOptions?.plants,
    warehouseOptions,
    setPurchaseOrderForm,
  ]);

  function updateHeader(key, value) {
    setPurchaseOrderForm((current) => {
      if (key ==="plant_id") {
        return {
          ...current,
          plant_id: String(value),
          warehouse_id:"",
        };
      }

      if (key ==="supplier_code") {
        const nextCode = String(value).toUpperCase();
        const matched = supplierMap.get(nextCode);
        return {
          ...current,
          supplier_code: nextCode,
          supplier_name: matched?.supplier_name ?? current.supplier_name,
        };
      }

      if (key ==="po_number") {
        return {
          ...current,
          po_number: String(value).toUpperCase(),
        };
      }

      return {
        ...current,
        [key]: value,
      };
    });
  }

  function updateLine(rowKey, field, value) {
    setPurchaseOrderForm((current) => ({
      ...current,
      items: current.items.map((item) => {
        if (item.rowKey !== rowKey) {
          return item;
        }

        const nextItem = {
          ...item,
          [field]: value,
        };

        if (field ==="material_code") {
          const normalizedCode = String(value).toUpperCase();
          nextItem.material_code = normalizedCode;
          const matched = materialMap.get(normalizedCode);
          if (matched) {
            nextItem.material_name = matched.material_name;
            nextItem.material_description = matched.material_description ??"";
            nextItem.base_uom = matched.base_uom;
            nextItem.material_group = matched.material_group ??"";
            nextItem.is_batch_managed = matched.is_batch_managed;
            nextItem.is_serial_managed = matched.is_serial_managed;
            if (!nextItem.uom) {
              nextItem.uom = matched.base_uom;
            }
          }
        }

        if (typeof value ==="string") {
          if (field ==="uom") {
            nextItem.uom = value.toUpperCase();
          } else if (field ==="base_uom") {
            nextItem.base_uom = value.toUpperCase();
            if (!nextItem.uom) {
              nextItem.uom = value.toUpperCase();
            }
          } else if (field ==="material_group") {
            nextItem.material_group = value.toUpperCase();
          }
        }

        return nextItem;
      }),
    }));
  }

  function addLine() {
    setPurchaseOrderForm((current) => ({
      ...current,
      items: [
        ...current.items,
        createPurchaseOrderItemFormState(
          `po-line-${Date.now()}-${current.items.length + 1}`,
        ),
      ],
    }));
  }

  function removeLine(rowKey) {
    setPurchaseOrderForm((current) => ({
      ...current,
      items:
        current.items.length > 1
          ? current.items.filter((item) => item.rowKey !== rowKey)
          : current.items,
    }));
  }

  function handleSelectPo(po) {
    setPurchaseOrderForm({
      po_number: po.po_number ||"",
      po_date: po.po_date ||"",
      plant_id: String(po.plant_id ||""),
      warehouse_id: String(po.warehouse_id ||""),
      supplier_code: po.supplier_code ||"",
      supplier_name: po.supplier_name ||"",
      remarks: po.remarks ||"",
      items:
        Array.isArray(po.items) && po.items.length
          ? po.items.map((item, idx) => ({
              rowKey: `po-item-${item.id || idx}-${Date.now()}`,
              material_code: item.material_code ||"",
              material_name: item.material_name ||"",
              material_description: item.material_description ||"",
              ordered_quantity: String(item.ordered_quantity ?? item.quantity ??""),
              uom: item.uom || item.base_uom ||"",
              base_uom: item.base_uom || item.uom ||"",
              unit_price: String(item.unit_price ??""),
              currency: item.currency ||"USD",
              material_group: item.material_group ||"",
              is_batch_managed: Boolean(item.is_batch_managed),
              is_serial_managed: Boolean(item.is_serial_managed),
            }))
          : [createPurchaseOrderItemFormState("po-line-1")],
    });
    window.scrollTo({ top: 0, behavior:"smooth" });
  }

  return (
    <div className="space-y-4">
      <AdminPanel
        title="Purchase Order Master"
        description="Maintain PO Header and Material Lines Here, Then Warehouse User Can Select the PO During GR Creation."
        contentClassName="space-y-6 p-4"
      >
        <datalist id="admin-po-supplier-codes">
          {(purchaseOrderFormOptions?.suppliers || []).map((supplier) => (
            <option key={supplier.id} value={supplier.supplier_code}>
              {supplier.supplier_name}
            </option>
          ))}
        </datalist>
        <datalist id="admin-po-material-codes">
          {(purchaseOrderFormOptions?.materials || []).map((material) => (
            <option key={material.id} value={material.material_code}>
              {material.material_name}
            </option>
          ))}
        </datalist>

        <MasterFormGrid className="lg:grid-cols-3">
          <MasterField label="PO NO.">
            <input
              className={masterInputClass}
              value={purchaseOrderForm.po_number}
              onChange={(event) =>
                updateHeader("po_number", event.target.value)
              }
              placeholder="PO-WMSD-0003"
            />
          </MasterField>
          <MasterField label="PO Date">
            <Input
              type="date"
              className={masterInputClass}
              value={purchaseOrderForm.po_date}
              onChange={(event) => updateHeader("po_date", event.target.value)}
            />
          </MasterField>
          <MasterField label="Plant">
            <AppSelect
              className={masterSelectClass}
              value={purchaseOrderForm.plant_id}
              onChange={(event) => updateHeader("plant_id", event.target.value)}
            >
              <option value="">Select a Plant</option>
              {purchaseOrderFormOptions.plants.map((plant) => (
                <option key={plant.id} value={plant.id}>
                  {plant.code} · {plant.name}
                </option>
              ))}
            </AppSelect>
          </MasterField>
          <MasterField label="Warehouse">
            <AppSelect
              className={masterSelectClass}
              value={purchaseOrderForm.warehouse_id}
              onChange={(event) =>
                updateHeader("warehouse_id", event.target.value)
              }
            >
              <option value="">Select a Warehouse</option>
              {warehouseOptions.map((warehouse) => (
                <option key={warehouse.id} value={warehouse.id}>
                  {warehouse.warehouse_code} · {warehouse.warehouse_name}
                </option>
              ))}
            </AppSelect>
          </MasterField>
          <MasterField label="Supplier Code">
            <input
              list="admin-po-supplier-codes"
              className={masterInputClass}
              value={purchaseOrderForm.supplier_code}
              onChange={(event) =>
                updateHeader("supplier_code", event.target.value)
              }
              placeholder="SUP-WMSD-001"
            />
          </MasterField>
          <MasterField label="Supplier Name">
            <input
              className={masterInputClass}
              value={purchaseOrderForm.supplier_name}
              onChange={(event) =>
                updateHeader("supplier_name", event.target.value)
              }
              placeholder="Required Only for New Supplier"
            />
          </MasterField>
          <MasterField label="Remarks" className="lg:col-span-3">
            <textarea
              rows={2}
              className={adminTextareaClass}
              value={purchaseOrderForm.remarks}
              onChange={(event) => updateHeader("remarks", event.target.value)}
              placeholder="Optional PO Remarks"
            />
          </MasterField>
        </MasterFormGrid>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-foreground">
                PO line item
              </h4>
              <p className="text-xs text-muted-foreground">
                Use existing materials or create new ones directly from the PO
                master.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => addLine()}
            >
              Add Line
            </Button>
          </div>

          <div className="space-y-4">
            {purchaseOrderForm.items.map((item, index) => {
              const matchedMaterial = materialMap.get(item.material_code);

              return (
                <section
                  key={item.rowKey}
                  className="rounded-[var(--app-radius-surface)] border border-border/70 bg-muted/15 p-4"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-semibold text-foreground">
                        PO line {index + 1}
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        {matchedMaterial
                          ? `Existing material: ${matchedMaterial.material_name}`
                          :"Enter a new or existing material code."}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeLine(item.rowKey)}
                      disabled={purchaseOrderForm.items.length === 1}
                    >
                      Remove
                    </Button>
                  </div>

                  <MasterFormGrid className="lg:grid-cols-3">
                    <MasterField label="Material Code">
                      <input
                        list="admin-po-material-codes"
                        className={masterInputClass}
                        value={item.material_code}
                        onChange={(event) =>
                          updateLine(
                            item.rowKey,"material_code",
                            event.target.value,
                          )
                        }
                        placeholder="WMSD-MAT-001"
                      />
                    </MasterField>
                    <MasterField label="Material Description">
                      <input
                        className={masterInputClass}
                        value={item.material_name}
                        onChange={(event) =>
                          updateLine(
                            item.rowKey,"material_name",
                            event.target.value,
                          )
                        }
                        placeholder="Required Only for New Material"
                      />
                    </MasterField>
                    <MasterField label="Quantity">
                      <input
                        type="number"
                        min={0}
                        step="0.001"
                        className={masterInputClass}
                        value={item.quantity}
                        onChange={(event) =>
                          updateLine(
                            item.rowKey,"quantity",
                            event.target.value,
                          )
                        }
                        placeholder="0"
                      />
                    </MasterField>
                    <MasterField label="UOM">
                      <input
                        className={masterInputClass}
                        value={item.uom}
                        onChange={(event) =>
                          updateLine(item.rowKey,"uom", event.target.value)
                        }
                        placeholder="EA"
                      />
                    </MasterField>
                    <MasterField label="Base UOM">
                      <input
                        className={masterInputClass}
                        value={item.base_uom}
                        onChange={(event) =>
                          updateLine(
                            item.rowKey,"base_uom",
                            event.target.value,
                          )
                        }
                        placeholder="EA"
                      />
                    </MasterField>
                    <MasterField label="Material Group">
                      <input
                        className={masterInputClass}
                        value={item.material_group}
                        onChange={(event) =>
                          updateLine(
                            item.rowKey,"material_group",
                            event.target.value,
                          )
                        }
                        placeholder="RAW"
                      />
                    </MasterField>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={item.is_batch_managed}
                        onChange={(event) =>
                          updateLine(
                            item.rowKey,"is_batch_managed",
                            event.target.checked,
                          )
                        }
                      />

                      <span>Batch Managed</span>
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={item.is_serial_managed}
                        onChange={(event) =>
                          updateLine(
                            item.rowKey,"is_serial_managed",
                            event.target.checked,
                          )
                        }
                      />

                      <span>Serial Managed</span>
                    </label>
                    <MasterField
                      label="Material Description"
                      className="lg:col-span-3"
                    >
                      <textarea
                        rows={2}
                        className={adminTextareaClass}
                        value={item.material_description}
                        onChange={(event) =>
                          updateLine(
                            item.rowKey,"material_description",
                            event.target.value,
                          )
                        }
                        placeholder="Optional Material Description"
                      />
                    </MasterField>
                    <MasterField label="Item Text" className="lg:col-span-3">
                      <textarea
                        rows={2}
                        className={adminTextareaClass}
                        value={item.item_text}
                        onChange={(event) =>
                          updateLine(
                            item.rowKey,"item_text",
                            event.target.value,
                          )
                        }
                        placeholder="Optional PO Line Text"
                      />
                    </MasterField>
                  </MasterFormGrid>
                </section>
              );
            })}
          </div>
        </div>

        <MasterFormActions>
          <Button
            type="button"
            onClick={onCreatePurchaseOrder}
            disabled={working ==="create-purchase-order"}
          >
            {working ==="create-purchase-order"
              ?"Creating..."
              :"Create purchase order"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onResetPurchaseOrderForm}
          >
            Clear
          </Button>
        </MasterFormActions>
      </AdminPanel>

      <AdminPanel
        title="Created Purchase Order"
        description="These Record Are Available in the Warehouse GR Create Popup."
      >
        <Table>
          <TableHeader>
            <AdminTableHeaderRow>
              <AdminTableHeadCell className="w-14">Sr. No.</AdminTableHeadCell>
              <AdminTableHeadCell>PO No.</AdminTableHeadCell>
              <AdminTableHeadCell>Date</AdminTableHeadCell>
              <AdminTableHeadCell>Plant</AdminTableHeadCell>
              <AdminTableHeadCell>Warehouse</AdminTableHeadCell>
              <AdminTableHeadCell>Supplier</AdminTableHeadCell>
              <AdminTableHeadCell>Open Item</AdminTableHeadCell>
              <AdminTableHeadCell>Status</AdminTableHeadCell>
              <AdminTableHeadCell>Action</AdminTableHeadCell>
            </AdminTableHeaderRow>
          </TableHeader>
          <TableBody>
            {purchaseOrders.length ? (
              paginatedPurchaseOrders.map((purchaseOrder, idx) => (
                <AdminTableBodyRow
                  key={purchaseOrder.id}
                  interactive={false}
                >
                  <AdminTableCell className="w-14 font-mono text-xs text-muted-foreground">
                    {(page - 1) * pageSize + idx + 1}
                  </AdminTableCell>
                  <AdminTableCell className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {purchaseOrder.po_number}
                  </AdminTableCell>
                  <AdminTableCell>{purchaseOrder.po_date}</AdminTableCell>
                  <AdminTableCell>
                    {purchaseOrder.plant_code ??"-"}
                  </AdminTableCell>
                  <AdminTableCell>
                    {purchaseOrder.warehouse_code ??"-"}
                  </AdminTableCell>
                  <AdminTableCell>{purchaseOrder.supplier_name}</AdminTableCell>
                  <AdminTableCell>
                    {purchaseOrder.open_item_count}
                  </AdminTableCell>
                  <AdminTableCell>
                    <AdminPillBadge tone={statusTone(purchaseOrder.status)}>
                      {normalizeStatus(purchaseOrder.status)}
                    </AdminPillBadge>
                  </AdminTableCell>
                  <AdminTableCell className="w-16 text-right">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      className="h-7 text-xs"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelectPo(purchaseOrder);
                      }}
                    >
                      Details
                    </Button>
                  </AdminTableCell>
                </AdminTableBodyRow>
              ))
            ) : (
              <AdminTableEmptyRow colSpan={9}>
                No purchase orders created yet.
              </AdminTableEmptyRow>
            )}
          </TableBody>
        </Table>
        <AdminTablePagination
          page={page}
          totalPages={totalPages}
          total={(purchaseOrders || []).length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </AdminPanel>
    </div>
  );
}
