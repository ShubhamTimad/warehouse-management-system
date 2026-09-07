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

import PhysicalScanService, {
  type BinMaterial,
  type PhysicalScanLine,
  type PhysicalScanSession,
} from '../api/physicalScanService';
import {BarcodeScannerModal} from '../components/BarcodeScannerModal';
import {CameraScanButton} from '../components/CameraScanButton';
import {RfidTextField} from '../components/RfidTextField';
import {useRfidMode} from '../hooks/useRfidMode';
import {useUserProfile} from '../hooks/useUserProfile';
import {parseScannedQrText} from '../utils/qr-scan-parser';

type SystemSnap = {qty: number; uom: string};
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

function formatDiff(diff: number | null) {
  if (diff == null || !Number.isFinite(diff) || Math.abs(diff) < 0.0001) {
    return '0';
  }
  const abs = formatQty(Math.abs(diff));
  return diff > 0 ? `+${abs}` : `-${abs}`;
}

export default function PhysicalScanCountScreen({navigation, route}: any) {
  const sessionId: string = route.params?.sessionId;
  const {profile} = useUserProfile();
  const warehouseCode = (profile.warehouse_code || '').trim().toUpperCase();
  const {rfidEnabled} = useRfidMode();

  const [operation, setOperation] = useState<PhysicalScanSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [storageLocations, setStorageLocations] = useState<any[]>([]);
  const [storageLocationCode, setStorageLocationCode] = useState('');
  const [bins, setBins] = useState<string[]>([]);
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

        let warehouseId: string | null = null;
        if (warehouseCode) {
          warehouseId = await PhysicalScanService.resolveWarehouseId(
            warehouseCode,
          );
        }
        const slocs = await PhysicalScanService.listStorageLocations(
          warehouseId,
        );
        setStorageLocations(slocs);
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
  }, [loadSession, warehouseCode]);

  useEffect(() => {
    if (!storageLocationCode || !warehouseCode) {
      setBins([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const quants = await PhysicalScanService.listQuants({
          warehouse_code: warehouseCode,
          storage_location_code: storageLocationCode,
          only_positive: true,
          limit: 500,
        });
        if (cancelled) {
          return;
        }
        const codes = Array.from(
          new Set(
            quants
              .map((q: any) =>
                String(q.bin_code || '')
                  .trim()
                  .toUpperCase(),
              )
              .filter(Boolean),
          ),
        ).sort();
        setBins(codes);
      } catch {
        if (!cancelled) {
          setBins([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [storageLocationCode, warehouseCode]);

  const slocOptions = useMemo(() => {
    const map = new Map<string, string>();
    storageLocations.forEach(sl => {
      const code = String(sl.storage_location_code || sl.code || '')
        .trim()
        .toUpperCase();
      if (!code) {
        return;
      }
      const name = sl.storage_location_name || sl.name || '';
      map.set(code, name ? `${code} (${name})` : code);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [storageLocations]);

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
      return {...prev, [key]: {qty: snapQty, uom}};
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
  };

  const clearLocationAndBin = () => {
    setStorageLocationCode('');
    resetScanInputs();
  };

  const resolveBin = async (raw: string) => {
    if (!storageLocationCode) {
      setFeedback({
        type: 'error',
        text: 'Select a storage location first.',
      });
      return;
    }
    const clean = parseScannedQrText(raw || binCode, 'BIN');
    if (!clean) {
      setFeedback({type: 'error', text: 'Scan or enter a bin code.'});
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

      const binSloc = String(quants[0]?.storage_location_code || '')
        .trim()
        .toUpperCase();
      if (binSloc && binSloc !== storageLocationCode) {
        setFeedback({
          type: 'error',
          text: `Bin ${clean} belongs to ${binSloc}, not selected SLoc ${storageLocationCode}.`,
        });
        return;
      }

      const materials = PhysicalScanService.aggregateBinMaterials(quants);
      setActiveBinCode(clean);
      setBinCode(clean);
      setBinMaterials(materials);
      setSystemQtyMap(prev => {
        const next = {...prev};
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
      setFeedback({type: 'error', text: 'Scan a bin first.'});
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
          ? {...fromBin, is_serial_managed: true}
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
      setFeedback({type: 'error', text: 'Scan or enter a serial number.'});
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
      setFeedback({type: 'error', text: `Serial ${clean} already pending.`});
      return;
    }
    setPendingSerials(prev => [...prev, clean]);
    setSerialInput('');
    setFeedback({type: 'success', text: `Serial ${clean} added.`});
  };

  const flushPendingSerials = async () => {
    if (!operation?.id || !activeBinCode || !selectedMaterial) {
      return;
    }
    if (!pendingSerials.length) {
      setFeedback({type: 'error', text: 'Add serials first.'});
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
      setFeedback({type: 'error', text: 'Select bin and material first.'});
      return;
    }
    if (selectedMaterial.is_serial_managed) {
      await flushPendingSerials();
      return;
    }
    const amount = Number(qty);
    if (!Number.isFinite(amount) || amount <= 0) {
      setFeedback({type: 'error', text: 'Enter a valid quantity.'});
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
        {text: 'OK', onPress: () => navigation.goBack()},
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
    return {hasSystem, systemQty, comparedQty, diff, snap};
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#1976D2" />
      </View>
    );
  }

  const draft = isDraftStatus(operation?.status);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerCard}>
        <View style={styles.headerTop}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={styles.backLink}>← Back</Text>
          </TouchableOpacity>
          <View
            style={[
              styles.statusBadge,
              draft ? styles.statusDraft : styles.statusCompleted,
            ]}>
            <Text style={styles.statusText}>
              {draft ? 'Draft' : 'Completed'}
            </Text>
          </View>
        </View>
        <Text style={styles.sessionNo}>{operation?.session_no || '—'}</Text>
        <Text style={styles.headerHint}>
          Draft count — select SLoc + Bin → count materials. Leave anytime;
          continue later from the list. No stock adjust.
        </Text>
      </View>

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
            {feedback.text}
          </Text>
        </View>
      ) : null}

      <View style={styles.card}>
        <View style={styles.stepHeader}>
          <View style={styles.stepBadge}>
            <Text style={styles.stepBadgeText}>1</Text>
          </View>
          <Text style={styles.stepTitle}>Scan Location</Text>
          {storageLocationCode || activeBinCode ? (
            <TouchableOpacity onPress={clearLocationAndBin}>
              <Text style={styles.linkText}>Clear</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <Text style={styles.label}>Origin Storage Location *</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.chipRow}>
            {slocOptions.map(([code, label]) => {
              const active = storageLocationCode === code;
              return (
                <TouchableOpacity
                  key={code}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => {
                    setStorageLocationCode(code);
                    resetScanInputs();
                  }}>
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        <Text style={styles.label}>Origin Bin *</Text>
        {bins.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.chipRow}>
              {bins.slice(0, 40).map(code => {
                const active = activeBinCode === code;
                return (
                  <TouchableOpacity
                    key={code}
                    style={[styles.chip, active && styles.chipActive]}
                    disabled={!storageLocationCode}
                    onPress={() => void resolveBin(code)}>
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipTextActive,
                      ]}>
                      {code}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        ) : (
          <Text style={styles.hint}>
            {storageLocationCode
              ? 'No stocked bins — scan/type an empty bin below.'
              : 'Select storage location first.'}
          </Text>
        )}

        <Text style={styles.label}>Scan / type bin code</Text>
        {rfidEnabled ? (
          <>
            <RfidTextField
              value={rfidBinInput}
              onChangeText={setRfidBinInput}
              placeholder={
                storageLocationCode
                  ? 'Scan bin RFID'
                  : 'SELECT STORAGE LOCATION FIRST'
              }
              editable={Boolean(storageLocationCode) && draft}
            />
            <TouchableOpacity
              style={[
                styles.secondaryBtn,
                (!storageLocationCode || !draft) && styles.btnDisabled,
              ]}
              disabled={!storageLocationCode || !draft || working === 'bin'}
              onPress={() => void resolveBin(rfidBinInput)}>
              <Text style={styles.secondaryBtnText}>
                {working === 'bin' ? 'Validating…' : 'Validate Bin RFID'}
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <View style={styles.scanRow}>
            <TextInput
              style={styles.inputFlex}
              value={binCode}
              autoCapitalize="characters"
              editable={Boolean(storageLocationCode) && draft}
              placeholder={
                storageLocationCode
                  ? 'Scan or type bin'
                  : 'SELECT STORAGE LOCATION FIRST'
              }
              onChangeText={setBinCode}
              onSubmitEditing={() => void resolveBin(binCode)}
            />
            <CameraScanButton
              disabled={!storageLocationCode || !draft}
              onPress={() => setScannerTarget('bin')}
            />
          </View>
        )}
        {!rfidEnabled ? (
          <TouchableOpacity
            style={[
              styles.secondaryBtn,
              (!storageLocationCode || !draft) && styles.btnDisabled,
            ]}
            disabled={!storageLocationCode || !draft || working === 'bin'}
            onPress={() => void resolveBin(binCode)}>
            <Text style={styles.secondaryBtnText}>
              {working === 'bin' ? 'Validating…' : 'Validate Bin'}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={[styles.card, !activeBinCode && styles.cardDisabled]}>
        <View style={styles.stepHeader}>
          <View style={styles.stepBadge}>
            <Text style={styles.stepBadgeText}>2</Text>
          </View>
          <Text style={styles.stepTitle}>Count Materials</Text>
        </View>

        <Text style={styles.label}>Active Bin</Text>
        <Text style={styles.activeBin}>{activeBinCode || '—'}</Text>

        <Text style={styles.label}>Scan Material / SR</Text>
        {rfidEnabled ? (
          <>
            <RfidTextField
              value={rfidMaterialInput}
              onChangeText={setRfidMaterialInput}
              placeholder={
                activeBinCode ? 'Scan material RFID' : 'SELECT BIN FIRST'
              }
              editable={Boolean(activeBinCode) && draft}
            />
            <TouchableOpacity
              style={[
                styles.secondaryBtn,
                (!activeBinCode || !draft) && styles.btnDisabled,
              ]}
              disabled={!activeBinCode || !draft || working === 'material'}
              onPress={() => void resolveMaterial(rfidMaterialInput)}>
              <Text style={styles.secondaryBtnText}>
                {working === 'material' ? 'Resolving…' : 'Validate Material RFID'}
              </Text>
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
                activeBinCode ? 'Scan or type material / SR' : 'SELECT BIN FIRST'
              }
              onChangeText={setMaterialInput}
              onSubmitEditing={() => void resolveMaterial(materialInput)}
            />
            <CameraScanButton
              disabled={!activeBinCode || !draft}
              onPress={() => setScannerTarget('material')}
            />
          </View>
        )}

        {binMaterials.length ? (
          <View style={styles.materialsBox}>
            <Text style={styles.subTitle}>Bin materials</Text>
            {binMaterials.map(mat => (
              <View key={mat.material_code} style={styles.materialRow}>
                <View style={{flex: 1}}>
                  <Text style={styles.matCode}>{mat.material_code}</Text>
                  <Text style={styles.matName}>{mat.material_name}</Text>
                  <Text style={styles.meta}>
                    System {formatQty(mat.available_qty)} {mat.uom}
                    {mat.is_serial_managed ? ' · Serial' : ''}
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
                      setFeedback({
                        type: 'success',
                        text: `${mat.material_code} selected. Scan SR Nos.`,
                      });
                    } else {
                      void bumpBatchCountByScan(mat, 1);
                    }
                  }}>
                  <Text style={styles.countBtnText}>Count</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.hint}>
            {activeBinCode
              ? 'No system stock in this bin — scan materials to count.'
              : 'Select origin SLoc and bin to see materials.'}
          </Text>
        )}

        {selectedMaterial ? (
          <View style={styles.selectedBox}>
            <Text style={styles.matCode}>{selectedMaterial.material_code}</Text>
            <Text style={styles.matName}>{selectedMaterial.material_name}</Text>
            {selectedMaterial.is_serial_managed ? (
              <>
                <Text style={styles.label}>Scan serials</Text>
                <View style={styles.scanRow}>
                  <TextInput
                    style={styles.inputFlex}
                    value={serialInput}
                    autoCapitalize="characters"
                    editable={draft}
                    placeholder="SN-XXXX"
                    onChangeText={setSerialInput}
                    onSubmitEditing={() => addPendingSerial(serialInput)}
                  />
                  <CameraScanButton
                    disabled={!draft}
                    onPress={() => setScannerTarget('serial')}
                  />
                </View>
                <View style={styles.chipRow}>
                  {pendingSerials.map(sn => (
                    <View key={sn} style={styles.serialChip}>
                      <Text style={styles.serialChipText}>{sn}</Text>
                    </View>
                  ))}
                </View>
              </>
            ) : (
              <>
                <Text style={styles.label}>Quantity (set absolute)</Text>
                <TextInput
                  style={styles.input}
                  value={qty}
                  keyboardType="decimal-pad"
                  editable={draft}
                  onChangeText={setQty}
                />
              </>
            )}
            <TouchableOpacity
              style={styles.primaryBtn}
              disabled={!draft || Boolean(working)}
              onPress={() => void setAbsoluteQty()}>
              <Text style={styles.primaryBtnText}>Add to counted list</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <Text style={styles.tip}>Add to counted list first, then Complete.</Text>
        <View style={styles.footerActions}>
          <TouchableOpacity
            style={styles.outlineBtn}
            onPress={() => navigation.goBack()}>
            <Text style={styles.outlineBtnText}>Save draft & leave</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.outlineBtn}
            onPress={() => {
              setSelectedMaterial(null);
              setMaterialInput('');
              setPendingSerials([]);
              setQty('1');
              setSerialInput('');
              setRfidMaterialInput('');
            }}>
            <Text style={styles.outlineBtnText}>Clear scans</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.primaryBtn, (!draft || working === 'complete') && styles.btnDisabled]}
            disabled={!draft || working === 'complete'}
            onPress={() => void completeCount()}>
            <Text style={styles.primaryBtnText}>
              {working === 'complete' ? 'Completing…' : 'Complete count'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.stepTitle}>Counted Items</Text>
        <Text style={styles.hint}>
          {(operation?.lines || []).length} counted line(s) · scan material = +1
          · Remove to reset · Diff = Counted − System
        </Text>

        {(operation?.lines || []).length ? (
          (operation?.lines || []).map((line, index) => {
            const {hasSystem, systemQty, comparedQty, diff, snap} =
              lineVariance(line);
            const hasVariance = hasSystem && diff != null && Math.abs(diff) > 0.0001;
            return (
              <View
                key={line.id}
                style={[
                  styles.countedRow,
                  hasVariance && styles.countedRowVariance,
                ]}>
                <Text style={styles.countedMain}>
                  #{index + 1} · {line.bin_code} · {line.material_code}
                </Text>
                {line.serial_number ? (
                  <Text style={styles.meta}>SR {line.serial_number}</Text>
                ) : null}
                <View style={styles.qtyRow}>
                  <Text style={styles.qtyCell}>
                    System{' '}
                    {hasSystem
                      ? `${formatQty(systemQty)} ${line.uom || snap?.uom || ''}`
                      : '—'}
                  </Text>
                  <Text style={styles.qtyCell}>
                    Counted {formatQty(comparedQty)} {line.uom}
                  </Text>
                  <Text
                    style={[
                      styles.qtyCell,
                      hasVariance && styles.diffBad,
                      !hasVariance && styles.diffOk,
                    ]}>
                    Diff {hasSystem ? formatDiff(diff) : '—'}
                  </Text>
                </View>
                {draft ? (
                  <TouchableOpacity onPress={() => void removeLine(line)}>
                    <Text style={styles.removeText}>Remove</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            );
          })
        ) : (
          <Text style={styles.emptyLines}>
            No items counted yet. Add from the count form above.
          </Text>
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
  container: {padding: 14, backgroundColor: '#F5F6FA', flexGrow: 1},
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F6FA',
  },
  headerCard: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backLink: {color: '#1565C0', fontWeight: '700'},
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusDraft: {backgroundColor: '#F1F5F9'},
  statusCompleted: {backgroundColor: '#DCFCE7'},
  statusText: {fontSize: 11, fontWeight: '700', color: '#334155'},
  sessionNo: {marginTop: 8, fontSize: 20, fontWeight: '700', color: '#111'},
  headerHint: {marginTop: 6, color: '#667085', fontSize: 13, lineHeight: 18},
  feedbackBox: {borderRadius: 8, padding: 10, marginBottom: 10},
  feedbackError: {backgroundColor: '#FFEBEE'},
  feedbackSuccess: {backgroundColor: '#E8F5E9'},
  feedbackTextError: {color: '#C62828', fontSize: 13},
  feedbackTextSuccess: {color: '#2E7D32', fontSize: 13},
  card: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cardDisabled: {opacity: 0.55},
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  stepBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#1976D2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeText: {color: '#FFF', fontWeight: '700', fontSize: 12},
  stepTitle: {flex: 1, fontSize: 16, fontWeight: '700', color: '#111'},
  linkText: {color: '#1565C0', fontWeight: '700', fontSize: 13},
  label: {
    marginTop: 8,
    marginBottom: 6,
    fontSize: 12,
    fontWeight: '700',
    color: '#555',
    textTransform: 'uppercase',
  },
  chipRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8},
  chip: {
    borderWidth: 1,
    borderColor: '#D0D5DD',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#F8FAFC',
  },
  chipActive: {borderColor: '#1976D2', backgroundColor: '#E3F2FD'},
  chipText: {fontSize: 12, color: '#344054', fontWeight: '600'},
  chipTextActive: {color: '#0D47A1'},
  hint: {color: '#667085', fontSize: 13, marginBottom: 8},
  scanRow: {flexDirection: 'row', gap: 8, alignItems: 'center'},
  inputFlex: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFF',
  },
  input: {
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFF',
    marginBottom: 8,
  },
  secondaryBtn: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#D0D5DD',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: '#FFF',
  },
  secondaryBtnText: {fontWeight: '700', color: '#344054'},
  activeBin: {fontSize: 15, fontWeight: '700', color: '#111', marginBottom: 4},
  materialsBox: {marginTop: 8},
  subTitle: {fontWeight: '700', marginBottom: 6, color: '#333'},
  materialRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  matCode: {fontWeight: '700', color: '#111', fontSize: 14},
  matName: {color: '#666', fontSize: 12, marginTop: 2},
  meta: {color: '#667085', fontSize: 12, marginTop: 2},
  countBtn: {
    backgroundColor: '#1976D2',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  countBtnText: {color: '#FFF', fontWeight: '700', fontSize: 12},
  selectedBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  serialChip: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  serialChipText: {fontSize: 11, fontWeight: '700', color: '#92400E'},
  tip: {marginTop: 10, fontSize: 12, color: '#667085'},
  footerActions: {marginTop: 10, gap: 8},
  outlineBtn: {
    borderWidth: 1,
    borderColor: '#D0D5DD',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#FFF',
  },
  outlineBtnText: {fontWeight: '700', color: '#344054'},
  primaryBtn: {
    backgroundColor: '#1976D2',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: {color: '#FFF', fontWeight: '700'},
  btnDisabled: {opacity: 0.5},
  countedRow: {
    borderWidth: 1,
    borderColor: '#EEE',
    borderRadius: 8,
    padding: 10,
    marginTop: 8,
    backgroundColor: '#FAFBFC',
  },
  countedRowVariance: {
    borderColor: '#FECACA',
    backgroundColor: '#FFF1F2',
  },
  countedMain: {fontWeight: '700', color: '#111', fontSize: 13},
  qtyRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6},
  qtyCell: {fontSize: 12, fontWeight: '600', color: '#333'},
  diffBad: {color: '#B91C1C'},
  diffOk: {color: '#166534'},
  removeText: {
    marginTop: 8,
    color: '#B91C1C',
    fontWeight: '700',
    fontSize: 12,
  },
  emptyLines: {color: '#667085', fontSize: 13, marginTop: 8},
});
