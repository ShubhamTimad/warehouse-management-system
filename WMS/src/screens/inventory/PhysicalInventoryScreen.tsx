import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import PhysicalScanService, {
  type PhysicalScanSession,
} from '../../api/physicalScanService';
import { useUserProfile } from '../../hooks/useUserProfile';
import { Colors } from '../../constants';

const FIELD_BORDER = '#D5DCE3';
const FILTER_BLUE = '#2B6CB0';

function FilterIcon({ color }: { color: string }) {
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

function SearchIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Circle cx="11" cy="11" r="6.5" stroke="#8A94A6" strokeWidth={1.8} />
      <Path d="M16 16.5L20 20.5" stroke="#8A94A6" strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

function isDraftStatus(status?: string | null) {
  const raw = String(status || '').toUpperCase();
  return raw === 'DRAFT' || raw === 'OPEN';
}

function restrictDateInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  let day = digits.slice(0, 2);
  let month = digits.slice(2, 4);
  const year = digits.slice(4, 8);
  if (day.length === 1 && Number(day) > 3) {
    day = `0${day}`;
  } else if (day.length === 2) {
    const dayNum = Number(day);
    if (dayNum === 0) {
      day = '01';
    } else if (dayNum > 31) {
      day = '31';
    }
  }
  if (month.length === 1 && Number(month) > 1) {
    month = `0${month}`;
  } else if (month.length === 2) {
    const monthNum = Number(month);
    if (monthNum === 0) {
      month = '01';
    } else if (monthNum > 12) {
      month = '12';
    }
  }
  if (digits.length <= 2) {
    return day;
  }
  if (digits.length <= 4) {
    return `${day}.${month}`;
  }
  return `${day}.${month}.${year}`;
}

function parseListDate(value: string): number | null {
  const match = value.trim().match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!match) {
    return null;
  }
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date.getTime();
}

