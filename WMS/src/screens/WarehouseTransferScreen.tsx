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
import type {EmptyBin, InventoryQuant, SerialLookupResult, TransferItem} from '../api/binTransferService';
import {BarcodeScannerModal} from '../components/BarcodeScannerModal';
import {CameraScanButton} from '../components/CameraScanButton';
import {RfidTextField} from '../components/RfidTextField';
import {useRfidMode} from '../hooks/useRfidMode';
import {
  parseScannedBatchOrMaterial,
  parseScannedBin,
  parseScannedSerial,
} from '../utils/putaway-shared';
import {matchMaterialScanToQuant} from '../utils/bin-transfer-shared';

type ScannerTarget =
  | 'source_bin'
  | 'serial_continuous'
  | 'serial_single'
  | 'dest_bin'
  | 'rescan_continuous'
  | 'rescan_single'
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

export type WarehouseTransferDoc = {
  id: string;
  document_no: string;
  status: string;
  warehouse_code?: string;
  plant_code?: string;
  external_reference_no?: string;
  meta_json?: {
    destination_warehouse_code?: string;
    destination_warehouse_name?: string;
    destination_plant_code?: string;
    destination_plant_name?: string;
  };
  item_count?: number;
  items?: any[];
};

type TransferMode = 'warehouse' | 'plant';

