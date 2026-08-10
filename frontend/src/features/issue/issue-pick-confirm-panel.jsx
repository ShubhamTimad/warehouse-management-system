import { useEffect, useState } from "react";
import { Camera, CheckCircle2, QrCode, Tag } from "lucide-react";
import { CameraQrModal } from "@/components/camera/camera-qr-modal";
import { AdminPanel } from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import {
  normalizeStatus,
  parseScannedQrText,
  StatusBadge,
} from "@/pages/workspace/workspace-shared";

export function IssuePickConfirmPanel({
  task,
  working,
  canConfirm = false,
  onConfirmTask,
}) {
  const [confirmedQty, setConfirmedQty] = useState("");
  const [storageUnitId, setStorageUnitId] = useState("");
  const [sourceBinId, setSourceBinId] = useState("");
  const [candidates, setCandidates] = useState([]);
  const [candidatesLoading, setCandidatesLoading] = useState(false);
  const [manualScanInput, setManualScanInput] = useState("");
  const [scanMessage, setScanMessage] = useState(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [scannedSerials, setScannedSerials] = useState([]);

  const isSerialManaged = Boolean(task?.is_serial_managed || task?.material?.is_serial_managed);

  useEffect(() => {
    setConfirmedQty(
      task.confirmed_qty !== "0" ? task.confirmed_qty : task.planned_qty,
    );
    setStorageUnitId(task.storage_unit_id ?? "");
    setSourceBinId(task.from_bin_id ?? "");
    setScanMessage(null);

    // Extract already scanned serials if present
    if (Array.isArray(task.scans)) {
      const serials = task.scans
        .filter((s) => s.is_valid && (s.scan_type === "SERIAL_QR" || s.scan_type === "SERIAL"))
        .map((s) => s.scan_value);
      setScannedSerials(serials);
    } else {
      setScannedSerials([]);
    }

    if (!task.document_id) {
      setCandidates([]);
      return;
    }

    let cancelled = false;
    setCandidatesLoading(true);
    void api
      .get(`/warehouse/issues/${task.document_id}/candidates`, { auth: true })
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

  async function handleScanSubmit(rawValue) {
    if (!rawValue.trim() || !task.id) return;
    setScanLoading(true);
    setScanMessage(null);
    try {
      const cleanValue = parseScannedQrText(
        rawValue,
        isSerialManaged ? "SERIAL" : "MATERIAL",
      );
      const scanType = isSerialManaged ? "SERIAL_QR" : "MATERIAL_QR";

      const res = await api.post(
        `/warehouse/tasks/${task.id}/scan`,
        { scan_type: scanType, scan_value: cleanValue },
        { auth: true },
      );

      if (res.valid) {
        setScanMessage({ type: "success", text: res.message || "Scan valid!" });
        if (isSerialManaged) {
          setScannedSerials((prev) => Array.from(new Set([...prev, cleanValue])));
          setConfirmedQty((prev) => String(Math.min(Number(task.planned_qty), (Number(prev) || 0) + 1)));
        }
      } else {
        setScanMessage({ type: "error", text: res.message || "Invalid QR scan" });
      }
    } catch (err) {
      setScanMessage({
        type: "error",
        text: err?.message || "Failed to submit scan",
      });
    } finally {
      setScanLoading(false);
      setManualScanInput("");
    }
  }

  function applyCandidate(candidate) {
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
  const canExecute =
    canConfirm && openStatuses.includes(task.status.toUpperCase());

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
            <div
              key={label}
              className="flex items-start justify-between gap-4 px-4 py-3"
            >
              <dt className="text-xs font-medium text-muted-foreground">
                {label}
              </dt>
              <dd className="text-right text-sm font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="border-t border-border/50 px-4 py-3">
          <StatusBadge status={task.status} />
        </div>
      </AdminPanel>

      <AdminPanel
        title="Confirm pick & scan material"
        description="Scan material / serial QR code, select stock source, and confirm picked quantity."
      >
        <div className="space-y-4 p-4">
          {/* Material & Serial QR Scan Box */}
          <div className="rounded-lg border border-border p-3.5 bg-muted/20 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <QrCode className="size-4 text-primary" />
                {isSerialManaged ? "Serial QR Scan" : "Material QR Scan"}
              </span>
              {isSerialManaged ? (
                <span className="text-xs font-mono font-medium px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                  Scanned: {scannedSerials.length} / {task.planned_qty}
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <Input
                value={manualScanInput}
                onChange={(e) => setManualScanInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleScanSubmit(manualScanInput);
                  }
                }}
                placeholder={isSerialManaged ? "Scan serial QR (e.g. SN-000001)..." : "Scan material QR code..."}
                className="h-9 bg-background font-mono text-xs"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-9 gap-1.5 shrink-0"
                onClick={() => void handleScanSubmit(manualScanInput)}
                disabled={scanLoading || !manualScanInput.trim()}
              >
                Scan
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 gap-1.5 shrink-0"
                onClick={() => setIsCameraOpen(true)}
              >
                <Camera className="size-3.5" />
                Camera
              </Button>
            </div>

            {scanMessage ? (
              <p className={`text-xs font-medium ${scanMessage.type === "error" ? "text-destructive" : "text-emerald-600"}`}>
                {scanMessage.text}
              </p>
            ) : null}

            {isSerialManaged && scannedSerials.length ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {scannedSerials.map((sn) => (
                  <span key={sn} className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded">
                    <CheckCircle2 className="size-3" />
                    {sn}
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          {candidatesLoading ? (
            <p className="text-sm text-muted-foreground">
              Loading stock candidates...
            </p>
          ) : candidates.length ? (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Available stock candidates
              </p>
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
                    <span className="tabular-nums text-muted-foreground">
                      {candidate.remaining_qty}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <label className="block space-y-1.5 text-sm">
            <span className="text-xs font-medium text-muted-foreground">
              Source bin ID
            </span>
            <Input
              value={sourceBinId}
              onChange={(event) => setSourceBinId(event.target.value)}
              placeholder="Select a candidate or paste bin UUID"
            />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="text-xs font-medium text-muted-foreground">
              Confirmed quantity
            </span>
            <Input
              type="number"
              min={0}
              value={confirmedQty}
              onChange={(event) => setConfirmedQty(event.target.value)}
            />
          </label>
          <label className="block space-y-1.5 text-sm">
            <span className="text-xs font-medium text-muted-foreground">
              Storage unit ID (optional)
            </span>
            <Input
              value={storageUnitId}
              onChange={(event) => setStorageUnitId(event.target.value)}
              placeholder="Optional storage unit UUID"
            />
          </label>

          <Button
            type="button"
            className="w-full"
            disabled={
              working === "confirm-issue" || !canExecute || !sourceBinId.trim()
            }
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
              You need `warehouse_ops.tasks.confirm` permission to confirm
              picks.
            </p>
          ) : null}
        </div>
      </AdminPanel>

      {isCameraOpen ? (
        <CameraQrModal
          title={isSerialManaged ? "Scan Serial QR Code" : "Scan Material QR Code"}
          onClose={() => setIsCameraOpen(false)}
          onResult={(value) => {
            setIsCameraOpen(false);
            void handleScanSubmit(value);
          }}
        />
      ) : null}
    </div>
  );
}
