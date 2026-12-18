import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  ToastAndroid,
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
import { ScanTextField } from '../../components/scanner/ScanTextField';
import { useWarehouseScanModes } from '../../hooks/useWarehouseScanModes';
import { Colors, Radius } from '../../constants';
import { matchMaterialScanToQuant } from '../../utils/bin-transfer-shared';
import {
  parseScannedBatchOrMaterial,
  parseScannedBin,
  parseScannedSerial,
} from '../../utils/putaway-shared';

/** One sheet scroll only — serials expand/collapse inline (no nested list). */
const MATERIALS_LIST_MAX_HEIGHT = Math.round(
  Dimensions.get('window').height * 0.58,
);

type ScannerTarget =
  | 'source_bin'
  | 'material'
  | 'dest_bin'
  | 'material_confirm'
  | 'serial_continuous'
  | 'serial_confirm_continuous'
  | null;

type GroupPick = {
  lineId: string;
  material_code: string;
  quantity: number;
  uom: string;
  quant: InventoryQuant;
  confirmed: boolean;
  serials: string[];
  /** Bin: serials re-scanned on Confirm Material (must match Material serials 1:1). */
  confirmedSerials: string[];
};

type RouteGroup = {
  key: string;
  source: string;
  dest: string;
  lines: TransferOrderLine[];
};

