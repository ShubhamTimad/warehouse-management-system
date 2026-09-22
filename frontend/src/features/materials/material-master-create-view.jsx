import { Image as ImageIcon, Upload, X, ZoomIn } from "lucide-react";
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
  const fileInputRef = useRef(null);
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
    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result;
      if (base64) {
        setMaterialForm((current) => ({
          ...current,
          image_url: String(base64),
        }));
      }
    };
    reader.readAsDataURL(file);
  }

  function handleRemoveImage() {
    setMaterialForm((current) => ({
      ...current,
      image_url: "",
    }));
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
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
              <MasterField label="Material Code" className="md:col-span-1">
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

              <MasterField label="Material Name" className="md:col-span-1">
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

              <MasterField label="Description" className="md:col-span-2">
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

              <div className="md:col-span-2 space-y-2">
                <span className="text-sm font-medium text-foreground">Material Image</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleImageFileChange}
                />

                {materialForm.image_url ? (
                  <div className="flex items-center gap-4 rounded-xl border border-border/70 bg-card p-3">
                    <button
                      type="button"
                      onClick={() => setIsImageOpen(true)}
                      title="Click to enlarge image"
                      className="group relative size-20 shrink-0 overflow-hidden rounded-lg border border-border/80 bg-muted/20 cursor-pointer transition-all hover:ring-2 hover:ring-primary/50"
                    >
                      <img
                        src={materialForm.image_url}
                        alt="Material preview"
                        className="size-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition-opacity group-hover:opacity-100">
                        <ZoomIn className="size-5 text-white drop-shadow-md" />
                      </div>
                    </button>
                    <div className="flex flex-col gap-1.5">
                      <p className="text-xs font-medium text-foreground">Material Photo Attached</p>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          Change Photo
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs text-destructive hover:bg-destructive/10"
                          onClick={handleRemoveImage}
                        >
                          <X className="mr-1 size-3.5" />
                          Remove
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border/70 bg-muted/10 p-6 text-center transition-colors hover:border-primary/50 hover:bg-primary/5"
                  >
                    <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Upload className="size-5" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-foreground">Click to upload material photo</p>
                      <p className="text-[11px] text-muted-foreground">PNG, JPG, WebP up to 5MB</p>
                    </div>
                  </div>
                )}
              </div>
            </MasterFormGrid>
          </MasterStepCard>

          <MasterStepCard step="2" title="Units and classification">
            <MasterFormGrid>
              <MasterField label="Base Unit of Measure">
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

          <MasterStepCard step="3" title="Planning & Expiry Parameters">
            <MasterFormGrid>
              <MasterField label="Material Expiry / Shelf Life (Days)">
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
