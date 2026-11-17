import { FileText, Image as ImageIcon, Loader2, Upload, X, ZoomIn } from "lucide-react";
import { DetailBackButton } from "@/components/layout/admin-ui";
import { useRef, useState } from "react";
import {
  MasterField,
  MasterFieldSelect,
  MasterFormGrid,
  MasterStepCard,
  masterInputClass,
} from "@/features/admin/components/master-setup-ui";

import { adminTextareaClass } from "@/components/layout/admin-ui";
import { ImageLightboxModal } from "@/components/ui/image-lightbox-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const UOM_OPTIONS = [
  { value: "UNIT", label: "Unit" },
  { value: "NOS", label: "NOS" },
  { value: "KG", label: "Kilogram" },
  { value: "G", label: "Gram" },
  { value: "L", label: "Liter" },
  { value: "ML", label: "Milliliter" },
  { value: "M", label: "Meter" },
  { value: "BOX", label: "Box" },
  { value: "PAL", label: "Pallet" },
  { value: "ROLL", label: "Roll" },
];

const GROUP_OPTIONS = [
  { value: "", label: "Not classified" },
  { value: "RAW", label: "Raw material" },
  { value: "FG", label: "Finished goods" },
  { value: "PKG", label: "Packaging" },
  { value: "SEM", label: "Semi-finished" },
  { value: "CON", label: "Consumable" },
  { value: "SPARE", label: "Spare parts" },
];

function ToggleRow({ label, description, checked, onCheckedChange }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-border/60 bg-muted/10 px-4 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{label}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}

