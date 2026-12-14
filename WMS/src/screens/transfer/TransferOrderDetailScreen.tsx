import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';

import BinTransferService, {
  type InventoryQuant,
} from '../../api/binTransferService';
import TransferOrderService, {
  createTransferRequestId,
  lineOpenScanQuantity,
  type TransferOrder,
  type TransferOrderLine,
  type TransferOrderType,
} from '../../api/transferOrderService';
import { ScreenHeader } from '../../components/ScreenHeader';
import { ConfirmActionButton } from '../../components/common/ConfirmActionButton';
import { DetailFieldRow, DetailValue } from '../../components/common/DetailFieldRow';
import { DetailSheet } from '../../components/common/DetailSheet';
import { ListSearchField } from '../../components/common/ListSearchField';
import { SuccessSummaryModal } from '../../components/common/SuccessSummaryModal';
import { BarcodeScannerModal } from '../../components/scanner/BarcodeScannerModal';
import { CameraScanButton } from '../../components/scanner/CameraScanButton';
import { RfidTextField } from '../../components/scanner/RfidTextField';
import { Colors, Radius } from '../../constants';
import { matchMaterialScanToQuant } from '../../utils/bin-transfer-shared';
import {
  parseScannedBatchOrMaterial,
  parseScannedBin,
  parseScannedSerial,
} from '../../utils/putaway-shared';

type ScannerTarget =
  | 'source_bin'
  | 'material'
  | 'dest_bin'
  | 'material_confirm'
  | 'serial_continuous'
  | null;

type GroupPick = {
  lineId: string;
  material_code: string;
  quantity: number;
  uom: string;
  quant: InventoryQuant;
  confirmed: boolean;
  serials: string[];
};

type RouteGroup = {
  key: string;
  source: string;
  dest: string;
  lines: TransferOrderLine[];
};

function routeKey(line: TransferOrderLine, transferType: TransferOrderType) {
  const source = String(line.source_bin_code || '').trim().toUpperCase();
  // WH groups by source bin only; BIN keeps source|dest routes.
  if (transferType === 'WAREHOUSE') {
    return source || '—';
  }
  const dest = String(line.destination_bin_code || '').trim().toUpperCase();
  return `${source}|${dest}`;
}

/** Avoid forced trailing decimals (e.g. 2.000 → 2). */
function formatOpenQty(qty: number, uom?: string | null) {
  const n = Number(qty);
  let value = '0';
  if (Number.isFinite(n)) {
    value = Number.isInteger(n)
      ? String(n)
      : String(parseFloat(n.toFixed(3)));
  }
  const unit = String(uom || '').trim();
  return unit ? `${value} ${unit}` : value;
}

