import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
} from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import LabelService from '../../api/labelService';
import { ListFilterBar } from '../../components/common/ListFilterBar';
import { ListPanel } from '../../components/common/ListPanel';
import { Colors } from '../../constants';

function getItemTimestamp(item: any): number | null {
  const dateStr =
    item?.created_at ??
    item?.document_date ??
    item?.posting_date ??
    item?.gr_date ??
    item?.date ??
    item?.updated_at;

  if (!dateStr) {
    return null;
  }

  const time = new Date(dateStr).getTime();
  return Number.isNaN(time) ? null : time;
}

function compareItemsDescending(left: any, right: any): number {
  const leftTime = getItemTimestamp(left);
  const rightTime = getItemTimestamp(right);

  if (leftTime !== null && rightTime !== null) {
    if (rightTime !== leftTime) {
      return rightTime - leftTime;
    }
  } else if (leftTime !== null) {
    return -1;
  } else if (rightTime !== null) {
    return 1;
  }

  const leftDoc = String(left?.document_no ?? '');
  const rightDoc = String(right?.document_no ?? '');
  return rightDoc.localeCompare(leftDoc, undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

function formatListDate(value?: string | null) {
  if (!value) {
    return '';
  }

  const raw = String(value).trim();
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    return `${iso[3]}.${iso[2]}.${iso[1]}`;
  }

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    return raw;
  }

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${date.getFullYear()}`;
}

function displayMovementCode(code?: string | null) {
  const raw = String(code || '').trim();
  if (!raw) {
    return '';
  }
  const last = raw.split('-').pop() || raw;
  return /^\d+$/.test(last) ? last : raw;
}

function groupPendingPrint(items: any[]) {
  const groups = new Map<string, any[]>();
  items.forEach(item => {
    const key = String(item.document_id || item.document_no || item.item_id);
    const lines = groups.get(key) ?? [];
    lines.push(item);
    groups.set(key, lines);
  });

  return Array.from(groups.entries()).map(([key, lines]) => {
    lines.sort(
      (left, right) => Number(left.line_no || 0) - Number(right.line_no || 0),
    );
    return { key, lines };
  });
}

function materialLabel(item: any) {
  return [item?.material_code, item?.material_name]
    .map(value => String(value || '').trim())
    .filter(Boolean)
    .join(' - ');
}

function groupDateLabel(group: { lines: any[] }) {
  return formatListDate(
    group.lines[0]?.posting_date ||
      group.lines[0]?.document_date ||
      group.lines[0]?.created_at,
  );
}

function dateSortValue(value: string) {
  const [day, month, year] = value.split('.').map(Number);
  if (!year || !month || !day) {
    return null;
  }
  return year * 10000 + month * 100 + day;
}

type ViewSettings = {
  sortOrder: 'asc' | 'desc';
  sortBy: 'material' | 'supplier';
  material: string | null;
  supplier: string | null;
  dateFrom: string;
  dateTo: string;
};

const DEFAULT_SETTINGS: ViewSettings = {
  sortOrder: 'asc',
  sortBy: 'material',
  material: null,
  supplier: null,
  dateFrom: '',
  dateTo: '',
};

function formatSupplier(item: any) {
  const code = String(item.supplier_code || '').trim();
  const name = String(item.supplier_name || '').trim();
  if (code && name) {
    return `${code} - ${name}`;
  }
  return code || name || '—';
}

export default function PrintScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [settings, setSettings] = useState<ViewSettings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'sort' | 'filter' | 'date'>('sort');
  const [filterField, setFilterField] = useState<'material' | 'supplier' | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => new Date());

  useFocusEffect(
    useCallback(() => {
      loadPendingPrint();
    }, []),
  );

  const loadPendingPrint = async () => {
    try {
      setLoading(true);

      const response = await LabelService.getPendingPrint();

      console.log('Pending Print Response:', response);

      const list = Array.isArray(response) ? response : [];
      const sorted = [...list].sort(compareItemsDescending);

      setData(sorted);
    } catch (error) {
      console.log('Pending Print Error:', error);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  const materialOptions = useMemo(() => {
    const labels = new Set<string>();
    data.forEach(item => {
      const label = materialLabel(item);
      if (label) {
        labels.add(label);
      }
    });
    return Array.from(labels).sort((left, right) =>
      left.localeCompare(right, undefined, { numeric: true, sensitivity: 'base' }),
    );
  }, [data]);

  const supplierOptions = useMemo(() => {
    const vendors = new Set<string>();
    data.forEach(item => {
      const label = formatSupplier(item);
      if (label !== '—') {
        vendors.add(label);
      }
    });
    return Array.from(vendors).sort((left, right) =>
      left.localeCompare(right, undefined, { numeric: true, sensitivity: 'base' }),
    );
  }, [data]);

  const groups = useMemo(() => groupPendingPrint(data), [data]);

  const filteredData = useMemo(() => {
    const query = search.trim().toLowerCase();
    const fromDay = dateSortValue(settings.dateFrom);
    const toDay = dateSortValue(settings.dateTo);

    const matched = groups.filter(group => {
      const vendor = formatSupplier(group.lines[0]);
      const materials = group.lines.map((line: any) => materialLabel(line));
      const groupDay = dateSortValue(groupDateLabel(group));

      if (settings.material && !materials.includes(settings.material)) {
        return false;
      }
      if (settings.supplier && vendor !== settings.supplier) {
        return false;
      }
      if (fromDay != null && (groupDay == null || groupDay < fromDay)) {
        return false;
      }
      if (toDay != null && (groupDay == null || groupDay > toDay)) {
        return false;
      }
      if (!query) {
        return true;
      }

      return group.lines.some((item: any) => {
        const haystack = [
          item.document_no,
          item.line_no,
          item.material_code,
          item.material_name,
          item.supplier_code,
          item.supplier_name,
          item.movement_code,
          displayMovementCode(item.movement_code),
          vendor,
        ]
          .filter(value => value != null && value !== '')
          .join(' ')
          .toLowerCase();
        return haystack.includes(query);
      });
    });

    const sortKey = (group: { lines: any[] }) =>
      settings.sortBy === 'material'
        ? group.lines
            .map((line: any) => materialLabel(line))
            .filter(Boolean)
            .sort((left: string, right: string) =>
              left.localeCompare(right, undefined, { numeric: true, sensitivity: 'base' }),
            )[0] || ''
        : formatSupplier(group.lines[0]);

    return [...matched].sort((left, right) => {
      const compared = sortKey(left).localeCompare(sortKey(right), undefined, {
        numeric: true,
        sensitivity: 'base',
      });
      return settings.sortOrder === 'asc' ? compared : -compared;
    });
  }, [groups, search, settings]);

  const filterActive =
    settings.sortOrder !== DEFAULT_SETTINGS.sortOrder ||
    settings.sortBy !== DEFAULT_SETTINGS.sortBy ||
    Boolean(
      settings.material ||
        settings.supplier ||
        settings.dateFrom.trim() ||
        settings.dateTo.trim(),
    );

  const openSettings = () => {
    setSettingsTab('sort');
    setFilterField(null);
    setCalendarOpen(false);
    setSettingsOpen(true);
  };

  const clearAllSettings = () => {
    setSettings(DEFAULT_SETTINGS);
    setFilterField(null);
    setCalendarOpen(false);
  };

  const chooseDate = (time: number) => {
    const date = new Date(time);
    const text = `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`;
    const pickedDay = dateSortValue(text);
    setSettings(current => {
      const fromDay = dateSortValue(current.dateFrom);
      if (!current.dateFrom || current.dateTo || fromDay == null || pickedDay == null) {
        return { ...current, dateFrom: text, dateTo: '' };
      }
      if (pickedDay < fromDay) {
        return { ...current, dateFrom: text, dateTo: current.dateFrom };
      }
      return { ...current, dateTo: text };
    });
  };

  const calendarCells = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const leading = (new Date(year, month, 1).getDay() + 6) % 7;
    const days = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: leading + days }, (_, index) => {
      const day = index - leading + 1;
      if (day < 1) {
        return {
          key: `pad-${index}`,
          day: null as number | null,
          time: null as number | null,
          sortDay: null as number | null,
        };
      }
      return {
        key: `day-${day}`,
        day,
        time: new Date(year, month, day).getTime(),
        sortDay: year * 10000 + (month + 1) * 100 + day,
      };
    });
  }, [visibleMonth]);
  const selectedFromDay = dateSortValue(settings.dateFrom);
  const selectedToDay = dateSortValue(settings.dateTo);
  const dateRangeText = settings.dateTo
    ? `${settings.dateFrom} - ${settings.dateTo}`
    : settings.dateFrom;
  const monthLabel = visibleMonth.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const renderItem = ({ item: group }: any) => {
    const item = group.lines[0];
    const dateLabel = formatListDate(
      item.posting_date || item.document_date || item.created_at,
    );
    const supplier = formatSupplier(item);

    return (
      <TouchableOpacity
        style={styles.row}
        activeOpacity={0.7}
        onPress={() =>
          navigation.navigate('PrintDetail', {
            item,
            lines: group.lines,
          })
        }>
        <View style={styles.rowTop}>
          <Text style={styles.grNo}>
            <Text style={styles.fieldTitle}>GR NO: </Text>
            {item.document_no || '—'}
          </Text>
          {dateLabel ? <Text style={styles.date}>{dateLabel}</Text> : null}
        </View>
        <Text style={styles.line}>
          <Text style={styles.fieldTitle}>Supplier: </Text>
          {supplier}
        </Text>
        <Text style={styles.line}>
          <Text style={styles.fieldTitle}>Pending Items: </Text>
          {group.lines.length}
        </Text>
        <Text style={styles.line}>
          <Text style={styles.fieldTitle}>Total Items: </Text>
          {item.total_items ?? group.lines.length}
        </Text>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <ListFilterBar
        value={search}
        onChangeText={setSearch}
        filterActive={filterActive}
        onFilterPress={openSettings}
      />

      <ListPanel
        data={filteredData}
        renderItem={renderItem}
        keyExtractor={item => item.key}
        emptyText={
          data.length ? 'No matching goods receipts.' : 'No pending labels found.'
        }
      />

      <Modal
        visible={settingsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSettingsOpen(false)}>
        <Pressable style={styles.settingsBackdrop} onPress={() => setSettingsOpen(false)}>
          <Pressable style={styles.settingsCard} onPress={() => {}}>
            <View style={styles.settingsHeader}>
              <Text style={styles.settingsTitle}>View Settings</Text>
              <TouchableOpacity
                style={styles.resetButton}
                onPress={clearAllSettings}>
                <Text style={styles.resetText}>Clear All</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.tabRow}>
              <TouchableOpacity
                style={[styles.tabButton, settingsTab === 'sort' && styles.tabButtonSelected]}
                onPress={() => setSettingsTab('sort')}>
                <SortIcon color={settingsTab === 'sort' ? '#FFFFFF' : '#2B6CB0'} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tabButton, settingsTab === 'filter' && styles.tabButtonSelected]}
                onPress={() => setSettingsTab('filter')}>
                <FilterTabIcon color={settingsTab === 'filter' ? '#FFFFFF' : '#2B6CB0'} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tabButton, settingsTab === 'date' && styles.tabButtonSelected]}
                onPress={() => setSettingsTab('date')}>
                <DateTabIcon color={settingsTab === 'date' ? '#FFFFFF' : '#2B6CB0'} />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.settingsBody}
              contentContainerStyle={styles.settingsBodyContent}
              keyboardShouldPersistTaps="handled">
              {settingsTab === 'sort' ? (
                <>
                  <Text style={styles.sectionLabel}>Sort Order</Text>
                  <SettingsRadio
                    label="Ascending"
                    selected={settings.sortOrder === 'asc'}
                    onPress={() => setSettings(current => ({ ...current, sortOrder: 'asc' }))}
                  />
                  <SettingsRadio
                    label="Descending"
                    selected={settings.sortOrder === 'desc'}
                    onPress={() => setSettings(current => ({ ...current, sortOrder: 'desc' }))}
                  />
                  <Text style={styles.sectionLabel}>Sort By</Text>
                  <SettingsRadio
                    label="Material-Material Description"
                    selected={settings.sortBy === 'material'}
                    onPress={() => setSettings(current => ({ ...current, sortBy: 'material' }))}
                  />
                  <SettingsRadio
                    label="Supplier-Supplier Name"
                    selected={settings.sortBy === 'supplier'}
                    onPress={() => setSettings(current => ({ ...current, sortBy: 'supplier' }))}
                  />
                </>
              ) : null}

              {settingsTab === 'filter' ? (
                <>
                  <Text style={styles.sectionLabel}>Filter By</Text>
                  <TouchableOpacity
                    style={styles.filterRow}
                    onPress={() =>
                      setFilterField(current => (current === 'material' ? null : 'material'))
                    }>
                    <Text style={styles.filterRowText}>Material - Material Description</Text>
                    {settings.material ? (
                      <Text style={styles.filterRowValue}>{settings.material}</Text>
                    ) : null}
                  </TouchableOpacity>
                  {filterField === 'material' ? (
                    <ValueList
                      options={materialOptions}
                      selected={settings.material}
                      onSelect={value =>
                        setSettings(current => ({ ...current, material: value }))
                      }
                    />
                  ) : null}
                  <TouchableOpacity
                    style={styles.filterRow}
                    onPress={() =>
                      setFilterField(current => (current === 'supplier' ? null : 'supplier'))
                    }>
                    <Text style={styles.filterRowText}>Supplier-Supplier Name</Text>
                    {settings.supplier ? (
                      <Text style={styles.filterRowValue}>{settings.supplier}</Text>
                    ) : null}
                  </TouchableOpacity>
                  {filterField === 'supplier' ? (
                    <ValueList
                      options={supplierOptions}
                      selected={settings.supplier}
                      onSelect={value =>
                        setSettings(current => ({ ...current, supplier: value }))
                      }
                    />
                  ) : null}
                </>
              ) : null}

              {settingsTab === 'date' ? (
                <>
                  <View style={styles.dateSearch}>
                    <TextInput
                      value={dateRangeText}
                      onChangeText={text => {
                        const cleaned = text.replace(/[^\d.\s-]/g, '').slice(0, 23);
                        const [fromPart = '', toPart = ''] = cleaned.split('-');
                        setSettings(current => ({
                          ...current,
                          dateFrom: fromPart.trim().slice(0, 10),
                          dateTo: toPart.trim().slice(0, 10),
                        }));
                      }}
                      onFocus={() => setCalendarOpen(true)}
                      placeholder="Search date from - to..."
                      placeholderTextColor="#9AA3B2"
                      keyboardType="number-pad"
                      style={styles.dateInput}
                    />
                    <TouchableOpacity
                      onPress={() => setCalendarOpen(current => !current)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <DateTabIcon color="#2B6CB0" />
                    </TouchableOpacity>
                  </View>
                  {calendarOpen ? (
                    <View style={styles.calendar}>
                      <View style={styles.calendarHeader}>
                        <TouchableOpacity
                          onPress={() =>
                            setVisibleMonth(
                              current => new Date(current.getFullYear(), current.getMonth() - 1, 1),
                            )
                          }>
                          <Text style={styles.calendarNav}>‹</Text>
                        </TouchableOpacity>
                        <Text style={styles.calendarTitle}>{monthLabel}</Text>
                        <TouchableOpacity
                          onPress={() =>
                            setVisibleMonth(
                              current => new Date(current.getFullYear(), current.getMonth() + 1, 1),
                            )
                          }>
                          <Text style={styles.calendarNav}>›</Text>
                        </TouchableOpacity>
                      </View>
                      <View style={styles.weekRow}>
                        {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(label => (
                          <Text key={label} style={styles.weekDay}>
                            {label}
                          </Text>
                        ))}
                      </View>
                      <View style={styles.dayGrid}>
                        {calendarCells.map(cell => {
                          const isEdge =
                            cell.sortDay != null &&
                            (cell.sortDay === selectedFromDay ||
                              cell.sortDay === selectedToDay);
                          const isBetween =
                            cell.sortDay != null &&
                            selectedFromDay != null &&
                            selectedToDay != null &&
                            cell.sortDay > selectedFromDay &&
                            cell.sortDay < selectedToDay;
                          return (
                            <TouchableOpacity
                              key={cell.key}
                              style={[
                                styles.dayCell,
                                isBetween && styles.dayCellInRange,
                              ]}
                              disabled={cell.day == null}
                              onPress={() => cell.time != null && chooseDate(cell.time)}>
                              <View style={isEdge ? styles.daySelected : undefined}>
                                <Text style={isEdge ? styles.dayTextSelected : styles.dayText}>
                                  {cell.day ?? ''}
                                </Text>
                              </View>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}
                </>
              ) : null}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function SettingsRadio({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.radioRow, selected && styles.radioRowSelected]}
      onPress={onPress}
      activeOpacity={0.7}>
      <View style={[styles.radioOuter, selected && styles.radioOuterSelected]}>
        {selected ? <View style={styles.radioInner} /> : null}
      </View>
      <Text style={styles.radioLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

function ValueList({
  options,
  selected,
  onSelect,
}: {
  options: string[];
  selected: string | null;
  onSelect: (value: string | null) => void;
}) {
  return (
    <ScrollView style={styles.valueList} nestedScrollEnabled>
      <SettingsRadio label="All" selected={!selected} onPress={() => onSelect(null)} />
      {options.map(option => (
        <SettingsRadio
          key={option}
          label={option}
          selected={selected === option}
          onPress={() => onSelect(option)}
        />
      ))}
    </ScrollView>
  );
}

function SortIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M8 7v10M8 7l-3 3M8 7l3 3M16 17V7M16 17l-3-3M16 17l3-3" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function FilterTabIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M4 6h16l-6.2 7.2V19l-3.6 1.6v-7.4L4 6z" stroke={color} strokeWidth={1.7} strokeLinejoin="round" />
    </Svg>
  );
}

function DateTabIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Rect x={4} y={5} width={16} height={14} rx={2} stroke={color} strokeWidth={1.7} />
      <Path d="M8 3.5v3M16 3.5v3M4 9h16" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E7EEF5',
    paddingHorizontal: 12,
    paddingTop: 10,
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#E7EEF5',
  },
  fieldTitle: {
    fontWeight: '700',
    color: '#1A1A1A',
  },
  row: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: Colors.white,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  grNo: {
    flex: 1,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  date: {
    flexShrink: 0,
    marginTop: 1,
    fontSize: 12,
    lineHeight: 18,
    color: '#6B7280',
  },
  line: {
    marginTop: 3,
    fontSize: 13,
    lineHeight: 17,
    color: '#374151',
  },
  settingsBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  settingsCard: {
    backgroundColor: Colors.white,
    maxHeight: '78%',
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#D5DCE3',
  },
  settingsHeader: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
  },
  settingsTitle: {
    fontSize: 16,
    color: '#4B5563',
  },
  resetButton: {
    position: 'absolute',
    right: 14,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  resetText: {
    color: '#2B6CB0',
    fontSize: 14,
    fontWeight: '600',
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: Colors.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#E5E7EB',
  },
  tabButton: {
    width: 42,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
  },
  tabButtonSelected: {
    backgroundColor: '#2B6CB0',
  },
  settingsBody: {
    flexGrow: 0,
    backgroundColor: Colors.white,
  },
  settingsBodyContent: {
    paddingBottom: 4,
  },
  sectionLabel: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    color: '#9CA3AF',
    fontSize: 14,
  },
  radioRow: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E7EB',
  },
  radioRowSelected: {
    backgroundColor: '#E8F1FA',
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#9CA3AF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: '#2B6CB0',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#2B6CB0',
  },
  radioLabel: {
    flex: 1,
    fontSize: 16,
    color: '#1F2937',
  },
  filterRow: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E7EB',
  },
  filterRowText: {
    fontSize: 16,
    color: '#1F2937',
  },
  filterRowValue: {
    marginTop: 2,
    fontSize: 13,
    color: '#6B7280',
  },
  valueList: {
    maxHeight: 180,
    backgroundColor: '#F8FAFC',
  },
  dateSearch: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E7EB',
  },
  dateInput: {
    flex: 1,
    height: 40,
    fontSize: 16,
    color: '#1F2937',
    paddingVertical: 0,
  },
  calendar: {
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  calendarNav: {
    fontSize: 22,
    color: '#374151',
    paddingHorizontal: 8,
  },
  calendarTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937',
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekDay: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    color: '#6B7280',
  },
  dayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.28%',
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellInRange: {
    backgroundColor: '#E8F1FA',
  },
  daySelected: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#2B6CB0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    fontSize: 13,
    color: '#1F2937',
  },
  dayTextSelected: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.white,
  },
});
