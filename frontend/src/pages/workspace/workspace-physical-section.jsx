import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/context/auth-context";
import { api } from "@/lib/api";
import { WorkspaceSplitPanel } from "@/components/layout/workspace-split-panel";
import { formatDate, StatusBadge } from "./workspace-shared";
import { renderError } from "./workspace-helpers";

export function WorkspacePhysicalSection({
  activePage,
}) {
  const auth = useAuth();
  const permissions = auth.permissions;

  // Permissions
  const canCountPhysical = permissions.includes("warehouse_ops.physical_inventory.count");
  const canVerifyPhysical = permissions.includes("warehouse_ops.physical_inventory.verify");

  // State
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(null);
  const [physicalDocs, setPhysicalDocs] = useState([]);
  const [physicalItems, setPhysicalItems] = useState([]);
  const [selectedPhysicalDoc, setSelectedPhysicalDoc] = useState(null);
  const [selectedPhysicalItem, setSelectedPhysicalItem] = useState(null);

  // Forms
  const [countedQty, setCountedQty] = useState("");
  const [countRemarks, setCountRemarks] = useState("");
  const [verifyRemarks, setVerifyRemarks] = useState("");

  async function loadPhysicalData() {
    try {
      const response = await api.get("/warehouse/physical-inventory?limit=100", { auth: true });
      setPhysicalDocs(response);
    } catch (err) {
      toast.error(renderError(err, "Failed to load physical inventory documents"));
    }
  }

  useEffect(() => {
    setLoading(true);
    loadPhysicalData().finally(() => {
      setLoading(false);
    });
  }, [activePage]);

  async function handleOpenPhysicalDoc(document) {
    setWorking(`physical-${document.id}`);
    try {
      const items = await api.get(`/warehouse/physical-inventory/${document.id}/items`, { auth: true });
      setSelectedPhysicalDoc(document);
      setPhysicalItems(items);
      setSelectedPhysicalItem(items[0] ?? null);
    } catch (err) {
      toast.error(renderError(err, "Failed to load document items"));
    } finally {
      setWorking(null);
    }
  }

  async function handleGeneratePiItems() {
    if (!selectedPhysicalDoc) return;
    setWorking("generate-pi-items");
    try {
      await api.post(`/warehouse/physical-inventory/${selectedPhysicalDoc.id}/generate-items`, {}, { auth: true });
      toast.success("Items generated successfully.");
      await handleOpenPhysicalDoc(selectedPhysicalDoc);
    } catch (err) {
      toast.error(renderError(err, "Failed to generate items"));
    } finally {
      setWorking(null);
    }
  }

  function handleSelectPhysicalItem(item) {
    setSelectedPhysicalItem(item);
    setCountedQty(item.counted_qty ?? "");
    setCountRemarks(item.count_remarks ?? "");
    setVerifyRemarks(item.verification_remarks ?? "");
  }

  async function handleCountItem() {
    if (!selectedPhysicalItem) return;
    setWorking("count-pi-item");
    try {
      await api.post(`/warehouse/physical-inventory/items/${selectedPhysicalItem.id}/count`, {
        counted_qty: Number(countedQty),
        remarks: countRemarks,
      }, { auth: true });
      toast.success("Count saved.");
      if (selectedPhysicalDoc) {
        await handleOpenPhysicalDoc(selectedPhysicalDoc);
      }
    } catch (err) {
      toast.error(renderError(err, "Failed to save count"));
    } finally {
      setWorking(null);
    }
  }

  async function handleVerifyItem() {
    if (!selectedPhysicalItem) return;
    setWorking("verify-pi-item");
    try {
      await api.post(`/warehouse/physical-inventory/items/${selectedPhysicalItem.id}/verify`, {
        remarks: verifyRemarks,
      }, { auth: true });
      toast.success("Item verified.");
      if (selectedPhysicalDoc) {
        await handleOpenPhysicalDoc(selectedPhysicalDoc);
      }
    } catch (err) {
      toast.error(renderError(err, "Failed to verify item"));
    } finally {
      setWorking(null);
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="text-muted-copy animate-pulse">Loading physical counts...</div>
      </div>
    );
  }

  return (
    <div className="desktop-stack">
      {activePage === "physical-documents" ? (
        <article className="desktop-panel">
          <div className="panel-head">
            <div>
              <h3>Inventory Count Documents</h3>
              <p className="muted-copy">
                Desktop selection board for count sessions and verification readiness.
              </p>
            </div>
            <button
              type="button"
              className="secondary-button"
              onClick={() => void handleGeneratePiItems()}
              disabled={working === "generate-pi-items" || !selectedPhysicalDoc || !canCountPhysical}
            >
              {working === "generate-pi-items" ? "Generating..." : "Generate Items"}
            </button>
          </div>

          <WorkspaceSplitPanel
            panelLabel="Document"
            main={
              <div className="data-table compact-table">
                <table>
                  <thead>
                    <tr>
                      <th>PI No.</th>
                      <th>Warehouse</th>
                      <th>Status</th>
                      <th>Due</th>
                    </tr>
                  </thead>
                  <tbody>
                    {physicalDocs.map((document) => (
                      <tr
                        key={document.id}
                        className={selectedPhysicalDoc?.id === document.id ? "selected-row" : ""}
                        onClick={() => void handleOpenPhysicalDoc(document)}
                      >
                        <td>{document.pi_no}</td>
                        <td>{document.warehouse_code ?? "-"}</td>
                        <td>
                          <StatusBadge status={document.status} />
                        </td>
                        <td>{formatDate(document.count_due_date)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            }
            panel={
              <>
                <div className="drawer-hero">
                  <span>Inventory Count Document</span>
                  <strong>{selectedPhysicalDoc?.pi_no ?? "Select a PI document"}</strong>
                  <p>Open a document to review count progress and load its inventory count items.</p>
                </div>

                {selectedPhysicalDoc ? (
                  <div className="detail-stack">
                    <div className="kv-grid">
                      <div>
                        <span>Warehouse</span>
                        <strong>{selectedPhysicalDoc.warehouse_code ?? "-"}</strong>
                      </div>
                      <div>
                        <span>Due Date</span>
                        <strong>{formatDate(selectedPhysicalDoc.count_due_date)}</strong>
                      </div>
                      <div>
                        <span>Counted Items</span>
                        <strong>{selectedPhysicalDoc.counted_item_count}</strong>
                      </div>
                      <div>
                        <span>Verified Items</span>
                        <strong>{selectedPhysicalDoc.verified_item_count}</strong>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="muted-copy">
                    Select an inventory count document from the table to open the drawer.
                  </p>
                )}
              </>
            }
          />
        </article>
      ) : null}

      {activePage === "physical-counts" ? (
        <article className="desktop-panel">
          <div className="panel-head">
            <div>
              <h3>Count and Verify Stock</h3>
              <p className="muted-copy">
                Desktop list-detail surface for PI item counting and verification.
              </p>
            </div>
            <span className="table-caption">{physicalItems.length} items loaded</span>
          </div>

          <WorkspaceSplitPanel
            panelLabel="Count item"
            main={
              <div className="data-table">
                <table>
                  <thead>
                    <tr>
                      <th>Material</th>
                      <th>Bin</th>
                      <th>Book Quantity</th>
                      <th>Variance</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {physicalItems.map((item) => (
                      <tr
                        key={item.id}
                        className={selectedPhysicalItem?.id === item.id ? "selected-row" : ""}
                        onClick={() => handleSelectPhysicalItem(item)}
                      >
                        <td>
                          <strong>{item.material_code}</strong>
                          <div>{item.material_name}</div>
                        </td>
                        <td>{item.bin_code}</td>
                        <td>
                          {item.book_qty} {item.uom}
                        </td>
                        <td>{item.variance_qty ?? "-"}</td>
                        <td>
                          <StatusBadge status={item.count_status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            }
            panel={
              <>
                <div className="drawer-hero">
                  <span>Inventory Count Item</span>
                  <strong>{selectedPhysicalItem?.material_code ?? "Select an inventory item"}</strong>
                  <p>Capture counted quantity and verification remarks for the selected stock line.</p>
                </div>

                {selectedPhysicalItem ? (
                  <div className="detail-stack">
                    <div className="kv-grid">
                      <div>
                        <span>Bin</span>
                        <strong>{selectedPhysicalItem.bin_code}</strong>
                      </div>
                      <div>
                        <span>Book Quantity</span>
                        <strong>
                          {selectedPhysicalItem.book_qty} {selectedPhysicalItem.uom}
                        </strong>
                      </div>
                      <div>
                        <span>Batch</span>
                        <strong>{selectedPhysicalItem.batch_code ?? "-"}</strong>
                      </div>
                      <div>
                        <span>Storage Unit</span>
                        <strong>{selectedPhysicalItem.su_no ?? "-"}</strong>
                      </div>
                    </div>
                    <div className="form-grid">
                      <label>
                        <span>Counted Quantity</span>
                        <input
                          type="number"
                          min={0}
                          value={countedQty}
                          onChange={(e) => setCountedQty(e.target.value)}
                        />
                      </label>
                      <label className="full-span">
                        <span>Count Remarks</span>
                        <textarea
                          rows={3}
                          value={countRemarks}
                          onChange={(e) => setCountRemarks(e.target.value)}
                          placeholder="Optional count remarks"
                        />
                      </label>
                      <label className="full-span">
                        <span>Verification Remarks</span>
                        <textarea
                          rows={3}
                          value={verifyRemarks}
                          onChange={(e) => setVerifyRemarks(e.target.value)}
                          placeholder="Optional verification remarks"
                        />
                      </label>
                    </div>
                    {!canCountPhysical ? (
                      <div className="inline-note">
                        This user can view inventory count items but does not have `warehouse_ops.physical_inventory.count` permission.
                      </div>
                    ) : null}
                    {!canVerifyPhysical ? (
                      <div className="inline-note">
                        This user can count inventory items but does not have `warehouse_ops.physical_inventory.verify` permission.
                      </div>
                    ) : null}
                    <div className="action-row">
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={() => void handleCountItem()}
                        disabled={working === "count-pi-item" || !canCountPhysical}
                      >
                        {working === "count-pi-item" ? "Saving count..." : "Save Count"}
                      </button>
                      <button
                        type="button"
                        className="primary-button"
                        onClick={() => void handleVerifyItem()}
                        disabled={working === "verify-pi-item" || !canVerifyPhysical}
                      >
                        {working === "verify-pi-item" ? "Verifying..." : "Verify Item"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="muted-copy">Select a PI item to count or verify it.</p>
                )}
              </>
            }
          />
        </article>
      ) : null}
    </div>
  );
}
