import { ArrowLeft } from "lucide-react";
import {
  MasterField,
  MasterFieldSelect,
  MasterFormGrid,
  MasterStepCard,
  type MasterSelectOption,
  masterInputClass,
} from "@/features/admin/components/master-setup-ui";
import type { MaterialFormState } from "@/features/admin/types";
import { adminTextareaClass } from "@/components/layout/admin-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const UOM_OPTIONS: MasterSelectOption[] = [
  { value: "UNIT", label: "Per unit" },
  { value: "KG", label: "Kilogram" },
  { value: "G", label: "Gram" },
  { value: "L", label: "Liter" },
  { value: "ML", label: "Milliliter" },
  { value: "M", label: "Meter" },
  { value: "BOX", label: "Box" },
  { value: "PAL", label: "Pallet" },
  { value: "ROLL", label: "Roll" },
];

const GROUP_OPTIONS: MasterSelectOption[] = [
  { value: "", label: "Not classified" },
  { value: "RAW", label: "Raw material" },
  { value: "FG", label: "Finished goods" },
  { value: "PKG", label: "Packaging" },
  { value: "SEM", label: "Semi-finished" },
  { value: "CON", label: "Consumable" },
  { value: "SPARE", label: "Spare parts" },
];

interface MaterialMasterCreateViewProps {
  mode?: "create" | "edit";
  working: boolean;
  materialForm: MaterialFormState;
  setMaterialForm: React.Dispatch<React.SetStateAction<MaterialFormState>>;
  onBack: () => void;
  onSubmit: () => void | Promise<void>;
}

function ToggleRow({
  label,
  description,
  checked,
  onCheckedChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-border/60 bg-muted/10 px-4 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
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
}: MaterialMasterCreateViewProps) {
  const isEdit = mode === "edit";
  const title = isEdit ? "Edit material" : "New material";
  const description = isEdit
    ? "Update master data fields. Material number cannot be changed once created."
    : "Master data only. Quantity and bin location are captured through goods receipt and putaway.";
  const saveLabel = working ? "Saving…" : isEdit ? "Save changes" : "Save material";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 gap-1.5 px-2 text-muted-foreground hover:text-foreground"
          onClick={onBack}
        >
          <ArrowLeft className="size-4" aria-hidden />
          {isEdit ? "Back to material" : "Back to list"}
        </Button>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onBack} disabled={working}>
            Cancel
          </Button>
          <Button type="button" size="sm" onClick={() => void onSubmit()} disabled={working}>
            {saveLabel}
          </Button>
        </div>
      </div>

      <div className="app-data-table-card overflow-hidden">
        <div className="border-b border-border/60 px-5 py-4">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">{title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>

        <div className="space-y-4 p-5">
          <MasterStepCard step="1" title="Identification">
            <MasterFormGrid>
              <MasterField label="Material number" className="md:col-span-1">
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
              <MasterField label="Material description" className="md:col-span-1">
                <Input
                  className={masterInputClass}
                  value={materialForm.material_name}
                  placeholder="e.g. Paracetamol 500mg Tablet"
                  onChange={(event) =>
                    setMaterialForm((current) => ({
                      ...current,
                      material_name: event.target.value,
                    }))
                  }
                />
              </MasterField>
              <MasterField label="Extended description" className="md:col-span-2">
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
            </MasterFormGrid>
          </MasterStepCard>

          <MasterStepCard step="2" title="Units and classification">
            <MasterFormGrid>
              <MasterField label="Base unit of measure">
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
              <MasterField label="Material group">
                <MasterFieldSelect
                  value={materialForm.material_group}
                  onValueChange={(material_group) =>
                    setMaterialForm((current) => ({
                      ...current,
                      material_group,
                    }))
                  }
                  options={GROUP_OPTIONS}
                  placeholder="Select material group"
                />
              </MasterField>
            </MasterFormGrid>
          </MasterStepCard>

          <MasterStepCard step="3" title="Warehouse tracking">
            <div className="grid gap-3 md:grid-cols-2">
              <ToggleRow
                label="Batch managed"
                description="Require batch number on GR, putaway, and issue."
                checked={materialForm.is_batch_managed}
                onCheckedChange={(checked) =>
                  setMaterialForm((current) => ({ ...current, is_batch_managed: checked }))
                }
              />
              <ToggleRow
                label="Serial managed"
                description="Track individual serial numbers or storage units."
                checked={materialForm.is_serial_managed}
                onCheckedChange={(checked) =>
                  setMaterialForm((current) => ({ ...current, is_serial_managed: checked }))
                }
              />
            </div>
          </MasterStepCard>
        </div>

        <div className="flex justify-end gap-2 border-t border-border/60 bg-muted/10 px-5 py-4">
          <Button type="button" variant="outline" onClick={onBack} disabled={working}>
            Cancel
          </Button>
          <Button type="button" onClick={() => void onSubmit()} disabled={working}>
            {saveLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
