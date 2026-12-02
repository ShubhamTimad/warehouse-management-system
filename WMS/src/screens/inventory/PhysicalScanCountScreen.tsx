import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenHeader } from '../../components/ScreenHeader';
import PhysicalScanService, {
  type BinMaterial,
  type PhysicalScanLine,
  type PhysicalScanSession,
} from '../../api/physicalScanService';
import { BarcodeScannerModal } from '../../components/scanner/BarcodeScannerModal';
import { CameraScanButton } from '../../components/scanner/CameraScanButton';
import { RfidTextField } from '../../components/scanner/RfidTextField';
import { useUserProfile } from '../../hooks/useUserProfile';
import { parseScannedQrText } from '../../utils/qr-scan-parser';
import { Colors, Radius } from '../../constants';

type SystemSnap = { qty: number; uom: string };
type ScannerTarget = 'bin' | 'material' | 'serial' | null;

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

function formatDiff(diff: number | null) {
  if (diff == null || !Number.isFinite(diff) || Math.abs(diff) < 0.0001) {
    return '0';
  }
  const abs = formatQty(Math.abs(diff));
  return diff > 0 ? `+${abs}` : `-${abs}`;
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
  const [pickedBin, setPickedBin] = useState('');
  const [activeBinCode, setActiveBinCode] = useState('');
  const [binMaterials, setBinMaterials] = useState<BinMaterial[]>([]);
  const [systemQtyMap, setSystemQtyMap] = useState<Record<string, SystemSnap>>(
    {},
  );

  const [materialInput, setMaterialInput] = useState('');
  const [selectedMaterial, setSelectedMaterial] = useState<BinMaterial | null>(
    null,
  );
  const [qty, setQty] = useState('1');
  const [serialInput, setSerialInput] = useState('');
  const [pendingSerials, setPendingSerials] = useState<string[]>([]);
  const [scannerTarget, setScannerTarget] = useState<ScannerTarget>(null);
  const [binPickerOpen, setBinPickerOpen] = useState(false);
  const [binSearch, setBinSearch] = useState('');
  const [rowQty, setRowQty] = useState<Record<string, string>>({});
  const [rowScan, setRowScan] = useState<Record<string, string>>({});
  const [zeroed, setZeroed] = useState<Record<string, boolean>>({});
  const [openMaterialCode, setOpenMaterialCode] = useState<string | null>(null);
  const didSelectInitialBin = useRef(false);
  const [linesExpanded, setLinesExpanded] = useState(false);

  const hydrateSystemQty = useCallback(
    async (detail: PhysicalScanSession) => {
      const bins = [
        ...new Set(
          (detail.lines || [])
            .map(line => String(line.bin_code || '').trim())
            .filter(Boolean),
        ),
      ];
      if (!bins.length) {
        return;
      }
      const warehouse =
        warehouseCode ||
        String(detail.warehouse_code || '').trim().toUpperCase() ||
        undefined;
      const next: Record<string, SystemSnap> = {};
      await Promise.all(
        bins.map(async bin => {
          try {
            const quants = await PhysicalScanService.listQuants({
              bin_code: bin,
              only_positive: false,
              limit: 500,
              warehouse_code: warehouse,
            });
            PhysicalScanService.aggregateBinMaterials(quants).forEach(mat => {
              next[`${bin.toUpperCase()}|${mat.material_code}`] = {
                qty: Number(mat.available_qty || 0),
                uom: mat.uom || 'EA',
              };
            });
          } catch {
            // Keep counted lines visible even if system stock cannot be loaded.
          }
        }),
      );
      (detail.lines || []).forEach(line => {
        const key = `${String(line.bin_code || '').trim().toUpperCase()}|${String(
          line.material_code || '',
        )
          .trim()
          .toUpperCase()}`;
        if (!key.endsWith('|') && !next[key]) {
          next[key] = { qty: 0, uom: line.uom || 'EA' };
        }
      });
      if (Object.keys(next).length) {
        setSystemQtyMap(prev => ({ ...next, ...prev }));
      }
    },
    [warehouseCode],
  );

  const loadSession = useCallback(async () => {
    const detail = await PhysicalScanService.getSession(sessionId);
    setOperation(detail);
    hydrateSystemQty(detail);
    return detail;
  }, [hydrateSystemQty, sessionId]);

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

  const resetScanInputs = () => {
    setActiveBinCode('');
    setPickedBin('');
    setBinCode('');
    setBinMaterials([]);
    setSelectedMaterial(null);
    setMaterialInput('');
    setPendingSerials([]);
    setQty('1');
    setSerialInput('');
  };

  const clearBin = () => {
    resetScanInputs();
  };

  const resolveBin = async (raw: string) => {
    const clean = parseScannedQrText(raw || binCode, 'BIN');
    if (!clean) {
      setFeedback({ type: 'error', text: 'Scan or enter a bin code.' });
      return;
    }

    try {
      setWorking('bin');
      const quants = await PhysicalScanService.listQuants({
        bin_code: clean,
        only_positive: true,
        limit: 200,
        warehouse_code: warehouseCode || undefined,
      });

      const materials = PhysicalScanService.aggregateBinMaterials(quants);
      setActiveBinCode(clean);
      setPickedBin(clean);
      setBinCode(clean);
      setBinMaterials(materials);
      setSystemQtyMap(prev => {
        const next = { ...prev };
        materials.forEach(m => {
          next[`${clean}|${m.material_code}`] = {
            qty: Number(m.available_qty || 0),
            uom: m.uom || 'EA',
          };
        });
        return next;
      });
      setSelectedMaterial(null);
      setMaterialInput('');
      setPendingSerials([]);
      setQty('1');
      setRowQty({});
      setRowScan({});
      setZeroed({});
      setOpenMaterialCode(null);
      setFeedback({
        type: 'success',
        text: materials.length
          ? `Bin ${clean} ready · ${materials.length} material(s)`
          : `Bin ${clean} ready · no system stock (you can still scan materials)`,
      });
    } catch (error: any) {
      setFeedback({
        type: 'error',
        text: error?.response?.data?.detail || 'Unable to resolve bin.',
      });
    } finally {
      setWorking(null);
    }
  };

  useEffect(() => {
    if (loading || didSelectInitialBin.current || !operation) {
      return;
    }
    if (!isDraftStatus(operation.status)) {
      return;
    }
    const bins = sessionBins(operation);
    if (!bins.length) {
      return;
    }
    didSelectInitialBin.current = true;
    setPickedBin(bins[0]);
  }, [loading, operation]);

  useEffect(() => {
    if (selectedMaterial?.material_code) {
      setOpenMaterialCode(selectedMaterial.material_code);
    }
  }, [selectedMaterial]);

  const bumpBatchCountByScan = async (material: BinMaterial, delta = 1) => {
    if (!operation?.id || !activeBinCode || !material?.material_code) {
      return;
    }
    const amount = Math.max(1, Math.floor(Number(delta) || 1));
    ensureSystemQty(
      activeBinCode,
      material.material_code,
      Number(material.available_qty || 0),
      material.uom || 'EA',
    );
    try {
      setWorking('add');
      await PhysicalScanService.addLine(operation.id, {
        bin_code: activeBinCode,
        material_code: material.material_code,
        material_name: material.material_name,
        uom: material.uom || 'EA',
        quantity: amount,
      });
      const detail = await loadSession();
      const line = (detail.lines || []).find(
        row =>
          String(row.bin_code || '').toUpperCase() === activeBinCode &&
          String(row.material_code || '').toUpperCase() ===
          material.material_code &&
          !String(row.serial_number || '').trim(),
      );
      const nextQty = Number(line?.quantity || amount);
      setSelectedMaterial(material);
      setQty(String(nextQty));
      setMaterialInput('');
      setFeedback({
        type: 'success',
        text: `${material.material_code} counted → ${nextQty} ${material.uom || ''}`,
      });
    } catch (error: any) {
      setFeedback({
        type: 'error',
        text: error?.response?.data?.detail || 'Failed to update count.',
      });
    } finally {
      setWorking(null);
    }
  };

  const resolveMaterial = async (raw: string) => {
    if (!activeBinCode) {
      setFeedback({ type: 'error', text: 'Scan a bin first.' });
      return;
    }
    const clean = parseScannedQrText(raw || materialInput, 'MATERIAL').toUpperCase();
    if (!clean) {
      setFeedback({
        type: 'error',
        text: 'Scan or enter a material / serial code.',
      });
      return;
    }

    const selectedCode = String(selectedMaterial?.material_code || '').toUpperCase();
    if (
      selectedMaterial &&
      !selectedMaterial.is_serial_managed &&
      selectedCode &&
      selectedCode === clean
    ) {
      await bumpBatchCountByScan(selectedMaterial, 1);
      return;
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
        const fromBin = binMaterials.find(m => m.material_code === matCode);
        const material: BinMaterial = fromBin
          ? { ...fromBin, is_serial_managed: true }
          : {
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
        ensureSystemQty(
          activeBinCode,
          material.material_code,
          material.available_qty,
          material.uom,
        );
        setSelectedMaterial(material);
        setPendingSerials([clean]);
        setMaterialInput('');
        setSerialInput('');
        await PhysicalScanService.addLine(operation!.id, {
          bin_code: activeBinCode,
          material_code: material.material_code,
          material_name: material.material_name,
          uom: material.uom,
          quantity: 1,
          serial_number: clean,
        });
        await loadSession();
        setPendingSerials([]);
        setFeedback({
          type: 'success',
          text: `Serial ${clean} counted for ${material.material_code}`,
        });
        return;
      }

      const fromBin = binMaterials.find(m => m.material_code === clean);
      let material = fromBin;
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
          material_code: String(
            hit?.material_code || clean,
          )
            .trim()
            .toUpperCase(),
          material_name: hit?.material_name || clean,
          uom: hit?.base_uom || hit?.uom || 'EA',
          is_serial_managed: Boolean(hit?.is_serial_managed),
          available_qty: 0,
        };
      }

      ensureSystemQty(
        activeBinCode,
        material.material_code,
        material.available_qty,
        material.uom,
      );
      setSelectedMaterial(material);
      setMaterialInput('');
      setPendingSerials([]);
      setQty('1');

      if (material.is_serial_managed) {
        setFeedback({
          type: 'success',
          text: `${material.material_code} is serial-managed. Scan SR Nos next.`,
        });
        return;
      }

      await bumpBatchCountByScan(material, 1);
    } catch (error: any) {
      setFeedback({
        type: 'error',
        text: error?.response?.data?.detail || 'Unable to resolve material.',
      });
    } finally {
      setWorking(null);
    }
  };

  const addPendingSerial = (raw: string, material?: BinMaterial) => {
    const target = material || selectedMaterial;
    if (material) {
      setSelectedMaterial(material);
    }
    if (!target?.is_serial_managed) {
      setFeedback({
        type: 'error',
        text: 'Select a serial-managed material first.',
      });
      return;
    }
    const clean = parseScannedQrText(raw || serialInput, 'SERIAL').toUpperCase();
    if (!clean) {
      setFeedback({ type: 'error', text: 'Scan or enter a serial number.' });
      return;
    }
    if (clean === target.material_code) {
      setFeedback({
        type: 'error',
        text: 'SR No cannot be the material code.',
      });
      return;
    }
    if (material) {
      setRowScan(prev => ({ ...prev, [material.material_code]: clean }));
    }
    if (pendingSerials.includes(clean)) {
      setFeedback({ type: 'error', text: `Serial ${clean} already pending.` });
      return;
    }
    setPendingSerials(prev => [...prev, clean]);
    setSerialInput('');
    setFeedback({ type: 'success', text: `Serial ${clean} added.` });
  };

  const flushPendingSerials = async () => {
    if (!operation?.id || !activeBinCode || !selectedMaterial) {
      return;
    }
    if (!pendingSerials.length) {
      setFeedback({ type: 'error', text: 'Add serials first.' });
      return;
    }
    try {
      setWorking('add');
      for (const serial of pendingSerials) {
        await PhysicalScanService.addLine(operation.id, {
          bin_code: activeBinCode,
          material_code: selectedMaterial.material_code,
          material_name: selectedMaterial.material_name,
          uom: selectedMaterial.uom || 'EA',
          quantity: 1,
          serial_number: serial,
        });
      }
      await loadSession();
      setPendingSerials([]);
      setFeedback({
        type: 'success',
        text: `Added ${pendingSerials.length} serial line(s).`,
      });
    } catch (error: any) {
      setFeedback({
        type: 'error',
        text: error?.response?.data?.detail || 'Failed to add serials.',
      });
    } finally {
      setWorking(null);
    }
  };

  const commitMaterialQty = async (material: BinMaterial, rawQty: string) => {
    if (!operation?.id || !activeBinCode) {
      setFeedback({ type: 'error', text: 'Scan a bin first.' });
      return;
    }
    if (material.is_serial_managed) {
      setSelectedMaterial(material);
      await flushPendingSerials();
      return;
    }
    const amount = Number(rawQty);
    if (!Number.isFinite(amount) || amount <= 0) {
      setFeedback({ type: 'error', text: 'Enter a valid quantity.' });
      return;
    }
    ensureSystemQty(
      activeBinCode,
      material.material_code,
      material.available_qty,
      material.uom,
    );
    try {
      setWorking('add');
      const existing = (operation.lines || []).find(
        row =>
          String(row.bin_code || '').toUpperCase() === activeBinCode &&
          String(row.material_code || '').toUpperCase() === material.material_code &&
          !String(row.serial_number || '').trim(),
      );
      if (existing) {
        await PhysicalScanService.updateLine(operation.id, existing.id, amount);
      } else {
        await PhysicalScanService.addLine(operation.id, {
          bin_code: activeBinCode,
          material_code: material.material_code,
          material_name: material.material_name,
          uom: material.uom || 'EA',
          quantity: amount,
        });
      }
      await loadSession();
      setRowQty(prev => {
        const next = { ...prev };
        delete next[material.material_code];
        return next;
      });
      setZeroed(prev => ({ ...prev, [material.material_code]: false }));
      setFeedback({
        type: 'success',
        text: `${material.material_code} set to ${amount}`,
      });
    } catch (error: any) {
      setFeedback({
        type: 'error',
        text: error?.response?.data?.detail || 'Failed to set quantity.',
      });
    } finally {
      setWorking(null);
    }
  };

  const toggleZero = async (material: BinMaterial) => {
    const code = material.material_code;
    const next = !zeroed[code];
    setZeroed(prev => ({ ...prev, [code]: next }));
    if (!next) {
      setRowQty(prev => {
        const copy = { ...prev };
        delete copy[code];
        return copy;
      });
      return;
    }
    setRowQty(prev => ({ ...prev, [code]: '0' }));
    const existing = (operation?.lines || []).find(
      row =>
        String(row.bin_code || '').toUpperCase() === activeBinCode &&
        String(row.material_code || '').toUpperCase() === code &&
        !String(row.serial_number || '').trim(),
    );
    if (existing) {
      await removeLine(existing);
    }
  };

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

  const completeCount = async () => {
    if (!operation?.id) {
      return;
    }
    if (pendingSerials.length) {
      await flushPendingSerials();
    }
    if (!(operation.lines || []).length && !pendingSerials.length) {
      setFeedback({
        type: 'error',
        text: 'Add to counted list first, then Complete.',
      });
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

  const handleScannerResult = (value: string) => {
    const target = scannerTarget;
    setScannerTarget(null);
    if (target === 'bin') {
      resolveBin(value);
    } else if (target === 'material') {
      resolveMaterial(value);
    } else if (target === 'serial') {
      addPendingSerial(value);
    }
  };

  const lineVariance = (line: PhysicalScanLine) => {
    const key = `${String(line.bin_code || '').toUpperCase()}|${String(
      line.material_code || '',
    ).toUpperCase()}`;
    const snap = systemQtyMap[key];
    const hasSystem = Boolean(snap);
    const systemQty = hasSystem ? Number(snap.qty) || 0 : 0;
    const serial = String(line.serial_number || '').trim();
    let comparedQty = Number(line.quantity) || 0;
    if (serial) {
      comparedQty = (operation?.lines || [])
        .filter(
          row =>
            String(row.bin_code || '').toUpperCase() ===
            String(line.bin_code || '').toUpperCase() &&
            String(row.material_code || '').toUpperCase() ===
            String(line.material_code || '').toUpperCase() &&
            String(row.serial_number || '').trim(),
        )
        .reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);
    }
    const diff = hasSystem ? comparedQty - systemQty : null;
    return { hasSystem, systemQty, comparedQty, diff, snap };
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

  const onSerialInputChange = (text: string) => {
    if (text.includes('\n') || text.includes('\r')) {
      const clean = text.replace(/[\r\n]/g, '').trim();
      setSerialInput(clean);
      if (clean) {
        addPendingSerial(clean);
      }
      return;
    }
    setSerialInput(text);
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  const draft = isDraftStatus(operation?.status);
  const sessionNo = operation?.session_no || '—';
  const countedLines = operation?.lines || [];
  const documentBins = sessionBins(operation);
  const materialRows = [...binMaterials];
  if (
    selectedMaterial &&
    !materialRows.some(row => row.material_code === selectedMaterial.material_code)
  ) {
    materialRows.push(selectedMaterial);
  }
  const savedQtyFor = (code: string) => {
    const line = countedLines.find(
      row =>
        String(row.bin_code || '').toUpperCase() === activeBinCode &&
        String(row.material_code || '').toUpperCase() === code &&
        !String(row.serial_number || '').trim(),
    );
    return line ? formatQty(line.quantity) : '';
  };
  const openCode = openMaterialCode;
  const serialCountFor = (code: string) =>
    countedLines.filter(
      row =>
        String(row.bin_code || '').toUpperCase() === activeBinCode &&
        String(row.material_code || '').toUpperCase() === code &&
        String(row.serial_number || '').trim(),
    ).length;
  const binQuery = binSearch.trim().toLowerCase();
  const pickerBins = documentBins.filter(bin => bin.toLowerCase().includes(binQuery));
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader title="Physical Inventory" onBack={() => navigation.goBack()} />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.sheet}>
          <Text style={styles.grTitle}>Phy. Inv. Doc.# {sessionNo}</Text>

          {feedback?.type === 'error' ? (
            <View style={[styles.feedbackBox, styles.feedbackError]}>
              <Text style={[styles.feedbackIcon, styles.feedbackTextError]}>!</Text>
              <Text style={[styles.feedbackText, styles.feedbackTextError]}>
                {feedback.text}
              </Text>
            </View>
          ) : null}

          {documentBins.length > 1 ? (
            <TouchableOpacity
              style={styles.lineSelect}
              activeOpacity={0.85}
              disabled={!draft || working === 'bin'}
              onPress={() => {
                setBinSearch('');
                setBinPickerOpen(true);
              }}>
              <Text style={styles.lineSelectText} numberOfLines={1}>
                {pickedBin || 'Select bin'}
              </Text>
              <Text style={styles.lineSelectChevron}>▾</Text>
            </TouchableOpacity>
          ) : null}

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>From Bin</Text>
            <RfidTextField
              style={styles.noMarginField}
              showLabel={false}
              neutral
              compact
              value={binCode}
              onChangeText={onBinChange}
              onScan={draft ? value => resolveBin(value) : undefined}
              placeholder="Search"
              editable={draft && working !== 'bin'}
              validated={Boolean(activeBinCode)}
              right={
                working === 'bin' ? (
                  <View style={styles.inputSpinnerContainer}>
                    <ActivityIndicator size="small" color={Colors.primary} />
                  </View>
                ) : null
              }
            />
            <CameraScanButton
              onPress={() => setScannerTarget('bin')}
              disabled={!draft || working === 'bin'}
              label=""
              compact
            />
          </View>

          {activeBinCode && materialRows.length === 0 ? (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Scan Material</Text>
              <TextInput
                style={[styles.textInput, draft ? styles.textInputActive : styles.textInputDisabled]}
                value={materialInput}
                onChangeText={onMaterialInputChange}
                onSubmitEditing={() => {
                  if (materialInput.trim()) {
                    resolveMaterial(materialInput);
                  }
                }}
                placeholder="Search"
                placeholderTextColor={Colors.placeholder}
                editable={draft && working !== 'material'}
                autoCapitalize="characters"
                autoCorrect={false}
                returnKeyType="done"
              />
              <CameraScanButton
                onPress={() => setScannerTarget('material')}
                disabled={!draft}
                label=""
                compact
              />
            </View>
          ) : null}

          {activeBinCode
            ? materialRows.map(mat => {
                const serialCount = serialCountFor(mat.material_code);
                const qtyValue = mat.is_serial_managed
                  ? String(serialCount)
                  : zeroed[mat.material_code]
                    ? '0'
                    : rowQty[mat.material_code] ?? savedQtyFor(mat.material_code);
                if (mat.material_code !== openCode) {
                  return (
                    <TouchableOpacity
                      key={mat.material_code}
                      style={styles.matLine}
                      activeOpacity={0.7}
                      onPress={() =>
                        setOpenMaterialCode(current =>
                          current === mat.material_code ? null : mat.material_code,
                        )
                      }>
                      <Text style={styles.matLineCode} numberOfLines={1}>
                        {mat.material_code}
                        {mat.material_name ? ` - ${mat.material_name}` : ''}
                      </Text>
                      <Text style={styles.matLineQty}>{qtyValue || '—'}</Text>
                    </TouchableOpacity>
                  );
                }
                return (
                  <View key={mat.material_code} style={styles.matCard}>
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => setOpenMaterialCode(null)}>
                      <Text style={styles.matTitle}>
                        Mat.# {mat.material_code}
                        {mat.material_name ? ` - ${mat.material_name}` : ''}
                      </Text>
                    </TouchableOpacity>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>
                        {mat.is_serial_managed ? 'Scan Serial' : 'Scan Material'}
                      </Text>
                      <TextInput
                        style={[
                          styles.textInput,
                          !draft ? styles.textInputDisabled : styles.textInputActive,
                        ]}
                        value={rowScan[mat.material_code] || ''}
                        onChangeText={text =>
                          setRowScan(prev => ({ ...prev, [mat.material_code]: text }))
                        }
                        onSubmitEditing={() => {
                          const text = (rowScan[mat.material_code] || '').trim();
                          if (!text) {
                            return;
                          }
                          if (mat.is_serial_managed) {
                            addPendingSerial(text, mat);
                          } else {
                            setSelectedMaterial(mat);
                            resolveMaterial(text);
                          }
                        }}
                        placeholder="Search"
                        placeholderTextColor={Colors.placeholder}
                        editable={draft && working !== 'material'}
                        autoCapitalize="characters"
                        autoCorrect={false}
                        returnKeyType="done"
                      />
                      <CameraScanButton
                        onPress={() => {
                          setSelectedMaterial(mat);
                          setScannerTarget(mat.is_serial_managed ? 'serial' : 'material');
                        }}
                        disabled={!draft}
                        label=""
                        compact
                      />
                    </View>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>Counted Quantity</Text>
                      <TextInput
                        style={[
                          styles.textInput,
                          mat.is_serial_managed || zeroed[mat.material_code]
                            ? styles.textInputDisabled
                            : styles.textInputActive,
                        ]}
                        value={qtyValue}
                        onChangeText={text => {
                          setZeroed(prev => ({ ...prev, [mat.material_code]: false }));
                          setRowQty(prev => ({ ...prev, [mat.material_code]: text }));
                        }}
                        onSubmitEditing={() => commitMaterialQty(mat, qtyValue)}
                        editable={
                          draft &&
                          !mat.is_serial_managed &&
                          !zeroed[mat.material_code] &&
                          working !== 'add'
                        }
                        keyboardType="decimal-pad"
                        placeholder="0"
                        placeholderTextColor={Colors.placeholder}
                      />
                      <TouchableOpacity
                        style={[
                          styles.goButton,
                          (!draft || working === 'add' || mat.is_serial_managed) &&
                            styles.btnDisabled,
                        ]}
                        disabled={!draft || working === 'add' || mat.is_serial_managed}
                        onPress={() => commitMaterialQty(mat, qtyValue)}>
                        <Text style={styles.goButtonText}>»</Text>
                      </TouchableOpacity>
                    </View>
                    {!mat.is_serial_managed ? (
                      <TouchableOpacity
                        style={styles.zeroRow}
                        disabled={!draft}
                        onPress={() => toggleZero(mat)}>
                        <View
                          style={[
                            styles.zeroBox,
                            zeroed[mat.material_code] && styles.zeroBoxOn,
                          ]}>
                          {zeroed[mat.material_code] ? (
                            <Text style={styles.zeroMark}>✓</Text>
                          ) : null}
                        </View>
                        <Text style={styles.zeroLabel}>Zero</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                );
              })
            : null}

          {pendingSerials.length > 0 ? (
            <View style={styles.serialListContainer}>
              <View style={styles.serialListHeader}>
                <Text style={styles.serialListTitle}>
                  Pending serials ({pendingSerials.length})
                </Text>
                <TouchableOpacity
                  onPress={() => flushPendingSerials()}
                  disabled={!draft || working === 'add'}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  {working === 'add' ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <Text style={styles.addLink}>Add</Text>
                  )}
                </TouchableOpacity>
              </View>
              <View style={styles.serialItemsList}>
                {pendingSerials.map((sn, idx) => (
                  <View key={sn} style={styles.serialRow}>
                    <Text style={styles.serialIndexText}>{idx + 1}.</Text>
                    <Text style={styles.serialRowText} numberOfLines={1}>
                      {sn}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {countedLines.length > 0 ? (
            <View style={styles.serialListContainer}>
              <TouchableOpacity
                style={styles.serialListHeader}
                activeOpacity={0.7}
                onPress={() => setLinesExpanded(prev => !prev)}>
                <Text style={styles.serialListTitle}>
                  Counted items ({countedLines.length})
                </Text>
                <Text style={styles.serialListArrow}>
                  {linesExpanded ? '▲' : '▼'}
                </Text>
              </TouchableOpacity>
              {linesExpanded ? (
                <View style={styles.serialItemsList}>
                  {countedLines.map(line => {
                    const { hasSystem, comparedQty, diff } = lineVariance(line);
                    const hasVariance =
                      hasSystem && diff != null && Math.abs(diff) > 0.0001;
                    const serial = String(line.serial_number || '').trim();
                    return (
                      <View key={line.id} style={styles.serialRow}>
                        <View style={styles.countedCopy}>
                          <Text style={styles.serialRowText} numberOfLines={1}>
                            {line.material_code}
                            {serial ? ` · ${serial}` : ''}
                          </Text>
                          <Text style={styles.countedMeta} numberOfLines={1}>
                            {line.bin_code} · {formatQty(comparedQty)} {line.uom || ''}
                            {hasVariance ? ` · ${formatDiff(diff)}` : ''}
                          </Text>
                        </View>
                        {draft ? (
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
                    );
                  })}
                </View>
              ) : null}
            </View>
          ) : null}

          <TouchableOpacity
            style={[
              styles.confirmBtn,
              (!draft || working === 'complete') && styles.btnDisabled,
            ]}
            disabled={!draft || working === 'complete'}
            activeOpacity={0.8}
            onPress={() => completeCount()}>
            {working === 'complete' ? (
              <ActivityIndicator color={Colors.white} size="small" />
            ) : (
              <Text
                style={[
                  styles.confirmBtnText,
                  (!draft || working === 'complete') && styles.confirmBtnTextDisabled,
                ]}>
                Complete Count
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal
        visible={binPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setBinPickerOpen(false)}>
        <Pressable style={styles.pickerOverlay} onPress={() => setBinPickerOpen(false)}>
          <Pressable style={styles.pickerSheet} onPress={() => {}}>
            <Text style={styles.pickerTitle}>Select bin</Text>
            <TextInput
              value={binSearch}
              onChangeText={setBinSearch}
              placeholder="Search"
              placeholderTextColor="#9AA3B2"
              autoCapitalize="characters"
              autoCorrect={false}
              style={styles.pickerSearch}
            />
            <ScrollView style={styles.pickerList} keyboardShouldPersistTaps="handled">
              {pickerBins.length ? (
                pickerBins.map(bin => {
                  const selected = bin === pickedBin;
                  return (
                    <TouchableOpacity
                      key={bin}
                      style={[styles.pickerOption, selected && styles.pickerOptionSelected]}
                      onPress={() => {
                        setBinPickerOpen(false);
                        setPickedBin(bin);
                        if (bin === activeBinCode) {
                          return;
                        }
                        setBinCode('');
                        setActiveBinCode('');
                        setBinMaterials([]);
                        setSelectedMaterial(null);
                        setMaterialInput('');
                        setPendingSerials([]);
                        setQty('1');
                        setRowQty({});
                        setRowScan({});
                        setZeroed({});
                        setOpenMaterialCode(null);
                        setFeedback(null);
                      }}>
                      <Text
                        style={[
                          styles.pickerOptionText,
                          selected && styles.pickerOptionTextSelected,
                        ]}>
                        {bin}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              ) : (
                <Text style={styles.pickerEmpty}>No matching bins</Text>
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {scannerTarget ? (
        <BarcodeScannerModal
          visible
          title={
            scannerTarget === 'bin'
              ? 'Scan Bin'
              : scannerTarget === 'serial'
                ? 'Scan Serial'
                : 'Scan Material'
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
    paddingTop: 14,
    paddingBottom: 12,
  },
  grTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 4,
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
  lineSelect: {
    height: 36,
    marginTop: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.white,
  },
  lineSelectText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  lineSelectChevron: {
    marginLeft: 8,
    fontSize: 14,
    color: '#6B7280',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 6,
  },
  detailLabel: {
    width: 132,
    marginTop: 12,
    fontSize: 13,
    lineHeight: 18,
    color: '#6B7280',
  },
  detailValue: {
    flex: 1,
    minWidth: 0,
    marginTop: 12,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  uomText: {
    marginTop: 12,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  qtyInput: {
    width: 72,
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
  textInputActive: {
    backgroundColor: Colors.white,
    borderColor: Colors.border,
    color: Colors.text,
  },
  noMarginField: {
    flex: 1,
    marginBottom: 0,
  },
  inputSpinnerContainer: {
    paddingHorizontal: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    height: 42,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 0,
    fontSize: 14,
    color: Colors.text,
  },
  textInputDisabled: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
    color: '#9CA3AF',
  },
  matLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  matLineCode: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  matLineQty: {
    fontSize: 13,
    fontWeight: '700',
    color: '#374151',
  },
  matCard: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  matTitle: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  goButton: {
    width: 42,
    height: 42,
    borderRadius: 6,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goButtonText: {
    color: Colors.white,
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 20,
  },
  zeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 140,
    marginTop: 2,
    marginBottom: 6,
  },
  zeroBox: {
    width: 18,
    height: 18,
    borderWidth: 1,
    borderColor: '#9CA3AF',
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
  },
  zeroBoxOn: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  zeroMark: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 14,
  },
  zeroLabel: {
    marginLeft: 8,
    fontSize: 14,
    color: '#1A1A1A',
  },
  serialListContainer: {
    marginTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: 8,
  },
  serialListHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  serialListTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  serialListArrow: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  addLink: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  serialItemsList: {
    marginTop: 6,
    gap: 6,
  },
  serialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  serialIndexText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  serialRowText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
  },
  countedCopy: {
    flex: 1,
    minWidth: 0,
  },
  countedMeta: {
    marginTop: 2,
    fontSize: 12,
    color: '#6B7280',
  },
  chipRemoveText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.danger,
    lineHeight: 16,
  },
  confirmBtn: {
    marginTop: 12,
    backgroundColor: Colors.primary,
    borderRadius: Radius.sm,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: {
    backgroundColor: '#E5E7EB',
  },
  confirmBtnText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '700',
  },
  confirmBtnTextDisabled: {
    color: '#9CA3AF',
  },
  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  pickerSheet: {
    maxHeight: '70%',
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    padding: 12,
  },
  pickerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 8,
  },
  pickerSearch: {
    height: 36,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    marginBottom: 8,
    fontSize: 14,
    color: Colors.text,
  },
  pickerList: {
    maxHeight: 280,
  },
  pickerOption: {
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: Radius.sm,
  },
  pickerOptionSelected: {
    backgroundColor: '#EFF6FF',
  },
  pickerOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  pickerOptionTextSelected: {
    color: Colors.primary,
  },
  pickerOptionMeta: {
    marginTop: 2,
    fontSize: 12,
    color: '#6B7280',
  },
  pickerEmpty: {
    padding: 12,
    textAlign: 'center',
    color: Colors.textSecondary,
    fontSize: 13,
  },
});
