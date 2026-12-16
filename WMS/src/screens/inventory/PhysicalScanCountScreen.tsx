import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  TextInput,
  ToastAndroid,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '../../components/ScreenHeader';
import { ConfirmActionButton } from '../../components/common/ConfirmActionButton';
import {
  DetailFieldRow,
  DetailValue,
} from '../../components/common/DetailFieldRow';
import { DetailSheet } from '../../components/common/DetailSheet';
import { ListSearchField } from '../../components/common/ListSearchField';
import PhysicalScanService, {
  type BinMaterial,
  type PhysicalScanLine,
  type PhysicalScanSession,
} from '../../api/physicalScanService';
import { BarcodeScannerModal } from '../../components/scanner/BarcodeScannerModal';
import { CameraScanButton } from '../../components/scanner/CameraScanButton';
import { RfidTextField } from '../../components/scanner/RfidTextField';
import { ScanTextField } from '../../components/scanner/ScanTextField';
import { useUserProfile } from '../../hooks/useUserProfile';
import { useWarehouseScanModes } from '../../hooks/useWarehouseScanModes';
import { parseScannedQrText } from '../../utils/qr-scan-parser';
import { Colors, Radius } from '../../constants';

/** One sheet scroll only — serials expand/collapse inline (no nested list). */
const MATERIALS_LIST_MAX_HEIGHT = Math.round(
  Dimensions.get('window').height * 0.58,
);

type SystemSnap = { qty: number; uom: string };
type ScannerTarget = 'bin' | 'material' | 'serial_continuous' | null;
type MaterialsTab = 'remaining' | 'counted';
type DocMaterial = BinMaterial & { bin_code: string };

function rowKey(bin: string, material: string) {
  return `${String(bin || '')
    .trim()
    .toUpperCase()}|${String(material || '')
    .trim()
    .toUpperCase()}`;
}

function isDraftStatus(status?: string | null) {
  const raw = String(status || '').toUpperCase();
  return raw === 'DRAFT' || raw === 'OPEN';
}

function formatQty(value: string | number | null | undefined) {
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return '0';
  }
  return Number.isInteger(n) ? String(n) : n.toFixed(3).replace(/\.?0+$/, '');
}

function formatDiff(diff: number | null) {
  if (diff == null || !Number.isFinite(diff) || Math.abs(diff) < 0.0001) {
    return '0';
  }
  const abs = formatQty(Math.abs(diff));
  return diff > 0 ? `+${abs}` : `-${abs}`;
}

function sessionBins(session: PhysicalScanSession | null): string[] {
  const assigned = (session?.assigned_bins || [])
    .map(code => String(code || '').trim().toUpperCase())
    .filter(Boolean);
  if (assigned.length) {
    return Array.from(new Set(assigned));
  }
  const fromLines = (session?.lines || [])
    .map(line => String(line.bin_code || '').trim().toUpperCase())
    .filter(Boolean);
  return Array.from(new Set(fromLines));
}

