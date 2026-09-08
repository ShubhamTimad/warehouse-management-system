import React, {useCallback, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';

import PhysicalScanService, {
  type PhysicalScanSession,
} from '../api/physicalScanService';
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

function buildCsv(session: PhysicalScanSession) {
  const header = [
    'bin_code',
    'material_code',
    'material_name',
    'serial_number',
    'quantity',
    'uom',
    'scanned_at',
  ];
  const rows = (session.lines || []).map(line =>
    [
      line.bin_code,
      line.material_code,
      line.material_name || '',
      line.serial_number || '',
      String(line.quantity),
      line.uom || '',
      line.scanned_at || '',
    ]
      .map(cell => `"${String(cell).replace(/"/g, '""')}"`)
      .join(','),
  );
  return [header.join(','), ...rows].join('\n');
}

export default function PhysicalInventoryScreen({navigation}: any) {
  const {profile} = useUserProfile();
  const warehouseCode = (profile.warehouse_code || '').trim().toUpperCase();

  const [tab, setTab] = useState<'operations' | 'reports'>('operations');
  const [sessions, setSessions] = useState<PhysicalScanSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [working, setWorking] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [previewSession, setPreviewSession] =
    useState<PhysicalScanSession | null>(null);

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

  const draftCount = useMemo(
    () => sessions.filter(row => isDraftStatus(row.status)).length,
    [sessions],
  );

  const completedSessions = useMemo(
    () =>
      sessions.filter(
        row => String(row.status || '').toUpperCase() === 'COMPLETED',
      ),
    [sessions],
  );

  const onRefresh = async () => {
    try {
      setRefreshing(true);
      setErrorText(null);
      await loadSessions();
    } catch (error: any) {
      setErrorText(
        error?.response?.data?.detail || 'Unable to refresh sessions.',
      );
    } finally {
      setRefreshing(false);
    }
  };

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

  const previewReport = async (session: PhysicalScanSession) => {
    try {
      setWorking(`preview-${session.id}`);
      const detail = await PhysicalScanService.getReport(session.id);
      setPreviewSession(detail);
      setTab('reports');
    } catch (error: any) {
      Alert.alert(
        'Preview failed',
        error?.response?.data?.detail || 'Unable to load report.',
      );
    } finally {
      setWorking(null);
    }
  };

  const shareCsv = async (session: PhysicalScanSession) => {
    try {
      setWorking(`csv-${session.id}`);
      const detail = await PhysicalScanService.getReport(session.id);
      await Share.share({
        title: `${detail.session_no}.csv`,
        message: buildCsv(detail),
      });
    } catch (error: any) {
      Alert.alert(
        'CSV failed',
        error?.response?.data?.detail || 'Unable to share CSV.',
      );
    } finally {
      setWorking(null);
    }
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
              if (previewSession?.id === session.id) {
                setPreviewSession(null);
              }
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
          ) : (
            <>
              <TouchableOpacity
                style={styles.outlineBtn}
                activeOpacity={0.8}
                onPress={() => void previewReport(item)}>
                <Text style={styles.outlineBtnText}>Preview</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.outlineBtn}
                activeOpacity={0.8}
                onPress={() => void shareCsv(item)}>
                <Text style={styles.outlineBtnText}>CSV</Text>
              </TouchableOpacity>
            </>
          )}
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
      <Text style={styles.screenTitle}>Physical Inventory</Text>

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, tab === 'operations' && styles.tabActive]}
          activeOpacity={0.8}
          onPress={() => setTab('operations')}>
          <Text
            style={[
              styles.tabText,
              tab === 'operations' && styles.tabTextActive,
            ]}>
            Operations
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, tab === 'reports' && styles.tabActive]}
          activeOpacity={0.8}
          onPress={() => setTab('reports')}>
          <Text
            style={[styles.tabText, tab === 'reports' && styles.tabTextActive]}>
            Reports
          </Text>
        </TouchableOpacity>
      </View>

      {errorText ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{errorText}</Text>
        </View>
      ) : null}

      {tab === 'operations' ? (
        <>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionHeaderMain}>
              <Text style={styles.sectionTitle}>Physical Inventory Operations</Text>
              {draftCount ? (
                <View style={styles.draftBadge}>
                  <Text style={styles.draftBadgeText}>{draftCount} draft(s)</Text>
                </View>
              ) : null}
            </View>
          </View>

          <FlatList
            data={sessions}
            keyExtractor={item => item.id}
            renderItem={renderSession}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={Colors.primary}
              />
            }
            ListEmptyComponent={
              <Text style={styles.emptyText}>
                No operations yet. Tap New Count to create a Draft.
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
        </>
      ) : (
        <View style={styles.reportsWrap}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Count Report</Text>
          </View>

          {!previewSession ? (
            completedSessions.length ? (
              <FlatList
                data={completedSessions}
                keyExtractor={session => session.id}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.listContent}
                renderItem={({item: session}) => (
                  <TouchableOpacity
                    style={styles.card}
                    activeOpacity={0.8}
                    onPress={() => void previewReport(session)}>
                    <View style={styles.cardTop}>
                      <Text style={styles.piNo}>{session.session_no}</Text>
                      <View style={[styles.statusBadge, styles.statusCompleted]}>
                        <Text style={[styles.statusText, styles.statusCompletedText]}>
                          Completed
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.meta}>
                      Lines {session.line_count ?? 0} ·{' '}
                      {formatDateTime(session.completed_at || session.started_at)}
                    </Text>
                  </TouchableOpacity>
                )}
              />
            ) : (
              <Text style={styles.emptyText}>No completed sessions yet.</Text>
            )
          ) : (
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.listContent}>
              <View style={styles.cardTop}>
                <Text style={styles.piNo}>{previewSession.session_no}</Text>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setPreviewSession(null)}>
                  <Text style={styles.linkText}>Clear</Text>
                </TouchableOpacity>
              </View>
              {(previewSession.lines || []).map((line, index) => (
                <View key={line.id} style={styles.previewRow}>
                  <Text style={styles.previewMain}>
                    #{index + 1} · {line.bin_code} · {line.material_code}
                  </Text>
                  <Text style={styles.previewMeta}>
                    {line.serial_number ? `SR ${line.serial_number} · ` : ''}
                    Qty {line.quantity} {line.uom}
                  </Text>
                </View>
              ))}
              {!previewSession.lines?.length ? (
                <Text style={styles.emptyText}>No counted lines.</Text>
              ) : null}
            </ScrollView>
          )}
        </View>
      )}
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
  screenTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 12,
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
  tabs: {
    flexDirection: 'row',
    backgroundColor: Colors.divider,
    borderRadius: Radius.md,
    padding: 3,
    marginBottom: 10,
  },
  tab: {
    flex: 1,
    borderRadius: Radius.sm,
    paddingVertical: 8,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: Colors.white,
    ...Shadows.card,
  },
  tabText: {
    color: Colors.textSecondary,
    fontWeight: '600',
    fontSize: 13,
  },
  tabTextActive: {
    color: Colors.primary,
    fontWeight: '700',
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
  sectionHeader: {
    marginBottom: 10,
  },
  sectionHeaderMain: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  draftBadge: {
    backgroundColor: '#E3F2FD',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  draftBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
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
  outlineBtn: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.white,
  },
  outlineBtnText: {
    color: Colors.text,
    fontWeight: '600',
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
  reportsWrap: {
    flex: 1,
  },
  previewRow: {
    backgroundColor: Colors.white,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  previewMain: {
    fontWeight: '700',
    color: Colors.text,
    fontSize: 13,
  },
  previewMeta: {
    marginTop: 4,
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  linkText: {
    color: Colors.primary,
    fontWeight: '700',
    fontSize: 14,
  },
});
