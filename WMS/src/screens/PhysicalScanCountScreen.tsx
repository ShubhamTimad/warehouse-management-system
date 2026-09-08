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
import { useFocusEffect } from '@react-navigation/native';

import PhysicalScanService, {
  type BinMaterial,
  type PhysicalScanLine,
  type PhysicalScanSession,
} from '../api/physicalScanService';
import { BarcodeScannerModal } from '../components/BarcodeScannerModal';
import { CameraScanButton } from '../components/CameraScanButton';
import { RfidTextField } from '../components/RfidTextField';
import { useRfidMode } from '../hooks/useRfidMode';
import { useUserProfile } from '../hooks/useUserProfile';
import { parseScannedQrText } from '../utils/qr-scan-parser';

type SystemSnap = { qty: number; uom: string };
type ScannerTarget = 'bin' | 'material' | 'serial' | null;
type ActiveRfidTarget = 'bin' | 'material' | 'serial' | null;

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
  const { rfidEnabled } = useRfidMode();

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
  const [rfidBinInput, setRfidBinInput] = useState('');
  const [rfidMaterialInput, setRfidMaterialInput] = useState('');
  const [rfidSerialInput, setRfidSerialInput] = useState('');

  const draft = isDraftStatus(operation?.status);

  const getDefaultRfidTarget = useCallback((): ActiveRfidTarget => {
    if (!draft) {
      return null;
    }
    if (!activeBinCode) {
      return 'bin';
    }
    if (!selectedMaterial) {
      return 'material';
    }
    if (selectedMaterial.is_serial_managed) {
      return 'serial';
    }
    return null;
  }, [draft, activeBinCode, selectedMaterial]);

  const [activeRfidTarget, setActiveRfidTarget] = useState<ActiveRfidTarget>(
    getDefaultRfidTarget,
  );

  useFocusEffect(
    useCallback(() => {
      if (draft) {
        setActiveRfidTarget(getDefaultRfidTarget());
      }
      return () => {
        setActiveRfidTarget(null);
      };
    }, [draft, getDefaultRfidTarget]),
  );

  useEffect(() => {
    if (draft) {
      setActiveRfidTarget(getDefaultRfidTarget());
    }
  }, [draft, getDefaultRfidTarget]);

  const loadSession = useCallback(async () => {
    const detail = await PhysicalScanService.getSession(sessionId);
    setOperation(detail);
    return detail;
  }, [sessionId]);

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
    setRfidBinInput('');
    setRfidMaterialInput('');
    setRfidSerialInput('');
    setActiveRfidTarget(draft ? 'bin' : null);
  };

  const clearBin = () => {
    resetScanInputs();
  };

  const resolveBin = async (raw: string) => {
    const clean = parseScannedQrText(raw || binCode || rfidBinInput, 'BIN');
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
      setActiveRfidTarget('material');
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
    const clean = parseScannedQrText(
      raw || materialInput || rfidMaterialInput,
      'MATERIAL',
    ).toUpperCase();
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
      setActiveRfidTarget('material');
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
        setActiveRfidTarget('serial');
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
        setActiveRfidTarget('serial');
        setFeedback({
          type: 'success',
          text: `${material.material_code} is serial-managed. Scan SR Nos next.`,
        });
        return;
      }

      setActiveRfidTarget('material');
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
    const clean = parseScannedQrText(
      raw || serialInput || rfidSerialInput,
      'SERIAL',
    ).toUpperCase();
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
    setRfidSerialInput('');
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
    if (target === 'bin') {
      void resolveBin(value);
    } else if (target === 'material') {
      void resolveMaterial(value);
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

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#1976D2" />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Session Header Card */}
      <View style={styles.headerCard}>
        <View style={styles.headerTop}>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.sessionNo}>{operation?.session_no || '—'}</Text>
            {warehouseCode ? (
              <Text style={styles.warehouseSubtext}>
                Warehouse: {warehouseCode}
              </Text>
            ) : null}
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
      </View>

      {/* Feedback Banner */}
      {feedback ? (
        <View
          style={[
            styles.feedbackBox,
            feedback.type === 'error'
              ? styles.feedbackError
              : styles.feedbackSuccess,
          ]}>
          <Text
            style={
              feedback.type === 'error'
                ? styles.feedbackTextError
                : styles.feedbackTextSuccess
            }>
            {feedback.type === 'error' ? '⚠️  ' : '✓  '}
            {feedback.text}
          </Text>
        </View>
      ) : null}

      {/* STEP 1: SCAN PHYSICAL BIN */}
      <View style={styles.card}>
        <View style={styles.stepHeader}>
          <View style={styles.stepBadge}>
            <Text style={styles.stepBadgeText}>1</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.stepTitle}>Scan Physical Bin</Text>
            <Text style={styles.stepSubtitle}>
              Scan the physical origin bin to begin counting
            </Text>
          </View>
          {activeBinCode ? (
            <TouchableOpacity style={styles.clearBtn} onPress={clearBin}>
              <Text style={styles.clearBtnText}>Clear</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <Text style={styles.fieldLabel}>Origin Bin *</Text>

        {activeBinCode ? (
          <View style={styles.activeBinBanner}>
            <View style={styles.activeBinInfo}>
              <Text style={styles.activeBinLabel}>ACTIVE BIN</Text>
              <Text style={styles.activeBinCode}>{activeBinCode}</Text>
            </View>
            <View style={styles.activeBinBadge}>
              <Text style={styles.activeBinBadgeText}>Validated</Text>
            </View>
          </View>
        ) : null}

        <View style={styles.scanSection}>
          {rfidEnabled ? (
            <>
              <RfidTextField
                value={rfidBinInput}
                onChangeText={setRfidBinInput}
                placeholder="Scan bin RFID..."
                editable={draft && !activeBinCode}
                active={
                  activeRfidTarget === 'bin' &&
                  draft &&
                  !activeBinCode
                }
                validated={Boolean(activeBinCode)}
                onFocus={() => {
                  if (draft && !activeBinCode) {
                    setActiveRfidTarget('bin');
                  }
                }}
              />
              <TouchableOpacity
                style={[
                  styles.validateBtn,
                  (!draft || working === 'bin') && styles.btnDisabled,
                ]}
                disabled={!draft || working === 'bin'}
                onPress={() => void resolveBin(rfidBinInput)}>
                {working === 'bin' ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <Text style={styles.validateBtnText}>Validate Bin RFID</Text>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <>
              <View style={styles.scanRow}>
                <TextInput
                  style={styles.inputFlex}
                  value={binCode}
                  autoCapitalize="characters"
                  editable={draft}
                  placeholder="Scan or type bin..."
                  placeholderTextColor="#94A3B8"
                  onChangeText={setBinCode}
                  onSubmitEditing={() => void resolveBin(binCode)}
                />
                <CameraScanButton
                  disabled={!draft}
                  onPress={() => setScannerTarget('bin')}
                />
              </View>
              <TouchableOpacity
                style={[
                  styles.validateBtn,
                  (!draft || working === 'bin') && styles.btnDisabled,
                ]}
                disabled={!draft || working === 'bin'}
                onPress={() => void resolveBin(binCode)}>
                {working === 'bin' ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <Text style={styles.validateBtnText}>Validate Bin</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>

      {/* STEP 2: COUNT MATERIALS */}
      <View style={[styles.card, !activeBinCode && styles.cardDisabled]}>
        <View style={styles.stepHeader}>
          <View
            style={[
              styles.stepBadge,
              activeBinCode ? styles.stepBadgeActive : styles.stepBadgeInactive,
            ]}>
            <Text style={styles.stepBadgeText}>2</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.stepTitle}>Count Materials</Text>
            <Text style={styles.stepSubtitle}>
              Scan material, batch, SU, or serial to count
            </Text>
          </View>
        </View>

        <Text style={styles.fieldLabel}>Scan Material / Serial *</Text>
        {rfidEnabled ? (
          <>
            <RfidTextField
              value={rfidMaterialInput}
              onChangeText={setRfidMaterialInput}
              placeholder={
                activeBinCode ? 'Scan material RFID...' : 'SCAN BIN FIRST'
              }
              editable={Boolean(activeBinCode) && draft}
              active={
                activeRfidTarget === 'material' &&
                Boolean(activeBinCode) &&
                draft
              }
              onFocus={() => {
                if (activeBinCode && draft) {
                  setActiveRfidTarget('material');
                }
              }}
            />
            <TouchableOpacity
              style={[
                styles.validateBtn,
                (!activeBinCode || !draft || working === 'material') &&
                styles.btnDisabled,
              ]}
              disabled={!activeBinCode || !draft || working === 'material'}
              onPress={() => void resolveMaterial(rfidMaterialInput)}>
              {working === 'material' ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.validateBtnText}>Validate Material RFID</Text>
              )}
            </TouchableOpacity>
          </>
        ) : (
          <View style={styles.scanRow}>
            <TextInput
              style={styles.inputFlex}
              value={materialInput}
              autoCapitalize="characters"
              editable={Boolean(activeBinCode) && draft}
              placeholder={
                activeBinCode
                  ? 'Scan or enter material / serial...'
                  : 'SCAN BIN FIRST'
              }
              placeholderTextColor="#94A3B8"
              onChangeText={setMaterialInput}
              onSubmitEditing={() => void resolveMaterial(materialInput)}
            />
            <CameraScanButton
              disabled={!activeBinCode || !draft}
              onPress={() => setScannerTarget('material')}
            />
          </View>
        )}

        {/* Bin Materials List */}
        {binMaterials.length ? (
          <View style={styles.materialsBox}>
            <Text style={styles.materialsBoxTitle}>
              Materials in Bin ({binMaterials.length})
            </Text>
            {binMaterials.map(mat => (
              <View key={mat.material_code} style={styles.materialCard}>
                <View style={{ flex: 1 }}>
                  <View style={styles.materialHeaderRow}>
                    <Text style={styles.matCode}>{mat.material_code}</Text>
                    {mat.is_serial_managed ? (
                      <View style={styles.serialBadge}>
                        <Text style={styles.serialBadgeText}>Serial</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.matName}>{mat.material_name}</Text>
                  <Text style={styles.meta}>
                    System Stock: {formatQty(mat.available_qty)} {mat.uom}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.countBtn}
                  disabled={!draft}
                  onPress={() => {
                    setSelectedMaterial(mat);
                    ensureSystemQty(
                      activeBinCode,
                      mat.material_code,
                      mat.available_qty,
                      mat.uom,
                    );
                    if (mat.is_serial_managed) {
                      setActiveRfidTarget('serial');
                      setFeedback({
                        type: 'success',
                        text: `${mat.material_code} selected. Scan SR Nos.`,
                      });
                    } else {
                      setActiveRfidTarget('material');
                      void bumpBatchCountByScan(mat, 1);
                    }
                  }}>
                  <Text style={styles.countBtnText}>Count</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.emptyHintBox}>
            <Text style={styles.emptyHintText}>
              {activeBinCode
                ? 'No system stock in this bin — scan materials or serials to count.'
                : 'Scan a physical bin to see materials.'}
            </Text>
          </View>
        )}

        {/* Selected Material Active Section */}
        {selectedMaterial ? (
          <View style={styles.selectedBox}>
            <View style={styles.selectedHeader}>
              <Text style={styles.selectedTag}>ACTIVE ITEM</Text>
              <Text style={styles.selectedMatCode}>
                {selectedMaterial.material_code}
              </Text>
              <Text style={styles.selectedMatName}>
                {selectedMaterial.material_name}
              </Text>
            </View>

            {selectedMaterial.is_serial_managed ? (
              <View style={styles.serialSection}>
                <Text style={styles.fieldLabel}>Scan Serial Numbers</Text>
                {rfidEnabled ? (
                  <RfidTextField
                    value={rfidSerialInput}
                    onChangeText={setRfidSerialInput}
                    placeholder="Scan serial RFID..."
                    editable={draft}
                    active={
                      activeRfidTarget === 'serial' &&
                      Boolean(activeBinCode) &&
                      Boolean(selectedMaterial?.is_serial_managed) &&
                      draft
                    }
                    onFocus={() => {
                      if (
                        activeBinCode &&
                        selectedMaterial?.is_serial_managed &&
                        draft
                      ) {
                        setActiveRfidTarget('serial');
                      }
                    }}
                    right={
                      <TouchableOpacity
                        style={[
                          styles.validateBtn,
                          (!draft || !rfidSerialInput.trim()) &&
                            styles.btnDisabled,
                        ]}
                        disabled={!draft || !rfidSerialInput.trim()}
                        onPress={() => addPendingSerial(rfidSerialInput)}>
                        <Text style={styles.validateBtnText}>Add Serial</Text>
                      </TouchableOpacity>
                    }
                  />
                ) : (
                  <View style={styles.scanRow}>
                    <TextInput
                      style={styles.inputFlex}
                      value={serialInput}
                      autoCapitalize="characters"
                      editable={draft}
                      placeholder="Scan or type serial..."
                      placeholderTextColor="#94A3B8"
                      onChangeText={setSerialInput}
                      onSubmitEditing={() => addPendingSerial(serialInput)}
                    />
                    <CameraScanButton
                      disabled={!draft}
                      onPress={() => setScannerTarget('serial')}
                    />
                  </View>
                )}
                {pendingSerials.length > 0 ? (
                  <View style={styles.serialChipsContainer}>
                    <Text style={styles.pendingSerialLabel}>
                      Pending Serials ({pendingSerials.length}):
                    </Text>
                    <View style={styles.chipRow}>
                      {pendingSerials.map(sn => (
                        <View key={sn} style={styles.serialChip}>
                          <Text style={styles.serialChipText}>SN: {sn}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}
              </View>
            ) : (
              <View style={styles.qtySection}>
                <Text style={styles.fieldLabel}>Quantity (Set Absolute)</Text>
                <TextInput
                  style={styles.input}
                  value={qty}
                  keyboardType="decimal-pad"
                  editable={draft}
                  onChangeText={setQty}
                />
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.primaryBtn,
                (!draft || Boolean(working)) && styles.btnDisabled,
              ]}
              disabled={!draft || Boolean(working)}
              onPress={() => void setAbsoluteQty()}>
              {working === 'add' ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.primaryBtnText}>Add to Counted List</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Footer Actions Hierarchy */}
        <View style={styles.footerActionsContainer}>
          <TouchableOpacity
            style={[
              styles.completeBtn,
              (!draft || working === 'complete') && styles.btnDisabled,
            ]}
            disabled={!draft || working === 'complete'}
            onPress={() => void completeCount()}>
            {working === 'complete' ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <Text style={styles.completeBtnText}>✓ Complete Count</Text>
            )}
          </TouchableOpacity>

          <View style={styles.secondaryActionsRow}>
            <TouchableOpacity
              style={styles.outlineBtnFlex}
              onPress={() => navigation.goBack()}>
              <Text style={styles.outlineBtnText}>Save Draft & Leave</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.subtleBtnFlex}
              onPress={() => {
                setSelectedMaterial(null);
                setMaterialInput('');
                setPendingSerials([]);
                setQty('1');
                setSerialInput('');
                setRfidMaterialInput('');
                setRfidSerialInput('');
                if (draft && activeBinCode) {
                  setActiveRfidTarget('material');
                }
              }}>
              <Text style={styles.subtleBtnText}>Clear Scans</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* COUNTED ITEMS LIST */}
      <View style={styles.card}>
        <View style={styles.countedHeaderRow}>
          <Text style={styles.cardSectionTitle}>Counted Items</Text>
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>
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
                    #{index + 1} · Bin {line.bin_code}
                  </Text>
                  {draft ? (
                    <TouchableOpacity
                      onPress={() => void removeLine(line)}
                      disabled={working === `remove-${line.id}`}>
                      {working === `remove-${line.id}` ? (
                        <ActivityIndicator size="small" color="#EF4444" />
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
                        hasVariance && styles.diffBad,
                        !hasVariance && styles.diffOk,
                      ]}>
                      {hasSystem ? formatDiff(diff) : '—'}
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

      {scannerTarget && !rfidEnabled ? (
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 14,
    backgroundColor: '#F5F6FA',
    flexGrow: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F6FA',
  },
  headerCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'flex-start',
  },
  sessionNo: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  warehouseSubtext: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 2,
  },
  statusBadge: {
    borderRadius: 999,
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
    color: '#1D4ED8',
  },
  statusTextCompleted: {
    color: '#15803D',
  },
  feedbackBox: {
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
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
  feedbackTextError: {
    color: '#991B1B',
    fontSize: 13,
    fontWeight: '600',
  },
  feedbackTextSuccess: {
    color: '#166534',
    fontSize: 13,
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  cardDisabled: {
    opacity: 0.65,
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  stepBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1976D2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeActive: {
    backgroundColor: '#1976D2',
  },
  stepBadgeInactive: {
    backgroundColor: '#94A3B8',
  },
  stepBadgeText: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 13,
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  stepSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  clearBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  clearBtnText: {
    color: '#EF4444',
    fontWeight: '700',
    fontSize: 13,
  },
  fieldLabel: {
    marginTop: 8,
    marginBottom: 6,
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  activeBinBanner: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  activeBinInfo: {
    flex: 1,
  },
  activeBinLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#047857',
    letterSpacing: 0.5,
  },
  activeBinCode: {
    fontSize: 18,
    fontWeight: '800',
    color: '#065F46',
    marginTop: 2,
  },
  activeBinBadge: {
    backgroundColor: '#10B981',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  activeBinBadgeText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 11,
  },
  scanSection: {
    gap: 8,
    marginBottom: 8,
  },
  scanRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  inputFlex: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFF',
    fontSize: 14,
    color: '#0F172A',
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFF',
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 10,
  },
  validateBtn: {
    backgroundColor: '#1976D2',
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  validateBtnText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 14,
  },
  btnDisabled: {
    opacity: 0.5,
  },
  materialsBox: {
    marginTop: 12,
  },
  materialsBoxTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 8,
  },
  materialCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  materialHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  matCode: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  serialBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  serialBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#92400E',
  },
  matName: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
  },
  meta: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '600',
  },
  countBtn: {
    backgroundColor: '#1976D2',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  countBtnText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 12,
  },
  emptyHintBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 12,
    marginVertical: 8,
    alignItems: 'center',
  },
  emptyHintText: {
    color: '#64748B',
    fontSize: 13,
    textAlign: 'center',
  },
  selectedBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  selectedHeader: {
    marginBottom: 8,
  },
  selectedTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1D4ED8',
    letterSpacing: 0.5,
  },
  selectedMatCode: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1E3A8A',
    marginTop: 2,
  },
  selectedMatName: {
    fontSize: 12,
    color: '#3B82F6',
    marginTop: 1,
  },
  serialSection: {
    marginBottom: 10,
  },
  serialChipsContainer: {
    marginTop: 8,
  },
  pendingSerialLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 4,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  serialChip: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  serialChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  qtySection: {
    marginBottom: 4,
  },
  primaryBtn: {
    backgroundColor: '#1976D2',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 14,
  },
  footerActionsContainer: {
    marginTop: 16,
    gap: 10,
  },
  completeBtn: {
    backgroundColor: '#10B981',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeBtnText: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 15,
  },
  secondaryActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  outlineBtnFlex: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: 'center',
    backgroundColor: '#FFF',
  },
  outlineBtnText: {
    fontWeight: '700',
    color: '#334155',
    fontSize: 13,
  },
  subtleBtnFlex: {
    paddingHorizontal: 12,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtleBtnText: {
    fontWeight: '600',
    color: '#64748B',
    fontSize: 13,
  },
  countedHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardSectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  countBadge: {
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  countedRow: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 12,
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
    color: '#0F172A',
    fontSize: 13,
  },
  countedMatCode: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1E293B',
    marginTop: 4,
  },
  countedMatName: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  serialChipInline: {
    backgroundColor: '#FEF3C7',
    alignSelf: 'flex-start',
    borderRadius: 6,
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
    borderTopColor: '#F1F5F9',
  },
  qtyGridCol: {
    alignItems: 'center',
  },
  qtyLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  qtyVal: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    marginTop: 2,
  },
  qtyValBold: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  diffBad: {
    color: '#DC2626',
  },
  diffOk: {
    color: '#16A34A',
  },
  removeText: {
    color: '#DC2626',
    fontWeight: '700',
    fontSize: 12,
  },
  emptyLinesBox: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  emptyLines: {
    color: '#94A3B8',
    fontSize: 13,
  },
});
