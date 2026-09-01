import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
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
} from '../api/physicalInventoryService';

const STATUS_FILTERS = [
  {key: 'ALL', label: 'All'},
  {key: 'DRAFT', label: 'Draft'},
  {key: 'COUNTING', label: 'Counting'},
  {key: 'RECOUNT_REQUIRED', label: 'Recount'},
  {key: 'PENDING_APPROVAL', label: 'Approval'},
  {key: 'APPROVED', label: 'Approved'},
  {key: 'COMPLETED', label: 'Completed'},
];

function getStatusBadgeStyle(status: string) {
  switch (status) {
    case 'DRAFT':
      return {bg: '#F1F5F9', text: '#475569', border: '#CBD5E1'};
    case 'COUNTING':
      return {bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE'};
    case 'RECOUNT_REQUIRED':
      return {bg: '#FEF3C7', text: '#B45309', border: '#FDE68A'};
    case 'PENDING_APPROVAL':
      return {bg: '#FAF5FF', text: '#7E22CE', border: '#E9D5FF'};
    case 'APPROVED':
      return {bg: '#F0FDFA', text: '#0F766E', border: '#99F6E4'};
    case 'POSTED':
    case 'COMPLETED':
      return {bg: '#ECFDF5', text: '#047857', border: '#A7F3D0'};
    case 'CANCELLED':
      return {bg: '#FFF1F2', text: '#BE123C', border: '#FECDD3'};
    default:
      return {bg: '#F3F4F6', text: '#374151', border: '#E5E7EB'};
  }
}

export default function PhysicalInventoryScreen({navigation}: any) {
  const [documents, setDocuments] = useState<PhysicalInventoryDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Create Document Modal State
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [creating, setCreating] = useState(false);
  const [plants, setPlants] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [selectedPlantId, setSelectedPlantId] = useState<number | null>(null);
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('');
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
  );
  const [remarks, setRemarks] = useState('');

  const loadDocuments = useCallback(async () => {
    try {
      setLoading(true);
      const docs = await PhysicalInventoryService.listDocuments({
        status: statusFilter !== 'ALL' ? statusFilter : undefined,
        limit: 200,
      });
      setDocuments(docs);
    } catch (err: any) {
      console.log('Error loading physical inventory docs:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [statusFilter]);

  const loadOptions = async () => {
    try {
      const opts = await PhysicalInventoryService.getFormOptions();
      if (opts?.plants && Array.isArray(opts.plants)) {
        setPlants(opts.plants);
        if (opts.plants.length > 0 && selectedPlantId === null) {
          setSelectedPlantId(opts.plants[0].id);
        }
      }
      if (opts?.warehouses && Array.isArray(opts.warehouses)) {
        setWarehouses(opts.warehouses);
      }
    } catch (err) {
      console.log('Failed to load form options:', err);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadDocuments();
    }, [loadDocuments]),
  );

  useEffect(() => {
    loadOptions();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadDocuments();
  };

  // Filter warehouses by selected plant
  const filteredWarehouses = useMemo(() => {
    if (!selectedPlantId) return warehouses;
    return warehouses.filter(w => Number(w.plant_id) === Number(selectedPlantId));
  }, [warehouses, selectedPlantId]);

  useEffect(() => {
    if (filteredWarehouses.length > 0) {
      setSelectedWarehouseId(filteredWarehouses[0].id);
    } else {
      setSelectedWarehouseId('');
    }
  }, [filteredWarehouses]);

  // Client-side search filtering
  const filteredDocuments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return documents;
    return documents.filter(
      doc =>
        doc.pi_no.toLowerCase().includes(query) ||
        (doc.plant_code && doc.plant_code.toLowerCase().includes(query)) ||
        (doc.warehouse_code && doc.warehouse_code.toLowerCase().includes(query)) ||
        (doc.warehouse_name && doc.warehouse_name.toLowerCase().includes(query)),
    );
  }, [documents, searchQuery]);

  // Stats Counters
  const stats = useMemo(() => {
    return {
      total: documents.length,
      counting: documents.filter(d => d.status === 'COUNTING').length,
      recount: documents.filter(d => d.status === 'RECOUNT_REQUIRED').length,
      approval: documents.filter(d => d.status === 'PENDING_APPROVAL').length,
      completed: documents.filter(d => d.status === 'COMPLETED' || d.status === 'POSTED').length,
    };
  }, [documents]);

  const handleCreateDocument = async () => {
    if (!selectedPlantId) {
      Alert.alert('Validation', 'Please select a Plant.');
      return;
    }
    if (!selectedWarehouseId) {
      Alert.alert('Validation', 'Please select a Warehouse.');
      return;
    }

    try {
      setCreating(true);
      const created = await PhysicalInventoryService.createDocument({
        plant_id: selectedPlantId,
        warehouse_id: selectedWarehouseId,
        count_due_date: dueDate || undefined,
        freeze_book_qty: true,
        remarks: remarks.trim() || undefined,
      });

      setCreateModalVisible(false);
      setRemarks('');
      await loadDocuments();

      // Navigate straight into the created document
      navigation.navigate('PhysicalInventoryDetail', {documentId: created.id});
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail?.msg ||
        err?.response?.data?.detail ||
        'Failed to create inventory count document.';
      Alert.alert('Error', typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setCreating(false);
    }
  };

  const renderDocCard = ({item}: {item: PhysicalInventoryDocument}) => {
    const badge = getStatusBadgeStyle(item.status);
    const countedProgress =
      item.item_count > 0 ? `${item.counted_item_count} / ${item.item_count} Counted` : 'No Items Yet';

    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.7}
        onPress={() =>
          navigation.navigate('PhysicalInventoryDetail', {documentId: item.id})
        }>
        <View style={styles.cardTopRow}>
          <View style={{flex: 1}}>
            <Text style={styles.piNo}>{item.pi_no}</Text>
            <Text style={styles.warehouseText}>
              {item.warehouse_code || 'WH'} • {item.plant_code || 'PLANT'}
            </Text>
          </View>
          <View
            style={[
              styles.statusBadge,
              {backgroundColor: badge.bg, borderColor: badge.border},
            ]}>
            <Text style={[styles.statusBadgeText, {color: badge.text}]}>
              {item.status.replace(/_/g, ' ')}
            </Text>
          </View>
        </View>

        <View style={styles.cardDivider} />

        <View style={styles.cardDetailsRow}>
          <View style={styles.detailCol}>
            <Text style={styles.detailLabel}>Items Progress</Text>
            <Text style={styles.detailValue}>{countedProgress}</Text>
          </View>

          {item.difference_item_count > 0 && (
            <View style={styles.detailCol}>
              <Text style={styles.detailLabel}>Discrepancies</Text>
              <Text style={[styles.detailValue, {color: '#DC2626'}]}>
                {item.difference_item_count} Item{item.difference_item_count > 1 ? 's' : ''}
              </Text>
            </View>
          )}

          <View style={styles.detailCol}>
            <Text style={styles.detailLabel}>Due Date</Text>
            <Text style={styles.detailValue}>
              {item.count_due_date ? item.count_due_date.split('T')[0] : '—'}
            </Text>
          </View>
        </View>

        <View style={styles.cardActionRow}>
          <Text style={styles.tapToOpenText}>Tap to start / review count →</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Search & Header Stats */}
      <View style={styles.headerSection}>
        {/* Quick Stats Grid */}
        <View style={styles.statsGrid}>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{stats.total}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={[styles.statBox, {borderColor: '#BFDBFE'}]}>
            <Text style={[styles.statNum, {color: '#1D4ED8'}]}>{stats.counting}</Text>
            <Text style={styles.statLabel}>Counting</Text>
          </View>
          <View style={[styles.statBox, {borderColor: '#FDE68A'}]}>
            <Text style={[styles.statNum, {color: '#B45309'}]}>{stats.recount}</Text>
            <Text style={styles.statLabel}>Recount</Text>
          </View>
          <View style={[styles.statBox, {borderColor: '#E9D5FF'}]}>
            <Text style={[styles.statNum, {color: '#7E22CE'}]}>{stats.approval}</Text>
            <Text style={styles.statLabel}>Approval</Text>
          </View>
        </View>

        {/* Search Input */}
        <View style={styles.searchRow}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search PI number, warehouse, plant..."
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          <TouchableOpacity
            style={styles.createBtn}
            onPress={() => setCreateModalVisible(true)}>
            <Text style={styles.createBtnText}>+ New</Text>
          </TouchableOpacity>
        </View>

        {/* Status Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filterScrollContent}>
          {STATUS_FILTERS.map(f => {
            const isSelected = statusFilter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                style={[
                  styles.filterChip,
                  isSelected && styles.filterChipSelected,
                ]}
                onPress={() => setStatusFilter(f.key)}>
                <Text
                  style={[
                    styles.filterChipText,
                    isSelected && styles.filterChipTextSelected,
                  ]}>
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Document List */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#1E3A8A" />
          <Text style={styles.loadingText}>Loading inventory count documents...</Text>
        </View>
      ) : filteredDocuments.length === 0 ? (
        <View style={styles.centerContainer}>
          <Text style={styles.emptyTitle}>No Count Documents Found</Text>
          <Text style={styles.emptySubtitle}>
            {searchQuery
              ? `No matching documents for "${searchQuery}"`
              : 'Tap "+ New" to create a physical inventory count.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredDocuments}
          keyExtractor={item => item.id}
          renderItem={renderDocCard}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        />
      )}

      {/* Create Physical Inventory Modal */}
      <Modal
        visible={createModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setCreateModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>New Inventory Count</Text>
              <TouchableOpacity onPress={() => setCreateModalVisible(false)}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Plant Selection */}
              <Text style={styles.fieldLabel}>Plant *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom: 12}}>
                <View style={styles.chipsRow}>
                  {plants.map(p => {
                    const isSelected = selectedPlantId === p.id;
                    return (
                      <TouchableOpacity
                        key={p.id}
                        style={[styles.modalChip, isSelected && styles.modalChipSelected]}
                        onPress={() => setSelectedPlantId(p.id)}>
                        <Text
                          style={[
                            styles.modalChipText,
                            isSelected && styles.modalChipTextSelected,
                          ]}>
                          {p.code || p.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>

              {/* Warehouse Selection */}
              <Text style={styles.fieldLabel}>Warehouse *</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom: 12}}>
                <View style={styles.chipsRow}>
                  {filteredWarehouses.map(w => {
                    const isSelected = selectedWarehouseId === w.id;
                    return (
                      <TouchableOpacity
                        key={w.id}
                        style={[styles.modalChip, isSelected && styles.modalChipSelected]}
                        onPress={() => setSelectedWarehouseId(w.id)}>
                        <Text
                          style={[
                            styles.modalChipText,
                            isSelected && styles.modalChipTextSelected,
                          ]}>
                          {w.warehouse_code || w.warehouse_name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>

              {/* Due Date */}
              <Text style={styles.fieldLabel}>Count Due Date (YYYY-MM-DD)</Text>
              <TextInput
                style={styles.modalInput}
                value={dueDate}
                onChangeText={setDueDate}
                placeholder="YYYY-MM-DD"
              />

              {/* Remarks */}
              <Text style={styles.fieldLabel}>Remarks (Optional)</Text>
              <TextInput
                style={[styles.modalInput, {height: 60, textAlignVertical: 'top'}]}
                value={remarks}
                onChangeText={setRemarks}
                placeholder="e.g. Monthly cycle count bay 01"
                multiline
              />

              <TouchableOpacity
                style={[styles.modalSubmitBtn, creating && styles.disabledBtn]}
                disabled={creating}
                onPress={handleCreateDocument}>
                {creating ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.modalSubmitBtnText}>Create Count Document</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  headerSection: {
    backgroundColor: '#1E3A8A',
    paddingTop: 12,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statNum: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1E293B',
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    height: 42,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 13,
    color: '#111827',
  },
  createBtn: {
    backgroundColor: '#10B981',
    paddingHorizontal: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  createBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  filterScroll: {
    marginTop: 2,
  },
  filterScrollContent: {
    gap: 6,
  },
  filterChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  filterChipSelected: {
    backgroundColor: '#FFFFFF',
  },
  filterChipText: {
    color: '#E0E7FF',
    fontSize: 12,
    fontWeight: '700',
  },
  filterChipTextSelected: {
    color: '#1E3A8A',
    fontWeight: '800',
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    elevation: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  piNo: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1E3A8A',
  },
  warehouseText: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
    fontWeight: '600',
  },
  statusBadge: {
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: 10,
  },
  cardDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  detailCol: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 11,
    color: '#9CA3AF',
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1F2937',
    marginTop: 2,
  },
  cardActionRow: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F9FAFB',
    alignItems: 'flex-end',
  },
  tapToOpenText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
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
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#374151',
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#9CA3AF',
    textAlign: 'center',
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '85%',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
  },
  modalCloseText: {
    fontSize: 18,
    color: '#6B7280',
    fontWeight: '800',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 6,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modalChip: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  modalChipSelected: {
    backgroundColor: '#1E3A8A',
    borderColor: '#1E3A8A',
  },
  modalChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#374151',
  },
  modalChipTextSelected: {
    color: '#FFFFFF',
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 13,
    color: '#111827',
    marginBottom: 14,
  },
  modalSubmitBtn: {
    backgroundColor: '#16A34A',
    borderRadius: 10,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 16,
  },
  disabledBtn: {
    backgroundColor: '#9CA3AF',
  },
  modalSubmitBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
});