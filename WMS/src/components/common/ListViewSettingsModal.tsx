import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import FilterService, { type FilterKind } from '../../api/filterService';
import { Colors } from '../../constants';

export type ListViewSettings<TSortBy extends string = string> = {
  sortOrder: 'asc' | 'desc';
  sortBy: TSortBy;
  material: string | null;
  supplier?: string | null;
  status?: string | null;
  rack?: string | null;
  storageLocation?: string | null;
  dateFrom: string;
  dateTo: string;
};

export type SortOption<TSortBy extends string = string> = {
  value: TSortBy;
  label: string;
};

export type FilterFieldConfig = {
  key: 'material' | 'supplier' | 'status' | 'rack' | 'storageLocation';
  kind?: FilterKind;
  label: string;
  placeholder: string;
  options?: { value: string; label: string }[];
};

type ListViewSettingsModalProps<TSortBy extends string> = {
  visible: boolean;
  onClose: () => void;
  settings: ListViewSettings<TSortBy>;
  onChange: React.Dispatch<React.SetStateAction<ListViewSettings<TSortBy>>>;
  onClearAll: () => void;
  sortOptions: SortOption<TSortBy>[];
  filterFields?: FilterFieldConfig[];
  showSortTab?: boolean;
  showDateTab?: boolean;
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

const FILTER_PAGE_SIZE = 20;

export function dateSortValue(value: string) {
  const [day, month, year] = value.split('.').map(Number);
  if (!year || !month || !day) {
    return null;
  }
  return year * 10000 + month * 100 + day;
}

export function toIsoDate(value: string): string | undefined {
  const [day, month, year] = value.split('.').map(Number);
  if (!year || !month || !day) {
    return undefined;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function extractFilterCode(label: string | null | undefined): string | undefined {
  if (!label) {
    return undefined;
  }
  const code = label.split(' - ')[0]?.trim();
  return code || undefined;
}

export function ListViewSettingsModal<TSortBy extends string>({
  visible,
  onClose,
  settings,
  onChange,
  onClearAll,
  sortOptions,
  filterFields = [
    {
      key: 'material',
      kind: 'materials',
      label: 'Material - Material Description',
      placeholder: 'Search material...',
    },
  ],
  showSortTab = true,
  showDateTab = true,
}: ListViewSettingsModalProps<TSortBy>) {
  const defaultTab: 'sort' | 'filter' | 'date' = showSortTab
    ? 'sort'
    : filterFields.length > 0
      ? 'filter'
      : 'date';
  const [settingsTab, setSettingsTab] = useState<'sort' | 'filter' | 'date'>(defaultTab);
  const [filterField, setFilterField] = useState<FilterFieldConfig['key'] | null>(null);
  const [visibleMonth, setVisibleMonth] = useState(() => new Date());
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);

  useEffect(() => {
    if (visible) {
      setSettingsTab(defaultTab);
      setFilterField(null);
      setMonthPickerOpen(false);
    }
  }, [visible, defaultTab]);

  const chooseDate = (time: number) => {
    const date = new Date(time);
    const pickedSortDay =
      date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
    if (pickedSortDay > todaySortDay) {
      return;
    }
    const text = `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`;
    const pickedDay = dateSortValue(text);
    onChange(current => {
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

  const now = new Date();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth();
  const todaySortDay = todayYear * 10000 + (todayMonth + 1) * 100 + now.getDate();
  const canGoNext = monthPickerOpen
    ? visibleMonth.getFullYear() < todayYear
    : visibleMonth.getFullYear() < todayYear ||
      (visibleMonth.getFullYear() === todayYear &&
        visibleMonth.getMonth() < todayMonth);

  const selectedFromDay = dateSortValue(settings.dateFrom);
  const selectedToDay = dateSortValue(settings.dateTo);
  const dateRangeText = settings.dateTo
    ? `${settings.dateFrom} - ${settings.dateTo}`
    : settings.dateFrom;
  const monthLabel = visibleMonth.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}>
      <Pressable style={styles.settingsBackdrop} onPress={onClose}>
        <Pressable style={styles.settingsCard} onPress={() => {}}>
          <View style={styles.settingsHeader}>
            <Text style={styles.settingsTitle}>View Settings</Text>
            <TouchableOpacity
              style={styles.resetButton}
              onPress={() => {
                setFilterField(null);
                onClearAll();
              }}>
              <Text style={styles.resetText}>Clear All</Text>
            </TouchableOpacity>
          </View>

          {(showSortTab ? 1 : 0) + (filterFields.length > 0 ? 1 : 0) + (showDateTab ? 1 : 0) > 1 ? (
            <View style={styles.tabRow}>
              {showSortTab ? (
                <TouchableOpacity
                  style={[styles.tabButton, settingsTab === 'sort' && styles.tabButtonSelected]}
                  onPress={() => setSettingsTab('sort')}>
                  <SortIcon color={settingsTab === 'sort' ? '#FFFFFF' : '#2B6CB0'} />
                </TouchableOpacity>
              ) : null}
              {filterFields.length > 0 ? (
                <TouchableOpacity
                  style={[styles.tabButton, settingsTab === 'filter' && styles.tabButtonSelected]}
                  onPress={() => setSettingsTab('filter')}>
                  <FilterTabIcon color={settingsTab === 'filter' ? '#FFFFFF' : '#2B6CB0'} />
                </TouchableOpacity>
              ) : null}
              {showDateTab ? (
                <TouchableOpacity
                  style={[styles.tabButton, settingsTab === 'date' && styles.tabButtonSelected]}
                  onPress={() => setSettingsTab('date')}>
                  <DateTabIcon color={settingsTab === 'date' ? '#FFFFFF' : '#2B6CB0'} />
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          <View style={styles.settingsBody}>
            {settingsTab === 'sort' ? (
              <>
                <Text style={styles.sectionLabel}>Sort Order</Text>
                <SettingsRadio
                  label="Ascending"
                  selected={settings.sortOrder === 'asc'}
                  onPress={() => onChange(current => ({ ...current, sortOrder: 'asc' }))}
                />
                <SettingsRadio
                  label="Descending"
                  selected={settings.sortOrder === 'desc'}
                  onPress={() => onChange(current => ({ ...current, sortOrder: 'desc' }))}
                />
                <Text style={styles.sectionLabel}>Sort By</Text>
                {sortOptions.map(option => (
                  <SettingsRadio
                    key={option.value}
                    label={option.label}
                    selected={settings.sortBy === option.value}
                    onPress={() => onChange(current => ({ ...current, sortBy: option.value }))}
                  />
                ))}
              </>
            ) : null}

            {settingsTab === 'filter' ? (
              <>
                <Text style={styles.sectionLabel}>Filter By</Text>
                {filterFields.map(field => {
                  const currentValue = settings[field.key] ?? null;
                  const displayValue =
                    currentValue && field.options
                      ? field.options.find(opt => opt.value === currentValue)?.label || currentValue
                      : currentValue;
                  const isSingleField = filterFields.length === 1;
                  const isExpanded = isSingleField || filterField === field.key;
                  return (
                    <React.Fragment key={field.key}>
                      <TouchableOpacity
                        style={styles.filterRow}
                        activeOpacity={isSingleField ? 1 : 0.7}
                        onPress={() => {
                          if (!isSingleField) {
                            setFilterField(current => (current === field.key ? null : field.key));
                          }
                        }}>
                        <Text style={styles.filterRowText}>{field.label}</Text>
                        {displayValue ? (
                          <Text style={styles.filterRowValue}>{displayValue}</Text>
                        ) : null}
                      </TouchableOpacity>
                      {isExpanded ? (
                        field.options ? (
                          <View style={{ marginTop: 4, marginBottom: 4 }}>
                            {field.options.map(option => {
                              const selected = currentValue === option.value;
                              return (
                                <SettingsRadio
                                  key={option.value}
                                  label={option.label}
                                  selected={selected}
                                  onPress={() =>
                                    onChange(current => ({
                                      ...current,
                                      [field.key]: selected ? null : option.value,
                                    }))
                                  }
                                />
                              );
                            })}
                          </View>
                        ) : field.kind ? (
                          <ValueList
                            kind={field.kind}
                            selected={currentValue}
                            placeholder={field.placeholder}
                            onSelect={value =>
                              onChange(current => ({ ...current, [field.key]: value }))
                            }
                          />
                        ) : null
                      ) : null}
                    </React.Fragment>
                  );
                })}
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
                        onChange(current => ({
                          ...current,
                          dateFrom: '',
                          dateTo: '',
                        }))
                      }
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Text style={styles.clearDateText}>✕</Text>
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
                      disabled={!canGoNext}
                      onPress={() =>
                        setVisibleMonth(current => {
                          if (monthPickerOpen) {
                            const nextYear = Math.min(todayYear, current.getFullYear() + 1);
                            const nextMonth =
                              nextYear === todayYear
                                ? Math.min(todayMonth, current.getMonth())
                                : current.getMonth();
                            return new Date(nextYear, nextMonth, 1);
                          }
                          return new Date(current.getFullYear(), current.getMonth() + 1, 1);
                        })
                      }>
                      <Text
                        style={[
                          styles.calendarNav,
                          !canGoNext && styles.calendarNavDisabled,
                        ]}>
                        ›
                      </Text>
                    </TouchableOpacity>
                  </View>
                  {monthPickerOpen ? (
                    <View style={styles.monthGrid}>
                      {MONTH_NAMES.map((name, idx) => {
                        const isCurrent = visibleMonth.getMonth() === idx;
                        const isFutureMonth =
                          visibleMonth.getFullYear() > todayYear ||
                          (visibleMonth.getFullYear() === todayYear && idx > todayMonth);
                        return (
                          <TouchableOpacity
                            key={name}
                            activeOpacity={0.7}
                            disabled={isFutureMonth}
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
                                isFutureMonth && styles.dayTextDisabled,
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
                            const isFuture =
                              cell.sortDay != null && cell.sortDay > todaySortDay;
                            return (
                              <TouchableOpacity
                                key={cell.key}
                                activeOpacity={0.7}
                                style={[
                                  styles.dayCell,
                                  isBetween && styles.dayCellInRange,
                                ]}
                                disabled={cell.day == null || isFuture}
                                onPress={() =>
                                  !isFuture && cell.time != null && chooseDate(cell.time)
                                }>
                                <View style={[styles.dayCircle, isEdge && styles.daySelected]}>
                                  <Text
                                    style={
                                      isEdge
                                        ? styles.dayTextSelected
                                        : isFuture
                                          ? styles.dayTextDisabled
                                          : styles.dayText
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
    <View style={styles.valueList}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={placeholder}
        placeholderTextColor="#9AA3B2"
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.valueSearch}
      />
      {loading ? (
        <View style={styles.valueLoader}>
          <ActivityIndicator size="small" color="#2B6CB0" />
        </View>
      ) : (
        <FlatList
          data={options}
          keyExtractor={item => item}
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          style={styles.valueFlatList}
          ListHeaderComponent={
            <TouchableOpacity
              style={[styles.valueOption, selected == null && styles.valueOptionSelected]}
              onPress={() => onSelect(null)}>
              <Text style={styles.valueOptionText}>All</Text>
            </TouchableOpacity>
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.valueOption, selected === item && styles.valueOptionSelected]}
              onPress={() => onSelect(item)}>
              <Text style={styles.valueOptionText} numberOfLines={1}>
                {item}
              </Text>
            </TouchableOpacity>
          )}
          onEndReached={() => loadPage(false)}
          onEndReachedThreshold={0.4}
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator
                size="small"
                color="#2B6CB0"
                style={{ paddingVertical: 8 }}
              />
            ) : null
          }
          ListEmptyComponent={
            <Text style={styles.valueEmpty}>No matching values</Text>
          }
        />
      )}
    </View>
  );
}

function SortIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M8 6v12m0 0-3-3m3 3 3-3M16 18V6m0 0-3 3m3-3 3 3"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function FilterTabIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 6h16l-6.2 7.2V19l-3.6 1.6v-7.4L4 6z"
        stroke={color}
        strokeWidth={1.7}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function DateTabIcon({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Rect x={4} y={5} width={16} height={15} rx={2} stroke={color} strokeWidth={1.7} />
      <Path
        d="M8 3v4M16 3v4M4 10h16"
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  settingsBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  settingsCard: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    overflow: 'hidden',
    maxHeight: '86%',
  },
  settingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  settingsTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  resetButton: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#EFF6FF',
  },
  resetText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2B6CB0',
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  tabButton: {
    flex: 1,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D5DCE3',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButtonSelected: {
    backgroundColor: '#2B6CB0',
    borderColor: '#2B6CB0',
  },
  settingsBody: {
    padding: 14,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
    textTransform: 'uppercase',
    marginTop: 6,
    marginBottom: 6,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    marginBottom: 4,
  },
  radioRowSelected: {
    backgroundColor: '#EFF6FF',
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#9CA3AF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  radioOuterSelected: {
    borderColor: '#2B6CB0',
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#2B6CB0',
  },
  radioLabel: {
    fontSize: 14,
    color: '#1A1A1A',
    fontWeight: '500',
  },
  filterRow: {
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#D5DCE3',
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    marginBottom: 8,
  },
  filterRowText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  filterRowValue: {
    marginTop: 2,
    fontSize: 12,
    color: '#2B6CB0',
    fontWeight: '600',
  },
  valueList: {
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#D5DCE3',
    borderRadius: 8,
    padding: 8,
    backgroundColor: Colors.white,
  },
  valueSearch: {
    height: 36,
    borderWidth: 1,
    borderColor: '#D5DCE3',
    borderRadius: 6,
    paddingHorizontal: 10,
    fontSize: 13,
    color: '#1A1A1A',
    marginBottom: 6,
  },
  valueLoader: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  valueFlatList: {
    maxHeight: 180,
  },
  valueOption: {
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  valueOptionSelected: {
    backgroundColor: '#EFF6FF',
  },
  valueOptionText: {
    fontSize: 13,
    color: '#1A1A1A',
  },
  valueEmpty: {
    textAlign: 'center',
    paddingVertical: 12,
    fontSize: 12,
    color: '#6B7280',
  },
  dateTabContainer: {
    gap: 10,
  },
  dateSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 38,
    borderWidth: 1,
    borderColor: '#D5DCE3',
    borderRadius: 8,
    paddingHorizontal: 10,
    backgroundColor: '#F8FAFC',
  },
  dateSummaryText: {
    flex: 1,
    fontSize: 13,
    color: '#1A1A1A',
    fontWeight: '600',
  },
  datePlaceholderText: {
    color: '#9AA3B2',
    fontWeight: '400',
  },
  clearDateText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#DC2626',
  },
  calendar: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    padding: 8,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  calendarNavBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarNav: {
    fontSize: 20,
    fontWeight: '700',
    color: '#2B6CB0',
  },
  calendarNavDisabled: {
    color: '#D1D5DB',
  },
  calendarTitleBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  calendarTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingVertical: 4,
  },
  monthCell: {
    width: '30%',
    paddingVertical: 8,
    borderRadius: 6,
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  monthCellSelected: {
    backgroundColor: '#2B6CB0',
  },
  monthCellText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1A1A1A',
  },
  monthCellTextSelected: {
    color: Colors.white,
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekDay: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
    paddingVertical: 4,
  },
  dayCell: {
    flex: 1,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellInRange: {
    backgroundColor: '#DBEAFE',
  },
  dayCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daySelected: {
    backgroundColor: '#2B6CB0',
  },
  dayText: {
    fontSize: 12,
    color: '#1A1A1A',
  },
  dayTextSelected: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.white,
  },
  dayTextDisabled: {
    fontSize: 12,
    color: '#D1D5DB',
  },
});
