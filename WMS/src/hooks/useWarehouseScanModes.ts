import {useEffect, useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

import AuthService, {type ScopedWarehouse} from '../api/authService';
import {api} from '../api/config';
import {ENDPOINTS} from '../api/endpoints';

export type WarehouseScanModes = {
  materialRfidEnabled: boolean;
  binRfidEnabled: boolean;
  loading: boolean;
};

const DEFAULT_MODES: WarehouseScanModes = {
  materialRfidEnabled: false,
  binRfidEnabled: false,
  loading: true,
};

let cachedModes: Omit<WarehouseScanModes, 'loading'> | null = null;

function isRfidMode(
  mode?: string | null,
  legacyEnabled?: boolean | null,
): boolean {
  if (mode != null && String(mode).trim()) {
    return String(mode).trim().toUpperCase() === 'RFID';
  }
  return Boolean(legacyEnabled);
}

function modesFromWarehouse(
  warehouse: ScopedWarehouse | Record<string, unknown> | null | undefined,
): Omit<WarehouseScanModes, 'loading'> {
  if (!warehouse) {
    return {materialRfidEnabled: false, binRfidEnabled: false};
  }
  const materialMode = (warehouse as ScopedWarehouse).material_scan_mode;
  const binMode = (warehouse as ScopedWarehouse).bin_scan_mode;
  const legacy = (warehouse as ScopedWarehouse).is_rfid_enabled;
  return {
    materialRfidEnabled: isRfidMode(materialMode, legacy),
    binRfidEnabled: isRfidMode(binMode, legacy),
  };
}

function pickWarehouse(
  warehouses: Array<ScopedWarehouse | Record<string, unknown>>,
  warehouseCode: string | null,
) {
  const code = (warehouseCode || '').trim().toUpperCase();
  if (!warehouses.length) {
    return null;
  }
  if (code) {
    const match = warehouses.find(
      w =>
        String(
          (w as ScopedWarehouse).warehouse_code ||
            (w as {code?: string}).code ||
            '',
        )
          .trim()
          .toUpperCase() === code,
    );
    if (match) {
      return match;
    }
  }
  return warehouses[0];
}

async function resolveWarehouseCode(): Promise<string | null> {
  try {
    const cached = await AsyncStorage.getItem('user_profile');
    if (!cached) {
      return null;
    }
    const parsed = JSON.parse(cached) as {warehouse_code?: string | null};
    return parsed.warehouse_code?.trim() || null;
  } catch {
    return null;
  }
}

async function loadWarehousesFromFormOptions(): Promise<
  Array<Record<string, unknown>>
> {
  try {
    const response = await api.get(ENDPOINTS.PHYSICAL_INVENTORY.OPTIONS);
    const data = response.data;
    const list = data?.warehouses ?? data?.items ?? data;
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function useWarehouseScanModes(): WarehouseScanModes {
  const [state, setState] = useState<WarehouseScanModes>(() =>
    cachedModes
      ? {...cachedModes, loading: false}
      : DEFAULT_MODES,
  );

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (cachedModes) {
        setState({...cachedModes, loading: false});
        return;
      }

      try {
        const warehouseCode = await resolveWarehouseCode();
        let warehouse: ScopedWarehouse | Record<string, unknown> | null = null;

        try {
          const me = await AuthService.getMe();
          warehouse = pickWarehouse(me.warehouses || [], warehouseCode);
        } catch {
          // Fall through to form-options.
        }

        if (!warehouse) {
          const formWarehouses = await loadWarehousesFromFormOptions();
          warehouse = pickWarehouse(formWarehouses, warehouseCode);
        }

        const next = modesFromWarehouse(warehouse);
        cachedModes = next;
        if (!cancelled) {
          setState({...next, loading: false});
        }
      } catch {
        if (!cancelled) {
          setState({
            materialRfidEnabled: false,
            binRfidEnabled: false,
            loading: false,
          });
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