function routeKey(line: TransferOrderLine, transferType: TransferOrderType) {
  const source = String(line.source_bin_code || '').trim().toUpperCase();
  // WH/Plant group by source bin only; BIN keeps source|dest routes.
  if (transferType === 'WAREHOUSE' || transferType === 'PLANT') {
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

/**
 * Pick a single inventory quant that can cover requiredQty.
 * Avoids attaching a weak batch (e.g. 5 L) when another batch in the same
 * bin has enough stock (e.g. 150 L) — which caused "Insufficient available
 * stock for pending scans" on save for Bin / WH / Plant transfers.
 */
function pickQuantForQuantity(
  quants: InventoryQuant[],
  materialCode: string,
  requiredQty: number,
  preferred: InventoryQuant | null | undefined,
  pendingByQuantId: Map<string, number>,
): InventoryQuant | null {
  const materialQuants = quants.filter(q =>
    codesEqual(q.material_code, materialCode),
  );
  if (!materialQuants.length) {
    return null;
  }

  const freeQty = (q: InventoryQuant) => {
    const available = Number(q.available_qty) || 0;
    const pending = pendingByQuantId.get(String(q.id)) || 0;
    return available - pending;
  };

  if (preferred && codesEqual(preferred.material_code, materialCode)) {
    if (freeQty(preferred) >= requiredQty) {
      return preferred;
    }
  }

  const enough = materialQuants
    .filter(q => freeQty(q) >= requiredQty)
    .sort((a, b) => freeQty(b) - freeQty(a));
  if (enough.length > 0) {
    return enough[0];
  }

  // No single quant covers the full qty — return the richest for clearer errors.
  return [...materialQuants].sort((a, b) => freeQty(b) - freeQty(a))[0] || null;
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

function serialRecordMatches(row: any, serialUpper: string): boolean {
  const candidates = [
    row?.serial_no,
    row?.serial_number,
    row?.label_no,
  ];
  return candidates.some(
    value =>
      String(value || '')
        .trim()
        .toUpperCase() === serialUpper,
  );
}

function serialRecordCode(row: any): string {
  return String(
    row?.serial_no || row?.serial_number || row?.label_no || '',
  )
    .trim()
    .toUpperCase();
}

function scanHasSerial(
  serials: string[] | undefined | null,
  serialUpper: string,
): boolean {
  return (serials || []).some(sn => codesEqual(sn, serialUpper));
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
  /** Serials currently in the validated source bin (Bin-to-bin material→serial resolve). */
  const [sourceSerials, setSourceSerials] = useState<any[]>([]);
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
  /** Line IDs with expanded serial dropdown in Materials → Scanned sheet. */
  const [detailSerialExpanded, setDetailSerialExpanded] = useState<
    Record<string, boolean>
  >({});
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
  const { materialRfidEnabled, binRfidEnabled } = useWarehouseScanModes();
  /** RFID hardware listens only while the matching field is focused. */
  const [sourceBinRfidFocused, setSourceBinRfidFocused] = useState(false);
  const [materialRfidFocused, setMaterialRfidFocused] = useState(false);
  const [destBinRfidFocused, setDestBinRfidFocused] = useState(false);
  const [confirmMaterialRfidFocused, setConfirmMaterialRfidFocused] =
    useState(false);
  const [savingScan, setSavingScan] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [success, setSuccess] = useState<any | null>(null);
  const savingScanRef = useRef(false);
  /** Avoid repeating the "all lines scanned" toast for the same state. */
  const allScannedToastShownRef = useRef(false);
  /** Track route-group switches so we only clear scan UI when the operator changes group. */
  const prevRouteGroupKeyRef = useRef<string | undefined>(undefined);

  const orderType: TransferOrderType =
    order?.transfer_type || transferTypeParam || 'BIN';
  const isBin = orderType === 'BIN';
  const isWarehouse = orderType === 'WAREHOUSE';
  const isPlant = orderType === 'PLANT';
  // WH + Plant: scan → dest dropdown → dispatch (IN_TRANSIT); web receives.
  const isInterFacility = isWarehouse || isPlant;
  const isScanFlow = isBin || isInterFacility;
  /** Bin / WH / Plant: serials scanned in Material (qty +1); no extra Serial box. */
  const usesInlineSerialFlow = isScanFlow;
  const screenTitle = isPlant
    ? 'Plant to Plant'
    : isWarehouse
      ? 'WH to WH'
      : 'Bin to Bin';
  const postActionLabel = isInterFacility
    ? 'Submit Transfer'
    : 'Confirm Transfer';
  const destTargetLabel = isPlant ? 'Dest. Plant' : 'Dest. WH';
  const destTargetNoun = isPlant ? 'plant' : 'warehouse';

  const activeLine = useMemo(() => {
    if (!order?.items?.length) return null;
    return (
      order.items.find(item => item.id === activeLineId) ||
      order.items.find(item => lineOpenScanQuantity(item) > 0) ||
      order.items[0] ||
      null
    );
  }, [order, activeLineId]);

  /** All route groups (open + completed) — used for picker / labels. */
  const allRouteGroups = useMemo<RouteGroup[]>(() => {
    const map = new Map<string, TransferOrderLine[]>();
    for (const item of order?.items || []) {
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

  /** Open-only groups — scan flow continues against these. */
  const routeGroups = useMemo(
    () =>
      allRouteGroups
        .map(group => ({
          ...group,
          lines: group.lines.filter(line => lineOpenScanQuantity(line) > 0),
        }))
        .filter(group => group.lines.length > 0),
    [allRouteGroups],
  );

  const isRouteGroupComplete = useCallback(
    (group: RouteGroup) =>
      group.lines.length > 0 &&
      group.lines.every(line => lineOpenScanQuantity(line) <= 0),
    [],
  );

  const allLineItemsDone = useMemo(() => {
    if (!order?.items?.length) return false;
    return order.items.every(item => lineOpenScanQuantity(item) <= 0);
  }, [order?.items]);

  const destTargetOptions = useMemo(() => {
    const raw = isPlant
      ? order?.destination_plant_code || order?.destination_warehouse_code
      : order?.destination_warehouse_code;
    const code = String(raw || '').trim().toUpperCase();
    return code ? [code] : [];
  }, [
    isPlant,
    order?.destination_plant_code,
    order?.destination_warehouse_code,
  ]);

  const activeRouteGroup = useMemo(() => {
    if (!activeLine) return null;
    const activeKey = routeKey(activeLine, orderType);
    // Prefer open group that still contains this line; if the line was just
    // saved (open qty 0), match the same source-bin route so remaining
    // materials in WH/Plant stay scannable.
    return (
      routeGroups.find(group =>
        group.lines.some(line => line.id === activeLine.id),
      ) ||
      routeGroups.find(group => group.key === activeKey) ||
      null
    );
  }, [activeLine, routeGroups, orderType]);

  /** Keep last selection visible after its open qty hits 0 (all done / group complete). */
  const displayRouteGroup = useMemo(() => {
    if (!activeLine) return null;
    return (
      activeRouteGroup ||
      allRouteGroups.find(group =>
        group.lines.some(line => line.id === activeLine.id),
      ) ||
      allRouteGroups.find(
        group => group.key === routeKey(activeLine, orderType),
      ) ||
      null
    );
  }, [activeLine, activeRouteGroup, allRouteGroups, orderType]);

  // Open lines only — never fall back to a completed active line (that closed
  // Material after the first WH/Plant auto-save).
  const routeGroupLines = activeRouteGroup?.lines || [];
  const activeRouteKey = activeLine ? routeKey(activeLine, orderType) : '';
  /** True when this source-bin route has no open lines left (all saved). */
  const routeFullySaved =
    Boolean(activeRouteKey) &&
    !routeGroups.some(group => group.key === activeRouteKey) &&
    allRouteGroups.some(
      group =>
        group.key === activeRouteKey &&
        group.lines.every(line => lineOpenScanQuantity(line) <= 0),
    );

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

  const pendingScans = useMemo(
    () => (order?.scans || []).filter(scan => scan.state === 'PENDING'),
    [order?.scans],
  );

  /** Bin / WH / Plant: every line open qty 0 and PENDING ready to confirm/submit. */
  const allLineItemsScanned = useMemo(() => {
    if (!isScanFlow || !order?.items?.length) return false;
    const anyOpen = order.items.some(item => lineOpenScanQuantity(item) > 0);
    return !anyOpen && pendingScans.length > 0;
  }, [isScanFlow, order?.items, pendingScans.length]);

  const showAllLinesScannedToast = useCallback(() => {
    if (!isScanFlow) return;
    const message = isInterFacility
      ? 'All line items are scanned. Please submit the transfer.'
      : 'All line items are scanned. Please confirm the transfer.';
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.LONG);
    } else {
      Alert.alert('All scanned', message);
    }
  }, [isScanFlow, isInterFacility]);

  useEffect(() => {
    allScannedToastShownRef.current = false;
  }, [orderId]);

  useEffect(() => {
    if (!allLineItemsScanned) {
      allScannedToastShownRef.current = false;
      return;
    }
    if (allScannedToastShownRef.current) return;
    allScannedToastShownRef.current = true;
    showAllLinesScannedToast();
  }, [allLineItemsScanned, showAllLinesScannedToast]);

  const sourceValidated = Boolean(validatedSourceBin);
  // Lines already saved as PENDING show 0 open qty — treat as complete so Dest / Submit stay usable after go-back.
  const groupCoveredByPending =
    isInterFacility &&
    routeGroupLines.length > 0 &&
    pendingScans.length > 0 &&
    routeGroupLines.every(line => lineOpenScanQuantity(line) <= 0);
  const materialsComplete =
    routeFullySaved ||
    (routeGroupLines.length > 0 &&
      (activeGroupPicks.length === routeGroupLines.length ||
        groupCoveredByPending));
  // Keep Material field open so more serials can be scanned in the same box.
  const canScanMoreSerials = useMemo(() => {
    if (!usesInlineSerialFlow) return false;
    return activeGroupPicks.some(pick => {
      if (!pick.quant.is_serial_managed) return false;
      const line = routeGroupLines.find(item => item.id === pick.lineId);
      const openQty = line ? lineOpenScanQuantity(line) : 0;
      const available = availableForMaterial(
        sourceQuants,
        pick.material_code,
      );
      const maxQty = Math.max(
        0,
        Math.min(openQty, available > 0 ? available : openQty),
      );
      return pick.serials.length < maxQty;
    });
  }, [usesInlineSerialFlow, activeGroupPicks, routeGroupLines, sourceQuants]);
  const materialFieldOpen =
    sourceValidated && (!materialsComplete || canScanMoreSerials);
  /** Camera / non-serial: disable while request in flight. Serial keeps field open. */
  const materialScanEnabled = materialFieldOpen && !materialLoading;
  const serialProgress = useMemo(() => {
    if (!usesInlineSerialFlow || activeGroupPicks.length === 0) return null;
    const pick =
      activeGroupPicks.find(
        row =>
          row.quant.is_serial_managed &&
          (() => {
            const line = routeGroupLines.find(item => item.id === row.lineId);
            const openQty = line ? lineOpenScanQuantity(line) : 0;
            const available = availableForMaterial(
              sourceQuants,
              row.material_code,
            );
            const maxQty = Math.max(
              0,
              Math.min(openQty, available > 0 ? available : openQty),
            );
            return row.serials.length < maxQty;
          })(),
      ) ||
      [...activeGroupPicks]
        .reverse()
        .find(row => row.quant.is_serial_managed);
    if (!pick?.quant.is_serial_managed) return null;
    const line = routeGroupLines.find(item => item.id === pick.lineId);
    const openQty = line ? lineOpenScanQuantity(line) : pick.quantity;
    const available = availableForMaterial(sourceQuants, pick.material_code);
    const maxQty = Math.max(
      0,
      Math.min(openQty, available > 0 ? available : openQty),
    );
    return {
      material_code: pick.material_code,
      scanned: pick.serials.length,
      max: maxQty,
      lastSerial: pick.serials[pick.serials.length - 1] || '',
    };
  }, [usesInlineSerialFlow, activeGroupPicks, routeGroupLines, sourceQuants]);

  /**
   * Material box value:
   * - more serials needed → keep field clear for next SN (show progress in placeholder)
   * - serials/materials done → keep last SN / material visible (not empty)
   */
  const materialFieldValue = useMemo(() => {
    if (materialInput.trim()) {
      return materialInput;
    }
    if (!usesInlineSerialFlow || canScanMoreSerials) {
      return '';
    }
    if (!materialsComplete || activeGroupPicks.length === 0) {
      return '';
    }
    const last = activeGroupPicks[activeGroupPicks.length - 1];
    if (last.quant.is_serial_managed && last.serials.length > 0) {
      return last.serials[last.serials.length - 1];
    }
    return last.material_code || '';
  }, [
    materialInput,
    usesInlineSerialFlow,
    canScanMoreSerials,
    materialsComplete,
    activeGroupPicks,
  ]);
  // WH/Plant: dest dropdown only (no dest-bin / confirm-material steps).
  const destValidated = isInterFacility
    ? Boolean(selectedDestWarehouse)
    : Boolean(validatedDestBin);
  const allMaterialsConfirmed =
    materialsComplete &&
    (groupCoveredByPending ||
      activeGroupPicks.every(pick => pick.confirmed));
  /** Confirm Material: keep last scan visible when Confirmed X/X. */
  const confirmFieldValue = useMemo(() => {
    if (confirmMaterialInput.trim()) {
      return confirmMaterialInput;
    }
    if (allMaterialsConfirmed && lastConfirmedMaterial) {
      return lastConfirmedMaterial;
    }
    return '';
  }, [confirmMaterialInput, allMaterialsConfirmed, lastConfirmedMaterial]);

  /** Bin: Confirm serial progress (re-scan each Material SN). */
  const binConfirmSerialProgress = useMemo(() => {
    if (!isBin || !destValidated) return null;
    const pick = activeGroupPicks.find(
      row =>
        !row.confirmed &&
        row.quant.is_serial_managed &&
        row.serials.length > 0,
    );
    if (!pick) return null;
    return {
      material_code: pick.material_code,
      scanned: (pick.confirmedSerials || []).length,
      max: pick.serials.length,
    };
  }, [isBin, destValidated, activeGroupPicks]);

  // Unlock Dest WH/Plant / Destination as soon as at least one material is scanned.
  const hasScannedMaterials =
    activeGroupPicks.length > 0 || pendingScans.length > 0;
  const canSelectDestTarget = hasScannedMaterials;

  // WH/Plant: pre-select planned dest once any material is scanned or pending exists.
  useEffect(() => {
    if (!isInterFacility) return;
    if (selectedDestWarehouse) return;
    if (!canSelectDestTarget) return;
    if (destTargetOptions.length >= 1) {
      setSelectedDestWarehouse(destTargetOptions[0]);
    }
  }, [
    isInterFacility,
    canSelectDestTarget,
    selectedDestWarehouse,
    destTargetOptions,
  ]);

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
    setSourceSerials([]);
    resetDownstreamFromSource();
  }, [resetDownstreamFromSource]);

  const load = useCallback(async (): Promise<TransferOrder | null> => {
    if (!orderId) {
      setError('Missing order id.');
      setLoading(false);
      return null;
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
      return detail;
    } catch (err) {
      console.log('Transfer order detail error:', err);
      setError('Failed to load order.');
      setOrder(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      allScannedToastShownRef.current = false;
      setLoading(true);
      void (async () => {
        const detail = await load();
        if (!alive || !detail) return;
        const type = detail.transfer_type || transferTypeParam || 'BIN';
        if (type !== 'BIN' && type !== 'WAREHOUSE' && type !== 'PLANT') {
          return;
        }
        const anyOpen = (detail.items || []).some(
          item => lineOpenScanQuantity(item) > 0,
        );
        const pending = (detail.scans || []).filter(
          scan => scan.state === 'PENDING',
        );
        if (
          !anyOpen &&
          pending.length > 0 &&
          (detail.items || []).length > 0
        ) {
          allScannedToastShownRef.current = true;
          showAllLinesScannedToast();
        }
      })();
      return () => {
        alive = false;
      };
    }, [load, transferTypeParam, showAllLinesScannedToast]),
  );

  useEffect(() => {
    const nextKey = activeRouteGroup?.key;
    const prevKey = prevRouteGroupKeyRef.current;
    prevRouteGroupKeyRef.current = nextKey;
    // Wipe local scan UI when moving to a different open source-bin group.
    // Include null → BIN_B (after completing the previous group) so the next
    // source bin is not stuck with the previous validatedSourceBin/quants.
    // Completing a group alone (key → undefined) still does not reset here.
    if (nextKey && prevKey !== nextKey) {
      resetScanState();
    }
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
      if (isInterFacility) {
        return `${group.source} · ${count} ${materialLabel}`;
      }
      return `${group.source} → ${group.dest} · ${count} ${materialLabel}`;
    },
    [isInterFacility],
  );

  /**
   * Remaining rows for View details:
   * - lines not scanned yet as a Material pick
   * - serial materials already picked but still short of open qty (e.g. 2/3 → show 1 left)
   */
  const remainingMaterialRows = useMemo(() => {
    const rows: Array<{
      lineId: string;
      material_code: string;
      uom?: string | null;
      openQty: number;
      available: number;
      kind: 'line' | 'serial_left';
      serialScanned?: number;
      serialMax?: number;
    }> = [];

    for (const line of routeGroupLines) {
      const pick = activeGroupPicks.find(row => row.lineId === line.id);
      const available = availableForMaterial(sourceQuants, line.material_code);
      const openQty = lineOpenScanQuantity(line);

      if (!pick) {
        rows.push({
          lineId: line.id,
          material_code: line.material_code,
          uom: line.uom,
          openQty,
          available,
          kind: 'line',
        });
        continue;
      }

      if (usesInlineSerialFlow && pick.quant.is_serial_managed) {
        const serialMax = Math.max(
          0,
          Math.min(openQty, available > 0 ? available : openQty),
        );
        if (pick.serials.length < serialMax) {
          rows.push({
            lineId: line.id,
            material_code: line.material_code,
            uom: line.uom,
            openQty: serialMax - pick.serials.length,
            available,
            kind: 'serial_left',
            serialScanned: pick.serials.length,
            serialMax,
          });
        }
      }
    }

    return rows;
  }, [
    routeGroupLines,
    activeGroupPicks,
    sourceQuants,
    usesInlineSerialFlow,
  ]);

  const remainingGroupLines = useMemo(
    () =>
      routeGroupLines.filter(line =>
        remainingMaterialRows.some(row => row.lineId === line.id),
      ),
    [routeGroupLines, remainingMaterialRows],
  );

  /**
   * Materials X/Y = local material/batch/serial picks vs open lines in this group.
   * Never mix in PENDING here — that was showing 1/1 with no new scan and
   * colliding with line open qty / Ready counts.
   * PENDING saved scans are only reflected in Ready to confirm / Submit.
   */
  const totalLineCount = routeGroupLines.length;
  const scannedCount = activeGroupPicks.length;
  const confirmedCount = activeGroupPicks.filter(pick => pick.confirmed).length;
  const remainingConfirmPicks = useMemo(
    () => activeGroupPicks.filter(pick => !pick.confirmed),
    [activeGroupPicks],
  );
  const confirmedPicks = useMemo(
    () => activeGroupPicks.filter(pick => pick.confirmed),
    [activeGroupPicks],
  );

  const selectNextOpenLine = useCallback(
    (
      detail: TransferOrder,
      currentLineIds: string[] = [],
      preferredRouteKey?: string,
    ) => {
      const transferType: TransferOrderType =
        detail.transfer_type || orderType;
      const openLines = (detail.items || []).filter(
        item => lineOpenScanQuantity(item) > 0,
      );
      if (!openLines.length) {
        return;
      }
      // Stay on the same source-bin route when possible (WH/Plant multi-material).
      const sameRoute = preferredRouteKey
        ? openLines.filter(
            item => routeKey(item, transferType) === preferredRouteKey,
          )
        : [];
      const pool = sameRoute.length > 0 ? sameRoute : openLines;
      const next =
        pool.find(item => !currentLineIds.includes(item.id)) || pool[0];
      if (next?.id) {
        setActiveLineId(next.id);
      }
    },
    [orderType],
  );

  const filteredRouteGroups = useMemo(() => {
    const q = lineSearch.trim().toLowerCase();
    if (!q) return allRouteGroups;
    return allRouteGroups.filter(group => {
      const label = formatRouteGroupLabel(group).toLowerCase();
      if (label.includes(q)) return true;
      return group.lines.some(line =>
        formatLineLabel(line).toLowerCase().includes(q),
      );
    });
  }, [allRouteGroups, lineSearch, formatRouteGroupLabel, formatLineLabel]);

  const rejectScan = (
    silent: boolean,
    title: string,
    message: string,
  ): false | { ok: false; title?: string; message: string } => {
    if (!silent) {
      Alert.alert(title, message);
    }
    return silent
      ? { ok: false, title, message: message || title }
      : false;
  };

  const handleValidateSourceBin = async (
    raw: string,
    opts?: { silent?: boolean },
  ): Promise<boolean | { ok: false; message?: string }> => {
    const silent = Boolean(opts?.silent);
    if (!activeLine || !order || !activeRouteGroup) return false;
    const clean = parseScannedBin(raw);
    if (!clean) {
      return rejectScan(silent, 'Validation', 'Please scan a valid source bin.');
    }
    if (activeRouteGroup.source !== '—' && !codesEqual(activeRouteGroup.source, clean)) {
      return rejectScan(
        silent,
        'Wrong bin',
        `Source bin must be ${activeRouteGroup.source}.`,
      );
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
        setSourceSerials([]);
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
        return rejectScan(
          silent,
          'Stock not available',
          `No line material has enough stock in bin ${clean}.\n\n${preview}${more}`,
        );
      }

      setGroupPicks([]);
      setMaterialInput('');
      setDestBinInput('');
      setValidatedDestBin('');
      setConfirmMaterialInput('');
      setActiveSerialLineId(null);
      setValidatedSourceBin(clean);
      // Keep full bin stock so later materials still validate after partial scans.
      setSourceQuants(quants);
      // Cache serials so Material scan can accept SN labels (Bin / WH / Plant).
      if (usesInlineSerialFlow) {
        BinTransferService.loadSourceSerials(clean)
          .then(serials => setSourceSerials(serials || []))
          .catch(() => setSourceSerials([]));
      } else {
        setSourceSerials([]);
      }

      if (missingStockLines.length > 0 && !silent) {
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
      return true;
    } catch (err: any) {
      return rejectScan(
        silent,
        'Error',
        toAlertString(err?.response?.data?.detail, 'Failed to load source bin.'),
      );
    } finally {
      setSourceLoading(false);
    }
  };

  const buildPendingByQuantId = useCallback(
    (excludeLineId?: string) => {
      const pendingByQuantId = new Map<string, number>();
      for (const scan of pendingScans) {
        const qid = String(scan.quant_id || '');
        if (!qid) continue;
        pendingByQuantId.set(
          qid,
          (pendingByQuantId.get(qid) || 0) + (Number(scan.quantity) || 0),
        );
      }
      for (const pick of activeGroupPicks) {
        if (excludeLineId && pick.lineId === excludeLineId) continue;
        const qid = String(pick.quant?.id || '');
        if (!qid) continue;
        pendingByQuantId.set(
          qid,
          (pendingByQuantId.get(qid) || 0) + (Number(pick.quantity) || 0),
        );
      }
      return pendingByQuantId;
    },
    [pendingScans, activeGroupPicks],
  );

  /** True if SN is already on an in-progress pick or a saved PENDING scan. */
  const isSerialAlreadyScanned = useCallback(
    (serialRaw: string) => {
      const upper = String(serialRaw || '')
        .trim()
        .toUpperCase();
      if (!upper) return false;
      if (groupPicks.some(pick => scanHasSerial(pick.serials, upper))) {
        return true;
      }
      return pendingScans.some(scan =>
        scanHasSerial(scan.serial_numbers, upper),
      );
    },
    [groupPicks, pendingScans],
  );

  const handleValidateMaterial = async (
    raw: string,
    opts?: { silent?: boolean },
  ): Promise<boolean | { ok: false; message?: string }> => {
    const silent = Boolean(opts?.silent);
    if (!sourceValidated || !routeGroupLines.length) return false;
    let accepted = false;
    try {
      setMaterialLoading(true);
      let workingQuants = sourceQuants;
      let match = matchMaterialScanToQuant(raw, workingQuants);
      let seedSerial: string | null = null;
      let serialResolvedMaterial = '';

      // Material field also accepts serial / label SN for serial materials.
      if (usesInlineSerialFlow) {
        const snCandidate = parseScannedSerial(raw).trim().toUpperCase();

        // Completed / saved serials must never be accepted again.
        if (snCandidate && isSerialAlreadyScanned(snCandidate)) {
          return rejectScan(silent, 'Already scanned', snCandidate);
        }

        let serialRow: any =
          snCandidate &&
          sourceSerials.find(row => serialRecordMatches(row, snCandidate));

        if (snCandidate && !serialRow) {
          try {
            const looked = await BinTransferService.lookupSerial(snCandidate);
            if (
              looked.found &&
              codesEqual(looked.bin_code, validatedSourceBin)
            ) {
              serialRow = looked;
            }
          } catch {
            // Keep local-list-only resolve if lookup fails.
          }
        }

        if (snCandidate && serialRow) {
          const serialMat = String(serialRow.material_code || '')
            .trim()
            .toUpperCase();
          const serialCode = serialRecordCode(serialRow) || snCandidate;

          if (isSerialAlreadyScanned(serialCode)) {
            return rejectScan(silent, 'Already scanned', serialCode);
          }

          // Prefer an in-progress serial pick that still needs qty.
          const existingPick =
            activeGroupPicks.find(pick => {
              if (
                !codesEqual(pick.material_code, serialMat) ||
                !pick.quant.is_serial_managed
              ) {
                return false;
              }
              const line = routeGroupLines.find(
                item => item.id === pick.lineId,
              );
              const openQty = line
                ? lineOpenScanQuantity(line)
                : pick.quantity;
              const maxQty = Math.max(
                0,
                Math.min(
                  openQty,
                  availableForMaterial(workingQuants, serialMat) || openQty,
                ),
              );
              return pick.serials.length < maxQty;
            }) ||
            activeGroupPicks.find(
              pick =>
                codesEqual(pick.material_code, serialMat) &&
                pick.quant.is_serial_managed,
            );
          if (existingPick) {
            if (scanHasSerial(existingPick.serials, serialCode)) {
              return rejectScan(
                silent,
                'Already scanned',
                serialCode,
              );
            }
            const line = routeGroupLines.find(
              item => item.id === existingPick.lineId,
            );
            const openQty = line
              ? lineOpenScanQuantity(line)
              : existingPick.quantity;
            const maxQty = Math.max(
              0,
              Math.min(
                openQty,
                availableForMaterial(workingQuants, serialMat) || openQty,
              ),
            );
            if (existingPick.serials.length >= maxQty) {
              return rejectScan(
                silent,
                'Quantity complete',
                `Open quantity for ${existingPick.material_code} is ${formatOpenQty(
                  maxQty,
                  existingPick.uom,
                )}.`,
              );
            }
            const nextSerials = [...existingPick.serials, serialCode];
            const moreLinesWaiting = routeGroupLines.some(
              item =>
                item.id !== existingPick.lineId &&
                !activeGroupPicks.some(pick => pick.lineId === item.id) &&
                !pendingScans.some(scan => scan.order_item_id === item.id),
            );
            setGroupPicks(prev =>
              prev.map(row =>
                row.lineId === existingPick.lineId
                  ? {
                      ...row,
                      serials: nextSerials,
                      quantity: nextSerials.length,
                      confirmed: isInterFacility
                        ? nextSerials.length > 0
                        : false,
                      confirmedSerials: [],
                    }
                  : row,
              ),
            );
            setActiveSerialLineId(existingPick.lineId);
            // More serials needed → clear for next SN. Last serial → keep value.
            const needMoreSerials = nextSerials.length < maxQty;
            setMaterialInput(
              !moreLinesWaiting && !needMoreSerials ? serialCode : '',
            );
            accepted = true;
            return true;
          }

          seedSerial = serialCode;
          serialResolvedMaterial = serialMat;
          if (serialMat) {
            const pendingMap = buildPendingByQuantId();
            const quantForSerial =
              pickQuantForQuantity(
                workingQuants,
                serialMat,
                1,
                null,
                pendingMap,
              ) ||
              workingQuants.find(row =>
                codesEqual(row.material_code, serialMat),
              ) ||
              null;
            if (quantForSerial) {
              match = {quant: quantForSerial, quantity: 1};
            } else {
              match = null;
            }
          }
        }
      }

      const materialCode = (
        match?.quant.material_code ||
        serialResolvedMaterial ||
        extractMaterialCode(raw)
      ).toUpperCase();

      const line = routeGroupLines.find(
        item =>
          codesEqual(item.material_code, materialCode) &&
          lineOpenScanQuantity(item) > 0 &&
          !activeGroupPicks.some(pick => pick.lineId === item.id) &&
          !pendingScans.some(scan => scan.order_item_id === item.id),
      );

      if (!line) {
        const inGroup = routeGroupLines.some(item =>
          codesEqual(item.material_code, materialCode),
        );
        const alreadyPending = pendingScans.some(scan =>
          codesEqual(scan.material_code, materialCode),
        );
        if (seedSerial && isSerialAlreadyScanned(seedSerial)) {
          return rejectScan(
            silent,
            'Already scanned',
            seedSerial,
          );
        }
        if (alreadyPending) {
          return rejectScan(
            silent,
            'Already saved',
            `Material ${materialCode} is already saved and ready to confirm. Continue with remaining materials.`,
          );
        }
        if (inGroup) {
          return rejectScan(
            silent,
            'Already scanned',
            `Material ${materialCode} is already scanned in this group.`,
          );
        }
        return rejectScan(
          silent,
          seedSerial ? 'Serial not on order' : 'Wrong material',
          seedSerial
            ? `Serial ${seedSerial} belongs to ${materialCode || '—'}, which is not in this source → dest group.`
            : `Scanned ${materialCode || '—'} is not in this source → dest group.`,
        );
      }

      const openQty = lineOpenScanQuantity(line);
      const pendingByQuantId = buildPendingByQuantId();

      // Probe with 1 first so we can detect serial vs batch from the quant.
      let available = availableForMaterial(workingQuants, materialCode);
      let quant = pickQuantForQuantity(
        workingQuants,
        materialCode,
        1,
        match?.quant,
        pendingByQuantId,
      );

      // Refresh bin stock once if this material looks empty (stale after prior saves).
      if ((!quant || available <= 0) && validatedSourceBin) {
        try {
          const fresh = await BinTransferService.loadSourceQuants(
            validatedSourceBin,
          );
          workingQuants = fresh;
          setSourceQuants(fresh);
          match = matchMaterialScanToQuant(raw, fresh);
          available = availableForMaterial(fresh, materialCode);
          quant = pickQuantForQuantity(
            fresh,
            materialCode,
            1,
            match?.quant,
            pendingByQuantId,
          );
        } catch {
          // Keep original stock snapshot if refresh fails.
        }
      }

      if (!quant || available <= 0) {
        return rejectScan(
          silent,
          'Stock not available',
          `Material ${materialCode} has no stock in source bin ${validatedSourceBin}.\n\nRequired: ${formatOpenQty(
            openQty,
            line.uom,
          )}\nAvailable: ${formatOpenQty(0, line.uom)}`,
        );
      }

      const isSerial = Boolean(quant.is_serial_managed);
      // Batch: API open qty. Serial (Bin/WH/Plant): start at 0 or 1 if SN scanned; each later SN +1.
      const initialSerials =
        usesInlineSerialFlow && isSerial && seedSerial ? [seedSerial] : [];
      const initialQty =
        usesInlineSerialFlow && isSerial ? initialSerials.length : openQty;
      const requiredQty = initialQty > 0 ? initialQty : 1;

      quant =
        pickQuantForQuantity(
          workingQuants,
          materialCode,
          requiredQty,
          match?.quant || quant,
          pendingByQuantId,
        ) || quant;

      const quantFree =
        (Number(quant.available_qty) || 0) -
        (pendingByQuantId.get(String(quant.id)) || 0);

      // Batch: require full open qty. Inline serial: only need some stock.
      if (!(usesInlineSerialFlow && isSerial)) {
        if (available < openQty) {
          return rejectScan(
            silent,
            'Insufficient stock',
            `Material ${materialCode} does not have enough stock in ${validatedSourceBin}.\n\nRequired: ${formatOpenQty(
              openQty,
              line.uom,
            )}\nAvailable: ${formatOpenQty(available, line.uom)}`,
          );
        }

        if (quantFree < openQty) {
          return rejectScan(
            silent,
            'Insufficient stock',
            `Material ${materialCode} stock is split across batches/SUs in ${validatedSourceBin}.\n\nRequired: ${formatOpenQty(
              openQty,
              line.uom,
            )}\nLargest single stock row: ${formatOpenQty(
              quantFree,
              line.uom,
            )}\nBin total: ${formatOpenQty(available, line.uom)}\n\nNo single batch/SU has enough for this line.`,
          );
        }
      }

      // Guard: serial scanned on Material must land on a serial-managed quant.
      if (seedSerial && !isSerial) {
        return rejectScan(
          silent,
          'Not serial-managed',
          `Serial ${seedSerial} resolved to ${materialCode}, which is not serial-managed in this bin.`,
        );
      }

      setGroupPicks(prev => [
        ...prev,
        {
          lineId: line.id,
          material_code: line.material_code,
          quantity: initialQty,
          uom: line.uom,
          quant,
          // WH/Plant: non-serial auto-confirmed; serial confirmed once ≥1 SN (Submit later).
          // Bin: confirm step re-scans serials / material label.
          confirmed: isInterFacility
            ? isSerial
              ? initialSerials.length > 0
              : true
            : false,
          serials: initialSerials,
          confirmedSerials: [],
        },
      ]);

      const moreLinesWaiting = routeGroupLines.some(
        item =>
          item.id !== line.id &&
          !activeGroupPicks.some(pick => pick.lineId === item.id) &&
          !pendingScans.some(scan => scan.order_item_id === item.id),
      );
      const serialMax =
        usesInlineSerialFlow && isSerial
          ? Math.max(
              0,
              Math.min(openQty, available > 0 ? available : openQty),
            )
          : 0;
      const needMoreSerials =
        usesInlineSerialFlow &&
        isSerial &&
        initialSerials.length < serialMax;
      // Keep value only when no more materials/serials are expected.
      setMaterialInput(
        usesInlineSerialFlow && !moreLinesWaiting && !needMoreSerials
          ? seedSerial || materialCode
          : '',
      );
      // Keep dest when adding more materials so partial / in-progress stays intact.
      setConfirmMaterialInput('');
      // Further SNs go through Material for Bin / WH / Plant.
      if (isSerial && usesInlineSerialFlow) {
        setActiveSerialLineId(line.id);
      } else {
        setActiveSerialLineId(null);
      }
      accepted = true;
      return true;
    } finally {
      setMaterialLoading(false);
      // Invalid / rejected scans must not leave the bad value in the box.
      if (!accepted) {
        setMaterialInput('');
      }
    }
  };

  const handleSelectDestTarget = (targetCode: string) => {
    if (!canSelectDestTarget) return;
    const clean = String(targetCode || '').trim().toUpperCase();
    if (!clean) return;
    if (
      destTargetOptions.length > 0 &&
      !destTargetOptions.some(code => codesEqual(code, clean))
    ) {
      Alert.alert(
        `Wrong ${destTargetNoun}`,
        `Destination ${destTargetNoun} must be ${destTargetOptions.join(' / ')}.`,
      );
      return;
    }
    setSelectedDestWarehouse(clean);
    setDestWhPickerOpen(false);
  };

  const handleValidateDestBin = async (
    raw: string,
    opts?: { silent?: boolean },
  ): Promise<boolean | { ok: false; message?: string }> => {
    const silent = Boolean(opts?.silent);
    if (!activeLine || !order || !hasScannedMaterials) return false;
    if (isInterFacility && !selectedDestWarehouse) {
      return rejectScan(
        silent,
        'Validation',
        `Select destination ${destTargetNoun} first.`,
      );
    }
    if (isBin && !activeRouteGroup) return false;

    const clean = parseScannedBin(raw);
    if (!clean) {
      return rejectScan(
        silent,
        'Validation',
        'Please scan a valid destination bin.',
      );
    }
    if (codesEqual(clean, validatedSourceBin)) {
      return rejectScan(
        silent,
        'Invalid destination',
        'Destination bin cannot be the same as source bin.',
      );
    }
    if (
      isBin &&
      activeRouteGroup &&
      activeRouteGroup.dest !== '—' &&
      !codesEqual(activeRouteGroup.dest, clean)
    ) {
      return rejectScan(
        silent,
        'Wrong bin',
        `Destination bin must be ${activeRouteGroup.dest}.`,
      );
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
          setValidatedDestBin('');
          return rejectScan(
            silent,
            'Warehouse mismatch',
            `Destination bin is in ${destWh}. Expected ${expectedWh}.`,
          );
        }
      } else {
        const orderWh = String(order.source_warehouse_code || '').trim().toUpperCase();
        const orderSl = String(order.source_storage_location_code || '').trim().toUpperCase();
        if (orderWh && destWh && destWh !== orderWh) {
          setValidatedDestBin('');
          return rejectScan(
            silent,
            'Warehouse mismatch',
            `Destination bin is in ${destWh}.`,
          );
        }
        if (orderSl && destSl && destSl !== orderSl) {
          setValidatedDestBin('');
          return rejectScan(
            silent,
            'Storage location mismatch',
            `Destination bin is in ${destSl}.`,
          );
        }
      }

      setValidatedDestBin(clean);
      setConfirmMaterialInput('');
      setLastConfirmedMaterial('');
      // Bin: keep qty/serials collected under Material; only re-confirm.
      // WH/Plant: clear serials so they re-scan after dest.
      setGroupPicks(prev =>
        prev.map(pick =>
          isBin
            ? { ...pick, confirmed: false, confirmedSerials: [] }
            : { ...pick, confirmed: false, serials: [], confirmedSerials: [] },
        ),
      );
      if (isBin) {
        const serialFocus =
          activeGroupPicks.find(
            pick =>
              pick.quant.is_serial_managed && pick.serials.length === 0,
          ) ||
          [...activeGroupPicks]
            .reverse()
            .find(pick => pick.quant.is_serial_managed);
        setActiveSerialLineId(serialFocus?.lineId || null);
      } else {
        setActiveSerialLineId(null);
      }
      return true;
    } catch (err: any) {
      setValidatedDestBin('');
      return rejectScan(
        silent,
        'Bin not found',
        toAlertString(err?.response?.data?.detail, `Bin '${clean}' was not found.`),
      );
    } finally {
      setDestLoading(false);
    }
  };

  const persistGroupScans = useCallback(
    async (picks: GroupPick[], destOverride?: string) => {
      if (
        savingScanRef.current ||
        !order ||
        !validatedSourceBin ||
        picks.length === 0
      ) {
        return false;
      }
      if (isBin && !validatedDestBin) return false;
      const destCode = String(
        destOverride || selectedDestWarehouse || destTargetOptions[0] || '',
      )
        .trim()
        .toUpperCase();
      if (isInterFacility && !destCode) return false;
      if (isInterFacility && destCode && destCode !== selectedDestWarehouse) {
        setSelectedDestWarehouse(destCode);
      }

      for (const pick of picks) {
        if (!pick.confirmed) return false;
        if (pick.quantity <= 0) return false;
        if (
          pick.quant.is_serial_managed &&
          pick.serials.length !== pick.quantity
        ) {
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
                  ? {
                      ...pick,
                      confirmed: false,
                      serials: [],
                      confirmedSerials: [],
                    }
                  : pick,
              ),
          );
          setValidatedDestBin('');
          setDestBinInput('');
          // Keep Dest WH/Plant selected so Submit stays enabled for already-saved scans.
          setConfirmMaterialInput('');
          setActiveSerialLineId(null);

          const lower = failDetail.toLowerCase();
          const stockRelated =
            lower.includes('stock') ||
            lower.includes('insufficient') ||
            lower.includes('available') ||
            lower.includes('quantity');
          const retryHint = isInterFacility
            ? 'Continue with remaining materials, then submit.'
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
          // WH/Plant submit continues to dispatch in the caller — don't wipe UI yet.
          if (!isInterFacility) {
            resetScanState();
            selectNextOpenLine(updated, lineIds);
          } else {
            // Drop local picks that are now server PENDING so Ready count stays correct.
            setGroupPicks(prev =>
              prev.filter(pick => !savedLineIds.includes(pick.lineId)),
            );
            // Advance to next open material on the same source-bin route so
            // Material stays editable after auto-save (multi-material WH/Plant).
            const preferredKey =
              activeRouteKey ||
              (validatedSourceBin
                ? String(validatedSourceBin).trim().toUpperCase() || '—'
                : undefined);
            selectNextOpenLine(updated, savedLineIds, preferredKey);
            setMaterialInput('');
            setActiveSerialLineId(null);
          }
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
      isInterFacility,
      destTargetNoun,
      destTargetOptions,
      postActionLabel,
      resetScanState,
      selectNextOpenLine,
      load,
      activeRouteKey,
    ],
  );

  const handleConfirmMaterial = async (
    raw: string,
    opts?: { silent?: boolean },
  ): Promise<boolean | { ok: false; message?: string }> => {
    const silent = Boolean(opts?.silent);
    if (!destValidated || activeGroupPicks.length === 0) return false;
    let accepted = false;
    try {
      setConfirmMaterialLoading(true);
      const snCandidate = parseScannedSerial(raw).trim().toUpperCase();
      const materialFromLabel = extractMaterialCode(raw).toUpperCase();

      // --- Bin serial: re-scan each Material serial one-by-one (not whole qty). ---
      if (isBin && snCandidate) {
        if (
          pendingScans.some(scan =>
            scanHasSerial(scan.serial_numbers, snCandidate),
          )
        ) {
          return rejectScan(
            silent,
            'Already scanned',
            snCandidate,
          );
        }

        const serialPick = activeGroupPicks.find(
          pick =>
            !pick.confirmed &&
            pick.quant.is_serial_managed &&
            pick.serials.some(sn => codesEqual(sn, snCandidate)),
        );

        if (!serialPick) {
          const looksLikeSerial =
            /^SN[-_]/i.test(snCandidate) ||
            sourceSerials.some(row =>
              serialRecordMatches(row, snCandidate),
            );
          if (looksLikeSerial) {
            const alreadyOnConfirmed = activeGroupPicks.some(
              pick =>
                pick.confirmed &&
                pick.serials.some(sn => codesEqual(sn, snCandidate)),
            );
            const alreadyReconfirmed = activeGroupPicks.some(pick =>
              (pick.confirmedSerials || []).some(sn =>
                codesEqual(sn, snCandidate),
              ),
            );
            if (alreadyReconfirmed || alreadyOnConfirmed) {
              return rejectScan(
                silent,
                'Already confirmed',
                `Serial ${snCandidate} is already confirmed.`,
              );
            }
            return rejectScan(
              silent,
              'Serial mismatch',
              `Scan a serial that was scanned under Material. Got ${snCandidate}.`,
            );
          }
          // Not a serial label — fall through to material/batch confirm.
        } else {
          if (
            (serialPick.confirmedSerials || []).some(sn =>
              codesEqual(sn, snCandidate),
            )
          ) {
            return rejectScan(
              silent,
              'Already scanned',
              snCandidate,
            );
          }

          if (serialPick.serials.length === 0 || serialPick.quantity <= 0) {
            return rejectScan(
              silent,
              'Serial required',
              `Scan serials under Material first for ${serialPick.material_code}.`,
            );
          }

          const nextConfirmedSerials = [
            ...(serialPick.confirmedSerials || []),
            snCandidate,
          ];
          const serialsFullyConfirmed =
            nextConfirmedSerials.length === serialPick.serials.length;
          const nextPicks = groupPicks.map(pick =>
            pick.lineId === serialPick.lineId
              ? {
                  ...pick,
                  confirmedSerials: nextConfirmedSerials,
                  confirmed: serialsFullyConfirmed,
                }
              : pick,
          );
          const nextActive = nextPicks.filter(pick =>
            openLineIdSet.has(pick.lineId),
          );
          setGroupPicks(nextPicks);
          setLastConfirmedMaterial(snCandidate);

          const stillNeedSerialsOnThis = !serialsFullyConfirmed;
          const stillNeedOtherMaterials = nextActive.some(
            pick => pick.lineId !== serialPick.lineId && !pick.confirmed,
          );
          // Clear for next SN; keep last SN only when everything is confirmed.
          setConfirmMaterialInput(
            stillNeedSerialsOnThis || stillNeedOtherMaterials
              ? ''
              : snCandidate,
          );
          accepted = true;

          if (!serialsFullyConfirmed) {
            return true;
          }

          const ready =
            nextActive.length > 0 &&
            nextActive.every(row => row.confirmed) &&
            nextActive.every(
              row =>
                row.quantity > 0 &&
                (row.quant.is_serial_managed
                  ? row.serials.length === row.quantity &&
                    (row.confirmedSerials || []).length ===
                      row.serials.length
                  : true),
            );
          if (ready) {
            await persistGroupScans(nextActive);
          }
          return true;
        }
      }

      // --- Batch / standard (or WH): confirm by material / batch label. ---
      const materialCode = materialFromLabel;
      const displayCode = materialCode;

      const pickIndex = activeGroupPicks.findIndex(
        pick =>
          codesEqual(pick.material_code, materialCode) && !pick.confirmed,
      );
      if (pickIndex < 0) {
        const already = activeGroupPicks.some(
          pick =>
            codesEqual(pick.material_code, materialCode) && pick.confirmed,
        );
        return rejectScan(
          silent,
          already ? 'Already confirmed' : 'Material mismatch',
          already
            ? `Material ${materialCode} is already confirmed. Scan a remaining material.`
            : `Scan a remaining material from this group. Got ${
                displayCode || materialCode || '—'
              }.`,
        );
      }

      const targetPick = activeGroupPicks[pickIndex];
      const targetId = targetPick.lineId;

      // Bin serial materials cannot be confirmed with a material label alone.
      if (isBin && targetPick.quant.is_serial_managed) {
        return rejectScan(
          silent,
          'Confirm serials',
          `Re-scan each serial for ${targetPick.material_code} (${
            (targetPick.confirmedSerials || []).length
          }/${targetPick.serials.length}).`,
        );
      }

      if (
        isBin &&
        targetPick.quant.is_serial_managed &&
        targetPick.quantity <= 0
      ) {
        setActiveSerialLineId(targetPick.lineId);
        return rejectScan(
          silent,
          'Serial required',
          `Scan at least one serial for ${targetPick.material_code} under Material.`,
        );
      }

      const nextPicks = groupPicks.map(pick =>
        pick.lineId === targetId ? { ...pick, confirmed: true } : pick,
      );
      const nextActive = nextPicks.filter(pick => openLineIdSet.has(pick.lineId));
      const stillNeedConfirm = nextActive.some(
        pick => pick.lineId !== targetId && !pick.confirmed,
      );
      setGroupPicks(nextPicks);
      setConfirmMaterialInput(stillNeedConfirm ? '' : displayCode || materialCode);
      setLastConfirmedMaterial(displayCode || materialCode);
      accepted = true;

      const pick = nextActive.find(row => row.lineId === targetId);
      if (!pick) return false;

      if (pick.quant.is_serial_managed) {
        if (pick.serials.length !== pick.quantity || pick.quantity <= 0) {
          setActiveSerialLineId(pick.lineId);
          return true;
        }
      }

      const ready =
        nextActive.length > 0 &&
        nextActive.every(row => row.confirmed) &&
        nextActive.every(
          row =>
            row.quantity > 0 &&
            (row.quant.is_serial_managed
              ? row.serials.length === row.quantity
              : true),
        );
      if (ready) {
        await persistGroupScans(nextActive);
      }
      return true;
    } finally {
      setConfirmMaterialLoading(false);
      // Invalid / rejected scans must not leave the bad value in the box.
      if (!accepted) {
        setConfirmMaterialInput('');
      }
    }
  };

  const handleAddSerial = async (
    raw: string,
    continuous = false,
  ): Promise<boolean | { ok: false; message?: string }> => {
    const silent = continuous;
    const serialFail = (message: string, scanned?: string) =>
      silent
        ? ({
            ok: false as const,
            title: 'Invalid serial',
            message: scanned || message,
          } as const)
        : false;
    if (!activeSerialLineId) {
      return serialFail('Select a material line for serial scanning.');
    }
    const sn = parseScannedSerial(raw);
    if (!sn) {
      if (!silent) {
        Alert.alert('Validation', 'Please scan a valid serial.');
      }
      return serialFail('No serial number detected');
    }
    const upper = sn.toUpperCase();
    const pick = activeGroupPicks.find(row => row.lineId === activeSerialLineId);
    if (!pick) {
      return serialFail('No active material line for this serial.', upper);
    }

    if (isSerialAlreadyScanned(upper)) {
      if (!silent) {
        Alert.alert('Already scanned', `Serial ${upper} is already scanned.`);
      }
      return silent
        ? { ok: false, title: 'Already scanned', message: upper }
        : false;
    }

    // Reject serials known to belong to a different material in the source bin.
    if (sourceSerials.length > 0) {
      const serialRow = sourceSerials.find(row =>
        serialRecordMatches(row, upper),
      );
      if (serialRow) {
        const serialMat = String(serialRow.material_code || '')
          .trim()
          .toUpperCase();
        if (serialMat && !codesEqual(serialMat, pick.material_code)) {
          if (!silent) {
            Alert.alert(
              'Wrong material',
              `Serial ${upper} belongs to ${serialMat}, not ${pick.material_code}.`,
            );
          }
          return serialFail(
            `Serial ${upper} belongs to ${serialMat}, not ${pick.material_code}.`,
            upper,
          );
        }
      }
    }

    const line = routeGroupLines.find(item => item.id === pick.lineId);
    const openQty = line ? lineOpenScanQuantity(line) : pick.quantity;
    // Inline serial flow: each serial +1 qty up to open/available.
    const maxQty = usesInlineSerialFlow
      ? Math.max(
          0,
          Math.min(
            openQty,
            availableForMaterial(sourceQuants, pick.material_code) || openQty,
          ),
        )
      : pick.quantity;
    if (pick.serials.length >= maxQty) {
      const qtyMsg = `Open quantity for ${pick.material_code} is ${formatOpenQty(
        maxQty,
        pick.uom,
      )}.`;
      if (!silent) {
        Alert.alert('Quantity complete', qtyMsg);
      }
      return serialFail(qtyMsg, upper);
    }

    const nextSerials = [...pick.serials, upper];
    const nextQty = usesInlineSerialFlow ? nextSerials.length : pick.quantity;
    const atOpenMax = nextSerials.length >= maxQty && nextQty > 0;
    const serialsComplete = usesInlineSerialFlow
      ? atOpenMax
      : nextSerials.length === nextQty && nextQty > 0;
    const nextPicks = groupPicks.map(row =>
      row.lineId === activeSerialLineId
        ? {
            ...row,
            serials: nextSerials,
            quantity: nextQty,
            // WH/Plant: ready to submit once ≥1 serial; Bin waits for Confirm Material.
            confirmed: isInterFacility
              ? nextSerials.length > 0
              : false,
            confirmedSerials: usesInlineSerialFlow
              ? []
              : row.confirmedSerials || [],
          }
        : row,
    );
    const nextActive = nextPicks.filter(row => openLineIdSet.has(row.lineId));
    setGroupPicks(nextPicks);

    if (serialsComplete || (usesInlineSerialFlow && nextSerials.length > 0)) {
      const nextSerialLine = nextActive.find(row => {
        if (!row.quant.is_serial_managed) return false;
        const otherLine = routeGroupLines.find(item => item.id === row.lineId);
        const otherOpen = otherLine ? lineOpenScanQuantity(otherLine) : 0;
        const otherAvail = availableForMaterial(
          sourceQuants,
          row.material_code,
        );
        const otherMax = Math.max(
          0,
          Math.min(otherOpen, otherAvail > 0 ? otherAvail : otherOpen),
        );
        return row.serials.length < otherMax;
      });
      setActiveSerialLineId(nextSerialLine?.lineId || activeSerialLineId);

      // BIN auto-saves after confirm+serials; WH/Plant wait for Submit Transfer.
      if (!isInterFacility) {
        const ready =
          nextActive.length > 0 &&
          nextActive.every(row => row.confirmed) &&
          nextActive.every(
            row =>
              row.quantity > 0 &&
              (row.quant.is_serial_managed
                ? row.serials.length === row.quantity
                : true),
          );
        if (ready) {
          await persistGroupScans(nextActive);
        }
      }
    }

    return true;
  };

  const handleRemoveSerial = (serialCode: string, lineId?: string) => {
    const targetLineId = lineId || activeSerialLineId;
    if (!targetLineId) return;
    setGroupPicks(prev =>
      prev.map(row => {
        if (row.lineId !== targetLineId) return row;
        const serials = row.serials.filter(s => s !== serialCode);
        return {
          ...row,
          serials,
          quantity: usesInlineSerialFlow ? serials.length : row.quantity,
          confirmed: isInterFacility ? serials.length > 0 : false,
          confirmedSerials: (row.confirmedSerials || []).filter(
            sn => !codesEqual(sn, serialCode),
          ),
        };
      }),
    );
  };

  // WH/Plant: local scans ready to persist (serials complete / non-serial auto-confirmed).
  const localReadyPicks = useMemo(
    () =>
      isInterFacility
        ? activeGroupPicks.filter(pick =>
            pick.quant.is_serial_managed
              ? pick.confirmed &&
                pick.serials.length > 0 &&
                pick.serials.length === pick.quantity
              : pick.confirmed,
          )
        : [],
    [isInterFacility, activeGroupPicks],
  );

  /**
   * WH/Plant picks safe to save as PENDING immediately (like Bin):
   * - non-serial: confirmed
   * - serial: all open qty serials scanned for that line
   * Partial serial lines stay local until complete or Submit.
   */
  const interFacilityPersistPicks = useMemo(() => {
    if (!isInterFacility) return [];
    return localReadyPicks.filter(pick => {
      if (!pick.quant.is_serial_managed) return true;
      const line =
        routeGroupLines.find(item => item.id === pick.lineId) ||
        order?.items?.find(item => item.id === pick.lineId);
      const openQty = line ? lineOpenScanQuantity(line) : 0;
      return openQty > 0 && pick.serials.length >= openQty;
    });
  }, [isInterFacility, localReadyPicks, routeGroupLines, order?.items]);

  const interFacilityPersistKey = useMemo(
    () =>
      interFacilityPersistPicks
        .map(
          pick =>
            `${pick.lineId}:${pick.quantity}:${pick.serials.join(',')}`,
        )
        .sort()
        .join('|'),
    [interFacilityPersistPicks],
  );
  const lastInterPersistKeyRef = useRef('');

  const interGroupReady =
    isInterFacility &&
    localReadyPicks.length > 0 &&
    localReadyPicks.length === activeGroupPicks.length;

  // Saved PENDING scans + newly scanned local picks waiting for Submit.
  const readySubmitCount = pendingScans.length + localReadyPicks.length;

  /**
   * WH / Plant Confirmation Pending: group materials that share the same
   * source bin + destination under one "BIN → DEST" header (APK only).
   */
  const interFacilityReadyPendingGroups = useMemo(() => {
    if (!isInterFacility) return [];

    type ReadyRow =
      | {
          kind: 'pending';
          key: string;
          material_code: string;
          quantity: number;
          uom?: string | null;
          serials: string[];
          scanId: string;
          sourceBin: string;
          destTarget: string;
        }
      | {
          kind: 'local';
          key: string;
          material_code: string;
          quantity: number;
          uom?: string | null;
          serials: string[];
          lineId: string;
          sourceBin: string;
          destTarget: string;
        };

    const plannedSource =
      String(order?.source_warehouse_code || '').trim().toUpperCase() || '—';
    const plannedDest =
      String(
        selectedDestWarehouse ||
          destTargetOptions[0] ||
          (isPlant
            ? order?.destination_plant_code ||
              order?.destination_warehouse_code
            : order?.destination_warehouse_code) ||
          '',
      )
        .trim()
        .toUpperCase() || '—';

    const rows: ReadyRow[] = [
      ...pendingScans.map(scan => {
        const serials = (scan.serial_numbers || [])
          .map(sn => String(sn || '').trim())
          .filter(Boolean);
        return {
          kind: 'pending' as const,
          key: `pending-${scan.id}`,
          material_code: String(scan.material_code || '').trim() || '—',
          quantity: Number(scan.quantity) || 0,
          uom: scan.uom,
          serials,
          scanId: scan.id,
          sourceBin:
            String(scan.source_bin_code || '').trim().toUpperCase() || '—',
          destTarget: plannedDest,
        };
      }),
      ...localReadyPicks.map(pick => ({
        kind: 'local' as const,
        key: `local-${pick.lineId}`,
        material_code: pick.material_code,
        quantity: pick.quantity,
        uom: pick.uom,
        serials: pick.serials,
        lineId: pick.lineId,
        sourceBin:
          String(validatedSourceBin || '').trim().toUpperCase() || '—',
        destTarget: plannedDest,
      })),
    ];

    const map = new Map<
      string,
      {
        key: string;
        sourceBin: string;
        sourceTarget: string;
        destTarget: string;
        rows: ReadyRow[];
      }
    >();

    for (const row of rows) {
      const groupKey = `${row.sourceBin}|${row.destTarget}`;
      const existing = map.get(groupKey);
      if (existing) {
        existing.rows.push(row);
      } else {
        map.set(groupKey, {
          key: groupKey,
          sourceBin: row.sourceBin,
          sourceTarget: plannedSource,
          destTarget: row.destTarget,
          rows: [row],
        });
      }
    }

    return Array.from(map.values());
  }, [
    isInterFacility,
    isPlant,
    pendingScans,
    localReadyPicks,
    validatedSourceBin,
    selectedDestWarehouse,
    destTargetOptions,
    order?.source_warehouse_code,
    order?.destination_warehouse_code,
    order?.destination_plant_code,
  ]);

  // WH/Plant: persist completed materials as PENDING so go-back keeps progress (Bin already does this).
  useEffect(() => {
    if (!isInterFacility) return;
    if (savingScanRef.current || savingScan) return;
    if (!validatedSourceBin) return;
    if (!interFacilityPersistKey || interFacilityPersistPicks.length === 0) {
      return;
    }
    if (lastInterPersistKeyRef.current === interFacilityPersistKey) return;
    const destCode = String(
      selectedDestWarehouse || destTargetOptions[0] || '',
    )
      .trim()
      .toUpperCase();
    if (!destCode) return;

    lastInterPersistKeyRef.current = interFacilityPersistKey;
    const picksSnapshot = interFacilityPersistPicks.map(pick => ({
      ...pick,
      confirmed: true,
    }));
    void persistGroupScans(picksSnapshot, destCode).then(ok => {
      if (!ok) {
        // Allow a later retry after the operator changes something.
        lastInterPersistKeyRef.current = '';
      }
    });
  }, [
    isInterFacility,
    savingScan,
    validatedSourceBin,
    selectedDestWarehouse,
    destTargetOptions,
    interFacilityPersistKey,
    interFacilityPersistPicks,
    persistGroupScans,
  ]);

  // After reload / go-back: restore source + dest from PENDING so Submit stays usable.
  // Scope restore to the *active* open source-bin route so completing/switching
  // bins cannot re-lock Source Bin to pendingScans[0] from another bin.
  useEffect(() => {
    if (!isInterFacility || !order) return;
    if (pendingScans.length === 0) return;

    if (!selectedDestWarehouse && destTargetOptions.length >= 1) {
      setSelectedDestWarehouse(destTargetOptions[0]);
    }

    if (validatedSourceBin) return;

    const expectedSource =
      activeRouteGroup?.source && activeRouteGroup.source !== '—'
        ? String(activeRouteGroup.source).trim().toUpperCase()
        : '';
    if (!expectedSource) return;

    const hasPendingForActiveRoute = pendingScans.some(scan =>
      codesEqual(scan.source_bin_code, expectedSource),
    );
    if (!hasPendingForActiveRoute) return;

    setSourceBinInput(expectedSource);
    setValidatedSourceBin(expectedSource);
    let cancelled = false;
    void (async () => {
      try {
        const quants = await BinTransferService.loadSourceQuants(expectedSource);
        if (!cancelled) {
          setSourceQuants(quants);
        }
      } catch {
        // Keep restored bin code even if stock refresh fails.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    isInterFacility,
    order,
    pendingScans,
    validatedSourceBin,
    selectedDestWarehouse,
    destTargetOptions,
    activeRouteGroup?.source,
  ]);

  const canPostConfirm = isInterFacility
    ? !savingScan &&
      !confirmLoading &&
      readySubmitCount > 0 &&
      // Dest is only required when we still need to persist local picks.
      (pendingScans.length > 0
        ? true
        : Boolean(selectedDestWarehouse) || destTargetOptions.length > 0)
    : pendingScans.length > 0 && !savingScan && !confirmLoading;

  const handlePostConfirm = async () => {
    if (!order) return;

    if (isInterFacility) {
      if (!selectedDestWarehouse) {
        Alert.alert(
          'Validation',
          `Select destination ${destTargetNoun} first.`,
        );
        return;
      }
      if (!interGroupReady && pendingScans.length === 0) {
        Alert.alert('Validation', 'Scan at least one material before submitting.');
        return;
      }

      try {
        setConfirmLoading(true);
        setReadyConfirmOpen(false);

        let working = order;
        if (interGroupReady) {
          const destCode = String(
            selectedDestWarehouse || destTargetOptions[0] || '',
          )
            .trim()
            .toUpperCase();
          if (!destCode) {
            Alert.alert(
              'Validation',
              `Select destination ${destTargetNoun} first.`,
            );
            return;
          }
          const picks = activeGroupPicks.map(pick => ({
            ...pick,
            confirmed: true,
          }));
          const saved = await persistGroupScans(picks, destCode);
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
            isPlant
              ? 'Failed to submit plant transfer.'
              : 'Failed to submit warehouse transfer.',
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

  const handleRemoveLocalReadyPick = (lineId: string) => {
    Alert.alert('Remove material', 'Remove this scanned material?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          setGroupPicks(prev => prev.filter(pick => pick.lineId !== lineId));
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
      (isInterFacility && order?.status === 'IN_TRANSIT' && !stillOpen)
    ) {
      navigation.goBack();
      return;
    }
    resetScanState();
    void load();
  };

  const handleScannerResult = async (
    scannedValue: string,
  ): Promise<boolean | { ok: false; message?: string }> => {
    const target = scannerTarget;
    if (target === 'source_bin') {
      // Modal shows success toast then closes via onClose.
      return handleValidateSourceBin(scannedValue, { silent: true });
    }
    if (target === 'material') {
      return handleValidateMaterial(scannedValue, { silent: true });
    }
    if (target === 'dest_bin') {
      return handleValidateDestBin(scannedValue, { silent: true });
    }
    if (target === 'material_confirm') {
      return handleConfirmMaterial(scannedValue, { silent: true });
    }
    if (target === 'serial_continuous') {
      // Inline serial flow scans SNs through Material (same as wedge/RFID).
      if (usesInlineSerialFlow) {
        return handleValidateMaterial(scannedValue, { silent: true });
      }
      return handleAddSerial(scannedValue, true);
    }
    if (target === 'serial_confirm_continuous') {
      return handleConfirmMaterial(scannedValue, { silent: true });
    }
    return false;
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

  // Storage-location keeps a simple read-only detail for now.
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
              style={[
                styles.dropdownTrigger,
                allLineItemsDone && styles.dropdownTriggerDisabled,
              ]}
              activeOpacity={0.75}
              disabled={allLineItemsDone}
              onPress={() => {
                if (allLineItemsDone) return;
                setLineSearch('');
                setLinePickerOpen(true);
              }}>
              <Text
                style={[
                  styles.dropdownTriggerText,
                  allLineItemsDone && styles.dropdownTriggerTextDisabled,
                ]}
                numberOfLines={1}>
                {displayRouteGroup
                  ? formatRouteGroupLabel(displayRouteGroup)
                  : 'Select line item'}
              </Text>
              <Text
                style={[
                  styles.dropdownChevron,
                  allLineItemsDone && styles.dropdownChevronDisabled,
                ]}>
                ▾
              </Text>
            </TouchableOpacity>
          </DetailFieldRow>

          {displayRouteGroup ? (
            <DetailFieldRow label="Planned">
              <DetailValue>
                {isInterFacility
                  ? isPlant
                    ? `${order.source_warehouse_code || '—'} → ${
                        order.destination_plant_code ||
                        order.destination_warehouse_code ||
                        '—'
                      }`
                    : `${order.source_warehouse_code || '—'} → ${
                        order.destination_warehouse_code || '—'
                      }`
                  : `${displayRouteGroup.source} → ${displayRouteGroup.dest}`}
              </DetailValue>
            </DetailFieldRow>
          ) : null}

          <DetailFieldRow label="Source Bin">
            <View style={styles.scanFieldGroup}>
              {binRfidEnabled ? (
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
                      setSourceSerials([]);
                      resetDownstreamFromSource();
                    }
                  }}
                  onScan={handleValidateSourceBin}
                  onFocus={() => setSourceBinRfidFocused(true)}
                  onBlur={() => setSourceBinRfidFocused(false)}
                  active={
                    sourceBinRfidFocused &&
                    Boolean(activeLine) &&
                    !sourceLoading
                  }
                  right={
                    sourceLoading ? (
                      <View style={styles.inputSpinnerContainer}>
                        <ActivityIndicator
                          size="small"
                          color={Colors.primary}
                        />
                      </View>
                    ) : null
                  }
                />
              ) : (
                <ScanTextField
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
                      setSourceSerials([]);
                      resetDownstreamFromSource();
                    }
                  }}
                  onScan={handleValidateSourceBin}
                  right={
                    sourceLoading ? (
                      <View style={styles.inputSpinnerContainer}>
                        <ActivityIndicator
                          size="small"
                          color={Colors.primary}
                        />
                      </View>
                    ) : null
                  }
                />
              )}
              {!binRfidEnabled ? (
                <CameraScanButton
                  onPress={() => setScannerTarget('source_bin')}
                  disabled={sourceLoading || !activeLine}
                  label=""
                  compact
                />
              ) : null}
            </View>
          </DetailFieldRow>

          <DetailFieldRow
            label="Material"
            compact={materialFieldOpen}>
            <View style={styles.scanFieldGroup}>
              {materialRfidEnabled ? (
                <RfidTextField
                  style={styles.noMarginField}
                  showLabel={false}
                  showClear={false}
                  neutral
                  compact
                  keepFocus={materialFieldOpen}
                  value={materialFieldValue}
                  placeholder={
                    canScanMoreSerials && serialProgress
                      ? `Scan serial (${serialProgress.scanned}/${serialProgress.max})`
                      : materialsComplete && !canScanMoreSerials
                        ? materialFieldValue || 'All scanned'
                        : 'Scan material'
                  }
                  validated={
                    materialsComplete &&
                    !canScanMoreSerials &&
                    Boolean(materialFieldValue)
                  }
                  editable={materialFieldOpen}
                  onFocus={() => setMaterialRfidFocused(true)}
                  onBlur={() => setMaterialRfidFocused(false)}
                  active={materialRfidFocused && materialFieldOpen}
                  onChangeText={setMaterialInput}
                  onScan={handleValidateMaterial}
                  right={
                    materialLoading ? (
                      <View style={styles.inputSpinnerContainer}>
                        <ActivityIndicator
                          size="small"
                          color={Colors.primary}
                        />
                      </View>
                    ) : null
                  }
                />
              ) : (
                <ScanTextField
                  style={styles.noMarginField}
                  showLabel={false}
                  showClear={false}
                  neutral
                  compact
                  keepFocus={materialFieldOpen}
                  value={materialFieldValue}
                  placeholder={
                    canScanMoreSerials && serialProgress
                      ? `Scan serial (${serialProgress.scanned}/${serialProgress.max})`
                      : materialsComplete && !canScanMoreSerials
                        ? materialFieldValue || 'All scanned'
                        : 'Scan material'
                  }
                  validated={
                    materialsComplete &&
                    !canScanMoreSerials &&
                    Boolean(materialFieldValue)
                  }
                  editable={materialFieldOpen}
                  onChangeText={setMaterialInput}
                  onScan={handleValidateMaterial}
                  right={
                    materialLoading ? (
                      <View style={styles.inputSpinnerContainer}>
                        <ActivityIndicator
                          size="small"
                          color={Colors.primary}
                        />
                      </View>
                    ) : null
                  }
                />
              )}
              {!materialRfidEnabled ? (
                <CameraScanButton
                  onPress={() =>
                    setScannerTarget(
                      // Serial materials: keep camera open like Putaway continuous scan.
                      usesInlineSerialFlow ? 'serial_continuous' : 'material',
                    )
                  }
                  disabled={!materialScanEnabled}
                  label=""
                  compact
                />
              ) : null}
            </View>
          </DetailFieldRow>

          {sourceValidated && totalLineCount > 0 ? (
            <View style={styles.progressBlock}>
              <View style={styles.progressHeader}>
                <Text style={styles.progressTitle}>
                  {isBin && serialProgress && canScanMoreSerials
                    ? `Scanned ${serialProgress.scanned}/${serialProgress.max}`
                    : `Materials ${scannedCount}/${totalLineCount}`}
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
              {!isBin && serialProgress && canScanMoreSerials ? (
                <Text style={styles.progressHint} numberOfLines={1}>
                  {serialProgress.material_code}: serial{' '}
                  {serialProgress.scanned}/{serialProgress.max}
                </Text>
              ) : null}
            </View>
          ) : null}

          {isInterFacility ? (
            <DetailFieldRow label={destTargetLabel}>
              <TouchableOpacity
                style={[
                  styles.dropdownTrigger,
                  selectedDestWarehouse
                    ? styles.dropdownTriggerValidated
                    : null,
                  !canSelectDestTarget && styles.dropdownTriggerDisabled,
                ]}
                activeOpacity={0.75}
                disabled={!canSelectDestTarget}
                onPress={() => setDestWhPickerOpen(true)}>
                <Text
                  style={[
                    styles.dropdownTriggerText,
                    !selectedDestWarehouse && styles.dropdownPlaceholder,
                  ]}
                  numberOfLines={1}>
                  {selectedDestWarehouse ||
                    (destTargetOptions[0]
                      ? `Select ${destTargetOptions[0]}`
                      : `Select destination ${destTargetNoun}`)}
                </Text>
                <Text style={styles.dropdownChevron}>▾</Text>
              </TouchableOpacity>
            </DetailFieldRow>
          ) : (
            <DetailFieldRow label="Destination">
              <View style={styles.scanFieldGroup}>
                {binRfidEnabled ? (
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
                    editable={hasScannedMaterials && !destLoading}
                    onFocus={() => setDestBinRfidFocused(true)}
                    onBlur={() => setDestBinRfidFocused(false)}
                    active={
                      destBinRfidFocused &&
                      hasScannedMaterials &&
                      !destLoading
                    }
                    onChangeText={text => {
                      setDestBinInput(text);
                      if (validatedDestBin && text !== validatedDestBin) {
                        setValidatedDestBin('');
                        setConfirmMaterialInput('');
                        setLastConfirmedMaterial('');
                        // Bin: keep Material serials/qty; only re-confirm after new dest.
                        setGroupPicks(prev =>
                          prev.map(pick =>
                            isBin
                              ? {
                                  ...pick,
                                  confirmed: false,
                                  confirmedSerials: [],
                                }
                              : {
                                  ...pick,
                                  confirmed: false,
                                  serials: [],
                                  confirmedSerials: [],
                                },
                          ),
                        );
                        if (!isBin) {
                          setActiveSerialLineId(null);
                        }
                      }
                    }}
                    onScan={handleValidateDestBin}
                    right={
                      destLoading ? (
                        <View style={styles.inputSpinnerContainer}>
                          <ActivityIndicator
                            size="small"
                            color={Colors.primary}
                          />
                        </View>
                      ) : null
                    }
                  />
                ) : (
                  <ScanTextField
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
                    editable={hasScannedMaterials && !destLoading}
                    onChangeText={text => {
                      setDestBinInput(text);
                      if (validatedDestBin && text !== validatedDestBin) {
                        setValidatedDestBin('');
                        setConfirmMaterialInput('');
                        setLastConfirmedMaterial('');
                        setGroupPicks(prev =>
                          prev.map(pick =>
                            isBin
                              ? {
                                  ...pick,
                                  confirmed: false,
                                  confirmedSerials: [],
                                }
                              : {
                                  ...pick,
                                  confirmed: false,
                                  serials: [],
                                  confirmedSerials: [],
                                },
                          ),
                        );
                        if (!isBin) {
                          setActiveSerialLineId(null);
                        }
                      }
                    }}
                    onScan={handleValidateDestBin}
                    right={
                      destLoading ? (
                        <View style={styles.inputSpinnerContainer}>
                          <ActivityIndicator
                            size="small"
                            color={Colors.primary}
                          />
                        </View>
                      ) : null
                    }
                  />
                )}
                {!binRfidEnabled ? (
                  <CameraScanButton
                    onPress={() => setScannerTarget('dest_bin')}
                    disabled={!hasScannedMaterials || destLoading}
                    label=""
                    compact
                  />
                ) : null}
              </View>
            </DetailFieldRow>
          )}

          {!isInterFacility ? (
            <>
              <DetailFieldRow
                label="Confirm Material"
                compact={destValidated && !allMaterialsConfirmed}>
                <View style={styles.scanFieldGroup}>
                  {materialRfidEnabled ? (
                    <RfidTextField
                      style={styles.noMarginField}
                      showLabel={false}
                      showClear={false}
                      neutral
                      compact
                      keepFocus={destValidated && !allMaterialsConfirmed}
                      value={confirmFieldValue}
                      placeholder={
                        allMaterialsConfirmed
                          ? confirmFieldValue || 'All confirmed'
                          : binConfirmSerialProgress
                            ? `Confirm serial (${binConfirmSerialProgress.scanned}/${binConfirmSerialProgress.max})`
                            : `Confirm (${confirmedCount}/${Math.max(
                                activeGroupPicks.length,
                                1,
                              )})`
                      }
                      validated={
                        allMaterialsConfirmed && Boolean(confirmFieldValue)
                      }
                      editable={destValidated && !allMaterialsConfirmed}
                      onFocus={() => setConfirmMaterialRfidFocused(true)}
                      onBlur={() => setConfirmMaterialRfidFocused(false)}
                      active={
                        confirmMaterialRfidFocused &&
                        destValidated &&
                        !allMaterialsConfirmed
                      }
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
                  ) : (
                    <ScanTextField
                      style={styles.noMarginField}
                      showLabel={false}
                      showClear={false}
                      neutral
                      compact
                      keepFocus={destValidated && !allMaterialsConfirmed}
                      value={confirmFieldValue}
                      placeholder={
                        allMaterialsConfirmed
                          ? confirmFieldValue || 'All confirmed'
                          : binConfirmSerialProgress
                            ? `Confirm serial (${binConfirmSerialProgress.scanned}/${binConfirmSerialProgress.max})`
                            : `Confirm (${confirmedCount}/${Math.max(
                                activeGroupPicks.length,
                                1,
                              )})`
                      }
                      validated={
                        allMaterialsConfirmed && Boolean(confirmFieldValue)
                      }
                      editable={destValidated && !allMaterialsConfirmed}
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
                  )}
                  {!materialRfidEnabled ? (
                    <CameraScanButton
                      onPress={() =>
                        setScannerTarget(
                          binConfirmSerialProgress
                            ? 'serial_confirm_continuous'
                            : 'material_confirm',
                        )
                      }
                      disabled={
                        !destValidated ||
                        allMaterialsConfirmed ||
                        confirmMaterialLoading
                      }
                      label=""
                      compact
                    />
                  ) : null}
                </View>
              </DetailFieldRow>

              {destValidated && hasScannedMaterials ? (
                <View style={styles.progressBlock}>
                  <View style={styles.progressHeader}>
                    <Text style={styles.progressTitle}>
                      Confirmed {confirmedCount}/{activeGroupPicks.length}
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
                  {binConfirmSerialProgress ? (
                    <Text style={styles.progressHint} numberOfLines={1}>
                      {binConfirmSerialProgress.material_code}: confirm serial{' '}
                      {binConfirmSerialProgress.scanned}/
                      {binConfirmSerialProgress.max}
                    </Text>
                  ) : lastConfirmedMaterial && !allMaterialsConfirmed ? (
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

          {savingScan ? (
            <View style={styles.inlineLoadingRow}>
              <ActivityIndicator size="small" color={Colors.primary} />
              <Text style={styles.inlineLoadingText}>Saving scan…</Text>
            </View>
          ) : null}

          {readySubmitCount > 0 ? (
            <View style={styles.readyBlock}>
              <View style={styles.readyHeader}>
                <Text style={styles.readyTitle}>
                  Confirmation Pending ({readySubmitCount}) · {postActionLabel}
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
              readySubmitCount > 0
                ? `${postActionLabel} (${readySubmitCount})`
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
                {isInterFacility ? 'Select Source Bin' : 'Select Line Item'}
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
                  const selected =
                    group.key === displayRouteGroup?.key ||
                    group.key === activeRouteGroup?.key;
                  const complete = isRouteGroupComplete(group);
                  return (
                    <TouchableOpacity
                      key={group.key}
                      style={[
                        styles.pickerOption,
                        selected && !complete && styles.pickerOptionSelected,
                        complete && styles.pickerOptionDisabled,
                      ]}
                      activeOpacity={complete ? 1 : 0.75}
                      disabled={complete}
                      onPress={() => {
                        if (complete) return;
                        const openLine =
                          group.lines.find(
                            line => lineOpenScanQuantity(line) > 0,
                          ) || group.lines[0];
                        // Clear prior bin scan state before switching routes so
                        // multi-source-bin WH/Plant orders can process bin 2+.
                        if (group.key !== activeRouteGroup?.key) {
                          resetScanState();
                        }
                        setActiveLineId(openLine?.id || '');
                        setLinePickerOpen(false);
                      }}>
                      <Text
                        style={[
                          styles.pickerOptionText,
                          selected &&
                            !complete &&
                            styles.pickerOptionTextSelected,
                          complete && styles.pickerOptionTextDisabled,
                        ]}
                        numberOfLines={2}>
                        {formatRouteGroupLabel(group)}
                        {complete ? '  · Done' : ''}
                      </Text>
                      <Text
                        style={[
                          styles.pickerOptionSubText,
                          complete && styles.pickerOptionSubTextDisabled,
                        ]}
                        numberOfLines={2}>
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
                  Remaining ({remainingMaterialRows.length})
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
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled={false}
              showsVerticalScrollIndicator>
              {materialsDetailTab === 'remaining' ? (
                remainingMaterialRows.length === 0 ? (
                  <Text style={styles.pickerEmptyText}>
                    All materials scanned
                  </Text>
                ) : (
                  remainingMaterialRows.map(row => {
                    const short = row.available < row.openQty;
                    return (
                      <View key={row.lineId} style={styles.materialsRow}>
                        <Text style={styles.materialsRowTitle} numberOfLines={1}>
                          {row.material_code}
                        </Text>
                        <Text style={styles.materialsRowMeta}>
                          {row.kind === 'serial_left'
                            ? `Serial left ${formatOpenQty(
                                row.openQty,
                                row.uom,
                              )} · scanned ${row.serialScanned}/${row.serialMax}`
                            : `Open ${formatOpenQty(row.openQty, row.uom)} · Avail ${formatOpenQty(
                                row.available,
                                row.uom,
                              )}`}
                          {row.kind === 'line' && short ? ' · low stock' : ''}
                        </Text>
                      </View>
                    );
                  })
                )
              ) : activeGroupPicks.length === 0 ? (
                <Text style={styles.pickerEmptyText}>No materials scanned yet</Text>
              ) : (
                activeGroupPicks.map(pick => {
                  const line = routeGroupLines.find(
                    item => item.id === pick.lineId,
                  );
                  const openQty = line
                    ? lineOpenScanQuantity(line)
                    : pick.quantity;
                  const serialMax = pick.quant.is_serial_managed
                    ? Math.max(openQty, pick.serials.length)
                    : 0;
                  const serialsOpen = Boolean(
                    detailSerialExpanded[pick.lineId],
                  );
                  return (
                    <View key={pick.lineId} style={styles.materialsRow}>
                      <Text
                        style={styles.materialsRowTitleDone}
                        numberOfLines={1}>
                        ✓ {pick.material_code}
                      </Text>
                      <Text style={styles.materialsRowMeta}>
                        {pick.quant.is_serial_managed
                          ? `${formatOpenQty(pick.quantity, pick.uom)} · serial ${
                              pick.serials.length
                            }/${serialMax}`
                          : formatOpenQty(pick.quantity, pick.uom)}
                        {pick.confirmed
                          ? ' · confirmed'
                          : ' · pending confirm'}
                      </Text>
                      {pick.quant.is_serial_managed &&
                      pick.serials.length > 0 ? (
                        <View style={styles.detailSerialList}>
                          <TouchableOpacity
                            style={styles.serialListHeader}
                            activeOpacity={0.7}
                            onPress={() =>
                              setDetailSerialExpanded(prev => ({
                                ...prev,
                                [pick.lineId]: !prev[pick.lineId],
                              }))
                            }>
                            <Text style={styles.serialListTitle}>
                              Scanned serials ({pick.serials.length})
                            </Text>
                            <Text style={styles.serialListArrow}>
                              {serialsOpen ? '▲' : '▼'}
                            </Text>
                          </TouchableOpacity>
                          {serialsOpen ? (
                            <View style={styles.detailSerialItems}>
                              {pick.serials.map((sn, idx) => (
                                <View key={sn} style={styles.detailSerialRow}>
                                  <Text style={styles.serialIndexText}>
                                    {idx + 1}.
                                  </Text>
                                  <Text
                                    style={styles.serialRowText}
                                    numberOfLines={1}
                                    selectable>
                                    {sn}
                                  </Text>
                                  <TouchableOpacity
                                    onPress={() =>
                                      handleRemoveSerial(sn, pick.lineId)
                                    }
                                    hitSlop={{
                                      top: 8,
                                      bottom: 8,
                                      left: 8,
                                      right: 8,
                                    }}>
                                    <Text style={styles.chipRemoveText}>×</Text>
                                  </TouchableOpacity>
                                </View>
                              ))}
                            </View>
                          ) : null}
                        </View>
                      ) : null}
                    </View>
                  );
                })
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
                Confirm ({confirmedCount}/{Math.max(activeGroupPicks.length, 1)})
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
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled={false}
              showsVerticalScrollIndicator>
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
                Confirmation Pending ({readySubmitCount})
              </Text>
              <TouchableOpacity onPress={() => setReadyConfirmOpen(false)}>
                <Text style={styles.pickerCloseText}>Close</Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              style={styles.materialsList}
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled={false}
              showsVerticalScrollIndicator>
              {readySubmitCount === 0 ? (
                <Text style={styles.pickerEmptyText}>No saved scans</Text>
              ) : isInterFacility ? (
                interFacilityReadyPendingGroups.map(group => (
                  <View key={group.key} style={styles.readyGroupBlock}>
                    <Text style={styles.readyGroupHeaderText}>
                      {group.sourceTarget} → {group.destTarget}
                    </Text>
                    <View style={styles.readyTableHeader}>
                      <Text style={[styles.readyTableCol, styles.readyColMaterial]}>
                        Material Code
                      </Text>
                      <Text style={[styles.readyTableCol, styles.readyColQty]}>
                        Quantity
                      </Text>
                      <Text style={[styles.readyTableCol, styles.readyColAction]}>
                        Action
                      </Text>
                    </View>
                    {group.rows.map(row => (
                      <View key={row.key} style={styles.readyTableRow}>
                        <Text
                          style={[styles.readyTableCell, styles.readyColMaterial]}
                          numberOfLines={1}>
                          {row.material_code}
                        </Text>
                        <Text
                          style={[styles.readyTableCell, styles.readyColQty]}
                          numberOfLines={1}>
                          {formatOpenQty(row.quantity, row.uom)}
                        </Text>
                        <TouchableOpacity
                          style={styles.readyColAction}
                          onPress={() =>
                            row.kind === 'pending'
                              ? handleDeleteScan(row.scanId)
                              : handleRemoveLocalReadyPick(row.lineId)
                          }>
                          <Text style={styles.deleteText}>Remove</Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                ))
              ) : (
                <>
                  {pendingScans.map(scan => {
                    const pendingSerials = (scan.serial_numbers || [])
                      .map(sn => String(sn || '').trim())
                      .filter(Boolean);
                    const expandKey = `pending-${scan.id}`;
                    const serialsOpen = Boolean(
                      detailSerialExpanded[expandKey],
                    );
                    return (
                      <View key={scan.id} style={styles.readyModalRow}>
                        <View style={styles.readyTextWrap}>
                          <Text style={styles.readyMaterial} numberOfLines={1}>
                            {scan.material_code}
                          </Text>
                          <Text style={styles.readyMeta} numberOfLines={1}>
                            {isInterFacility
                              ? `${scan.source_bin_code} → ${
                                  isPlant
                                    ? order.destination_plant_code ||
                                      order.destination_warehouse_code ||
                                      '—'
                                    : order.destination_warehouse_code || '—'
                                }`
                              : `${scan.source_bin_code} → ${
                                  scan.destination_bin_code || '—'
                                }`}
                          </Text>
                          <Text style={styles.readyMeta}>
                            {formatOpenQty(
                              Number(scan.quantity) || 0,
                              scan.uom,
                            )}
                            {pendingSerials.length > 0
                              ? ` · serial ${pendingSerials.length}`
                              : ''}
                          </Text>
                          {pendingSerials.length > 0 ? (
                            <View style={styles.detailSerialList}>
                              <TouchableOpacity
                                style={styles.serialListHeader}
                                activeOpacity={0.7}
                                onPress={() =>
                                  setDetailSerialExpanded(prev => ({
                                    ...prev,
                                    [expandKey]: !prev[expandKey],
                                  }))
                                }>
                                <Text style={styles.serialListTitle}>
                                  Scanned serials ({pendingSerials.length})
                                </Text>
                                <Text style={styles.serialListArrow}>
                                  {serialsOpen ? '▲' : '▼'}
                                </Text>
                              </TouchableOpacity>
                              {serialsOpen ? (
                                <View style={styles.detailSerialItems}>
                                  {pendingSerials.map((sn, idx) => (
                                    <View
                                      key={`${scan.id}-${sn}-${idx}`}
                                      style={styles.detailSerialRow}>
                                      <Text style={styles.serialIndexText}>
                                        {idx + 1}.
                                      </Text>
                                      <Text
                                        style={styles.serialRowText}
                                        numberOfLines={1}
                                        selectable>
                                        {sn}
                                      </Text>
                                    </View>
                                  ))}
                                </View>
                              ) : null}
                            </View>
                          ) : null}
                        </View>
                        <TouchableOpacity
                          onPress={() => handleDeleteScan(scan.id)}>
                          <Text style={styles.deleteText}>Remove</Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                  {localReadyPicks.map(pick => {
                    const serialsOpen = Boolean(
                      detailSerialExpanded[`ready-${pick.lineId}`],
                    );
                    return (
                      <View
                        key={`local-${pick.lineId}`}
                        style={styles.readyModalRow}>
                        <View style={styles.readyTextWrap}>
                          <Text style={styles.readyMaterial} numberOfLines={1}>
                            {pick.material_code}
                          </Text>
                          <Text style={styles.readyMeta} numberOfLines={1}>
                            {`${validatedSourceBin || '—'} → ${
                              selectedDestWarehouse ||
                              destTargetOptions[0] ||
                              '—'
                            }`}
                          </Text>
                          <Text style={styles.readyMeta}>
                            {formatOpenQty(pick.quantity, pick.uom)} · pending
                            save
                            {pick.quant.is_serial_managed
                              ? ` · serial ${pick.serials.length}`
                              : ''}
                          </Text>
                          {pick.quant.is_serial_managed &&
                          pick.serials.length > 0 ? (
                            <View style={styles.detailSerialList}>
                              <TouchableOpacity
                                style={styles.serialListHeader}
                                activeOpacity={0.7}
                                onPress={() =>
                                  setDetailSerialExpanded(prev => ({
                                    ...prev,
                                    [`ready-${pick.lineId}`]:
                                      !prev[`ready-${pick.lineId}`],
                                  }))
                                }>
                                <Text style={styles.serialListTitle}>
                                  Scanned serials ({pick.serials.length})
                                </Text>
                                <Text style={styles.serialListArrow}>
                                  {serialsOpen ? '▲' : '▼'}
                                </Text>
                              </TouchableOpacity>
                              {serialsOpen ? (
                                <View style={styles.detailSerialItems}>
                                  {pick.serials.map((sn, idx) => (
                                    <View
                                      key={sn}
                                      style={styles.detailSerialRow}>
                                      <Text style={styles.serialIndexText}>
                                        {idx + 1}.
                                      </Text>
                                      <Text
                                        style={styles.serialRowText}
                                        numberOfLines={1}
                                        selectable>
                                        {sn}
                                      </Text>
                                      <TouchableOpacity
                                        onPress={() =>
                                          handleRemoveSerial(sn, pick.lineId)
                                        }
                                        hitSlop={{
                                          top: 8,
                                          bottom: 8,
                                          left: 8,
                                          right: 8,
                                        }}>
                                        <Text style={styles.chipRemoveText}>
                                          ×
                                        </Text>
                                      </TouchableOpacity>
                                    </View>
                                  ))}
                                </View>
                              ) : null}
                            </View>
                          ) : null}
                        </View>
                      </View>
                    );
                  })}
                </>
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
              <Text style={styles.pickerTitle}>
                {isPlant
                  ? 'Select Destination Plant'
                  : 'Select Destination Warehouse'}
              </Text>
              <TouchableOpacity onPress={() => setDestWhPickerOpen(false)}>
                <Text style={styles.pickerCloseText}>Close</Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              style={styles.pickerList}
              keyboardShouldPersistTaps="handled">
              {destTargetOptions.length === 0 ? (
                <Text style={styles.pickerEmptyText}>
                  {isPlant
                    ? 'No destination plant on this order'
                    : 'No destination warehouse on this order'}
                </Text>
              ) : (
                destTargetOptions.map(code => {
                  const selected = codesEqual(code, selectedDestWarehouse);
                  return (
                    <TouchableOpacity
                      key={code}
                      style={[
                        styles.pickerOption,
                        selected && styles.pickerOptionSelected,
                      ]}
                      activeOpacity={0.75}
                      onPress={() => handleSelectDestTarget(code)}>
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
        isContinuous={
          scannerTarget === 'serial_continuous' ||
          scannerTarget === 'serial_confirm_continuous'
        }
        continuousCooldownMs={250}
        title={
          scannerTarget === 'source_bin'
            ? 'Scan Source Bin'
            : scannerTarget === 'dest_bin'
              ? 'Scan Destination Bin'
              : scannerTarget === 'material_confirm'
                ? 'Confirm Material'
                : scannerTarget === 'serial_confirm_continuous'
                  ? 'Continuous Confirm Serial'
                  : scannerTarget === 'serial_continuous'
                    ? 'Continuous Serial Scan'
                    : 'Scan Material'
        }
        subtitle={
          scannerTarget === 'serial_continuous' && serialProgress
            ? `Scanned: ${serialProgress.scanned} / ${serialProgress.max} Units`
            : scannerTarget === 'serial_confirm_continuous' &&
                binConfirmSerialProgress
              ? `Confirmed: ${binConfirmSerialProgress.scanned} / ${binConfirmSerialProgress.max} Units`
              : undefined
        }
        onClose={() => setScannerTarget(null)}
        onScan={handleScannerResult}
      />

      <SuccessSummaryModal
        visible={success != null}
        title={
          isInterFacility ? 'Transfer Submitted' : 'Transfer Completed'
        }
        rows={
          success
            ? [
                { label: 'Order No', value: String(success.orderNo ?? '') },
                {
                  label: isInterFacility ? 'Scans dispatched' : 'Scans posted',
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
  dropdownTriggerTextDisabled: {
    color: '#6B7280',
  },
  dropdownPlaceholder: {
    fontWeight: '400',
    color: '#9CA3AF',
  },
  dropdownChevron: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  dropdownChevronDisabled: {
    color: '#9CA3AF',
  },
  qtyRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  qtyInput: {
    width: 96,
    height: 42,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 0,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
    backgroundColor: Colors.surface,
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
  serialIndexText: {
    width: 28,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  serialRowText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  chipRemoveText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textSecondary,
    lineHeight: 16,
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
  pickerOptionDisabled: {
    backgroundColor: '#F3F4F6',
    opacity: 0.85,
  },
  pickerOptionText: {
    fontSize: 13,
    color: Colors.text,
    fontWeight: '600',
  },
  pickerOptionTextSelected: {
    color: Colors.primary,
  },
  pickerOptionTextDisabled: {
    color: '#6B7280',
  },
  pickerOptionSubText: {
    marginTop: 4,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  pickerOptionSubTextDisabled: {
    color: '#9CA3AF',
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
    maxHeight: '85%',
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
    maxHeight: MATERIALS_LIST_MAX_HEIGHT,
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
  materialsRowSerials: {
    marginTop: 4,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  detailSerialList: {
    marginTop: 8,
  },
  detailSerialItems: {
    marginTop: 4,
  },
  detailSerialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 2,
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
  readyGroupBlock: {
    marginBottom: 16,
  },
  readyGroupHeaderText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 10,
  },
  readyTableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    marginBottom: 2,
  },
  readyTableCol: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  readyTableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  readyTableCell: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  readyColMaterial: {
    flex: 1.2,
    minWidth: 0,
    paddingRight: 8,
  },
  readyColQty: {
    flex: 1,
    minWidth: 0,
    textAlign: 'left',
  },
  readyColAction: {
    width: 64,
    alignItems: 'flex-end',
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
