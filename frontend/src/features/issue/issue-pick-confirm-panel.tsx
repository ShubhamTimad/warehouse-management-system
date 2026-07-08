import { useEffect, useState } from "react";
import { AdminPanel } from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { normalizeStatus, StatusBadge } from "@/pages/workspace/workspace-shared";
import type { WarehouseTaskPublic } from "@/types/api";

interface IssueStockCandidate {
  document_item_id: string;
  bin_id: string | null;
  bin_code: string | null;
  storage_unit_id: string | null;
  su_no: string | null;
  available_qty: string;
  remaining_qty: string;
  material_code: string;
}

interface IssuePickConfirmPanelProps {
  task: WarehouseTaskPublic;
  working: string | null;
  canConfirm?: boolean;
  onConfirmTask: (payload: {
    task: WarehouseTaskPublic;
    sourceBinId: string;
    storageUnitId: string | null;
    confirmedQty: string;
  }) => void | Promise<void>;
}

export function IssuePickConfirmPanel({
  task,
  working,
  canConfirm = false,
  onConfirmTask,
}: IssuePickConfirmPanelProps) {
  const [confirmedQty, setConfirmedQty] = useState("");
  const [storageUnitId, setStorageUnitId] = useState("");
  const [sourceBinId, setSourceBinId] = useState("");
  const [candidates, setCandidates] = useState<IssueStockCandidate[]>([]);
  const [candidatesLoading, setCandidatesLoading] = useState(false);

  useEffect(() => {
    setConfirmedQty(task.confirmed_qty !== "0" ? task.confirmed_qty : task.planned_qty);
    setStorageUnitId(task.storage_unit_id ?? "");
    setSourceBinId(task.from_bin_id ?? "");

    if (!task.document_id) {
      setCandidates([]);
      return;
    }

    let cancelled = false;
    setCandidatesLoading(true);
    void api
      .get<IssueStockCandidate[]>(`/warehouse/issues/${task.document_id}/candidates`, { auth: true })
      .then((rows) => {
        if (!cancelled) {
          setCandidates(rows);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCandidates([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCandidatesLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [task]);

  function applyCandidate(candidate: IssueStockCandidate) {
    if (candidate.bin_id) {
      setSourceBinId(candidate.bin_id);
    }
    if (candidate.storage_unit_id) {
      setStorageUnitId(candidate.storage_unit_id);
    }
    if (candidate.remaining_qty) {
      setConfirmedQty(candidate.remaining_qty);
    }
  }

  const openStatuses = ["OPEN", "IN_PROGRESS"];
  const canExecute = canConfirm && openStatuses.includes(task.status.toUpperCase());

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <AdminPanel title="Pick task" description="Issue execution task summary.">
        <dl className="divide-y divide-border/50">
          {[
            ["Task", task.task_no],
            ["Document", task.document_no ?? "—"],
            ["Material", task.material_code ?? "—"],
            ["Warehouse", task.warehouse_code ?? "—"],
            ["Source bin", task.from_bin_code ?? "—"],
            ["Planned qty", `${task.planned_qty} ${task.uom}`],
            ["Confirmed qty", `${task.confirmed_qty} ${task.uom}`],
            ["Status", normalizeStatus(task.status)],
          ].map(([label, value]) => (
            <div key={label} className="flex items-start justify-between gap-4 px-4 py-3">
              <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
              <dd className="text-right text-sm font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="border-t border-border/50 px-4 py-3">
          <StatusBadge status={task.status} />
        </div>
      </AdminPanel>

      <AdminPanel title="Confirm pick" description="Select stock source and confirm picked quantity.">
        <div className="space-y-4 p-4">
          {candidatesLoading ? (
            <p className="text-sm text-muted-foreground">Loading stock candidates...</p>
          ) : candidates.length ? (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Available stock candidates</p>
              <div className="max-h-40 space-y-2 overflow-y-auto">
                {candidates.map((candidate) => (
                  <button
                    key={`${candidate.document_item_id}-${candidate.bin_id}-${candidate.storage_unit_id}`}
                    type="button"
                    className="flex w-full items-center justify-between rounded-lg border border-border/60 px-3 py-2 text-left text-sm hover:bg-muted/40"
                    onClick={() => applyCandidate(candidate)}
                  >
                    <span>
                      {candidate.bin_code ?? "—"} · {candidate.material_code}
                      {candidate.su_no ? ` · ${candidate.su_no}` : ""}
                    </span>
                    <span className="tabular-nums text-muted-foreground">{candidate.remaining_qty}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <label className="block space-y-1.5 text-sm">
            <span className="text-xs font-medium text-muted-foreground">Source bin ID</span>
            <Input
              value={sourceBinId}
              onChange={(event) => setSourceBinId(event.target.value)}
              placeholder="Select a candidate or paste bin UUID"
            />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="text-xs font-medium text-muted-foreground">Confirmed quantity</span>
            <Input
              type="number"
              min={0}
              value={confirmedQty}
              onChange={(event) => setConfirmedQty(event.target.value)}
            />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="text-xs font-medium text-muted-foreground">Storage unit ID (optional)</span>
            <Input
              value={storageUnitId}
              onChange={(event) => setStorageUnitId(event.target.value)}
              placeholder="Optional storage unit UUID"
            />
          </label>

          <Button
            type="button"
            className="w-full"
            disabled={working === "confirm-issue" || !canExecute || !sourceBinId.trim()}
            onClick={() =>
              void onConfirmTask({
                task,
                sourceBinId: sourceBinId.trim(),
                storageUnitId: storageUnitId.trim() || null,
                confirmedQty,
              })
            }
          >
            {working === "confirm-issue" ? "Confirming..." : "Confirm pick"}
          </Button>
          {!canConfirm ? (
            <p className="text-xs text-muted-foreground">
              You need `warehouse_ops.tasks.confirm` permission to confirm picks.
            </p>
          ) : null}
        </div>
      </AdminPanel>
    </div>
  );
}
