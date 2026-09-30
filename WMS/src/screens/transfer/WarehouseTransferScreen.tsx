import React, { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api } from '../../api/config';
import type { InventoryQuant, TransferItem } from '../../api/binTransferService';
import { BarcodeScannerModal } from '../../components/scanner/BarcodeScannerModal';
import { SearchableSelect } from '../../components/common/SearchableSelect';
import { CameraScanButton } from '../../components/scanner/CameraScanButton';
import { RfidTextField } from '../../components/scanner/RfidTextField';
import {
  parseScannedBin,
  parseScannedSerial,
} from '../../utils/putaway-shared';
import { matchMaterialScanToQuant } from '../../utils/bin-transfer-shared';
import { Colors, Radius } from '../../constants';

type ScannerTarget =
  | 'serial_continuous'
  | 'serial_single'
  | null;

export type WarehouseItem = {
  id?: string;
  code?: string;
  warehouse_code?: string;
  name?: string;
  warehouse_name?: string;
  plant_id?: number | null;
  plant_code?: string | null;
};

export type PlantItem = {
  id?: number;
  code?: string;
  plant_code?: string;
  name?: string;
  plant_name?: string;
};

type TransferMode = 'warehouse' | 'plant';

type WarehouseTransferScreenProps = {
  mode?: TransferMode;
  navigation: any;
};

type TransferSuccessData = {
  documentNo: string;
  destination: string;
  itemCount: number;
};

function asList<T>(payload: any): T[] {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  return [];
}

function plantCodeOf(plant: PlantItem): string {
  return String(plant.plant_code || plant.code || '')
    .trim()
    .toUpperCase();
}

function toAlertString(val: any, defaultMsg = ''): string {
  if (!val) return defaultMsg;
  if (typeof val === 'string') return val;
  if (Array.isArray(val)) {
    return val
      .map(item => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          return item.msg || item.message || item.detail || JSON.stringify(item);
        }
        return String(item);
      })
      .join('\n');
  }
  if (typeof val === 'object') {
    return val.msg || val.message || val.detail || JSON.stringify(val);
  }
  return String(val);
}

