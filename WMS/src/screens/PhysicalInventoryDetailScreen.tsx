import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import PhysicalInventoryService, {
  type PhysicalInventoryDocument,
  type PhysicalInventoryItem,
} from '../api/physicalInventoryService';
import {BarcodeScannerModal} from '../components/BarcodeScannerModal';
import {CameraScanButton} from '../components/CameraScanButton';
import {RfidTextField} from '../components/RfidTextField';
import {useRfidMode} from '../hooks/useRfidMode';
import {
  parseScannedBatchOrMaterial,
  parseScannedBin,
  parseScannedSerial,
} from '../utils/putaway-shared';

type ScannerMode =
  | 'filter_bin'
  | 'scan_item_continuous'
  | 'scan_item_serial_continuous'
  | null;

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

const PIPELINE_STEPS = [
  {key: 'DRAFT', label: 'Draft'},
  {key: 'COUNTING', label: 'Counting'},
  {key: 'RECOUNT_REQUIRED', label: 'Recount'},
  {key: 'PENDING_APPROVAL', label: 'Approval'},
  {key: 'APPROVED', label: 'Approved'},
  {key: 'COMPLETED', label: 'Done'},
];

function getPipelineIndex(status: string): number {
  switch (status) {
    case 'DRAFT':
      return 0;
    case 'COUNTING':
      return 1;
    case 'RECOUNT_REQUIRED':
      return 2;
    case 'PENDING_APPROVAL':
      return 3;
    case 'APPROVED':
      return 4;
    case 'POSTED':
    case 'COMPLETED':
      return 5;
    default:
      return 0;
  }
}

