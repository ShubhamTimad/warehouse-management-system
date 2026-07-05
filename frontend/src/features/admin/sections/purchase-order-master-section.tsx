import { useMemo, type Dispatch, type SetStateAction } from "react";
import type {
  PurchaseOrderFormOptionsPublic,
  PurchaseOrderPublic,
} from "../../../types/api";
import {
  createPurchaseOrderItemFormState,
  type PurchaseOrderFormState,
  type PurchaseOrderItemFormState,
} from "../types";

interface PurchaseOrderMasterSectionProps {
  working: string | null;
  purchaseOrders: PurchaseOrderPublic[];
  purchaseOrderFormOptions: PurchaseOrderFormOptionsPublic;
  purchaseOrderForm: PurchaseOrderFormState;
  setPurchaseOrderForm: Dispatch<SetStateAction<PurchaseOrderFormState>>;
  onCreatePurchaseOrder: () => void;
  onResetPurchaseOrderForm: () => void;
}

function statusTone(status: string): "success" | "active" | "warning" | "danger" | "neutral" {
  const normalized = status.trim().toLowerCase();
  if (normalized.includes("received") || normalized.includes("closed")) {
    return "success";
  }
  if (normalized.includes("partial")) {
    return "warning";
  }
  if (normalized.includes("open")) {
    return "active";
  }
  if (normalized.includes("cancel") || normalized.includes("error")) {
    return "danger";
  }
  return "neutral";
}

function normalizeStatus(status: string): string {
  return status
    .split("_")
    .map((part) => (part ? `${part[0]?.toUpperCase() ?? ""}${part.slice(1).toLowerCase()}` : part))
    .join(" ");
}