export default function PhysicalScanCountScreen({ navigation, route }: any) {
  const sessionId: string = route.params?.sessionId;
  const { profile } = useUserProfile();
  const warehouseCode = (profile.warehouse_code || '').trim().toUpperCase();

  const [operation, setOperation] = useState<PhysicalScanSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [binCode, setBinCode] = useState('');
  const [activeBinCode, setActiveBinCode] = useState('');
  const [documentMaterials, setDocumentMaterials] = useState<DocMaterial[]>([]);
  const [systemQtyMap, setSystemQtyMap] = useState<Record<string, SystemSnap>>(
    {},
  );

  const [materialInput, setMaterialInput] = useState('');
  /** Last material touched by scan (for serial context), not the Line Item. */
  const [activeMaterial, setActiveMaterial] = useState<DocMaterial | null>(null);
  const [selectedBin, setSelectedBin] = useState('');
  const [rowQty, setRowQty] = useState<Record<string, string>>({});
  const [zeroed, setZeroed] = useState<Record<string, boolean>>({});
  const [lastScannedMaterial, setLastScannedMaterial] = useState('');
  const [serialsExpanded, setSerialsExpanded] = useState(false);

  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);
  const { materialRfidEnabled, binRfidEnabled } = useWarehouseScanModes();
  /** RFID hardware listens only while the matching field is focused. */
  const [materialRfidFocused, setMaterialRfidFocused] = useState(false);
  const [binRfidFocused, setBinRfidFocused] = useState(false);
  const [linePickerOpen, setLinePickerOpen] = useState(false);
  const [lineSearch, setLineSearch] = useState('');
  const [materialsDetailOpen, setMaterialsDetailOpen] = useState(false);
  const [materialsDetailTab, setMaterialsDetailTab] =
    useState<MaterialsTab>('remaining');
  /** Which material's scanned-serials accordion is open in View details (one at a time). */
  const [detailSerialExpandedKey, setDetailSerialExpandedKey] = useState<
    string | null
  >(null);

  const didToastAllComplete = useRef(false);

  useEffect(() => {
    if (!materialsDetailOpen) {
      setDetailSerialExpandedKey(null);
    }
  }, [materialsDetailOpen]);

  const loadDocumentMaterials = useCallback(
    async (detail: PhysicalScanSession) => {
      const bins = sessionBins(detail);
      const warehouse =
        warehouseCode ||
        String(detail.warehouse_code || '')
          .trim()
          .toUpperCase() ||
        undefined;
      const nextSnap: Record<string, SystemSnap> = {};
      const nextMats: DocMaterial[] = [];

      const binsToLoad = bins.length
        ? bins
        : [
            ...new Set(
              (detail.lines || [])
                .map(line => String(line.bin_code || '').trim().toUpperCase())
                .filter(Boolean),
            ),
          ];

      await Promise.all(
        binsToLoad.map(async bin => {
          try {
            const quants = await PhysicalScanService.listQuants({
              bin_code: bin,
              only_positive: true,
              limit: 500,
              warehouse_code: warehouse,
            });
            PhysicalScanService.aggregateBinMaterials(quants).forEach(mat => {
              const key = rowKey(bin, mat.material_code);
              nextSnap[key] = {
                qty: Number(mat.available_qty || 0),
                uom: mat.uom || 'EA',
              };
              nextMats.push({ ...mat, bin_code: bin });
            });
          } catch {
            // Still show counted lines even if quants fail for a bin.
          }
        }),
      );

      (detail.lines || []).forEach(line => {
        const bin = String(line.bin_code || '')
          .trim()
          .toUpperCase();
        const code = String(line.material_code || '')
          .trim()
          .toUpperCase();
        if (!bin || !code) {
          return;
        }
        const key = rowKey(bin, code);
        if (!nextSnap[key]) {
          nextSnap[key] = { qty: 0, uom: line.uom || 'EA' };
        }
        if (!nextMats.some(m => rowKey(m.bin_code, m.material_code) === key)) {
          nextMats.push({
            bin_code: bin,
            material_code: code,
            material_name: line.material_name || code,
            uom: line.uom || 'EA',
            is_serial_managed: Boolean(String(line.serial_number || '').trim()),
            available_qty: 0,
          });
        }
      });

      nextMats.sort((a, b) => {
        const binCmp = a.bin_code.localeCompare(b.bin_code);
        if (binCmp !== 0) {
          return binCmp;
        }
        return a.material_code.localeCompare(b.material_code);
      });

      setDocumentMaterials(nextMats);
      setSystemQtyMap(prev => ({ ...prev, ...nextSnap }));
    },
    [warehouseCode],
  );

  const loadSession = useCallback(async () => {
    const detail = await PhysicalScanService.getSession(sessionId);
    setOperation(detail);
    await loadDocumentMaterials(detail);
    return detail;
  }, [loadDocumentMaterials, sessionId]);

  useEffect(() => {
    navigation.setOptions({ headerShown: false, title: 'Physical Count' });
  }, [navigation]);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const detail = await loadSession();
        if (!isDraftStatus(detail.status)) {
          setFeedback({
            type: 'error',
            text: 'This session is completed. Open Preview from the list.',
          });
        }
      } catch (error: any) {
        setFeedback({
          type: 'error',
          text:
            error?.response?.data?.detail || 'Unable to load count session.',
        });
      } finally {
        setLoading(false);
      }
    })();
  }, [loadSession]);

  const showToast = useCallback((message: string) => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.LONG);
    } else {
      Alert.alert('Physical Inventory', message);
    }
  }, []);

  const notifySuccess = useCallback(
    (message: string) => {
      setFeedback(null);
      showToast(message);
    },
    [showToast],
  );

  const ensureSystemQty = (
    bin: string,
    material: string,
    snapQty: number,
    uom = 'EA',
  ) => {
    const key = `${bin}|${material}`;
    setSystemQtyMap(prev => {
      if (prev[key]) {
        return prev;
      }
      return { ...prev, [key]: { qty: snapQty, uom } };
    });
  };

  const clearBin = useCallback(() => {
    setActiveBinCode('');
    setBinCode('');
    setActiveMaterial(null);
    setMaterialInput('');
    setLastScannedMaterial('');
    setSerialsExpanded(false);
  }, []);

  const resolveBin = useCallback(
    async (
      raw: string,
      opts?: { silent?: boolean },
    ): Promise<boolean | { ok: false; message?: string }> => {
      const silent = Boolean(opts?.silent);
      const reject = (msg: string) => {
        if (!silent) {
          setFeedback({ type: 'error', text: msg });
        }
        return silent ? ({ ok: false, message: msg } as const) : false;
      };

      const clean = parseScannedQrText(raw || binCode, 'BIN');
      if (!clean) {
        return reject('Scan or enter a bin code.');
      }

      const assigned = sessionBins(operation);
      if (assigned.length && !assigned.includes(clean.toUpperCase())) {
        return reject(`Bin ${clean} is not assigned to this document.`);
      }

      if (selectedBin && selectedBin.toUpperCase() !== clean.toUpperCase()) {
        return reject(`Scan bin ${selectedBin} for this line item.`);
      }

      if (!selectedBin) {
        setSelectedBin(clean);
      }
      setActiveBinCode(clean);
      setBinCode(clean);
      setActiveMaterial(null);
      setMaterialInput('');
      setLastScannedMaterial('');
      setSerialsExpanded(false);
      const count = documentMaterials.filter(
        m => m.bin_code.toUpperCase() === clean.toUpperCase(),
      ).length;
      notifySuccess(
        `Bin ${clean} verified · ${count} material(s). Scan materials.`,
      );
      return true;
    },
    [binCode, documentMaterials, notifySuccess, operation, selectedBin],
  );

  const sessionLines = operation?.lines || [];

  const systemSnapFor = (bin: string, materialCode: string) => {
    return systemQtyMap[rowKey(bin, materialCode)] || null;
  };

  const serialLinesFor = useCallback(
    (bin: string, materialCode: string) => {
      return sessionLines.filter(
        row =>
          String(row.bin_code || '')
            .trim()
            .toUpperCase() === bin.toUpperCase() &&
          String(row.material_code || '')
            .trim()
            .toUpperCase() === materialCode.toUpperCase() &&
          String(row.serial_number || '').trim(),
      );
    },
    [sessionLines],
  );

  const serialScannedFor = useCallback(
    (bin: string, materialCode: string) => {
      return serialLinesFor(bin, materialCode).length;
    },
    [serialLinesFor],
  );

  const serialExpectedFor = useCallback(
    (bin: string, materialCode: string, fallbackQty = 0) => {
      const snap = systemQtyMap[rowKey(bin, materialCode)];
      const expected = Number(snap?.qty ?? fallbackQty) || 0;
      return Math.max(0, Math.round(expected));
    },
    [systemQtyMap],
  );

  const batchCountedQtyFor = (bin: string, materialCode: string) => {
    const line = sessionLines.find(
      row =>
        String(row.bin_code || '')
          .trim()
          .toUpperCase() === bin.toUpperCase() &&
        String(row.material_code || '')
          .trim()
          .toUpperCase() === materialCode.toUpperCase() &&
        !String(row.serial_number || '').trim(),
    );
    return line ? Number(line.quantity) || 0 : 0;
  };

  const isMaterialComplete = useCallback(
    (mat: DocMaterial) => {
      const key = rowKey(mat.bin_code, mat.material_code);
      if (zeroed[key]) {
        return true;
      }
      if (mat.is_serial_managed) {
        const scanned = serialScannedFor(mat.bin_code, mat.material_code);
        const expected = serialExpectedFor(
          mat.bin_code,
          mat.material_code,
          mat.available_qty,
        );
        // Partial serial counts stay open until expected system serials are met.
        if (expected > 0) {
          return scanned >= expected;
        }
        return scanned > 0;
      }
      return batchCountedQtyFor(mat.bin_code, mat.material_code) > 0;
    },
    [serialExpectedFor, serialScannedFor, zeroed],
  );

  const groupMaterials = useMemo(() => {
    if (!selectedBin) {
      return [] as DocMaterial[];
    }
    return documentMaterials.filter(
      mat => mat.bin_code.toUpperCase() === selectedBin.toUpperCase(),
    );
  }, [documentMaterials, selectedBin]);

  const remainingMaterials = useMemo(() => {
    return groupMaterials.filter(mat => !isMaterialComplete(mat));
  }, [groupMaterials, isMaterialComplete]);

  const countedMaterialSummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        bin_code: string;
        material_code: string;
        material_name?: string | null;
        qty: number;
        uom: string;
        serialCount: number;
        is_serial_managed: boolean;
        zeroed: boolean;
        complete: boolean;
      }
    >();

    documentMaterials.forEach(mat => {
      const key = rowKey(mat.bin_code, mat.material_code);
      if (zeroed[key]) {
        map.set(key, {
          key,
          bin_code: mat.bin_code,
          material_code: mat.material_code,
          material_name: mat.material_name,
          qty: 0,
          uom: mat.uom || 'EA',
          serialCount: 0,
          is_serial_managed: mat.is_serial_managed,
          zeroed: true,
          complete: true,
        });
      }
    });

    sessionLines.forEach(line => {
      const bin = String(line.bin_code || '')
        .trim()
        .toUpperCase();
      const code = String(line.material_code || '')
        .trim()
        .toUpperCase();
      if (!bin || !code) {
        return;
      }
      const key = rowKey(bin, code);
      const serial = String(line.serial_number || '').trim();
      const docMat = documentMaterials.find(
        m => rowKey(m.bin_code, m.material_code) === key,
      );
      const isSerial = Boolean(serial) || Boolean(docMat?.is_serial_managed);
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          bin_code: bin,
          material_code: code,
          material_name: line.material_name,
          qty: Number(line.quantity) || 0,
          uom: line.uom || 'EA',
          serialCount: serial ? 1 : 0,
          is_serial_managed: isSerial,
          zeroed: false,
          complete: false,
        });
        return;
      }
      if (serial) {
        existing.serialCount += 1;
        existing.qty += Number(line.quantity) || 0;
        existing.is_serial_managed = true;
      } else {
        existing.qty = Number(line.quantity) || 0;
      }
      existing.zeroed = false;
    });

    map.forEach(row => {
      if (row.zeroed) {
        row.complete = true;
        return;
      }
      if (row.is_serial_managed) {
        const expected = serialExpectedFor(row.bin_code, row.material_code);
        row.complete =
          expected > 0 ? row.serialCount >= expected : row.serialCount > 0;
        return;
      }
      row.complete = row.qty > 0;
    });

    return Array.from(map.values()).sort((a, b) => {
      const binCmp = a.bin_code.localeCompare(b.bin_code);
      if (binCmp !== 0) {
        return binCmp;
      }
      return a.material_code.localeCompare(b.material_code);
    });
  }, [documentMaterials, serialExpectedFor, sessionLines, zeroed]);

  const expectedCount = groupMaterials.length;
  const doneExpectedCount = groupMaterials.filter(mat =>
    isMaterialComplete(mat),
  ).length;
  const groupCountedSummaries = useMemo(
    () =>
      countedMaterialSummaries.filter(
        row =>
          selectedBin &&
          row.bin_code.toUpperCase() === selectedBin.toUpperCase() &&
          row.complete,
      ),
    [countedMaterialSummaries, selectedBin],
  );
  const scannedCount =
    expectedCount > 0 ? doneExpectedCount : groupCountedSummaries.length;
  const totalLineCount =
    expectedCount > 0
      ? expectedCount
      : Math.max(groupCountedSummaries.length, 0);
  const groupFullyCounted =
    Boolean(activeBinCode) &&
    expectedCount > 0 &&
    doneExpectedCount >= expectedCount;

  useEffect(() => {
    if (!groupFullyCounted || didToastAllComplete.current) {
      return;
    }
    didToastAllComplete.current = true;
    showToast(
      'All materials in this bin are counted. Complete Count or select another line.',
    );
  }, [groupFullyCounted, showToast]);

  useEffect(() => {
    didToastAllComplete.current = false;
  }, [selectedBin]);

  const activeSerialLines = useMemo(() => {
    if (!activeMaterial?.is_serial_managed) {
      return [] as PhysicalScanLine[];
    }
    const code = activeMaterial.material_code.toUpperCase();
    const bin = activeMaterial.bin_code.toUpperCase();
    return sessionLines.filter(
      line =>
        String(line.bin_code || '')
          .trim()
          .toUpperCase() === bin &&
        String(line.material_code || '')
          .trim()
          .toUpperCase() === code &&
        String(line.serial_number || '').trim(),
    );
  }, [sessionLines, activeMaterial]);

  const lineBins = useMemo(() => {
    const map = new Map<string, number>();
    documentMaterials.forEach(mat => {
      const bin = mat.bin_code.toUpperCase();
      map.set(bin, (map.get(bin) || 0) + 1);
    });
    sessionBins(operation).forEach(bin => {
      if (!map.has(bin)) {
        map.set(bin, 0);
      }
    });
    return Array.from(map.entries())
      .map(([bin_code, material_count]) => ({ bin_code, material_count }))
      .sort((a, b) => a.bin_code.localeCompare(b.bin_code));
  }, [documentMaterials, operation]);

  const pickerBins = useMemo(() => {
    const q = lineSearch.trim().toLowerCase();
    if (!q) {
      return lineBins;
    }
    return lineBins.filter(row => row.bin_code.toLowerCase().includes(q));
  }, [lineBins, lineSearch]);

  useEffect(() => {
    if (loading || selectedBin || lineBins.length !== 1) {
      return;
    }
    setSelectedBin(lineBins[0].bin_code);
  }, [loading, selectedBin, lineBins]);

  const selectLineBin = useCallback(
    (bin: string) => {
      const clean = bin.trim().toUpperCase();
      setSelectedBin(clean);
      setActiveBinCode('');
      setBinCode('');
      setActiveMaterial(null);
      setMaterialInput('');
      setLastScannedMaterial('');
      setSerialsExpanded(false);
      notifySuccess(`Line ${clean} selected. Scan bin ${clean}.`);
    },
    [notifySuccess],
  );

  const removeLine = async (line: PhysicalScanLine) => {
    if (!operation?.id) {
      return;
    }
    try {
      setWorking(`remove-${line.id}`);
      await PhysicalScanService.deleteLine(operation.id, line.id);
      await loadSession();
    } catch (error: any) {
      setFeedback({
        type: 'error',
        text: error?.response?.data?.detail || 'Failed to remove line.',
      });
    } finally {
      setWorking(null);
    }
  };

  /**
   * Accordion for scanned SNs — expands inline in the materials sheet (no nested
   * ScrollView). One smooth sheet scroll; tap header again to collapse.
   */
  const renderDetailSerialDropdown = (
    expandKey: string,
    serialLines: PhysicalScanLine[],
    canRemove: boolean,
  ) => {
    if (serialLines.length === 0) {
      return null;
    }
    const open = detailSerialExpandedKey === expandKey;
    return (
      <View style={styles.detailSerialList}>
        <TouchableOpacity
          style={[
            styles.detailSerialToggle,
            open && styles.detailSerialToggleOpen,
          ]}
          activeOpacity={0.75}
          onPress={() =>
            setDetailSerialExpandedKey(prev =>
              prev === expandKey ? null : expandKey,
            )
          }>
          <Text style={styles.detailSerialToggleText}>
            Scanned serials ({serialLines.length})
          </Text>
          <Text style={styles.detailSerialToggleChevron}>
            {open ? '▲' : '▼'}
          </Text>
        </TouchableOpacity>
        {open ? (
          <View style={styles.detailSerialPanel}>
            {serialLines.map((line, idx) => (
              <View
                key={line.id}
                style={[
                  styles.detailSerialRow,
                  idx === serialLines.length - 1 && styles.detailSerialRowLast,
                ]}>
                <Text style={styles.serialIndexText}>{idx + 1}.</Text>
                <Text style={styles.serialRowText} numberOfLines={1} selectable>
                  {String(line.serial_number || '').trim()}
                </Text>
                {canRemove ? (
                  <TouchableOpacity
                    onPress={() => removeLine(line)}
                    disabled={working === `remove-${line.id}`}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    {working === `remove-${line.id}` ? (
                      <ActivityIndicator size="small" color={Colors.danger} />
                    ) : (
                      <Text style={styles.chipRemoveText}>×</Text>
                    )}
                  </TouchableOpacity>
                ) : null}
              </View>
            ))}
          </View>
        ) : null}
      </View>
    );
  };

  const commitBatchQty = async (material: DocMaterial, rawQty: string) => {
    const plannedBin = String(material.bin_code || '')
      .trim()
      .toUpperCase();
    const bin = String(activeBinCode || '')
      .trim()
      .toUpperCase();
    if (!operation?.id) {
      return;
    }
    if (!bin) {
      setFeedback({
        type: 'error',
        text: `Scan bin ${plannedBin || ''} first.`.trim(),
      });
      return;
    }
    if (plannedBin && bin !== plannedBin) {
      setFeedback({
        type: 'error',
        text: `Scan bin ${plannedBin} for this line item.`,
      });
      return;
    }
    if (material.is_serial_managed) {
      setFeedback({
        type: 'error',
        text: 'Scan serial numbers for this material.',
      });
      return;
    }
    const amount = Number(rawQty);
    if (!Number.isFinite(amount) || amount < 0) {
      setFeedback({ type: 'error', text: 'Enter a valid quantity.' });
      return;
    }
    const key = rowKey(bin, material.material_code);
    ensureSystemQty(bin, material.material_code, material.available_qty, material.uom);
    try {
      setWorking('add');
      const existing = (operation.lines || []).find(
        row =>
          String(row.bin_code || '')
            .trim()
            .toUpperCase() === bin &&
          String(row.material_code || '')
            .trim()
            .toUpperCase() === material.material_code &&
          !String(row.serial_number || '').trim(),
      );
      if (amount === 0) {
        if (existing) {
          await PhysicalScanService.deleteLine(operation.id, existing.id);
        }
        setZeroed(prev => ({ ...prev, [key]: true }));
        setRowQty(prev => ({ ...prev, [key]: '0' }));
      } else if (existing) {
        await PhysicalScanService.updateLine(operation.id, existing.id, amount);
        setZeroed(prev => ({ ...prev, [key]: false }));
        setRowQty(prev => ({ ...prev, [key]: formatQty(amount) }));
      } else {
        await PhysicalScanService.addLine(operation.id, {
          bin_code: bin,
          material_code: material.material_code,
          material_name: material.material_name,
          uom: material.uom || 'EA',
          quantity: amount,
        });
        setZeroed(prev => ({ ...prev, [key]: false }));
        setRowQty(prev => ({ ...prev, [key]: formatQty(amount) }));
      }
      await loadSession();
      setActiveMaterial({ ...material, bin_code: bin });
      setLastScannedMaterial('');
      setMaterialInput('');
      notifySuccess(
        `${material.material_code} counted → ${formatQty(amount)} ${
          material.uom || ''
        }. Scan next material.`.trim(),
      );
    } catch (error: any) {
      setFeedback({
        type: 'error',
        text: error?.response?.data?.detail || 'Failed to set quantity.',
      });
    } finally {
      setWorking(null);
    }
  };

  const bumpBatchCountByScan = async (material: DocMaterial, delta = 1) => {
    const key = rowKey(material.bin_code, material.material_code);
    const current = zeroed[key]
      ? 0
      : batchCountedQtyFor(material.bin_code, material.material_code);
    const next = Math.max(0, current + Math.max(1, Math.floor(Number(delta) || 1)));
    await commitBatchQty(material, String(next));
  };

  const addSerialLine = async (
    material: DocMaterial,
    serial: string,
    opts?: { silent?: boolean },
  ): Promise<boolean | { ok: false; title?: string; message?: string }> => {
    const silent = Boolean(opts?.silent);
    const reject = (msg: string) => {
      if (!silent) {
        setFeedback({ type: 'error', text: msg });
      }
      return silent
        ? ({
            ok: false as const,
            title: 'Invalid serial',
            message: serial || msg,
          } as const)
        : false;
    };

    const plannedBin = String(material.bin_code || '')
      .trim()
      .toUpperCase();
    const bin = String(activeBinCode || '')
      .trim()
      .toUpperCase();
    if (!operation?.id) {
      return reject('Session not loaded.');
    }
    if (!bin) {
      return reject(`Scan bin ${plannedBin || ''} first.`.trim());
    }
    if (plannedBin && bin !== plannedBin) {
      return reject(`Scan bin ${plannedBin} for this line item.`);
    }
    const already = sessionLines.some(
      row =>
        String(row.bin_code || '')
          .trim()
          .toUpperCase() === bin &&
        String(row.material_code || '')
          .trim()
          .toUpperCase() === material.material_code.toUpperCase() &&
        String(row.serial_number || '')
          .trim()
          .toUpperCase() === serial,
    );
    if (already) {
      if (!silent) {
        setFeedback({
          type: 'error',
          text: `Serial ${serial} already counted.`,
        });
      }
      return silent
        ? {
            ok: false as const,
            title: 'Already scanned',
            message: serial,
          }
        : false;
    }
    const key = rowKey(bin, material.material_code);
    ensureSystemQty(bin, material.material_code, material.available_qty, material.uom);
    try {
      setWorking('add');
      await PhysicalScanService.addLine(operation.id, {
        bin_code: bin,
        material_code: material.material_code,
        material_name: material.material_name,
        uom: material.uom || 'EA',
        quantity: 1,
        serial_number: serial,
      });
      await loadSession();
      setActiveMaterial({
        ...material,
        bin_code: plannedBin || bin,
        is_serial_managed: true,
      });
      setZeroed(prev => ({ ...prev, [key]: false }));
      setLastScannedMaterial('');
      setMaterialInput('');
      setSerialsExpanded(false);
      if (!silent) {
        notifySuccess(`Serial ${serial} counted for ${material.material_code}`);
      }
      return true;
    } catch (error: any) {
      const msg =
        error?.response?.data?.detail || 'Failed to add serial.';
      return reject(typeof msg === 'string' ? msg : 'Failed to add serial.');
    } finally {
      setWorking(null);
    }
  };

  const pickDocMaterial = (materialCode: string): DocMaterial | null => {
    const code = materialCode.toUpperCase();
    const bin = (activeBinCode || selectedBin).toUpperCase();
    const inGroup = groupMaterials.filter(
      m => m.material_code.toUpperCase() === code,
    );
    if (inGroup.length) {
      return inGroup[0];
    }
    if (!bin) {
      return null;
    }
    return (
      documentMaterials.find(
        m =>
          m.bin_code.toUpperCase() === bin &&
          m.material_code.toUpperCase() === code,
      ) || null
    );
  };

  const resolveMaterial = async (
    raw: string,
    opts?: { silent?: boolean },
  ): Promise<boolean | { ok: false; message?: string }> => {
    const silent = Boolean(opts?.silent);
    const reject = (msg: string) => {
      if (!silent) {
        setFeedback({ type: 'error', text: msg });
      }
      return silent ? ({ ok: false, message: msg } as const) : false;
    };

    if (!selectedBin) {
      return reject('Select a line item first.');
    }
    if (!activeBinCode || activeBinCode.toUpperCase() !== selectedBin.toUpperCase()) {
      return reject(`Scan bin ${selectedBin} first.`);
    }
    const clean = parseScannedQrText(raw || materialInput, 'MATERIAL').toUpperCase();
    if (!clean) {
      return reject('Scan or enter a material / serial code.');
    }

    const activeCode = String(activeMaterial?.material_code || '').toUpperCase();
    if (
      activeMaterial &&
      !activeMaterial.is_serial_managed &&
      activeCode &&
      activeCode === clean
    ) {
      const key = rowKey(activeMaterial.bin_code, activeMaterial.material_code);
      const current =
        Number(
          rowQty[key] ||
            batchCountedQtyFor(
              activeMaterial.bin_code,
              activeMaterial.material_code,
            ) ||
            0,
        ) || 0;
      const next = current + 1;
      setZeroed(prev => ({ ...prev, [key]: false }));
      setRowQty(prev => ({ ...prev, [key]: String(next) }));
      setLastScannedMaterial('');
      setMaterialInput('');
      notifySuccess(
        `${activeMaterial.material_code} qty → ${next}. Enter count or » to save.`,
      );
      return true;
    }

    if (
      activeMaterial?.is_serial_managed &&
      clean !== activeCode &&
      clean !== activeMaterial.material_code
    ) {
      return addSerialLine(activeMaterial, clean, { silent });
    }

    try {
      setWorking('material');

      let serialHit: any = null;
      try {
        const serialRows = await PhysicalScanService.searchSerials(clean, 20);
        serialHit =
          serialRows.find((row: any) => {
            const sn = String(row.serial_number || row.serial_no || '')
              .trim()
              .toUpperCase();
            return sn && sn === clean;
          }) || null;
      } catch {
        serialHit = null;
      }

      if (serialHit) {
        const matCode = String(
          serialHit.material_code || serialHit.material?.material_code || '',
        )
          .trim()
          .toUpperCase();
        const fromDoc = pickDocMaterial(matCode);
        const material: DocMaterial = fromDoc
          ? { ...fromDoc, is_serial_managed: true }
          : {
              bin_code: activeBinCode,
              material_code: matCode || clean,
              material_name:
                serialHit.material_name ||
                serialHit.material?.material_name ||
                matCode ||
                clean,
              uom: serialHit.uom || 'EA',
              is_serial_managed: true,
              available_qty: 0,
            };
        return addSerialLine(material, clean, { silent });
      }

      let material = pickDocMaterial(clean);
      if (!material) {
        const mats = await PhysicalScanService.searchMaterials(clean, 20);
        const hit =
          mats.find(
            (row: any) =>
              String(row.material_code || '')
                .trim()
                .toUpperCase() === clean,
          ) || mats[0];
        material = {
          bin_code: activeBinCode,
          material_code: String(hit?.material_code || clean)
            .trim()
            .toUpperCase(),
          material_name: hit?.material_name || clean,
          uom: hit?.base_uom || hit?.uom || 'EA',
          is_serial_managed: Boolean(hit?.is_serial_managed),
          available_qty: 0,
        };
      }

      ensureSystemQty(
        material.bin_code,
        material.material_code,
        material.available_qty,
        material.uom,
      );
      setActiveMaterial(material);
      setLastScannedMaterial('');
      setMaterialInput('');

      if (material.is_serial_managed) {
        setSerialsExpanded(false);
        notifySuccess(
          `${material.material_code} is serial-managed. Scan serials in Material.`,
        );
        return true;
      }

      const key = rowKey(material.bin_code, material.material_code);
      const existing = batchCountedQtyFor(
        material.bin_code,
        material.material_code,
      );
      setZeroed(prev => ({ ...prev, [key]: false }));
      setRowQty(prev => ({
        ...prev,
        [key]: prev[key] ?? (existing ? formatQty(existing) : ''),
      }));
      notifySuccess(`${material.material_code} selected. Enter counted qty.`);
      return true;
    } catch (error: any) {
      const msg =
        error?.response?.data?.detail || 'Unable to resolve material.';
      return reject(typeof msg === 'string' ? msg : 'Unable to resolve material.');
    } finally {
      setWorking(null);
    }
  };

  const executeCompleteCount = async () => {
    if (!operation?.id) {
      return;
    }
    try {
      setWorking('complete');
      await PhysicalScanService.completeSession(operation.id);
      Alert.alert('Completed', `${operation.session_no} marked Completed.`, [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (error: any) {
      setFeedback({
        type: 'error',
        text: error?.response?.data?.detail || 'Failed to complete count.',
      });
    } finally {
      setWorking(null);
    }
  };

  const completeCount = async () => {
    if (!operation?.id) {
      return;
    }
    if (!(operation.lines || []).length) {
      setFeedback({
        type: 'error',
        text: 'Count at least one material, then Complete.',
      });
      return;
    }
    const incomplete = documentMaterials.filter(mat => !isMaterialComplete(mat));
    if (incomplete.length > 0) {
      Alert.alert(
        'Incomplete materials',
        'All materials are not counted yet. Do you want to still complete?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Complete',
            onPress: () => {
              executeCompleteCount();
            },
          },
        ],
      );
      return;
    }
    await executeCompleteCount();
  };

  const serialCameraActive =
    (Boolean(activeMaterial?.is_serial_managed) &&
      !isMaterialComplete(activeMaterial!)) ||
    remainingMaterials.some(mat => mat.is_serial_managed);

  const serialExpectedCount = activeMaterial?.is_serial_managed
    ? serialExpectedFor(
        activeMaterial.bin_code,
        activeMaterial.material_code,
        activeMaterial.available_qty,
      )
    : 0;

  // Close continuous serial camera once this material's expected count is met
  // and there are no other incomplete serial materials left in the bin.
  useEffect(() => {
    if (scannerTarget !== 'serial_continuous') {
      return;
    }
    const activeDone =
      !activeMaterial?.is_serial_managed ||
      isMaterialComplete(activeMaterial);
    const moreSerialsLeft = remainingMaterials.some(mat => mat.is_serial_managed);
    if (activeDone && !moreSerialsLeft) {
      setScannerTarget(null);
    }
  }, [
    scannerTarget,
    activeMaterial,
    isMaterialComplete,
    remainingMaterials,
    activeSerialLines.length,
  ]);

  const handleScannerResult = async (
    value: string,
  ): Promise<boolean | { ok: false; title?: string; message?: string }> => {
    const target = scannerTarget;
    if (target === 'bin') {
      // Modal shows success toast then closes via onClose.
      return resolveBin(value, { silent: true });
    }
    if (target === 'material' || target === 'serial_continuous') {
      return resolveMaterial(value, { silent: true });
    }
    return false;
  };

  const onBinChange = (text: string) => {
    if (text.includes('\n') || text.includes('\r')) {
      const clean = text.replace(/[\r\n]/g, '').trim();
      setBinCode(clean);
      if (clean) {
        resolveBin(clean);
      }
      return;
    }
    setBinCode(text);
    if (!text.trim() && activeBinCode) {
      clearBin();
    }
  };

  const onMaterialInputChange = (text: string) => {
    if (text.includes('\n') || text.includes('\r')) {
      const clean = text.replace(/[\r\n]/g, '').trim();
      setMaterialInput(clean);
      if (clean) {
        resolveMaterial(clean);
      }
      return;
    }
    setMaterialInput(text);
  };

  const materialFieldValue = materialInput;

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  const draft = isDraftStatus(operation?.status);
  const sessionNo = operation?.session_no || '—';
  const binValidated =
    Boolean(selectedBin) &&
    Boolean(activeBinCode) &&
    activeBinCode.toUpperCase() === selectedBin.toUpperCase();
  const materialsComplete = groupFullyCounted;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader
        title="Physical Inventory"
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <DetailSheet>
          <DetailFieldRow label="Phy. Inv. Doc.#">
            <DetailValue>{sessionNo}</DetailValue>
          </DetailFieldRow>

          {feedback?.type === 'error' ? (
            <View style={[styles.feedbackBox, styles.feedbackError]}>
              <Text style={[styles.feedbackIcon, styles.feedbackTextError]}>
                !
              </Text>
              <Text style={[styles.feedbackText, styles.feedbackTextError]}>
                {feedback.text}
              </Text>
            </View>
          ) : null}

          <DetailFieldRow label="Line Item">
            <TouchableOpacity
              style={styles.dropdownTrigger}
              activeOpacity={0.75}
              disabled={!draft || !lineBins.length}
              onPress={() => {
                setLineSearch('');
                setLinePickerOpen(true);
              }}>
              <Text
                style={[
                  styles.dropdownTriggerText,
                  !selectedBin && styles.dropdownPlaceholder,
                ]}
                numberOfLines={1}>
                {selectedBin
                  ? `${selectedBin} · ${groupMaterials.length} material(s)`
                  : lineBins.length
                    ? 'Select line item'
                    : 'No bins'}
              </Text>
              <Text style={styles.dropdownChevron}>▾</Text>
            </TouchableOpacity>
          </DetailFieldRow>

          <DetailFieldRow label="Source Bin">
            <View style={styles.scanFieldGroup}>
              {binRfidEnabled ? (
                <RfidTextField
                  style={styles.noMarginField}
                  showLabel={false}
                  showClear={false}
                  neutral
                  compact
                  value={binCode}
                  onChangeText={onBinChange}
                  onScan={draft ? value => resolveBin(value) : undefined}
                  placeholder={
                    selectedBin ? `Scan ${selectedBin}` : 'Scan source bin'
                  }
                  editable={draft && Boolean(selectedBin) && working !== 'bin'}
                  validated={binValidated}
                  onFocus={() => setBinRfidFocused(true)}
                  onBlur={() => setBinRfidFocused(false)}
                  active={
                    binRfidFocused &&
                    draft &&
                    Boolean(selectedBin) &&
                    working !== 'bin'
                  }
                  right={
                    working === 'bin' ? (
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
                  value={binCode}
                  onChangeText={onBinChange}
                  onScan={draft ? value => resolveBin(value) : undefined}
                  placeholder={
                    selectedBin ? `Scan ${selectedBin}` : 'Scan source bin'
                  }
                  editable={draft && Boolean(selectedBin) && working !== 'bin'}
                  validated={binValidated}
                  right={
                    working === 'bin' ? (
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
                  onPress={() => setScannerTarget('bin')}
                  disabled={!draft || !selectedBin || working === 'bin'}
                  label=""
                  compact
                />
              ) : null}
            </View>
          </DetailFieldRow>

          <DetailFieldRow
            label="Material"
            compact={Boolean(
              activeMaterial?.is_serial_managed &&
                !isMaterialComplete(activeMaterial),
            )}>
            <View style={styles.scanFieldGroup}>
              {materialRfidEnabled ? (
                <RfidTextField
                  style={styles.noMarginField}
                  showLabel={false}
                  showClear={false}
                  neutral
                  compact
                  keepFocus={
                    draft &&
                    binValidated &&
                    Boolean(
                      activeMaterial?.is_serial_managed &&
                        !isMaterialComplete(activeMaterial),
                    )
                  }
                  value={materialFieldValue}
                  onChangeText={onMaterialInputChange}
                  onScan={draft ? value => resolveMaterial(value) : undefined}
                  placeholder={
                    !selectedBin
                      ? 'Select line item first'
                      : !binValidated
                        ? `Scan ${selectedBin} first`
                        : activeMaterial?.is_serial_managed &&
                            !isMaterialComplete(activeMaterial)
                          ? (() => {
                              const expected = serialExpectedFor(
                                activeMaterial.bin_code,
                                activeMaterial.material_code,
                                activeMaterial.available_qty,
                              );
                              return expected > 0
                                ? `Scan serial (${activeSerialLines.length}/${expected})`
                                : `Scan serial (${activeSerialLines.length})`;
                            })()
                          : materialsComplete
                            ? 'All scanned'
                            : 'Scan material'
                  }
                  editable={
                    draft &&
                    binValidated &&
                    (!materialsComplete ||
                      Boolean(
                        activeMaterial?.is_serial_managed &&
                          !isMaterialComplete(activeMaterial),
                      )) &&
                    (Boolean(
                      activeMaterial?.is_serial_managed &&
                        !isMaterialComplete(activeMaterial),
                    ) ||
                      (working !== 'material' && working !== 'add'))
                  }
                  validated={false}
                  onFocus={() => setMaterialRfidFocused(true)}
                  onBlur={() => setMaterialRfidFocused(false)}
                  active={
                    materialRfidFocused &&
                    draft &&
                    binValidated &&
                    (!materialsComplete ||
                      Boolean(
                        activeMaterial?.is_serial_managed &&
                          !isMaterialComplete(activeMaterial),
                      )) &&
                    (Boolean(
                      activeMaterial?.is_serial_managed &&
                        !isMaterialComplete(activeMaterial),
                    ) ||
                      (working !== 'material' && working !== 'add'))
                  }
                  right={
                    working === 'material' || working === 'add' ? (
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
                  keepFocus={
                    draft &&
                    binValidated &&
                    Boolean(
                      activeMaterial?.is_serial_managed &&
                        !isMaterialComplete(activeMaterial),
                    )
                  }
                  value={materialFieldValue}
                  onChangeText={onMaterialInputChange}
                  onScan={draft ? value => resolveMaterial(value) : undefined}
                  placeholder={
                    !selectedBin
                      ? 'Select line item first'
                      : !binValidated
                        ? `Scan ${selectedBin} first`
                        : activeMaterial?.is_serial_managed &&
                            !isMaterialComplete(activeMaterial)
                          ? (() => {
                              const expected = serialExpectedFor(
                                activeMaterial.bin_code,
                                activeMaterial.material_code,
                                activeMaterial.available_qty,
                              );
                              return expected > 0
                                ? `Scan serial (${activeSerialLines.length}/${expected})`
                                : `Scan serial (${activeSerialLines.length})`;
                            })()
                          : materialsComplete
                            ? 'All scanned'
                            : 'Scan material'
                  }
                  editable={
                    draft &&
                    binValidated &&
                    (!materialsComplete ||
                      Boolean(
                        activeMaterial?.is_serial_managed &&
                          !isMaterialComplete(activeMaterial),
                      )) &&
                    (Boolean(
                      activeMaterial?.is_serial_managed &&
                        !isMaterialComplete(activeMaterial),
                    ) ||
                      (working !== 'material' && working !== 'add'))
                  }
                  validated={false}
                  right={
                    working === 'material' || working === 'add' ? (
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
                      serialCameraActive ? 'serial_continuous' : 'material',
                    )
                  }
                  disabled={
                    !draft ||
                    !binValidated ||
                    (materialsComplete &&
                      !(
                        activeMaterial?.is_serial_managed &&
                        !isMaterialComplete(activeMaterial)
                      )) ||
                    working === 'material' ||
                    working === 'add'
                  }
                  label=""
                  compact
                />
              ) : null}
            </View>
          </DetailFieldRow>

          {binValidated && totalLineCount > 0 ? (
            <View style={styles.progressBlock}>
              <View style={styles.progressHeader}>
                <Text style={styles.progressTitle}>
                  Materials {scannedCount}/{Math.max(totalLineCount, 1)}
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    setMaterialsDetailTab(
                      remainingMaterials.length > 0 ? 'remaining' : 'counted',
                    );
                    setMaterialsDetailOpen(true);
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Text style={styles.progressLink}>View details</Text>
                </TouchableOpacity>
              </View>
              {activeMaterial?.is_serial_managed &&
              !isMaterialComplete(activeMaterial) ? (
                <Text style={styles.progressHint} numberOfLines={1}>
                  {activeMaterial.material_code}: serial{' '}
                  {activeSerialLines.length}
                  {(() => {
                    const expected = serialExpectedFor(
                      activeMaterial.bin_code,
                      activeMaterial.material_code,
                      activeMaterial.available_qty,
                    );
                    return expected > 0 ? `/${expected}` : '';
                  })()}
                </Text>
              ) : materialsComplete ? (
                <Text style={styles.progressHintDone}>
                  All materials in this bin counted
                </Text>
              ) : null}
            </View>
          ) : null}

          {binValidated &&
          activeMaterial &&
          !activeMaterial.is_serial_managed ? (
            <>
              <DetailFieldRow label="System Qty">
                <DetailValue>
                  {(() => {
                    const snap = systemSnapFor(
                      activeMaterial.bin_code,
                      activeMaterial.material_code,
                    );
                    return snap
                      ? `${formatQty(snap.qty)} ${
                          snap.uom || activeMaterial.uom || ''
                        }`.trim()
                      : '—';
                  })()}
                </DetailValue>
              </DetailFieldRow>
              <DetailFieldRow label="Counted Qty">
                <View style={styles.scanFieldGroup}>
                  <TextInput
                    style={[
                      styles.textInput,
                      !draft
                        ? styles.textInputDisabled
                        : styles.textInputActive,
                    ]}
                    value={
                      rowQty[
                        rowKey(
                          activeMaterial.bin_code,
                          activeMaterial.material_code,
                        )
                      ] ??
                      (batchCountedQtyFor(
                        activeMaterial.bin_code,
                        activeMaterial.material_code,
                      )
                        ? formatQty(
                            batchCountedQtyFor(
                              activeMaterial.bin_code,
                              activeMaterial.material_code,
                            ),
                          )
                        : '')
                    }
                    onChangeText={text => {
                      const key = rowKey(
                        activeMaterial.bin_code,
                        activeMaterial.material_code,
                      );
                      setZeroed(prev => ({ ...prev, [key]: false }));
                      setRowQty(prev => ({ ...prev, [key]: text }));
                    }}
                    onSubmitEditing={() => {
                      const key = rowKey(
                        activeMaterial.bin_code,
                        activeMaterial.material_code,
                      );
                      commitBatchQty(
                        activeMaterial,
                        rowQty[key] ??
                          String(
                            batchCountedQtyFor(
                              activeMaterial.bin_code,
                              activeMaterial.material_code,
                            ) || '0',
                          ),
                      );
                    }}
                    editable={draft && working !== 'add'}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={Colors.placeholder}
                  />
                  <TouchableOpacity
                    style={[
                      styles.goButton,
                      (!draft || working === 'add') && styles.btnDisabled,
                    ]}
                    disabled={!draft || working === 'add'}
                    onPress={() => {
                      const key = rowKey(
                        activeMaterial.bin_code,
                        activeMaterial.material_code,
                      );
                      commitBatchQty(
                        activeMaterial,
                        rowQty[key] ??
                          String(
                            batchCountedQtyFor(
                              activeMaterial.bin_code,
                              activeMaterial.material_code,
                            ) || '0',
                          ),
                      );
                    }}>
                    <Text style={styles.goButtonText}>»</Text>
                  </TouchableOpacity>
                </View>
              </DetailFieldRow>
            </>
          ) : null}

          {activeMaterial?.is_serial_managed && activeSerialLines.length > 0 ? (
            <View style={styles.serialListContainer}>
              <TouchableOpacity
                style={styles.serialListHeader}
                activeOpacity={0.7}
                onPress={() => setSerialsExpanded(prev => !prev)}>
                <Text style={styles.serialListTitle}>
                  Scanned serials ({activeSerialLines.length})
                </Text>
                <Text style={styles.serialListArrow}>
                  {serialsExpanded ? '▲' : '▼'}
                </Text>
              </TouchableOpacity>
              {serialsExpanded ? (
                <View style={styles.serialItemsList}>
                  {activeSerialLines.map((line, idx) => (
                    <View key={line.id} style={styles.serialRow}>
                      <Text style={styles.serialIndexText}>{idx + 1}.</Text>
                      <Text style={styles.serialRowText} numberOfLines={1}>
                        {String(line.serial_number || '').trim()}
                      </Text>
                      {draft ? (
                        <TouchableOpacity
                          onPress={() => removeLine(line)}
                          disabled={working === `remove-${line.id}`}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                          {working === `remove-${line.id}` ? (
                            <ActivityIndicator
                              size="small"
                              color={Colors.danger}
                            />
                          ) : (
                            <Text style={styles.chipRemoveText}>×</Text>
                          )}
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}

          <ConfirmActionButton
            title="Complete Count"
            onPress={completeCount}
            loading={working === 'complete'}
            disabled={!draft}
            style={styles.completeButton}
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
          <Pressable
            style={styles.pickerSheet}
            onPress={e => e.stopPropagation()}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>Select Line Item</Text>
              <TouchableOpacity onPress={() => setLinePickerOpen(false)}>
                <Text style={styles.pickerCloseText}>Close</Text>
              </TouchableOpacity>
            </View>
            <ListSearchField
              value={lineSearch}
              onChangeText={setLineSearch}
              placeholder="Search bin..."
              containerStyle={styles.pickerSearch}
            />
            <ScrollView
              style={styles.pickerList}
              keyboardShouldPersistTaps="handled">
              {pickerBins.length ? (
                pickerBins.map(row => {
                  const active =
                    selectedBin.toUpperCase() === row.bin_code.toUpperCase();
                  return (
                    <TouchableOpacity
                      key={row.bin_code}
                      style={[
                        styles.pickerOption,
                        active && styles.pickerOptionSelected,
                      ]}
                      activeOpacity={0.75}
                      onPress={() => {
                        selectLineBin(row.bin_code);
                        setLinePickerOpen(false);
                      }}>
                      <Text
                        style={[
                          styles.pickerOptionText,
                          active && styles.pickerOptionTextSelected,
                        ]}
                        numberOfLines={1}>
                        {row.bin_code}
                        {row.material_count
                          ? ` · ${row.material_count} material(s)`
                          : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              ) : (
                <Text style={styles.pickerEmpty}>No matching lines</Text>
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
                Materials ({scannedCount}/{Math.max(totalLineCount, 1)})
                {selectedBin ? ` · ${selectedBin}` : ''}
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
                  Remaining ({remainingMaterials.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.materialsTab,
                  materialsDetailTab === 'counted' && styles.materialsTabActive,
                ]}
                onPress={() => setMaterialsDetailTab('counted')}>
                <Text
                  style={[
                    styles.materialsTabText,
                    materialsDetailTab === 'counted' &&
                      styles.materialsTabTextActive,
                  ]}>
                  Counted ({groupCountedSummaries.length})
                </Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              style={styles.materialsList}
              contentContainerStyle={styles.materialsListContent}
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled={false}
              showsVerticalScrollIndicator>
              {materialsDetailTab === 'remaining' ? (
                remainingMaterials.length === 0 ? (
                  <Text style={styles.pickerEmptyText}>
                    {binValidated
                      ? 'All materials counted'
                      : 'Scan bin to count materials'}
                  </Text>
                ) : (
                  remainingMaterials.map(mat => {
                    const matKey = rowKey(mat.bin_code, mat.material_code);
                    const snap = systemSnapFor(mat.bin_code, mat.material_code);
                    const expected = serialExpectedFor(
                      mat.bin_code,
                      mat.material_code,
                      mat.available_qty,
                    );
                    const serialLines = mat.is_serial_managed
                      ? serialLinesFor(mat.bin_code, mat.material_code)
                      : [];
                    const scanned = serialLines.length;
                    return (
                      <View key={matKey} style={styles.materialsRow}>
                        <Text style={styles.materialsRowTitle} numberOfLines={1}>
                          {mat.material_code}
                          {mat.material_name ? ` · ${mat.material_name}` : ''}
                        </Text>
                        <Text style={styles.materialsRowMeta}>
                          {mat.is_serial_managed
                            ? expected > 0
                              ? `Serial ${scanned}/${expected}`
                              : scanned > 0
                                ? `Serial ${scanned}`
                                : `System ${formatQty(snap?.qty ?? mat.available_qty)} ${mat.uom || ''} · serial`
                            : `System ${formatQty(snap?.qty ?? mat.available_qty)} ${mat.uom || ''}`}
                        </Text>
                        {mat.is_serial_managed
                          ? renderDetailSerialDropdown(
                              matKey,
                              serialLines,
                              draft,
                            )
                          : null}
                      </View>
                    );
                  })
                )
              ) : groupCountedSummaries.length === 0 ? (
                <Text style={styles.pickerEmptyText}>No materials counted yet</Text>
              ) : (
                groupCountedSummaries.map(row => {
                  const snap = systemSnapFor(row.bin_code, row.material_code);
                  const expected = serialExpectedFor(
                    row.bin_code,
                    row.material_code,
                  );
                  const diff =
                    !row.is_serial_managed && snap != null
                      ? row.qty - Number(snap.qty || 0)
                      : null;
                  const serialLines = row.is_serial_managed
                    ? serialLinesFor(row.bin_code, row.material_code)
                    : [];
                  return (
                    <View key={row.key} style={styles.materialsRow}>
                      <Text style={styles.materialsRowTitle} numberOfLines={1}>
                        {row.material_code}
                      </Text>
                      <Text style={styles.materialsRowMeta}>
                        {row.zeroed
                          ? 'Zero'
                          : row.is_serial_managed
                            ? expected > 0
                              ? `Serial ${row.serialCount}/${expected}`
                              : `Serial ${row.serialCount}`
                            : `${formatQty(row.qty)} ${row.uom}`}
                        {diff != null && Math.abs(diff) > 0.0001
                          ? ` · ${formatDiff(diff)}`
                          : ''}
                      </Text>
                      {row.is_serial_managed
                        ? renderDetailSerialDropdown(
                            row.key,
                            serialLines,
                            draft,
                          )
                        : null}
                    </View>
                  );
                })
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {scannerTarget ? (
        <BarcodeScannerModal
          visible
          isContinuous={scannerTarget === 'serial_continuous'}
          continuousCooldownMs={250}
          title={
            scannerTarget === 'bin'
              ? 'Scan Bin'
              : scannerTarget === 'serial_continuous'
                ? 'Continuous Serial Scan'
                : 'Scan Material'
          }
          subtitle={
            scannerTarget === 'serial_continuous' && activeMaterial
              ? serialExpectedCount > 0
                ? `Scanned: ${activeSerialLines.length} / ${serialExpectedCount} Units`
                : `Scanned: ${activeSerialLines.length} Units`
              : undefined
          }
          onClose={() => setScannerTarget(null)}
          onScan={handleScannerResult}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 8,
    gap: 8,
  },
  feedbackError: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  feedbackSuccess: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  feedbackIcon: {
    fontSize: 13,
    fontWeight: '800',
  },
  feedbackText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
  feedbackTextError: {
    color: Colors.danger,
  },
  feedbackTextSuccess: {
    color: '#15803D',
  },
  scanFieldGroup: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  noMarginField: {
    flex: 1,
    marginBottom: 0,
  },
  inputSpinnerContainer: {
    width: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownTrigger: {
    flex: 1,
    minWidth: 0,
    minHeight: 40,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
  },
  dropdownTriggerValidated: {
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
  },
  dropdownTriggerDisabled: {
    opacity: 0.55,
  },
  dropdownTriggerText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  dropdownPlaceholder: {
    color: Colors.placeholder,
    fontWeight: '500',
  },
  dropdownChevron: {
    marginLeft: 6,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  progressBlock: {
    marginTop: 4,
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
  materialsInlineList: {
    marginTop: 4,
    marginBottom: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  matRow: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    gap: 8,
  },
  matRowSelected: {
    backgroundColor: '#F8FBFF',
  },
  matRowTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  matRowMeta: {
    marginTop: 2,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  matRowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  matQtyInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 36,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    fontSize: 14,
    color: Colors.text,
    backgroundColor: Colors.white,
  },
  matSerialCount: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 40,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    fontSize: 14,
    color: Colors.text,
    backgroundColor: Colors.white,
  },
  textInputActive: {
    borderColor: Colors.primary,
  },
  textInputDisabled: {
    backgroundColor: '#F3F4F6',
    color: Colors.textSecondary,
  },
  goButton: {
    width: 40,
    height: 40,
    borderRadius: Radius.sm,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goButtonText: {
    color: Colors.white,
    fontSize: 18,
    fontWeight: '700',
  },
  btnDisabled: {
    opacity: 0.45,
  },
  serialListContainer: {
    marginTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: 8,
  },
  serialListHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  serialListTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
  },
  serialListArrow: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
  serialItemsList: {
    marginTop: 6,
  },
  serialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  serialIndexText: {
    width: 22,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  serialRowText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  chipRemoveText: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.danger,
    paddingHorizontal: 4,
  },
  completeButton: {
    marginTop: 16,
  },
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  pickerSheet: {
    backgroundColor: Colors.surface || Colors.white,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 20,
    maxHeight: '70%',
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  pickerCloseText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primary,
  },
  pickerSearch: {
    marginTop: 10,
  },
  pickerList: {
    marginTop: 8,
    maxHeight: 320,
  },
  pickerOption: {
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  pickerGroup: {
    marginBottom: 6,
  },
  pickerGroupTitle: {
    paddingHorizontal: 8,
    paddingTop: 10,
    paddingBottom: 4,
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  pickerOptionNested: {
    paddingLeft: 18,
  },
  pickerOptionSelected: {
    backgroundColor: '#E3F2FD',
  },
  pickerOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  pickerOptionTextSelected: {
    color: Colors.primary,
  },
  pickerEmpty: {
    paddingVertical: 16,
    textAlign: 'center',
    color: Colors.textSecondary,
  },
  pickerEmptyText: {
    paddingVertical: 16,
    textAlign: 'center',
    color: Colors.textSecondary,
  },
  materialsSheet: {
    backgroundColor: Colors.surface || Colors.white,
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
  materialsListContent: {
    paddingBottom: 8,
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
  detailSerialList: {
    marginTop: 8,
  },
  detailSerialToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F1F5F9',
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  detailSerialToggleOpen: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderBottomWidth: 0,
    backgroundColor: '#E2E8F0',
  },
  detailSerialToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
  },
  detailSerialToggleChevron: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  detailSerialPanel: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderTopWidth: 0,
    borderBottomLeftRadius: Radius.sm,
    borderBottomRightRadius: Radius.sm,
    backgroundColor: '#FFFFFF',
  },
  detailSerialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
    minHeight: 40,
  },
  detailSerialRowLast: {
    borderBottomWidth: 0,
  },
});
