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

import { api } from '../../api/config';
import type { InventoryQuant, TransferItem } from '../../api/binTransferService';
import { BarcodeScannerModal } from '../../components/scanner/BarcodeScannerModal';
import { CameraScanButton } from '../../components/scanner/CameraScanButton';
import { RfidTextField } from '../../components/scanner/RfidTextField';
import {
  parseScannedBin,
  parseScannedSerial,
} from '../../utils/putaway-shared';
import { matchMaterialScanToQuant } from '../../utils/bin-transfer-shared';
import { Colors, Radius, Shadows, Spacing } from '../../constants';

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

  // Set navigation header title
  useEffect(() => {
    navigation.setOptions({
      title: isPlantMode ? 'Plant Transfer' : 'Warehouse Transfer',
    });
  }, [navigation, isPlantMode]);

  // Validation / Progression flags
  const isBinValidated = Boolean(validatedSourceBin);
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
    }, [loadReferenceData]),
  );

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

      api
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
    if (target === 'serial_single') {
      return handleScanItem(scannedValue, false);
    }
    if (target === 'serial_continuous') {
      return handleScanItem(scannedValue, true);
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
        {/* 1. HEADER */}
        <View style={styles.headerContainer}>
          <Text style={styles.headerSubtitle}>
            {isPlantMode
              ? 'Move stock to another plant location.'
              : 'Move stock to another warehouse.'}
          </Text>
        </View>

        {/* 2. OPTIONAL SERIAL FINDER */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.sectionTitle}>Find by Serial</Text>
            <View style={styles.optionalBadge}>
              <Text style={styles.optionalBadgeText}>Optional</Text>
            </View>
          </View>
          <Text style={styles.sectionDesc}>
            Locate which bin currently holds a serial number.
          </Text>
          <View style={styles.inputWithActionRow}>
            <TextInput
              style={styles.textInput}
              placeholder="Enter / scan serial number..."
              placeholderTextColor={Colors.placeholder}
              value={srQuery}
              onChangeText={setSrQuery}
              autoCapitalize="characters"
              onSubmitEditing={handleLookupSerial}
            />
            <TouchableOpacity
              style={[
                styles.secondaryActionBtn,
                (!srQuery.trim() || srLoading) && styles.btnDisabled,
              ]}
              disabled={srLoading || !srQuery.trim()}
              onPress={handleLookupSerial}>
              {srLoading ? (
                <ActivityIndicator color={Colors.white} size="small" />
              ) : (
                <Text style={styles.secondaryActionBtnText}>Locate</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* 3. ORIGIN BIN */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Origin Bin</Text>
          <Text style={styles.sectionDesc}>
            Scan the origin bin to load available inventory.
          </Text>

          <RfidTextField
            value={sourceBinInput}
            onChangeText={text => {
              if (text.includes('\n') || text.includes('\r')) {
                const clean = text.replace(/[\r\n]/g, '').trim();
                setSourceBinInput(clean);
                if (clean) {
                  handleLoadSourceBin(clean);
                }
                return;
              }
              setSourceBinInput(text);
              if (validatedSourceBin && text !== validatedSourceBin) {
                setValidatedSourceBin('');
                setSourceQuants([]);
              }
            }}
            placeholder="RFID origin bin tag"
            validated={isBinValidated}
            right={
              <TouchableOpacity
                style={[
                  styles.compactLoadBtn,
                  loadingSource && styles.btnDisabled,
                ]}
                disabled={loadingSource || !sourceBinInput.trim()}
                onPress={() => handleLoadSourceBin()}>
                {loadingSource ? (
                  <ActivityIndicator color={Colors.white} size="small" />
                ) : (
                  <Text style={styles.compactLoadBtnText}>Load</Text>
                )}
              </TouchableOpacity>
            }
          />

          {isBinValidated ? (
            <View style={styles.verifiedBinBox}>
              <View style={styles.verifiedBinTopRow}>
                <Text style={styles.verifiedCheckIcon}>✓</Text>
                <Text style={styles.verifiedBinLabel}>Origin Bin Loaded</Text>
              </View>
              <Text style={styles.verifiedBinCode}>{validatedSourceBin}</Text>

              <View style={styles.originMetaGrid}>
                <View style={styles.originMetaCol}>
                  <Text style={styles.metaLabel}>Warehouse</Text>
                  <Text style={styles.metaVal}>{sourceWarehouseCode || 'WH-MAIN'}</Text>
                </View>
                {sourcePlantCode ? (
                  <View style={styles.originMetaCol}>
                    <Text style={styles.metaLabel}>Plant</Text>
                    <Text style={styles.metaVal}>{sourcePlantCode}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          ) : null}
        </View>

        {/* 4. ITEMS TO TRANSFER */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Items to Transfer</Text>
          <Text style={styles.sectionDesc}>
            Scan inventory or select stock from the origin bin.
          </Text>

          {!isBinValidated ? (
            <View style={styles.helperBox}>
              <Text style={styles.helperBoxText}>Scan an origin bin first.</Text>
            </View>
          ) : (
            <View style={styles.scanSection}>
              <View style={styles.inputWithScannerRow}>
                <TextInput
                  style={styles.textInput}
                  placeholder="Scan / enter material or serial..."
                  placeholderTextColor={Colors.placeholder}
                  value={serialScanInput}
                  onChangeText={text => {
                    if (text.includes('\n') || text.includes('\r')) {
                      const clean = text.replace(/[\r\n]/g, '').trim();
                      setSerialScanInput(clean);
                      if (clean) {
                        handleScanItem(clean);
                      }
                      return;
                    }
                    setSerialScanInput(text);
                  }}
                  autoCapitalize="characters"
                  onSubmitEditing={() => {
                    if (serialScanInput.trim()) {
                      handleScanItem(serialScanInput.trim());
                    }
                  }}
                />
                <CameraScanButton
                  onPress={() => setScannerTarget('serial_single')}
                />
              </View>

              <TouchableOpacity
                style={styles.secondaryTextControl}
                onPress={() => setScannerTarget('serial_continuous')}>
                <Text style={styles.secondaryTextControlText}>
                  Continuous scan
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* 5. AVAILABLE STOCK */}
        {isBinValidated && sourceQuants.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              Available Stock in {validatedSourceBin}
            </Text>
            <Text style={styles.sectionDesc}>
              Select stock or adjust quantity to transfer.
            </Text>

            <View style={styles.quantsList}>
              {sourceQuants.map(quant => {
                const draftQty = quantDraftQty[quant.id] ?? String(quant.available_qty);
                return (
                  <View key={quant.id} style={styles.quantCard}>
                    <View style={styles.quantHeaderRow}>
                      <Text style={styles.quantMatCode}>{quant.material_code}</Text>
                      <View style={styles.availBadge}>
                        <Text style={styles.availBadgeText}>
                          {quant.available_qty} {quant.uom}
                        </Text>
                      </View>
                    </View>
                    {quant.material_name ? (
                      <Text style={styles.quantMatName} numberOfLines={2}>
                        {quant.material_name}
                      </Text>
                    ) : null}
                    {quant.batch_code ? (
                      <Text style={styles.batchLine}>
                        Batch: <Text style={styles.batchLineBold}>{quant.batch_code}</Text>
                      </Text>
                    ) : null}

                    {!quant.is_serial_managed ? (
                      <View style={styles.qtyAddRow}>
                        <View style={styles.qtyInputGroup}>
                          <Text style={styles.qtyInputLabel}>Quantity</Text>
                          <TextInput
                            style={styles.qtyInput}
                            keyboardType="numeric"
                            value={draftQty}
                            onChangeText={text =>
                              setQuantDraftQty(prev => ({ ...prev, [quant.id]: text }))
                            }
                            onSubmitEditing={() => handleAddQuant(quant)}
                          />
                        </View>
                        <TouchableOpacity
                          style={styles.subtleAddBtn}
                          onPress={() => handleAddQuant(quant)}>
                          <Text style={styles.subtleAddBtnText}>Add to transfer</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={styles.serialHintBox}>
                        <Text style={styles.serialHintTitle}>Serial-managed</Text>
                        <Text style={styles.serialHintDesc}>
                          Scan serial number above
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* 6. TRANSFER MANIFEST */}
        {transferItems.length > 0 ? (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.titleWithCount}>
                <Text style={styles.sectionTitle}>Transfer Manifest</Text>
                <View style={styles.countBadge}>
                  <Text style={styles.countBadgeText}>
                    {transferItems.length} item{transferItems.length === 1 ? '' : 's'}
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
                    <Text style={styles.selectedItemMatCode}>{item.material_code}</Text>
                    {item.material_name ? (
                      <Text style={styles.selectedItemMatName} numberOfLines={1}>
                        {item.material_name}
                      </Text>
                    ) : null}
                    <View style={styles.selectedItemMetaRow}>
                      {item.serial_number ? (
                        <Text style={styles.selectedItemMeta}>
                          SN: {item.serial_number}
                        </Text>
                      ) : (
                        <Text style={styles.selectedItemMeta}>
                          Qty: {item.transfer_qty} {item.uom}
                        </Text>
                      )}
                      {item.batch_code ? (
                        <Text style={styles.selectedItemMeta}>
                          Batch: {item.batch_code}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  <TouchableOpacity
                    style={styles.removeItemBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    onPress={() => setTransferItems(prev => prev.filter(i => i.id !== item.id))}>
                    <Text style={styles.removeItemBtnText}>×</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {/* 7. DESTINATION */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Destination</Text>
          <Text style={styles.sectionDesc}>
            {isPlantMode
              ? 'Choose destination plant and warehouse.'
              : 'Choose destination warehouse.'}
          </Text>

          {!isBinValidated || !isItemsPicked ? (
            <View style={styles.helperBox}>
              <Text style={styles.helperBoxText}>
                Add items to enable destination selection.
              </Text>
            </View>
          ) : (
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
                      style={styles.chipScroll}>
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
                              styles.filterChip,
                              isSelected && styles.filterChipSelected,
                            ]}
                            onPress={() => {
                              setSelectedDestinationPlant(code);
                              setSelectedDestinationWarehouse('');
                            }}>
                            <Text
                              style={[
                                styles.filterChipText,
                                isSelected && styles.filterChipTextSelected,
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
                      <Text style={[styles.sectionSublabel, styles.sectionSublabelSpacing]}>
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
                          style={styles.chipScroll}>
                          {destinationPlantWarehouses.map(wh => {
                            const code = wh.warehouse_code || wh.code || '';
                            const isSelected =
                              selectedDestinationWarehouse === code;
                            return (
                              <TouchableOpacity
                                key={code}
                                style={[
                                  styles.filterChip,
                                  isSelected && styles.filterChipSelected,
                                ]}
                                onPress={() =>
                                  setSelectedDestinationWarehouse(
                                    isSelected ? '' : code,
                                  )
                                }>
                                <Text
                                  style={[
                                    styles.filterChipText,
                                    isSelected &&
                                    styles.filterChipTextSelected,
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
                      style={styles.chipScroll}>
                      {availableTargetWarehouses.map(wh => {
                        const code = wh.warehouse_code || wh.code || '';
                        const isSelected =
                          selectedDestinationWarehouse === code;
                        return (
                          <TouchableOpacity
                            key={code}
                            style={[
                              styles.filterChip,
                              isSelected && styles.filterChipSelected,
                            ]}
                            onPress={() =>
                              setSelectedDestinationWarehouse(code)
                            }>
                            <Text
                              style={[
                                styles.filterChipText,
                                isSelected && styles.filterChipTextSelected,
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

              {isDestinationSelected ? (
                <View style={styles.verifiedBinBox}>
                  <View style={styles.verifiedBinTopRow}>
                    <Text style={styles.verifiedCheckIcon}>✓</Text>
                    <Text style={styles.verifiedBinLabel}>Destination Selected</Text>
                  </View>
                  <Text style={styles.verifiedBinCode}>
                    {isPlantMode
                      ? selectedDestinationPlant + (selectedDestinationWarehouse ? ` · ${selectedDestinationWarehouse}` : '')
                      : selectedDestinationWarehouse}
                  </Text>
                </View>
              ) : null}
            </>
          )}
        </View>

        {/* 8. REFERENCE & REMARKS */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Reference & Remarks</Text>
          <Text style={styles.sectionDesc}>
            Enter waybill or reference details (optional).
          </Text>

          {!isDestinationSelected ? (
            <View style={styles.helperBox}>
              <Text style={styles.helperBoxText}>
                Select destination to enable reference and remarks.
              </Text>
            </View>
          ) : (
            <View style={styles.formSection}>
              <Text style={styles.fieldLabel}>Waybill / Reference No:</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. WB-88219"
                placeholderTextColor={Colors.placeholder}
                value={referenceNo}
                onChangeText={setReferenceNo}
              />

              <Text style={[styles.fieldLabel, styles.sectionSublabelSpacing]}>
                Dispatch Remarks:
              </Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Inter-facility truck shipment"
                placeholderTextColor={Colors.placeholder}
                value={remarks}
                onChangeText={setRemarks}
              />
            </View>
          )}
        </View>

        {/* 9. DISPATCH SUMMARY */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Dispatch Summary</Text>

          <View style={styles.summaryGrid}>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>From</Text>
              <Text style={styles.summaryValue}>
                {validatedSourceBin || '—'} {sourceWarehouseCode ? `· ${sourceWarehouseCode}` : ''}
              </Text>
            </View>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>Destination</Text>
              <Text style={styles.summaryValue}>
                {isPlantMode
                  ? selectedDestinationPlant || '—'
                  : selectedDestinationWarehouse || '—'}
              </Text>
            </View>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>Items</Text>
              <Text style={styles.summaryValue}>{transferItems.length}</Text>
            </View>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>Status</Text>
              <Text style={[styles.summaryValue, canDispatch ? styles.statusTextOk : styles.statusTextPending]}>
                {canDispatch ? 'Ready to dispatch' : 'Incomplete'}
              </Text>
            </View>
          </View>

          {/* Status Checklist if not fully ready */}
          {!canDispatch && (
            <View style={styles.statusHelperContainer}>
              <Text
                style={[
                  styles.statusLine,
                  isBinValidated ? styles.statusLineOk : styles.statusLineWarn,
                ]}>
                {isBinValidated ? '✓ Origin bin loaded' : '⚠ Load origin bin'}
              </Text>
              <Text
                style={[
                  styles.statusLine,
                  isItemsPicked ? styles.statusLineOk : styles.statusLineWarn,
                ]}>
                {isItemsPicked
                  ? `✓ ${transferItems.length} item(s) in manifest`
                  : '⚠ Add items to transfer manifest'}
              </Text>
              <Text
                style={[
                  styles.statusLine,
                  isDestinationSelected ? styles.statusLineOk : styles.statusLineWarn,
                ]}>
                {isDestinationSelected
                  ? '✓ Destination selected'
                  : isPlantMode
                    ? '⚠ Select destination plant'
                    : '⚠ Select destination warehouse'}
              </Text>
            </View>
          )}
        </View>

        {/* 10. DISPATCH BUTTON (Single primary bottom action) */}
        <View style={styles.bottomActionContainer}>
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
              <Text style={styles.confirmBtnText}>
                {isPlantMode
                  ? 'CREATE & DISPATCH PLANT TRANSFER'
                  : 'CREATE & DISPATCH TRANSFER ORDER'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* SCANNER MODAL */}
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
    padding: Spacing.md,
    paddingBottom: Spacing.xl + 20,
  },

  // Header
  headerContainer: {
    marginBottom: Spacing.sm,
    paddingHorizontal: 2,
  },
  headerSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
  },

  // Cards
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 2,
  },
  sectionDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 10,
  },

  // Optional Badge
  optionalBadge: {
    backgroundColor: Colors.divider,
    borderRadius: Radius.round,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  optionalBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },

  // Input Rows
  inputWithActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inputWithScannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    height: 44,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    paddingHorizontal: 12,
    fontSize: 13,
    color: Colors.text,
  },

  // Buttons & Controls
  secondaryActionBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryActionBtnText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  compactLoadBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  compactLoadBtnText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryTextControl: {
    paddingVertical: 8,
    alignItems: 'flex-start',
    marginTop: 2,
  },
  secondaryTextControlText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  btnDisabled: {
    opacity: 0.5,
  },

  // Verified Bin Box
  verifiedBinBox: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: Radius.md,
    padding: 10,
    marginTop: 8,
  },
  verifiedBinTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  verifiedCheckIcon: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.success,
  },
  verifiedBinLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.success,
  },
  verifiedBinCode: {
    fontSize: 16,
    fontWeight: '800',
    color: '#14532D',
    marginTop: 2,
  },
  originMetaGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#86EFAC',
  },
  originMetaCol: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginBottom: 2,
  },
  metaVal: {
    fontSize: 12,
    color: Colors.text,
    fontWeight: '700',
  },

  // Helper Box
  helperBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 12,
    alignItems: 'center',
  },
  helperBoxText: {
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
  },

  // Scan Section
  scanSection: {
    gap: 4,
  },

  // Quants List
  quantsList: {
    gap: 8,
  },
  quantCard: {
    backgroundColor: '#FAFBFC',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 10,
  },
  quantHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  quantMatCode: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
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
  quantMatName: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  batchLine: {
    fontSize: 11,
    color: '#D97706',
    marginTop: 4,
  },
  batchLineBold: {
    fontWeight: '700',
  },
  qtyAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopColor: Colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  qtyInputGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  qtyInputLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  qtyInput: {
    width: 60,
    height: 34,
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
  subtleAddBtn: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
  },
  subtleAddBtnText: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  serialHintBox: {
    marginTop: 6,
    paddingTop: 6,
    borderTopColor: Colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  serialHintTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
  serialHintDesc: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },

  // Selected Items / Manifest
  titleWithCount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countBadge: {
    backgroundColor: '#F1F5F9',
    borderRadius: Radius.round,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  clearAllText: {
    fontSize: 12,
    color: Colors.danger,
    fontWeight: '700',
  },
  selectedItemsList: {
    gap: 6,
  },
  selectedItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAFBFC',
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 10,
  },
  selectedItemContent: {
    flex: 1,
  },
  selectedItemMatCode: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
  },
  selectedItemMatName: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  selectedItemMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 2,
  },
  selectedItemMeta: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  removeItemBtn: {
    padding: 6,
  },
  removeItemBtnText: {
    color: Colors.danger,
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 18,
  },

  // Destination Chips
  sectionSublabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  sectionSublabelSpacing: {
    marginTop: 10,
  },
  chipScroll: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  filterChip: {
    backgroundColor: Colors.background,
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 6,
  },
  filterChipSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
    fontFamily: 'monospace',
  },
  filterChipTextSelected: {
    color: Colors.white,
  },
  emptyText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontStyle: 'italic',
    marginTop: 4,
  },

  // Form Section
  formSection: {
    gap: 2,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 4,
  },

  // Summary
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingVertical: 4,
  },
  summaryCol: {
    minWidth: '40%',
    flex: 1,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
    marginTop: 2,
  },
  statusTextOk: {
    color: Colors.success,
  },
  statusTextPending: {
    color: Colors.textSecondary,
  },
  statusHelperContainer: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    gap: 4,
  },
  statusLine: {
    fontSize: 12,
    fontWeight: '600',
  },
  statusLineOk: {
    color: Colors.success,
  },
  statusLineWarn: {
    color: '#D97706',
  },

  // Bottom Action
  bottomActionContainer: {
    marginTop: 4,
    marginBottom: Spacing.lg,
  },
  confirmBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.button,
  },
  confirmBtnText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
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
    fontSize: 14,
    fontWeight: '700',
  },
  boldText: {
    fontWeight: '700',
  },
});
