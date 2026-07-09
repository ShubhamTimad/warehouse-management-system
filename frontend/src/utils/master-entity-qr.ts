import { api } from "@/lib/api";
import type { GeneratedCodePublic } from "@/types/api";

export type MasterEntityQrTargetType = "BIN" | "STORAGE_LOCATION" | "STORAGE_TYPE";

export interface MasterEntityQrTarget {
  targetType: MasterEntityQrTargetType;
  code: string;
  title: string;
  subtitle?: string;
  storageLocationCode?: string;
}

export interface WarehouseCodeEntityRequest {
  target_type: MasterEntityQrTargetType;
  bin_code?: string;
  storage_location_code?: string;
  storage_type_code?: string;
}

function buildEntityQrRequest(target: MasterEntityQrTarget): WarehouseCodeEntityRequest {
  switch (target.targetType) {
    case "BIN":
      return {
        target_type: "BIN",
        bin_code: target.code,
      };
    case "STORAGE_LOCATION":
      return {
        target_type: "STORAGE_LOCATION",
        storage_location_code: target.code,
      };
    case "STORAGE_TYPE":
      return {
        target_type: "STORAGE_TYPE",
        storage_type_code: target.code,
        storage_location_code: target.storageLocationCode,
      };
    default:
      return {
        target_type: target.targetType,
      };
  }
}

export async function generateMasterEntityQrCode(target: MasterEntityQrTarget): Promise<GeneratedCodePublic> {
  return api.post<GeneratedCodePublic>("/warehouse/utils/entities/qrcode", buildEntityQrRequest(target), {
    auth: true,
  });
}

export function masterEntityQrLabel(targetType: MasterEntityQrTargetType): string {
  switch (targetType) {
    case "BIN":
      return "Destination bin";
    case "STORAGE_LOCATION":
      return "Storage location";
    case "STORAGE_TYPE":
      return "Storage type";
    default:
      return "Master entity";
  }
}
