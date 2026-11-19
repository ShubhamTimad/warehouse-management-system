import {
  ArrowLeft,
  ChevronDown,
  CloudUpload,
  FileText,
  Image as ImageIcon,
  Loader2,
  Upload,
  X,
  ZoomIn,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ImageLightboxModal } from "@/components/ui/image-lightbox-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/**
 * Compresses an image file client-side before base64 encoding.
 * Scales down large images (e.g. 12MP phone photos) to max 1200px width/height
 * and compresses with JPEG quality 0.82.
 * Typically reduces a 5MB-15MB raw upload to ~80KB-160KB.
 */
function compressImage(file, { maxWidth = 1200, maxHeight = 1200, quality = 0.82 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("File is not an image"));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.onload = (e) => {
      const rawDataUrl = e.target?.result;
      if (!rawDataUrl || typeof rawDataUrl !== "string") {
        reject(new Error("Empty image payload"));
        return;
      }

      // Pass SVG or GIF directly to preserve vector/animation
      if (file.type === "image/svg+xml" || file.type === "image/gif") {
        resolve(rawDataUrl);
        return;
      }

      const img = new Image();
      img.onerror = () => {
        // Fallback to raw data URL if canvas cannot load it
        resolve(rawDataUrl);
      };
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }

        // Fill white background for transparent PNGs converted to JPEG
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const compressed = canvas.toDataURL("image/jpeg", quality);
        resolve(compressed);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

const UOM_OPTIONS = [
  { value: "UNIT", label: "UNIT - Unit" },
  { value: "NOS", label: "NOS - Numbers" },
  { value: "KG", label: "KG - Kilogram" },
  { value: "G", label: "G - Gram" },
  { value: "L", label: "L - Liter" },
  { value: "ML", label: "ML - Milliliter" },
  { value: "M", label: "M - Meter" },
  { value: "BOX", label: "BOX - Box" },
  { value: "PAL", label: "PAL - Pallet" },
  { value: "ROLL", label: "ROLL - Roll" },
  { value: "SET", label: "SET - Set" },
  { value: "PAIR", label: "PAIR - Pair" },
];

const GROUP_OPTIONS = [
  { value: "", label: "Select Material Group" },
  { value: "SPARE", label: "SPARE - Spare parts" },
  { value: "RAW", label: "RAW - Raw material" },
  { value: "FG", label: "FG - Finished goods" },
  { value: "PKG", label: "PKG - Packaging" },
  { value: "SEM", label: "SEM - Semi-finished" },
  { value: "CON", label: "CON - Consumable" },
];

function daysToDateStr(days) {
  if (!days || isNaN(days)) return "";
  const d = new Date();
  d.setDate(d.getDate() + Number(days));
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateStrToDays(dateStr) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-").map(Number);
  const target = new Date(y, m - 1, d, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays > 0 ? String(diffDays) : "0";
}

export function MaterialMasterCreateView({
  mode = "create",
  working,
  materialForm,
  setMaterialForm,
  onBack,
  onSubmit,
  existingCodes = new Set(),
}) {
  const [isImageOpen, setIsImageOpen] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const fileInputRef = useRef(null);

  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);
  const [isDraggingAttachment, setIsDraggingAttachment] = useState(false);
  const attachmentInputRef = useRef(null);

  const isEdit = mode === "edit";
  const title = isEdit ? "Edit Material" : "Create Material";
  const saveLabel = working
    ? "Saving…"
    : isEdit
      ? "Save Changes"
      : "Create Material";

  const trimmedCode = (materialForm.material_code || "").trim().toUpperCase();
  const isDuplicateCode = !isEdit && Boolean(trimmedCode && existingCodes?.has(trimmedCode));

  // Expiry date representation synced with shelf_life_days
  const expiryDateValue = useMemo(() => {
    return daysToDateStr(materialForm.shelf_life_days);
  }, [materialForm.shelf_life_days]);

  function handleExpiryDateChange(e) {
    const val = e.target.value;
    const computedDays = dateStrToDays(val);
    setMaterialForm((current) => ({
      ...current,
      shelf_life_days: computedDays,
    }));
  }

  async function handleImageFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file (JPG, PNG, WebP).");
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      toast.error("Image file is too large (maximum 25MB).");
      return;
    }

    setIsUploadingImage(true);
    try {
      const compressedBase64 = await compressImage(file);
      if (compressedBase64) {
        setMaterialForm((current) => ({
          ...current,
          image_url: String(compressedBase64),
        }));
      }
    } catch {
      toast.error("Failed to process image file. Please try another image.");
    } finally {
      setIsUploadingImage(false);
    }
  }

  function handleRemoveImage(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setIsUploadingImage(false);
    setMaterialForm((current) => ({
      ...current,
      image_url: "",
    }));
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function processAttachmentFile(file) {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Attachment size exceeds 10MB limit. Please choose a smaller file.");
      return;
    }
    setIsUploadingAttachment(true);

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result;
      if (base64) {
        setMaterialForm((current) => ({
          ...current,
          attachment_url: String(base64),
          attachment_name: file.name,
        }));
      }
      setIsUploadingAttachment(false);
    };
    reader.onerror = () => {
      setIsUploadingAttachment(false);
      toast.error("Failed to read attachment file.");
    };
    reader.readAsDataURL(file);
  }

  function handleAttachmentFileChange(e) {
    const file = e.target.files?.[0];
    processAttachmentFile(file);
  }

  function handleAttachmentDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingAttachment(false);
    const file = e.dataTransfer.files?.[0];
    processAttachmentFile(file);
  }

  function handleRemoveAttachment(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setIsUploadingAttachment(false);
    setMaterialForm((current) => ({
      ...current,
      attachment_url: "",
      attachment_name: "",
    }));
    if (attachmentInputRef.current) {
      attachmentInputRef.current.value = "";
    }
  }

  async function handleSubmit() {
    const code = (materialForm.material_code || "").trim().toUpperCase();
    const name = (materialForm.material_name || "").trim();
    const uom = (materialForm.base_uom || "").trim();

    if (!code || !name || !uom) {
      toast.error("Material Code, Description, and Unit of Measure are required.");
      return;
    }

    if (isDuplicateCode) {
      toast.error(`Material code '${code}' already exists. Please choose a different code.`);
      return;
    }

    try {
      await onSubmit();
    } catch {
      // Stay on create view if any submission error occurs
    }
  }

  return (
    <div className="flex w-full min-h-0 flex-1 flex-col gap-4 pb-8">
      {/* Top Header: Back Arrow + Page Title */}
      <div className="flex items-center gap-2.5 pt-1">
        <button
          type="button"
          onClick={onBack}
          className="flex size-8 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
          title="Back"
        >
          <ArrowLeft className="size-5" />
        </button>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">
          {title}
        </h1>
      </div>

      {/* Main Form Container Card */}
      <div className="w-full flex-1 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-7 lg:p-8">
        {/* Section 1: Material Image */}
        <div className="mb-6">
          <label className="mb-2 block text-xs font-bold text-slate-800">
            Material Image
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleImageFileChange}
          />

          <div className="flex flex-wrap items-center gap-4">
            {/* Image Thumbnail Box */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                if (materialForm.image_url) setIsImageOpen(true);
                else fileInputRef.current?.click();
              }}
              className="group relative flex size-24 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-2xs transition-all hover:ring-2 hover:ring-blue-400"
              title={materialForm.image_url ? "Click to view full image" : "Click to upload image"}
            >
              {materialForm.image_url ? (
                <>
                  <img
                    src={materialForm.image_url}
                    alt="Material preview"
                    className="size-full rounded-lg object-cover"
                  />
                  <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/30 opacity-0 transition-opacity group-hover:opacity-100">
                    <ZoomIn className="size-5 text-white drop-shadow-md" />
                  </div>
                </>
              ) : (
                <div className="flex size-full flex-col items-center justify-center rounded-lg bg-slate-50 text-slate-300">
                  <ImageIcon className="size-8" />
                </div>
              )}
            </div>

            {/* Image Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={isUploadingImage}
                className="h-9 gap-1.5 rounded-xl border-blue-500/80 bg-white px-4 text-xs font-semibold text-blue-600 shadow-2xs hover:bg-blue-50 hover:text-blue-700"
                onClick={() => fileInputRef.current?.click()}
              >
                {isUploadingImage ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" />
                    Uploading…
                  </>
                ) : (
                  <>
                    <Upload className="size-3.5" />
                    {materialForm.image_url ? "Replace Image" : "Upload Image"}
                  </>
                )}
              </Button>

              {materialForm.image_url ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isUploadingImage}
                  className="h-9 gap-1.5 rounded-xl border-rose-300 bg-white px-4 text-xs font-semibold text-rose-600 shadow-2xs hover:bg-rose-50 hover:text-rose-700"
                  onClick={handleRemoveImage}
                >
                  <X className="size-3.5" />
                  Remove
                </Button>
              ) : null}
            </div>
          </div>
        </div>

        {/* Section 2: Material Code & Material Description */}
        <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Material Code */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">
              Material Code <span className="text-rose-500">*</span>
            </label>
            <Input
              value={materialForm.material_code || ""}
              placeholder="e.g. EP1011"
              autoFocus={!isEdit}
              disabled={isEdit}
              onChange={(e) =>
                setMaterialForm((current) => ({
                  ...current,
                  material_code: e.target.value.toUpperCase(),
                }))
              }
              className={cn(
                "h-10 rounded-xl bg-white px-3.5 text-sm font-medium text-slate-900 shadow-2xs transition-all disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500",
                isDuplicateCode
                  ? "border-rose-400 focus:border-rose-500 focus:ring-1 focus:ring-rose-500"
                  : "border-slate-200 hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              )}
            />
            {isDuplicateCode ? (
              <p className="text-xs font-semibold text-rose-500">
                Material code &apos;{trimmedCode}&apos; already exists. Please enter a different code.
              </p>
            ) : null}
          </div>

          {/* Material Description */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">
              Material Description <span className="text-rose-500">*</span>
            </label>
            <Input
              value={materialForm.material_name || ""}
              placeholder="e.g. Heavy-duty gear coupling for motor connection."
              onChange={(e) =>
                setMaterialForm((current) => ({
                  ...current,
                  material_name: e.target.value,
                }))
              }
              className="h-10 rounded-xl border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 shadow-2xs transition-all hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Section 3: UOM, Material Group, Expiry, Reorder Value */}
        <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Unit of Measure */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">
              Unit of Measure <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <select
                value={materialForm.base_uom || ""}
                onChange={(e) =>
                  setMaterialForm((current) => ({
                    ...current,
                    base_uom: e.target.value,
                  }))
                }
                className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 pr-8 text-sm font-medium text-slate-800 shadow-2xs hover:border-slate-300 focus:border-blue-500 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
              >
                <option value="" disabled>
                  Select Unit
                </option>
                {UOM_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          {/* Material Group */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">
              Material Group
            </label>
            <div className="relative">
              <select
                value={materialForm.material_group || ""}
                onChange={(e) =>
                  setMaterialForm((current) => ({
                    ...current,
                    material_group: e.target.value,
                  }))
                }
                className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-white px-3 pr-8 text-sm font-medium text-slate-800 shadow-2xs hover:border-slate-300 focus:border-blue-500 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
              >
                {GROUP_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          {/* Material Expiry */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">
              Material Expiry
            </label>
            <Input
              type="date"
              value={expiryDateValue}
              onChange={handleExpiryDateChange}
              className="h-10 rounded-xl border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 shadow-2xs hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Reorder Value */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800">
              Reorder Value
            </label>
            <Input
              type="number"
              min={0}
              step="0.001"
              value={materialForm.reorder_level ?? ""}
              placeholder="e.g. 35.000"
              onChange={(e) =>
                setMaterialForm((current) => ({
                  ...current,
                  reorder_level: e.target.value,
                }))
              }
              className="h-10 rounded-xl border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 shadow-2xs hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Section 4: Detailed Description */}
        <div className="mb-5 space-y-1.5">
          <label className="text-xs font-bold text-slate-800">
            Detailed Description
          </label>
          <textarea
            rows={3}
            value={materialForm.material_description || ""}
            placeholder="Add detailed technical specifications, dimensions, notes, or storage instructions..."
            onChange={(e) =>
              setMaterialForm((current) => ({
                ...current,
                material_description: e.target.value,
              }))
            }
            className="w-full min-h-[84px] rounded-xl border border-slate-200 bg-white p-3 text-sm font-medium text-slate-900 placeholder:font-normal placeholder:text-slate-400 shadow-2xs transition-all hover:border-slate-300 focus:border-blue-500 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
          />
        </div>

        {/* Section 5: Batch Managed & Serial Managed (Separate Cards) */}
        <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Card 1: Batch Managed */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-3.5 shadow-2xs transition-colors hover:border-slate-300">
            <div>
              <span className="text-sm font-semibold text-slate-800">
                Batch Managed
              </span>
              <p className="text-xs text-slate-400 font-medium">
                Track lots and batch numbers
              </p>
            </div>
            <Switch
              checked={materialForm.is_batch_managed}
              onCheckedChange={(checked) =>
                setMaterialForm((current) => ({
                  ...current,
                  is_batch_managed: checked,
                  ...(checked ? { is_serial_managed: false } : {}),
                }))
              }
            />
          </div>

          {/* Card 2: Serial Managed */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-3.5 shadow-2xs transition-colors hover:border-slate-300">
            <div>
              <span className="text-sm font-semibold text-slate-800">
                Serial Managed
              </span>
              <p className="text-xs text-slate-400 font-medium">
                Track unique serial numbers
              </p>
            </div>
            <Switch
              checked={materialForm.is_serial_managed}
              onCheckedChange={(checked) =>
                setMaterialForm((current) => ({
                  ...current,
                  is_serial_managed: checked,
                  ...(checked ? { is_batch_managed: false } : {}),
                }))
              }
            />
          </div>
        </div>

        {/* Section 6: File Attachment Drag & Drop Zone */}
        <div className="mb-6 space-y-1.5">
          <label className="text-xs font-bold text-slate-800">
            File Attachment
          </label>
          <input
            ref={attachmentInputRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            className="hidden"
            onChange={handleAttachmentFileChange}
          />

          {materialForm.attachment_url ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/40 p-4 shadow-2xs">
              <a
                href={materialForm.attachment_url}
                download={materialForm.attachment_name || "material-attachment"}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 text-blue-700 hover:text-blue-900"
              >
                <div className="flex size-10 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
                  <FileText className="size-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900 hover:underline">
                    {materialForm.attachment_name || "Attached File"}
                  </p>
                  <p className="text-xs text-slate-500 font-medium">
                    Click to view / download
                  </p>
                </div>
              </a>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 rounded-lg border-blue-300 bg-white text-xs font-semibold text-blue-600 hover:bg-blue-50"
                  onClick={() => attachmentInputRef.current?.click()}
                >
                  <Upload className="size-3" />
                  Replace File
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 rounded-lg border-rose-300 bg-white text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  onClick={handleRemoveAttachment}
                >
                  <X className="size-3" />
                  Remove
                </Button>
              </div>
            </div>
          ) : (
            <div
              role="button"
              tabIndex={0}
              onClick={() => attachmentInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingAttachment(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setIsDraggingAttachment(false);
              }}
              onDrop={handleAttachmentDrop}
              className={cn(
                "group relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-7 text-center transition-all cursor-pointer",
                isDraggingAttachment
                  ? "border-blue-500 bg-blue-50/80 shadow-md"
                  : "border-blue-200/90 bg-blue-50/20 hover:border-blue-400 hover:bg-blue-50/40"
              )}
            >
              <div className="mb-2 flex size-12 items-center justify-center rounded-full bg-blue-100/60 text-blue-600 transition-transform group-hover:scale-110">
                <CloudUpload className="size-6" />
              </div>
              <p className="text-sm font-semibold text-blue-600 group-hover:underline">
                Drag & drop a file here, or click to upload
              </p>
              <p className="mt-1 text-xs text-slate-400 font-medium">
                Supported formats: PDF, JPG, PNG (Max 10MB)
              </p>
            </div>
          )}
        </div>

        {/* Section 6: Action Footer Buttons */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={onBack}
            disabled={working}
            className="h-10 rounded-xl border-slate-200 bg-white px-6 text-sm font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
          >
            Cancel
          </Button>

          <Button
            type="button"
            onClick={handleSubmit}
            disabled={working}
            className="h-10 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 active:bg-blue-800"
          >
            {working ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
            {saveLabel}
          </Button>
        </div>
      </div>

      {/* Image Full-Size Lightbox Modal */}
      <ImageLightboxModal
        isOpen={isImageOpen}
        onClose={() => setIsImageOpen(false)}
        src={materialForm.image_url}
        title={materialForm.material_code || "Material Image Preview"}
        subtitle={materialForm.material_name}
      />
    </div>
  );
}
