import { api } from "@/lib/api";

function buildEntityQrRequest(target) {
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
    case "STATION":
      return {
        target_type: "STATION",
        station_code: target.code,
      };
    case "RACK":
      return {
        target_type: "RACK",
        rack_code: target.code,
      };
    default:
      return {
        target_type: target.targetType,
      };
  }
}

export async function generateMasterEntityQrCode(target) {
  return api.post(
    "/warehouse/utils/entities/qrcode",
    buildEntityQrRequest(target),
    {
      auth: true,
    },
  );
}

export function masterEntityQrLabel(targetType) {
  switch (targetType) {
    case "BIN":
      return "Bin";
    case "STORAGE_LOCATION":
      return "Storage location";
    case "STORAGE_TYPE":
      return "Storage type";
    case "STATION":
      return "Station";
    case "RACK":
      return "Rack";
    default:
      return "Master entity";
  }
}
