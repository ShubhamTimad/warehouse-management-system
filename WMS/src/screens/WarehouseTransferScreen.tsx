import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import {api} from '../api/config';
import type {InventoryQuant, SerialLookupResult, TransferItem} from '../api/binTransferService';
import {BarcodeScannerModal} from '../components/BarcodeScannerModal';
import {CameraScanButton} from '../components/CameraScanButton';
import {RfidTextField} from '../components/RfidTextField';
import {useRfidMode} from '../hooks/useRfidMode';
import {
  parseScannedBin,
  parseScannedSerial,
} from '../utils/putaway-shared';
import {matchMaterialScanToQuant} from '../utils/bin-transfer-shared';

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
  const {rfidEnabled} = useRfidMode();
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

  // SR Finder State
  const [srQuery, setSrQuery] = useState('');
  const [srLoading, setSrLoading] = useState(false);

  // Items / Pick State
  const [serialScanInput, setSerialScanInput] = useState('');
  const [quantDraftQty, setQuantDraftQty] = useState<{[quantId: string]: string}>({});
  const [transferItems, setTransferItems] = useState<TransferItem[]>([]);

  // Destination plant / WH & Dispatch State
  const [allWarehouses, setAllWarehouses] = useState<WarehouseItem[]>([]);
  const [allPlants, setAllPlants] = useState<PlantItem[]>([]);
  const [selectedDestinationPlant, setSelectedDestinationPlant] = useState('');
  const [selectedDestinationWarehouse, setSelectedDestinationWarehouse] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [remarks, setRemarks] = useState('');
  const [dispatching, setDispatching] = useState(false);

  // Barcode Scanner Modal
  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);

  // Load Reference Data (Warehouses & Plants only)
  const loadReferenceData = useCallback(async () => {
    try {
      const [whRes, formOptsRes] = await Promise.all([
        api.get('/admin/warehouses?limit=200').catch(() => ({data: []})),
        api
          .get('/warehouse/goods-receipts/form-options')
          .catch(() => ({data: null})),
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
          .catch(() => ({data: []}));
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

  useEffect(() => {
    if (showRfidFields) {
      setScannerTarget(null);
    }
  }, [showRfidFields]);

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
      Alert.alert('Validation', 'Please scan or enter a source bin code.');
      return;
    }

    try {
      setLoadingSource(true);
      setSourceBinInput(clean);

      const [quantsRes, binLookupRes] = await Promise.all([
        api.get('/warehouse/inventory/quants', {
          params: {bin_code: clean, only_positive: true, limit: 200},
        }),
        api
          .get(`/warehouse/bins/${encodeURIComponent(clean)}`)
          .catch(() => ({data: null})),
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
          `No available stock found in source bin '${clean}'.`,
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

      const initialMap: {[quantId: string]: string} = {};
      quants.forEach(q => {
        initialMap[q.id] = String(q.available_qty);
      });
      setQuantDraftQty(initialMap);
      setLoadingSource(false);

      void api
        .get('/warehouse/serials', {params: {bin_code: clean, limit: 200}})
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
        'Failed to load source bin stock.',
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
        params: {search: clean, limit: 5},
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
            {text: 'Cancel', style: 'cancel'},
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
        Alert.alert('Rejected', `Serial '${cleanSn}' does not belong to source bin ${validatedSourceBin}.`);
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
    options?: {qty?: number; silent?: boolean},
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
      Alert.alert('Validation', 'Please scan source bin.');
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

      Alert.alert(
        'Order Dispatched',
        `Transfer Order ${res.data?.document_no || ''} dispatched in-transit to ${destLabel}!`,
        [
          {
            text: 'OK',
            onPress: () => {
              navigation.goBack();
            },
          },
        ],
      );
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

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
        {/* Header Card */}
        <View style={styles.headerContainer}>
          <Text style={styles.headerTitle}>
            {isPlantMode ? 'Plant Transfer Dispatch' : 'Warehouse Transfer Dispatch'}
          </Text>
          <Text style={styles.headerSubtitle}>
            {isPlantMode
              ? 'Scan source bin, pick items, choose destination plant, and dispatch.'
              : 'Scan source bin, pick items, choose destination warehouse, and dispatch.'}
          </Text>
        </View>

        {/* SR Finder */}
        <View style={styles.srFinderCard}>
          <Text style={styles.finderLabel}>Find Bin by Serial Number (Optional)</Text>
          <View style={styles.finderInputRow}>
            <TextInput
              style={styles.finderInput}
              placeholder="Enter / Scan Serial Number..."
              placeholderTextColor="#9CA3AF"
              value={srQuery}
              onChangeText={setSrQuery}
              autoCapitalize="characters"
            />
            <TouchableOpacity
              style={styles.finderButton}
              disabled={srLoading || !srQuery.trim()}
              onPress={handleLookupSerial}>
              {srLoading ? (
                <ActivityIndicator color="#FFF" size="small" />
              ) : (
                <Text style={styles.finderButtonText}>LOCATE</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* SOURCE DETAILS */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>
              {showRfidFields ? 'RFID Source Bin' : 'SOURCE DETAILS'}
            </Text>
            {validatedSourceBin ? (
              <View style={styles.verifiedTag}>
                <Text style={styles.verifiedTagText}>Bin Loaded</Text>
              </View>
            ) : null}
          </View>

          {showRfidFields ? (
            <RfidTextField
              value={sourceBinInput}
              onChangeText={setSourceBinInput}
              placeholder="RFID source bin tag"
              right={
                <TouchableOpacity
                  style={styles.loadBtn}
                  disabled={loadingSource}
                  onPress={() => handleLoadSourceBin()}>
                  {loadingSource ? (
                    <ActivityIndicator color="#FFF" size="small" />
                  ) : (
                    <Text style={styles.loadBtnText}>LOAD</Text>
                  )}
                </TouchableOpacity>
              }
            />
          ) : (
            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                placeholder="Enter / Scan Source Bin..."
                placeholderTextColor="#9CA3AF"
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
                  <ActivityIndicator color="#FFF" size="small" />
                ) : (
                  <Text style={styles.loadBtnText}>LOAD</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {validatedSourceBin ? (
            <View style={styles.sourceMetaCard}>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Source Warehouse:</Text>
                <View style={styles.whBadge}>
                  <Text style={styles.whBadgeText}>
                    {sourceWarehouseCode || 'WH-MAIN'}
                    {sourcePlantCode ? ` · ${sourcePlantCode}` : ''}
                  </Text>
                </View>
              </View>
            </View>
          ) : null}
        </View>

        {/* PICK ITEMS / SCAN SERIALS */}
        {validatedSourceBin ? (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>
                {showRfidFields
                  ? 'RFID Items from Source Bin'
                  : 'ITEMS TO TRANSFER'}
              </Text>
            </View>

            <View style={styles.serialScanWrap}>
              <Text style={styles.serialScanLabel}>
                {showRfidFields
                  ? 'RFID Serial / Material Tag:'
                  : 'Scan / Enter Item:'}
              </Text>
              {showRfidFields ? (
                <RfidTextField
                  value={serialScanInput}
                  onChangeText={setSerialScanInput}
                  placeholder="RFID serial or material tag"
                  right={
                    <TouchableOpacity
                      style={styles.addQuantBtn}
                      onPress={() => handleScanItem(serialScanInput)}>
                      <Text style={styles.addQuantBtnText}>+ Add</Text>
                    </TouchableOpacity>
                  }
                />
              ) : (
                <View style={styles.inputRow}>
                  <TextInput
                    style={styles.input}
                    placeholder="Scan / Type Serial No..."
                    placeholderTextColor="#9CA3AF"
                    value={serialScanInput}
                    onChangeText={setSerialScanInput}
                    autoCapitalize="characters"
                  />
                  <CameraScanButton
                    onPress={() => setScannerTarget('serial_single')}
                  />
                  <TouchableOpacity
                    style={styles.addQuantBtn}
                    onPress={() => handleScanItem(serialScanInput)}>
                    <Text style={styles.addQuantBtnText}>+ Add</Text>
                  </TouchableOpacity>
                </View>
              )}
              {!showRfidFields ? (
                <TouchableOpacity
                  style={styles.continuousScanBtn}
                  onPress={() => setScannerTarget('serial_continuous')}>
                  <Text style={styles.continuousScanBtnText}>
                    Continuous Barcode Scanner
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {/* Available Quants */}
            <View style={styles.quantsWrap}>
              <Text style={styles.quantsHeader}>Available Stock in {validatedSourceBin}:</Text>
              {sourceQuants.map(quant => {
                const draftQty = quantDraftQty[quant.id] ?? String(quant.available_qty);
                return (
                  <View key={quant.id} style={styles.quantCard}>
                    <View style={styles.quantTopRow}>
                      <View style={{flex: 1}}>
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
                              setQuantDraftQty(prev => ({...prev, [quant.id]: text}))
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
          </View>
        ) : null}

        {/* OUTBOUND MANIFEST */}
        {transferItems.length > 0 && (
          <View style={styles.transferListCard}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.transferListTitle}>
                OUTBOUND MANIFEST ({transferItems.length} items)
              </Text>
              <TouchableOpacity onPress={() => setTransferItems([])}>
                <Text style={styles.clearListText}>Clear All</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.transferItemsWrap}>
              {transferItems.map(item => (
                <View key={item.id} style={styles.transferItemChip}>
                  <View style={{flex: 1}}>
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

        {/* DESTINATION PLANT / WAREHOUSE & DISPATCH */}
        {transferItems.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>
                {isPlantMode
                  ? 'DESTINATION DETAILS'
                  : 'DESTINATION DETAILS'}
              </Text>
            </View>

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
                    <Text style={[styles.sectionSublabel, {marginTop: 10}]}>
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
                  Destination Warehouse (Different from {sourceWarehouseCode}):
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

            <Text style={[styles.sectionSublabel, {marginTop: 10}]}>Waybill / Reference No:</Text>
            <TextInput
              style={styles.inputSingle}
              placeholder="e.g. WB-88219"
              placeholderTextColor="#9CA3AF"
              value={referenceNo}
              onChangeText={setReferenceNo}
            />

            <Text style={[styles.sectionSublabel, {marginTop: 10}]}>Dispatch Remarks:</Text>
            <TextInput
              style={styles.inputSingle}
              placeholder="e.g. Inter-facility truck shipment"
              placeholderTextColor="#9CA3AF"
              value={remarks}
              onChangeText={setRemarks}
            />

            <TouchableOpacity
              style={[
                styles.confirmTransferBtn,
                ((isPlantMode
                  ? !selectedDestinationPlant
                  : !selectedDestinationWarehouse) ||
                  dispatching) &&
                  styles.disabledConfirmBtn,
              ]}
              disabled={
                (isPlantMode
                  ? !selectedDestinationPlant
                  : !selectedDestinationWarehouse) || dispatching
              }
              onPress={handleDispatchOrder}>
              {dispatching ? (
                <ActivityIndicator color="#FFF" size="small" />
              ) : (
                <Text style={styles.confirmTransferBtnText}>
                  {isPlantMode
                    ? 'CREATE & DISPATCH PLANT TRANSFER'
                    : 'CREATE & DISPATCH TRANSFER ORDER'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {!showRfidFields ? (
        <BarcodeScannerModal
          visible={scannerTarget !== null}
          isContinuous={scannerTarget === 'serial_continuous'}
          continuousCooldownMs={250}
          title={
            scannerTarget === 'source_bin'
              ? 'Scan Source Bin'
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  contentContainer: {
    padding: 14,
    paddingBottom: 40,
  },
  headerContainer: {
    marginBottom: 14,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  srFinderCard: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  finderLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E40AF',
    marginBottom: 6,
  },
  finderInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  finderInput: {
    flex: 1,
    height: 38,
    backgroundColor: '#FFF',
    borderColor: '#93C5FD',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 13,
    fontFamily: 'monospace',
    color: '#1E293B',
  },
  finderButton: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  finderButtonText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 14,
    padding: 14,
    borderColor: '#E2E8F0',
    borderWidth: 1,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowOffset: {width: 0, height: 2},
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    flex: 1,
    letterSpacing: 0.3,
  },
  verifiedTag: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  verifiedTagText: {
    color: '#166534',
    fontSize: 11,
    fontWeight: '700',
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    height: 42,
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13,
    fontFamily: 'monospace',
    color: '#0F172A',
  },
  inputSingle: {
    height: 40,
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13,
    color: '#0F172A',
    marginTop: 4,
  },
  loadBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    paddingHorizontal: 14,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700',
  },
  sourceMetaCard: {
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  whBadge: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  whBadgeText: {
    color: '#1E40AF',
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  serialScanWrap: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  serialScanLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  continuousScanBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  continuousScanBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  quantsWrap: {
    marginTop: 8,
  },
  quantsHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 8,
  },
  quantCard: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    borderRadius: 8,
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
    color: '#0F172A',
  },
  quantMatName: {
    fontSize: 11,
    color: '#64748B',
  },
  availBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  availBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
  },
  qtyAddRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    paddingTop: 8,
    borderTopColor: '#E2E8F0',
    borderTopWidth: 1,
  },
  qtyInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  qtyInputLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  qtyInput: {
    width: 60,
    height: 32,
    backgroundColor: '#FFF',
    borderColor: '#CBD5E1',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    fontSize: 12,
    textAlign: 'center',
    fontWeight: '700',
  },
  addQuantBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 6,
    paddingHorizontal: 12,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 'auto',
  },
  addQuantBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  serialManagedHint: {
    fontSize: 11,
    color: '#2563EB',
    fontStyle: 'italic',
    marginTop: 6,
  },
  transferListCard: {
    backgroundColor: '#FFF',
    borderColor: '#2563EB',
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  transferListTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1E40AF',
    flex: 1,
    letterSpacing: 0.3,
  },
  clearListText: {
    fontSize: 11,
    color: '#EF4444',
    fontWeight: '700',
  },
  transferItemsWrap: {
    marginTop: 8,
    gap: 6,
  },
  transferItemChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
  },
  transferChipMat: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'monospace',
    color: '#0F172A',
  },
  transferChipDetail: {
    fontSize: 11,
    color: '#64748B',
  },
  chipDeleteText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '700',
    padding: 4,
  },
  sectionSublabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 6,
  },
  slocChipScroll: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  slocFilterChip: {
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 6,
  },
  slocFilterChipSelected: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  slocFilterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    fontFamily: 'monospace',
  },
  slocFilterChipTextSelected: {
    color: '#FFF',
  },
  confirmTransferBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 14,
    shadowColor: '#16A34A',
    shadowOpacity: 0.3,
    shadowOffset: {width: 0, height: 4},
    shadowRadius: 6,
    elevation: 3,
  },
  disabledConfirmBtn: {
    backgroundColor: '#94A3B8',
    shadowOpacity: 0,
    elevation: 0,
  },
  confirmTransferBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  emptyText: {
    fontSize: 12,
    color: '#64748B',
    fontStyle: 'italic',
    paddingVertical: 12,
  },
});