type WarehouseTransferScreenProps = {
  mode?: TransferMode;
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
}: WarehouseTransferScreenProps) {
  const isPlantMode = mode === 'plant';
  const {rfidEnabled} = useRfidMode();
  const showRfidFields = rfidEnabled;
  const [activeTab, setActiveTab] = useState<'dispatch' | 'receive'>('dispatch');

  // ==========================================
  // DISPATCH STATE (3 STEPS)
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
  const [isListLocked, setIsListLocked] = useState(false);

  // Step 3: Destination plant / WH & Dispatch
  const [allWarehouses, setAllWarehouses] = useState<WarehouseItem[]>([]);
  const [allPlants, setAllPlants] = useState<PlantItem[]>([]);
  const [selectedDestinationPlant, setSelectedDestinationPlant] = useState('');
  const [selectedDestinationWarehouse, setSelectedDestinationWarehouse] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [remarks, setRemarks] = useState('');
  const [dispatching, setDispatching] = useState(false);

  // ==========================================
  // INBOUND RECEIVE STATE (STEPS 4, 5, 6)
  // ==========================================
  const [inTransitDocs, setInTransitDocs] = useState<WarehouseTransferDoc[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [selectedDoc, setSelectedDoc] = useState<WarehouseTransferDoc | null>(null);
  const [docItems, setDocItems] = useState<any[]>([]);
  const [loadingDocItems, setLoadingDocItems] = useState(false);
  const [destinationBinInput, setDestinationBinInput] = useState('');
  const [validatedDestinationBin, setValidatedDestinationBin] = useState('');
  const [emptyBins, setEmptyBins] = useState<EmptyBin[]>([]);
  const [verifiedItemsMap, setVerifiedItemsMap] = useState<{[id: string]: boolean}>({});
  const [rescanInput, setRescanInput] = useState('');
  const [receiving, setReceiving] = useState(false);

  // Barcode Scanner Modal
  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);

  // Load Reference Data
  const loadReferenceData = useCallback(async () => {
    try {
      const [whRes, eBinsRes, docsRes, formOptsRes] = await Promise.all([
        api.get('/admin/warehouses?limit=200').catch(() => ({data: []})),
        api.get('/warehouse/inventory/empty-bins?limit=500').catch(() => ({data: []})),
        api.get('/warehouse/transfers/plant-to-plant?limit=100').catch(() => ({data: []})),
        api
          .get('/warehouse/goods-receipts/form-options')
          .catch(() => ({data: null})),
      ]);

      setAllWarehouses(asList<WarehouseItem>(whRes.data));
      setEmptyBins(asList<EmptyBin>(eBinsRes.data));

      const formPlants = asList<PlantItem>(formOptsRes.data?.plants);
      const formWarehouses = asList<WarehouseItem>(formOptsRes.data?.warehouses);
      if (formWarehouses.length > 0) {
        // Prefer form-options warehouses — includes plant_id / plant_code.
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

      const docs = asList<any>(docsRes.data);
      const inTransit = docs.filter(
        (d: any) => !['POSTED', 'CONFIRMED', 'COMPLETED', 'CLOSED'].includes((d.status || '').toUpperCase()),
      );
      setInTransitDocs(inTransit);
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
  // Destination Empty Bins
  const destinationEmptyBins = useMemo(() => {
    const targetWh = (selectedDoc?.meta_json?.destination_warehouse_code || '').trim().toUpperCase();
    if (!targetWh) return emptyBins.slice(0, 8);
    return emptyBins.filter(b => (b.warehouse_code || '').trim().toUpperCase() === targetWh).slice(0, 8);
  }, [emptyBins, selectedDoc]);

  // ----------------------------------------------------
  // STEP 1: LOAD SOURCE BIN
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
      setIsListLocked(false);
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
          '✓ Serial Located',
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
  // STEP 2: ADD ITEMS / SCAN SERIALS OR MATERIAL (LOCAL, FAST)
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
  // STEP 3: DISPATCH WAREHOUSE TRANSFER ORDER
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
      const destLabel = isPlantMode
        ? selectedDestinationPlant
        : selectedDestinationWarehouse;

      Alert.alert(
        '✓ Order Dispatched',
        `Transfer Order ${res.data?.document_no || ''} dispatched in-transit to ${destLabel}!`,
        [
          {
            text: 'OK',
            onPress: () => {
              setValidatedSourceBin('');
              setSourceBinInput('');
              setTransferItems([]);
              setIsListLocked(false);
              setSelectedDestinationPlant('');
              setSelectedDestinationWarehouse('');
              setReferenceNo('');
              setRemarks('');
              loadReferenceData();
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
  // RECEIVING FLOW: SELECT DOC & LOAD ITEMS
  // ----------------------------------------------------
  const handleSelectInTransitDoc = async (doc: WarehouseTransferDoc) => {
    setSelectedDoc(doc);
    setDestinationBinInput('');
    setValidatedDestinationBin('');
    setVerifiedItemsMap({});
    try {
      setLoadingDocItems(true);
      const res = await api.get(`/warehouse/transfers/plant-to-plant/${doc.id}/items`);
      setDocItems(Array.isArray(res.data) ? res.data : []);
    } catch {
      setDocItems([]);
    } finally {
      setLoadingDocItems(false);
    }
  };

  // Step 5: Verification at Destination
  const handleVerifyInboundItem = (scannedRaw: string, isContinuous = false): boolean => {
    const cleanSn = parseScannedSerial(scannedRaw);
    const cleanMat = parseScannedBatchOrMaterial(scannedRaw);

    let matchId: string | null = null;
    for (const item of docItems) {
      if (verifiedItemsMap[item.id]) continue;
      const matCode = (item.material_code || item.material?.material_code || '').toUpperCase();
      const batch = (item.batch_code || '').toUpperCase();
      const sn = (item.serial_number || '').toUpperCase();

      if (sn && cleanSn && sn === cleanSn.toUpperCase()) {
        matchId = item.id;
        break;
      }
      if (!sn && cleanMat && (matCode === cleanMat.toUpperCase() || batch === cleanMat.toUpperCase())) {
        matchId = item.id;
        break;
      }
    }

    if (matchId) {
      setVerifiedItemsMap(prev => ({...prev, [matchId!]: true}));
    }

    setRescanInput('');
    if (!isContinuous) {
      setScannerTarget(null);
      if (matchId) {
        Alert.alert('✓ Verified', `Item verified at destination bin.`);
      } else {
        Alert.alert('Mismatch', `Scanned code "${scannedRaw}" does not match any unverified item in this order.`);
      }
    }

    return Boolean(matchId);
  };

  const verifiedReceivingCount = Object.keys(verifiedItemsMap).filter(k => verifiedItemsMap[k]).length;
  const totalReceivingCount = docItems.length;
  const isAllReceivingVerified = totalReceivingCount > 0 && verifiedReceivingCount === totalReceivingCount;

  // Step 6: Confirm Receipt
  const handleConfirmInboundReceipt = async () => {
    if (!validatedDestinationBin) {
      Alert.alert('Validation', 'Please set destination putaway bin.');
      return;
    }
    if (!isAllReceivingVerified) {
      Alert.alert(
        'Incomplete Verification',
        `Please verify all items first (${verifiedReceivingCount}/${totalReceivingCount} verified).`,
      );
      return;
    }

    try {
      setReceiving(true);
      await api.post(`/warehouse/transfers/plant-to-plant/${selectedDoc!.id}/confirm`, {
        to_bin_code: validatedDestinationBin,
        remarks: `Received via Mobile into ${validatedDestinationBin}`,
      });

      Alert.alert(
        '✓ Received Successfully',
        `Stock successfully received into ${validatedDestinationBin}!`,
        [
          {
            text: 'OK',
            onPress: () => {
              setSelectedDoc(null);
              setDocItems([]);
              setDestinationBinInput('');
              setValidatedDestinationBin('');
              setVerifiedItemsMap({});
              loadReferenceData();
            },
          },
        ],
      );
    } catch (err: any) {
      const msg = toAlertString(err?.response?.data?.detail, 'Failed to confirm warehouse receipt.');
      Alert.alert('Receipt Failed', msg);
    } finally {
      setReceiving(false);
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
    if (target === 'dest_bin') {
      const clean = parseScannedBin(scannedValue);
      setDestinationBinInput(clean);
      setValidatedDestinationBin(clean);
      setScannerTarget(null);
      return true;
    }
    if (target === 'serial_single') {
      return handleScanItem(scannedValue, false);
    }
    if (target === 'serial_continuous') {
      return handleScanItem(scannedValue, true);
    }
    if (target === 'rescan_single') {
      return handleVerifyInboundItem(scannedValue, false);
    }
    if (target === 'rescan_continuous') {
      return handleVerifyInboundItem(scannedValue, true);
    }
  };

  return (
    <View style={styles.screen}>
      {/* Mode Switcher */}
      <View style={styles.modeTabsRow}>
        <TouchableOpacity
          style={[styles.modeTab, activeTab === 'dispatch' && styles.modeTabActive]}
          onPress={() => setActiveTab('dispatch')}>
          <Text style={[styles.modeTabText, activeTab === 'dispatch' && styles.modeTabTextActive]}>
            📤 Outbound Dispatch
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.modeTab, activeTab === 'receive' && styles.modeTabActive]}
          onPress={() => {
            setActiveTab('receive');
            loadReferenceData();
          }}>
          <Text style={[styles.modeTabText, activeTab === 'receive' && styles.modeTabTextActive]}>
            📥 Inbound Putaway ({inTransitDocs.length})
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
        {activeTab === 'dispatch' ? (
          <>
            {/* Header Card */}
            <View style={styles.stepIndicatorCard}>
              <View style={styles.stepBadgeRow}>
                <View style={[styles.stepDot, styles.stepDotActive]}>
                  <Text style={styles.stepDotText}>1</Text>
                </View>
                <Text style={styles.stepHeaderTitle}>
                  {isPlantMode
                    ? 'Dispatch Plant Transfer (3 Steps)'
                    : 'Dispatch Warehouse Transfer (3 Steps)'}
                </Text>
              </View>
              <Text style={styles.stepSubtitle}>
                {isPlantMode
                  ? 'Scan source bin, pick items, then choose destination plant and dispatch.'
                  : 'Scan source bin, pick multi-item manifest, and dispatch order in-transit.'}
              </Text>
            </View>

            {/* SR Finder */}
            <View style={styles.srFinderCard}>
              <Text style={styles.finderLabel}>🔍 Find Bin by Serial No. (Optional)</Text>
              <View style={styles.finderInputRow}>
                <TextInput
                  style={styles.finderInput}
                  placeholder="e.g. SN-000213"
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
                    <Text style={styles.finderButtonText}>Locate</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>

            {/* STEP 1: SCAN SOURCE BIN */}
            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.cardBadge}>
                  <Text style={styles.cardBadgeText}>1</Text>
                </View>
                <Text style={styles.cardTitle}>
                  {showRfidFields ? 'RFID Source Bin' : 'Scan Source Bin'}
                </Text>
                {validatedSourceBin ? (
                  <View style={styles.verifiedTag}>
                    <Text style={styles.verifiedTagText}>✓ Bin Loaded</Text>
                  </View>
                ) : null}
              </View>

              {showRfidFields ? (
                <RfidTextField
                  value={sourceBinInput}
                  onChangeText={setSourceBinInput}
                  placeholder="RFID source bin tag"
                  editable={!isListLocked}
                  right={
                    <TouchableOpacity
                      style={[styles.loadBtn, isListLocked && styles.disabledBtn]}
                      disabled={loadingSource || isListLocked}
                      onPress={() => handleLoadSourceBin()}>
                      {loadingSource ? (
                        <ActivityIndicator color="#FFF" size="small" />
                      ) : (
                        <Text style={styles.loadBtnText}>Load</Text>
                      )}
                    </TouchableOpacity>
                  }
                />
              ) : (
                <View style={styles.inputRow}>
                  <TextInput
                    style={styles.input}
                    placeholder="Enter / Scan Source Bin..."
                    value={sourceBinInput}
                    onChangeText={setSourceBinInput}
                    autoCapitalize="characters"
                    editable={!isListLocked}
                  />
                  <CameraScanButton
                    disabled={isListLocked}
                    onPress={() => setScannerTarget('source_bin')}
                  />
                  <TouchableOpacity
                    style={[styles.loadBtn, isListLocked && styles.disabledBtn]}
                    disabled={loadingSource || isListLocked}
                    onPress={() => handleLoadSourceBin()}>
                    {loadingSource ? (
                      <ActivityIndicator color="#FFF" size="small" />
                    ) : (
                      <Text style={styles.loadBtnText}>Load</Text>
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

            {/* STEP 2: PICK ITEMS / SCAN SERIALS */}
            {validatedSourceBin ? (
              <View style={[styles.card, isListLocked && styles.lockedCard]}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.cardBadge}>
                    <Text style={styles.cardBadgeText}>2</Text>
                  </View>
                  <Text style={styles.cardTitle}>
                    {showRfidFields
                      ? 'Pick / RFID Items from Bin'
                      : 'Pick / Scan Items from Bin'}
                  </Text>
                  {isListLocked ? (
                    <View style={styles.lockedTag}>
                      <Text style={styles.lockedTagText}>🔒 Locked</Text>
                    </View>
                  ) : null}
                </View>

                {!isListLocked && (
                  <View style={styles.serialScanWrap}>
                    <Text style={styles.serialScanLabel}>
                      {showRfidFields
                        ? 'RFID Serial / Material Tag:'
                        : 'Scan Serial Barcode (SR No.):'}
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
                          ⚡ Continuous Barcode Scanner
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                )}

                {/* Available Quants */}
                {!isListLocked && (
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
                )}

                {/* Locked Manifest List */}
                {transferItems.length > 0 && (
                  <View style={styles.transferListWrap}>
                    <View style={styles.cardHeaderRow}>
                      <Text style={styles.transferListTitle}>
                        📋 Outbound Manifest ({transferItems.length} items)
                      </Text>
                      {!isListLocked && (
                        <TouchableOpacity onPress={() => setTransferItems([])}>
                          <Text style={styles.clearListText}>Clear All</Text>
                        </TouchableOpacity>
                      )}
                    </View>

                    {transferItems.map(item => (
                      <View key={item.id} style={styles.transferItemChip}>
                        <View style={{flex: 1}}>
                          <Text style={styles.transferChipMat}>{item.material_code}</Text>
                          <Text style={styles.transferChipDetail}>
                            {item.serial_number ? `SN: ${item.serial_number}` : `Qty: ${item.transfer_qty} ${item.uom}`}
                          </Text>
                        </View>
                        {!isListLocked && (
                          <TouchableOpacity
                            onPress={() => setTransferItems(prev => prev.filter(i => i.id !== item.id))}>
                            <Text style={styles.chipDeleteText}>✕</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    ))}

                    {!isListLocked && (
                      <TouchableOpacity
                        style={styles.lockListBtn}
                        onPress={() => {
                          setIsListLocked(true);
                          Alert.alert(
                            '✓ Manifest Locked',
                            isPlantMode
                              ? `Locked ${transferItems.length} item(s). Now choose destination plant.`
                              : `Locked ${transferItems.length} item(s). Now choose target warehouse.`,
                          );
                        }}>
                        <Text style={styles.lockListBtnText}>🔒 LOCK MANIFEST & PROCEED</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>
            ) : null}

            {/* STEP 3: DESTINATION PLANT / WAREHOUSE & DISPATCH */}
            {isListLocked && (
              <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                  <View style={styles.cardBadge}>
                    <Text style={styles.cardBadgeText}>3</Text>
                  </View>
                  <Text style={styles.cardTitle}>
                    {isPlantMode
                      ? 'Target Plant & Dispatch'
                      : 'Target Warehouse & Dispatch'}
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
                  value={referenceNo}
                  onChangeText={setReferenceNo}
                />

                <Text style={[styles.sectionSublabel, {marginTop: 10}]}>Dispatch Remarks:</Text>
                <TextInput
                  style={styles.inputSingle}
                  placeholder="e.g. Inter-facility truck shipment"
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
                        ? '🚚 CREATE & DISPATCH PLANT TRANSFER'
                        : '🚚 CREATE & DISPATCH TRANSFER ORDER'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </>
        ) : (
          // ==========================================
          // INBOUND RECEIVING VIEW (STEPS 4, 5, 6)
          // ==========================================
          <>
            <View style={styles.stepIndicatorCard}>
              <View style={styles.stepBadgeRow}>
                <View style={[styles.stepDot, styles.stepDotActive]}>
                  <Text style={styles.stepDotText}>2</Text>
                </View>
                <Text style={styles.stepHeaderTitle}>Inbound Receiving & Putaway</Text>
              </View>
              <Text style={styles.stepSubtitle}>
                Select an in-transit transfer order, scan destination bin, and verify incoming items.
              </Text>
            </View>

            {!selectedDoc ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Select In-Transit Transfer Order:</Text>
                {inTransitDocs.length === 0 ? (
                  <Text style={styles.emptyText}>
                    {isPlantMode
                      ? 'No active in-transit plant transfers found.'
                      : 'No active in-transit warehouse transfers found.'}
                  </Text>
                ) : (
                  inTransitDocs.map(doc => (
                    <TouchableOpacity
                      key={doc.id}
                      style={styles.docCard}
                      onPress={() => handleSelectInTransitDoc(doc)}>
                      <View style={styles.docHeaderRow}>
                        <Text style={styles.docNum}>{doc.document_no}</Text>
                        <View style={styles.inTransitBadge}>
                          <Text style={styles.inTransitBadgeText}>IN-TRANSIT</Text>
                        </View>
                      </View>
                      <Text style={styles.docRoute}>
                        {isPlantMode
                          ? `${doc.plant_code || doc.warehouse_code || 'SRC'} ➔ ${
                              doc.meta_json?.destination_plant_code ||
                              doc.meta_json?.destination_warehouse_code ||
                              'DEST'
                            }`
                          : `${doc.warehouse_code || 'WH-MAIN'} ➔ ${
                              doc.meta_json?.destination_warehouse_code || 'WH-DEST'
                            }`}
                      </Text>
                      {doc.external_reference_no ? (
                        <Text style={styles.docRef}>Ref: {doc.external_reference_no}</Text>
                      ) : null}
                    </TouchableOpacity>
                  ))
                )}
              </View>
            ) : (
              <>
                {/* Active Document Header */}
                <View style={styles.card}>
                  <View style={styles.cardHeaderRow}>
                    <Text style={styles.cardTitle}>Order: {selectedDoc.document_no}</Text>
                    <TouchableOpacity onPress={() => setSelectedDoc(null)}>
                      <Text style={styles.clearListText}>Change Order</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.docRoute}>
                    Route: {selectedDoc.warehouse_code || 'WH-MAIN'} ➔{' '}
                    {selectedDoc.meta_json?.destination_warehouse_code || 'WH-DEST'}
                  </Text>
                </View>

                {/* STEP 4: SCAN DESTINATION BIN */}
                <View style={styles.card}>
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.cardBadge}>
                      <Text style={styles.cardBadgeText}>4</Text>
                    </View>
                    <Text style={styles.cardTitle}>
                      {showRfidFields
                        ? 'RFID Destination Putaway Bin'
                        : 'Scan Destination Putaway Bin'}
                    </Text>
                    {validatedDestinationBin ? (
                      <View style={styles.verifiedTag}>
                        <Text style={styles.verifiedTagText}>✓ Bin Set</Text>
                      </View>
                    ) : null}
                  </View>

                  {showRfidFields ? (
                    <RfidTextField
                      value={destinationBinInput}
                      onChangeText={setDestinationBinInput}
                      placeholder="RFID destination bin tag"
                      right={
                        <TouchableOpacity
                          style={styles.loadBtn}
                          onPress={() =>
                            setValidatedDestinationBin(
                              destinationBinInput.trim().toUpperCase(),
                            )
                          }>
                          <Text style={styles.loadBtnText}>Set</Text>
                        </TouchableOpacity>
                      }
                    />
                  ) : (
                    <View style={styles.inputRow}>
                      <TextInput
                        style={styles.input}
                        placeholder="Scan Destination Bin..."
                        value={destinationBinInput}
                        onChangeText={setDestinationBinInput}
                        autoCapitalize="characters"
                      />
                      <CameraScanButton
                        onPress={() => setScannerTarget('dest_bin')}
                      />
                      <TouchableOpacity
                        style={styles.loadBtn}
                        onPress={() =>
                          setValidatedDestinationBin(
                            destinationBinInput.trim().toUpperCase(),
                          )
                        }>
                        <Text style={styles.loadBtnText}>Set</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {destinationEmptyBins.length > 0 && (
                    <View style={styles.emptyBinsWrap}>
                      <Text style={styles.emptyBinsLabel}>Suggested Empty Bins in Destination WH:</Text>
                      <View style={styles.emptyBinsGrid}>
                        {destinationEmptyBins.map(bin => (
                          <TouchableOpacity
                            key={bin.bin_code}
                            style={[
                              styles.emptyBinChip,
                              validatedDestinationBin === bin.bin_code && styles.emptyBinChipSelected,
                            ]}
                            onPress={() => {
                              setDestinationBinInput(bin.bin_code);
                              setValidatedDestinationBin(bin.bin_code);
                            }}>
                            <Text
                              style={[
                                styles.emptyBinChipText,
                                validatedDestinationBin === bin.bin_code && styles.emptyBinChipTextSelected,
                              ]}>
                              {bin.bin_code}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </View>
                  )}
                </View>

                {/* STEP 5 & 6: RE-SCAN & CONFIRM */}
                {validatedDestinationBin ? (
                  <View style={styles.card}>
                    <View style={styles.cardHeaderRow}>
                      <View style={[styles.cardBadge, {backgroundColor: '#10B981'}]}>
                        <Text style={styles.cardBadgeText}>5</Text>
                      </View>
                      <Text style={styles.cardTitle}>
                        {showRfidFields
                          ? 'RFID Verify at Destination'
                          : 'Re-scan & Verify at Destination'}
                      </Text>
                      <View style={styles.progressTag}>
                        <Text style={styles.progressTagText}>
                          {verifiedReceivingCount}/{totalReceivingCount} Verified
                        </Text>
                      </View>
                    </View>

                    {showRfidFields ? (
                      <RfidTextField
                        value={rescanInput}
                        onChangeText={setRescanInput}
                        placeholder="RFID serial or material tag"
                        right={
                          <TouchableOpacity
                            style={[styles.addQuantBtn, {backgroundColor: '#10B981'}]}
                            onPress={() => handleVerifyInboundItem(rescanInput)}>
                            <Text style={styles.addQuantBtnText}>Verify</Text>
                          </TouchableOpacity>
                        }
                      />
                    ) : (
                      <View style={styles.inputRow}>
                        <TextInput
                          style={styles.input}
                          placeholder="Scan Serial / Material QR..."
                          value={rescanInput}
                          onChangeText={setRescanInput}
                          autoCapitalize="characters"
                        />
                        <CameraScanButton
                          onPress={() => setScannerTarget('rescan_single')}
                        />
                        <TouchableOpacity
                          style={[styles.addQuantBtn, {backgroundColor: '#10B981'}]}
                          onPress={() => handleVerifyInboundItem(rescanInput)}>
                          <Text style={styles.addQuantBtnText}>Verify</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {!showRfidFields ? (
                      <TouchableOpacity
                        style={[styles.continuousScanBtn, {backgroundColor: '#10B981'}]}
                        onPress={() => setScannerTarget('rescan_continuous')}>
                        <Text style={styles.continuousScanBtnText}>
                          ⚡ Continuous Verification Scanner
                        </Text>
                      </TouchableOpacity>
                    ) : null}

                    {/* Step 6: Confirm Button */}
                    <TouchableOpacity
                      style={[
                        styles.confirmTransferBtn,
                        (!isAllReceivingVerified || receiving) && styles.disabledConfirmBtn,
                      ]}
                      disabled={!isAllReceivingVerified || receiving}
                      onPress={handleConfirmInboundReceipt}>
                      {receiving ? (
                        <ActivityIndicator color="#FFF" size="small" />
                      ) : (
                        <Text style={styles.confirmTransferBtnText}>
                          {isAllReceivingVerified
                            ? '✓ CONFIRM & RECEIVE WAREHOUSE TRANSFER'
                            : `VERIFY ALL ITEMS FIRST (${verifiedReceivingCount}/${totalReceivingCount})`}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                ) : null}
              </>
            )}
          </>
        )}
      </ScrollView>

      {!showRfidFields ? (
        <BarcodeScannerModal
          visible={scannerTarget !== null}
          isContinuous={
            scannerTarget === 'serial_continuous' ||
            scannerTarget === 'rescan_continuous'
          }
          continuousCooldownMs={250}
          title={
            scannerTarget === 'source_bin'
              ? 'Scan Source Bin'
              : scannerTarget === 'dest_bin'
              ? 'Scan Destination Bin'
              : scannerTarget === 'serial_continuous'
              ? 'Continuous Scan Serial / Material'
              : scannerTarget === 'rescan_continuous'
              ? 'Continuous Verification Scanner'
              : 'Scan Barcode'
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
  modeTabsRow: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    padding: 4,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  modeTabActive: {
    backgroundColor: '#FFF',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: {width: 0, height: 2},
    shadowRadius: 3,
    elevation: 2,
  },
  modeTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  modeTabTextActive: {
    color: '#0F172A',
  },
  contentContainer: {
    padding: 14,
    paddingBottom: 40,
  },
  stepIndicatorCard: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  stepBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepDotActive: {
    backgroundColor: '#3B82F6',
  },
  stepDotText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  stepHeaderTitle: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700',
  },
  stepSubtitle: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 16,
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
    borderRadius: 12,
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
  lockedCard: {
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  cardBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardBadgeText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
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
  lockedTag: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  lockedTagText: {
    color: '#92400E',
    fontSize: 11,
    fontWeight: '700',
  },
  progressTag: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  progressTagText: {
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
  scanBtn: {
    width: 42,
    height: 42,
    backgroundColor: '#EFF6FF',
    borderColor: '#93C5FD',
    borderWidth: 1,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanBtnText: {
    fontSize: 18,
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
  disabledBtn: {
    opacity: 0.5,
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
  transferListWrap: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  transferListTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#B45309',
    flex: 1,
  },
  clearListText: {
    fontSize: 11,
    color: '#EF4444',
    fontWeight: '600',
  },
  transferItemChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
    marginBottom: 6,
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
  lockListBtn: {
    backgroundColor: '#D97706',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  lockListBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700',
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
  emptyBinsWrap: {
    marginTop: 12,
  },
  emptyBinsLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginBottom: 6,
  },
  emptyBinsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  emptyBinChip: {
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignItems: 'center',
  },
  emptyBinChipSelected: {
    backgroundColor: '#2563EB',
    borderColor: '#1D4ED8',
  },
  emptyBinChipText: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'monospace',
    color: '#0F172A',
  },
  emptyBinChipTextSelected: {
    color: '#FFF',
  },
  confirmTransferBtn: {
    backgroundColor: '#10B981',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 14,
    shadowColor: '#10B981',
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
    fontWeight: '700',
  },
  emptyText: {
    fontSize: 12,
    color: '#64748B',
    fontStyle: 'italic',
    paddingVertical: 12,
  },
  docCard: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  docHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  docNum: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: 'monospace',
    color: '#2563EB',
  },
  inTransitBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  inTransitBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#92400E',
  },
  docRoute: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
  },
  docRef: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
});
