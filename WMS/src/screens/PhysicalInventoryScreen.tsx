import React, {useCallback, useMemo, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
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
          <Text style={styles.piNo}>{item.session_no}</Text>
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
        <Text style={styles.linesMeta}>Lines {item.line_count ?? 0}</Text>

        <View style={styles.actionsRow}>
          {draft ? (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => continueDraft(item)}>
              <Text style={styles.primaryBtnText}>Continue</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.outlineBtn}
              onPress={() => void previewReport(item)}>
              <Text style={styles.outlineBtnText}>Preview</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.outlineBtn}
            onPress={() => void shareCsv(item)}>
            <Text style={styles.outlineBtnText}>CSV</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.dangerBtn}
            onPress={() => removeSession(item)}>
            <Text style={styles.dangerBtnText}>Remove</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#1976D2" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <View style={styles.whBadge}>
          <Text style={styles.whBadgeText}>
            WH: {warehouseCode || '—'}
          </Text>
        </View>
        <TouchableOpacity style={styles.refreshBtn} onPress={() => void onRefresh()}>
          <Text style={styles.refreshBtnText}>Refresh</Text>
        </TouchableOpacity>
        {tab === 'operations' ? (
          <TouchableOpacity
            style={[styles.startBtn, (!warehouseCode || working === 'start') && styles.btnDisabled]}
            disabled={!warehouseCode || working === 'start'}
            onPress={() => void startNewCount()}>
            <Text style={styles.startBtnText}>
              {working === 'start' ? 'Starting…' : '+ Start New Count'}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, tab === 'operations' && styles.tabActive]}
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
          onPress={() => setTab('reports')}>
          <Text
            style={[styles.tabText, tab === 'reports' && styles.tabTextActive]}>
            Reports
          </Text>
        </TouchableOpacity>
      </View>

      {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}

      {tab === 'operations' ? (
        <>
          <Text style={styles.sectionTitle}>Physical Inventory Operations</Text>
          <Text style={styles.sectionHint}>
            Start saves a Draft. Leave anytime — tap Continue on a Draft to count
            again. Stock is never changed here.
          </Text>
          {draftCount ? (
            <Text style={styles.draftCount}>{draftCount} draft(s)</Text>
          ) : null}

          <FlatList
            data={sessions}
            keyExtractor={item => item.id}
            renderItem={renderSession}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
            ListEmptyComponent={
              <Text style={styles.emptyText}>
                No operations yet. Tap Start New Count to create a Draft.
              </Text>
            }
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        </>
      ) : (
        <View style={styles.reportsWrap}>
          <Text style={styles.sectionTitle}>Count report</Text>
          <Text style={styles.sectionHint}>
            Preview a completed count. Same data as web Reports.
          </Text>

          {!previewSession ? (
            <>
              <Text style={styles.meta}>Pick a completed session:</Text>
              {completedSessions.length ? (
                completedSessions.map(session => (
                  <TouchableOpacity
                    key={session.id}
                    style={styles.card}
                    onPress={() => void previewReport(session)}>
                    <Text style={styles.piNo}>{session.session_no}</Text>
                    <Text style={styles.meta}>
                      Lines {session.line_count ?? 0} ·{' '}
                      {formatDateTime(session.completed_at || session.started_at)}
                    </Text>
                  </TouchableOpacity>
                ))
              ) : (
                <Text style={styles.emptyText}>No completed sessions yet.</Text>
              )}
            </>
          ) : (
            <>
              <View style={styles.cardTop}>
                <Text style={styles.piNo}>{previewSession.session_no}</Text>
                <TouchableOpacity onPress={() => setPreviewSession(null)}>
                  <Text style={styles.linkText}>Clear</Text>
                </TouchableOpacity>
              </View>
              {(previewSession.lines || []).map((line, index) => (
                <View key={line.id} style={styles.previewRow}>
                  <Text style={styles.previewMain}>
                    #{index + 1} · {line.bin_code} · {line.material_code}
                  </Text>
                  <Text style={styles.meta}>
                    {line.serial_number ? `SR ${line.serial_number} · ` : ''}
                    Qty {line.quantity} {line.uom}
                  </Text>
                </View>
              ))}
              {!previewSession.lines?.length ? (
                <Text style={styles.emptyText}>No counted lines.</Text>
              ) : null}
            </>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F6FA',
    padding: 14,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F6FA',
  },
  topBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  whBadge: {
    backgroundColor: '#EEF2FF',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  whBadgeText: {
    color: '#3730A3',
    fontWeight: '700',
    fontSize: 12,
  },
  refreshBtn: {
    borderWidth: 1,
    borderColor: '#D0D5DD',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FFF',
  },
  refreshBtnText: {fontWeight: '600', color: '#344054', fontSize: 13},
  startBtn: {
    marginLeft: 'auto',
    backgroundColor: '#1976D2',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  startBtnText: {color: '#FFF', fontWeight: '700', fontSize: 13},
  btnDisabled: {opacity: 0.5},
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#E8EEF7',
    borderRadius: 10,
    padding: 4,
    marginBottom: 12,
  },
  tab: {
    flex: 1,
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  tabActive: {backgroundColor: '#FFF'},
  tabText: {color: '#667085', fontWeight: '600'},
  tabTextActive: {color: '#1565C0'},
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111',
    marginBottom: 4,
  },
  sectionHint: {
    fontSize: 13,
    color: '#667085',
    marginBottom: 8,
    lineHeight: 18,
  },
  draftCount: {
    fontSize: 12,
    fontWeight: '700',
    color: '#667085',
    marginBottom: 8,
  },
  listContent: {paddingBottom: 24},
  card: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  piNo: {fontSize: 16, fontWeight: '700', color: '#111', flex: 1},
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusDraft: {backgroundColor: '#F1F5F9'},
  statusCompleted: {backgroundColor: '#DCFCE7'},
  statusText: {fontSize: 11, fontWeight: '700'},
  statusDraftText: {color: '#334155'},
  statusCompletedText: {color: '#166534'},
  meta: {marginTop: 6, color: '#667085', fontSize: 13},
  linesMeta: {
    marginTop: 4,
    color: '#111',
    fontWeight: '600',
    fontSize: 13,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  primaryBtn: {
    backgroundColor: '#1976D2',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  primaryBtnText: {color: '#FFF', fontWeight: '700', fontSize: 13},
  outlineBtn: {
    borderWidth: 1,
    borderColor: '#D0D5DD',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FFF',
  },
  outlineBtnText: {color: '#344054', fontWeight: '600', fontSize: 13},
  dangerBtn: {
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FFF',
  },
  dangerBtnText: {color: '#B91C1C', fontWeight: '700', fontSize: 13},
  emptyText: {
    textAlign: 'center',
    color: '#667085',
    marginTop: 40,
    fontSize: 14,
  },
  errorText: {color: '#C62828', marginBottom: 8, fontSize: 13},
  reportsWrap: {flex: 1},
  previewRow: {
    backgroundColor: '#FFF',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#EEE',
  },
  previewMain: {fontWeight: '700', color: '#111', fontSize: 13},
  linkText: {color: '#1565C0', fontWeight: '700'},
});
