import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
} from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import LabelService from '../../api/labelService';
import FilterService, { type FilterKind } from '../../api/filterService';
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

function toIsoDate(value: string): string | undefined {
  const [day, month, year] = value.split('.').map(Number);
  if (!year || !month || !day) {
    return undefined;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function extractCode(label: string | null): string | undefined {
  if (!label) {
    return undefined;
  }
  const code = label.split(' - ')[0]?.trim();
  return code || undefined;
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

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatSupplier(item: any) {
  const code = String(item.supplier_code || '').trim();
  const name = String(item.supplier_name || '').trim();
  if (code && name) {
    return `${code} - ${name}`;
  }
  return code || name || '—';
}

const PAGE_SIZE = 30;

export default function PrintScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [settings, setSettings] = useState<ViewSettings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'sort' | 'filter' | 'date'>('sort');
  const [filterField, setFilterField] = useState<'material' | 'supplier' | null>(null);
  const [visibleMonth, setVisibleMonth] = useState(() => new Date());
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const requestIdRef = useRef(0);
  const offsetRef = useRef(0);
  const hasMoreRef = useRef(true);
  const fetchingRef = useRef(false);
  const hasLoadedOnceRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const buildFilterParams = useCallback(() => {
    const isCustomSort =
      settings.sortOrder !== DEFAULT_SETTINGS.sortOrder ||
      settings.sortBy !== DEFAULT_SETTINGS.sortBy;
    return {
      search: debouncedSearch || undefined,
      material_code: extractCode(settings.material),
      supplier_code: extractCode(settings.supplier),
      date_from: toIsoDate(settings.dateFrom),
      date_to: toIsoDate(settings.dateTo),
      sort_by: isCustomSort ? settings.sortBy : undefined,
      sort_order: isCustomSort ? settings.sortOrder : undefined,
    };
  }, [debouncedSearch, settings]);

  const loadPendingPrint = useCallback(
    async (reset = false) => {
      if (!reset && (fetchingRef.current || !hasMoreRef.current)) {
        return;
      }

      fetchingRef.current = true;
      if (reset) {
        offsetRef.current = 0;
        hasMoreRef.current = true;
        if (!hasLoadedOnceRef.current) {
          setLoading(true);
        }
      } else {
        setLoadingMore(true);
      }

      const nextOffset = reset ? 0 : offsetRef.current;
      const reqId = ++requestIdRef.current;

      try {
        const response = await LabelService.getPendingPrintSummary(
          PAGE_SIZE,
          nextOffset,
          buildFilterParams(),
        );
        if (reqId !== requestIdRef.current) {
          return;
        }
        const list = Array.isArray(response) ? response : [];

        hasLoadedOnceRef.current = true;
        hasMoreRef.current = list.length === PAGE_SIZE;
        offsetRef.current = nextOffset + list.length;

        setData(current => {
          const merged = reset ? list : [...current, ...list];
          const seen = new Set<string>();
          return merged.filter(item => {
            const key = String(item.document_id || item.document_no);
            if (seen.has(key)) {
              return false;
            }
            seen.add(key);
            return true;
          });
        });
      } catch (error) {
        console.log('Pending Print Error:', error);
        if (reset) {
          setData([]);
        }
        hasMoreRef.current = false;
      } finally {
        if (reqId === requestIdRef.current) {
          fetchingRef.current = false;
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [buildFilterParams],
  );

  useEffect(() => {
    FilterService.prefetchFilters();
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadPendingPrint(true);
    }, [loadPendingPrint]),
  );

  const fetchMaterialOptions = useCallback(
    async (query: string, offset: number, limit: number) => {
      const rows = await LabelService.getMaterials({
        search: query || undefined,
        offset,
        limit,
      });
      return rows
        .map((row: any) => materialLabel(row))
        .filter(Boolean);
    },
    [],
  );

  const fetchSupplierOptions = useCallback(
    async (query: string, offset: number, limit: number) => {
      const rows = await LabelService.getSuppliers({
        search: query || undefined,
        offset,
        limit,
      });
      return rows
        .map((row: any) => formatSupplier(row))
        .filter((label: string) => label !== '—');
    },
    [],
  );

  const groups = useMemo(() => groupPendingPrint(data), [data]);

  const activeFilterCount =
    (settings.sortOrder !== DEFAULT_SETTINGS.sortOrder ||
    settings.sortBy !== DEFAULT_SETTINGS.sortBy
      ? 1
      : 0) +
    (settings.material ? 1 : 0) +
    (settings.supplier ? 1 : 0) +
    (settings.dateFrom.trim() || settings.dateTo.trim() ? 1 : 0);

  const filterActive = activeFilterCount > 0;

  const openSettings = () => {
    setSettingsTab('sort');
    setFilterField(null);
    setMonthPickerOpen(false);
    setSettingsOpen(true);
  };

  const clearAllSettings = () => {
    setSettings(DEFAULT_SETTINGS);
    setFilterField(null);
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

  const calendarWeeks = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const leading = (new Date(year, month, 1).getDay() + 6) % 7;
    const days = new Date(year, month + 1, 0).getDate();
    const cells = Array.from({ length: 42 }, (_, index) => {
      const day = index - leading + 1;
      if (day < 1 || day > days) {
        return {
          key: `pad-${index}`,
          day: null as number | null,
          time: null as number | null,
          sortDay: null as number | null,
        };
      }
      return {
        key: `day-${year}-${month}-${day}`,
        day,
        time: new Date(year, month, day).getTime(),
        sortDay: year * 10000 + (month + 1) * 100 + day,
      };
    });

    const weeks: (typeof cells)[] = [];
    for (let i = 0; i < 42; i += 7) {
      weeks.push(cells.slice(i, i + 7));
    }
    return weeks;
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

  const renderItem = useCallback(
    ({ item }: any) => {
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
              document_id: item.document_id,
              document_no: item.document_no,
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
            {item.pending_items ?? 0}
          </Text>
          <Text style={styles.line}>
            <Text style={styles.fieldTitle}>Total Items: </Text>
            {item.total_items ?? item.pending_items ?? 0}
          </Text>
        </TouchableOpacity>
      );
    },
    [navigation],
  );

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
        filterCount={activeFilterCount}
        onFilterPress={openSettings}
      />

      <ListPanel
        data={data}
        renderItem={renderItem}
        keyExtractor={item => String(item.document_id || item.document_no)}
        onEndReached={() => loadPendingPrint(false)}
        ListFooterComponent={
          loadingMore ? (
            <ActivityIndicator
              size="small"
              color={Colors.primary}
              style={{ paddingVertical: 12 }}
            />
          ) : null
        }
        emptyText={
          search.trim() || filterActive
            ? 'No matching goods receipts.'
            : 'No pending labels found.'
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

            <View style={styles.settingsBody}>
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
                      kind="materials"
                      selected={settings.material}
                      placeholder="Search material..."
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
                      kind="suppliers"
                      selected={settings.supplier}
                      placeholder="Search supplier..."
                      onSelect={value =>
                        setSettings(current => ({ ...current, supplier: value }))
                      }
                    />
                  ) : null}
                </>
              ) : null}

              {settingsTab === 'date' ? (
                <View style={styles.dateTabContainer}>
                  <View style={styles.dateSearch}>
                    <DateTabIcon color="#2B6CB0" />
                    <Text
                      style={[
                        styles.dateSummaryText,
                        !dateRangeText && styles.datePlaceholderText,
                      ]}
                      numberOfLines={1}>
                      {dateRangeText || 'Select start and end date'}
                    </Text>
                    {dateRangeText ? (
                      <TouchableOpacity
                        onPress={() =>
                          setSettings(current => ({
                            ...current,
                            dateFrom: '',
                            dateTo: '',
                          }))
                        }
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <Text style={styles.clearDateText}>Clear</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  <View style={styles.calendar}>
                    <View style={styles.calendarHeader}>
                      <TouchableOpacity
                        style={styles.calendarNavBtn}
                        activeOpacity={0.6}
                        onPress={() =>
                          setVisibleMonth(current =>
                            monthPickerOpen
                              ? new Date(current.getFullYear() - 1, current.getMonth(), 1)
                              : new Date(current.getFullYear(), current.getMonth() - 1, 1),
                          )
                        }>
                        <Text style={styles.calendarNav}>‹</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.calendarTitleBtn}
                        activeOpacity={0.6}
                        onPress={() => setMonthPickerOpen(current => !current)}>
                        <Text style={styles.calendarTitle}>
                          {monthPickerOpen
                            ? `${visibleMonth.getFullYear()} ▴`
                            : `${monthLabel} ▾`}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.calendarNavBtn}
                        activeOpacity={0.6}
                        onPress={() =>
                          setVisibleMonth(current =>
                            monthPickerOpen
                              ? new Date(current.getFullYear() + 1, current.getMonth(), 1)
                              : new Date(current.getFullYear(), current.getMonth() + 1, 1),
                          )
                        }>
                        <Text style={styles.calendarNav}>›</Text>
                      </TouchableOpacity>
                    </View>
                    {monthPickerOpen ? (
                      <View style={styles.monthGrid}>
                        {MONTH_NAMES.map((name, idx) => {
                          const isCurrent = visibleMonth.getMonth() === idx;
                          return (
                            <TouchableOpacity
                              key={name}
                              activeOpacity={0.7}
                              style={[
                                styles.monthCell,
                                isCurrent && styles.monthCellSelected,
                              ]}
                              onPress={() => {
                                setVisibleMonth(
                                  new Date(visibleMonth.getFullYear(), idx, 1),
                                );
                                setMonthPickerOpen(false);
                              }}>
                              <Text
                                style={[
                                  styles.monthCellText,
                                  isCurrent && styles.monthCellTextSelected,
                                ]}>
                                {name}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    ) : (
                      <>
                        <View style={styles.weekRow}>
                          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(label => (
                            <Text key={label} style={styles.weekDay}>
                              {label}
                            </Text>
                          ))}
                        </View>
                        {calendarWeeks.map((week, weekIdx) => (
                          <View key={`week-${weekIdx}`} style={styles.weekRow}>
                            {week.map(cell => {
                              const isStart =
                                cell.sortDay != null && cell.sortDay === selectedFromDay;
                              const isEnd =
                                cell.sortDay != null && cell.sortDay === selectedToDay;
                              const isEdge = isStart || isEnd;
                              const isBetween =
                                cell.sortDay != null &&
                                selectedFromDay != null &&
                                selectedToDay != null &&
                                cell.sortDay > selectedFromDay &&
                                cell.sortDay < selectedToDay;
                              return (
                                <TouchableOpacity
                                  key={cell.key}
                                  activeOpacity={0.7}
                                  style={[
                                    styles.dayCell,
                                    isBetween && styles.dayCellInRange,
                                  ]}
                                  disabled={cell.day == null}
                                  onPress={() => cell.time != null && chooseDate(cell.time)}>
                                  <View style={[styles.dayCircle, isEdge && styles.daySelected]}>
                                    <Text
                                      style={
                                        isEdge ? styles.dayTextSelected : styles.dayText
                                      }>
                                      {cell.day ?? ''}
                                    </Text>
                                  </View>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        ))}
                      </>
                    )}
                  </View>
                </View>
              ) : null}
            </View>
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

const FILTER_PAGE_SIZE = 20;

function ValueList({
  kind,
  selected,
  placeholder,
  onSelect,
}: {
  kind: FilterKind;
  selected: string | null;
  placeholder: string;
  onSelect: (value: string | null) => void;
}) {
  const cachedInitial = FilterService.getCached(kind);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [options, setOptions] = useState<string[]>(cachedInitial);
  const [loading, setLoading] = useState(cachedInitial.length === 0);
  const [loadingMore, setLoadingMore] = useState(false);

  const offsetRef = useRef(cachedInitial.length);
  const hasMoreRef = useRef(FilterService.hasMoreCached(kind));
  const fetchingRef = useRef(false);
  const reqIdRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const loadPage = useCallback(
    async (reset = false) => {
      if (!reset && (fetchingRef.current || !hasMoreRef.current)) {
        return;
      }

      if (reset && !debouncedQuery) {
        const cached = FilterService.getCached(kind);
        if (cached.length > 0) {
          setOptions(cached);
          offsetRef.current = cached.length;
          hasMoreRef.current = FilterService.hasMoreCached(kind);
          setLoading(false);
          return;
        }
      }

      fetchingRef.current = true;
      if (reset) {
        offsetRef.current = 0;
        hasMoreRef.current = true;
        setLoading(options.length === 0);
      } else {
        setLoadingMore(true);
      }

      const nextOffset = reset ? 0 : offsetRef.current;
      const reqId = ++reqIdRef.current;

      try {
        const list = await FilterService.fetchPage(
          kind,
          debouncedQuery,
          nextOffset,
          FILTER_PAGE_SIZE,
        );
        if (reqId !== reqIdRef.current) {
          return;
        }
        hasMoreRef.current = list.length === FILTER_PAGE_SIZE;
        offsetRef.current = nextOffset + list.length;
        setOptions(current => {
          const merged = reset ? list : [...current, ...list];
          return Array.from(new Set(merged));
        });
      } catch (error) {
        console.log('Filter options error:', error);
        if (reset) {
          setOptions([]);
        }
        hasMoreRef.current = false;
      } finally {
        if (reqId === reqIdRef.current) {
          fetchingRef.current = false;
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [debouncedQuery, kind],
  );

  useEffect(() => {
    loadPage(true);
  }, [loadPage]);

  return (
    <View style={styles.valueListContainer}>
      <View style={styles.valueSearchWrap}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={placeholder}
          placeholderTextColor="#9CA3AF"
          style={styles.valueSearchInput}
          autoCorrect={false}
        />
        {query ? (
          <TouchableOpacity
            onPress={() => setQuery('')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={styles.valueSearchClear}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      {loading ? (
        <ActivityIndicator
          size="small"
          color={Colors.primary}
          style={{ paddingVertical: 14 }}
        />
      ) : (
        <FlatList
          data={options}
          keyExtractor={item => item}
          style={styles.valueList}
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          onEndReached={() => loadPage(false)}
          onEndReachedThreshold={0.4}
          ListHeaderComponent={
            !debouncedQuery ? (
              <SettingsRadio label="All" selected={!selected} onPress={() => onSelect(null)} />
            ) : null
          }
          renderItem={({ item: option }) => (
            <SettingsRadio
              label={option}
              selected={selected === option}
              onPress={() => onSelect(option)}
            />
          )}
          ListEmptyComponent={
            <Text style={styles.valueEmptyText}>No matches found</Text>
          }
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator
                size="small"
                color={Colors.primary}
                style={{ paddingVertical: 10 }}
              />
            ) : null
          }
        />
      )}
    </View>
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
  valueListContainer: {
    backgroundColor: '#F8FAFC',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E7EB',
  },
  valueSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
    marginVertical: 8,
    paddingHorizontal: 10,
    height: 36,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#D5DCE3',
    backgroundColor: Colors.white,
  },
  valueSearchInput: {
    flex: 1,
    fontSize: 14,
    color: '#1F2937',
    paddingVertical: 0,
  },
  valueSearchClear: {
    fontSize: 13,
    color: '#6B7280',
    paddingLeft: 6,
  },
  valueList: {
    maxHeight: 180,
    backgroundColor: '#F8FAFC',
  },
  valueEmptyText: {
    paddingVertical: 14,
    textAlign: 'center',
    fontSize: 13,
    color: '#6B7280',
  },
  dateTabContainer: {
    paddingBottom: 6,
  },
  dateSearch: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E7EB',
  },
  dateSummaryText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  datePlaceholderText: {
    fontWeight: '400',
    color: '#9AA3B2',
  },
  clearDateText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2B6CB0',
  },
  calendar: {
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 6,
  },
  calendarHeader: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  calendarNavBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarNav: {
    fontSize: 22,
    lineHeight: 24,
    color: '#374151',
  },
  calendarTitleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  calendarTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937',
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingVertical: 8,
  },
  monthCell: {
    width: '33.33%',
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
  },
  monthCellSelected: {
    backgroundColor: '#2B6CB0',
  },
  monthCellText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1F2937',
  },
  monthCellTextSelected: {
    color: Colors.white,
    fontWeight: '700',
  },
  weekRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  weekDay: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '600',
    color: '#6B7280',
    paddingVertical: 4,
  },
  dayCell: {
    flex: 1,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellInRange: {
    backgroundColor: '#E8F1FA',
  },
  dayCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daySelected: {
    backgroundColor: '#2B6CB0',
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
