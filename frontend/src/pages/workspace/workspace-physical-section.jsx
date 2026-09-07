import { PhysicalScanSection } from "@/features/inventory/physical-inventory/physical-scan-section";

export function WorkspacePhysicalSection({ activeWarehouseCode = "" }) {
  return <PhysicalScanSection activeWarehouseCode={activeWarehouseCode} />;
}