export default function WarehouseTransferScreen({
  mode = 'warehouse',
  navigation,
}: WarehouseTransferScreenProps) {
  const isPlantMode = mode === 'plant';

  // ==========================================
  // OUTBOUND DISPATCH STATE
  // ==========================================
  const [sourceBinInput, setSourceBinInput] = useState('');
  const [validatedSourceBin, setValidatedSourceBin] = useState('');
  const [sourceWarehouseCode, setSourceWarehouseCode] = useState('');
  const [sourcePlantCode, setSourcePlantCode] = useState('');
  const [sourceQuants, setSourceQuants] = useState<InventoryQuant[]>([]);
  const [availableSerials, setAvailableSerials] = useState<any[]>([]);
  const [loadingSource, setLoadingSource] = useState(false);


  // Items / Pick State
  const [serialScanInput, setSerialScanInput] = useState('');
  const [quantDraftQty, setQuantDraftQty] = useState<{ [quantId: string]: string }>({});
  const [transferItems, setTransferItems] = useState<TransferItem[]>([]);

  // Destination plant / WH & Dispatch State
  const [allWarehouses, setAllWarehouses] = useState<WarehouseItem[]>([]);
  const [allPlants, setAllPlants] = useState<PlantItem[]>([]);
  const [selectedDestinationPlant, setSelectedDestinationPlant] = useState('');
  const [selectedDestinationWarehouse, setSelectedDestinationWarehouse] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [remarks, setRemarks] = useState('');
  const [dispatching, setDispatching] = useState(false);

  // Success Modal State
  const [transferSuccess, setTransferSuccess] = useState<TransferSuccessData | null>(null);

  // Barcode Scanner Modal
  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  // Validation / Progression flags
  const isBinValidated = Boolean(validatedSourceBin && sourceQuants.length > 0);
  const isItemsPicked = transferItems.length > 0;
  const isDestinationSelected = isPlantMode
    ? Boolean(selectedDestinationPlant)
    : Boolean(selectedDestinationWarehouse);
  const hasValidQuantities = transferItems.length > 0 && transferItems.every(i => Number(i.transfer_qty) > 0);
  const canDispatch = isBinValidated && isItemsPicked && isDestinationSelected && hasValidQuantities && !dispatching;

  // Load Reference Data (Warehouses & Plants from all available endpoints)
  const loadReferenceData = useCallback(async () => {
    try {
      const [whRes, formOptsRes, orderOptsRes, resOptsRes, orgRes, orgDirectRes] = await Promise.all([
        api.get('/admin/warehouses?limit=200').catch(() => ({ data: [] })),
        api.get('/warehouse/goods-receipts/form-options').catch(() => ({ data: null })),
        api.get('/warehouse/orders/form-options').catch(() => ({ data: null })),
        api.get('/warehouse/reservations/form-options').catch(() => ({ data: null })),
        api.get('/admin/org-units?type=PLANT').catch(() => ({ data: [] })),
        api.get('/org-units?type=PLANT').catch(() => ({ data: [] })),
      ]);

      const listA = asList<WarehouseItem>(whRes.data);
      const listB = asList<WarehouseItem>(formOptsRes.data?.warehouses);
      const listC = asList<WarehouseItem>(orderOptsRes.data?.warehouses);
      const listD = asList<WarehouseItem>(resOptsRes.data?.warehouses);

      const whMap = new Map<string, WarehouseItem>();
      [...listA, ...listB, ...listC, ...listD].forEach(w => {
        const key = (w.warehouse_code || w.code || w.name || String(w.id || '')).trim().toUpperCase();
        if (key && !whMap.has(key)) {
          whMap.set(key, w);
        }
      });
      setAllWarehouses(Array.from(whMap.values()));

      const formPlants = asList<PlantItem>(formOptsRes.data?.plants);
      const orderPlants = asList<PlantItem>(orderOptsRes.data?.plants);
      const resPlants = asList<PlantItem>(resOptsRes.data?.plants);
      const orgPlants = asList<PlantItem>(orgRes.data);
      const orgDirectPlants = asList<PlantItem>(orgDirectRes.data);
      const plantMap = new Map<string, PlantItem>();
      [...formPlants, ...orderPlants, ...resPlants, ...orgPlants, ...orgDirectPlants].forEach(p => {
        const code = plantCodeOf(p);
        if (code && !plantMap.has(code)) {
          plantMap.set(code, p);
        }
      });
      setAllPlants(Array.from(plantMap.values()));
    } catch {
      // ignore
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadReferenceData();
    }, [loadReferenceData]),
  );

  // Available target warehouses (strictly SAME plant, excluding source warehouse)
  const availableTargetWarehouses = useMemo(() => {
    const srcWh = sourceWarehouseCode.trim().toUpperCase();
    const srcPlant = sourcePlantCode.trim().toUpperCase();

    const plantRow = allPlants.find(p => plantCodeOf(p) === srcPlant);
    const srcPlantId = plantRow?.id != null ? Number(plantRow.id) : null;

    return allWarehouses.filter(w => {
      const whCode = (w.warehouse_code || w.code || '').trim().toUpperCase();
      // Must not be empty and must not be the origin warehouse
      if (!whCode || (srcWh && whCode === srcWh)) {
        return false;
      }

      // If source plant is not yet resolved, list other warehouses
      if (!srcPlant && srcPlantId == null) {
        return true;
      }

      const whPlantCode = String(w.plant_code || '').trim().toUpperCase();
      const whPlantId = w.plant_id != null ? Number(w.plant_id) : null;

      const matchesPlantCode = Boolean(srcPlant && whPlantCode && whPlantCode === srcPlant);
      const matchesPlantId = Boolean(srcPlantId != null && whPlantId != null && whPlantId === srcPlantId);

      return matchesPlantCode || matchesPlantId;
    });
  }, [allWarehouses, sourceWarehouseCode, sourcePlantCode, allPlants]);

  // Destination plants excluding source plant (plant-to-plant)
  const availableTargetPlants = useMemo(() => {
    const src = sourcePlantCode.trim().toUpperCase();
    const filtered = allPlants.filter(p => {
      const code = plantCodeOf(p);
      return code && (!src || code !== src);
    });
    return filtered.length > 0 ? filtered : allPlants;
  }, [allPlants, sourcePlantCode]);

  // Warehouses under selected destination plant (optional for plant mode)
  const destinationPlantWarehouses = useMemo(() => {
    if (!selectedDestinationPlant) return [];
    const plant = selectedDestinationPlant.trim().toUpperCase();
    const plantRow = allPlants.find(p => plantCodeOf(p) === plant);
    const plantId = plantRow?.id != null ? String(plantRow.id) : null;

    const filtered = allWarehouses.filter(w => {
      const whPlant = String(w.plant_code || '').trim().toUpperCase();
      const whPlantId = w.plant_id != null ? String(w.plant_id) : null;
      return (
        (whPlant && whPlant === plant) ||
        (plantId && whPlantId === plantId)
      );
    });
    return filtered.length > 0 ? filtered : allWarehouses;
  }, [selectedDestinationPlant, allPlants, allWarehouses]);

  // ----------------------------------------------------
  // LOAD SOURCE BIN
  // ----------------------------------------------------
  const handleLoadSourceBin = async (overrideBin?: string) => {
    const rawVal = overrideBin ?? sourceBinInput;
    const clean = parseScannedBin(rawVal);
    if (!clean) {
      Alert.alert('Validation', 'Please scan or enter an origin bin code.');
      return;
    }

    try {
      setLoadingSource(true);
      setSourceBinInput(clean);

      const [quantsRes, binLookupRes] = await Promise.all([
        api.get('/warehouse/inventory/quants', {
          params: { bin_code: clean, only_positive: true, limit: 200 },
        }),
        api
          .get(`/warehouse/bins/${encodeURIComponent(clean)}`)
          .catch(() => ({ data: null })),
      ]);

      const quants: InventoryQuant[] = Array.isArray(quantsRes.data)
        ? quantsRes.data
        : [];

      if (!quants || quants.length === 0) {
        setValidatedSourceBin('');
        setSourceWarehouseCode('');
        setSourcePlantCode('');
        setSourceQuants([]);
        setAvailableSerials([]);
        Alert.alert(
          'Empty Bin',
          `No available stock found in origin bin '${clean}'.`,
        );
        return;
      }

      const whCode =
        binLookupRes.data?.warehouse_code ||
        quants[0]?.warehouse_code ||
        '';
      const matchedWh = allWarehouses.find(
        w => (w.warehouse_code || w.code || '').trim().toUpperCase() === String(whCode).trim().toUpperCase()
      );
      const plantCode = String(
        binLookupRes.data?.plant_code || quants[0]?.plant_code || matchedWh?.plant_code || '',
      )
        .trim()
        .toUpperCase();

      setValidatedSourceBin(clean);
      setSourceWarehouseCode(whCode);
      setSourcePlantCode(plantCode);
      setSourceQuants(quants);
      setAvailableSerials([]);

      setTransferItems([]);
      setSelectedDestinationPlant('');
      setSelectedDestinationWarehouse('');

      const initialMap: { [quantId: string]: string } = {};
      quants.forEach(q => {
        initialMap[q.id] = String(q.available_qty);
      });
      setQuantDraftQty(initialMap);

      void api
        .get('/warehouse/serials', { params: { bin_code: clean, limit: 200 } })
        .then(serialsRes => {
          const serials: any[] = Array.isArray(serialsRes.data)
            ? serialsRes.data
            : [];
          setAvailableSerials(serials);
        })
        .catch(() => setAvailableSerials([]));
    } catch (err: any) {
      setValidatedSourceBin('');
      setSourceWarehouseCode('');
      setSourcePlantCode('');
      setSourceQuants([]);
      setAvailableSerials([]);
      const msg = toAlertString(
        err?.response?.data?.detail,
        'Failed to load origin bin stock.',
      );
      Alert.alert('Error', msg);
    } finally {
      setLoadingSource(false);
    }
  };

  // ----------------------------------------------------
  // ADD ITEMS / SCAN SERIALS OR MATERIAL
  // ----------------------------------------------------
  const handleScanOneSerial = (rawCode: string, isContinuous = false): boolean => {
    const cleanSn = parseScannedSerial(rawCode);
    if (!cleanSn) {
      return false;
    }

    const isDuplicate = transferItems.some(
      i => i.serial_number && i.serial_number.toUpperCase() === cleanSn.toUpperCase(),
    );
    if (isDuplicate) {
      if (!isContinuous) {
        Alert.alert('Duplicate', `Serial ${cleanSn} is already in the transfer manifest.`);
      }
      setSerialScanInput('');
      return false;
    }

    const matchedSerial = availableSerials.find(
      s =>
        (s.serial_no && s.serial_no.toUpperCase() === cleanSn.toUpperCase()) ||
        (s.serial_number && s.serial_number.toUpperCase() === cleanSn.toUpperCase()) ||
        (s.label_no && s.label_no.toUpperCase() === cleanSn.toUpperCase()) ||
        (typeof s === 'string' && s.toUpperCase() === cleanSn.toUpperCase()),
    );

    const targetQuant =
      (matchedSerial &&
        matchedSerial.material_code &&
        sourceQuants.find(q => q.material_code.toUpperCase() === matchedSerial.material_code.toUpperCase())) ||
      sourceQuants.find(q => q.is_serial_managed || q.material_code.includes('SER')) ||
      (sourceQuants.length === 1 ? sourceQuants[0] : null);

    if (!targetQuant) {
      if (!isContinuous) {
        Alert.alert('Rejected', `Serial '${cleanSn}' does not belong to origin bin ${validatedSourceBin}.`);
      }
      setSerialScanInput('');
      return false;
    }

    const currentAdded = transferItems
      .filter(i => i.quant_id === targetQuant.id || i.material_code === targetQuant.material_code)
      .reduce((sum, i) => sum + Number(i.transfer_qty || 1), 0);

    const available = Number(targetQuant.available_qty);
    if (currentAdded + 1 > available) {
      if (!isContinuous) {
        Alert.alert(
          'Stock Limit Reached',
          `Cannot add serial ${cleanSn}. Only ${available} ${targetQuant.uom} available in bin for ${targetQuant.material_code}.`,
        );
      }
      setSerialScanInput('');
      return false;
    }

    const newItem: TransferItem = {
      id: `${targetQuant.id}_${cleanSn}_${Date.now()}`,
      quant_id: targetQuant.id,
      material_code: targetQuant.material_code,
      material_name: targetQuant.material_name,
      batch_code: targetQuant.batch_code || null,
      su_no: targetQuant.su_no || null,
      serial_number: cleanSn,
      from_bin_code: validatedSourceBin,
      available_qty: available,
      transfer_qty: 1,
      uom: targetQuant.uom || 'EA',
      is_serial_managed: true,
      is_verified: false,
    };

    setTransferItems(prev => [...prev, newItem]);
    setSerialScanInput('');
    if (!isContinuous) {
      setScannerTarget(null);
    }
    return true;
  };

  const handleAddQuant = (
    quant: InventoryQuant,
    options?: { qty?: number; silent?: boolean },
  ): boolean => {
    const draftQtyStr = quantDraftQty[quant.id] ?? String(quant.available_qty);
    const qtyNum = Number(options?.qty ?? draftQtyStr);
    const available = Number(quant.available_qty);
    const silent = Boolean(options?.silent);

    if (isNaN(qtyNum) || qtyNum <= 0) {
      if (!silent) {
        Alert.alert('Validation', 'Please enter a valid transfer quantity.');
      }
      return false;
    }

    if (qtyNum > available) {
      if (!silent) {
        Alert.alert('Insufficient Stock', `Requested ${qtyNum} exceeds available ${available} ${quant.uom}.`);
      }
      return false;
    }

    const existingIndex = transferItems.findIndex(i => i.quant_id === quant.id && !i.serial_number);
    if (existingIndex >= 0) {
      setTransferItems(prev => {
        const copy = [...prev];
        copy[existingIndex] = {
          ...copy[existingIndex],
          transfer_qty: qtyNum,
        };
        return copy;
      });
      if (!silent) {
        Alert.alert('Updated', `Transfer quantity updated to ${qtyNum} ${quant.uom}.`);
      }
      return true;
    }

    const newItem: TransferItem = {
      id: `${quant.id}_nosn_${Date.now()}`,
      quant_id: quant.id,
      material_code: quant.material_code,
      material_name: quant.material_name,
      batch_code: quant.batch_code || null,
      su_no: quant.su_no || null,
      serial_number: null,
      from_bin_code: validatedSourceBin,
      available_qty: available,
      transfer_qty: qtyNum,
      uom: quant.uom || 'KG',
      is_serial_managed: false,
      is_verified: false,
    };

    setTransferItems(prev => [...prev, newItem]);
    if (!silent) {
      Alert.alert('✓ Added', `Added ${qtyNum} ${quant.uom} of ${quant.material_code} to transfer manifest.`);
    }
    return true;
  };

  const handleScanItem = (rawCode: string, isContinuous = false): boolean => {
    if (handleScanOneSerial(rawCode, isContinuous)) {
      return true;
    }

    const materialMatch = matchMaterialScanToQuant(rawCode, sourceQuants);
    if (materialMatch) {
      if (materialMatch.quant.is_serial_managed) {
        const pickedSerials = new Set(
          transferItems.map(i => i.serial_number?.toUpperCase()).filter(Boolean),
        );
        const nextSerial = availableSerials.find(s => {
          const sMat = (s.material_code || '').toUpperCase();
          const sn = (s.serial_number || s.serial_no || s.label_no || '').trim();
          return (
            sMat === materialMatch.quant.material_code.toUpperCase() &&
            sn &&
            !pickedSerials.has(sn.toUpperCase())
          );
        });
        if (nextSerial) {
          const sn = nextSerial.serial_number || nextSerial.serial_no || nextSerial.label_no;
          return handleScanOneSerial(sn, isContinuous);
        }
        const ok = handleAddQuant(materialMatch.quant, {
          qty: 1,
          silent: isContinuous,
        });
        if (ok && !isContinuous) {
          setScannerTarget(null);
        }
        return ok;
      }

      const ok = handleAddQuant(materialMatch.quant, {
        qty: materialMatch.quantity,
        silent: isContinuous,
      });
      if (ok && !isContinuous) {
        setScannerTarget(null);
      }
      return ok;
    }

    if (!isContinuous) {
      Alert.alert(
        'Not Found',
        `Scanned code does not match a serial or material in bin ${validatedSourceBin || '(none)'}.`,
      );
      setScannerTarget(null);
    }
    return false;
  };

  const handleUpdateItemQty = (itemId: string, newQtyStr: string) => {
    const cleaned = newQtyStr.replace(/[^0-9.]/g, '');
    const num = Number(cleaned);
    setTransferItems(prev =>
      prev.map(item => {
        if (item.id !== itemId || item.serial_number) return item;
        const maxQty = Number(item.available_qty) || 0;
        if (!cleaned || isNaN(num)) {
          return { ...item, transfer_qty: ('' as any) };
        }
        if (num > maxQty) {
          Alert.alert(
            'Quantity Limit',
            `Entered quantity exceeds available stock (${maxQty} ${item.uom}). Setting to maximum available.`,
          );
          return { ...item, transfer_qty: maxQty };
        }
        return { ...item, transfer_qty: num };
      }),
    );
  };

  // Scanner wedge helper: detects scanner newline and submits immediately.
  // Normal typing updates input state only without calling handlers.
  const handleScanInputChange = useCallback(
    (
      text: string,
      setValue: (val: string) => void,
      onComplete: (val: string) => void,
    ) => {
      if (text.includes('\n') || text.includes('\r')) {
        const clean = text.replace(/[\r\n]/g, '').trim();
        setValue(clean);
        if (clean) {
          onComplete(clean);
        }
        return;
      }

      // Normal typing: update state only
      setValue(text);
    },
    [],
  );

  // ----------------------------------------------------
  // DISPATCH WAREHOUSE TRANSFER ORDER
  // ----------------------------------------------------
  const handleDispatchOrder = async () => {
    if (!canDispatch) return;

    const aggregatedMap = new Map<string, any>();
    const allSerials: string[] = [];

    transferItems.forEach(item => {
      const key = `${item.material_code}_${item.batch_code || ''}_${item.su_no || ''}`;
      const qty = Number(item.transfer_qty || 1);
      if (item.serial_number) {
        allSerials.push(item.serial_number);
      }
      if (!aggregatedMap.has(key)) {
        aggregatedMap.set(key, {
          material_code: item.material_code,
          quantity: qty,
          uom: item.uom,
          from_bin_code: validatedSourceBin,
          batch_code: item.batch_code || undefined,
          su_no: item.su_no || undefined,
          serial_numbers: item.serial_number ? [item.serial_number] : [],
        });
      } else {
        const existing = aggregatedMap.get(key);
        existing.quantity += qty;
        if (item.serial_number) {
          existing.serial_numbers = existing.serial_numbers || [];
          existing.serial_numbers.push(item.serial_number);
        }
      }
    });

    try {
      setDispatching(true);
      const items = Array.from(aggregatedMap.values()).map(row => ({
        ...row,
        serial_numbers:
          Array.isArray(row.serial_numbers) && row.serial_numbers.length > 0
            ? row.serial_numbers
            : undefined,
      }));
      const payload = {
        from_bin_code: validatedSourceBin,
        source_warehouse_code: sourceWarehouseCode || undefined,
        destination_plant_code: isPlantMode
          ? selectedDestinationPlant
          : undefined,
        destination_warehouse_code: selectedDestinationWarehouse || undefined,
        items,
        serial_numbers: allSerials.length > 0 ? allSerials : undefined,
        reference_no: referenceNo.trim() || undefined,
        external_reference_no: referenceNo.trim() || undefined,
        remarks: remarks.trim() || undefined,
      };

      const res = await api.post('/warehouse/transfers/plant-to-plant', payload);

      console.log('[WarehouseTransfer] Dispatch successful:', res.data);

      const destLabel = isPlantMode
        ? selectedDestinationPlant + (selectedDestinationWarehouse ? ` · ${selectedDestinationWarehouse}` : '')
        : selectedDestinationWarehouse;

      setTransferSuccess({
        documentNo: res.data?.document_no || 'TO-DISPATCH',
        destination: destLabel,
        itemCount: transferItems.length,
      });
    } catch (err: any) {
      const msg = toAlertString(
        err?.response?.data?.detail,
        isPlantMode
          ? 'Failed to dispatch plant transfer order.'
          : 'Failed to dispatch warehouse transfer order.',
      );
      Alert.alert('Dispatch Failed', msg);
    } finally {
      setDispatching(false);
    }
  };

  // ----------------------------------------------------
  // SCANNER HANDLER
  // ----------------------------------------------------
  const handleScannerResult = async (scannedValue: string): Promise<boolean | void> => {
    const target = scannerTarget;
    if (target === 'serial_single') {
      return handleScanItem(scannedValue, false);
    }
    if (target === 'serial_continuous') {
      return handleScanItem(scannedValue, true);
    }
  };

  const handleSuccessClose = () => {
    setTransferSuccess(null);
    navigation.goBack();
  };

  const destCanSelect = isBinValidated;
  const destLabel = isPlantMode
    ? selectedDestinationPlant
      ? `${selectedDestinationPlant}${selectedDestinationWarehouse ? ` · ${selectedDestinationWarehouse}` : ''}`
      : '—'
    : selectedDestinationWarehouse || '—';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Back">
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerCopy}>
          <Text style={styles.headerTitle}>
            {isPlantMode ? 'Plant transfer' : 'Warehouse transfer'}
          </Text>
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            {validatedSourceBin
              ? `${validatedSourceBin}${isDestinationSelected ? ` → ${destLabel}` : ''}`
              : 'Scan origin bin'}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.sheet}>
          <View style={styles.metaRow}>
            <View style={styles.metaChip}>
              <Text style={styles.metaChipLabel}>From</Text>
              <Text style={styles.metaChipValue} numberOfLines={1}>
                {sourceWarehouseCode || validatedSourceBin || '—'}
              </Text>
            </View>
            <View style={[styles.metaChip, styles.metaChipAccent]}>
              <Text style={styles.metaChipLabel}>To</Text>
              <Text style={[styles.metaChipValue, styles.primaryHighlight]} numberOfLines={1}>
                {destLabel}
              </Text>
            </View>
          </View>

          <Text style={styles.helperText}>
            {transferItems.length} {transferItems.length === 1 ? 'item' : 'items'}
            {sourcePlantCode ? ` · ${sourcePlantCode}` : ''}
          </Text>

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Origin Bin</Text>
              {isBinValidated ? (
                <Text style={styles.verifiedBadge}>Verified</Text>
              ) : null}
            </View>

            <RfidTextField
              style={styles.noMarginField}
              showLabel={false}
              neutral
              compact
              value={sourceBinInput}
              placeholder="Scan origin bin"
              validated={isBinValidated}
              onChangeText={text => {
                setSourceBinInput(text);
                if (validatedSourceBin && text !== validatedSourceBin) {
                  setValidatedSourceBin('');
                  setSourceWarehouseCode('');
                  setSourcePlantCode('');
                  setSourceQuants([]);
                  setAvailableSerials([]);
                }
              }}
              onScan={handleLoadSourceBin}
            />

            {loadingSource ? (
              <View style={styles.inlineLoadingRow}>
                <ActivityIndicator size="small" color={Colors.primary} />
                <Text style={styles.inlineLoadingText}>Loading stock...</Text>
              </View>
            ) : isBinValidated ? (
              <View style={styles.inlineSuccessRow}>
                <Text style={styles.inlineSuccessCheck}>✓</Text>
                <Text style={styles.inlineSuccessCode}>{validatedSourceBin}</Text>
                <Text style={styles.inlineSuccessDot}>·</Text>
                <Text style={styles.inlineSuccessDetail}>
                  {sourceWarehouseCode || 'WH'}{sourcePlantCode ? ` · ${sourcePlantCode}` : ''}
                </Text>
              </View>
            ) : null}

          </View>

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Scan Items</Text>
              {isItemsPicked ? (
                <Text style={styles.verifiedBadge}>
                  {transferItems.length} scanned
                </Text>
              ) : null}
            </View>

            <View style={styles.inputWithScannerRow}>
              <TextInput
                style={[
                  styles.textInput,
                  !isBinValidated && styles.textInputDisabled,
                ]}
                value={serialScanInput}
                editable={isBinValidated}
                onChangeText={text => {
                  handleScanInputChange(
                    text,
                    setSerialScanInput,
                    handleScanItem,
                  );
                }}
                placeholder="Scan material or serial"
                placeholderTextColor={isBinValidated ? Colors.placeholder : '#9CA3AF'}
                autoCapitalize="characters"
                onSubmitEditing={() => {
                  if (isBinValidated && serialScanInput.trim()) {
                    handleScanItem(serialScanInput.trim());
                  }
                }}
              />
              <CameraScanButton
                disabled={!isBinValidated}
                onPress={() => setScannerTarget('serial_continuous')}
                label=""
                compact
              />
            </View>

            {transferItems.length > 0 ? (
              <View style={styles.subSection}>
                <View style={styles.selectedHeaderRow}>
                  <View style={styles.titleWithCount}>
                    <Text style={styles.subSectionTitle}>Scanned Items</Text>
                    <View style={styles.countBadge}>
                      <Text style={styles.countBadgeText}>
                        {transferItems.length}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={() => setTransferItems([])}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Text style={styles.clearAllText}>Clear all</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.selectedItemsList}>
                  {transferItems.map(item => (
                    <View key={item.id} style={styles.selectedItemRow}>
                      <View style={styles.selectedItemContent}>
                        <Text style={styles.selectedItemMatCode}>
                          {item.material_code}
                        </Text>
                        {item.material_name ? (
                          <Text style={styles.selectedItemMatName} numberOfLines={1}>
                            {item.material_name}
                          </Text>
                        ) : null}
                        {item.serial_number ? (
                          <Text style={styles.selectedItemMeta}>
                            {`SN: ${item.serial_number}`}
                          </Text>
                        ) : (
                          <View style={styles.qtyEditContainer}>
                            <Text style={styles.qtyLabel}>Qty:</Text>
                            <TextInput
                              style={styles.qtyInput}
                              value={
                                item.transfer_qty !== undefined && item.transfer_qty !== null
                                  ? String(item.transfer_qty)
                                  : ''
                              }
                              keyboardType="numeric"
                              selectTextOnFocus
                              onChangeText={val => handleUpdateItemQty(item.id, val)}
                            />
                            <Text style={styles.qtyMaxLabel}>
                              / {item.available_qty} {item.uom}
                              {item.batch_code ? ` · Batch: ${item.batch_code}` : ''}
                            </Text>
                          </View>
                        )}
                      </View>
                      <TouchableOpacity
                        style={styles.removeItemBtn}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        onPress={() =>
                          setTransferItems(prev => prev.filter(i => i.id !== item.id))
                        }>
                        <Text style={styles.removeItemBtnText}>×</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </View>

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Destination</Text>
              {isDestinationSelected ? (
                <Text style={styles.verifiedBadge}>Selected</Text>
              ) : null}
            </View>

            {isPlantMode ? (
              <>
                <SearchableSelect
                  label="Plant"
                  value={selectedDestinationPlant}
                  options={availableTargetPlants.map(plant => ({
                    key: plantCodeOf(plant),
                    title: plantCodeOf(plant),
                    subtitle: plant.plant_name || plant.name || undefined,
                  }))}
                  placeholder="Select plant"
                  searchPlaceholder="Search plant"
                  disabled={!destCanSelect}
                  disabledText="Scan origin bin first"
                  emptyText="No other plants"
                  onSelect={code => {
                    setSelectedDestinationPlant(code);
                    setSelectedDestinationWarehouse('');
                  }}
                />
                {selectedDestinationPlant ? (
                  <View style={styles.destSubSection}>
                    {destinationPlantWarehouses.length === 0 ? (
                      <Text style={styles.emptyNoteText}>
                        No warehouses listed — dispatch will use plant only.
                      </Text>
                    ) : (
                      <SearchableSelect
                        label="Warehouse (optional)"
                        value={selectedDestinationWarehouse}
                        options={destinationPlantWarehouses.map(wh => ({
                          key: wh.warehouse_code || wh.code || '',
                          title: wh.warehouse_code || wh.code || '',
                          subtitle: wh.warehouse_name || wh.name || undefined,
                        }))}
                        placeholder="Optional warehouse"
                        searchPlaceholder="Search warehouse"
                        disabled={!destCanSelect}
                        emptyText="No warehouses"
                        onSelect={code =>
                          setSelectedDestinationWarehouse(
                            code === selectedDestinationWarehouse ? '' : code,
                          )
                        }
                      />
                    )}
                  </View>
                ) : null}
              </>
            ) : (
              <SearchableSelect
                label="Warehouse"
                value={selectedDestinationWarehouse}
                options={availableTargetWarehouses.map(wh => ({
                  key: wh.warehouse_code || wh.code || '',
                  title: wh.warehouse_code || wh.code || '',
                  subtitle: wh.warehouse_name || wh.name || undefined,
                }))}
                placeholder="Select warehouse"
                searchPlaceholder="Search warehouse"
                disabled={!destCanSelect}
                disabledText="Scan origin bin first"
                emptyText={sourcePlantCode ? `No other warehouses in ${sourcePlantCode}` : 'No other warehouses'}
                onSelect={setSelectedDestinationWarehouse}
              />
            )}
          </View>

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Reference</Text>
            </View>
            <TextInput
              style={[
                styles.textInput,
                !isDestinationSelected && styles.textInputDisabled,
              ]}
              placeholder="Reference / waybill (optional)"
              placeholderTextColor={isDestinationSelected ? Colors.placeholder : '#9CA3AF'}
              value={referenceNo}
              editable={isDestinationSelected}
              onChangeText={setReferenceNo}
            />
          </View>

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Remarks</Text>
            </View>
            <TextInput
              style={[
                styles.textInput,
                !isDestinationSelected && styles.textInputDisabled,
              ]}
              placeholder="Remarks (optional)"
              placeholderTextColor={isDestinationSelected ? Colors.placeholder : '#9CA3AF'}
              value={remarks}
              editable={isDestinationSelected}
              onChangeText={setRemarks}
            />
          </View>

          <TouchableOpacity
            style={[
              styles.confirmBtn,
              (!canDispatch || dispatching) && styles.btnDisabled,
            ]}
            disabled={!canDispatch || dispatching}
            activeOpacity={0.8}
            onPress={handleDispatchOrder}>
            {dispatching ? (
              <ActivityIndicator color={Colors.white} size="small" />
            ) : (
              <Text
                style={[
                  styles.confirmBtnText,
                  (!canDispatch || dispatching) && styles.confirmBtnTextDisabled,
                ]}>
                Confirm Transfer
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Barcode Scanner Modal */}
      <BarcodeScannerModal
        visible={scannerTarget !== null}
        isContinuous={scannerTarget === 'serial_continuous'}
        continuousCooldownMs={250}
        title={
          scannerTarget === 'serial_continuous'
            ? 'Continuous Scan Serial / Material'
            : 'Scan Barcode'
        }
        subtitle={
          scannerTarget === 'serial_continuous'
            ? `Added: ${transferItems.length} Items`
            : undefined
        }
        onClose={() => setScannerTarget(null)}
        onScan={handleScannerResult}
      />

      {/* Success Modal */}
      {transferSuccess && (
        <Modal visible transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.successModalContent}>
              <View style={styles.successIconCircle}>
                <Text style={styles.successCheckmark}>✓</Text>
              </View>

              <Text style={styles.successModalTitle}>Order Dispatched!</Text>
              <Text style={styles.successModalSubtitle}>
                Transfer order has been created and dispatched in-transit successfully.
              </Text>

              <View style={styles.successSummaryBox}>
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>Transfer Order: </Text>
                  {transferSuccess.documentNo}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>Destination: </Text>
                  {transferSuccess.destination}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>Items Count: </Text>
                  {transferSuccess.itemCount} item{transferSuccess.itemCount === 1 ? '' : 's'}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={styles.boldText}>Status: </Text>
                  In-Transit
                </Text>
              </View>

              <TouchableOpacity
                style={styles.successDoneBtn}
                onPress={handleSuccessClose}>
                <Text style={styles.successDoneBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: Colors.white,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  backButton: {
    width: 32,
    height: 32,
    marginRight: 8,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backArrow: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  headerCopy: {
    flex: 1,
    minWidth: 0,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: 0,
  },
  headerSubtitle: {
    marginTop: 1,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  contentContainer: {
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 16,
  },
  sheet: {
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 12,
  },
  field: {
    marginTop: 10,
  },
  fieldHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: 0,
  },
  verifiedBadge: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.success,
    letterSpacing: 0,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 8,
  },
  metaChip: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  metaChipAccent: {
    backgroundColor: '#E3F2FD',
    borderColor: '#BBDEFB',
  },
  metaChipLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 3,
    letterSpacing: 0,
  },
  metaChipValue: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: 0,
  },
  primaryHighlight: {
    color: Colors.primary,
  },
  helperText: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
  noMarginField: {
    marginBottom: 0,
  },
  subSection: {
    marginTop: 8,
  },
  destSubSection: {
    marginTop: 8,
  },
  subSectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 4,
    letterSpacing: 0,
  },
  // Inline Success & Loading Tags (Origin & Destination)
  inlineLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  inlineLoadingText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600',
    letterSpacing: 0,
  },
  inlineSuccessRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 3,
  },
  inlineSuccessCheck: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.success,
  },
  inlineSuccessCode: {
    fontSize: 13,
    fontWeight: '800',
    color: '#14532D',
  },
  inlineSuccessDot: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  inlineSuccessDetail: {
    fontSize: 12,
    fontWeight: '600',
    color: '#15803D',
  },

  // Input & Scanner Controls
  inputWithScannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    height: 42,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    backgroundColor: Colors.white,
    paddingHorizontal: 10,
    paddingVertical: 0,
    fontSize: 13,
    color: Colors.text,
    letterSpacing: 0,
  },
  textInputDisabled: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
    color: '#9CA3AF',
  },
  btnDisabled: {
    backgroundColor: '#E5E7EB',
  },

  // Scanned items
  selectedHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  titleWithCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  countBadge: {
    backgroundColor: '#F1F5F9',
    borderRadius: Radius.round,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  countBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  clearAllText: {
    fontSize: 11,
    color: Colors.danger,
    fontWeight: '700',
  },
  selectedItemsList: {
    gap: 3,
  },
  selectedItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FAFBFC',
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  selectedItemContent: {
    flex: 1,
    marginRight: 6,
  },
  selectedItemMatCode: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.text,
  },
  selectedItemMatName: {
    fontSize: 10,
    color: Colors.textSecondary,
  },
  selectedItemMeta: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  removeItemBtn: {
    padding: 2,
  },
  removeItemBtnText: {
    color: Colors.danger,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 16,
  },

  // Destination Chips
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 2,
  },
  chip: {
    backgroundColor: Colors.background,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    alignItems: 'center',
  },
  chipSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.text,
  },
  chipTextSelected: {
    color: Colors.white,
  },
  emptyNoteText: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    marginTop: 2,
  },

  // Summary
  summaryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#FAFBFC',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    padding: 6,
  },
  summaryCol: {
    alignItems: 'center',
    flex: 1,
  },
  summaryLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  summaryValue: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.text,
    marginTop: 1,
    textAlign: 'center',
  },

  confirmBtn: {
    marginTop: 10,
    backgroundColor: Colors.primary,
    borderRadius: Radius.sm,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0,
  },
  confirmBtnTextDisabled: {
    color: '#9CA3AF',
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  successModalContent: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: 24,
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
  },
  successIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  successCheckmark: {
    fontSize: 30,
    color: Colors.success,
    fontWeight: '800',
  },
  successModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 6,
  },
  successModalSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: 16,
  },
  successSummaryBox: {
    width: '100%',
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 20,
    gap: 4,
  },
  successSummaryLine: {
    fontSize: 13,
    color: Colors.text,
  },
  successDoneBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    width: '100%',
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
  },
  successDoneBtnText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 15,
  },
  boldText: {
    fontWeight: '700',
  },
  qtyEditContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  qtyLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  qtyInput: {
    height: 26,
    minWidth: 44,
    paddingHorizontal: 6,
    paddingVertical: 0,
    borderWidth: 1,
    borderColor: '#3B82F6',
    borderRadius: Radius.sm,
    backgroundColor: Colors.white,
    fontSize: 12,
    fontWeight: '800',
    color: '#1D4ED8',
    textAlign: 'center',
    includeFontPadding: false,
  },
  qtyMaxLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
});
