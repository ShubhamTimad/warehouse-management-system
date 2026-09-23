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
import { Colors, Radius, Shadows, Spacing } from '../../constants';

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

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}>
      {/* 1. SESSION INFO CARD */}
      <View style={styles.card}>
        <View style={styles.sessionHeaderRow}>
          <View style={styles.sessionMetaCol}>
            <Text style={styles.sessionMetaLabel}>Session</Text>
            <Text style={styles.sessionNo}>{operation?.session_no || '—'}</Text>
          </View>
          <View
            style={[
              styles.statusBadge,
              draft ? styles.statusDraft : styles.statusCompleted,
            ]}>
            <Text
              style={[
                styles.statusText,
                draft ? styles.statusTextDraft : styles.statusTextCompleted,
              ]}>
              {draft ? 'Draft' : 'Completed'}
            </Text>
          </View>
        </View>

        {warehouseCode ? (
          <View style={styles.sessionSubRow}>
            <Text style={styles.sessionSubLabel}>Warehouse</Text>
            <Text style={styles.sessionSubValue}>{warehouseCode}</Text>
          </View>
        ) : null}
      </View>

      {/* 2. FEEDBACK BANNER (Compact ✓ or !) */}
      {feedback ? (
        <View
          style={[
            styles.feedbackBox,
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

      {/* 3. PHYSICAL BIN SECTION */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Physical Bin</Text>
        <Text style={styles.sectionDesc}>
          Scan the physical origin bin to begin counting.
        </Text>

        <RfidTextField
          value={binCode}
          onChangeText={onBinChange}
          placeholder="Scan bin RFID..."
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
          <View style={styles.activeBinBanner}>
            <View style={styles.activeBinInfo}>
              <View style={styles.activeBinTagRow}>
                <Text style={styles.activeBinCheck}>✓</Text>
                <Text style={styles.activeBinTag}>Active Bin</Text>
              </View>
              <Text style={styles.activeBinCode}>{activeBinCode}</Text>
            </View>
            <TouchableOpacity
              style={styles.clearBtn}
              onPress={clearBin}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.clearBtnText}>Clear</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>

      {/* 4. COUNT MATERIAL SECTION */}
      <View style={[styles.card, !activeBinCode && styles.cardDisabled]}>
        <Text style={styles.sectionTitle}>Count Material</Text>
        <Text style={styles.sectionDesc}>
          Scan material, batch, SU, or serial.
        </Text>

        <View style={styles.inputWithScannerRow}>
          <TextInput
            style={[styles.textInput, !activeBinCode && styles.disabledInput]}
            value={materialInput}
            autoCapitalize="characters"
            editable={Boolean(activeBinCode) && draft}
            placeholder={
              activeBinCode
                ? 'Scan or enter material / serial...'
                : 'Scan a physical bin first.'
            }
            placeholderTextColor={Colors.placeholder}
            onChangeText={onMaterialInputChange}
            onSubmitEditing={() => resolveMaterial(materialInput)}
          />
          <CameraScanButton
            disabled={!activeBinCode || !draft}
            onPress={() => setScannerTarget('material')}
          />
        </View>

        {!activeBinCode ? (
          <Text style={styles.helperNotice}>Scan a physical bin first.</Text>
        ) : null}

        {/* Materials in Bin List */}
        {binMaterials.length ? (
          <View style={styles.materialsBox}>
            <Text style={styles.materialsBoxTitle}>
              Materials in Bin ({binMaterials.length})
            </Text>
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
                    <Text style={styles.matName}>{mat.material_name}</Text>
                  ) : null}
                  <Text style={styles.matMeta}>
                    System Stock: {formatQty(mat.available_qty)} {mat.uom}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ) : activeBinCode ? (
          <View style={styles.emptyHintBox}>
            <Text style={styles.emptyHintText}>
              No system stock in this bin — scan materials or serials to count.
            </Text>
          </View>
        ) : null}
      </View>

      {/* 5. SELECTED MATERIAL SECTION */}
      {selectedMaterial ? (
        <View style={styles.card}>
          <View style={styles.selectedHeaderRow}>
            <Text style={styles.sectionTitle}>Selected Material</Text>
            <TouchableOpacity
              onPress={handleClearScans}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.clearScansText}>Clear Selection</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.selectedMaterialInfo}>
            <Text style={styles.selectedMatCode}>
              {selectedMaterial.material_code}
            </Text>
            {selectedMaterial.material_name ? (
              <Text style={styles.selectedMatName}>
                {selectedMaterial.material_name}
              </Text>
            ) : null}
          </View>

          {selectedMaterial.is_serial_managed ? (
            <View style={styles.serialSection}>
              <Text style={styles.fieldLabel}>Serial Numbers</Text>
              <View style={styles.inputWithScannerRow}>
                <TextInput
                  style={styles.textInput}
                  value={serialInput}
                  autoCapitalize="characters"
                  editable={draft}
                  placeholder="Scan or enter serial..."
                  placeholderTextColor={Colors.placeholder}
                  onChangeText={onSerialInputChange}
                  onSubmitEditing={() => addPendingSerial(serialInput)}
                />
                <CameraScanButton
                  disabled={!draft}
                  onPress={() => setScannerTarget('serial')}
                />
              </View>

              {pendingSerials.length > 0 ? (
                <View style={styles.pendingSerialsBox}>
                  <View style={styles.pendingHeaderRow}>
                    <Text style={styles.pendingLabel}>
                      Pending Serials ({pendingSerials.length})
                    </Text>
                    <TouchableOpacity
                      onPress={() => flushPendingSerials()}
                      disabled={!draft || working === 'add'}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      {working === 'add' ? (
                        <ActivityIndicator
                          size="small"
                          color={Colors.primary}
                        />
                      ) : (
                        <Text style={styles.flushActionText}>
                          Add to Counted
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
            <View style={styles.qtySection}>
              <Text style={styles.fieldLabel}>Counted Quantity</Text>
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
                    styles.subtleUpdateBtn,
                    (!draft || working === 'add') && styles.btnDisabled,
                  ]}
                  disabled={!draft || working === 'add'}
                  onPress={() => setAbsoluteQty()}>
                  {working === 'add' ? (
                    <ActivityIndicator size="small" color={Colors.primary} />
                  ) : (
                    <Text style={styles.subtleUpdateBtnText}>Set Qty</Text>
                  )}
                </TouchableOpacity>
              </View>
              <Text style={styles.helperNotice}>Adjust counted quantity</Text>
            </View>
          )}
        </View>
      ) : null}

      {/* 6. COUNTED ITEMS LIST */}
      <View style={styles.card}>
        <View style={styles.countedHeaderRow}>
          <Text style={styles.sectionTitle}>Counted Items</Text>
          <View style={styles.linesBadge}>
            <Text style={styles.linesBadgeText}>
              {(operation?.lines || []).length} line(s)
            </Text>
          </View>
        </View>

        {(operation?.lines || []).length ? (
          (operation?.lines || []).map((line, index) => {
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
                        <ActivityIndicator size="small" color={Colors.danger} />
                      ) : (
                        <Text style={styles.removeText}>Remove</Text>
                      )}
                    </TouchableOpacity>
                  ) : null}
                </View>

                <Text style={styles.countedMatCode}>{line.material_code}</Text>
                {line.material_name ? (
                  <Text style={styles.countedMatName}>{line.material_name}</Text>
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

      {/* 7. COMPLETE COUNT (Single prominent bottom action) */}
      <View style={styles.bottomContainer}>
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
            <Text style={styles.completeBtnText}>COMPLETE COUNT</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Barcode Scanner Modal */}
      {scannerTarget ? (
        <BarcodeScannerModal
          visible
          title={
            scannerTarget === 'serial'
              ? 'Scan Serial'
              : 'Scan Material'
          }
          onClose={() => setScannerTarget(null)}
          onScan={handleScannerResult}
        />
      ) : null}
    </ScrollView>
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
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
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
  cardDisabled: {
    opacity: 0.65,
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

  // Session Card
  sessionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sessionMetaCol: {
    flex: 1,
  },
  sessionMetaLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sessionNo: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
    marginTop: 2,
  },
  sessionSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    gap: 8,
  },
  sessionSubLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  sessionSubValue: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
  },

  // Status Badge
  statusBadge: {
    borderRadius: Radius.round,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusDraft: {
    backgroundColor: '#EFF6FF',
  },
  statusCompleted: {
    backgroundColor: '#DCFCE7',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusTextDraft: {
    color: Colors.primary,
  },
  statusTextCompleted: {
    color: Colors.success,
  },

  // Feedback Banner
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: Spacing.md,
    gap: 8,
  },
  feedbackError: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  feedbackSuccess: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  feedbackIcon: {
    fontSize: 14,
    fontWeight: '800',
  },
  feedbackText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  feedbackTextError: {
    color: Colors.danger,
  },
  feedbackTextSuccess: {
    color: Colors.success,
  },

  // Physical Bin
  binSpinner: {
    marginLeft: 6,
  },
  subtleResolveBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  subtleResolveBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  activeBinBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: Radius.md,
    padding: 10,
    marginTop: 8,
  },
  activeBinInfo: {
    flex: 1,
  },
  activeBinTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  activeBinCheck: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.success,
  },
  activeBinTag: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.success,
  },
  activeBinCode: {
    fontSize: 16,
    fontWeight: '800',
    color: '#14532D',
    marginTop: 2,
  },
  clearBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  clearBtnText: {
    color: Colors.danger,
    fontWeight: '700',
    fontSize: 13,
  },

  // Input with Scanner Row
  inputWithScannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    height: 46,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.white,
    paddingHorizontal: 12,
    fontSize: 14,
    color: Colors.text,
  },
  disabledInput: {
    backgroundColor: '#F8FAFC',
    borderColor: Colors.border,
    color: Colors.placeholder,
  },
  helperNotice: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 6,
  },

  // Materials in Bin
  materialsBox: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  materialsBoxTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  materialRow: {
    backgroundColor: '#FAFBFC',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 10,
    marginBottom: 8,
  },
  materialRowSelected: {
    borderColor: Colors.primary,
    backgroundColor: '#EFF6FF',
  },
  materialRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  matCode: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.text,
  },
  serialBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radius.sm,
  },
  serialBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#92400E',
  },
  matName: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  matMeta: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 3,
    fontWeight: '600',
  },
  emptyHintBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 12,
    marginTop: 10,
    alignItems: 'center',
  },
  emptyHintText: {
    color: Colors.textSecondary,
    fontSize: 12,
    textAlign: 'center',
  },

  // Selected Material
  selectedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  clearScansText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  selectedMaterialInfo: {
    marginBottom: 10,
  },
  selectedMatCode: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.text,
  },
  selectedMatName: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  serialSection: {
    marginTop: 4,
  },
  pendingSerialsBox: {
    marginTop: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: Radius.md,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pendingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  pendingLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  flushActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  serialChip: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: Radius.round,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  serialChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  qtySection: {
    marginTop: 4,
  },
  qtyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  qtyInput: {
    fontWeight: '700',
  },
  subtleUpdateBtn: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: Radius.md,
    height: 46,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtleUpdateBtnText: {
    color: Colors.primary,
    fontWeight: '700',
    fontSize: 13,
  },

  // Counted Items
  countedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  linesBadge: {
    backgroundColor: '#F1F5F9',
    borderRadius: Radius.round,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  linesBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  countedRow: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 10,
    marginBottom: 8,
    backgroundColor: '#FAFBFC',
  },
  countedRowVariance: {
    borderColor: '#FECACA',
    backgroundColor: '#FFF1F2',
  },
  countedRowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  countedMain: {
    fontWeight: '700',
    color: Colors.text,
    fontSize: 13,
  },
  removeText: {
    color: Colors.danger,
    fontWeight: '700',
    fontSize: 12,
  },
  countedMatCode: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.text,
    marginTop: 3,
  },
  countedMatName: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  serialChipInline: {
    backgroundColor: '#FEF3C7',
    alignSelf: 'flex-start',
    borderRadius: Radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginTop: 4,
  },
  serialChipInlineText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#92400E',
  },
  qtyGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  qtyGridCol: {
    alignItems: 'center',
  },
  qtyLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
  },
  qtyVal: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 2,
  },
  qtyValBold: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.text,
    marginTop: 2,
  },
  diffBad: {
    color: Colors.danger,
  },
  diffOk: {
    color: Colors.success,
  },
  emptyLinesBox: {
    paddingVertical: 14,
    alignItems: 'center',
  },
  emptyLines: {
    color: Colors.placeholder,
    fontSize: 12,
    textAlign: 'center',
  },

  // Bottom Complete Count Action
  bottomContainer: {
    marginTop: 4,
    marginBottom: Spacing.lg,
  },
  completeBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.button,
  },
  completeBtnText: {
    color: Colors.white,
    fontWeight: '800',
    fontSize: 15,
    letterSpacing: 0.5,
  },
  btnDisabled: {
    opacity: 0.5,
  },
});
