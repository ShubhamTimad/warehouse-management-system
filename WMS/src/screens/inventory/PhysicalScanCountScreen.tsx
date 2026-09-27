import React, { useCallback, useEffect, useState } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';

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
type ScannerTarget = 'material' | 'serial' | null;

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

  const addPendingSerial = (raw: string) => {
    if (!selectedMaterial?.is_serial_managed) {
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
    if (clean === selectedMaterial.material_code) {
      setFeedback({
        type: 'error',
        text: 'SR No cannot be the material code.',
      });
      return;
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

  const setAbsoluteQty = async () => {
    if (!operation?.id || !activeBinCode || !selectedMaterial) {
      setFeedback({ type: 'error', text: 'Select bin and material first.' });
      return;
    }
    if (selectedMaterial.is_serial_managed) {
      await flushPendingSerials();
      return;
    }
    const amount = Number(qty);
    if (!Number.isFinite(amount) || amount <= 0) {
      setFeedback({ type: 'error', text: 'Enter a valid quantity.' });
      return;
    }
    ensureSystemQty(
      activeBinCode,
      selectedMaterial.material_code,
      selectedMaterial.available_qty,
      selectedMaterial.uom,
    );
    try {
      setWorking('add');
      const existing = (operation.lines || []).find(
        row =>
          String(row.bin_code || '').toUpperCase() === activeBinCode &&
          String(row.material_code || '').toUpperCase() ===
          selectedMaterial.material_code &&
          !String(row.serial_number || '').trim(),
      );
      if (existing) {
        await PhysicalScanService.updateLine(
          operation.id,
          existing.id,
          amount,
        );
      } else {
        await PhysicalScanService.addLine(operation.id, {
          bin_code: activeBinCode,
          material_code: selectedMaterial.material_code,
          material_name: selectedMaterial.material_name,
          uom: selectedMaterial.uom || 'EA',
          quantity: amount,
        });
      }
      await loadSession();
      setFeedback({
        type: 'success',
        text: `${selectedMaterial.material_code} set to ${amount}`,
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
    if (target === 'material') {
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

  const handleClearScans = () => {
    setSelectedMaterial(null);
    setMaterialInput('');
    setPendingSerials([]);
    setQty('1');
    setSerialInput('');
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
  const varianceCount = countedLines.filter(line => {
    const { hasSystem, diff } = lineVariance(line);
    return hasSystem && diff != null && Math.abs(diff) > 0.0001;
  }).length;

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
          <Text style={styles.headerTitle}>Physical count</Text>
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            {sessionNo}
          </Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            draft ? styles.statusDraft : styles.statusCompleted,
          ]}>
          <Text
            style={[
              styles.statusBadgeText,
              draft ? styles.statusTextDraft : styles.statusTextCompleted,
            ]}>
            {draft ? 'Draft' : 'Completed'}
          </Text>
        </View>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.sheet}>
          <View style={styles.summaryTopRow}>
            <View style={styles.docBadge}>
              <Text style={styles.docBadgeLabel}>Session</Text>
              <Text style={styles.docBadgeValue} numberOfLines={1}>
                {sessionNo}
              </Text>
            </View>
            {warehouseCode ? (
              <View style={styles.warehouseBadge}>
                <Text style={styles.warehouseText}>{warehouseCode}</Text>
              </View>
            ) : null}
          </View>

          {feedback ? (
            <View
              style={[
                styles.feedbackBanner,
                feedback.type === 'error'
                  ? styles.feedbackError
                  : styles.feedbackSuccess,
              ]}>
              <Text
                style={[
                  styles.feedbackIcon,
                  feedback.type === 'error'
                    ? styles.feedbackTextError
                    : styles.feedbackTextSuccess,
                ]}>
                {feedback.type === 'error' ? '!' : '✓'}
              </Text>
              <Text
                style={[
                  styles.feedbackText,
                  feedback.type === 'error'
                    ? styles.feedbackTextError
                    : styles.feedbackTextSuccess,
                ]}>
                {feedback.text}
              </Text>
            </View>
          ) : null}

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Physical bin</Text>
              {activeBinCode ? (
                <Text style={styles.verifiedBadge}>Verified</Text>
              ) : null}
            </View>

            <RfidTextField
              style={styles.noMarginField}
              showLabel={false}
              neutral
              compact
              value={binCode}
              onChangeText={onBinChange}
              placeholder="Scan bin RFID"
              editable={draft}
              validated={Boolean(activeBinCode)}
              right={
                working === 'bin' ? (
                  <ActivityIndicator
                    size="small"
                    color={Colors.primary}
                    style={styles.binSpinner}
                  />
                ) : binCode.trim() && !activeBinCode ? (
                  <TouchableOpacity
                    style={styles.subtleResolveBtn}
                    disabled={!draft}
                    onPress={() => resolveBin(binCode)}>
                    <Text style={styles.subtleResolveBtnText}>Resolve</Text>
                  </TouchableOpacity>
                ) : null
              }
            />

            {activeBinCode ? (
              <View style={styles.inlineVerifiedRow}>
                <View style={styles.inlineVerifiedInfo}>
                  <Text style={styles.inlineSuccessCheck}>✓</Text>
                  <Text style={styles.inlineSuccessDetail}>
                    {activeBinCode} · {binMaterials.length} material
                    {binMaterials.length === 1 ? '' : 's'}
                  </Text>
                </View>
                {draft ? (
                  <TouchableOpacity
                    onPress={clearBin}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Text style={styles.clearLinkText}>Clear</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}
          </View>

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Count material</Text>
            </View>

            <View style={styles.inputWithScannerRow}>
              <TextInput
                style={[
                  styles.textInput,
                  !activeBinCode && styles.textInputDisabled,
                ]}
                value={materialInput}
                autoCapitalize="characters"
                editable={Boolean(activeBinCode) && draft}
                placeholder={
                  activeBinCode
                    ? 'Scan or enter material or serial'
                    : 'Scan the physical bin first'
                }
                placeholderTextColor={
                  activeBinCode ? Colors.placeholder : '#9CA3AF'
                }
                onChangeText={onMaterialInputChange}
                onSubmitEditing={() => resolveMaterial(materialInput)}
              />
              <CameraScanButton
                disabled={!activeBinCode || !draft}
                onPress={() => setScannerTarget('material')}
                label=""
                compact
              />
            </View>

            {binMaterials.length ? (
              <View style={styles.subSection}>
                <Text style={styles.subSectionTitle}>
                  Materials in bin ({binMaterials.length})
                </Text>
                <View style={styles.materialsList}>
                  {binMaterials.map(mat => {
                    const isSelected =
                      selectedMaterial?.material_code === mat.material_code;
                    return (
                      <TouchableOpacity
                        key={mat.material_code}
                        style={[
                          styles.materialRow,
                          isSelected && styles.materialRowSelected,
                        ]}
                        disabled={!draft}
                        activeOpacity={0.7}
                        onPress={() => {
                          setSelectedMaterial(mat);
                          ensureSystemQty(
                            activeBinCode,
                            mat.material_code,
                            mat.available_qty,
                            mat.uom,
                          );
                          if (mat.is_serial_managed) {
                            setFeedback({
                              type: 'success',
                              text: `${mat.material_code} selected. Scan SR Nos.`,
                            });
                          } else {
                            bumpBatchCountByScan(mat, 1);
                          }
                        }}>
                        <View style={styles.materialRowHeader}>
                          <Text style={styles.matCode}>{mat.material_code}</Text>
                          {mat.is_serial_managed ? (
                            <View style={styles.serialBadge}>
                              <Text style={styles.serialBadgeText}>Serial</Text>
                            </View>
                          ) : null}
                        </View>
                        {mat.material_name ? (
                          <Text style={styles.matName} numberOfLines={1}>
                            {mat.material_name}
                          </Text>
                        ) : null}
                        <Text style={styles.matMeta}>
                          System stock: {formatQty(mat.available_qty)} {mat.uom}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : activeBinCode ? (
              <View style={styles.emptyStockBox}>
                <Text style={styles.emptyStockText}>
                  No system stock in this bin — scan materials or serials to count.
                </Text>
              </View>
            ) : (
              <Text style={styles.helperText}>Scan the physical bin first.</Text>
            )}
          </View>

          {selectedMaterial ? (
            <View style={styles.field}>
              <View style={styles.fieldHeader}>
                <Text style={styles.fieldLabel}>Selected material</Text>
                <TouchableOpacity
                  onPress={handleClearScans}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Text style={styles.clearLinkText}>Clear</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.selectedMaterialInfo}>
                <Text style={styles.selectedMatCode}>
                  {selectedMaterial.material_code}
                </Text>
                {selectedMaterial.material_name ? (
                  <Text style={styles.selectedMatName} numberOfLines={1}>
                    {selectedMaterial.material_name}
                  </Text>
                ) : null}
              </View>

              {selectedMaterial.is_serial_managed ? (
                <View style={styles.subSection}>
                  <View style={styles.fieldHeader}>
                    <Text style={styles.fieldLabel}>Serial numbers</Text>
                  </View>
                  <View style={styles.inputWithScannerRow}>
                    <TextInput
                      style={styles.textInput}
                      value={serialInput}
                      autoCapitalize="characters"
                      editable={draft}
                      placeholder="Scan or enter serial"
                      placeholderTextColor={Colors.placeholder}
                      onChangeText={onSerialInputChange}
                      onSubmitEditing={() => addPendingSerial(serialInput)}
                    />
                    <CameraScanButton
                      disabled={!draft}
                      onPress={() => setScannerTarget('serial')}
                      label=""
                      compact
                    />
                  </View>

                  {pendingSerials.length > 0 ? (
                    <View style={styles.pendingSerialsWrap}>
                      <View style={styles.pendingHeaderRow}>
                        <Text style={styles.pendingLabel}>
                          Pending · {pendingSerials.length}
                        </Text>
                        <TouchableOpacity
                          style={styles.subtleActionBtn}
                          onPress={() => flushPendingSerials()}
                          disabled={!draft || working === 'add'}
                          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                          {working === 'add' ? (
                            <ActivityIndicator
                              size="small"
                              color={Colors.primary}
                            />
                          ) : (
                            <Text style={styles.subtleActionBtnText}>
                              Add to counted
                            </Text>
                          )}
                        </TouchableOpacity>
                      </View>
                      <View style={styles.chipRow}>
                        {pendingSerials.map(sn => (
                          <View key={sn} style={styles.serialChip}>
                            <Text style={styles.serialChipText}>{sn}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}
                </View>
              ) : (
                <View style={styles.subSection}>
                  <View style={styles.fieldHeader}>
                    <Text style={styles.fieldLabel}>Counted quantity</Text>
                  </View>
                  <View style={styles.qtyInputRow}>
                    <TextInput
                      style={[styles.textInput, styles.qtyInput]}
                      value={qty}
                      keyboardType="decimal-pad"
                      editable={draft}
                      onChangeText={setQty}
                      onSubmitEditing={() => setAbsoluteQty()}
                    />
                    <TouchableOpacity
                      style={[
                        styles.subtleActionBtn,
                        (!draft || working === 'add') && styles.btnDisabled,
                      ]}
                      disabled={!draft || working === 'add'}
                      onPress={() => setAbsoluteQty()}>
                      {working === 'add' ? (
                        <ActivityIndicator size="small" color={Colors.primary} />
                      ) : (
                        <Text style={styles.subtleActionBtnText}>Set qty</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          ) : null}

          <View style={styles.field}>
            <View style={styles.fieldHeader}>
              <Text style={styles.fieldLabel}>Counted items</Text>
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>
                  {countedLines.length} {countedLines.length === 1 ? 'line' : 'lines'}
                </Text>
              </View>
            </View>

            {countedLines.length ? (
              countedLines.map((line, index) => {
                const { hasSystem, systemQty, comparedQty, diff, snap } =
                  lineVariance(line);
                const hasVariance =
                  hasSystem && diff != null && Math.abs(diff) > 0.0001;
                return (
                  <View
                    key={line.id}
                    style={[
                      styles.countedRow,
                      hasVariance && styles.countedRowVariance,
                    ]}>
                    <View style={styles.countedRowHeader}>
                      <Text style={styles.countedMain}>
                        #{index + 1} · {line.bin_code}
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
                            <Text style={styles.removeText}>Remove</Text>
                          )}
                        </TouchableOpacity>
                      ) : null}
                    </View>

                    <Text style={styles.countedMatCode}>{line.material_code}</Text>
                    {line.material_name ? (
                      <Text style={styles.countedMatName} numberOfLines={1}>
                        {line.material_name}
                      </Text>
                    ) : null}
                    {line.serial_number ? (
                      <View style={styles.serialChipInline}>
                        <Text style={styles.serialChipInlineText}>
                          SR #{line.serial_number}
                        </Text>
                      </View>
                    ) : null}

                    <View style={styles.qtyGrid}>
                      <View style={styles.qtyGridCol}>
                        <Text style={styles.qtyLabel}>System</Text>
                        <Text style={styles.qtyVal}>
                          {hasSystem
                            ? `${formatQty(systemQty)} ${line.uom || snap?.uom || ''}`
                            : '—'}
                        </Text>
                      </View>
                      <View style={styles.qtyGridCol}>
                        <Text style={styles.qtyLabel}>Counted</Text>
                        <Text style={styles.qtyValBold}>
                          {formatQty(comparedQty)} {line.uom}
                        </Text>
                      </View>
                      <View style={styles.qtyGridCol}>
                        <Text style={styles.qtyLabel}>Diff</Text>
                        <Text
                          style={[
                            styles.qtyValBold,
                            hasVariance ? styles.diffBad : styles.diffOk,
                          ]}>
                          {hasSystem
                            ? hasVariance
                              ? formatDiff(diff)
                              : '✓ 0'
                            : '—'}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })
            ) : (
              <View style={styles.emptyLinesBox}>
                <Text style={styles.emptyLines}>
                  No items counted yet. Scan materials above to count.
                </Text>
              </View>
            )}
          </View>

          {countedLines.length > 0 ? (
            <View style={styles.field}>
              <View style={styles.fieldHeader}>
                <Text style={styles.fieldLabel}>Count summary</Text>
              </View>
              <View style={styles.summaryGrid}>
                <View style={styles.summaryCol}>
                  <Text style={styles.summaryLabel}>Active bin</Text>
                  <Text style={styles.summaryValue}>{activeBinCode || '—'}</Text>
                </View>
                <View style={styles.summaryCol}>
                  <Text style={styles.summaryLabel}>Lines</Text>
                  <Text style={styles.summaryValue}>{countedLines.length}</Text>
                </View>
                <View style={styles.summaryCol}>
                  <Text style={styles.summaryLabel}>Variances</Text>
                  <Text style={styles.summaryValue}>{varianceCount}</Text>
                </View>
              </View>
            </View>
          ) : null}

          <TouchableOpacity
            style={[
              styles.completeBtn,
              (!draft || working === 'complete') && styles.btnDisabled,
            ]}
            disabled={!draft || working === 'complete'}
            activeOpacity={0.8}
            onPress={() => completeCount()}>
            {working === 'complete' ? (
              <ActivityIndicator size="small" color={Colors.white} />
            ) : (
              <Text style={styles.completeBtnText}>Complete count</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {scannerTarget ? (
        <BarcodeScannerModal
          visible
          title={scannerTarget === 'serial' ? 'Scan Serial' : 'Scan Material'}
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
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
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
  summaryTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  docBadge: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  docBadgeLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
    backgroundColor: '#E3F2FD',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radius.sm,
    overflow: 'hidden',
    letterSpacing: 0,
  },
  docBadgeValue: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: 0,
  },
  warehouseBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.round,
  },
  warehouseText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.round,
  },
  statusDraft: {
    backgroundColor: '#FEF3C7',
  },
  statusCompleted: {
    backgroundColor: '#DCFCE7',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0,
  },
  statusTextDraft: {
    color: '#92400E',
  },
  statusTextCompleted: {
    color: '#15803D',
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 10,
    gap: 8,
    borderWidth: 1,
  },
  feedbackSuccess: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  feedbackError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  feedbackIcon: {
    fontSize: 13,
    fontWeight: '800',
  },
  feedbackText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0,
  },
  feedbackTextSuccess: {
    color: '#15803D',
  },
  feedbackTextError: {
    color: '#DC2626',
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
  noMarginField: {
    marginBottom: 0,
  },
  helperText: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
  binSpinner: {
    marginRight: 6,
  },
  subtleResolveBtn: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginRight: 4,
  },
  subtleResolveBtnText: {
    color: Colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  inlineVerifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 3,
  },
  inlineVerifiedInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  inlineSuccessCheck: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.success,
  },
  inlineSuccessDetail: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#15803D',
  },
  clearLinkText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.danger,
  },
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

  // 4. Materials in Bin (SubSection)
  subSection: {
    marginTop: 8,
  },
  subSectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 6,
    letterSpacing: 0,
  },
  materialsList: {
    gap: 4,
  },
  materialRow: {
    backgroundColor: '#FAFBFC',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  materialRowSelected: {
    backgroundColor: '#EFF6FF',
    borderColor: '#93C5FD',
  },
  materialRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  matCode: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.text,
  },
  serialBadge: {
    backgroundColor: '#EDE9FE',
    borderRadius: Radius.sm,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  serialBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#6D28D9',
    textTransform: 'uppercase',
  },
  matName: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  matMeta: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
    marginTop: 1,
  },
  emptyStockBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    padding: 8,
    marginTop: 4,
    alignItems: 'center',
  },
  emptyStockText: {
    fontSize: 11,
    color: Colors.textSecondary,
    textAlign: 'center',
  },

  // 5. Selected Material
  selectedMaterialInfo: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginBottom: 4,
  },
  selectedMatCode: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
  },
  selectedMatName: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  qtyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  qtyInput: {
    height: 42,
    fontWeight: '400',
    fontSize: 13,
    textAlign: 'left',
  },
  subtleActionBtn: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
  subtleActionBtnText: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '700',
  },
  pendingSerialsWrap: {
    marginTop: 6,
    gap: 4,
  },
  pendingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pendingLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 2,
  },
  serialChip: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: Radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  serialChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },

  // 6. Counted Items
  countBadge: {
    backgroundColor: '#F1F5F9',
    borderRadius: Radius.round,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  countBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  countedRow: {
    backgroundColor: '#FAFBFC',
    borderColor: Colors.border,
    borderWidth: 1,
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 6,
    marginBottom: 4,
  },
  countedRowVariance: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  countedRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  countedMain: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  removeText: {
    fontSize: 11,
    color: Colors.danger,
    fontWeight: '700',
  },
  countedMatCode: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.text,
    marginTop: 1,
  },
  countedMatName: {
    fontSize: 10,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  serialChipInline: {
    alignSelf: 'flex-start',
    backgroundColor: '#EDE9FE',
    borderRadius: Radius.sm,
    paddingHorizontal: 4,
    paddingVertical: 1,
    marginTop: 2,
  },
  serialChipInlineText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#6D28D9',
  },
  qtyGrid: {
    flexDirection: 'row',
    marginTop: 4,
    paddingTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  qtyGridCol: {
    flex: 1,
  },
  qtyLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
  qtyVal: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.text,
    marginTop: 1,
  },
  qtyValBold: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.text,
    marginTop: 1,
  },
  diffBad: {
    color: '#D97706',
    fontWeight: '800',
  },
  diffOk: {
    color: Colors.success,
    fontWeight: '800',
  },
  emptyLinesBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    padding: 10,
    alignItems: 'center',
  },
  emptyLines: {
    fontSize: 11,
    color: Colors.textSecondary,
    textAlign: 'center',
  },

  // 7. Count Summary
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
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
  summaryValue: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.text,
    marginTop: 1,
  },

  completeBtn: {
    marginTop: 10,
    backgroundColor: Colors.primary,
    borderRadius: Radius.sm,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeBtnText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0,
  },
  btnDisabled: {
    backgroundColor: '#E5E7EB',
  },
});