export function MaterialMasterCreateView({
  mode = "create",
  working,
  materialForm,
  setMaterialForm,
  onBack,
  onSubmit,
}) {
  const [isImageOpen, setIsImageOpen] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState("");
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const fileInputRef = useRef(null);
  const [isUploadingAttachment, setIsUploadingAttachment] = useState(false);
  const attachmentInputRef = useRef(null);
  const isEdit = mode === "edit";
  const title = isEdit ? "Edit Material" : "New Material";
  const description = isEdit ? "" : "";
  const saveLabel = working
    ? "Saving…"
    : isEdit
      ? "Save Changes"
      : "Save Material";

  function handleImageFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      return;
    }
    setSelectedFileName(file.name);
    setIsUploadingImage(true);

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result;
      if (base64) {
        setMaterialForm((current) => ({
          ...current,
          image_url: String(base64),
        }));
      }
      setIsUploadingImage(false);
    };
    reader.onerror = () => {
      setIsUploadingImage(false);
    };
    reader.readAsDataURL(file);
  }

  function handleRemoveImage(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setSelectedFileName("");
    setIsUploadingImage(false);
    setMaterialForm((current) => ({
      ...current,
      image_url: "",
    }));
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleAttachmentFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      alert("Attachment size exceeds 15MB limit.");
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
    };
    reader.readAsDataURL(file);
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

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="app-data-table-card overflow-hidden">
        <div className="flex items-start gap-2 border-b border-border/60 px-5 py-4">
          <DetailBackButton onClick={onBack} className="-ml-2 mt-0.5" />
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              {title}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          </div>
        </div>

        <div className="space-y-4 p-5">
          <MasterStepCard step="1" title="Identification & Media">
            <MasterFormGrid>
              <MasterField label="Material Code" required className="md:col-span-1">
                <Input
                  className={masterInputClass}
                  value={materialForm.material_code}
                  placeholder="MAT-1001"
                  autoFocus={!isEdit}
                  disabled={isEdit}
                  onChange={(event) =>
                    setMaterialForm((current) => ({
                      ...current,
                      material_code: event.target.value.toUpperCase(),
                    }))
                  }
                />
              </MasterField>

              <MasterField label="Material Description" required className="md:col-span-1">
                <Input
                  className={masterInputClass}
                  value={materialForm.material_name}
                  placeholder="e.g. Standard Gear Assembly"
                  onChange={(event) =>
                    setMaterialForm((current) => ({
                      ...current,
                      material_name: event.target.value,
                    }))
                  }
                />
              </MasterField>

              <MasterField label="Detailed Description / Notes" className="md:col-span-2">
                <textarea
                  className={cn(adminTextareaClass, "min-h-[88px]")}
                  value={materialForm.material_description}
                  placeholder="Optional technical or commercial description"
                  onChange={(event) =>
                    setMaterialForm((current) => ({
                      ...current,
                      material_description: event.target.value,
                    }))
                  }
                />
              </MasterField>

              <div className="md:col-span-1 grid gap-2">
                <span className="text-sm font-medium text-foreground">
                  Material Image
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleImageFileChange}
                />

                {materialForm.image_url ? (
                  <div className="flex items-center gap-4 pt-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setIsImageOpen(true);
                      }}
                      disabled={isUploadingImage}
                      title="Click to enlarge image"
                      className="group relative size-24 shrink-0 overflow-hidden rounded-xl border border-border/80 bg-muted/20 cursor-pointer shadow-xs transition-all hover:ring-2 hover:ring-primary/50"
                    >
                      <img
                        src={materialForm.image_url}
                        alt="Material preview"
                        className={cn(
                          "size-full object-cover transition-transform duration-200 group-hover:scale-105",
                          isUploadingImage && "opacity-40"
                        )}
                      />
                      {isUploadingImage ? (
                        <div className="absolute inset-0 flex items-center justify-center bg-background/60">
                          <Loader2 className="size-5 animate-spin text-primary" />
                        </div>
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition-opacity group-hover:opacity-100">
                          <ZoomIn className="size-5 text-white drop-shadow-md" />
                        </div>
                      )}
                    </button>
                    <div className="flex flex-col items-start gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isUploadingImage}
                        className="h-8 min-w-[125px] justify-center text-xs font-medium gap-1.5"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          fileInputRef.current?.click();
                        }}
                      >
                        {isUploadingImage ? (
                          <>
                            <Loader2 className="size-3.5 animate-spin text-primary" />
                            Uploading...
                          </>
                        ) : (
                          "Replace Image"
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isUploadingImage}
                        className="h-8 min-w-[125px] justify-center text-xs font-medium text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleRemoveImage(e);
                        }}
                      >
                        <X className="mr-1.5 size-3.5" />
                        Remove
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Input
                      className={cn(
                        masterInputClass,
                        isUploadingImage
                          ? "cursor-wait opacity-80"
                          : "cursor-pointer bg-background"
                      )}
                      placeholder={isUploadingImage ? "Uploading..." : "No file chosen"}
                      value={isUploadingImage ? "Uploading..." : selectedFileName || ""}
                      readOnly
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!isUploadingImage) fileInputRef.current?.click();
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isUploadingImage}
                      className="h-9 shrink-0 gap-1.5 px-4 font-medium"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        fileInputRef.current?.click();
                      }}
                    >
                      {isUploadingImage ? (
                        <>
                          <Loader2 className="size-4 animate-spin text-primary" />
                          Uploading...
                        </>
                      ) : (
                        <>
                          <Upload className="size-4" />
                          Upload
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </div>

              <div className="md:col-span-1 grid gap-2">
                <span className="text-sm font-medium text-foreground">
                  File Attachment
                </span>
                <input
                  ref={attachmentInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,image/*"
                  className="hidden"
                  onChange={handleAttachmentFileChange}
                />

                {materialForm.attachment_url ? (
                  <div className="flex items-center gap-4 pt-1">
                    <a
                      href={materialForm.attachment_url}
                      download={materialForm.attachment_name || "material-attachment"}
                      target="_blank"
                      rel="noreferrer"
                      title="Click to download/view attachment"
                      className="group relative size-24 shrink-0 flex flex-col items-center justify-center rounded-xl border border-border/80 bg-muted/20 p-2 text-center shadow-xs transition-all hover:ring-2 hover:ring-primary/50 cursor-pointer"
                    >
                      <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform group-hover:scale-105">
                        <FileText className="size-5" />
                      </div>
                      <span
                        className="mt-1 max-w-full truncate text-[10px] font-medium text-foreground px-1"
                        title={materialForm.attachment_name || "Attachment"}
                      >
                        {materialForm.attachment_name || "Attachment"}
                      </span>
                    </a>
                    <div className="flex flex-col items-start gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isUploadingAttachment}
                        className="h-8 min-w-[125px] justify-center text-xs font-medium gap-1.5"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          attachmentInputRef.current?.click();
                        }}
                      >
                        {isUploadingAttachment ? (
                          <>
                            <Loader2 className="size-3.5 animate-spin text-primary" />
                            Uploading...
                          </>
                        ) : (
                          "Replace File"
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isUploadingAttachment}
                        className="h-8 min-w-[125px] justify-center text-xs font-medium text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/30"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleRemoveAttachment(e);
                        }}
                      >
                        <X className="mr-1.5 size-3.5" />
                        Remove
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <Input
                      className={cn(
                        masterInputClass,
                        isUploadingAttachment
                          ? "cursor-wait opacity-80"
                          : "cursor-pointer bg-background"
                      )}
                      placeholder={isUploadingAttachment ? "Uploading..." : "No file chosen"}
                      value={isUploadingAttachment ? "Uploading..." : materialForm.attachment_name || ""}
                      readOnly
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!isUploadingAttachment) attachmentInputRef.current?.click();
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isUploadingAttachment}
                      className="h-9 shrink-0 gap-1.5 px-4 font-medium"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        attachmentInputRef.current?.click();
                      }}
                    >
                      {isUploadingAttachment ? (
                        <>
                          <Loader2 className="size-4 animate-spin text-primary" />
                          Uploading...
                        </>
                      ) : (
                        <>
                          <Upload className="size-4" />
                          Upload
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </div>
            </MasterFormGrid>
          </MasterStepCard>

          <MasterStepCard step="2" title="Unit and Classification">
            <MasterFormGrid>
              <MasterField label="Base Unit of Measure" required>
                <MasterFieldSelect
                  value={materialForm.base_uom}
                  onValueChange={(base_uom) =>
                    setMaterialForm((current) => ({
                      ...current,
                      base_uom,
                    }))
                  }
                  options={UOM_OPTIONS}
                  placeholder="Select unit of measure"
                />
              </MasterField>

              <MasterField label="Material Group">
                <MasterFieldSelect
                  value={materialForm.material_group}
                  onValueChange={(material_group) =>
                    setMaterialForm((current) => ({
                      ...current,
                      material_group,
                    }))
                  }
                  options={GROUP_OPTIONS}
                  placeholder="Select material Group"
                />
              </MasterField>
            </MasterFormGrid>
          </MasterStepCard>

          <MasterStepCard step="3" title="Stock Planning Details">
            <MasterFormGrid>
              <MasterField label="Material Expiry">
                <Input
                  type="number"
                  min={0}
                  step={1}
                  className={masterInputClass}
                  value={materialForm.shelf_life_days ?? ""}
                  placeholder="e.g. 365 (Days)"
                  onChange={(event) =>
                    setMaterialForm((current) => ({
                      ...current,
                      shelf_life_days: event.target.value,
                    }))
                  }
                />
              </MasterField>

              <MasterField label="Reorder Value">
                <Input
                  type="number"
                  min={0}
                  step="0.001"
                  className={masterInputClass}
                  value={materialForm.reorder_level ?? ""}
                  placeholder="e.g. 50"
                  onChange={(event) =>
                    setMaterialForm((current) => ({
                      ...current,
                      reorder_level: event.target.value,
                    }))
                  }
                />
              </MasterField>
            </MasterFormGrid>
          </MasterStepCard>

          <MasterStepCard step="4" title="Warehouse tracking">
            <div className="grid gap-3 md:grid-cols-2">
              <ToggleRow
                label="Batch Managed"
                description="Require batch number on GR, putaway, and issue."
                checked={materialForm.is_batch_managed}
                onCheckedChange={(checked) =>
                  setMaterialForm((current) => ({
                    ...current,
                    is_batch_managed: checked,
                    // Batch and serial are mutually exclusive; both off = qty-only.
                    ...(checked ? { is_serial_managed: false } : {}),
                  }))
                }
              />

              <ToggleRow
                label="Serial Managed"
                description="Track individual serial numbers or storage units."
                checked={materialForm.is_serial_managed}
                onCheckedChange={(checked) =>
                  setMaterialForm((current) => ({
                    ...current,
                    is_serial_managed: checked,
                    // Batch and serial are mutually exclusive; both off = qty-only.
                    ...(checked ? { is_batch_managed: false } : {}),
                  }))
                }
              />
            </div>
          </MasterStepCard>
        </div>

        <div className="flex justify-end gap-2 border-t border-border/60 bg-muted/10 px-5 py-4">
          <Button
            type="button"
            variant="outline"
            onClick={onBack}
            disabled={working}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => void onSubmit()}
            disabled={working}
          >
            {saveLabel}
          </Button>
        </div>
      </div>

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
