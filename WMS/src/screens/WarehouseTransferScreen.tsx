import React, { useCallback, useEffect, useMemo, useState } from 'react';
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

import { api } from '../api/config';
import type { InventoryQuant, TransferItem } from '../api/binTransferService';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { CameraScanButton } from '../components/CameraScanButton';
import { RfidTextField } from '../components/RfidTextField';
import { useRfidMode } from '../hooks/useRfidMode';
import {
  parseScannedBin,
  parseScannedSerial,
} from '../utils/putaway-shared';
import { matchMaterialScanToQuant } from '../utils/bin-transfer-shared';
import { Colors, Radius, Shadows, Spacing } from '../constants';

type ScannerTarget =
  | 'source_bin'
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

type ActiveRfidTarget = 'source_bin' | 'serial' | null;

export default function WarehouseTransferScreen({
  mode = 'warehouse',
  navigation,
}: WarehouseTransferScreenProps) {
  const isPlantMode = mode === 'plant';
  const { rfidEnabled } = useRfidMode();
  const showRfidFields = rfidEnabled;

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

  // Validation / Progression flags
  const isBinValidated = Boolean(validatedSourceBin);

  // Active RFID Field Target State
  const [activeRfidTarget, setActiveRfidTarget] = useState<ActiveRfidTarget>(
    showRfidFields ? (!isBinValidated ? 'source_bin' : 'serial') : null,
  );

  // SR Finder State
  const [srQuery, setSrQuery] = useState('');
  const [srLoading, setSrLoading] = useState(false);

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

  // Validation / Progression flags
  const isItemsPicked = transferItems.length > 0;
  const isDestinationSelected = isPlantMode
    ? Boolean(selectedDestinationPlant)
    : Boolean(selectedDestinationWarehouse);
  const canDispatch = isBinValidated && isItemsPicked && isDestinationSelected && !dispatching;

  // Load Reference Data (Warehouses & Plants only)
  const loadReferenceData = useCallback(async () => {
    try {
      const [whRes, formOptsRes] = await Promise.all([
        api.get('/admin/warehouses?limit=200').catch(() => ({ data: [] })),
        api
          .get('/warehouse/goods-receipts/form-options')
          .catch(() => ({ data: null })),
      ]);

      setAllWarehouses(asList<WarehouseItem>(whRes.data));

      const formPlants = asList<PlantItem>(formOptsRes.data?.plants);
      const formWarehouses = asList<WarehouseItem>(formOptsRes.data?.warehouses);
      if (formWarehouses.length > 0) {
        setAllWarehouses(formWarehouses);
      }
      if (formPlants.length > 0) {
        setAllPlants(formPlants);
      } else {
        const orgRes = await api
          .get('/admin/org-units?type=PLANT')
          .catch(() => ({ data: [] }));
        setAllPlants(asList<PlantItem>(orgRes.data));
      }
    } catch {
      // ignore
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadReferenceData();
      if (showRfidFields) {
        setActiveRfidTarget(!isBinValidated ? 'source_bin' : 'serial');
      }
      return () => {
        setActiveRfidTarget(null);
      };
    }, [loadReferenceData, showRfidFields, isBinValidated]),
  );

  useEffect(() => {
    if (showRfidFields) {
      setScannerTarget(null);
    } else {
      setActiveRfidTarget(null);
    }
  }, [showRfidFields]);

  // Sync RFID target when RFID mode or bin validation changes
  useEffect(() => {
    if (!showRfidFields) {
      setActiveRfidTarget(null);
      return;
    }
    if (!isBinValidated) {
      setActiveRfidTarget('source_bin');
    } else if (activeRfidTarget === 'source_bin') {
      setActiveRfidTarget('serial');
    }
  }, [showRfidFields, isBinValidated]);

  // Available target warehouses (excluding source warehouse)
  const availableTargetWarehouses = useMemo(() => {
    const src = sourceWarehouseCode.trim().toUpperCase();
    return allWarehouses.filter(w => {
      const code = (w.warehouse_code || w.code || '').trim().toUpperCase();
      return code && code !== src;
    });
  }, [allWarehouses, sourceWarehouseCode]);

  // Destination plants excluding source plant (plant-to-plant)
  const availableTargetPlants = useMemo(() => {
    const src = sourcePlantCode.trim().toUpperCase();
    return allPlants.filter(p => {
      const code = plantCodeOf(p);
      return code && (!src || code !== src);
    });
  }, [allPlants, sourcePlantCode]);

  // Warehouses under selected destination plant (optional for plant mode)
  const destinationPlantWarehouses = useMemo(() => {
    if (!selectedDestinationPlant) return [];
    const plant = selectedDestinationPlant.trim().toUpperCase();
    const plantRow = allPlants.find(p => plantCodeOf(p) === plant);
    const plantId = plantRow?.id != null ? String(plantRow.id) : null;

    return allWarehouses.filter(w => {
      const whPlant = String(w.plant_code || '').trim().toUpperCase();
      const whPlantId = w.plant_id != null ? String(w.plant_id) : null;
      return (
        (whPlant && whPlant === plant) ||
        (plantId && whPlantId === plantId)
      );
    });
  }, [selectedDestinationPlant, allPlants, allWarehouses]);

  // ----------------------------------------------------
  // LOAD SOURCE BIN
  // ----------------------------------------------------
  const handleLoadSourceBin = async (overrideBin?: string) => {
    const rawVal = overrideBin ?? sourceBinInput;
    const clean = parseScannedBin(rawVal);
    if (!clean) {
      Alert.alert('Validation', 'Please scan or enter a origin bin code.');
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
        'WH-MAIN';
      const plantCode = String(
        binLookupRes.data?.plant_code || quants[0]?.plant_code || '',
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
      setLoadingSource(false);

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
      setLoadingSource(false);
    }
  };

  // SR Finder
  const handleLookupSerial = async () => {
    const clean = parseScannedSerial(srQuery);
    if (!clean) return;

    try {
      setSrLoading(true);
      const res = await api.get('/warehouse/serials', {
        params: { search: clean, limit: 5 },
      });
      const items = Array.isArray(res.data) ? res.data : [];
      if (items.length > 0) {
        const match =
          items.find(
            (s: any) =>
              (s.serial_no || s.serial_number)?.toUpperCase() === clean,
          ) || items[0];

        const bin = match.current_bin_code || match.bin_code || 'Unassigned';
        Alert.alert(
          'Serial Located',
          `Serial ${clean} is located in bin: ${bin}`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Load Bin',
              onPress: () => {
                setSourceBinInput(bin);
                handleLoadSourceBin(bin);
              },
            },
          ],
        );
      } else {
        Alert.alert('Not Found', `Serial '${clean}' not found in active records.`);
      }
    } catch {
      Alert.alert('Error', 'Failed to lookup serial number.');
    } finally {
      setSrLoading(false);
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
        (s.serial_number && s.serial_number.toUpperCase() === cleanSn.toUpperCase()),
    );

    if (!matchedSerial) {
      return false;
    }

    const targetQuant =
      sourceQuants.find(q => q.material_code === matchedSerial.material_code) ||
      sourceQuants.find(q => q.is_serial_managed) ||
      sourceQuants[0];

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
      Alert.alert('Added', `Added ${qtyNum} ${quant.uom} of ${quant.material_code} to transfer manifest.`);
    }
    return true;
  };

  const handleScanItem = (rawCode: string, isContinuous = false): boolean => {
    if (handleScanOneSerial(rawCode, isContinuous)) {
      return true;
    }

    const materialMatch = matchMaterialScanToQuant(rawCode, sourceQuants);
    if (materialMatch) {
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

  // ----------------------------------------------------
  // DISPATCH WAREHOUSE TRANSFER ORDER
  // ----------------------------------------------------
  const handleDispatchOrder = async () => {
    if (!validatedSourceBin) {
      Alert.alert('Validation', 'Please scan origin bin.');
      return;
    }
    if (transferItems.length === 0) {
      Alert.alert('Validation', 'Please add at least one item/serial to transfer.');
      return;
    }
    if (isPlantMode) {
      if (!selectedDestinationPlant) {
        Alert.alert('Validation', 'Please select a destination plant.');
        return;
      }
    } else if (!selectedDestinationWarehouse) {
      Alert.alert('Validation', 'Please select a destination warehouse.');
      return;
    }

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
        ? selectedDestinationPlant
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
    if (target === 'source_bin') {
      const clean = parseScannedBin(scannedValue);
      if (clean) {
        setSourceBinInput(clean);
      }
      setScannerTarget(null);
      void handleLoadSourceBin(scannedValue);
      return true;
    }
    if (target === 'serial_single') {
      return handleScanItem(scannedValue, false);
    }
    if (target === 'serial_continuous') {
      return handleScanItem(scannedValue, true);
    }
  };

  // Button text helper
  const getDispatchButtonText = () => {
    if (!isBinValidated) return 'Validate origin bin first';
    if (!isItemsPicked) return 'Add items to transfer manifest';
    if (isPlantMode && !selectedDestinationPlant) return 'Select destination plant';
    if (!isPlantMode && !selectedDestinationWarehouse) return 'Select destination warehouse';
    return isPlantMode ? 'CREATE & DISPATCH PLANT TRANSFER' : 'CREATE & DISPATCH TRANSFER ORDER';
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
        {/* Header Card */}
        <View style={styles.headerCard}>
          <Text style={styles.headerTitle}>
            {isPlantMode ? 'Plant Transfer Dispatch' : 'Warehouse Transfer Dispatch'}
          </Text>
          <Text style={styles.headerSubtitle}>
            {isPlantMode
              ? 'Scan origin bin, pick items, choose destination plant, and dispatch.'
              : 'Scan origin bin, pick items, choose destination warehouse, and dispatch.'}
          </Text>
        </View>

        {/* SECTION 1: ORIGIN BIN */}
        <View style={styles.stepCard}>
          <View style={styles.stepHeaderRow}>
            <Text style={styles.stepTitle}>1. Origin Bin</Text>
            {isBinValidated && <Text style={styles.verifiedText}>✓ Verified</Text>}
          </View>
          <Text style={styles.stepDescription}>
            Scan or enter the origin bin location to view available inventory.
          </Text>

          {/* SR Finder */}
          <View style={styles.srFinderCard}>
            <Text style={styles.finderLabel}>Find Bin by Serial No. (Optional)</Text>
            <View style={styles.finderInputRow}>
              <TextInput
                style={styles.finderInput}
                placeholder="Enter / Scan Serial Number..."
                placeholderTextColor={Colors.placeholder}
                value={srQuery}
                onChangeText={setSrQuery}
                autoCapitalize="characters"
              />
              <TouchableOpacity
                style={styles.finderButton}
                disabled={srLoading || !srQuery.trim()}
                onPress={handleLookupSerial}>
                {srLoading ? (
                  <ActivityIndicator color={Colors.white} size="small" />
                ) : (
                  <Text style={styles.finderButtonText}>LOCATE</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {showRfidFields ? (
            <RfidTextField
              value={sourceBinInput}
              onChangeText={setSourceBinInput}
              placeholder="RFID origin bin tag"
              validated={isBinValidated}
              active={activeRfidTarget === 'source_bin'}
              onFocus={() => setActiveRfidTarget('source_bin')}
              right={
                <TouchableOpacity
                  style={styles.loadBtn}
                  disabled={loadingSource}
                  onPress={() => handleLoadSourceBin()}>
                  {loadingSource ? (
                    <ActivityIndicator color={Colors.white} size="small" />
                  ) : (
                    <Text style={styles.loadBtnText}>LOAD BIN</Text>
                  )}
                </TouchableOpacity>
              }
            />
          ) : (
            <View style={styles.inputWithScannerRow}>
              <TextInput
                style={[
                  styles.textInput,
                  isBinValidated && styles.validatedInput,
                ]}
                placeholder="Enter / Scan Origin Bin..."
                placeholderTextColor={Colors.placeholder}
                value={sourceBinInput}
                onChangeText={setSourceBinInput}
                autoCapitalize="characters"
              />
              <CameraScanButton
                onPress={() => setScannerTarget('source_bin')}
              />
              <TouchableOpacity
                style={styles.loadBtn}
                disabled={loadingSource}
                onPress={() => handleLoadSourceBin()}>
                {loadingSource ? (
                  <ActivityIndicator color={Colors.white} size="small" />
                ) : (
                  <Text style={styles.loadBtnText}>LOAD BIN</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {isBinValidated ? (
            <View style={styles.validatedBinBox}>
              <Text style={styles.validatedBinLabel}>Origin Location:</Text>
              <Text style={styles.validatedBinValue}>
                Bin: {validatedSourceBin} | Warehouse: {sourceWarehouseCode || 'WH-MAIN'}
                {sourcePlantCode ? ` · Plant: ${sourcePlantCode}` : ''}
              </Text>
            </View>
          ) : null}
        </View>

        {/* SECTION 2: ITEMS TO TRANSFER (ALWAYS VISIBLE) */}
        <View style={[styles.stepCard, !isBinValidated && styles.stepCardDisabled]}>
          <View style={styles.stepHeaderRow}>
            <Text style={[styles.stepTitle, !isBinValidated && styles.stepTitleDisabled]}>
              2. Items to Transfer
            </Text>
            {isItemsPicked && <Text style={styles.verifiedText}>✓ {transferItems.length} Added</Text>}
          </View>

          <Text style={styles.stepDescription}>
            {isBinValidated
              ? 'Scan serial numbers / materials or enter quantities to add items to manifest.'
              : 'Validate origin bin to enable item selection.'}
          </Text>

          <View style={styles.serialScanWrap}>
            <Text style={styles.sectionSublabel}>

              {showRfidFields
                ? 'RFID Serial / Material Tag:'
                : 'Scan / Enter Item:'}
            </Text>
            {showRfidFields ? (
              <RfidTextField
                value={serialScanInput}
                onChangeText={setSerialScanInput}
                placeholder="RFID serial or material tag"
                editable={isBinValidated}
                active={activeRfidTarget === 'serial' && isBinValidated}
                onFocus={() => {
                  if (isBinValidated) {
                    setActiveRfidTarget('serial');
                  }
                }}
                right={
                  <TouchableOpacity
                    style={[styles.addQuantBtn, !isBinValidated && styles.disabledButton]}
                    disabled={!isBinValidated}
                    onPress={() => handleScanItem(serialScanInput)}>
                    <Text style={styles.addQuantBtnText}>+ Add</Text>
                  </TouchableOpacity>
                }
              />
            ) : (
              <View style={styles.inputWithScannerRow}>
                <TextInput
                  style={[styles.textInput, !isBinValidated && styles.disabledInput]}
                  placeholder="Scan / Type Serial No..."
                  placeholderTextColor={Colors.placeholder}
                  value={serialScanInput}
                  onChangeText={setSerialScanInput}
                  editable={isBinValidated}
                  autoCapitalize="characters"
                />
                <CameraScanButton
                  onPress={() => setScannerTarget('serial_single')}
                  disabled={!isBinValidated}
                />
                <TouchableOpacity
                  style={[styles.addQuantBtn, !isBinValidated && styles.disabledButton]}
                  disabled={!isBinValidated}
                  onPress={() => handleScanItem(serialScanInput)}>
                  <Text style={styles.addQuantBtnText}>+ Add</Text>
                </TouchableOpacity>
              </View>
            )}
            {!showRfidFields ? (
              <TouchableOpacity
                style={[styles.continuousScanBtn, !isBinValidated && styles.disabledButton]}
                disabled={!isBinValidated}
                onPress={() => setScannerTarget('serial_continuous')}>
                <Text style={styles.continuousScanBtnText}>
                  Continuous Barcode Scanner
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {/* Available Stock Quants */}
          {isBinValidated ? (
            <View style={styles.quantsWrap}>
              <Text style={styles.quantsHeader}>
                Available Stock in {validatedSourceBin}:
              </Text>
              {sourceQuants.map(quant => {
                const draftQty = quantDraftQty[quant.id] ?? String(quant.available_qty);
                return (
                  <View key={quant.id} style={styles.quantCard}>
                    <View style={styles.quantTopRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.quantMatCode}>{quant.material_code}</Text>
                        <Text style={styles.quantMatName} numberOfLines={1}>
                          {quant.material_name}
                        </Text>
                      </View>
                      <View style={styles.availBadge}>
                        <Text style={styles.availBadgeText}>
                          {quant.available_qty} {quant.uom}
                        </Text>
                      </View>
                    </View>

                    {!quant.is_serial_managed ? (
                      <View style={styles.qtyAddRow}>
                        <View style={styles.qtyInputWrap}>
                          <Text style={styles.qtyInputLabel}>Qty:</Text>
                          <TextInput
                            style={styles.qtyInput}
                            keyboardType="numeric"
                            value={draftQty}
                            onChangeText={text =>
                              setQuantDraftQty(prev => ({ ...prev, [quant.id]: text }))
                            }
                          />
                        </View>
                        <TouchableOpacity
                          style={styles.addQuantBtn}
                          onPress={() => handleAddQuant(quant)}>
                          <Text style={styles.addQuantBtnText}>+ Add Qty</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <Text style={styles.serialManagedHint}>
                        {showRfidFields
                          ? 'Serial-Managed Item — Enter RFID SR tag above'
                          : 'Serial-Managed Item — Scan SR No barcode above'}
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          ) : null}

          {/* Manifest Chip Summary */}
          {transferItems.length > 0 && (
            <View style={styles.manifestBox}>
              <View style={styles.manifestHeaderRow}>
                <Text style={styles.manifestTitle}>
                  TRANSFER MANIFEST ({transferItems.length})
                </Text>
                <TouchableOpacity onPress={() => setTransferItems([])}>
                  <Text style={styles.clearListText}>Clear All</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.transferItemsWrap}>
                {transferItems.map(item => (
                  <View key={item.id} style={styles.transferItemChip}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.transferChipMat}>{item.material_code}</Text>
                      <Text style={styles.transferChipDetail}>
                        {item.serial_number ? `SN: ${item.serial_number}` : `Qty: ${item.transfer_qty} ${item.uom}`}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setTransferItems(prev => prev.filter(i => i.id !== item.id))}>
                      <Text style={styles.chipDeleteText}>✕</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>

        {/* SECTION 3: DESTINATION DETAILS (ALWAYS VISIBLE) */}
        <View style={[styles.stepCard, (!isBinValidated || !isItemsPicked) && styles.stepCardDisabled]}>
          <View style={styles.stepHeaderRow}>
            <Text style={[styles.stepTitle, (!isBinValidated || !isItemsPicked) && styles.stepTitleDisabled]}>
              3. Destination Details
            </Text>
            {isDestinationSelected && <Text style={styles.verifiedText}>✓ Selected</Text>}
          </View>

          <Text style={styles.stepDescription}>
            {isBinValidated && isItemsPicked
              ? 'Select destination plant / warehouse for transfer.'
              : 'Add items to manifest to enable destination selection.'}
          </Text>

          {isBinValidated && isItemsPicked ? (
            <>
              {isPlantMode ? (
                <>
                  <Text style={styles.sectionSublabel}>
                    Destination Plant
                    {sourcePlantCode ? ` (Different from ${sourcePlantCode})` : ''}:
                  </Text>
                  {availableTargetPlants.length === 0 ? (
                    <Text style={styles.emptyText}>
                      No other plants available. Check plant master / access.
                    </Text>
                  ) : (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      style={styles.slocChipScroll}>
                      {availableTargetPlants.map(plant => {
                        const code = plantCodeOf(plant);
                        const label =
                          plant.plant_name || plant.name
                            ? `${code} — ${plant.plant_name || plant.name}`
                            : code;
                        const isSelected = selectedDestinationPlant === code;
                        return (
                          <TouchableOpacity
                            key={code}
                            style={[
                              styles.slocFilterChip,
                              isSelected && styles.slocFilterChipSelected,
                            ]}
                            onPress={() => {
                              setSelectedDestinationPlant(code);
                              setSelectedDestinationWarehouse('');
                            }}>
                            <Text
                              style={[
                                styles.slocFilterChipText,
                                isSelected && styles.slocFilterChipTextSelected,
                              ]}>
                              {label}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  )}

                  {selectedDestinationPlant ? (
                    <>
                      <Text style={[styles.sectionSublabel, { marginTop: 10 }]}>
                        Destination Warehouse (optional):
                      </Text>
                      {destinationPlantWarehouses.length === 0 ? (
                        <Text style={styles.emptyText}>
                          No warehouses listed for this plant — dispatch will use plant only.
                        </Text>
                      ) : (
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          style={styles.slocChipScroll}>
                          {destinationPlantWarehouses.map(wh => {
                            const code = wh.warehouse_code || wh.code || '';
                            const isSelected =
                              selectedDestinationWarehouse === code;
                            return (
                              <TouchableOpacity
                                key={code}
                                style={[
                                  styles.slocFilterChip,
                                  isSelected && styles.slocFilterChipSelected,
                                ]}
                                onPress={() =>
                                  setSelectedDestinationWarehouse(
                                    isSelected ? '' : code,
                                  )
                                }>
                                <Text
                                  style={[
                                    styles.slocFilterChipText,
                                    isSelected &&
                                    styles.slocFilterChipTextSelected,
                                  ]}>
                                  {code}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </ScrollView>
                      )}
                    </>
                  ) : null}
                </>
              ) : (
                <>
                  <Text style={styles.sectionSublabel}>
                    Destination Warehouse (Different from {sourceWarehouseCode || 'WH-MAIN'}):
                  </Text>
                  {availableTargetWarehouses.length === 0 ? (
                    <Text style={styles.emptyText}>
                      No other warehouses available to select.
                    </Text>
                  ) : (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      style={styles.slocChipScroll}>
                      {availableTargetWarehouses.map(wh => {
                        const code = wh.warehouse_code || wh.code || '';
                        const isSelected =
                          selectedDestinationWarehouse === code;
                        return (
                          <TouchableOpacity
                            key={code}
                            style={[
                              styles.slocFilterChip,
                              isSelected && styles.slocFilterChipSelected,
                            ]}
                            onPress={() =>
                              setSelectedDestinationWarehouse(code)
                            }>
                            <Text
                              style={[
                                styles.slocFilterChipText,
                                isSelected && styles.slocFilterChipTextSelected,
                              ]}>
                              {code}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  )}
                </>
              )}
            </>
          ) : null}
        </View>

        {/* SECTION 4: WAYBILL & REMARKS (ALWAYS VISIBLE) */}
        <View style={[styles.stepCard, !isDestinationSelected && styles.stepCardDisabled]}>
          <View style={styles.stepHeaderRow}>
            <Text style={[styles.stepTitle, !isDestinationSelected && styles.stepTitleDisabled]}>
              4. Waybill & Remarks (Optional)
            </Text>
          </View>

          <Text style={styles.stepDescription}>
            {isDestinationSelected
              ? 'Enter waybill/reference number or remarks if applicable.'
              : 'Select destination to enable reference and remarks.'}
          </Text>

          <Text style={styles.sectionSublabel}>Waybill / Reference No:</Text>
          <TextInput
            style={[styles.textInputSingle, !isDestinationSelected && styles.disabledInput]}
            placeholder="e.g. WB-88219"
            placeholderTextColor={Colors.placeholder}
            value={referenceNo}
            onChangeText={setReferenceNo}
            editable={isDestinationSelected}
          />

          <Text style={[styles.sectionSublabel, { marginTop: 10 }]}>Dispatch Remarks:</Text>
          <TextInput
            style={[styles.textInputSingle, !isDestinationSelected && styles.disabledInput]}
            placeholder="e.g. Inter-facility truck shipment"
            placeholderTextColor={Colors.placeholder}
            value={remarks}
            onChangeText={setRemarks}
            editable={isDestinationSelected}
          />
        </View>

        {/* BOTTOM ACTION */}
        <TouchableOpacity
          style={[
            styles.confirmDispatchBtn,
            (!canDispatch || dispatching) && styles.disabledConfirmBtn,
          ]}
          disabled={!canDispatch || dispatching}
          onPress={handleDispatchOrder}>
          {dispatching ? (
            <ActivityIndicator color={Colors.white} />
          ) : (
            <Text style={styles.confirmDispatchBtnText}>
              {getDispatchButtonText()}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* SCANNER MODAL */}
      {!showRfidFields ? (
        <BarcodeScannerModal
          visible={scannerTarget !== null}
          isContinuous={scannerTarget === 'serial_continuous'}
          continuousCooldownMs={250}
          title={
            scannerTarget === 'source_bin'
              ? 'Scan Origin Bin'
              : scannerTarget === 'serial_continuous'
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
      ) : null}

      {/* SUCCESS MODAL */}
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
                  <Text style={{ fontWeight: '700' }}>Transfer Order: </Text>
                  {transferSuccess.documentNo}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={{ fontWeight: '700' }}>Destination: </Text>
                  {transferSuccess.destination}
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={{ fontWeight: '700' }}>Items Count: </Text>
                  {transferSuccess.itemCount} items
                </Text>
                <Text style={styles.successSummaryLine}>
                  <Text style={{ fontWeight: '700' }}>Status: </Text>
                  In-Transit
                </Text>
              </View>

              <TouchableOpacity
                style={styles.successDoneBtn}
                onPress={() => {
                  setTransferSuccess(null);
                  navigation.goBack();
                }}>
                <Text style={styles.successDoneBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  contentContainer: {
    padding: Spacing.screenPadding,
    paddingBottom: 40,
  },
  headerCard: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    marginBottom: 12,
    ...Shadows.card,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
  },
  headerSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  stepCard: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    marginBottom: 12,
    ...Shadows.card,
  },
  stepCardDisabled: {
    backgroundColor: '#FAFBFC',
  },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  stepTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  stepTitleDisabled: {
    color: Colors.placeholder,
  },
  stepDescription: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 12,
  },
  verifiedText: {
    color: Colors.success,
    fontSize: 12,
    fontWeight: '700',
  },
  srFinderCard: {
    backgroundColor: Colors.background,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 10,
    marginBottom: 12,
  },
  finderLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: 6,
  },
  finderInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  finderInput: {
    flex: 1,
    height: 38,
    backgroundColor: Colors.white,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 10,
    fontSize: 13,
    fontFamily: 'monospace',
    color: Colors.text,
  },
  finderButton: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  finderButtonText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  inputWithScannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  textInput: {
    flex: 1,
    minHeight: 44,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    paddingHorizontal: 12,
    fontSize: 13,
    fontWeight: '600',
    fontFamily: 'monospace',
    color: Colors.text,
  },
  textInputSingle: {
    height: 42,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    paddingHorizontal: 12,
    fontSize: 13,
    color: Colors.text,
    marginTop: 4,
  },
  disabledInput: {
    backgroundColor: Colors.divider,
    borderColor: Colors.border,
    color: Colors.placeholder,
  },
  disabledButton: {
    backgroundColor: Colors.disabled,
  },
  validatedInput: {
    borderColor: Colors.success,
    backgroundColor: '#F1F8F2',
  },
  loadBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadBtnText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  validatedBinBox: {
    marginTop: 10,
    backgroundColor: Colors.background,
    padding: 10,
    borderRadius: Radius.md,
  },
  validatedBinLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginBottom: 2,
  },
  validatedBinValue: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  serialScanWrap: {
    backgroundColor: Colors.background,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 10,
    marginBottom: 12,
  },
  sectionSublabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  continuousScanBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 4,
  },
  continuousScanBtnText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  quantsWrap: {
    marginTop: 4,
  },
  quantsHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  quantCard: {
    backgroundColor: Colors.background,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 10,
    marginBottom: 8,
  },
  quantTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  quantMatCode: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: 'monospace',
    color: Colors.text,
  },
  quantMatName: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  availBadge: {
    backgroundColor: Colors.divider,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  availBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.text,
  },
  qtyAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    paddingTop: 8,
    borderTopColor: Colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  qtyInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  qtyInputLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  qtyInput: {
    width: 60,
    height: 32,
    backgroundColor: Colors.white,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 6,
    fontSize: 12,
    textAlign: 'center',
    fontWeight: '700',
    color: Colors.text,
  },
  addQuantBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 'auto',
  },
  addQuantBtnText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  serialManagedHint: {
    fontSize: 11,
    color: Colors.primary,
    fontStyle: 'italic',
    marginTop: 6,
  },
  manifestBox: {
    marginTop: 12,
    backgroundColor: Colors.background,
    borderColor: Colors.primary,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 10,
  },
  manifestHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  manifestTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.primary,
  },
  clearListText: {
    fontSize: 11,
    color: Colors.danger,
    fontWeight: '700',
  },
  transferItemsWrap: {
    gap: 6,
  },
  transferItemChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 8,
  },
  transferChipMat: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'monospace',
    color: Colors.text,
  },
  transferChipDetail: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  chipDeleteText: {
    color: Colors.danger,
    fontSize: 14,
    fontWeight: '700',
    padding: 4,
  },
  slocChipScroll: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  slocFilterChip: {
    backgroundColor: Colors.background,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 6,
  },
  slocFilterChipSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  slocFilterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
    fontFamily: 'monospace',
  },
  slocFilterChipTextSelected: {
    color: Colors.white,
  },
  confirmDispatchBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    minHeight: 52,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
    marginTop: 4,
    ...Shadows.card,
  },
  disabledConfirmBtn: {
    backgroundColor: Colors.disabled,
    shadowOpacity: 0,
    elevation: 0,
  },
  confirmDispatchBtnText: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    paddingVertical: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  successModalContent: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
  },
  successIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  successCheckmark: {
    fontSize: 32,
    color: Colors.success,
    fontWeight: '800',
  },
  successModalTitle: {
    fontSize: 20,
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
    borderRadius: 10,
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
    borderRadius: 10,
    width: '100%',
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  successDoneBtnText: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
});