export function PurchaseOrderMasterSection({
  working,
  purchaseOrders,
  purchaseOrderFormOptions,
  purchaseOrderForm,
  setPurchaseOrderForm,
  onCreatePurchaseOrder,
  onResetPurchaseOrderForm,
}: PurchaseOrderMasterSectionProps) {
  const supplierMap = useMemo(
    () => new Map(purchaseOrderFormOptions.suppliers.map((supplier) => [supplier.supplier_code, supplier])),
    [purchaseOrderFormOptions.suppliers],
  );
  const materialMap = useMemo(
    () => new Map(purchaseOrderFormOptions.materials.map((material) => [material.material_code, material])),
    [purchaseOrderFormOptions.materials],
  );
  const warehouseOptions = useMemo(
    () =>
      purchaseOrderForm.plant_id
        ? purchaseOrderFormOptions.warehouses.filter(
            (warehouse) => String(warehouse.plant_id) === purchaseOrderForm.plant_id,
          )
        : purchaseOrderFormOptions.warehouses,
    [purchaseOrderForm.plant_id, purchaseOrderFormOptions.warehouses],
  );

  function updateHeader<K extends keyof PurchaseOrderFormState>(key: K, value: PurchaseOrderFormState[K]) {
    setPurchaseOrderForm((current) => {
      if (key === "plant_id") {
        return {
          ...current,
          plant_id: String(value),
          warehouse_id: "",
        };
      }

      if (key === "supplier_code") {
        const nextCode = String(value).toUpperCase();
        const matched = supplierMap.get(nextCode);
        return {
          ...current,
          supplier_code: nextCode,
          supplier_name: matched?.supplier_name ?? current.supplier_name,
        };
      }

      if (key === "po_number") {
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

  function updateLine(rowKey: string, field: keyof PurchaseOrderItemFormState, value: string | boolean) {
    setPurchaseOrderForm((current) => ({
      ...current,
      items: current.items.map((item) => {
        if (item.rowKey !== rowKey) {
          return item;
        }

        const nextItem = {
          ...item,
          [field]: value,
        } as PurchaseOrderItemFormState;

        if (field === "material_code") {
          const normalizedCode = String(value).toUpperCase();
          nextItem.material_code = normalizedCode;
          const matched = materialMap.get(normalizedCode);
          if (matched) {
            nextItem.material_name = matched.material_name;
            nextItem.material_description = matched.material_description ?? "";
            nextItem.base_uom = matched.base_uom;
            nextItem.material_group = matched.material_group ?? "";
            nextItem.is_batch_managed = matched.is_batch_managed;
            nextItem.is_serial_managed = matched.is_serial_managed;
            if (!nextItem.uom) {
              nextItem.uom = matched.base_uom;
            }
          }
        }

        if (typeof value === "string") {
          if (field === "uom") {
            nextItem.uom = value.toUpperCase();
          } else if (field === "base_uom") {
            nextItem.base_uom = value.toUpperCase();
            if (!nextItem.uom) {
              nextItem.uom = value.toUpperCase();
            }
          } else if (field === "material_group") {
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
      items: [...current.items, createPurchaseOrderItemFormState(`po-line-${Date.now()}-${current.items.length + 1}`)],
    }));
  }

  function removeLine(rowKey: string) {
    setPurchaseOrderForm((current) => ({
      ...current,
      items:
        current.items.length > 1
          ? current.items.filter((item) => item.rowKey !== rowKey)
          : current.items,
    }));
  }

  return (
    <article className="panel-card">
      <div className="panel-head">
        <div>
          <h2>Purchase order master</h2>
          <p className="muted-copy">
            Maintain PO header and material lines here, then warehouse users can select the PO during GR creation.
          </p>
        </div>
      </div>

      <datalist id="admin-po-supplier-codes">
        {purchaseOrderFormOptions.suppliers.map((supplier) => (
          <option key={supplier.id} value={supplier.supplier_code}>
            {supplier.supplier_name}
          </option>
        ))}
      </datalist>
      <datalist id="admin-po-material-codes">
        {purchaseOrderFormOptions.materials.map((material) => (
          <option key={material.id} value={material.material_code}>
            {material.material_name}
          </option>
        ))}
      </datalist>

      <div className="form-grid goods-receipt-create-grid">
        <label>
          <span>PO number</span>
          <input
            value={purchaseOrderForm.po_number}
            onChange={(event) => updateHeader("po_number", event.target.value)}
            placeholder="PO-WMSD-0003"
          />
        </label>
        <label>
          <span>PO date</span>
          <input
            type="date"
            value={purchaseOrderForm.po_date}
            onChange={(event) => updateHeader("po_date", event.target.value)}
          />
        </label>
        <label>
          <span>Plant</span>
          <select
            value={purchaseOrderForm.plant_id}
            onChange={(event) => updateHeader("plant_id", event.target.value)}
          >
            <option value="">Select a plant</option>
            {purchaseOrderFormOptions.plants.map((plant) => (
              <option key={plant.id} value={plant.id}>
                {plant.code} · {plant.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Warehouse</span>
          <select
            value={purchaseOrderForm.warehouse_id}
            onChange={(event) => updateHeader("warehouse_id", event.target.value)}
          >
            <option value="">Select a warehouse</option>
            {warehouseOptions.map((warehouse) => (
              <option key={warehouse.id} value={warehouse.id}>
                {warehouse.warehouse_code} · {warehouse.warehouse_name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Supplier code</span>
          <input
            list="admin-po-supplier-codes"
            value={purchaseOrderForm.supplier_code}
            onChange={(event) => updateHeader("supplier_code", event.target.value)}
            placeholder="SUP-WMSD-001"
          />
        </label>
        <label>
          <span>Supplier name</span>
          <input
            value={purchaseOrderForm.supplier_name}
            onChange={(event) => updateHeader("supplier_name", event.target.value)}
            placeholder="Required only for new supplier"
          />
        </label>
        <label className="full-span">
          <span>Remarks</span>
          <textarea
            rows={2}
            value={purchaseOrderForm.remarks}
            onChange={(event) => updateHeader("remarks", event.target.value)}
            placeholder="Optional PO remarks"
          />
        </label>
      </div>

      <div className="panel-head panel-head--nested">
        <div>
          <h4>PO line items</h4>
          <p className="muted-copy">Use existing materials or create new ones directly from the PO master.</p>
        </div>
        <button type="button" className="secondary-button" onClick={() => addLine()}>
          Add line
        </button>
      </div>

      <div className="goods-receipt-line-stack">
        {purchaseOrderForm.items.map((item, index) => {
          const matchedMaterial = materialMap.get(item.material_code);

          return (
            <section key={item.rowKey} className="goods-receipt-line-card">
              <div className="panel-head panel-head--nested">
                <div>
                  <h4>PO line {index + 1}</h4>
                  <p className="muted-copy">
                    {matchedMaterial
                      ? `Existing material: ${matchedMaterial.material_name}`
                      : "Enter a new or existing material code."}
                  </p>
                </div>
                <button
                  type="button"
                  className="ghost-button"
                  onClick={() => removeLine(item.rowKey)}
                  disabled={purchaseOrderForm.items.length === 1}
                >
                  Remove
                </button>
              </div>

              <div className="form-grid goods-receipt-line-grid">
                <label>
                  <span>Material code</span>
                  <input
                    list="admin-po-material-codes"
                    value={item.material_code}
                    onChange={(event) => updateLine(item.rowKey, "material_code", event.target.value)}
                    placeholder="WMSD-MAT-001"
                  />
                </label>
                <label>
                  <span>Material name</span>
                  <input
                    value={item.material_name}
                    onChange={(event) => updateLine(item.rowKey, "material_name", event.target.value)}
                    placeholder="Required only for new material"
                  />
                </label>
                <label>
                  <span>Quantity</span>
                  <input
                    type="number"
                    min={0}
                    step="0.001"
                    value={item.quantity}
                    onChange={(event) => updateLine(item.rowKey, "quantity", event.target.value)}
                    placeholder="0"
                  />
                </label>
                <label>
                  <span>UOM</span>
                  <input
                    value={item.uom}
                    onChange={(event) => updateLine(item.rowKey, "uom", event.target.value)}
                    placeholder="EA"
                  />
                </label>
                <label>
                  <span>Base UOM</span>
                  <input
                    value={item.base_uom}
                    onChange={(event) => updateLine(item.rowKey, "base_uom", event.target.value)}
                    placeholder="EA"
                  />
                </label>
                <label>
                  <span>Material group</span>
                  <input
                    value={item.material_group}
                    onChange={(event) => updateLine(item.rowKey, "material_group", event.target.value)}
                    placeholder="RAW"
                  />
                </label>
                <label className="goods-receipt-line-toggle">
                  <input
                    type="checkbox"
                    checked={item.is_batch_managed}
                    onChange={(event) => updateLine(item.rowKey, "is_batch_managed", event.target.checked)}
                  />
                  <span>Batch managed</span>
                </label>
                <label className="goods-receipt-line-toggle">
                  <input
                    type="checkbox"
                    checked={item.is_serial_managed}
                    onChange={(event) => updateLine(item.rowKey, "is_serial_managed", event.target.checked)}
                  />
                  <span>Serial managed</span>
                </label>
                <label className="full-span">
                  <span>Material description</span>
                  <textarea
                    rows={2}
                    value={item.material_description}
                    onChange={(event) => updateLine(item.rowKey, "material_description", event.target.value)}
                    placeholder="Optional material description"
                  />
                </label>
                <label className="full-span">
                  <span>Item text</span>
                  <textarea
                    rows={2}
                    value={item.item_text}
                    onChange={(event) => updateLine(item.rowKey, "item_text", event.target.value)}
                    placeholder="Optional PO line text"
                  />
                </label>
              </div>
            </section>
          );
        })}
      </div>

      <div className="action-row section-action-row">
        <button
          type="button"
          className="primary-button"
          onClick={onCreatePurchaseOrder}
          disabled={working === "create-purchase-order"}
        >
          {working === "create-purchase-order" ? "Creating..." : "Create purchase order"}
        </button>
        <button type="button" className="secondary-button" onClick={onResetPurchaseOrderForm}>
          Clear
        </button>
      </div>

      <div className="panel-head purchase-order-list-head">
        <div>
          <h4>Created purchase orders</h4>
          <p className="muted-copy">These records are available in the warehouse GR create popup.</p>
        </div>
      </div>

      <div className="data-table compact-table">
        <table>
          <thead>
            <tr>
              <th>PO no.</th>
              <th>Date</th>
              <th>Plant</th>
              <th>Warehouse</th>
              <th>Supplier</th>
              <th>Open items</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {purchaseOrders.length ? (
              purchaseOrders.map((purchaseOrder) => (
                <tr key={purchaseOrder.id}>
                  <td>{purchaseOrder.po_number}</td>
                  <td>{purchaseOrder.po_date}</td>
                  <td>{purchaseOrder.plant_code ?? "-"}</td>
                  <td>{purchaseOrder.warehouse_code ?? "-"}</td>
                  <td>{purchaseOrder.supplier_name}</td>
                  <td>{purchaseOrder.open_item_count}</td>
                  <td>
                    <span className={`status-badge status-badge--${statusTone(purchaseOrder.status)}`}>
                      {normalizeStatus(purchaseOrder.status)}
                    </span>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="empty-state-cell">
                  No purchase orders created yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </article>
  );
}
