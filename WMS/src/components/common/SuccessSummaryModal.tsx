import React from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { Colors, Radius } from '../../constants';

export type SuccessSummaryRow = {
  label: string;
  value: string;
  numberOfLines?: number;
};

type SuccessSummaryModalProps = {
  visible: boolean;
  title: string;
  rows: SuccessSummaryRow[];
  onDone: () => void;
  doneLabel?: string;
  message?: string;
  layout?: 'rows' | 'lines';
};

export function SuccessSummaryModal({
  visible,
  title,
  rows,
  onDone,
  doneLabel = 'Done',
  message,
  layout = 'rows',
}: SuccessSummaryModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalOverlay}>
        <View style={styles.successModalContent}>
          <View style={styles.successIconCircle}>
            <Text style={styles.successCheckmark}>✓</Text>
          </View>

          <Text
            style={[
              styles.successModalTitle,
              message ? styles.successModalTitleWithMessage : null,
            ]}>
            {title}
          </Text>
          {message ? (
            <Text style={styles.successModalSubtitle}>{message}</Text>
          ) : null}

          <View
            style={[
              styles.successSummaryBox,
              layout === 'lines' && styles.successSummaryBoxLines,
            ]}>
            {layout === 'lines'
              ? rows.map(row => (
                  <Text key={row.label} style={styles.successSummaryLine}>
                    <Text style={styles.boldText}>{row.label}</Text>
                    {row.value}
                  </Text>
                ))
              : rows.map(row => (
                  <View key={row.label} style={styles.successRow}>
                    <Text style={styles.successLabel}>{row.label}</Text>
                    <Text
                      style={styles.successValue}
                      numberOfLines={row.numberOfLines}>
                      {row.value}
                    </Text>
                  </View>
                ))}
          </View>

          <TouchableOpacity
            style={styles.successDoneBtn}
            activeOpacity={0.8}
            onPress={onDone}>
            <Text style={styles.successDoneBtnText}>{doneLabel}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  successModalContent: {
    backgroundColor: Colors.white,
    borderRadius: Radius.lg,
    padding: 24,
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
  },
  successIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#E8F5E9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  successCheckmark: {
    fontSize: 30,
    color: Colors.success,
    fontWeight: '800',
  },
  successModalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
    marginBottom: 16,
  },
  successModalTitleWithMessage: {
    marginBottom: 6,
    textAlign: 'center',
  },
  successModalSubtitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 18,
  },
  successSummaryBox: {
    width: '100%',
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 20,
    gap: 8,
  },
  successSummaryBoxLines: {
    gap: 4,
  },
  successSummaryLine: {
    fontSize: 13,
    color: Colors.text,
  },
  boldText: {
    fontWeight: '700',
    color: Colors.text,
  },
  successRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  successLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  successValue: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.text,
    maxWidth: '65%',
    textAlign: 'right',
  },
  successDoneBtn: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.md,
    width: '100%',
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  successDoneBtnText: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '700',
  },
});
