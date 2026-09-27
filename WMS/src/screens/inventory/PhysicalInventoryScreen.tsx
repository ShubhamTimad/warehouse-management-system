import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import PhysicalScanService, {
  type PhysicalScanSession,
} from '../../api/physicalScanService';
import SearchBar from '../../components/common/SearchBar';
import { useUserProfile } from '../../hooks/useUserProfile';
import { Colors, Radius, Spacing } from '../../constants';

function isDraftStatus(status?: string | null) {
  const raw = String(status || '').toUpperCase();
  return raw === 'DRAFT' || raw === 'OPEN';
}

function formatScanStatus(status?: string | null) {
  if (isDraftStatus(status)) {
    return 'Draft';
  }
  if (String(status || '').toUpperCase() === 'COMPLETED') {
    return 'Completed';
  }
  return status || '—';
}

function formatDateTime(value?: string | null) {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleDateString();
}

export default function PhysicalInventoryScreen({ navigation }: any) {
  const { profile } = useUserProfile();
  const profileWarehouse = (profile.warehouse_code || '').trim().toUpperCase();

  const [sessions, setSessions] = useState<PhysicalScanSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');

  const loadSessions = useCallback(async () => {
    const rows = await PhysicalScanService.listSessions({
      warehouse_code: profileWarehouse || undefined,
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

  const filteredSessions = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    if (!query) {
      return sessions;
    }
    return sessions.filter(session => {
      const sessionNo = String(session.session_no || '').toLowerCase();
      const whCode = String(session.warehouse_code || '').toLowerCase();
      const status = String(session.status || '').toLowerCase();
      const formattedStatus = formatScanStatus(session.status).toLowerCase();
      return (
        sessionNo.includes(query) ||
        whCode.includes(query) ||
        status.includes(query) ||
        formattedStatus.includes(query)
      );
    });
  }, [sessions, searchText]);

  const warehouseCode = useMemo(() => {
    if (profileWarehouse) {
      return profileWarehouse;
    }
    const fromSession = sessions.find(session => session.warehouse_code)?.warehouse_code;
    return String(fromSession || '').trim().toUpperCase();
  }, [profileWarehouse, sessions]);

  const startNewCount = async () => {
    if (!warehouseCode) {
      Alert.alert(
        'Warehouse required',
        'No warehouse on your profile. Log in again or ask admin to assign a warehouse.',
      );
      return;
    }
    try {
      setWorking('start');
      const created = await PhysicalScanService.createSession({
        warehouse_code: warehouseCode,
      });
      navigation.navigate('PhysicalScanCount', { sessionId: created.id });
    } catch (error: any) {
      const detail = error?.response?.data?.detail;
      Alert.alert(
        'Start failed',
        typeof detail === 'string' ? detail : 'Unable to start new count.',
      );
    } finally {
      setWorking(null);
    }
  };

  const renderSession = ({ item }: { item: PhysicalScanSession }) => {
    const draft = isDraftStatus(item.status);
    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.8}
        onPress={() =>
          navigation.navigate('PhysicalScanCount', { sessionId: item.id })
        }>
        <View style={styles.cardTop}>
          <Text style={styles.piNo} numberOfLines={1}>
            {item.session_no}
          </Text>
          <View
            style={[
              styles.statusBadge,
              draft ? styles.statusDraft : styles.statusCompleted,
            ]}>
            <Text
              style={[
                styles.statusText,
                draft ? styles.statusDraftText : styles.statusCompletedText,
              ]}>
              {formatScanStatus(item.status)}
            </Text>
          </View>
        </View>

        <View style={styles.metaRow}>
          <View style={styles.whChip}>
            <Text style={styles.whChipText}>{item.warehouse_code || '—'}</Text>
          </View>
          <Text style={styles.meta} numberOfLines={1}>
            {item.line_count ?? 0} {item.line_count === 1 ? 'line' : 'lines'} ·{' '}
            {formatDateTime(item.started_at)}
          </Text>
        </View>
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
    <View style={styles.container}>
      <View style={styles.toolbar}>
        <SearchBar
          placeholder="Search PI, warehouse, or status"
          value={searchText}
          onChangeText={setSearchText}
          showIcon={false}
          containerStyle={styles.searchBar}
        />
        <TouchableOpacity
          style={[styles.newCountBtn, working === 'start' && styles.btnDisabled]}
          activeOpacity={0.85}
          disabled={working === 'start'}
          onPress={() => void startNewCount()}
          accessibilityRole="button"
          accessibilityLabel="New count">
          {working === 'start' ? (
            <ActivityIndicator size="small" color={Colors.white} />
          ) : (
            <Text style={styles.newCountBtnText}>+ New</Text>
          )}
        </TouchableOpacity>
      </View>

      {errorText ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{errorText}</Text>
        </View>
      ) : null}

      <FlatList
        data={filteredSessions}
        keyExtractor={item => item.id}
        renderItem={renderSession}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {searchText.trim()
              ? 'No matching sessions found.'
              : 'No operations yet. Tap New to create a draft.'}
          </Text>
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.screenPadding,
    paddingTop: 12,
  },
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  searchBar: {
    flex: 1,
    marginBottom: 0,
    height: 42,
  },
  newCountBtn: {
    height: 42,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newCountBtnText: {
    color: Colors.white,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0,
  },
  btnDisabled: {
    opacity: 0.7,
  },
  errorBox: {
    backgroundColor: '#FFEBEE',
    borderRadius: Radius.md,
    padding: 10,
    marginBottom: 10,
  },
  errorText: {
    color: Colors.danger,
    fontSize: 13,
    fontWeight: '500',
  },
  listContent: {
    paddingBottom: 16,
  },
  card: {
    backgroundColor: Colors.white,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  piNo: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    flex: 1,
    letterSpacing: 0,
  },
  statusBadge: {
    borderRadius: Radius.round,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusDraft: {
    backgroundColor: '#F1F5F9',
  },
  statusCompleted: {
    backgroundColor: '#DCFCE7',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0,
  },
  statusDraftText: {
    color: Colors.textSecondary,
  },
  statusCompletedText: {
    color: '#15803D',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  whChip: {
    backgroundColor: '#F1F5F9',
    borderRadius: Radius.round,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  whChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    letterSpacing: 0,
  },
  meta: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 0,
  },
  emptyText: {
    textAlign: 'center',
    color: Colors.textSecondary,
    marginTop: 40,
    fontSize: 14,
  },
});