export default function PhysicalInventoryDetailScreen({route, navigation}: any) {
  const documentId: string = route.params?.documentId || '';

  const [doc, setDoc] = useState<PhysicalInventoryDocument | null>(null);
  const [items, setItems] = useState<PhysicalInventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Local Count Inputs: { [itemId]: string }
  const [countInputs, setCountInputs] = useState<{[itemId: string]: string}>({});
  const [zeroFlags, setZeroFlags] = useState<{[itemId: string]: boolean}>({});

  // Serial Management State: { [itemId]: string[] }
  const [countedSerialsMap, setCountedSerialsMap] = useState<{[itemId: string]: string[]}>({});
  const [itemSerialTextInputs, setItemSerialTextInputs] = useState<{[itemId: string]: string}>({});
  const [activeSerialItem, setActiveSerialItem] = useState<PhysicalInventoryItem | null>(null);

  // Search & Filter state
  const [binFilter, setBinFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [scannerMode, setScannerMode] = useState<ScannerMode>(null);
  const {rfidEnabled} = useRfidMode();

  useEffect(() => {
    if (rfidEnabled) {
      setScannerMode(null);
      setActiveSerialItem(null);
    }
  }, [rfidEnabled]);

  // Approval / Reject modal
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectModalVisible, setRejectModalVisible] = useState(false);

  const loadData = useCallback(async () => {
    if (!documentId) return;
    try {
      setLoading(true);
      const [fetchedDoc, fetchedItems] = await Promise.all([
        PhysicalInventoryService.getDocument(documentId),
        PhysicalInventoryService.listDocumentItems(documentId),
      ]);
      setDoc(fetchedDoc);
      setItems(fetchedItems);

      // Initialize count inputs & serials
      const initialCounts: {[itemId: string]: string} = {};
      const initialZeros: {[itemId: string]: boolean} = {};
      const initialSerials: {[itemId: string]: string[]} = {};

      fetchedItems.forEach(i => {
        const existingSerials = i.counted_serials || [];
        initialSerials[i.id] = existingSerials;

        let qtyVal = '';
        if (i.is_serial_managed && existingSerials.length > 0) {
          qtyVal = String(existingSerials.length);
        } else if (i.first_physical_quantity !== null && i.first_physical_quantity !== undefined) {
          qtyVal = String(i.first_physical_quantity);
        } else if (i.counted_qty !== null && i.counted_qty !== undefined) {
          qtyVal = String(i.counted_qty);
        }

        initialCounts[i.id] = qtyVal;
        initialZeros[i.id] = qtyVal === '0';
      });

      setCountInputs(initialCounts);
      setZeroFlags(initialZeros);
      setCountedSerialsMap(initialSerials);
    } catch (err: any) {
      console.log('Error loading PI detail:', err);
      Alert.alert('Error', toAlertString(err?.response?.data?.detail, 'Failed to load document.'));
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  // Set navigation header title
  useEffect(() => {
    if (doc?.pi_no) {
      navigation.setOptions({title: `${doc.pi_no}`});
    }
  }, [doc, navigation]);

  // Unique Bins in this document for quick filter chips
  const uniqueBins = useMemo(() => {
    const set = new Set<string>();
    items.forEach(i => {
      if (i.bin_code) set.add(i.bin_code);
    });
    return Array.from(set).sort();
  }, [items]);

  // Filtered items list
  const filteredItems = useMemo(() => {
    let result = items;
    if (binFilter.trim()) {
      const cleanFilter = binFilter.trim().toUpperCase();
      result = result.filter(i => i.bin_code && i.bin_code.toUpperCase() === cleanFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter(
        i =>
          i.material_code.toLowerCase().includes(q) ||
          i.material_name.toLowerCase().includes(q) ||
          (i.su_no && i.su_no.toLowerCase().includes(q)) ||
          (i.batch_code && i.batch_code.toLowerCase().includes(q)),
      );
    }
    return result;
  }, [items, binFilter, searchQuery]);

  // Progress metrics
  const countedCount = useMemo(() => {
    return items.filter(
      i =>
        i.first_physical_quantity !== null &&
        i.first_physical_quantity !== undefined &&
        String(i.first_physical_quantity).trim() !== '',
    ).length;
  }, [items]);

  const totalCount = items.length;
  const currentStepIdx = getPipelineIndex(doc?.status || 'DRAFT');

  // -------------------------------------------------------------
  // SERIAL SCANNING ONE-BY-ONE HANDLERS (AUTO-SAVING)
  // -------------------------------------------------------------
  const handleAddSerialOneByOne = async (
    item: PhysicalInventoryItem,
    rawSerial: string,
    isContinuous = false,
  ) => {
    const cleanSn = parseScannedSerial(rawSerial);
    if (!cleanSn) {
      if (!isContinuous) {
        Alert.alert('Validation', 'Please enter or scan a valid serial number.');
      }
      return;
    }

    const systemSerials = (item.system_serials || []).map(s => s.trim().toUpperCase());

    // Check if serial belongs to this position if system_serials are defined
    if (systemSerials.length > 0 && !systemSerials.includes(cleanSn.toUpperCase())) {
      if (!isContinuous) {
        Alert.alert(
          'Invalid Serial',
          `REJECTED: Serial "${cleanSn}" does NOT belong to ${item.material_code} in bin ${item.bin_code}.`,
        );
      }
      return;
    }

    const currentList = countedSerialsMap[item.id] || [];

    // Duplicate check
    if (currentList.some(s => s.toUpperCase() === cleanSn.toUpperCase())) {
      if (!isContinuous) {
        Alert.alert('Duplicate Serial', `Serial "${cleanSn}" has already been scanned for this item.`);
      }
      return;
    }

    const nextList = [...currentList, cleanSn];
    const newQty = nextList.length;

    // Immediately update state
    setCountedSerialsMap(prev => ({...prev, [item.id]: nextList}));
    setCountInputs(prev => ({...prev, [item.id]: String(newQty)}));
    setZeroFlags(prev => ({...prev, [item.id]: false}));
    setItemSerialTextInputs(prev => ({...prev, [item.id]: ''}));

    // Auto-save count and serials to backend
    try {
      await PhysicalInventoryService.saveCounts(documentId, {
        items: [
          {
            item_id: item.id,
            first_physical_quantity: newQty,
            counted_serials: nextList,
          },
        ],
      });
      setItems(prev =>
        prev.map(i =>
          i.id === item.id
            ? {
                ...i,
                first_physical_quantity: newQty,
                counted_qty: newQty,
                counted_serials: nextList,
              }
            : i,
        ),
      );
    } catch (err: any) {
      console.log('Error auto-saving scanned serial:', err);
    }

    if (!isContinuous) {
      setScannerMode(null);
    }
  };

  const handleRemoveSerial = async (itemId: string, serialCode: string) => {
    const currentList = countedSerialsMap[itemId] || [];
    const nextList = currentList.filter(s => s.toUpperCase() !== serialCode.toUpperCase());
    const newQty = nextList.length;

    setCountedSerialsMap(prev => ({...prev, [itemId]: nextList}));
    setCountInputs(prev => ({...prev, [itemId]: String(newQty)}));
    setZeroFlags(prev => ({...prev, [itemId]: newQty === 0}));

    try {
      await PhysicalInventoryService.saveCounts(documentId, {
        items: [
          {
            item_id: itemId,
            first_physical_quantity: newQty,
            counted_serials: nextList,
          },
        ],
      });
      setItems(prev =>
        prev.map(i =>
          i.id === itemId
            ? {
                ...i,
                first_physical_quantity: newQty,
                counted_qty: newQty,
                counted_serials: nextList,
              }
            : i,
        ),
      );
    } catch (err) {
      console.log('Error saving removed serial:', err);
    }
  };

  const handleToggleSystemSerial = async (item: PhysicalInventoryItem, serialCode: string) => {
    const currentList = countedSerialsMap[item.id] || [];
    const isAlreadyScanned = currentList.some(s => s.toUpperCase() === serialCode.toUpperCase());

    let nextList: string[];
    if (isAlreadyScanned) {
      nextList = currentList.filter(s => s.toUpperCase() !== serialCode.toUpperCase());
    } else {
      nextList = [...currentList, serialCode];
    }
    const newQty = nextList.length;

    setCountedSerialsMap(prev => ({...prev, [item.id]: nextList}));
    setCountInputs(prev => ({...prev, [item.id]: String(newQty)}));
    setZeroFlags(prev => ({...prev, [item.id]: newQty === 0}));

    try {
      await PhysicalInventoryService.saveCounts(documentId, {
        items: [
          {
            item_id: item.id,
            first_physical_quantity: newQty,
            counted_serials: nextList,
          },
        ],
      });
      setItems(prev =>
        prev.map(i =>
          i.id === item.id
            ? {
                ...i,
                first_physical_quantity: newQty,
                counted_qty: newQty,
                counted_serials: nextList,
              }
            : i,
        ),
      );
    } catch (err) {
      console.log('Error toggling serial:', err);
    }
  };

  const handleMarkAllSerials = async (item: PhysicalInventoryItem, markAll: boolean) => {
    const systemSerials = item.system_serials || [];
    const nextList = markAll ? [...systemSerials] : [];
    const newQty = nextList.length;

    setCountedSerialsMap(prev => ({...prev, [item.id]: nextList}));
    setCountInputs(prev => ({...prev, [item.id]: String(newQty)}));
    setZeroFlags(prev => ({...prev, [item.id]: newQty === 0}));

    try {
      await PhysicalInventoryService.saveCounts(documentId, {
        items: [
          {
            item_id: item.id,
            first_physical_quantity: newQty,
            counted_serials: nextList,
          },
        ],
      });
      setItems(prev =>
        prev.map(i =>
          i.id === item.id
            ? {
                ...i,
                first_physical_quantity: newQty,
                counted_qty: newQty,
                counted_serials: nextList,
              }
            : i,
        ),
      );
    } catch (err) {
      console.log('Error marking all serials:', err);
    }
  };

  // -------------------------------------------------------------
  // STANDARD QUANTITY HANDLERS
  // -------------------------------------------------------------
  const handleUpdateQty = (itemId: string, value: string) => {
    setCountInputs(prev => ({...prev, [itemId]: value}));
    setZeroFlags(prev => ({...prev, [itemId]: value === '0'}));
  };

  const handleToggleZero = (itemId: string) => {
    const isCurrentlyZero = zeroFlags[itemId];
    if (isCurrentlyZero) {
      setZeroFlags(prev => ({...prev, [itemId]: false}));
      setCountInputs(prev => ({...prev, [itemId]: ''}));
      setCountedSerialsMap(prev => ({...prev, [itemId]: []}));
    } else {
      setZeroFlags(prev => ({...prev, [itemId]: true}));
      setCountInputs(prev => ({...prev, [itemId]: '0'}));
      setCountedSerialsMap(prev => ({...prev, [itemId]: []}));
    }
  };

  const handleMatchBookQty = (item: PhysicalInventoryItem) => {
    if (item.is_serial_managed && (item.system_serials || []).length > 0) {
      handleMarkAllSerials(item, true);
      return;
    }
    const bookQtyStr = String(item.book_qty ?? item.system_quantity ?? '0');
    setCountInputs(prev => ({...prev, [item.id]: bookQtyStr}));
    setZeroFlags(prev => ({...prev, [item.id]: bookQtyStr === '0'}));
  };

  // -------------------------------------------------------------
  // ACTION: SAVE INDIVIDUAL COUNT
  // -------------------------------------------------------------
  const handleSaveSingleItemCount = async (item: PhysicalInventoryItem) => {
    const inputVal = countInputs[item.id];
    if (inputVal === undefined || inputVal.trim() === '') {
      Alert.alert('Validation', 'Please enter a counted quantity or scan serials.');
      return;
    }

    const num = Number(inputVal);
    if (isNaN(num) || num < 0) {
      Alert.alert('Validation', 'Please enter a valid non-negative number.');
      return;
    }

    try {
      setActionLoading(`count_${item.id}`);
      await PhysicalInventoryService.saveCounts(documentId, {
        items: [
          {
            item_id: item.id,
            first_physical_quantity: num,
            counted_serials: item.is_serial_managed ? countedSerialsMap[item.id] || [] : undefined,
          },
        ],
      });
      await loadData();
      Alert.alert('✓ Saved', `Count for ${item.material_code} saved (${num} ${item.uom}).`);
    } catch (err: any) {
      Alert.alert('Error', toAlertString(err?.response?.data?.detail, 'Failed to save count.'));
    } finally {
      setActionLoading(null);
    }
  };

  // -------------------------------------------------------------
  // ACTION: SAVE ALL COUNTS IN BATCH
  // -------------------------------------------------------------
  const handleSaveAllCounts = async () => {
    const entriesToSave = items
      .filter(i => countInputs[i.id] !== undefined && countInputs[i.id].trim() !== '')
      .map(i => ({
        item_id: i.id,
        first_physical_quantity: Number(countInputs[i.id]),
        counted_serials: i.is_serial_managed ? countedSerialsMap[i.id] || [] : undefined,
      }));

    if (entriesToSave.length === 0) {
      Alert.alert('No Counts', 'Please enter counts or scan serials for at least one item.');
      return;
    }

    try {
      setActionLoading('save_all');
      await PhysicalInventoryService.saveCounts(documentId, {items: entriesToSave});
      await loadData();
      Alert.alert('✓ Counts Saved', `Successfully saved counts for ${entriesToSave.length} items.`);
    } catch (err: any) {
      Alert.alert('Error', toAlertString(err?.response?.data?.detail, 'Failed to save counts.'));
    } finally {
      setActionLoading(null);
    }
  };

  // -------------------------------------------------------------
  // ACTION: DRAFT TRANSITIONS
  // -------------------------------------------------------------
  const handleGenerateItems = async () => {
    try {
      setActionLoading('generate_items');
      await PhysicalInventoryService.generateItems(documentId);
      await loadData();
      Alert.alert('✓ Items Generated', 'Inventory count positions have been generated from warehouse stock.');
    } catch (err: any) {
      Alert.alert('Error', toAlertString(err?.response?.data?.detail, 'Failed to generate items.'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleStartCounting = async () => {
    try {
      setActionLoading('start_counting');
      await PhysicalInventoryService.startCounting(documentId);
      await loadData();
      Alert.alert('✓ Counting Started', 'Document status changed to COUNTING.');
    } catch (err: any) {
      Alert.alert('Error', toAlertString(err?.response?.data?.detail, 'Failed to start counting.'));
    } finally {
      setActionLoading(null);
    }
  };

  // -------------------------------------------------------------
  // ACTION: SUBMIT FOR APPROVAL
  // -------------------------------------------------------------
  const handleSubmitForApproval = async () => {
    if (countedCount === 0) {
      Alert.alert('No Counts Recorded', 'Please count at least one item before submitting.');
      return;
    }

    Alert.alert(
      'Submit for Approval',
      `Are you sure you want to submit ${countedCount} of ${totalCount} counted items for supervisor review?`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Submit',
          onPress: async () => {
            try {
              setActionLoading('submit_approval');
              await PhysicalInventoryService.submitForApproval(documentId);
              await loadData();
              Alert.alert('✓ Submitted', 'Physical Inventory submitted for approval.');
            } catch (err: any) {
              Alert.alert('Error', toAlertString(err?.response?.data?.detail, 'Submission failed.'));
            } finally {
              setActionLoading(null);
            }
          },
        },
      ],
    );
  };

  // -------------------------------------------------------------
  // ACTION: APPROVE / REJECT / ADJUSTMENT
  // -------------------------------------------------------------
  const handleApprove = async () => {
    try {
      setActionLoading('approve');
      await PhysicalInventoryService.approve(documentId);
      await loadData();
      Alert.alert('✓ Approved', 'Physical Inventory count has been approved.');
    } catch (err: any) {
      Alert.alert('Error', toAlertString(err?.response?.data?.detail, 'Approval failed.'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async () => {
    if (!rejectionReason.trim()) {
      Alert.alert('Validation', 'Please enter a reason for rejection/recount.');
      return;
    }

    try {
      setActionLoading('reject');
      await PhysicalInventoryService.reject(documentId, {reason: rejectionReason.trim()});
      setRejectModalVisible(false);
      setRejectionReason('');
      await loadData();
      Alert.alert('Recount Requested', 'Document status moved to RECOUNT_REQUIRED.');
    } catch (err: any) {
      Alert.alert('Error', toAlertString(err?.response?.data?.detail, 'Rejection failed.'));
    } finally {
      setActionLoading(null);
    }
  };

  const handlePostAdjustment = async () => {
    Alert.alert(
      'Post Stock Adjustment',
      'This will post inventory adjustments (WMSD-701/702) to align book inventory with physical count. Proceed?',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Post Adjustment',
          onPress: async () => {
            try {
              setActionLoading('post_adj');
              await PhysicalInventoryService.postAdjustment(documentId);
              await loadData();
              Alert.alert('✓ Completed', 'Stock adjustments posted and Physical Inventory completed.');
            } catch (err: any) {
              Alert.alert('Error', toAlertString(err?.response?.data?.detail, 'Adjustment failed.'));
            } finally {
              setActionLoading(null);
            }
          },
        },
      ],
    );
  };

  // -------------------------------------------------------------
  // BARCODE SCANNER RESULT ROUTER
  // -------------------------------------------------------------
  const handleScannerResult = async (scannedRaw: string) => {
    const mode = scannerMode;

    if (mode === 'filter_bin') {
      const cleanBin = parseScannedBin(scannedRaw);
      setScannerMode(null);
      if (cleanBin) {
        setBinFilter(cleanBin);
        Alert.alert('✓ Filter Applied', `Showing items located in ${cleanBin}`);
      }
    } else if (mode === 'scan_item_serial_continuous') {
      if (activeSerialItem) {
        handleAddSerialOneByOne(activeSerialItem, scannedRaw, true);
      }
    } else if (mode === 'scan_item_continuous') {
      const cleanSn = parseScannedSerial(scannedRaw);
      const cleanMat = parseScannedBatchOrMaterial(scannedRaw);

      // Match item
      const match = items.find(
        i =>
          (cleanSn && i.is_serial_managed && (i.system_serials || []).includes(cleanSn)) ||
          i.material_code.toUpperCase() === cleanMat.toUpperCase() ||
          (i.batch_code && i.batch_code.toUpperCase() === cleanMat.toUpperCase()) ||
          (i.su_no && i.su_no.toUpperCase() === cleanMat.toUpperCase()),
      );

      if (match) {
        if (match.is_serial_managed) {
          handleAddSerialOneByOne(match, scannedRaw, true);
        } else {
          setCountInputs(prev => {
            const curVal = prev[match.id] ? Number(prev[match.id]) : 0;
            const nextVal = curVal + 1;
            return {...prev, [match.id]: String(nextVal)};
          });
          setZeroFlags(prev => ({...prev, [match.id]: false}));
        }
      }
    }
  };

  if (loading && !doc) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#1E3A8A" />
        <Text style={styles.loadingText}>Loading inventory count details...</Text>
      </View>
    );
  }

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadData} />}>
        {/* Document Header & Stepper */}
        <View style={styles.headerCard}>
          <View style={styles.headerTopRow}>
            <View>
              <Text style={styles.headerPiNo}>{doc?.pi_no}</Text>
              <Text style={styles.headerSubtitle}>
                {doc?.warehouse_code || 'WH'} • {doc?.plant_code || 'PLANT'}
              </Text>
            </View>
            <View style={styles.headerStatusTag}>
              <Text style={styles.headerStatusText}>{doc?.status?.replace(/_/g, ' ')}</Text>
            </View>
          </View>

          {/* Stepper Pipeline */}
          <View style={styles.pipelineContainer}>
            {PIPELINE_STEPS.map((step, idx) => {
              const isCompleted = idx < currentStepIdx;
              const isCurrent = idx === currentStepIdx;
              return (
                <View key={step.key} style={styles.pipelineStep}>
                  <View
                    style={[
                      styles.pipelineDot,
                      isCompleted && styles.pipelineDotCompleted,
                      isCurrent && styles.pipelineDotCurrent,
                    ]}>
                    <Text
                      style={[
                        styles.pipelineDotText,
                        (isCompleted || isCurrent) && styles.pipelineDotTextActive,
                      ]}>
                      {isCompleted ? '✓' : idx + 1}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.pipelineLabel,
                      isCurrent && styles.pipelineLabelCurrent,
                    ]}>
                    {step.label}
                  </Text>
                </View>
              );
            })}
          </View>

          {/* Progress Bar (when items exist) */}
          {totalCount > 0 && (
            <View style={styles.progressBox}>
              <View style={styles.progressHeaderRow}>
                <Text style={styles.progressTitle}>Counting Progress</Text>
                <Text style={styles.progressNum}>
                  {countedCount} / {totalCount} Positions ({Math.round((countedCount / totalCount) * 100)}%)
                </Text>
              </View>
              <View style={styles.progressBarBg}>
                <View
                  style={[
                    styles.progressBarFill,
                    {width: `${Math.min(100, (countedCount / totalCount) * 100)}%`},
                  ]}
                />
              </View>
            </View>
          )}
        </View>

        {/* ------------------------------------------------------------- */}
        {/* DRAFT STATE: GENERATE & START                                 */}
        {/* ------------------------------------------------------------- */}
        {doc?.status === 'DRAFT' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Document Setup Actions</Text>
            <Text style={styles.cardDesc}>
              Generate count items from live inventory stock positions, then start the physical counting process.
            </Text>

            {items.length === 0 ? (
              <TouchableOpacity
                style={styles.primaryBtn}
                disabled={actionLoading === 'generate_items'}
                onPress={handleGenerateItems}>
                {actionLoading === 'generate_items' ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>⚡ Generate Count Items</Text>
                )}
              </TouchableOpacity>
            ) : (
              <View style={{gap: 10}}>
                <View style={styles.generatedBadge}>
                  <Text style={styles.generatedBadgeText}>
                    ✓ {items.length} Count Positions Ready
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.startCountingBtn}
                  disabled={actionLoading === 'start_counting'}
                  onPress={handleStartCounting}>
                  {actionLoading === 'start_counting' ? (
                    <ActivityIndicator color="#FFF" />
                  ) : (
                    <Text style={styles.startCountingBtnText}>▶ Start Counting Process</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* ------------------------------------------------------------- */}
        {/* COUNTING / RECOUNT SCANNER TOOLS BAR                          */}
        {/* ------------------------------------------------------------- */}
        {(doc?.status === 'COUNTING' || doc?.status === 'RECOUNT_REQUIRED') && (
          <View style={styles.toolsCard}>
            {/* Primary Guided Scanner Button (Web Style) */}
            <TouchableOpacity
              style={styles.guidedScannerLaunchBtn}
              onPress={() =>
                navigation.navigate('PhysicalInventoryBinCount', {
                  documentId: doc.id,
                })
              }>
              <Text style={styles.guidedScannerLaunchBtnTitle}>
                {rfidEnabled
                  ? '🔍 Guided RFID Counting'
                  : '🔍 Guided Barcode Counting Scanner'}
              </Text>
              <Text style={styles.guidedScannerLaunchBtnSubtitle}>
                {rfidEnabled
                  ? 'RFID Bin → RFID Material → RFID Serials / Enter Count'
                  : 'Scan Bin → Scan Material → Scan Serials / Enter Count'}
              </Text>
            </TouchableOpacity>

            <Text style={styles.toolsTitle}>📱 Quick Filters & Tools</Text>

            {rfidEnabled ? (
              <RfidTextField
                value={binFilter}
                onChangeText={setBinFilter}
                placeholder="RFID bin tag to filter"
                right={
                  binFilter.length > 0 ? (
                    <TouchableOpacity
                      style={styles.clearFilterBtn}
                      onPress={() => setBinFilter('')}>
                      <Text style={styles.clearFilterBtnText}>✕</Text>
                    </TouchableOpacity>
                  ) : null
                }
              />
            ) : (
              <View style={styles.inputWithScannerRow}>
                <TextInput
                  style={styles.textInput}
                  placeholder="Filter by Bin (e.g. BIN-COLD-01-A01)"
                  value={binFilter}
                  onChangeText={setBinFilter}
                  autoCapitalize="characters"
                />
                <CameraScanButton
                  label="SCAN BIN"
                  onPress={() => setScannerMode('filter_bin')}
                />
                {binFilter.length > 0 && (
                  <TouchableOpacity
                    style={styles.clearFilterBtn}
                    onPress={() => setBinFilter('')}>
                    <Text style={styles.clearFilterBtnText}>✕</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Unique Bin Quick Chips */}
            {uniqueBins.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom: 10}}>
                <View style={styles.chipsRow}>
                  {uniqueBins.map(b => {
                    const isSelected = binFilter.toUpperCase() === b.toUpperCase();
                    return (
                      <TouchableOpacity
                        key={b}
                        style={[styles.binChip, isSelected && styles.binChipSelected]}
                        onPress={() => setBinFilter(isSelected ? '' : b)}>
                        <Text style={[styles.binChipText, isSelected && styles.binChipTextSelected]}>
                          {b}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            )}

            {!rfidEnabled ? (
              <TouchableOpacity
                style={styles.continuousScanBtn}
                onPress={() => {
                  setActiveSerialItem(null);
                  setScannerMode('scan_item_continuous');
                }}>
                <Text style={styles.continuousScanBtnText}>
                  ⚡ Continuous Camera Scan All Items
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )}

        {/* ------------------------------------------------------------- */}
        {/* ITEMS LISTING & COUNTING CARDS                                */}
        {/* ------------------------------------------------------------- */}
        {items.length > 0 && (
          <View style={styles.itemsSection}>
            <View style={styles.itemsHeaderRow}>
              <Text style={styles.itemsHeaderTitle}>
                Count Positions ({filteredItems.length} of {items.length})
              </Text>
              {(doc?.status === 'COUNTING' || doc?.status === 'RECOUNT_REQUIRED') && (
                <TouchableOpacity
                  style={styles.saveAllTopBtn}
                  disabled={actionLoading === 'save_all'}
                  onPress={handleSaveAllCounts}>
                  {actionLoading === 'save_all' ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Text style={styles.saveAllTopBtnText}>Save All Counts</Text>
                  )}
                </TouchableOpacity>
              )}
            </View>

            {filteredItems.map(item => {
              const countVal = countInputs[item.id] ?? '';
              const isZero = zeroFlags[item.id] ?? false;
              const hasCount = countVal.trim() !== '';
              const isDiscrepant =
                hasCount && Number(countVal) !== Number(item.book_qty ?? item.system_quantity);

              const isEditable = doc?.status === 'COUNTING' || doc?.status === 'RECOUNT_REQUIRED';
              const isSerialManaged = item.is_serial_managed || (item.system_serials || []).length > 0;
              const countedSerials = countedSerialsMap[item.id] || [];
              const systemSerials = item.system_serials || [];
              const currentSerialInput = itemSerialTextInputs[item.id] ?? '';

              return (
                <View
                  key={item.id}
                  style={[
                    styles.itemCard,
                    hasCount && styles.itemCardCounted,
                    isDiscrepant && styles.itemCardDiscrepant,
                  ]}>
                  {/* Item Top Row */}
                  <View style={styles.itemTopRow}>
                    <View style={styles.binBadge}>
                      <Text style={styles.binBadgeText}>{item.bin_code}</Text>
                    </View>

                    <View style={styles.statusTagsWrap}>
                      {isSerialManaged && (
                        <View style={styles.serialManagedTag}>
                          <Text style={styles.serialManagedTagText}>Serial Managed</Text>
                        </View>
                      )}
                      {hasCount ? (
                        <View
                          style={[
                            styles.countedTag,
                            isDiscrepant && styles.discrepantTag,
                          ]}>
                          <Text
                            style={[
                              styles.countedTagText,
                              isDiscrepant && styles.discrepantTagText,
                            ]}>
                            {isDiscrepant ? 'Variance' : '✓ Counted'}
                          </Text>
                        </View>
                      ) : (
                        <View style={styles.pendingTag}>
                          <Text style={styles.pendingTagText}>Pending</Text>
                        </View>
                      )}
                    </View>
                  </View>

                  {/* Material Details */}
                  <Text style={styles.materialCode}>{item.material_code}</Text>
                  <Text style={styles.materialName} numberOfLines={2}>
                    {item.material_name}
                  </Text>

                  {/* Batch & SU Info */}
                  {(item.batch_code || item.su_no) && (
                    <View style={styles.extraInfoRow}>
                      {item.batch_code ? (
                        <Text style={styles.extraInfoText}>Batch: {item.batch_code}</Text>
                      ) : null}
                      {item.su_no ? (
                        <Text style={styles.extraInfoText}>SU: {item.su_no}</Text>
                      ) : null}
                    </View>
                  )}

                  {/* Book Quantity Row */}
                  <View style={styles.bookQtyRow}>
                    <Text style={styles.bookQtyLabel}>Book Qty (System):</Text>
                    <Text style={styles.bookQtyValue}>
                      {item.book_qty ?? item.system_quantity} {item.uom}
                    </Text>
                  </View>

                  {/* ------------------------------------------------------ */}
                  {/* SERIAL MANAGED ITEM: SCAN ONE-BY-ONE SECTION          */}
                  {/* ------------------------------------------------------ */}
                  {isSerialManaged ? (
                    <View style={styles.serialBox}>
                      <View style={styles.serialBoxHeaderRow}>
                        <Text style={styles.serialBoxTitle}>
                          {rfidEnabled
                            ? `RFID Serials One-by-One (${countedSerials.length}`
                            : `⚡ Scan Serials One-by-One (${countedSerials.length}`}
                          {systemSerials.length > 0 ? ` / ${systemSerials.length}` : ''}{' '}
                          {rfidEnabled ? 'Read)' : 'Scanned)'}
                        </Text>
                        {isEditable && systemSerials.length > 0 && (
                          <TouchableOpacity
                            onPress={() =>
                              handleMarkAllSerials(
                                item,
                                countedSerials.length !== systemSerials.length,
                              )
                            }>
                            <Text style={styles.quickMarkText}>
                              {countedSerials.length === systemSerials.length
                                ? 'Clear All'
                                : 'Mark All Present'}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>

                      {/* Serial Camera Scanner & Text Entry */}
                      {isEditable && (
                        <>
                          {rfidEnabled ? (
                            <RfidTextField
                              value={currentSerialInput}
                              placeholder="RFID serial tag"
                              onChangeText={text =>
                                setItemSerialTextInputs(prev => ({
                                  ...prev,
                                  [item.id]: text,
                                }))
                              }
                              right={
                                <TouchableOpacity
                                  style={styles.addSerialBtn}
                                  disabled={!currentSerialInput.trim()}
                                  onPress={() =>
                                    handleAddSerialOneByOne(
                                      item,
                                      currentSerialInput,
                                      false,
                                    )
                                  }>
                                  <Text style={styles.addSerialBtnText}>+ Add</Text>
                                </TouchableOpacity>
                              }
                            />
                          ) : (
                            <View style={styles.serialInputRow}>
                              <TextInput
                                style={styles.serialTextInput}
                                placeholder="Scan or enter SN-XXXXXX"
                                value={currentSerialInput}
                                onChangeText={text =>
                                  setItemSerialTextInputs(prev => ({
                                    ...prev,
                                    [item.id]: text,
                                  }))
                                }
                                autoCapitalize="characters"
                              />
                              <TouchableOpacity
                                style={styles.addSerialBtn}
                                disabled={!currentSerialInput.trim()}
                                onPress={() =>
                                  handleAddSerialOneByOne(
                                    item,
                                    currentSerialInput,
                                    false,
                                  )
                                }>
                                <Text style={styles.addSerialBtnText}>+ Add</Text>
                              </TouchableOpacity>
                            </View>
                          )}

                          {!rfidEnabled ? (
                            <TouchableOpacity
                              style={styles.continuousSerialCameraBtn}
                              onPress={() => {
                                setActiveSerialItem(item);
                                setScannerMode('scan_item_serial_continuous');
                              }}>
                              <Text style={styles.continuousSerialCameraBtnText}>
                                📷 Continuous Camera Scan Serials
                              </Text>
                            </TouchableOpacity>
                          ) : null}
                        </>
                      )}

                      {/* Scanned Serials List / Chips */}
                      {countedSerials.length > 0 && (
                        <View style={styles.scannedChipsContainer}>
                          <Text style={styles.scannedChipsLabel}>Scanned Serials:</Text>
                          <View style={styles.chipsWrap}>
                            {countedSerials.map(sn => (
                              <View key={sn} style={styles.serialChip}>
                                <Text style={styles.serialChipText}>✓ {sn}</Text>
                                {isEditable && (
                                  <TouchableOpacity
                                    style={styles.serialChipRemove}
                                    onPress={() => handleRemoveSerial(item.id, sn)}>
                                    <Text style={styles.serialChipRemoveText}>✕</Text>
                                  </TouchableOpacity>
                                )}
                              </View>
                            ))}
                          </View>
                        </View>
                      )}

                      {/* System Serials Checklist (Clickable to toggle) */}
                      {isEditable && systemSerials.length > 0 && (
                        <View style={styles.systemSerialsSection}>
                          <Text style={styles.systemSerialsLabel}>
                            Registered Serials in Bin (Tap to toggle):
                          </Text>
                          <View style={styles.chipsWrap}>
                            {systemSerials.map(sn => {
                              const isScanned = countedSerials.some(
                                s => s.toUpperCase() === sn.toUpperCase(),
                              );
                              return (
                                <TouchableOpacity
                                  key={sn}
                                  style={[
                                    styles.systemSerialChip,
                                    isScanned && styles.systemSerialChipScanned,
                                  ]}
                                  onPress={() => handleToggleSystemSerial(item, sn)}>
                                  <Text
                                    style={[
                                      styles.systemSerialChipText,
                                      isScanned && styles.systemSerialChipTextScanned,
                                    ]}>
                                    {isScanned ? '✓ ' : '○ '}
                                    {sn}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>
                      )}

                      {/* Summary & Single Save Row for Serial item */}
                      {isEditable && (
                        <View style={styles.serialSaveRow}>
                          <Text style={styles.serialCountSummary}>
                            Physical Count: <Text style={{fontWeight: '800'}}>{countedSerials.length}</Text>{' '}
                            {item.uom}
                          </Text>
                          <TouchableOpacity
                            style={styles.singleSaveBtn}
                            disabled={actionLoading === `count_${item.id}`}
                            onPress={() => handleSaveSingleItemCount(item)}>
                            {actionLoading === `count_${item.id}` ? (
                              <ActivityIndicator size="small" color="#FFF" />
                            ) : (
                              <Text style={styles.singleSaveBtnText}>Save</Text>
                            )}
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  ) : (
                    /* ---------------------------------------------------- */
                    /* NON-SERIAL STANDARD/BATCH ITEM CONTROLS              */
                    /* ---------------------------------------------------- */
                    isEditable ? (
                      <View style={styles.countControlsRow}>
                        <View style={styles.countInputWrap}>
                          <Text style={styles.countInputLabel}>Physical Count:</Text>
                          <TextInput
                            style={[styles.countInput, isZero && styles.countInputZero]}
                            keyboardType="numeric"
                            value={countVal}
                            editable={!isZero}
                            placeholder="0"
                            onChangeText={text => handleUpdateQty(item.id, text)}
                          />
                          <Text style={styles.uomText}>{item.uom}</Text>
                        </View>

                        {/* Zero Qty Toggle */}
                        <TouchableOpacity
                          style={[styles.zeroBtn, isZero && styles.zeroBtnSelected]}
                          onPress={() => handleToggleZero(item.id)}>
                          <Text style={[styles.zeroBtnText, isZero && styles.zeroBtnTextSelected]}>
                            {isZero ? '✓ Zero' : 'Zero'}
                          </Text>
                        </TouchableOpacity>

                        {/* Match Book Qty */}
                        <TouchableOpacity
                          style={styles.matchBookBtn}
                          onPress={() => handleMatchBookQty(item)}>
                          <Text style={styles.matchBookBtnText}>= Book</Text>
                        </TouchableOpacity>

                        {/* Single Save Btn */}
                        <TouchableOpacity
                          style={styles.singleSaveBtn}
                          disabled={actionLoading === `count_${item.id}`}
                          onPress={() => handleSaveSingleItemCount(item)}>
                          {actionLoading === `count_${item.id}` ? (
                            <ActivityIndicator size="small" color="#FFF" />
                          ) : (
                            <Text style={styles.singleSaveBtnText}>Save</Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={styles.readOnlyCountRow}>
                        <Text style={styles.readOnlyCountLabel}>Counted Qty:</Text>
                        <Text style={styles.readOnlyCountValue}>
                          {item.final_physical_quantity ??
                            item.first_physical_quantity ??
                            item.counted_qty ??
                            '—'}{' '}
                          {item.uom}
                        </Text>
                      </View>
                    )
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* ------------------------------------------------------------- */}
        {/* BOTTOM ACTION BAR BY STATUS                                   */}
        {/* ------------------------------------------------------------- */}
        <View style={styles.bottomActionsWrap}>
          {/* If COUNTING: Submit for Approval */}
          {(doc?.status === 'COUNTING' || doc?.status === 'RECOUNT_REQUIRED') && (
            <TouchableOpacity
              style={styles.submitApprovalBtn}
              disabled={actionLoading === 'submit_approval'}
              onPress={handleSubmitForApproval}>
              {actionLoading === 'submit_approval' ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.submitApprovalBtnText}>
                  SUBMIT FOR APPROVAL ({countedCount}/{totalCount}) →
                </Text>
              )}
            </TouchableOpacity>
          )}

          {/* If PENDING_APPROVAL: Approve or Request Recount */}
          {doc?.status === 'PENDING_APPROVAL' && (
            <View style={styles.approvalBtnsRow}>
              <TouchableOpacity
                style={styles.rejectBtn}
                onPress={() => setRejectModalVisible(true)}>
                <Text style={styles.rejectBtnText}>✕ Request Recount</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.approveBtn}
                disabled={actionLoading === 'approve'}
                onPress={handleApprove}>
                {actionLoading === 'approve' ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.approveBtnText}>✓ Approve Count</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* If APPROVED: Post Stock Adjustment */}
          {doc?.status === 'APPROVED' && (
            <TouchableOpacity
              style={styles.postAdjBtn}
              disabled={actionLoading === 'post_adj'}
              onPress={handlePostAdjustment}>
              {actionLoading === 'post_adj' ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={styles.postAdjBtnText}>POST STOCK ADJUSTMENT</Text>
              )}
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {!rfidEnabled ? (
        <BarcodeScannerModal
          visible={scannerMode !== null}
          isContinuous={
            scannerMode === 'scan_item_continuous' ||
            scannerMode === 'scan_item_serial_continuous'
          }
          title={
            scannerMode === 'filter_bin'
              ? 'Scan Bin Barcode'
              : scannerMode === 'scan_item_serial_continuous'
              ? `Scan Serials: ${activeSerialItem?.material_code || 'Item'}`
              : 'Continuous Scan Item Barcode'
          }
          subtitle={
            scannerMode === 'scan_item_serial_continuous' && activeSerialItem
              ? `Scanned: ${
                  (countedSerialsMap[activeSerialItem.id] || []).length
                } / ${
                  (activeSerialItem.system_serials || []).length || '—'
                } Serials`
              : undefined
          }
          onClose={() => {
            setScannerMode(null);
            setActiveSerialItem(null);
          }}
          onScan={handleScannerResult}
        />
      ) : null}

      {/* Reject / Recount Modal */}
      <Modal
        visible={rejectModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Request Recount</Text>
            <Text style={styles.modalSubtitle}>
              Explain why this count is rejected or requires a recount.
            </Text>

            <TextInput
              style={styles.reasonInput}
              placeholder="e.g. Discrepancy in Bay 01 cold storage"
              value={rejectionReason}
              onChangeText={setRejectionReason}
              multiline
            />

            <View style={styles.modalButtonsRow}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setRejectModalVisible(false)}>
                <Text style={styles.modalCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalRejectConfirmBtn}
                disabled={actionLoading === 'reject'}
                onPress={handleReject}>
                {actionLoading === 'reject' ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.modalRejectConfirmBtnText}>Confirm Recount</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: '#6B7280',
  },
  headerCard: {
    backgroundColor: '#1E3A8A',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  headerPiNo: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#BFDBFE',
    marginTop: 2,
    fontWeight: '600',
  },
  headerStatusTag: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  headerStatusText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  pipelineContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.15)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.15)',
    marginBottom: 12,
  },
  pipelineStep: {
    alignItems: 'center',
    flex: 1,
  },
  pipelineDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  pipelineDotCompleted: {
    backgroundColor: '#10B981',
  },
  pipelineDotCurrent: {
    backgroundColor: '#60A5FA',
  },
  pipelineDotText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#93C5FD',
  },
  pipelineDotTextActive: {
    color: '#FFFFFF',
  },
  pipelineLabel: {
    fontSize: 9,
    fontWeight: '600',
    color: '#BFDBFE',
  },
  pipelineLabelCurrent: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  progressBox: {
    marginTop: 2,
  },
  progressHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  progressTitle: {
    fontSize: 11,
    color: '#BFDBFE',
    fontWeight: '600',
  },
  progressNum: {
    fontSize: 11,
    color: '#FFFFFF',
    fontWeight: '800',
  },
  progressBarBg: {
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#34D399',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 12,
    elevation: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 14,
  },
  primaryBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 10,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  generatedBadge: {
    backgroundColor: '#ECFDF5',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    alignItems: 'center',
  },
  generatedBadgeText: {
    color: '#065F46',
    fontWeight: '700',
    fontSize: 13,
  },
  startCountingBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 10,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  startCountingBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  toolsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 12,
  },
  guidedScannerLaunchBtn: {
    backgroundColor: '#1E3A8A',
    borderRadius: 10,
    padding: 14,
    marginBottom: 14,
    alignItems: 'center',
    elevation: 2,
  },
  guidedScannerLaunchBtnTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  guidedScannerLaunchBtnSubtitle: {
    color: '#BFDBFE',
    fontSize: 11,
    marginTop: 2,
    fontWeight: '600',
  },
  toolsTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 8,
  },
  inputWithScannerRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  textInput: {
    flex: 1,
    height: 42,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 13,
    color: '#111827',
    backgroundColor: '#FFFFFF',
  },
  scannerIconBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 12,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scannerIconText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  clearFilterBtn: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 12,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearFilterBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  binChip: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  binChipSelected: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  binChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  binChipTextSelected: {
    color: '#FFFFFF',
  },
  continuousScanBtn: {
    backgroundColor: '#4F46E5',
    borderRadius: 8,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
  },
  continuousScanBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  itemsSection: {
    marginBottom: 16,
  },
  itemsHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  itemsHeaderTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#374151',
  },
  saveAllTopBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  saveAllTopBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  itemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    marginBottom: 10,
    elevation: 1,
  },
  itemCardCounted: {
    borderColor: '#93C5FD',
    backgroundColor: '#F8FAFC',
  },
  itemCardDiscrepant: {
    borderColor: '#FCA5A5',
    backgroundColor: '#FEF2F2',
  },
  itemTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  binBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  binBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  statusTagsWrap: {
    flexDirection: 'row',
    gap: 4,
  },
  serialManagedTag: {
    backgroundColor: '#FDF2F8',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  serialManagedTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#BE185D',
  },
  countedTag: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  countedTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#15803D',
  },
  discrepantTag: {
    backgroundColor: '#FEE2E2',
  },
  discrepantTagText: {
    color: '#B91C1C',
  },
  pendingTag: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  pendingTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#6B7280',
  },
  materialCode: {
    fontSize: 14,
    fontWeight: '800',
    color: '#111827',
  },
  materialName: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 1,
  },
  extraInfoRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  extraInfoText: {
    fontSize: 11,
    color: '#4B5563',
    fontWeight: '600',
  },
  bookQtyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  bookQtyLabel: {
    fontSize: 11,
    color: '#6B7280',
    fontWeight: '600',
  },
  bookQtyValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1F2937',
  },
  serialBox: {
    backgroundColor: '#FDF2F8',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#FBCFE8',
    marginTop: 8,
  },
  serialBoxHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  serialBoxTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#9D174D',
  },
  quickMarkText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
  },
  serialInputRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  serialTextInput: {
    flex: 1,
    height: 38,
    borderWidth: 1,
    borderColor: '#F472B6',
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    fontSize: 12,
    fontWeight: '600',
  },
  addSerialBtn: {
    backgroundColor: '#DB2777',
    paddingHorizontal: 12,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addSerialBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  continuousSerialCameraBtn: {
    backgroundColor: '#9D174D',
    borderRadius: 6,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  continuousSerialCameraBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  scannedChipsContainer: {
    marginBottom: 6,
  },
  scannedChipsLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#831843',
    marginBottom: 4,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  serialChip: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  serialChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#166534',
  },
  serialChipRemove: {
    padding: 2,
  },
  serialChipRemoveText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#DC2626',
  },
  systemSerialsSection: {
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#FCE7F3',
  },
  systemSerialsLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#9D174D',
    marginBottom: 4,
  },
  systemSerialChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F472B6',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  systemSerialChipScanned: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
  },
  systemSerialChipText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#831843',
  },
  systemSerialChipTextScanned: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  serialSaveRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#FCE7F3',
  },
  serialCountSummary: {
    fontSize: 12,
    color: '#831843',
  },
  countControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  countInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  countInputLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#374151',
  },
  countInput: {
    flex: 1,
    height: 36,
    borderWidth: 1,
    borderColor: '#93C5FD',
    borderRadius: 6,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 6,
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
    color: '#111827',
  },
  countInputZero: {
    backgroundColor: '#F3F4F6',
    borderColor: '#D1D5DB',
  },
  uomText: {
    fontSize: 10,
    color: '#6B7280',
    fontWeight: '600',
  },
  zeroBtn: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  zeroBtnSelected: {
    backgroundColor: '#1E3A8A',
    borderColor: '#1E3A8A',
  },
  zeroBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#374151',
  },
  zeroBtnTextSelected: {
    color: '#FFFFFF',
  },
  matchBookBtn: {
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  matchBookBtnText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#1D4ED8',
  },
  singleSaveBtn: {
    backgroundColor: '#10B981',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  singleSaveBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  readOnlyCountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  readOnlyCountLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  readOnlyCountValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#059669',
  },
  bottomActionsWrap: {
    marginTop: 10,
    marginBottom: 20,
  },
  submitApprovalBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 12,
    minHeight: 52,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
  },
  submitApprovalBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  approvalBtnsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  rejectBtn: {
    flex: 1,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rejectBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  approveBtn: {
    flex: 1,
    backgroundColor: '#059669',
    borderRadius: 10,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  approveBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  postAdjBtn: {
    backgroundColor: '#7C3AED',
    borderRadius: 12,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
  },
  postAdjBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 360,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 12,
  },
  reasonInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    padding: 10,
    height: 80,
    textAlignVertical: 'top',
    fontSize: 13,
    marginBottom: 16,
  },
  modalButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modalCancelBtn: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCancelBtnText: {
    color: '#374151',
    fontWeight: '700',
    fontSize: 13,
  },
  modalRejectConfirmBtn: {
    flex: 1,
    backgroundColor: '#EF4444',
    borderRadius: 8,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalRejectConfirmBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
});