function availableForMaterial(
  quants: InventoryQuant[],
  materialCode: string,
): number {
  return quants
    .filter(q => codesEqual(q.material_code, materialCode))
    .reduce((sum, q) => sum + (Number(q.available_qty) || 0), 0);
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

function codesEqual(a?: string | null, b?: string | null) {
  return (
    String(a || '')
      .trim()
      .toUpperCase() ===
    String(b || '')
      .trim()
      .toUpperCase()
  );
}

function extractMaterialCode(raw: string): string {
  const fromParser = parseScannedBatchOrMaterial(raw);
  if (fromParser) {
    return fromParser.trim().toUpperCase();
  }
  return raw.trim().toUpperCase();
}

function formatRouteLine(order: TransferOrder) {
  const type = order.transfer_type;
  if (type === 'BIN') {
    return [order.source_warehouse_code, order.source_storage_location_code]
      .filter(Boolean)
      .join(' · ');
  }
  if (type === 'WAREHOUSE') {
    return `${order.source_warehouse_code || '—'} → ${
      order.destination_warehouse_code || '—'
    }`;
  }
  if (type === 'PLANT') {
    return `${order.source_warehouse_code || '—'} → ${
      order.destination_plant_code || order.destination_warehouse_code || '—'
    }`;
  }
  return `${order.source_storage_location_code || '—'} → ${
    order.destination_storage_location_code || '—'
  }`;
}

export default function TransferOrderDetailScreen({ navigation, route }: any) {
  const orderId: string = route.params?.orderId;
  const orderNoParam: string | undefined = route.params?.orderNo;
  const transferTypeParam: TransferOrderType | undefined =
    route.params?.transferType;

  const [order, setOrder] = useState<TransferOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeLineId, setActiveLineId] = useState('');
  const [linePickerOpen, setLinePickerOpen] = useState(false);
  const [lineSearch, setLineSearch] = useState('');

  const [sourceBinInput, setSourceBinInput] = useState('');
  const [validatedSourceBin, setValidatedSourceBin] = useState('');
  const [sourceQuants, setSourceQuants] = useState<InventoryQuant[]>([]);
  const [sourceLoading, setSourceLoading] = useState(false);

  const [materialInput, setMaterialInput] = useState('');
  const [groupPicks, setGroupPicks] = useState<GroupPick[]>([]);
  const [materialLoading, setMaterialLoading] = useState(false);

  const [destBinInput, setDestBinInput] = useState('');
  const [validatedDestBin, setValidatedDestBin] = useState('');
  const [destLoading, setDestLoading] = useState(false);
  const [selectedDestWarehouse, setSelectedDestWarehouse] = useState('');
  const [destWhPickerOpen, setDestWhPickerOpen] = useState(false);

  const [confirmMaterialInput, setConfirmMaterialInput] = useState('');
  const [confirmMaterialLoading, setConfirmMaterialLoading] = useState(false);

  const [activeSerialLineId, setActiveSerialLineId] = useState<string | null>(null);
  const [serialsExpanded, setSerialsExpanded] = useState(false);
  const [materialsDetailOpen, setMaterialsDetailOpen] = useState(false);
  const [materialsDetailTab, setMaterialsDetailTab] = useState<
    'remaining' | 'scanned'
  >('remaining');
  const [confirmDetailOpen, setConfirmDetailOpen] = useState(false);
  const [confirmDetailTab, setConfirmDetailTab] = useState<
    'remaining' | 'confirmed'
  >('remaining');
  const [readyConfirmOpen, setReadyConfirmOpen] = useState(false);
  const [lastConfirmedMaterial, setLastConfirmedMaterial] = useState('');

  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);
  const [savingScan, setSavingScan] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [success, setSuccess] = useState<any | null>(null);
  const savingScanRef = useRef(false);

  const orderType: TransferOrderType =
    order?.transfer_type || transferTypeParam || 'BIN';
  const isBin = orderType === 'BIN';
  const isWarehouse = orderType === 'WAREHOUSE';
  const isScanFlow = isBin || isWarehouse;
  const screenTitle = isWarehouse ? 'WH to WH' : 'Bin to Bin';
  const postActionLabel = isWarehouse ? 'Submit Transfer' : 'Confirm Transfer';

  const activeLine = useMemo(() => {
    if (!order?.items?.length) return null;
    return (
      order.items.find(item => item.id === activeLineId) ||
      order.items.find(item => lineOpenScanQuantity(item) > 0) ||
      order.items[0] ||
      null
    );
  }, [order, activeLineId]);

  const routeGroups = useMemo<RouteGroup[]>(() => {
    const map = new Map<string, TransferOrderLine[]>();
    for (const item of order?.items || []) {
      if (lineOpenScanQuantity(item) <= 0) continue;
      const key = routeKey(item, orderType);
      const rows = map.get(key) || [];
      rows.push(item);
      map.set(key, rows);
    }
    return Array.from(map.entries()).map(([key, lines]) => ({
      key,
      source: String(lines[0]?.source_bin_code || '').trim().toUpperCase() || '—',
      dest:
        String(lines[0]?.destination_bin_code || '').trim().toUpperCase() || '—',
      lines,
    }));
  }, [order?.items, orderType]);

  const destWarehouseOptions = useMemo(() => {
    const codes = [
      String(order?.destination_warehouse_code || '').trim().toUpperCase(),
    ].filter(Boolean);
    return Array.from(new Set(codes));
  }, [order?.destination_warehouse_code]);

  const activeRouteGroup = useMemo(() => {
    if (!activeLine) return null;
    return (
      routeGroups.find(group => group.lines.some(line => line.id === activeLine.id)) ||
      null
    );
  }, [activeLine, routeGroups]);

  const routeGroupLines = activeRouteGroup?.lines || (activeLine ? [activeLine] : []);

  const openLineIdsKey = routeGroupLines.map(line => line.id).join('|');
  const openLineIdSet = useMemo(
    () => new Set(openLineIdsKey ? openLineIdsKey.split('|') : []),
    [openLineIdsKey],
  );

  // Drop picks for lines already saved / no longer open (avoids Materials 3/1).
  useEffect(() => {
    setGroupPicks(prev => {
      const next = prev.filter(pick => openLineIdSet.has(pick.lineId));
      return next.length === prev.length ? prev : next;
    });
  }, [openLineIdSet]);

  const activeGroupPicks = useMemo(
    () => groupPicks.filter(pick => openLineIdSet.has(pick.lineId)),
    [groupPicks, openLineIdSet],
  );

  const sourceValidated = Boolean(validatedSourceBin);
  const materialsComplete =
    routeGroupLines.length > 0 &&
    activeGroupPicks.length === routeGroupLines.length;
  // WH: warehouse dropdown only (no dest-bin / confirm-material steps).
  const destValidated = isWarehouse
    ? Boolean(selectedDestWarehouse)
    : Boolean(validatedDestBin);
  const allMaterialsConfirmed =
    materialsComplete && activeGroupPicks.every(pick => pick.confirmed);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  const resetDownstreamFromSource = useCallback(() => {
    setMaterialInput('');
    setGroupPicks([]);
    setDestBinInput('');
    setValidatedDestBin('');
    setSelectedDestWarehouse('');
    setConfirmMaterialInput('');
    setActiveSerialLineId(null);
    setMaterialsDetailOpen(false);
    setMaterialsDetailTab('remaining');
    setConfirmDetailOpen(false);
    setConfirmDetailTab('remaining');
    setLastConfirmedMaterial('');
    setReadyConfirmOpen(false);
  }, []);

  const resetScanState = useCallback(() => {
    setSourceBinInput('');
    setValidatedSourceBin('');
    setSourceQuants([]);
    resetDownstreamFromSource();
  }, [resetDownstreamFromSource]);

  const load = useCallback(async () => {
    if (!orderId) {
      setError('Missing order id.');
      setLoading(false);
      return;
    }
    try {
      setError('');
      const detail = await TransferOrderService.getOrder(orderId);
      setOrder(detail);
      setActiveLineId(current => {
        if (current && detail.items?.some(item => item.id === current)) {
          return current;
        }
        const openLine =
          detail.items?.find(item => lineOpenScanQuantity(item) > 0) ||
          detail.items?.[0];
        return openLine?.id || '';
      });
    } catch (err) {
      console.log('Transfer order detail error:', err);
      setError('Failed to load order.');
      setOrder(null);
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void load();
    }, [load]),
  );

  useEffect(() => {
    resetScanState();
  }, [activeRouteGroup?.key, resetScanState]);

  const formatLineLabel = useCallback((line: TransferOrderLine) => {
    const open = lineOpenScanQuantity(line);
    const code = String(line.material_code || '').trim() || '—';
    return `${code} (${formatOpenQty(open, line.uom)})`;
  }, []);

  const formatRouteGroupLabel = useCallback(
    (group: RouteGroup) => {
      const count = group.lines.length;
      const materialLabel = count === 1 ? 'material' : 'materials';
      if (isWarehouse) {
        return `${group.source} · ${count} ${materialLabel}`;
      }
      return `${group.source} → ${group.dest} · ${count} ${materialLabel}`;
    },
    [isWarehouse],
  );

  const remainingGroupLines = useMemo(
    () =>
      routeGroupLines.filter(
        line => !activeGroupPicks.some(pick => pick.lineId === line.id),
      ),
    [routeGroupLines, activeGroupPicks],
  );

  const scannedCount = activeGroupPicks.length;
  const totalLineCount = routeGroupLines.length;
  const confirmedCount = activeGroupPicks.filter(pick => pick.confirmed).length;
  const remainingConfirmPicks = useMemo(
    () => activeGroupPicks.filter(pick => !pick.confirmed),
    [activeGroupPicks],
  );
  const confirmedPicks = useMemo(
    () => activeGroupPicks.filter(pick => pick.confirmed),
    [activeGroupPicks],
  );

  const pendingScans = useMemo(
    () => (order?.scans || []).filter(scan => scan.state === 'PENDING'),
    [order?.scans],
  );

  const selectNextOpenLine = useCallback(
    (detail: TransferOrder, currentLineIds: string[] = []) => {
      const openLines = (detail.items || []).filter(
        item => lineOpenScanQuantity(item) > 0,
      );
      if (!openLines.length) {
        return;
      }
      const next =
        openLines.find(item => !currentLineIds.includes(item.id)) || openLines[0];
      if (next?.id) {
        setActiveLineId(next.id);
      }
    },
    [],
  );

  const filteredRouteGroups = useMemo(() => {
    const q = lineSearch.trim().toLowerCase();
    if (!q) return routeGroups;
    return routeGroups.filter(group => {
      const label = formatRouteGroupLabel(group).toLowerCase();
      if (label.includes(q)) return true;
      return group.lines.some(line =>
        formatLineLabel(line).toLowerCase().includes(q),
      );
    });
  }, [routeGroups, lineSearch, formatRouteGroupLabel, formatLineLabel]);

  const handleValidateSourceBin = async (raw: string) => {
    if (!activeLine || !order || !activeRouteGroup) return;
    const clean = parseScannedBin(raw);
    if (!clean) {
      Alert.alert('Validation', 'Please scan a valid source bin.');
      return;
    }
    if (activeRouteGroup.source !== '—' && !codesEqual(activeRouteGroup.source, clean)) {
      Alert.alert(
        'Wrong bin',
        `Source bin must be ${activeRouteGroup.source}.`,
      );
      return;
    }

    try {
      setSourceLoading(true);
      setSourceBinInput(clean);
      const quants = await BinTransferService.loadSourceQuants(clean);
      const materialCodes = new Set(
        routeGroupLines.map(line => String(line.material_code || '').toUpperCase()),
      );
      const materialQuants = quants.filter(q =>
        materialCodes.has(String(q.material_code || '').toUpperCase()),
      );

      const missingStockLines = routeGroupLines.filter(line => {
        const needed = lineOpenScanQuantity(line);
        const available = availableForMaterial(quants, line.material_code);
        return available < needed;
      });

      if (missingStockLines.length === routeGroupLines.length) {
        setValidatedSourceBin('');
        setSourceQuants([]);
        const preview = missingStockLines
          .slice(0, 8)
          .map(line => {
            const needed = lineOpenScanQuantity(line);
            const available = availableForMaterial(quants, line.material_code);
            return `• ${line.material_code}: need ${formatOpenQty(
              needed,
              line.uom,
            )}, available ${formatOpenQty(available, line.uom)}`;
          })
          .join('\n');
        const more =
          missingStockLines.length > 8
            ? `\n…and ${missingStockLines.length - 8} more`
            : '';
        Alert.alert(
          'Stock not available',
          `No line material has enough stock in bin ${clean}.\n\n${preview}${more}`,
        );
        return;
      }

      setGroupPicks([]);
      setMaterialInput('');
      setDestBinInput('');
      setValidatedDestBin('');
      setConfirmMaterialInput('');
      setActiveSerialLineId(null);
      setValidatedSourceBin(clean);
      setSourceQuants(materialQuants.length ? materialQuants : quants);

      if (missingStockLines.length > 0) {
        const preview = missingStockLines
          .slice(0, 8)
          .map(line => {
            const needed = lineOpenScanQuantity(line);
            const available = availableForMaterial(quants, line.material_code);
            return `• ${line.material_code}: need ${formatOpenQty(
              needed,
              line.uom,
            )}, available ${formatOpenQty(available, line.uom)}`;
          })
          .join('\n');
        const more =
          missingStockLines.length > 8
            ? `\n…and ${missingStockLines.length - 8} more`
            : '';
        Alert.alert(
          'Partial stock warning',
          `${missingStockLines.length} of ${routeGroupLines.length} materials do not have enough stock in ${clean}.\n\n${preview}${more}\n\nYou can still scan materials that have stock.`,
        );
      }
    } catch (err: any) {
      Alert.alert(
        'Error',
        toAlertString(err?.response?.data?.detail, 'Failed to load source bin.'),
      );
    } finally {
      setSourceLoading(false);
    }
  };

  const handleValidateMaterial = async (raw: string) => {
    if (!sourceValidated || !routeGroupLines.length) return;
    try {
      setMaterialLoading(true);
      const match = matchMaterialScanToQuant(raw, sourceQuants);
      const materialCode = (
        match?.quant.material_code || extractMaterialCode(raw)
      ).toUpperCase();

      const line = routeGroupLines.find(
        item =>
          codesEqual(item.material_code, materialCode) &&
          !activeGroupPicks.some(pick => pick.lineId === item.id),
      );

      if (!line) {
        const inGroup = routeGroupLines.some(item =>
          codesEqual(item.material_code, materialCode),
        );
        const alreadyPending = pendingScans.some(scan =>
          codesEqual(scan.material_code, materialCode),
        );
        if (alreadyPending) {
          Alert.alert(
            'Already saved',
            `Material ${materialCode} is already saved and ready to confirm. Continue with remaining materials.`,
          );
        } else if (inGroup) {
          Alert.alert(
            'Already scanned',
            `Material ${materialCode} is already scanned in this group.`,
          );
        } else {
          Alert.alert(
            'Wrong material',
            `Scanned ${materialCode || '—'} is not in this source → dest group.`,
          );
        }
        return;
      }

      const qty = lineOpenScanQuantity(line);
      const available = availableForMaterial(sourceQuants, materialCode);
      const quant =
        match?.quant ||
        sourceQuants.find(q => codesEqual(q.material_code, materialCode)) ||
        null;

      if (!quant || available <= 0) {
        Alert.alert(
          'Stock not available',
          `Material ${materialCode} has no stock in source bin ${validatedSourceBin}.\n\nRequired: ${formatOpenQty(
            qty,
            line.uom,
          )}\nAvailable: ${formatOpenQty(0, line.uom)}`,
        );
        return;
      }

      if (available < qty) {
        Alert.alert(
          'Insufficient stock',
          `Material ${materialCode} does not have enough stock in ${validatedSourceBin}.\n\nRequired: ${formatOpenQty(
            qty,
            line.uom,
          )}\nAvailable: ${formatOpenQty(available, line.uom)}`,
        );
        return;
      }

      setGroupPicks(prev => [
        ...prev,
        {
          lineId: line.id,
          material_code: line.material_code,
          quantity: qty,
          uom: line.uom,
          quant,
          // WH skips confirm-material re-scan; serials still required when managed.
          confirmed: isWarehouse ? !quant.is_serial_managed : false,
          serials: [],
        },
      ]);
      setMaterialInput('');
      if (!isWarehouse) {
        setValidatedDestBin('');
        setDestBinInput('');
        setSelectedDestWarehouse('');
      }
      setConfirmMaterialInput('');
      if (isWarehouse && quant.is_serial_managed) {
        setActiveSerialLineId(line.id);
      } else {
        setActiveSerialLineId(null);
      }
    } finally {
      setMaterialLoading(false);
    }
  };

  const handleSelectDestWarehouse = (warehouseCode: string) => {
    if (!materialsComplete) return;
    const clean = String(warehouseCode || '').trim().toUpperCase();
    if (!clean) return;
    if (
      destWarehouseOptions.length > 0 &&
      !destWarehouseOptions.some(code => codesEqual(code, clean))
    ) {
      Alert.alert(
        'Wrong warehouse',
        `Destination warehouse must be ${destWarehouseOptions.join(' / ')}.`,
      );
      return;
    }
    setSelectedDestWarehouse(clean);
    setDestWhPickerOpen(false);
  };

  const handleValidateDestBin = async (raw: string) => {
    if (!activeLine || !order || !materialsComplete) return;
    if (isWarehouse && !selectedDestWarehouse) {
      Alert.alert('Validation', 'Select destination warehouse first.');
      return;
    }
    if (isBin && !activeRouteGroup) return;

    const clean = parseScannedBin(raw);
    if (!clean) {
      Alert.alert('Validation', 'Please scan a valid destination bin.');
      return;
    }
    if (codesEqual(clean, validatedSourceBin)) {
      Alert.alert('Invalid destination', 'Destination bin cannot be the same as source bin.');
      return;
    }
    if (
      isBin &&
      activeRouteGroup &&
      activeRouteGroup.dest !== '—' &&
      !codesEqual(activeRouteGroup.dest, clean)
    ) {
      Alert.alert(
        'Wrong bin',
        `Destination bin must be ${activeRouteGroup.dest}.`,
      );
      return;
    }

    try {
      setDestLoading(true);
      setDestBinInput(clean);
      const binInfo = await BinTransferService.lookupBin(clean);
      const destWh = String(binInfo?.warehouse_code || '').trim().toUpperCase();
      const destSl = String(binInfo?.storage_location_code || '').trim().toUpperCase();

      if (isWarehouse) {
        const expectedWh = selectedDestWarehouse.toUpperCase();
        if (expectedWh && destWh && destWh !== expectedWh) {
          Alert.alert(
            'Warehouse mismatch',
            `Destination bin is in ${destWh}. Expected ${expectedWh}.`,
          );
          setValidatedDestBin('');
          return;
        }
      } else {
        const orderWh = String(order.source_warehouse_code || '').trim().toUpperCase();
        const orderSl = String(order.source_storage_location_code || '').trim().toUpperCase();
        if (orderWh && destWh && destWh !== orderWh) {
          Alert.alert('Warehouse mismatch', `Destination bin is in ${destWh}.`);
          setValidatedDestBin('');
          return;
        }
        if (orderSl && destSl && destSl !== orderSl) {
          Alert.alert('Storage location mismatch', `Destination bin is in ${destSl}.`);
          setValidatedDestBin('');
          return;
        }
      }

      setValidatedDestBin(clean);
      setConfirmMaterialInput('');
      setLastConfirmedMaterial('');
      setGroupPicks(prev =>
        prev.map(pick => ({ ...pick, confirmed: false, serials: [] })),
      );
      setActiveSerialLineId(null);
    } catch (err: any) {
      setValidatedDestBin('');
      Alert.alert(
        'Bin not found',
        toAlertString(err?.response?.data?.detail, `Bin '${clean}' was not found.`),
      );
    } finally {
      setDestLoading(false);
    }
  };

  const persistGroupScans = useCallback(
    async (picks: GroupPick[]) => {
      if (
        savingScanRef.current ||
        !order ||
        !validatedSourceBin ||
        picks.length === 0
      ) {
        return false;
      }
      if (isBin && !validatedDestBin) return false;
      if (isWarehouse && !selectedDestWarehouse) return false;

      for (const pick of picks) {
        if (!pick.confirmed) return false;
        if (pick.quant.is_serial_managed && pick.serials.length !== pick.quantity) {
          return false;
        }
      }

      const lineIds = picks.map(pick => pick.lineId);
      savingScanRef.current = true;
      setSavingScan(true);
      const savedLineIds: string[] = [];
      let updated: TransferOrder | null = null;
      let failedPick: GroupPick | null = null;
      let failDetail = '';

      try {
        for (const pick of picks) {
          try {
            updated = await TransferOrderService.scan(order.id, {
              request_id: createTransferRequestId(),
              order_item_id: pick.lineId,
              material_code: pick.material_code,
              quantity: String(pick.quantity),
              source_bin_code: validatedSourceBin,
              ...(isBin ? { destination_bin_code: validatedDestBin } : {}),
              quant_id: pick.quant.id,
              batch_code: pick.quant.batch_code || null,
              su_no: pick.quant.su_no || null,
              serial_numbers: pick.quant.is_serial_managed ? pick.serials : [],
            });
            savedLineIds.push(pick.lineId);
          } catch (err: any) {
            failedPick = pick;
            failDetail = toAlertString(
              err?.response?.data?.detail,
              'Failed to save scan.',
            );
            break;
          }
        }

        if (failedPick) {
          const failed = failedPick;
          if (updated) {
            setOrder(updated);
          } else {
            await load();
          }

          // Keep only unsaved materials; clear confirm so operator can retry.
          setGroupPicks(prev =>
            prev
              .filter(pick => !savedLineIds.includes(pick.lineId))
              .map(pick =>
                pick.lineId === failed.lineId
                  ? { ...pick, confirmed: false, serials: [] }
                  : pick,
              ),
          );
          setValidatedDestBin('');
          setDestBinInput('');
          if (isWarehouse) {
            setSelectedDestWarehouse('');
          }
          setConfirmMaterialInput('');
          setActiveSerialLineId(null);

          const lower = failDetail.toLowerCase();
          const stockRelated =
            lower.includes('stock') ||
            lower.includes('insufficient') ||
            lower.includes('available') ||
            lower.includes('quantity');
          const retryHint = isWarehouse
            ? 'Re-select destination warehouse and confirm the remaining materials.'
            : 'Re-scan destination and confirm the remaining materials.';
          Alert.alert(
            stockRelated ? 'Stock not available' : 'Scan failed',
            stockRelated
              ? `Material ${failed.material_code} could not be saved.\n\nRequired: ${formatOpenQty(
                  failed.quantity,
                  failed.uom,
                )}\n\n${failDetail}\n\nSaved materials stay ready to ${postActionLabel.toLowerCase()}. ${retryHint}`
              : `${failDetail}\n\nSaved materials stay ready to ${postActionLabel.toLowerCase()}. Continue with remaining materials.`,
          );
          return false;
        }

        if (updated) {
          setOrder(updated);
          resetScanState();
          selectNextOpenLine(updated, lineIds);
        }
        return true;
      } catch (err: any) {
        Alert.alert(
          'Scan failed',
          toAlertString(err?.response?.data?.detail, 'Failed to save scan.'),
        );
        await load();
        setGroupPicks(prev =>
          prev.filter(pick => !savedLineIds.includes(pick.lineId)),
        );
        setValidatedDestBin('');
        setDestBinInput('');
        if (isWarehouse) {
          setSelectedDestWarehouse('');
        }
        setConfirmMaterialInput('');
        setActiveSerialLineId(null);
        return false;
      } finally {
        savingScanRef.current = false;
        setSavingScan(false);
      }
    },
    [
      order,
      validatedSourceBin,
      validatedDestBin,
      selectedDestWarehouse,
      isBin,
      isWarehouse,
      postActionLabel,
      resetScanState,
      selectNextOpenLine,
      load,
    ],
  );

  const handleConfirmMaterial = async (raw: string) => {
    if (!destValidated || activeGroupPicks.length === 0) return;
    try {
      setConfirmMaterialLoading(true);
      const materialCode = extractMaterialCode(raw).toUpperCase();
      const pickIndex = activeGroupPicks.findIndex(
        pick =>
          codesEqual(pick.material_code, materialCode) && !pick.confirmed,
      );
      if (pickIndex < 0) {
        const already = activeGroupPicks.some(
          pick =>
            codesEqual(pick.material_code, materialCode) && pick.confirmed,
        );
        Alert.alert(
          already ? 'Already confirmed' : 'Material mismatch',
          already
            ? `Material ${materialCode} is already confirmed. Scan a remaining material.`
            : `Scan a remaining material from this group. Got ${materialCode || '—'}.`,
        );
        return;
      }

      const targetId = activeGroupPicks[pickIndex].lineId;
      const nextPicks = groupPicks.map(pick =>
        pick.lineId === targetId ? { ...pick, confirmed: true } : pick,
      );
      const nextActive = nextPicks.filter(pick => openLineIdSet.has(pick.lineId));
      setGroupPicks(nextPicks);
      setConfirmMaterialInput('');
      setLastConfirmedMaterial(materialCode);

      const pick = nextActive.find(row => row.lineId === targetId);
      if (!pick) return;
      if (pick.quant.is_serial_managed) {
        setActiveSerialLineId(pick.lineId);
        return;
      }

      const ready =
        nextActive.length === routeGroupLines.length &&
        nextActive.every(row => row.confirmed) &&
        nextActive.every(row =>
          row.quant.is_serial_managed
            ? row.serials.length === row.quantity
            : true,
        );
      if (ready) {
        await persistGroupScans(nextActive);
      }
    } finally {
      setConfirmMaterialLoading(false);
    }
  };

  const handleAddSerial = async (raw: string, continuous = false) => {
    if (!activeSerialLineId) return;
    const sn = parseScannedSerial(raw);
    if (!sn) {
      if (!continuous) {
        Alert.alert('Validation', 'Please scan a valid serial.');
      }
      return;
    }
    const upper = sn.toUpperCase();
    const pick = activeGroupPicks.find(row => row.lineId === activeSerialLineId);
    if (!pick) return;

    if (pick.serials.includes(upper)) {
      if (!continuous) {
        Alert.alert('Duplicate', `Serial ${upper} already added.`);
      }
      return;
    }
    if (pick.serials.length >= pick.quantity) {
      if (!continuous) {
        Alert.alert(
          'Quantity complete',
          `Scan exactly ${pick.quantity} serials for ${pick.material_code}.`,
        );
      }
      return;
    }

    const nextSerials = [...pick.serials, upper];
    const serialsComplete = nextSerials.length === pick.quantity;
    const nextPicks = groupPicks.map(row =>
      row.lineId === activeSerialLineId
        ? {
            ...row,
            serials: nextSerials,
            confirmed: isWarehouse && serialsComplete ? true : row.confirmed,
          }
        : row,
    );
    const nextActive = nextPicks.filter(row => openLineIdSet.has(row.lineId));
    setGroupPicks(nextPicks);

    if (serialsComplete) {
      const nextSerialLine = nextActive.find(
        row =>
          row.quant.is_serial_managed &&
          row.serials.length < row.quantity,
      );
      setActiveSerialLineId(nextSerialLine?.lineId || null);

      // BIN auto-saves after confirm+serials; WH waits for Confirm Transfer.
      if (isWarehouse) {
        return;
      }

      const ready =
        nextActive.length === routeGroupLines.length &&
        nextActive.every(row => row.confirmed) &&
        nextActive.every(row =>
          row.quant.is_serial_managed
            ? row.serials.length === row.quantity
            : true,
        );
      if (ready) {
        await persistGroupScans(nextActive);
      }
    }
  };

  const handleRemoveSerial = (serialCode: string) => {
    if (!activeSerialLineId) return;
    setGroupPicks(prev =>
      prev.map(row =>
        row.lineId === activeSerialLineId
          ? { ...row, serials: row.serials.filter(s => s !== serialCode) }
          : row,
      ),
    );
  };

  const whGroupReady =
    isWarehouse &&
    materialsComplete &&
    activeGroupPicks.length > 0 &&
    activeGroupPicks.every(pick =>
      pick.quant.is_serial_managed
        ? pick.serials.length === pick.quantity
        : true,
    );

  const canPostConfirm = isWarehouse
    ? !savingScan &&
      !confirmLoading &&
      Boolean(selectedDestWarehouse) &&
      (pendingScans.length > 0 || whGroupReady)
    : pendingScans.length > 0 && !savingScan && !confirmLoading;

  const activeSerialPick = activeGroupPicks.find(
    pick => pick.lineId === activeSerialLineId,
  );

  const handlePostConfirm = async () => {
    if (!order) return;

    if (isWarehouse) {
      if (!selectedDestWarehouse) {
        Alert.alert('Validation', 'Select destination warehouse first.');
        return;
      }
      if (!whGroupReady && pendingScans.length === 0) {
        Alert.alert('Validation', 'Scan all materials before confirming.');
        return;
      }

      try {
        setConfirmLoading(true);
        setReadyConfirmOpen(false);

        let working = order;
        if (whGroupReady) {
          const picks = activeGroupPicks.map(pick => ({
            ...pick,
            confirmed: true,
          }));
          const saved = await persistGroupScans(picks);
          if (!saved) {
            return;
          }
          working = await TransferOrderService.getOrder(order.id);
          setOrder(working);
        }

        const pending = (working.scans || []).filter(
          scan => scan.state === 'PENDING',
        );
        if (pending.length === 0) {
          Alert.alert('Confirmation Failed', 'No saved scans to confirm.');
          return;
        }

        // Source-side submit: dispatch only → IN_TRANSIT. Web receives later.
        const updated = await TransferOrderService.dispatch(
          working.id,
          createTransferRequestId(),
        );

        setOrder(updated);
        setSuccess({
          orderNo: updated.order_no,
          scanCount: pending.length,
          status: updated.status,
        });
      } catch (err: any) {
        Alert.alert(
          'Submit Failed',
          toAlertString(
            err?.response?.data?.detail,
            'Failed to submit warehouse transfer.',
          ),
        );
        await load();
      } finally {
        setConfirmLoading(false);
      }
      return;
    }

    if (pendingScans.length === 0) return;

    const scanCount = pendingScans.length;
    try {
      setConfirmLoading(true);
      setReadyConfirmOpen(false);
      const updated = await TransferOrderService.confirm(
        order.id,
        createTransferRequestId(),
      );
      setOrder(updated);
      setSuccess({
        orderNo: updated.order_no,
        scanCount,
        status: updated.status,
      });
    } catch (err: any) {
      Alert.alert(
        'Confirmation Failed',
        toAlertString(
          err?.response?.data?.detail,
          'Failed to confirm transfer.',
        ),
      );
      await load();
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleDeleteScan = (scanId: string) => {
    if (!order) return;
    Alert.alert('Remove scan', 'Remove this saved scan before confirm?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              const updated = await TransferOrderService.deleteScan(
                order.id,
                scanId,
              );
              setOrder(updated);
              const stillPending = (updated.scans || []).some(
                scan => scan.state === 'PENDING',
              );
              if (!stillPending) {
                setReadyConfirmOpen(false);
              }
            } catch (err: any) {
              Alert.alert(
                'Delete failed',
                toAlertString(
                  err?.response?.data?.detail,
                  'Failed to delete scan.',
                ),
              );
            }
          })();
        },
      },
    ]);
  };

  const handleSuccessClose = () => {
    setSuccess(null);
    const stillOpen = (order?.items || []).some(
      item => lineOpenScanQuantity(item) > 0,
    );
    // WH/Plant stay IN_TRANSIT until web receive; leave when nothing left to scan.
    if (
      !stillOpen ||
      order?.status === 'COMPLETED' ||
      (isWarehouse && order?.status === 'IN_TRANSIT' && !stillOpen)
    ) {
      navigation.goBack();
      return;
    }
    resetScanState();
    void load();
  };

  const handleScannerResult = async (scannedValue: string) => {
    const target = scannerTarget;
    if (target === 'source_bin') {
      setScannerTarget(null);
      await handleValidateSourceBin(scannedValue);
    } else if (target === 'material') {
      setScannerTarget(null);
      await handleValidateMaterial(scannedValue);
    } else if (target === 'dest_bin') {
      setScannerTarget(null);
      await handleValidateDestBin(scannedValue);
    } else if (target === 'material_confirm') {
      setScannerTarget(null);
      await handleConfirmMaterial(scannedValue);
    } else if (target === 'serial_continuous') {
      await handleAddSerial(scannedValue, true);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScreenHeader title={screenTitle} onBack={() => navigation.goBack()} />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !order) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScreenHeader title={screenTitle} onBack={() => navigation.goBack()} />
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error || 'Order not found.'}</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Plant / storage-location keep a simple read-only detail for now.
  if (!isScanFlow) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScreenHeader
          title={order.order_no || orderNoParam || 'Order Detail'}
          onBack={() => navigation.goBack()}
        />
        <ScrollView contentContainerStyle={styles.contentContainer}>
          <DetailSheet>
            <DetailFieldRow label="Order No">
              <DetailValue>{order.order_no}</DetailValue>
            </DetailFieldRow>
            <DetailFieldRow label="Route">
              <DetailValue>{formatRouteLine(order)}</DetailValue>
            </DetailFieldRow>
          </DetailSheet>
          <Text style={styles.hint}>
            Scan for this order type will be available next.
          </Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader title={screenTitle} onBack={() => navigation.goBack()} />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <DetailSheet>
          <DetailFieldRow label="Order No">
            <DetailValue>{order.order_no || orderNoParam || '—'}</DetailValue>
          </DetailFieldRow>

          <DetailFieldRow label="Line Item">
            <TouchableOpacity
              style={styles.dropdownTrigger}
              activeOpacity={0.75}
              onPress={() => {
                setLineSearch('');
                setLinePickerOpen(true);
              }}>
              <Text style={styles.dropdownTriggerText} numberOfLines={1}>
                {activeRouteGroup
                  ? formatRouteGroupLabel(activeRouteGroup)
                  : 'Select line item'}
              </Text>
              <Text style={styles.dropdownChevron}>▾</Text>
            </TouchableOpacity>
          </DetailFieldRow>

          {activeRouteGroup ? (
            <DetailFieldRow label="Planned">
              <DetailValue>
                {isWarehouse
                  ? `${order.source_warehouse_code || '—'} → ${
                      order.destination_warehouse_code || '—'
                    }`
                  : `${activeRouteGroup.source} → ${activeRouteGroup.dest}`}
              </DetailValue>
            </DetailFieldRow>
          ) : null}

          <DetailFieldRow label="Source Bin">
            <View style={styles.scanFieldGroup}>
              <RfidTextField
                style={styles.noMarginField}
                showLabel={false}
                showClear={false}
                neutral
                compact
                value={sourceBinInput}
                placeholder={
                  activeRouteGroup?.source && activeRouteGroup.source !== '—'
                    ? `Scan ${activeRouteGroup.source}`
                    : 'Scan source bin'
                }
                validated={sourceValidated}
                onChangeText={text => {
                  setSourceBinInput(text);
                  if (validatedSourceBin && text !== validatedSourceBin) {
                    setValidatedSourceBin('');
                    setSourceQuants([]);
                    resetDownstreamFromSource();
                  }
                }}
                onScan={handleValidateSourceBin}
                right={
                  sourceLoading ? (
                    <View style={styles.inputSpinnerContainer}>
                      <ActivityIndicator size="small" color={Colors.primary} />
                    </View>
                  ) : null
                }
              />
              <CameraScanButton
                onPress={() => setScannerTarget('source_bin')}
                disabled={sourceLoading || !activeLine}
                label=""
                compact
              />
            </View>
          </DetailFieldRow>

          <DetailFieldRow label="Material">
            <View style={styles.scanFieldGroup}>
              <RfidTextField
                style={styles.noMarginField}
                showLabel={false}
                showClear={false}
                neutral
                compact
                value={materialInput}
                placeholder={
                  materialsComplete ? 'All scanned' : 'Scan material'
                }
                validated={materialsComplete}
                editable={sourceValidated && !materialsComplete && !materialLoading}
                active={sourceValidated && !materialsComplete}
                onChangeText={setMaterialInput}
                onScan={handleValidateMaterial}
                right={
                  materialLoading ? (
                    <View style={styles.inputSpinnerContainer}>
                      <ActivityIndicator size="small" color={Colors.primary} />
                    </View>
                  ) : null
                }
              />
              <CameraScanButton
                onPress={() => setScannerTarget('material')}
                disabled={!sourceValidated || materialsComplete || materialLoading}
                label=""
                compact
              />
            </View>
          </DetailFieldRow>

          {sourceValidated && totalLineCount > 0 ? (
            <View style={styles.progressBlock}>
              <View style={styles.progressHeader}>
                <Text style={styles.progressTitle}>
                  Materials {scannedCount}/{totalLineCount}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setMaterialsDetailTab(
                      remainingGroupLines.length > 0 ? 'remaining' : 'scanned',
                    );
                    setMaterialsDetailOpen(true);
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Text style={styles.progressLink}>View details</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          {isWarehouse ? (
            <DetailFieldRow label="Dest. WH">
              <TouchableOpacity
                style={[
                  styles.dropdownTrigger,
                  selectedDestWarehouse
                    ? styles.dropdownTriggerValidated
                    : null,
                  !materialsComplete && styles.dropdownTriggerDisabled,
                ]}
                activeOpacity={0.75}
                disabled={!materialsComplete}
                onPress={() => setDestWhPickerOpen(true)}>
                <Text
                  style={[
                    styles.dropdownTriggerText,
                    !selectedDestWarehouse && styles.dropdownPlaceholder,
                  ]}
                  numberOfLines={1}>
                  {selectedDestWarehouse ||
                    (destWarehouseOptions[0]
                      ? `Select ${destWarehouseOptions[0]}`
                      : 'Select destination warehouse')}
                </Text>
                <Text style={styles.dropdownChevron}>▾</Text>
              </TouchableOpacity>
            </DetailFieldRow>
          ) : (
            <DetailFieldRow label="Destination">
              <View style={styles.scanFieldGroup}>
                <RfidTextField
                  style={styles.noMarginField}
                  showLabel={false}
                  showClear={false}
                  neutral
                  compact
                  value={destBinInput}
                  placeholder={
                    activeRouteGroup?.dest && activeRouteGroup.dest !== '—'
                      ? `Scan ${activeRouteGroup.dest}`
                      : 'Scan destination'
                  }
                  validated={destValidated}
                  editable={materialsComplete && !destLoading}
                  active={materialsComplete}
                  onChangeText={text => {
                    setDestBinInput(text);
                    if (validatedDestBin && text !== validatedDestBin) {
                      setValidatedDestBin('');
                      setConfirmMaterialInput('');
                      setLastConfirmedMaterial('');
                      setGroupPicks(prev =>
                        prev.map(pick => ({
                          ...pick,
                          confirmed: false,
                          serials: [],
                        })),
                      );
                      setActiveSerialLineId(null);
                    }
                  }}
                  onScan={handleValidateDestBin}
                  right={
                    destLoading ? (
                      <View style={styles.inputSpinnerContainer}>
                        <ActivityIndicator size="small" color={Colors.primary} />
                      </View>
                    ) : null
                  }
                />
                <CameraScanButton
                  onPress={() => setScannerTarget('dest_bin')}
                  disabled={!materialsComplete || destLoading}
                  label=""
                  compact
                />
              </View>
            </DetailFieldRow>
          )}

          {!isWarehouse ? (
            <>
              <DetailFieldRow label="Confirm Material">
                <View style={styles.scanFieldGroup}>
                  <RfidTextField
                    style={styles.noMarginField}
                    showLabel={false}
                    showClear={false}
                    neutral
                    compact
                    value={confirmMaterialInput}
                    placeholder={
                      allMaterialsConfirmed
                        ? 'All confirmed'
                        : `Confirm (${confirmedCount}/${totalLineCount})`
                    }
                    validated={allMaterialsConfirmed}
                    editable={
                      destValidated &&
                      !allMaterialsConfirmed &&
                      !confirmMaterialLoading
                    }
                    active={destValidated && !allMaterialsConfirmed}
                    onChangeText={setConfirmMaterialInput}
                    onScan={handleConfirmMaterial}
                    right={
                      confirmMaterialLoading ? (
                        <View style={styles.inputSpinnerContainer}>
                          <ActivityIndicator
                            size="small"
                            color={Colors.primary}
                          />
                        </View>
                      ) : null
                    }
                  />
                  <CameraScanButton
                    onPress={() => setScannerTarget('material_confirm')}
                    disabled={
                      !destValidated ||
                      allMaterialsConfirmed ||
                      confirmMaterialLoading
                    }
                    label=""
                    compact
                  />
                </View>
              </DetailFieldRow>

              {destValidated && materialsComplete ? (
                <View style={styles.progressBlock}>
                  <View style={styles.progressHeader}>
                    <Text style={styles.progressTitle}>
                      Confirmed {confirmedCount}/{totalLineCount}
                    </Text>
                    <TouchableOpacity
                      onPress={() => {
                        setConfirmDetailTab(
                          remainingConfirmPicks.length > 0
                            ? 'remaining'
                            : 'confirmed',
                        );
                        setConfirmDetailOpen(true);
                      }}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Text style={styles.progressLink}>View</Text>
                    </TouchableOpacity>
                  </View>
                  {lastConfirmedMaterial && !allMaterialsConfirmed ? (
                    <Text style={styles.progressHint} numberOfLines={1}>
                      Last confirmed: {lastConfirmedMaterial}
                    </Text>
                  ) : null}
                  {allMaterialsConfirmed ? (
                    <Text style={styles.progressHintDone}>
                      All materials confirmed
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </>
          ) : null}

          {activeSerialPick ? (
            <>
              <DetailFieldRow label="Serial">
                <View style={styles.scanFieldGroup}>
                  <RfidTextField
                    style={styles.noMarginField}
                    showLabel={false}
                    showClear={false}
                    neutral
                    compact
                    value=""
                    placeholder={`${activeSerialPick.material_code} (${activeSerialPick.serials.length}/${activeSerialPick.quantity})`}
                    active
                    onChangeText={() => undefined}
                    onScan={value => handleAddSerial(value)}
                  />
                  <CameraScanButton
                    onPress={() => setScannerTarget('serial_continuous')}
                    label=""
                    compact
                  />
                </View>
              </DetailFieldRow>
              {activeSerialPick.serials.length > 0 ? (
                <View style={styles.serialListContainer}>
                  <TouchableOpacity
                    style={styles.serialListHeader}
                    activeOpacity={0.7}
                    onPress={() => setSerialsExpanded(prev => !prev)}>
                    <Text style={styles.serialListTitle}>
                      Scanned Serial ({activeSerialPick.serials.length})
                    </Text>
                    <Text style={styles.serialListArrow}>
                      {serialsExpanded ? '▲' : '▼'}
                    </Text>
                  </TouchableOpacity>
                  {serialsExpanded
                    ? activeSerialPick.serials.map((sn, idx) => (
                        <View key={sn} style={styles.serialRow}>
                          <Text style={styles.serialIndexText}>{idx + 1}.</Text>
                          <Text style={styles.serialRowText} numberOfLines={1}>
                            {sn}
                          </Text>
                          <TouchableOpacity
                            onPress={() => handleRemoveSerial(sn)}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                            <Text style={styles.chipRemoveText}>×</Text>
                          </TouchableOpacity>
                        </View>
                      ))
                    : null}
                </View>
              ) : null}
            </>
          ) : null}

          {savingScan ? (
            <View style={styles.inlineLoadingRow}>
              <ActivityIndicator size="small" color={Colors.primary} />
              <Text style={styles.inlineLoadingText}>Saving scan…</Text>
            </View>
          ) : null}

          {pendingScans.length > 0 ? (
            <View style={styles.readyBlock}>
              <View style={styles.readyHeader}>
                <Text style={styles.readyTitle}>
                  Ready to {postActionLabel.toLowerCase()} ({pendingScans.length})
                </Text>
                <TouchableOpacity
                  onPress={() => setReadyConfirmOpen(true)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Text style={styles.readyLink}>View</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          <ConfirmActionButton
            title={
              pendingScans.length > 0
                ? `${postActionLabel} (${pendingScans.length})`
                : postActionLabel
            }
            onPress={() => void handlePostConfirm()}
            loading={confirmLoading}
            disabled={!canPostConfirm}
          />
        </DetailSheet>
      </ScrollView>

      <Modal
        visible={linePickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLinePickerOpen(false)}>
        <Pressable
          style={styles.pickerOverlay}
          onPress={() => setLinePickerOpen(false)}>
          <Pressable style={styles.pickerSheet} onPress={e => e.stopPropagation()}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>
                {isWarehouse ? 'Select Source Bin' : 'Select Line Item'}
              </Text>
              <TouchableOpacity onPress={() => setLinePickerOpen(false)}>
                <Text style={styles.pickerCloseText}>Close</Text>
              </TouchableOpacity>
            </View>
            <ListSearchField
              value={lineSearch}
              onChangeText={setLineSearch}
              placeholder="Search material or bin route..."
              containerStyle={styles.pickerSearchInput}
            />
            <ScrollView
              style={styles.pickerList}
              keyboardShouldPersistTaps="handled">
              {filteredRouteGroups.length === 0 ? (
                <Text style={styles.pickerEmptyText}>No matching lines</Text>
              ) : (
                filteredRouteGroups.map(group => {
                  const selected = group.key === activeRouteGroup?.key;
                  return (
                    <TouchableOpacity
                      key={group.key}
                      style={[
                        styles.pickerOption,
                        selected && styles.pickerOptionSelected,
                      ]}
                      activeOpacity={0.75}
                      onPress={() => {
                        setActiveLineId(group.lines[0]?.id || '');
                        setLinePickerOpen(false);
                      }}>
                      <Text
                        style={[
                          styles.pickerOptionText,
                          selected && styles.pickerOptionTextSelected,
                        ]}
                        numberOfLines={2}>
                        {formatRouteGroupLabel(group)}
                      </Text>
                      <Text style={styles.pickerOptionSubText} numberOfLines={2}>
                        {group.lines.map(line => formatLineLabel(line)).join(', ')}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={materialsDetailOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMaterialsDetailOpen(false)}>
        <Pressable
          style={styles.pickerOverlay}
          onPress={() => setMaterialsDetailOpen(false)}>
          <Pressable
            style={styles.materialsSheet}
            onPress={e => e.stopPropagation()}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>
                Materials ({scannedCount}/{totalLineCount})
              </Text>
              <TouchableOpacity onPress={() => setMaterialsDetailOpen(false)}>
                <Text style={styles.pickerCloseText}>Close</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.materialsTabs}>
              <TouchableOpacity
                style={[
                  styles.materialsTab,
                  materialsDetailTab === 'remaining' && styles.materialsTabActive,
                ]}
                onPress={() => setMaterialsDetailTab('remaining')}>
                <Text
                  style={[
                    styles.materialsTabText,
                    materialsDetailTab === 'remaining' &&
                      styles.materialsTabTextActive,
                  ]}>
                  Remaining ({remainingGroupLines.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.materialsTab,
                  materialsDetailTab === 'scanned' && styles.materialsTabActive,
                ]}
                onPress={() => setMaterialsDetailTab('scanned')}>
                <Text
                  style={[
                    styles.materialsTabText,
                    materialsDetailTab === 'scanned' &&
                      styles.materialsTabTextActive,
                  ]}>
                  Scanned ({scannedCount})
                </Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              style={styles.materialsList}
              keyboardShouldPersistTaps="handled">
              {materialsDetailTab === 'remaining' ? (
                remainingGroupLines.length === 0 ? (
                  <Text style={styles.pickerEmptyText}>
                    All materials scanned
                  </Text>
                ) : (
                  remainingGroupLines.map(line => {
                    const available = availableForMaterial(
                      sourceQuants,
                      line.material_code,
                    );
                    const needed = lineOpenScanQuantity(line);
                    const short = available < needed;
                    return (
                      <View key={line.id} style={styles.materialsRow}>
                        <Text style={styles.materialsRowTitle} numberOfLines={1}>
                          {line.material_code}
                        </Text>
                        <Text style={styles.materialsRowMeta}>
                          Need {formatOpenQty(needed, line.uom)} · Avail{' '}
                          {formatOpenQty(available, line.uom)}
                          {short ? ' · low stock' : ''}
                        </Text>
                      </View>
                    );
                  })
                )
              ) : activeGroupPicks.length === 0 ? (
                <Text style={styles.pickerEmptyText}>No materials scanned yet</Text>
              ) : (
                activeGroupPicks.map(pick => (
                  <View key={pick.lineId} style={styles.materialsRow}>
                    <Text style={styles.materialsRowTitleDone} numberOfLines={1}>
                      ✓ {pick.material_code}
                    </Text>
                    <Text style={styles.materialsRowMeta}>
                      {formatOpenQty(pick.quantity, pick.uom)}
                      {pick.confirmed ? ' · confirmed' : ' · pending confirm'}
                    </Text>
                  </View>
                ))
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={confirmDetailOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmDetailOpen(false)}>
        <Pressable
          style={styles.pickerOverlay}
          onPress={() => setConfirmDetailOpen(false)}>
          <Pressable
            style={styles.materialsSheet}
            onPress={e => e.stopPropagation()}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>
                Confirm ({confirmedCount}/{totalLineCount})
              </Text>
              <TouchableOpacity onPress={() => setConfirmDetailOpen(false)}>
                <Text style={styles.pickerCloseText}>Close</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.materialsTabs}>
              <TouchableOpacity
                style={[
                  styles.materialsTab,
                  confirmDetailTab === 'remaining' && styles.materialsTabActive,
                ]}
                onPress={() => setConfirmDetailTab('remaining')}>
                <Text
                  style={[
                    styles.materialsTabText,
                    confirmDetailTab === 'remaining' &&
                      styles.materialsTabTextActive,
                  ]}>
                  To confirm ({remainingConfirmPicks.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.materialsTab,
                  confirmDetailTab === 'confirmed' && styles.materialsTabActive,
                ]}
                onPress={() => setConfirmDetailTab('confirmed')}>
                <Text
                  style={[
                    styles.materialsTabText,
                    confirmDetailTab === 'confirmed' &&
                      styles.materialsTabTextActive,
                  ]}>
                  Confirmed ({confirmedCount})
                </Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              style={styles.materialsList}
              keyboardShouldPersistTaps="handled">
              {confirmDetailTab === 'remaining' ? (
                remainingConfirmPicks.length === 0 ? (
                  <Text style={styles.pickerEmptyText}>
                    All materials confirmed
                  </Text>
                ) : (
                  remainingConfirmPicks.map(pick => (
                    <View key={pick.lineId} style={styles.materialsRow}>
                      <Text style={styles.materialsRowTitle} numberOfLines={1}>
                        {pick.material_code}
                      </Text>
                      <Text style={styles.materialsRowMeta}>
                        {formatOpenQty(pick.quantity, pick.uom)} · waiting
                      </Text>
                    </View>
                  ))
                )
              ) : confirmedPicks.length === 0 ? (
                <Text style={styles.pickerEmptyText}>
                  No materials confirmed yet
                </Text>
              ) : (
                confirmedPicks.map(pick => (
                  <View key={pick.lineId} style={styles.materialsRow}>
                    <Text style={styles.materialsRowTitleDone} numberOfLines={1}>
                      ✓ {pick.material_code}
                    </Text>
                    <Text style={styles.materialsRowMeta}>
                      {formatOpenQty(pick.quantity, pick.uom)} · confirmed
                    </Text>
                  </View>
                ))
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={readyConfirmOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setReadyConfirmOpen(false)}>
        <Pressable
          style={styles.pickerOverlay}
          onPress={() => setReadyConfirmOpen(false)}>
          <Pressable
            style={styles.materialsSheet}
            onPress={e => e.stopPropagation()}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>
                Ready to {postActionLabel.toLowerCase()} ({pendingScans.length})
              </Text>
              <TouchableOpacity onPress={() => setReadyConfirmOpen(false)}>
                <Text style={styles.pickerCloseText}>Close</Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              style={styles.materialsList}
              keyboardShouldPersistTaps="handled">
              {pendingScans.length === 0 ? (
                <Text style={styles.pickerEmptyText}>No saved scans</Text>
              ) : (
                pendingScans.map(scan => (
                  <View key={scan.id} style={styles.readyModalRow}>
                    <View style={styles.readyTextWrap}>
                      <Text style={styles.readyMaterial} numberOfLines={1}>
                        {scan.material_code}
                      </Text>
                      <Text style={styles.readyMeta} numberOfLines={1}>
                        {isWarehouse
                          ? `${scan.source_bin_code} → ${
                              order.destination_warehouse_code || '—'
                            }`
                          : `${scan.source_bin_code} → ${
                              scan.destination_bin_code || '—'
                            }`}
                      </Text>
                      <Text style={styles.readyMeta}>
                        {formatOpenQty(Number(scan.quantity) || 0, scan.uom)}
                      </Text>
                    </View>
                    <TouchableOpacity onPress={() => handleDeleteScan(scan.id)}>
                      <Text style={styles.deleteText}>Remove</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={destWhPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDestWhPickerOpen(false)}>
        <Pressable
          style={styles.pickerOverlay}
          onPress={() => setDestWhPickerOpen(false)}>
          <Pressable style={styles.pickerSheet} onPress={e => e.stopPropagation()}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>Select Destination Warehouse</Text>
              <TouchableOpacity onPress={() => setDestWhPickerOpen(false)}>
                <Text style={styles.pickerCloseText}>Close</Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              style={styles.pickerList}
              keyboardShouldPersistTaps="handled">
              {destWarehouseOptions.length === 0 ? (
                <Text style={styles.pickerEmptyText}>
                  No destination warehouse on this order
                </Text>
              ) : (
                destWarehouseOptions.map(code => {
                  const selected = codesEqual(code, selectedDestWarehouse);
                  return (
                    <TouchableOpacity
                      key={code}
                      style={[
                        styles.pickerOption,
                        selected && styles.pickerOptionSelected,
                      ]}
                      activeOpacity={0.75}
                      onPress={() => handleSelectDestWarehouse(code)}>
                      <Text
                        style={[
                          styles.pickerOptionText,
                          selected && styles.pickerOptionTextSelected,
                        ]}>
                        {code}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <BarcodeScannerModal
        visible={scannerTarget !== null}
        isContinuous={scannerTarget === 'serial_continuous'}
        continuousCooldownMs={250}
        title={
          scannerTarget === 'source_bin'
            ? 'Scan Source Bin'
            : scannerTarget === 'dest_bin'
              ? 'Scan Destination Bin'
              : scannerTarget === 'material_confirm'
                ? 'Confirm Material'
                : scannerTarget === 'serial_continuous'
                  ? 'Continuous Serial Scan'
                  : 'Scan Material'
        }
        onClose={() => setScannerTarget(null)}
        onScan={handleScannerResult}
      />

      <SuccessSummaryModal
        visible={success != null}
        title={
          isWarehouse ? 'Transfer Submitted' : 'Transfer Completed'
        }
        rows={
          success
            ? [
                { label: 'Order No', value: String(success.orderNo ?? '') },
                {
                  label: isWarehouse ? 'Scans dispatched' : 'Scans posted',
                  value: String(success.scanCount ?? ''),
                },
                { label: 'Status', value: String(success.status ?? '') },
              ]
            : []
        }
        onDone={handleSuccessClose}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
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
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  errorText: {
    color: '#B91C1C',
    textAlign: 'center',
    fontSize: 14,
  },
  hint: {
    marginTop: 16,
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
  },
  noMarginField: {
    flex: 1,
    minWidth: 0,
    marginBottom: 0,
  },
  scanFieldGroup: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inputSpinnerContainer: {
    paddingHorizontal: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dropdownTrigger: {
    flex: 1,
    minWidth: 0,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surface,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  dropdownTriggerValidated: {
    borderColor: '#10B981',
    backgroundColor: '#ECFDF5',
  },
  dropdownTriggerDisabled: {
    backgroundColor: '#E5E7EB',
    borderColor: '#D1D5DB',
  },
  dropdownTriggerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  dropdownPlaceholder: {
    fontWeight: '400',
    color: '#9CA3AF',
  },
  dropdownChevron: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  qtyInput: {
    width: 96,
    height: 42,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 0,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  qtyInputReadOnly: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    color: Colors.text,
  },
  qtyUnitBadge: {
    backgroundColor: '#F1F5F9',
    minWidth: 58,
    height: 42,
    paddingHorizontal: 10,
    borderRadius: Radius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  qtyUnitText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  serialListContainer: {
    marginLeft: 140,
    marginBottom: 8,
  },
  serialListHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  serialListTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  serialListArrow: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  serialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  serialIndexText: {
    width: 18,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  serialRowText: {
    flex: 1,
    fontSize: 13,
    color: Colors.text,
  },
  chipRemoveText: {
    fontSize: 18,
    color: '#B91C1C',
    fontWeight: '700',
  },
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  pickerSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 20,
    gap: 10,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  pickerCloseText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  pickerSearchInput: {
    height: 40,
    marginBottom: 0,
    backgroundColor: '#F8FAFC',
  },
  pickerList: {
    maxHeight: 210,
  },
  pickerEmptyText: {
    textAlign: 'center',
    color: Colors.textSecondary,
    paddingVertical: 20,
  },
  pickerOption: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 8,
  },
  pickerOptionSelected: {
    backgroundColor: '#E3F2FD',
  },
  pickerOptionText: {
    fontSize: 13,
    color: Colors.text,
    fontWeight: '600',
  },
  pickerOptionTextSelected: {
    color: Colors.primary,
  },
  pickerOptionSubText: {
    marginTop: 4,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  progressBlock: {
    marginLeft: 132,
    marginBottom: 10,
    minWidth: 0,
    gap: 2,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
  },
  progressLink: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
  },
  progressHint: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  progressHintDone: {
    fontSize: 11,
    fontWeight: '600',
    color: '#15803D',
  },
  materialsSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 20,
    gap: 10,
    maxHeight: '70%',
  },
  materialsTabs: {
    flexDirection: 'row',
    gap: 8,
  },
  materialsTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  materialsTabActive: {
    backgroundColor: '#E3F2FD',
  },
  materialsTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  materialsTabTextActive: {
    color: Colors.primary,
  },
  materialsList: {
    maxHeight: 320,
  },
  materialsRow: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  materialsRowTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  materialsRowTitleDone: {
    fontSize: 13,
    fontWeight: '600',
    color: '#15803D',
  },
  materialsRowMeta: {
    marginTop: 2,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  inlineLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  inlineLoadingText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  readyBlock: {
    marginBottom: 12,
  },
  readyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  readyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  readyLink: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
  },
  readyModalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  readyTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  readyMaterial: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  readyMeta: {
    marginTop: 2,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  deleteText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B91C1C',
  },
});