function sessionDay(value?: string | null): number | null {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function formatListDate(value?: string | null) {
  if (!value) {
    return '';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${date.getFullYear()}`;
}

export default function PhysicalInventoryScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const { profile } = useUserProfile();
  const profileWarehouse = (profile.warehouse_code || '').trim().toUpperCase();

  const [sessions, setSessions] = useState<PhysicalScanSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [filterMode, setFilterMode] = useState<'bin' | 'date'>('bin');
  const [binFilter, setBinFilter] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [pickerTarget, setPickerTarget] = useState<'from' | 'to' | null>(null);
  const [visibleMonth, setVisibleMonth] = useState(() => new Date());

  const loadSessions = useCallback(async () => {
    const rows = await PhysicalScanService.listSessions({
      warehouse_code: profileWarehouse || undefined,
      status: 'DRAFT',
      limit: 200,
    });
    setSessions(rows);
  }, [profileWarehouse]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          setLoading(true);
          setErrorText(null);
          await loadSessions();
        } catch (error: any) {
          if (active) {
            setSessions([]);
            setErrorText(
              error?.response?.data?.detail ||
              'Unable to load physical inventory sessions.',
            );
          }
        } finally {
          if (active) {
            setLoading(false);
          }
        }
      })();
      return () => {
        active = false;
      };
    }, [loadSessions]),
  );

  const openSessions = useMemo(
    () => sessions.filter(session => isDraftStatus(session.status)),
    [sessions],
  );

  const binOptions = useMemo(() => {
    const codes = new Set<string>();
    openSessions.forEach(session => {
      (session.assigned_bins || []).forEach(code => {
        const bin = String(code || '').trim();
        if (bin) {
          codes.add(bin);
        }
      });
    });
    return Array.from(codes).sort();
  }, [openSessions]);

  const filteredSessions = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    const fromTime = parseListDate(dateFrom);
    const toTime = parseListDate(dateTo);
    return openSessions.filter(session => {
      const bins = (session.assigned_bins || [])
        .map(code => String(code || '').trim())
        .filter(Boolean);
      if (binFilter && !bins.includes(binFilter)) {
        return false;
      }
      if (fromTime != null || toTime != null) {
        const day = sessionDay(session.started_at);
        if (day == null) {
          return false;
        }
        if (fromTime != null && day < fromTime) {
          return false;
        }
        if (toTime != null && day > toTime) {
          return false;
        }
      }
      if (!query) {
        return true;
      }
      const sessionNo = String(session.session_no || '').toLowerCase();
      return sessionNo.includes(query) || bins.join(' ').toLowerCase().includes(query);
    });
  }, [binFilter, dateFrom, dateTo, openSessions, searchText]);

  const openDatePicker = (target: 'from' | 'to') => {
    const selected = parseListDate(target === 'from' ? dateFrom : dateTo);
    const base = selected == null ? new Date() : new Date(selected);
    setVisibleMonth(new Date(base.getFullYear(), base.getMonth(), 1));
    setPickerTarget(target);
  };

  const chooseDate = (time: number) => {
    const date = new Date(time);
    const text = `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`;
    if (pickerTarget === 'from') {
      setDateFrom(text);
    } else if (pickerTarget === 'to') {
      setDateTo(text);
    }
    setPickerTarget(null);
  };

  const selectFilterMode = (mode: 'bin' | 'date') => {
    setFilterMode(mode);
    if (mode === 'bin') {
      setPickerTarget(null);
    }
  };

  const calendarCells = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const leading = (new Date(year, month, 1).getDay() + 6) % 7;
    const days = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ key: string; day: number | null; time: number | null }> = [];
    for (let index = 0; index < leading; index += 1) {
      cells.push({ key: `blank-${index}`, day: null, time: null });
    }
    for (let day = 1; day <= days; day += 1) {
      cells.push({
        key: `day-${day}`,
        day,
        time: new Date(year, month, day).getTime(),
      });
    }
    return cells;
  }, [visibleMonth]);

  const selectedPickerTime = parseListDate(pickerTarget === 'from' ? dateFrom : dateTo);
  const monthLabel = visibleMonth.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const renderSession = ({ item }: { item: PhysicalScanSession }) => {
    const bins = (item.assigned_bins || [])
      .map(code => String(code || '').trim())
      .filter(Boolean);
    const dateLabel = formatListDate(item.started_at);
    return (
      <TouchableOpacity
        style={styles.row}
        activeOpacity={0.7}
        onPress={() =>
          navigation.navigate('PhysicalScanCount', { sessionId: item.id })
        }>
        <View style={styles.rowTop}>
          <Text style={styles.grNo}>Phy. Inv. Doc.# {item.session_no}</Text>
          {dateLabel ? <Text style={styles.date}>{dateLabel}</Text> : null}
        </View>
        {bins.length ? (
          <Text style={styles.line}>Bin# {bins.join(', ')}</Text>
        ) : null}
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
      <View style={styles.toolbar}>
        <View style={styles.searchField}>
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Search"
            placeholderTextColor="#9AA3B2"
            autoCapitalize="none"
            autoCorrect={false}
            underlineColorAndroid="transparent"
            textAlignVertical="center"
            style={styles.searchInput}
          />
          <View style={styles.searchIcon} pointerEvents="none">
            <SearchIcon />
          </View>
        </View>
        <TouchableOpacity
          style={[
            styles.filterButton,
            (binFilter || dateFrom.trim() || dateTo.trim()) && styles.filterButtonActive,
          ]}
          activeOpacity={0.7}
          onPress={() => {
            setFilterMode('bin');
            setFilterOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Filter list">
          <FilterIcon
            color={binFilter || dateFrom.trim() || dateTo.trim() ? Colors.white : FILTER_BLUE}
          />
        </TouchableOpacity>
      </View>

      {errorText ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{errorText}</Text>
        </View>
      ) : null}

      <View style={styles.panel}>
        <FlatList
          data={filteredSessions}
          keyExtractor={item => item.id}
          renderItem={renderSession}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              {searchText.trim() || binFilter || dateFrom.trim() || dateTo.trim()
                ? 'No matching documents.'
                : 'No open physical inventory documents.'}
            </Text>
          }
          contentContainerStyle={
            filteredSessions.length === 0 ? styles.emptyContent : styles.listContent
          }
          showsVerticalScrollIndicator={false}
        />
      </View>

      <Modal
        visible={filterOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setPickerTarget(null);
          setFilterOpen(false);
        }}>
        <Pressable
          style={styles.backdrop}
          onPress={() => {
            setPickerTarget(null);
            setFilterOpen(false);
          }}>
          <Pressable style={styles.filterCard}>
            <ScrollView
              bounces={false}
              nestedScrollEnabled
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.filterBody}>
            <Text style={styles.filterTitle}>Filter</Text>
            <View style={styles.modeRow}>
              <TouchableOpacity
                style={[
                  styles.modeButton,
                  filterMode === 'bin' && styles.modeButtonSelected,
                  filterMode !== 'bin' && binFilter && styles.modeButtonMarked,
                ]}
                onPress={() => selectFilterMode('bin')}>
                <Text style={[styles.modeText, filterMode === 'bin' && styles.modeTextSelected]}>
                  Bin
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.modeButton,
                  filterMode === 'date' && styles.modeButtonSelected,
                  filterMode !== 'date' &&
                    (dateFrom.trim() || dateTo.trim()) &&
                    styles.modeButtonMarked,
                ]}
                onPress={() => selectFilterMode('date')}>
                <Text style={[styles.modeText, filterMode === 'date' && styles.modeTextSelected]}>
                  Date
                </Text>
              </TouchableOpacity>
            </View>
            {filterMode === 'bin' ? (
              <ScrollView style={styles.filterScroll} nestedScrollEnabled>
                <View style={styles.chipWrap}>
                  <TouchableOpacity
                    style={[styles.chip, !binFilter && styles.chipSelected]}
                    onPress={() => setBinFilter(null)}>
                    <Text style={[styles.chipText, !binFilter && styles.chipTextSelected]}>
                      All
                    </Text>
                  </TouchableOpacity>
                  {binOptions.map(bin => (
                    <TouchableOpacity
                      key={bin}
                      style={[styles.chip, binFilter === bin && styles.chipSelected]}
                      onPress={() => setBinFilter(bin)}>
                      <Text
                        style={[
                          styles.chipText,
                          binFilter === bin && styles.chipTextSelected,
                        ]}>
                        {bin}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            ) : null}
            {filterMode === 'date' ? (
              <View style={styles.dateRow}>
                <View style={styles.dateField}>
                  <Text style={styles.dateCaption}>From</Text>
                  <TextInput
                    value={dateFrom}
                    onChangeText={text => setDateFrom(restrictDateInput(text))}
                    onPressIn={() => openDatePicker('from')}
                    placeholder="dd.mm.yyyy"
                    placeholderTextColor="#9AA3B2"
                    maxLength={10}
                    keyboardType="number-pad"
                    autoCapitalize="none"
                    autoCorrect={false}
                    underlineColorAndroid="transparent"
                    style={[styles.dateInput, pickerTarget === 'from' && styles.dateInputActive]}
                  />
                </View>
                <View style={styles.dateField}>
                  <Text style={styles.dateCaption}>To</Text>
                  <TextInput
                    value={dateTo}
                    onChangeText={text => setDateTo(restrictDateInput(text))}
                    onPressIn={() => openDatePicker('to')}
                    placeholder="dd.mm.yyyy"
                    placeholderTextColor="#9AA3B2"
                    maxLength={10}
                    keyboardType="number-pad"
                    autoCapitalize="none"
                    autoCorrect={false}
                    underlineColorAndroid="transparent"
                    style={[styles.dateInput, pickerTarget === 'to' && styles.dateInputActive]}
                  />
                </View>
              </View>
            ) : null}
            {filterMode === 'date' && pickerTarget ? (
              <View style={styles.calendar}>
                <View style={styles.calendarHeader}>
                  <TouchableOpacity
                    onPress={() =>
                      setVisibleMonth(
                        current => new Date(current.getFullYear(), current.getMonth() - 1, 1),
                      )
                    }
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Text style={styles.calendarNav}>‹</Text>
                  </TouchableOpacity>
                  <Text style={styles.calendarTitle}>{monthLabel}</Text>
                  <TouchableOpacity
                    onPress={() =>
                      setVisibleMonth(
                        current => new Date(current.getFullYear(), current.getMonth() + 1, 1),
                      )
                    }
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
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
                    const selected = cell.time != null && cell.time === selectedPickerTime;
                    return (
                      <TouchableOpacity
                        key={cell.key}
                        style={styles.dayCell}
                        disabled={cell.day == null}
                        onPress={() => cell.time != null && chooseDate(cell.time)}>
                        <View style={selected ? styles.daySelected : undefined}>
                          <Text style={selected ? styles.dayTextSelected : styles.dayText}>
                            {cell.day ?? ''}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}
            <TouchableOpacity
              style={styles.doneButton}
              onPress={() => {
                setPickerTarget(null);
                setFilterOpen(false);
              }}>
              <Text style={styles.doneText}>Done</Text>
            </TouchableOpacity>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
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
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  searchField: {
    flex: 1,
    height: 40,
    justifyContent: 'center',
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
    borderRadius: 6,
  },
  searchInput: {
    height: 40,
    paddingLeft: 12,
    paddingRight: 36,
    paddingVertical: 0,
    color: Colors.text,
    fontSize: 14,
    includeFontPadding: false,
  },
  searchIcon: {
    position: 'absolute',
    right: 10,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  filterButton: {
    width: 40,
    height: 40,
    marginLeft: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterButtonActive: {
    backgroundColor: FILTER_BLUE,
    borderColor: FILTER_BLUE,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  filterCard: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    maxHeight: '92%',
    width: '100%',
    overflow: 'hidden',
  },
  filterBody: {
    padding: 14,
  },
  filterTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 10,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  modeButton: {
    flex: 1,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
  },
  modeButtonSelected: {
    backgroundColor: FILTER_BLUE,
    borderColor: FILTER_BLUE,
  },
  modeButtonMarked: {
    borderColor: FILTER_BLUE,
  },
  modeText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#374151',
  },
  modeTextSelected: {
    color: Colors.white,
  },
  filterScroll: {
    maxHeight: 240,
  },
  dateRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dateField: {
    flex: 1,
  },
  dateCaption: {
    marginBottom: 4,
    fontSize: 12,
    color: '#6B7280',
  },
  dateInput: {
    height: 36,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 0,
    backgroundColor: Colors.white,
    color: Colors.text,
    fontSize: 14,
    includeFontPadding: false,
  },
  dateInputActive: {
    borderColor: FILTER_BLUE,
  },
  calendar: {
    marginTop: 10,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  calendarNav: {
    width: 28,
    textAlign: 'center',
    fontSize: 22,
    lineHeight: 24,
    color: '#374151',
  },
  calendarTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekDay: {
    width: '14.28%',
    textAlign: 'center',
    fontSize: 11,
    color: '#6B7280',
    marginBottom: 4,
  },
  dayGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.28%',
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daySelected: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: FILTER_BLUE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: {
    fontSize: 13,
    color: '#1A1A1A',
  },
  dayTextSelected: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.white,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderColor: FIELD_BORDER,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: Colors.white,
  },
  chipSelected: {
    backgroundColor: FILTER_BLUE,
    borderColor: FILTER_BLUE,
  },
  chipText: {
    fontSize: 13,
    color: '#374151',
  },
  chipTextSelected: {
    color: Colors.white,
    fontWeight: '600',
  },
  doneButton: {
    marginTop: 12,
    height: 40,
    borderRadius: 8,
    backgroundColor: FILTER_BLUE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '700',
  },
  panel: {
    flex: 1,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
    overflow: 'hidden',
  },
  errorBox: {
    backgroundColor: '#FFEBEE',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
  },
  errorText: {
    color: Colors.danger,
    fontSize: 13,
    fontWeight: '500',
  },
  listContent: {
    paddingBottom: 8,
  },
  emptyContent: {
    flexGrow: 1,
    justifyContent: 'center',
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
  separator: {
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  emptyText: {
    textAlign: 'center',
    color: Colors.textSecondary,
    fontSize: 14,
    padding: 24,
  },
});
