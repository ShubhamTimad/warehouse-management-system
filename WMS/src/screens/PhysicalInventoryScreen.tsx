import React, {useCallback, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import PhysicalScanService, {
  type PhysicalScanSession,
} from '../api/physicalScanService';
import SearchBar from '../components/common/SearchBar';
import {useUserProfile} from '../hooks/useUserProfile';
import {Colors, Radius, Shadows, Spacing} from '../constants';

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
  return date.toLocaleString();
}

export default function PhysicalInventoryScreen({navigation}: any) {
  const {profile} = useUserProfile();
  const warehouseCode = (profile.warehouse_code || '').trim().toUpperCase();

  const [sessions, setSessions] = useState<PhysicalScanSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');

  const loadSessions = useCallback(async () => {
    const rows = await PhysicalScanService.listSessions({
      warehouse_code: warehouseCode || undefined,
      limit: 200,
    });
    setSessions(rows);
  }, [warehouseCode]);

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
        plant_code: profile.plant,
      });
      navigation.navigate('PhysicalScanCount', {sessionId: created.id});
    } catch (error: any) {
      Alert.alert(
        'Start failed',
        error?.response?.data?.detail || 'Unable to start new count.',
      );
    } finally {
      setWorking(null);
    }
  };

  const continueDraft = (session: PhysicalScanSession) => {
    navigation.navigate('PhysicalScanCount', {sessionId: session.id});
  };

  const removeSession = (session: PhysicalScanSession) => {
    Alert.alert(
      'Remove session?',
      `${session.session_no} and its counted lines will be deleted. Stock is not changed.`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              setWorking(`remove-${session.id}`);
              await PhysicalScanService.deleteSession(session.id);
              await loadSessions();
            } catch (error: any) {
              Alert.alert(
                'Remove failed',
                error?.response?.data?.detail || 'Unable to remove session.',
              );
            } finally {
              setWorking(null);
            }
          },
        },
      ],
    );
  };

  const renderSession = ({item}: {item: PhysicalScanSession}) => {
    const draft = isDraftStatus(item.status);
    return (
      <View style={styles.card}>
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

        <Text style={styles.meta}>
          Warehouse {item.warehouse_code || '—'} · Started{' '}
          {formatDateTime(item.started_at)}
        </Text>
        <Text style={styles.linesMeta}>
          {item.line_count ?? 0} {item.line_count === 1 ? 'line counted' : 'lines counted'}
        </Text>

        <View style={styles.actionsRow}>
          {draft ? (
            <TouchableOpacity
              style={styles.primaryBtn}
              activeOpacity={0.8}
              onPress={() => continueDraft(item)}>
              <Text style={styles.primaryBtnText}>Continue</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            style={styles.dangerBtn}
            activeOpacity={0.8}
            onPress={() => removeSession(item)}>
            <Text style={styles.dangerBtnText}>Remove</Text>
          </TouchableOpacity>
        </View>
      </View>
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
      <SearchBar
        placeholder="Search by PI number, warehouse or status"
        value={searchText}
        onChangeText={setSearchText}
        showIcon={false}
      />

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
              : 'No operations yet. Tap New Count to create a Draft.'}
          </Text>
        }
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />

      <View style={styles.floatingNewCountContainer}>
        <TouchableOpacity
          style={[
            styles.floatingNewCountBtn,
            (!warehouseCode || working === 'start') && styles.btnDisabled,
          ]}
          activeOpacity={0.8}
          disabled={!warehouseCode || working === 'start'}
          onPress={() => void startNewCount()}>
          {working === 'start' ? (
            <ActivityIndicator size="small" color={Colors.white} />
          ) : (
            <Text style={styles.floatingNewCountIcon}>+</Text>
          )}
        </TouchableOpacity>
        <Text style={styles.floatingNewCountLabel}>New Count</Text>
      </View>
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
  floatingNewCountContainer: {
    position: 'absolute',
    right: 16,
    bottom: 20,
    alignItems: 'center',
    zIndex: 99,
  },
  floatingNewCountBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.card,
    elevation: 5,
  },
  floatingNewCountIcon: {
    color: Colors.white,
    fontSize: 28,
    fontWeight: '400',
    lineHeight: 30,
    textAlign: 'center',
  },
  floatingNewCountLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
    marginTop: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
  },
  btnDisabled: {
    opacity: 0.5,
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
    paddingBottom: 100,
  },
  card: {
    backgroundColor: Colors.white,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  piNo: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    flex: 1,
  },
  statusBadge: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusDraft: {
    backgroundColor: Colors.divider,
  },
  statusCompleted: {
    backgroundColor: '#DCFCE7',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  statusDraftText: {
    color: Colors.text,
  },
  statusCompletedText: {
    color: '#15803D',
  },
  meta: {
    marginTop: 6,
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  linesMeta: {
    marginTop: 4,
    color: Colors.primary,
    fontWeight: '600',
    fontSize: 13,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  primaryBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    paddingHorizontal: 16,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryBtnText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 13,
  },
  dangerBtn: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#FCA5A5',
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
  },
  dangerBtnText: {
    color: '#DC2626',
    fontWeight: '700',
    fontSize: 13,
  },
  emptyText: {
    textAlign: 'center',
    color: Colors.textSecondary,
    marginTop: 40,
    fontSize: 14,
  },
});
