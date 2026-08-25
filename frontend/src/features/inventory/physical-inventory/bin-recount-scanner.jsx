import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Barcode,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Package,
  Plus,
  RefreshCw,
  ScanLine,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { CameraQrModal } from "@/components/camera/camera-qr-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { renderError } from "@/pages/workspace/workspace-helpers";

export function BinRecountScanner({
  documentId,
  documentNo,
  isFirstCount = false,
  onClose,
  onRecountComplete,
}) {
  // Step state: 1 = Scan Bin, 2 = Bin Active (Scan/Select Material), 3 = Enter Quantity
  const [activeBinData, setActiveBinData] = useState(null);
  const [binInput, setBinInput] = useState("");
  const [selectedMaterial, setSelectedMaterial] = useState(null);
  const [materialInput, setMaterialInput] = useState("");
  const [recountQty, setRecountQty] = useState("");
  const [recountRemarks, setRecountRemarks] = useState("");
  const [countedSerials, setCountedSerials] = useState([]);
  const [serialScanInput, setSerialScanInput] = useState("");

  const [loading, setLoading] = useState(false);
  const [cameraModalTarget, setCameraModalTarget] = useState(null); // 'bin' | 'material' | 'serial' | null
  const [isDiscrepancyModalOpen, setIsDiscrepancyModalOpen] = useState(false);
  const [discrepancyMaterialCode, setDiscrepancyMaterialCode] = useState("");
  const [discrepancyQty, setDiscrepancyQty] = useState("");
  const [discrepancyRemarks, setDiscrepancyRemarks] = useState("");

  const binInputRef = useRef(null);
  const materialInputRef = useRef(null);
  const qtyInputRef = useRef(null);
  const serialInputRef = useRef(null);

  useEffect(() => {
    if (!activeBinData) {
      setTimeout(() => binInputRef.current?.focus(), 150);
    } else if (selectedMaterial) {
      if (selectedMaterial.is_serial_managed) {
        setTimeout(() => serialInputRef.current?.focus(), 150);
      } else {
        setTimeout(() => qtyInputRef.current?.focus(), 150);
      }
    } else {
      setTimeout(() => materialInputRef.current?.focus(), 150);
    }
  }, [activeBinData, selectedMaterial]);

  async function handleScanBin(codeToScan) {
    const cleanBin = (codeToScan || binInput).trim();
    if (!cleanBin) {
      toast.error("Please enter or scan a Bin Code.");
      return;
    }
    setLoading(true);
    try {
      const response = await api.post(
        `/warehouse/physical-inventory/${documentId}/recount/scan-bin`,
        { bin_code: cleanBin },
        { auth: true }
      );
      setActiveBinData(response);
      setBinInput(cleanBin);
      setSelectedMaterial(null);
      setMaterialInput("");
      setCountedSerials([]);
      toast.success(`Bin ${response.bin_code} validated (${response.total_recount_items} items requiring recount).`);
    } catch (err) {
      toast.error(renderError(err, "Failed to validate bin"));
    } finally {
      setLoading(false);
    }
  }

  async function handleScanMaterial(codeToScan) {
    if (!activeBinData) return;
    const cleanMat = (codeToScan || materialInput).trim();
    if (!cleanMat) {
      toast.error("Please enter or scan a Material barcode or code.");
      return;
    }
    setLoading(true);
    try {
      const response = await api.post(
        `/warehouse/physical-inventory/${documentId}/recount/scan-material`,
        {
          bin_id: activeBinData.bin_id,
          material_code_or_barcode: cleanMat,
        },
        { auth: true }
      );
      setSelectedMaterial(response);
      setMaterialInput(response.material_code);
      let existingSerials = response.counted_serials || [];
      const cleanUpper = cleanMat.toUpperCase();
      if (
        response.is_serial_managed &&
        cleanUpper !== response.material_code.toUpperCase() &&
        (response.system_serials || []).includes(cleanUpper) &&
        !existingSerials.includes(cleanUpper)
      ) {
        existingSerials = [...existingSerials, cleanUpper];
        toast.success(`Scanned serial: ${cleanUpper} (Count: ${existingSerials.length})`);
      }
      setCountedSerials(existingSerials);
      setRecountQty(
        response.is_serial_managed
          ? existingSerials.length
          : response.recount_quantity ?? ""
      );
      setRecountRemarks(response.remarks ?? "");
    } catch (err) {
      toast.error(renderError(err, "Material not matched in this bin"));
    } finally {
      setLoading(false);
    }
  }

  function handleSelectMaterialDirect(mat) {
    setSelectedMaterial(mat);
    setMaterialInput(mat.material_code);
    const existingSerials = mat.counted_serials || [];
    setCountedSerials(existingSerials);
    setRecountQty(
      mat.is_serial_managed && existingSerials.length > 0
        ? existingSerials.length
        : mat.recount_quantity ?? ""
    );
    setRecountRemarks(mat.remarks ?? "");
  }

  function handleAddRecountSerial(rawSerial) {
    const cleanSerial = rawSerial.trim().toUpperCase();
    if (!cleanSerial) return;
    const systemSerials = selectedMaterial?.system_serials || [];
    if (systemSerials.length > 0 && !systemSerials.includes(cleanSerial)) {
      toast.error(
        `Invalid Serial: ${cleanSerial} does not belong to ${selectedMaterial?.material_code || "this material"} in bin ${activeBinData?.bin_code || ""}.`
      );
      setSerialScanInput("");
      return;
    }
    if (countedSerials.includes(cleanSerial)) {
      toast.info(`Serial ${cleanSerial} is already counted.`);
      setSerialScanInput("");
      return;
    }
    const updated = [...countedSerials, cleanSerial];
    setCountedSerials(updated);
    setRecountQty(updated.length);
    setSerialScanInput("");
    toast.success(`Scanned serial: ${cleanSerial} (Count: ${updated.length} / ${systemSerials.length})`);
  }

  function handleToggleRecountSerial(serialCode) {
    let updated;
    if (countedSerials.includes(serialCode)) {
      updated = countedSerials.filter((s) => s !== serialCode);
    } else {
      updated = [...countedSerials, serialCode];
    }
    setCountedSerials(updated);
    setRecountQty(updated.length);
  }

  function handleQuickMarkAllRecountSerials(systemSerials, markAll) {
    const updated = markAll ? [...systemSerials] : [];
    setCountedSerials(updated);
    setRecountQty(updated.length);
  }

  async function handleSaveRecount() {
    if (!selectedMaterial || recountQty === "" || Number(recountQty) < 0) {
      toast.error("Please enter a valid non-negative recount quantity.");
      return;
    }
    setLoading(true);
    try {
      const updatedItem = await api.post(
        `/warehouse/physical-inventory/${documentId}/recount/save`,
        {
          item_id: selectedMaterial.id,
          recount_quantity: Number(recountQty),
          counted_serials: selectedMaterial.is_serial_managed ? countedSerials : undefined,
          remarks: recountRemarks || undefined,
        },
        { auth: true }
      );

      toast.success(
        `Recount saved for ${updatedItem.material_code}: ${updatedItem.final_physical_quantity} (Diff: ${Number(updatedItem.difference) > 0 ? "+" : ""}${updatedItem.difference})`
      );

      // Refresh the bin data
      const refreshedBin = await api.post(
        `/warehouse/physical-inventory/${documentId}/recount/scan-bin`,
        { bin_code: activeBinData.bin_code },
        { auth: true }
      );
      setActiveBinData(refreshedBin);

      // Auto-advance to the next pending recount item in this bin
      const nextPending = refreshedBin.materials.find(
        (m) => m.recount_required && m.recount_status !== "COMPLETED"
      );
      if (nextPending) {
        setSelectedMaterial(nextPending);
        setMaterialInput(nextPending.material_code);
        const nextSerials = nextPending.counted_serials || [];
        setCountedSerials(nextSerials);
        setRecountQty(
          nextPending.is_serial_managed && nextSerials.length > 0
            ? nextSerials.length
            : nextPending.recount_quantity ?? ""
        );
        setRecountRemarks(nextPending.remarks ?? "");
      } else {
        setSelectedMaterial(null);
        setMaterialInput("");
        setCountedSerials([]);
        setRecountQty("");
        setRecountRemarks("");
        toast.info("All recount materials in this bin have been processed! You can now Complete Bin.");
      }
    } catch (err) {
      toast.error(renderError(err, "Failed to save recount quantity"));
    } finally {
      setLoading(false);
    }
  }

  async function handleCompleteBin() {
    if (!activeBinData) return;
    setLoading(true);
    try {
      const updatedDoc = await api.post(
        `/warehouse/physical-inventory/${documentId}/recount/complete-bin`,
        { bin_id: activeBinData.bin_id },
        { auth: true }
      );
      toast.success(`Bin ${activeBinData.bin_code} recount completed!`);
      if (updatedDoc.status === "PENDING_APPROVAL") {
        toast.success("All bins and items recounted! Document moved to PENDING_APPROVAL.");
      }
      onRecountComplete?.(updatedDoc);
      // Reset for next bin or close
      setActiveBinData(null);
      setBinInput("");
      setSelectedMaterial(null);
    } catch (err) {
      toast.error(renderError(err, "Cannot complete bin recount"));
    } finally {
      setLoading(false);
    }
  }

  async function handleRecordDiscrepancy() {
    if (!activeBinData || !discrepancyMaterialCode.trim() || Number(discrepancyQty) <= 0) {
      toast.error("Please enter a valid material code and positive quantity.");
      return;
    }
    setLoading(true);
    try {
      await api.post(
        `/warehouse/physical-inventory/${documentId}/discrepancy`,
        {
          bin_id: activeBinData.bin_id,
          material_code: discrepancyMaterialCode.trim(),
          physical_quantity: Number(discrepancyQty),
          remarks: discrepancyRemarks || "Physically found discrepancy during bin recount",
        },
        { auth: true }
      );
      toast.success(`Discrepancy recorded for material ${discrepancyMaterialCode.toUpperCase()}.`);
      setIsDiscrepancyModalOpen(false);
      setDiscrepancyMaterialCode("");
      setDiscrepancyQty("");
      setDiscrepancyRemarks("");

      // Refresh bin
      const refreshedBin = await api.post(
        `/warehouse/physical-inventory/${documentId}/recount/scan-bin`,
        { bin_code: activeBinData.bin_code },
        { auth: true }
      );
      setActiveBinData(refreshedBin);
    } catch (err) {
      toast.error(renderError(err, "Failed to record discrepancy"));
    } finally {
      setLoading(false);
    }
  }

  const allBinRecountsCompleted =
    activeBinData &&
    activeBinData.total_recount_items > 0 &&
    activeBinData.completed_recount_items >= activeBinData.total_recount_items;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs">
      <div className="flex h-[92vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl overflow-hidden border border-slate-200">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 transition-colors"
            >
              <ArrowLeft className="size-5" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <ScanLine className="size-5 text-blue-600" />
                <h2 className="text-lg font-bold text-slate-900">
                  {isFirstCount ? "Guided Barcode Counting Scanner" : "Bin-First Recount Scanner"}
                </h2>
              </div>
              <p className="text-xs text-slate-500 font-mono">
                {isFirstCount
                  ? "Scan Bin → Scan Material → Scan Serials / Enter Count"
                  : "Scan Bin → Scan Material → Recount Verification"} • Document: {documentNo}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="rounded-full">
            <X className="size-5 text-slate-500" />
          </Button>
        </div>

        {/* Main Content Area */}
        <div className="flex flex-1 flex-col overflow-y-auto p-6 space-y-6">
          {/* STEP 1: SCAN BIN */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                  1
                </span>
                <h3 className="text-sm font-semibold text-slate-900">Scan or Enter Bin</h3>
              </div>
              {activeBinData ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="size-3.5" />
                  Active: {activeBinData.bin_code}
                </span>
              ) : null}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleScanBin();
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Barcode className="absolute left-3.5 top-1/2 -translate-y-1/2 size-5 text-slate-400" />
                <Input
                  ref={binInputRef}
                  value={binInput}
                  onChange={(e) => setBinInput(e.target.value.toUpperCase())}
                  placeholder="Scan or enter Bin code (e.g. BIN-A-01-02)"
                  className="pl-11 h-12 text-base font-mono uppercase"
                  disabled={loading}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                className="h-12 px-4 gap-2"
                onClick={() => setCameraModalTarget("bin")}
                disabled={loading}
              >
                <Camera className="size-4 text-slate-600" />
                <span className="hidden sm:inline">Camera</span>
              </Button>
              <Button type="submit" className="h-12 px-6 bg-blue-600 hover:bg-blue-700 font-semibold" disabled={loading}>
                {loading ? <RefreshCw className="size-4 animate-spin" /> : "Validate Bin"}
              </Button>
            </form>
          </div>

          {/* STEP 2 & 3: MATERIALS IN BIN & RECOUNT ENTRY */}
          {activeBinData ? (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 flex-1">
              {/* Left Column: Materials Requiring Recount in this Bin */}
              <div className="md:col-span-6 flex flex-col rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="flex size-6 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                      2
                    </span>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Materials in Bin ({activeBinData.completed_recount_items}/{activeBinData.total_recount_items} {isFirstCount ? "Counted" : "Recounted"})
                    </h3>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-xs text-blue-600 hover:text-blue-700 p-1 h-auto"
                    onClick={() => setIsDiscrepancyModalOpen(true)}
                  >
                    <Plus className="size-3.5 mr-1" />
                    Unexpected Item
                  </Button>
                </div>

                {/* Scan Material Form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleScanMaterial();
                  }}
                  className="flex gap-2 mb-3"
                >
                  <Input
                    ref={materialInputRef}
                    value={materialInput}
                    onChange={(e) => setMaterialInput(e.target.value.toUpperCase())}
                    placeholder="Scan Material barcode/code..."
                    className="h-10 text-sm font-mono uppercase bg-white"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-10 w-10 shrink-0 bg-white"
                    onClick={() => setCameraModalTarget("material")}
                  >
                    <Camera className="size-4 text-slate-600" />
                  </Button>
                  <Button type="submit" size="sm" className="h-10 px-4 bg-slate-800 hover:bg-slate-900">
                    Scan
                  </Button>
                </form>

                {/* Material Cards List */}
                <div className="space-y-2.5 flex-1 overflow-y-auto max-h-[340px] pr-1">
                  {activeBinData.materials.map((mat) => {
                    const isSelected = selectedMaterial?.id === mat.id;
                    const isCompleted = isFirstCount
                      ? (mat.first_physical_quantity !== null && mat.first_physical_quantity !== undefined)
                      : (mat.recount_status === "COMPLETED");

                    return (
                      <div
                        key={mat.id}
                        onClick={() => handleSelectMaterialDirect(mat)}
                        className={`cursor-pointer rounded-lg border p-3 transition-all ${
                          isSelected
                            ? "border-blue-500 bg-blue-50/80 shadow-xs ring-1 ring-blue-500"
                            : isCompleted
                            ? "border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50/70"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-slate-900 text-sm">{mat.material_code}</span>
                              {mat.batch_code ? (
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-600">
                                  Batch: {mat.batch_code}
                                </span>
                              ) : null}
                              {mat.is_discrepancy ? (
                                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                  Discrepancy
                                </span>
                              ) : null}
                            </div>
                            <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{mat.material_name}</p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {isCompleted ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                                <Check className="size-3.5 text-emerald-600" />
                                Counted
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
                                Pending
                              </span>
                            )}
                          </div>
                        </div>

                        {isFirstCount ? (
                          <div className="mt-2 grid grid-cols-3 gap-1 text-[11px] bg-slate-100/60 rounded p-1.5 font-mono">
                            <div>
                              <span className="text-slate-400 block text-[9px] uppercase font-sans">System</span>
                              <span className="font-semibold text-slate-700">{Number(mat.system_quantity)} {mat.uom}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[9px] uppercase font-sans">Counted</span>
                              <span className="font-semibold text-blue-700">
                                {mat.first_physical_quantity !== null && mat.first_physical_quantity !== undefined
                                  ? `${Number(mat.first_physical_quantity)} ${mat.uom}`
                                  : "—"}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[9px] uppercase font-sans">Diff</span>
                              <span
                                className={`font-bold ${
                                  Number(mat.difference ?? 0) < 0
                                    ? "text-red-600"
                                    : Number(mat.difference ?? 0) > 0
                                    ? "text-emerald-600"
                                    : "text-slate-600"
                                }`}
                              >
                                {mat.difference !== null && mat.difference !== undefined
                                  ? (Number(mat.difference) > 0 ? `+${mat.difference}` : mat.difference)
                                  : "—"}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-2 grid grid-cols-4 gap-1 text-[11px] bg-slate-100/60 rounded p-1.5 font-mono">
                            <div>
                              <span className="text-slate-400 block text-[9px] uppercase font-sans">System</span>
                              <span className="font-semibold text-slate-700">{Number(mat.system_quantity)}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[9px] uppercase font-sans">1st Count</span>
                              <span className="font-semibold text-slate-700">{mat.first_physical_quantity ?? "—"}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[9px] uppercase font-sans">Recount</span>
                              <span className="font-semibold text-blue-700">{mat.recount_quantity ?? "—"}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[9px] uppercase font-sans">Diff</span>
                              <span
                                className={`font-bold ${
                                  Number(mat.difference ?? 0) < 0
                                    ? "text-red-600"
                                    : Number(mat.difference ?? 0) > 0
                                    ? "text-emerald-600"
                                    : "text-slate-600"
                                }`}
                              >
                                {mat.difference !== null && mat.difference !== undefined
                                  ? (Number(mat.difference) > 0 ? `+${mat.difference}` : mat.difference)
                                  : "—"}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Enter Recount Quantity Form */}
              <div className="md:col-span-6 flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <span className="flex size-6 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                      3
                    </span>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Enter {isFirstCount ? "Count" : "Recount"} Quantity
                    </h3>
                  </div>

                  {selectedMaterial ? (
                    <div className="space-y-4">
                      <div className="rounded-lg bg-blue-50/60 p-3.5 border border-blue-100">
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="text-xs text-blue-600 font-semibold uppercase">Selected Material</span>
                            <h4 className="text-base font-bold text-slate-900 font-mono">{selectedMaterial.material_code}</h4>
                            <p className="text-xs text-slate-600">{selectedMaterial.material_name}</p>
                          </div>
                          <div className="text-right">
                            <span className="text-xs text-slate-500">System Stock</span>
                            <div className="text-sm font-bold text-slate-800 font-mono">
                              {Number(selectedMaterial.system_quantity)} {selectedMaterial.uom}
                            </div>
                            <span className="text-[11px] text-slate-500">
                              1st Count: {selectedMaterial.first_physical_quantity ?? "—"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {(() => {
                        const isSerial = Boolean(
                          selectedMaterial.is_serial_managed ||
                          (selectedMaterial.system_serials && selectedMaterial.system_serials.length > 0) ||
                          selectedMaterial.material_code?.toUpperCase().includes("-SER-")
                        );

                        if (isSerial) {
                          const systemSerials = selectedMaterial.system_serials || [];
                          const missingSerials = systemSerials.filter((s) => !countedSerials.includes(s));
                          const extraSerials = countedSerials.filter((s) => !systemSerials.includes(s));

                          return (
                            <div className="rounded-xl border-2 border-purple-300 bg-purple-50/70 p-4 space-y-3.5 shadow-xs">
                              <div className="flex items-center justify-between">
                                <div>
                                  <span className="text-[10px] uppercase font-bold text-purple-700 tracking-wider">
                                    Serial-Wise Scanning Mode
                                  </span>
                                  <div className="flex items-center gap-2 mt-0.5">
                                    <Barcode className="size-5 text-purple-600" />
                                    <h5 className="text-sm font-bold text-slate-900">Scan Serial Numbers One-by-One</h5>
                                  </div>
                                </div>
                                <div className="text-right">
                                  <span className="text-[10px] text-slate-500 block uppercase font-semibold">Counted</span>
                                  <div className="font-mono font-bold text-lg text-purple-800">
                                    {countedSerials.length} / {Number(selectedMaterial.system_quantity)} {selectedMaterial.uom}
                                  </div>
                                </div>
                              </div>

                              {/* Scan Serial Input */}
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  handleAddRecountSerial(serialScanInput);
                                }}
                                className="flex gap-2"
                              >
                                <Input
                                  ref={serialInputRef}
                                  value={serialScanInput}
                                  onChange={(e) => setSerialScanInput(e.target.value.toUpperCase())}
                                  placeholder="Scan serial barcode (e.g. SN-000180)..."
                                  className="h-11 text-sm font-mono uppercase bg-white border-purple-300 shadow-inner"
                                  autoFocus
                                />
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon"
                                  className="h-11 w-11 shrink-0 bg-white border-purple-300"
                                  onClick={() => setCameraModalTarget("serial")}
                                  title="Scan with Camera"
                                >
                                  <Camera className="size-5 text-purple-700" />
                                </Button>
                                <Button
                                  type="submit"
                                  className="h-11 px-4 bg-purple-700 hover:bg-purple-800 text-white font-bold text-sm"
                                  disabled={!serialScanInput.trim()}
                                >
                                  Add
                                </Button>
                              </form>

                              {/* Quick Action Reset */}
                              <div className="flex items-center justify-between text-xs pt-1 border-t border-purple-200/80">
                                <span className="text-purple-900 font-medium">
                                  {missingSerials.length === 0 && countedSerials.length > 0 ? (
                                    <span className="text-emerald-700 font-bold">✓ All {countedSerials.length} serials scanned & verified!</span>
                                  ) : (
                                    <span>Missing from scan: <strong>{missingSerials.length}</strong> serial(s)</span>
                                  )}
                                </span>
                                {countedSerials.length > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCountedSerials([]);
                                      setRecountQty(0);
                                    }}
                                    className="text-xs font-semibold text-slate-500 hover:text-slate-700 underline"
                                  >
                                    Reset Scans
                                  </button>
                                ) : null}
                              </div>

                              {/* Badges: Counted vs Missing */}
                              <div className="space-y-2 text-xs">
                                {countedSerials.length > 0 ? (
                                  <div>
                                    <span className="text-[10px] text-emerald-800 font-bold uppercase block mb-1">
                                      Scanned & Counted Serials ({countedSerials.length}):
                                    </span>
                                    <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-1.5 bg-white rounded-lg border border-emerald-200">
                                      {countedSerials.map((sn) => (
                                        <span
                                          key={sn}
                                          onClick={() => handleToggleRecountSerial(sn)}
                                          className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-emerald-100 border border-emerald-300 px-2 py-0.5 text-xs font-mono font-semibold text-emerald-900 hover:bg-emerald-200"
                                          title="Click to remove from count"
                                        >
                                          ✓ {sn}
                                          <X className="size-3 text-emerald-700" />
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                ) : null}

                                {missingSerials.length > 0 ? (
                                  <div>
                                    <span className="text-[10px] text-red-800 font-bold uppercase block mb-1">
                                      Missing / Unscanned Serials ({missingSerials.length}) — View Only (Scan barcode to count):
                                    </span>
                                    <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-1.5 bg-red-50/50 rounded-lg border border-red-200 select-none">
                                      {missingSerials.map((sn) => (
                                        <span
                                          key={sn}
                                          className="inline-flex items-center gap-1 rounded-md bg-red-100/80 border border-red-300 px-2 py-0.5 text-xs font-mono font-medium text-red-800 cursor-default"
                                        >
                                          ✗ {sn}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                ) : null}

                                {extraSerials.length > 0 ? (
                                  <div>
                                    <span className="text-[10px] text-amber-800 font-bold uppercase block mb-1">
                                      Unlisted Serials ({extraSerials.length}):
                                    </span>
                                    <div className="flex flex-wrap gap-1.5 p-1 bg-white/70 rounded-lg border border-amber-200">
                                      {extraSerials.map((sn) => (
                                        <span
                                          key={sn}
                                          onClick={() => handleToggleRecountSerial(sn)}
                                          className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-amber-100 border border-amber-300 px-2 py-0.5 text-xs font-mono font-semibold text-amber-900 hover:bg-amber-200"
                                        >
                                          + {sn} (Unlisted)
                                          <X className="size-3 text-amber-700" />
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label className="block text-xs font-semibold text-slate-700">
                                Physical {isFirstCount ? "Count" : "Recount"} Quantity ({selectedMaterial.uom})
                              </label>
                              {selectedMaterial.first_physical_quantity !== null &&
                              selectedMaterial.first_physical_quantity !== undefined ? (
                                <button
                                  type="button"
                                  onClick={() => setRecountQty(String(selectedMaterial.first_physical_quantity))}
                                  className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 underline"
                                >
                                  Use 1st Count ({Number(selectedMaterial.first_physical_quantity)} {selectedMaterial.uom})
                                </button>
                              ) : null}
                            </div>
                            <Input
                              ref={qtyInputRef}
                              type="number"
                              step="0.001"
                              min="0"
                              value={recountQty}
                              onChange={(e) => setRecountQty(e.target.value)}
                              placeholder={`Enter physical ${isFirstCount ? "count" : "recount"} quantity...`}
                              className="h-12 text-lg font-bold font-mono"
                              disabled={loading}
                            />
                          </div>
                        );
                      })()}

                      {recountQty !== "" ? (
                        <div className="flex items-center justify-between rounded-lg bg-slate-100 p-3 text-sm">
                          <span className="text-slate-600 font-medium">Calculated Difference:</span>
                          <span
                            className={`font-mono font-bold text-base ${
                              Number(recountQty) - Number(selectedMaterial.system_quantity) < 0
                                ? "text-red-600"
                                : Number(recountQty) - Number(selectedMaterial.system_quantity) > 0
                                ? "text-emerald-600"
                                : "text-slate-700"
                            }`}
                          >
                            {Number(recountQty) - Number(selectedMaterial.system_quantity) > 0 ? "+" : ""}
                            {(Number(recountQty) - Number(selectedMaterial.system_quantity)).toFixed(3)}{" "}
                            {selectedMaterial.uom}
                          </span>
                        </div>
                      ) : null}

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {isFirstCount ? "Count" : "Recount"} Remarks
                        </label>
                        <Input
                          value={recountRemarks}
                          onChange={(e) => setRecountRemarks(e.target.value)}
                          placeholder={isFirstCount ? "Optional audit notes on physical count..." : "Optional audit notes on recount..."}
                          className="h-10 text-sm"
                          disabled={loading}
                        />
                      </div>

                      <Button
                        type="button"
                        onClick={handleSaveRecount}
                        className="w-full h-11 bg-blue-600 hover:bg-blue-700 font-semibold gap-2"
                        disabled={loading || recountQty === ""}
                      >
                        <Check className="size-4" />
                        Confirm {isFirstCount ? "Count" : "Recount"} & Next
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-52 text-center text-slate-400 border border-dashed border-slate-200 rounded-lg p-6">
                      <Package className="size-8 text-slate-300 mb-2" />
                      <p className="text-sm font-medium text-slate-600">No Material Selected</p>
                      <p className="text-xs text-slate-400 mt-1 max-w-xs">
                        Scan a material barcode or select an item from the list on the left to input the {isFirstCount ? "physical count" : "recount count"}.
                      </p>
                    </div>
                  )}
                </div>

                {/* Bottom Complete Bin Bar */}
                <div className="pt-4 border-t border-slate-200 mt-4">
                  {!allBinRecountsCompleted ? (
                    <div className="flex items-center gap-2 text-xs text-amber-700 bg-amber-50 p-2.5 rounded-lg border border-amber-200 mb-3">
                      <AlertCircle className="size-4 shrink-0 text-amber-600" />
                      <span>
                        {activeBinData.completed_recount_items} of {activeBinData.total_recount_items} materials {isFirstCount ? "counted" : "recounted"}.
                        All materials in this bin must be {isFirstCount ? "counted" : "recounted"} before completing the bin.
                      </span>
                    </div>
                  ) : null}

                  <Button
                    type="button"
                    onClick={handleCompleteBin}
                    disabled={loading || !allBinRecountsCompleted}
                    className={`w-full h-12 font-bold gap-2 ${
                      allBinRecountsCompleted
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-md"
                        : "bg-slate-200 text-slate-400 cursor-not-allowed"
                    }`}
                  >
                    <CheckCircle2 className="size-5" />
                    Complete Bin {isFirstCount ? "Count" : "Recount"}
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            /* No active bin empty state */
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-12 text-center">
              <ScanLine className="size-12 text-slate-300 mb-3" />
              <h3 className="text-base font-semibold text-slate-800">Scan a Bin to Begin</h3>
              <p className="text-sm text-slate-500 max-w-md mt-1">
                For bin-first recount, scan the target warehouse bin barcode first. The system will retrieve all materials
                in that bin requiring verification.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Camera QR Modal */}
      {cameraModalTarget ? (
        <CameraQrModal
          title={
            cameraModalTarget === "bin"
              ? "Scan Bin Barcode / QR"
              : cameraModalTarget === "serial"
              ? "Scan Serial Number Barcode / QR"
              : "Scan Material Barcode / QR"
          }
          onResult={(val) => {
            const target = cameraModalTarget;
            setCameraModalTarget(null);
            if (target === "bin") {
              setBinInput(val.toUpperCase());
              void handleScanBin(val);
            } else if (target === "serial") {
              handleAddRecountSerial(val);
            } else {
              setMaterialInput(val.toUpperCase());
              void handleScanMaterial(val);
            }
          }}
          onClose={() => setCameraModalTarget(null)}
        />
      ) : null}

      {/* Discrepancy Recording Dialog */}
      {isDiscrepancyModalOpen ? (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900">Record Unexpected Material in Bin</h3>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsDiscrepancyModalOpen(false)}
                className="size-8"
              >
                <X className="size-4" />
              </Button>
            </div>

            <p className="text-xs text-slate-500 mb-4">
              Record a material physically discovered in <strong>{activeBinData?.bin_code}</strong> that does not exist in
              the snapshot. It will be recorded as a discrepancy for supervisor approval without automatically updating
              inventory.
            </p>

            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Material Code / Barcode</label>
                <Input
                  value={discrepancyMaterialCode}
                  onChange={(e) => setDiscrepancyMaterialCode(e.target.value.toUpperCase())}
                  placeholder="e.g. MAT-001"
                  className="font-mono uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Found Physical Quantity</label>
                <Input
                  type="number"
                  step="0.001"
                  min="0.001"
                  value={discrepancyQty}
                  onChange={(e) => setDiscrepancyQty(e.target.value)}
                  placeholder="e.g. 5.0"
                  className="font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Remarks</label>
                <Input
                  value={discrepancyRemarks}
                  onChange={(e) => setDiscrepancyRemarks(e.target.value)}
                  placeholder="Reason / observations..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <Button variant="outline" onClick={() => setIsDiscrepancyModalOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleRecordDiscrepancy}
                  className="bg-blue-600 hover:bg-blue-700 font-semibold"
                  disabled={loading}
                >
                  Record Discrepancy
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
